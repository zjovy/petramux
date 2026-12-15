import { direction } from "./art";

export type Point = { x: number; y: number };

/** One frame of travel toward `target`. Lands exactly on it rather than stepping past. */
export function advance(pos: Point, target: Point, speed: number, dt: number) {
  const dx = target.x - pos.x,
    dy = target.y - pos.y;
  const dist = Math.hypot(dx, dy),
    step = speed * dt;
  if (dist <= step) return { pos: { ...target }, arrived: true };
  return { pos: { x: pos.x + (dx / dist) * step, y: pos.y + (dy / dist) * step }, arrived: false };
}

/** Speed for a walker `traveled` px into a leg with `remaining` px to go: ease out of a stop, ease into the next. */
export function ramp(base: number, traveled: number, remaining: number) {
  const f = Math.max(0, Math.min(1, traveled / 14, remaining / 18));
  return base * (0.3 + 0.7 * f * f * (3 - 2 * f));
}

/** The walk-cycle pose for the distance covered so far: one pose per stride, four poses a cycle. */
export function walkFrame(distance: number, stride: number) {
  return Math.floor(distance / stride) % 4;
}

/** Keep the current facing until the heading has clearly moved on, so diagonals do not flicker. */
export function turn(previous: number, dx: number, dy: number) {
  if (!dx && !dy) return previous;
  const diff = ((((Math.atan2(dy, dx) * 180) / Math.PI - previous * 45) % 360) + 540) % 360 - 180;
  return Math.abs(diff) <= 30 ? previous : direction(dx, dy);
}

export type Walk = {
  canvas: HTMLCanvasElement;
  sheet: HTMLCanvasElement;
  /** Drawn size in px, read every frame so it follows the desks when the office resizes.
      Positions are the walker's feet, relative to the panel. */
  size: () => number;
  /** Waypoints, read again every frame so scrolling and resizing keep walkers on course. */
  route: () => Point[];
  /** px per second at full stride. */
  speed: number;
  onArrive?: () => void;
};
type Walker = Walk & { pos: Point; vel: Point; leg: number; traveled: number; dir: number; moving: boolean };

/** Moves walkers every animation frame: ease out of a stop, round the corners, ease into the next stop. */
/** A person's drawn size for a desk sprite this wide: the sprite is 96 art pixels across and a
    person frame 40, so walkers, players and sofa guests match the people sitting at desks. */
export function personSize(spriteWidth: number) {
  return (spriteWidth * 40) / 96;
}

/** Keeps a walker's feet between the top and bottom of the floor. */
export function onFloor(p: Point, floor: { top: number; bottom: number }): Point {
  return { x: p.x, y: Math.min(floor.bottom, Math.max(floor.top, p.y)) };
}

/** `floor` gives the floor's top and bottom relative to the panel; walkers never leave it. */
export function createMover(panel: HTMLElement, floor: () => { top: number; bottom: number }) {
  const walkers = new Map<HTMLElement, Walker>();
  const listeners = new Set<(now: number) => boolean>();
  let raf = 0,
    last = 0;
  function remaining(w: Walker, points: Point[]) {
    let total = 0,
      from = w.pos;
    for (let i = w.leg; i < points.length; i++) {
      total += Math.hypot(points[i].x - from.x, points[i].y - from.y);
      from = points[i];
    }
    return total;
  }
  function draw(w: Walker) {
    const size = w.size();
    w.canvas.style.width = w.canvas.style.height = size + "px";
    w.canvas.style.transform =
      "translate(" + Math.round(w.pos.x - size / 2) + "px," + Math.round(w.pos.y - size) + "px)";
    const c = w.canvas.getContext("2d")!;
    c.clearRect(0, 0, 40, 40);
    // Pose 1 is the neutral stance in every walk sheet.
    const pose = w.moving ? walkFrame(w.traveled, size * 0.22) : 1;
    c.drawImage(w.sheet, pose * 40, w.dir * 40, 40, 40, 0, 0, 40, 40);
  }
  function step(w: Walker, dt: number) {
    const bounds = floor();
    const points = w.route().map((p) => onFloor(p, bounds));
    const target = points[w.leg];
    if (!target) {
      if (w.moving) {
        w.moving = false;
        w.onArrive?.();
      }
      return;
    }
    const left = remaining(w, points);
    const speed = ramp(w.speed, w.traveled, left);
    const final = w.leg === points.length - 1;
    const dist = Math.hypot(target.x - w.pos.x, target.y - w.pos.y);
    let next: Point;
    if (final && dist < 10) {
      // Home in exactly on the last stop.
      const hit = advance(w.pos, target, speed, dt);
      next = hit.pos;
      if (hit.arrived) w.leg++;
    } else {
      // Blend velocity toward the waypoint, so a change of direction curves instead of snapping.
      const blend = Math.min(1, dt * 9);
      w.vel.x += ((target.x - w.pos.x) / (dist || 1)) * speed * blend - w.vel.x * blend;
      w.vel.y += ((target.y - w.pos.y) / (dist || 1)) * speed * blend - w.vel.y * blend;
      next = { x: w.pos.x + w.vel.x * dt, y: w.pos.y + w.vel.y * dt };
      if (!final && dist < w.size() * 0.3) w.leg++;
    }
    w.dir = turn(w.dir, next.x - w.pos.x, next.y - w.pos.y);
    w.traveled += Math.hypot(next.x - w.pos.x, next.y - w.pos.y);
    w.pos = next;
    w.moving = true;
  }
  function frame(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    for (const w of walkers.values()) {
      step(w, dt);
      if (w.canvas.isConnected) draw(w);
    }
    let wanted = walkers.size > 0;
    for (const fn of listeners) if (fn(now)) wanted = true;
    raf = wanted ? requestAnimationFrame(frame) : 0;
  }
  function wake() {
    if (raf) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
  return {
    /** Start a walk, or send an existing walker somewhere new from wherever it stands. */
    go(key: HTMLElement, walk: Walk, from?: Point) {
      const current = walkers.get(key);
      const start = current?.pos ?? from ?? walk.route()[0] ?? { x: 0, y: 0 };
      if (current && current.canvas !== walk.canvas) current.canvas.remove();
      if (!walk.canvas.isConnected) panel.append(walk.canvas);
      const w: Walker = {
        ...walk,
        pos: { ...start },
        vel: current?.vel ?? { x: 0, y: 0 },
        leg: 0,
        traveled: 0,
        dir: current?.dir ?? 0,
        moving: true,
      };
      walkers.set(key, w);
      draw(w);
      wake();
    },
    stop(key: HTMLElement) {
      walkers.get(key)?.canvas.remove();
      walkers.delete(key);
    },
    has: (key: HTMLElement) => walkers.has(key),
    position: (key: HTMLElement) => walkers.get(key)?.pos,
    clear() {
      for (const w of walkers.values()) w.canvas.remove();
      walkers.clear();
    },
    /** Run `fn` every frame while it returns true (call wake() to restart it). */
    onFrame(fn: (now: number) => boolean) {
      listeners.add(fn);
    },
    wake,
  };
}
export type Mover = ReturnType<typeof createMover>;
