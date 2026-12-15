import { paint, materials } from "./art";

type Pen = CanvasRenderingContext2D;
type Brush = ReturnType<typeof paint>;
const ink = "#211b34";
const skies = [
  ["#4184c6", "#55a5db", "#70bfe6", "#8addf1", "#b2e8e8", "#ffeabe", "#ffda9e"],
  ["#594384", "#905499", "#d7688f", "#ff8e77", "#ffb26e", "#ffdd89", "#fff6b7"],
  ["#141837", "#242451", "#343572", "#515193", "#7569ae", "#d381ac", "#ec97a5"],
];
function randomSource() {
  let seed = 5821;
  return (n: number) => {
    seed = (seed * 16807) % 2147483647;
    return Math.floor((seed * n) / 2147483647);
  };
}
function sky(b: Brush, theme: number, light: number) {
  const { r, oval, glow } = b,
    rand = randomSource();
  const palette = skies[light - 1],
    night = light === 3;
  palette.forEach((color, i) => r(0, i * 9, 270, 10, color));
  if (night || theme === 2) {
    for (let j = 0; j < 74; j++) {
      const x = rand(270),
        y = rand(46);
      r(x, y, 1, 1, j % 2 ? "#fff8dd" : "#d1c2ff9e");
      if (j % 12 === 0) {
        r(x - 1, y, 3, 1, "#fff8dd");
        r(x, y - 1, 1, 3, "#fff8dd");
      }
    }
  }
  if (theme === 2) return;
  const x = theme === 1 ? 148 : theme === 3 ? 161 : 173,
    y = light === 2 ? (theme === 3 ? 30 : 21) : 18;
  glow(x, y, 33, "#fff2a67d");
  oval(x, y, night ? 7 : 10, night ? 7 : 10, "#fff6ca");
  if (night) oval(x - 3, y - 2, 6, 6, palette[2]);
  for (let i = 0; i < 17; i++) {
    const left = rand(270),
      top = 10 + rand(25),
      w = 8 + rand(30);
    r(left, top, w, 1, "#fff0ce85");
    r(left + 6, top - 2, Math.floor(w * 0.6), 2, "#ffe7c956");
    r(left + 10, top - 3, 5, 1, "#fff1ea54");
  }
}
function skyline(b: Brush, neon: boolean) {
  const { r } = b,
    rand = randomSource();
  for (let layer = 0; layer < 3; layer++) {
    const shade = (neon ? ["#553b85", "#342460", "#1a153e"] : ["#94608a", "#553e71", "#2d2849"])[layer];
    for (let x = 0; x < 270; ) {
      const w = 7 + rand(11),
        top = (neon ? 42 : 37) + layer * 6 - rand(neon ? 11 : 15);
      r(x, top, w, 65 - top, shade);
      r(x + 2, top - 2, w - 5, 2, shade);
      if (rand(2)) r(x + 3, top - 7, 1, 7, shade);
      r(x, top, 2, 65 - top, "#1c183b33");
      if (neon) r(x + 2, top - 1, w - 4, 1, rand(2) ? "#f57ce5" : "#4efff7");
      for (let y = top + 2; y < 63; y += 4)
        for (let k = 3; k < w - 2; k += 3)
          if (rand(3) === 0) r(x + k, y, 2, 2, neon ? "#81fafa" : rand(2) ? "#ffbd78" : "#eea1ab");
      x += w;
    }
  }
}
function tokyo(b: Brush) {
  const { r, box, glow, oval } = b,
    rand = randomSource();
  skyline(b, false);
  // Steel lattice, two observation decks and the red antenna.
  r(113, 5, 2, 46, "#d84446");
  for (let y = 11; y < 59; y++) {
    const w = 1 + Math.floor((y - 10) ** 2 / 204);
    const color = y < 20 || y % 12 < 4 ? "#ffe9ba" : "#ed5249";
    for (const d of [-1, 1]) {
      r(113 + d * w, y, 2, 1, "#8c3245");
      r(113 + d * w, y, 1, 1, color);
      r(113 + d * Math.round((w * Math.abs((y % 10) - 5)) / 5), y, 1, 1, color);
    }
  }
  for (const y of [24, 39]) {
    const w = y === 24 ? 5 : 8;
    box(114 - w, y, w * 2, 5, "#ef6956");
    r(115 - w, y + 1, w * 2 - 2, 1, "#ffe4a6");
  }
  glow(114, 7, 8, "#ff5833a0");
  r(113, 5, 2, 2, "#fffacc");
  for (const x of [0, 71, 199, 265]) {
    r(x, 0, 6, 66, ink);
    r(x + 4, 4, 1, 61, "#935568");
  }
  for (const y of [0, 60]) {
    r(0, y, 270, 5, ink);
    r(0, y + 4, 270, 1, "#b86964");
  }
  // Blossom boughs frame the view.
  for (const flip of [false, true]) {
    for (let i = 0; i < 55; i++) {
      const x = rand(55),
        y = rand(Math.floor((57 - x) * 0.34) + 3);
      const xx = flip ? 269 - x : x;
      oval(xx, y, 5, 3, "#8d3f68");
      oval(xx, y - 2, 5, 3, "#db6091");
      r(xx - 3, y - 4, 4, 2, "#ffa3b4");
    }
  }
  for (const x of [22, 246]) {
    r(x, 0, 1, 23, ink);
    glow(x, 26, 21, "#ff703b75");
    box(x - 4, 16, 9, 21, ink);
    box(x - 7, 18, 15, 17, "#e34d36");
    r(x - 4, 19, 8, 15, "#ff9854");
    r(x - 2, 19, 4, 15, "#ffdc76");
    for (let i = 21; i < 35; i += 4) r(x - 6, i, 13, 1, "#ad2d3180");
    r(x, 37, 1, 6, ink);
    r(x - 1, 39, 3, 3, "#e74440");
  }
}
const hearth = 91;
function cabin(b: Brush, night: boolean) {
  const { r, box, glow } = b,
    rand = randomSource();
  for (const [x, y] of [
    [-2, 17],
    [88, 10],
    [138, 25],
    [181, 12],
    [235, 20],
  ]) {
    for (let j = 0; j < 44; j++) {
      const w = Math.floor(j * 1.35);
      r(x - w, y + j, w * 2, 1, night ? "#464576" : "#657698");
      r(x - w, y + j, w, 1, night ? "#2e355c" : "#476788");
      if (j < 8 + rand(5)) r(x - w, y + j, w * 2, 1, night ? "#abaddc" : "#fff1d1");
    }
  }
  for (let i = 0; i < 45; i++) {
    const x = i * 6,
      y = 24 + rand(22);
    for (let j = 0; j < 65 - y; j++) {
      const w = Math.floor(j * 0.18 + (j % 7) * 0.5);
      r(x - w, y + j, 1 + 2 * w, 1, i % 2 ? "#173749" : "#235459");
      if (j % 7 === 1) r(x - w, y + j, w + 1, 1, "#62938a");
    }
  }
  for (const x of [0, 21, 56, 122, 173, 242, 265]) {
    r(x, 0, 6, 65, "#422335");
    r(x + 3, 0, 2, 65, "#824937");
  }
  for (const y of [0, 57]) {
    r(0, y, 270, 9, "#402739");
    r(0, y + 5, 270, 2, "#b66b43");
  }
  for (let i = 0; i < 270; i++) {
    const y = 3 + Math.round(8 * Math.abs(Math.sin((i * Math.PI) / 90)));
    r(i, y, 1, 1, ink);
    if (i % 13 === 6) {
      r(i - 1, y + 1, 3, 3, "#ffe499");
      glow(i, y + 2, 8, "#ffaf4f9e");
    }
  }
  // Stone chimney with a timber mantel.
  const left = hearth - 30;
  r(left, 0, 60, 67, ink);
  for (let j = 0; j < 9; j++)
    for (let i = 0; i < 5; i++) {
      const x = left + 1 + i * 12;
      r(x, j * 8, 11, 7, ["#85534b", "#63434a", "#79504a"][rand(3)]);
      r(x, j * 8, 9, 1, "#ac7160");
    }
  box(left - 4, 19, 68, 8, "#814233");
  r(left - 3, 20, 65, 2, "#eb9555");
  r(left, 27, 60, 2, "#341e35");
  box(hearth - 24, 30, 48, 37, "#40212b");
  box(hearth - 21, 33, 42, 34, "#2a1727");
  glow(hearth, 54, 36, "#ff6c248c");
  for (const x of [left + 6, left + 47]) {
    box(x, 13, 8, 6, "#ca643f");
    r(x + 2, 8, 4, 7, "#fff3a8");
    glow(x + 4, 14, 15, "#ff992896");
  }
  for (let j = 0; j < 4; j++)
    box(hearth - 13 + j, 13 - j * 3, 26 - j * 2, 3, ["#a83d3b", "#efb358", "#2d7062", "#964052"][j]);
}
function lab(b: Brush) {
  const { r, oval, box, glow } = b;
  // A ringed planet between the towers.
  glow(146, 21, 52, "#ef71f3a1");
  oval(146, 23, 19, 19, "#f79de8");
  oval(145, 25, 18, 17, "#a159d1");
  for (let j = -12; j <= 14; j += 5) {
    const w = Math.floor(Math.sqrt(280 - j * j));
    r(146 - w, 24 + j, w * 2, 2, "#6d53c9");
  }
  for (let x = -45; x <= 45; x++) {
    const y = 24 - Math.floor(x * 0.26) - Math.floor((x * x) / 420);
    r(146 + x, y, 1, 3, "#573ca8");
    r(146 + x, y, 1, 2, "#72f4ff");
    r(146 + x, y + 4, 1, 1, "#fa91ec");
  }
  skyline(b, true);
  for (const side of [0, 1]) {
    const flip = (x: number, w: number) => (side ? 270 - x - w : x);
    for (let j = 0; j < 66; j++) {
      const w = 24 + Math.max(0, 20 - j, j - 44);
      r(flip(0, w), j, w, 1, "#14142d");
      r(flip(w - 4, 2), j, 2, 1, "#6652ae");
      r(flip(w - 1, 1), j, 1, 1, "#66f6ff");
    }
    box(flip(1, 17), 10, 17, 42, "#35345c");
    for (let j = 0; j < 5; j++) {
      box(flip(3, 13), 12 + j * 8, 13, 7, "#1d1c3a");
      r(flip(5, 6), 14 + j * 8, 6, 2, "#594a8b");
      r(flip(12, 2), 14 + j * 8, 2, 2, j === 2 ? "#ff718e" : "#53ffd9");
    }
    for (let j = 0; j < 66; j++) r(flip(84 + Math.floor(j / 4), 3), j, 3, 1, "#1e1c42");
  }
  for (const y of [0, 60]) {
    r(0, y, 270, 6, "#19172f");
    r(29, y + 3, 212, 1, "#655798");
  }
  for (const x of [38, 176]) {
    r(x, 2, 56, 2, "#62faff");
    glow(x + 27, 2, 28, "#39dfff50");
  }
}
function beach(b: Brush, light: number) {
  const night = light === 3;
  const { r, oval } = b;
  r(0, 35, 270, 29, night ? "#20335e" : light === 2 ? "#935a91" : "#258cb0");
  r(0, 35, 270, 2, "#d1fff3");
  r(0, 45, 270, 18, night ? "#255077" : light === 2 ? "#cf777e" : "#35bec0");
  for (let j = 0; j < 270; j++) {
    const y = 55 + Math.floor(2 * Math.sin(j / 13));
    r(j, y, 1, 10, night ? "#655978" : "#ffcb8b");
    r(j, y - 2, 1, 2, night ? "#94c8df" : "#fff7ca");
  }
  for (let i = 0; i < 9; i++) {
    const w = 3 + Math.floor(i * 0.6);
    r(161 - w + Math.round(3 * Math.sin(i * 2)), 36 + i * 2, w * 2, 1, night ? "#cccaff8c" : "#ffefadba");
  }
  for (const x of [18, 255]) {
    oval(x, 35, 58, 5, "#308385");
    oval(x, 31, 36, 8, "#257775");
    r(x - 48, 35, 96, 3, "#296174");
    const d = x === 18 ? 1 : -1;
    for (let j = 0; j < 48; j++) {
      const a = x + d * Math.floor(24 * Math.sin(1.6 + j / 28));
      r(a, 12 + j, 6, 1, "#432d44");
      r(a + 1, 12 + j, j % 5 ? 2 : 4, 1, "#82483a");
    }
    for (const dir of [-1, 1])
      for (const k of [-1, 0, 1])
        for (let i = 0; i < 33; i++) {
          const y = 13 + Math.floor(i * i * 0.023 + (k * 0.55 - 0.35) * i);
          const xx = x + d * 24 + dir * i;
          r(xx, y, 1, Math.max(1, 7 - Math.floor(i / 6)) + (i % 5 === 1 ? 0 : 3), "#185254");
          r(xx, y, 1, 2, "#429859");
        }
  }
  r(198, 42, 22, 2, ink);
  r(201, 44, 16, 2, "#c44c3c");
  r(208, 24, 1, 18, ink);
  for (let j = 0; j < 15; j++) {
    r(210, 25 + j, 1 + Math.floor(j * 0.7), 1, "#fff4cf");
    r(207 - Math.floor(j * 0.5), 26 + j, 1 + Math.floor(j * 0.5), 1, "#ff925c");
  }
  for (const x of [85, 98, 112]) {
    const y = 13 + (x % 7);
    for (let i = -4; i <= 4; i++) r(x + i, y - Math.round(Math.abs(i) * 0.6), 1, 1, ink);
  }
  for (let x = 0; x < 270; x += 15) {
    r(x, 0, 15, 6, x % 2 ? "#ff7561" : "#fff2cc");
    oval(x + 7, 5, 7, 3, x % 2 ? "#d4534c" : "#ffcf97");
  }
}

