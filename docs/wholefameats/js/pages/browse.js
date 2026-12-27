// Browse: every recipe by chapter, with the search box and two ways to narrow (chapter, time).
// Drinks has a switch as well, for only the ones with no alcohol.
// What is picked lives in the address (#/browse?chapter=Grub&q=peanut&time=30, or time=days for the recipes
// that need more than one day) and nowhere else, so Back and a reload come back to the same list, and the
// plain Browse link always shows every recipe.
import { h, put } from "../dom.js";
import { narrow, findMeals, chapterList, chapterOf, countMixed, browseState, browseHash, timePicked, timeChoice, BROWSE_TIMES, DRINKS, photosOf } from "../lib.js";
import { recipeRows, photo } from "../lists.js";
import { art, tape, toneOf } from "../art.js";
import { SITE_TITLE } from "./home.js";

export function browse(app, data, route) {
  document.title = "Browse | " + SITE_TITLE;
  const chapters = chapterList(data.sections, data.recipes);
  const picked = browseState(route.query, chapters);

  const results = h("div", { class: "results" });
  const count = h("p", { class: "count quiet small", role: "status" });
  const input = h("input", { class: "search", id: "search", type: "search", placeholder: "Name or ingredient",
    autocomplete: "off", autocapitalize: "off", spellcheck: "false", value: picked.query,
    oninput: (e) => { picked.query = e.target.value; changed(); } });

  const chip = (label, isOn, choose) => {
    const b = h("button", { type: "button", class: "chip", onclick: () => { choose(); changed(); } }, label);
    b._isOn = isOn;
    return b;
  };
  const chapterChips = [chip("All", () => !picked.chapter, () => { picked.chapter = ""; })]
    .concat(chapters.map((c) => chip(c, () => picked.chapter === c, () => { picked.chapter = picked.chapter === c ? "" : c; })));
  // one Time choice at a time; pressing the one that is on takes it off again
  const timeChips = BROWSE_TIMES.map(([v, label]) => chip(label, () => timeChoice(picked) === v, () => { Object.assign(picked, timePicked(timeChoice(picked) === v ? 0 : v)); }));

  const dryBox = h("input", { type: "checkbox", role: "switch", id: "no-alcohol", onchange: () => { picked.noAlcohol = dryBox.checked; changed(); } });
  const dry = h("div", { class: "filter no-alcohol" }, h("label", { class: "switch", for: "no-alcohol" }, dryBox, h("span", {}, "Non-alcoholic only")));

  function changed() {
    if (picked.chapter !== DRINKS) picked.noAlcohol = false;
    // the address follows what is picked, without adding a step to Back for every letter typed
    try { history.replaceState(history.state, "", browseHash(picked)); app.dataset.hash = location.hash; } catch { /* the list still narrows */ }
    draw();
  }

  function draw() {
    for (const b of chapterChips.concat(timeChips)) b.setAttribute("aria-pressed", String(b._isOn()));
    dry.hidden = picked.chapter !== DRINKS;
    dryBox.checked = Boolean(picked.noAlcohol);
    const found = narrow(data.recipes, picked);
    const narrowed = Boolean(picked.query.trim() || picked.chapter || timeChoice(picked));
    const meals = findMeals(picked);
    count.textContent = countMixed(meals.length, found.length, narrowed ? " of " + data.recipes.length : "");
    results.replaceChildren();
    if (meals.length) results.append(h("h2", { "data-tone": toneOf("Meals") }, art("Meals"), "Meals"), recipeRows(meals));
    else if (!found.length) {
      const onlyChapter = picked.chapter && !picked.query.trim() && !timeChoice(picked) && !picked.noAlcohol;
      results.append(h("p", { class: "empty" }, onlyChapter ? "Nothing in " + picked.chapter + " yet."
        : "Nothing matches that. Try one word, like an ingredient, or take a filter off."));
      return;
    }
    // One whole chapter is laid out in the order of a day on the calendar: its best photograph, the recipes, then the
    // others. These are the photographs that belong to no one recipe (photos.json, "chapters").
    const whole = picked.chapter && !picked.query.trim() && !timeChoice(picked) && !picked.noAlcohol;
    const shots = whole ? photosOf({ photos: data.chapterPhotos[picked.chapter] }) : [];
    for (const c of chapters) {
      const list = found.filter((r) => chapterOf(r) === c);
      if (list.length) results.append(h("h2", { "data-tone": toneOf(c) }, art(c), tape(c)),
        shots.length ? h("div", { class: "chapter-lead" }, photo(shots[0], false)) : "", recipeRows(list));
    }
    if (shots.length > 1) results.append(h("div", { class: "chapter-photos" }, shots.slice(1).map((p) => photo(p))));
  }

  app.className = "";
  put(app,
    h("h1", {}, "Browse"),
    h("div", { class: "cols rail" },
      h("div", { class: "left sticky" },
        h("label", { class: "field", for: "search" }, h("span", {}, "Search"), input),
        h("div", { class: "filter", role: "group", "aria-label": "Chapter" }, h("span", { class: "filter-name" }, "Chapter"), h("div", { class: "chips" }, chapterChips)),
        dry,
        h("div", { class: "filter", role: "group", "aria-label": "Time" }, h("span", { class: "filter-name" }, "Time"), h("div", { class: "chips" }, timeChips)),
        count),
      h("div", { class: "right" }, results)));
  draw();
  // on a phone the names are one row that slides sideways: the picked one starts in view
  for (const b of app.querySelectorAll(".chips [aria-pressed='true']")) {
    b.parentElement.scrollLeft = b.offsetLeft - b.parentElement.offsetLeft - (b.parentElement.clientWidth - b.offsetWidth) / 2;
  }
}
