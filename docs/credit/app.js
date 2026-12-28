/* Credit: keep the scores you were given, the days you pulled your reports and your card balances, and read
   plain answers about credit. Everything lives in this browser's storage under one key; nothing is sent
   anywhere. This file draws Scores, Reports, Utilization and Settings and wires the page together; the sums
   are in core.js, the chart in draw.js, and the guide pages in guide-view.js. */
(function () {
  "use strict";

  const C = window.Credit.core;
  const D = window.Credit.draw;
  const R = window.Credit.reports;
  const G = window.Credit.guide;
  const el = D.el;

  const VIEWS = ["scores", "reports", "utilization", "learn", "protect", "fix", "settings"];
  const HISTORY_PAGE = 20;
  const TOAST_MS = 8000;
  const REPORT_SITE = "annual-report";         // the link id in official.js of the one official free report site

  let state = C.load();
  let view = "scores";
  const open = { score: null, pull: null, card: null, report: null };   // "new", or the id of the entry open for changing
  const forms = { score: null, pull: null, card: null, report: null };
  let reading = null;                          // the last Pull & log batch: { results: [{ rep, pdf } | { dup } | { error, entry }] }
  let sourcesOpen = false;                     // the list of free places to see a score, on Scores
  let scoreFill = null;                        // what a new score form starts with when it opens from that list
  let historyShown = HISTORY_PAGE;
  let chart = null;
  let renderedDay = null;
  let toastTimer = null, toastUndo = null;
  let askedToKeep = false;

  const $ = sel => document.querySelector(sel);
  const root = document.documentElement;

  const plural = (n, one, many) => n + " " + (n === 1 ? one : many);
  // "a", "a and b", "a, b, and c"
  function listWords(items) {
    if (items.length < 3) return items.join(" and ");
    return items.slice(0, -1).join(", ") + ", and " + items[items.length - 1];
  }

  // ---------- saving ----------

  function persist() {
    if (!C.save(state)) toast("This device wouldn't save that. Save a backup from Settings.");
    // ask the browser, once, to keep this site's storage when space runs short
    if (!askedToKeep && navigator.storage && navigator.storage.persist) {
      askedToKeep = true;
      navigator.storage.persist().catch(() => {});
    }
  }

  // after any change to the scores, pulls or cards
  function commit() {
    C.touch(state, C.today());
    persist();
  }

  function toast(text, undo) {
    $("#toast-text").textContent = text;
    toastUndo = undo || null;
    $("#toast-undo").hidden = !undo;
    $("#toast").hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, TOAST_MS);
  }

  function hideToast() {
    clearTimeout(toastTimer);
    $("#toast").hidden = true;
    toastUndo = null;
  }

  // ---------- forms ----------

  function field(label, input) {
    return el("label", { class: "stack" }, el("span", null, label), input);
  }

  function options(select, list) {
    for (const [value, words] of list) select.appendChild(el("option", { value }, words));
  }

  // The form open for one kind of entry. It is built once and put back as it is on every redraw, so what a
  // person has typed stays while the page behind it changes.
  function formFor(kind, build) {
    if (!forms[kind] || forms[kind].id !== open[kind]) forms[kind] = { id: open[kind], node: build() };
    return forms[kind].node;
  }

  function setOpen(kind, id) {
    open[kind] = id;
    if (id === null) forms[kind] = null;
  }

  function formButtons(form, entry, onRemove, kind) {
    const save = D.button("solid", "check", "Save", { type: "submit" });
    const cancel = el("button", { type: "button", class: "link f-cancel" }, "Cancel");
    cancel.addEventListener("click", () => { setOpen(kind, null); render(); });
    const row = el("div", { class: "buttons" }, save);
    if (entry) {
      const remove = D.button("danger", "trash", "Remove", { class: "danger f-remove" });
      remove.addEventListener("click", onRemove);
      row.appendChild(remove);
    }
    row.appendChild(cancel);
    return row;
  }

  function dateInput(value) {
    const day = C.today();
    const input = el("input", { type: "date", class: "f-date", max: day, required: true });
    input.value = value || day;
    return input;
  }

  // What a date box holds, or the words to show when it can't be used.
  function readDate(input) {
    if (!C.validDay(input.value)) return { error: "Pick a date." };
    if (input.value > C.today()) return { error: "That date hasn't happened yet." };
    return { day: input.value };
  }

  // ---------- scores ----------

  function scoreForm(entry, fill) {
    const form = el("form", { class: "entry-form score-form", novalidate: true, autocomplete: "off" });
    const score = el("input", { type: "text", inputmode: "numeric", pattern: "[0-9]*", class: "f-score", maxlength: 4, autocomplete: "off", required: true });
    const date = dateInput(entry && entry.date);
    const bureau = el("select", { class: "f-bureau" });
    options(bureau, C.BUREAUS.map(b => [b, C.bureauName(b)]));
    const mdl = el("select", { class: "f-model" });
    options(mdl, C.models().map(m => [m.id, m.name]));
    const modelName = el("input", { type: "text", class: "f-model-name", maxlength: C.MAX.modelName, autocomplete: "off" });
    const source = el("input", { type: "text", class: "f-source", maxlength: C.MAX.source, autocomplete: "off", placeholder: "My bank's app" });
    const note = el("input", { type: "text", class: "f-note", maxlength: C.MAX.note, autocomplete: "off" });
    const hint = el("p", { class: "note f-hint" });
    const err = el("p", { class: "error", role: "alert", hidden: true });
    const nameField = field("Model name", modelName);

    const newest = state.scores[state.scores.length - 1];
    if (entry) {
      score.value = String(entry.score);
      bureau.value = entry.bureau;
      mdl.value = entry.model;
      modelName.value = entry.modelName || "";
      source.value = entry.source || "";
      note.value = entry.note || "";
    } else if (newest) {
      mdl.value = newest.model;
      modelName.value = newest.modelName || "";
    }
    // opened from the list of free places: what that place shows is already picked
    if (!entry && fill) {
      if (C.BUREAUS.includes(fill.bureau)) bureau.value = fill.bureau;
      if (C.model(fill.model)) { mdl.value = fill.model; modelName.value = ""; }
      if (fill.source) source.value = C.cleanText(fill.source, C.MAX.source);
    }

    function sync() {
      const m = C.model(mdl.value);
      nameField.hidden = mdl.value !== "other";
      hint.textContent = !m ? "" : m.id === "other" ? "A whole number from " + m.min + " to " + m.max + "." : m.name + " runs from " + m.min + " to " + m.max + ".";
    }
    mdl.addEventListener("change", sync);
    sync();

    const remove = () => {
      const i = state.scores.findIndex(x => x.id === entry.id);
      if (i < 0) return;
      const gone = state.scores.splice(i, 1)[0];
      setOpen("score", null);
      commit();
      render();
      toast("Removed the " + gone.score + " from " + D.shortDay(gone.date) + ".", () => {
        state.scores.push(gone);
        state.scores.sort(C.byDate);
        commit();
        render();
      });
    };

    form.append(
      el("div", { class: "pair" }, field("Score", score), field("Date", date)),
      hint,
      el("div", { class: "pair" }, field("Bureau", bureau), field("Model", mdl)),
      nameField,
      field("Where it came from (optional)", source),
      field("Note (optional)", note),
      err,
      formButtons(form, entry, remove, "score"));

    form.addEventListener("submit", ev => {
      ev.preventDefault();
      const fail = text => { err.textContent = text; err.hidden = false; };
      err.hidden = true;
      const m = C.model(mdl.value);
      if (!m || !C.BUREAUS.includes(bureau.value)) return fail("Pick a bureau and a model.");
      const raw = score.value.trim();
      const n = /^\d{1,4}$/.test(raw) ? Number(raw) : NaN;
      if (!Number.isInteger(n) || n < m.min || n > m.max) {
        return fail((m.id === "other" ? "This score" : m.name) + " runs from " + m.min + " to " + m.max + ". Type a whole number in that range.");
      }
      const when = readDate(date);
      if (when.error) return fail(when.error);
      const name = C.cleanText(modelName.value, C.MAX.modelName);
      if (m.id === "other" && !name) return fail("Give the model a name.");
      const e = { id: entry ? entry.id : C.newId(), date: when.day, bureau: bureau.value, model: m.id, score: n };
      if (m.id === "other") e.modelName = name;
      const from = C.cleanText(source.value, C.MAX.source);
      if (from) e.source = from;
      const words = C.cleanText(note.value, C.MAX.note);
      if (words) e.note = words;
      if (!entry && state.scores.length >= C.MAX.scores) return fail("That's the most scores Credit keeps. Remove an old one first.");
      const i = entry ? state.scores.findIndex(x => x.id === entry.id) : -1;
      if (i >= 0) state.scores[i] = e;
      else state.scores.push(e);
      state.scores.sort(C.byDate);
      setOpen("score", null);
      commit();
      render();
      toast(entry ? "Saved the change." : "Saved " + n + " for " + C.bureauName(e.bureau) + ".");
    });
    return form;
  }

  function changeLine(it) {
    if (!it.prev) return el("p", { class: "change" }, "First one logged");
    const since = " since " + D.shortDay(it.prev.date);
    if (it.change > 0) return el("p", { class: "change up" }, D.icon("rise"), "Up " + it.change + since);
    if (it.change < 0) return el("p", { class: "change" }, D.icon("fall"), "Down " + -it.change + since);
    return el("p", { class: "change" }, D.icon("level"), "Same as " + D.shortDay(it.prev.date));
  }

  // The newest score for each bureau and model, the change since the one before, and the maker's band.
  function renderLatest() {
    const box = $("#latest");
    box.textContent = "";
    for (const it of C.latest(state.scores)) {
      const e = it.entry;
      const names = el("div", { class: "latest-names" },
        el("p", { class: "latest-bureau" }, C.bureauName(e.bureau)),
        el("p", { class: "note" }, C.modelLabel(e)));
      const band = C.bandFor(e.model, e.score);
      if (band) names.appendChild(el("p", { class: "note band" }, band.maker + " calls this " + band.name + "."));
      const nums = el("div", { class: "latest-nums" },
        el("p", { class: "latest-score" }, String(e.score)),
        changeLine(it),
        el("p", { class: "note" }, D.shortDay(e.date)));
      box.appendChild(el("div", { class: "latest-row" }, names, nums));
    }
  }

  function fillTable(table, head, rows) {
    table.textContent = "";
    const tr = table.createTHead().insertRow();
    for (const h of head) tr.appendChild(el("th", { scope: "col" }, h));
    const body = table.createTBody();
    for (const row of rows) {
      const r = body.insertRow();
      for (const cell of row) r.insertCell().textContent = cell;
    }
  }

  const seriesClass = s => "b-" + s.bureau + " m-" + s.model;

  function renderChart(day) {
    chart = null;
    for (const b of document.querySelectorAll("#scores .range button")) {
      b.setAttribute("aria-checked", String(b.dataset.range === state.settings.range));
    }
    const host = $("#score-chart"), legend = $("#score-legend");
    host.textContent = "";
    legend.textContent = "";
    const win = C.chartWindow(state.scores, state.settings.range, day);
    const series = !win ? [] : C.seriesList(win.entries).map(s => ({
      key: s.key,
      label: C.seriesLabel(s),
      cls: seriesClass(s),
      points: s.entries.map(e => ({ date: e.date, value: e.score }))
    }));
    $("#chart-empty").hidden = !win || series.length > 0;
    $("#score-numbers").hidden = !series.length;
    host.hidden = !series.length;
    if (!series.length) return;
    for (const s of series) legend.appendChild(el("li", null, D.key(s.cls), s.label));
    fillTable($("#score-table"), ["Date", "Bureau", "Model", "Score"],
      win.entries.slice().reverse().map(e => [D.mediumDay(e.date), C.bureauName(e.bureau), C.modelLabel(e), String(e.score)]));
    // the chart measures the space it has, so it is drawn only while Scores is on screen
    if (view !== "scores") return;
    chart = D.lineChart(host, {
      series,
      start: win.start,
      end: win.end,
      today: day,
      label: "Scores from " + D.longDay(win.start) + " to " + D.longDay(win.end) + ", one line for each bureau and model. Show the numbers below the chart for every value."
    });
  }

  function scoreRow(e) {
    const isOpen = open.score === e.id;
    const main = el("span", { class: "row-main" },
      el("span", { class: "row-title" }, C.bureauName(e.bureau) + ", " + C.modelLabel(e)),
      el("span", { class: "row-sub" }, D.mediumDay(e.date) + (e.source ? ", from " + e.source : "")));
    if (e.note) main.appendChild(el("span", { class: "row-sub" }, e.note));
    const b = el("button", { type: "button", class: "row" + (isOpen ? " picked" : ""), "aria-expanded": String(isOpen) },
      main, el("span", { class: "row-value" }, String(e.score)));
    b.addEventListener("click", () => { setOpen("score", isOpen ? null : e.id); render(); });
    const li = el("li", { class: "row-item" }, b);
    if (isOpen) li.appendChild(formFor("score", () => scoreForm(e)));
    return li;
  }

  function renderHistory() {
    const list = $("#history-list");
    list.textContent = "";
    const all = state.scores.slice().reverse();
    for (const e of all.slice(0, historyShown)) list.appendChild(scoreRow(e));
    $("#history-more").hidden = all.length <= historyShown;
  }

  // A new score form, plain or with what one of the free places shows already picked.
  function startScore(fill) {
    sourcesOpen = false;
    scoreFill = fill || null;
    setOpen("score", null);
    setOpen("score", "new");
    render();
    $("#score-new .f-score").focus();
  }

  // Get a score free. Credit can't pull a score, so this lists the free places that show one. Each opens in its
  // own tab, and I have my number brings the form up with that place's bureau, model and name filled in.
  // Built once: nothing in it depends on the log.
  function buildSources() {
    const host = $("#score-sources");
    const official = C.official();
    const places = (Array.isArray(official.freeScores) ? official.freeScores : []).filter(s => C.isObj(s) && typeof s.name === "string" && s.name.trim());
    const list = el("ul", { class: "rows" });
    const row = (title, what, link, fill) => {
      const acts = el("div", { class: "place-acts" });
      if (link) acts.appendChild(link);
      const have = el("button", { type: "button", class: "link have" }, "I have my number");
      have.addEventListener("click", () => startScore(fill));
      acts.appendChild(have);
      list.appendChild(el("li", { class: "row-item place" },
        el("div", { class: "row-main" }, el("span", { class: "row-title" }, title), el("span", { class: "row-sub" }, what)),
        acts));
    };
    for (const s of places) {
      row(s.name, typeof s.what === "string" ? s.what : "", G.link(s.link), { bureau: s.bureau, model: s.model, source: s.name });
    }
    row("Your card company or lender", "Often on your statement or when you sign in.", null, null);

    const close = el("button", { type: "button", class: "link sources-close" }, "Close");
    close.addEventListener("click", () => { sourcesOpen = false; render(); $("#score-get").focus(); });
    const more = G.link("cfpb-free-score");
    host.textContent = "";
    host.append(
      el("h3", {}, "Get a score free"),
      el("p", { class: "note" }, "Credit doesn't pull scores, so nothing about you leaves this device. These places show you one free. Open one, get your number there, then come back and tap I have my number."),
      list,
      el("p", { class: "note" }, "The bureaus' free accounts need you to sign up, and Experian's and TransUnion's show card offers. A free score may be a different model or bureau from the one a lender uses."),
      more ? el("p", { class: "source" }, "More: ", more) : "",
      el("div", { class: "buttons" }, close));
  }

  function renderScores(day) {
    const has = state.scores.length > 0;
    root.classList.toggle("no-scores", !has);
    $("#score-add-label").textContent = has ? "Add a score" : "Add your first score";
    $("#score-add").hidden = open.score === "new";
    const slot = $("#score-new");
    slot.textContent = "";
    if (open.score === "new") slot.appendChild(formFor("score", () => scoreForm(null, scoreFill)));
    $("#score-get").hidden = open.score === "new" || sourcesOpen;
    $("#score-sources").hidden = open.score === "new" || !sourcesOpen;
    $("#free-score").hidden = sourcesOpen;     // with no scores yet, the same places are already in the open list

    const due = C.pullStatus(state.pulls, state.settings.reminderMonths, day).filter(s => s.due);
    $("#reports-due-scores").hidden = !due.length || !has;
    $("#reports-due-scores-text").textContent = due.length ? dueWords(due) : "";

    const kept = state.imports.length, pulled = state.pulls.length;
    $("#reports-saved").hidden = has || !(kept || pulled);
    $("#reports-saved-text").textContent = kept
      ? plural(kept, "report", "reports") + (kept === 1 ? " is" : " are") + " saved in Reports."
      : plural(pulled, "report pull", "report pulls") + (pulled === 1 ? " is" : " are") + " logged in Reports.";

    const backup = C.backupDue(state, day);
    $("#backup-nudge").hidden = !backup;
    if (backup) {
      $("#backup-nudge-text").textContent = backup.never
        ? "What you've typed lives only on this device. Save a backup so it survives a lost phone or a cleared browser."
        : "Your last backup was " + plural(backup.days, "day", "days") + " ago, and you've made changes since.";
    }
    renderLatest();
    renderChart(day);
    renderHistory();
  }

  // ---------- reports ----------

  function dueWords(due) {
    const names = due.map(s => C.bureauName(s.bureau));
    return "Your " + listWords(names) + (names.length === 1 ? " report is due." : " reports are due.");
  }

  function pullForm(entry) {
    const form = el("form", { class: "entry-form pull-form", novalidate: true, autocomplete: "off" });
    const which = el("select", { class: "f-which" });
    options(which, (entry ? [] : [["all", "All three"]]).concat(C.BUREAUS.map(b => [b, C.bureauName(b)])));
    if (entry) which.value = entry.bureau;
    const date = dateInput(entry && entry.date);
    const err = el("p", { class: "error", role: "alert", hidden: true });

    const remove = () => {
      const i = state.pulls.findIndex(x => x.id === entry.id);
      if (i < 0) return;
      const gone = state.pulls.splice(i, 1)[0];
      setOpen("pull", null);
      commit();
      render();
      toast("Removed the " + C.bureauName(gone.bureau) + " pull from " + D.shortDay(gone.date) + ".", () => {
        state.pulls.push(gone);
        state.pulls.sort(C.byDate);
        commit();
        render();
      });
    };

    form.append(
      el("div", { class: "pair" }, field("Which report", which), field("Date pulled", date)),
      err,
      formButtons(form, entry, remove, "pull"));

    form.addEventListener("submit", ev => {
      ev.preventDefault();
      const fail = text => { err.textContent = text; err.hidden = false; };
      err.hidden = true;
      const when = readDate(date);
      if (when.error) return fail(when.error);
      const bureaus = which.value === "all" && !entry ? C.BUREAUS : C.BUREAUS.filter(b => b === which.value);
      if (!bureaus.length) return fail("Pick a report.");
      if (!entry && state.pulls.length + bureaus.length > C.MAX.pulls) return fail("That's the most pulls Credit keeps. Remove an old one first.");
      let made = [];
      if (entry) {
        const i = state.pulls.findIndex(x => x.id === entry.id);
        if (i >= 0) state.pulls[i] = { id: entry.id, date: when.day, bureau: bureaus[0] };
      } else {
        made = bureaus.map(b => ({ id: C.newId(), date: when.day, bureau: b }));
        state.pulls = state.pulls.concat(made);
      }
      state.pulls.sort(C.byDate);
      setOpen("pull", null);
      commit();
      render();
      if (entry) return toast("Saved the change.");
      const ids = new Set(made.map(p => p.id));
      toast("Logged your " + listWords(bureaus.map(C.bureauName)) + (bureaus.length === 1 ? " report" : " reports") + " for " + D.shortDay(when.day) + ".", () => {
        state.pulls = state.pulls.filter(p => !ids.has(p.id));
        commit();
        render();
      });
    });
    return form;
  }

  function pullRow(p) {
    const isOpen = open.pull === p.id;
    const b = el("button", { type: "button", class: "row" + (isOpen ? " picked" : ""), "aria-expanded": String(isOpen) },
      el("span", { class: "row-main" }, el("span", { class: "row-title" }, C.bureauName(p.bureau))),
      el("span", { class: "row-value small" }, D.mediumDay(p.date)));
    b.addEventListener("click", () => { setOpen("pull", isOpen ? null : p.id); render(); });
    const li = el("li", { class: "row-item" }, b);
    if (isOpen) li.appendChild(formFor("pull", () => pullForm(p)));
    return li;
  }

  function reportSite() {
    const links = C.official().links;
    const site = C.isObj(links) && C.isObj(links[REPORT_SITE]) ? links[REPORT_SITE] : null;
    const url = site ? C.safeUrl(site.url) : null;
    return url ? { url, label: String(site.label || "") } : null;
  }

  // ---------- reading a report file ----------

  const KIND_WORDS = { card: "Credit card", loan: "Loan", mortgage: "Mortgage", collection: "Collection", other: "Account" };
  const cap = t => t.charAt(0).toUpperCase() + t.slice(1);

  function readError(error, bureau) {
    if (error === "big") return "That file is too big to be a credit report.";
    if (error === "unknown") return "That doesn't look like a report from Equifax, Experian, or TransUnion.";
    if (error === "unread") return "Credit can tell this is " + (bureau ? "a " + C.bureauName(bureau) + " report" : "a credit report") +
      ", but it couldn't read the accounts in it. The bureau may have changed how its report looks.";
    return "Credit couldn't find any words in that file. If it's a scan or a photo, save the report from the bureau's site as a PDF instead.";
  }

  const F = window.Credit.files;
  const MAX_FILES = 6;

  // Reads one file here, in this browser. Nothing in it is run or sent anywhere.
  async function readOne(file) {
    try {
      if (file.size > C.MAX.reportBytes) return { error: "big" };
      return R.read(await window.Credit.pdfText(new Uint8Array(await file.arrayBuffer())));
    } catch (e) {
      return { error: "empty" };
    }
  }

  const sameReport = (a, b) => a.bureau === b.bureau && a.date === b.date && a.accounts.length === b.accounts.length && a.inquiries.length === b.inquiries.length;

  // Pull & log: every file picked is read, and each good one is saved and logged at once, with its PDF kept on
  // this device. One toast can undo the whole batch. A file that won't read is noted in the problem log.
  async function readReports(files) {
    files = Array.from(files || []).slice(0, MAX_FILES);
    if (!files.length) return;
    $("#report-reading").hidden = false;
    $("#report-pick").disabled = true;
    const day = C.today();
    const results = [];
    for (const file of files) {
      const result = await readOne(file);
      if (result.error) {
        const entry = F.logError("read", result.error, result.bureau || "unknown bureau");
        results.push({ error: readError(result.error, result.bureau), entry });
        continue;
      }
      const date = C.validDay(result.date) && result.date <= day ? result.date : day;
      const rep = C.tidyImport(Object.assign({}, result, { id: C.newId(), date, saved: day }));
      if (!rep) {
        const entry = F.logError("read", "unread", result.bureau || "unknown bureau");
        results.push({ error: readError("unread", result.bureau), entry });
      } else if (state.imports.concat(results.filter(r => r.rep).map(r => r.rep)).some(x => sameReport(x, rep))) {
        results.push({ dup: rep });
      } else {
        results.push({ rep, file });
      }
    }
    $("#report-reading").hidden = true;
    $("#report-pick").disabled = false;
    $("#pull-next").hidden = true;
    await saveBatch(results);
    const box = $("#report-result");
    if (box.scrollIntoView) box.scrollIntoView({ block: "start" });
  }

  async function saveBatch(results) {
    const fresh = results.filter(r => r.rep);
    const room = C.MAX.imports - state.imports.length;
    for (const r of fresh.slice(Math.max(room, 0))) { r.error = "That's the most reports Credit keeps. Remove an old one first."; r.rep = null; }
    const keep = fresh.filter(r => r.rep);
    const before = { imports: state.imports, pulls: state.pulls };
    for (const r of keep) {
      const rep = r.rep;
      state.imports = state.imports.concat([rep]).sort(C.byDate);
      if (!state.pulls.some(p => p.bureau === rep.bureau && p.date === rep.date) && state.pulls.length < C.MAX.pulls) {
        state.pulls = state.pulls.concat([{ id: C.newId(), date: rep.date, bureau: rep.bureau }]).sort(C.byDate);
      }
      r.pdf = await F.savePdf(rep.id, r.file);
      r.file = null;
    }
    reading = { results };
    if (keep.length) commit();
    render();
    if (!keep.length) return;
    const names = listWords(keep.map(r => C.bureauName(r.rep.bureau)));
    toast("Saved and logged your " + names + " " + (keep.length === 1 ? "report" : "reports") + ".", () => {
      for (const r of keep) F.removePdf(r.rep.id);
      state.imports = before.imports;
      state.pulls = before.pulls;
      reading = null;
      commit();
      render();
    });
  }

  // The cards on Utilization the newly saved reports would update, applied oldest report first.
  function batchCardPlan(reps) {
    let cards = state.cards;
    const changed = [];
    for (const rep of reps.slice().sort(C.byDate)) {
      const plan = C.cardsFromReport(cards, rep);
      cards = plan.cards;
      for (const n of plan.changed) if (changed.indexOf(n) < 0) changed.push(n);
    }
    return { cards, changed };
  }

  function sendLink(entry) {
    return el("a", { class: "tinted", href: F.mailLink(entry) }, D.icon("up"), el("span", null, "Send this to Cody"));
  }

  function summaryWords(rep) {
    const openCount = rep.accounts.filter(a => a.open).length;
    const late = rep.accounts.filter(a => a.late).length;
    const collections = rep.accounts.filter(a => a.kind === "collection").length;
    const parts = [
      plural(rep.accounts.length, "account", "accounts") + " (" + openCount + " open)",
      plural(rep.inquiries.length, "hard inquiry", "hard inquiries"),
      late ? plural(late, "account shows", "accounts show") + " a late payment or worse" : "no late payments"
    ];
    if (collections) parts.push(plural(collections, "collection", "collections"));
    if (rep.publicRecords !== null) parts.push(rep.publicRecords ? plural(rep.publicRecords, "public record", "public records") : "no public records");
    return cap(listWords(parts)) + ".";
  }

  function accountRow(a) {
    const sub = [KIND_WORDS[a.kind] || "Account", a.open ? "open" : "closed"];
    if (a.opened) sub.push("opened " + D.mediumDay(a.opened));
    let value = "";
    if (a.balance !== null) value = C.dollars(a.balance) + (a.limit ? " of " + C.dollars(a.limit) : "");
    else if (a.limit) value = C.dollars(a.limit) + " limit";
    return el("li", { class: "row-item" }, el("div", { class: "row static" + (a.late ? " flagged" : "") },
      el("span", { class: "row-main" },
        el("span", { class: "row-title" }, a.name),
        el("span", { class: "row-sub" }, sub.join(", ")),
        a.status ? el("span", { class: "row-sub" + (a.late ? " over-text" : "") }, a.status) : null),
      value ? el("span", { class: "row-value small" }, value) : null));
  }

  // What a report says and, when there is an older one from the same bureau, what changed since it.
  function reportView(rep) {
    const prev = C.previousImport(state.imports, rep);
    const box = el("div", { class: "report-view" });
    box.appendChild(el("p", { class: "date" }, C.bureauName(rep.bureau) + " report from " + D.mediumDay(rep.date)));
    box.appendChild(el("p", { class: "report-summary" }, summaryWords(rep)));

    box.appendChild(el("h4", null, prev ? "Since your report from " + D.mediumDay(prev.date) : "What changed"));
    if (!prev) {
      box.appendChild(el("p", { class: "note" }, "This is the first " + C.bureauName(rep.bureau) + " report saved here, so there's nothing to compare it with yet. The next one will show what changed."));
    } else {
      const list = R.changes(prev, rep);
      if (!list.length) box.appendChild(el("p", { class: "note report-same" }, "Nothing changed."));
      else box.appendChild(el("ul", { class: "changes" }, ...list.map(c => el("li", { class: "change-" + c.kind }, c.text))));
    }

    const flagged = rep.accounts.filter(a => a.late || a.kind === "collection");
    if (flagged.length) {
      box.appendChild(el("h4", null, "Look at these"));
      box.appendChild(el("ul", { class: "changes" }, ...flagged.map(a => el("li", null, a.name + ": " + (a.status || KIND_WORDS[a.kind]) + "."))));
    }
    box.appendChild(el("p", { class: "note" }, "If anything here isn't yours or looks wrong, ", el("a", { href: "#fix" }, "Fix errors"), " has the steps and a letter to send."));

    box.appendChild(el("h4", null, "Accounts"));
    if (!rep.accounts.length) box.appendChild(el("p", { class: "note" }, "None."));
    else box.appendChild(el("ul", { class: "rows plain report-accounts" }, ...rep.accounts.map(accountRow)));

    box.appendChild(el("h4", null, "Hard inquiries"));
    if (!rep.inquiries.length) box.appendChild(el("p", { class: "note" }, "None."));
    else box.appendChild(el("ul", { class: "changes report-inquiries" }, ...rep.inquiries.map(q => el("li", null, q.name + ", " + D.mediumDay(q.date)))));
    return box;
  }

  function renderReading() {
    const slot = $("#report-result");
    slot.textContent = "";
    if (!reading) return;
    const box = el("div", { class: "entry-form read-results" });
    const saved = reading.results.filter(r => r.rep);
    for (const r of reading.results) {
      if (r.rep) {
        box.appendChild(reportView(r.rep));
        if (!r.pdf) box.appendChild(el("p", { class: "note" }, "This browser wouldn't keep the PDF itself, so only the summary is saved."));
      } else if (r.dup) {
        box.appendChild(el("p", { class: "note" }, "Your " + C.bureauName(r.dup.bureau) + " report from " + D.mediumDay(r.dup.date) + " was already saved, so it was skipped."));
      } else {
        box.appendChild(el("div", null, el("p", { class: "error", role: "alert" }, r.error),
          r.entry ? el("p", { class: "note" }, "If this keeps happening, send it to Cody. The email says only what failed, nothing from your report.") : null,
          r.entry ? el("div", { class: "buttons" }, sendLink(r.entry)) : null));
      }
    }
    const buttons = el("div", { class: "buttons" });
    const plan = batchCardPlan(saved.map(r => r.rep));
    if (plan.changed.length && !reading.cardsDone) {
      const upd = D.button("solid", "check", "Update " + listWords(plan.changed) + " on Utilization");
      upd.addEventListener("click", () => {
        const before = state.cards;
        state.cards = plan.cards;
        reading.cardsDone = true;
        commit();
        render();
        toast("Updated " + listWords(plan.changed) + ".", () => { state.cards = before; reading && (reading.cardsDone = false); commit(); render(); });
      });
      buttons.appendChild(upd);
    }
    const close = el("button", { type: "button", class: "link" }, "Done");
    close.addEventListener("click", () => { reading = null; render(); });
    buttons.appendChild(close);
    box.appendChild(buttons);
    slot.appendChild(box);
  }

  function importRow(r) {
    const isOpen = open.report === r.id;
    const prev = C.previousImport(state.imports, r);
    const n = prev ? R.changes(prev, r).length : null;
    const b = el("button", { type: "button", class: "row" + (isOpen ? " picked" : ""), "aria-expanded": String(isOpen) },
      el("span", { class: "row-main" },
        el("span", { class: "row-title" }, C.bureauName(r.bureau)),
        el("span", { class: "row-sub" }, plural(r.accounts.length, "account", "accounts") + ", " + plural(r.inquiries.length, "hard inquiry", "hard inquiries"))),
      el("span", { class: "row-value small" }, D.mediumDay(r.date), el("span", { class: "row-sub" }, n === null ? "First one" : n ? plural(n, "change", "changes") : "No changes")));
    b.addEventListener("click", () => { setOpen("report", isOpen ? null : r.id); render(); });
    const li = el("li", { class: "row-item" }, b);
    if (isOpen) {
      const remove = D.button("danger", "trash", "Remove", { class: "danger f-remove" });
      remove.addEventListener("click", () => {
        const i = state.imports.findIndex(x => x.id === r.id);
        if (i < 0) return;
        const gone = state.imports.splice(i, 1)[0];
        setOpen("report", null);
        commit();
        render();
        // The PDF waits until the toast is gone, so Undo brings the whole report back.
        const pdfGone = setTimeout(() => F.removePdf(gone.id), TOAST_MS + 500);
        toast("Removed the " + C.bureauName(gone.bureau) + " report from " + D.shortDay(gone.date) + ".", () => {
          clearTimeout(pdfGone);
          state.imports.push(gone);
          state.imports.sort(C.byDate);
          commit();
          render();
        });
      });
      const buttons = el("div", { class: "buttons" });
      const pdf = D.button("tinted", "doc", "Open the PDF", { hidden: true });
      pdf.addEventListener("click", async () => {
        const blob = await F.getPdf(r.id);
        if (!blob) return toast("The PDF isn't on this device anymore.");
        const url = URL.createObjectURL(new Blob([blob], { type: "application/pdf" }));
        const link = el("a", { href: url, target: "_blank", rel: "noopener noreferrer" });
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      });
      F.hasPdf(r.id).then(has => { pdf.hidden = !has; });
      buttons.append(pdf, remove);
      li.appendChild(el("div", { class: "entry-form" }, reportView(r), buttons));
    }
    return li;
  }

  function renderReports(day) {
    renderReading();
    const imports = $("#import-list");
    imports.textContent = "";
    for (const r of state.imports.slice().reverse()) imports.appendChild(importRow(r));
    $("#imports-empty").hidden = state.imports.length > 0;
    $("#imports-help").hidden = !state.imports.length;

    const months = state.settings.reminderMonths;
    const status = C.pullStatus(state.pulls, months, day);
    const due = status.filter(s => s.due);
    $("#reports-due").hidden = !due.length;
    $("#reports-due-text").textContent = due.length ? dueWords(due) : "";
    const more = $("#reports-due-link");
    more.textContent = "";
    if (due.length && reportSite()) more.append("Get them free at ", G.link(REPORT_SITE), ".");

    const site = reportSite();
    $("#pull-go").href = site ? site.url : "#reports";

    const list = $("#pull-status");
    list.textContent = "";
    for (const s of status) {
      let words = "No pull logged yet";
      if (s.last && s.due) words = "Pulled " + D.shortDay(s.last) + ". Due since " + D.shortDay(s.next) + ".";
      else if (s.last) words = "Pulled " + D.shortDay(s.last) + ". Next one " + D.shortDay(s.next) + ".";
      list.appendChild(el("li", { class: "row-item" }, el("div", { class: "row static" },
        el("span", { class: "row-main" }, el("span", { class: "row-title" }, C.bureauName(s.bureau)), el("span", { class: "row-sub" }, words)),
        s.due ? el("span", { class: "due-tag" }, D.icon("alert"), "Due") : null)));
    }

    $("#pull-add").hidden = open.pull === "new";
    const slot = $("#pull-new");
    slot.textContent = "";
    if (open.pull === "new") slot.appendChild(formFor("pull", () => pullForm(null)));

    $("#reminder-months").value = String(months);
    $("#calendar-note").textContent = "This saves a calendar file with an event that repeats every " + (months === 1 ? "month" : months + " months") +
      ", starting " + D.mediumDay(C.reminderStart(state.pulls, months, day)) + ". Open the file to add it to your calendar.";

    const pulls = $("#pull-list");
    pulls.textContent = "";
    for (const p of state.pulls.slice().reverse()) pulls.appendChild(pullRow(p));
    $("#pulls-empty").hidden = state.pulls.length > 0;
    $("#pulls-help").hidden = !state.pulls.length;
  }

  // A repeating all-day event, made here in the browser. The first one falls on the day the next pull is due.
  function calendarFile() {
    const day = C.today(), months = state.settings.reminderMonths;
    const site = reportSite();
    const body = C.icsText({
      start: C.reminderStart(state.pulls, months, day),
      months,
      summary: "Check my credit reports",
      description: "Pull your free credit reports, read them for anything wrong, and log the day in Credit." + (site ? "\n" + site.label + ": " + site.url : ""),
      url: site ? site.url : null,
      uid: "credit-reports-" + C.newId() + "@pantsonmyhead.com",
      stamp: new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z")
    });
    return new File([body], "credit-report-reminder.ics", { type: "text/calendar" });
  }

  // ---------- utilization ----------

  // A bar of how much of a limit is in use, with marks at 10% and 30%. Its sizes are SVG attributes.
  function meter(pct) {
    const svg = D.svgEl("svg", { class: "meter" + (pct > 100 ? " over" : ""), width: "100%", height: 10, role: "img", "aria-label": C.percent(pct) + " of the limit in use" });
    D.svgEl("rect", { class: "m-track", x: 0, y: 1, width: "100%", height: 8, rx: 4 }, svg);
    const w = Math.max(0, Math.min(100, pct));
    if (w > 0) D.svgEl("rect", { class: "m-fill", x: 0, y: 1, width: Math.max(w, 1.5).toFixed(2) + "%", height: 8, rx: 4 }, svg);
    for (const mark of [10, 30]) D.svgEl("line", { class: "m-mark", x1: mark + "%", x2: mark + "%", y1: 0, y2: 10 }, svg);
    return svg;
  }

  function payLines(m) {
    const out = [];
    if (m.over > 0) out.push("Over the limit by " + C.dollars(m.over) + ".");
    out.push(m.pay30 > 0 ? "Pay " + C.dollars(m.pay30) + " to reach 30%." : "At or under 30% now.");
    out.push(m.pay10 > 0 ? "Pay " + C.dollars(m.pay10) + " to reach 10%." : "At or under 10% now.");
    return out;
  }

  function cardForm(entry) {
    const form = el("form", { class: "entry-form card-form", novalidate: true, autocomplete: "off" });
    const name = el("input", { type: "text", class: "f-name", maxlength: C.MAX.cardName, autocomplete: "off", placeholder: "Blue travel card", required: true });
    const balance = el("input", { type: "text", inputmode: "decimal", class: "f-balance", maxlength: 12, autocomplete: "off", placeholder: "0", required: true });
    const limit = el("input", { type: "text", inputmode: "decimal", class: "f-limit", maxlength: 12, autocomplete: "off", placeholder: "0", required: true });
    const err = el("p", { class: "error", role: "alert", hidden: true });
    if (entry) {
      name.value = entry.name;
      balance.value = String(entry.balance);
      limit.value = String(entry.limit);
    }

    const remove = () => {
      const i = state.cards.findIndex(x => x.id === entry.id);
      if (i < 0) return;
      const gone = state.cards.splice(i, 1)[0];
      setOpen("card", null);
      commit();
      render();
      toast("Removed " + gone.name + ".", () => {
        state.cards.splice(Math.min(i, state.cards.length), 0, gone);
        commit();
        render();
      });
    };

    form.append(
      field("Nickname", name),
      el("div", { class: "pair" }, field("Balance", balance), field("Limit", limit)),
      el("p", { class: "note f-hint" }, "Whole dollars. A nickname you make up is all Credit needs."),
      err,
      formButtons(form, entry, remove, "card"));

    form.addEventListener("submit", ev => {
      ev.preventDefault();
      const fail = text => { err.textContent = text; err.hidden = false; };
      err.hidden = true;
      const nick = C.cleanText(name.value, C.MAX.cardName);
      if (!nick) return fail("Give the card a nickname.");
      // a long run of digits is a card number, and Credit never keeps one
      if (nick.replace(/[\s-]/g, "").match(/\d{8,}/)) return fail("That looks like a card number. Use a nickname you make up.");
      const bal = C.parseDollars(balance.value);
      if (bal === null) return fail("Type the balance in dollars, like 450.");
      const lim = C.parseDollars(limit.value);
      if (lim === null) return fail("Type the limit in dollars, like 3000. Type 0 for a card with no limit.");
      if (!entry && state.cards.length >= C.MAX.cards) return fail("That's the most cards Credit keeps. Remove one first.");
      const card = { id: entry ? entry.id : C.newId(), name: nick, balance: bal, limit: lim };
      const i = entry ? state.cards.findIndex(x => x.id === entry.id) : -1;
      if (i >= 0) state.cards[i] = card;
      else state.cards.push(card);
      setOpen("card", null);
      commit();
      render();
      toast(entry ? "Saved the change." : "Added " + nick + ".");
    });
    return form;
  }

  function cardRow(c) {
    const isOpen = open.card === c.id;
    const m = C.cardMath(c.balance, c.limit);
    const main = el("span", { class: "row-main" }, el("span", { class: "row-title" }, c.name));
    if (m.pct === null) {
      main.appendChild(el("span", { class: "row-sub" }, C.dollars(c.balance) + " balance, no limit"));
      main.appendChild(el("span", { class: "row-sub" }, "With no limit there's no percentage to work out."));
    } else {
      main.appendChild(el("span", { class: "row-sub" }, C.dollars(c.balance) + " of " + C.dollars(c.limit)));
      main.appendChild(meter(m.pct));
      for (const line of payLines(m)) main.appendChild(el("span", { class: "row-sub" + (line.indexOf("Over") === 0 ? " over-text" : "") }, line));
    }
    const b = el("button", { type: "button", class: "row card" + (isOpen ? " picked" : ""), "aria-expanded": String(isOpen) },
      main, el("span", { class: "row-value" }, C.percent(m.pct)));
    b.addEventListener("click", () => { setOpen("card", isOpen ? null : c.id); render(); });
    const li = el("li", { class: "row-item" }, b);
    if (isOpen) li.appendChild(formFor("card", () => cardForm(c)));
    return li;
  }

  function renderUtilization() {
    const total = $("#util-total");
    total.textContent = "";
    total.hidden = !state.cards.length;
    if (state.cards.length) {
      const t = C.totals(state.cards);
      total.appendChild(el("p", { class: "date" }, t.counted === state.cards.length ? "All cards" : "All cards with a limit"));
      if (t.pct === null) {
        total.appendChild(el("p", { class: "note" }, "Give a card a limit to see a total."));
      } else {
        total.appendChild(el("p", { class: "hero" }, el("span", { class: "hero-num", id: "util-total-pct" }, C.percent(t.pct)), el("span", { class: "hero-note" }, C.dollars(t.balance) + " of " + C.dollars(t.limit))));
        total.appendChild(meter(t.pct));
        total.appendChild(el("p", { class: "note marks" }, "The marks are at 10% and 30%."));
        for (const line of payLines(t)) total.appendChild(el("p", { class: line.indexOf("Over") === 0 ? "over-text" : "" }, line));
      }
      if (t.leftOut.length) total.appendChild(el("p", { class: "note left-out" }, "Left out of the total, with no limit: " + listWords(t.leftOut) + "."));
    }

    const list = $("#card-list");
    list.textContent = "";
    for (const c of state.cards) list.appendChild(cardRow(c));
    $("#cards-empty").hidden = state.cards.length > 0;
    $("#cards-help").hidden = !state.cards.length;
    $("#card-add").hidden = open.card === "new";
    const slot = $("#card-new");
    slot.textContent = "";
    if (open.card === "new") slot.appendChild(formFor("card", () => cardForm(null)));
  }

  // ---------- settings, backups and files ----------

  function renderSettings() {
    const last = state.settings.lastBackup;
    $("#backup-status").textContent = last ? "Last backup saved " + D.mediumDay(last) + "." : "No backup saved yet.";
    const errs = F.errors();
    $("#errors-status").textContent = errs.length
      ? plural(errs.length, "problem", "problems") + " noted on this device, the latest on " + errs[errs.length - 1].at + "."
      : "Nothing has gone wrong on this device.";
    $("#errors-buttons").hidden = !errs.length;
    if (errs.length) $("#errors-send").href = F.mailLink(errs[errs.length - 1]);
  }

  const backupFile = () => new File([C.backupText(state, C.today())], "credit-backup-" + C.today() + ".json", { type: "application/json" });
  const csvFile = () => new File([C.csvText(state)], "credit-" + C.today() + ".csv", { type: "text/csv" });

  // On a phone the share sheet is the dependable way to save a file (Save to Files, AirDrop, Mail).
  // Resolves true once the file was handed over, false if the person closed the share sheet.
  async function handOver(file) {
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        return true;
      } catch (e) {
        if (e && e.name === "AbortError") return false;
      }
    }
    const url = URL.createObjectURL(file);
    const link = el("a", { href: url, download: file.name });
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    return true;
  }

  async function saveBackup() {
    if (!(await handOver(backupFile()))) return;
    state.settings.lastBackup = C.today();
    state.settings.changed = false;
    persist();
    render();
  }

  // A backup file is read as data and nothing else: it is checked, cut down to the expected shape, and its
  // words only ever reach the page as text.
  async function restore(file) {
    let backup = null;
    try {
      if (file.size <= C.MAX.fileChars) backup = C.readBackup(await file.text());
    } catch (e) {
      backup = null;
    }
    if (!backup) return toast("That file isn't a Credit backup.");
    const fresh = C.freshFrom(state, backup.data);
    const parts = listWords([
      plural(fresh.scores.length, "score", "scores"),
      plural(fresh.pulls.length, "report pull", "report pulls"),
      plural(fresh.cards.length, "card", "cards")].concat(fresh.imports.length ? [plural(fresh.imports.length, "saved report", "saved reports")] : []));
    if (!window.confirm("Add " + parts + " from this backup" + (Object.keys(backup.settings).length ? " and use its settings" : "") + "?")) return;
    C.merge(state, backup);
    commit();
    render();
    toast("Restored " + parts + ".");
  }

  function eraseAll() {
    if (!window.confirm("Erase every score, report pull, card, saved report, and setting from this device? This can't be undone.")) return;
    C.erase();
    F.clearPdfs();
    F.clearErrors();
    state = C.blank();
    reading = null;
    for (const kind in open) setOpen(kind, null);
    historyShown = HISTORY_PAGE;
    render();
    toast("Everything is erased.");
  }

  // ---------- the guide ----------

  function renderGuide() {
    for (const p of G.PAGES) G.renderPage($("#" + p + "-page"), p);
    G.renderSection($("#free-score"), "scores", "free-score");
    G.renderSection($("#free-reports"), "reports", "free-reports");
    G.renderSection($("#what-to-check"), "reports", "what-to-check");
    G.renderSection($("#which-balance"), "utilization", "which-balance");
    const g = window.CreditGuide;
    $("#about-disclaimer").textContent = C.isObj(g) && typeof g.disclaimer === "string" ? g.disclaimer : "";
  }

  // ---------- moving between sections ----------

  function standalone() {
    return navigator.standalone === true || (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches);
  }

  // With no section in the address: Reports when reports are all that's saved, else Scores. boot.js agrees.
  const home = () => (!state.scores.length && (state.imports.length || state.pulls.length) ? "reports" : "scores");

  // The address says which section is showing (#reports) and, on a guide page, which part of it (#learn/bands).
  function showView() {
    const parts = location.hash.slice(1).split("/");
    const next = VIEWS.includes(parts[0]) ? parts[0] : parts[0] ? "scores" : home();
    const moved = next !== view;
    view = next;
    root.setAttribute("data-view", view);
    for (const a of document.querySelectorAll("[data-nav]")) {
      const on = a.dataset.nav === view || (a.dataset.nav === "guide" && G.PAGES.includes(view));
      if (on) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    }
    render();
    const part = parts[1] && /^[a-z0-9-]+$/.test(parts[1]) ? document.getElementById("g-" + view + "-" + parts[1]) : null;
    if (part) part.scrollIntoView();
    else if (moved) window.scrollTo(0, 0);
  }

  function render() {
    const day = C.today();
    renderScores(day);
    renderReports(day);
    renderUtilization();
    renderSettings();
    renderedDay = day;
  }

  // ---------- wiring ----------

  function start() {
    options($("#reminder-months"), C.REMINDER_CHOICES.map(n => [String(n), n === 1 ? "month" : n + " months"]));
    $("#install-hint").hidden = standalone();

    $("#score-add").addEventListener("click", () => startScore(null));
    buildSources();
    $("#score-get").addEventListener("click", () => { sourcesOpen = true; render(); });
    $("#pull-add").addEventListener("click", () => { setOpen("pull", "new"); render(); });
    $("#report-pick").addEventListener("click", () => $("#report-file").click());
    $("#report-file").addEventListener("change", ev => {
      const files = Array.from(ev.target.files || []);
      ev.target.value = "";
      readReports(files);
    });
    $("#pull-go").addEventListener("click", ev => {
      if (!reportSite()) ev.preventDefault();
      $("#pull-next").hidden = false;
    });
    $("#errors-clear").addEventListener("click", () => { F.clearErrors(); render(); });
    $("#card-add").addEventListener("click", () => { setOpen("card", "new"); render(); $("#card-new .f-name").focus(); });
    $("#history-more").addEventListener("click", () => { historyShown += HISTORY_PAGE; render(); });
    $("#toast-undo").addEventListener("click", () => {
      const undo = toastUndo;
      hideToast();
      if (undo) undo();
    });

    for (const b of document.querySelectorAll("#scores .range button")) {
      b.addEventListener("click", () => {
        state.settings.range = b.dataset.range;
        if (state.scores.length) persist();
        renderChart(C.today());
      });
    }

    $("#reminder-months").addEventListener("change", ev => {
      const n = Number(ev.target.value);
      if (!C.REMINDER_CHOICES.includes(n)) return;
      state.settings.reminderMonths = n;
      persist();
      render();
    });
    $("#calendar-add").addEventListener("click", () => handOver(calendarFile()));

    $("#backup-save").addEventListener("click", saveBackup);
    $("#backup-nudge-save").addEventListener("click", saveBackup);
    $("#export-csv").addEventListener("click", () => handOver(csvFile()));
    $("#backup-restore").addEventListener("click", () => $("#backup-file").click());
    $("#backup-file").addEventListener("change", ev => {
      const f = ev.target.files && ev.target.files[0];
      ev.target.value = "";
      if (f) restore(f);
    });
    $("#erase").addEventListener("click", eraseAll);

    G.onToast(toast);

    // a tap anywhere outside the chart closes its tooltip
    document.addEventListener("pointerdown", ev => {
      if (chart && !chart.host.contains(ev.target)) chart.hide();
    });

    let resizeTimer = null;
    window.addEventListener("resize", () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => renderChart(C.today()), 150);
    });

    // redraw when the day turns over, and when another tab of the app changes the log
    setInterval(() => { if (C.today() !== renderedDay) render(); }, 60000);
    document.addEventListener("visibilitychange", () => { if (!document.hidden && C.today() !== renderedDay) render(); });
    window.addEventListener("storage", ev => {
      if (ev.key !== C.KEY && ev.key !== null) return;
      state = C.load();
      for (const kind in open) setOpen(kind, null);
      render();
    });
    window.addEventListener("hashchange", showView);

    renderGuide();
    showView();

    if ("serviceWorker" in navigator && location.protocol !== "file:") {
      navigator.serviceWorker.register("sw.js", { scope: "./" }).catch(() => {});
    }
  }

  // for the tests in tests/index.html
  Object.assign(window.Credit, { render, renderGuide, showView, backupFile, csvFile, calendarFile, restore, chart: () => chart });
  Object.defineProperty(window.Credit, "state", { get: () => state });

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
