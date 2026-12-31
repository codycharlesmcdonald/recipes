/* Lets Whole Fam Eats open from a home screen icon and keep working with no signal.

   The site's own files (the page, its styles, its scripts, the icons) are kept as one set per version, and a page
   is only ever served from one set: scripts import each other, so a page that got some of them new and some old
   would not start. VERSION names the set. tools/stamp_sw.py works it out from the files in FILES and writes it
   here, and the logic tests fail when it is out of date, so a change to any of those files changes this file
   too. The browser then fetches the new set in the background and this file checks it against VERSION before
   keeping any of it (a release landing part-way through would otherwise mix two), so a set is whole or not
   there. The new version takes over as soon as it is in when the page on show is untouched, else when a
   page is turned, the next time the site is opened, or from "Reload" on the line js/install.js shows.

   The recipes (data/recipes.json) and the PDFs come from the network first, so a new recipe shows as soon as it
   is published, and from the copy kept here when there is no network, or after three seconds of a slow one.
   Their copies are kept apart from the sets, so a new version never throws them away.

   The site is never shown inside a frame. The tests show it in one, and the tests pages themselves, and both must
   see the files as they are on the server, so neither is answered from here. */
const VERSION = "6fedd1b86df2";
const SHELL = "wholefameats-shell-" + VERSION;
const DATA = "wholefameats-data";
const WAIT_MS = 3000;
const FILES = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "css/site.css",
  "icons/icon-180.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png",
  "fonts/caprasimo.woff2",
  "js/app.js",
  "js/art.js",
  "js/daynote.js",
  "js/dom.js",
  "js/fam.js",
  "js/install.js",
  "js/lib.js",
  "js/lists.js",
  "js/notecard.js",
  "js/own.js",
  "js/plan.js",
  "js/recipe-format.js",
  "js/recipe-view.js",
  "js/shopping-list.js",
  "js/state.js",
  "js/store.js",
  "js/suggest.js",
  "js/to.js",
  "js/pages/admin.js",
  "js/pages/calendar.js",
  "js/pages/taste.js",
  "tcd/logo-red.webp",
  "tape/brekky.webp",
  "tape/bites.webp",
  "tape/soups-salads.webp",
  "tape/sammies-burgs.webp",
  "tape/noods-rice.webp",
  "tape/proteins.webp",
  "tape/veggies-sides.webp",
  "tape/bread-dough.webp",
  "tape/sauce.webp",
  "tape/staples.webp",
  "tape/drinks.webp",
  "tape/treats.webp",
  "tape/strip.webp",
  "js/made.js",
  "js/back.js",
  "js/pages/browse.js",
  "js/pages/cookin.js",
  "js/pages/draft.js",
  "js/pages/home.js",
  "js/pages/prep.js",
  "js/pages/recipe.js",
  "js/pages/saved.js",
  "js/pages/shared.js",
  "js/pages/shopping.js"
];
const RECIPES = "data/recipes.json";

// Each file straight from the server, past the browser's own short-term copies. Nothing is kept until every file
// has come and together they sum to VERSION (the same sum as tools/stamp_sw.py): a release that lands while this
// runs, or a server that still hands out an older copy of one file, fails the install instead, and the version
// before carries on until the browser tries again.
async function fillSet() {
  const got = await Promise.all(FILES.map(async (name) => {
    const res = await fetch(new Request(name, { cache: "reload" }));
    if (!res.ok) throw new Error(name + " answered " + res.status);
    return { name, res, body: new Uint8Array(await res.clone().arrayBuffer()) };
  }));
  const enc = new TextEncoder();
  const parts = [];
  for (const g of got) if (g.name !== "./") parts.push(enc.encode(g.name + "\n" + g.body.length + "\n"), g.body);
  const all = new Uint8Array(parts.reduce((n, x) => n + x.length, 0));
  let at = 0;
  for (const x of parts) { all.set(x, at); at += x.length; }
  const sum = [...new Uint8Array(await crypto.subtle.digest("SHA-256", all))].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 12);
  if (sum !== VERSION) throw new Error("the files on the server are not version " + VERSION);
  const page = got.find((g) => g.name === "./").body;
  const index = got.find((g) => g.name === "index.html").body;
  if (page.length !== index.length || page.some((b, i) => b !== index[i])) throw new Error("./ is not index.html");
  const cache = await caches.open(SHELL);
  // Kept with "no-cache" in place of the server's own label (GitHub Pages says ten minutes). With that label a
  // browser may use its own copy of a script again without asking this worker, and in the ten minutes after a
  // release show an old script under the new styles (seen on an iPhone, Dec 24, 2026).
  await Promise.all(got.map((g) => cache.put(g.name, new Response(g.body, {
    headers: { "Content-Type": g.res.headers.get("Content-Type") || "application/octet-stream", "Cache-Control": "no-cache" } }))));
}

