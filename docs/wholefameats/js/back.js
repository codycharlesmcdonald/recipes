// The way back from a recipe, by name: "Back to May 26, 2026". A home screen app has no Back button of its own (Cody, Dec
// 27, 2026). Each place in the browser's history remembers what it was opened from, so the line is still right after a
// reload, and how far down it was, so going back comes to the same spot.
import { h, lineIcon } from "./dom.js";
import { parseRoute } from "./lib.js";
import { nameOf } from "./made.js";

const LEFT = "M15 5l-7 7 7 7";
const PLACES = { home: "Home", saved: "Saved", shopping: "Shopping", prep: "Prep", draft: "Draft", cookin: "Cookin'" };

// What an address inside the site is called, or "" for one there is no sense in going back to.
export function placeName(hash, recipes = []) {
  const { name, arg, query } = parseRoute(hash);
  if (name === "browse") {
    const q = (query.get("q") || "").trim();
    if (q) return q.length > 24 ? "your search" : "your search for " + q;
    return query.get("chapter") || "Browse";
  }
  if (name === "calendar") return arg ? nameOf(arg) : "the calendar";
  if (name === "recipe") { const r = recipes.find((x) => x.id === arg); return r ? r.title : ""; }
  return PLACES[name] || "";
}

// A meal's page stands beside the site at its own date (12-25-26/), so a recipe opened from it knows it by the referrer.
export function fromPage(referrer, here) {
  let was;
  try { was = new URL(referrer); } catch { return null; }
  const base = here.origin + here.pathname.replace(/[^/]*$/, "");
  const m = /^(\d{2})-(\d{2})-(\d{2})\/(?:index\.html)?$/.exec((was.origin + was.pathname).startsWith(base) ? (was.origin + was.pathname).slice(base.length) : "");
  return m ? { href: m.slice(1, 4).join("-") + "/", name: nameOf("20" + m[3] + "-" + m[1] + "-" + m[2]) } : null;
}

const spots = new Map(); // a place in the history -> how far down its page was
let here = null, count = 0, aside = false;

// Told by a page that puts another address in its own place (Draft, once a recipe is saved): the new page is then gone
// back from to where the old one was opened from.
export function stepAside() { aside = true; }

// app.js, as each page is drawn; was is the address of the page before it. A place been to before says so itself.
export function enter(data, was) {
  if (here) spots.set(here.n, window.scrollY);
  const been = history.state && history.state.back;
  if (been) here = been;
  else {
    const from = !here ? fromPage(document.referrer, location) : aside ? here.from : { href: was, name: placeName(was, data.recipes) };
    here = { n: Date.now() + "." + (count += 1), from: from && from.name ? from : null };
  }
  aside = false;
  try { history.scrollRestoration = "manual"; history.replaceState({ ...history.state, back: here }, ""); } catch { /* the line still leads there, only not to the same spot */ }
  return { from: here.from, y: spots.get(here.n) || 0 };
}

// Where a recipe leads back to. One opened from its own link has nowhere behind it: the last day it was made, else Browse.
export function wayBack(from, r, made = {}) {
  if (from) return { ...from, words: "Back to " + from.name, back: true };
  const day = Object.keys(made).filter((d) => made[d].includes(r.id)).sort().pop();
  return day ? { href: "#/calendar/" + day, name: nameOf(day), words: "Go to " + nameOf(day) } : { href: "#/browse", name: "Browse", words: "Go to Browse" };
}

export function backLink(way) {
  // the place itself when it is right behind in the history, so it comes back as it was left; else its address
  const go = (e) => {
    if (!way.back || history.length < 2 || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault();
    const at = location.href, late = setTimeout(() => { if (location.href === at) location.href = way.href; }, 700);
    window.addEventListener("pagehide", () => clearTimeout(late), { once: true });
    history.back();
  };
  return h("a", { class: "back", href: way.href, onclick: go }, lineIcon(LEFT), way.words);
}
