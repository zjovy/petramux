import type { OfficeCue } from "../api";
type Pen = CanvasRenderingContext2D;
export const shirts = ["#57a696", "#bc6a94", "#db9547", "#8772c1", "#5490b0", "#b75561"];
export const characters = ["Ginger", "Bunny", "Frog", "Lilac", "Bear", "Penguin"];
export const accessories = ["Classic", "Glasses", "Crown", "Beanie", "Flower", "Shooting star"];
export const objects = ["Classic", "Mug", "Cactus", "Books", "Trophy", "Rocket"];
export type Look = { character: number; shirt: number; hat: number; object: number; mood?: number; drink?: number };
export type Action = OfficeCue | "away" | "waiting" | "sleep" | "idle" | "shell" | "working";
const ink = "#251b34",
  light = "#ffeaad";

export function paint(c: Pen) {
  const r = (x: number, y: number, w: number, h: number, col: string | CanvasGradient) => {
    c.fillStyle = col;
    c.fillRect(x, y, w, h);
  };
  const box = (x: number, y: number, w: number, h: number, col: string, b = ink) => {
    r(x + 1, y, w - 2, h, b);
    r(x, y + 1, w, h - 2, b);
    r(x + 1, y + 1, w - 2, h - 2, col);
  };
  const oval = (x: number, y: number, w: number, h: number, col: string | CanvasGradient) => {
    for (let k = -h; k <= h; k++) {
      const d = Math.round(w * Math.sqrt(1 - (k / (h + 0.25)) ** 2));
      r(x - d, y + k, 2 * d + 1, 1, col);
    }
  };
  const glow = (x: number, y: number, s: number, col: string) => {
    let g = c.createRadialGradient(x, y, 0, x, y, s);
    g.addColorStop(0, col);
    g.addColorStop(1, col.slice(0, 7) + "00");
    r(x - s, y - s, s * 2, s * 2, g);
  };
  return { r, box, oval, glow };
}
function head(c: Pen, { character: i, hat }: Look, blink = false, facing = 1) {
  const { r, box, oval } = paint(c);
  const [fur, shade, cheek] = [
    ["#fc9853", "#ba5350", "#ffd390"],
    ["#ffeada", "#d698b3", "#fff6e5"],
    ["#99d57b", "#468e76", "#dbef92"],
    ["#b298e5", "#755293", "#ead0fa"],
    ["#eeac72", "#b05a4d", "#ffe5af"],
    ["#45405f", "#302742", "#fff2d2"],
  ][i];
  function ear(x: number, y: number, w: number, h: number) {
    box(x, y, w, h, shade);
    r(x + 1, y + 1, w - 2, h - 3, fur);
    r(x + 2, y + 3, w - 4, h - 4, "#ec8792");
  }
  if (i === 1) {
    ear(-7, -15, 6, 12);
    ear(2, -16, 6, 13);
  }
  if (i === 4) {
    ear(-10, -10, 8, 8);
    ear(3, -10, 8, 8);
  }
  if (i === 0 || i === 3) {
    for (let x of [-9, 3])
      for (let a = 0; a < 7; a++) {
        const z = x < 0 ? x : x + 5 - a;
        r(z, -11 + a, a + 2, 1, ink);
        if (a > 0) r(z + 1, -11 + a, a, 1, a > 3 ? "#e47c7e" : fur);
      }
  }
  oval(0, 0, 10, 8, ink);
  oval(0, 0, 9, 7, shade);
  oval(1, -1, 8, 6, fur);
  r(-9, -3, 2, 6, shade);
  if (i === 0 || i === 3) {
    r(-8, -7, 3, 4, fur);
    r(5, -7, 3, 4, fur);
    for (let a = -3; a < 4; a += 3) r(a, -6, 1, 2, shade);
  }
  if (i === 2) {
    for (let x of [-4, 6]) {
      oval(x, -5, 4, 4, ink);
      oval(x, -5, 3, 3, fur);
    }
  }
  const eye = i === 2 ? -6 : -2;
  if (facing >= 0) {
    c.save();
    c.translate(facing === 0 ? -3 : facing === 2 ? 2 : 0, 0);
    if (i === 5) {
      oval(-1, 1, 5, 5, cheek);
      oval(5, 1, 4, 5, cheek);
      r(-2, -9, 2, 3, ink);
      r(-4, -8, 3, 1, ink);
    } else oval(3, 3, 5, 3, cheek);

    for (let x of i === 2 ? [-4, 6] : [-1, 6]) {
      r(x, eye + (blink ? 1 : 0), 2, blink ? 1 : 3, ink);
      if (!blink) r(x, eye, 1, 1, "#fff8cf");
    }
    r(-4, 2, 3, 1, "#ed817e");
    r(7, 2, 2, 1, "#ed817e");
    if (i === 5) {
      r(2, 1, 4, 2, "#ffa54c");
      r(3, 3, 2, 1, "#d97844");
    } else if (i === 2) r(1, 1, 4, 1, ink);
    else {
      r(3, 1, 2, 1, ink);
      r(4, 2, 1, 1, ink);
      r(2, 3, 2, 1, shade);
    }
    c.restore();
  } else {
    r(-6, 2, 3, 1, shade);
    r(-3, 3, 4, 1, shade);
  }
  if (i === 0 || i === 5) {
    r(-7, -8, 10, 2, ink);
    r(-9, -6, 3, 5, ink);
    box(-11, -3, 6, 8, "#656086");
    r(-10, -2, 2, 4, "#aba2cc");
    r(-6, 4, 3, 1, ink);
  }
  if (i === 3) {
    r(-7, -8, 15, 3, "#eb9155");
    r(-5, -10, 11, 2, "#ffbc69");
    r(-4, -12, 7, 2, ink);
    r(-2, -13, 4, 3, "#ffdf9c");
  }

  if (hat === 1 && facing >= 0) {
    for (const x of [-3, 4]) {
      box(x, eye - 1, 6, 5, "#86bee9");
      r(x + 1, eye, 2, 1, "white");
    }
    r(2, eye + 1, 3, 1, ink);
  }
  if (hat === 2) {
    box(-6, -12, 14, 6, "#ffbc38");
    for (const x of [-6, 0, 5]) box(x, -15, 3, 5, "#ffdb5f");
    r(0, -10, 3, 2, "#eb5278");
  }
  if (hat === 3) {
    box(-7, -13, 14, 6, "#d05856");
    box(-9, -10, 19, 4, "#f88672");
    oval(0, -14, 3, 2, light);
  }
  if (hat === 5) {
    box(-9, -9, 17, 4, "#975ad2");
    r(-7, -8, 13, 1, "#ef9eea");
    for (const [y, w] of [1, 3, 9, 7, 5, 7, 3].entries()) r(4 - Math.floor(w / 2), y - 14, w, 1, "#ffcc46");
    r(3, -12, 2, 2, "#fff7b6");
  }
  if (hat === 4) {
    for (const [x, y] of [
      [-8, -9],
      [-8, -4],
      [-10, -7],
      [-6, -7],
    ])
      oval(x, y, 2, 2, "#ff90ad");
    oval(-8, -7, 2, 2, light);
  }
}
export type Carry = "coffee" | "report" | "mail" | null;
export function personality(look: Look) {
  return look.mood ?? look.character % 3;
}
export function drink(look: Look) {
  return look.drink ?? look.character % 3;
}
export function direction(dx: number, dy: number) {
  return (Math.round((Math.atan2(dy, dx) * 4) / Math.PI) + 8) % 8;
}
// Four pixel poses in each compass direction. Build one sheet per trip so hats and shirts match.
export function walkSheet(look: Look, carry: Carry) {
  const sheet = document.createElement("canvas");
  sheet.width = 160;
  sheet.height = 320;
  const c = sheet.getContext("2d")!;
  const { box, r, oval } = paint(c);
  for (let dir = 0; dir < 8; dir++)
    for (let t = 0; t < 4; t++) {
      c.save();
      c.translate(40 * t + 20, 40 * dir + 19);
      if (dir >= 3 && dir <= 5) c.scale(-1, 1);
      const vertical = dir === 2 || dir === 6;
      const back = dir > 4;
      const step = [-1, 0, 1, 0][t];
      oval(0, 18, 12, 2, "#22192e60");
      for (const side of [-1, 1]) {
        const foot = side * step;
        box(side * (vertical ? 4 : 2) + foot * (vertical ? 0 : 3) - 3, 12 + (foot === 1 ? -2 : 0), 7, 6, "#4f3856");
      }
      c.translate(0, (t % 2) * (personality(look) === 1 ? 2 : 1));
      box(-7, 5, 14, 10, shirts[look.shirt]);
      for (const side of [-1, 1]) box(side * 8 - 3 - step, 7 + side * step, 6, 6, "#ffd29e");
      if (back) box(-5, 6, 10, 8, "#89595c");
      head(c, look, false, back ? -1 : vertical ? 0 : dir % 2 ? 1 : 2);
      if (carry) {
        box(4, 5, 11, 9, light);
        if (carry === "coffee") {
          r(6, 7, 7, 2, ["#90533f", "#76ab58", "#603141"][drink(look)]);
          box(14, 7, 5, 6, light);
          r(9, 1 - (t % 2), 2, 3, "#fff3da");
        } else if (carry === "mail") {
          for (let j = 0; j < 5; j++) for (const side of [-1, 1]) r(9 + side * j, 10 - j, 1, 1, "#a65b59");
          r(8, 9, 3, 3, "#dd584a");
        } else {
          r(6, 7, 7, 1, "#9f6857");
          r(6, 10, 6, 1, "#9f6857");
        }
      }
      c.restore();
    }
  return sheet;
}

