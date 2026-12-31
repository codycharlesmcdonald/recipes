// A recipe: ticking ingredients, numbered steps to check off, and the things to do with it. One of his own recipes also
// has its recipe file to copy or download, and can be deleted from the device.
import { h, put, statusLine, ask, copyWithFallback, download, takeWord } from "../dom.js";
import { chapterOf, ingredientText, countText, pdfHref, photosOf, scanHrefs } from "../lib.js";
import { art, drawingOf, toneOf, wear } from "../art.js";
import { addFromRecipe, realIngredients } from "../shopping-list.js";
import { addToPlan } from "../plan.js";
import { recipeFileText, recipeFileName } from "../recipe-format.js";
import { recipeHead, recipeColumns } from "../recipe-view.js";
import { backLink, wayBack } from "../back.js";
import { SAVED_NOT_SENT, isOwnId, plainId, twinOf, sameWords, recipeFileOf } from "../own.js";
import { photo, handPage, starButton, shareButton } from "../lists.js";
import * as state from "../state.js";
import { SITE_TITLE } from "./home.js";
import { notePanel } from "../notecard.js";
import { suggestPanel } from "../suggest.js";
import { sourceEditHref } from "./admin.js";

function ownLines(r, data, onDelete) {
  // What is said under the heading about his own recipes: on one of them, that it is his and where it is
  // kept, and how it stands beside the cookbook; on a cookbook recipe, that he has a version of his own.
  const link = (x) => h("a", { href: "#/r/" + x.id }, x.title);
  if (r.own !== true) {
    const mine = data.recipes.filter((x) => x.own === true && (x.base || plainId(x.id)) === r.id);
    return mine.length ? h("p", { class: "own-line" }, "You have your own version of this on this device: ",
      mine.map((x, n) => [n ? ", " : "", link(x)]), ".") : null;
  }
  const lines = [h("p", { class: "own-line" }, state.keeping()
    ? "This recipe is yours, not part of the cookbook. It is kept on this device, and a browser can clear what a site keeps, so the recipe file is the copy that lasts."
    : "This recipe is yours, not part of the cookbook. " + state.NOT_KEPT + " Download its recipe file to keep it.")];
  const twin = twinOf(r, data.book);
  if (twin && sameWords(r, twin)) {
    // the cookbook took the same recipe in later: his copy has nothing the cookbook does not. Its question
    // is asked right under this line, where the button is.
    const here = h("div", { class: "own-ask" });
    lines.push(h("p", { class: "own-line with-action" },
      h("span", {}, "The cookbook has this recipe now, word for word. You can delete your copy."),
      h("button", { type: "button", class: "linklike", onclick: (e) => onDelete(e.currentTarget, here) }, "Delete your copy")), here);
  } else if (twin) {
    lines.push(h("p", { class: "own-line" }, r.base ? ["It is your version of ", link(twin), ", which is in the cookbook."] : ["The cookbook has its own ", link(twin), "."]));
  }
  return lines;
}

function sharedLines(r) {
  // who sent a recipe shared with the fam and, until Cody puts it live, that it is not in the cookbook
  return [r.from ? h("p", { class: "own-line" }, "Shared by " + r.from + ".") : null,
    r.waiting ? h("p", { class: "own-line" }, "Waiting for Cody's okay. It isn't in the cookbook yet, so you only get here with its link.") : null];
}

function shoppingPicker(r, close) {
  // Shown in the ingredients column, in place of the ingredient list: the same lines, each with a tick that
  // means "add this one".
  const items = realIngredients(r);
  const boxes = items.map(() => h("input", { type: "checkbox", checked: true }));
  const status = statusLine();
  const add = h("button", { type: "button", class: "primary" }, "");
  const picked = () => items.filter((_, n) => boxes[n].checked);
  const count = () => { const n = picked().length; add.textContent = "Add " + n + " to the shopping list"; add.disabled = n === 0; };
  boxes.forEach((b) => b.addEventListener("change", count));
  add.addEventListener("click", () => {
    const res = addFromRecipe(state.shopping(), r, picked());
    state.setShopping(res.list);
    status.replaceChildren(
      res.added ? "Added " + res.added + ". " : "",
      res.already ? countText(res.already, "was", "were") + " already on the list. " : "",
      h("a", { href: "#/shopping" }, "See the shopping list"));
  });
  count();
  return h("section", { class: "panel", "aria-label": "Add to shopping list", tabindex: "-1" },
    h("h2", {}, "Add to shopping list"),
    h("p", { class: "quiet small" }, "Untick what you already have."),
    h("ul", { class: "ing" }, items.map((i, n) => h("li", {}, h("label", { class: "ing-line" }, boxes[n], h("span", {}, ingredientText(i)))))),
    h("div", { class: "row" }, add, h("button", { type: "button", onclick: close }, "Close")), status);
}

