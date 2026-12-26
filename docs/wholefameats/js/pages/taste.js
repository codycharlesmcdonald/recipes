// A taste test, on its day in the calendar (#/calendar/2026-05-19): that there was one, and nothing about what it was.
// It has no page of its own (Cody, Dec 26, 2026). The words are Cody's; the button and the logo are The Creative Dept's
// (TCD).
import { h } from "../dom.js";
import { art, toneOf } from "../art.js";

// Their own site and logo. Until the address is known there is no button: a guess could send people to someone else.
export const TCD = { site: "", logo: "", name: "The Creative Dept" };

export function tasteTest() {
  return h("section", { class: "cal-taste" },
    h("span", { class: "thumb", "data-tone": toneOf("Taste tests") }, art("Taste tests")),
    h("div", {},
      h("h3", {}, "I did a taste test this day!"),
      h("p", {}, "That\u2019s all I can tell you. It was some top secret shit, but it tasted good as hell."),
      TCD.site ? h("p", {}, h("a", { class: "button", href: TCD.site }, "Drink TCD")) : null,
      TCD.logo ? h("a", { class: "cal-taste-logo", href: TCD.site }, h("img", { src: TCD.logo, alt: TCD.name })) : null));
}