function counter(b: Brush, theme: number) {
  const { r, box } = b,
    rand = randomSource(),
    m = materials[theme];
  r(0, 64, 270, 32, ink);
  r(0, 65, 270, 14, m.top);
  r(0, 66, 270, 2, m.edge);
  r(0, 77, 270, 2, m.trim);
  for (let j = 0; j < 48; j++) r(rand(270), 68 + rand(9), rand(12), 1, "#28183429");
  r(0, 80, 270, 14, m.side);
  for (let x = 3; x < 269; x += 44) {
    box(x, 81, 43, 12, m.edge, m.side);
    r(x + 2, 82, 39, 1, m.top);
    r(x + 2, 89, 39, 2, "#2a133624");
    if (theme === 2) {
      r(x + 7, 85, 29, 2, ink);
      r(x + 8, 85, 12, 1, m.trim);
    } else {
      r(x + 17, 85, 9, 3, ink);
      r(x + 17, 85, 9, 2, m.trim);
    }
  }
}

// Finish the outer ends of the counter without covering draggable objects.
function corners({ r, box, oval }: Brush, theme: number) {
  if (theme === 2) {
    for (const x of [1, 248]) {
      box(x, 56, 21, 20, "#4d4684");
      box(x + 2, 58, 17, 14, "#1b2042");
      for (let j = 0; j < 4; j++) r(x + 4, 60 + j * 3, 5 + ((j * 4) % 9), 1, j === 0 ? "#ff7bf8" : "#68eae6");
      r(x + 5, 73, 9, 1, "#70bee1");
    }
    return;
  }
  for (const side of [0, 1]) {
    const x = side ? 259 : 10;
    if (theme !== 3 && !side) {
      for (let j = 0; j < 3; j++) {
        box(j * 2 - 3, 72 - j * 5, 24, 6, ["#7a4580", "#d65a48", "#358486"][j]);
        r(j * 2, 74 - j * 5, 16, 2, "#ffc485");
      }
    }
    const y = side || theme === 3 ? 76 : 61;
    box(x - 7, y - 10, 15, 11, theme === 3 ? "#fff5ca" : "#cb5a42");
    r(x - 5, y - 8, 3, 7, "#ffbd7b");
    for (let j = 0; j < 8; j++) {
      const dx = x + Math.floor(8 * Math.cos(j * 2.4)),
        dy = y - 12 - j;
      oval(dx, dy, 5, 3, "#1e4544");
      oval(dx, dy - 1, 4, 2, j % 2 ? "#3f965c" : "#61b975");
      r(dx - 2, dy - 2, 3, 1, "#c8e87d");
    }
    if (side || theme === 3)
      for (let j = 0; j < 7; j++) {
        const dx = x + ((j % 2) * 6 - 3),
          dy = y - 14 + j * 4;
        r(x, dy, 1, 4, "#153740");
        oval(dx, dy + 1, 3, 2, "#28574d");
        r(dx - 2, dy, 4, 2, "#75b368");
      }
  }
}

