// Rows of recipes with a star on each, and the star itself. Used by Browse, Saved and the recipe page.
import { h, lineIcon, starIcon } from "./dom.js";
import { shortTime, chapterOf } from "./lib.js";
import { isStarred, setStar } from "./state.js";
import { daysMark, ownMark } from "./recipe-view.js";

// a small drawing for each chapter; a chapter with none of its own (one a visitor made up) gets a fork and knife
const CHAPTER_ICONS = {
  "Brekky": "M12 4c3 0 4 2 6 4s3.5 5 1 8-5 2.5-8 4-7-1-8-5 1-5 3-7 3-4 6-4z M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6z",
  "Bites": "M9 12a3 3 0 1 0 0 6a3 3 0 1 0 0-6z M15 6a3 3 0 1 0 0 6a3 3 0 1 0 0-6z M4 20l2.9-2.9 M11.1 12.9l1.8-1.8 M17.1 6.9L20 4",
  "Soups & Salads": "M4 11h16a8 8 0 0 1-5 7.4V20H9v-1.6A8 8 0 0 1 4 11z M9.5 4c-1 1.5 1 2.5 0 4 M14.5 4c-1 1.5 1 2.5 0 4",
  "Sammies & Burgs": "M4 10.5a8 6.5 0 0 1 16 0z M4 14c1.3 0 1.3 1 2.7 1s1.3-1 2.6-1 1.4 1 2.7 1 1.3-1 2.7-1 1.3 1 2.6 1 1.4-1 2.7-1 M4.5 17.5h15a2.5 2.5 0 0 1-2.5 2.5H7a2.5 2.5 0 0 1-2.5-2.5z",
  "Noods & Rice": "M4 12h16a8 8 0 0 1-5 7.2V20.5H9v-1.3A8 8 0 0 1 4 12z M8 12V5.7 M11 12V5 M14 12V4.4 M4 6.5L20 3",
  "Chicken": "M14 4a6 6 0 0 1 6 6c0 4-4 6-8 6l-4-4c0-4 2-8 6-8z M10 14l-3.4 3.4 M4.3 15.7a1.5 1.5 0 1 0 0 3a1.5 1.5 0 1 0 0-3z M6.8 18.2a1.5 1.5 0 1 0 0 3a1.5 1.5 0 1 0 0-3z",
  "Meat, Seafood & Tofu": "M3 12c3-5 9-6 13-1.5L21 7v10l-5-3.5C12 18 6 17 3 12z M7.5 11h.01",
  "Veggies & Sides": "M12.5 8.5a4 4 0 0 1 3 3c-2 4-6.5 7.5-11.5 8.5 1-5 4.5-9.5 8.5-11.5z M15 9l5-5 M15 9c-.5-2 0-4 1.5-5.5 M15 9c2 .5 4 0 5.5-1.5",
  "Bread & Dough": "M6 10.5a3 3 0 0 1 .5-5.9h11a3 3 0 0 1 .5 5.9V19a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1z",
  "Sauces & Dips": "M10 3h4v3l2 3v11a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V9l2-3z M8 12h8 M8 17h8",
  "Staples": "M7 4h10v3H7z M8 7c-2 1-2.5 2-2.5 4v7a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-7c0-2-.5-3-2.5-4 M5.5 13h13",
  "Cocktails": "M4 5h16l-8 8z M12 13v7 M8 20h8 M7 8h10",
  "Coffee & Soft Drinks": "M5 9h11v7a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z M16 11h1.5a2.5 2.5 0 0 1 0 5H16 M8.5 3c-1 1.3 1 2.2 0 3.5 M12.5 3c-1 1.3 1 2.2 0 3.5",
  "Sweets": "M7 11a5 5 0 1 1 10 0 M6 11h12 M7.5 11L12 21l4.5-10",
};
const FORK = "M8 3v18 M5 3v5a3 3 0 0 0 6 0V3 M16 21V3c2.5 1.5 3.5 4.5 3 10h-3";
export const chapterIcon = (c) => lineIcon(Object.hasOwn(CHAPTER_ICONS, c) ? CHAPTER_ICONS[c] : FORK, "chapter-icon");

export function starButton(r, { withText = false, onChange = null } = {}) {
  const text = withText ? h("span", {}, "") : null;
  const b = h("button", { type: "button", class: withText ? "star with-text" : "star", "aria-label": "Save " + r.title, title: "Save" }, starIcon(), text);
  const show = (on) => {
    b.setAttribute("aria-pressed", String(on));
    b.title = on ? "Saved. Press to take it off Saved." : "Save";
    if (text) text.textContent = on ? "Saved" : "Save";
  };
  show(isStarred(r.id));
  b.addEventListener("click", () => {
    const on = b.getAttribute("aria-pressed") !== "true";
    setStar(r.id, on);
    show(on);
    if (onChange) onChange(on, r);
  });
  return b;
}

// mark: false leaves out the Yours mark, for a list where every row is his own (Draft's Your recipes)
export function recipeRows(list, { showChapter = false, onStar = null, mark = true } = {}) {
  return h("ul", { class: "rows" }, list.map((r) => h("li", {},
    h("a", { class: "row-link", href: "#/r/" + r.id },
      h("span", { class: "t" }, r.title),
      // the time, and beside it the tag of a recipe that needs more than one day, so it is seen before the recipe is chosen
      h("span", { class: "m" }, h("span", { class: "time" }, (showChapter ? chapterOf(r) + ", " : "") + shortTime(r)),
        // the comma is heard, not drawn; one of his own recipes says so the same way
        [daysMark(r), mark ? ownMark(r) : null].filter(Boolean).map((m) => [h("span", { class: "offscreen" }, ", "), m]))),
    starButton(r, { onChange: onStar }))));
}
