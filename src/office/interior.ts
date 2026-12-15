import { materials, paint, benchPress, type Play } from "./art";
import { playSpot } from "./layout";

type Pen = CanvasRenderingContext2D;
const ink = "#261c37",
  paper = "#fff1c9",
  sun = "#ffbf60",
  jade = "#6ed4a5",
  blue = "#75b8d9",
  rose = "#f17281";
const bindings = [rose, sun, "#9d87d7", jade, "#649ccd", "#f5d492", "#b55677"];
// Dark outline, warp, contrasting thread, couch, cushion, shadow.
const fabrics = [
  ["#28304b", "#43506d", "#e8ad72", "#ba5267", "#f88c7d", "#823c5e"],
  ["#243441", "#346054", "#f4b35e", "#a7473b", "#ee8851", "#682d3c"],
  ["#211c49", "#413476", "#62dedc", "#824699", "#cb80ed", "#462968"],
  ["#235168", "#318786", "#ffdc97", "#328790", "#61d2be", "#295376"],
];

function furnishings(c: Pen, theme: number) {
  const { box, r, oval, glow } = paint(c);
  const fans: { x: number; y: number }[] = [];
  const wood = materials[theme],
    [edge, cloth, thread, sofa, plush, shade] = fabrics[theme];
  const metal = theme === 2 ? "#9587bf" : "#c88e78";
  function shadow(x: number, y: number, w: number) {
    oval(x, y, w, 3, "#1f122958");
    r(x - w + 3, y, w * 2 - 6, 2, "#28192960");
  }
  function rug(x: number, y: number, w: number, h: number, selected = false) {
    const trim = selected ? "#ffe091" : thread;
    const border = selected ? trim : edge;
    for (let j = 2; j < h - 1; j += 3) for (const side of [x - 2, x + w]) r(side, y + j, 2, 1, trim);
    box(x, y + 1, w, h, ink);
    box(x, y, w, h, cloth, border);
    box(x + 2, y + 2, w - 4, h - 4, cloth, trim);
    for (let j = 5; j < h - 4; j += 3) r(x + 4, y + j, w - 8, 1, edge + "60");
    for (const a of [x + 6, x + w - 7])
      for (const b of [y + 6, y + h - 7]) {
        r(a - 2, b, 5, 1, trim);
        r(a, b - 2, 1, 5, trim);
        r(a, b, 1, 1, edge);
      }
    for (let i = 12; i < w - 10; i += 8) for (const dy of [4, h - 5]) r(x + i, y + dy, 3, 1, trim + "a0");
  }
  function books(x: number, y: number, n: number) {
    for (let i = 0; i < n; i++) {
      const h = 7 + ((i * 3 + 2) % 5);
      box(x + i * 4, y - h, 5, h + 1, bindings[(i * 3) % 7]);
      r(x + i * 4 + 1, y - h + 2, 3, 1, paper);
      r(x + i * 4 + 1, y - 2, 3, 1, ink + "80");
    }
  }
  function stack(x: number, y: number) {
    for (let i = 0; i < 3; i++) {
      const left = x + (i === 1 ? 2 : 0);
      box(left, y - 3 * i - 4, 14, 5, bindings[i + 1]);
      r(left + 3, y - 3 * i - 3, 10, 2, paper);
      r(left + 4, y - 3 * i - 2, 8, 1, "#c39178");
    }
  }
  function plant(x: number, y: number) {
    shadow(x, y, 11);
    box(x - 6, y - 11, 13, 12, "#a74748");
    r(x - 5, y - 7, 8, 7, "#eb7a51");
    r(x - 4, y - 6, 2, 5, "#ffa669");
    box(x - 8, y - 12, 17, 5, "#f69a61");
    r(x - 6, y - 11, 12, 1, paper);
    r(x - 1, y - 24, 3, 12, "#204f47");
    for (const [dx, dy, s] of [
      [-6, -23, 4],
      [0, -28, 5],
      [7, -22, 4],
      [-2, -21, 5],
      [-7, -16, 4],
      [5, -16, 5],
    ]) {
      const a = x + dx,
        b = y + dy;
      oval(a, b, s + 1, s, ink);
      oval(a, b, s, s - 1, "#206058");
      oval(a, b - 1, s - 1, s - 2, "#41a06e");
      r(a - 2, b - 3, 3, 2, "#87db80");
      r(a - 3, b - 2, 1, 2, "#b6e88f");
    }
    if (theme !== 1)
      for (const [dx, dy] of [
        [-6, -20],
        [3, -25],
        [6, -16],
      ]) {
        oval(x + dx, y + dy, 2, 2, theme === 2 ? "#a096fd" : "#fc8491");
        r(x + dx, y + dy, 1, 1, paper);
      }
  }
  function fern(x: number, y: number) {
    shadow(x, y, 11);
    box(x - 7, y - 14, 14, 15, "#704859");
    r(x - 6, y - 11, 9, 11, "#c27655");
    r(x - 5, y - 10, 2, 9, "#eda069");
    box(x - 8, y - 15, 16, 5, "#ffce88");
    r(x - 7, y - 12, 14, 1, "#d68069");
    for (const [dx, dy] of [
      [-2, -35],
      [-9, -30],
      [6, -32],
      [9, -23],
      [-7, -22],
      [2, -26],
    ]) {
      const n = y + dy;
      r(x - 1, n + 4, 2, -dy - 17, "#1c4743");
      for (let j = 0; j < 12; j++) {
        const a = x + Math.round(dx * (1 - j / 12)),
          b = n + j;
        const w = Math.round(Math.sin((j / 12) * Math.PI) * 3);
        r(a - w - 1, b, w * 2 + 2, 2, ink);
        r(a - w, b, w * 2, 1, "#24615c");
        r(a - w, b, w, 1, j < 5 ? "#97da84" : "#49b77a");
      }
    }
  }
  function files(x: number, y: number) {
    drawers(x, y, 18);
    for (let j = 0; j < 3; j++) {
      box(x - 7, y - 24 - 5 * j, 14, 5, "#504464");
      r(x - 6, y - 23 - 5 * j, 12, 1, metal);
      r(x - 4 + j, y - 23 - 5 * j, 8, 2, [paper, sun, rose][j]);
    }
  }
  function fan(x: number, y: number) {
    drawers(x, y, 18);
    box(x - 6, y - 24, 12, 4, "#b6b4c3");
    box(x - 2, y - 32, 5, 10, "#9290ae");
    oval(x, y - 34, 10, 10, ink);
    oval(x, y - 34, 9, 9, "#b4cbd6");
    oval(x, y - 34, 8, 8, "#515572");
    fans.push({ x, y: y - 34 });
  }
  function spin(t: number) {
    for (const { x, y } of fans) {
      oval(x, y, 8, 8, "#515572");
      for (let i = 0; i < 3; i++) {
        const a = ((i * 2) / 3 + (t % 8) / 12) * Math.PI;
        const dx = Math.round(Math.sin(a) * 4),
          dy = Math.round(Math.cos(a) * 4);
        oval(x + dx, y + dy, 3, 3, "#93a5c5");
        r(x + dx - 1, y - 2 + dy, 3, 1, "#bbe3d9");
      }
      oval(x, y, 3, 3, ink);
      oval(x, y, 2, 2, paper);
    }
  }
  function drawers(x: number, y: number, w: number) {
    shadow(x, y, Math.floor(w / 2) + 2);
    const left = x - Math.floor(w / 2);
    box(left, y - 19, w, 20, wood.side);
    for (let j = 0; j < 2; j++) {
      const top = y - 16 + j * 8;
      box(left + 2, top, w - 4, 8, wood.edge);
      r(left + 3, top + 1, w - 6, 1, wood.top);
      r(x - 3, top + 2, 6, 3, ink);
      r(x - 2, top + 2, 4, 2, wood.trim);
    }
    box(left - 1, y - 21, w + 2, 5, wood.top);
    r(left, y - 20, w, 1, wood.trim);
  }
  function cooler(x: number, y: number) {
    shadow(x, y, 10);
    box(x - 8, y - 25, 17, 26, "#7c6f91");
    r(x - 7, y - 24, 12, 23, "#c8c3c5");
    r(x - 7, y - 24, 2, 23, paper);
    box(x - 7, y - 41, 15, 16, "#407fb4");
    r(x - 6, y - 39, 11, 10, "#63b7dc");
    for (const dy of [-37, -31]) r(x - 6, y + dy, 13, 2, "#a5e6f1");
    r(x - 5, y - 39, 2, 9, "#dcffef");
    r(x + 1, y - 34, 2, 2, paper);
    box(x - 9, y - 26, 19, 5, "#efe4d3");
    box(x - 6, y - 21, 12, 13, "#514968");
    r(x - 4, y - 20, 3, 3, rose);
    r(x + 1, y - 20, 3, 3, blue);
    r(x - 3, y - 13, 5, 4, paper);
    r(x - 5, y - 5, 10, 1, "#827794");
    r(x - 5, y - 3, 10, 1, "#827794");
  }
  function printer(x: number, y: number) {
    drawers(x, y, 31);
    box(x - 9, y - 43, 18, 14, "#dfd1c3");
    r(x - 8, y - 42, 12, 9, paper);
    for (let j = 0; j < 3; j++) r(x - 6, y - 40 + j * 2, 9 - j, 1, "#a99099");
    box(x - 14, y - 33, 28, 14, "#7d7287");
    r(x - 13, y - 32, 22, 10, "#c8becc");
    r(x - 13, y - 32, 25, 2, paper);
    box(x - 10, y - 27, 20, 6, "#483b57");
    r(x - 8, y - 25, 16, 3, "#c19fa0");
    r(x - 8, y - 24, 15, 4, paper);
    r(x - 6, y - 23, 7, 1, blue);
    r(x + 6, y - 29, 4, 2, "#358d7f");
    r(x + 7, y - 29, 2, 1, jade);
  }
  function library(x: number, y: number) {
    shadow(x, y, 31);
    box(x - 29, y - 42, 58, 42, wood.side);
    r(x - 26, y - 39, 52, 35, ink);
    for (const j of [0, 1]) {
      const a = y - 26 + 13 * j;
      books(x - 25 + j * 18, a, 8);
      const left = j ? x - 25 : x + 9;
      if (j) stack(left, a);
      else {
        box(left, a - 9, 15, 10, "#976977");
        r(left + 1, a - 8, 13, 2, wood.trim);
        r(left + 5, a - 5, 6, 2, paper);
      }
      r(x - 27, a, 54, 3, wood.edge);
      r(x - 26, a, 52, 1, wood.trim);
    }
    for (const dx of [-27, 0]) {
      box(x + dx, y - 10, 27, 9, wood.edge);
      r(x + dx + 1, y - 9, 25, 1, wood.top);
      r(x + dx + 10, y - 7, 7, 2, wood.trim);
    }
    box(x - 30, y - 44, 60, 5, wood.top);
    r(x - 29, y - 43, 58, 1, wood.trim);
    stack(x - 9, y - 44);
    const a = x + 16,
      b = y - 51;
    oval(a, b, 9, 9, ink);
    oval(a, b, 8, 8, wood.edge);
    oval(a, b, 6, 6, paper);
    r(a, b - 4, 1, 5, ink);
    r(a, b, 4, 1, ink);
    r(a - 1, b - 1, 2, 2, rose);
    box(x - 23, y - 52, 12, 10, "#e08a46");
    for (let i = 0; i < 13; i++) {
      const xx = x - 29 + ((i * 7) % 18),
        yy = y - 55 + ((i * 3) % 7);
      oval(xx, yy, 4, 3, "#1d544a");
      oval(xx, yy - 1, 3, 2, i % 2 ? "#58bc7b" : "#8bcf79");
    }
    for (let i = 0; i < 9; i++) {
      const xx = x - 29 + (i % 2) * 3;
      oval(xx, y - 49 + 3 * i, 3, 3, "#214655");
      oval(xx, y - 50 + 3 * i, 2, 2, i % 2 ? "#49a875" : "#8dcc7b");
    }
  }
  function board(x: number, y: number, compact = false) {
    shadow(x, y, 34);
    for (const dx of [-25, 23]) {
      box(x + dx, y - 19, 4, 18, metal);
      box(x + dx - 4, y - 3, 12, 4, metal);
      for (const xx of [-3, 5]) r(x + dx + xx, y, 3, 2, ink);
    }
    const cut = compact ? 10 : 0;
    box(x - 34, y - 52 + cut, 69, 42 - cut, wood.edge);
    box(x - 32, y - 50 + cut, 65, 38 - cut, "#c99274");
    const boardColor = theme === 2 ? "#342e58" : theme === 1 ? "#355456" : "#fff2d3";
    r(x - 30, y - 48 + cut, 61, 34 - cut, boardColor);
    if (theme === 2) {
      glow(x, y - 27, 40, "#756eff33");
      r(x - 29, y - 48 + cut, 59, 1, "#86f3ff");
    }
    r(x - 9, y - 52 + cut, 18, 3, ink);
    r(x - 7, y - 52 + cut, 14, 2, metal);
    for (const i of [0, 1, 2]) {
      const a = x - 27 + i * 20;
      r(a, y - 45 + cut, 14, 2, [rose, blue, jade][i]);
      if (i) r(a - 3, y - 45 + cut, 1, 29 - cut, metal);
      for (let j = 0; j < (compact ? [2, 1, 2] : [3, 2, 1])[i]; j++) {
        const b = y - 40 + cut + j * 8;
        r(a + 1, b + 1, 14, 6, "#402d4377");
        r(a, b, 14, 6, [sun, rose, jade, blue][i + j]);
        r(a + 2, b + 2, 8, 1, "#694564");
        r(a + 2, b + 4, 5, 1, "#6945648c");
      }
    }
    box(x - 27, y - 12, 55, 4, metal);
    r(x + 8, y - 13, 8, 2, "#5e6db5");
    r(x + 17, y - 13, 6, 2, rose);
  }
  function lamp(x: number, y: number) {
    const lit = theme === 2 ? "#72e4fc" : "#ffcb68";
    shadow(x, y, 9);
    box(x - 8, y - 4, 16, 5, metal);
    r(x - 2, y - 43, 4, 40, ink);
    r(x - 1, y - 43, 1, 40, wood.trim);
    glow(x, y - 35, 35, lit + "64");
    for (let i = 0; i < 14; i++) {
      const s = 7 + Math.floor(i / 3);
      r(x - s - 1, y - 50 + i, 2 * s + 2, 1, ink);
      if (i) r(x - s, y - 50 + i, s * 2, 1, lit);
    }
    r(x - 11, y - 38, 22, 2, paper);
    r(x - 11, y - 36, 22, 1, ink);
    for (let j = 1; j < 13; j++) {
      r(x - 5 - Math.floor(j / 4), y - 50 + j, 2, 1, "#fff7bc80");
      r(x + 5 + Math.floor(j / 4), y - 50 + j, 2, 1, "#83354444");
    }
    r(x + 6, y - 35, 1, 7, metal);
    r(x + 5, y - 29, 3, 3, sun);
  }
  function couch(x: number, y: number) {
    shadow(x, y, 42);
    for (const dx of [-32, 26]) box(x + dx, y - 8, 7, 8, wood.side);
    box(x - 37, y - 40, 74, 33, shade);
    for (const dx of [-34, 0]) {
      box(x + dx, y - 39, 34, 23, sofa, shade);
      r(x + dx + 2, y - 38, 30, 3, plush);
      r(x + dx + 2, y - 35, 2, 12, plush);
      for (const xx of [9, 23]) {
        r(x + dx + xx, y - 29, 2, 3, shade);
        r(x + dx + xx, y - 26, 3, 1, plush);
      }
      box(x + dx, y - 19, 34, 14, shade);
      r(x + dx + 1, y - 18, 32, 8, plush);
      r(x + dx + 2, y - 18, 29, 2, "#ffeed36a");
      r(x + dx + 1, y - 11, 32, 3, sofa);
    }
    for (const dx of [-41, 30]) {
      box(x + dx, y - 25, 12, 21, shade);
      r(x + dx + 1, y - 24, 10, 15, sofa);
      r(x + dx + 1, y - 24, 10, 5, plush);
      r(x + dx + 2, y - 23, 7, 1, paper);
    }
    for (const dx of [-28, 13]) {
      r(x + dx + 2, y - 16, 15, 3, shade + "6f");
      box(x + dx, y - 31, 16, 15, dx < 0 ? sun : jade);
      r(x + dx + 2, y - 30, 12, 2, paper);
      r(x + dx + 2, y - 20, 12, 3, ink + "33");
      for (let i = -4; i <= 4; i++) r(x + dx + 8 - i, y - 25 - (4 - Math.abs(i)), 1, 2 * (4 - Math.abs(i)) + 1, paper);
      r(x + dx + 7, y - 26, 3, 3, dx < 0 ? rose : cloth);
    }
    // Folded throw on the right arm.
    r(x + 30, y - 24, 9, 15, cloth);
    for (const j of [0, 3, 12]) r(x + 30, y - 24 + j, 9, 1, thread);
    for (let i = 0; i < 5; i++) r(x + 30 + 2 * i, y - 9, 1, 3, thread);
  }
  function table(x: number, y: number) {
    shadow(x, y, 30);
    for (const dx of [-23, 18]) box(x + dx, y - 11, 5, 11, wood.edge);
    box(x - 28, y - 20, 56, 15, wood.side);
    r(x - 27, y - 19, 54, 10, wood.top);
    r(x - 26, y - 10, 52, 2, wood.trim);
    // Notebook and pencil.
    box(x - 21, y - 18, 19, 9, paper);
    r(x - 12, y - 17, 1, 7, "#aa787c");
    for (let i = 0; i < 3; i++) r(x - 19, y - 16 + 2 * i, 5, 1, "#aa8492");
    r(x + 1, y - 13, 9, 2, "#dd654f");
    r(x + 2, y - 13, 5, 1, sun);
    box(x + 19, y - 19, 6, 6, paper);
    box(x + 13, y - 22, 9, 10, paper);
    r(x + 14, y - 21, 7, 3, "#7a3952");
  }
  function sideTable(x: number, y: number) {
    drawers(x, y, 32);
    stack(x - 13, y - 21);
    box(x + 3, y - 34, 10, 15, wood.trim);
    r(x + 5, y - 32, 6, 10, blue);
    r(x + 6, y - 30, 3, 3, sun);
    r(x + 5, y - 25, 6, 3, jade);
  }
  return {
    spin,
    fern,
    fan,
    files,
    plant,
    drawers,
    books,
    stack,
    cooler,
    printer,
    library,
    board,
    lamp,
    couch,
    table,
    sideTable,
    rug,
  };
}

