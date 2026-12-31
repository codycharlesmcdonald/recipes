// Recipes shared with the fam: anyone can send one from Draft, with no sign-in (Cody, Dec 30, 2026). Pure: no page and
// no storage. Tested in tests/index.html.
//
// The other end (Charles's, on Cloudflare) writes each one to data/shared/<id>.json, a recipe file with the sender's
// first name as "from", and puts a card with its link on the Share with fam board. The page at #/shared/<id>
// (js/pages/shared.js) shows it as soon as the file is up, with no build. It is in no list, search, count or calendar,
// because nothing but that page ever reads the folder. When Cody puts it live it is moved into recipes/ and built
// like any other, with the same id, and the old link leads to it.
//
// A file here comes from someone nobody knows, so nothing in it is trusted: it goes through cleanRecipe, the same gate as
// a recipe file loaded by hand, and is only ever text, never a link, a picture or a script.
import { cleanRecipe, isPlainId, recipeFileOf, MAX_FILE_CHARS } from "./own.js";

// Where Share with fam sends a recipe: this one setting. Empty until the other end is up (Jan 11, 2027): Draft then keeps
// the recipe on the device and says so. Its host also has to be named in connect-src in index.html.
export const SHARE_TO = "";

export const MAX_FROM = 40; // letters in a first name
const EPOCH = "1970-01-01T00:00:00Z";

export function sharedFile(id) { return "data/shared/" + id + ".json"; }

export function firstName(v) {
  // one line of plain text, no longer than a name
  return typeof v === "string" ? v.replace(/[\u202a-\u202e\u2066-\u2069]/g, "").replace(/[\u0000-\u001f\u007f\u2028\u2029]/g, " ").replace(/\s+/g, " ").trim().slice(0, MAX_FROM).trim() : "";
}

export function readShared(text, id) {
  // The words of a shared file as a recipe its page can show, or null. The address is the file's own name: an id
  // written inside it is never used.
  if (typeof text !== "string" || text.length > MAX_FILE_CHARS || !isPlainId(id)) return null;
  let x;
  try { x = JSON.parse(text); } catch { return null; }
  const { recipe } = cleanRecipe(x, EPOCH);
  if (!recipe) return null;
  delete recipe.base;
  return { ...recipe, id, from: firstName(x.from), waiting: true };
}

export async function sendToFam(recipe, { name, website = "", took, to = SHARE_TO, ask = fetch }) {
  // Sends one recipe: { ok, error }. ok only when the other end says it has it; error is what it said was wrong, if it
  // did. website is a box no person sees, so something in it means a robot filled in the form; took is how long the
  // site had been open, in milliseconds.
  try {
    const res = await ask(to, { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "omit", referrerPolicy: "no-referrer",
      body: JSON.stringify({ recipe: recipeFileOf(recipe), name: firstName(name), website, took: Math.round(took) }) });
    const said = await res.json();
    if (res.ok && said.ok === true) return { ok: true, error: "" };
    return { ok: false, error: typeof said.error === "string" && said.error.length <= 200 ? said.error : "" };
  } catch { return { ok: false, error: "" }; }
}
