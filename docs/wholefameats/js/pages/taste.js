// A taste test, on its day in the calendar (#/calendar/2026-05-19): that there was one, and nothing about what it was.
// It has no page of its own (Cody, Dec 26, 2026). The words are Cody's; the button and the logo are The Creative
// Department's (TCD), and so are the orange and the red (css/site.css).
import { h } from "../dom.js";
import { art, toneOf } from "../art.js";

// Their own site and logo. Nothing else about them goes here: this file is public.
export const TCD = { site: "https://www.thecreativedepartment.com/", logo: "tcd/logo-red.webp", width: 640, height: 519, name: "The Creative Department" };

export function tasteTest() {
  return [h("section", { class: "cal-taste" },
    h("span", { class: "thumb", "data-tone": toneOf("Taste tests") }, art("Taste tests")),
    h("div", {},
      h("h3", {}, "I did a taste test this day!"),
      h("p", {}, "That\u2019s all I can tell you. It was some top secret shit, but it tasted good as hell."))),
    h("div", { class: "cal-tcd" },
      h("a", { href: TCD.site }, h("img", { src: TCD.logo, alt: TCD.name, width: String(TCD.width), height: String(TCD.height) })),
      h("a", { class: "button", href: TCD.site }, "Drink TCD"))];
}
