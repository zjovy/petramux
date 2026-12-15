import { paint, themes, lightAt, weather, lighting, fountain, benchPress, soccerBall, type Play } from "./art";
import { catalog, type Decoration, type Preferences } from "./preferences";
import { backdrop } from "./scenery";
import { text, button, choices } from "./controls";

type Tile = Decoration & { ids?: string[] };
const prices = [0, 0, 0, 0, 2, 5, 0, 3, 3, 3];
/** Shop items idle characters can play with, by catalog kind. */
export const plays: Record<number, Play> = { 7: "fountain", 8: "bench", 9: "ball" };
export function furnitureSlots(plan: Tile[]) {
  let slot = 0;
  return plan.flatMap((item) => {
    if (item.ids) {
      slot++;
      return [];
    }
    return [{ kind: item.kind, slot, label: item.label }];
  });
}
function draw(el: HTMLCanvasElement, kind: number, t: number) {
  const c = el.getContext("2d")!;
  c.clearRect(0, 0, 96, 58);
  const { box, r, oval, glow } = paint(c);
  const dark = "#2a1f3d",
    jade = "#73c998",
    cream = "#ffedb6";
  if (kind >= 7) {
    // Fountain and bench stand on the tile. The ball itself is the play spot's own canvas.
    if (kind === 7) fountain(c, 48, 52, t);
    else if (kind === 8) benchPress(c, 50, 50);
    else {
      oval(48, 50, 30, 3, "#24183140");
      for (const x of [22, 72]) r(x, 18, 3, 32, "#f2efe6");
      r(22, 18, 53, 3, "#f2efe6");
      for (let x = 26; x < 72; x += 5) r(x, 21, 1, 27, "#f2efe655");
      for (let y = 25; y < 48; y += 5) r(25, y, 47, 1, "#f2efe655");
    }
    return;
  }
  oval(48, 49, 34, 5, "#24183162");
  if (kind === 0) {
    for (const x of [21, 68]) box(x, 43, 7, 8, "#885249");
    box(17, 13, 62, 32, "#924562");
    for (const x of [20, 48]) {
      box(x, 14, 28, 20, "#cc6571", "#833c60");
      r(x + 2, 15, 24, 2, "#ff9b85");
      r(x + 13, 22, 2, 2, "#98425d");
      box(x, 32, 28, 10, "#ef8379", "#98425d");
      r(x + 2, 33, 24, 2, "#ffb885");
    }
    for (const x of [13, 72]) {
      box(x, 27, 11, 19, "#bc546c");
      r(x + 2, 29, 7, 2, "#ff9889");
    }
    box(55, 22, 14, 13, "#eeae4e");
    r(57, 24, 10, 2, cream);
    r(61, 27, 2, 6, cream);
  } else if (kind === 1 || kind === 4) {
    box(36, 33, 24, 17, "#be5b49");
    r(39, 38, 6, 10, "#e98359");
    box(33, 31, 30, 7, "#f79b69");
    r(35, 32, 26, 2, cream);
    r(46, 16, 4, 17, "#8f5053");
    if (kind === 1) {
      for (const [x, y] of [
        [-13, 20],
        [12, 17],
        [2, 10],
        [-6, 23],
        [9, 26],
      ]) {
        oval(48 + x, y, 9, 8, dark);
        oval(48 + x, y, 8, 7, "#358369");
        oval(48 + x, y - 3, 6, 4, jade);
        r(45 + x, y - 5, 4, 2, "#bbe888");
      }
    } else {
      const season = Math.floor(((new Date().getMonth() + 1) % 12) / 3);
      for (let j = 0; j < 3; j++)
        for (let y = 0; y < 10; y++) {
          const w = 5 + y * 2 - j * 2;
          r(48 - w, 21 - j * 8 + y, w * 2, 2, y === 9 ? dark : ["#358369", "#f49ab0", "#70b664", "#ea8241"][season]);
        }
      for (let i = 0; i < 7; i++)
        oval(48 + ((i * 7) % 23) - 10, 12 + i * 3, 1, 1, (i + Math.floor(t / 4)) % 3 ? cream : "#ff6868");
      glow(48, 6, 11, "#ffdb734d");
      r(47, 2, 3, 9, cream);
      r(44, 5, 9, 3, cream);
    }
  } else if (kind === 2) {
    box(43, 32, 10, 15, "#796285");
    box(32, 45, 32, 5, "#bb95a0");
    box(12, 6, 72, 34, "#554560");
    r(15, 9, 66, 26, "#191f36");
    for (let i = 0; i < 3; i++) {
      r(20, 14 + i * 7, 4, 4, [jade, cream, "#b1a5fc"][i]);
      r(28, 14 + i * 7, 24 + i * 7, 2, "#777aa7");
      r(28, 17 + i * 7, 17, 1, "#777aa7");
    }
    r(75, 36, 4, 2, jade);
  } else if (kind === 5) {
    box(16, 10, 64, 40, "#67425c");
    r(19, 14, 58, 30, "#235881");
    r(19, 14, 58, 13, "#3382a0");
    r(19, 14, 58, 3, "#6be1cb");
    for (let i = 0; i < 12; i++) {
      r(21 + i * 4, 42 - (i % 3), 4, 3, "#dbac81");
      r(20 + i * 5, 40 - ((t + i * 9) % 24), 1, 2, "#c8f6ec");
    }
    for (const x of [24, 27, 63, 68]) r(x, 30 + (x % 7), 3, 9, jade);
    for (const j of [0, 1]) {
      const f = (t + 36 * j) % 76,
        x = 28 + Math.abs(38 - f),
        y = 22 + 11 * j;
      oval(x, y, 5, 3, dark);
      oval(x, y, 4, 2, j ? "#ff9176" : "#ffcc57");
      r(x + (f < 38 ? -3 : 2), y - 1, 1, 1, dark);
      r(x + (f < 38 ? 4 : -6), y - 2, 3, 5, "#ed7d51");
    }
    r(21, 16, 2, 20, "#b6fff763");
    r(24, 17, 1, 14, "#b6fff763");
    r(20, 46, 56, 2, "#a6656b");
  }
}
export function sprite(kind: number) {
  const canvas = document.createElement("canvas");
  canvas.width = 96;
  canvas.height = 58;
  draw(canvas, kind, 0);
  return canvas;
}

