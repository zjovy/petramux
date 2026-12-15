import type { Look } from "./art";

export const furnitureOrder = ["coffee", "plant", "cat"];
export const catalog = [
  "Sofa",
  "Planter",
  "Activity monitor",
  "Room divider",
  "Seasonal tree",
  "Aquarium",
  "Open floor",
  "Water fountain",
  "Bench press",
  "Soccer ball",
];
export type Decoration = { kind: number; slot: number; label: string };
export interface Preferences {
  decor: Decoration[];
  furnished: boolean;
  columns: number;
  theme: number;
  light: number;
  weather: number;
  focus: boolean;
  turns: number;
  day: string;
  today: number;
  star: boolean;
  merged: boolean;
  items: string[];
  looks: Record<string, Look>;
}

const key = "petramux.office-studio";
export function parseOfficePrefs(raw: string | null): Preferences {
  const settings: Preferences = {
    decor: [],
    furnished: true,
    columns: 0,
    theme: 0,
    light: 0,
    weather: 0,
    focus: false,
    turns: 0,
    day: "",
    today: 0,
    star: false,
    merged: false,
    items: [...furnitureOrder],
    looks: Object.create(null),
  };
  if (!raw) return settings;
  const index = (n: number, limit: number) => Number.isInteger(n) && n >= 0 && n < limit;
  try {
    const p: Preferences = JSON.parse(raw);
    settings.furnished = p.furnished !== false;
    if (index(p.columns, 4)) settings.columns = p.columns;
    if (Array.isArray(p.decor))
      settings.decor = p.decor
        .filter(
          (d) =>
            d &&
            index(d.kind, catalog.length) &&
            index(d.slot, 10000) &&
            typeof d.label === "string" &&
            d.label.length <= 32,
        )
        .slice(0, 40);
    if (index(p.theme, 4)) settings.theme = p.theme;
    if (index(p.light, 4)) settings.light = p.light;
    if (index(p.weather, 3)) settings.weather = p.weather;
    if (index(p.turns, Number.MAX_SAFE_INTEGER)) settings.turns = p.turns;
    if (typeof p.day === "string" && index(p.today, Number.MAX_SAFE_INTEGER)) {
      settings.day = p.day;
      settings.today = p.today;
    }
    settings.star = p.star === true;
    settings.focus = p.focus === true;
    settings.merged = p.merged === true;
    if (Array.isArray(p.items) && p.items.length === 3 && furnitureOrder.every((id) => p.items.includes(id)))
      settings.items = p.items;
    for (const [id, look] of Object.entries(p.looks ?? {})) {
      if (
        look &&
        index(look.character, 6) &&
        index(look.hat, 6) &&
        index(look.shirt, 6) &&
        index(look.object, 6) &&
        (look.mood === undefined || index(look.mood, 3)) &&
        (look.drink === undefined || index(look.drink, 3))
      )
        settings.looks[id] = look;
    }
  } catch {
    /* Fall back to defaults when a preference is unreadable. */
  }
  return settings;
}
export function preferences() {
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(key);
  } catch {
    /* local storage unavailable */
  }
  const prefs = parseOfficePrefs(saved);
  const save = () => {
    try {
      localStorage.setItem(key, JSON.stringify(prefs));
    } catch {
      /* use this window's settings */
    }
  };
  return { prefs, save };
}

export function today(p: Preferences, date = new Date()) {
  return date.toDateString() === p.day ? p.today : 0;
}
export function finishTurn(p: Preferences, date = new Date()) {
  p.turns++;
  p.today = today(p, date) + 1;
  p.day = date.toDateString();
  p.star ||= p.today >= 5;
}
