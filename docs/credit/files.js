/* Two small stores that live only in this browser.

   pdfs     The report PDFs a person read in, kept in IndexedDB (they are too big for localStorage) under the id
            of the saved report, so the original can be opened again later. Nothing here is uploaded.

   errors   A short log of what went wrong (a file Credit couldn't read, a script error), kept in localStorage.
            It holds only the kind of error, where it happened, the app and browser versions, and the date:
            never a report's words, a name, a number, or anything a person typed. "Send to Cody" turns the
            newest one into an email the person sends themselves; nothing is sent on its own. */
(function () {
  "use strict";

  const DB = "credit-files", STORE = "pdfs";
  const ERR_KEY = "credit.errors", ERR_MAX = 20;
  const MAIL_TO = "cody@pantsonmyhead.com";
  const APP = "Credit 2026-12-07";

  // ---------- report PDFs ----------

  function db() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) return reject(new Error("no indexedDB"));
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function run(mode, job) {
    const d = await db();
    return new Promise((resolve, reject) => {
      const tx = d.transaction(STORE, mode);
      const req = job(tx.objectStore(STORE));
      tx.oncomplete = () => { d.close(); resolve(req ? req.result : undefined); };
      tx.onerror = () => { d.close(); reject(tx.error); };
      tx.onabort = () => { d.close(); reject(tx.error); };
    });
  }

  // Each call says whether it worked; a browser that won't store files (private mode) just keeps no PDFs.
  async function savePdf(id, blob) {
    try { await run("readwrite", s => s.put(blob, id)); return true; } catch (e) { return false; }
  }
  async function getPdf(id) {
    try { return (await run("readonly", s => s.get(id))) || null; } catch (e) { return null; }
  }
  async function hasPdf(id) {
    try { return (await run("readonly", s => s.count(id))) > 0; } catch (e) { return false; }
  }
  async function removePdf(id) {
    try { await run("readwrite", s => s.delete(id)); } catch (e) { /* nothing kept, nothing to remove */ }
  }
  async function clearPdfs() {
    try { await run("readwrite", s => s.clear()); } catch (e) { /* nothing kept */ }
  }

  // ---------- the error log ----------

  const clip = (v, n) => String(v == null ? "" : v).replace(/[\u0000-\u001f]+/g, " ").slice(0, n);

  function browserWords() {
    const ua = navigator.userAgent || "";
    const os = /iPhone|iPad/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Mac OS X/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : "other";
    const br = /CriOS|Chrome\//.test(ua) ? "Chrome" : /FxiOS|Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "other";
    const v = (ua.match(/(?:Version|Chrome|CriOS|Firefox|FxiOS)\/(\d+)/) || [])[1] || "";
    return os + ", " + br + (v ? " " + v : "");
  }

  function errors() {
    try {
      const list = JSON.parse(localStorage.getItem(ERR_KEY));
      return Array.isArray(list) ? list.filter(e => e && typeof e === "object") : [];
    } catch (e) {
      return [];
    }
  }

  // kind: "read" (a report file) or "script". what: a short fixed label such as "unread" or "TypeError".
  // where: a short place such as "experian" or "app.js:512". Only those labels are kept, cut short.
  function logError(kind, what, where) {
    const entry = { at: new Date().toISOString().slice(0, 16).replace("T", " "), kind: clip(kind, 10),
      what: clip(what, 80), where: clip(where, 60), app: APP, browser: browserWords() };
    try {
      localStorage.setItem(ERR_KEY, JSON.stringify(errors().concat([entry]).slice(-ERR_MAX)));
    } catch (e) { /* a full or blocked store keeps no log */ }
    return entry;
  }

  function clearErrors() {
    try { localStorage.removeItem(ERR_KEY); } catch (e) { /* nothing kept */ }
  }

  function errorText(entry) {
    return ["What happened: " + (entry.kind === "read" ? "a report file didn't read" : "the app hit an error"),
      "Detail: " + entry.what, "Where: " + entry.where, "When: " + entry.at, "App: " + entry.app, "Browser: " + entry.browser].join("\n");
  }

  // A mailto link with the error in it. The person sees the email before it goes and can add a note.
  function mailLink(entry) {
    const body = "Credit ran into a problem. These lines say what and where, and nothing from my report:\n\n" +
      errorText(entry) + "\n\nAnything else (optional):\n";
    return "mailto:" + MAIL_TO + "?subject=" + encodeURIComponent("Credit error: " + entry.what) + "&body=" + encodeURIComponent(body);
  }

  // Script errors anywhere in the app go to the log. Only the error's type and its file and line are kept:
  // a message can carry a person's words, so it is never stored.
  function watch() {
    window.addEventListener("error", ev => {
      const err = ev.error;
      const file = clip(String(ev.filename || "").split("/").pop(), 30);
      logError("script", err && err.name ? err.name : "Error", file ? file + ":" + (ev.lineno || 0) : "page");
    });
    window.addEventListener("unhandledrejection", ev => {
      const r = ev.reason;
      logError("script", r && r.name ? r.name : "Rejection", "promise");
    });
  }

  window.Credit = window.Credit || {};
  window.Credit.files = { savePdf, getPdf, hasPdf, removePdf, clearPdfs, errors, logError, clearErrors, errorText, mailLink, watch, MAIL_TO };
  watch();
})();