type Design = Pick<Preferences, "theme" | "light" | "weather" | "columns" | "furnished" | "focus" | "decor"> & {
  order: string[];
};

export function insertAt<T>(list: T[], from: number, at: number) {
  const next = list.slice();
  if (from < 0 || from >= list.length || at < 0 || at >= list.length) return next;
  next.splice(at, 0, ...next.splice(from, 1));
  return next;
}

export function layout(
  panel: HTMLElement,
  prefs: Preferences,
  save: () => void,
  reorder: (ids: string[]) => void,
  repaint: () => void,
  select: (id: string) => void,
  refocus: () => void,
) {
  const room = panel.querySelector<HTMLElement>(".room")!;
  const scroll = panel.querySelector<HTMLElement>(".room-scroll")!;
  const drawer = document.createElement("section");
  drawer.className = "office-designer office-drawer";
  drawer.hidden = true;
  panel.querySelector(".office-footer")!.before(drawer);
  let draft: Design | undefined;
  const undo: Design[] = [];
  let arrange = false,
    selection = -1;
  let activity = { name: "Activity monitor", id: "" };
  let screens: HTMLElement[] = [],
    animated: HTMLCanvasElement[] = [];
  const current = () => draft ?? prefs;
  const idList = (el: HTMLElement) =>
    el.dataset.id ? [el.dataset.id] : [...el.querySelectorAll<HTMLElement>(".desk-group")].map((d) => d.dataset.id!);
  function tables() {
    const desks = [...room.querySelectorAll<HTMLElement>(":scope > .desk-group,:scope > .office-team")];
    if (!draft) return desks;
    const ranks = new Map(draft.order.map((id, i) => [id, i]));
    const rank = (el: HTMLElement) => Math.min(...idList(el).map((id) => ranks.get(id) ?? Infinity));
    return desks.sort((a, b) => rank(a) - rank(b));
  }
  function showDecor() {
    const design = current();
    room.dataset.columns = String(design.columns);
    room.dataset.furnished = String(design.furnished);
    room.querySelectorAll(".decoration").forEach((e) => e.remove());
    screens = [];
    animated = [];
    design.decor.forEach(({ kind, slot, label }, i) => {
      const el = document.createElement(kind === 2 ? "button" : "div");
      el.className = "decoration decor-" + kind;
      el.style.order = String(slot * 100 + i);
      el.dataset.decor = String(i);
      el.draggable = arrange;
      if (arrange) {
        el.tabIndex = 0;
        el.setAttribute("aria-label", catalog[kind]);
      }
      if (kind === 3) el.textContent = label || "Lounge";
      else if (kind !== 6) {
        const canvas = sprite(kind);
        el.append(canvas);
        if (kind === 0) text(el, "span", "").className = "sofa-place";
        if (plays[kind]) playSpot(el, plays[kind]);
        if (kind === 4 || kind === 5) animated.push(canvas);
        if (kind === 2) {
          screens.push(text(el, "span", activity.name));
          el.onclick = () =>
            activity.id ? select(activity.id) : panel.querySelector<HTMLButtonElement>(".attention")!.click();
        }
      } else if (arrange) el.textContent = "Open floor";
      room.append(el);
    });
  }
  const elements = () =>
    [...room.children].map((el) => el as HTMLElement).sort((a, b) => Number(a.style.order) - Number(b.style.order));
  function tiles() {
    return elements().map(
      (el): Tile =>
        el.dataset.decor !== undefined
          ? draft!.decor[Number(el.dataset.decor)]
          : {
              ids: idList(el),
              kind: -1,
              slot: 0,
              label: [...el.querySelectorAll(".desk-group > .desk .tag span")].map((s) => s.textContent).join(" + "),
            },
    );
  }
  const header = text(drawer, "header", "");
  const themesTab = button(header, "Themes", () => tab(false));
  const layoutTab = button(header, "Layout", () => tab(true));
  const back = button(header, "Undo", undoChange);
  button(header, "Cancel", () => finish(false));
  const done = button(header, "Done", () => finish(true));
  done.className = "office-primary";
  const style = text(drawer, "div", "");
  const cards = text(style, "div", "");
  cards.className = "theme-cards";
  const previews = themes.map((name, i) => {
    const b = button(cards, name, () => change({ theme: i }));
    const canvas = document.createElement("canvas");
    canvas.width = 270;
    canvas.height = 96;
    b.prepend(canvas);
    return { b, draw: backdrop(canvas.getContext("2d")!) };
  });
  const ambiance = text(style, "div", "");
  ambiance.className = "design-options";
  const light = choices(ambiance, "Lighting", lighting, 0, (n) => change({ light: n }));
  const sky = choices(ambiance, "Weather", weather, 0, (n) => change({ weather: n }));
  function check(parent: HTMLElement, label: string, action: (on: boolean) => void) {
    const box = document.createElement("input");
    box.type = "checkbox";
    box.onchange = () => action(box.checked);
    text(parent, "label", label).prepend(box);
    return box;
  }
  const still = check(ambiance, "Pause motion", (on) => change({ focus: on }));
  const floor = text(drawer, "div", "");
  const controls = text(floor, "div", "");
  controls.className = "design-options";
  const columns = choices(controls, "Columns", ["Auto", "1", "2", "3"], 0, (n) => change({ columns: n }));
  const fill = check(controls, "Auto decor", (on) => change({ furnished: on }));
  const coins = text(controls, "span", "");
  coins.title = "Earn a coin per completed turn. Remove furniture to refund its cost.";
  const palette = text(floor, "div", "");
  palette.className = "furniture-picker";
  const choicesByKind = catalog.map((name, kind) => {
    const b = button(palette, ["Sofa", "Plant", "Monitor", "Divider", "Tree", "Fish", "Space", "Fountain", "Bench", "Ball"][kind], () => add(kind));
    b.title = name + (prices[kind] ? " · " + prices[kind] + " coins" : "");
    b.setAttribute("aria-label", "Add " + name);
    if (kind === 3 || kind === 6) {
      const icon = document.createElement("i");
      icon.className = kind === 3 ? "divider-sample" : "empty-sample";
      b.prepend(icon);
    } else b.prepend(sprite(kind));
    if (prices[kind]) text(b, "small", String(prices[kind]));
    b.draggable = true;
    b.ondragstart = (e) => start(e, { kind });
    b.ondragend = clear;
    return b;
  });
  const tools = text(floor, "div", "");
  tools.className = "placement-tools";
  const title = text(tools, "span", "");
  const name = document.createElement("input");
  name.placeholder = "Room name";
  name.maxLength = 32;
  name.setAttribute("aria-label", "Room name");
  tools.append(name);
  const prev = button(tools, "←", () => move(selection, selection - 1));
  prev.setAttribute("aria-label", "Move earlier");
  const next = button(tools, "→", () => move(selection, selection + 1));
  next.setAttribute("aria-label", "Move later");
  const remove = button(tools, "Remove", () => {
    const all = tiles();
    if (!all[selection] || all[selection].ids) return;
    all.splice(selection, 1);
    commitTiles(all, -1);
  });
  name.oninput = () => {
    const all = tiles(),
      d = all[selection];
    if (!d || d.kind !== 3) return;
    if (name.value.length <= 32) {
      all[selection] = { ...d, label: name.value };
      change({ decor: furnitureSlots(all) });
    }
  };
  function balance() {
    return prefs.turns - current().decor.reduce((sum, d) => sum + prices[d.kind], 0);
  }
  function refreshSelection() {
    const all = tiles(),
      tile = all[selection];
    elements().forEach((el, i) => el.classList.toggle("placed-selection", i === selection && arrange));
    title.hidden = tile?.kind === 3;
    title.textContent = tile ? tile.label || catalog[tile.kind] : "Drag a desk or item. Click furniture to add it.";
    title.title = title.textContent;
    name.hidden = tile?.kind !== 3;
    if (tile?.kind === 3 && name.value !== tile.label) name.value = tile.label;
    prev.hidden = next.hidden = !tile;
    prev.disabled = selection === 0;
    next.disabled = selection >= all.length - 1;
    remove.hidden = !tile || !!tile.ids;
  }
  function sync() {
    if (!draft) return;
    tables().forEach((el, i) => (el.style.order = String(i * 100 + 99)));
    const available = balance();
    coins.textContent = available + " coins";
    choicesByKind.forEach((b, k) => (b.disabled = prices[k] > available || draft!.decor.length >= 40));
    if (arrange) refreshSelection();
  }
  function refresh() {
    if (!draft) return;
    style.hidden = arrange;
    floor.hidden = !arrange;
    themesTab.setAttribute("aria-pressed", String(!arrange));
    layoutTab.setAttribute("aria-pressed", String(arrange));
    panel.classList.toggle("arranging", arrange);
    back.disabled = !undo.length;
    columns.selectedIndex = draft.columns;
    fill.checked = draft.furnished;
    light.selectedIndex = draft.light;
    sky.selectedIndex = draft.weather;
    still.checked = draft.focus;
    const hour = draft.light || lightAt(new Date().getHours());
    previews.forEach(({ b, draw }, i) => {
      b.setAttribute("aria-pressed", String(draft!.theme === i));
      draw(i, hour, draft!.weather, 0);
    });
    showDecor();
    sync();
    repaint();
  }
  function change(patch: Partial<Design>) {
    if (!draft) return;
    undo.push(draft);
    draft = { ...draft, ...patch };
    refresh();
  }
  function undoChange() {
    if (!undo.length) return;
    draft = undo.pop();
    selection = -1;
    refresh();
  }
  function tab(edit: boolean) {
    selection = -1;
    arrange = edit;
    clear();
    refresh();
  }
  function editor() {
    if (draft) return;
    const { columns, furnished, decor, theme, light, weather, focus } = prefs;
    draft = { columns, furnished, decor, theme, light, weather, focus, order: tables().flatMap(idList) };
    undo.length = 0;
    panel.classList.add("customizing");
    drawer.hidden = false;
    tab(false);
    themesTab.focus({ preventScroll: true });
  }
  function finish(keep: boolean, restore = true) {
    if (!draft) return;
    const { order, ...settings } = draft;
    draft = undefined;
    arrange = false;
    clear();
    undo.length = 0;
    if (keep) {
      Object.assign(prefs, settings);
      reorder(order);
      save();
    } else tables().forEach((el, i) => (el.style.order = String(i * 100 + 99)));
    drawer.hidden = true;
    panel.classList.remove("customizing", "arranging");
    room.querySelectorAll(".placed-selection").forEach((e) => e.classList.remove("placed-selection"));
    showDecor();
    repaint();
    if (restore) refocus();
  }
  function commitTiles(all: Tile[], index: number) {
    selection = index;
    change({ decor: furnitureSlots(all), order: all.flatMap((d) => d.ids ?? []) });
    elements()[index]?.scrollIntoView({ block: "nearest" });
  }
  function add(kind: number, at?: number) {
    if (!draft || choicesByKind[kind].disabled) return;
    const all = tiles(),
      i = at ?? (selection < 0 ? all.length : selection + 1);
    all.splice(i, 0, { kind, slot: 0, label: kind === 3 ? "Lounge" : "" });
    commitTiles(all, i);
    if (kind === 3) {
      name.focus();
      name.select();
    }
  }
  function move(from: number, to: number) {
    const all = tiles();
    if (from === to || !all[from] || !all[to]) return;
    commitTiles(insertAt(all, from, to), to);
  }
  function index(e: Event) {
    const target = e.target as HTMLElement;
    return elements().findIndex((el) => el.contains(target));
  }
  let drag: { kind: number } | { from: number } | undefined;
  let destination: HTMLElement | undefined;
  function clear() {
    destination?.classList.remove("place-here");
    destination = undefined;
    drag = undefined;
  }
  function start(e: DragEvent, source: NonNullable<typeof drag>) {
    if (!e.dataTransfer) return;
    drag = source;
    e.dataTransfer.effectAllowed = "kind" in source ? "copy" : "move";
    e.dataTransfer.setData("application/x-petramux-office", "place");
  }
  // Capture before the ordinary desk handlers so editing never joins workspaces or opens a terminal.
  room.addEventListener(
    "click",
    (e) => {
      if (!draft) return;
      e.stopPropagation();
      e.preventDefault();
      if (!arrange) return;
      selection = index(e);
      refreshSelection();
      if (!name.hidden) {
        name.focus();
        name.select();
      }
    },
    true,
  );
  room.addEventListener(
    "contextmenu",
    (e) => {
      if (draft) {
        e.stopPropagation();
        e.preventDefault();
      }
    },
    true,
  );
  room.addEventListener(
    "dragstart",
    (e) => {
      if (!draft) return;
      e.stopPropagation();
      const from = index(e);
      if (!arrange || from < 0) return e.preventDefault();
      start(e, { from });
    },
    true,
  );
  room.addEventListener("dragend", clear, true);
  scroll.addEventListener(
    "dragover",
    (e) => {
      if (!draft) return;
      e.preventDefault();
      e.stopPropagation();
      if (!drag) return;
      destination?.classList.remove("place-here");
      destination = elements()[index(e)];
      destination?.classList.add("place-here");
      const bounds = scroll.getBoundingClientRect();
      if (e.clientY < bounds.top + 30) scroll.scrollTop -= 10;
      else if (e.clientY > bounds.bottom - 30) scroll.scrollTop += 10;
    },
    true,
  );
  scroll.addEventListener(
    "drop",
    (e) => {
      if (!draft) return;
      e.preventDefault();
      e.stopPropagation();
      const source = drag,
        to = index(e);
      clear();
      if (!source) return;
      if ("kind" in source) add(source.kind, to < 0 ? tiles().length : to);
      else move(source.from, to < 0 ? tiles().length - 1 : to);
    },
    true,
  );
  panel.addEventListener(
    "keydown",
    (e) => {
      if (!draft || e.isComposing) return;
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        finish(false);
        return;
      }
      if (e.target === name) return;
      if (e.metaKey && e.key === "z") {
        e.preventDefault();
        undoChange();
        return;
      }
      if (!arrange || !room.contains(e.target as Element)) return;
      e.stopPropagation();
      if (e.key.startsWith("Arrow")) {
        e.preventDefault();
        const i = index(e);
        move(i, i + (["ArrowLeft", "ArrowUp"].includes(e.key) ? -1 : 1));
        elements()[selection]?.focus();
      }
    },
    true,
  );
  showDecor();
  return {
    editor,
    current,
    sync,
    close: () => finish(false, false),
    update(value: string, id: string, agent: string) {
      activity = { name: agent + " · " + value, id };
      for (const s of screens) s.textContent = activity.name;
    },
    paint(t: number) {
      for (const c of animated) draw(c, c.parentElement!.classList.contains("decor-5") ? 5 : 4, t);
    },
  };
}

/** Where an idle character plays: the element's box is the prop's footprint on the floor. */
export function playSpot(parent: HTMLElement, kind: Play) {
  const spot = document.createElement("span");
  spot.className = "play-spot";
  spot.dataset.play = kind;
  if (kind === "ball") {
    const ball = document.createElement("canvas");
    ball.width = ball.height = 9;
    soccerBall(ball.getContext("2d")!, 4, 9);
    spot.append(ball);
  }
  parent.append(spot);
  return spot;
}
