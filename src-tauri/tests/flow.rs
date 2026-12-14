use petramux_lib::chat::{Chat, Msg};
use petramux_lib::engine::{Attention, Core, NewSession, Setup, Sink, View};
use petramux_lib::paths::Paths;
use petramux_lib::shellenv::Env;
use petramux_lib::sock::{self, Request};
use petramux_lib::state::Status;
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

#[derive(Default)]
struct Rec {
    snapshots: Mutex<Vec<Vec<View>>>,
    changes: Mutex<Vec<(String, Status)>>,
    output: Mutex<String>,
    /// Each session's output on its own.
    by_id: Mutex<HashMap<String, String>>,
    attention: Mutex<Vec<&'static str>>,
    cues: Mutex<Vec<(String, String)>>,
    chat: Mutex<Vec<Msg>>,
    chats: Mutex<Vec<Vec<Chat>>>,
}

impl Sink for Rec {
    fn sessions_changed(&self, views: Vec<View>) {
        self.snapshots.lock().unwrap().push(views);
    }
    fn session_changed(&self, v: View) {
        self.changes.lock().unwrap().push((v.id, v.status));
    }
    fn output(&self, id: &str, text: String) {
        self.by_id.lock().unwrap().entry(id.into()).or_default().push_str(&text);
        self.output.lock().unwrap().push_str(&text);
    }
    fn attention(&self, _v: &View, kind: Attention) {
        self.attention.lock().unwrap().push(match kind {
            Attention::NeedsYou => "needs_you",
            Attention::Done => "done",
        });
    }
    fn office_cue(&self, id: &str, cue: &str) {
        self.cues.lock().unwrap().push((id.into(), cue.into()));
    }
    fn chat_message(&self, msg: &Msg) {
        self.chat.lock().unwrap().push(msg.clone());
    }
    fn chats_changed(&self, chats: Vec<Chat>) {
        self.chats.lock().unwrap().push(chats);
    }
}

fn out_of(rec: &Rec, id: &str) -> String {
    rec.by_id.lock().unwrap().get(id).cloned().unwrap_or_default()
}

fn wait(what: &str, mut ok: impl FnMut() -> bool) {
    let end = Instant::now() + Duration::from_secs(10);
    while !ok() {
        assert!(Instant::now() < end, "timed out waiting for {what}");
        std::thread::sleep(Duration::from_millis(50));
    }
}

fn setup(dir: &Path) -> (Arc<Core>, Arc<Rec>, Paths) {
    setup_with(dir, "fake-claude.sh")
}

/// Real zsh with a throwaway HOME, the real `roost` binary for hooks, a fake claude.
fn setup_with(dir: &Path, script: &str) -> (Arc<Core>, Arc<Rec>, Paths) {
    setup_in(dir, script, Paths::new(dir.join("support")))
}

fn setup_in(dir: &Path, script: &str, paths: Paths) -> (Arc<Core>, Arc<Rec>, Paths) {
    let home = dir.join("home");
    std::fs::create_dir_all(&home).unwrap();
    let mut env = Env::new();
    env.insert("PATH".into(), "/usr/bin:/bin".into());
    env.insert("HOME".into(), home.display().to_string());
    let rec = Arc::new(Rec::default());
    let core = Core::new(
        Setup {
            paths: paths.clone(),
            env,
            claude: Some(PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("tests").join(script)),
            roost_bin: PathBuf::from(env!("CARGO_BIN_EXE_petramux")),
            shell: PathBuf::from("/bin/zsh"),
        },
        rec.clone(),
    );
    sock::serve(&paths.sock(), core.handler(), Some(PathBuf::from(env!("CARGO_BIN_EXE_petramux")))).unwrap();
    (core, rec, paths)
}

fn repo(tmp: &tempfile::TempDir) -> String {
    let r = tmp.path().canonicalize().unwrap().join("repo");
    std::fs::create_dir_all(&r).unwrap();
    r.display().to_string()
}

fn new(core: &Core, repo: &str, prompt: &str) -> View {
    core.new_session(NewSession { prompt: prompt.into(), repo: repo.into(), worktree: false, name: None, parent: None })
        .unwrap()
}

/// The fake claude's `ARGS:` line, once it has arrived whole (output can come in pieces).
fn args_line(rec: &Rec) -> Option<String> {
    let out = rec.output.lock().unwrap();
    let rest = &out[out.find("ARGS: ")?..];
    rest.find('\n').map(|end| rest[..end].to_string())
}

fn statuses(rec: &Rec, id: &str) -> Vec<Status> {
    rec.changes.lock().unwrap().iter().filter(|(i, _)| i == id).map(|(_, s)| *s).collect()
}

fn status_of(core: &Core, id: &str) -> Status {
    core.views().into_iter().find(|v| v.id == id).unwrap().status
}

fn note_of(core: &Core, id: &str) -> Option<String> {
    core.views().into_iter().find(|v| v.id == id).unwrap().note
}

fn state_json(paths: &Paths) -> String {
    std::fs::read_to_string(paths.state()).unwrap()
}

#[test]
fn a_terminal_tracks_claude_started_in_it() {
    let tmp = tempfile::tempdir().unwrap();
    let repo = repo(&tmp);
    let (core, rec, paths) = setup(tmp.path());
    let t = Duration::from_secs(5);

    let stray = Request::Hook { session: "nope".into(), event: "Stop".into(), payload: serde_json::json!({}) };
    assert!(sock::call(&paths.sock(), &stray, t).unwrap().ok);
    assert!(core.views().is_empty());

    let req = Request::New { prompt: "fix it".into(), cwd: repo.clone(), worktree: None, name: None, parent: None };
    let resp = sock::call(&paths.sock(), &req, t).unwrap();
    assert!(resp.ok, "{:?}", resp.error);
    assert_eq!(resp.name.as_deref(), Some("fix-it"));
    let id = resp.id.unwrap();
    assert_eq!(rec.snapshots.lock().unwrap()[0][0].status, Status::Shell);

    wait("claude to run through its statuses", || statuses(&rec, &id).len() >= 6);
    assert_eq!(
        statuses(&rec, &id)[..6],
        [Status::Starting, Status::Idle, Status::Working, Status::NeedsYou, Status::Working, Status::Idle]
    );
    assert_eq!(*rec.attention.lock().unwrap(), vec!["needs_you", "done"]);
    assert_eq!(core.views()[0].workdir, repo);
    assert!(state_json(&paths).contains("fake-claude-id"));
    assert!(state_json(&paths).contains("\"claudeRunning\": true"));
    let out = rec.output.lock().unwrap().clone();
    assert!(out.contains("ARGS: --plugin-dir ") && out.contains("--append-system-prompt") && out.contains("-- fix it"), "{out}");

    let send = |text: &str| Request::Send { target: "fix-it".into(), text: text.into(), from: Some(id.clone()) };
    assert!(sock::call(&paths.sock(), &send("hello"), t).unwrap().ok);
    wait("sent text", || rec.output.lock().unwrap().contains("[from fix-it] hello"));

    assert!(sock::call(&paths.sock(), &send("/exit"), t).unwrap().ok);
    wait("back to the shell", || status_of(&core, &id) == Status::Shell);
    assert!(state_json(&paths).contains("\"claudeRunning\": false"));
    let refused = sock::call(&paths.sock(), &send("hi"), t).unwrap();
    assert!(!refused.ok && refused.error.unwrap().contains("isn't running Claude"));

    assert!(sock::call(&paths.sock(), &Request::Stop { target: "fix-it".into() }, t).unwrap().ok);
    wait("exited", || status_of(&core, &id) == Status::Exited);
}

