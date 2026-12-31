// Pure helpers: no page, no clock, no storage. Tested in tests/index.html.

export const SITE_TITLE = "Whole Fam Eats";
export const UID_DOMAIN = "pantsonmyhead.com";
export const MAX_MINUTES = 20160; // two weeks, the most tools/build.py accepts for a total time
export const MAX_DAYS = 14; // the most days a recipe can say it needs; tools/build.py holds the same number
// The Time choices on Browse. A number is "this many minutes or less"; "days" is the recipes that need more than one day.
export const BROWSE_TIMES = [[0, "Any"], [30, "30 minutes or less"], [60, "An hour or less"], ["days", "Two days or more"]];
const DAY_WORDS = ["", "", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen"];

export function daysOf(r) {
  // How many calendar days a recipe needs from its first step to eating. 2 means it starts the day before.
  // 1 is a recipe made the same day, which is every recipe that does not say otherwise in its "days".
  const n = r ? r.days : 0;
  return Number.isInteger(n) && n >= 2 && n <= MAX_DAYS ? n : 1;
}

export function daysLabel(r) {
  // The one place the tag's words are made: "2-day recipe", "3-day recipe". Nothing for a same-day recipe.
  const n = daysOf(r);
  return n > 1 ? n + "-day recipe" : "";
}

export function minDays(totalMinutes) {
  // The fewest days a total time allows. Under 24 hours it can be the same day (an overnight soak that takes
  // 14 hours is the writer's call). From 24 hours on it cannot: 24 hours is 2 days, 48 hours is 3, and so on,
  // stopping at 14 so that the longest total the site takes (two weeks) can still be written down.
  const n = Number(totalMinutes);
  return n >= 1440 ? Math.min(MAX_DAYS, Math.floor(n / 1440) + 1) : 1;
}

// "2026", "2026-12" or "2026-12-25", and a date there is
export function realWhen(when) {
  const m = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/.exec(when || "");
  if (!m || m[1] < "1900") return false;
  if (m[2] && (m[2] < "01" || m[2] > "12")) return false;
  return !m[3] || (m[3] >= "01" && Number(m[3]) <= new Date(Number(m[1]), Number(m[2]), 0).getDate());
}

export function parseRoute(hash) {
  // "#/", "#/browse?chapter=Grub", "#/saved", "#/shopping", "#/prep", "#/draft", "#/draft?copy=<recipe id>", "#/draft/<id>", "#/r/<id>", "#/shared/<id>",
  // "#/calendar", "#/calendar/2026", "#/calendar/2026-12", "#/calendar/2026-12-25"; "#/taste/2026-05-19" is an older address of that day
  const [path, search = ""] = String(hash || "").replace(/^#/, "").split("?");
  const query = new URLSearchParams(search);
  let m;
  if (!path.startsWith("/") || path === "/") return { name: "home", arg: null, query }; // "", "#/", and a bare "#app" from the skip link
  if ((m = path.match(/^\/r\/([a-z0-9-]+)$/))) return { name: "recipe", arg: m[1], query };
  if ((m = path.match(/^\/shared\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?$/))) return { name: "shared", arg: m[1], query };
  if ((m = path.match(/^\/draft\/([a-z0-9]+)$/))) return { name: "draft", arg: m[1], query };
  if ((m = path.match(/^\/calendar(?:\/([0-9-]+))?\/?$/)) && (!m[1] || realWhen(m[1]))) return { name: "calendar", arg: m[1] || null, query };
  if ((m = path.match(/^\/taste\/([0-9-]+)\/?$/)) && TASTES.includes(m[1])) return { name: "calendar", arg: m[1], query };
  if ((m = path.match(/^\/(browse|saved|shopping|prep|draft|cookin|admin)\/?$/))) return { name: m[1], arg: null, query };
  return { name: "missing", arg: null, query };
}

export function fold(text) {
  // lower case, accents off, punctuation to spaces: "Piña Colada" -> "pina colada"
  return String(text).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[\u2018\u2019']/g, "").replace(/[^a-z0-9]+/g, " ").trim();
}

export function slug(title) {
  // the address of a recipe: lower case, accents off, "&" as "and", apostrophes dropped, other runs to one hyphen
  return String(title).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/&/g, " and ").replace(/[\u2018\u2019'`]/g, "").replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/, "");
}

export function haystack(r) {
  const parts = [r.title, r.section || "", r.source || "", (r.tags || []).join(" ")];
  for (const g of r.ingredients) for (const i of g.items) if (!i.aside) parts.push(i.name, /extra virgin olive oil/i.test(i.name) ? "EVOO" : ""); // written out for a guest, still found by what Cody calls it
  // The tag's own words find a recipe that carries it: "2-day", "2 day", "2 days", "two day". They come from
  // the recipe's days and nothing else.
  const days = daysOf(r);
  if (days > 1) parts.push(days + " days " + DAY_WORDS[days]);
  return fold(parts.join(" ")).split(" ").filter(Boolean);
}

const EVERY_RECIPE = "recipes"; // a word every recipe answers to, so it is never asked of one

export function matches(words, query) {
  // Every word typed must start some word of the recipe. The word "recipe" is left out of that: the tag typed
  // whole ("2-day recipe") finds the tagged recipes, and the word alone leaves the list whole. Its first three
  // letters or more are left out the same way, so the list does not empty for a moment while the word is being
  // typed. One or two letters ("r", "re") are searched for like any others.
  const q = fold(query).split(" ").filter((t) => t && !(t.length >= 3 && EVERY_RECIPE.startsWith(t)));
  return q.every((t) => words.some((w) => w.startsWith(t)));
}

export function minutesText(n) {
  n = Math.round(n);
  if (n < 60) return n + (n === 1 ? " minute" : " minutes");
  const d = Math.floor(n / 1440), h = Math.floor((n % 1440) / 60), m = n % 60;
  const out = [];
  if (d) out.push(d + (d === 1 ? " day" : " days"));
  if (h) out.push(h + (h === 1 ? " hour" : " hours"));
  if (m) out.push(m + (m === 1 ? " minute" : " minutes"));
  return out.join(" ");
}

export function totalText(minutes, days = 1) {
  // A total time as the site says it beside a recipe. For a recipe that needs more than one day (days is 2 or
  // more) the total is counted in hours, "24 hours" and never "1 day": the tag beside it counts calendar days
  // ("2-day recipe"), and "1 day" next to that reads as one day against two.
  const n = Math.round(minutes);
  if (!(days > 1) || n < 60) return minutesText(n);
  const h = Math.floor(n / 60), m = n % 60;
  return h + (h === 1 ? " hour" : " hours") + (m ? " " + m + (m === 1 ? " minute" : " minutes") : "");
}

export function countText(n, one, many) {
  return n + " " + (n === 1 ? one : many);
}

export function chapterOf(r) {
  return r.section || "Other";
}

// The chapter with a switch for the drinks that have no alcohol in them, and the tag that says a drink is one
export const DRINKS = "Drinks";
export const NO_ALCOHOL = "non-alcoholic";
export function isNoAlcohol(r) {
  return (r.tags || []).some((t) => t.toLowerCase() === NO_ALCOHOL);
}

export function chapterList(sections, recipes) {
  // his chapters in his order, then any chapter a recipe uses that is not among them
  const out = [...sections];
  for (const r of recipes) if (!out.includes(chapterOf(r))) out.push(chapterOf(r));
  return out;
}

export function nameKey(name) {
  // what makes two things to buy the same thing. A name with no Latin letters or digits (an emoji, 香菜) folds
  // to nothing, so it is compared as it was typed.
  return fold(name) || String(name).trim().toLowerCase();
}

export function browseState(query, chapters) {
  // the Browse filters as the address has them; anything the address does not name is off
  const time = query.get("time");
  const chapter = chapters.includes(query.get("chapter")) ? query.get("chapter") : "";
  return {
    query: query.get("q") || "",
    chapter,
    ...(chapter === DRINKS && query.get("alcohol") === "no" ? { noAlcohol: true } : {}),
    ...timePicked(BROWSE_TIMES.some(([v]) => v && String(v) === time) ? (time === "days" ? "days" : Number(time)) : 0),
  };
}

export function timePicked(choice) {
  // one Time choice as the two things the list is narrowed by: a number of minutes, or "days"
  return { maxMinutes: typeof choice === "number" ? choice : 0, minDays: choice === "days" ? 2 : 0 };
}

export function timeChoice({ maxMinutes = 0, minDays: least = 0 } = {}) {
  // and back: which of BROWSE_TIMES is on
  return least ? "days" : maxMinutes;
}

export function browseHash({ query = "", chapter = "", noAlcohol = false, maxMinutes = 0, minDays: least = 0 } = {}) {
  // the address that shows this Browse list again, so Back and a reload come back to it
  const q = new URLSearchParams();
  if (chapter) q.set("chapter", chapter);
  if (chapter === DRINKS && noAlcohol) q.set("alcohol", "no");
  if (query.trim()) q.set("q", query);
  if (least) q.set("time", "days"); else if (maxMinutes) q.set("time", String(maxMinutes));
  const text = q.toString();
  return "#/browse" + (text ? "?" + text : "");
}

export function scanHrefs(r) {
  // the scans of the handwritten pages a recipe came from, only the site's own files in notes/
  return Array.isArray(r.scans) ? r.scans.filter((x) => typeof x === "string" && /^notes\/[a-z0-9-]+-\d+\.webp$/.test(x)) : [];
}

// what each step takes in, one list per step in the order of the steps, of places in the ingredients read as one list
// (uses.json, through tools/build.py); null when there is none, or it does not fit the recipe
export function usesOf(r) {
  const steps = r.steps.reduce((n, g) => n + g.items.length, 0), items = r.ingredients.reduce((n, g) => n + g.items.length, 0);
  const good = Array.isArray(r.uses) && r.uses.length === steps && r.uses.every((s) => Array.isArray(s) && s.every((x) => Number.isInteger(x) && x >= 0 && x < items));
  return good ? r.uses : null;
}

// a recipe's photographs, the best first (photos.json, through tools/build.py), only the site's own files in photos/
export function photosOf(r) {
  return Array.isArray(r.photos) ? r.photos.filter((p) => p && typeof p.src === "string" && /^photos\/[a-z0-9-]+\.webp$/.test(p.src)) : [];
}

export function pdfHref(r) {
  // the tablet PDF link, only when it is one of the site's own files in pdf/
  return typeof r.pdf === "string" && /^pdf\/[a-z0-9-]+-v\d+\.pdf$/.test(r.pdf) ? r.pdf : null;
}

export function productHref(i) {
  // the page of the product an ingredient names, when the recipe gives one: a plain https address and nothing else
  return typeof i.link === "string" && /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+(\/[^\s"<>]*)?$/i.test(i.link) ? i.link : null;
}

export function narrow(recipes, { query = "", chapter = "", noAlcohol = false, maxMinutes = 0, minDays: least = 0 } = {}) {
  // The Browse filters: search words, one chapter (Drinks can be only the non-alcoholic ones), and a time choice. "30 minutes or less" is 30 or less and
  // never a recipe that needs more than one day, however short its own total reads. "Two days or more" is
  // the recipes whose days say so.
  return recipes.filter((r) => matches(r._words || haystack(r), query)
    && (!chapter || chapterOf(r) === chapter)
    && (!(noAlcohol && chapter === DRINKS) || isNoAlcohol(r))
    && (!maxMinutes || (r.total_minutes <= maxMinutes && daysOf(r) === 1))
    && (!least || daysOf(r) >= least));
}

// The meals (Cody's word for them, Dec 26, 2026). A meal has a page of its own, at its date the way Cody writes it
// (12-25-26/), and every road to it leads there: its day on the calendar, the search, Saved and a shared link. It is not
// a recipe and no chapter shows it: the search finds it, and its star keeps it on Saved (Cody, Dec 25, 2026). words is what
// finds it besides its title; id is what a star keeps, so it never changes (two hyphens in a row, which no recipe's
// address has). The page itself holds everything else, its pictures and its dishes.
export const MEALS = [
  { id: "feast--christmas-2026", title: "Casey & Cody\u2019s Christmas", day: "2026-12-25", href: "12-25-26/",
    when: "December 25, 2026", words: "christmas dinner feast meal xmas holiday december rib roast" },
];

// The days of a taste test, for the calendar. Its day on the calendar says that there was one and nothing about
// what it was: the work is confidential and this file is public, so no name, flavor or note ever goes here.
export const TASTES = ["2026-05-19", "2026-08-06", "2026-08-28", "2026-12-16"];

export function findMeals({ query = "", chapter = "", maxMinutes = 0, minDays: least = 0 } = {}) {
  // From the third letter on, so a meal does not come and go while another word is being typed, and never with a
  // chapter or a time picked: a meal has neither. A search that asks for nothing ("recipes") finds none.
  if (fold(query).length < 3 || chapter || maxMinutes || least || matches([], query)) return [];
  return MEALS.filter((e) => matches(fold(e.title + " " + e.words).split(" "), query));
}

export function savedItems(ids, recipes) {
  // what the stars stand for, in their order: recipes and meals. A star on something that is gone is passed over.
  return ids.map((id) => recipes.find((r) => r.id === id) || MEALS.find((e) => e.id === id)).filter(Boolean);
}

export function countMixed(meals, recipes, of = "") {
  // "1 meal and 2 recipes", "1 meal", "2 recipes of 103"
  const parts = meals ? [countText(meals, "meal", "meals")] : [];
  if (recipes || !meals) parts.push(countText(recipes, "recipe", "recipes") + of);
  return parts.join(" and ");
}

export function timeFacts(r) {
  // What the recipe page says about time. A total nobody timed says "about" and no more: Cody had the line that
  // called it a guess taken off the recipes (Dec 25, 2026). Prep, where the number can be changed, still says so.
  const counted = r.total_minutes > 0 ? totalText(r.total_minutes, daysOf(r)) : "";
  if (!counted) return { ready: r.time_text ? "Ready in " + r.time_text : "No total time yet" };
  return { ready: "Ready in " + (r.time_text || (r.total_minutes_estimated ? "about " : "") + counted) };
}

export function shortTime(r) {
  // the time shown beside a title in a list
  return (r.total_minutes_estimated ? "about " : "") + totalText(r.total_minutes, daysOf(r));
}

export function alsoText(i) {
  // the same amount another way, worked out by tools/grams.py: "(45 g)". Never one of Cody's own numbers.
  return i.also ? "(" + i.also + ")" : "";
}

export function ingredientText(i) {
  const amount = [i.qty, i.unit, alsoText(i)].filter(Boolean).join(" ");
  return [amount, i.name].filter(Boolean).join(" ") + (i.note ? ", " + i.note : "");
}

export function amountText(i) {
  // the amount as it reads inside the brackets of a shopping line: "2 handfuls of" -> "2 handfuls"
  return [i.qty, i.unit].filter(Boolean).join(" ").replace(/\s+of$/i, "");
}

function capital(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// The units whose amounts can be added up, each as one of it and as more than one. A "part" is left out on
// purpose: a part in one drink is not the size of a part in the next.
const ADDS = [["", ""], ["cup", "cups"], ["tablespoon", "tablespoons"], ["teaspoon", "teaspoons"], ["oz", "oz", "ounce", "ounces"],
  ["lb", "lb", "lbs", "pound", "pounds"], ["g", "g"], ["kg", "kg"], ["ml", "ml"], ["pint", "pints"], ["quart", "quarts"], ["clove", "cloves"],
  ["sprig", "sprigs"], ["stalk", "stalks"], ["slice", "slices"], ["stick", "sticks"], ["head", "heads"], ["bunch", "bunches"], ["can", "cans"],
  ["shot", "shots"], ["dash", "dashes"], ["pinch", "pinches"], ["splash", "splashes"]];

function numberOf(qty) {
  // "2", "1.5", "1/2" and "1 1/2" as a top and a bottom; anything else ("2 to 3", "Pinch") is not a number to add
  const m = /^(?:(\d+) )?(\d+)\/([1-9]\d*)$/.exec(qty);
  if (m) return { top: Number(m[1] || 0) * Number(m[3]) + Number(m[2]), bottom: Number(m[3]), slash: true };
  return /^\d+(\.\d{1,3})?$/.test(qty) ? { top: Math.round(Number(qty) * 1000), bottom: 1000, slash: false } : null;
}

function totalOf(numbers) {
  // the sum written the way the amounts were: "1 1/4" when one of them had a slash, "2.5" when none did. A sum no
  // spoon or cup measures (1/3 and 1/4 make 7/12) is not given.
  const bottom = numbers.reduce((b, n) => b * n.bottom, 1), top = numbers.reduce((t, n) => t + n.top * (bottom / n.bottom), 0);
  const gcd = (a, b) => (b ? gcd(b, a % b) : a), by = gcd(top, bottom), t = top / by, b = bottom / by;
  if (!Number.isSafeInteger(top) || !Number.isSafeInteger(bottom)) return "";
  if (!numbers.some((n) => n.slash)) return String(Number((t / b).toFixed(3)));
  if (![1, 2, 3, 4, 8].includes(b)) return "";
  return [Math.floor(t / b) || "", t % b ? (t % b) + "/" + b : ""].filter(Boolean).join(" ");
}

export function addedUp(items) {
  // one thing's amounts from every place that asks for it, in as few words as is true: 2 cloves and 4 cloves are
  // "6 cloves", a cup and 2 tablespoons stay "1 cup + 2 tablespoons", and one with no amount beside them is "some"
  const kinds = [];
  for (const i of items) {
    const text = amountText(i);
    if (!text) continue;
    const unit = ADDS.find((u) => u.includes(String(i.unit || "").toLowerCase())), number = unit ? numberOf(String(i.qty || "")) : null;
    const same = number && kinds.find((k) => k.unit === unit);
    if (same) { same.texts.push(text); same.numbers.push(number); }
    else kinds.push({ unit: number ? unit : null, texts: [text], numbers: [number] });
  }
  if (!kinds.length) return "";
  const words = kinds.flatMap((k) => {
    const total = k.texts.length > 1 ? totalOf(k.numbers) : "";
    if (!total) return k.texts;
    return [[total, k.numbers.reduce((s, n) => s + n.top / n.bottom, 0) > 1 ? k.unit[1] : k.unit[0]].filter(Boolean).join(" ")];
  });
  return words.concat(items.some((i) => !amountText(i)) ? ["some"] : []).join(" + ");
}

export function mergedLines(items) {
  // one line per thing to buy. The same ingredient from two recipes is shown once, its amounts added up where the
  // units match: "Garlic (6 cloves)", "Butter (1 cup + 2 tablespoons)".
  const byName = new Map();
  for (const i of items) {
    const key = nameKey(i.name);
    if (byName.has(key)) byName.get(key).push(i); else byName.set(key, [i]);
  }
  return [...byName.values()].map((same) => {
    const name = capital(String(same[0].name).trim()), amount = addedUp(same);
    return amount ? name + " (" + amount + ")" : name;
  });
}

export function shoppingLine(i) {
  // "Garlic (2 cloves)": the thing first, so the list reads well wherever it is pasted
  return mergedLines([i])[0];
}

function stamp(ms) {
  return new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

export function isoStamp(ms) {
  // 2026-11-22T22:40:00Z, the form the recipe files use for created and updated
  return new Date(ms).toISOString().replace(/\.\d{3}Z$/, "Z");
}

function icsEscape(text) {
  return String(text).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

function foldLine(line) {
  // at most 75 octets of UTF-8 on the first piece, then a space and at most 74 more, never inside a character
  const enc = new TextEncoder(), dec = new TextDecoder();
  const bytes = enc.encode(line);
  if (bytes.length <= 75) return [line];
  const out = [];
  let start = 0, limit = 75;
  while (start < bytes.length) {
    let end = Math.min(start + limit, bytes.length);
    while (end < bytes.length && (bytes[end] & 0xc0) === 0x80) end -= 1;
    out.push((out.length ? " " : "") + dec.decode(bytes.slice(start, end)));
    start = end;
    limit = 74;
  }
  return out;
}

function eventLines({ id, title, totalMinutes }, { mealMs, nowMs, alarmMinutes, siteUrl }) {
  // one event: cooking starts at the meal time minus the total time and ends at the meal time
  const startMs = mealMs - totalMinutes * 60000;
  const url = siteUrl + "#/r/" + id;
  const lines = [
    "BEGIN:VEVENT",
    "UID:" + id + "-" + stamp(mealMs) + "@" + UID_DOMAIN,
    "DTSTAMP:" + stamp(nowMs),
    "DTSTART:" + stamp(startMs),
    "DTEND:" + stamp(mealMs),
    "SUMMARY:" + icsEscape("Cook: " + title),
    "DESCRIPTION:" + icsEscape(minutesText(totalMinutes) + " start to finish. The meal is at the end of this event.\n" + url),
    "URL:" + url,
  ];
  if (alarmMinutes !== null && alarmMinutes !== undefined) {
    lines.push("BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + icsEscape("Start cooking: " + title),
      "TRIGGER:" + (alarmMinutes > 0 ? "-PT" + alarmMinutes + "M" : "PT0M"), "END:VALARM");
  }
  lines.push("END:VEVENT");
  return lines;
}

export function buildPlanIcs({ events, mealMs, nowMs, alarmMinutes, siteUrl }) {
  // one calendar file, one event per recipe, the earliest start first
  const sorted = events.map((e, n) => ({ e, n })).sort((a, b) => b.e.totalMinutes - a.e.totalMinutes || a.n - b.n).map((x) => x.e);
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//" + UID_DOMAIN + "//Recipes 1//EN", "CALSCALE:GREGORIAN"];
  for (const e of sorted) lines.push(...eventLines(e, { mealMs, nowMs, alarmMinutes, siteUrl }));
  lines.push("END:VCALENDAR");
  return lines.flatMap(foldLine).join("\r\n") + "\r\n";
}

export function buildIcs({ id, title, totalMinutes, mealMs, nowMs, alarmMinutes, siteUrl }) {
  return buildPlanIcs({ events: [{ id, title, totalMinutes }], mealMs, nowMs, alarmMinutes, siteUrl });
}

export function icsFileName(title) {
  return ("Cook " + title).replace(/[^A-Za-z0-9 -]/g, "").replace(/\s+/g, " ").trim().slice(0, 60) + ".ics";
}

export function planFileName(titles, day) {
  // one recipe keeps its own name; several are "Meal plan 2026-11-29.ics"
  if (titles.length === 1) return icsFileName(titles[0]);
  return ("Meal plan " + day).replace(/[^A-Za-z0-9 -]/g, "").replace(/\s+/g, " ").trim() + ".ics";
}

// Which "keep it on your home screen" note the home page shows, if any. Only on a touch screen (a phone or a
// tablet), never once the site is open from its icon, and never after "Not now" on this device. "install": the
// browser offers its own Install (Chrome, Edge and Samsung Internet on Android); "ios": an iPhone or iPad, where
// it is Share, then Add to Home Screen; "menu": another browser on an Android phone or tablet (Firefox, an app's
// own browser), where it is in the browser's menu. A computer's touch screen with no Install offer (Firefox on a
// Windows tablet) gets no note: its browser has no such step to point to.
export function homeScreenHint({ standalone, touch, ios, android, canInstall, dismissed }) {
  if (standalone || dismissed || !touch) return null;
  if (canInstall) return "install";
  if (ios) return "ios";
  return android ? "menu" : null;
}