self.addEventListener("install", (ev) => {
  ev.waitUntil(Promise.all([
    fillSet(),
    // the recipes too, so the first time with no signal has them; a failure here only waits for the next visit
    caches.open(DATA).then((c) => c.add(new Request(RECIPES, { cache: "reload" }))).catch(() => {}),
  ]));
});

// Caches belong to the whole of pantsonmyhead.com, which other apps share. Only this site's own older sets are
// cleared here.
self.addEventListener("activate", (ev) => {
  ev.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.indexOf("wholefameats-") === 0 && k !== SHELL && k !== DATA).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// js/install.js asks for these. "skip-waiting": the person pressed Reload. "skip-waiting-if-alone": nobody pressed
// anything, so it takes over only if no other page of the site is open (one may be in use); otherwise the page
// that asked is told, and shows the Reload line instead.
self.addEventListener("message", (ev) => {
  if (ev.data === "skip-waiting") self.skipWaiting();
  if (ev.data === "skip-waiting-if-alone") {
    ev.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((all) => {
      const scope = self.registration.scope;
      const ours = all.filter((c) => c.url.indexOf(scope) === 0 && c.url.indexOf(scope + "tests/") !== 0 && c.frameType !== "nested");
      if (ours.length <= 1) return self.skipWaiting();
      if (ev.source) ev.source.postMessage("not-alone");
    }));
  }
});

// FILES as the addresses a page asks for
const OWN = new Set(FILES.map((name) => new URL(name, self.registration.scope).pathname));

self.addEventListener("fetch", (ev) => {
  const req = ev.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // only this site's own files: not other apps on the domain, not the font service
  const base = new URL(self.registration.scope);
  if (url.origin !== base.origin || url.pathname.indexOf(base.pathname) !== 0) return;
  if (req.mode === "navigate" && req.destination !== "document") return; // a page in a frame
  if (url.pathname.indexOf(base.pathname + "tests/") === 0) return;
  ev.respondWith(answer(ev, req, url, base));
});

async function answer(ev, req, url, base) {
  // what a frame or a tests page asks for goes to the server as it is
  const client = ev.clientId ? await self.clients.get(ev.clientId) : null;
  if (client && (client.frameType === "nested" || new URL(client.url).pathname.indexOf(base.pathname + "tests/") === 0)) return fetch(req);
  return OWN.has(url.pathname) ? fromSet(req, url, base) : networkFirst(ev, req);
}

// One of the site's own files, from this version's set. The network only if the set somehow lacks it, and then
// not kept, so the set stays one version.
async function fromSet(req, url, base) {
  const cache = await caches.open(SHELL);
  const hit = await cache.match(url.pathname === base.pathname ? "./" : req, { ignoreSearch: true });
  return hit || fetch(req);
}

async function networkFirst(ev, req) {
  const cache = await caches.open(DATA);
  // a partial answer (a PDF viewer asking for a range) is never kept: the cache refuses it
  const net = fetch(req).then((res) => {
    if (res.ok && res.status !== 206 && res.type === "basic") return cache.put(req, res.clone()).catch(() => {}).then(() => res);
    return res;
  });
  ev.waitUntil(net.catch(() => {})); // the network's late answer still refreshes the kept copy
  let timer = null;
  const slow = new Promise((ok) => { timer = setTimeout(ok, WAIT_MS); });
  const kept = () => cache.match(req, { ignoreSearch: true });
  try {
    // the network's answer, unless it is slow and there is a kept copy
    const first = await Promise.race([net, slow.then(kept)]);
    if (first) return first;
    return await net;
  } catch (e) {
    const hit = await kept();
    return hit || Response.error();
  } finally {
    clearTimeout(timer);
  }
}
