//! Claude's internal agents share a terminal with their parent. Only summaries travel
//! with the session list. Read the selected agent's own transcript on demand.
use crate::state::clean_note;
use serde::Serialize;
use serde_json::Value;
use std::fs;
use std::io::{Read, Seek, SeekFrom};
use std::path::{Path, PathBuf};
use std::sync::Arc;

const RECENT: usize = 12;

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Agent {
    pub id: String,
    pub kind: String,
    pub activity: String,
    pub done: bool,
    #[serde(skip)]
    report: Option<Arc<str>>,
}

#[derive(Debug, PartialEq, Serialize)]
pub struct Line {
    pub label: String,
    pub text: String,
}

fn token(id: &str) -> bool {
    !id.is_empty() && id.len() <= 128 && id.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_')
}

fn clip(text: &str) -> String {
    let mut out: String = text.chars().take(8192).collect();
    if out.len() < text.len() {
        out.push('…');
    }
    out
}

/// Ignore late tool events after completion. A resumed agent can start again with the same id.
/// A matching tool event also recovers a running agent if Petramux missed its start.
pub fn update(agents: &mut Vec<Agent>, event: &str, p: &Value) -> bool {
    let Some(id) = p["agent_id"].as_str().filter(|s| token(s)) else {
        return false;
    };
    let kind = p["agent_type"].as_str().and_then(clean_note);
    let existing = agents.iter().position(|a| a.id == id);
    if existing.is_none() && kind.is_none() {
        return false; // internal suggestions without an agent type
    }
    let mut agent = match existing {
        Some(i) => agents[i].clone(),
        None => Agent {
            id: id.into(),
            kind: kind.unwrap(),
            activity: String::new(),
            done: false,
            report: None,
        },
    };
    match event {
        "SubagentStart" => {
            agent.done = false;
            agent.report = None;
            agent.activity = "Working".into();
        }
        "SubagentStop" => {
            agent.done = true;
            if agent.report.is_none() {
                agent.report = p["last_assistant_message"].as_str().map(|s| clip(s).into());
            }
            agent.activity = agent
                .report
                .as_deref()
                .and_then(clean_note)
                .unwrap_or_else(|| "Finished".into());
        }
        "PostToolUse" | "PostToolUseFailure" if !agent.done => {
            let Some(tool) = p["tool_name"].as_str().and_then(clean_note) else {
                return false;
            };
            let input = &p["tool_input"];
            if tool == "SubagentHandback" && event == "PostToolUse" {
                agent.report = input["message"].as_str().map(|s| clip(s).into());
            }
            let detail = ["description", "file_path", "pattern", "query"]
                .iter()
                .find_map(|k| input[k].as_str().and_then(clean_note));
            agent.activity = if event == "PostToolUseFailure" {
                format!("{tool} failed")
            } else if let Some(detail) = detail {
                format!("{tool} · {detail}")
            } else {
                tool
            };
        }
        _ => return false,
    }
    if let Some(i) = existing {
        if agents[i] == agent {
            return false;
        }
        agents.remove(i);
        if !agent.done {
            agents.insert(i, agent);
            return true;
        }
    }
    agents.push(agent);
    if agents.iter().filter(|a| a.done).count() > RECENT {
        if let Some(oldest) = agents.iter().position(|a| a.done) {
            agents.remove(oldest);
        }
    }
    true
}

// Resolve only a known session's subagent file under Claude's projects directory.
// Neither the webview nor hook payloads get to choose an arbitrary file to read.
fn transcript(projects: &Path, session: &str, id: &str) -> Option<PathBuf> {
    if !token(session) || !token(id) {
        return None;
    }
    let root = projects.canonicalize().ok()?;
    let name = format!("agent-{id}.jsonl");
    fs::read_dir(&root).ok()?.flatten().find_map(|project| {
        let path = project.path().join(session).join("subagents").join(&name);
        (path.canonicalize().ok()? == path && path.is_file()).then_some(path)
    })
}

fn parse_line(line: &str, out: &mut Vec<Line>) {
    let Ok(v) = serde_json::from_str::<Value>(line) else {
        return;
    };
    if v["isMeta"] == true {
        return;
    }
    let role = match v["type"].as_str() {
        Some("user") => "Parent",
        Some("assistant") => "Agent",
        _ => return,
    };
    let mut push = |label: &str, text: &str| {
        if !text.trim().is_empty() {
            out.push(Line {
                label: label.into(),
                text: clip(text),
            });
        }
    };
    let content = &v["message"]["content"];
    if let Some(text) = content.as_str() {
        push(role, text);
    }
    for block in content.as_array().into_iter().flatten() {
        match block["type"].as_str() {
            Some("text") => push(role, block["text"].as_str().unwrap_or_default()),
            Some("tool_use") => {
                let name = block["name"].as_str().unwrap_or("Tool");
                push(&format!("Tool · {name}"), &block["input"].to_string());
            }
            Some("tool_result") => {
                let label = if block["is_error"] == true {
                    "Tool error"
                } else {
                    "Tool result"
                };
                if let Some(text) = block["content"].as_str() {
                    push(label, text);
                }
                for part in block["content"].as_array().into_iter().flatten() {
                    if part["type"] == "text" {
                        push(label, part["text"].as_str().unwrap_or_default());
                    }
                }
            }
            _ => {} // never surface thinking, attachments or unrelated metadata
        }
    }
}

