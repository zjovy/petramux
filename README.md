# petramux

A macOS terminal manager built for working with Claude Code.

Every session is a real terminal (a login shell). Run `claude` in it, or anything else.
petramux follows Claude in each one and tells you which sessions are working, which are
waiting on you, and what changed, while sessions keep running across quits, restarts and
updates.

## What it does

- **Sessions that keep running.** A small background helper owns every terminal, so quitting
  or updating the app never stops a session. Reopen and everything is where you left it.
- **Status at a glance.** A dot per session: working, needs you, done. A one-line note says
  what Claude is doing or asking. A notification when a session needs you or finishes, and
  ⌘J jumps to the next one that needs you.
- **Agent office.** Click **Office** or press ⌘⇧A to see a pixel-art desk for every session
  across workspaces. Hover for the latest activity, then click to type in that session's
  terminal. Green bars mean working, a pause symbol means idle, and Zz means asleep.
  A question mark means it needs you. A check marks an unread finish. Desks marked ↗
  bring their own window forward. Office hides the sidebar and keeps the workspace’s
  terminal splits visible. Press ⌘B to bring the sidebar back. Drag the divider to
  resize the office, or double-click it to reset its width. The floor fits desks,
  helpers and furniture to the available space. Auto columns let the room use
  extra columns before shrinking desks. Very crowded rooms still scroll.
  Sessions in one workspace share a named table. A light moves between paired monitors
  while both sessions are working. Drag characters or use ⌥← and ⌥→ to reorder seats
  within a table. Moving a session past another workspace moves its whole table.
  Drop on **+ Join** to move just that session into the other workspace. Drag the
  office divider all the way left for a compact character strip.
- **Inside the office.** Click **Needs you** to see pending prompts across workspaces,
  oldest first. Click a prompt to open its terminal. When no one is waiting, the same
  button shows session activity. Right-click a character to change its outfit, desk,
  personality or favorite drink, rename the session, fork it or pop it out.
- **Sofa breaks.** Idle characters sometimes stretch their legs or sit on a free sofa.
  These visits never send messages. Drag a working or idle Claude session onto a
  highlighted sofa to send “Please take a break at a safe stopping point and wait for
  my next message.” A temporary sofa appears during the drag if there’s no free sofa
  in view. Claude decides when to stop. Clicking the desk brings the character back
  and opens the terminal, where you can ask Claude to resume.
- **Idle play.** After 20 seconds idle, a character may wander off to sip at a water
  fountain, press the bar on a bench press or juggle a soccer ball. Two at the ball pass
  it back and forth. Up to three are away at once. When their session starts working or
  needs you, they jog straight back. Click one at play to open its terminal. Water
  coolers double as fountains, and **Auto decor** adds a bench and a ball where the
  floor has room. Play never sends messages, and it stops with **Pause motion**.
- **Customize.** Preview a theme, lighting and weather in the room, or turn on **Pause
  motion**. Switch to **Layout** to drag furniture and tables around the room. Click
  an item to add it, then use the arrows to move it. **Auto decor** fills gaps around
  your furniture. **Undo** reverses a change, **Done** saves and **Cancel** discards
  the preview. Each completed turn earns a coin. A water fountain, bench press or
  soccer ball costs 3 coins. Removing furniture refunds its cost.
  Drag the coffee machine, plant and cat to swap their places. Click the machine for
  coffee or the cat for a heart.
- **Live reactions.** Claude hooks trigger coding, thinking, and test animations. Test
  reactions cover recognized foreground commands such as `bun test`, `cargo test`
  and `pytest`. They reflect the tool outcome. Piped commands, scripts that wrap
  other commands, and tests run outside Claude may have no reaction.
- **Reply from a desk.** Hover over a character and click **Reply**. Use **Context**
  to see a terminal preview and token usage. Drop a file on a desk to add its path
  to the draft. When the system withholds the path, Petramux saves a local copy as
  it does for terminal drops. Press ⌘Enter or click **Send**. Escape keeps the draft
  for that session in this window. Handle permission requests and menus directly
  in the terminal.
- **Activity.** File bubbles show the basename reported by Claude. Place an activity
  monitor to see recent test, build and GitHub CLI command results. These follow
  observed hooks, so a successful PR lookup alone says nothing about CI health.