#[test]
fn an_empty_prompt_is_just_a_shell_named_after_the_folder() {
    let tmp = tempfile::tempdir().unwrap();
    let repo = repo(&tmp);
    let (core, rec, _) = setup(tmp.path());
    let v = new(&core, &repo, "");
    assert_eq!((v.name.as_str(), v.status), ("repo", Status::Shell));
    std::thread::sleep(Duration::from_millis(2500));
    assert!(!rec.output.lock().unwrap().contains("ARGS:"));
    core.shutdown();
}

#[test]
fn a_killed_claude_returns_the_row_to_the_shell() {
    let tmp = tempfile::tempdir().unwrap();
    let repo = repo(&tmp);
    let (core, rec, paths) = setup(tmp.path());
    let v = new(&core, &repo, "x");
    wait("idle", || statuses(&rec, &v.id).len() >= 6);
    let pid = std::fs::read_to_string(Path::new(&repo).join(".fake-claude-pid")).unwrap();
    unsafe { libc::kill(pid.trim().parse().unwrap(), libc::SIGKILL) };
    let start = Instant::now();
    wait("shell after kill", || status_of(&core, &v.id) == Status::Shell);
    assert!(start.elapsed() < Duration::from_millis(3500));
    assert!(state_json(&paths).contains("\"claudeRunning\": false"));
    core.shutdown();
}

#[test]
fn fork_copies_the_conversation_into_a_row_of_its_own() {
    let tmp = tempfile::tempdir().unwrap();
    let repo = repo(&tmp);
    let (core, rec, _) = setup(tmp.path());
    let shell = new(&core, &repo, "");
    assert!(core.fork(&shell.id).is_err(), "a plain shell has no conversation to fork");

    let v = new(&core, &repo, "fix it");
    wait("SessionStart", || statuses(&rec, &v.id).contains(&Status::Idle));
    wait("the first claude's args", || args_line(&rec).is_some()); // output can trail the hook
    rec.output.lock().unwrap().clear();
    let f = core.fork(&v.id).unwrap();
    assert_eq!(f.parent.as_deref(), Some(v.id.as_str()));
    assert_eq!(f.name, "fix-it-fork");
    wait("the fork's claude", || args_line(&rec).is_some());
    assert!(args_line(&rec).unwrap().contains("--resume fake-claude-id --fork-session"), "{:?}", args_line(&rec));
    core.shutdown();
}

#[test]
fn a_closed_session_comes_back_with_its_conversation() {
    let tmp = tempfile::tempdir().unwrap();
    let repo = repo(&tmp);
    let (core, rec, _) = setup(tmp.path());
    assert!(core.reopen_closed().is_err(), "nothing closed yet");
    let shell = core.new_session(NewSession { prompt: String::new(), repo: repo.clone(), worktree: false, name: Some("notes".into()), parent: None }).unwrap();
    let v = new(&core, &repo, "fix it");
    wait("claude to finish its turn", || statuses(&rec, &v.id).len() >= 6);
    core.close(&shell.id);
    core.close(&v.id);
    rec.output.lock().unwrap().clear();

    // the last one closed comes back first: same name, folder and conversation
    let back = core.reopen_closed().unwrap();
    assert_eq!((back.name.as_str(), back.workdir.as_str()), ("fix-it", repo.as_str()));
    wait("claude back on its conversation", || args_line(&rec).is_some_and(|l| l.contains("--resume fake-claude-id")));
    // then the plain terminal, as a plain terminal
    let back = core.reopen_closed().unwrap();
    assert_eq!(back.name, "notes");
    assert_eq!(status_of(&core, &back.id), Status::Shell);
    assert!(core.reopen_closed().is_err());
    core.shutdown();
}

#[test]
fn restarting_claude_brings_back_the_same_conversation_in_its_terminal() {
    let tmp = tempfile::tempdir().unwrap();
    let repo = repo(&tmp);
    let (core, rec, _) = setup(tmp.path());
    let shell = core.new_session(NewSession { prompt: String::new(), repo: repo.clone(), worktree: false, name: None, parent: None }).unwrap();
    let v = new(&core, &repo, "fix it");
    wait("claude to finish its turn", || statuses(&rec, &v.id).ends_with(&[Status::Idle]) && statuses(&rec, &v.id).len() >= 6);
    let old: i32 = std::fs::read_to_string(Path::new(&repo).join(".fake-claude-pid")).unwrap().trim().parse().unwrap();
    rec.output.lock().unwrap().clear();

    core.restart_claude(&v.id).unwrap();
    wait("claude back on its conversation", || args_line(&rec).is_some_and(|l| l.contains("--resume fake-claude-id")));
    assert!(unsafe { libc::kill(old, 0) } != 0, "the old claude still runs");
    wait("the new claude tracked", || status_of(&core, &v.id) == Status::Idle);

    assert!(core.restart_claude(&shell.id).is_err(), "no claude to restart in a plain terminal");
    core.shutdown();
}