impl Agent {
    pub fn log(&self, projects: &Path, session: &str) -> Vec<Line> {
        let mut lines = Vec::new();
        if let Some(mut file) = transcript(projects, session, &self.id).and_then(|p| fs::File::open(p).ok()) {
            // Preserve the assignment and recent activity even for very large transcripts.
            const TAIL: u64 = 512 * 1024;
            let len = file.metadata().map(|m| m.len()).unwrap_or(0);
            let mut bytes = Vec::new();
            if len > TAIL {
                let _ = (&mut file).take(64 * 1024).read_to_end(&mut bytes);
                for line in String::from_utf8_lossy(&bytes).lines() {
                    parse_line(line, &mut lines);
                    if !lines.is_empty() {
                        break;
                    }
                }
                lines.push(Line {
                    label: "History".into(),
                    text: "Earlier activity omitted".into(),
                });
                bytes.clear();
                let _ = file.seek(SeekFrom::Start(len - TAIL));
            }
            let _ = file.take(TAIL).read_to_end(&mut bytes);
            for line in String::from_utf8_lossy(&bytes).lines() {
                parse_line(line, &mut lines);
            }
        }
        if self.done {
            if let Some(text) = self.report.as_deref().filter(|s| !s.is_empty()) {
                if !lines.last().is_some_and(|l| l.label == "Agent" && l.text == text) {
                    lines.push(Line {
                        label: "Report".into(),
                        text: text.into(),
                    });
                }
            }
        }
        lines
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn agents_are_keyed_by_id_and_the_last_twelve_reports_never_evict_active_work() {
        let mut agents = vec![];
        let a = json!({"agent_type":"Explore","agent_id":"a"});
        assert!(update(&mut agents, "SubagentStart", &a));
        assert!(!update(&mut agents, "SubagentStart", &a));
        for i in 0..15 {
            let event = json!({"agent_type":"Explore","agent_id":format!("agent{i}"),"last_assistant_message":"done"});
            update(&mut agents, "SubagentStart", &event);
            update(&mut agents, "SubagentStop", &event);
        }
        assert_eq!(agents.len(), 13);
        assert_eq!(agents[0].id, "a");
        assert!(!agents[0].done);
        assert_eq!(agents[1].id, "agent3");
        assert!(!update(
            &mut agents,
            "PostToolUse",
            &json!({"agent_id":"agent3","tool_name":"Read"})
        ));
        assert!(update(
            &mut agents,
            "SubagentStart",
            &json!({"agent_id":"agent3","agent_type":"Explore"})
        ));
        assert!(agents[1].report.is_none());
    }

    #[test]
    fn handback_is_available_even_without_a_transcript() {
        let tmp = tempfile::tempdir().unwrap();
        let mut agents = vec![];
        assert!(!update(
            &mut agents,
            "SubagentStop",
            &json!({"agent_id":"internal","agent_type":""})
        ));
        assert!(update(
            &mut agents,
            "PostToolUse",
            &json!({"agent_id":"id1","agent_type":"Reviewer","tool_name":"SubagentHandback","tool_input":{"message":"real report"}})
        ));
        update(
            &mut agents,
            "SubagentStop",
            &json!({"agent_id":"id1","last_assistant_message":"bye"}),
        );
        assert_eq!(agents[0].log(tmp.path(), "session")[0].text, "real report");
        assert!(serde_json::to_value(&agents[0]).unwrap().get("report").is_none());
    }

    #[test]
    fn transcript_only_reads_the_named_subagent_and_skips_private_blocks() {
        let tmp = tempfile::tempdir().unwrap();
        let folder = tmp.path().join("repo/session/subagents");
        fs::create_dir_all(&folder).unwrap();
        let file = folder.join("agent-abc.jsonl");
        fs::write(&file, r#"{"type":"user","message":{"content":"Check scope"}}
{"type":"assistant","message":{"content":[{"type":"thinking","thinking":"private"},{"type":"tool_use","name":"Read","input":{"file_path":"a.rs"}}]}}
{"type":"user","message":{"content":[{"type":"tool_result","content":[{"type":"text","text":"ok"}]}]}}
{"type":"assistant","message":{"content":[{"type":"text","text":"Done"}]}}
{"type":"assistant""#).unwrap();
        let mut agents = vec![];
        update(
            &mut agents,
            "SubagentStop",
            &json!({"agent_id":"abc","agent_type":"Explore","last_assistant_message":"Done"}),
        );
        let lines = agents[0].log(tmp.path(), "session");
        assert_eq!(
            lines.iter().map(|l| l.label.as_str()).collect::<Vec<_>>(),
            ["Parent", "Tool · Read", "Tool result", "Agent"]
        );
        assert_eq!(lines[0].text, "Check scope");
        assert_eq!(lines[2].text, "ok");
        assert!(!serde_json::to_string(&lines).unwrap().contains("private"));
        assert!(transcript(tmp.path(), "../repo/session", "abc").is_none());
        assert!(transcript(tmp.path(), "session", "../abc").is_none());
        std::os::unix::fs::symlink(file, folder.join("agent-link.jsonl")).unwrap();
        assert!(transcript(tmp.path(), "session", "link").is_none());
    }
}