export function station(
  c: Pen,
  look: Look,
  action: Action,
  t: number,
  tone: string,
  night: boolean,
  mini: boolean,
  theme = 0,
) {
  const { r, box, oval, glow } = paint(c),
    i = look.character;
  c.clearRect(0, 0, 96, 60);
  const shirt = shirts[look.shirt];
  const desk = materials[theme];
  if (mini) {
    c.save();
    c.translate(48, 32 + (action === "working" || action === "coding" ? t % 3 : 0));
    c.scale(1.7, 1.7);
    box(-7, 6, 14, 10, shirt);
    head(c, look, action === "sleep" || t % 18 === 17);
    c.restore();
    return;
  }
  const working = action === "working" || action === "coding",
    idle = action === "idle" || action === "sleep";
  const key = action === "coding" ? (t % 2) * 3 : working ? Math.floor(t / 2) % 2 : 0;
  c.save();
  c.translate(48, 1);
  oval(0, 49, 39, 7, "#28193166");

  r(-30, 44, 61, 7, "#48304c");
  for (let a of [-26, 24]) {
    box(a, 36, 6, 15, desk.side);
    r(a + 1, 39, 1, 10, desk.top);
  }
  box(14, 37, 15, 13, desk.side);
  r(15, 43, 13, 1, "#60384a");
  r(20, 40, 4, 1, desk.trim);
  r(20, 45, 4, 1, desk.trim);
  box(-31, 26, 64, 14, desk.edge);
  r(-30, 27, 62, 9, desk.top);
  r(-30, 35, 62, 2, desk.trim);
  r(-29, 38, 60, 1, desk.edge);
  r(-9, 29, 32, 6, desk.edge);
  r(-26, 28, 16, 1, "#fff5c737");
  if (theme === 2) {
    r(12, 38, 13, 1, "#ce82fa");
    r(15, 47, 11, 1, "#61dfe5");
  }
  r(-3, 32, 17, 3, ink);
  r(-2, 32, 15, 2, "#ecb9a2");
  for (let a = -1; a < 13; a += 3) r(a, 33, 2, 1, "#936678");
  r(11, 28, 11, 2, ink);
  r(14, 24, 5, 5, "#594565");
  box(3, 10, 26, 17, "#483a59");
  r(4, 11, 24, 1, "#977494");
  r(5, 12, 21, 12, idle ? "#373352" : "#202039");
  r(27, 13, 1, 11, "#77647f");
  r(24, 25, 2, 1, tone);
  if (action === "shell") {
    r(7, 14, 1, 1, tone);
    r(8, 15, 1, 1, tone);
    r(7, 16, 1, 1, tone);
    r(10, 16, 4, 1, tone);
  } else if (action === "testing") {
    box(6, 16, 19, 5, "#565076");
    r(7 + (t % 12), 17, 5, 3, light);
  } else if (!idle) {
    glow(12, 19, 20, tone + "29");
    for (let j = 0; j < 4; j++) {
      let w = working ? ((Math.floor(t / 2) + j * 3) % 9) + 3 : 10 - j * 2;
      r(7 + (j % 2) * 2, 14 + j * 2, w, 1, j === 1 ? "#c5a0fd" : tone);
      r(10 + (j % 2) * 2 + w, 14 + j * 2, 2, 1, "#f5c9a1");
    }
    if (t % 6 < 4) r(7, 22, 3, 1, "#fffad5");
  } else {
    r(10, 18, 9, 1, "#6a587d");
    r(14, 17, 2, 3, "#a388ab");
  }
  if (night) {
    r(-28, 14, 2, 14, ink);
    box(-32, 10, 11, 6, "#ff9a41");
    r(-30, 15, 7, 2, light);
    glow(-26, 17, 17, "#ffad4eaa");
  }
  const obj = look.object || (i % 2 === 0 ? 1 : 2);
  if (obj === 3) {
    for (let j = 0; j < 3; j++) box(23 + (j % 2), 32 - j * 3, 11, 4, shirts[j]);
  } else if (obj === 4) {
    box(25, 31, 8, 4, light);
    r(28, 26, 2, 6, "#ffa138");
    box(24, 23, 10, 7, "#ffc63b");
    glow(28, 25, 10, "#ffcc3d50");
  } else if (obj === 5) {
    box(26, 22, 6, 11, light);
    box(27, 25, 4, 4, "#729ad6");
    r(28, 20, 2, 3, "#ef5755");
    r(24, 30, 2, 4, "#ef5755");
    r(32, 30, 2, 4, "#ef5755");
  } else if (obj === 1) {
    box(25, 28, 5, 6, "#ffdeac");
    r(26, 29, 3, 1, ["#674352", "#82b862", "#542843"][drink(look)]);
    r(30, 30, 1, 2, "#ffe6cc");
    r(26 + (t % 3), 26 - (t % 3), 1, 2, "#fff1ca88");
  } else {
    box(26, 28, 6, 6, "#e57355");
    r(27, 25, 4, 4, "#326949");
    r(28, 23, 2, 4, "#90d783");
    r(30, 25, 3, 2, "#68b379");
  }
  r(-18, 41, 4, 10, ink);
  r(-25, 49, 18, 2, ink);
  r(-23, 51, 3, 2, ink);
  r(-11, 51, 3, 2, ink);
  box(-26, 34, 22, 11, desk.seat);
  box(-29, 24, 10, 18, desk.seat);
  r(-27, 25, 6, 2, "#8a7494");

  if (action !== "away") {
    const spin = action === "passed" || action === "merged";
    const direction = spin ? [1, 1, 0, -1, -1, 0][t % 6] : 1;
    c.save();
    const mood = personality(look);
    const bounce = mood === 1 && (working || spin || action === "waiting") ? [0, -1, -2, -1][t % 4] : 0;
    c.translate(-13, bounce);
    if (direction < 0) c.scale(-1, 1);
    box(-5, 27, 15, 15, shirt);
    r(-3, 29, 3, 10, "#fff4cc33");
    r(7, 38, 4, 5, ink);
    r(7, 41, 7, 3, ink);
    if (action !== "waiting" && action !== "failed") {
      box(0, 31, 11, 6, shirt);
      box(8, 31 - key, 7, 5, "#ffd29e");
    }
    c.save();
    const lean = action === "thinking" ? -4 : action === "testing" ? 3 : 0;
    c.translate(2 + lean, 23 + (idle ? 2 : 0) + (working && t % 6 === 0 ? 1 : 0) - (spin ? 3 : 0));
    const glance = idle && action !== "sleep" && t % 36 > 27;
    if (mood === 2 && working) c.translate(2, 1);
    head(c, look, action === "sleep" || action === "failed" || (t + i * 3) % 18 === 15, glance ? 0 : 1);
    if (!direction) {
      oval(0, 0, 10, 8, ink);
      oval(0, 0, 9, 7, shirt);
    }
    c.restore();
    if (action === "waiting") {
      box(6, 25, 6, 10, shirt);
      box(9 + (t % 3), 17 + (t % 2), 6, 10, "#ffd29e");
    }
    if (action === "failed") {
      box(2, 24, 5, 10, shirt);
      box(1, 18, 8, 8, "#ffd29e");
    }
    c.restore();
    if (action === "thinking") for (let j = 0; j < 3; j++) oval(3 + 4 * j, 6, 1, t % 3 === j ? 2 : 1, light);
    if (spin) for (let j = 0; j < 10; j++) r(-32 + j * 7, (t * 3 + j * 17) % 26, 2, 3, shirts[j % 6]);
  }
  box(-26, 31, 11, 11, "#483d64");
  r(-24, 32, 7, 1, "#9c7391");
  r(-24, 34, 7, 5, "#64537d");
  c.restore();
}

