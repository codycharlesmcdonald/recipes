// Home: the site's name on a field of colour with one recipe out of the hat, whose chapter gives the field its tone and
// its drawing; then search, the cookbook's contents, every chapter at once, each a tile that opens in place; then the
// six doors with what is waiting behind each, and last the way into the calendar.
import { h, put, lineIcon } from "../dom.js";
import { browseHash, countText, chapterList, chapterOf, shortTime, SITE_TITLE, DRINKS, isNoAlcohol, savedItems } from "../lib.js";
import { counts } from "../shopping-list.js";
import { ownMark } from "../recipe-view.js";
import { art, toneOf, wear } from "../art.js";
import * as state from "../state.js";
import { hintNote, whileShown } from "../install.js";

export { SITE_TITLE };

// the same drawings as the bar at the bottom (index.html)
const ICONS = {
  "#/draft": "M4 20h4L19 9l-4-4L4 16z M14 6l4 4",
  "#/shopping": "M9 6h11 M9 12h11 M9 18h11 M4.5 6h.01 M4.5 12h.01 M4.5 18h.01",
  "#/prep": "M12 4a8 8 0 1 0 0 16a8 8 0 1 0 0-16z M12 8v4l3 2",
  "#/cookin": "M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-4 2.5-5 .3 2 1.3 3 2.5 3 0-3-1-5.5 0-8z",
  "#/saved": "M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z",
  "#/browse": "M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5z M20 5.5A1.5 1.5 0 0 0 18.5 4H13v16h5.5a1.5 1.5 0 0 0 1.5-1.5z",
};
// and the same tones as the pages they open (js/app.js)
const DOOR_TONES = { "#/draft": "lilac", "#/shopping": "mint", "#/prep": "sky", "#/cookin": "chili", "#/saved": "bubblegum", "#/browse": "butter" };
const DOWN = "M6 9.5l6 6 6-6";
const SEARCH = "M10.5 4a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13z M15.5 15.5L20 20";
const SHUFFLE = "M4 7h3.5c5 0 5 10 10 10H20 M17 14l3 3-3 3 M4 17h3.5c1.7 0 2.8-1.2 3.7-2.7 M13.3 9.3C14.2 8 15.2 7 17.5 7H20 M17 4l3 3-3 3";
// what the pick never lands on: these go with a meal and are not one, and nothing that has to be started the day before
const NOT_A_MEAL = new Set(["Bread & Dough", "Sauce", "Staples", "Drinks", "Treats"]);
const PICK_MINUTES = 6 * 60;
let picked = ""; // the recipe the pick landed on, kept so that coming back to Home shows it again
let opened = ""; // the chapter that is open
let dry = false; // the switch in Drinks: only the ones with no alcohol