function wakeSwitch() {
  // Shown only where the browser can keep the screen on, beside the Steps heading, because that is what it is
  // for. The lock is asked for inside the tap, asked for again when the page comes back into view, and let go
  // when switched off or on leaving the page.
  if (!("wakeLock" in navigator)) return { el: null, stop() {} };
  let lock = null;
  const status = h("span", { class: "switch-note small warn", role: "status" });
  const box = h("input", { type: "checkbox", role: "switch", id: "keep-on" });
  const letGo = () => { const was = lock; lock = null; if (was) was.release().catch(() => {}); };
  const get = async () => {
    try {
      const got = await navigator.wakeLock.request("screen");
      if (!box.checked) { got.release().catch(() => {}); return; }
      lock = got;
    } catch {
      box.checked = false;
      status.textContent = "This device would not keep the screen on. A battery saver setting can block it.";
    }
  };
  box.addEventListener("change", () => { status.textContent = ""; if (box.checked) get(); else letGo(); });
  const seen = () => { if (document.visibilityState === "visible" && box.checked && (!lock || lock.released)) get(); };
  document.addEventListener("visibilitychange", seen);
  return {
    el: h("div", { class: "keep-on" }, h("label", { class: "switch", for: "keep-on" }, box, h("span", {}, "Keep screen on")), status),
    stop() { document.removeEventListener("visibilitychange", seen); box.checked = false; letGo(); },
  };
}

// What stands beside the words in a computer window: the notebook page first, then a photograph and a page by turns, for as
// far down as the words go. What is over goes across under them, and one page alone never does: it would fill the screen.
function besideWords(r, hands, shots) {
  const all = [hands[0], shots[0], hands[1], ...shots.slice(1), ...hands.slice(2)].filter(Boolean);
  const uses = r.uses || [], items = r.ingredients.flatMap((g) => g.items), lines = (words, wide) => Math.ceil(words.length / wide) || 1;
  const words = r.steps.flatMap((g) => g.items).reduce((sum, s, n) => {
    const taken = (uses[n] || []).reduce((m, i) => m + 10 + 25 * lines(ingredientText(items[i]), 20), 0);
    return sum + 26 + Math.max(taken, 42 + 26 * lines(s, 42));
  }, 200);
  const tall = (x) => 40 + (hands.includes(x) ? 776 * x.end : 560);
  let n = 0, down = 0;
  while (n < all.length && (n === 0 || down + tall(all[n]) * 0.6 < words)) { down += tall(all[n]); n += 1; }
  if (all.length - n === 1 && hands.includes(all[n])) n += 1;
  return [all.slice(0, n), all.slice(n)];
}