// Each set shares its worktop, trim and shadow colors with both halves of the joined desks.
export const materials = [
  { top: "#ed9460", trim: "#ffc180", edge: "#a74c50", side: "#743c49", seat: "#64517e" },
  { top: "#cb7747", trim: "#ffb862", edge: "#884332", side: "#5d3030", seat: "#476655" },
  { top: "#656bb3", trim: "#65f6f9", edge: "#36356b", side: "#252348", seat: "#664482" },
  { top: "#ffe0a0", trim: "#fff6ce", edge: "#d39869", side: "#976851", seat: "#388181" },
];

export const themes = ["Tokyo loft", "Cozy cabin", "Cyberpunk lab", "Beach house"];
export const lighting = ["Local time", "Morning", "Golden hour", "Night"];
export const weather = ["Clear", "Rain", "Snow"];
export function lightAt(hour: number) {
  return hour < 6 || hour >= 19 ? 3 : hour < 14 ? 1 : 2;
}

// Resting pose. The back of the cushion is behind the shoulders and the feet hang over the edge.
export function seated(c: Pen, look: Look, t: number) {
  const { r, oval, box } = paint(c);
  c.clearRect(0, 0, 40, 40);
  oval(19, 33, 13, 3, "#251b3459");
  c.save();
  c.translate(19, 18);
  box(-8, 5, 17, 11, shirts[look.shirt]);
  for (const x of [-8, 2]) {
    box(x, 12, 7, 8, "#473650");
    r(x + 1, 16, 5, 2, "#956379");
  }
  box(-9, 9, 19, 5, shirts[look.shirt]);
  box(-4, 9, 8, 5, "#ffdbaf");
  c.translate(-1, Math.floor(t / 8) % 2);
  head(c, look, t % 32 > 8, 0);
  c.restore();
  if (t % 32 > 8) {
    const y = 11 - Math.floor((t % 32) / 5);
    r(31, y, 5, 1, light);
    r(34, y + 1, 1, 1, light);
    r(33, y + 2, 1, 1, light);
    r(32, y + 3, 1, 1, light);
    r(31, y + 4, 5, 1, light);
  }
}

