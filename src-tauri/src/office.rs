// Short-lived cues for the office. Keep commands, prompts and tool results out of the event.
use serde_json::Value;

pub fn cue(event: &str, payload: &Value) -> Option<&'static str> {
    if payload["agent_id"].is_string() || payload["is_interrupt"] == true {
        return None;
    }
    match event {
        "UserPromptSubmit" => return Some("thinking"),
        "PreToolUse" | "PostToolUse" | "PostToolUseFailure" => {}
        _ => return None,
    }
    match payload["tool_name"].as_str()? {
        "Write" | "Edit" | "MultiEdit" | "NotebookEdit" if event != "PostToolUseFailure" => return Some("coding"),
        "Bash" => {}
        _ => return None,
    }
    let input = &payload["tool_input"];
    let command = input["command"].as_str()?;
    // Only classify direct foreground commands. A pipeline, wrapper or background
    // launch succeeding tells us nothing about the outcome of the test process.
    if input["run_in_background"] == true || command.contains(['\n', '|', '&', ';', '`', '$']) {
        return None;
    }
    let args: Vec<_> = command.split_whitespace().collect();
    let result = &payload["tool_response"];
    if result["backgroundTaskId"].is_string() || result["interrupted"] == true {
        return None;
    }
    match args.as_slice() {
        ["gh", "pr", "merge", ..] if event == "PostToolUse" && !args.contains(&"--auto") => {
            let confirmed = ["stdout", "stderr"]
                .iter()
                .any(|key| result[*key].as_str().is_some_and(|text| text.contains("Merged pull request")));
            confirmed.then_some("merged")
        }
        ["cargo" | "bun" | "npm" | "pnpm" | "yarn" | "go" | "deno" | "swift", "test", ..]
        | ["npm" | "pnpm" | "bun" | "yarn", "run", "test", ..]
        | ["pytest" | "vitest" | "jest", ..]
        | ["python3" | "python", "-m", "pytest" | "unittest", ..]
        | ["npx", "jest" | "vitest", ..] => Some(match event {
            "PreToolUse" => "testing",
            "PostToolUseFailure" => "failed",
            _ if result["exitCode"].as_i64().is_some_and(|code| code != 0) => "failed",
            _ => "passed",
        }),
        _ => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn cues_follow_tool_lifecycle_without_guessing_from_prompts() {
        let mut p = json!({"tool_name":"Bash","tool_input":{"command":"cargo test --lib"}});
        assert_eq!(cue("PreToolUse", &p), Some("testing"));
        assert_eq!(cue("PostToolUse", &p), Some("passed"));
        assert_eq!(cue("PostToolUseFailure", &p), Some("failed"));
        p["tool_input"]["run_in_background"] = json!(true);
        assert_eq!(cue("PostToolUse", &p), None);
        p["tool_input"]["run_in_background"] = json!(false);
        p["agent_id"] = json!("child");
        assert_eq!(cue("PostToolUse", &p), None);
        assert_eq!(cue("UserPromptSubmit", &json!({"prompt":"cargo test"})), Some("thinking"));
        for command in ["echo pytest", "npm test || true", "gh pr merge --auto", "gh pr merge 1"] {
            let p = json!({"tool_name":"Bash","tool_input":{"command":command}});
            assert_eq!(cue("PostToolUse", &p), None);
        }
        assert_eq!(
            cue(
                "PostToolUse",
                &json!({"tool_name":"Bash","tool_input":{"command":"gh pr merge 7"},
            "tool_response":{"stdout":"✓ Merged pull request #7"}})
            ),
            Some("merged")
        );
    }
}

/// Display a filename or a known command category. Never forward shell text or tool output.
pub fn detail(event: &str, p: &Value) -> Option<String> {
    if p["agent_id"].is_string()
        || p["is_interrupt"] == true
        || !matches!(event, "PreToolUse" | "PostToolUse" | "PostToolUseFailure")
    {
        return None;
    }
    let start = event == "PreToolUse";
    let failed = event == "PostToolUseFailure" || p["tool_response"]["exitCode"].as_i64().is_some_and(|n| n != 0);
    let tool = p["tool_name"].as_str()?;
    let input = &p["tool_input"];
    if matches!(tool, "Read" | "Write" | "Edit" | "MultiEdit" | "NotebookEdit") {
        let file = input["file_path"].as_str().or_else(|| input["notebook_path"].as_str())?;
        let name = crate::state::clean_note(std::path::Path::new(file).file_name()?.to_str()?)?;
        let verb = match (tool, start) {
            ("Read", true) => "Reading",
            ("Read", false) => "Read",
            (_, true) => "Editing",
            _ => "Edited",
        };
        return Some(if failed { format!("{tool} failed · {name}") } else { format!("{verb} {name}") });
    }
    if tool != "Bash"
        || input["run_in_background"] == true
        || p["tool_response"]["interrupted"] == true
        || p["tool_response"]["backgroundTaskId"].is_string()
    {
        return None;
    }
    let cmd = input["command"].as_str()?;
    if cmd.contains(['\n', '|', '&', ';', '`', '$']) {
        return None;
    }
    let words: Vec<_> = cmd.split_whitespace().collect();
    let (kind, active) = match words.as_slice() {
        ["cargo" | "go" | "swift" | "bun" | "yarn" | "pnpm", "build", ..]
        | ["npm" | "yarn" | "pnpm" | "bun", "run", "build", ..] => ("Build", "Building"),
        ["gh", "pr", "checks", ..] | ["gh", "run", "watch", ..] => ("CI check command", "Checking CI"),
        ["gh", "pr", "create", ..] => ("PR creation", "Opening PR"),
        ["gh", "pr", "view", ..] => ("PR lookup", "Reading PR"),
        _ => return None,
    };
    Some(if start {
        active.into()
    } else if failed {
        format!("{kind} failed")
    } else {
        format!("{kind} succeeded")
    })
}

