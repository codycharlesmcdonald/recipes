// The calendar: what was made when, as a year, a month or a day (#/calendar, #/calendar/2026, #/calendar/2026-12,
// #/calendar/2026-12-05). A recipe stands on the date of its notebook page and a meal on its own; what this device's
// What's cookin' holds is shown among them. Which day holds what is worked out in js/made.js. A day with a meal is the
// meal's own page (MEALS in js/lib.js), so its square leads there and so does its older address here.
import { dayNote } from "../daynote.js";
import { h, put, lineIcon } from "../dom.js";
import { art, drawingOf, toneOf } from "../art.js";
import { MEALS, TASTES, SITE_TITLE, chapterOf, photosOf, scanHrefs } from "../lib.js";
import { photo, recipeRows, shareButton, handPage } from "../lists.js";
import { tasteTest } from "./taste.js";
import { daysMade, daysIn, monthWeeks, openingYear, pack, steps, tally, views } from "../made.js";
import * as state from "../state.js";
import { today } from "./cookin.js";

const LEFT = "M15 5l-7 7 7 7", RIGHT = "M9 5l7 7-7 7";
const at = (when) => "#/calendar/" + when;
const say = (when, how) => { const [y, m = 1, d = 1] = when.split("-").map(Number); return new Date(y, m - 1, d).toLocaleDateString("en-US", how); };
const NAMES = {
  4: (when) => when,
  7: (when) => say(when, { month: "long", year: "numeric" }),
  10: (when) => say(when, { month: "long", day: "numeric", year: "numeric" }),
};
const nameOf = (when) => NAMES[when.length](when);

// Pictures laid close in columns (Cody, Dec 27, 2026: "You can tighten those up. You could even isolate them."): each
// handwritten page is a sheet of its own, stains and all, and each column is as wide as makes them all end level.
// things = [{img, tall: its height over its width, of: whose it is}]. On a phone they are one column, in the order given.
function pile(things, columns, lead = 0) {
  const place = pack(things.map((x) => x.tall), things.map((x) => x.of), columns, lead);
  things.forEach(({ img }, i) => { img.style.order = i; });
  return Array.from({ length: columns }, (_, c) => {
    const here = things.filter((x, i) => place[i] === c);
    if (!here.length) return null;
    const col = h("div", { class: c ? "pile pile-after" : "pile" }, here.map((x) => x.img));
    if (!lead) col.style.flexGrow = (100 / here.reduce((sum, x) => sum + x.tall + 0.03, 0)).toFixed(2);
    return col;
  });
}

// what a day is drawn with: its meal, the chapter of each recipe on it, a taste test
function chaptersOf(day, recipes) {
  const cooked = day.cooked.map((e) => recipes.find((r) => r.id === e.recipeId)).map((r) => (r ? drawingOf(r) : ""));
  return day.meals.map(() => "Meals").concat(day.recipes.map(drawingOf), day.tastes.map(() => "Taste tests"), cooked);
}

const allDays = (data) => daysMade({ made: data.made, recipes: data.recipes, meals: MEALS, tastes: TASTES, journal: state.journal() });

// a year: twelve small months, each a way into its month, with the days that have something on them in colour
function yearGrid(days, year, now, recipes) {
  return h("ol", { class: "cal-year" }, Array.from({ length: 12 }, (_, n) => {
    const month = year + "-" + String(n + 1).padStart(2, "0"), some = daysIn(days, month).length > 0;
    const inside = [
      h("span", { class: "cal-month-name" }, say(month, { month: "long" })),
      some ? h("span", { class: "offscreen" }, ", " + tally(days, month)) : null,
      h("span", { class: "cal-mini", "aria-hidden": "true" }, monthWeeks(month).flat().map((d) => h("span",
        { class: [d && days.has(d) ? "cal-on" : "", d === now ? "cal-now" : ""].join(" ").trim() || null, "data-tone": days.has(d) ? toneOf(chaptersOf(days.get(d), recipes)[0]) : null }, d ? String(Number(d.slice(8))) : ""))),
    ];
    return h("li", {}, some ? h("a", { class: "cal-month", href: at(month) }, inside) : h("div", { class: "cal-month" }, inside));
  }));
}

