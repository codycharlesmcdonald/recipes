// The running shopping list as plain data. Pure: every function takes a list and returns a new one.
// An item is { key, recipeId, recipeTitle, name, qty, unit, got }. recipeId is "" for something he typed in.
import { fold, nameKey, amountText, addedUp, mergedLines } from "./lib.js";

// the heading over the things he typed in himself ("your own" is what the site calls the recipes he adds)
export const OWN_TITLE = "Not from a recipe";
// the heading over the things more than one place asks for, each on one line with its amounts added up
export const SHARED_TITLE = "Combined";

function keyOf(recipeId, i) {
  return (recipeId || "own") + "|" + nameKey(i.name) + "|" + fold(amountText(i));
}

export function cleanList(list) {
  // what was read from the device, with anything that is not a shopping item left out and every field the right kind
  const text = (v) => (typeof v === "string" ? v : "");
  const seen = new Set(), out = [];
  for (const x of Array.isArray(list) ? list : []) {
    if (!x || typeof x.key !== "string" || typeof x.name !== "string" || !x.name.trim() || seen.has(x.key)) continue;
    seen.add(x.key);
    out.push({ key: x.key, recipeId: text(x.recipeId), recipeTitle: text(x.recipeTitle), name: x.name, qty: text(x.qty), unit: text(x.unit), got: x.got === true });
  }
  return out;
}

export function realIngredients(recipe) {
  // what the picker offers: every ingredient that is a thing to buy; joke lines are never offered
  return recipe.ingredients.flatMap((g) => g.items).filter((i) => !i.aside);
}

function add(list, recipeId, recipeTitle, items) {
  const out = list.map((x) => ({ ...x })), asked = new Map();
  let added = 0, already = 0;
  for (const i of items) {
    // a recipe can ask for the same amount of the same thing twice (Coq au Vin's butter): the second is its own item
    const one = keyOf(recipeId, i), nth = (asked.get(one) || 0) + 1, key = nth > 1 ? one + "|" + nth : one;
    asked.set(one, nth);
    const there = out.find((x) => x.key === key);
    if (there) { there.got = false; already += 1; continue; } // asked for again, so it is back on the to-get side
    out.push({ key, recipeId, recipeTitle, name: String(i.name).trim(), qty: i.qty || "", unit: i.unit || "", got: false });
    added += 1;
  }
  return { list: out, added, already };
}

export function addFromRecipe(list, recipe, items) {
  return add(list, recipe.id, recipe.title, items);
}

export function addOwn(list, text) {
  const name = String(text).replace(/\s+/g, " ").trim();
  if (!name) return { list, added: 0, already: 0 };
  return add(list, "", OWN_TITLE, [{ name, qty: "", unit: "" }]);
}

// keys is one key, or all the keys of a line that stands for several items
export function setGot(list, keys, got) {
  return list.map((x) => ([].concat(keys).includes(x.key) ? { ...x, got } : x));
}

export function removeItem(list, keys) {
  return list.filter((x) => ![].concat(keys).includes(x.key));
}

export function clearTicked(list) {
  return list.filter((x) => !x.got);
}

export function rows(list) {
  // the lines the page shows: { key, keys, name, amount, got, from }. The same thing asked for twice is one line,
  // and one tick; a thing already got stays apart from more of it added since, so what is left to get is plain.
  const out = [];
  for (const x of list) {
    const r = out.find((y) => y.got === x.got && nameKey(y.items[0].name) === nameKey(x.name));
    if (r) r.items.push(x); else out.push({ got: x.got, items: [x] });
  }
  return out.map(({ got, items }) => ({ key: items[0].key, keys: items.map((x) => x.key), name: items[0].name, amount: addedUp(items), got,
    from: items.filter((x, n) => items.findIndex((y) => y.recipeId === x.recipeId) === n).map((x) => ({ recipeId: x.recipeId, title: x.recipeId ? x.recipeTitle : "added by hand" })) }));
}

export function counts(list) {
  const all = rows(list), got = all.filter((x) => x.got).length;
  return { toGet: all.length - got, got };
}

export function groups(list) {
  // what more than one place asks for first, then by recipe in the order each first appeared, with his own items last
  const all = rows(list), shared = all.filter((r) => r.from.length > 1), out = [];
  for (const r of all.filter((x) => x.from.length === 1)) {
    const { recipeId, title } = r.from[0];
    let g = out.find((y) => y.recipeId === recipeId);
    if (!g) { g = { recipeId, title: recipeId ? title : OWN_TITLE, items: [] }; out.push(g); }
    g.items.push(r);
  }
  return (shared.length ? [{ recipeId: "", title: SHARED_TITLE, items: shared }] : [])
    .concat(out.filter((g) => g.recipeId), out.filter((g) => !g.recipeId));
}

export function copyLines(list) {
  // what Copy list copies, one line each: the things not yet ticked, the same thing from two recipes once, added up
  return mergedLines(list.filter((x) => !x.got));
}
