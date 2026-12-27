// Rows of recipes with a star on each, the star itself, and the Share button. Used by Browse, Saved, the recipe page
// and the calendar.
import { h, starIcon, lineIcon, statusLine, copyWithFallback } from "./dom.js";
import { art, drawingOf, toneOf } from "./art.js";
import { shortTime, chapterOf, MEALS } from "./lib.js";
import { isStarred, setStar } from "./state.js";
import { daysMark, ownMark } from "./recipe-view.js";

// a photograph, asked for when it is about to be seen; its size is given so nothing moves when it arrives
export function photo(p, lazy = true) {
  return h("img", { src: p.src, width: String(p.w), height: String(p.h), alt: p.alt, loading: lazy ? "lazy" : null, decoding: "async" });
}

// a handwritten page, down to its last line of writing (pages.json, through tools/build.py). With ink, only the writing,
// on whatever is behind it (ink/, from tools/ink.py), and the page itself where that never comes.
export function handPage(src, alt, data, { ink = false } = {}) {
  const img = h("img", { src: ink ? src.replace("notes/", "ink/") : src, width: "1100", height: "1525", loading: "lazy", decoding: "async", alt });
  img.end = data.ends[src] || data.ends[data.twins[src]] || 1;
  img.style.aspectRatio = "1100 / " + Math.round(1525 * img.end);
  if (ink) {
    img.dataset.ink = "true";
    img.addEventListener("error", () => { if (img.dataset.ink === "true") setTimeout(() => { img.dataset.ink = "page"; img.src = src; }); });
  }
  return img;
}

// Share: the phone's own share sheet with the page's link, and where a browser has none, the link is copied. Returns the
// button and the place under it where what happened is said. The link is one with a name and a picture of its own to show
// in a message (tools/build.py, share_pages); words go along where that name does not say which page it is.
export function shareButton(name, href, { words = "", withText = true } = {}) {
  const status = statusLine(), box = h("div", {});
  const link = () => {
    const url = new URL(href, location.href);
    if (!href) url.search = "";
    url.hash = "";
    url.pathname = url.pathname.replace(/index\.html$/, "");
    return url.href;
  };
  const b = h("button", { type: "button", class: "share" + (withText ? " with-text" : ""), "aria-label": "Share " + name, title: "Share" },
    lineIcon("M20.6 3.4L10.4 13.6M20.6 3.4l-6.1 17.2-4.1-7-7-4.1z"), withText ? h("span", {}, "Share") : null);
  b.addEventListener("click", async () => {
    status.textContent = "";
    box.replaceChildren();
    if (navigator.share) {
      try { await navigator.share({ title: name, ...(words ? { text: words } : {}), url: link() }); return; }
      catch (e) { if (e && e.name === "AbortError") return; } // the sheet was closed again: nothing to say
    }
    await copyWithFallback(link(), status, box, "Copied the link.");
  });
  return [b, h("div", { class: "share-said" }, status, box)];
}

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

// a meal: its date stands where a recipe has its time
function mealRow(e, { showChapter, onStar }) {
  return h("li", {},
    showChapter ? h("span", { class: "thumb", "data-tone": toneOf("Meals") }, art("Meals")) : null,
    h("a", { class: "row-link", href: e.href }, h("span", { class: "t" }, e.title), h("span", { class: "m" }, (showChapter ? "Meal, " : "") + e.when)),
    starButton(e, { onChange: onStar }));
}

// The list may hold meals among the recipes. mark: false leaves out the Yours mark, for a list where every row is
// his own (Draft's Your recipes).
export function recipeRows(list, { showChapter = false, onStar = null, mark = true } = {}) {
  return h("ul", { class: "rows" }, list.map((r) => (MEALS.includes(r) ? mealRow(r, { showChapter, onStar }) : h("li", {},
    showChapter ? h("span", { class: "thumb", "data-tone": toneOf(drawingOf(r)) }, art(drawingOf(r))) : null,
    h("a", { class: "row-link", href: "#/r/" + r.id },
      h("span", { class: "t" }, r.title),
      // the time, and beside it the tag of a recipe that needs more than one day, so it is seen before the recipe is chosen
      h("span", { class: "m" }, h("span", { class: "time" }, (showChapter ? chapterOf(r) + ", " : "") + shortTime(r)),
        // the comma is heard, not drawn; one of his own recipes says so the same way
        [daysMark(r), mark ? ownMark(r) : null].filter(Boolean).map((m) => [h("span", { class: "offscreen" }, ", "), m]))),
    starButton(r, { onChange: onStar })))));
}
