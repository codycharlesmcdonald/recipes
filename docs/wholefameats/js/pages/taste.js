// A taste test on the calendar (#/taste/2026-05-19): that there was one, and nothing about what it was. The words are
// Cody's (Dec 25, 2026). The button and the logo are The Creative Dept's (TCD), and the page wears their colours.
import { h, put } from "../dom.js";
import { art } from "../art.js";
import { SITE_TITLE } from "../lib.js";

// Their own site and logo. Until the address is known there is no button: a guess could send people to someone else.
export const TCD = { site: "", logo: "", name: "The Creative Dept" };

export function taste(app, data, route) {
  const [y, m, d] = route.arg.split("-").map(Number);
  const day = new Date(y, m - 1, d).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  document.title = "Taste test | " + SITE_TITLE;
  app.className = "taste";
  put(app, h("section", { class: "taste-in bleed" },
    art("Taste tests"),
    h("div", { class: "taste-words" },
      h("p", { class: "taste-day" }, h("time", { datetime: route.arg }, day)),
      h("h1", {}, "I did a taste test this day!"),
      h("p", { class: "taste-line" }, "That\u2019s all I can tell you. It was some top secret shit, but it tasted good as hell."),
      TCD.site ? h("p", {}, h("a", { class: "button taste-go", href: TCD.site }, "Drink TCD")) : null,
      TCD.logo ? h("a", { class: "taste-logo", href: TCD.site }, h("img", { src: TCD.logo, alt: TCD.name })) : null,
      h("p", { class: "taste-back" }, h("a", { href: "#/calendar/" + route.arg.slice(0, 7) }, "Back to the calendar")))));
}
