import { paint } from "./art";

// Small silhouettes on the same pixel grid as the furniture. The face, tail and
// steam are separate so the objects stay planted on the counter between frames.
type Pen = CanvasRenderingContext2D;
const colors: Record<string, string> = {
  x: "#2a1a30",
  d: "#a7463f",
  s: "#e67338",
  o: "#ffab50",
  h: "#ffcf79",
  p: "#ff8591",
  c: "#ffe4bd",
  w: "#fff8e2",
  b: "#874448",
  f: "#fc5274",
};
function stamp(c: Pen, x: number, y: number, rows: string[]) {
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      const color = colors[row[i]];
      if (color) {
        c.fillStyle = color;
        c.fillRect(x + i, y + j, 1, 1);
      }
    }
  });
}

function tabby(c: Pen, t: number, pet: boolean) {
  const { r } = paint(c);
  // A hooked, striped tail peeking out behind the haunches.
  const flick = [0, 0, 0, 0, 0, 0, 0, 1, 2, 2, 1, 0][Math.floor(t / 2) % 12];
  stamp(c, 22, 14 + flick, [
    "......xxxx",
    ".....xwwccx",
    ".....xcsssx",
    "......xxoosx",
    "........xohx",
    "........xdox",
    "........xdox",
    ".......xsoox",
    "......xsoosx",
    "....xxssddx",
    "..xxoooodsx",
    "xxooooddsx",
    "xssssssxx",
    ".xxxxxx",
  ]);
  stamp(c, 6, 16, [
    ".....xxxxxxxxx",
    "....xsssssssoox",
    "...xsscccccsoosx",
    "..xsoowwwwwcoodx",
    ".xsoocwwwwwwcoosx",
    ".xsoocwwwwwwcoodx",
    "xsssoocwwwwcooossx",
    "xsdooooowwooooodsx",
    "xsooodooccoodooosx",
    "xsooodooccoodooosx",
    "xdsssdoscwsodoosdx",
    ".xddxwwcxxcwwxddx",
    "..xxwcccxwcccxxx",
    "....xxxxxxxxx",
  ]);
  const y = pet ? 3 : 5;
  stamp(c, 4, y, [
    "..xxx.............xxx",
    "..xhox...........xohx",
    "..xhsox.........xoshx",
    ".xohpsoxxxxxxxxxoshhox",
    ".xohppohhhhohhhhopphox",
    ".xohsoooososoosooossox",
    ".xhooooossoooossoooosx",
    "xhoooooooohhooooooooosx",
    "xhooooooohwwhoooooooosx",
    "xsoooooohwwwwhooooooosx",
    "xsoooooocwwwwcooooooosx",
    "xdooppccwwwwwwccppooodx",
    ".xssccwwwwwwwwwwwccssx",
    "..xdccwwwwwwwwwwwccdx",
    "....xddccccccccddxx",
    ".......xxxxxxxxx",
  ]);
  for (const x of [9, 19]) {
    if (pet) {
      r(x, y + 9, 4, 1, colors.x);
      r(x + 1, y + 8, 2, 1, colors.x);
    } else if (t % 34 === 30) r(x, y + 10, 3, 1, colors.x);
    else {
      r(x, y + 8, 3, 4, colors.x);
      r(x, y + 8, 1, 1, colors.w);
    }
  }
  stamp(c, 13, y + 10, [".ppp.", "b.b.b", ".b.b."]);
  r(3, y + 11, 4, 1, colors.x);
  r(24, y + 11, 4, 1, colors.x);
  if (pet)
    stamp(c, 24, 1 + (Math.floor(t / 3) % 2), [
      ".xx...xx.",
      "xffx.xffx",
      "xwhfffffx",
      "xfffffffx",
      ".xfffffx.",
      "..xfffx..",
      "...xfx...",
      "....x....",
    ]);
}

