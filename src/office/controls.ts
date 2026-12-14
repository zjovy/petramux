import type { View } from "../api";
import { accessories, characters, objects, shirts, station, type Look } from "./art";
import { today, type Preferences } from "./preferences";

export interface Actions {
  refocus: () => void;
  screen: (id: string) => string;
  rename: (id: string, name: string) => void;
  fork: (id: string) => void;
  detach: (id: string) => void;
  join: (id: string, target: string) => void;
  select: (id: string) => void;
}

export function dialog(title: string) {
  const el = document.createElement("dialog");
  el.className = "studio-dialog";
  el.innerHTML = '<header><strong></strong><button aria-label="Close">×</button></header>';
  el.querySelector("strong")!.textContent = title;
  el.setAttribute("aria-label", title);
  el.querySelector("button")!.onclick = () => el.close();
  el.onclick = (e) => {
    if (e.target !== el) return;
    const r = el.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) el.close();
  };
  el.onclose = () => el.remove();
  document.body.append(el);
  el.showModal();
  return el;
}
export function text(parent: HTMLElement, tag: string, value: string) {
  const el = document.createElement(tag);
  el.textContent = value;
  parent.append(el);
  return el;
}
export function choices(parent: HTMLElement, label: string, options: string[], index: number, change: (n: number) => void) {
  const row = text(parent, "label", label);
  const select = document.createElement("select");
  options.forEach((name, i) => select.add(new Option(name, String(i))));
  select.selectedIndex = index;
  select.onchange = () => change(select.selectedIndex);
  row.append(select);
  return select;
}
export function button(parent: HTMLElement, label: string, click: () => void) {
  const b = text(parent, "button", label) as HTMLButtonElement;
  b.onclick = click;
  return b;
}

export function customize(
  view: View,
  initial: Look,
  prefs: Preferences,
  actions: Actions,
  save: () => void,
  separate: boolean,
) {
  const el = dialog("Character & desk");
  const look = { ...initial };
  const preview = document.createElement("canvas");
  preview.width = 96;
  preview.height = 60;
  const paint = () => station(preview.getContext("2d")!, look, "working", 2, "#7ff5c3", false, false, prefs.theme);
  el.append(preview);
  paint();
  const row = text(el, "label", "Name");
  const input = document.createElement("input");
  input.maxLength = 60;
  input.value = view.name;
  row.append(input);
  const roster = text(el, "div", "");
  roster.className = "studio-roster";
  characters.forEach((name, i) => {
    const b = button(roster, "", () => {
      look.character = i;
      for (const other of roster.children) other.setAttribute("aria-pressed", String(other === b));
      paint();
    });
    b.setAttribute("aria-label", name);
    b.setAttribute("aria-pressed", String(i === look.character));
    b.style.setProperty("--index", String(i));
  });
  const swatches = text(el, "div", "");
  swatches.className = "studio-swatches";
  shirts.forEach((color, i) => {
    const b = button(swatches, "", () => {
      look.shirt = i;
      for (const other of swatches.children) other.setAttribute("aria-pressed", String(b === other));
      paint();
    });
    b.style.background = color;
    b.title = ["Jade", "Rose", "Honey", "Iris", "Ocean", "Berry"][i] + " shirt";
    b.setAttribute("aria-label", b.title);
    b.setAttribute("aria-pressed", String(look.shirt === i));
  });
  const hat = choices(el, "Accessory", accessories, look.hat, (n) => {
    look.hat = n;
    paint();
  });
  hat.options[5].disabled = !prefs.star;
  if (!prefs.star) hat.options[5].text += " · 5 turns today";
  const obj = choices(el, "On the desk", objects, look.object, (n) => {
    look.object = n;
    paint();
  });
  const more = document.createElement("details");
  el.append(more);
  text(more, "summary", "Personality & rewards");
  text(more, "p", today(prefs) + " turns today · " + prefs.turns + " total");
  choices(more, "Personality", ["Easygoing", "Bouncy", "Bookish"], look.mood ?? look.character % 3, (n) => (look.mood = n));
  choices(more, "Favorite drink", ["Coffee", "Matcha", "Cocoa"], look.drink ?? look.character % 3, (n) => (look.drink = n));
  obj.options[4].disabled = prefs.turns < 10;
  obj.options[5].disabled = !prefs.merged;
  if (obj.options[4].disabled) obj.options[4].text += " · 10 turns";
  if (obj.options[5].disabled) obj.options[5].text += " · Merge a PR";
  button(el, "Save changes", () => {
    const name = input.value.trim();
    if (!name) {
      input.focus();
      return;
    }
    prefs.looks[view.id] = look;
    if (name !== view.name) actions.rename(view.id, name);
    save();
    el.close();
  }).className = "studio-save";
  const buttons = text(el, "div", "");
  buttons.className = "studio-shelf";
  button(buttons, "Open", () => {
    el.close();
    actions.select(view.id);
  });
  if (!separate) {
    button(buttons, "Fork", () => {
      el.close();
      actions.fork(view.id);
    });
    button(buttons, "Pop out", () => {
      el.close();
      actions.detach(view.id);
    });
  }
}
