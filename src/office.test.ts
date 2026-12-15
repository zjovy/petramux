import { openBands, roomColumns } from "./office/interior";
import { advance, onFloor, personSize, ramp, turn, walkFrame } from "./office/motion";
import { nextLeg, pickPlays, repCount } from "./office/play";
import { expect, test } from "bun:test";
import { direction, lightAt } from "./office/art";
import { catalog, finishTurn, parseOfficePrefs, today } from "./office/preferences";
import { deskOrder, moveDesk, officeSize, officeTables, pose } from "./office";
import { waiting } from "./office/attention";
import { acceptsBreak } from "./office/lounge";
import { samePrompt } from "./office/reply";
import { furnitureSlots, insertAt } from "./office/layout";
import type { View } from "./api";

test("office width defaults to part of the window and leaves room for terminals", () => {
  expect(officeSize(1000, null).width).toBe(350);
  expect(officeSize(1600, null).width).toBe(420);
  expect(officeSize(1000, 0).width).toBe(76);
  expect(officeSize(1600, 2000).width).toBe(1040);
});

test("a narrow workspace temporarily constrains the saved office width", () => {
  const preferred = 480;
  expect(officeSize(640, preferred).width).toBe(280);
  expect(officeSize(400, preferred)).toEqual({ min: 76, max: 76, width: 76 });
  expect(officeSize(1100, preferred).width).toBe(preferred);
});

test("an unread finish shows a check until read, without masking live activity", () => {
  expect(pose("idle", true).label).toBe("Done");
  expect(pose("idle", false).label).toBe("Idle");
  expect(pose("working", true).label).toBe("Working");
  expect(pose("needs_you", true).label).toBe("Needs you");
  expect(pose("needs_you", false).label).toBe("Needs you");
});

test("working, idle and asleep keep distinct poses even without animation", () => {
  const states = [pose("working", false), pose("idle", false), pose("asleep", false)];
  expect(states.map((s) => s.label)).toEqual(["Working", "Idle", "Asleep"]);
  expect(new Set(states.map((s) => s.action)).size).toBe(3);
});

test("plain terminals and inactive sessions never claim to be working", () => {
  for (const status of ["starting", "shell", "asleep", "exited"] as const) {
    expect(pose(status, true).label.toLowerCase()).toBe(status);
    expect(pose(status, true).action).not.toBe(pose("working", false).action);
  }
});

test("desk order survives status updates, appends arrivals and drops stale ids", () => {
  expect(deskOrder(["b", "old", "b", "a"], ["a", "b", "c"])).toEqual(["b", "a", "c"]);
  expect(deskOrder([], ["a", "b"])).toEqual(["a", "b"]);
});

test("dragging in either direction is local to one group and never mutates session order", () => {
  const ids = ["a", "b", "c"];
  expect(moveDesk(ids, "a", "c")).toEqual(["b", "c", "a"]);
  expect(moveDesk(ids, "c", "a")).toEqual(["c", "a", "b"]);
  expect(moveDesk(ids, "a", "other")).toBe(ids);
  expect(ids).toEqual(["a", "b", "c"]);
});

test("workspace desks sit together in office order, even when the room was rearranged", () => {
  const teams = [
    { name: "#dev", ids: ["a", "b", "c"] },
    { name: "#docs", ids: ["d"] },
  ];
  const order = ["b", "d", "detached", "a", "c"];
  expect(officeTables(order, teams).map((t) => t.ids)).toEqual([["b", "a", "c"], ["d"], ["detached"]]);
  expect(officeTables(order, teams)[0].name).toBe("#dev");
  expect(officeTables(order, []).length).toBe(5);
});

test("moving a desk within its table and moving a whole table preserve workspace membership", () => {
  const teams = [
    { name: "#dev", ids: ["a", "b"] },
    { name: "#docs", ids: ["c", "d"] },
  ];
  const order = ["a", "b", "c", "d", "e"];
  expect(moveDesk(order, "a", "b", teams)).toEqual(["b", "a", "c", "d", "e"]);
  expect(moveDesk(order, "b", "d", teams)).toEqual(["c", "d", "a", "b", "e"]);
  expect(moveDesk(order, "e", "b", teams)).toEqual(["e", "a", "b", "c", "d"]);
  expect(moveDesk(order, "d", "a", teams)).toEqual(["c", "d", "a", "b", "e"]);
  expect(teams[0].ids).toEqual(["a", "b"]);
});

test("office lighting follows the local clock across midnight", () => {
  expect([0, 5, 6, 13, 14, 18, 19, 23].map(lightAt)).toEqual([3, 3, 1, 1, 2, 2, 3, 3]);
});

