// The calendar: what was made when, as a year, a month or a day (#/calendar, #/calendar/2026, #/calendar/2026-12,
// #/calendar/2026-12-25). A recipe stands on the date of its notebook page and a meal on its own; what this device's
// What's cookin' holds is shown among them. Which day holds what is worked out in js/made.js.
import { h, put, lineIcon } from "../dom.js";
import { art, drawingOf, toneOf } from "../art.js";
import { MEALS, TASTES, SITE_TITLE } from "../lib.js";
import { recipeRows, shareButton, starButton } from "../lists.js";
import { tasteTest } from "./taste.js";
import { daysMade, daysIn, monthWeeks, openingYear, steps, tally, views } from "../made.js";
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

// a meal's dishes as they were on the table: by the name each had there, with what a guest had to know about it
const onTable = (meal, recipes) => meal.dishes.map((id) => recipes.find((r) => r.id === id)).filter(Boolean)
  .map((r) => ({ ...r, title: meal.names?.[r.id] || r.title, says: meal.says?.[r.id] || "" }));

const photo = (p, sizes) => h("img", { src: p.src + "-" + p.sizes[0] + ".webp", srcset: p.sizes.map((w) => p.src + "-" + w + ".webp " + w + "w").join(", "), sizes,
  width: String(p.width), height: String(p.height), alt: p.alt, decoding: "async" });
const pair = (list) => (list.length ? h("div", { class: "cal-photos" }, list.map((p) => photo(p, "(min-width: 800px) 360px, 46vw"))) : null);

// A meal, open on its day: its photographs with what was on the table between them
function theMeal(meal, recipes) {
  const [first, ...rest] = meal.photos || [];
  const rows = recipeRows(onTable(meal, recipes), { showChapter: true });
  rows.prepend(...(meal.others || []).map((name) => h("li", {},
    h("span", { class: "thumb", "data-tone": toneOf("Meals") }, art("Meals")), h("span", { class: "row-plain" }, h("span", { class: "t" }, name)))));
  return h("section", { class: "cal-meal" },
    first ? h("div", { class: "cal-photo" }, photo(first, "(min-width: 800px) 736px, 92vw")) : null,
    h("div", { class: "cal-meal-head" }, h("h3", {}, meal.title), starButton(meal, { withText: true })),
    pair(rest.slice(0, 2)),
    h("h3", {}, "On the table"), rows,
    pair(rest.slice(2)));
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
  const as = views(days, when), to = steps(days, when, now);
  const chapters = (d) => chaptersOf(days.get(d), data.recipes);

  const step = (there, icon, word) => (there
    ? h("a", { class: "cal-step", href: at(there), "aria-label": word + ": " + nameOf(there) }, lineIcon(icon))
    : h("span", { class: "cal-step", "aria-hidden": "true" }));
  const view = (name, size) => h("a", { href: at(as[name.toLowerCase()]), "aria-current": when.length === size ? "page" : null }, name);
  // no Share where all there is comes from the journal: that is on this device only, and the link would open on nothing
  const forAll = daysIn(days, when).some((d) => { const x = days.get(d); return x.meals.length + x.recipes.length + x.tastes.length > 0; });
  const meal = when.length === 10 && days.has(when) ? days.get(when).meals[0] : null;
  const [share, said] = meal ? shareButton(meal.title, meal.link, { withText: false }) : forAll ? shareButton(nameOf(when), "calendar/?" + when, { words: when.length === 4 ? "" : nameOf(when), withText: false }) : [null, null];
  const head = [
    h("div", { class: "cal-top" }, h("nav", { class: "cal-views", "aria-label": "Calendar view" }, view("Year", 4), view("Month", 7), view("Day", 10)), share),
    said,
    h("div", { class: "cal-head" }, step(to.before, LEFT, "Before"), h("h2", {}, nameOf(when)), step(to.after, RIGHT, "After")),
    when.length === 10 ? h("p", { class: "cal-under" }, say(when, { weekday: "long" })) : null,
  ];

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
        return h("td", {}, h("a", { class: "cal-day cal-on" + today_, href: at(d), "data-tone": toneOf(list[0]) },
          h("span", { class: "cal-n" }, n), h("span", { class: "offscreen" }, ", " + tally(days, d)),
          art(list[0]), list.length > 1 ? h("span", { class: "cal-more", "aria-hidden": "true" }, "+" + (list.length - 1)) : null));
      }))))),
    h("div", { class: "cal-list" }, daysIn(days, when).map((d) => [
      h("h3", {}, h("a", { href: at(d) }, say(d, { weekday: "long", month: "long", day: "numeric" }))),
      dishes(days.get(d))])));

  // what is on a day, as rows; a meal and a taste test are there in full when the day itself is open
  const dishes = (day, open = false) => [
    open ? day.meals.map((m) => theMeal(m, data.recipes)) : day.meals.length ? recipeRows(day.meals, { showChapter: true }) : null,
    day.recipes.length ? [open && day.meals.length ? h("h3", {}, "Written down that day") : null, recipeRows(day.recipes, { showChapter: true })] : null,
    open ? day.tastes.map(tasteTest) : day.tastes.length ? h("ul", { class: "rows" }, day.tastes.map((d) => h("li", {},
      h("span", { class: "thumb", "data-tone": toneOf("Taste tests") }, art("Taste tests")),
      h("a", { class: "row-link", href: at(d) }, h("span", { class: "t" }, "Taste test"), h("span", { class: "m" }, "Top secret"))))) : null,
    day.cooked.length ? [h("h3", { class: "cal-cooked" }, "From What's cookin'"), h("ul", { class: "cal-journal" }, day.cooked.map((e) => {
      const r = data.recipes.find((x) => x.id === e.recipeId);
      return h("li", {}, h("p", { class: "journal-dish" }, r ? h("a", { href: "#/r/" + r.id }, e.dish) : e.dish), e.notes ? h("p", { class: "journal-notes" }, e.notes) : null);
    }))] : null,
  ];
  const day = () => (days.has(when) ? h("div", { class: "cal-open" }, dishes(days.get(when), true)) : h("p", { class: "empty" }, "Nothing written down for this day."));

  document.title = (meal ? meal.title : nameOf(when)) + " | " + SITE_TITLE;
  app.className = "calendar";
  put(app, h("h1", {}, "Calendar"), head, when.length === 4 ? yearGrid(days, when, now, data.recipes) : when.length === 7 ? month() : day(),
    when.length === 10 && days.has(when) && days.get(when).tastes.length ? null : h("p", { class: "quiet small cal-about" }, "Recipes are on the date written on their notebook page. What you add to ", h("a", { href: "#/cookin" }, "What's cookin'"), " shows here too, on this device."));
}
