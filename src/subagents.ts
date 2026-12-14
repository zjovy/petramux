import type { AgentLine, Subagent, View } from "./api";

export type ReadAgent = (session: string, agent: string) => Promise<AgentLine[]>;

/** A read-only surface over the terminal. Never park, resize or write to the PTY to inspect a child. */
export function createInspector(panel: HTMLElement, terminal: HTMLElement, read: ReadAgent, refocus: () => void) {
  const parent = panel.querySelector<HTMLElement>(".agent-parent")!;
  const select = panel.querySelector("select")!;
  const status = panel.querySelector<HTMLElement>(".agent-status")!;
  const body = panel.querySelector<HTMLElement>(".agent-lines")!;
  const exit = panel.querySelector("button")!;
  let current: { session: string; agent: Subagent } | undefined;
  let timer: number | undefined;
  let last = "";
  function mark() {
    for (const child of document.querySelectorAll<HTMLElement>(".helpers .desk")) {
      const active = current && child.dataset.id === current.agent.id &&
        child.closest<HTMLElement>(".desk-group")?.dataset.id === current.session;
      if (active) child.setAttribute("aria-current", "true");
      else child.removeAttribute("aria-current");
    }
  }

  function close() {
    if (!current) return;
    current = undefined;
    mark();
    clearTimeout(timer);
    panel.hidden = true;
    terminal.inert = false;
    body.replaceChildren();
    last = "";
    refocus();
  }

  async function load(target: NonNullable<typeof current>) {
    let lines: AgentLine[];
    try {
      lines = await read(target.session, target.agent.id);
    } catch (e) {
      lines = [{ label: "Couldn’t read activity", text: String(e) }];
    }
    if (current !== target) return;
    const key = JSON.stringify(lines);
    if (last !== key) {
      const follow = !last || body.scrollHeight - body.scrollTop - body.clientHeight < 40;
      last = key;
      const rows = lines.map(({ label, text }) => {
        const row = document.createElement("div");
        const title = document.createElement("strong");
        title.textContent = label;
        row.classList.toggle("tool", label.startsWith("Tool"));
        row.append(title, document.createTextNode(text));
        return row;
      });
      body.replaceChildren(...rows);
      if (!lines.length) body.textContent = target.agent.done ? "No transcript was recorded." : "Waiting for transcript…";
      if (follow) body.scrollTop = body.scrollHeight;
    }
    if (!target.agent.done) timer = window.setTimeout(() => void load(target), 1800);
  }

  function show(view: View, agent: Subagent) {
    parent.textContent = view.name;
    const options = view.subagents.map((a) => new Option(
      (a.done ? "✓ " : "● ") + a.kind + " · " + a.id.slice(-5), a.id,
    ));
    if (select.length !== options.length || options.some((o, i) => select[i].textContent !== o.text || select.options[i].value !== o.value)) {
      select.replaceChildren(...options);
    }
    select.value = agent.id;
    select.onchange = () => show(view, view.subagents.find((a) => a.id === select.value)!);
    status.textContent = (agent.done ? "Finished" : "Running") + " · " + agent.activity;
    const same = current?.session === view.id && current.agent.id === agent.id;
    if (same && current?.agent.done === agent.done) return;
    if (!same) {
      body.textContent = "Loading activity…";
      last = "";
    }
    panel.hidden = false;
    terminal.inert = true;
    if (!same) select.focus({ preventScroll: true });
    clearTimeout(timer);
    current = { session: view.id, agent };
    mark();
    void load(current);
  }

  exit.onclick = close;
  return {
    show, close,
    get open() { return !!current; },
    update(views: View[]) {
      if (!current) return;
      const view = views.find((v) => v.id === current?.session);
      const agent = view?.subagents.find((a) => a.id === current?.agent.id);
      if (view && agent) show(view, agent);
      else close();
    },
  };
}