test("office personalizations survive reload without accepting invalid artwork or a broken shelf", () => {
  const look = { character: 2, hat: 3, shirt: 4, object: 1 };
  const saved = {
    theme: 2,
    weather: 1,
    focus: true,
    items: ["plant", "coffee", "cat"],
    turns: 14,
    looks: { s1: look, bad: { ...look, character: 6 } },
  };
  const prefs = parseOfficePrefs(JSON.stringify(saved));
  expect(prefs.looks.s1).toEqual(look);
  expect(prefs.looks.bad).toBeUndefined();
  expect(prefs.focus).toBe(true);
  expect(prefs.turns).toBe(14);
  expect(prefs.items).toEqual(saved.items);
  const fallback = parseOfficePrefs('{"theme":-1,"items":["cat","cat","plant"]}');
  expect(fallback.items).toEqual(["coffee", "plant", "cat"]);
  expect(fallback.theme).toBe(0);
  expect(parseOfficePrefs("broken")).toEqual(parseOfficePrefs(null));
});

test("walking uses all eight directions in canvas coordinates", () => {
  const vectors = [
    [1, 0],
    [1, 1],
    [0, 1],
    [-1, 1],
    [-1, 0],
    [-1, -1],
    [0, -1],
    [1, -1],
  ];
  expect(vectors.map(([x, y]) => direction(x, y))).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
});

test("the daily challenge resets at local midnight and keeps the reward", () => {
  const prefs = parseOfficePrefs(null),
    day = new Date(2026, 11, 14, 23, 59),
    night = new Date(2026, 11, 15, 0, 1);
  for (let i = 0; i < 5; i++) finishTurn(prefs, day);
  expect(prefs.star).toBe(true);
  expect(today(prefs, night)).toBe(0);
  finishTurn(prefs, night);
  expect(parseOfficePrefs(JSON.stringify(prefs))).toMatchObject({ turns: 6, today: 1, star: true });
});

test("furniture slots stay between whole workspaces", () => {
  const desk = { kind: -1, label: "team", ids: ["a", "b"], slot: 0 };
  const divider = { kind: 3, label: "Library", slot: 0 };
  const plant = { kind: 1, label: "", slot: 0 };
  expect(furnitureSlots([plant, desk, divider, plant])).toEqual([plant, { ...divider, slot: 1 }, { ...plant, slot: 1 }]);
  const p = parseOfficePrefs(
    JSON.stringify({ columns: 4, decor: [divider, { ...plant, slot: -1 }, { ...plant, kind: 10 }] }),
  );
  expect(p.decor).toEqual([divider]);
  expect(p.columns).toBe(0);
});

test("furnishings fit around shared workspaces and a partial last row", () => {
  const room = openBands(230, 280, [
    { left: 23, right: 207, top: 45, bottom: 135 },
    { left: 23, right: 115, top: 143, bottom: 215 },
    { left: 115, right: 207, top: 149, bottom: 208 },
    { left: 23, right: 115, top: 220, bottom: 265 },
  ]);
  expect(room.top).toBe(45);
  expect(room.bottom).toBe(265);
  expect(room.rows.map((r) => [r.roomLeft, r.roomRight])).toEqual([
    [23, 23],
    [23, 23],
    [23, 115],
  ]);
  expect(openBands(200, 240, [])).toEqual({ top: 120, bottom: 120, rows: [] });
});

test("existing rooms get scenery by default and can keep only their own decor", () => {
  const decor = [{ kind: 3, slot: 1, label: "Design" }];
  expect(parseOfficePrefs(JSON.stringify({ decor }))).toMatchObject({ decor, furnished: true });
  expect(parseOfficePrefs(JSON.stringify({ decor, furnished: false }))).toMatchObject({ decor, furnished: false });
});

function session(status: View["status"], id = "a", since = 42): View {
  return {
    id,
    status,
    since,
    createdAt: 1,
    name: "Patch",
    repo: "",
    workdir: "",
    parent: null,
    note: null,
    outdated: false,
    subagents: [],
  };
}

test("waiting prompts include all workspaces in age order without rearranging the office", () => {
  const views = [session("needs_you", "b", 90), session("working"), session("needs_you", "c", 50), session("idle", "d")];
  expect(waiting(views).map((v) => v.id)).toEqual(["c", "b"]);
  expect(views.map((v) => v.id)).toEqual(["b", "a", "c", "d"]);
});

test("only an unchanged working or idle Claude session can receive a sofa request", () => {
  for (const status of ["starting", "shell", "asleep", "working", "needs_you", "idle", "exited"] as const) {
    const v = session(status);
    expect(acceptsBreak(v, { ...v })).toBe(status === "working" || status === "idle");
  }
  const v = session("idle");
  for (const changed of [
    undefined,
    session("working"),
    session("idle", "b"),
    session("idle", "a", 43),
    { ...v, note: "Updated" },
  ]) {
    expect(samePrompt(v, changed)).toBe(false);
    expect(acceptsBreak(v, changed)).toBe(false);
  }
});

test("layout moves a whole table or decoration without changing the undo snapshot", () => {
  const room = ["sofa", "shared table", "desk"];
  expect(insertAt(room, 0, 2)).toEqual(["shared table", "desk", "sofa"]);
  expect(insertAt(room, 1, 0)).toEqual(["shared table", "sofa", "desk"]);
  expect(insertAt(room, 0, -1)).toEqual(room);
  expect(room).toEqual(["sofa", "shared table", "desk"]);
});

