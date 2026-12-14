import type { Status, Subagent, View } from "./api";
import "./office.css";
import { createStudio } from "./office/studio";
import type { Actions } from "./office/controls";

const poses = {
  working: { action: "working", color: "#7ff5c3", label: "Working" },
  needs_you: { action: "waiting", color: "#ffbf59", label: "Needs you" },
  done: { action: "idle", color: "#91bdff", label: "Done" },
  idle: { action: "idle", color: "#ded2f3", label: "Idle" },
  asleep: { action: "sleep", color: "#d6c4ff", label: "Asleep" },
  shell: { action: "shell", color: "#bddcf7", label: "Shell" },
  starting: { action: "idle", color: "#bddcf7", label: "Starting" },
  exited: { action: "sleep", color: "#f89c95", label: "Exited" },
} as const;

export function pose(status: Status, unread: boolean) {
  return poses[status === "idle" && unread ? "done" : status];
}

/** Keep the preferred width when a smaller window or the chat panel temporarily limits it. */
export function officeSize(available: number, preferred: number | null) {
  const min = 76;
  const max = Math.max(min, Math.min(Math.floor(available * 0.65), available - 360));
  const target = preferred ?? Math.min(420, Math.round(available * 0.35));
  return { min, max, width: Math.max(min, Math.min(max, Math.round(target))) };
}

export function initOfficeResize(office: HTMLElement, divider: HTMLElement) {
  const surfaces = office.parentElement!;
  const key = "petramux.office-width";
  let preferred: number | null = null;
  try {
    const saved = Number(localStorage.getItem(key));
    if (Number.isFinite(saved) && saved > 0) preferred = saved;
  } catch {
    /* use the default width */
  }

  function apply(target: number | null) {
    const { min, max, width } = officeSize(surfaces.clientWidth, target);
    office.style.width = `${width}px`;
    divider.setAttribute("aria-valuemin", String(min));
    divider.setAttribute("aria-valuemax", String(max));
    divider.setAttribute("aria-valuenow", String(width));
    divider.setAttribute("aria-valuetext", `${width} pixels`);
    return width;
  }
  function save() {
    try {
      if (preferred === null) localStorage.removeItem(key);
      else localStorage.setItem(key, String(preferred));
    } catch {
      /* keep the in-memory width */
    }
  }
  new ResizeObserver(() => apply(preferred)).observe(surfaces);
  let offset = 0;
  divider.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    e.preventDefault();
    offset = e.clientX - office.offsetWidth;
    divider.setPointerCapture(e.pointerId);
  };
  divider.onpointermove = (e) => {
    if (!divider.hasPointerCapture(e.pointerId)) return;
    preferred = apply(e.clientX - offset);
  };
  divider.onlostpointercapture = save;
  divider.ondblclick = () => {
    preferred = null;
    apply(null);
    save();
  };
  divider.onkeydown = (e) => {
    if (e.metaKey || e.altKey || e.ctrlKey) return;
    const { min, max, width } = officeSize(surfaces.clientWidth, preferred);
    switch (e.key) {
      case "ArrowLeft":
        preferred = apply(width - 16);
        break;
      case "ArrowRight":
        preferred = apply(width + 16);
        break;
      case "Home":
        preferred = apply(min);
        break;
      case "End":
        preferred = apply(max);
        break;
      default:
        return;
    }
    e.preventDefault();
    save();
  };
}

/** New arrivals go at the end. Stale and duplicate ids cannot create extra desks. */
export function deskOrder(order: string[], ids: string[]) {
  const remaining = new Set(ids);
  return [...order.filter((id) => remaining.delete(id)), ...remaining];
}

export interface OfficeTeam {
  ids: string[];
  name: string;
}

/** The first desk in office order anchors the table. Only workspace membership joins desks. */
export function officeTables(order: string[], teams: OfficeTeam[]) {
  const membership = new Map<string, OfficeTeam>();
  for (const team of teams) {
    const table: OfficeTeam = { name: team.name, ids: [] };
    for (const id of team.ids) membership.set(id, table);
  }
  const tables: OfficeTeam[] = [];
  for (const id of order) {
    const table = membership.get(id) ?? { name: "", ids: [] };
    if (!table.ids.length) tables.push(table);
    table.ids.push(id);
  }
  return tables;
}