export function recipe(app, data, route) {
  const r = route.shown || data.recipes.find((x) => x.id === route.arg); // shown: one that waits, from js/pages/shared.js
  if (!r) {
    document.title = SITE_TITLE;
    app.className = "";
    if (isOwnId(route.arg)) {
      // an address of someone's own recipe: it was never on the site for everyone, so say where it lives, that
      // it may have been deleted (or cleared by the browser) here, and where on Draft a recipe file is loaded
      app.replaceChildren(h("h1", {}, "Not on this device"),
        h("p", {}, "That recipe is not on this device. It may have been deleted, or added on another device: a recipe someone adds is kept only on the device it was added on. If you have its recipe file, load it under Your recipes, at the foot of the Draft page."),
        h("p", {}, h("a", { href: "#/draft" }, "Go to Draft")), h("p", {}, h("a", { href: "#/browse" }, "Browse the recipes")));
      return null;
    }
    app.replaceChildren(h("h1", {}, "Not here"), h("p", {}, "That recipe is not here."), h("p", {}, h("a", { href: "#/browse" }, "Browse the recipes")));
    return null;
  }
  document.title = r.title + " | " + SITE_TITLE;

  const tone = toneOf(drawingOf(r));
  const way = wayBack(route.from, r, data.made);
  const wake = wakeSwitch();
  const cols = recipeColumns(r, { besideSteps: wake.el });
  const left = cols.querySelector(".left");
  const list = left.querySelector(".ingredients");
  const fold = left.querySelector(".everything"); // the cookbook layout: the whole list is folded away above the steps

  // over the steps: the whole list and the way onto the shopping list, side by side. The picker opens in their place, so
  // there is one list of ingredients on the page at a time.
  let picker = null;
  const need = h("div", { class: "need" });
  const shop = h("button", { type: "button", class: "to-shop", "aria-expanded": "false", onclick: () => {
    const open = !picker;
    shop.setAttribute("aria-expanded", String(open));
    if (picker) { picker.remove(); picker = null; }
    else { picker = shoppingPicker(r, () => { shop.click(); shop.focus(); }); left.append(picker); }
    need.hidden = open;
    list.hidden = open || Boolean(fold && fold.querySelector("[aria-expanded=false]"));
    if (open) { picker.scrollIntoView({ block: "nearest" }); picker.focus({ preventScroll: true }); } // the button pressed has gone
  } }, "Add to shopping list");
  need.append(fold || list.querySelector("h2"), shop);
  left.prepend(need);
  if (!fold && !photosOf(r).length && !scanHrefs(r).length) left.classList.add("sticky"); // with no pictures it has a column to itself
  const planIt = h("button", { type: "button", onclick: () => {
    state.setPlan(addToPlan(state.plan(), r.id));
    location.hash = "#/prep";
  } }, "Plan a meal");
  // A copy is only kept as a draft once something in it is changed; a copy he already changed is carried on with.
  // His own recipe is changed the same way, and saving the draft puts the change into it.
  const edit = h("button", { type: "button", class: "linklike", onclick: () => {
    const mine = state.drafts().find((d) => d.origin && d.origin.id === r.id && !d.separate);
    location.hash = mine ? "#/draft/" + mine.id : "#/draft?copy=" + r.id;
  } }, r.own === true ? "Edit" : "Edit a copy as a draft");
  const pdf = pdfHref(r);

  // the note card and a suggestion open under the things to do with the recipe, one at a time
  const extra = h("div", { class: "recipe-extra" });
  let opened = null; // [button, panel]
  const toggle = (btn, make) => {
    const same = opened && opened[0] === btn;
    if (opened) { opened[0].setAttribute("aria-expanded", "false"); opened[1].remove(); opened = null; }
    if (same) return;
    const panel = make(() => { toggle(btn, make); btn.focus(); });
    btn.setAttribute("aria-expanded", "true");
    extra.append(panel);
    opened = [btn, panel];
    panel.scrollIntoView({ block: "nearest" });
  };
  const cardBtn = h("button", { type: "button", class: "linklike", "aria-expanded": "false" }, "Note card");
  cardBtn.addEventListener("click", () => toggle(cardBtn, (close) => notePanel(r, close)));
  const suggestBtn = h("button", { type: "button", class: "linklike", "aria-expanded": "false" }, "Suggest a change");
  suggestBtn.addEventListener("click", () => toggle(suggestBtn, (close) => suggestPanel(r, close)));
  const github = state.admin() && !r.waiting ? sourceEditHref(r) : "";

  // his own recipe: its file, and Delete, answered in a line of their own right under the links that were pressed
  const status = statusLine();
  const copyHost = h("div", {});
  const askHost = h("div", {});
  const said = h("div", { class: "own-said" }, status, copyHost, askHost);
  const file = r.own === true ? recipeFileOf(r) : null;
  let asking = null; // where the question on show is, so only one is open at a time
  const askDelete = (from, where = askHost) => {
    copyHost.replaceChildren();
    if (asking && asking !== where) asking.replaceChildren();
    asking = where;
    ask(where, "Delete " + r.title + " from this device? It comes off Saved and out of the meal plan. Things from it on the shopping list stay. Without its recipe file it is gone for good.",
      "Yes, delete it", "Keep it", () => {
        // A browser that saves nothing held this delete for the visit only. A recipe the device itself held
        // comes back when the page is reloaded; one added on this visit was never kept, and stays gone.
        const onDevice = state.myRecipeOnDevice(r.id);
        const result = state.deleteMyRecipe(r.id);
        if (result === "full") { status.textContent = "Not deleted. The browser would not save the change. Reload the page and try again."; return; }
        if (result === "newer") { status.textContent = "Not deleted. A newer version of this site has been used in this browser. Reload the page and try again."; return; }
        wake.stop();
        document.title = "Deleted | " + SITE_TITLE;
        app.className = "";
        app.replaceChildren(h("h1", {}, "Deleted"),
          h("p", { role: "status" }, result === "kept" ? "Deleted " + r.title + " from this device."
            : onDevice ? "Deleted " + r.title + " for this visit. " + state.NOT_KEPT : "Deleted " + r.title + "."),
          h("p", {}, h("a", { href: "#/browse" }, "Browse the recipes")));
        app.focus({ preventScroll: true });
      }, () => { if (from.isConnected) from.focus(); });
  };
  const ownActions = file ? [
    edit,
    h("button", { type: "button", class: "linklike", onclick: () => {
      copyHost.replaceChildren();
      download(recipeFileName(file), recipeFileText(file), "application/json");
      status.textContent = "Downloaded " + recipeFileName(file) + ". Look in Downloads.";
    } }, "Download recipe file"),
    h("button", { type: "button", class: "linklike", onclick: () => {
      copyWithFallback(recipeFileText(file), status, copyHost, "Copied the recipe file, " + recipeFileName(file) + ".");
    } }, "Copy recipe file"),
    h("button", { type: "button", class: "linklike", onclick: (e) => askDelete(e.currentTarget) }, "Delete"),
  ] : [edit];

  // one of his own recipes is on this device alone: its link would open nothing for anyone else, its recipe file does
  // A shared recipe that waits is in no list, so what would put it in one on this device (Save, Plan a meal, We cooked
  // this, a draft) is left off its page, and so is Share: Cody has not said yes to it.
  const waiting = r.waiting === true;
  const [share, shareSaid] = file || waiting ? [null, null] : shareButton(r.title, "r/" + r.id + "/");

  const arrived = statusLine();
  arrived.textContent = takeWord() || ""; // left by Draft
  // just shared: the file that gets it to Cody is one press away, right under the words that say so
  const sendIt = file && arrived.textContent === SAVED_NOT_SENT ? h("div", { class: "send-it" }) : null;
  if (sendIt) {
    const done = statusLine(), box = h("div", {});
    sendIt.append(h("button", { type: "button", onclick: () => {
      copyWithFallback(recipeFileText(file), done, box, "Copied. Now paste it in a text to Cody.");
    } }, "Copy recipe file"), done, box);
  }

  // Version A, which Cody picked on Dec 27, 2026: in a computer window the words are on the left and the pictures on the
  // right, two even columns from the title down. On a phone it is one column: the title and the best photograph on the
  // recipe's color, the steps, the handwritten page, the other photographs, and last what else there is to do.
  const shots = photosOf(r), lead = shots[0], scans = scanHrefs(r);
  const hands = scans.map((src, i) => {
    const alt = "The handwritten recipe for " + r.title + (scans.length > 1 ? ", page " + (i + 1) + " of " + scans.length : "");
    const img = handPage(src, alt, data), box = h("div", { class: "hand", "data-tone": tone }, img);
    // no signal and never seen before: the page is left out, and so is its color
    img.addEventListener("error", () => box.remove());
    box.end = img.end;
    return box;
  });
  const [side, more] = besideWords(r, hands, shots.slice(1).map((p) => h("div", { class: "shot" }, photo(p))));
  app.className = "recipe" + (lead ? "" : scans.length ? " no-lead" : " no-pictures");
  wear(tone);
  put(app,
    h("header", { class: "recipe-head bleed", "data-tone": tone }, backLink(way), recipeHead(r), sharedLines(r), ownLines(r, data, askDelete), file ? h("div", { class: "own-word" }, arrived, sendIt) : null,
      waiting ? null : h("div", { class: "actions" }, h("div", { class: "row main" }, starButton(r, { withText: true }), share, planIt)), shareSaid),
    h("div", { class: "recipe-art" }, art(drawingOf(r))),
    lead ? h("div", { class: "recipe-lead" }, photo(lead, false)) : null,
    h("div", { class: "recipe-words" }, cols, h("p", { class: "back-foot" }, backLink(way))), // reached again after the last step
    side.length ? h("div", { class: "recipe-side" }, h("div", { class: "sticky" }, side)) : null,
    more.length ? h("div", { class: "recipe-more of-" + Math.min(more.length, 4) }, more) : null,
    h("div", { class: "recipe-end" },
      h("div", { class: "actions" }, h("div", { class: "row minor" },
        h("button", { type: "button", class: "linklike", onclick: () => window.print() }, "Print"),
        pdf ? h("a", { href: pdf, target: "_blank", rel: "noopener" }, "Tablet PDF") : null,
        cardBtn,
        waiting ? null : h("a", { href: "#/cookin?dish=" + r.id }, "We cooked this"),
        suggestBtn,
        github ? h("a", { href: github, target: "_blank", rel: "noopener" }, "Edit on GitHub") : null,
        waiting ? null : ownActions)),
      file ? said : null, extra));
  return () => wake.stop();
}