// Draw the architecture once per lighting change. Animated details never redraw the scenery.
/** `onScene` gets the still scene (no weather or flicker) each time the theme or lighting changes. */
export function backdrop(target: Pen, onScene?: (scene: HTMLCanvasElement) => void) {
  const cache = document.createElement("canvas");
  cache.width = 270;
  cache.height = 96;
  const b = paint(cache.getContext("2d")!),
    front = paint(target);
  let previous = "";
  return (theme: number, light: number, weather: number, t: number) => {
    const key = theme + "/" + light;
    if (previous !== key) {
      sky(b, theme, light);
      switch (theme) {
        case 1:
          cabin(b, light === 3);
          break;
        case 2:
          lab(b);
          break;
        case 3:
          beach(b, light);
          break;
        default:
          tokyo(b);
      }
      if (light === 3 && theme !== 2) b.r(0, 0, 270, 64, "#15143524");
      counter(b, theme);
      corners(b, theme);
      if (light === 3) {
        b.r(0, 64, 270, 32, "#140f3852");
        for (const x of [47, 135, 223]) b.glow(x, 73, 31, theme === 2 ? "#57d7ff42" : "#ffad4c5a");
      }
      previous = key;
      onScene?.(cache);
    }
    target.drawImage(cache, 0, 0);
    const { r, glow } = front;
    if (theme === 1) {
      for (let k = 0; k < 7; k++) {
        const h = 10 + Math.floor(8 * Math.sin(t * 0.69 + k * 3)) + 6;
        for (let j = 0; j < h; j++) {
          const x = hearth - 20 + k * 5 + Math.round(2 * Math.sin(j / 4 + k + t * 0.47));
          r(x, 63 - j, 6 - Math.floor((5 * j) / h), 1, j < h * 0.33 ? "#fff6a0" : j < h * 0.78 ? "#ffb238" : "#f85d29");
        }
      }
      glow(hearth, 54, 34, "#ff8f377a");
    }
    if (theme === 3)
      for (let i = 0; i < 49; i++) {
        const x = 45 + ((i * 29 + Math.floor(t / 2)) % 180),
          y = 37 + ((i * 9) % 16);
        if (x < 197 || x > 221) r(x, y, (i % 5) + 1, 1, "#d1ffffab");
      }
    if (weather) {
      for (let i = 0; i < 70; i++) {
        const y = ((i * 37 + t * (weather === 1 ? 5 : 1)) % 52) + 5;
        const x = (i * 97 + i * i * 5 + Math.floor(y / 5)) % 270;
        if ((theme === 1 && (x < 25 || x > 245 || Math.abs(x - hearth) < 34)) || (theme === 2 && (x < 40 || x > 230)))
          continue;
        r(x, y, 1, weather === 1 ? 4 : 1, "#e3f3ffba");
      }
    }
    // An occasional sparrow lands on the sill.
    const visit = t % 480;
    if (visit >= 180 && visit < 235) {
      const flight = Math.max(0, 190 - visit, visit - 225);
      const x = 89 - 3 * flight,
        y = 57 - 3 * flight;
      const { oval } = front;
      r(x - 2, y + 4, 1, 3, ink);
      r(x + 1, y + 4, 1, 3, ink);
      r(x - 10, y - 1, 8, 3, ink);
      oval(x, y, 7, 5, ink);
      oval(x, y, 6, 4, "#cd7756");
      oval(x + 2, y + 1, 4, 3, "#ffe0a2");
      oval(x + 4, y - 4, 4, 4, ink);
      oval(x + 4, y - 4, 3, 3, "#d79765");
      r(x + 5, y - 5, 2, 2, ink);
      r(x + 8, y - 4, 3, 2, "#ffa646");
      oval(x - 3, y - (flight ? (visit % 3) * 2 : 0), 4, 3, "#794969");
      r(x - 4, y - 2, 3, 1, "#f3af69");
    }
  };
}