function espresso(c: Pen, t: number, brewing: boolean) {
  const { box, r, oval } = paint(c);
  const metal = "#b9bece",
    white = "#fff9df",
    steel = "#66617a",
    red = "#ea5142",
    dark = "#932e40",
    ink = "#291c32";
  // Glass hopper and dark beans above a rounded red enamel casing.
  box(5, 0, 13, 6, steel);
  r(6, 1, 10, 1, metal);
  r(7, 2, 9, 3, "#744336");
  r(8, 2, 2, 2, "#ffc879");
  r(13, 3, 2, 1, "#dd8548");
  box(4, 6, 26, 23, dark);
  box(3, 5, 27, 10, red);
  r(5, 6, 23, 1, "#ffb675");
  r(4, 7, 2, 6, "#ff8360");
  r(26, 7, 3, 7, "#c1333b");
  r(4, 13, 25, 1, metal);
  r(5, 12, 22, 1, dark);
  // Pressure dial, power lamp and brass selector.
  oval(10, 10, 4, 4, ink);
  oval(10, 10, 3, 3, "#ffc768");
  oval(10, 10, 2, 2, white);
  r(10, 10, 1, 2, ink);
  r(brewing ? 11 : 9, 9, 1, 1, ink);
  box(16, 8, 9, 4, dark);
  r(17, 9, 2, 2, brewing ? "#ffcb50" : "#65edac");
  r(21, 9, 2, 2, metal);
  r(7, 15, 18, 11, ink);
  r(5, 15, 2, 11, red);
  r(25, 15, 2, 11, red);
  r(8, 16, 3, 9, "#4f4055");
  r(21, 16, 3, 9, "#4f4055");
  // Portafilter handle and steam wand.
  r(11, 15, 8, 2, metal);
  r(13, 17, 4, 1, "#e6ab66");
  box(17, 14, 12, 3, steel);
  r(28, 14, 4, 3, ink);
  r(31, 16, 3, 7, ink);
  r(32, 16, 1, 6, metal);
  r(29, 21, 4, 3, ink);
  r(30, 22, 3, 1, white);
  box(3, 26, 28, 4, metal);
  r(4, 28, 25, 1, steel);
  for (let x = 7; x <= 25; x += 3) r(x, 27, 1, 1, steel);
  // A porcelain cup, handle and crema.
  r(19, 20, 5, 5, white);
  r(21, 21, 2, 3, ink);
  r(9, 19, 12, 5, white);
  r(10, 24, 10, 2, metal);
  r(10, 19, 10, 1, "#ab5835");
  r(17, 20, 3, 4, "#ffd69d");
  if (brewing) {
    r(14, 17, 2, 3, "#f7ac56");
    r(12, 19, 2, 1, white);
  }
  for (let j = 0; j < 2; j++) {
    const offset = (t + j * 5) % 10;
    for (let k = 0; k < 5; k++) r(18 + j * 4 + Math.round(Math.sin((offset + k) * 0.72)), 4 - k, 1, 1, "#fff9dcdb");
  }
}

export function furniture(c: Pen, item: string, t: number, growth: number, pet: boolean, brewing: boolean) {
  c.clearRect(0, 0, 36, 32);
  const { r, oval, box } = paint(c);
  oval(18, 29, 15, 2, "#21152e80");
  if (item === "cat") return tabby(c, t, pet);
  if (item === "coffee") return espresso(c, t, brewing);
  // Terracotta planter with new shoots every two turns.
  box(11, 20, 14, 10, "#bb5448");
  r(12, 22, 9, 6, "#ec8151");
  r(13, 23, 2, 4, "#ffb36c");
  box(9, 18, 18, 5, "#ff995a");
  r(11, 19, 14, 1, "#5a3541");
  r(10, 21, 14, 1, "#e27045");
  for (let j = 0; j < Math.min(9, 4 + Math.floor(growth / 2)); j++) {
    const side = j % 2 ? 1 : -1,
      y = Math.floor(16 - j * 1.5);
    r(17, y, 2, 20 - y, "#23534c");
    c.save();
    c.translate(18, y);
    c.scale(side, 1);
    for (let k = 0; k < 10; k++) {
      const h = Math.min(3, k, 9 - k);
      const top = -h - Math.floor(k / 2);
      r(k, top, 1, h * 2 + 2, "#1d3440");
      r(k, top + 1, 1, h * 2, j % 3 ? "#33906b" : "#6ca348");
      r(k, top + 1, 1, h, j % 3 ? "#76cc83" : "#b0da60");
    }
    c.restore();
  }
  if (growth >= 10) stamp(c, 14, 0, ["..ff.ff..", ".fpppppf.", ".fpwhhpf.", "..fhhhf..", "...fff..."]);
}
