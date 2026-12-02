// Admin, for now: a switch kept on this device that puts "Edit on GitHub" on every cookbook recipe. Signing in to
// GitHub as the repository's owner is what lets a change through, so the switch holds no secret and anyone who
// finds it can only see the links. A pushed recipe file shows on the site once tools/build.py has run (README).
// Join point: when Firebase sign-in comes, this page becomes Google sign-in for cody@pantsonmyhead.com, and the
// switch is replaced by that account's sign-in (state.admin() is the one place the pages ask).
import { h, put, statusLine } from "../dom.js";
import * as state from "../state.js";
import { SITE_TITLE } from "./home.js";

export const REPO = "https://github.com/codycharlesmcdonald/recipes";
export function sourceEditHref(r) { return r && r.own !== true ? REPO + "/edit/main/recipes/" + r.id + ".json" : ""; }

export function admin(app) {
  document.title = "Admin | " + SITE_TITLE;
  const status = statusLine();
  const box = h("input", { type: "checkbox", role: "switch", id: "admin-on", checked: state.admin() });
  box.addEventListener("change", () => {
    const res = state.setAdmin(box.checked);
    status.textContent = res === "full" ? "Not changed. The browser would not save it."
      : box.checked ? "Admin links are on for this device." : "Admin links are off.";
  });
  app.className = "admin";
  put(app, h("h1", {}, "Admin"),
    h("p", { class: "lede" }, "Turn this on to see \"Edit on GitHub\" on every cookbook recipe. GitHub asks you to sign in before a change is saved."),
    h("div", { class: "keep-on" }, h("label", { class: "switch", for: "admin-on" }, box, h("span", {}, "Admin links on this device"))),
    status,
    h("p", {}, h("a", { href: REPO + "/tree/main/recipes", target: "_blank", rel: "noopener" }, "All the recipe files on GitHub")),
    h("p", { class: "quiet small" }, "A change saved on GitHub shows here after the site is rebuilt."));
}
