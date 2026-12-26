// Start-up and the addresses. Each page is drawn by its own module in pages/; the pure logic is in lib.js,
// recipe-format.js, own.js, shopping-list.js and plan.js; what is kept on the device goes through store.js.
import { h, watchSticky, takeWord } from "./dom.js";
import { haystack, parseRoute } from "./lib.js";
import { wear } from "./art.js";
import { joinData } from "./own.js";
import { myRecipes, myRecipesNewer } from "./state.js";
import { home, SITE_TITLE } from "./pages/home.js";
import { browse } from "./pages/browse.js";
import { saved } from "./pages/saved.js";
import { shopping } from "./pages/shopping.js";
import { prep } from "./pages/prep.js";
import { draft } from "./pages/draft.js";
import { recipe } from "./pages/recipe.js";
import { cookin } from "./pages/cookin.js";
import { admin } from "./pages/admin.js";
import { calendar } from "./pages/calendar.js";
import { taste } from "./pages/taste.js";
import { setUp as setUpInstall, updateLine, whenUpdate } from "./install.js";

const FONT = "https://fonts.googleapis.com/css2?family=Patrick+Hand&display=swap";

const app = document.getElementById("app");
const PAGES = { home, browse, saved, shopping, prep, draft, recipe, cookin, admin, calendar, taste };
// each page's own tone; Home and a recipe put on the tone of the dish they show
const TONES = { browse: "butter", shopping: "mint", prep: "sky", cookin: "chili", saved: "bubblegum", draft: "lilac", calendar: "sage", taste: "secret" };
let data = null;
let leave = null; // what the page on show wants done when it is left (the recipe page lets go of the screen lock)
let unstick = null;
let first = true;

function plain(heading, line, href, linkText) {
  document.title = SITE_TITLE;
  app.className = "";
  app.replaceChildren(h("h1", {}, heading), h("p", {}, line), h("p", {}, h("a", { href }, linkText)));
}

function route() {
  if (leave) { try { leave(); } catch { /* leaving must never stop the next page */ } leave = null; }
  if (unstick) { unstick(); unstick = null; }
  const r = parseRoute(location.hash);
  const page = PAGES[r.name];
  wear(TONES[r.name]);
  try {
    // Every page gets the cookbook and his own recipes as one list, read fresh from the device each time, so a
    // recipe added in another tab shows on the next page. joinData is the one place they meet: a shared store
    // for everyone later would be read here and handed to joinData as a third list, and state.js's
    // keepMyRecipe and deleteMyRecipe would write to it too. No page would change.
    if (page) leave = page(app, joinData(data, myRecipes()), r) || null;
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

  const section = r.name === "recipe" ? "browse" : r.name;
  for (const a of document.querySelectorAll("#nav a")) {
    if (a.getAttribute("href") === "#/" + section) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  }
  document.body.dataset.page = r.name;
  app.dataset.page = r.name;
  app.dataset.hash = location.hash;
  window.scrollTo(0, 0);
  if (!first) app.focus({ preventScroll: true }); // a new page starts reading from the top for keyboard and screen reader users
  first = false;
}

async function start() {
  try {
    const res = await fetch("data/recipes.json", { cache: "no-cache" });
    if (!res.ok) throw new Error("status " + res.status);
    data = await res.json();
    for (const r of data.recipes) r._words = haystack(r);
  } catch (e) {
    app.replaceChildren(h("p", {}, "The recipes did not load. Check the connection and reload."));
    return;
  }
  document.getElementById("skip").addEventListener("click", (e) => { e.preventDefault(); app.focus(); });
  window.addEventListener("hashchange", route);
  // Back from a feast's page (events/) can bring this page back as it was left, with its old stars: the pages that
  // show them are drawn again, at the same place.
  window.addEventListener("pageshow", (e) => {
    if (!e.persisted || !["home", "browse", "saved"].includes(app.dataset.page)) return;
    const y = window.scrollY;
    route();
    window.scrollTo(0, y);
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
setUpInstall();
start();