type Bounds = { left: number; right: number; top: number; bottom: number };
export function openBands(width: number, height: number, tiles: Bounds[]) {
  const top = tiles.length ? Math.min(...tiles.map((d) => d.top)) : Math.floor(height / 2);
  const bottom = tiles.length ? Math.max(...tiles.map((d) => d.bottom)) : top;
  const rows: Bounds[] = [];
  for (const tile of [...tiles].sort((a, b) => a.top - b.top)) {
    const prev = rows.at(-1);
    if (!prev || tile.top >= prev.bottom) rows.push({ ...tile });
    else {
      prev.left = Math.min(prev.left, tile.left);
      prev.right = Math.max(prev.right, tile.right);
      prev.bottom = Math.max(prev.bottom, tile.bottom);
    }
  }
  return { top, bottom, rows: rows.map((row) => ({ ...row, roomLeft: row.left, roomRight: width - row.right })) };
}

// Draw into unoccupied space only. Render at the native sprite resolution and
// composite once per layout change, independently of the agent animation clock.
function dress(c: Pen, theme: number, tiles: Bounds[], custom: boolean) {
  const { width: w, height: h } = c.canvas;
  const { top, bottom, rows } = openBands(w, h, tiles);
  const art = furnishings(c, theme);
  const { r, glow } = paint(c);
  const middle = Math.floor(w / 2),
    bottomGap = h - bottom;
  // Light falls across the boards from the loft windows.
  const light = ["#ffa25c", "#ffbb50", "#8562ff", "#fff9a7"][theme];
  for (const x of [0, w]) {
    glow(x, 4, Math.min(w, 122), light + "38");
    for (let i = 0; i < 5; i++) r(x === 0 ? i * 2 : w - i * 2 - 2, 0, 2, h, "#190f2214");
  }
  const petals = ["#ffb2b7", "#ffad58", "#74e9ff", "#ffe4a7"][theme];
  for (let i = 0; i < h; i += 21) {
    const x = (i % 2 === 0 ? 0 : w - 29) + ((i * 37) % 26);
    r(x, i, 3, 1, petals + "95");
    r(x + 1, i + 1, 1, 1, petals + "bd");
  }
  const hits: { x: number; y: number; w: number; h: number; sofa?: boolean; play?: Play }[] = [];
  // Every water cooler doubles as a drinking fountain for idle agents.
  function cooler(x: number, y: number) {
    art.cooler(x, y);
    hits.push({ x: x - 9, y: y - 26, w: 19, h: 26, play: "fountain" });
  }
  function bench(x: number, y: number) {
    benchPress(c, x, y);
    hits.push({ x: x - 20, y: y - 17, w: 36, h: 17, play: "bench" });
  }
  // The ball is the play spot's own canvas, so it can leave the floor when someone juggles it.
  function ball(x: number, y: number) {
    hits.push({ x: x - 4, y: y - 9, w: 9, h: 9, play: "ball" });
  }
  function couch(x: number, y: number) {
    art.couch(x, y);
    hits.push({ x: x - 41, y: y - 40, w: 83, h: 40, sofa: true });
  }
  function projectBoard(x: number, y: number, compact = false) {
    art.board(x, y, compact);
    const height = compact ? 42 : 52;
    hits.push({ x: x - 34, y: y - height, w: 69, h: height });
  }
  function workroom(y: number) {
    if (w >= 220) {
      art.library(middle - 77, y);
      projectBoard(middle - 3, y);
      cooler(middle + 55, y);
      art.printer(middle + 88, y);
    } else if (w >= 157) {
      art.library(middle - 46, y);
      projectBoard(middle + 34, y);
    } else if (w >= 121) {
      projectBoard(middle - 20, y);
      cooler(middle + 38, y);
    } else projectBoard(middle, y);
    if (w > 278) {
      art.fern(20, y);
      art.plant(w - 20, y);
    }
  }
  function lounge(y: number) {
    const x = middle - (w > 181 ? 8 : 0);
    const span = Math.min(w - 16, 134);
    art.rug(x - Math.floor(span / 2), y - 44, span, 44);
    if (w >= 139) art.lamp(x - 54, y - 23);
    couch(x, y - 24);
    if (w >= 139) art.plant(x + 53, y - 15);
    if (w > 205) {
      art.fern(middle - 94, y - 9);
      art.sideTable(middle + 82, y - 12);
    }
    art.table(x, y - 4);
  }
  function lowStorage(y: number) {
    const x = middle - 6;
    if (w >= 185) {
      art.drawers(x - 61, y, 42);
      art.books(x - 78, y - 21, 8);
      if (top >= 49) art.printer(x + 59, y);
      else art.files(x + 59, y);
      art.fern(x + 87, y);
    }
    if (top >= 49) projectBoard(x, y, true);
    else {
      art.drawers(x, y, 42);
      art.stack(x - 14, y - 21);
      art.books(x + 3, y - 21, 3);
    }
  }
  const header = Math.round(top * 0.58);
  if (top >= 124 && w < 157) {
    const y = Math.round(top * 0.5);
    art.library(middle - 17, y);
    art.printer(middle + 34, y);
    projectBoard(middle, top - 5);
  } else if (top >= 66) workroom(Math.min(top - 5, header + 28));
  else if (top >= 39) lowStorage(Math.min(top - 4, header + 14));
  if (bottomGap >= 130) {
    const y = bottom + 40;
    if (w >= 150) {
      bench(middle - 40, y);
      ball(middle + 42, y - 2);
    } else ball(middle, y - 2);
  } else if (bottomGap >= 74 && middle - 125 >= 8) ball(middle - 125, bottom + bottomGap - 10);
  if (bottomGap >= 74) lounge(bottom + Math.min(bottomGap - 4, Math.floor(bottomGap / 2) + 34));
  else if (bottomGap >= 46) {
    const y = h - Math.max(4, Math.floor((bottomGap - 40) / 2));
    couch(middle, y);
    if (w >= 144) {
      art.fern(middle - 56, y);
      art.plant(middle + 57, y);
    }
    if (w > 205) {
      art.drawers(middle - 92, y, 27);
      art.stack(middle - 99, y - 21);
      art.sideTable(middle + 90, y);
    }
  }
  if (!tiles.length && h > 210) {
    art.rug(middle - 41, top - 15, 82, 31);
    art.plant(middle, top + 10);
  }
  // Side aisles stay useful even when the grid is full. A vacant half row
  // may hold a reading nook, but a user-placed open tile is always reserved.
  const hasCooler = top >= 66 && (w >= 220 || (w >= 121 && w < 157 && top < 124));
  rows.forEach(({ top, bottom, roomLeft, roomRight }, i) => {
    const height = bottom - top;
    if (height < 38) return;
    const y = top + Math.round(height / 2);
    for (const side of [0, 1]) {
      const space = side ? roomRight : roomLeft;
      if (space < 21) continue;
      const x = side ? w - Math.min(36, Math.ceil(space / 2)) : Math.min(36, Math.floor(space / 2));
      if (space > 94 && !custom && height > 58) {
        const a = side ? w - Math.floor(space / 2) : Math.floor(space / 2);
        if (bottomGap >= 46) {
          art.drawers(a - 18, y + 18, 40);
          art.books(a - 34, y - 3, 7);
          if (hasCooler) art.files(a + 16, y + 15);
          else cooler(a + 16, y + 18);
          art.fern(a + 38, y + 21);
        } else {
          art.rug(a - 42, y, 84, 21);
          couch(a, y + 11);
          art.table(a, y + 28);
        }
        continue;
      }

      const kind = (i + side * 4) % 8;
      if (kind === 0 || kind === 7) art.plant(x, y + 16);
      if (kind === 1) {
        if (space >= 50) bench(side ? w - 25 : 25, y + 18);
        else art.files(x, y + 16);
      }
      if (kind === 5) art.lamp(side ? Math.min(x, w - 13) : Math.max(x, 13), y + 24);
      if (kind === 2) art.fern(x, y + 17);
      if (kind === 6) ball(x, y + 20);
      if (kind === 3 || kind === 4) {
        if (hasCooler || kind === 3) art.fan(x, y + 21);
        else cooler(x, y + 20);
      }
    }
  });
  return { hits, spin: art.spin };
}