#[test]
fn claude_starts_in_the_ansi_theme_petramux_asks_for() {
    let tmp = tempfile::tempdir().unwrap();
    let repo = repo(&tmp);
    let (core, rec, paths) = setup(tmp.path());
    std::fs::write(paths.dir.join("claude-theme"), "light-ansi\n").unwrap();
    let a = new(&core, &repo, "one");
    wait("claude", || args_line(&rec).is_some());
    assert!(args_line(&rec).unwrap().contains(r#"--settings {"theme":"light-ansi"}"#), "{:?}", args_line(&rec));
    core.close(&a.id);
    std::fs::write(paths.dir.join("claude-theme"), "custom:petramux").unwrap();
    rec.output.lock().unwrap().clear();
    let a = new(&core, &repo, "one-live");
    wait("claude", || args_line(&rec).is_some());
    assert!(args_line(&rec).unwrap().contains(r#"--settings {"theme":"custom:petramux"}"#), "{:?}", args_line(&rec));

    // no theme, or anything unexpected in the file: claude starts as the user set it up
    for content in ["", "dark; rm -rf ~"] {
        std::fs::write(paths.dir.join("claude-theme"), content).unwrap();
        rec.output.lock().unwrap().clear();
        let b = new(&core, &repo, "two");
        wait("claude", || args_line(&rec).is_some());
        assert!(!args_line(&rec).unwrap().contains("--settings"), "{:?}", args_line(&rec));
        core.close(&b.id);
    }
    core.close(&a.id);
    core.shutdown();
}

#[test]
fn settings_are_saved_and_survive_a_relaunch() {
    let tmp = tempfile::tempdir().unwrap();
    let (core, _, _) = setup(tmp.path());
    let mut s = core.settings();
    s.notify_done = false;
    s.new_session_folder = Some("/tmp".into());
    core.set_settings(s.clone());
    core.shutdown();
    drop(core);
    let (core2, _, _) = setup(tmp.path());
    assert_eq!(core2.settings(), s);
    core2.shutdown();
}

#[test]
fn a_session_without_a_folder_opens_in_home() {
    let tmp = tempfile::tempdir().unwrap();
    let (core, _, _) = setup(tmp.path());
    let v = new(&core, "", "");
    assert_eq!(v.repo, tmp.path().join("home").display().to_string());
    core.shutdown();
}

#[test]
fn a_helper_that_dies_leaves_rows_to_resume_not_ended() {
    let tmp = tempfile::tempdir().unwrap();
    let repo = repo(&tmp);
    let (core, rec, paths) = setup(tmp.path());
    let v = new(&core, &repo, "fix it");
    wait("claude to finish its turn", || statuses(&rec, &v.id).len() >= 6);
    // the helper goes away (a crash, a kill in Activity Monitor) while the app is open
    let helper = format!("pty-host {}", paths.pty_sock().display());
    assert!(std::process::Command::new("/usr/bin/pkill").args(["-9", "-f", &helper]).status().unwrap().success());
    wait("the row to go asleep", || status_of(&core, &v.id) == Status::Asleep);
    std::thread::sleep(std::time::Duration::from_millis(500)); // Claude's SessionEnd arrives too
    assert_eq!(status_of(&core, &v.id), Status::Asleep);
    let saved = state_json(&paths);
    assert!(saved.contains("\"claudeRunning\": true") && !saved.contains("\"exited\": true"), "{saved}");
    core.detach();
    drop(core);

    let (core2, rec2, _) = setup(tmp.path());
    core2.select(&v.id).unwrap();
    wait("resumed", || args_line(&rec2).is_some_and(|l| l.contains("--resume fake-claude-id")));
    core2.shutdown();
}

#[test]
fn a_session_waiting_on_you_still_says_so_after_a_relaunch() {
    let tmp = tempfile::tempdir().unwrap();
    let repo = repo(&tmp);
    let (core, rec, _) = setup(tmp.path());
    let v = new(&core, &repo, "fix it");
    wait("claude to finish its turn", || statuses(&rec, &v.id).len() >= 6);
    core.write(&v.id, b"/ask\r").unwrap();
    wait("needs you", || status_of(&core, &v.id) == Status::NeedsYou);
    core.detach();
    drop(core);

    let (core2, _, _) = setup(tmp.path());
    assert_eq!(status_of(&core2, &v.id), Status::NeedsYou);
    core2.shutdown();
}

#[test]
fn moving_the_roost_folder_keeps_sessions_running() {
    // the real folder layout, under a throwaway home (in /tmp: socket paths max out at 104 bytes)
    let tmp = tempfile::Builder::new().tempdir_in("/tmp").unwrap();
    let repo = repo(&tmp);
    let home = tmp.path().join("home");
    let old = Paths::new(home.join("Library/Application Support/Roost"));
    let (core, rec, _) = setup_in(tmp.path(), "fake-claude.sh", old.clone());
    let v = new(&core, &repo, "fix it");
    wait("claude to finish its turn", || statuses(&rec, &v.id).len() >= 6);
    core.detach(); // the old app quits; its helper keeps the session
    drop(core);

    petramux_lib::paths::migrate(&home).unwrap();
    // the helper ends its sessions if its socket vanishes: give it time to look
    std::thread::sleep(std::time::Duration::from_millis(1500));
    let new_dir = Paths::new(home.join("Library/Application Support/petramux"));
    assert!(new_dir.state().exists());
    let (core2, rec2, _) = setup_in(tmp.path(), "fake-claude.sh", new_dir);
    assert_eq!(status_of(&core2, &v.id), Status::Idle, "the same session, still running");
    core2.write(&v.id, b"still here\r").unwrap();
    wait("the same claude answering", || rec2.output.lock().unwrap().contains("GOT: still here"));
    core2.shutdown();
}

#[test]
fn a_session_kept_running_redraws_once_the_new_window_sizes_it() {
    let tmp = tempfile::tempdir().unwrap();
    let repo = repo(&tmp);
    let (core, rec, _) = setup(tmp.path());
    let v = new(&core, &repo, "fix it");
    wait("claude to finish its turn", || statuses(&rec, &v.id).len() >= 6);
    core.resize(&v.id, 100, 30);
    wait("drawn at its size", || rec.output.lock().unwrap().contains("REDRAWN"));
    core.detach();
    drop(core);

    // the window is told which terminals come back as replays (it redraws them, see terminals.ts)
    let (core2, rec2, _) = setup(tmp.path());
    assert_eq!(core2.restored(), vec![v.id.clone()]);
    wait("its earlier output, replayed", || args_line(&rec2).is_some());
    let before = rec2.output.lock().unwrap().matches("REDRAWN").count();
    // what the window does: one column narrower, then back a moment later, as resizing it would
    core2.resize(&v.id, 99, 30);
    wait("drawn narrower", || rec2.output.lock().unwrap().matches("REDRAWN").count() > before);
    core2.resize(&v.id, 100, 30);
    wait("claude drawing again", || rec2.output.lock().unwrap().matches("REDRAWN").count() >= before + 2);
    let fresh = new(&core2, &repo, "");
    assert!(!core2.restored().contains(&fresh.id), "only the kept ones");
    core2.shutdown();
}

#[test]
fn a_running_session_survives_the_app_quitting() {
    let tmp = tempfile::tempdir().unwrap();
    let repo = repo(&tmp);
    let (core, rec, _) = setup(tmp.path());
    let v = new(&core, &repo, "fix it");
    wait("claude to finish its turn", || statuses(&rec, &v.id).len() >= 6);
    core.detach(); // quit: the helper keeps the terminal
    drop(core);

    let (core2, rec2, _) = setup(tmp.path());
    assert_eq!(status_of(&core2, &v.id), Status::Idle, "live with Claude, not asleep");
    wait("its earlier output, replayed", || args_line(&rec2).is_some());
    core2.write(&v.id, b"hello again\r").unwrap();
    wait("the same claude answering", || rec2.output.lock().unwrap().contains("GOT: hello again"));
    assert_eq!(rec2.output.lock().unwrap().matches("ARGS: ").count(), 1, "claude was not started again");
    core2.shutdown();
}

#[test]
fn relaunch_reopens_the_terminal_and_resumes_claude() {
    let tmp = tempfile::tempdir().unwrap();
    let repo = repo(&tmp);
    let (core, rec, _) = setup(tmp.path());
    let v = new(&core, &repo, "a");
    wait("SessionStart", || statuses(&rec, &v.id).contains(&Status::Idle));
    core.shutdown();
    drop(core);

    let (core2, rec2, _) = setup(tmp.path());
    assert_eq!(status_of(&core2, &v.id), Status::Asleep);
    core2.select(&v.id).unwrap();
    wait("resume", || args_line(&rec2).is_some_and(|l| l.contains("--resume fake-claude-id")));
    wait("idle again", || statuses(&rec2, &v.id).contains(&Status::Idle));
    core2.shutdown();
}

#[test]
fn relaunch_starts_claude_fresh_when_its_conversation_was_never_saved() {
    let tmp = tempfile::tempdir().unwrap();
    let repo = repo(&tmp);
    let (core, rec, _) = setup(tmp.path());
    let v = new(&core, &repo, "a");
    wait("SessionStart", || statuses(&rec, &v.id).contains(&Status::Idle));
    core.shutdown();
    drop(core);
    std::fs::remove_dir_all(tmp.path().join("home/.claude/projects")).unwrap(); // as if never prompted

    let (core2, rec2, _) = setup(tmp.path());
    core2.select(&v.id).unwrap();
    wait("claude", || args_line(&rec2).is_some());
    assert!(!args_line(&rec2).unwrap().contains("--resume"), "{:?}", args_line(&rec2));
    core2.shutdown();
}

#[test]
fn send_to_an_asleep_claude_restores_it_first() {
    let tmp = tempfile::tempdir().unwrap();
    let repo = repo(&tmp);
    let (core, rec, _) = setup(tmp.path());
    let v = new(&core, &repo, "a");
    wait("SessionStart", || statuses(&rec, &v.id).contains(&Status::Idle));
    core.shutdown();
    drop(core);

    let (core2, rec2, paths2) = setup(tmp.path());
    let req = Request::Send { target: v.name.clone(), text: "ping".into(), from: None };
    let resp = sock::call(&paths2.sock(), &req, Duration::from_secs(20)).unwrap();
    assert!(resp.ok, "{:?}", resp.error);
    wait("delivered", || rec2.output.lock().unwrap().contains("GOT: ") && rec2.output.lock().unwrap().contains("ping"));
    core2.shutdown();
}

#[test]
fn concurrent_selects_of_an_asleep_row_open_it_once() {
    let tmp = tempfile::tempdir().unwrap();
    let repo = repo(&tmp);
    let (core, rec, _) = setup(tmp.path());
    let v = new(&core, &repo, "a");
    wait("SessionStart", || statuses(&rec, &v.id).contains(&Status::Idle));
    core.shutdown();
    drop(core);

    let (core2, rec2, _) = setup(tmp.path());
    let gate = Arc::new(std::sync::Barrier::new(4));
    let threads: Vec<_> = (0..4)
        .map(|_| {
            let (core, gate, id) = (core2.clone(), gate.clone(), v.id.clone());
            std::thread::spawn(move || {
                gate.wait();
                let _ = core.select(&id);
            })
        })
        .collect();
    threads.into_iter().for_each(|t| t.join().unwrap());
    wait("resumed", || args_line(&rec2).is_some());
    std::thread::sleep(Duration::from_millis(800));
    assert_eq!(rec2.output.lock().unwrap().matches("ARGS: ").count(), 1);
    core2.shutdown();
}

#[test]
fn rows_get_unique_names_and_children_record_their_parent() {
    let tmp = tempfile::tempdir().unwrap();
    let repo = repo(&tmp);
    let (core, _rec, _) = setup(tmp.path());
    let mk = |parent: Option<String>| NewSession { prompt: "same".into(), repo: repo.clone(), worktree: false, name: None, parent };
    let a = core.new_session(mk(None)).unwrap();
    let b = core.new_session(mk(Some(a.id.clone()))).unwrap();
    assert_eq!((a.name.as_str(), b.name.as_str()), ("same", "same-2"));
    assert_eq!(b.parent.as_deref(), Some(a.id.as_str()));
    assert_eq!(core.rename(&b.id, "Same").unwrap().name, "Same 2", "clashes ignore case, spaces and dashes");
    core.close(&a.id);
    assert_eq!(core.views().len(), 1);
    core.shutdown();
}

#[test]
fn trust_dialog_marks_a_starting_claude_as_needing_you() {
    let tmp = tempfile::tempdir().unwrap();
    let repo = repo(&tmp);
    let (core, rec, _) = setup_with(tmp.path(), "fake-claude-untrusted.sh");
    let v = new(&core, &repo, "x");
    wait("needs you", || status_of(&core, &v.id) == Status::NeedsYou);
    assert_eq!(*rec.attention.lock().unwrap(), vec!["needs_you"]);
    core.shutdown();
}

#[test]
fn a_missing_folder_is_refused() {
    let tmp = tempfile::tempdir().unwrap();
    let (core, _rec, _) = setup(tmp.path());
    let err = core
        .new_session(NewSession { prompt: "x".into(), repo: "/definitely/not/here".into(), worktree: false, name: None, parent: None })
        .unwrap_err();
    assert!(err.contains("no such folder"), "{err}");
    assert!(core.views().is_empty());
    core.shutdown();
}

#[test]
fn layout_is_stored_and_returned() {
    let tmp = tempfile::tempdir().unwrap();
    let (core, _rec, paths) = setup(tmp.path());
    let tree = serde_json::json!({"split": "row", "ratio": 0.5, "a": {"pane": "x"}, "b": {"pane": "y"}});
    core.save_layout(Some(tree.clone()), Some("y".into()));
    assert_eq!(core.layout(), (Some(tree), Some("y".into())));
    assert!(state_json(&paths).contains("\"focus\": \"y\""));
    core.shutdown();
}

#[test]
fn quitting_keeps_claude_marked_running_for_the_relaunch() {
    let tmp = tempfile::tempdir().unwrap();
    let repo = repo(&tmp);
    let (core, rec, paths) = setup(tmp.path());
    let v = new(&core, &repo, "a");
    wait("idle", || statuses(&rec, &v.id).contains(&Status::Idle));
    core.shutdown();
    std::thread::sleep(Duration::from_millis(2600));
    assert!(state_json(&paths).contains("\"claudeRunning\": true"), "{}", state_json(&paths));
}

#[test]
fn clear_keeps_watching_claude() {
    let tmp = tempfile::tempdir().unwrap();
    let repo = repo(&tmp);
    let (core, rec, paths) = setup(tmp.path());
    let v = new(&core, &repo, "x");
    wait("idle", || statuses(&rec, &v.id).len() >= 6);
    core.send(&v.id, "/clear", None).unwrap();
    wait("new claude id after /clear", || state_json(&paths).contains("fake-clear-id"));
    assert_ne!(status_of(&core, &v.id), Status::Shell);
    let pid = std::fs::read_to_string(Path::new(&repo).join(".fake-claude-pid")).unwrap();
    unsafe { libc::kill(pid.trim().parse().unwrap(), libc::SIGKILL) };
    let start = Instant::now();
    wait("shell after kill", || status_of(&core, &v.id) == Status::Shell);
    assert!(start.elapsed() < Duration::from_millis(3500));
    core.shutdown();
}

#[test]
fn long_prompts_with_control_characters_reach_claude_intact() {
    let tmp = tempfile::tempdir().unwrap();
    let repo = repo(&tmp);
    let (core, rec, _) = setup(tmp.path());
    let prompt = format!("{}\u{15}\u{3}echo INJECTED-$((6*7))\r END-MARKER", "x".repeat(4000));
    let v = new(&core, &repo, &prompt);
    wait("claude started with the whole prompt", || rec.output.lock().unwrap().contains("END-MARKER"));
    wait("idle", || statuses(&rec, &v.id).contains(&Status::Idle));
    assert!(!rec.output.lock().unwrap().contains("INJECTED-42"));
    core.shutdown();
}

#[test]
fn send_refuses_when_claude_is_suspended_and_waits_for_a_starting_one() {
    let tmp = tempfile::tempdir().unwrap();
    let repo = repo(&tmp);
    let (core, rec, _) = setup(tmp.path());
    // Right after `new`, the claude command is still queued: send waits for it.
    let v = new(&core, &repo, "x");
    core.send(&v.id, "early-hello", None).unwrap();
    wait("early message", || rec.output.lock().unwrap().contains("GOT: ") && rec.output.lock().unwrap().contains("early-hello"));
    wait("idle", || statuses(&rec, &v.id).len() >= 6);
    // Ctrl-Z: Claude's pid is alive and the row still says idle, but the shell has the terminal.
    let pid: i32 = std::fs::read_to_string(Path::new(&repo).join(".fake-claude-pid")).unwrap().trim().parse().unwrap();
    unsafe { libc::kill(pid, libc::SIGTSTP) };
    std::thread::sleep(Duration::from_millis(500));
    let err = core.send(&v.id, "echo SENT-$((6*7))", None).unwrap_err();
    assert!(err.contains("isn't running Claude"), "{err}");
    std::thread::sleep(Duration::from_millis(300));
    assert!(!rec.output.lock().unwrap().contains("SENT-42"));
    unsafe { libc::kill(pid, libc::SIGKILL) };
    core.shutdown();
}

#[test]
fn renamed_sessions_keep_their_text_and_the_cli_finds_them_loosely() {
    let tmp = tempfile::tempdir().unwrap();
    let repo = repo(&tmp);
    let (core, _rec, paths) = setup(tmp.path());
    let v = new(&core, &repo, "");
    assert_eq!(core.rename(&v.id, "  My Dev Server 🚀  ").unwrap().name, "My Dev Server 🚀");
    assert!(core.rename(&v.id, "   ").is_err());
    let long = "x".repeat(80);
    assert_eq!(core.rename(&v.id, &long).unwrap().name.chars().count(), 60);
    core.rename(&v.id, "My Dev Server").unwrap();
    let t = Duration::from_secs(5);
    assert!(!sock::call(&paths.sock(), &Request::Stop { target: "nope".into() }, t).unwrap().ok);
    assert!(sock::call(&paths.sock(), &Request::Stop { target: "my-dev-server".into() }, t).unwrap().ok);
    wait("exited", || status_of(&core, &v.id) == Status::Exited);
}


#[test]
fn new_names_never_clash_loosely_with_existing_ones() {
    let tmp = tempfile::tempdir().unwrap();
    let repo = repo(&tmp);
    let (core, _rec, _) = setup(tmp.path());
    let a = new(&core, &repo, "");
    core.rename(&a.id, "Fix It").unwrap();
    let b = core
        .new_session(NewSession { prompt: String::new(), repo: repo.clone(), worktree: false, name: Some("fix it".into()), parent: None })
        .unwrap();
    assert_eq!(b.name, "fix-it-2");
    core.shutdown();
}

#[test]
fn send_after_claude_exits_is_refused_at_once() {
    let tmp = tempfile::tempdir().unwrap();
    let repo = repo(&tmp);
    let (core, rec, _) = setup(tmp.path());
    let v = new(&core, &repo, "x");
    wait("idle", || statuses(&rec, &v.id).len() >= 6);
    core.send(&v.id, "/exit", None).unwrap();
    wait("shell", || status_of(&core, &v.id) == Status::Shell);
    let start = Instant::now();
    assert!(core.send(&v.id, "hi", None).is_err());
    assert!(start.elapsed() < Duration::from_secs(1), "waited {:?}", start.elapsed());
    core.shutdown();
}

#[test]
fn notes_follow_the_conversation_and_failures_end_the_turn() {
    let tmp = tempfile::tempdir().unwrap();
    let repo = repo(&tmp);
    let (core, rec, paths) = setup(tmp.path());
    let v = new(&core, &repo, "x");
    wait("idle", || statuses(&rec, &v.id).len() >= 6);
    core.send(&v.id, "/ask", None).unwrap();
    wait("question", || status_of(&core, &v.id) == Status::NeedsYou);
    assert_eq!(note_of(&core, &v.id).as_deref(), Some("Which database?"));
    core.send(&v.id, "/turn", None).unwrap();
    wait("reply note", || note_of(&core, &v.id).as_deref() == Some("Edited edited.txt."));
    assert!(state_json(&paths).contains("Edited edited.txt."));
    assert_eq!(core.diff(&v.id, "turn").map(|d| d.text), Err(format!("Not a git repository.\n{repo}"))); // even after a turn, saying where
    core.send(&v.id, "/fail", None).unwrap();
    wait("failure note", || note_of(&core, &v.id).as_deref() == Some("⚠ rate limit"));
    assert_eq!(status_of(&core, &v.id), Status::Idle);
    core.send(&v.id, "/exit", None).unwrap();
    wait("note cleared with claude gone", || status_of(&core, &v.id) == Status::Shell && note_of(&core, &v.id).is_none());
    core.shutdown();
}

#[test]
fn a_turn_that_edits_a_file_shows_in_the_turn_diff() {
    let tmp = tempfile::tempdir().unwrap();
    let repo = repo(&tmp);
    std::process::Command::new("/usr/bin/git").args(["init", "-q"]).current_dir(&repo).status().unwrap();
    let (core, rec, _) = setup(tmp.path());
    let v = new(&core, &repo, "x");
    wait("idle", || statuses(&rec, &v.id).len() >= 6);
    // no turn yet: every change since the last commit, saying so
    let before = core.diff(&v.id, "turn").unwrap();
    assert!(before.whole && before.text.contains(".fake-claude-pid"), "{before:?}");
    assert_eq!(before.dir, repo);
    core.send(&v.id, "/turn", None).unwrap();
    wait("turn done", || note_of(&core, &v.id).as_deref() == Some("Edited edited.txt."));
    let d = core.diff(&v.id, "turn").unwrap();
    assert!(!d.whole, "the turn's own diff");
    assert!(d.text.contains("+++ b/edited.txt") && d.text.contains("+changed") && !d.text.contains(".fake-claude-pid"), "{d:?}");
    assert!(core.diff(&v.id, "all").unwrap().text.contains(".fake-claude-pid"));
    core.shutdown();
}

#[test]
fn esc_ends_a_turn_that_hooks_never_close() {
    let tmp = tempfile::tempdir().unwrap();
    let repo = repo(&tmp);
    let (core, rec, _) = setup(tmp.path());
    let v = new(&core, &repo, "x");
    wait("idle", || statuses(&rec, &v.id).len() >= 6);
    core.send(&v.id, "/ask", None).unwrap();
    wait("question", || status_of(&core, &v.id) == Status::NeedsYou);
    core.write(&v.id, b"\x1b[A").unwrap(); // an arrow key is not Esc
    std::thread::sleep(Duration::from_millis(200));
    assert_eq!(status_of(&core, &v.id), Status::NeedsYou);
    core.write(&v.id, b"\x1b").unwrap();
    wait("idle after esc", || status_of(&core, &v.id) == Status::Idle);
    core.shutdown();
}

fn wait_long(what: &str, secs: u64, mut ok: impl FnMut() -> bool) {
    let end = Instant::now() + Duration::from_secs(secs);
    while !ok() {
        assert!(Instant::now() < end, "timed out waiting for {what}");
        std::thread::sleep(Duration::from_millis(200));
    }
}

/// Real Claude with the real login (two short turns), in a throwaway `src-tauri/target/smoke-repo`.
/// `ROOST_TEST_CLAUDE=<path to claude> cargo test --test flow real_claude -- --ignored --nocapture`
#[test]
#[ignore]
fn real_claude_reports_notes_questions_and_turn_snapshots() {
    let claude = PathBuf::from(std::env::var("ROOST_TEST_CLAUDE").expect("set ROOST_TEST_CLAUDE"));
    let tmp = tempfile::tempdir().unwrap();
    let repo = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("target").join("smoke-repo");
    let _ = std::fs::remove_dir_all(&repo);
    std::fs::create_dir_all(&repo).unwrap();
    std::process::Command::new("/usr/bin/git").args(["init", "-q"]).current_dir(&repo).status().unwrap();
    let paths = Paths::new(tmp.path().join("support"));
    let mut env = Env::new();
    for k in ["PATH", "HOME", "USER", "LANG"] {
        if let Ok(v) = std::env::var(k) {
            env.insert(k.into(), v);
        }
    }
    let rec = Arc::new(Rec::default());
    let core = Core::new(
        Setup {
            paths: paths.clone(),
            env,
            claude: Some(claude),
            roost_bin: PathBuf::from(env!("CARGO_BIN_EXE_petramux")),
            shell: PathBuf::from("/bin/zsh"),
        },
        rec.clone(),
    );
    sock::serve(&paths.sock(), core.handler(), Some(PathBuf::from(env!("CARGO_BIN_EXE_petramux")))).unwrap();
    let repo_s = repo.display().to_string();
    let v = new(&core, &repo_s, "reply with exactly: hi");
    // A folder Claude hasn't seen gets its trust question first ("No, exit" is chosen): answered
    // as you would, ↓ to "Yes, I trust this folder" and Enter.
    wait_long("claude to start", 60, || {
        status_of(&core, &v.id) == Status::NeedsYou || statuses(&rec, &v.id).contains(&Status::Working)
    });
    if status_of(&core, &v.id) == Status::NeedsYou {
        std::thread::sleep(Duration::from_secs(1)); // the question takes keys once it's drawn
        core.write(&v.id, b"\x1b[B").unwrap();
        std::thread::sleep(Duration::from_millis(300));
        core.write(&v.id, b"\r").unwrap();
    }
    wait_long("the reply as the note", 120, || {
        note_of(&core, &v.id).is_some_and(|n| n.to_lowercase().starts_with("hi")) && status_of(&core, &v.id) == Status::Idle
    });
    assert!(statuses(&rec, &v.id).contains(&Status::Working), "the turn never showed as working");
    assert_eq!(core.diff(&v.id, "turn").map(|d| d.text), Ok(String::new()));
    std::fs::write(repo.join("later.txt"), "x\n").unwrap();
    assert!(core.diff(&v.id, "turn").unwrap().text.contains("+++ b/later.txt"));

    core.send(&v.id, "Use the AskUserQuestion tool to ask me whether I prefer red or blue.", None).unwrap();
    wait_long("the question", 120, || status_of(&core, &v.id) == Status::NeedsYou);
    let note = note_of(&core, &v.id).unwrap_or_default();
    assert!(note.ends_with('?') && note != "Claude has a question", "the question itself: {note}");
    core.write(&v.id, b"\x1b").unwrap();
    wait_long("the turn to end", 60, || status_of(&core, &v.id) == Status::Idle);
    core.send(&v.id, "/exit", None).unwrap();
    wait_long("back to the shell", 30, || status_of(&core, &v.id) == Status::Shell);
    core.shutdown();
    let _ = std::fs::remove_dir_all(&repo);
}

#[test]
fn workspace_chat_reaches_whoever_it_names_once_their_turn_is_over() {
    let tmp = tempfile::tempdir().unwrap();
    let repo = repo(&tmp);
    let (core, rec, paths) = setup(tmp.path());
    let t = Duration::from_secs(5);
    let a = new(&core, &repo, "alpha");
    let b = new(&core, &repo, "beta");
    let c = new(&core, &repo, "gamma");
    let shell = new(&core, &repo, "");
    for v in [&a, &b, &c] {
        wait("idle", || statuses(&rec, &v.id).len() >= 6);
    }
    let pane = |id: &str| serde_json::json!({ "pane": id });
    let row = |x, y| serde_json::json!({ "split": "row", "ratio": 0.5, "a": x, "b": y });
    let layout = serde_json::json!({ "spaces": [row(row(pane(&a.id), pane(&b.id)), row(pane(&c.id), pane(&shell.id)))], "popped": [] });
    core.save_layout(Some(layout), None);
    let chats = core.chats();
    assert_eq!((chats.len(), chats[0].name.as_str()), (1, "alpha"));
    assert_eq!(chats[0].members, [a.id.clone(), b.id.clone(), c.id.clone(), shell.id.clone()]);
    assert_eq!(rec.chats.lock().unwrap().last().unwrap(), &chats);

    // @name from you: only beta gets it, all of it; and it's in the log and the window
    let say = |from: &str, text: &str| Request::Say { from: Some(from.into()), text: text.into() };
    core.say_user(&chats[0].id, "@beta take a look\nat both lines").unwrap();
    wait("beta's message", || out_of(&rec, &b.id).contains("GOT: at both lines"));
    assert!(out_of(&rec, &b.id).contains("[#alpha from user] @beta take a look"));
    std::thread::sleep(Duration::from_millis(300));
    for other in [&a, &c, &shell] {
        assert!(!out_of(&rec, &other.id).contains("take a look"), "{}", other.name);
    }
    assert_eq!(rec.chat.lock().unwrap().last().unwrap().text, "@beta take a look\nat both lines");

    // mid-turn: it waits for the turn to end
    core.send(&b.id, "/work", None).unwrap();
    wait("beta working", || status_of(&core, &b.id) == Status::Working);
    core.say_user(&chats[0].id, "@beta when you're free").unwrap();
    std::thread::sleep(Duration::from_millis(600));
    assert!(!out_of(&rec, &b.id).contains("when you're free"), "not mid-turn");
    core.send(&b.id, "/turn", None).unwrap();
    wait("handed over as the turn ends", || out_of(&rec, &b.id).contains("[#alpha from user] @beta when you're free"));
    assert!(out_of(&rec, &b.id).contains("\"decision\":\"block\""), "it carries on with it");
    core.send(&b.id, "/again", None).unwrap();
    wait("beta idle", || status_of(&core, &b.id) == Status::Idle);

    // no @: logged, delivered to no one; @all from you: every Claude, not the plain terminal
    core.say_user(&chats[0].id, "just thinking out loud").unwrap();
    core.say_user(&chats[0].id, "@all stand up").unwrap();
    for v in [&a, &b, &c] {
        wait("@all", || out_of(&rec, &v.id).contains("[#alpha from user] @all stand up"));
    }
    assert!(!out_of(&rec, &shell.id).contains("stand up"), "a plain terminal never gets a paste");
    assert!(!rec.output.lock().unwrap().contains("out loud"));

    // the log, newest last, as the CLI reads it
    let r = sock::call(&paths.sock(), &Request::Chat { from: Some(c.id.clone()), tail: 3 }, t).unwrap();
    let texts: Vec<String> = r.messages.unwrap().into_iter().map(|m| format!("{}: {}", m.from, m.text)).collect();
    // more than the tail: gamma hasn't read any of it yet
    assert_eq!(texts, ["user: @beta take a look\nat both lines", "user: @beta when you're free", "user: just thinking out loud", "user: @all stand up"]);
    assert_eq!((r.name.as_deref(), r.unread), (Some("alpha"), Some(4)));
    let r = sock::call(&paths.sock(), &Request::Chat { from: Some(c.id.clone()), tail: 2 }, t).unwrap();
    assert_eq!((r.messages.unwrap().len(), r.unread), (2, Some(0)), "read now: just the tail");

    // a session's own post is for the room: it reaches no one
    assert!(sock::call(&paths.sock(), &say(&c.id, "@beta from gamma"), t).unwrap().ok);
    std::thread::sleep(Duration::from_millis(400));
    assert!(!out_of(&rec, &b.id).contains("from gamma"));
    // a session posts too often: refused
    for i in 0..4 {
        assert!(sock::call(&paths.sock(), &say(&c.id, &format!("note {i}")), t).unwrap().ok);
    }
    let r = sock::call(&paths.sock(), &say(&c.id, "one too many"), t).unwrap();
    assert!(!r.ok && r.error.unwrap().contains("slow down"));
    // outside a workspace: refused
    core.save_layout(Some(serde_json::json!({ "spaces": [pane(&a.id)], "popped": [&b.id] })), None);
    let r = sock::call(&paths.sock(), &say(&b.id, "@alpha hi"), t).unwrap();
    assert!(!r.ok && r.error.unwrap().contains("isn't in a workspace"));
    core.shutdown();
}

#[test]
fn a_chat_survives_a_relaunch_and_older_layouts_get_one() {
    let tmp = tempfile::tempdir().unwrap();
    let repo = repo(&tmp);
    let (core, _, paths) = setup(tmp.path());
    let a = new(&core, &repo, "");
    let b = new(&core, &repo, "");
    let layout = serde_json::json!({ "spaces": [{ "split": "row", "ratio": 0.5, "a": { "pane": a.id }, "b": { "pane": b.id } }] });
    core.save_layout(Some(layout), None);
    let chat = core.chats()[0].clone();
    core.say_user(&chat.id, "remember me").unwrap();
    core.shutdown();
    drop(core);
    let (core, _, _) = setup(tmp.path());
    assert_eq!(core.chats(), [chat.clone()], "same chat after a relaunch");
    assert_eq!(core.chat_log(&chat.id, 5)[0].text, "remember me");
    core.shutdown();
    drop(core);
    // a state saved before chats existed
    let mut st: serde_json::Value = serde_json::from_str(&state_json(&paths)).unwrap();
    st.as_object_mut().unwrap().remove("chats");
    std::fs::write(paths.state(), st.to_string()).unwrap();
    let (core, _, _) = setup(tmp.path());
    assert_eq!(core.chats()[0].members, [a.id, b.id]);
    core.shutdown();
}

#[test]
fn a_working_session_reads_chat_through_its_hooks_instead_of_a_paste() {
    let tmp = tempfile::tempdir().unwrap();
    let repo = repo(&tmp);
    let (core, rec, _) = setup(tmp.path());
    let a = new(&core, &repo, "alpha");
    let b = new(&core, &repo, "beta");
    for v in [&a, &b] {
        wait("idle", || statuses(&rec, &v.id).len() >= 6);
    }
    let pane = |id: &str| serde_json::json!({ "pane": id });
    core.save_layout(Some(serde_json::json!({ "spaces": [{ "split": "row", "ratio": 0.5, "a": pane(&a.id), "b": pane(&b.id) }] })), None);
    core.send(&b.id, "/work", None).unwrap();
    wait("beta working", || status_of(&core, &b.id) == Status::Working);

    // after its next tool call, Claude is handed the message as context
    let chat = core.chats()[0].id.clone();
    core.say_user(&chat, "@beta mid-turn news").unwrap();
    std::thread::sleep(Duration::from_millis(400));
    core.send(&b.id, "/tool", None).unwrap();
    wait("context from the hook", || out_of(&rec, &b.id).contains("additionalContext"));
    let out = out_of(&rec, &b.id);
    assert!(out.contains("[#alpha from user] @beta mid-turn news"), "{out}");
    assert!(out.contains("\"hookEventName\":\"PostToolUse\""), "{out}");

    // about to stop with a message waiting: it carries on with it, still working
    core.say_user(&chat, "@beta one more thing").unwrap();
    std::thread::sleep(Duration::from_millis(400));
    core.send(&b.id, "/stop", None).unwrap();
    wait("the stop is blocked", || out_of(&rec, &b.id).contains("\"decision\":\"block\""));
    assert!(out_of(&rec, &b.id).contains("one more thing"));
    std::thread::sleep(Duration::from_millis(500));
    assert_eq!(status_of(&core, &b.id), Status::Working, "it goes on with the message");

    // nothing waiting: a stop is a stop, and the hooks say nothing
    let before = out_of(&rec, &b.id).matches("hookEventName").count();
    core.send(&b.id, "/again", None).unwrap();
    wait("idle", || status_of(&core, &b.id) == Status::Idle);
    core.send(&b.id, "/tool", None).unwrap();
    std::thread::sleep(Duration::from_millis(500));
    assert_eq!(out_of(&rec, &b.id).matches("hookEventName").count(), before);
    assert_eq!(out_of(&rec, &b.id).matches("mid-turn news").count(), 1, "each message once, never pasted as well");
    core.shutdown();
}

#[test]
fn sessions_message_each_other_with_claude_and_the_chat_shows_it() {
    let tmp = tempfile::tempdir().unwrap();
    let repo = repo(&tmp);
    let (core, rec, _) = setup(tmp.path());
    let a = new(&core, &repo, "alpha");
    let b = new(&core, &repo, "beta");
    for v in [&a, &b] {
        wait("idle", || statuses(&rec, &v.id).len() >= 6);
    }
    let pane = |id: &str| serde_json::json!({ "pane": id });
    core.save_layout(Some(serde_json::json!({ "spaces": [{ "split": "row", "ratio": 0.5, "a": pane(&a.id), "b": pane(&b.id) }] })), None);
    let chat = core.chats()[0].id.clone();
    let texts = || core.chat_log(&chat, 50).into_iter().map(|m| format!("{}: {}", m.from, m.text)).collect::<Vec<_>>();
    // Claude goes by its session's name, so SendMessage's names are the chat's
    assert!(out_of(&rec, &a.id).contains("--name alpha"), "{}", out_of(&rec, &a.id));

    // a message one session sends another (Claude delivers it): shown in the chat, never pasted
    core.send(&a.id, "/send beta|hi from alpha", None).unwrap();
    wait("in the chat", || texts().contains(&"alpha: @beta hi from alpha".to_string()));
    std::thread::sleep(Duration::from_millis(300));
    assert!(!out_of(&rec, &b.id).contains("[#alpha"), "nothing pasted");

    // past the pause: refused, and the chat says why, once
    let mut s = core.settings();
    s.chat_pause_after = 2;
    core.set_settings(s);
    core.send(&a.id, "/send beta|two", None).unwrap();
    wait("two", || texts().contains(&"alpha: @beta two".to_string()));
    core.send(&a.id, "/send beta|three", None).unwrap();
    wait("refused", || out_of(&rec, &a.id).contains("\"permissionDecision\":\"deny\""));
    std::thread::sleep(Duration::from_millis(300));
    assert!(!texts().iter().any(|t| t.ends_with("three")));
    assert!(texts().last().unwrap().starts_with("petramux: 2 messages between sessions"), "{:?}", texts());

    // you post: they may talk again
    core.say_user(&chat, "go on").unwrap();
    core.send(&a.id, "/send beta|four", None).unwrap();
    wait("four", || texts().contains(&"alpha: @beta four".to_string()));
    core.shutdown();
}

#[test]
fn office_agents_share_the_parent_shell_but_have_independent_activity() {
    let tmp = tempfile::tempdir().unwrap();
    let (core, rec, paths) = setup(tmp.path());
    let parent = new(&core, &repo(&tmp), "review");
    wait("Claude stopped", || statuses(&rec, &parent.id).len() >= 6);
    let hook = |event: &str, payload: serde_json::Value| {
        let request = Request::Hook { session: parent.id.clone(), event: event.into(), payload };
        let result = sock::call(&paths.sock(), &request, Duration::from_secs(2)).unwrap();
        assert!(result.ok && result.hook.is_none());
    };
    use serde_json::json;
    wait("Office saw the first finish", || rec.cues.lock().unwrap().iter().any(|(_, c)| c == "finished"));
    rec.cues.lock().unwrap().clear();
    hook("UserPromptSubmit", json!({"prompt":"test"}));
    let test = json!({"tool_name":"Bash","tool_input":{"command":"bun test"}});
    hook("PreToolUse", test.clone());
    hook("PostToolUse", test);
    hook("Stop", json!({}));
    hook("Stop", json!({}));
    hook("Notification", json!({"notification_type":"permission_prompt","message":"Waiting"}));
    hook("SubagentStart", json!({"session_id":"old","agent_id":"old","agent_type":"Test"}));
    for id in ["first", "second"] {
        hook("SubagentStart", json!({"session_id":"fake-claude-id","agent_id":id,"agent_type":"Explore"}));
    }
    hook("PostToolUse", json!({"agent_id":"first","tool_name":"Read","tool_input":{"file_path":"a.ts"}}));
    hook("SubagentStop", json!({"agent_id":"second","last_assistant_message":"finished second"}));
    let expected = ["thinking", "testing", "passed", "finished"].map(|cue| (parent.id.clone(), cue.to_string()));
    assert_eq!(rec.cues.lock().unwrap().as_slice(), &expected);
    let views = core.views();
    assert_eq!(views.len(), 1);
    assert_eq!(views[0].status, Status::NeedsYou);
    assert_eq!(views[0].note.as_deref(), Some("Waiting"));
    assert_eq!(views[0].subagents.len(), 2);
    assert_eq!(views[0].subagents[0].activity, "Read · a.ts");
    assert!(views[0].subagents[1].done);
    assert_eq!(core.subagent_log(&parent.id, "second").unwrap()[0].text, "finished second");
    assert!(core.subagent_log("other", "second").is_err());
    assert!(!state_json(&paths).contains("finished second"));
    hook("SessionStart", json!({"source":"clear","session_id":"new-id"}));
    assert!(core.views()[0].subagents.is_empty());
    core.shutdown();
}

#[test]
fn office_reply_checks_the_current_prompt_and_targets_only_its_session() {
    let tmp = tempfile::tempdir().unwrap();
    let (core, rec, _) = setup(tmp.path());
    let v = new(&core, &repo(&tmp), "x");
    wait("idle", || statuses(&rec, &v.id).len() >= 6);
    let current = || core.views().into_iter().find(|a| a.id == v.id).unwrap();
    let q = current();
    assert_eq!(q.status, Status::Idle);
    assert!(core.office_reply(&v.id, q.since - 1, q.status, q.note.clone(), "bad").is_err());
    assert!(core.office_reply(&v.id, q.since, q.status, Some("stale".into()), "bad").is_err());
    assert!(core.office_reply(&v.id, q.since, q.status, q.note.clone(), "bad\x1b").is_err());
    core.office_reply(&v.id, q.since, q.status, q.note, "/ask").unwrap();
    wait("question", || status_of(&core, &v.id) == Status::NeedsYou);
    let q = current();
    assert!(core.office_reply(&v.id, q.since, q.status, q.note, "no").is_err());
    core.send(&v.id, "/turn", None).unwrap();
    wait("reply", || status_of(&core, &v.id) == Status::Idle);
    let q = current();
    core.write(&v.id, b"unsubmitted draft").unwrap();
    assert!(core.office_reply(&v.id, q.since, q.status, q.note, "no").is_err());
    core.shutdown();
}