export function moveDesk(order: string[], from: string, to: string, teams: OfficeTeam[] = []) {
  // Crossing a workspace boundary moves the entire table, never a terminal between workspaces.
  if (teams.length) {
    const tables = officeTables(order, teams);
    const source = tables.findIndex((table) => table.ids.includes(from));
    const target = tables.findIndex((table) => table.ids.includes(to));
    if (source < 0 || target < 0) return order;
    if (source !== target) {
      const [moved] = tables.splice(source, 1);
      tables.splice(target, 0, moved);
      return tables.flatMap((table) => table.ids);
    }
  }
  const src = order.indexOf(from);
  const dest = order.indexOf(to);
  if (src < 0 || dest < 0 || src === dest) return order;
  const next = order.slice();
  next.splice(src, 1);
  next.splice(dest, 0, from);
  return next;
}

function place(parent: HTMLElement, el: HTMLElement, i: number) {
  if (parent.children[i] !== el) parent.insertBefore(el, parent.children[i] ?? null);
}

function seatTeams(room: HTMLElement, desks: Map<string, HTMLElement>, tables: OfficeTeam[]) {
  const old = new Map([...room.querySelectorAll<HTMLElement>(".office-team")].map((el) => [el.dataset.team!, el]));
  tables.forEach(({ ids, name }, index) => {
    if (ids.length === 1) return place(room, desks.get(ids[0])!, index);
    const key = JSON.stringify([...ids].sort());
    const table = old.get(key) ?? document.createElement("div");
    if (!old.has(key)) {
      table.className = "office-team";
      table.setAttribute("role", "group");
      table.dataset.team = key;
      table.innerHTML = '<div class="team-sign"><strong></strong><span></span></div>';
    }
    old.delete(key);
    place(room, table, index);
    let working = 0;
    ids.forEach((id, i) => {
      const desk = desks.get(id)!;
      place(table, desk, i + 1);
      if (desk.firstElementChild?.getAttribute("data-state") === "Working") working++;
    });
    const count =
      working === ids.length
        ? `${working} working together`
        : working
          ? `${working} of ${ids.length} working`
          : `${ids.length} sessions`;
    table.setAttribute("aria-label", `${name}, ${count}`);
    table.querySelector<HTMLElement>(".team-sign")!.dataset.tip = `${name} · ${count}`;
    table.classList.toggle("together", working >= 2);
    table.querySelector(".team-sign strong")!.textContent = name;
    table.querySelector(".team-sign span")!.textContent = count;
  });
  for (const table of old.values()) table.remove();
}

const ORDER = "petramux.office-order";
function savedOrder(): string[] {
  try {
    const saved = JSON.parse(localStorage.getItem(ORDER) ?? "[]");
    if (Array.isArray(saved)) return saved.filter((id) => typeof id === "string");
  } catch {
    /* storage unavailable */
  }
  return [];
}