function mat(theme: number, selected: boolean) {
  const surface = document.createElement("canvas");
  surface.width = 96;
  surface.height = 60;
  furnishings(surface.getContext("2d")!, theme).rug(7, 32, 82, 26, selected);
  return "url(" + surface.toDataURL() + ")";
}

// Measure the actual grid. A shared table, a divider and a desk with helpers
// can all occupy very different amounts of space for the same session count.
export function roomColumns(width: number, preferred: number, compact = false) {
  // Allow for the two 5% aisles and keep about 88px per seat in compact mode.
  const capacity = Math.max(1, Math.floor(width / (compact ? 98 : 122)));
  return preferred ? Math.min(preferred, capacity) : capacity;
}

function fitRoom(room: HTMLElement, viewport: HTMLElement) {
  const { clientWidth: width, clientHeight: height } = viewport;
  if (!width || !height) return;
  room.style.removeProperty("zoom");
  delete room.dataset.fit;
  if (width <= 106 || room.getBoundingClientRect().height <= height + 0.5) return;

  function arrange(compact: boolean) {
    const columns = roomColumns(width, Number(room.dataset.columns), compact);
    room.style.setProperty("--columns", String(columns));
    room.style.setProperty("--bench", String(Math.min(columns, 2)));
    room.toggleAttribute("data-wide", columns >= 4);
    room.dataset.fit = compact ? "small" : "packed";
    return room.getBoundingClientRect().height;
  }
  if (arrange(false) <= height + 0.5) return;
  let measured = arrange(true);
  // Leave scrolling available in extreme cases so names and targets stay usable.
  let zoom = 1;
  for (let pass = 0; pass < 2 && measured > height + 0.5 && zoom > 0.7; pass++) {
    zoom = Math.max(0.7, zoom * (height - 3) / measured);
    room.style.zoom = String(zoom);
    // Grid tracks can grow in CSS pixels after zooming out. Correct once for that reflow.
    measured = room.getBoundingClientRect().height;
  }
}

