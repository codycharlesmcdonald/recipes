// Start-up and the addresses. Each page is drawn by its own module in pages/; the pure logic is in lib.js,
// recipe-format.js, own.js, shopping-list.js and plan.js; what is kept on the device goes through store.js.
import { h, put, watchSticky, takeWord, wordLeft } from "./dom.js";
import { enter } from "./back.js";
import { haystack, parseRoute } from "./lib.js";
import { wear } from "./art.js";
import { joinData } from "./own.js";
import { keeping, myRecipes, myRecipesNewer } from "./state.js";
import { home, SITE_TITLE } from "./pages/home.js";
import { browse } from "./pages/browse.js";
import { saved } from "./pages/saved.js";
import { shopping } from "./pages/shopping.js";
import { prep } from "./pages/prep.js";
import { draft } from "./pages/draft.js";
import { recipe } from "./pages/recipe.js";
import { shared } from "./pages/shared.js";
import { cookin } from "./pages/cookin.js";
import { admin } from "./pages/admin.js";
import { calendar } from "./pages/calendar.js";
import { pageTurned, setUp as setUpInstall, updateLine, whenBack, whenUpdate } from "./install.js";

const FONT = "https://fonts.googleapis.com/css2?family=Patrick+Hand&display=swap";

const app = document.getElementById("app");
const PAGES = { home, browse, saved, shopping, prep, draft, recipe, shared, cookin, admin, calendar };
// each page's own tone; Home and a recipe put on the tone of the dish they show
const TONES = { browse: "butter", shopping: "peach", prep: "sky", cookin: "chili", saved: "bubblegum", draft: "lilac", calendar: "butter" };
// what a page is called while the recipes are still on their way to it
const HEADINGS = { browse: "Browse", saved: "Saved", shopping: "Shopping", prep: "Prep", draft: "Draft", cookin: "What's cookin'?", calendar: "Calendar" };
const KEPT = "wholefameats-data"; // where sw.js keeps the recipes for a day with no signal (its DATA)
const KEPT_AFTER = 3500, SLOW_AFTER = 4000, GIVE_UP = 20000;
let data = null;
let slow = false; // the recipes are taking long enough to say so
let nudge = null; // asks for the recipes again now, in place of when the next try is due
let words = ""; // the recipes as they came, to tell when newer ones have
let leave = null; // what the page on show wants done when it is left (the recipe page lets go of the screen lock)
let unstick = null;
let first = true;

function plain(heading, line, href, linkText) {
  document.title = SITE_TITLE;
  app.className = "";
  app.replaceChildren(h("h1", {}, heading), h("p", {}, line), h("p", {}, h("a", { href }, linkText)));
}

// The recipes are not in yet. The menu and Back work all the same: the page pressed for opens as soon as they are.
function waiting(r) {
  document.title = (HEADINGS[r.name] ? HEADINGS[r.name] + " | " : "") + SITE_TITLE;
  app.className = "";
  put(app, HEADINGS[r.name] ? h("h1", {}, HEADINGS[r.name]) : null,
    h("p", { class: "quiet waiting", role: "status" }, slow ? "Still loading the recipes. The signal may be weak, and this page keeps trying." : "Loading the recipes."),
    slow ? h("p", {}, h("button", { type: "button", onclick: () => { if (nudge) nudge(); } }, "Try again")) : null);
}

function mark(r) {
  const section = r.name === "recipe" || r.name === "shared" ? "browse" : r.name;
  for (const a of document.querySelectorAll("#nav a")) {
    if (a.getAttribute("href") === "#/" + section) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  }
}

function route() {
  if (leave) { try { leave(); } catch { /* leaving must never stop the next page */ } leave = null; }
  if (unstick) { unstick(); unstick = null; }
  const r = parseRoute(location.hash);
  const page = PAGES[r.name];
  wear(TONES[r.name]);
  if (!data) { waiting(r); mark(r); return; }
  const { from, y } = enter(data, app.dataset.hash || "#/"); // where this page was opened from, and how far down it was when it was left
  try {
    // Every page gets the cookbook and his own recipes as one list, read fresh from the device each time, so a
    // recipe added in another tab shows on the next page. joinData is the one place they meet: a shared store
    // for everyone later would be read here and handed to joinData as a third list, and state.js's
    // keepMyRecipe and deleteMyRecipe would write to it too. No page would change.
    if (page) leave = page(app, joinData(data, myRecipes()), { ...r, from }) || null;
    else plain("Not here", "There is no page at this address.", "#/", "Go to the start");
  } catch (e) {
    // One page failing must not leave the last page on show under a new address, or the site stuck on "Loading".
    console.error(e);
    plain("That didn't work", "This page hit a problem and could not be shown.", "#/", "Go to the start");
  }
  takeWord(); // a line left for a page that did not take it is dropped
  if (myRecipesNewer()) {
    app.prepend(h("p", { class: "newer", role: "status" },
      "Your recipes on this device were saved by a newer version of this site. Reload the page to see them."));
  }
  const update = updateLine();
  if (update) app.prepend(update);
  unstick = watchSticky(app);

  mark(r);
  document.body.dataset.page = r.name;
  app.dataset.page = r.name;
  app.dataset.hash = location.hash;
  window.scrollTo(0, y);
  if (!first) app.focus({ preventScroll: true }); // a new page starts reading from the top for keyboard and screen reader users
  first = false;
}