- **Subagents.** Claude's subagents appear at small desks under their parent. Move them
  within that group, or drag the parent to move everyone together. Click a small desk
  for a read-only transcript of messages and tool calls. Esc returns to the terminal.
  The results button keeps the latest 12 finishes per session in memory until Claude
  exits, you clear its conversation, or Petramux quits. Large transcripts show recent
  activity. When no transcript is available, the final report can still appear.
  Start or restart Claude in the updated app to load the new hooks.
- **One place per session.** Claude Code's background sessions are off here: no `/background`,
  and `/exit` ends Claude instead of handing the session to Claude's background service.
- **Workspaces and splits.** Split panes freely, drag panes and sidebar rows to rearrange (drop a
  row on another session's row to put them in one workspace),
  keep several workspaces, zoom a pane to fill the window, or drag a session out into a
  window of its own.
- **Workspace chat.** The sessions in a workspace share a chat (⌘⇧C opens it beside the
  panes). Sessions talk to each other with Claude Code's own messaging (SendMessage), which
  wakes the one they write to; petramux starts each Claude under its session's name, so those
  names are the sidebar's, and shows every such message in the chat. You type in the panel: a
  message that names sessions (`@name`, or `@all`) reaches them, as the next prompt of an idle
  one or after the next tool call of a working one (or as it's about to stop, and carries on
  with it). One without an @ reaches no one, and neither does a session's `petramux say`: both
  are for the room. Each session may post five messages a minute, and after fifty messages
  between sessions with none from you (Settings → General; 0 never pauses), their messages are
  refused until you post. Double-click the chat's name to rename it. The log is kept in the
  app's folder, under `chats/`.
- **Diffs.** ⌘G opens what Claude changed in its last turn (or since the last commit) beside
  the session, in the folder Claude is actually working in, worktrees included.
- **Fork.** ⌘⇧F copies a conversation into a new pane beside it.
- **Restart Claude in place.** A session's **restart** button stops Claude and resumes the same
  conversation in its terminal. When Claude Code updates itself, sessions still on the old
  version show **update** instead, and restart on their own once they've sat idle a minute with
  nothing typed since their last turn.
- **Terminal comforts.** Find (⌘F), ⌘-click to open links and file paths, ⇧↩ for a new line
  in Claude's prompt, macOS line editing (⌘⌫, ⌥←, …), a command palette (⌘⇧P).
- **A welcome sheet.** The first launch shows what you can drag and the keys worth knowing;
  ⌘⇧P → Welcome brings it back.
- **Themes.** 460+ terminal themes (⌥⌘T), your Ghostty config's theme and fonts, and the
  Petra, Petra Light, Linear Dark and Linear Light themes. Claude's own colors follow the theme.
- **Updates in place.** When a newer build is ready, a "Restart to update" button appears;
  sessions keep running through it.

## Install

You need macOS (Apple silicon or Intel) and [Claude Code](https://claude.com/claude-code)
2.1.296 or later.

1. Download the latest `petramux-….dmg` from
   [Releases](https://github.com/zjovy/petramux/releases/latest).
2. Open it and drag **petramux** to Applications.
3. Open petramux. The first time, macOS says it can't check the app, because it isn't signed
   with an Apple developer account: open **System Settings → Privacy & Security** and click
   **Open Anyway** (once).

From 0.2.6 on, petramux updates itself: it checks for a new release when it opens and every
few hours, downloads it in the background, and shows **Restart to update** in the sidebar (your
sessions keep running). Quitting and reopening installs it too. To get to 0.2.6 from an older
version, quit petramux, install the new download the same way, and open it again.

### From source

For working on petramux, or to always run the latest code. You also need
[bun](https://bun.sh), the Rust toolchain ([rustup](https://rustup.rs)) and Xcode's command
line tools (`xcode-select --install`).

```sh
git clone git@github.com:zjovy/petramux.git
cd petramux
bun install
bun run tauri build
scripts/install.sh
```

`scripts/install.sh` copies the build to `/Applications/petramux.app` and opens it; your
sessions keep running if petramux was already open. After that, rebuilding is enough: the app
notices the new build and shows **Restart to update**.

`scripts/release.sh` builds the download (one app for Apple silicon and Intel) and publishes
it as a GitHub release, with the signed update and `latest.json` that running copies check;
bump the version in `src-tauri/tauri.conf.json` first. It signs with
`~/.tauri/petramux-updater.key`, whose public half is in `tauri.conf.json`: keep a backup, since
without it no running copy will take another update.

## Keyboard shortcuts

| Keys | |
|---|---|
| ⌘N | New terminal |
| ⌥⌘N | New terminal under the focused session (its child) |
| ⌘O | Resume a past conversation from this folder |
| ⌘⇧F | Fork the conversation into a pane beside it |
| ⌘G | What Claude changed (diff pane) |
| ⌘J | Next session that needs you, then the next unread |
| ⌘⇧R | Rename the session |
| ⌘W | Close the pane (ends its session) |
| ⌘⇧T | Bring back the last closed session (its conversation too) |
| ⌘F | Find in the terminal |
| ⌘K | Clear the terminal and its scrollback |
| ⌘D / ⌘⇧D | Split right / down with a new terminal |
| ⌘⌥ arrows | Focus the pane that way |
| ⌘⇧↩ | Zoom the pane to fill the window, and back |
| ⌘⇧W | Move the pane into a workspace of its own |
| ⌘⇧C | Workspace chat |
| ⌘⇧O | Open the pane in a window of its own (or drag it out of the window) |
| ⌘1…9 | Go to workspace 1 to 9 |
| ⌘B | Collapse or expand the sidebar |
| ⌥⌘T | Choose a theme |
| ⌘= / ⌘- / ⌘0 | Bigger, smaller, default text |
| ⌘⇧P | All commands and sessions |
| ⌘, | Settings |
| ⌘/ | Keyboard shortcuts |
| ⌘Q | Quit (sessions keep running, unless Settings says otherwise) |

In a terminal: ⇧↩ new line, ⌘⌫ / ⌘⌦ delete to the start / end of the line, ⌥⌫ / ⌥⌦ delete a
word, ⌘← / ⌘→ start / end of the line, ⌥← / ⌥→ back / forward a word (⌃ works as ⌥ for
these, as on Windows), ⌘-click opens a link or
file path.

## The `petramux` command

The app links `~/.local/bin/petramux`. Claude sessions inside petramux can use it to start and
talk to sibling sessions:

```sh
petramux new "<prompt>" [--worktree NAME] [--cwd DIR] [--name NAME]
petramux ls [--json]
petramux send <name|id> "<text>"
petramux stop <name|id>
petramux say "<text>"        # post to your workspace's chat (for you to read)
petramux chat [--tail N]     # read it: the last 20 messages, and all you haven't read
```

## Settings and themes

- **Settings (⌘,):** the folder new terminals open in, whether Quit keeps sessions running,
  notifications, the terminal font and size, and the keyboard shortcut list.
- **Themes:** petramux reads your Ghostty config (`~/.config/ghostty/config`) for its theme,
  fonts and colors; a theme picked with ⌥⌘T takes precedence. "Petra (light/dark, follows
  macOS)" switches with your Mac's appearance.

## How it works

- **App:** [Tauri 2](https://tauri.app). The Rust side (`src-tauri/src`) runs sessions and
  tracks Claude; the window (`src`) is TypeScript with [xterm.js](https://xtermjs.org).
- **Terminal helper:** `petramux pty-host`, a background process that owns every terminal so
  they outlive the app. The app connects to it over a Unix socket that serves only petramux.
- **Following Claude:** in petramux's terminals, `claude` runs through a small wrapper that
  adds petramux's Claude Code plugin; its hooks report each turn, question and finish.
  Background jobs report through their records in `~/.claude/jobs`.
- **Data:** `~/Library/Application Support/petramux` (sessions, layout, the helper's socket,
  the wrapper and plugin). petramux doesn't change your Claude Code or Ghostty settings. It
  adds one Claude theme, `~/.claude/themes/petramux.json`, which its sessions use so Claude's
  colors follow the terminal theme between light and dark, even in sessions already running.

## Development

```sh
bun run tauri dev                 # run the app with live reload
bun test                          # frontend tests
cd src-tauri && cargo test        # Rust tests (a fake claude stands in for the real one)
```

One test runs the real Claude Code (two short turns, so it uses your login):

```sh
cd src-tauri
ROOST_TEST_CLAUDE=$(command -v claude) cargo test --test flow real_claude -- --ignored --nocapture
```

## Credits

Terminal themes from [iTerm2-Color-Schemes](https://github.com/mbadolato/iTerm2-Color-Schemes)
(MIT, see `src-tauri/themes/LICENSE`). JetBrains Mono (SIL Open Font License) is bundled as the
default font.
