/* Credit guide: draws Learn, Protect and Fix errors, and the explanations on the other pages, from guide.js and
   official.js. Every word goes on the page as text. A link is drawn as a link only when official.js lists it
   and its host is allowed; it opens in a new tab and tells the other site nothing about this one.

   The dispute letter lives here too. The name, the address and the two paragraphs a person types are held
   only while the page is open: they are never put in storage and never in a backup. */
(function () {
  "use strict";

  const C = window.Credit.core;
  const D = window.Credit.draw;
  const el = D.el;

  const PAGES = ["learn", "protect", "fix"];
  const JOB_WORDS = { freeze: "freeze page", fraudAlert: "fraud alert page", dispute: "dispute page" };
  const LETTER_MAX = { name: 80, address: 300, text: 2000 };

  const guide = () => (C.isObj(window.CreditGuide) ? window.CreditGuide : {});
  const pageOf = id => (C.isObj(guide().pages) && C.isObj(guide().pages[id]) ? guide().pages[id] : null);
  const text = v => (typeof v === "string" ? v : "");
  const filled = v => typeof v === "string" && v.trim() !== "";

  // ---------- links ----------

  // A link out, by its address and words. An address that is not https on an allowed host is drawn as plain
  // words, so nothing on the page can lead anywhere but the official sites.
  function linkTo(url, label) {
    const href = C.safeUrl(url);
    if (!href) return el("span", { class: "nolink" }, label);
    const a = el("a", { href, target: "_blank", rel: "noopener noreferrer", class: "out" }, label);
    a.appendChild(D.icon("out"));
    a.appendChild(el("span", { class: "sr" }, " (opens in a new tab)"));
    return a;
  }

  // A link out by its id in official.js. Null when the id is not there.
  function link(id) {
    const links = C.official().links;
    const entry = C.isObj(links) && typeof id === "string" && Object.prototype.hasOwnProperty.call(links, id) ? links[id] : null;
    if (!C.isObj(entry) || !text(entry.label)) return null;
    return linkTo(entry.url, entry.label);
  }

  // "Source: " and the links, with commas between.
  function sourceLine(ids, lead) {
    const made = (Array.isArray(ids) ? ids : []).map(link).filter(Boolean);
    if (!made.length) return null;
    const p = el("p", { class: "source" }, (text(lead) || "Source") + ": ");
    made.forEach((a, i) => {
      if (i) p.appendChild(document.createTextNode(", "));
      p.appendChild(a);
    });
    return p;
  }

  // ---------- blocks ----------

  function listBlock(b) {
    const items = Array.isArray(b.items) ? b.items : [];
    const list = el(b.ordered === true ? "ol" : "ul", { class: "g-list" });
    for (const it of items) {
      if (typeof it === "string") list.appendChild(el("li", null, it));
      else if (C.isObj(it) && text(it.term)) list.appendChild(el("li", { class: "termed" }, el("strong", null, it.term), el("span", null, text(it.text))));
    }
    return list.children.length ? list : null;
  }

  function qaBlock(b) {
    if (!text(b.q)) return null;
    const body = el("div", { class: "qa-body" });
    for (const para of Array.isArray(b.a) ? b.a : []) if (text(para)) body.appendChild(el("p", null, para));
    const src = sourceLine(b.sources);
    if (src) body.appendChild(src);
    return el("details", { class: "qa" }, el("summary", null, b.q), body);
  }

  // Each bureau's page, phone and mailing address for one job.
  function contactsBlock(b) {
    if (!C.JOBS.includes(b.job)) return null;
    const box = el("div", { class: "contacts" });
    const bureaus = C.official().bureaus;
    for (const id of C.BUREAUS) {
      const job = C.isObj(bureaus) && C.isObj(bureaus[id]) && C.isObj(bureaus[id][b.job]) ? bureaus[id][b.job] : {};
      const name = C.bureauName(id);
      const one = el("div", { class: "contact" }, el("h4", null, name));
      const rows = el("dl", null);
      rows.append(el("dt", null, "Online"), el("dd", null, linkTo(job.url, name + " " + JOB_WORDS[b.job])));
      // A phone or a mailing address is in official.js only where the official pages agree on it. Where one is
      // left out, its row is left out too, and the bureau's own page is the way in.
      if (filled(job.phone)) rows.append(el("dt", null, "Phone"), el("dd", null, job.phone));
      const mail = (Array.isArray(job.mail) ? job.mail : []).filter(filled);
      if (mail.length) {
        const dd = el("dd", { class: "address" });
        for (const line of mail) dd.appendChild(el("span", null, line));
        rows.append(el("dt", null, "Mail"), dd);
      }
      one.appendChild(rows);
      box.appendChild(one);
    }
    return box;
  }

  // The maker's bands for one model, as a small table.
  function bandsBlock(b) {
    const m = C.model(b.model);
    if (!m) return null;
    const fig = el("figure", { class: "bands" });
    const maker = text(m.maker);
    fig.appendChild(el("figcaption", null, el("h4", null, m.name), el("p", { class: "note" }, maker ? "The bands " + maker + " gives its scores, from " + m.min + " to " + m.max + "." : "Scores run from " + m.min + " to " + m.max + ".")));
    const table = el("table", null);
    const head = table.createTHead().insertRow();
    for (const h of ["Band", "Scores"]) head.appendChild(el("th", { scope: "col" }, h));
    const body = table.createTBody();
    const raw = Array.isArray(m.bands) ? m.bands.filter(C.isObj) : [];
    for (const band of raw) {
      const row = body.insertRow();
      row.insertCell().textContent = text(band.name);
      row.insertCell().textContent = String(band.min) + " to " + String(band.max);
    }
    if (raw.length) fig.appendChild(table);
    const src = sourceLine(m.source ? [m.source] : []);
    if (src) fig.appendChild(src);
    return fig;
  }

  function block(b) {
    if (!C.isObj(b)) return null;
    if (b.kind === "p") return text(b.text) ? el("p", null, b.text) : null;
    if (b.kind === "list") return listBlock(b);
    if (b.kind === "qa") return qaBlock(b);
    if (b.kind === "source") return sourceLine(b.links, b.lead);
    if (b.kind === "contacts") return contactsBlock(b);
    if (b.kind === "bands") return bandsBlock(b);
    return null;
  }

  const validSection = s => C.isObj(s) && /^[a-z0-9-]+$/.test(text(s.id)) && text(s.title);

  function sectionEl(pageId, s, tag) {
    const box = el("div", { class: "g-sec", id: "g-" + pageId + "-" + s.id });
    box.appendChild(el(tag, null, s.title));
    for (const b of Array.isArray(s.blocks) ? s.blocks : []) {
      const made = block(b);
      if (made) box.appendChild(made);
    }
    return box;
  }

  // One section of a page's words, placed by the page itself (the free reports on Reports, and so on).
  function renderSection(host, pageId, sectionId) {
    host.textContent = "";
    const page = pageOf(pageId);
    const s = page && Array.isArray(page.sections) ? page.sections.find(x => validSection(x) && x.id === sectionId) : null;
    if (s) host.appendChild(sectionEl(pageId, s, "h3"));
  }

  // A whole guide page: the heading, a list of what is on the page, each section, and the plain line at the foot.
  function renderPage(host, pageId) {
    host.textContent = "";
    const page = pageOf(pageId);
    if (!page) return;
    const sections = (Array.isArray(page.sections) ? page.sections : []).filter(validSection);
    const head = el("div", { class: "g-head" }, el("h2", { id: pageId + "-h" }, text(page.title) || pageId));
    if (text(page.intro)) head.appendChild(el("p", { class: "lead" }, page.intro));
    host.appendChild(head);

    const toc = el("nav", { class: "g-toc", "aria-label": "On this page" }, el("p", { class: "g-toc-title" }, "On this page"));
    const list = el("ul", null);
    for (const s of sections) list.appendChild(el("li", null, el("a", { href: "#" + pageId + "/" + s.id }, s.title)));
    if (pageId === "fix") list.appendChild(el("li", null, el("a", { href: "#fix/letter" }, "Write a dispute letter")));
    toc.appendChild(list);
    host.appendChild(toc);

    const body = el("div", { class: "g-body" });
    for (const s of sections) body.appendChild(sectionEl(pageId, s, "h3"));
    if (pageId === "fix") body.appendChild(letterBuilder());
    if (text(guide().disclaimer)) body.appendChild(el("p", { class: "disclaimer note" }, guide().disclaimer));
    host.appendChild(body);
  }

  // ---------- the dispute letter ----------

  // What the person has typed, for as long as the page is open. Never saved anywhere.
  const typed = { bureau: C.BUREAUS[0], name: "", address: "", wrong: "", want: "" };
  let letterToast = null;       // set by app.js, so Copy can say it worked

  const RULE = "______________________________";
  const ADDRESS_BLANK = "Mailing address";

  // The chosen bureau's dispute entry in official.js, and whether it has a mailing address to print.
  function disputeTo() {
    const bureaus = C.official().bureaus;
    const to = C.isObj(bureaus) && C.isObj(bureaus[typed.bureau]) && C.isObj(bureaus[typed.bureau].dispute) ? bureaus[typed.bureau].dispute : {};
    return { url: to.url, mail: (Array.isArray(to.mail) ? to.mail : []).filter(filled) };
  }

  // The letter as a list of parts, used for both the sheet on screen and the plain text that Copy takes.
  function letterParts() {
    const L = C.isObj(guide().letter) ? guide().letter : {};
    const mail = disputeTo().mail;
    const name = typed.name.trim();
    const address = typed.address.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const parts = [];
    const add = (kind, lines) => parts.push({ kind, lines });
    add("block", [name || "Your name"].concat(address.length ? address : ["Your mailing address"]));
    add("block", [D.longDay(C.today())]);
    // official.js carries a mailing address only where the official pages agree on one. Without one the letter
    // leaves lines to write it on, and the note under the form points at the bureau's own page.
    // The bureau's name heads the address, unless the address's own first line is already just that name.
    const bureauName = C.bureauName(typed.bureau);
    if (mail.length) add("block", (mail[0].trim() === bureauName ? [] : [bureauName]).concat(mail));
    else add("to-blank", [C.bureauName(typed.bureau), ADDRESS_BLANK]);
    if (text(L.subject)) add("block", [L.subject]);
    const blanks = (Array.isArray(L.blanks) ? L.blanks : []).filter(text);
    if (blanks.length) add("blanks", blanks);
    if (text(L.greeting)) add("block", [L.greeting]);
    if (text(L.opening)) add("block", [L.opening]);
    add("typed", [text(L.wrongLabel) || "What is wrong:", typed.wrong.trim()]);
    add("typed", [text(L.wantLabel) || "What I am asking you to do:", typed.want.trim()]);
    if (text(L.closing)) add("block", [L.closing]);
    add("block", [text(L.signoff) || "Sincerely,", "", "", name || "Your name"]);
    return parts;
  }

  function letterText() {
    return letterParts().map(p => {
      if (p.kind === "blanks") return p.lines.map(l => l + ": " + RULE).join("\n");
      if (p.kind === "to-blank") return p.lines[0] + "\n" + p.lines[1] + ": " + RULE + "\n" + RULE;
      if (p.kind === "typed") return p.lines[0] + "\n" + (p.lines[1] || RULE);
      return p.lines.join("\n");
    }).join("\n\n") + "\n";
  }

  function drawLetter(sheet) {
    sheet.textContent = "";
    for (const p of letterParts()) {
      if (p.kind === "blanks") {
        const box = el("div", { class: "l-part" });
        for (const l of p.lines) box.appendChild(el("p", { class: "l-blank" }, el("span", null, l + ":"), el("span", { class: "l-rule" })));
        sheet.appendChild(box);
      } else if (p.kind === "to-blank") {
        const box = el("div", { class: "l-part" }, el("p", null, p.lines[0]));
        box.appendChild(el("p", { class: "l-blank" }, el("span", null, p.lines[1] + ":"), el("span", { class: "l-rule" })));
        box.appendChild(el("p", { class: "l-blank" }, el("span", { class: "l-rule" })));
        sheet.appendChild(box);
      } else if (p.kind === "typed") {
        const box = el("div", { class: "l-part" }, el("p", null, p.lines[0]));
        box.appendChild(p.lines[1] ? el("p", { class: "l-typed" }, p.lines[1]) : el("p", { class: "l-blank" }, el("span", { class: "l-rule" })));
        sheet.appendChild(box);
      } else {
        const box = el("div", { class: "l-part" });
        for (const l of p.lines) box.appendChild(el("p", null, l || " "));
        sheet.appendChild(box);
      }
    }
  }

  async function copyLetter() {
    const body = letterText();
    let ok = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(body);
        ok = true;
      }
    } catch (e) { /* fall through to the older way */ }
    if (!ok) {
      const box = el("textarea", { class: "sr", readonly: true, "aria-hidden": "true" });
      box.value = body;
      document.body.appendChild(box);
      box.select();
      try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
      box.remove();
    }
    if (letterToast) letterToast(ok ? "Copied the letter." : "This browser wouldn't copy it. Select the letter and copy it by hand.");
  }

  // Printing shows the letter alone: the class hides everything else on paper until the print is over.
  function printLetter() {
    const root = document.documentElement;
    root.classList.add("print-letter");
    const done = () => {
      root.classList.remove("print-letter");
      window.removeEventListener("afterprint", done);
      document.removeEventListener("pointerdown", done);
    };
    window.addEventListener("afterprint", done);
    document.addEventListener("pointerdown", done);
    window.print();
  }

  function field(label, input) {
    return el("label", { class: "stack" }, el("span", null, label), input);
  }

  function letterBuilder() {
    const box = el("div", { class: "g-sec letter-builder", id: "g-fix-letter" }, el("h3", null, "Write a dispute letter"));
    box.appendChild(el("p", null, "Pick the bureau, say what is wrong and what you want done, and the letter is drawn below, ready to print or copy."));
    box.appendChild(el("p", { class: "note privacy" }, "Your name and address are used to draw the letter on this screen and nowhere else. They're never saved, they're never in a backup, and they're gone when you close this page."));

    const form = el("form", { class: "entry-form letter-form", id: "letter-form", novalidate: true, autocomplete: "off" });
    const bureau = el("select", { id: "letter-bureau" });
    for (const id of C.BUREAUS) bureau.appendChild(el("option", { value: id }, C.bureauName(id)));
    bureau.value = typed.bureau;
    const name = el("input", { id: "letter-name", type: "text", maxlength: LETTER_MAX.name, autocomplete: "off", autocapitalize: "words" });
    const address = el("textarea", { id: "letter-address", rows: 3, maxlength: LETTER_MAX.address, autocomplete: "off" });
    const wrong = el("textarea", { id: "letter-wrong", rows: 4, maxlength: LETTER_MAX.text, autocomplete: "off" });
    const want = el("textarea", { id: "letter-want", rows: 3, maxlength: LETTER_MAX.text, autocomplete: "off" });
    name.value = typed.name;
    address.value = typed.address;
    wrong.value = typed.wrong;
    want.value = typed.want;
    form.append(
      field("Send it to", bureau),
      field("Your name", name),
      field("Your mailing address", address),
      field("What is wrong", wrong),
      field("What you want done", want));
    box.appendChild(form);

    // Shown only when official.js has no mailing address for the chosen bureau's disputes.
    const noAddress = el("p", { class: "note", id: "letter-no-address", hidden: true });
    const drawNoAddress = () => {
      const to = disputeTo();
      const who = C.bureauName(typed.bureau);
      noAddress.hidden = to.mail.length > 0;
      noAddress.textContent = "";
      if (!to.mail.length) {
        noAddress.append("Credit has no mailing address to print for " + who + " disputes, so the letter leaves lines for it. Look it up on ",
          linkTo(to.url, "the " + who + " dispute page"), " and write it in.");
      }
    };
    box.appendChild(noAddress);

    const sheet = el("div", { class: "letter", id: "letter-sheet", "aria-label": "Your letter" });
    const redraw = () => {
      typed.bureau = C.BUREAUS.includes(bureau.value) ? bureau.value : C.BUREAUS[0];
      typed.name = name.value.slice(0, LETTER_MAX.name);
      typed.address = address.value.slice(0, LETTER_MAX.address);
      typed.wrong = wrong.value.slice(0, LETTER_MAX.text);
      typed.want = want.value.slice(0, LETTER_MAX.text);
      drawNoAddress();
      drawLetter(sheet);
    };
    form.addEventListener("input", redraw);
    form.addEventListener("change", redraw);
    form.addEventListener("submit", ev => ev.preventDefault());
    drawNoAddress();
    drawLetter(sheet);
    box.appendChild(sheet);

    const print = D.button("tinted", "print", "Print", { id: "letter-print" });
    const copy = D.button("tinted", "copy", "Copy the letter", { id: "letter-copy" });
    print.addEventListener("click", printLetter);
    copy.addEventListener("click", copyLetter);
    box.appendChild(el("div", { class: "buttons" }, print, copy));
    box.appendChild(el("p", { class: "note" }, "Fill in the blank lines by hand after you print. Credit never asks for those numbers."));
    return box;
  }

  window.Credit.guide = {
    PAGES, link, linkTo, sourceLine, block, renderPage, renderSection, letterText, typed,
    onToast: fn => { letterToast = fn; }
  };
})();
