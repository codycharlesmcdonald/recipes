// Save, Share and the note on this page: the same as on the rest of the site (js/lists.js, js/daynote.js). Everything else
// here is plain HTML and needs no script.
import { dayNote } from "../js/daynote.js";
import { MEALS } from "../js/lib.js";
import { shareButton, starButton } from "../js/lists.js";

const meal = MEALS.find((m) => m.day === "2026-12-25");
const show = () => document.getElementById("keep").replaceChildren(starButton(meal), ...shareButton(meal.title, "", { withText: false }));
show();
document.getElementById("note").replaceChildren(dayNote(meal.day));
// brought back as it was left, by the Back button: the star may have been changed on Saved since
window.addEventListener("pageshow", (e) => { if (e.persisted) show(); });