// The office has its own ordering. No terminal or workspace drag data crosses this boundary.
function arrange(container: HTMLElement, join?: Actions["join"]) {
  const permanent = !!join;
  let order = permanent ? savedOrder() : [];
  let teams: OfficeTeam[] = [];
  let dragging: HTMLElement | undefined;
  let target: HTMLElement | undefined;
  function display(workspaces = teams) {
    teams = workspaces;
    if (dragging && !dragging.isConnected) clear();
    const selector = permanent ? ".desk-group" : ":scope > [data-id]";
    const items = new Map([...container.querySelectorAll<HTMLElement>(selector)].map((el) => [el.dataset.id!, el]));
    order = deskOrder(order, [...items.keys()]);
    if (permanent) {
      const tables = officeTables(order, teams);
      order = tables.flatMap((table) => table.ids);
      seatTeams(container, items, tables);
      for (const desk of items.values()) desk.style.removeProperty("order");
      tables.forEach((_, i) => ((container.children[i] as HTMLElement).style.order = String(i * 100 + 99)));
    } else order.forEach((id, i) => place(container, items.get(id)!, i));
  }
  function move(from: string, to: string) {
    reorder(moveDesk(order, from, to, teams));
  }
  function reorder(ids: string[]) {
    order = ids;
    display();
    if (permanent) {
      try {
        localStorage.setItem(ORDER, JSON.stringify(order));
      } catch {
        /* keep the in-memory order */
      }
    }
  }
  function clear() {
    container.querySelectorAll(".can-join").forEach((el) => el.classList.remove("can-join"));
    target?.classList.remove("destination");
    dragging?.classList.remove("moving");
    dragging = target = undefined;
  }
  function bind(item: HTMLElement, button: HTMLButtonElement) {
    const id = item.dataset.id!;
    button.draggable = true;
    button.setAttribute("aria-description", "Drag to reorder, or use Option and the arrow keys");
    button.ondragstart = (e) => {
      if (!e.dataTransfer) return;
      e.dataTransfer.setData("application/x-petramux-desk", id);
      e.dataTransfer.effectAllowed = "move";
      dragging = item;
      if (join) {
        const own = teams.find((team) => team.ids.includes(id));
        for (const group of container.querySelectorAll<HTMLElement>(".desk-group")) {
          const dest = group.dataset.id!;
          if (id !== dest && !own?.ids.includes(dest) && teams.some((team) => team.ids.includes(dest)))
            group.classList.add("can-join");
        }
      }
      item.classList.add("moving");
    };
    button.ondragend = clear;
    item.ondragover = (e) => {
      if (!dragging || item === dragging) return;
      e.preventDefault();
      e.stopPropagation();
      target?.classList.remove("destination");
      target = item;
      item.classList.add("destination");
    };
    item.ondragleave = (e) => {
      if (!item.contains(e.relatedTarget as Node | null)) item.classList.remove("destination");
    };
    item.ondrop = (e) => {
      if (!dragging) return;
      e.preventDefault();
      e.stopPropagation();
      const from = dragging.dataset.id!;
      const together =
        item.classList.contains("can-join") && (e.target as HTMLElement).closest(".desk-group > .desk > .tag");
      clear();
      if (together && join) join(from, id);
      else move(from, id);
    };
    button.onkeydown = (e) => {
      if (!e.altKey || e.metaKey || !e.key.startsWith("Arrow")) return;
      e.preventDefault();
      const step = e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 1;
      const to = order[order.indexOf(id) + step];
      if (to) move(id, to);
      button.focus();
    };
  }
  return { bind, display, reorder };
}

