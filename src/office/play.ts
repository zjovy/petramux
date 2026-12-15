import type { View } from "../api";
import { playing, soccerBall, walkSheet, personality, type Look, type Play } from "./art";
import { personSize, type Mover, type Point } from "./motion";

export type Spot = { key: string; kind: string; capacity: number; taken: number };
type Leg = "out" | "play" | "back";

/** How long a session must sit idle before its character wanders off, and how many may be away at once. */
export const IDLE_BEFORE_PLAY = 20000;
export const MAX_AWAY = 3;

/** Which idle agents head to which free spot this round. Each candidate goes with a 40% chance. */
export function pickPlays(
  idle: { id: string; since: number }[],
  spots: Spot[],
  away: number,
  now: number,
  roll: () => number,
) {
  const taken = new Map(spots.map((s) => [s.key, s.taken]));
  const picks: { id: string; spot: string }[] = [];
  for (const agent of idle) {
    if (away + picks.length >= MAX_AWAY) break;
    if (now - agent.since < IDLE_BEFORE_PLAY || roll() >= 0.4) continue;
    const free = spots.filter((s) => taken.get(s.key)! < s.capacity);
    if (!free.length) break;
    const spot = free[Math.floor(roll() * free.length)];
    taken.set(spot.key, taken.get(spot.key)! + 1);
    picks.push({ id: agent.id, spot: spot.key });
  }
  return picks;
}

/** Completed bench reps `elapsed` ms after lying down: one every 16 frames of the 145ms pose clock. */
export function repCount(elapsed: number) {
  return Math.floor(elapsed / (145 * 16));
}

/** The next leg of a play trip. Work arriving always turns the player around. */
export function nextLeg(leg: Leg, idle: boolean, elapsed: number, length: number): Leg {
  if (!idle) return "back";
  if (leg === "play" && elapsed >= length) return "back";
  return leg;
}


type Game = {
  id: string;
  seat: HTMLElement;
  spot: HTMLElement;
  kind: Play;
  /** Which side of the ball, for two players. */
  slot: number;
  leg: Leg;
  since: number;
  start: number;
  length: number;
  look: Look;
  sheet: HTMLCanvasElement;
  /** Follows the player's desk, so they shrink or grow with the office. */
  readonly size: number;
  pose: HTMLCanvasElement;
  reps: number;
  /** Where the player was last drawn at play: the walk home starts here, even if the prop is gone. */
  at?: Point;
};
type Deps = {
  lookup: (id: string) => View | undefined;
  seatFor: (id: string) => HTMLElement | undefined;
  look: (seat: HTMLElement) => Look | undefined;
  /** Out on some other trip or on a sofa: leave them be. */
  busy: (seat: HTMLElement) => boolean;
  say: (el: HTMLElement, text: string, duration?: number) => void;
};
const capacity: Record<Play, number> = { fountain: 1, bench: 1, ball: 2 };

