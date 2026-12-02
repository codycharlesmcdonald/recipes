// A recipe as a handwritten index card: shown on the recipe page, and drawn onto a canvas to keep as a picture.
// Black on white in the handwriting face (--hand in site.css). The picture is drawn as soon as the card is
// opened, so pressing Save hands it straight to the phone's share sheet (Photos, Messages) while the tap still
// counts; where a browser cannot share files it is downloaded instead.
import { h, statusLine } from "./dom.js";
import { ingredientText, SITE_TITLE } from "./lib.js";

const HAND = '"Patrick Hand", Noteworthy, "Bradley Hand", "Segoe Print", cursive';

function groups(r) {
  // the card's parts in order: [heading, [{ section } | { mark, text }]]
  const parts = [["Ingredients", r.ingredients.flatMap((g) => [
    g.section ? { section: g.section } : null,
    ...g.items.map((i) => (i.aside ? { mark: "", text: i.name } : { mark: "•", text: ingredientText(i) })),
  ]).filter(Boolean)]];
  let n = 0;
  parts.push(["Steps", r.steps.flatMap((g) => [g.section ? { section: g.section } : null, ...g.items.map((s) => ({ mark: ++n + ".", text: s }))]).filter(Boolean)]);
  if (r.notes && r.notes.length) parts.push(["Tips", r.notes.map((t) => ({ mark: "•", text: t }))]);
  return parts;
}

export function cardElement(r) {
  // each part: its heading, then its lines; a section name inside a part starts a new list under it, and the
  // steps keep counting across sections, as on the picture
  const body = h("div", { class: "note-body" });
  for (const [head, rows] of groups(r)) {
    body.append(h("h3", {}, head));
    let list = null;
    let n = 0;
    for (const x of rows) {
      if (x.section) { body.append(h("p", { class: "note-sub" }, x.section)); list = null; continue; }
      if (!list) { list = h(head === "Steps" ? "ol" : "ul", head === "Steps" ? { start: String(n + 1) } : {}); body.append(list); }
      if (head === "Steps") n += 1;
      list.append(h("li", x.mark ? {} : { class: "aside" }, x.text));
    }
  }
  return h("div", { class: "note-card" }, h("p", { class: "note-title" }, r.title), body);
}

function wrap(ctx, text, width) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let line = "";
  for (const w of words) {
    const next = line ? line + " " + w : w;
    if (line && ctx.measureText(next).width > width) { lines.push(line); line = w; } else line = next;
  }
  if (line) lines.push(line);
  return lines.length ? lines : [""];
}

export async function cardBlob(r) {
  // waits up to 2.5 seconds for the handwriting face; without it the card is drawn in the device's own hand
  try { await Promise.race([document.fonts.load('40px "Patrick Hand"'), new Promise((ok) => setTimeout(ok, 2500))]); } catch { /* drawn in the fallback */ }
  const W = 1200, PAD = 72, LINE = 58, TOP_LINE = 80;
  const c = document.createElement("canvas");
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  const font = (px) => px + "px " + HAND;
  const rows = []; // { kind, text, x, size, height }
  ctx.font = font(66);
  for (const t of wrap(ctx, r.title, W - 2 * PAD)) rows.push({ kind: "title", text: t, x: PAD, size: 66, height: TOP_LINE });
  rows.push({ kind: "rule", height: 22 });
  for (const [head, items] of groups(r)) {
    rows.push({ kind: "head", text: head, x: PAD, size: 46, height: LINE });
    for (const it of items) {
      if (it.section) { rows.push({ kind: "sub", text: it.section, x: PAD, size: 40, height: LINE }); continue; }
      ctx.font = font(40);
      const indent = it.mark ? Math.max(40, ctx.measureText("00.").width + 14) : 0;
      wrap(ctx, it.text, W - 2 * PAD - indent).forEach((t, k) => {
        rows.push({ kind: "text", text: t, mark: k === 0 ? it.mark : "", x: PAD + indent, size: 40, height: LINE });
      });
    }
    rows.push({ kind: "gap", height: LINE });
  }
  const bodyTop = PAD + rows.filter((x) => x.kind === "title" || x.kind === "rule").reduce((s, x) => s + x.height, 0);
  const H = PAD + rows.reduce((s, x) => s + x.height, 0) + 40;
  c.width = W; c.height = H;
  ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "#c8c8c8"; ctx.lineWidth = 2; ctx.strokeRect(1, 1, W - 2, H - 2);
  ctx.strokeStyle = "#d4d4d4"; ctx.lineWidth = 1.5; // the card's ruled lines, under every line of writing
  for (let y = bodyTop + LINE - 8; y < H - 30; y += LINE) { ctx.beginPath(); ctx.moveTo(PAD - 20, y); ctx.lineTo(W - PAD + 20, y); ctx.stroke(); }
  ctx.fillStyle = "#000000"; ctx.textBaseline = "alphabetic";
  let y = PAD;
  for (const row of rows) {
    if (row.kind === "rule") { ctx.fillRect(PAD, y + 6, W - 2 * PAD, 3); y += row.height; continue; }
    if (row.text) {
      ctx.font = font(row.size);
      const base = y + row.height - 16;
      ctx.fillText(row.text, row.x, base);
      if (row.mark) ctx.fillText(row.mark, PAD, base);
      if (row.kind === "head") ctx.fillRect(row.x, base + 6, ctx.measureText(row.text).width, 2.5);
    }
    y += row.height;
  }
  ctx.font = font(28); ctx.fillStyle = "#555555"; ctx.textAlign = "right";
  ctx.fillText(SITE_TITLE, W - PAD, H - 24);
  return new Promise((ok) => { try { c.toBlob((b) => ok(b), "image/png"); } catch { ok(null); } });
}

export function notePanel(r, close) {
  // the card, and Save as image. The picture is drawn when the card opens.
  const status = statusLine();
  const name = r.id + "-card.png";
  let blob = null;
  const drawn = cardBlob(r).then((b) => { blob = b; return b; });
  const save = h("button", { type: "button", class: "primary" }, "Save as image");
  save.addEventListener("click", async () => {
    const b = blob || await drawn;
    if (!b) { status.textContent = "This browser could not draw the card."; return; }
    const file = typeof File === "function" ? new File([b], name, { type: "image/png" }) : null;
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: r.title }); status.textContent = "Shared the card."; return; }
      catch (e) { if (e && e.name === "AbortError") return; /* refused: fall through to a download */ }
    }
    const url = URL.createObjectURL(b);
    const a = h("a", { href: url, download: name, hidden: true });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    status.textContent = "Saved " + name + ". Look in Downloads, or in Files on a phone.";
  });
  return h("section", { class: "note-panel", "aria-label": "Note card" },
    h("h2", {}, "Note card"),
    h("p", { class: "quiet small" }, "The recipe on an index card, in handwriting. Save it as a picture to keep in Photos or send to someone."),
    cardElement(r),
    h("div", { class: "row" }, save, h("button", { type: "button", onclick: close }, "Close")), status);
}
