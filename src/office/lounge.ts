import { api, type View } from "../api";
import { seated, walkSheet, direction, type Look } from "./art";
import { personSize, walkFrame } from "./motion";
import { canReply, samePrompt } from "./reply";
import { sprite } from "./layout";

export const breakMessage = "Please take a break at a safe stopping point and wait for my next message.";
export function acceptsBreak(source: View, current: View | undefined) {
  return canReply(source) && samePrompt(source, current);
}

type Visit = {
  id: string;
  sofa: HTMLElement;
  seat: HTMLElement;
  canvas: HTMLCanvasElement;
  look: Look;
  sheet: HTMLCanvasElement;
  start: number;
  manual: boolean;
  idleSince?: number;
  motion?: number;
};

// A visit is only a visual effect. The only message path is the explicit desk drop below.
export function lounge(
  panel: HTMLElement,
  lookup: (id: string) => View | undefined,
  getLook: (el: HTMLElement) => Look | undefined,
  quiet: () => boolean,
  release: (el: HTMLElement) => void,
  repaint: () => void,
) {
  const visits = new Map<HTMLElement, Visit>();
  const pending = new Set<string>();
  const room = panel.querySelector<HTMLElement>(".room-scroll")!;
  const banner = document.createElement("div");
  banner.className = "break-banner";
  banner.hidden = true;
  banner.setAttribute("role", "status");
  const spare = document.createElement("div");
  spare.className = "break-spare";
  spare.hidden = true;
  const cushion = document.createElement("span");
  cushion.className = "sofa-place";
  spare.append(sprite(0), cushion);
  panel.append(spare, banner);
  let drag: { view: View; seat: HTMLElement } | undefined, notice: number | undefined;
  function announce(message: string, duration = 3500) {
    clearTimeout(notice);
    banner.hidden = false;
    banner.textContent = message;
    if (duration) notice = window.setTimeout(() => (banner.hidden = true), duration);
  }
  function available() {
    const clip = room.getBoundingClientRect();
    return [...room.querySelectorAll<HTMLElement>(".sofa-place")].filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.top >= clip.top - 1 && r.bottom <= clip.bottom + 1 && !el.classList.contains("occupied");
    });
  }
  function hideSpare() {
    if (!drag && !cushion.classList.contains("occupied")) spare.hidden = true;
  }
  function end(seat: HTMLElement) {
    const visit = visits.get(seat);
    if (!visit) return;
    visit.canvas.remove();
    visit.sofa.classList.remove("occupied");
    visits.delete(seat);
    hideSpare();
  }
  function visit(seat: HTMLElement, sofa: HTMLElement, manual: boolean) {
    const look = getLook(seat);
    const id = seat.dataset.id!,
      v = lookup(id);
    if (
      !v ||
      !canReply(v) ||
      !look ||
      !seat.isConnected ||
      !sofa.offsetWidth ||
      panel.hidden ||
      panel.classList.contains("customizing")
    )
      return;
    release(seat);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 40;
    canvas.className = "walker lounge-guest";
    canvas.setAttribute("aria-hidden", "true");
    canvas.title = "Open " + v.name + " in the terminal";
    canvas.onclick = () => seat.click();
    panel.append(canvas);
    sofa.classList.add("occupied");
    visits.set(seat, {
      id,
      sofa,
      seat,
      look,
      canvas,
      sheet: walkSheet(look, null),
      start: performance.now(),
      manual,
      idleSince: manual ? undefined : v.since,
    });
    if (manual) repaint();
  }
  function clearDrag() {
    if (!drag) return;
    drag = undefined;
    panel.classList.remove("break-drag");
    banner.hidden = true;
    panel.querySelectorAll(".break-ready").forEach((el) => el.classList.remove("break-ready"));
    hideSpare();
  }
  panel.addEventListener("dragstart", (e) => {
    if (panel.classList.contains("customizing") || panel.clientWidth <= 106) return;
    const seat = (e.target as HTMLElement).closest<HTMLElement>(".desk-group > .desk");
    if (!seat || !e.dataTransfer?.types.includes("application/x-petramux-desk")) return;
    const v = lookup(seat.dataset.id!);
    if (!v || !canReply(v) || pending.has(v.id) || visits.get(seat)?.manual) return;
    end(seat);
    if (!available().length) {
      if (cushion.classList.contains("occupied")) return;
      spare.hidden = false;
    }
    drag = { view: { ...v }, seat };
    panel.classList.add("break-drag");
    announce("Drop on a sofa to ask " + v.name + " to take a break", 0);
  });
  panel.addEventListener("dragend", clearDrag);
  function destination(e: DragEvent) {
    const el = (e.target as HTMLElement).closest<HTMLElement>(".sofa-place");
    if (
      !drag ||
      !el ||
      !el.offsetWidth ||
      el.classList.contains("occupied") ||
      !e.dataTransfer?.types.includes("application/x-petramux-desk")
    )
      return;
    return el;
  }
  panel.addEventListener("dragover", (e) => {
    const sofa = destination(e);
    if (!sofa) return;
    e.preventDefault();
    e.dataTransfer!.dropEffect = "move";
    if (!sofa.classList.contains("break-ready")) {
      sofa.classList.add("break-ready");
      announce("Send to " + drag!.view.name + " · “" + breakMessage + "”", 0);
    }
  });
  panel.addEventListener("dragleave", (e) => {
    const sofa = destination(e);
    if (sofa) {
      sofa.classList.remove("break-ready");
      announce("Drop on a sofa to ask " + drag!.view.name + " to take a break", 0);
    }
  });
  panel.addEventListener("drop", async (e) => {
    const sofa = destination(e);
    if (!sofa || !drag) return;
    e.preventDefault();
    e.stopPropagation();
    const { view, seat } = drag;
    if (e.dataTransfer?.getData("application/x-petramux-desk") !== view.id) return;
    sofa.classList.add("occupied");
    clearDrag();
    pending.add(view.id);
    try {
      if (!acceptsBreak(view, lookup(view.id))) throw Error("The session changed. Check its terminal.");
      await api.officeReply(view, breakMessage);
      visit(seat, sofa, true);
      announce("Break requested for " + view.name);
    } catch (e) {
      announce(String(e), 5500);
    } finally {
      pending.delete(view.id);
      if (!visits.has(seat)) sofa.classList.remove("occupied");
      hideSpare();
    }
  });
  function idle(seat: HTMLElement) {
    const sofa = available()[0];
    if (!sofa || drag || pending.size || visits.size || lookup(seat.dataset.id!)?.status !== "idle") return false;
    visit(seat, sofa, false);
    return visits.has(seat);
  }
  function paint(t: number) {
    if (drag && !drag.seat.isConnected) clearDrag();
    if (!visits.size) return;
    const bounds = panel.getBoundingClientRect(),
      clip = room.getBoundingClientRect();
    for (const [seat, v] of visits) {
      const current = lookup(v.id),
        { canvas, sofa } = v;
      const target = sofa.getBoundingClientRect();
      const elapsed = performance.now() - v.start;
      const home = seat.querySelector(".sprite")!.getBoundingClientRect();
      const size = Math.round(personSize(home.width));
      const fromX = home.left + home.width / 2,
        fromY = home.bottom - size * 0.42;
      const toX = target.left + target.width / 2,
        toY = target.top + target.height * 0.43;
      const length = Math.hypot(toX - fromX, toY - fromY);
      // A stroll at about 55px a second, never a dash or a crawl.
      v.motion ??= Math.max(900, Math.min(3500, (length / 55) * 1000));
      const motion = quiet() ? 0 : v.motion;
      const rest = v.manual ? 30000 : 12000;
      if (
        !current ||
        !canReply(current) ||
        (!v.manual && quiet()) ||
        !target.width ||
        !seat.isConnected ||
        elapsed >= rest + 2 * motion ||
        (v.idleSince !== undefined && (current.status !== "idle" || current.since !== v.idleSince)) ||
        (sofa !== cushion && (target.bottom < clip.top || target.top > clip.bottom))
      ) {
        end(seat);
        continue;
      }
      // Give the submitted request a moment to enter Claude’s work queue.
      if (v.manual && elapsed > 2000 && current.status === "idle") v.idleSince = current.since;
      const sitting = motion === 0 || (elapsed >= motion && elapsed < motion + rest);
      const back = elapsed >= motion + rest;
      const linear = sitting ? 1 : back ? 1 - (elapsed - rest - motion) / motion : elapsed / motion;
      const progress = linear * linear * (3 - 2 * linear);
      const x = fromX + (toX - fromX) * progress,
        y = fromY + (toY - fromY) * progress;
      canvas.style.width = canvas.style.height = size + "px";
      canvas.style.transform =
        "translate(" + Math.round(x - bounds.left - size / 2) + "px," + Math.round(y - bounds.top - size / 2) + "px)";
      canvas.classList.toggle("seated", sitting);
      const c = canvas.getContext("2d")!;
      if (sitting) seated(c, v.look, t);
      else {
        const d = direction(toX - fromX, toY - fromY);
        c.clearRect(0, 0, 40, 40);
        const pose = walkFrame((back ? 1 - progress : progress) * length, size * 0.22);
        c.drawImage(v.sheet, pose * 40, ((d + (back ? 4 : 0)) % 8) * 40, 40, 40, 0, 0, 40, 40);
      }
    }
  }
  return {
    paint,
    idle,
    has: (seat: HTMLElement) => visits.has(seat),
    /** Someone is on the way to or from a sofa, so they need every frame, not the 145ms tick. */
    walking: () =>
      [...visits.values()].some((v) => {
        const elapsed = performance.now() - v.start,
          motion = v.motion ?? 1500,
          rest = v.manual ? 30000 : 12000;
        return !quiet() && (elapsed < motion || elapsed >= motion + rest);
      }),
    end,
    reset() {
      clearDrag();
      for (const seat of visits.keys()) end(seat);
    },
  };
}