export function createOffice(
  panel: HTMLElement,
  actions: Actions,
  inspect: (view: View, agent: Subagent) => void,
  readTask: (parent: string, agent: string) => Promise<string | undefined>,
) {
  const room = panel.querySelector<HTMLElement>(".room")!;
  const activity = panel.querySelector<HTMLElement>(".activity")!;
  const arrangement = arrange(room, actions.join);
  const studio = createStudio(panel, actions, arrangement.reorder);
  const groups = new Map<string, ReturnType<typeof group>>();
  let selected: HTMLButtonElement | undefined;
  let preview: HTMLButtonElement | undefined;
  let next = 0;

  function describe(seat?: HTMLButtonElement) {
    preview = seat;
    const shown = preview ?? selected;
    activity.textContent = shown?.dataset.caption ?? (groups.size ? "Choose a session" : "No sessions");
  }

  function desk(id: string, character: number, parent = false) {
    const seat = document.createElement("button");
    seat.className = "desk";
    seat.dataset.id = id;
    seat.innerHTML =
      '<span class="sprite" aria-hidden="true"><canvas width="96" height="60"></canvas><i class="signal"></i><i class="desk-link"></i></span><span class="tag"><span></span><b></b></span>';
    studio.bind(seat, character % 6, parent);
    seat.onmouseenter = seat.onfocus = () => describe(seat);
    seat.onmouseleave = seat.onblur = () => describe();
    return seat;
  }

  function label(seat: HTMLButtonElement, name: string, state: ReturnType<typeof pose>, tip: string) {
    if (seat.getAttribute("aria-label") === tip) return;
    seat.setAttribute("aria-label", tip);
    seat.dataset.caption = [seat.dataset.task, tip].filter(Boolean).join(" · ");
    seat.dataset.action = state.action;
    seat.style.setProperty("--tone", state.color);
    seat.dataset.state = state.label;
    seat.querySelector("b")!.textContent = state.label;
    seat.querySelector(".tag span")!.textContent = name;
  }

  function group(id: string) {
    const el = document.createElement("div");
    el.className = "desk-group";
    el.dataset.id = id;
    const character = next++;
    const seat = desk(id, character, true);
    seat.onclick = () => actions.select(id);
    const children = document.createElement("div");
    children.className = "helpers";
    const history = document.createElement("button");
    history.className = "reports";
    el.append(seat, children, history);
    studio.attach(el, seat);
    room.append(el);
    arrangement.bind(el, seat);
    const siblings = arrange(children);
    const helpers = new Map<string, HTMLButtonElement>();
    let ordinal = 0;
    let initialized = false;

    function addHelper(agent: Subagent) {
      const child = desk(agent.id, character + 1 + (ordinal++ % 5));
      children.append(child);
      siblings.bind(child, child);
      helpers.set(agent.id, child);
      if (initialized)
        requestAnimationFrame(() => {
          if (child.isConnected) studio.travel(child, seat, "arrive");
        });
      // The assignment comes from the child's transcript, not the parent's prompt.
      const task = async () => {
        if (child.dataset.task) return;
        const text = await readTask(id, agent.id).catch(() => undefined);
        if (text && child.isConnected && !child.dataset.task) {
          child.dataset.task = text;
          child.dataset.caption = text + " · " + child.getAttribute("aria-label");
          if (preview === child) {
            describe(child);
            studio.describe(child);
          }
        }
      };
      child.addEventListener("mouseenter", task);
      child.addEventListener("focus", task);
      return child;
    }

    function update(v: View, unread: boolean, separate: boolean) {
      const state = pose(v.status, unread);
      const tip = [v.name, state.label, separate && "Separate window", v.note].filter(Boolean).join(" · ");
      label(seat, v.name + (separate ? " ↗" : ""), state, tip);
      const agents = v.subagents ?? [];
      const done = agents.filter((a) => a.done);
      history.hidden = !done.length;
      history.textContent = "✓ " + done.length + (done.length === 1 ? " result" : " results");
      history.onclick = () => inspect(v, done[done.length - 1]);
      for (const [key, child] of helpers) {
        const agent = agents.find((a) => a.id === key);
        if (agent && !agent.done) continue;
        helpers.delete(key);
        if (preview === child) preview = undefined;
        if (agent) studio.travel(child, seat, "report");
        child.remove();
      }
      for (const a of agents) {
        if (a.done) continue;
        const child = helpers.get(a.id) ?? addHelper(a);
        child.onclick = () => inspect(v, a);
        const duplicate = agents.some((other) => !other.done && other.kind === a.kind && other.id !== a.id);
        const name = duplicate ? a.kind + " " + a.id.slice(-3) : a.kind;
        label(child, name, poses.working, [name, poses.working.label, a.activity, v.name].join(" · "));
      }
      siblings.display();
      initialized = true;
    }
    return { el, seat, update };
  }

  function render(views: View[], focus: string, unread: Set<string>, popped: Set<string>, teams: OfficeTeam[]) {
    const ids = new Set(views.map((v) => v.id));
    for (const [id, g] of groups) {
      if (ids.has(id)) continue;
      g.el.remove();
      groups.delete(id);
    }
    const previous = selected;
    selected = undefined;
    for (const v of views) {
      const g = groups.get(v.id) ?? group(v.id);
      groups.set(v.id, g);
      g.update(v, unread.has(v.id), popped.has(v.id));
      g.seat.setAttribute("aria-pressed", String(focus === v.id));
      if (focus === v.id) selected = g.seat;
    }
    arrangement.display(teams);
    describe(preview?.isConnected ? preview : undefined);
    if (selected && previous !== selected) selected.scrollIntoView({ block: "nearest", inline: "nearest" });
    studio.render(views, focus, popped);
  }
  return { render, cue: studio.cue, message: studio.message, activity: studio.activity };
}
