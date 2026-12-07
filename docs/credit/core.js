/* Credit core: the saved shape, calendar days, the sums, and the text of every file the app hands over.
   Nothing in this file draws on the page. Everything a person types lives in this browser's storage under one
   key; nothing is sent anywhere. */
(function () {
  "use strict";

  const KEY = "credit";
  const VERSION = 1;
  const DAY_MS = 864e5;
  const BUREAUS = ["equifax", "experian", "transunion"];
  const JOBS = ["freeze", "fraudAlert", "dispute"];
  const REMINDER_CHOICES = [1, 3, 4, 6, 12];      // months between report pulls
  const REMINDER_DEFAULT = 4;
  const RANGES = ["6m", "1y", "2y", "all"];
  const RANGE_MONTHS = { "6m": 6, "1y": 12, "2y": 24 };
  const BACKUP_FIRST_AFTER = 3;                   // days after the first entry before the first backup reminder
  const BACKUP_EVERY = 30;                        // days after a backup before the next reminder, if anything changed
  // the most a saved log or a backup file may hold; anything past these is dropped
  const MAX = { scores: 5000, pulls: 2000, cards: 100, id: 40, modelName: 40, source: 60, note: 200, cardName: 30,
    dollars: 9999999, fileChars: 4000000, imports: 60, importAccounts: 80, importInquiries: 80, lender: 40, status: 60,
    reportBytes: 30 * 1024 * 1024 };
  const KINDS = ["card", "loan", "mortgage", "collection", "other"];   // the kinds of account a report can show

  const isObj = v => !!v && typeof v === "object" && !Array.isArray(v);
  const isInt = v => typeof v === "number" && Number.isInteger(v);

  // ---------- the checked facts (official.js) ----------
  // Read each time they are needed, so the page always draws what the file holds now.

  const official = () => (isObj(window.CreditOfficial) ? window.CreditOfficial : {});

  function models() {
    const list = Array.isArray(official().models) ? official().models : [];
    return list.filter(m => isObj(m) && typeof m.id === "string" && typeof m.name === "string" && isInt(m.min) && isInt(m.max) && m.min < m.max);
  }
  const model = id => models().find(m => m.id === id) || null;

  function bureauName(id) {
    const b = official().bureaus;
    if (isObj(b) && isObj(b[id]) && typeof b[id].name === "string" && b[id].name) return b[id].name;
    return String(id).charAt(0).toUpperCase() + String(id).slice(1);
  }

  // The model's name as people know it; for Other, the name the person typed.
  function modelLabel(e) {
    if (e.model === "other") return e.modelName || "Other";
    const m = model(e.model);
    return m ? m.name : e.model;
  }

  // A band is drawn only when its numbers are whole numbers, so a half-filled entry never shows.
  function bandsOf(modelId) {
    const m = model(modelId);
    if (!m || !Array.isArray(m.bands)) return [];
    return m.bands.filter(b => isObj(b) && typeof b.name === "string" && b.name && isInt(b.min) && isInt(b.max) && b.min <= b.max);
  }

  // The band the model's maker gives a score, with the maker named. Null when the file holds none for it.
  function bandFor(modelId, score) {
    const m = model(modelId);
    if (!m || typeof m.maker !== "string" || !m.maker) return null;
    const b = bandsOf(modelId).find(x => score >= x.min && score <= x.max);
    return b ? { name: b.name, maker: m.maker } : null;
  }

  // A link out is followed only when it is https and its host is on the allowed list, or under one that is.
  function safeUrl(url) {
    if (typeof url !== "string") return null;
    let u;
    try { u = new URL(url); } catch (e) { return null; }
    if (u.protocol !== "https:" || u.username || u.password || u.port) return null;
    const hosts = Array.isArray(official().allowedHosts) ? official().allowedHosts : [];
    const host = u.hostname.toLowerCase();
    const ok = hosts.some(a => typeof a === "string" && /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(a) && (host === a || host.endsWith("." + a)));
    return ok ? u.href : null;
  }

  // ---------- days ----------
  // A day is its local calendar date, YYYY-MM-DD. No clock time is kept, so a day can never shift with the time zone.

  const pad = n => String(n).padStart(2, "0");
  const keyOf = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  const today = () => keyOf(new Date());

  function dateOf(key) {
    const p = key.split("-").map(Number);
    return new Date(p[0], p[1] - 1, p[2], 12);
  }

  function validDay(v) {
    if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
    const year = Number(v.slice(0, 4));
    return year >= 1900 && year <= 2200 && keyOf(dateOf(v)) === v;
  }

  function addDays(key, n) {
    const d = dateOf(key);
    d.setDate(d.getDate() + n);
    return keyOf(d);
  }

  // The same day of the month n months on; a month too short for it gives its last day (Jan 31 + 1 is Feb 28).
  function addMonths(key, n) {
    const p = key.split("-").map(Number);
    const first = new Date(p[0], p[1] - 1 + n, 1, 12);
    const last = new Date(first.getFullYear(), first.getMonth() + 1, 0, 12).getDate();
    first.setDate(Math.min(p[2], last));
    return keyOf(first);
  }

  function daysBetween(a, b) {
    return Math.round((dateOf(b) - dateOf(a)) / DAY_MS);
  }

  // ---------- the saved shape ----------

  function blankSettings() {
    return { reminderMonths: REMINDER_DEFAULT, range: "1y", lastBackup: null, firstSaved: null, changed: false };
  }

  function blank() {
    return { version: VERSION, scores: [], pulls: [], cards: [], imports: [], settings: blankSettings() };
  }

  function newId() {
    const bytes = new Uint8Array(9);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
  }
  const validId = v => typeof v === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(v);

  // One line of plain text: control characters out, runs of space down to one, cut to a length.
  function cleanText(v, max) {
    if (typeof v !== "string") return "";
    const flat = v.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, " ").replace(/\s+/g, " ").trim();
    return Array.from(flat).slice(0, max).join("").trim();
  }

  function tidyScore(x) {
    if (!isObj(x) || !validId(x.id) || !validDay(x.date) || !BUREAUS.includes(x.bureau)) return null;
    const m = model(x.model);
    if (!m || !isInt(x.score) || x.score < m.min || x.score > m.max) return null;
    const e = { id: x.id, date: x.date, bureau: x.bureau, model: m.id, score: x.score };
    if (m.id === "other") {
      const name = cleanText(x.modelName, MAX.modelName);
      if (name) e.modelName = name;
    }
    const source = cleanText(x.source, MAX.source);
    if (source) e.source = source;
    const note = cleanText(x.note, MAX.note);
    if (note) e.note = note;
    return e;
  }

  function tidyPull(x) {
    if (!isObj(x) || !validId(x.id) || !validDay(x.date) || !BUREAUS.includes(x.bureau)) return null;
    return { id: x.id, date: x.date, bureau: x.bureau };
  }

  function tidyCard(x) {
    if (!isObj(x) || !validId(x.id)) return null;
    const name = cleanText(x.name, MAX.cardName);
    const whole = n => isInt(n) && n >= 0 && n <= MAX.dollars;
    if (!name || !whole(x.balance) || !whole(x.limit)) return null;
    const card = { id: x.id, name, balance: x.balance, limit: x.limit };
    // a card made from a report remembers the lender it came from, so the next report updates it
    if (typeof x.from === "string" && /^[A-Z0-9]{1,40}$/.test(x.from)) card.from = x.from;
    return card;
  }

  // ---------- reports read from a file ----------
  // What a report said, as far as Credit keeps it: lenders, kinds, balances, limits, opened days, statuses,
  // and hard inquiries. No account numbers, no addresses, no Social Security number, no birth date.

  const dollarsOrNull = n => (isInt(n) && n >= 0 && n <= MAX.dollars ? n : null);

  function tidyAccount(x) {
    if (!isObj(x)) return null;
    const name = cleanText(x.name, MAX.lender);
    if (!name || !KINDS.includes(x.kind)) return null;
    const limit = dollarsOrNull(x.limit);
    return {
      name, kind: x.kind, open: x.open === true, balance: dollarsOrNull(x.balance), limit: limit > 0 ? limit : null,
      opened: validDay(x.opened) ? x.opened : null, status: cleanText(x.status, MAX.status), late: x.late === true
    };
  }

  function tidyInquiry(x) {
    if (!isObj(x) || !validDay(x.date)) return null;
    const name = cleanText(x.name, MAX.lender);
    return name ? { name, date: x.date } : null;
  }

  function tidyImport(x) {
    if (!isObj(x) || !validId(x.id) || !BUREAUS.includes(x.bureau) || !validDay(x.date) || !validDay(x.saved)) return null;
    const some = (raw, max, each) => (Array.isArray(raw) ? raw.slice(0, max).map(each).filter(Boolean) : []);
    return {
      id: x.id, bureau: x.bureau, date: x.date, saved: x.saved,
      accounts: some(x.accounts, MAX.importAccounts, tidyAccount),
      inquiries: some(x.inquiries, MAX.importInquiries, tidyInquiry),
      publicRecords: isInt(x.publicRecords) && x.publicRecords >= 0 && x.publicRecords < 1000 ? x.publicRecords : null
    };
  }

  // The saved report from the same bureau just before this one, to compare with. Null when there is none.
  function previousImport(imports, rep) {
    let best = null;
    for (const r of imports) {
      if (r.bureau !== rep.bureau || r.id === rep.id || r.date > rep.date) continue;
      if (r.date === rep.date && r.saved >= (rep.saved || "9999")) continue;
      if (!best || r.date > best.date || (r.date === best.date && r.saved > best.saved)) best = r;
    }
    return best;
  }

  // A lender's name as a key: capital letters and digits only.
  const lenderKey = name => String(name || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 40);

  // The card a report's account belongs to: the one made from that lender, else one whose name is the lender's
  // name or starts the same way (CAPITAL ONE and CAPITAL ONE BANK USA NA are one card). Null when none is.
  function cardFor(cards, account) {
    const k = lenderKey(account.name);
    if (!k) return null;
    const near = c => {
      const n = lenderKey(c.name), f = c.from || "";
      const same = (a, b) => a.length >= 6 && b.length >= 6 && (a.indexOf(b) === 0 || b.indexOf(a) === 0);
      return f === k || same(f, k) || n === k || same(n, k);
    };
    const hits = cards.filter(near);
    if (hits.length === 1) return hits[0];
    return hits.find(c => c.limit === account.limit) || null;
  }

  // Open credit cards on a report with a limit: what they would do to the cards list. Returns the updated
  // cards and words for each change; the list passed in is not changed.
  function cardsFromReport(cards, rep) {
    const next = cards.map(c => Object.assign({}, c));
    const notes = [];
    for (const a of rep.accounts) {
      if (a.kind !== "card" || !a.open || !(a.limit > 0) || a.balance === null) continue;
      const have = cardFor(next, a);
      if (have) {
        if (have.balance !== a.balance || have.limit !== a.limit) notes.push(have.name);
        have.balance = Math.min(a.balance, MAX.dollars);
        have.limit = Math.min(a.limit, MAX.dollars);
        if (!have.from) have.from = lenderKey(a.name);
      } else if (next.length < MAX.cards) {
        const name = cleanText(a.name, MAX.cardName);
        next.push({ id: newId(), name, balance: a.balance, limit: a.limit, from: lenderKey(a.name) });
        notes.push(name);
      }
    }
    return { cards: next, changed: notes };
  }

  function tidyList(raw, max, each) {
    const out = [], seen = new Set();
    if (!Array.isArray(raw)) return out;
    for (const x of raw) {
      if (out.length >= max) break;
      const e = each(x);
      if (!e || seen.has(e.id)) continue;
      seen.add(e.id);
      out.push(e);
    }
    return out;
  }

  const byDate = (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0);

  function tidySettings(raw) {
    const s = blankSettings();
    if (!isObj(raw)) return s;
    if (REMINDER_CHOICES.includes(raw.reminderMonths)) s.reminderMonths = raw.reminderMonths;
    if (RANGES.includes(raw.range)) s.range = raw.range;
    if (validDay(raw.lastBackup)) s.lastBackup = raw.lastBackup;
    if (validDay(raw.firstSaved)) s.firstSaved = raw.firstSaved;
    s.changed = raw.changed === true;
    return s;
  }

  // Whatever comes in (the saved log, or a backup file someone picked), only the expected shape comes out:
  // known fields of the right type, text cut to length, lists cut to a count. Anything else is dropped.
  function tidy(raw) {
    const s = blank();
    if (!isObj(raw)) return s;
    s.scores = tidyList(raw.scores, MAX.scores, tidyScore).sort(byDate);
    s.pulls = tidyList(raw.pulls, MAX.pulls, tidyPull).sort(byDate);
    s.cards = tidyList(raw.cards, MAX.cards, tidyCard);
    s.imports = tidyList(raw.imports, MAX.imports, tidyImport).sort(byDate);
    s.settings = tidySettings(raw.settings);
    return s;
  }

  function load() {
    try { return tidy(JSON.parse(localStorage.getItem(KEY))); } catch (e) { return blank(); }
  }

  function save(state) {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      return true;
    } catch (e) {
      return false;
    }
  }

  function erase() {
    try { localStorage.removeItem(KEY); } catch (e) { /* nothing to remove */ }
  }

  // Called with every change to the entries, so the backup reminder knows there is something new to keep.
  function touch(state, day) {
    if (!state.settings.firstSaved) state.settings.firstSaved = day;
    state.settings.changed = true;
  }

  // ---------- scores ----------

  // One series is one bureau and model. Two Other models with different names are two series.
  function seriesKey(e) {
    return e.bureau + "/" + e.model + (e.model === "other" ? "/" + (e.modelName || "").toLowerCase() : "");
  }

  // Every series with its entries, oldest first. scores must already be in date order.
  function seriesList(scores) {
    const map = new Map();
    for (const e of scores) {
      const k = seriesKey(e);
      if (!map.has(k)) map.set(k, { key: k, bureau: e.bureau, model: e.model, modelName: e.modelName || "", entries: [] });
      map.get(k).entries.push(e);
    }
    const order = models().map(m => m.id);
    return Array.from(map.values()).sort((a, b) =>
      BUREAUS.indexOf(a.bureau) - BUREAUS.indexOf(b.bureau) ||
      order.indexOf(a.model) - order.indexOf(b.model) ||
      a.modelName.localeCompare(b.modelName));
  }

  const seriesLabel = s => bureauName(s.bureau) + ", " + modelLabel(s);

  // The newest score of each series, the one before it, and the change between them.
  function latest(scores) {
    return seriesList(scores).map(s => {
      const n = s.entries.length;
      const entry = s.entries[n - 1], prev = n > 1 ? s.entries[n - 2] : null;
      return { series: s, entry, prev, change: prev ? entry.score - prev.score : null };
    });
  }

  // The days the chart covers. A range never reaches back before the first score, and never shows less than a month.
  function chartWindow(scores, range, day) {
    if (!scores.length) return null;
    const first = scores[0].date, last = scores[scores.length - 1].date;
    const end = last > day ? last : day;
    const wanted = RANGE_MONTHS[range] ? addMonths(day, -RANGE_MONTHS[range]) : first;
    let start = wanted < first ? first : wanted;
    if (daysBetween(start, end) < 30) start = addDays(end, -30);
    return { start, end, entries: scores.filter(e => e.date >= start && e.date <= end) };
  }

  // ---------- report pulls ----------

  // For each bureau: the last pull, the day the next one is due, and whether it is due now. A bureau never
  // logged counts as due once any pull has been logged, so the reminder starts with the first use of Reports.
  function pullStatus(pulls, months, day) {
    const any = pulls.length > 0;
    return BUREAUS.map(bureau => {
      let last = null;
      for (const p of pulls) if (p.bureau === bureau && (!last || p.date > last)) last = p.date;
      const next = last ? addMonths(last, months) : null;
      return { bureau, last, next, due: last ? next <= day : any };
    });
  }

  // The first day of the calendar event: the next day a pull is due, or today when one is due already.
  // The 29th to the 31st move to the 1st of the next month, since a monthly event skips months without its day.
  function reminderStart(pulls, months, day) {
    let first = null;
    for (const s of pullStatus(pulls, months, day)) if (s.next && (!first || s.next < first)) first = s.next;
    if (!first || first < day) first = day;
    const d = dateOf(first);
    if (d.getDate() > 28) return keyOf(new Date(d.getFullYear(), d.getMonth() + 1, 1, 12));
    return first;
  }

  // ---------- the calendar file ----------

  const icsEscape = s => String(s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

  // A calendar file keeps each line to 75 bytes; a longer one carries on, on a new line that starts with a space.
  function icsFold(line) {
    const enc = new TextEncoder();
    let out = "", cur = "", bytes = 0;
    for (const ch of line) {
      const n = enc.encode(ch).length;
      if (bytes + n > 75) { out += cur + "\r\n"; cur = " "; bytes = 1; }
      cur += ch;
      bytes += n;
    }
    return out + cur;
  }

  // o: { start, months, summary, description, url, uid, stamp }. An all-day event that repeats every so many months,
  // with a reminder at 9 in the morning. stamp is the moment the file was made, which the format asks for.
  function icsText(o) {
    const day = key => key.replace(/-/g, "");
    const lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//pantsonmyhead.com//Credit//EN",
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH",
      "BEGIN:VEVENT",
      "UID:" + o.uid,
      "DTSTAMP:" + o.stamp,
      "DTSTART;VALUE=DATE:" + day(o.start),
      "DTEND;VALUE=DATE:" + day(addDays(o.start, 1)),
      "RRULE:FREQ=MONTHLY;INTERVAL=" + o.months,
      "SUMMARY:" + icsEscape(o.summary),
      "DESCRIPTION:" + icsEscape(o.description)
    ];
    if (o.url) lines.push("URL:" + o.url);
    lines.push(
      "TRANSP:TRANSPARENT",
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      "DESCRIPTION:" + icsEscape(o.summary),
      "TRIGGER:PT9H",
      "END:VALARM",
      "END:VEVENT",
      "END:VCALENDAR");
    return lines.map(icsFold).join("\r\n") + "\r\n";
  }

  // ---------- utilization ----------

  // balance and limit in whole dollars. With no limit there is no percentage and nothing to work out.
  function cardMath(balance, limit) {
    if (!(limit > 0)) return { pct: null, over: 0, pay30: null, pay10: null };
    return {
      pct: (balance / limit) * 100,
      over: Math.max(0, balance - limit),
      pay30: Math.max(0, balance - Math.floor((limit * 30) / 100)),
      pay10: Math.max(0, balance - Math.floor((limit * 10) / 100))
    };
  }

  // Every card with a limit, added up. Cards with no limit are left out and named.
  function totals(cards) {
    let balance = 0, limit = 0;
    const leftOut = [];
    for (const c of cards) {
      if (c.limit > 0) { balance += c.balance; limit += c.limit; }
      else leftOut.push(c.name);
    }
    return Object.assign({ balance, limit, leftOut, counted: cards.length - leftOut.length }, cardMath(balance, limit));
  }

  function percent(p) {
    if (p === null) return "";
    const r = Math.round(p * 10) / 10;
    if (p > 0 && r === 0) return "Under 0.1%";
    return (Number.isInteger(r) ? String(r) : r.toFixed(1)) + "%";
  }

  const dollars = n => "$" + n.toLocaleString("en-US");

  // What a person types for an amount: digits, with or without a dollar sign, commas or cents. Cents round off.
  function parseDollars(text) {
    if (typeof text !== "string") return null;
    const t = text.replace(/[$,\s]/g, "");
    if (!/^\d{1,9}(\.\d{1,2})?$/.test(t)) return null;
    const n = Math.round(Number(t));
    return n <= MAX.dollars ? n : null;
  }

  // ---------- the files ----------

  function backupText(state, day) {
    return JSON.stringify({
      app: KEY,
      version: VERSION,
      saved: day,
      scores: state.scores,
      pulls: state.pulls,
      cards: state.cards,
      imports: state.imports,
      settings: { reminderMonths: state.settings.reminderMonths, range: state.settings.range }
    }, null, 2);
  }

  // A backup file's text, checked. Null unless it is a Credit backup; what comes back has been through tidy,
  // so nothing in it is anything but the expected fields.
  function readBackup(text) {
    if (typeof text !== "string" || text.length > MAX.fileChars) return null;
    let raw;
    try { raw = JSON.parse(text); } catch (e) { return null; }
    if (!isObj(raw) || raw.app !== KEY) return null;
    if (!Array.isArray(raw.scores) || !Array.isArray(raw.pulls) || !Array.isArray(raw.cards)) return null;
    // Only the two settings a backup carries, and only when each is one of the choices the app offers.
    const settings = {};
    if (isObj(raw.settings)) {
      if (REMINDER_CHOICES.includes(raw.settings.reminderMonths)) settings.reminderMonths = raw.settings.reminderMonths;
      if (RANGES.includes(raw.settings.range)) settings.range = raw.settings.range;
    }
    return { data: tidy(raw), settings };
  }

  // The backup's entries that are not here yet. The same id is the same entry. When there is more than the
  // log has room for, the newest scores and pulls are the ones that come in.
  function freshFrom(state, incoming) {
    const pick = (have, got, max, newestLast) => {
      const ids = new Set(have.map(e => e.id));
      const fresh = got.filter(e => !ids.has(e.id));
      const room = Math.max(0, max - have.length);
      if (fresh.length <= room) return fresh;
      return newestLast ? fresh.slice(fresh.length - room) : fresh.slice(0, room);
    };
    return {
      scores: pick(state.scores, incoming.scores, MAX.scores, true),
      pulls: pick(state.pulls, incoming.pulls, MAX.pulls, true),
      cards: pick(state.cards, incoming.cards, MAX.cards, false),
      imports: pick(state.imports, incoming.imports, MAX.imports, true)
    };
  }

  // Adds a backup's new entries to what is here and takes its settings.
  function merge(state, backup) {
    const fresh = freshFrom(state, backup.data);
    state.scores = state.scores.concat(fresh.scores).sort(byDate);
    state.pulls = state.pulls.concat(fresh.pulls).sort(byDate);
    state.cards = state.cards.concat(fresh.cards);
    state.imports = state.imports.concat(fresh.imports).sort(byDate);
    if (backup.settings.reminderMonths) state.settings.reminderMonths = backup.settings.reminderMonths;
    if (backup.settings.range) state.settings.range = backup.settings.range;
    return fresh;
  }

  // One cell of a CSV file. A cell that starts like a formula gets a leading apostrophe, so a spreadsheet shows
  // a typed name as text and never works it out.
  function csvCell(v) {
    let s = v === undefined || v === null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  // One file, one row for each score, report pull and card, told apart by the type column.
  function csvText(state) {
    const rows = [["type", "date", "bureau", "model", "score", "source", "note", "card", "balance", "limit"]];
    for (const e of state.scores) rows.push(["score", e.date, bureauName(e.bureau), modelLabel(e), e.score, e.source || "", e.note || "", "", "", ""]);
    for (const p of state.pulls) rows.push(["report pull", p.date, bureauName(p.bureau), "", "", "", "", "", "", ""]);
    for (const c of state.cards) rows.push(["card", "", "", "", "", "", "", c.name, c.balance, c.limit]);
    return rows.map(r => r.map(csvCell).join(",")).join("\n") + "\n";
  }

  // Whether to remind about a backup: a few days after the first entry when none was ever saved, and a month
  // after the last one when something has changed since.
  function backupDue(state, day) {
    const st = state.settings;
    if (!(state.scores.length + state.pulls.length + state.cards.length + state.imports.length)) return null;
    if (!st.lastBackup) {
      if (!st.firstSaved || daysBetween(st.firstSaved, day) < BACKUP_FIRST_AFTER) return null;
      return { never: true, days: null };
    }
    const days = daysBetween(st.lastBackup, day);
    return st.changed && days >= BACKUP_EVERY ? { never: false, days } : null;
  }

  window.Credit = window.Credit || {};
  window.Credit.core = {
    KEY, VERSION, BUREAUS, KINDS, JOBS, REMINDER_CHOICES, REMINDER_DEFAULT, RANGES, MAX,
    isObj, isInt, official, models, model, bureauName, modelLabel, bandsOf, bandFor, safeUrl,
    keyOf, today, dateOf, validDay, addDays, addMonths, daysBetween,
    blank, newId, validId, cleanText, tidy, load, save, erase, touch, byDate,
    seriesKey, seriesList, seriesLabel, latest, chartWindow,
    pullStatus, reminderStart, icsEscape, icsFold, icsText,
    cardMath, totals, percent, dollars, parseDollars,
    backupText, readBackup, freshFrom, merge, csvCell, csvText, backupDue,
    tidyImport, previousImport, lenderKey, cardFor, cardsFromReport
  };
})();