test("a crowded floor can use more columns, within the user's preferred layout", () => {
  expect(roomColumns(414, 0)).toBe(3);
  expect(roomColumns(414, 0, true)).toBe(4);
  expect(roomColumns(414, 2, true)).toBe(2);
  expect(roomColumns(680, 1)).toBe(1);
  expect(roomColumns(280, 3)).toBe(2);
  expect(roomColumns(110, 0, true)).toBe(1);
});

test("a walker moves toward its target and never overshoots", () => {
  const half = advance({ x: 0, y: 0 }, { x: 10, y: 0 }, 50, 0.1);
  expect(half).toEqual({ pos: { x: 5, y: 0 }, arrived: false });
  const done = advance({ x: 0, y: 0 }, { x: 3, y: 4 }, 50, 1);
  expect(done).toEqual({ pos: { x: 3, y: 4 }, arrived: true });
});

test("walking speeds up from a stop and slows into the next one", () => {
  expect(ramp(60, 0, 100)).toBe(18);
  expect(ramp(60, 50, 50)).toBe(60);
  expect(ramp(60, 100, 0)).toBe(18);
  expect(ramp(60, 7, 100)).toBeGreaterThan(18);
  expect(ramp(60, 7, 100)).toBeLessThan(60);
});

test("feet step in time with the distance covered", () => {
  expect([0, 9, 10, 19, 20, 30, 40].map((d) => walkFrame(d, 10))).toEqual([0, 0, 1, 1, 2, 3, 0]);
});

test("a walker keeps facing one way through small wobbles", () => {
  const deg = (a: number) => [Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)] as const;
  expect(turn(0, ...deg(20))).toBe(0);
  expect(turn(0, ...deg(45))).toBe(1);
  expect(turn(6, ...deg(-80))).toBe(6);
  expect(turn(6, ...deg(180))).toBe(4);
});

test("the shop's play props survive a reload, unknown furniture does not", () => {
  const decor = [7, 8, 9, 10].map((kind, slot) => ({ kind, slot, label: "" }));
  const prefs = parseOfficePrefs(JSON.stringify({ decor }));
  expect(prefs.decor.map((d) => d.kind)).toEqual([7, 8, 9]);
  expect(catalog.slice(7)).toEqual(["Water fountain", "Bench press", "Soccer ball"]);
});

test("idle agents pick a free play spot only after 20 seconds idle", () => {
  const spots = [{ key: "f", kind: "fountain", capacity: 1, taken: 0 }];
  const now = 100000;
  expect(pickPlays([{ id: "a", since: now - 19000 }], spots, 0, now, () => 0)).toEqual([]);
  expect(pickPlays([{ id: "a", since: now - 21000 }], spots, 0, now, () => 0)).toEqual([{ id: "a", spot: "f" }]);
});

test("no more than three agents play at once, and spots hold their capacity", () => {
  const now = 100000,
    idle = ["a", "b", "c", "d"].map((id) => ({ id, since: 0 }));
  const spots = [
    { key: "ball", kind: "ball", capacity: 2, taken: 1 },
    { key: "bench", kind: "bench", capacity: 1, taken: 0 },
    { key: "f", kind: "fountain", capacity: 1, taken: 0 },
  ];
  const picks = pickPlays(idle, spots, 1, now, () => 0);
  expect(picks.length).toBe(2);
  expect(picks.filter((p) => p.spot === "ball").length).toBeLessThanOrEqual(1);
  expect(pickPlays(idle, spots, 3, now, () => 0)).toEqual([]);
  // Unlucky rolls leave everyone at their desks.
  expect(pickPlays(idle, spots, 0, now, () => 0.99)).toEqual([]);
});

test("a player heads home when play time is up or work arrives", () => {
  expect(nextLeg("out", true, 0, 8000)).toBe("out");
  expect(nextLeg("out", false, 0, 8000)).toBe("back");
  expect(nextLeg("play", true, 7999, 8000)).toBe("play");
  expect(nextLeg("play", true, 8000, 8000)).toBe("back");
  expect(nextLeg("play", false, 100, 8000)).toBe("back");
  expect(nextLeg("back", true, 0, 8000)).toBe("back");
});

test("bench reps count from when the player lay down, not from page load", () => {
  expect(repCount(0)).toBe(0);
  expect(repCount(2319)).toBe(0);
  expect(repCount(2320)).toBe(1);
  expect(repCount(10 * 2320)).toBe(10);
});

test("people are drawn at the desks' own pixel scale, however big or small the desks get", () => {
  // A desk sprite is 96 art pixels wide and a person frame 40, so they share one scale.
  expect(personSize(96)).toBe(40);
  expect(personSize(48)).toBe(20);
  expect(personSize(240)).toBe(100);
});

test("walkers stay on the floor, never up past the window or below it", () => {
  const floor = { top: 200, bottom: 600 };
  expect(onFloor({ x: 5, y: -40 }, floor)).toEqual({ x: 5, y: 200 });
  expect(onFloor({ x: 5, y: 900 }, floor)).toEqual({ x: 5, y: 600 });
  expect(onFloor({ x: 5, y: 300 }, floor)).toEqual({ x: 5, y: 300 });
});
