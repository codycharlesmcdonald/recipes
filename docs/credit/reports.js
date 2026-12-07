/* Credit reports: reads the lines of a credit report file (from pdftext.js) into a short list of what the
   report says: each account's lender, kind, whether it is open, balance, limit, the day it was opened, its
   status and whether it shows a late payment, and the hard inquiries. Then it can say what changed since the
   last report from the same bureau.

   It keeps no account numbers, no Social Security number, no birth date and no addresses: those lines are
   read past and dropped. Nothing here draws on the page or saves anything. The report layouts it knows are the
   free annual reports from Equifax, Experian and TransUnion as each bureau's site saved them in December 2026.

   Credit.reports.read(pages) -> report or { error }   where pages are arrays of lines
   Credit.reports.changes(older, newer) -> [{ kind, text }]
*/
(function () {
  "use strict";

  const MAX = { accounts: 80, inquiries: 80, name: 40, status: 60 };
  const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };

  const pad = n => String(n).padStart(2, "0");
  const flat = s => String(s || "").replace(/\s+/g, " ").trim();
  const cut = (s, n) => Array.from(flat(s)).slice(0, n).join("").trim();

  // "07/08/2023" or "Dec 7, 2026" or "December 07, 2026" -> "2023-07-08"; anything else null
  function day(text) {
    const t = flat(text);
    let m = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(t);
    if (m) return valid(+m[3], +m[1], +m[2]);
    m = /\b([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2}),\s*(\d{4})/.exec(t);
    if (m && MONTHS[m[1].toLowerCase()]) return valid(+m[3], MONTHS[m[1].toLowerCase()], +m[2]);
    return null;
  }
  function valid(y, mo, d) {
    if (y < 1950 || y > 2200 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    const dt = new Date(y, mo - 1, d, 12);
    return dt.getMonth() === mo - 1 ? y + "-" + pad(mo) + "-" + pad(d) : null;
  }

  // "$3,000" -> 3000; "-", "", "$" -> null. Cents round off.
  function money(text) {
    const m = /\$\s*([\d,]+(?:\.\d{1,2})?)/.exec(String(text || ""));
    if (!m) return null;
    const n = Math.round(Number(m[1].replace(/,/g, "")));
    return Number.isFinite(n) && n <= 99999999 ? n : null;
  }

  // What sort of account a type line describes
  function kindOf(text) {
    const t = String(text || "").toLowerCase();
    if (/collection/.test(t)) return "collection";
    if (/mortgage|real estate|home equity|heloc/.test(t)) return "mortgage";
    if (/credit card|revolving|charge card|secured card|line of credit|flexible spending|credit line/.test(t)) return "card";
    if (/installment|loan|student|education|auto|unsecured|secured|lease|bnpl/.test(t)) return "loan";
    return "other";
  }

  // A status that says a payment was late, or worse
  function lateIn(text) {
    const t = String(text || "").toLowerCase();
    if (/never late|not late|pays? as agreed|paid as agreed|current account|^current\b|paid or paying as agreed/.test(t) &&
      !/was \d+ days|past due|late \d|days late|collection|charge/.test(t.replace(/never late|not late/g, ""))) return false;
    return /late|past due|delinquen|collection|charge[- ]?off|charged off|derog|repossess|foreclos|bankrupt|default|settled/.test(t);
  }

  const closedIn = text => /closed|paid off|transferred|sold|refinanced/i.test(String(text || ""));

  function account(o) {
    const name = cut(o.name, MAX.name);
    if (!name) return null;
    return {
      name,
      kind: o.kind,
      open: !!o.open,
      balance: Number.isInteger(o.balance) ? o.balance : null,
      limit: Number.isInteger(o.limit) && o.limit > 0 ? o.limit : null,
      opened: o.opened || null,
      status: cut(o.status, MAX.status),
      late: !!o.late
    };
  }

  // ---------- Experian ----------
  // "Label Value" on one line; each account starts at "Account Info" and its fields end at "Payment History".

  const EX_LABELS = ["Account Name", "Account Type", "Responsibility", "Date Opened", "Status Updated", "Status",
    "Balance Updated", "Balance", "Recent Payment", "Monthly Payment", "Credit Limit", "Original Balance",
    "Highest Balance", "Terms", "On Record Until", "Date Closed"];

  function experian(lines) {
    const all = lines.join("\n");
    const rep = { bureau: "experian", date: day((/Date Generated\s+(.+)/.exec(all) || [])[1]), accounts: [], inquiries: [], publicRecords: null };
    const pr = /(\d+)\s+Public Records/.exec(all);
    if (pr) rep.publicRecords = Number(pr[1]);
    else if (/No public records reported/i.test(all)) rep.publicRecords = 0;

    for (let i = 0; i < lines.length; i++) {
      if (lines[i].trim() !== "Account Info") continue;
      const f = {};
      for (let j = i + 1; j < lines.length && j < i + 40; j++) {
        const line = lines[j].trim();
        if (line === "Payment History" || line === "Account Info") break;
        for (const label of EX_LABELS) {
          if (line === label || line.startsWith(label + " ")) {
            if (!(label in f)) f[label] = line.slice(label.length).trim();
            break;
          }
        }
      }
      const status = f.Status || "";
      const a = account({
        name: f["Account Name"],
        kind: kindOf(f["Account Type"]),
        open: !closedIn(status) && !/^paid\b/i.test(status),
        balance: money(f.Balance),
        limit: money(f["Credit Limit"]),
        opened: day(f["Date Opened"]),
        status: status.replace(/\.$/, ""),
        late: lateIn(status)
      });
      if (a && rep.accounts.length < MAX.accounts) rep.accounts.push(a);
    }

    // Hard inquiries: the name sits on the line before "Inquired on", the date on that line or the next
    const hs = lines.findIndex(l => l.trim() === "Hard Inquiries");
    const he = lines.findIndex((l, k) => k > hs && /^Soft Inquiries$|^Personal Statement|^Contact Us/.test(l.trim()));
    if (hs >= 0) {
      for (let k = hs + 1; k < (he < 0 ? lines.length : he); k++) {
        if (!/^Inquired on\b/.test(lines[k].trim())) continue;
        const d = day(lines[k]) || day(lines[k + 1] || "");
        const name = cut(lines[k - 1], MAX.name);
        if (d && name && rep.inquiries.length < MAX.inquiries) rep.inquiries.push({ name, date: d });
      }
    }
    return rep;
  }

  // ---------- TransUnion ----------
  // Each label on its own line, its value on the next line or lines. Accounts start at "Account Name Account Number".

  const TU_LABELS = ["Address", "Phone", "Monthly Payment", "Date Opened", "Responsibility", "Account Type", "Loan Type",
    "Balance", "Date Updated", "Payment Received", "Last Payment Made", "Original Creditor", "Pay Status", "Terms",
    "Date Closed", "High Balance", "High Balance (Hist.)", "Credit Limit", "Credit Limit (Hist.)", "Remarks",
    "Original Amount", "Past Due", "Estimated month and year that this item will be removed", "Date Placed for Collection"];

  // the account number at the end of the name line, masked or not, comes off
  function tuName(line) {
    const words = flat(line).split(" ");
    while (words.length > 1 && /\*{2,}|^[\dX*-]{4,}$|\d{4,}/.test(words[words.length - 1])) words.pop();
    return words.join(" ");
  }

  // "Credit limit of $200 from 06/2024 to 11/2026", maybe several: the one that runs latest
  function histLimit(text) {
    let best = null, end = "";
    const re = /\$([\d,]+)\s+from\s+(\d{2})\/(\d{4})\s+to\s+(\d{2})\/(\d{4})/g;
    let m;
    while ((m = re.exec(String(text || "")))) {
      const e = m[5] + m[4];
      if (e >= end) { end = e; best = Number(m[1].replace(/,/g, "")); }
    }
    return best;
  }

  function transunion(lines) {
    const t = lines.map(l => l.trim());
    const all = t.join("\n");
    const created = t.findIndex(l => /^Date Created:?$/.test(l));
    const rep = {
      bureau: "transunion",
      date: created >= 0 ? day(t[created + 1]) : day((/Date Created:?\s*(\S+)/.exec(all) || [])[1]),
      accounts: [], inquiries: [], publicRecords: null
    };
    const inqAt = t.findIndex(l => l === "Inquiries" || l === "Regular Inquiries");
    const prAt = t.findIndex(l => l === "Public Records");
    rep.publicRecords = prAt >= 0 ? null : 0;   // the section is only there when there is something in it

    let adverse = false;
    for (let i = 0; i < t.length && (inqAt < 0 || i < inqAt); i++) {
      if (/^(Adverse Accounts|Accounts with Adverse Information)/i.test(t[i])) adverse = true;
      if (/^Satisfactory Accounts$/i.test(t[i])) adverse = false;
      if (t[i] !== "Account Name Account Number") continue;
      const f = {};
      let label = null;
      for (let j = i + 2; j < t.length && j < i + 80; j++) {
        const line = t[j];
        if (line === "Account Name Account Number" || line === "Payment History" || line === "Inquiries") break;
        if (/^\d+ \/ \d+$/.test(line)) continue;   // page number
        const hit = TU_LABELS.find(L => line === L);
        if (hit) { label = hit; if (!(hit in f)) f[hit] = ""; continue; }
        if (label) f[label] = flat(f[label] + " " + line);
      }
      const status = f["Pay Status"] || "";
      const closed = !!day(f["Date Closed"]) || closedIn(status) || /closed/i.test(f.Remarks || "");
      const a = account({
        name: tuName(t[i + 1]),
        kind: kindOf((f["Loan Type"] || "") + " " + (f["Account Type"] || "")),
        open: !closed,
        balance: money(f.Balance),
        limit: money(f["Credit Limit"]) !== null ? money(f["Credit Limit"]) : histLimit(f["Credit Limit (Hist.)"]),
        opened: day(f["Date Opened"]),
        status,
        late: adverse || /^>|<$/.test(status) || lateIn(status)
      });
      if (a && rep.accounts.length < MAX.accounts) rep.accounts.push(a);
    }

    // Regular inquiries are the hard ones: "NAME 10/25/2026" lines up to the next kind of inquiry
    const rs = t.findIndex(l => l === "Regular Inquiries");
    if (rs >= 0) {
      for (let k = rs + 1; k < t.length; k++) {
        if (/^(Promotional Inquiries|Account Review Inquiries|Collection Inquiries|Employment Inquiries|Public Records|Consumer Statement)/.test(t[k])) break;
        const m = /^(.+?)\s+((?:\d{2}\/\d{2}\/\d{4}\s*)+)$/.exec(t[k]);
        if (!m || /^Name Requested On/.test(t[k])) continue;
        for (const d of m[2].trim().split(/\s+/)) {
          const when = day(d);
          if (when && rep.inquiries.length < MAX.inquiries) rep.inquiries.push({ name: cut(m[1], MAX.name), date: when });
        }
      }
    }
    return rep;
  }

  // ---------- Equifax ----------
  // An account starts at the line with "Date Reported:" and "Balance:"; the lender is the line before it.

  function equifax(lines) {
    // the header Equifax puts at the top of each page breaks the flow, so it comes out first
    const t = [], indented = [];
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (/Page \d+ of \d+/.test(line)) {
        let k = i + 1;
        while (k < lines.length && k <= i + 6 && !/^Confirmation #/.test(lines[k].trim())) k++;
        if (k < lines.length && k <= i + 6) i = k;
        continue;
      }
      t.push(line);
      indented.push(/^\s{6,}\S/.test(lines[i]));   // the lender's name is the one line set in from the left
    }
    const all = t.join("\n");
    const rep = {
      bureau: "equifax",
      date: day((/Report Date\s+(.+)/.exec(all) || [])[1]) || day((/^Date:\s*(.+)$/m.exec(all) || [])[1]),
      accounts: [], inquiries: [], publicRecords: null
    };

    for (let i = 1; i < t.length; i++) {
      if (!/Date Reported:/.test(t[i]) || !/Balance:/.test(t[i])) continue;
      let at = i - 1;
      for (let k = i - 1; k >= Math.max(0, i - 4); k--) if (indented[k]) { at = k; break; }
      let name = t[at];
      const closedName = / - Closed$/i.test(name);
      name = name.replace(/ - Closed$/i, "");
      let end = i + 1;
      while (end < t.length && end < i + 9 && !/Date Reported:/.test(t[end])) end++;
      const block = t.slice(i, end).join("\n");   // up to the next account, so its fields never leak into this one
      const grab = re => { const m = re.exec(block); return m ? m[1].trim() : ""; };
      const status = grab(/\|\s*Status:\s*([^\n|]*)/);
      const type = grab(/Loan\/Account Type:\s*([^\n|]*)/);
      const closedOn = day(grab(/Date Closed:\s*(\d{2}\/\d{2}\/\d{4})/));
      const firstLate = day(grab(/Date of 1st Delinquency:\s*(\d{2}\/\d{2}\/\d{4})/));
      const a = account({
        name,
        kind: kindOf(type),
        open: !closedName && !closedOn && !closedIn(status),
        balance: money(grab(/Balance:\s*(\$[\d,.]+)/)),
        limit: money(grab(/Credit Limit:\s*(\$[\d,.]+)/)),
        opened: day(grab(/Date Opened:\s*(\d{2}\/\d{2}\/\d{4})/)),
        status,
        late: !!firstLate || lateIn(status)
      });
      if (a && rep.accounts.length < MAX.accounts) rep.accounts.push(a);
    }

    // Inquiries: a company name, its address and phone, then "Hard 05/15/2026" or "Soft ..." with more dates after
    const is = t.findIndex(l => /^Company Information\s+Inquiry Type/.test(l));
    if (is >= 0) {
      let name = null;
      for (let k = is + 1; k < t.length; k++) {
        const line = t[k];
        if (/^A Summary of Your Rights|^Para informaci|^Prepared for:/.test(line)) break;
        const m = /^(Hard|Soft)\s+(.*)$/.exec(line);
        if (m) {
          let dates = m[2];
          while (k + 1 < t.length && /^(\d{2}\/\d{2}\/\d{4},?\s*)+$/.test(t[k + 1])) dates += " " + t[++k];
          if (m[1] === "Hard" && name) {
            for (const d of dates.match(/\d{2}\/\d{2}\/\d{4}/g) || []) {
              if (rep.inquiries.length < MAX.inquiries) rep.inquiries.push({ name: cut(name, MAX.name), date: day(d) });
            }
          }
          name = null;
          continue;
        }
        if (name === null && line && !/^Phone:/.test(line)) name = line;
      }
    }
    return rep;
  }

  // ---------- which bureau ----------

  function bureauOf(lines) {
    const head = lines.slice(0, 400).join("\n");
    if (/Your TransUnion Credit Report|transunion\.com\/dispute/i.test(head)) return "transunion";
    if (/EFX-ACR|equifax\.com\/personal|888-EQUIFAX/i.test(head)) return "equifax";
    if (/Date Generated/.test(head) && /Report Number/.test(head)) return "experian";
    const count = w => (head.match(new RegExp(w, "gi")) || []).length;
    const c = { equifax: count("equifax"), experian: count("experian"), transunion: count("transunion") };
    const best = Object.keys(c).sort((a, b) => c[b] - c[a])[0];
    return c[best] > 2 ? best : null;
  }

  const READERS = { experian, transunion, equifax };

  function read(pages) {
    const lines = [];
    for (const p of Array.isArray(pages) ? pages : []) for (const l of Array.isArray(p) ? p : []) if (typeof l === "string") lines.push(l);
    if (lines.length < 10) return { error: "empty" };
    const bureau = bureauOf(lines);
    if (!bureau) return { error: "unknown" };
    let rep;
    try { rep = READERS[bureau](lines); } catch (e) { return { error: "unread", bureau }; }
    if (!rep.accounts.length && !rep.inquiries.length) return { error: "unread", bureau };
    return rep;
  }

  // ---------- what changed ----------

  const normal = s => String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  const keyOf = a => normal(a.name) + "|" + (a.opened || "");
  const dollars = n => "$" + Number(n).toLocaleString("en-US");

  // Two reports from the same bureau, the older first. Each change is { kind, text } in plain words.
  function changes(older, newer) {
    const out = [];
    if (!older || !newer) return out;
    const before = new Map(older.accounts.map(a => [keyOf(a), a]));
    const now = new Map(newer.accounts.map(a => [keyOf(a), a]));
    // an account whose opened day is missing in one report still matches by name when only one has that name
    const byName = list => { const m = new Map(); for (const a of list) { const k = normal(a.name); m.set(k, m.has(k) ? null : a); } return m; };
    const beforeNames = byName(older.accounts);
    const findBefore = a => before.get(keyOf(a)) || (!a.opened || !older.accounts.some(b => b.opened) ? beforeNames.get(normal(a.name)) : null) || null;
    const matched = new Set();

    for (const a of newer.accounts) {
      const b = findBefore(a);
      if (!b) { out.push({ kind: "new-account", text: "New account: " + a.name + (a.opened ? ", opened " + a.opened : "") + "." }); continue; }
      matched.add(b);
      if (b.open && !a.open) out.push({ kind: "closed", text: a.name + " now shows as closed." });
      if (!b.late && a.late) out.push({ kind: "late", text: a.name + " now shows a late payment or worse: " + (a.status || "see the report") + "." });
      if (a.kind === "card" && b.balance !== null && a.balance !== null && a.balance !== b.balance) {
        out.push({ kind: "balance", text: a.name + " balance went from " + dollars(b.balance) + " to " + dollars(a.balance) + "." });
      }
      if (b.limit !== null && a.limit !== null && a.limit !== b.limit) {
        out.push({ kind: "limit", text: a.name + " limit went from " + dollars(b.limit) + " to " + dollars(a.limit) + "." });
      }
    }
    for (const b of older.accounts) if (!matched.has(b)) out.push({ kind: "gone", text: b.name + " is no longer on the report." });

    const seen = new Set(older.inquiries.map(q => normal(q.name) + "|" + q.date));
    for (const q of newer.inquiries) if (!seen.has(normal(q.name) + "|" + q.date)) out.push({ kind: "inquiry", text: "New hard inquiry: " + q.name + " on " + q.date + "." });

    if (Number.isInteger(older.publicRecords) && Number.isInteger(newer.publicRecords) && newer.publicRecords > older.publicRecords) {
      out.push({ kind: "public-record", text: "Public records went from " + older.publicRecords + " to " + newer.publicRecords + "." });
    }
    return out;
  }

  window.Credit = window.Credit || {};
  window.Credit.reports = { read, changes, day, money, kindOf, lateIn, tuName, bureauOf, MAX };
})();
