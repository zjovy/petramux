import type { Chat, Msg, OfficeCue, View } from "../api";
import { attention } from "./attention";
import { lightAt, materials, station, drink, personality, walkSheet, type Look, type Action } from "./art";
import { customize, type Actions } from "./controls";
import { backdrop, flooring } from "./scenery";
import { furnish } from "./interior";
import { createMover, personSize } from "./motion";
import { play } from "./play";
import { furniture } from "./props";
import { finishTurn, preferences } from "./preferences";
import { replies } from "./reply";
import { lounge } from "./lounge";
import { layout } from "./layout";
import "./studio.css";
import "./controls.css";

const labels = {
  thinking: "Thinking",
  coding: "Writing code",
  testing: "Running tests",
  passed: "Test command passed",
  failed: "Test command failed",
  merged: "PR merged",
  finished: "Finished",
};
export function createStudio(panel: HTMLElement, actions: Actions, reorder: (ids: string[]) => void) {
  const { prefs, save } = preferences();
  const detail = new Map<string, string>();
  const detailTimers = new Map<string, number>();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const quiet = () => plan.current().focus || reduced.matches || panel.classList.contains("arranging");
  const visible = () => !panel.hidden && !document.hidden;
  const mini = () => panel.clientWidth <= 106;
  const find = (selector: string) => panel.querySelector<HTMLElement>(selector)!;
  const loft = find(".loft");
  // The walls beside the capped loft repeat its scene, so a wide office is all windows.
  const drawScene = backdrop(loft.querySelector("canvas")!.getContext("2d")!, (scene) =>
    loft.style.setProperty("--loft-scene", "url(" + scene.toDataURL() + ")"),
  );
  const bubble = find(".speech");
  const room = find(".room-scroll");
  const spinFans = furnish(panel, find(".room"));
  const seats = new Map<string, HTMLButtonElement>();
  const looks = new WeakMap<HTMLElement, Look>();
  const cues = new Map<string, OfficeCue>();
  const expiry = new Map<string, number>();
  // The floor is the scrolling room below the loft, in panel coordinates.
  const mover = createMover(panel, () => {
    const r = room.getBoundingClientRect(),
      b = panel.getBoundingClientRect();
    return { top: r.top - b.top, bottom: r.bottom - b.top };
  });
  // Who is out on a trip, and whether that trip is an idle visit (cut short when work arrives).
  const walkers = new Map<HTMLElement, { idleVisit: boolean }>();
  function release(seat: HTMLElement) {
    mover.stop(seat);
    walkers.delete(seat);
    games.end(seat);
  }
  const items = new Map<string, HTMLButtonElement>();
  let views: View[] = [],
    selected = "",
    popped = new Set<string>();
  const breaks = lounge(
    panel,
    (id) => views.find((v) => v.id === id),
    (seat) => looks.get(seat),
    quiet,
    release,
    paint,
  );
  const games = play(panel, mover, {
    lookup: (id) => views.find((v) => v.id === id),
    seatFor: (id) => seatFor(id),
    look: (seat) => looks.get(seat),
    busy: (seat) => walkers.has(seat) || breaks.has(seat),
    say: (el, text, duration) => say(el, text, duration),
  });
  mover.onFrame(() => {
    if (!visible() || !breaks.walking()) return false;
    breaks.paint(tick);
    return true;
  });
  const composer = replies(panel, actions, (id) => views.find((v) => v.id === id));
  const queue = attention(panel, actions.select, status);
  panel.addEventListener(
    "click",
    (e) => {
      const el = e.target as HTMLElement;
      if (!el.closest(".office-queue,.attention,.interior-action")) queue.close();
    },
    true,
  );
  const plan = layout(
    panel,
    prefs,
    save,
    reorder,
    update,
    (id) => {
      if (views.some((v) => v.id === id)) actions.select(id);
      else find(".attention").click();
    },
    actions.refocus,
  );
  find(".customize-office").onclick = () => {
    queue.close();
    composer.close();
    bubble.hidden = true;
    hover = undefined;
    cancelWalks();
    breaks.reset();
    plan.editor();
  };
  function monitor(label: string, id: string) {
    const v = views.find((v) => v.id === id);
    if (v) plan.update(label, id, v.name);
  }
  let tick = 0,
    petUntil = 0,
    brewUntil = 0;
  let bubbleTimer: number | undefined;
  let hover: HTMLElement | undefined;
  let frame: number | undefined;
  const seatFor = (id: string) => seats.get(id);
  function status(v: View) {
    if (detail.has(v.id) && v.status === "working") return detail.get(v.id)!;
    const cue = cues.get(v.id);
    return cue && v.status === "working" ? labels[cue] : (seatFor(v.id)?.dataset.state ?? v.status);
  }
  function refreshActivity() {
    queue.render(views);
  }

  function say(el: HTMLElement, message: string, duration = 3200) {
    if (!visible() || !el.isConnected || panel.matches(".customizing,.composing")) return;
    const rect = el.getBoundingClientRect(),
      bounds = panel.getBoundingClientRect();
    if (rect.bottom < bounds.top || rect.top > bounds.bottom) return;
    clearTimeout(bubbleTimer);
    const limit = mini() ? 36 : 190;
    const id = el.dataset.id;
    if (duration && id && seatFor(id) === el) bubble.dataset.reply = id;
    else delete bubble.dataset.reply;
    bubble.title = bubble.dataset.reply ? "Double-click to reply" : "";
    bubble.textContent = message.slice(0, limit) + (message.length > limit ? "…" : "");
    bubble.hidden = false;
    const x = rect.left + rect.width / 2 - bounds.left;
    const left = Math.max(5, Math.min(x - bubble.offsetWidth / 2, bounds.width - bubble.offsetWidth - 5));
    bubble.style.left = left + "px";
    bubble.style.setProperty("--arrow", Math.max(8, Math.min(bubble.offsetWidth - 15, x - left)) + "px");
    const above = rect.top - bounds.top - bubble.offsetHeight - 6;
    bubble.classList.toggle("below", above < 0);
    bubble.style.top =
      Math.max(2, Math.min(bounds.height - bubble.offsetHeight - 2, above < 0 ? rect.bottom - bounds.top + 4 : above)) +
      "px";
    if (duration) bubbleTimer = window.setTimeout(() => (bubble.hidden = true), duration);
  }
  bubble.ondblclick = () => {
    if (bubble.dataset.reply) {
      bubble.hidden = true;
      composer.open(bubble.dataset.reply);
    }
  };
  bubble.onmouseleave = () => {
    if (!hover) bubble.hidden = true;
  };
  function describe(seat: HTMLElement) {
    if (hover !== seat) return;
    const cue = seats.get(seat.dataset.id!) === seat ? cues.get(seat.dataset.id!) : undefined;
    say(
      seat,
      [(seats.get(seat.dataset.id!) === seat && detail.get(seat.dataset.id!)) || (cue && labels[cue]), seat.dataset.caption]
        .filter(Boolean)
        .join(" · "),
      0,
    );
  }
  room.addEventListener("scroll", () => {
    bubble.hidden = true;
    hover = undefined;
    // Walkers are drawn above the room, so a scroll would leave them over the loft. Send everyone home.
    cancelWalks();
    games.clear();
  });
  function edit(id: string) {
    const v = views.find((v) => v.id === id),
      seat = seatFor(id);
    if (v && seat)
      customize(
        v,
        looks.get(seat)!,
        prefs,
        actions,
        () => {
          looks.set(seat, prefs.looks[id]);
          save();
          paint();
        },
        popped.has(id),
      );
  }
  function bind(seat: HTMLButtonElement, character: number, parent: boolean) {
    const id = seat.dataset.id!;
    looks.set(seat, (parent && prefs.looks[id]) || { character, shirt: character, hat: 0, object: 0 });
    if (parent) {
      seats.set(id, seat);
      seat.oncontextmenu = (e) => {
        e.preventDefault();
        edit(id);
      };
    }
    seat.addEventListener("click", () => {
      breaks.end(seat);
      paint();
    });
    seat.addEventListener("mouseenter", () => {
      hover = seat;
      describe(seat);
    });
    seat.addEventListener("mouseleave", () => {
      if (hover === seat) {
        hover = undefined;
        if (parent && bubble.dataset.reply) {
          clearTimeout(bubbleTimer);
          bubbleTimer = window.setTimeout(() => {
            if (!bubble.matches(":hover")) bubble.hidden = true;
          }, 260);
        } else bubble.hidden = true;
      }
    });
    seat.addEventListener("dragstart", () => {
      bubble.hidden = true;
      hover = undefined;
    });
  }
  function cancelWalks() {
    for (const seat of walkers.keys()) mover.stop(seat);
    walkers.clear();
    panel.querySelectorAll(".letter").forEach((el) => el.remove());
  }
  function travel(seat: HTMLElement, target: HTMLElement, kind: "coffee" | "arrive" | "report" | "visit" | "mail") {
    if (!visible() || quiet() || mini() || !target.offsetWidth || walkers.has(seat) || breaks.has(seat) || games.has(seat))
      return;
    const start = seat.querySelector(".sprite")!.getBoundingClientRect();
    // Both ends must be in view: a desk scrolled out of the room would send the walker up past the window.
    const clip = room.getBoundingClientRect();
    const inView = (r: DOMRect) => r.top >= clip.top && r.bottom <= clip.bottom;
    if (!start.width || !inView(start) || (room.contains(target) && !inView(target.getBoundingClientRect()))) return;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 40;
    canvas.className = "walker";
    const look = looks.get(seat)!;
    // Follows the desk, so a walker shrinks or grows with the office mid-walk.
    const size = () => personSize(seat.querySelector(".sprite")!.getBoundingClientRect().width);
    const pace = 62 * [1, 0.87, 1.12][personality(look)] * (size() / 50);
    // Feet positions relative to the panel, read again every frame.
    const feet = (el: Element, below = 0) => {
      const r = el.getBoundingClientRect(),
        b = panel.getBoundingClientRect();
      return { x: r.left + r.width / 2 - b.left, y: r.bottom - b.top + below };
    };
    const desk = () => feet(seat.querySelector(".sprite")!);
    const front = () => feet(seat.querySelector(".sprite")!, size() * 0.18);
    const spot = () => feet(target, size() * 0.5);
    const done = () => {
      if (walkers.get(seat) === actor) release(seat);
    };
    const actor = { idleVisit: kind === "visit" };
    walkers.set(seat, actor);
    const walk = (route: () => { x: number; y: number }[], sheet: HTMLCanvasElement, onArrive: () => void) =>
      mover.go(seat, { canvas, sheet, size, speed: pace, route, onArrive });
    const home = (sheet: HTMLCanvasElement) => walk(() => [front(), desk()], sheet, done);
    const sheet = walkSheet(look, kind === "report" || kind === "mail" ? kind : null);
    if (kind === "arrive") {
      const d = desk();
      mover.go(seat, { canvas, sheet, size, speed: pace, route: () => [desk()], onArrive: done }, { x: -size(), y: d.y });
    } else if (kind === "report") walk(() => [front(), spot()], sheet, done);
    else {
      // Out to the target, a short pause there, then home. Coffee comes back in hand.
      walk(() => [front(), spot()], sheet, () =>
        window.setTimeout(
          () => {
            if (walkers.get(seat) !== actor) return;
            if (kind === "coffee") brewUntil = Date.now() + 1200;
            home(kind === "coffee" ? walkSheet(look, "coffee") : walkSheet(look, null));
          },
          kind === "coffee" ? 1300 : kind === "mail" ? 500 : 900,
        ),
      );
    }
    paint();
  }
  function coffee(id: string, manual = false) {
    const seat = seatFor(id),
      machine = items.get("coffee")!;
    if (!seat || ["Asleep", "Exited", "Needs you"].includes(seat.dataset.state!)) {
      if (manual) say(machine, "Select an awake agent for coffee.");
      return;
    }
    if (manual)
      say(
        machine,
        ["Coffee", "Matcha", "Cocoa"][drink(looks.get(seat)!)] + " for " + views.find((v) => v.id === id)?.name + "!",
      );
    if (!quiet()) brewUntil = Date.now() + 2300;
    travel(seat, machine, "coffee");
  }
  function message(m: Msg, chat?: Chat) {
    if (!chat || m.from === "petramux") return;
    if (!visible() || plan.current().focus) return;
    const members = views.filter((v) => chat.members.includes(v.id) && seatFor(v.id));
    const sender = members.find((v) => v.name === m.from);
    const dest = members.find((v) => v !== sender && m.text.includes("@" + v.name)) ?? members.find((v) => v !== sender);
    if (!sender && m.from !== "user") return;
    const source = seatFor((sender ?? dest)?.id ?? "");
    if (!source) return;
    say(source, (m.from === "user" ? "You" : m.from) + " · " + m.text, 4500);
    if (!sender || !dest || quiet() || mini()) return;
    if (sender.status === "idle") {
      travel(source, seatFor(dest.id)!, "mail");
      if (walkers.has(source)) return;
    }
    const bounds = panel.getBoundingClientRect();
    const point = (el: HTMLElement) => {
      const r = el.getBoundingClientRect();
      return {
        transform: "translate(" + (r.left + r.width / 2 - bounds.left - 12) + "px," + (r.top - bounds.top + 15) + "px)",
      };
    };
    const letter = document.createElement("span");
    letter.className = "letter";
    letter.textContent = "✉";
    panel.append(letter);
    letter.animate([point(source), point(seatFor(dest.id)!)], { duration: 1050, easing: "cubic-bezier(.45,0,.3,1)" }).onfinish = () =>
      letter.remove();
  }

  function clearDetail(id: string) {
    clearTimeout(detailTimers.get(id));
    detailTimers.delete(id);
    detail.delete(id);
  }
  function activity(id: string, label: string) {
    clearDetail(id);
    detail.set(id, label);
    detailTimers.set(
      id,
      window.setTimeout(
        () => {
          clearDetail(id);
          refreshActivity();
          if (hover) describe(hover);
        },
        label === "Building" || label === "Checking CI" ? 300000 : 8500,
      ),
    );
    const seat = seatFor(id);
    if (!label.includes(" · ") && !/^(Reading|Read|Editing|Edited) /.test(label)) monitor(label, id);
    if (hover) describe(hover);
    else if (seat && !plan.current().focus && !mini() && !bubble.matches(":hover")) say(seat, label, 2300);
    refreshActivity();
  }
  function cue(id: string, cue: OfficeCue) {
    if (cue !== "coding") clearDetail(id);
    if (["passed", "failed", "merged", "testing"].includes(cue)) monitor(labels[cue], id);
    if (cue === "finished" || cue === "merged") {
      if (cue === "finished") finishTurn(prefs);
      else prefs.merged = true;
      save();
      if (!visible()) return;
      if (cue === "finished") coffee(id);
    }
    if (!visible()) return;
    clearTimeout(expiry.get(id));
    cues.set(id, cue);
    expiry.set(
      id,
      window.setTimeout(
        () => {
          cues.delete(id);
          expiry.delete(id);
          refreshActivity();
          paint();
          if (hover) describe(hover);
        },
        cue === "testing" ? 300000 : cue === "thinking" ? 12000 : cue === "coding" ? 5000 : 2600,
      ),
    );
    const el = seatFor(id);
    if (el && !plan.current().focus && ["passed", "failed", "merged"].includes(cue)) say(el, labels[cue]);
    else if (hover) describe(hover);
    refreshActivity();
    paint();
  }

  function paint() {
    if (!visible()) return;
    const light = plan.current().light || lightAt(new Date().getHours()),
      small = mini();
    const t = quiet() ? 0 : tick;
    if (panel.dataset.light !== String(light)) panel.dataset.light = String(light);
    if (!small) {
      drawScene(plan.current().theme, light, plan.current().weather, t);
      plan.paint(t);
      spinFans(t);
      for (const [name, b] of items)
        furniture(
          b.querySelector("canvas")!.getContext("2d")!,
          name,
          t,
          prefs.turns,
          Date.now() < petUntil,
          Date.now() < brewUntil,
        );
    }
    breaks.paint(t);
    if (breaks.walking()) mover.wake();
    const bounds = room.getBoundingClientRect();
    for (const seat of room.querySelectorAll<HTMLElement>(".desk")) {
      const r = seat.getBoundingClientRect();
      if (r.bottom < bounds.top || r.top > bounds.bottom) continue;
      const id = seat.dataset.id!,
        look = looks.get(seat)!;
      const cue = seatFor(id) === seat ? cues.get(id) : undefined;
      let action = seat.dataset.action as Action;
      if (cue && cue !== "finished" && (action === "working" || cue === "merged")) action = cue;
      if (walkers.has(seat) || breaks.has(seat) || games.has(seat)) action = "away";
      seat.classList.toggle("faces-left", look.character === 2 || look.character === 4);
      const canvas = seat.querySelector("canvas")!;
      station(
        canvas.getContext("2d")!,
        look,
        action,
        t,
        seat.style.getPropertyValue("--tone"),
        light === 3,
        small,
        plan.current().theme,
      );
    }
  }
  function cycle() {
    clearTimeout(frame);
    if (!visible()) return;
    tick++;
    // Idle agents wander off to play, and hurry back when work arrives. Never wakes a session.
    if (mini()) games.clear();
    else games.tick(views, !quiet() && tick % 28 === 0 && !panel.matches(".composing,.customizing,.break-drag"));
    // Occasionally let one idle agent stretch their legs. Never wake a session.
    if (!quiet() && !mini() && tick % 120 === 0 && !walkers.size && !panel.matches(".composing,.customizing,.break-drag")) {
      const idle = views.filter((v) => {
        const r = seatFor(v.id)?.getBoundingClientRect(),
          b = room.getBoundingClientRect();
        return (
          v.status === "idle" &&
          Date.now() - v.since > 8000 &&
          r &&
          r.bottom > b.top &&
          r.top < b.bottom &&
          !games.has(seatFor(v.id)!)
        );
      });
      const guest = idle[Math.floor(Math.random() * idle.length)];
      const seat = guest && seatFor(guest.id);
      if (seat && (tick % 360 === 0 || !breaks.idle(seat))) travel(seat, items.get(tick % 240 ? "cat" : "coffee")!, "visit");
    }
    paint();
    frame = window.setTimeout(cycle, quiet() ? 30000 : 145);
  }
  function update() {
    if (panel.dataset.theme !== String(plan.current().theme)) {
      panel.dataset.theme = String(plan.current().theme);
      panel.style.setProperty("--floor", flooring(plan.current().theme));
      for (const [key, value] of Object.entries(materials[plan.current().theme]))
        panel.style.setProperty("--desk-" + key, value);
    }
    panel.classList.toggle("still", quiet());

    if (!visible() || quiet()) {
      cancelWalks();
      games.clear();
      bubble.hidden = true;
    }
    if (panel.hidden) {
      breaks.reset();
      composer.close();
      queue.close();
      plan.close();
    }
    if (!visible()) {
      hover = undefined;
      for (const timer of expiry.values()) clearTimeout(timer);
      expiry.clear();
      cues.clear();
    }
    prefs.items.forEach((id, index) => {
      const item = items.get(id)!;
      if (loft.children[index + 1] !== item) loft.insertBefore(item, loft.children[index + 1] ?? null);
    });
    cycle();
  }
  let dragging = "";
  for (const id of prefs.items) {
    const b = document.createElement("button");
    b.className = "furniture " + id;
    b.innerHTML = '<canvas width="36" height="32" aria-hidden="true"></canvas>';
    b.draggable = true;
    let typing: HTMLElement | null = null;
    b.onmousedown = () => {
      const previous = document.activeElement;
      typing = previous instanceof HTMLElement && previous.closest(".pane") ? previous : null;
    };
    b.ondragstart = (e) => {
      dragging = id;
      e.dataTransfer?.setData("application/x-petramux-furniture", id);
    };
    b.ondragend = () => (dragging = "");
    b.ondragover = (e) => {
      if (dragging) e.preventDefault();
    };
    b.ondrop = (e) => {
      if (!dragging) return;
      e.preventDefault();
      const i = prefs.items.indexOf(id),
        j = prefs.items.indexOf(dragging);
      [prefs.items[i], prefs.items[j]] = [prefs.items[j], prefs.items[i]];
      dragging = "";
      save();
      update();
    };
    const name =
      id === "cat" ? "Pet the office cat" : id === "coffee" ? "Coffee break for the selected agent" : "Check your plant";
    b.setAttribute("aria-label", name);
    b.title = name;
    b.onclick = (event) => {
      if (event.detail) typing?.focus({ preventScroll: true });
      if (id === "cat") {
        petUntil = Date.now() + 1800;
        say(b, "Prrr ... ♥", 1800);
        paint();
        window.setTimeout(paint, 1850);
      }
      if (id === "coffee") coffee(selected, true);
      if (id === "plant")
        say(
          b,
          prefs.turns +
            " completed turns · " +
            (prefs.turns >= 10 ? "Trophy unlocked!" : 10 - prefs.turns + " until the trophy"),
        );
    };
    items.set(id, b);
  }
  new ResizeObserver(() => {
    cancelWalks();
    paint();
  }).observe(panel);
  room.addEventListener("scroll", () => {
    if (quiet()) paint();
  });
  document.addEventListener("visibilitychange", update);
  reduced.addEventListener("change", update);
  new MutationObserver(update).observe(panel, { attributes: true, attributeFilter: ["hidden"] });
  update();
  return {
    bind,
    attach: composer.attach,
    activity,
    travel,
    describe,
    message,
    cue,
    render(list: View[], id: string, separate: Set<string>) {
      views = list;
      selected = id;
      plan.sync();
      popped = separate;
      composer.prune();
      for (const [key, seat] of seats) if (!seat.isConnected) seats.delete(key);
      for (const v of list) {
        const seat = seatFor(v.id);
        if (v.status !== "working") clearDetail(v.id);
        if (
          seat &&
          (v.status === "needs_you" ||
            v.status === "asleep" ||
            v.status === "exited" ||
            (walkers.get(seat)?.idleVisit && v.status !== "idle")) &&
          walkers.has(seat)
        ) {
          // Errands end at once. Players at play jog home on their own (see games.tick).
          mover.stop(seat);
          walkers.delete(seat);
        }
        if (v.status !== "working" && v.status !== "needs_you" && cues.get(v.id) !== "finished") cues.delete(v.id);
      }
      if (hover?.isConnected) describe(hover);
      else hover = undefined;
      refreshActivity();
      paint();
    },
  };
}
