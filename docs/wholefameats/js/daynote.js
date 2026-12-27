// A note on a day: a few words about it, on its page (Cody, Dec 27, 2026). What is written here is kept on this device.
// A note everyone sees is in day-notes.json, and what this device holds for the day goes before it.
import { h, lineIcon, put, statusLine } from "./dom.js";
import * as state from "./state.js";

const PENCIL = "M4 20l1-4.4L16.4 4.2a1.7 1.7 0 0 1 2.4 0l1 1a1.7 1.7 0 0 1 0 2.4L8.4 19 4 20zM14.6 6l3.4 3.4";

export function dayNote(day, published = "") {
  const host = h("section", { class: "day-note", "aria-label": "Note" }), status = statusLine();

  const show = (said = "", focus = false) => {
    const words = state.dayNote(day, published);
    const open = h("button", { type: "button", class: "note-open", onclick: edit }, lineIcon(PENCIL), words ? "Edit note" : "Add a note");
    put(host, words ? h("p", { class: "note-words" }, words) : null, open, status);
    status.textContent = said;
    if (focus) open.focus();
  };

  function edit() {
    const box = h("textarea", { id: "day-note", rows: "4", maxlength: String(state.MAX_NOTE), placeholder: "What it was for, who was there" });
    box.value = state.dayNote(day, published);
    put(host, h("form", { novalidate: true, onsubmit: (ev) => {
      ev.preventDefault();
      const res = state.setDayNote(day, box.value, published);
      if (res === "full") { status.textContent = "Not saved. The browser has no room left to save it."; return; }
      show(res === "visit" ? state.NOT_KEPT : box.value.trim() ? "Saved on this device." : "Note removed.", true);
    } },
      h("label", { for: "day-note" }, "Note"), box,
      h("div", { class: "row" }, h("button", { type: "submit", class: "primary" }, "Save"), h("button", { type: "button", onclick: () => show("", true) }, "Cancel"))), status);
    status.textContent = "";
    box.focus();
  }

  show();
  return host;
}
