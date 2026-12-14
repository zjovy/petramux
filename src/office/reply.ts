import { api, type View } from "../api";
import { pathsFromUris, safeName } from "../drop";
import { button, text, type Actions } from "./controls";

export const canReply = (v: View) => v.status === "working" || v.status === "idle";
export function samePrompt(target: View, current: View | undefined) {
  return (
    !!current &&
    current.id === target.id &&
    current.since === target.since &&
    current.status === target.status &&
    current.note === target.note
  );
}

// One inline composer. A draft is local to this window and follows its session ID,
// including while another session's terminal has the keyboard.
export function replies(panel: HTMLElement, actions: Actions, lookup: (id: string) => View | undefined) {
  const drafts = new Map<string, string>();
  const buttons = new Map<string, HTMLButtonElement>();
  const pending = new Set<string>();
  const el = document.createElement("section");
  el.className = "office-compose office-drawer";
  el.hidden = true;
  panel.querySelector(".office-footer")!.before(el);
  const header = text(el, "header", "");
  const target = button(header, "", () => {
    if (view) {
      const id = view.id;
      close();
      actions.select(id);
    }
  });
  target.title = "Open terminal";
  const context = button(header, "Context", () => showContext());
  context.setAttribute("aria-expanded", "false");
  button(header, "×", () => close(true)).setAttribute("aria-label", "Close reply");
  const detail = text(el, "div", "");
  detail.className = "reply-context";
  const row = text(el, "div", "");
  row.className = "compose-line";
  const field = document.createElement("textarea");
  field.rows = 1;
  field.placeholder = "Write a reply…";
  row.append(field);
  const send = button(row, "Send", () => void submit());
  send.className = "office-primary";
  send.title = "Send reply (⌘Enter)";
  const info = text(el, "small", "");
  info.setAttribute("role", "status");
  let view: View | undefined;
  let error = "";
  function showContext() {
    if (!view) return;
    detail.hidden = !detail.hidden;
    context.setAttribute("aria-expanded", String(!detail.hidden));
    if (detail.hidden) return;
    const id = view.id;
    detail.replaceChildren();
    text(detail, "pre", actions.screen(id) || view.note || "No terminal preview available");
    const usage = text(detail, "small", "");
    void api
      .officeUsage(id)
      .then((u) => {
        if (u)
          usage.textContent =
            (u.partial ? "Recent · " : "") +
            u.input.toLocaleString() +
            " input · " +
            u.output.toLocaleString() +
            " output · " +
            (u.read + u.created).toLocaleString() +
            " cached" +
            (u.dollars != null ? " · $" + u.dollars.toFixed(3) : "");
      })
      .catch(() => {});
  }
  function close(restore = false) {
    if (!view) return;
    view = undefined;
    el.hidden = true;
    field.value = "";
    detail.replaceChildren();
    panel.classList.remove("composing");
    if (restore) actions.refocus();
  }
  function mark(id: string) {
    const b = buttons.get(id),
      v = lookup(id);
    if (!b || !v) return;
    const draft = drafts.has(id);
    b.hidden = !draft && !canReply(v);
    b.classList.toggle("pinned", draft);
    b.textContent = draft ? "Draft" : "Reply";
    b.setAttribute("aria-label", (draft ? "Resume draft for " : "Reply to ") + v.name);
  }
  function store(id: string, value: string) {
    if (value) drafts.set(id, value);
    else drafts.delete(id);
    mark(id);
  }
  function update() {
    if (!view) return;
    const v = lookup(view.id);
    if (!v) {
      close();
      return;
    }
    const stale = !samePrompt(view, v);
    const busy = pending.has(view.id);
    target.textContent = (canReply(v) ? "To " : "Note for ") + v.name + " ↗";
    field.setAttribute("aria-label", "Reply to " + v.name);
    field.disabled = busy;
    send.textContent = !canReply(v) ? "Open terminal" : stale ? "Review" : "Send";
    send.disabled = busy || (canReply(v) && !stale && !field.value.trim());
    info.textContent =
      error ||
      (!canReply(v)
        ? "Answer this prompt in the terminal."
        : stale
          ? "The session changed. Review before sending."
          : view.note || "⌘Enter to send");
    info.classList.toggle("warning", !!error || stale);
    info.title = info.textContent;
    field.style.height = "auto";
    field.style.height = field.scrollHeight + 2 + "px";
  }
  function open(id: string, files: File[] = [], uris = "") {
    const v = lookup(id);
    if (!v || panel.classList.contains("customizing")) return;
    if (!canReply(v) && !drafts.has(id) && !files.length && !uris) {
      close();
      actions.select(id);
      return;
    }
    panel.classList.add("composing");
    panel.querySelector<HTMLElement>(".speech")!.hidden = true;
    view = { ...v };
    error = "";
    field.value = drafts.get(id) ?? "";
    detail.hidden = true;
    el.hidden = false;
    context.setAttribute("aria-expanded", "false");
    update();
    field.focus();
    field.setSelectionRange(field.value.length, field.value.length);
    if (files.length || uris) void addFiles(id, files, uris);
  }
  async function submit() {
    if (!view || send.disabled) return;
    const v = lookup(view.id);
    if (!v) return close();
    if (!canReply(v)) {
      close();
      actions.select(v.id);
      return;
    }
    if (!samePrompt(view, v)) {
      open(v.id);
      showContext();
      return;
    }
    const snapshot = view;
    const message = field.value;
    pending.add(v.id);
    update();
    try {
      await api.officeReply(snapshot, message);
      store(v.id, "");
      if (view?.id === v.id) close(el.contains(document.activeElement) || document.activeElement === document.body);
    } catch (e) {
      if (view?.id === v.id) error = String(e);
    } finally {
      pending.delete(v.id);
      if (view?.id === v.id) {
        update();
        field.focus();
      }
    }
  }
  async function addFiles(id: string, files: File[], uris: string) {
    if (pending.has(id)) return;
    pending.add(id);
    error = "Preparing files…";
    update();
    let problem = "";
    try {
      const known = pathsFromUris(uris);
      const paths =
        known.length && (!files.length || known.length === files.length)
          ? known
          : await Promise.all(files.map(async (f) => api.saveDrop(safeName(f.name), new Uint8Array(await f.arrayBuffer()))));
      if (!paths.length) throw Error("No readable files");
      if (!lookup(id)) return;
      store(id, [drafts.get(id), ...paths.map((p) => JSON.stringify(p))].filter(Boolean).join("\n"));
    } catch (e) {
      problem = String(e);
    } finally {
      pending.delete(id);
      if (view?.id === id) {
        error = problem;
        field.value = drafts.get(id) ?? "";
        update();
        field.focus();
      }
    }
  }
  field.oninput = () => {
    if (view) {
      store(view.id, field.value);
      error = "";
      update();
    }
  };
  el.onkeydown = (e) => {
    if (e.isComposing) return;
    if (e.key === "Escape" || (e.metaKey && e.key === "w")) {
      e.stopPropagation();
      e.preventDefault();
      close(true);
    } else if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.stopPropagation();
      e.preventDefault();
      void submit();
    }
  };
  function drop(area: HTMLElement, id: () => string | undefined) {
    area.ondragover = (e) => {
      if (e.dataTransfer?.types.includes("Files")) {
        e.preventDefault();
        e.stopPropagation();
        e.dataTransfer.dropEffect = "copy";
      }
    };
    area.ondrop = (e) => {
      const data = e.dataTransfer,
        to = id();
      if (!to || !data?.types.includes("Files")) return;
      e.preventDefault();
      e.stopPropagation();
      if (area === el) void addFiles(to, [...data.files], data.getData("text/uri-list"));
      else open(to, [...data.files], data.getData("text/uri-list"));
    };
  }
  drop(el, () => view?.id);
  function attach(group: HTMLElement, seat: HTMLButtonElement) {
    const id = seat.dataset.id!;
    const b = button(group, "Reply", () => open(id));
    b.className = "desk-reply";
    buttons.set(id, b);
    drop(seat, () => id);
    seat.addEventListener("click", () => close());
  }
  function prune() {
    for (const [id, b] of buttons) {
      if (!b.isConnected) {
        buttons.delete(id);
        drafts.delete(id);
      } else mark(id);
    }
    update();
  }
  return { open, close, attach, prune };
}
