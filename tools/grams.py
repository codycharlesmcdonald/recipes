"""The same amount another way: grams beside cups, spoons, sticks, ounces and pounds, and spoons beside a few grams.

    python3 -I -B tools/grams.py [recipe-id ...]     lists what each recipe shows

Cody asked for grams beside most ingredients, where it makes sense (Dec 26, 2026). The recipe files hold the amounts
as they were written; nothing here is written into them. tools/build.py and tools/make_pdf.py work the second amount
out each time, as `also`, so it is always a conversion of the amount beside it and never one of Cody's own numbers.

It stays out where a weight does not help: eggs, cloves and other whole things, pinches, herbs, spices, cocktails,
and spoonfuls under 5 grams, which a spoon measures better than a kitchen scale (yeast is the exception). Salt has a
weight only when the recipe says which: a tablespoon of kosher salt is 8 g in one brand and 16 g in another.

A name that is not in the table gets no weight. To add one, put its grams per US cup in CUP, from a published table,
and the names the recipes call it by in NAMES. Weights in CUP are USDA FoodData Central (SR Legacy) household measures,
except those marked KA, which are from King Arthur Baking's ingredient weight chart. Standard library only.
"""
import glob
import json
import os
import re
import sys

CUP = {
    "water": 236.6,                    # and so 1 g to the ml
    "milk": 244, "cream": 238, "sour cream": 230, "yogurt": 245, "stock": 240,
    "wine": 235,                       # a dry wine weighs a hair less than water
    "olive oil": 216, "oil": 218, "butter": 226.8, "lard": 205, "mayo": 220, "ketchup": 240, "tomato paste": 262, "passata": 245,
    "peanut butter": 258, "honey": 339, "lemon juice": 244, "vinegar": 238, "soy sauce": 255, "worcestershire": 275,
    "granulated sugar": 200, "brown sugar": 220, "confectioners sugar": 120, "corn starch": 128,
    "flour": 120,                      # KA, all-purpose and bread flour alike
    "oats": 89, "chocolate": 170, "mini chocolate chips": 177, "cheddar": 113, "diced onion": 142,        # KA
    "parmesan": 100, "rice": 200,      # short grain, uncooked
    "fine salt": 288, "baking powder": 192, "baking soda": 288,                                           # KA
    "yeast": 7 / 2.25 * 48,            # a packet is 7 g, 2 1/4 teaspoons
}
NAMES = {
    "water": "water|warm water|cold water|hot water|hot tap water|boiling water|filtered water",
    "milk": "milk|whole milk|warm milk",
    "cream": "cream|heavy cream|whipping cream|heavy whipping cream",
    "yogurt": "greek yogurt",
    "stock": "stock|chicken stock|beef stock|vegetable stock|low-sodium chicken broth|chicken broth",
    "wine": "red wine|chablis|pinot|dry white wine|dry italian white wine|pinot gris|pinot noir",
    "olive oil": "extra virgin olive oil|nice extra virgin olive oil|good extra virgin olive oil|evoo|nice evoo|good evoo|olive oil|olive oil (evoo)|shallot oil",
    "oil": "neutral oil|vegetable oil|veg oil|veggie oil|canola oil|avocado oil|fry oil|canola or neutral oil|toasted sesame oil|oil",
    "butter": "butter|salted butter|unsalted butter|salted irish butter",
    "lard": "pork lard|lard",
    "mayo": "mayo|kewpie mayo",
    "lemon juice": "lemon juice|fresh lemon juice",
    "vinegar": "vinegar|white vinegar|distilled white vinegar|red wine vinegar|white wine vinegar|apple cider vinegar|rice vinegar|sherry vinegar",
    "soy sauce": "soy sauce|soy",
    "granulated sugar": "sugar|granulated sugar",
    "brown sugar": "brown sugar|light brown sugar",
    "flour": "flour|ap flour|all-purpose flour|unbleached flour|bread flour",
    "oats": "rolled oats",
    "chocolate": "semisweet chocolate",
    "mini chocolate chips": "semisweet mini chocolate chips",
    "cheddar": "shredded cheddar cheese",
    "parmesan": "parmesan|grated parm|parmigiano reggiano",
    "rice": "arborio rice|sushi rice",
    "yeast": "instant yeast|active dry yeast|dry active yeast",
}
KIND = {name: kind for kind in CUP for name in NAMES.get(kind, kind).split("|")}
VOLUME = {"cup": 1, "pint": 2, "tablespoon": 1 / 16, "teaspoon": 1 / 48, "ml": 1 / 236.588}
WEIGHT = {"oz": 28.35, "ounce": 28.35, "lb": 453.59, "pound": 453.59}
STICK = 113.4
LIQUID = {"water", "milk", "cream", "stock", "wine", "olive oil", "oil"}
SPOONS = [(1 / 4, "1/4"), (1 / 3, "1/3"), (1 / 2, "1/2"), (2 / 3, "2/3"), (3 / 4, "3/4")]


