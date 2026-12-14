import type { View } from "../api";
import { text, button } from "./controls";

export function waiting(views: View[]) {
  return views.filter((v) => v.status === "needs_you").sort((a, b) => a.since - b.since);
}

export function attention(panel: HTMLElement, select: (id: string) => void, status: (v: View) => string) {
  const toggle = panel.querySelector<HTMLButtonElement>(".attention")!;
  const list = document.createElement("section");
  list.className = "office-queue office-drawer";
  list.hidden = true;
  toggle.parentElement!.before(list);
  let views: View[] = [];
  function close() {
    list.hidden = true;
    toggle.setAttribute("aria-expanded", "false");
  }
  function render(sessions = views) {
    views = sessions;
    const queue = waiting(views);
    const active = views.filter((v) => v.status === "working").length;
    toggle.classList.toggle("waiting", !!queue.length);
    toggle.textContent = queue.length
      ? "Needs you · " + queue.length
      : active
        ? active + " working"
        : views.length === 1
          ? "1 session"
          : views.length + " sessions";
    toggle.title = queue.length ? "View waiting prompts" : "View session activity";
    if (list.hidden) return;
    const focused = list.contains(document.activeElement)
      ? (document.activeElement as HTMLElement).dataset.session
      : undefined;
    list.replaceChildren();
    const header = text(list, "header", "");
    text(header, "strong", queue.length ? "Needs you" : "Session activity");
    button(header, "×", close).setAttribute("aria-label", "Close session list");
    if (!views.length) text(list, "p", "Open a session to get started.");
    for (const v of queue.length ? queue : views) {
      const b = button(list, "", () => {
        close();
        select(v.id);
      });
      b.dataset.session = v.id;
      text(b, "strong", v.name + " · " + status(v));
      text(b, "span", v.note || "Open terminal ↗");
      for (const a of v.subagents ?? []) if (!a.done) text(b, "small", a.kind + " · " + a.activity);
      if (focused === v.id) b.focus({ preventScroll: true });
    }
  }
  toggle.onclick = () => {
    if (!list.hidden) return close();
    toggle.setAttribute("aria-expanded", "true");
    list.hidden = false;
    render();
    list.querySelector<HTMLElement>("[data-session]")?.focus({ preventScroll: true });
  };
  list.onkeydown = (e) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      close();
      toggle.focus();
    }
  };
  return { close, render };
}
