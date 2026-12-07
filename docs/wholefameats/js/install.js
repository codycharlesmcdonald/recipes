// The site as an app on a phone's home screen: the worker that keeps it working offline (sw.js) and brings in a
// new version, the browser's own Install offer where there is one, and the note on the home page that says how
// to add it (lib.js picks which). This is the one place the site asks what device it is on, and only to word
// that note.
import { h } from "./dom.js";
import { homeScreenHint } from "./lib.js";
import * as state from "./state.js";

let offer = null; // the browser's install offer, held until the button is pressed
const waiting = new Set(); // pages to draw again when the offer comes or goes
let registration = null;
let ready = false; // a new version is waiting, or another page of the site has already moved to one
let reloadOnChange = false; // this page asked for the new version, so it loads again once it takes over
let asked = null; // the version that was already waiting when this page opened, asked to take over at once
let onUpdate = null;
let live = null; // where a screen reader hears that a new version is ready: on the page from the start, empty, so the words are heard when they come

function tell() { for (const fn of waiting) fn(); }

// The browser offers to install the site (Chrome, Edge and Samsung Internet on Android).
export function offerCame(e) { e.preventDefault(); offer = e; tell(); }
// Installed: the note's job is done on this device, in this browser too.
export function installed() { offer = null; state.dismissHint(); tell(); }
// The two browser events, heard from start-up on.
export function listen() {
  window.addEventListener("beforeinstallprompt", offerCame);
  window.addEventListener("appinstalled", installed);
}

function waitingWorker() {
  const w = registration && registration.waiting;
  return w && w.state === "installed" ? w : null;
}

function showLine() {
  ready = true;
  if (live && !live.textContent) live.textContent = "A new version of the site is ready. Reload is at the top of the page.";
  if (onUpdate) onUpdate();
}

// "Reload" on the line: the newest waiting version takes over and this page loads again from it. With none
// waiting (another page of the site already took it), the page only loads again. If the browser holds the new
// version back, the page loads again after ten seconds all the same, and the line comes back.
function reloadNow() {
  const w = waitingWorker();
  if (!w) { location.reload(); return; }
  if (reloadOnChange) return;
  reloadOnChange = true;
  w.postMessage("skip-waiting");
  setTimeout(() => location.reload(), 10000);
}

// Opened with a new version already waiting (fetched on an earlier visit): it takes over now, before anything
// has been typed, unless another page of the site is open, or it has not happened four seconds into the visit;
// then the line shows instead, so the page never loads again under someone. This reads the registration as the
// page opens (getRegistration answers at once); register() only answers once any version being fetched has
// finished, seconds later on a weak signal, and would make a version that came in during this visit look like
// one from before.
function takeOverAtStart(reg) {
  if (!reg) return;
  if (!registration) registration = reg;
  const w = reg.waiting;
  if (!w || w.state !== "installed" || !navigator.serviceWorker.controller) return;
  if (performance.now() > 3000) { showLine(); return; }
  asked = w;
  reloadOnChange = true;
  w.postMessage("skip-waiting-if-alone");
  setTimeout(() => {
    // still not taking over (or a newer version came in over it): the line, and no loading again later
    if (reloadOnChange && w.state !== "activating" && w.state !== "activated") { reloadOnChange = false; showLine(); }
  }, Math.max(0, 4000 - performance.now()));
}

function watch(reg) {
  registration = reg;
  const sw = navigator.serviceWorker;
  // register() answers once any version being fetched as the page opened has finished: one waiting now, other
  // than the one asked to take over at start-up, came in during this visit, and the line says so
  const w = waitingWorker();
  if (w && w !== asked && sw.controller) showLine();
  reg.addEventListener("updatefound", () => {
    const n = reg.installing;
    if (n) n.addEventListener("statechange", () => { if (n.state === "installed" && sw.controller) showLine(); });
  });
  // a home screen app can stay open for days, and the browser only looks for a new version when a page loads
  let last = Date.now();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible" || Date.now() - last < 30 * 60 * 1000) return;
    last = Date.now();
    reg.update().catch(() => {});
  });
}

