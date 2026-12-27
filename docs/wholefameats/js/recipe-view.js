// How a recipe is drawn. The recipe page and the Draft preview both use this, so a draft looks like its page will.
// In the preview (preview: true) the same things are drawn one heading level down, because the Draft page has its
// own top heading, and the tick boxes are pictures of boxes, not controls, so Tab does not stop on them. A step's
// number is its checkbox: tap it and the step is crossed off, and the number stays (Cody, Dec 26, 2026).
// The cookbook layout, after the page Cody sent (Dec 26, 2026): what a step takes in stands to its left. An ingredient
// has its amount where it first goes in, and its name alone where more of it does. The whole list is one tap away, for
// the shop, and is on the paper. A recipe with nothing in uses.json, and anyone's own, keeps the list and the steps.
import { h } from "./dom.js";
import { timeFacts, daysLabel, productHref, alsoText, usesOf, SITE_TITLE } from "./lib.js";

export function daysMark(r) {
  // The tag on a recipe that needs more than one day ("2-day recipe"), drawn the same way wherever a recipe's
  // time is shown: a quiet outlined word beside the time. Nothing (null) for a same-day recipe.
  const label = daysLabel(r);
  return label ? h("span", { class: "days" }, label) : null;
}

export function ownMark(r) {
  // The mark on one of his own recipes, wherever its title is listed and on its page: drawn like the days tag,
  // in the accent colour, so it reads as a label and not as a link. Nothing (null) for a cookbook recipe.
  return r && r.own === true ? h("span", { class: "yours" }, "Yours") : null;
}

// place: the name of what the recipe leads back to, on the line above. The chapter is left out when it says the same.
export function recipeHead(r, { preview = false, place = "" } = {}) {
  const facts = timeFacts(r);
  const meta = [];
  if (r.yield) meta.push(/^(serves|makes)/i.test(r.yield) ? r.yield : "Serves " + r.yield);
  if (r.source) meta.push("Credit: " + r.source);
  const stopped = (m) => m + (/[.!?]$/.test(m) ? "" : ".");
  const sentence = (m) => h("span", {}, stopped(m) + " ");
  const marks = [daysMark(r), ownMark(r)].filter(Boolean);
  // The space on each side of a tag is a little wider than a word space (class "tag-gap"), so the outlined
  // tag is not jammed between two sentences. It is still a plain space: at the start or the end of a line it
  // takes no room, so a tag that wraps starts on the left edge like any other line.
  const gap = () => h("span", { class: "tag-gap" }, " ");
  return [
    preview
      ? (r.section ? h("p", { class: "kicker" }, r.section) : null)
      : (r.section && r.section !== place ? h("p", { class: "kicker" }, h("a", { href: "#/browse?chapter=" + encodeURIComponent(r.section) }, r.section)) : null),
    // on paper, where the top row is not printed
    preview ? null : h("p", { class: "print-only book-line" }, (r.own === true ? "Your own recipe" : SITE_TITLE) + (r.section ? ", " + r.section : "")),
    h(preview ? "h2" : "h1", { class: "t1 recipe-title" }, r.title || "Untitled recipe"),
    r.headnote ? h("p", { class: "headnote" }, r.headnote) : null,
    // the tags sit right after the time; each full stop is for someone hearing the line read out, and is not drawn
    h("p", { class: "meta" },
      marks.length ? [h("span", {}, stopped(facts.ready)), marks.map((m) => [gap(), m, h("span", { class: "offscreen" }, ".")]), gap()] : sentence(facts.ready),
      meta.map(sentence)),
  ];
}

function amount(i) {
  return [i.qty, i.unit].filter(Boolean).join(" ");
}

export function recipeColumns(r, { preview = false, besideSteps = null, shotOf = () => null } = {}) {
  const head = preview ? "h3" : "h2", group = preview ? "h4" : "h3";
  const line = (i) => h("span", {}, amount(i) ? h("span", { class: "q" }, amount(i) + " ") : null, i.also ? alsoText(i) + " " : null,
    productHref(i) && !preview ? h("a", { href: productHref(i), target: "_blank", rel: "noopener" }, i.name) : i.name,
    i.note ? h("span", { class: "n" }, ", " + i.note) : null);
  const uses = preview ? null : usesOf(r), all = r.ingredients.flatMap((g) => g.items), seen = new Set();
  const taken = (list) => h("ul", { class: "uses" }, list.map((n) => {
    const i = all[n], again = seen.has(n);
    seen.add(n);
    return h("li", {}, again || i.aside ? i.name : line({ ...i, also: (i.also || "").replace(" ", "\u00a0"), note: (i.note || "").replace(/(\d) (g|ml)\b/g, "$1\u00a0$2") }));
  }));
  const ingredients = h("section", { class: "ingredients", hidden: uses ? "" : null }, h(head, { class: uses ? "t2 print-only" : "t2" }, "Ingredients"),
    r.ingredients.length ? null : h("p", { class: "quiet" }, "No ingredients yet."),
    r.ingredients.map((g) => [
      g.section ? h(group, { class: "t3" }, g.section) : null,
      h("ul", { class: "ing" }, g.items.map((i) => (i.aside
        ? h("li", { class: "aside" }, i.name)
        : h("li", {}, preview
          ? h("span", { class: "ing-line" }, h("span", { class: "box", "aria-hidden": "true" }), line(i))
          : h("label", { class: "ing-line" }, h("input", { type: "checkbox" }), line(i)))))),
    ]));

  const stepsHead = h(head, { class: "t2" }, "Steps");
  const steps = h("section", { class: "method" },
    besideSteps ? h("div", { class: "steps-head" }, stepsHead, besideSteps) : stepsHead,
    r.steps.length ? null : h("p", { class: "quiet" }, "No steps yet."),
    r.steps.map((g, k) => [
      g.section ? h(group, { class: "t3" }, g.section) : null,
      h("ol", { class: "steps" }, g.items.map((s, n) => {
        const at = r.steps.slice(0, k).reduce((m, x) => m + x.items.length, n); // counted from 0 through every group
        return h("li", {}, uses ? taken(uses[at]) : null, preview ? s
          : [h("label", { class: "step-line" }, h("span", {}, s), h("input", { type: "checkbox" })), shotOf(at)]);
      })),
    ]),
    r.notes && r.notes.length ? [h(head, { class: "t2" }, "Tips"), h("ul", { class: "tips" }, r.notes.map((n) => h("li", {}, n)))] : null);

  if (uses) {
    const fold = h("button", { type: "button", "aria-expanded": "false", onclick: () => {
      ingredients.hidden = !ingredients.hidden;
      fold.setAttribute("aria-expanded", String(!ingredients.hidden));
    } }, "Everything you need");
    return h("div", { class: "beside" }, h("div", { class: "left" }, h(head, { class: "everything" }, fold), ingredients), h("div", { class: "right" }, steps));
  }
  return h("div", { class: "cols" }, h("div", { class: "left" }, ingredients), h("div", { class: "right" }, steps));
}