// The recipes as the server has them now, or as kept on the phone. True when they are not the ones held already.
// A request that is never answered is given up, or it would be waited for as long as the page is open.
async function load() {
  const cut = new AbortController(), late = setTimeout(() => cut.abort(), GIVE_UP);
  try {
    const res = await fetch("data/recipes.json", { cache: "no-cache", signal: cut.signal });
    if (!res.ok) throw new Error("status " + res.status);
    return take(await res.text());
  } finally { clearTimeout(late); }
}

function take(got) {
  if (got === words) return false;
  const fresh = JSON.parse(got);
  for (const r of fresh.recipes) r._words = haystack(r);
  data = fresh;
  words = got;
  return true;
}

// The copy sw.js keeps, read straight from where it is kept, for when neither the network nor the worker answers.
async function fromKept() {
  try {
    const res = await Promise.race([caches.match("data/recipes.json", { cacheName: KEPT, ignoreSearch: true }), after(2000)]);
    const got = res ? await res.text() : "";
    if (got && !data) take(got);
  } catch { /* nothing kept, or a browser that keeps nothing */ }
  return Boolean(data);
}

const after = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
const nudged = () => new Promise((ok) => { nudge = () => ok(true); });

// The first time: asks until the recipes are in, so "Loading" is never where it ends. The kept copy stands in when the
// network takes too long; with none kept the next try comes by itself, sooner when Try again is pressed, the signal is
// back, or the phone is picked up again. True when the kept copy is what is on show.
async function arrive() {
  for (let n = 0; !data; n += 1) {
    const asked = load(), over = asked.then(() => false, () => false);
    await Promise.race([over, after(KEPT_AFTER)]);
    if (data) return false;
    if (await fromKept()) {
      asked.then((newer) => { if (newer && nothingToLose()) drawAgain(); }, () => {});
      return true;
    }
    const now = await Promise.race([over, nudged()]);
    if (!data && !now) await Promise.race([after(Math.min(1500 * 2 ** n, 20000)), nudged()]);
  }
  return false;
}

// Nothing on the page on show would be lost by drawing it again: a list, or a recipe with nothing ticked or opened on
// it, with no half typed words, in a browser that keeps what the site saves.
function nothingToLose() {
  if (!data) return true;
  const at = document.activeElement;
  if (!keeping() || (at && at.matches("input:not([type=checkbox], [type=radio]), textarea, select") && at.value)) return false;
  if (["home", "browse", "saved", "calendar"].includes(app.dataset.page)) return true;
  return app.dataset.page === "recipe" && !app.querySelector("input:checked, .panel, .recipe-extra > *, .own-ask > *, .send-it");
}

function drawAgain() {
  const y = window.scrollY;
  route();
  window.scrollTo(0, y);
}

// A home screen app can stay open for days. Coming back to it brings in the recipes published since: the page on show
// is drawn again with them at the same place, or, when something on it would be lost, the next page has them.
async function freshen() {
  try { if (await load() && nothingToLose()) drawAgain(); } catch { /* no signal: what is here carries on */ }
}

async function start() {
  document.documentElement.dataset.up = ""; // the script in the page itself stands down
  const began = performance.now();
  document.getElementById("skip").addEventListener("click", (e) => { e.preventDefault(); app.focus(); });
  window.addEventListener("hashchange", () => {
    const word = wordLeft(); // said on the page being turned to, and gone if that were loaded again
    route();
    if (!word) pageTurned();
  });
  const ask = () => { if (!data && nudge && document.visibilityState === "visible") nudge(); };
  window.addEventListener("online", ask);
  document.addEventListener("visibilitychange", ask);
  setTimeout(() => { if (!data) { slow = true; route(); } }, SLOW_AFTER);
  route();
  await arrive();
  whenBack(freshen);
  // answered from the kept copy, because the network was slow (sw.js waits three seconds): asked once more
  if (performance.now() - began > 2900) setTimeout(freshen, 8000);
  // Back from another page (a PDF, another site) can bring this one back as it was left, with its old stars: the
  // pages that show them are drawn again, at the same place.
  window.addEventListener("pageshow", (e) => {
    if (e.persisted && ["home", "browse", "saved"].includes(app.dataset.page)) drawAgain();
  });
  route();
  // The note cards' handwriting face, from Google Fonts. Asked for here, once the page is drawn, and not by a link
  // in the page's head, which holds up the whole site while Google answers: on a weak signal, with every file of
  // the site already on the phone, that would be the wait.
  if (!document.querySelector('link[href="' + FONT + '"]')) document.head.append(h("link", { rel: "stylesheet", href: FONT }));
}

// a new version that comes in while a page is on show says so at the top of it
whenUpdate(() => {
  if (app.querySelector(":scope > .newer.update")) return;
  const line = updateLine();
  if (line) app.prepend(line);
});
setUpInstall(nothingToLose);
start();