def number(qty):
    """"1 1/2" -> 1.5. None for a range, a "1+" or a word: an amount that loose has no one weight."""
    text = str(qty).strip().lower().replace("about ", "", 1)
    if text in ("a half", "half a"):
        return 0.5
    if text in ("a", "an"):
        return 1.0
    m = re.match(r"^(?:(\d+(?:\.\d+)?)(?: (\d+)/(\d+))?|(\d+)/(\d+))$", text)
    if not m:
        return None
    whole, a, b, c, d = m.groups()
    return int(c) / int(d) if c else float(whole) + (int(a) / int(b) if a else 0)


def singular(unit):
    unit = str(unit).strip().lower()
    return {"lbs": "lb"}.get(unit, unit[:-1] if unit.endswith("s") else unit)


def grams_text(g):
    if g < 5:
        return ("%.1f" % (int(g * 2 + .5) / 2)).replace(".0", "") + " g"
    n = int(g + .5) if g < 1000 else int(g / 10 + .5) * 10
    return format(n, ",") + " g"


def spoons_text(g, kind):
    """A few grams in cups or spoons: "2 1/4 teaspoons", or "about 1/4 cup" when no measure is within 3 percent."""
    cups, found = g / CUP[kind], []
    for unit, size, most, parts in (("cup", 1, 1, SPOONS), ("tablespoon", 1 / 16, 3, SPOONS[2:3]), ("teaspoon", 1 / 48, 2.5, SPOONS[::2])):
        for n in range(int(most) + 1):
            for part, words in [(0, "")] + parts:
                if (1 if unit == "tablespoon" else 1 / 4) <= n + part <= most:
                    off = abs((n + part) * size / cups - 1)
                    label = " ".join(x for x in (str(n) if n else "", words) if x)
                    found.append((off > .03, off if off > .03 else 0, label + " " + unit + ("s" if n + part > 1 else "")))
    rough, off, words = min(found, key=lambda x: x[:2])
    return "" if off > .08 else ("about " if rough else "") + words


def also(item, drinks=False):
    """The second amount for one ingredient, or "" when it has none. drinks: the recipe is a cocktail."""
    if item.get("aside") or drinks:
        return ""
    n, unit, note = number(item.get("qty", "")), singular(item.get("unit", "")), str(item.get("note", "")).lower()
    name = str(item.get("name", "")).strip().lower().replace("\u2019", "'")
    if not n or re.search(r"\bcooked\b", note):
        return ""
    if name == "onion" and "diced" in note:
        name = "diced onion"
    kind = KIND.get(name)
    if unit == "g":
        said = re.search(r"\d ?(cups?|tablespoons?|teaspoons?|oz|by weight)\b", note)
        return spoons_text(n, kind) if kind and n <= 60 and not said else ""
    if re.search(r"\d ?g\b", note):
        return ""
    if unit in WEIGHT:
        return grams_text(n * WEIGHT[unit])
    if unit == "stick" and kind == "butter":
        return grams_text(n * STICK)
    if not kind or unit not in VOLUME or (unit in ("pint", "ml") and kind not in LIQUID):
        return ""
    g = n * VOLUME[unit] * CUP[kind]
    return grams_text(g) if g <= 1000 and (g >= 5 or (kind == "yeast" and g >= 1)) else ""


def with_also(r):
    """A copy of a recipe with `also` on each ingredient that has one. One that came with the file is not kept."""
    out = json.loads(json.dumps(r))
    drinks = out.get("section") == "Drinks" and "non-alcoholic" not in (out.get("tags") or [])
    for g in out.get("ingredients") or []:
        for i in g["items"]:
            i.pop("also", None)
            words = also(i, drinks)
            if words:
                i["also"] = words
    return out


def main(ids):
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    for path in sorted(glob.glob(os.path.join(root, "recipes", "*.json"))):
        with open(path, encoding="utf-8") as fh:
            r = with_also(json.load(fh))
        if ids and r["id"] not in ids:
            continue
        print(r["id"])
        for i in (x for g in r["ingredients"] for x in g["items"]):
            amount = " ".join(x for x in (i.get("qty", ""), i.get("unit", "")) if x)
            print("  %-12s %s%s" % (i.get("also", "-"), " ".join(x for x in (amount, i["name"]) if x), ", " + i["note"] if i.get("note") else ""))


if __name__ == "__main__":
    main(sys.argv[1:])