// Repeating material under the desks. Keep contrast low behind names and activity signals.
export function flooring(theme: number) {
  const canvas = document.createElement("canvas");
  canvas.width = 270;
  canvas.height = 156;
  const { r, box } = paint(canvas.getContext("2d")!),
    rand = randomSource();
  if (theme === 2) {
    r(0, 0, 270, 156, "#151735");
    for (let y = 0; y < 156; y += 26)
      for (let x = 0; x < 270; x += 45) {
        box(x, y, 45, 26, "#262948", "#11172e");
        r(x + 3, y + 1, 39, 1, "#3b4064");
        r(x + 3, y + 21, 2, 2, "#141831");
        r(x + 39, y + 21, 2, 2, "#141831");
        if (rand(4) === 0) r(x + 8, y + 22, 11, 1, "#367093");
      }
    for (const x of [5, 262])
      for (let y = 0; y < 156; y += 39) {
        r(x - 2, y, 6, 39, "#14152a");
        r(x, y + 3, 2, 31, "#4498b6");
        r(x, y + 3, 1, 31, "#8bfeff");
      }
  } else {
    const woods = [
      ["#754351", "#824856", "#854954"],
      ["#784030", "#844b35", "#935639"],
      [],
      ["#d29b69", "#e5b27d", "#dca972"],
    ][theme];
    const vertical = theme === 3;
    const plank = (x: number, y: number, w: number, h: number, color: string) =>
      vertical ? r(y, x, h, w, color) : r(x, y, w, h, color);
    for (let y = 0; y < 270; y += vertical ? 15 : 13) {
      for (let x = -rand(48); x < 270; ) {
        const w = 42 + rand(46),
          h = vertical ? 15 : 13;
        plank(x, y, w, h, woods[rand(3)]);
        plank(x, y, w, 1, "#271c3659");
        plank(x, y + 1, w, 1, "#ffdda82e");
        plank(x, y, 1, h, "#281b3659");
        for (let j = 0; j < 5; j++)
          plank(x + rand(w - 20), y + 3 + rand(h - 5), 4 + rand(16), 1, j % 2 ? "#ffcf9517" : "#30152b20");
        plank(x + 2, y + 4, 1, 1, "#29132875");
        plank(x + w - 3, y + h - 4, 1, 1, "#29132875");
        x += w;
      }
    }
    for (const x of [0, 264]) r(x, 0, 6, 156, "#29172d66");
  }
  return "url(" + canvas.toDataURL() + ")";
}