export type Play = "fountain" | "bench" | "ball";
const steel = "#6d6a7f",
  plate = "#3b3350";

/** A drinking fountain standing on the floor at (x, y). */
export function fountain(c: Pen, x: number, y: number, t = 0) {
  const { r, box, oval } = paint(c);
  oval(x, y, 9, 2, "#22192e60");
  box(x - 5, y - 22, 10, 22, "#a7a3b8");
  r(x - 4, y - 21, 3, 20, "#d5d1df");
  box(x - 10, y - 28, 20, 7, "#c9c5d4");
  r(x - 8, y - 27, 16, 2, "#7fc6e3");
  r(x + 3, y - 31, 3, 3, steel);
  if (t % 6 < 3) r(x + 1, y - 33, 2, 1, "#bfeaf6");
}

/** A padded bench on a gym mat, an empty rack at its head end, plates on a stand at its foot. */
export function benchPress(c: Pen, x: number, y: number) {
  const { r, box, oval } = paint(c);
  r(x - 28, y - 4, 58, 5, "#2b2436");
  r(x - 27, y - 3, 56, 1, "#3d3449");
  for (const lx of [-15, 10]) box(x + lx, y - 11, 4, 9, "#9b98ad");
  box(x - 20, y - 17, 36, 8, "#b84a63");
  r(x - 18, y - 16, 32, 2, "#ef7d8f");
  for (const ux of [-24, -19]) box(x + ux, y - 33, 3, 31, "#9b98ad");
  for (const ux of [-27, -16]) r(x + ux, y - 27, 4, 2, "#c9c6d6");
  box(x + 21, y - 15, 2, 13, "#9b98ad");
  for (const py of [-14, -8]) {
    oval(x + 22, y + py, 5, 3, "#2e2a3d");
    r(x + 18, y + py - 1, 8, 1, "#6b6585");
  }
}

