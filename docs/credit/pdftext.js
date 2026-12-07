/* Credit pdftext: reads the words out of a PDF file, in this browser, so a credit report someone saved can be
   imported. Nothing is sent anywhere and nothing in the file is run: this only reads the text-drawing
   instructions on each page and turns their character codes back into letters.

   It covers what the three bureaus' report files use: compressed streams (FlateDecode), object streams, page
   trees with inherited resources, form objects, two-byte fonts with a ToUnicode map, and one-byte fonts with
   a ToUnicode map or a named or differences encoding. Anything else is skipped quietly, so a file it cannot
   read gives back few or no lines rather than an error.

   Credit.pdfText(bytes) -> Promise of pages, each an array of lines of text, in drawing order. */
(function () {
  "use strict";

  const MAX_BYTES = 30 * 1024 * 1024;   // a report is a few MB at most
  const MAX_PAGES = 200;
  const MAX_DEPTH = 8;                  // forms inside forms

  // ---------- bytes ----------

  const latin1 = new TextDecoder("latin1");

  // Inflates a zlib stream. A stream with stray bytes after its end still gives what it held.
  async function inflate(bytes) {
    const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate")).getReader();
    const parts = [];
    let total = 0;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        parts.push(value);
        total += value.length;
      }
    } catch (e) { /* keep what came out before the error */ }
    const out = new Uint8Array(total);
    let at = 0;
    for (const p of parts) { out.set(p, at); at += p.length; }
    return out;
  }

  // ---------- values ----------
  // Names are strings that start with "/", text strings are { s } (one char per byte), references are { r },
  // dictionaries are plain objects keyed by name without the slash, arrays are arrays.

  const WS = /[\x00\t\n\f\r ]/;
  const DELIM = /[()<>\[\]{}\/%]/;

  function skipWs(s, i) {
    for (;;) {
      while (i < s.length && WS.test(s[i])) i++;
      if (s[i] !== "%") return i;
      while (i < s.length && s[i] !== "\n" && s[i] !== "\r") i++;
    }
  }

  function readWord(s, i) {
    let j = i;
    while (j < s.length && !WS.test(s[j]) && !DELIM.test(s[j])) j++;
    return [s.slice(i, j), j];
  }

  function readLiteral(s, i) {         // s[i] is "("
    let depth = 1, out = "";
    i++;
    while (i < s.length) {
      const c = s[i++];
      if (c === "\\") {
        const n = s[i++];
        if (n === "n") out += "\n"; else if (n === "r") out += "\r"; else if (n === "t") out += "\t";
        else if (n === "b") out += "\b"; else if (n === "f") out += "\f";
        else if (n === "\r") { if (s[i] === "\n") i++; }
        else if (n === "\n") { /* line continues */ }
        else if (n >= "0" && n <= "7") {
          let oct = n;
          while (oct.length < 3 && s[i] >= "0" && s[i] <= "7") oct += s[i++];
          out += String.fromCharCode(parseInt(oct, 8) & 255);
        } else out += n;
      } else if (c === "(") { depth++; out += c; }
      else if (c === ")") { if (--depth === 0) break; out += c; }
      else out += c;
    }
    return [{ s: out }, i];
  }

  function readHex(s, i) {             // s[i] is "<", not "<<"
    const end = s.indexOf(">", i);
    let hex = s.slice(i + 1, end < 0 ? s.length : end).replace(/[^0-9A-Fa-f]/g, "");
    if (hex.length % 2) hex += "0";
    let out = "";
    for (let k = 0; k < hex.length; k += 2) out += String.fromCharCode(parseInt(hex.slice(k, k + 2), 16));
    return [{ s: out }, end < 0 ? s.length : end + 1];
  }

  function readName(s, i) {            // s[i] is "/"
    const [w, j] = readWord(s, i + 1);
    return ["/" + w.replace(/#([0-9A-Fa-f]{2})/g, (m, h) => String.fromCharCode(parseInt(h, 16))), j];
  }

  // One value at i. Returns [value, next index]; [undefined, i] when there is none.
  function parseValue(s, i) {
    i = skipWs(s, i);
    const c = s[i];
    if (c === undefined) return [undefined, i];
    if (c === "<" && s[i + 1] === "<") {
      const d = {};
      i += 2;
      for (;;) {
        i = skipWs(s, i);
        if (i >= s.length) return [d, i];
        if (s[i] === ">" && s[i + 1] === ">") return [d, i + 2];
        if (s[i] !== "/") { i++; continue; }
        const [k, j] = readName(s, i);
        const [v, j2] = parseValue(s, j);
        d[k.slice(1)] = v;
        i = j2;
      }
    }
    if (c === "[") {
      const a = [];
      i++;
      for (;;) {
        i = skipWs(s, i);
        if (i >= s.length) return [a, i];
        if (s[i] === "]") return [a, i + 1];
        const [v, j] = parseValue(s, i);
        if (j === i) { i++; continue; }
        a.push(v);
        i = j;
      }
    }
    if (c === "(") return readLiteral(s, i);
    if (c === "<") return readHex(s, i);
    if (c === "/") return readName(s, i);
    if (c === ")" || c === ">" || c === "]" || c === "}" || c === "{") return [undefined, i + 1];
    const [w, j] = readWord(s, i);
    if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(w)) {
      // "12 0 R" is a reference
      const m = /^\s*(\d+)\s+R(?![A-Za-z])/.exec(s.slice(j, j + 24));
      if (/^\d+$/.test(w) && m) return [{ r: Number(w) }, j + m[0].length];
      return [Number(w), j];
    }
    if (w === "true") return [true, j];
    if (w === "false") return [false, j];
    if (w === "null") return [null, j];
    return [undefined, j || i + 1];
  }

  // ---------- the file ----------

  async function openFile(bytes) {
    const src = latin1.decode(bytes);
    const objects = new Map();         // number -> { value, stream: Uint8Array|null }
    const objRe = /(\d+)\s+(\d+)\s+obj\b/g;
    let m;
    while ((m = objRe.exec(src))) {
      const num = Number(m[1]);
      const [value, after] = parseValue(src, m.index + m[0].length);
      let stream = null;
      let k = skipWs(src, after);
      if (src.startsWith("stream", k)) {
        k += 6;
        if (src[k] === "\r") k++;
        if (src[k] === "\n") k++;
        let len = value && typeof value.Length === "number" ? value.Length : -1;
        let end = len >= 0 && src.startsWith("endstream", skipWs(src, k + len)) ? k + len : src.indexOf("endstream", k);
        if (end < 0) end = src.length;
        if (len < 0 || end !== k + len) while (end > k && (src[end - 1] === "\n" || src[end - 1] === "\r")) end--;
        stream = bytes.subarray(k, end);
        objRe.lastIndex = end;
      }
      objects.set(num, { value, stream });   // a later copy of an object replaces an earlier one
    }

    const file = { objects, decoded: new Map() };
    const get = v => (v && typeof v === "object" && "r" in v ? (objects.get(v.r) || {}).value : v);
    file.get = get;

    // Objects packed inside object streams
    for (const [num, o] of Array.from(objects)) {
      if (!o.value || o.value.Type !== "/ObjStm" || !o.stream) continue;
      const data = latin1.decode(await streamBytes(file, num));
      const n = get(o.value.N) | 0, first = get(o.value.First) | 0;
      const head = data.slice(0, first).trim().split(/\s+/).map(Number);
      for (let k = 0; k < n && k * 2 + 1 < head.length; k++) {
        const id = head[k * 2];
        if (!objects.has(id) || objects.get(id).fromStm) {
          const [value] = parseValue(data, first + head[k * 2 + 1]);
          objects.set(id, { value, stream: null, fromStm: true });
        }
      }
    }

    // The root: from the last trailer or cross-reference stream that names one
    let root = null;
    const trailerRe = /trailer\s*<</g;
    while ((m = trailerRe.exec(src))) {
      const [t] = parseValue(src, m.index + 7);
      if (t && t.Root) root = t.Root;
    }
    for (const o of objects.values()) if (o.value && o.value.Type === "/XRef" && o.value.Root) root = o.value.Root;
    file.root = get(root);
    return file;
  }

  async function streamBytes(file, num) {
    if (file.decoded.has(num)) return file.decoded.get(num);
    const o = file.objects.get(num);
    let out = new Uint8Array(0);
    if (o && o.stream) {
      let filters = file.get(o.value.Filter);
      filters = filters === undefined || filters === null ? [] : Array.isArray(filters) ? filters.map(file.get) : [filters];
      out = o.stream;
      for (const f of filters) {
        if (f === "/FlateDecode" || f === "/Fl") out = await inflate(out);
        else { out = new Uint8Array(0); break; }   // a filter we do not read: no text from this stream
      }
    }
    file.decoded.set(num, out);
    return out;
  }

  // ---------- pages ----------

  const INHERIT = ["Resources", "MediaBox", "CropBox", "Rotate"];

  function pagesOf(file) {
    const out = [];
    const walk = (node, inherited, depth) => {
      node = file.get(node);
      if (!node || depth > 50 || out.length >= MAX_PAGES) return;
      const here = Object.assign({}, inherited);
      for (const k of INHERIT) if (node[k] !== undefined) here[k] = node[k];
      if (node.Type === "/Page" || (!node.Kids && node.Contents)) {
        out.push({ node, resources: file.get(here.Resources) || {} });
        return;
      }
      for (const kid of file.get(node.Kids) || []) walk(kid, here, depth + 1);
    };
    if (file.root) walk(file.root.Pages, {}, 0);
    if (!out.length) {   // no page tree found: every page object in number order
      for (const num of Array.from(file.objects.keys()).sort((a, b) => a - b)) {
        const v = file.objects.get(num).value;
        if (v && v.Type === "/Page" && out.length < MAX_PAGES) out.push({ node: v, resources: file.get(v.Resources) || {} });
      }
    }
    return out;
  }

  async function contentOf(file, refs) {
    // one stream, or an array of them (which may itself sit behind a reference)
    let list = [];
    if (Array.isArray(refs)) list = refs;
    else if (refs && typeof refs === "object" && "r" in refs) {
      const v = file.get(refs);
      list = Array.isArray(v) ? v : [refs];
    }
    let text = "";
    for (const ref of list) if (ref && typeof ref === "object" && "r" in ref) text += latin1.decode(await streamBytes(file, ref.r)) + "\n";
    return text;
  }

  // ---------- fonts ----------

  const WIN_ANSI_HIGH = "\u20ac\ufffd\u201a\u0192\u201e\u2026\u2020\u2021\u02c6\u2030\u0160\u2039\u0152\ufffd\u017d\ufffd" +
    "\ufffd\u2018\u2019\u201c\u201d\u2022\u2013\u2014\u02dc\u2122\u0161\u203a\u0153\ufffd\u017e\u0178";
  const MAC_HIGH = "\u00c4\u00c5\u00c7\u00c9\u00d1\u00d6\u00dc\u00e1\u00e0\u00e2\u00e4\u00e3\u00e5\u00e7\u00e9\u00e8" +
    "\u00ea\u00eb\u00ed\u00ec\u00ee\u00ef\u00f1\u00f3\u00f2\u00f4\u00f6\u00f5\u00fa\u00f9\u00fb\u00fc" +
    "\u2020\u00b0\u00a2\u00a3\u00a7\u2022\u00b6\u00df\u00ae\u00a9\u2122\u00b4\u00a8\u2260\u00c6\u00d8";

  function baseTable(name) {
    const t = new Array(256).fill("");
    for (let c = 32; c < 127; c++) t[c] = String.fromCharCode(c);
    if (name === "/WinAnsiEncoding") {
      for (let c = 0; c < 32; c++) t[0x80 + c] = WIN_ANSI_HIGH[c] === "\ufffd" ? "" : WIN_ANSI_HIGH[c];
      for (let c = 0xa0; c < 256; c++) t[c] = String.fromCharCode(c);
      t[0xa0] = " "; t[0xad] = "-";
    } else if (name === "/MacRomanEncoding") {
      for (let c = 0; c < MAC_HIGH.length; c++) t[0x80 + c] = MAC_HIGH[c];
    } else {
      // StandardEncoding, and what a font with no encoding named gets: ASCII with curly single quotes
      t[0x27] = "\u2019"; t[0x60] = "\u2018";
      t[0xa1] = "\u00a1"; t[0xa2] = "\u00a2"; t[0xa3] = "\u00a3"; t[0xa7] = "\u00a7"; t[0xa9] = "'";
      t[0xaa] = "\u201c"; t[0xb1] = "\u2013"; t[0xb2] = "\u2020"; t[0xb3] = "\u2021"; t[0xb7] = "\u2022";
      t[0xb9] = "\u201d"; t[0xba] = "\u201d"; t[0xbc] = "\u2026"; t[0xd0] = "\u2014";
    }
    return t;
  }

  // Glyph names a Differences array may use, beyond single letters and uniXXXX
  const GLYPHS = {
    space: " ", exclam: "!", quotedbl: "\"", numbersign: "#", dollar: "$", percent: "%", ampersand: "&",
    quotesingle: "'", quoteright: "\u2019", quoteleft: "\u2018", parenleft: "(", parenright: ")", asterisk: "*",
    plus: "+", comma: ",", hyphen: "-", minus: "-", period: ".", slash: "/", colon: ":", semicolon: ";",
    less: "<", equal: "=", greater: ">", question: "?", at: "@", bracketleft: "[", backslash: "\\",
    bracketright: "]", underscore: "_", grave: "`", braceleft: "{", bar: "|", braceright: "}",
    asciitilde: "~", asciicircum: "^", endash: "\u2013", emdash: "\u2014", bullet: "\u2022",
    quotedblleft: "\u201c", quotedblright: "\u201d", ellipsis: "\u2026", nbspace: " ", sfthyphen: "-",
    copyright: "\u00a9", registered: "\u00ae", trademark: "\u2122", degree: "\u00b0", section: "\u00a7",
    zero: "0", one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9",
    fi: "fi", fl: "fl", ff: "ff", ffi: "ffi", ffl: "ffl"
  };

  function glyphChar(name) {
    if (GLYPHS[name] !== undefined) return GLYPHS[name];
    if (/^[A-Za-z]$/.test(name)) return name;
    let m = /^uni([0-9A-Fa-f]{4})+$/.exec(name);
    if (m) return name.slice(3).match(/.{4}/g).map(h => String.fromCharCode(parseInt(h, 16))).join("");
    m = /^u([0-9A-Fa-f]{4,6})$/.exec(name);
    if (m) return String.fromCodePoint(parseInt(m[1], 16));
    return "";
  }

  // A ToUnicode map: code (as a byte string) -> text, plus the code lengths in use.
  function parseCMap(text) {
    const map = new Map();
    const lens = new Set();
    const hexStr = h => {
      h = h.replace(/[^0-9A-Fa-f]/g, "");
      let s = "";
      for (let k = 0; k < h.length; k += 2) s += String.fromCharCode(parseInt(h.slice(k, k + 2), 16));
      return s;
    };
    const utf16 = bytesStr => {
      let out = "";
      for (let k = 0; k + 1 < bytesStr.length; k += 2) out += String.fromCharCode(bytesStr.charCodeAt(k) * 256 + bytesStr.charCodeAt(k + 1));
      if (bytesStr.length % 2) out += bytesStr[bytesStr.length - 1];
      return out;
    };
    let m;
    const cs = /begincodespacerange([\s\S]*?)endcodespacerange/g;
    while ((m = cs.exec(text))) for (const p of m[1].match(/<[0-9A-Fa-f\s]*>/g) || []) lens.add(hexStr(p.slice(1, -1)).length);
    const bc = /beginbfchar([\s\S]*?)endbfchar/g;
    while ((m = bc.exec(text))) {
      const parts = m[1].match(/<[0-9A-Fa-f\s]*>/g) || [];
      for (let k = 0; k + 1 < parts.length; k += 2) {
        const code = hexStr(parts[k].slice(1, -1));
        map.set(code, utf16(hexStr(parts[k + 1].slice(1, -1))));
        lens.add(code.length);
      }
    }
    const br = /beginbfrange([\s\S]*?)endbfrange/g;
    while ((m = br.exec(text))) {
      const re = /<([0-9A-Fa-f\s]*)>\s*<([0-9A-Fa-f\s]*)>\s*(<[0-9A-Fa-f\s]*>|\[[^\]]*\])/g;
      let r;
      while ((r = re.exec(m[1]))) {
        const lo = hexStr(r[1]), hi = hexStr(r[2]);
        const n = lo.length;
        lens.add(n);
        const num = b => { let v = 0; for (let k = 0; k < b.length; k++) v = v * 256 + b.charCodeAt(k); return v; };
        const str = v => { let s = ""; for (let k = n - 1; k >= 0; k--) { s = String.fromCharCode(v & 255) + s; v = Math.floor(v / 256); } return s; };
        const a = num(lo), b = num(hi);
        if (b - a > 65535) continue;
        if (r[3][0] === "[") {
          const items = r[3].match(/<[0-9A-Fa-f\s]*>/g) || [];
          for (let k = 0; k <= b - a && k < items.length; k++) map.set(str(a + k), utf16(hexStr(items[k].slice(1, -1))));
        } else {
          const base = hexStr(r[3].slice(1, -1));
          for (let k = 0; k <= b - a; k++) {
            // the last byte of the destination goes up by one for each code
            const last = base.charCodeAt(base.length - 1) + k;
            const dest = base.slice(0, -1) + String.fromCharCode(last & 255) + (last > 255 ? "" : "");
            const carry = last > 255 ? String.fromCharCode(base.charCodeAt(base.length - 2) + 1) + String.fromCharCode(last & 255) : null;
            map.set(str(a + k), utf16(carry ? base.slice(0, -2) + carry : dest));
          }
        }
      }
    }
    return { map, lens: Array.from(lens).filter(n => n >= 1 && n <= 4).sort((x, y) => y - x) };
  }

  async function makeFont(file, ref) {
    const f = file.get(ref) || {};
    const font = { two: f.Subtype === "/Type0", widths: new Map(), dw: 1000, cmap: null, table: null, scale: 0.001 };
    const tu = f.ToUnicode;
    if (tu && typeof tu === "object" && "r" in tu) font.cmap = parseCMap(latin1.decode(await streamBytes(file, tu.r)));
    if (font.two) {
      const d = file.get((file.get(f.DescendantFonts) || [])[0]) || {};
      if (typeof file.get(d.DW) === "number") font.dw = file.get(d.DW);
      const w = file.get(d.W) || [];
      for (let k = 0; k < w.length;) {
        const a = file.get(w[k]), b = file.get(w[k + 1]);
        if (Array.isArray(b)) { b.forEach((x, j) => font.widths.set(a + j, file.get(x))); k += 2; }
        else { const v = file.get(w[k + 2]); for (let c = a; c <= b && c - a < 65536; c++) font.widths.set(c, v); k += 3; }
      }
    } else {
      const enc = file.get(f.Encoding);
      font.table = baseTable(typeof enc === "string" ? enc : enc && file.get(enc.BaseEncoding));
      if (enc && typeof enc === "object" && Array.isArray(file.get(enc.Differences))) {
        let code = 0;
        for (const x of file.get(enc.Differences)) {
          const v = file.get(x);
          if (typeof v === "number") code = v;
          else if (typeof v === "string" && code < 256) font.table[code++] = glyphChar(v.slice(1));
        }
      }
      const first = file.get(f.FirstChar) | 0;
      (file.get(f.Widths) || []).forEach((x, j) => font.widths.set(first + j, file.get(x)));
      if (f.Subtype === "/Type3" && Array.isArray(file.get(f.FontMatrix))) font.scale = file.get(file.get(f.FontMatrix)[0]) || 0.001;
    }
    return font;
  }

  // A shown string -> [text, width in text space units at size 1]
  function decodeShow(font, bytesStr) {
    let text = "", width = 0;
    const lens = font.cmap && font.cmap.lens.length ? font.cmap.lens : [font.two ? 2 : 1];
    for (let i = 0; i < bytesStr.length;) {
      let n = lens[lens.length - 1], piece = null;
      if (font.cmap) {
        for (const L of lens) {
          const code = bytesStr.slice(i, i + L);
          if (font.cmap.map.has(code)) { n = L; piece = font.cmap.map.get(code); break; }
        }
      }
      const code = bytesStr.slice(i, i + n);
      let num = 0;
      for (let k = 0; k < code.length; k++) num = num * 256 + code.charCodeAt(k);
      if (piece === null) piece = font.two ? "" : font.table ? font.table[num] || "" : "";
      text += piece;
      const w = font.widths.has(num) ? font.widths.get(num) : font.two ? font.dw : 500;
      width += (typeof w === "number" ? w : 500) * (font.two ? 0.001 : font.scale) + (n === 1 && num === 32 ? 0 : 0);
      i += n;
    }
    return [text, width];
  }

  // ---------- drawing instructions ----------

  const mul = (a, b) => [
    a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3],
    a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3],
    a[4] * b[0] + a[5] * b[2] + b[4], a[4] * b[1] + a[5] * b[3] + b[5]
  ];
  const ID = [1, 0, 0, 1, 0, 0];

  function tokens(s) {
    const out = [];
    let i = 0;
    while (i < s.length) {
      i = skipWs(s, i);
      if (i >= s.length) break;
      const c = s[i];
      if (c === "(" || c === "<" || c === "[" || c === "/" || c === "-" || c === "+" || c === "." || (c >= "0" && c <= "9")) {
        if (c === "<" && s[i + 1] === "<") { const [v, j] = parseValue(s, i); out.push({ v }); i = j; continue; }
        const [v, j] = parseValue(s, i);
        out.push({ v });
        i = j > i ? j : i + 1;
        continue;
      }
      const [w, j] = readWord(s, i);
      if (!w) { i++; continue; }
      if (w === "BI") {   // an inline image: skip its data
        const end = s.indexOf("EI", j);
        i = end < 0 ? s.length : end + 2;
        continue;
      }
      out.push({ op: w });
      i = j;
    }
    return out;
  }

  async function runContent(file, text, resources, ctm0, fontCache, runs, depth) {
    const fonts = file.get(resources.Font) || {};
    const xobjects = file.get(resources.XObject) || {};
    let ctm = ctm0.slice();
    const stack = [];
    let tm = ID.slice(), tlm = ID.slice();
    let font = null, size = 1, tc = 0, tw = 0, th = 1, tl = 0;
    let operands = [];

    const show = (str) => {
      if (!font) return;
      const [t, w] = decodeShow(font, str);
      const m = mul([size * th, 0, 0, size, 0, 0], mul(tm, ctm));
      const spaces = font.two ? 0 : (str.match(/ /g) || []).length;
      const adv = (w * size + tc * str.length + tw * spaces) * th;
      runs.push({ text: t, x: m[4], y: m[5], h: Math.hypot(m[2], m[3]) || size, end: mul([1, 0, 0, 1, adv, 0], mul(tm, ctm))[4] });
      tm = mul([1, 0, 0, 1, adv, 0], tm);
    };

    for (const tok of tokens(text)) {
      if (!tok.op) { operands.push(tok.v); continue; }
      const o = operands;
      operands = [];
      switch (tok.op) {
        case "q": stack.push(ctm.slice()); break;
        case "Q": if (stack.length) ctm = stack.pop(); break;
        case "cm": if (o.length >= 6) ctm = mul(o.slice(-6).map(Number), ctm); break;
        case "BT": tm = ID.slice(); tlm = ID.slice(); break;
        case "Tf": {
          const name = o[o.length - 2];
          size = Number(o[o.length - 1]) || 0;
          if (typeof name === "string") {
            const ref = fonts[name.slice(1)];
            const key = ref && typeof ref === "object" && "r" in ref ? "r" + ref.r : name;
            if (!fontCache.has(key)) fontCache.set(key, await makeFont(file, ref));
            font = fontCache.get(key);
          }
          break;
        }
        case "Tc": tc = Number(o[0]) || 0; break;
        case "Tw": tw = Number(o[0]) || 0; break;
        case "Tz": th = (Number(o[0]) || 100) / 100; break;
        case "TL": tl = Number(o[0]) || 0; break;
        case "Td": tlm = mul([1, 0, 0, 1, Number(o[0]) || 0, Number(o[1]) || 0], tlm); tm = tlm.slice(); break;
        case "TD": tl = -(Number(o[1]) || 0); tlm = mul([1, 0, 0, 1, Number(o[0]) || 0, Number(o[1]) || 0], tlm); tm = tlm.slice(); break;
        case "Tm": if (o.length >= 6) { tlm = o.slice(-6).map(Number); tm = tlm.slice(); } break;
        case "T*": tlm = mul([1, 0, 0, 1, 0, -tl], tlm); tm = tlm.slice(); break;
        case "Tj": if (o[0] && o[0].s !== undefined) show(o[0].s); break;
        case "'": tlm = mul([1, 0, 0, 1, 0, -tl], tlm); tm = tlm.slice(); if (o[0] && o[0].s !== undefined) show(o[0].s); break;
        case "\"": tw = Number(o[0]) || 0; tc = Number(o[1]) || 0; tlm = mul([1, 0, 0, 1, 0, -tl], tlm); tm = tlm.slice(); if (o[2] && o[2].s !== undefined) show(o[2].s); break;
        case "TJ":
          if (Array.isArray(o[0])) for (const x of o[0]) {
            if (x && x.s !== undefined) show(x.s);
            else if (typeof x === "number") tm = mul([1, 0, 0, 1, (-x / 1000) * size * th, 0], tm);
          }
          break;
        case "Do": {
          const name = o[0];
          if (typeof name !== "string" || depth >= MAX_DEPTH) break;
          const ref = xobjects[name.slice(1)];
          const x = ref && typeof ref === "object" && "r" in ref ? file.objects.get(ref.r) : null;
          if (!x || !x.value || x.value.Subtype !== "/Form") break;
          const fm = Array.isArray(file.get(x.value.Matrix)) ? file.get(x.value.Matrix).map(file.get).map(Number) : ID;
          const res = file.get(x.value.Resources) || resources;
          await runContent(file, latin1.decode(await streamBytes(file, ref.r)), res, mul(fm, ctm), fontCache, runs, depth + 1);
          break;
        }
        default: break;
      }
    }
  }

  // Runs in drawing order -> lines. A new line starts when the baseline moves; a space goes in where a run starts
  // well past where the last one ended.
  function linesOf(runs) {
    const lines = [];
    let cur = "", last = null;
    for (const r of runs) {
      if (!r.text) continue;
      if (last) {
        const tol = Math.max(1, Math.min(r.h, last.h) * 0.45);
        if (Math.abs(r.y - last.y) > tol) {
          lines.push(cur);
          cur = "";
        } else {
          const gap = r.x - last.end;
          if ((gap > Math.max(r.h, 1) * 0.15 || gap < -Math.max(r.h, 1) * 2) && !/\s$/.test(cur) && !/^\s/.test(r.text)) cur += " ";
        }
      }
      cur += r.text;
      last = r;
    }
    if (cur) lines.push(cur);
    return lines.map(l => l.replace(/[\u0000-\u001f]/g, " ").replace(/\s+$/, "")).filter(l => l.trim());
  }

  async function pdfText(bytes) {
    if (!(bytes instanceof Uint8Array)) bytes = new Uint8Array(bytes);
    if (bytes.length > MAX_BYTES || latin1.decode(bytes.subarray(0, 1024)).indexOf("%PDF-") < 0) return [];
    const file = await openFile(bytes);
    const out = [];
    const fontCache = new Map();
    for (const page of pagesOf(file)) {
      const runs = [];
      try {
        await runContent(file, await contentOf(file, page.node.Contents), page.resources, ID, fontCache, runs, 0);
      } catch (e) { /* a page we cannot read gives no lines */ }
      out.push(linesOf(runs));
    }
    return out;
  }

  window.Credit = window.Credit || {};
  window.Credit.pdfText = pdfText;
  // the parts, for the tests
  window.Credit.pdfParts = { parseValue, parseCMap, openFile, pagesOf, contentOf, tokens, linesOf, inflate, decodeShow, makeFont };
})();
