"""Check every recipe in recipes/ and write the one data file the site loads, docs/wholefameats/data/recipes.json.

    python3 -I -B tools/build.py

A recipe that breaks a rule stops the build with the file and the reason. total_minutes is required on every
recipe: a whole number above zero. days is there only on a recipe that cannot be made in one day: a whole
number from 2 to 14, the calendar days from the first step to eating (2 means it starts the day before). A
total of 24 hours or more must say its days. The checks are tested by tools/test_build.py. Standard library only.
"""
import datetime
import glob
import html
import importlib.util
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ID_RE = re.compile(r"^[a-z0-9]+(-[a-z0-9]+)*$")
def load_grams():
    """tools/grams.py, by its path: python3 -I does not look in the script's own folder."""
    spec = importlib.util.spec_from_file_location("grams", os.path.join(os.path.dirname(os.path.abspath(__file__)), "grams.py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


with_also = load_grams().with_also
LINK_RE = re.compile(r"^https://[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+(/[^\s\"<>]*)?\Z")
SECTION_ORDER = ["Brekky", "Bites", "Soups & Salads", "Sammies & Burgs", "Noods & Rice", "Proteins", "Veggies & Sides", "Bread & Dough", "Sauce", "Staples", "Drinks", "Treats"]
MAX_MINUTES = 20160  # two weeks
MAX_DAYS = 14        # js/lib.js holds the same number


def whole(n):
    """True for a whole number (and not for true or false, which Python also counts as numbers)."""
    return isinstance(n, int) and not isinstance(n, bool)


def min_days(total_minutes):
    """The fewest days a total time allows: 1 under 24 hours, then 24 hours is 2 days, 48 hours is 3, and so on,
    stopping at 14 so the longest total (two weeks) can still be written down. The same rule as minDays in js/lib.js."""
    return min(MAX_DAYS, total_minutes // 1440 + 1) if total_minutes >= 1440 else 1


def check_days(r):
    """What is wrong with a recipe's days, as a list of plain sentences. An empty list means nothing is."""
    days, tm = r.get("days"), r.get("total_minutes")
    if "days" in r and not (whole(days) and 2 <= days <= MAX_DAYS):
        return ["days must be a whole number from 2 to %d (leave it out for a recipe made the same day)" % MAX_DAYS]
    if not (whole(tm) and 0 < tm <= MAX_MINUTES):
        return []       # the total time is wrong, and that is said on its own
    least = min_days(tm)
    if least > 1 and "days" not in r:
        return ["total_minutes is %d, which is 24 hours or more, so the recipe cannot be made in one day: add days, at least %d" % (tm, least)]
    if "days" in r and days < least:
        return ["days is %d, but total_minutes is %d, which needs days of at least %d" % (days, tm, least)]
    return []


def check(r, name):
    errs = []

    def need(cond, msg):
        if not cond:
            errs.append(msg)

    need(isinstance(r, dict), "not an object")
    if errs:
        return errs
    need(isinstance(r.get("id"), str) and ID_RE.match(r.get("id", "")) and len(r["id"]) <= 60, "id is not a slug")
    need(r.get("id") == name, "id differs from the file name")
    need(isinstance(r.get("version"), int) and not isinstance(r.get("version"), bool) and r.get("version", 0) >= 1, "version must be a whole number, 1 or more")
    need(isinstance(r.get("title"), str) and r.get("title", "").strip(), "title is missing")
    tm = r.get("total_minutes")
    need(isinstance(tm, int) and not isinstance(tm, bool) and 0 < tm <= 20160, "total_minutes must be a whole number above zero (it drives the calendar file)")
    am = r.get("active_minutes")
    need(am is None or (isinstance(am, int) and not isinstance(am, bool) and isinstance(tm, int) and 0 < am <= tm), "active_minutes must be a whole number from 1 up to total_minutes")
    errs.extend(check_days(r))
    ing = r.get("ingredients")
    need(isinstance(ing, list) and ing, "ingredients is missing")
    for g in ing if isinstance(ing, list) else []:
        need(isinstance(g, dict) and isinstance(g.get("items"), list) and g["items"], "an ingredient group has no items")
        for i in g.get("items", []) if isinstance(g, dict) else []:
            need(isinstance(i, dict) and isinstance(i.get("name"), str) and i["name"].strip(), "an ingredient has no name")
            need(not isinstance(i, dict) or "link" not in i or (isinstance(i["link"], str) and LINK_RE.match(i["link"])), "an ingredient's link must be an https address")
    steps = r.get("steps")
    need(isinstance(steps, list) and steps, "steps is missing")
    for g in steps if isinstance(steps, list) else []:
        need(isinstance(g, dict) and isinstance(g.get("items"), list) and g["items"] and all(isinstance(x, str) and x.strip() for x in g["items"]),
             "a step group is empty or holds an empty step")
    return errs


def unlinked_pdfs(root, recipes):
    """The PDFs in <root>/docs/wholefameats/pdf that no recipe links to: an earlier version's file, or one whose recipe
    is gone. They go out with the site all the same, so the build names them."""
    folder = os.path.join(root, "docs", "wholefameats", "pdf")
    linked = {r["pdf"] for r in recipes if r.get("pdf")}
    names = os.listdir(folder) if os.path.isdir(folder) else []
    return sorted("pdf/" + n for n in names if n.lower().endswith(".pdf") and "pdf/" + n not in linked)


def scans(root):
    """The scans of handwritten pages in <root>/docs/wholefameats/notes, by the recipe they belong to: <id>-<page>.webp,
    in page order, as the site's own addresses."""
    folder = os.path.join(root, "docs", "wholefameats", "notes")
    found = {}
    for name in os.listdir(folder) if os.path.isdir(folder) else []:
        m = re.match(r"^(.+)-(\d+)\.webp$", name)
        if m:
            found.setdefault(m.group(1), []).append((int(m.group(2)), "notes/" + name))
    return {i: [path for _n, path in sorted(pages)] for i, pages in found.items()}


def twins(root):
    """The scans that are the same page as another recipe's (two recipes written on one page), each with the one that
    stands for both, so a day that holds both shows the page once."""
    folder, first, same = os.path.join(root, "docs", "wholefameats", "notes"), {}, {}
    for name in sorted(os.listdir(folder)) if os.path.isdir(folder) else []:
        with open(os.path.join(folder, name), "rb") as fh:
            one = first.setdefault(fh.read(), name)
        if one != name:
            same["notes/" + name] = "notes/" + one
    return same


def ends(root):
    """How far down each handwritten page the writing goes, as a part of its height (<root>/pages.json), so a day on the
    calendar leaves out the empty lines under it. A page that is not named is shown whole."""
    path = os.path.join(root, "pages.json")
    if not os.path.exists(path):
        return {}
    with open(path, encoding="utf-8") as fh:
        return {"notes/%s.webp" % k: v for k, v in json.load(fh).items()}


def beside(root, recipes):
    """What each step takes in, from <root>/uses.json, for the cookbook layout: r["uses"] = one list per step, in the
    order of the steps, of places in the ingredients read as one list. uses.json names the ingredients; "salt#2" is
    the second one called salt. A recipe whose words no longer match keeps the plain list, and is returned here with
    the reason, as is one that leaves an ingredient out of every step."""
    path = os.path.join(root, "uses.json")
    if not os.path.exists(path):
        return []
    with open(path, encoding="utf-8") as fh:
        book = json.load(fh)
    by_id, wrong = {r["id"]: r for r in recipes}, []
    for i, steps in sorted(book.items()):
        r = by_id.get(i)
        if not r:
            wrong.append("%s: not a recipe" % i)
            continue
        at, items = {}, [x for g in r["ingredients"] for x in g["items"]]
        for n, x in enumerate(items):
            k = 1 + sum(1 for y in items[:n] if y["name"] == x["name"])
            at[x["name"] if k == 1 else "%s#%d" % (x["name"], k)] = n
        want, unknown = sum(len(g["items"]) for g in r["steps"]), [x for s in steps for x in s if x not in at]
        missed = [k for k, n in at.items() if not items[n].get("aside") and not any(k in s for s in steps)]
        if len(steps) != want or unknown or missed:
            wrong.append("%s: %s" % (i, "; ".join(filter(None, [
                "%d steps here, %d in the recipe" % (len(steps), want) if len(steps) != want else "",
                "not an ingredient: " + ", ".join(unknown) if unknown else "",
                "in no step: " + ", ".join(missed) if missed else ""]))))
            continue
        r["uses"] = [[at[x] for x in s] for s in steps]
    return wrong


def photos(root, recipes):
    """Give each recipe named in <root>/photos.json its photographs, the best first: r["photos"] = [{src, w, h, alt}]. The
    pictures are docs/wholefameats/photos/<name>.webp. Returns the ids of the recipes with no photograph of the dish itself
    (a picture marked "dish": false is of something else, like the berries before the cobbler), and the photographs that
    belong to a chapter, and to a day, and to no one recipe, as {chapter: [{src, w, h, alt}]} and {date: [...]}. One named
    under "steps", with words from the step it shows, stands with that step ("step", counted from 0 through them all).
    No file means none."""
    path = os.path.join(root, "photos.json")
    if not os.path.exists(path):
        return [r["id"] for r in recipes], {}, {}
    with open(path, encoding="utf-8") as fh:
        book = json.load(fh)
    by_id, shown, folder = {r["id"]: r for r in recipes}, set(), os.path.join(root, "docs", "wholefameats", "photos")

    def ready(names):
        for name in names:
            if name not in book["pictures"] or not os.path.exists(os.path.join(folder, name + ".webp")):
                sys.exit("photos.json: there is no picture %s; nothing written" % name)
        return [{"src": "photos/%s.webp" % n, "w": book["pictures"][n]["size"][0], "h": book["pictures"][n]["size"][1],
                 "alt": book["pictures"][n]["alt"]} for n in names]

    for i, names in book["recipes"].items():
        if i not in by_id:
            sys.exit("photos.json: %s is not a recipe; nothing written" % i)
        by_id[i]["photos"] = ready(names)
        steps = [s for g in by_id[i]["steps"] for s in g["items"]]
        for name, words in book.get("steps", {}).get(i, {}).items():
            at = [n for n, s in enumerate(steps) if words in s]
            if name not in names[1:] or len(at) != 1:
                sys.exit("photos.json: %s, on %s, has to be one of its photographs after the first, with words found in one step; nothing written" % (name, i))
            by_id[i]["photos"][names.index(name)]["step"] = at[0]
        if any(book["pictures"][n].get("dish", True) for n in names):
            shown.add(i)
    chapters = book.get("chapters", {})
    for chapter in chapters:
        if chapter not in SECTION_ORDER:
            sys.exit("photos.json: %s is not a chapter; nothing written" % chapter)
    return ([r["id"] for r in recipes if r["id"] not in shown], {c: ready(names) for c, names in chapters.items()},
            {d: ready(names) for d, names in book.get("days", {}).items()})


def coming_soon(root, recipes):
    """The dishes named in <root>/coming-soon.json (chapter: [titles]) that have no recipe yet, as a list of
    {"title", "section"}. A dish written as {"title", "tags"} keeps its tags ("non-alcoholic" is the one Home reads). Home shows them greyed out. One whose recipe has since been added, by the same title, is left
    out. No file means none."""
    path = os.path.join(root, "coming-soon.json")
    if not os.path.exists(path):
        return []
    with open(path, encoding="utf-8") as fh:
        chapters = json.load(fh)
    have = {r["title"].strip().lower() for r in recipes}
    for section in chapters:
        if section not in SECTION_ORDER:
            sys.exit("coming-soon.json: %s is not a chapter; nothing written" % section)
    dishes = [dict({"title": d} if isinstance(d, str) else d, section=s) for s in SECTION_ORDER for d in chapters.get(s, [])]
    dishes.sort(key=lambda d: (SECTION_ORDER.index(d["section"]), d["title"].lower()))
    return [d for d in dishes if d["title"].strip().lower() not in have]


def real_day(name, day):
    """Stops the build when a day in the file called name is not a date as the site writes them."""
    try:
        real = datetime.date.fromisoformat(day).isoformat() == day
    except ValueError:
        real = False
    if not real:
        sys.exit("%s: %s is not a date written like 2026-12-25; nothing written" % (name, day))


def day_notes(root):
    """The notes in <root>/day-notes.json ({"2026-12-05": "words"}) that everyone sees on a day's page. No file means none."""
    path = os.path.join(root, "day-notes.json")
    if not os.path.exists(path):
        return {}
    with open(path, encoding="utf-8") as fh:
        notes = json.load(fh)
    for day, words in notes.items():
        real_day("day-notes.json", day)
        if not isinstance(words, str) or not words.strip():
            sys.exit("day-notes.json: %s has no words; nothing written" % day)
    return {day: notes[day].strip() for day in sorted(notes)}


def made(root, recipes):
    """The days in <root>/made.json ({"2026-12-05": [ids]}), the dates on the recipes' notebook pages, earliest first.
    The calendar shows them. No file means none."""
    path = os.path.join(root, "made.json")
    if not os.path.exists(path):
        return {}
    with open(path, encoding="utf-8") as fh:
        days = json.load(fh)
    have = {r["id"] for r in recipes}
    for day, ids in days.items():
        real_day("made.json", day)
        for i in ids:
            if i not in have:
                sys.exit("made.json: %s, on %s, is not a recipe; nothing written" % (i, day))
        if len(set(ids)) != len(ids):
            sys.exit("made.json: %s names a recipe twice; nothing written" % day)
    return {day: days[day] for day in sorted(days)}


SITE = "https://pantsonmyhead.com/wholefameats/"
# Messages and the like read a page as the server sends it: they run no script, and an address after a # is the same
# page to them. So a recipe is shared by a page of its own, which carries its name and picture and hands a person on to
# the recipe (js/to.js).
SHARE_PAGE = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<meta name="color-scheme" content="light dark">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'">
<title>{title}</title>
<meta name="description" content="{about}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="Whole Fam Eats">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{about}">
<meta property="og:url" content="{site}r/{id}/">
{image}<link rel="icon" href="../../icons/icon-192.png" type="image/png">
<script src="../../js/to.js" data-to="../../#/r/{id}"></script>
</head>
<body>
<noscript><p><a href="../../#/r/{id}">{title}</a></p></noscript>
</body>
</html>
"""
SHARE_IMAGE = """<meta property="og:image" content="{site}previews/{file}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="{alt}">
<meta name="twitter:card" content="summary_large_image">
"""


def preview(root, r):
    """The picture a shared recipe shows: a photograph of the dish, previews/<id>.jpg, or its chapter's card."""
    card = "card-%s.png" % re.sub(r"[^a-z0-9]+", "-", (r.get("section") or "").lower()).strip("-")
    for name in (r["id"] + ".jpg", card):
        if os.path.exists(os.path.join(root, "docs", "wholefameats", "previews", name)):
            return name
    return ""


def share_pages(root, recipes):
    """Write docs/wholefameats/r/<id>/index.html for every recipe. Returns the ids with no picture and the pages of
    recipes that are gone."""
    folder, bare = os.path.join(root, "docs", "wholefameats", "r"), []
    for r in recipes:
        file, title = preview(root, r), html.escape(r["title"])
        chapter = html.escape(r.get("section") or "")  # a recipe may have none
        alt = title if file.endswith(".jpg") else "A drawing for " + chapter
        page = SHARE_PAGE.format(site=SITE, id=r["id"], title=title, about="A recipe from Whole Fam Eats" + (": " + chapter if chapter else ""),
                                 image=SHARE_IMAGE.format(site=SITE, file=file, alt=alt) if file else "")
        if not file:
            bare.append(r["id"])
        os.makedirs(os.path.join(folder, r["id"]), exist_ok=True)
        with open(os.path.join(folder, r["id"], "index.html"), "w", encoding="utf-8") as fh:
            fh.write(page)
    return bare, sorted(set(os.listdir(folder)) - {r["id"] for r in recipes}) if recipes else []


def main(root=ROOT):
    """Check the recipes in <root>/recipes and write <root>/docs/wholefameats/data/recipes.json. root is this project,
    except in tools/test_build.py, which builds a throwaway folder."""
    recipes, bad, pages = [], 0, scans(root)
    for path in sorted(glob.glob(os.path.join(root, "recipes", "*.json"))):
        name = os.path.basename(path)[:-5]
        shown = "recipes/%s.json" % name       # every message names the file it is about
        try:
            with open(path, encoding="utf-8") as fh:
                r = json.load(fh)
        except (ValueError, UnicodeDecodeError) as e:
            print("%s: not valid JSON: %s" % (shown, e))
            bad += 1
            continue
        errs = check(r, name)
        for e in errs:
            print("%s: %s" % (shown, e))
        bad += bool(errs)
        if not errs:
            pdf = "pdf/%s-v%s.pdf" % (r["id"], r["version"])
            if os.path.exists(os.path.join(root, "docs", "wholefameats", pdf)):
                r["pdf"] = pdf
            if r["id"] in pages:
                r["scans"] = pages[r["id"]]
            recipes.append(with_also(r))    # grams beside the amounts, worked out here and kept out of the recipe files
    if bad:
        sys.exit("%d recipe file(s) failed; nothing written" % bad)
    recipes.sort(key=lambda r: (SECTION_ORDER.index(r.get("section")) if r.get("section") in SECTION_ORDER else len(SECTION_ORDER),
                                r["title"].lower()))
    coming, days, notes = coming_soon(root, recipes), made(root, recipes), day_notes(root)
    (unseen, around, that_day), same, astray = photos(root, recipes), twins(root), beside(root, recipes)
    out = os.path.join(root, "docs", "wholefameats", "data", "recipes.json")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    with open(out, "w", encoding="utf-8") as fh:
        json.dump({"sections": SECTION_ORDER, "recipes": recipes, "coming": coming, "made": days, "twins": same, "ends": ends(root), "chapterPhotos": around, "dayPhotos": that_day, "dayNotes": notes}, fh, ensure_ascii=False, separators=(",", ":"))
        fh.write("\n")
    print("%d recipes -> %s (%d with a PDF)" % (len(recipes), out, sum(1 for r in recipes if r.get("pdf"))))
    if "--no-photo" in sys.argv:
        print("\n".join("  " + r["title"] for r in recipes if r["id"] in unseen))
    print("%d of them have no photograph of the dish yet (--no-photo names them)" % len(unseen))
    print("%d of them show each step's ingredients beside it (uses.json)" % sum(1 for r in recipes if "uses" in r))
    for line in astray:
        print("Note: uses.json, %s. It keeps the plain list." % line)
    bare, gone = share_pages(root, recipes)
    if bare and os.path.isdir(os.path.join(root, "docs", "wholefameats", "previews")):
        print("Note: no picture to share in docs/wholefameats/previews for: %s." % ", ".join(bare))
    if gone:
        print("Note: docs/wholefameats/r has a page for a recipe that is not here: %s. It is still published with the site." % ", ".join(gone))
    spare = unlinked_pdfs(root, recipes)
    if spare:
        one = len(spare) == 1
        print("Note: no recipe links to %s in docs/wholefameats: %s. %s still published with the site. tools/make_pdf.py "
              "takes out a recipe's earlier PDFs when it makes the new one; a file left over can be deleted."
              % ("this PDF" if one else "these %d PDFs" % len(spare), ", ".join(spare), "It is" if one else "They are"))

    lost = sorted(set(pages) - {r["id"] for r in recipes})
    if lost:
        print("Note: scans in docs/wholefameats/notes belong to no recipe: %s. They are still published with the site." % ", ".join(lost))


if __name__ == "__main__":
    main()