#[derive(Default, serde::Serialize)]
pub struct Usage {
    input: u64,
    output: u64,
    read: u64,
    created: u64,
    dollars: Option<f64>,
    partial: bool,
}

/// Only read a session's own transcript. Deduplicate streamed assistant messages by message ID.
pub fn usage(projects: &std::path::Path, session: &str) -> Option<Usage> {
    use std::io::{Read, Seek, SeekFrom};
    if session.is_empty() || !session.bytes().all(|b| b.is_ascii_alphanumeric() || matches!(b, b'-' | b'_')) {
        return None;
    }
    let root = projects.canonicalize().ok()?;
    let path = std::fs::read_dir(&root).ok()?.flatten().find_map(|dir| {
        let path = dir.path().join(format!("{session}.jsonl"));
        (path.canonicalize().ok()? == path && path.is_file()).then_some(path)
    })?;
    let mut f = std::fs::File::open(path).ok()?;
    const MAX: u64 = 16 * 1024 * 1024;
    let len = f.metadata().ok()?.len();
    f.seek(SeekFrom::Start(len.saturating_sub(MAX))).ok()?;
    let mut bytes = Vec::new();
    f.take(MAX).read_to_end(&mut bytes).ok()?;
    let mut messages = std::collections::HashMap::new();
    for line in bytes.split(|b| *b == b'\n') {
        let Ok(row) = serde_json::from_slice::<Value>(line) else {
            continue;
        };
        if row["type"] != "assistant" {
            continue;
        }
        let message = &row["message"];
        let Some(id) = message["id"].as_str() else { continue };
        let u = &message["usage"];
        if !u["input_tokens"].is_u64() && !u["output_tokens"].is_u64() {
            continue;
        }
        messages.insert(id.to_string(), (u.clone(), row["costUSD"].as_f64()));
    }
    if messages.is_empty() {
        return None;
    }
    let mut totals = Usage { partial: len > MAX, dollars: Some(0.0), ..Default::default() };
    for (u, cost) in messages.into_values() {
        totals.input = totals.input.saturating_add(u["input_tokens"].as_u64().unwrap_or(0));
        totals.output = totals.output.saturating_add(u["output_tokens"].as_u64().unwrap_or(0));
        totals.read = totals.read.saturating_add(u["cache_read_input_tokens"].as_u64().unwrap_or(0));
        totals.created = totals.created.saturating_add(u["cache_creation_input_tokens"].as_u64().unwrap_or(0));
        totals.dollars = totals.dollars.zip(cost).map(|(a, b)| a + b);
    }
    Some(totals)
}

#[cfg(test)]
mod monitor_tests {
    use super::*;
    use serde_json::json;
    #[test]
    fn activity_is_scoped_and_discards_sensitive_arguments() {
        assert_eq!(
            detail("PreToolUse", &json!({"tool_name":"Edit","tool_input":{"file_path":"/private/test.rs"}})).as_deref(),
            Some("Editing test.rs")
        );
        assert_eq!(
            detail(
                "PostToolUseFailure",
                &json!({"tool_name":"Bash","tool_input":{"command":"npm run build --secret"}})
            )
            .as_deref(),
            Some("Build failed")
        );
        assert!(detail("PostToolUse", &json!({"tool_name":"Bash","tool_input":{"command":"gh pr checks || true"}}))
            .is_none());
    }
    #[test]
    fn usage_deduplicates_and_does_not_guess_missing_prices() {
        let root = tempfile::tempdir().unwrap();
        let dir = root.path().join("project");
        std::fs::create_dir(&dir).unwrap();
        let line = json!({"type":"assistant","message":{"id":"m1","usage":{"input_tokens":16,"output_tokens":3}}});
        std::fs::write(dir.join("one.jsonl"), format!("{line}\n{line}\n")).unwrap();
        let u = usage(root.path(), "one").unwrap();
        assert_eq!((u.input, u.output, u.dollars), (16, 3, None));
        assert!(usage(root.path(), "../one").is_none());
    }
}