/** A soccer ball resting with its bottom at (x, y). */
export function soccerBall(c: Pen, x: number, y: number, spin = 0) {
  const { r, oval } = paint(c);
  oval(x, y - 4, 4, 4, ink);
  oval(x, y - 4, 3, 3, "#f5f2ea");
  const shift = spin % 2;
  r(x - 1 + shift, y - 5, 2, 2, ink);
  for (const [dx, dy] of [
    [-3, -7],
    [2, -7],
    [-3, -2],
    [2, -2],
  ])
    if ((dx + dy + spin) % 2 === 0) r(x + dx, y + dy, 1, 1, ink);
}

/** A character at play in a 40×40 canvas. Fountain and ball poses reuse the walk sheet, so outfits match. */
export function playing(c: Pen, look: Look, kind: Play, t: number, sheet: HTMLCanvasElement, facing = 0) {
  const { r, box, oval } = paint(c);
  c.clearRect(0, 0, 40, 40);
  if (kind === "bench") {
    // Lying on the bench, head toward the rack, pressing the bar.
    const lift = [3, 5, 7, 9, 9, 7, 5, 3][Math.floor(t / 2) % 8];
    oval(20, 34, 15, 2, "#22192e40");
    c.save();
    c.translate(12, 27);
    c.rotate(-Math.PI / 2);
    for (const side of [-1, 1]) box(side * 3 - 3, 14, 6, 12, "#4f3856");
    box(-7, 4, 14, 11, shirts[look.shirt]);
    for (const side of [-1, 1]) box(6, side * 4 + 3, lift + 1, 4, "#ffd29e");
    r(6 + lift, -9, 2, 23, steel);
    for (const side of [-1, 1]) oval(7 + lift, 5 + side * 12, 2, 3, plate);
    head(c, look, t % 40 > 36, 0);
    c.restore();
    return;
  }
  // Fountain: lean in for a sip now and then. Ball: light footwork on the spot.
  const sip = kind === "fountain" && t % 24 > 12;
  const pose = kind === "ball" ? Math.floor(t / 2) % 4 : 1;
  c.drawImage(sheet, pose * 40, facing * 40, 40, 40, 0, sip ? 1 : 0, 40, 40);
  if (sip) {
    const front = facing === 0 ? 31 : 6;
    for (let i = 0; i < 3; i++) r(front + (facing === 0 ? -i : i), 13 + i, 1, 1, "#9fdcf2");
  }
}
