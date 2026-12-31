// A recipe someone shared that Cody has not put live yet, for whoever has its link. This page alone reads
// data/shared/, which is what keeps such a recipe out of every list. See js/fam.js.
import { h, put, watchSticky } from "../dom.js";
import { readShared, sharedFile } from "../fam.js";
import { recipe } from "./recipe.js";
import { stepAside } from "../back.js";
import { SITE_TITLE } from "./home.js";

export function shared(app, data, route) {
  const id = route.arg;
  // live since the link was sent: the cookbook has it, at the same id
  if (data.book.some((r) => r.id === id)) { stepAside(); location.replace("#/r/" + id); return null; }

  let gone = false, leave = null, unstick = null;
  const say = (heading, ...lines) => { document.title = heading + " | " + SITE_TITLE; app.className = ""; put(app, h("h1", {}, heading), lines); };
  const missing = () => say("Not up yet",
    h("p", {}, "A recipe someone just shared takes a few minutes to show here. If it has been longer than that, it was taken down."),
    h("p", {}, h("button", { type: "button", onclick: get }, "Try again")),
    h("p", {}, h("a", { href: "#/browse" }, "Browse the recipes")));
  async function get() {
    say("Shared with fam", h("p", { class: "quiet waiting", role: "status" }, "Loading the recipe."));
    let r = null;
    try {
      const res = await fetch(sharedFile(id), { cache: "no-cache" });
      if (res.ok) r = readShared(await res.text(), id);
    } catch { /* no signal, or not up */ }
    if (gone) return;
    if (!r) { missing(); return; }
    leave = recipe(app, data, { ...route, shown: r });
    unstick = watchSticky(app);
  }
  get();
  return () => { gone = true; if (leave) leave(); if (unstick) unstick(); };
}