// The foot of Home: the year itself, its days as dots, under his own words (Dec 25, 2026)
export function yearOnHome(data) {
  const now = today(), days = allDays(data), year = openingYear(days, now);
  return h("section", { class: "home-year calendar" },
    h("h2", {}, "Here\u2019s some shit I made this year!"),
    h("p", { class: "cal-under" }, year),
    yearGrid(days, year, now, data.recipes),
    h("p", {}, h("a", { class: "button", href: at(year) }, "Open the calendar")));
}

export function calendar(app, data, route) {
  const now = today(), days = allDays(data);
  const when = route.arg || openingYear(days, now);
  const meal = when.length === 10 && days.has(when) ? days.get(when).meals[0] : null;
  if (meal) {
    // in place of this address, so Back goes to the month and not here again; the link is for where that fails
    put(app, h("p", {}, h("a", { href: meal.href }, meal.title)));
    location.replace(meal.href);
    return;
  }
  const leadsTo = (there) => (there.length === 10 && days.has(there) && days.get(there).meals[0] ? days.get(there).meals[0].href : at(there));
  const as = views(days, when), to = steps(days, when, now);
  const chapters = (d) => chaptersOf(days.get(d), data.recipes);

  const step = (there, icon, word) => (there
    ? h("a", { class: "cal-step", href: leadsTo(there), "aria-label": word + ": " + nameOf(there) }, lineIcon(icon))
    : h("span", { class: "cal-step", "aria-hidden": "true" }));
  const view = (name, size) => h("a", { href: leadsTo(as[name.toLowerCase()]), "aria-current": when.length === size ? "page" : null }, name);
  // no Share where all there is comes from the journal: that is on this device only, and the link would open on nothing
  const forAll = daysIn(days, when).some((d) => { const x = days.get(d); return x.meals.length + x.recipes.length + x.tastes.length > 0; });
  const [share, said] = forAll ? shareButton(nameOf(when), "calendar/?" + when, { words: when.length === 4 ? "" : nameOf(when), withText: false }) : [null, null];
  const onSheet = when.length === 10 && days.has(when) && days.get(when).recipes.length > 0;
  const head = [
    h("div", { class: "cal-top" }, h("nav", { class: "cal-views", "aria-label": "Calendar view" }, view("Year", 4), view("Month", 7), view("Day", 10)), share),
    said,
    onSheet ? null : h("div", { class: "cal-head" }, step(to.before, LEFT, "Before"), h("h2", {}, nameOf(when)), step(to.after, RIGHT, "After")),
    when.length === 10 && !onSheet ? h("p", { class: "cal-under" }, say(when, { weekday: "long" })) : null,
  ];

  // A day with recipes on it is laid out like a page of the notebook (Cody, Dec 26, 2026), from top to bottom: the
  // best photograph, the recipes, the handwritten pages, then the other photographs. What a day has none of is left out.
  // Two photographs hang together at the top: the second, alone under the pages, was too far from the first.
  // With no photograph the pages go up beside the title, where it would be: 0.68 and 0.146 a recipe is how far down the
  // title and the list come, over the width of a column.
  const sheet = () => {
    const on = days.get(when).recipes, names = new Map();
    for (const r of on) for (const s of scanHrefs(r)) { const page = data.twins[s] || s; names.set(page, (names.get(page) || []).concat(r.title)); }
    const shots = [...new Map(on.flatMap(photosOf).concat(photosOf({ photos: data.dayPhotos[when] })).map((p) => [p.src, p])).values()];
    const weekday = say(when, { weekday: "long" }), pair = shots.length === 2;
    const pages = [...names].map(([src, of]) => { const img = handPage(src, "The handwritten page for " + of.join(" and "), data); return { img, tall: img.end * 1525 / 1100, of: of[0] }; });
    return h("article", { class: "sheet", "data-tone": toneOf(chapters(when)[0]) },
      h("div", { class: "sheet-strip" },
        h("p", {}, h("span", { class: "offscreen" }, weekday), ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((d) => h("span", { "aria-hidden": "true", class: weekday.startsWith(d) ? "ringed" : null }, d))),
        h("div", {}, step(to.before, LEFT, "Before"), step(to.after, RIGHT, "After"))),
      h("h2", {}, nameOf(when)),
      shots.length ? h("div", { class: "sheet-lead" }, shots.slice(0, pair ? 2 : 1).map((p) => photo(p, false))) : null,
      h("ul", { class: "sheet-list" }, on.map((r) => h("li", {}, h("a", { href: "#/r/" + r.id }, h("strong", {}, r.title), h("span", {}, chapterOf(r)), lineIcon(RIGHT))))),
      dayNote(when, data.dayNotes[when]),
      pages.length ? h("div", { class: "sheet-notes" + (!shots.length ? " beside-title" : pages.length === 1 ? " alone" : "") },
        shots.length ? pile(pages, Math.min(pages.length, 2)) : pile(pages, 2, 0.68 + 0.146 * on.length)) : null,
      shots.length > 2 ? h("div", { class: "sheet-photos" }, pile(shots.slice(1).map((p) => ({ img: photo(p), tall: p.h / p.w, of: p.src })), shots.length > 5 ? 3 : 2)) : null);
  };

  // a month: a square for each day, with the drawing of what was made, and under it the dishes by name
  const month = () => h("div", { class: "cal-spread" },
    h("table", { class: "cal-grid" },
      h("caption", { class: "offscreen" }, nameOf(when)),
      h("thead", {}, h("tr", {}, ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"].map((d) => h("th", { scope: "col" },
        h("span", { "aria-hidden": "true" }, d.slice(0, 1)), h("span", { class: "offscreen" }, d))))),
      h("tbody", {}, monthWeeks(when).map((week) => h("tr", {}, week.map((d) => {
        const n = d && String(Number(d.slice(8))), today_ = d === now ? " cal-now" : "";
        if (!d || !days.has(d)) return h("td", {}, d ? h("span", { class: "cal-day" + today_ }, n) : null);
        const list = chapters(d);
        return h("td", {}, h("a", { class: "cal-day cal-on" + today_, href: leadsTo(d), "data-tone": toneOf(list[0]) },
          h("span", { class: "cal-n" }, n), h("span", { class: "offscreen" }, ", " + tally(days, d)),
          art(list[0]), list.length > 1 ? h("span", { class: "cal-more", "aria-hidden": "true" }, "+" + (list.length - 1)) : null));
      }))))),
    h("div", { class: "cal-list" }, daysIn(days, when).map((d) => [
      h("h3", {}, h("a", { href: leadsTo(d) }, say(d, { weekday: "long", month: "long", day: "numeric" }))),
      dishes(days.get(d))])));

  // what is on a day, as rows; a taste test is there in full when the day itself is open
  const dishes = (day, open = false) => [
    day.meals.length ? recipeRows(day.meals, { showChapter: true }) : null,
    day.recipes.length && !open ? recipeRows(day.recipes, { showChapter: true }) : null,
    open ? day.tastes.map(tasteTest) : day.tastes.length ? h("ul", { class: "rows" }, day.tastes.map((d) => h("li", {},
      h("span", { class: "thumb", "data-tone": toneOf("Taste tests") }, art("Taste tests")),
      h("a", { class: "row-link", href: at(d) }, h("span", { class: "t" }, "Taste test"), h("span", { class: "m" }, "Top secret"))))) : null,
    day.cooked.length ? [h("h3", { class: "cal-cooked" }, "From What's cookin'"), h("ul", { class: "cal-journal" }, day.cooked.map((e) => {
      const r = data.recipes.find((x) => x.id === e.recipeId);
      return h("li", {}, h("p", { class: "journal-dish" }, r ? h("a", { href: "#/r/" + r.id }, e.dish) : e.dish), e.notes ? h("p", { class: "journal-notes" }, e.notes) : null);
    }))] : null,
  ];
  const day = () => (days.has(when) ? [onSheet ? sheet() : null, h("div", { class: "cal-open" }, dishes(days.get(when), true), onSheet ? null : dayNote(when, data.dayNotes[when]))] : h("p", { class: "empty" }, "Nothing written down for this day."));

  document.title = nameOf(when) + " | " + SITE_TITLE;
  app.className = "calendar";
  put(app, h("h1", {}, "Calendar"), head, when.length === 4 ? yearGrid(days, when, now, data.recipes) : when.length === 7 ? month() : day(),
    when.length === 10 && days.has(when) && days.get(when).tastes.length + days.get(when).recipes.length ? null : h("p", { class: "quiet small cal-about" }, "What you add to ", h("a", { href: "#/cookin" }, "What's cookin'"), " shows here too, on this device."));
}
