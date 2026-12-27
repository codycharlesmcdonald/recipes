// What was made on which day, for the calendar (pages/calendar.js). Nothing here touches the page. A day is
// "2026-12-25", a month "2026-12" and a year "2026", so they sort as text and one is the start of the other.
import { countText, realWhen } from "./lib.js";

// "2026-12-25" as December 25, 2026, "2026-12" as December 2026, and a year as it is
export const say = (when, how) => { const [y, m = 1, d = 1] = when.split("-").map(Number); return new Date(y, m - 1, d).toLocaleDateString("en-US", how); };
const NAMES = {
  4: (when) => when,
  7: (when) => say(when, { month: "long", year: "numeric" }),
  10: (when) => say(when, { month: "long", day: "numeric", year: "numeric" }),
};
export const nameOf = (when) => NAMES[when.length](when);

const two = (n) => String(n).padStart(2, "0");

// Every day with something on it, the earliest first: a Map of day -> { meals, recipes, tastes, cooked }.
//   made      day -> ids of recipes, the dates on their notebook pages (made.json, through tools/build.py)
//   meals    lib.js's MEALS, each on its own day
//   tastes    lib.js's TASTES, the days of a taste test; what was tasted is never said
//   journal   what this device's What's cookin' holds; an entry with no date has no day to stand on
export function daysMade({ made = {}, recipes = [], meals = [], tastes = [], journal = [] }) {
  const byId = new Map(recipes.map((r) => [r.id, r])), days = new Map();
  const on = (day) => { if (!days.has(day)) days.set(day, { meals: [], recipes: [], tastes: [], cooked: [] }); return days.get(day); };
  const real = (day) => typeof day === "string" && day.length === 10 && realWhen(day);
  for (const [day, ids] of Object.entries(made)) for (const id of real(day) && Array.isArray(ids) ? ids : []) if (byId.has(id)) on(day).recipes.push(byId.get(id));
  for (const f of meals) if (real(f.day)) on(f.day).meals.push(f);
  for (const d of tastes) if (real(d)) on(d).tastes.push(d);
  for (const e of journal) if (real(e.date)) on(e.date).cooked.push(e);
  return new Map([...days].sort((a, b) => (a[0] < b[0] ? -1 : 1)));
}

// the days with something on them inside a year, a month or a day
export function daysIn(days, when) { return [...days.keys()].filter((d) => d.startsWith(when)); }

// "1 meal and 17 recipes", "2 recipes and 1 from your journal", "Nothing yet". Said by a screen reader where the page
// shows colours; it is not written out on the calendar (Cody, Dec 26, 2026).
export function tally(days, when) {
  let meals = 0, recipes = 0, tastes = 0, cooked = 0;
  for (const d of daysIn(days, when)) { const x = days.get(d); meals += x.meals.length; recipes += x.recipes.length; tastes += x.tastes.length; cooked += x.cooked.length; }
  const parts = [meals && countText(meals, "meal", "meals"), recipes && countText(recipes, "recipe", "recipes"), tastes && countText(tastes, "taste test", "taste tests"), cooked && cooked + " from your journal"].filter(Boolean);
  const last = parts.pop();
  return parts.length ? parts.join(", ") + " and " + last : last || "Nothing yet";
}

// a month as weeks of seven, Sunday first, with "" where a week runs into the month before or after
export function monthWeeks(month) {
  const [y, m] = month.split("-").map(Number);
  const cells = Array(new Date(y, m - 1, 1).getDay()).fill("");
  for (let d = 1; d <= new Date(y, m, 0).getDate(); d += 1) cells.push(month + "-" + two(d));
  while (cells.length % 7) cells.push("");
  return Array.from({ length: cells.length / 7 }, (_, n) => cells.slice(n * 7, n * 7 + 7));
}

// The year the calendar opens on: the last one with something on it that has begun, so that in the first days of
// January it does not open on an empty year.
export function openingYear(days, today) {
  const years = [...days.keys()].map((d) => d.slice(0, 4));
  return years.filter((y) => y <= today.slice(0, 4)).pop() || years[0] || today.slice(0, 4);
}

// Where the arrows beside a year, a month or a day lead, "" for nowhere. A year or a month steps to the next one, no
// further than the first and the last with something on them (or today's). A day steps to the next with something on it.
export function steps(days, when, today) {
  const all = [...days.keys()];
  if (when.length === 10) return { before: all.filter((d) => d < when).pop() || "", after: all.find((d) => d > when) || "" };
  const size = when.length, marks = all.concat(today).map((d) => d.slice(0, size)).sort();
  const [y, m = 1] = when.split("-").map(Number);
  const move = (by) => {
    if (size === 4) return String(y + by);
    const d = new Date(y, m - 1 + by, 1);
    return d.getFullYear() + "-" + two(d.getMonth() + 1);
  };
  const before = move(-1), after = move(1);
  return { before: before >= marks[0] ? before : "", after: after <= marks[marks.length - 1] ? after : "" };
}

// The same place seen as a year, a month and a day. Going closer in lands on the last day with something on it there.
export function views(days, when) {
  const last = daysIn(days, when).pop();
  const month = when.length >= 7 ? when.slice(0, 7) : last ? last.slice(0, 7) : when + "-01";
  return { year: when.slice(0, 4), month, day: when.length === 10 ? when : last || month + "-01" };
}

// Which column each picture of a day goes in, so that the columns end as near to level as they can and the pages of one
// recipe keep together: ends = the height of each over its width, owners = whose page it is, lead = what already stands
// over the first column, over its width. Every way is tried: the fullest day has seven pages.
export function pack(ends, owners, columns, lead = 0) {
  let best = null, least = Infinity;
  const way = new Array(ends.length).fill(0);
  for (let k = 0; k < columns ** Math.min(ends.length, 9); k += 1) {
    const down = new Array(columns).fill(0);
    let apart = 0;
    down[0] = lead;
    for (let i = 0, rest = k; i < ends.length; i += 1, rest = Math.floor(rest / columns)) {
      way[i] = i < 9 ? rest % columns : down.indexOf(Math.min(...down));
      down[way[i]] += ends[i] + 0.03; // and the space under it
      if (i && owners[i] === owners[i - 1] && way[i] !== way[i - 1]) apart += 1;
    }
    const cost = Math.max(...down) - Math.min(...down) + 0.055 * apart + 0.03 * (lead ? 0 : way[0]);
    if (cost < least - 1e-9) { least = cost; best = [...way]; }
  }
  return best || [];
}