/** Idle characters leave their desks to play, and hurry back when their session has work. Visual only. */
export function play(panel: HTMLElement, mover: Mover, deps: Deps) {
  const games = new Map<HTMLElement, Game>();
  const balls = new Map<HTMLElement, HTMLCanvasElement>();
  const box = (el: Element) => {
    const r = el.getBoundingClientRect(),
      b = panel.getBoundingClientRect();
    return { left: r.left - b.left, right: r.right - b.left, top: r.top - b.top, bottom: r.bottom - b.top };
  };
  const desk = (g: Game) => {
    const r = box(g.seat.querySelector(".sprite")!);
    return { x: (r.left + r.right) / 2, y: r.bottom };
  };
  const front = (g: Game) => ({ ...desk(g), y: desk(g).y + g.size * 0.18 });
  /** Where the player's feet go, and which way they face (walk-sheet row). */
  function stand(g: Game): Point & { facing: number } {
    const r = box(g.spot);
    if (g.kind === "bench") return { x: r.left + (r.right - r.left) * 0.3, y: r.bottom + 2, facing: 0 };
    if (g.kind === "ball")
      return g.slot
        ? { x: r.right + g.size * 0.45, y: r.bottom, facing: 4 }
        : { x: r.left - g.size * 0.45, y: r.bottom, facing: 0 };
    const left = r.left - g.size * 0.22 - g.size / 2 > 0;
    return left
      ? { x: r.left - g.size * 0.22, y: r.bottom, facing: 0 }
      : { x: r.right + g.size * 0.22, y: r.bottom, facing: 4 };
  }
  const pace = (g: Game) => 62 * [1, 0.87, 1.12][personality(g.look)] * (g.size / 50);
  function spotUsable(spot: HTMLElement) {
    if (!spot.isConnected || spot.hidden || !spot.offsetWidth) return false;
    const r = box(spot),
      clip = box(panel.querySelector(".room-scroll")!);
    return r.top >= clip.top && r.bottom <= clip.bottom;
  }
  function walkOut(g: Game) {
    g.leg = "out";
    mover.go(g.seat, {
      canvas: walker(g),
      sheet: g.sheet,
      size: () => g.size,
      speed: pace(g),
      route: () => [front(g), stand(g)],
      onArrive: () => {
        if (games.get(g.seat) !== g || g.leg !== "out") return;
        if (!spotUsable(g.spot)) return goHome(g, false);
        mover.stop(g.seat);
        g.leg = "play";
        g.start = performance.now();
        panel.append(g.pose);
        if (g.kind === "ball") {
          g.spot.classList.add("in-play");
          if (!balls.has(g.spot)) {
            const ball = document.createElement("canvas");
            ball.width = ball.height = 9;
            ball.className = "play-ball";
            panel.append(ball);
            balls.set(g.spot, ball);
          }
        }
        mover.wake();
      },
    });
  }
  function walker(g: Game) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 40;
    canvas.className = "walker player";
    canvas.onclick = () => g.seat.click();
    return canvas;
  }
  function goHome(g: Game, hurry: boolean) {
    if (g.leg === "back") return;
    const from = g.leg === "play" ? g.at : undefined;
    g.leg = "back";
    g.pose.remove();
    leaveBall(g);
    mover.go(
      g.seat,
      {
        canvas: walker(g),
        sheet: g.sheet,
        size: () => g.size,
        speed: pace(g) * (hurry ? 1.6 : 1),
        route: () => [front(g), desk(g)],
        onArrive: () => end(g.seat),
      },
      from,
    );
  }
  function leaveBall(g: Game) {
    if (g.kind !== "ball") return;
    const others = [...games.values()].some((o) => o !== g && o.spot === g.spot && o.leg === "play");
    if (others) return;
    g.spot.classList.remove("in-play");
    balls.get(g.spot)?.remove();
    balls.delete(g.spot);
  }
  function end(seat: HTMLElement) {
    const g = games.get(seat);
    if (!g) return;
    games.delete(seat);
    g.pose.remove();
    leaveBall(g);
    mover.stop(seat);
  }
  function drawPlayers(now: number) {
    const t = Math.floor(now / 145);
    for (const g of games.values()) {
      // A prop that is gone has no position. The next tick sends this player home from g.at.
      if (g.leg !== "play" || !spotUsable(g.spot)) continue;
      const p = stand(g);
      g.at = p;
      const c = g.pose.getContext("2d")!;
      playing(c, g.look, g.kind, t, g.sheet, p.facing);
      if (g.kind === "bench") {
        // Lie along the pad: the pose's torso line (y 22 of 40) sits on the pad's top edge.
        const r = box(g.spot),
          size = (r.right - r.left) * 1.15;
        g.pose.style.width = g.pose.style.height = size + "px";
        g.pose.style.transform =
          "translate(" + Math.round(r.left - size * 0.12) + "px," + Math.round(r.top - size * 0.55) + "px)";
        const reps = repCount(now - g.start);
        if (reps !== g.reps) {
          g.reps = reps;
          if (reps % 2 === 0) deps.say(g.pose, "Rep " + reps, 1400);
        }
      } else {
        g.pose.style.width = g.pose.style.height = g.size + "px";
        g.pose.style.transform =
          "translate(" + Math.round(p.x - g.size / 2) + "px," + Math.round(p.y - g.size) + "px)";
      }
    }
    // One ball per spot: bounced by a lone player, passed in an arc between two.
    for (const [spot, ball] of balls) {
      if (!spotUsable(spot)) continue;
      const players = [...games.values()].filter((g) => g.spot === spot && g.leg === "play");
      if (!players.length) continue;
      const size = players[0].size;
      const feet = players.map((g) => {
        const p = stand(g);
        return { x: p.x + (p.facing === 0 ? size * 0.18 : -size * 0.18), y: p.y };
      });
      let x: number, y: number;
      if (feet.length === 1) {
        const hop = Math.abs(Math.sin(now / 260));
        x = feet[0].x;
        y = feet[0].y - size * 0.08 - hop * size * 0.5;
      } else {
        const phase = (now / 1300) % 2,
          k = phase % 1,
          [a, b] = phase < 1 ? feet : [feet[1], feet[0]];
        x = a.x + (b.x - a.x) * k;
        y = a.y + (b.y - a.y) * k - size * 0.08 - Math.sin(Math.PI * k) * size * 0.45;
      }
      const s = size * 0.2;
      ball.style.width = ball.style.height = s + "px";
      ball.style.transform = "translate(" + Math.round(x - s / 2) + "px," + Math.round(y - s) + "px)";
      const c = ball.getContext("2d")!;
      c.clearRect(0, 0, 9, 9);
      soccerBall(c, 4, 9, Math.floor(now / 120) % 4);
    }
  }
  mover.onFrame((now) => {
    if (![...games.values()].some((g) => g.leg === "play")) return false;
    drawPlayers(now);
    return true;
  });

  return {
    has: (seat: HTMLElement) => games.has(seat),
    get size() {
      return games.size;
    },
    /** Called on every office tick: bring players home when needed, and now and then send someone out. */
    tick(views: View[], schedule: boolean) {
      const now = performance.now();
      for (const g of [...games.values()]) {
        const v = deps.lookup(g.id);
        const idle = !!v && v.status === "idle" && v.since === g.since;
        if (!g.seat.isConnected) {
          end(g.seat);
          continue;
        }
        if (g.leg === "back") continue;
        const usable = spotUsable(g.spot);
        const next = nextLeg(g.leg, idle && usable, now - g.start, g.length);
        if (next === "back") goHome(g, !idle);
      }
      if (!schedule) return;
      const spots = [...panel.querySelectorAll<HTMLElement>(".play-spot")].filter(spotUsable);
      const keyed = new Map(spots.map((s, i) => [String(i), s]));
      const taken = (s: HTMLElement) => [...games.values()].filter((g) => g.spot === s).length;
      const idle = views.filter((v) => {
        const seat = deps.seatFor(v.id);
        return v.status === "idle" && seat && !games.has(seat) && !deps.busy(seat) && spotUsable(seat);
      });
      const picks = pickPlays(
        idle,
        [...keyed].map(([key, s]) => ({
          key,
          kind: s.dataset.play!,
          capacity: capacity[s.dataset.play as Play],
          taken: taken(s),
        })),
        games.size,
        Date.now(),
        Math.random,
      );
      for (const { id, spot: key } of picks) {
        const seat = deps.seatFor(id)!,
          spot = keyed.get(key)!,
          look = deps.look(seat),
          v = deps.lookup(id)!;
        if (!look) continue;
        const kind = spot.dataset.play as Play;
        const pose = document.createElement("canvas");
        pose.width = pose.height = 40;
        pose.className = "walker player";
        pose.setAttribute("aria-hidden", "true");
        pose.title = "Open " + v.name + " in the terminal";
        pose.onclick = () => seat.click();
        const g: Game = {
          id,
          seat,
          spot,
          kind,
          // A second ball player takes whichever side is free.
          slot: [...games.values()].some((o) => o.spot === spot && o.slot === 0) ? 1 : 0,
          leg: "out",
          since: v.since,
          start: 0,
          length: 6000 + Math.random() * 8000,
          look,
          sheet: walkSheet(look, null),
          get size() {
            return personSize(seat.querySelector(".sprite")!.getBoundingClientRect().width);
          },
          pose,
          reps: 0,
        };
        games.set(seat, g);
        walkOut(g);
      }
    },
    /** Send this seat's character straight home (another trip or a sofa break needs it). */
    end,
    clear() {
      for (const seat of [...games.keys()]) end(seat);
    },
  };
}