// Set up once, at start-up: the offer can come before the home page is drawn.
export function setUp() {
  listen();
  // The worker is left out inside a frame (the page-by-page tests run the site in one), and browsers only allow
  // it on https or this computer, which is when navigator has it.
  if (!("serviceWorker" in navigator) || window.top !== window) return;
  const sw = navigator.serviceWorker;
  live = h("p", { class: "offscreen", role: "status" });
  document.body.append(live);
  // A page that started under a version, when a newer one takes over: this page asked, so it loads again; another
  // page of the site asked, so this one keeps what is on screen (something may be half typed) and shows the line.
  // On the first visit the first version taking the page over is not news.
  let had = Boolean(sw.controller);
  sw.addEventListener("controllerchange", () => {
    if (!had) { had = true; return; }
    if (reloadOnChange) location.reload(); else showLine();
  });
  sw.addEventListener("message", (e) => {
    if (e.data !== "not-alone") return;
    reloadOnChange = false;
    showLine();
  });
  sw.startMessages();
  const start = sw.getRegistration().then(takeOverAtStart).catch(() => {});
  const go = () => start.then(() => sw.register("sw.js")).then(watch).catch(() => { /* the site still works, only not offline */ });
  if (document.readyState === "complete") go(); else window.addEventListener("load", go, { once: true });
}

// The line every page shows once a new version is ready, or null. fn is told when one comes in. (A screen reader
// hears it from the live line above, once; this one is read where it sits, at the top of each page.)
export function whenUpdate(fn) { onUpdate = fn; }
export function updateLine() {
  if (!ready) return null;
  return h("p", { class: "newer update" }, "A new version of the site is ready. ",
    h("button", { type: "button", class: "linklike", onclick: reloadNow }, "Reload"));
}

export function standalone() {
  return navigator.standalone === true || window.matchMedia("(display-mode: standalone)").matches;
}

function ios() {
  // an iPad says it is a Mac, and is told apart by its touch screen
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
}

// What the note says, by kind: how to add it, then a quieter line of what to know.
const SAYS = {
  install: ["It opens like an app and works with no signal."],
  menu: ["Open the browser's menu and choose Add to Home screen or Install. If this page opened inside another app, open it in your usual browser first. It then opens like an app and works with no signal."],
  ios: ["Tap Share, then Add to Home Screen. If you don't see Share, tap the More button (•••) first. If this page opened inside another app, open it in Safari first.",
    "The home screen app keeps its own copy of the site: open it from the icon once while you have a signal, and after that it works with no signal. It starts with nothing saved; your recipes, drafts, stars, list, plan and journal stay in this browser. A recipe moves across by its recipe file (Download recipe file, then Load a recipe file on the Draft page)."],
};

// The note, or null. redraw is called when the note should change (the offer came, or it was used); next gives
// the place focus goes when the note is closed from inside it. device stands in for the real one in the tests.
export function hintNote(redraw, next, device = null) {
  const d = device || { standalone: standalone(), touch: window.matchMedia("(pointer: coarse)").matches, ios: ios(), android: /Android/.test(navigator.userAgent) };
  const kind = homeScreenHint({ ...d, canInstall: Boolean(offer), dismissed: state.hintDismissed() });
  if (!kind) return null;
  const note = h("aside", { class: "home-hint", "aria-labelledby": "home-hint-title", tabindex: "-1" },
    h("h2", { id: "home-hint-title" }, "Keep it on your home screen"),
    h("p", {}, SAYS[kind][0]),
    SAYS[kind][1] ? h("p", { class: "small quiet" }, SAYS[kind][1]) : null,
    h("div", { class: "row" },
      kind === "install" ? h("button", { type: "button", class: "primary", onclick: async () => {
        const o = offer;
        offer = null;
        if (!o) return;
        let accepted = false;
        try { await o.prompt(); accepted = (await o.userChoice).outcome === "accepted"; } catch { /* the browser withdrew it */ }
        if (accepted) installed(); else redraw();
      } }, "Add to home screen") : null,
      // an iPhone never says it was added, so there the button closes the note for good
      h("button", { type: "button", class: "quiet-btn", onclick: () => {
        state.dismissHint();
        const to = next && next();
        note.remove();
        if (to) to.focus({ preventScroll: true });
      } }, kind === "ios" ? "Done" : "Not now")));
  return note;
}

// Draw again while the page is on show; the returned function stops it.
export function whileShown(redraw) {
  waiting.add(redraw);
  return () => { waiting.delete(redraw); };
}