export function furnish(panel: HTMLElement, room: HTMLElement) {
  const viewport = panel.querySelector<HTMLElement>(".room-scroll")!;
  const canvas = panel.querySelector<HTMLCanvasElement>(".interior > canvas")!;
  const sofas: HTMLElement[] = [];
  const spots: HTMLElement[] = [];
  const zone = document.createElement("button");
  zone.title = "View session activity";
  zone.setAttribute("aria-label", zone.title);
  zone.className = "interior-action";
  zone.hidden = true;
  zone.onmousedown = (e) => e.preventDefault();
  zone.onclick = () => panel.querySelector<HTMLButtonElement>(".attention")!.click();
  canvas.parentElement!.append(zone);

  let previousTheme = -1;
  let animate: ((tick: number) => void) | undefined;
  function render() {
    animate = undefined;
    zone.hidden = true;
    for (const sofa of sofas) sofa.hidden = true;
    for (const spot of spots) spot.hidden = true;
    const bounds = room.getBoundingClientRect();
    if (bounds.width < 175 || !bounds.height || room.dataset.furnished === "false") {
      canvas.hidden = true;
      return;
    }
    const theme = Number(panel.dataset.theme ?? 0);
    if (theme !== previousTheme) {
      panel.style.setProperty("--mat", mat(theme, false));
      panel.style.setProperty("--selected-mat", mat(theme, true));
      previousTheme = theme;
    }
    const scale = Math.max(1.45, Math.min(bounds.width / 228, 1.95));
    // On very long floors keep the canvas within the web view's pixel limit.
    const height = Math.min(bounds.height, 8192 * scale);
    canvas.hidden = false;
    canvas.style.height = height + "px";
    canvas.width = Math.round(bounds.width / scale);
    canvas.height = Math.round(height / scale);
    const tiles = [...room.children]
      .map((item) => item.getBoundingClientRect())
      .filter((rect) => rect.width && rect.top < bounds.top + height)
      .map((rect) => ({
        left: Math.round((rect.left - bounds.left) / scale),
        right: Math.round((rect.right - bounds.left) / scale),
        top: Math.round((rect.top - bounds.top) / scale),
        bottom: Math.round((rect.bottom - bounds.top) / scale),
      }));
    const { hits, spin } = dress(canvas.getContext("2d")!, theme, tiles, !!room.querySelector(".decoration"));
    spin(0);
    animate = spin;
    let i = 0,
      j = 0;
    for (const hit of hits) {
      if (hit.play) {
        if (spots[j]?.dataset.play !== hit.play) {
          spots[j]?.remove();
          spots[j] = playSpot(canvas.parentElement!, hit.play);
        }
        const spot = spots[j++];
        spot.hidden = false;
        spot.style.left = hit.x * scale + "px";
        spot.style.top = hit.y * scale + "px";
        spot.style.width = hit.w * scale + "px";
        spot.style.height = hit.h * scale + "px";
        continue;
      }
      if (hit.sofa && !sofas[i]) {
        const sofa = document.createElement("div");
        sofa.className = "sofa-place";
        canvas.parentElement!.append(sofa);
        sofas.push(sofa);
      }
      const target = hit.sofa ? sofas[i++] : zone;
      target.hidden = false;
      target.style.left = hit.x * scale + "px";
      target.style.top = hit.y * scale + "px";
      target.style.width = hit.w * scale + "px";
      target.style.height = hit.h * scale + "px";
    }
  }
  const fit = () => fitRoom(room, viewport);
  new ResizeObserver(fit).observe(viewport);
  const sizes = new ResizeObserver(render);
  function watch() {
    fit();
    sizes.disconnect();
    sizes.observe(room);
    for (const tile of room.children) sizes.observe(tile);
  }
  watch();
  // Ignore ordinary status and animation changes. Only refit when a row may
  // have changed size or when the user edits the layout.
  new MutationObserver((records) => {
    if (
      records.some(({ target, attributeName, oldValue }) => {
        if (!(target instanceof HTMLElement)) return false;
        if (attributeName === "hidden") return target.matches(".reports") && target.hidden !== (oldValue !== null);
        return target === room || target.matches(".helpers, .office-team, .decor-2 span");
      })
    )
      watch();
  }).observe(room, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeOldValue: true,
    attributeFilter: ["data-columns", "data-furnished", "hidden"],
  });
  new MutationObserver(render).observe(panel, { attributes: true, attributeFilter: ["data-theme"] });
  return (tick: number) => animate?.(tick);
}
