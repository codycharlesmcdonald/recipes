// Make a suggestion: anyone can propose a change to a recipe's title, ingredients, steps or tips. The box starts
// with what the recipe says now; Send opens an email to Cody with the recipe and the part in the subject and the
// change in the body. Nothing is sent from the site itself. When sign-in and the approval queue come (README),
// this becomes a suggestion kept for him to approve.
import { h } from "./dom.js";
import { ingredientText, SITE_TITLE } from "./lib.js";

export const SUGGEST_TO = "cody@pantsonmyhead.com";
export const PARTS = ["Title", "Ingredients", "Steps", "Tips"];

export function partText(r, part) {
  if (part === "Title") return r.title;
  if (part === "Ingredients") {
    return r.ingredients.map((g) => [g.section ? g.section + ":" : null,
      ...g.items.map((i) => (i.aside ? i.name : "- " + ingredientText(i)))].filter(Boolean).join("\n")).join("\n\n");
  }
  if (part === "Steps") {
    let n = 0;
    return r.steps.map((g) => [g.section ? g.section + ":" : null, ...g.items.map((s) => ++n + ". " + s)].filter(Boolean).join("\n")).join("\n\n");
  }
  return (r.notes || []).map((t) => "- " + t).join("\n");
}

export function mailHref(r, part, text, name) {
  const subject = SITE_TITLE + " suggestion: " + r.title + ", " + part.toLowerCase();
  const body = "Recipe: " + r.title + " (#/r/" + r.id + ")\nPart: " + part + (name ? "\nFrom: " + name : "") + "\n\nSuggested:\n" + text + "\n";
  return "mailto:" + SUGGEST_TO + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body);
}

export function suggestPanel(r, close) {
  const field = (id, label, el) => h("div", { class: "field" }, h("label", { for: id }, label), el);
  const pick = h("select", { id: "s-part" }, PARTS.map((p) => h("option", { value: p }, p)));
  const box = h("textarea", { id: "s-text", rows: "8" });
  const who = h("input", { type: "text", id: "s-who", autocomplete: "name" });
  const send = h("a", { class: "button", href: "#" }, "Send by email");
  const refresh = () => send.setAttribute("href", mailHref(r, pick.value, box.value, who.value.trim()));
  pick.addEventListener("change", () => { box.value = partText(r, pick.value); refresh(); });
  box.addEventListener("input", refresh);
  who.addEventListener("input", refresh);
  box.value = partText(r, pick.value);
  refresh();
  return h("section", { class: "suggest-panel", "aria-label": "Suggest a change" },
    h("h2", {}, "Suggest a change"),
    h("p", { class: "quiet small" }, "Change the words the way you'd have them. Send opens an email to Cody with your change, and he puts it in the cookbook."),
    field("s-part", "Which part", pick), field("s-text", "Your change", box), field("s-who", "Your name (if you like)", who),
    h("div", { class: "row" }, send, h("button", { type: "button", onclick: close }, "Close")));
}