export function home(app, data) {
  // the home screen note can change while the page is on show (a browser's Install offer comes late, or is used).
  // Focus that was in the old note goes to the new one, or, with no note left, to the first door.
  const firstDoor = () => app.querySelector("ol.doors a");
  const drawn = () => {
    const old = app.querySelector(".home-hint");
    const had = Boolean(old) && old.contains(document.activeElement);
    const note = hintNote(drawn, firstDoor);
    if (old && note) old.replaceWith(note);
    else if (old) old.remove();
    else if (note) app.querySelector(".home-title")?.append(note);
    if (had) (note || firstDoor())?.focus({ preventScroll: true });
  };
  document.title = SITE_TITLE;
  const here = (id) => data.recipes.some((r) => r.id === id);
  const nDrafts = state.drafts().length;
  const toGet = counts(state.shopping()).toGet;
  const planned = state.plan().items.filter((x) => here(x.id)).length;
  const saved = savedItems(state.stars(), data.recipes).length;
  const nCooked = state.journal().length;

  const doors = [
    ["Draft", "#/draft", "Write a recipe in the cookbook's format and add it to your recipes.", nDrafts ? countText(nDrafts, "draft", "drafts") : "No drafts"],
    ["Shopping", "#/shopping", "One running list. Add to it from any recipe.", toGet ? toGet + " to get" : "Nothing to get"],
    ["Prep", "#/prep", "Pick what you're cooking and when you eat. Get the start times and a calendar file.", planned ? planned + " planned" : "Nothing planned"],
    ["What's cookin'?", "#/cookin", "A journal of what you cooked, when, and how it went.", nCooked ? countText(nCooked, "entry", "entries") : "Nothing yet"],
    ["Saved", "#/saved", "The recipes and feasts you starred.", saved ? saved + " saved" : "None saved"],
    ["Browse", "#/browse", "Every recipe, by chapter, with search.", countText(data.recipes.length, "recipe", "recipes")],
  ];
  const row = ([name, href, what, count]) => h("li", {}, h("a", { href }, h("span", { class: "door-icon", "data-tone": DOOR_TONES[href] }, lineIcon(ICONS[href])),
    h("span", { class: "door-words" }, h("span", { class: "door-name" }, name), " ", h("span", { class: "door-count" }, count), " ", h("span", { class: "door-what" }, what))));

  // the search box is Browse's: what is typed here opens Browse with it
  const query = h("input", { class: "search", id: "home-search", type: "search", placeholder: "Search recipes", "aria-label": "Search recipes",
    enterkeyhint: "search", autocomplete: "off", autocapitalize: "off", spellcheck: "false" });
  const search = h("form", { class: "home-search", role: "search", onsubmit: (e) => { e.preventDefault(); location.hash = browseHash({ query: query.value }); } },
    lineIcon(SEARCH), query);

  // the pick: one recipe out of the hat, and another at a press
  const meals = data.recipes.filter((r) => !NOT_A_MEAL.has(chapterOf(r)) && r.total_minutes <= PICK_MINUTES);
  const hat = meals.length ? meals : data.recipes;
  const pickName = h("p", { class: "pick-name" }), pickAbout = h("p", { class: "pick-about" });
  const pickGo = h("a", { class: "button pick-go" }, "Make it");
  const hero = h("div", { class: "hero bleed", "data-tone": "yolk" });
  const drawPick = (another) => {
    let r = hat.find((x) => x.id === picked);
    if (!r || another) {
      const others = hat.filter((x) => x !== r);
      r = others.length ? others[Math.floor(Math.random() * others.length)] : r;
    }
    if (!r) return;
    picked = r.id;
    pickName.textContent = r.title;
    pickGo.href = "#/r/" + r.id;
    pickGo.setAttribute("aria-label", "Make it: " + r.title);
    pickAbout.textContent = chapterOf(r) + ", " + shortTime(r);
    const tone = toneOf(chapterOf(r));
    hero.dataset.tone = tone;
    hero.querySelector(".art")?.remove();
    hero.prepend(art(chapterOf(r)));
    wear(tone);
  };
  const pick = hat.length ? h("section", { class: "pick", "aria-labelledby": "pick-title" },
    h("h2", { id: "pick-title" }, "Can't decide?"),
    h("div", { role: "status" }, pickName, pickAbout),
    h("div", { class: "row" }, pickGo, h("button", { type: "button", onclick: () => drawPick(true) }, lineIcon(SHUFFLE), "Another one"))) : null;

  // the contents: every chapter at once, each a tile that drops open under its row onto what is in it. One is open
  // at a time, so it is plain which tile the list belongs to. A recipe leads to its page. The dishes with no recipe yet (coming-soon.json) stand among the cookbook's by title, in a lighter grey,
  // and lead nowhere. His own recipes come last, as they do everywhere. Coming back to Home finds the same one open.
  const byTitle = (a, b) => { const x = a.title.toLowerCase(), y = b.title.toLowerCase(); return x < y ? -1 : x > y ? 1 : 0; };
  const chapterRows = chapterList(data.sections, data.recipes).map((c, i) => {
    const list = data.recipes.filter((r) => chapterOf(r) === c);
    const coming = data.coming.filter((x) => x.section === c);
    const titles = list.filter((r) => !r.own).concat(coming).sort(byTitle).concat(list.filter((r) => r.own));
    const inside = h("ul", { class: "titles", id: "chapter-" + i, "data-tone": toneOf(c), hidden: opened !== c }, titles.map((r) => {
      const li = h("li", {}, coming.includes(r)
        ? h("span", { class: "coming" }, r.title + " (coming soon)")
        : h("a", { href: "#/r/" + r.id }, r.title,
          ownMark(r) ? [h("span", { class: "offscreen" }, ", "), ownMark(r)] : null));
      li._alcohol = !isNoAlcohol(r);
      return li;
    }));
    if (c === DRINKS) {
      const drinks = [...inside.children];
      const pour = () => { for (const li of drinks) li.hidden = dry && li._alcohol; };
      const box = h("input", { type: "checkbox", role: "switch", id: "no-alcohol", checked: dry, onchange: () => { dry = box.checked; pour(); } });
      inside.prepend(h("li", { class: "no-alcohol" }, h("label", { class: "switch", for: "no-alcohol" }, box, h("span", {}, "Non-alcoholic only"))));
      pour();
    }
    const head = h("button", { type: "button", class: "chapter", "data-tone": toneOf(c), "aria-expanded": String(opened === c), "aria-controls": "chapter-" + i, onclick: () => {
      const was = head.getBoundingClientRect().top;
      opened = opened === c ? "" : c;
      for (const li of chapterRows) {
        const on = li._chapter === opened;
        li.querySelector("button.chapter").setAttribute("aria-expanded", String(on));
        li.querySelector("ul.titles").hidden = !on;
      }
      // a longer list closing further up must not carry the pressed tile away from the finger
      window.scrollBy(0, head.getBoundingClientRect().top - was);
    } }, h("span", { class: "chapter-words" }, h("span", { class: "chapter-name" }, c), " ",
      list.length || !coming.length ? h("span", { class: "chapter-count" }, list.length ? countText(list.length, "recipe", "recipes") : "Nothing yet") : null,
      list.length && coming.length ? h("span", { class: "offscreen" }, ", ") : null,
      coming.length ? h("span", { class: "chapter-soon" }, coming.length + " coming soon") : null),
    h("span", { class: "chapter-down" }, lineIcon(DOWN)), art(c));
    const li = h("li", {}, h("h3", {}, head), inside);
    li._chapter = c;
    return li;
  });

  app.className = "home";
  drawPick(false);
  hero.append(
    h("div", { class: "home-title" },
      h("h1", { class: "hello" }, SITE_TITLE),
      // the cookbook's count, and his own beside it when he has any
      h("p", { class: "lede" }, countText(data.book.length, "recipe", "recipes") + " so far"
        + (data.recipes.length > data.book.length ? ", and " + (data.recipes.length - data.book.length) + " of your own" : "") + "."),
      hintNote(drawn, firstDoor)),
    ...(pick ? [pick] : []));
  put(app, hero, search,
    h("section", { class: "home-chapters" },
      h("h2", {}, "Recipes"),
      h("ul", { class: "chapters" }, chapterRows)),
    h("section", { class: "home-doors" },
      h("h2", {}, "Your kitchen"),
      h("ol", { class: "doors" }, doors.map(row))),
    // his words (Dec 25, 2026)
    h("footer", { class: "sign-off bleed", "data-tone": "sage" },
      h("p", { class: "sign-off-words" }, "Here\u2019s some shit I made this year!"),
      h("a", { class: "button", href: "#/calendar" }, "See the calendar")));
  return whileShown(drawn);
}
