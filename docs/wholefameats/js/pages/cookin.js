// What's cookin'? A journal of what was cooked: the day, the dish (one of the recipes, or any words) and how it
// went. Kept on this device through state.js, newest first. "We cooked this" on a recipe opens it with the dish
// filled in (#/cookin?dish=<recipe id>).
import { h, put, statusLine } from "../dom.js";
import * as state from "../state.js";
import { SITE_TITLE } from "./home.js";

export function today(d = new Date()) {
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

function dayText(iso) {
  if (!iso) return "";
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
}

export function cookin(app, data, route) {
  document.title = "What's cookin'? | " + SITE_TITLE;
  const byTitle = new Map(data.recipes.map((r) => [r.title.toLowerCase(), r]));
  const start = data.recipes.find((r) => r.id === route.query.get("dish"));
  const date = h("input", { type: "date", id: "j-date", value: today() });
  const dish = h("input", { type: "text", id: "j-dish", list: "j-dishes", autocomplete: "off", value: start ? start.title : "", placeholder: "Pick a recipe or type what you made" });
  const notes = h("textarea", { id: "j-notes", placeholder: "How it went, who was there, what you'd change" });
  const status = statusLine();
  const listHost = h("div", {});
  const field = (id, label, el, more) => h("div", { class: "field" }, h("label", { for: id }, label), el, more || null);

  const draw = () => {
    const entries = state.journal();
    put(listHost, entries.length ? h("ol", { class: "journal" }, entries.map((e) => {
      const r = data.recipes.find((x) => x.id === e.recipeId);
      return h("li", {},
        h("p", { class: "journal-when" }, dayText(e.date)),
        h("p", { class: "journal-dish" }, r ? h("a", { href: "#/r/" + r.id }, e.dish) : e.dish),
        e.notes ? h("p", { class: "journal-notes" }, e.notes) : null,
        h("button", { type: "button", class: "linklike", onclick: () => {
          const res = state.deleteJournal(e.id);
          status.textContent = res === "full" ? "Not deleted. The browser would not save the change." : "Deleted " + e.dish + " from the journal.";
          draw();
        } }, "Delete"));
    })) : h("p", { class: "empty" }, "Nothing cooked yet. Add the first one above."));
  };

  const form = h("form", { class: "journal-form", novalidate: true, onsubmit: (ev) => {
    ev.preventDefault();
    const words = dish.value.trim();
    if (!words) { status.textContent = "Say what you cooked first."; dish.focus(); return; }
    const r = byTitle.get(words.toLowerCase());
    const now = Date.now();
    const res = state.addJournal({ id: "j" + now.toString(36), date: date.value || today(), dish: r ? r.title : words, recipeId: r ? r.id : "", notes: notes.value.trim(), at: now });
    if (res === "full") { status.textContent = "Not added. The browser has no room left to save it."; return; }
    status.textContent = (res === "visit" ? "Added for this visit. " + state.NOT_KEPT : "Added " + (r ? r.title : words) + " to the journal.");
    dish.value = ""; notes.value = ""; date.value = today();
    draw();
  } },
    field("j-date", "When", date),
    field("j-dish", "What", dish, h("datalist", { id: "j-dishes" }, data.recipes.map((r) => h("option", { value: r.title })))),
    field("j-notes", "Notes", notes),
    h("div", { class: "row" }, h("button", { type: "submit", class: "primary" }, "Add to the journal")));

  app.className = "cookin";
  put(app, h("h1", {}, "What's cookin'?"),
    h("p", { class: "lede" }, state.keptWords("A journal of what you cooked, kept on this device.")),
    form, status, listHost);
  draw();
}
