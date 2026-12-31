"""Checks for tools/build.py: the rules a recipe file must keep, above all the rules for days (the tag on a
recipe that cannot be made in one day). Also that the tablet PDF words the tag the way the site does, that
tools/make_pdf.py takes a recipe's earlier PDFs out of the folder, that the build names a PDF no recipe links
to, and that the PDFs that are there are the size of the tablet's screen.

    python3 -I -B tools/test_build.py

Recipes are handed to the checker as plain data, and the whole builds and the PDF folders here are throwaway
folders, so nothing is written into recipes/ or docs/. The real recipes and PDFs are only read. Standard
library only.
"""
import contextlib
import glob
import html
import importlib.util
import io
import json
import os
import re
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)


def load(name):
    """A tool from this folder as a module, by its path (python3 -I does not look in the folder by itself)."""
    spec = importlib.util.spec_from_file_location(name, os.path.join(HERE, name + ".py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


build = load("build")
make_pdf = load("make_pdf")
grams = load("grams")

DAYS_SHAPE = "days must be a whole number from 2 to 14 (leave it out for a recipe made the same day)"


def site_lib():
    """The words of docs/wholefameats/js/lib.js, where the site keeps the same numbers and the tag's words."""
    with open(os.path.join(ROOT, "docs", "wholefameats", "js", "lib.js"), encoding="utf-8") as fh:
        return fh.read()


def recipe(**changes):
    """A recipe that passes every check, with some fields changed. A value of None takes the field out."""
    r = {"schema": 1, "id": "test-beans", "version": 1, "title": "Test Beans", "total_minutes": 600,
         "ingredients": [{"section": "", "items": [{"qty": "1", "unit": "lb", "name": "beans", "note": ""}]}],
         "steps": [{"section": "", "items": ["Cook the beans."]}]}
    for key, value in changes.items():
        if value is None:
            r.pop(key, None)
        else:
            r[key] = value
    return r


def problems(**changes):
    return build.check(recipe(**changes), "test-beans")


class DaysRules(unittest.TestCase):
    def test_a_good_recipe_has_nothing_wrong(self):
        self.assertEqual(problems(), [])

    def test_days_is_optional_under_a_day(self):
        self.assertEqual(problems(total_minutes=600), [])
        self.assertEqual(problems(total_minutes=1439), [])

    def test_under_a_day_days_is_the_writers_call(self):
        # a 10-hour overnight soak is a 2-day recipe if its writer says so
        self.assertEqual(problems(total_minutes=600, days=2), [])
        self.assertEqual(problems(total_minutes=20, days=3), [])
        self.assertEqual(problems(total_minutes=600, days=14), [])

    def test_days_1_is_refused(self):
        self.assertEqual(problems(days=1), [DAYS_SHAPE])

    def test_days_15_is_refused(self):
        self.assertEqual(problems(days=15), [DAYS_SHAPE])

    def test_days_two_and_a_half_is_refused(self):
        self.assertEqual(problems(days=2.5), [DAYS_SHAPE])

    def test_days_as_text_is_refused(self):
        self.assertEqual(problems(days="2"), [DAYS_SHAPE])

    def test_other_things_that_are_not_a_number_of_days(self):
        for bad in (0, -2, 2.0, True, False, [2], {"n": 2}, ""):
            self.assertEqual(problems(days=bad), [DAYS_SHAPE], repr(bad))
        with_null = recipe()
        with_null["days"] = None          # "days": null in the file
        self.assertEqual(build.check(with_null, "test-beans"), [DAYS_SHAPE])

    def test_a_total_of_a_day_with_no_days_is_refused(self):
        self.assertEqual(problems(total_minutes=1440),
                         ["total_minutes is 1440, which is 24 hours or more, so the recipe cannot be made in one day: add days, at least 2"])

    def test_a_total_of_a_day_with_days_2_or_more_passes(self):
        self.assertEqual(problems(total_minutes=1440, days=2), [])
        self.assertEqual(problems(total_minutes=1440, days=5), [])
        self.assertEqual(problems(total_minutes=2879, days=2), [])

    def test_a_total_of_two_days_with_days_2_is_refused(self):
        self.assertEqual(problems(total_minutes=2880, days=2),
                         ["days is 2, but total_minutes is 2880, which needs days of at least 3"])
        self.assertEqual(problems(total_minutes=2880, days=3), [])
        self.assertEqual(problems(total_minutes=2880),
                         ["total_minutes is 2880, which is 24 hours or more, so the recipe cannot be made in one day: add days, at least 3"])

    def test_the_longest_total_can_still_be_written(self):
        # two weeks is the most a total can be, and 14 is the most days can be, so the least stops at 14
        self.assertEqual(problems(total_minutes=20160, days=14), [])
        self.assertEqual(problems(total_minutes=20160, days=13),
                         ["days is 13, but total_minutes is 20160, which needs days of at least 14"])

    def test_the_fewest_days_a_total_allows(self):
        self.assertEqual([build.min_days(n) for n in (1, 600, 1439, 1440, 2879, 2880, 4320, 18719, 18720, 20160)],
                         [1, 1, 1, 2, 2, 3, 4, 13, 14, 14])

    def test_a_wrong_total_is_said_once_without_a_days_line_on_top(self):
        for bad in (0, -5, "60", 20161):
            said = problems(total_minutes=bad, days=2)
            self.assertEqual(len(said), 1, repr(bad))
            self.assertIn("total_minutes must be a whole number above zero", said[0])

    def test_wrong_days_on_a_day_long_recipe_is_one_plain_line(self):
        self.assertEqual(problems(total_minutes=1440, days=1), [DAYS_SHAPE])

    def test_an_ingredient_links_only_to_an_https_address(self):
        def with_link(link):
            return problems(ingredients=[{"section": "", "items": [{"qty": "", "unit": "", "name": "beans", "note": "", "link": link}]}])
        self.assertEqual(with_link("https://www.example.com/products/beans"), [])
        for bad in ("http://www.example.com/beans", "javascript:alert(1)", "/products/beans", "https://example.com/a b", "", None, 5):
            self.assertEqual(with_link(bad), ["an ingredient's link must be an https address"], bad)

    def test_the_same_numbers_as_the_site(self):
        lib = site_lib()
        self.assertEqual(int(re.search(r"export const MAX_DAYS = (\d+);", lib).group(1)), build.MAX_DAYS)
        self.assertEqual(int(re.search(r"export const MAX_MINUTES = (\d+);", lib).group(1)), build.MAX_MINUTES)


class TheRealRecipes(unittest.TestCase):
    # Nothing here counts the recipes or says which of them carry days: a recipe added, or one more tagged,
    # must not fail a test. The larp is the recipe the tag was made for, so that one is looked at by name.
    def test_every_recipe_file_passes_and_the_larp_says_its_days(self):
        files = sorted(glob.glob(os.path.join(ROOT, "recipes", "*.json")))
        self.assertTrue(files, "no recipe files were found")
        days = {}
        for path in files:
            name = os.path.basename(path)[:-5]
            with open(path, encoding="utf-8") as fh:
                r = json.load(fh)
            self.assertEqual(build.check(r, name), [], name)
            if "days" in r:
                days[name] = r["days"]
        self.assertGreaterEqual(days.get("larp-chicken-and-sticky-rice", 0), 2)
        for name, n in days.items():
            self.assertEqual(make_pdf.days_label({"days": n}), "%d-day recipe" % n, name)


class OwnRecipeAddresses(unittest.TestCase):
    """A visitor's own recipes live at "my--" and a plain id on their device (docs/wholefameats/js/own.js). That never
    meets a cookbook address because the build refuses "--" in an id, so these hold the two to the same rule."""

    def test_an_address_of_ones_own_is_never_a_cookbook_id(self):
        self.assertIn("id is not a slug", build.check(recipe(id="my--beans"), "my--beans"))

    def test_the_file_a_visitor_downloads_is_a_cookbook_id(self):
        # Download recipe file gives the plain part back, which the build takes as it is
        self.assertEqual(build.check(recipe(id="beans"), "beans"), [])

    def test_the_site_holds_the_same_id_rule(self):
        with open(os.path.join(ROOT, "docs", "wholefameats", "js", "own.js"), encoding="utf-8") as fh:
            own = fh.read()
        self.assertIn('const ID = /' + build.ID_RE.pattern.replace("(-", "(?:-") + '/;', own)
        self.assertEqual(int(re.search(r"export const MAX_ID = (\d+);", own).group(1)), 60)
        self.assertIn('export const OWN_MARK = "my--";', own)


class WholeBuild(unittest.TestCase):
    """The build run from start to finish on a throwaway folder shaped like the project."""

    def run_build(self, recipes, pdfs=(), notes=()):
        with tempfile.TemporaryDirectory(prefix="recipe-build-test-") as root:
            os.makedirs(os.path.join(root, "recipes"))
            for r in recipes:
                with open(os.path.join(root, "recipes", r["id"] + ".json"), "w", encoding="utf-8") as fh:
                    json.dump(r, fh)
            if pdfs:
                os.makedirs(os.path.join(root, "docs", "wholefameats", "pdf"))
            for name in pdfs:       # stand-ins: the build only looks at which files are there
                with open(os.path.join(root, "docs", "wholefameats", "pdf", name), "wb") as fh:
                    fh.write(b"%PDF-1.4\n")
            if notes:
                os.makedirs(os.path.join(root, "docs", "wholefameats", "notes"))
            for name in notes:
                with open(os.path.join(root, "docs", "wholefameats", "notes", name), "wb") as fh:
                    fh.write(b"RIFF")
            said, stopped = io.StringIO(), None
            with contextlib.redirect_stdout(said):
                try:
                    build.main(root)
                except SystemExit as e:
                    stopped = str(e)
            out = os.path.join(root, "docs", "wholefameats", "data", "recipes.json")
            data = None
            if os.path.exists(out):
                with open(out, encoding="utf-8") as fh:
                    data = json.load(fh)
            return said.getvalue(), stopped, data

    def test_the_built_data_carries_days(self):
        said, stopped, data = self.run_build([recipe(id="soaked-beans", title="Soaked Beans", total_minutes=840, days=2),
                                              recipe(id="quick-beans", title="Quick Beans", total_minutes=20)])
        self.assertIsNone(stopped, said)
        by_id = {r["id"]: r for r in data["recipes"]}
        self.assertEqual(by_id["soaked-beans"]["days"], 2)
        self.assertNotIn("days", by_id["quick-beans"])

    def test_a_recipe_with_too_few_days_stops_the_build_and_the_message_names_the_file(self):
        said, stopped, data = self.run_build([recipe(id="two-day-beans", title="Two Day Beans", total_minutes=2880, days=2),
                                              recipe(id="quick-beans", title="Quick Beans", total_minutes=20)])
        self.assertEqual(said.strip(), "recipes/two-day-beans.json: days is 2, but total_minutes is 2880, which needs days of at least 3")
        self.assertEqual(stopped, "1 recipe file(s) failed; nothing written")
        self.assertIsNone(data)

    def test_a_day_long_recipe_with_no_days_stops_the_build(self):
        said, stopped, data = self.run_build([recipe(id="long-beans", title="Long Beans", total_minutes=1440)])
        self.assertEqual(said.strip(), "recipes/long-beans.json: total_minutes is 1440, which is 24 hours or more, "
                                       "so the recipe cannot be made in one day: add days, at least 2")
        self.assertTrue(stopped)
        self.assertIsNone(data)

    def test_coming_soon_leaves_out_a_dish_whose_recipe_is_in(self):
        with tempfile.TemporaryDirectory() as root:
            self.assertEqual(build.coming_soon(root, []), [])
            with open(os.path.join(root, "coming-soon.json"), "w", encoding="utf-8") as fh:
                json.dump({"Proteins": ["Tostadas", "test beans", "Fondue"]}, fh)
            self.assertEqual(build.coming_soon(root, [recipe()]),
                             [{"title": "Fondue", "section": "Proteins"}, {"title": "Tostadas", "section": "Proteins"}])
            with open(os.path.join(root, "coming-soon.json"), "w", encoding="utf-8") as fh:
                json.dump({"Drinks": ["Mojito", {"title": "Hot Cocoa", "tags": ["non-alcoholic"]}, {"title": "test beans", "tags": []}]}, fh)
            self.assertEqual(build.coming_soon(root, [recipe()]),
                             [{"title": "Hot Cocoa", "tags": ["non-alcoholic"], "section": "Drinks"}, {"title": "Mojito", "section": "Drinks"}])
            with open(os.path.join(root, "coming-soon.json"), "w", encoding="utf-8") as fh:
                json.dump({"Lunch": ["Soup"]}, fh)
            with self.assertRaises(SystemExit):
                build.coming_soon(root, [])

    def test_a_pdf_no_recipe_links_to_is_named_by_the_build(self):
        # version 2 of the beans has its PDF; version 1's file was left behind, and so was one of a recipe that is gone
        beans = recipe(id="soaked-beans", title="Soaked Beans", version=2)
        said, stopped, data = self.run_build([beans], pdfs=["soaked-beans-v2.pdf", "soaked-beans-v1.pdf", "old-stew-v3.pdf"])
        self.assertIsNone(stopped, said)
        self.assertEqual(data["recipes"][0]["pdf"], "pdf/soaked-beans-v2.pdf")
        note = [line for line in said.splitlines() if line.startswith("Note:")]
        self.assertEqual(len(note), 1, said)
        self.assertIn("these 2 PDFs in docs/wholefameats: pdf/old-stew-v3.pdf, pdf/soaked-beans-v1.pdf. They are still published", note[0])
        self.assertNotIn("soaked-beans-v2.pdf", note[0])
        said, _stopped, _data = self.run_build([beans], pdfs=["soaked-beans-v2.pdf", "soaked-beans-v1.pdf"])
        self.assertIn("Note: no recipe links to this PDF in docs/wholefameats: pdf/soaked-beans-v1.pdf. It is still published", said)

    def test_no_note_when_every_pdf_is_linked(self):
        beans = recipe(id="soaked-beans", title="Soaked Beans", version=2)
        said, stopped, _data = self.run_build([beans], pdfs=["soaked-beans-v2.pdf"])
        self.assertIsNone(stopped, said)
        self.assertNotIn("Note:", said)
        said, stopped, _data = self.run_build([beans])          # no pdf folder at all
        self.assertIsNone(stopped, said)
        self.assertNotIn("Note:", said)

    def test_a_recipe_lists_the_scans_of_its_own_pages_in_page_order(self):
        beans, more = recipe(id="soaked-beans", title="Soaked Beans"), recipe(id="soaked-beans-2", title="Soaked Beans Again")
        plain = recipe(id="quick-beans", title="Quick Beans")
        said, stopped, data = self.run_build([beans, more, plain], notes=["soaked-beans-10.webp", "soaked-beans-2.webp", "soaked-beans-1.webp",
                                                                          "soaked-beans-2-1.webp", "old-stew-1.webp", "readme.txt"])
        self.assertIsNone(stopped, said)
        by_id = {r["id"]: r for r in data["recipes"]}
        self.assertEqual(by_id["soaked-beans"]["scans"], ["notes/soaked-beans-1.webp", "notes/soaked-beans-2.webp", "notes/soaked-beans-10.webp"])
        self.assertEqual(by_id["soaked-beans-2"]["scans"], ["notes/soaked-beans-2-1.webp"])
        self.assertNotIn("scans", by_id["quick-beans"])
        self.assertIn("Note: scans in docs/wholefameats/notes belong to no recipe: old-stew.", said)

    def test_every_real_scan_belongs_to_a_recipe(self):
        ids = {os.path.basename(p)[:-5] for p in glob.glob(os.path.join(ROOT, "recipes", "*.json"))}
        self.assertEqual(sorted(set(build.scans(ROOT)) - ids), [])

    def test_the_real_pdf_folder_holds_only_pdfs_a_recipe_links_to(self):
        recipes = []
        for path in sorted(glob.glob(os.path.join(ROOT, "recipes", "*.json"))):
            with open(path, encoding="utf-8") as fh:
                r = json.load(fh)
            r["pdf"] = "pdf/%s-v%s.pdf" % (r["id"], r["version"])
            recipes.append(r)
        self.assertEqual(build.unlinked_pdfs(ROOT, recipes), [])


class EarlierPdfs(unittest.TestCase):
    """make_pdf.py takes a recipe's earlier PDFs out of the folder once the new one is there."""

    def folder(self, names):
        tmp = tempfile.TemporaryDirectory(prefix="recipe-pdf-test-")
        self.addCleanup(tmp.cleanup)
        for name in names:
            with open(os.path.join(tmp.name, name), "wb") as fh:
                fh.write(b"%PDF-1.4\n")
        return tmp.name

    def test_earlier_versions_go_and_everything_else_stays(self):
        names = ["beans-v1.pdf", "beans-v2.pdf", "beans-v3.pdf", "beans-v4.pdf", "beans-v10.pdf",
                 "beans-and-rice-v1.pdf", "beans-v2-v1.pdf", "green-beans-v1.pdf", "beans-v1.html", "beans-vx.pdf", "beans.pdf"]
        folder = self.folder(names)
        gone = make_pdf.remove_earlier_pdfs(folder, "beans", 3)
        self.assertEqual([os.path.basename(p) for p in gone], ["beans-v1.pdf", "beans-v2.pdf"])
        self.assertEqual(sorted(os.listdir(folder)), sorted(n for n in names if n not in ("beans-v1.pdf", "beans-v2.pdf")))

    def test_nothing_goes_while_the_new_pdf_is_not_there(self):
        folder = self.folder(["beans-v1.pdf", "beans-v2.pdf"])
        self.assertEqual(make_pdf.remove_earlier_pdfs(folder, "beans", 3), [])
        self.assertEqual(sorted(os.listdir(folder)), ["beans-v1.pdf", "beans-v2.pdf"])

    def test_a_first_version_has_nothing_earlier(self):
        folder = self.folder(["beans-v1.pdf"])
        self.assertEqual(make_pdf.remove_earlier_pdfs(folder, "beans", 1), [])
        self.assertEqual(os.listdir(folder), ["beans-v1.pdf"])

    def test_an_id_with_marks_in_it_is_matched_as_plain_text(self):
        folder = self.folder(["a.b-v1.pdf", "axb-v1.pdf", "a.b-v2.pdf"])
        self.assertEqual([os.path.basename(p) for p in make_pdf.earlier_pdfs(folder, "a.b", 2)], ["a.b-v1.pdf"])

    def test_a_folder_that_is_not_there(self):
        self.assertEqual(make_pdf.earlier_pdfs(os.path.join(self.folder([]), "nowhere"), "beans", 3), [])


class TabletPdfPage(unittest.TestCase):
    def test_the_pdfs_that_are_there_are_within_a_pixel_of_the_tablet_screen(self):
        # make_pdf.py asks for 509.3 x 679.1 pt and Chrome writes a little under that; the tablet's screen is
        # 1620 x 2160 px at 229 px to the inch. Read from the files themselves, the first page's size.
        measured = 0
        for path in sorted(glob.glob(os.path.join(ROOT, "docs", "wholefameats", "pdf", "*.pdf"))):
            with open(path, "rb") as fh:
                box = re.search(rb"/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]", fh.read())
            if not box:
                continue        # written in a way this plain reading cannot see; the others stand for it
            measured += 1
            wide, tall = (float(n) * 229 / 72 for n in box.groups())
            self.assertLess(abs(wide - 1620), 1, path)
            self.assertLess(abs(tall - 2160), 1, path)
            self.assertLessEqual(float(box.group(1)), make_pdf.PAGE_W, path)
            self.assertLessEqual(float(box.group(2)), make_pdf.PAGE_H, path)
        self.assertGreater(measured, 0, "no PDF's page size could be read")


class TabletPdfWords(unittest.TestCase):
    def test_the_label(self):
        self.assertEqual([make_pdf.days_label({"days": n}) for n in (2, 3, 14)], ["2-day recipe", "3-day recipe", "14-day recipe"])
        self.assertEqual([make_pdf.days_label(r) for r in ({}, {"days": 1}, {"days": 15}, {"days": 2.5}, {"days": "2"}, {"days": True})], [""] * 6)

    def test_the_site_makes_the_same_words(self):
        self.assertIn('n + "-day recipe"', site_lib())

    def test_the_tag_is_in_the_line_that_carries_the_time(self):
        made_up = recipe(time_text="a day", total_minutes=1440, days=2, **{"yield": "8 people"})
        self.assertIn('<p class="meta">Ready in a day. 2-day recipe. Serves 8 people.</p>', make_pdf.build_html(made_up))
        # with no words of the writer's for the time, the time is counted in hours, never as "1 day" beside the tag
        self.assertIn('<p class="meta">Ready in 24 hours. 2-day recipe.</p>', make_pdf.build_html(recipe(total_minutes=1440, days=2)))

    def test_the_real_larp_says_it_right_after_the_time(self):
        # its own words for the time are not pinned here, only that the tag is the sentence after them
        with open(os.path.join(ROOT, "recipes", "larp-chicken-and-sticky-rice.json"), encoding="utf-8") as fh:
            larp = json.load(fh)
        label = make_pdf.days_label(larp)
        self.assertTrue(label)
        self.assertRegex(make_pdf.build_html(larp), r'<p class="meta">Ready in [^<.]*\. %s\.' % re.escape(label))

    def test_a_same_day_recipe_has_no_tag(self):
        page = make_pdf.build_html(recipe(time_text="10 hours"))
        self.assertIn('<p class="meta">Ready in 10 hours.</p>', page)
        self.assertNotIn("day recipe", page)



class Made(unittest.TestCase):
    def days(self, root, text):
        with open(os.path.join(root, "made.json"), "w", encoding="utf-8") as fh:
            fh.write(text)
        return build.made(root, [recipe()])

    def test_the_days_come_in_order_and_no_file_is_none(self):
        with tempfile.TemporaryDirectory() as root:
            self.assertEqual(build.made(root, []), {})
            i = recipe()["id"]
            got = self.days(root, json.dumps({"2026-12-05": [i], "2025-12-05": [i]}))
            self.assertEqual(list(got), ["2025-12-05", "2026-12-05"])

    def test_a_wrong_day_an_unknown_recipe_or_one_named_twice_stops_the_build(self):
        i = recipe()["id"]
        with tempfile.TemporaryDirectory() as root:
            for bad in ({"2026-02-30": [i]}, {"12/5/26": [i]}, {"20261205": [i]}, {"2026-12-05": ["not-here"]}, {"2026-12-05": [i, i]}):
                with self.assertRaises(SystemExit, msg=str(bad)):
                    self.days(root, json.dumps(bad))


class DayNotes(unittest.TestCase):
    def notes(self, root, book):
        with open(os.path.join(root, "day-notes.json"), "w", encoding="utf-8") as fh:
            json.dump(book, fh)
        return build.day_notes(root)

    def test_the_notes_come_in_order_and_no_file_is_none(self):
        with tempfile.TemporaryDirectory() as root:
            self.assertEqual(build.day_notes(root), {})
            self.assertEqual(list(self.notes(root, {"2026-12-05": " Two sauces ", "2025-12-05": "One"}).items()), [("2025-12-05", "One"), ("2026-12-05", "Two sauces")])

    def test_a_wrong_day_or_no_words_stops_the_build(self):
        with tempfile.TemporaryDirectory() as root:
            for bad in ({"12/5/26": "x"}, {"2026-02-30": "x"}, {"2026-12-05": " "}, {"2026-12-05": 3}):
                with self.assertRaises(SystemExit, msg=str(bad)):
                    self.notes(root, bad)


class Meals(unittest.TestCase):
    """The meals in js/lib.js, against the page each has at its date."""
    SITE = os.path.join(ROOT, "docs", "wholefameats")

    def meals(self):
        with open(os.path.join(self.SITE, "js", "lib.js"), encoding="utf-8") as fh:
            text = fh.read()
        text = text[text.index("export const MEALS = ["):]
        text = text[:text.index("\n];")].replace("\\u2019", "\u2019")
        found = re.findall(r'title: "([^"]+)", day: "([0-9-]+)", href: "([0-9-]+/)"', text)
        self.assertEqual(len(found), text.count("{ id: "))
        self.assertTrue(found)
        return found

    def page(self, *path):
        with open(os.path.join(self.SITE, *path, "index.html"), encoding="utf-8") as fh:
            return fh.read()

    def test_every_meal_has_its_page_and_every_such_page_is_a_meal(self):
        for title, _, href in self.meals():
            page = self.page(href)
            for said in ('<meta property="og:title" content="%s">', "<title>%s</title>", "<h1>%s</h1>"):
                self.assertIn(said % html.escape(title), page)
            self.assertIn('<meta property="og:url" content="%s%s">' % (build.SITE, href), page)
        self.assertEqual(sorted(h for _, _, h in self.meals()),
                         sorted(n + "/" for n in os.listdir(self.SITE) if re.fullmatch(r"\d\d-\d\d-\d\d", n)))

    def test_an_older_address_under_events_hands_a_person_on_to_a_page_that_is_there(self):
        for p in glob.glob(os.path.join(self.SITE, "events", "*", "index.html")):
            page = self.page("events", os.path.basename(os.path.dirname(p)))
            to = re.search(r'<script src="../../js/to.js" data-to="../../([0-9-]+/)"></script>', page).group(1)
            self.assertIn(to, [h for _, _, h in self.meals()])

    def test_every_picture_is_there_and_used_and_says_nothing_about_where_it_was_taken(self):
        for _, _, href in self.meals():
            here = {os.path.basename(p) for p in glob.glob(os.path.join(self.SITE, href, "*.webp"))}
            self.assertEqual(set(re.findall(r'<img [^>]*src="([^"]+)"', self.page(href))), here, href)
            for name in here:
                with open(os.path.join(self.SITE, href, name), "rb") as fh:
                    data = fh.read()
                parts, at = [], 12  # a WebP file is a run of named parts; the camera's notes would be in one of their own
                while at < len(data):
                    parts.append(data[at:at + 4])
                    size = int.from_bytes(data[at + 4:at + 8], "little")
                    at += 8 + size + size % 2
                self.assertTrue(parts, name)
                self.assertEqual([p for p in parts if p in (b"EXIF", b"XMP ")], [], name)


class Photos(unittest.TestCase):
    """photos.json and pages.json, against the pictures they name."""
    SITE = os.path.join(ROOT, "docs", "wholefameats")

    def book(self, name):
        with open(os.path.join(ROOT, name), encoding="utf-8") as fh:
            return json.load(fh)

    def test_every_photo_is_named_used_and_the_size_it_says_and_holds_nothing_a_camera_wrote(self):
        book = self.book("photos.json")
        here = {n[:-5] for n in os.listdir(os.path.join(self.SITE, "photos"))}
        self.assertEqual(here, set(book["pictures"]))
        self.assertEqual(here, {n for of in ("recipes", "chapters", "days") for names in book[of].values() for n in names})
        with open(os.path.join(self.SITE, "data", "recipes.json"), encoding="utf-8") as fh:
            built = json.load(fh)
        for of, put in (("chapters", "chapterPhotos"), ("days", "dayPhotos")):
            self.assertEqual({k: [p["src"][7:-5] for p in shots] for k, shots in built[put].items()}, book[of])
        self.assertLessEqual(set(book["days"]), set(built["made"]))  # a day with no recipe has no page to show one on
        for name, said in book["pictures"].items():
            self.assertTrue(said["alt"].strip(), name)
            with open(os.path.join(self.SITE, "photos", name + ".webp"), "rb") as fh:
                data = fh.read()
            self.assertLess(len(data), 400000, name)
            self.assertEqual(data[12:16], b"VP8 ", name)  # the plain kind of WebP: a picture and nothing else
            self.assertEqual(int.from_bytes(data[4:8], "little") + 8, len(data), name)
            self.assertEqual(20 + int.from_bytes(data[16:20], "little") + int.from_bytes(data[16:20], "little") % 2, len(data), name)
            self.assertEqual([int.from_bytes(data[26:28], "little") & 0x3FFF, int.from_bytes(data[28:30], "little") & 0x3FFF], said["size"], name)

    def test_where_the_writing_ends_is_said_only_of_pages_that_are_there(self):
        for name, part in self.book("pages.json").items():
            self.assertTrue(os.path.exists(os.path.join(self.SITE, "notes", name + ".webp")), name)
            self.assertTrue(0.2 < part < 1, name)

    def test_a_page_two_recipes_share_stands_once(self):
        self.assertEqual(build.twins(ROOT), {"notes/horseradish-cream-sauce-sour-1.webp": "notes/horseradish-cream-sauce-hot-1.webp",
                                             "notes/shallot-crisps-and-oil-1.webp": "notes/roasted-garlic-1.webp"})


class Beside(unittest.TestCase):
    """uses.json: what each step takes in."""

    def built(self, book):
        r = {"id": "soup", "ingredients": [{"items": [{"name": "salt"}, {"name": "leek"}]}, {"items": [{"name": "salt"}, {"name": "a joke", "aside": True}]}],
             "steps": [{"items": ["Chop"]}, {"items": ["Salt", "Serve"]}]}
        with tempfile.TemporaryDirectory() as root:
            with open(os.path.join(root, "uses.json"), "w", encoding="utf-8") as fh:
                json.dump(book, fh)
            return build.beside(root, [r]), r.get("uses")

    def test_the_oil_is_written_out_in_every_list(self):
        # Cody, Dec 27, 2026: not everybody knows what EVOO means in a list of ingredients. In the steps it can stay.
        for path in glob.glob(os.path.join(ROOT, "recipes", "*.json")):
            with open(path, encoding="utf-8") as fh:
                items = [i for g in json.load(fh)["ingredients"] for i in g["items"]]
            self.assertFalse([i for i in items if "evoo" in json.dumps(i).lower()], path)

    def test_no_ingredient_stands_in_a_list_without_a_step(self):
        # Cody, Dec 27, 2026: "Don't leave an ingredient in without tying it to a step." An aside is a joke, and not one.
        with open(os.path.join(ROOT, "docs", "wholefameats", "data", "recipes.json"), encoding="utf-8") as fh:
            recipes = json.load(fh)["recipes"]
        loose = {}
        for r in recipes:
            items, used = [i for g in r["ingredients"] for i in g["items"]], {n for step in r.get("uses", []) for n in step}
            left = [i["name"] for n, i in enumerate(items) if n not in used and not i.get("aside")]
            if left and not (r.get("from") and "uses" not in r):  # one shared with the fam goes live as it was written
                loose[r["id"]] = left
        # the rest of this one is lost to time, and its page says so
        self.assertEqual(set(loose), {"phyllis-turners-chicken-spaghetti"}, loose)

    def test_names_become_places_in_the_list(self):
        self.assertEqual(self.built({"soup": [["leek"], ["salt", "salt#2"], []]}), ([], [[1], [0, 2], []]))

    def test_a_recipe_that_no_longer_fits_keeps_the_plain_list_and_is_named(self):
        for steps, why in (([["leek"], ["salt", "salt#2"]], "2 steps here, 3 in the recipe"), ([["leek"], ["salt", "salt#2"], ["dill"]], "not an ingredient: dill"),
                           ([["leek"], ["salt"], []], "in no step: salt#2")):
            self.assertEqual(self.built({"soup": steps}), (["soup: " + why], None))
        self.assertEqual(self.built({"stew": []}), (["stew: not a recipe"], None))

    def test_every_recipe_named_fits(self):
        recipes = []
        for name in sorted(os.listdir(os.path.join(ROOT, "recipes"))):
            if name.endswith(".json"):
                with open(os.path.join(ROOT, "recipes", name), encoding="utf-8") as fh:
                    recipes.append(json.load(fh))
        self.assertEqual(build.beside(ROOT, recipes), [])


class SharePages(unittest.TestCase):
    """What a message shows for a link: the name and picture in the page as the server sends it."""
    SITE = os.path.join(ROOT, "docs", "wholefameats")

    def said(self, *path):
        with open(os.path.join(self.SITE, *path), encoding="utf-8") as fh:
            page = fh.read()
        return {k: html.unescape(v) for k, v in re.findall(r'<meta property="(og:[a-z:_]+)" content="([^"]*)">', page)}

    def picture(self, address):
        """The size of a picture on the site, once it is sure to be there and to hold nothing a camera wrote."""
        self.assertTrue(address.startswith(build.SITE), address)
        with open(os.path.join(self.SITE, *address[len(build.SITE):].split("/")), "rb") as fh:
            data = fh.read()
        self.assertLess(len(data), 600000, address)
        if data[:8] == b"\x89PNG\r\n\x1a\n":
            self.assertNotIn(b"eXIf", data)
            return int.from_bytes(data[16:20], "big"), int.from_bytes(data[20:24], "big")
        self.assertEqual(data[:2], b"\xff\xd8", address)
        at, size = 2, None
        while data[at + 1] != 0xDA:  # a JPEG is a run of marked parts up to the picture itself
            mark, length = data[at + 1], int.from_bytes(data[at + 2:at + 4], "big")
            self.assertNotIn(mark, (0xE1, 0xED), address)  # where Exif, XMP and the like are kept
            if mark in (0xC0, 0xC1, 0xC2):
                size = int.from_bytes(data[at + 7:at + 9], "big"), int.from_bytes(data[at + 5:at + 7], "big")
            at += 2 + length
        return size

    def test_every_recipe_is_shared_by_its_own_name_and_a_picture(self):
        with open(os.path.join(self.SITE, "data", "recipes.json"), encoding="utf-8") as fh:
            recipes = json.load(fh)["recipes"]
        self.assertEqual(sorted(os.listdir(os.path.join(self.SITE, "r"))), sorted(r["id"] for r in recipes))
        for r in recipes:
            said = self.said("r", r["id"], "index.html")
            self.assertEqual((said["og:title"], said["og:url"]), (r["title"], build.SITE + "r/" + r["id"] + "/"))
            self.assertEqual(said["og:image"], build.SITE + "previews/" + build.preview(ROOT, r), r["id"])

    def test_a_recipe_with_no_chapter_and_no_picture_still_has_its_page(self):
        with tempfile.TemporaryDirectory() as tmp:
            bare, gone = build.share_pages(tmp, [{"id": "toast", "title": "Toast & \"Jam\""}])
            with open(os.path.join(tmp, "docs", "wholefameats", "r", "toast", "index.html"), encoding="utf-8") as fh:
                page = fh.read()
        self.assertEqual((bare, gone), (["toast"], []))
        self.assertIn('<meta property="og:title" content="Toast &amp; &quot;Jam&quot;">', page)
        self.assertNotIn("og:image", page)

    def test_a_recipe_with_no_chapter_and_no_picture_shows_the_sites_own(self):
        self.assertEqual(build.preview(ROOT, {"id": "shared-toast-0b09f51ff34e", "title": "Toast"}), "home.jpg")

    def test_every_picture_is_the_right_size_and_says_nothing_about_where_it_was_taken(self):
        pages = [("index.html",), ("calendar", "index.html")] + [tuple(os.path.relpath(p, self.SITE).split(os.sep))
                 for kind in ("r/*", "events/*", "[0-9]*-[0-9]*-[0-9]*") for p in glob.glob(os.path.join(self.SITE, kind, "index.html"))]
        shown = {self.said(*p)["og:image"] for p in pages}
        for address in shown:
            self.assertEqual(self.picture(address), (1200, 630), address)
        here = {build.SITE + "previews/" + n for n in os.listdir(os.path.join(self.SITE, "previews"))}
        self.assertEqual(here - shown, set())



class Grams(unittest.TestCase):
    """tools/grams.py: the same amount another way, always worked out and never kept in a recipe file."""

    def also(self, qty, unit, name, note="", drinks=False):
        return grams.also({"qty": qty, "unit": unit, "name": name, "note": note}, drinks)

    def test_amounts_get_grams(self):
        for want, item in (("46 g", ("3", "tablespoons", "warm milk")), ("7 g", ("2 1/4", "teaspoons", "active dry yeast")),
                           ("170 g", ("12", "tablespoons", "unsalted butter")), ("170 g", ("1.5", "sticks", "salted butter")),
                           ("180 g", ("1 1/2", "cups", "AP flour")), ("3.5 g", ("1 1/8", "teaspoons", "instant yeast")),
                           ("118 g", ("1/2", "cup", "water")), ("350 g", ("350", "ml", "warm water")), ("907 g", ("2", "lb", "chicken thighs")),
                           ("1,360 g", ("3", "lbs", "onions")), ("129 g", ("A half", "cup", "peanut butter"))):
            self.assertEqual(self.also(*item), want, item)

    def test_a_few_grams_get_spoons(self):
        for want, item in (("2 1/4 teaspoons", ("7", "g", "active dry yeast")), ("about 1 1/2 teaspoons", ("5", "g", "instant yeast")),
                           ("1/4 cup", ("50", "g", "sugar")), ("3 tablespoons", ("38", "g", "granulated sugar")), ("2 tablespoons", ("28", "g", "butter")),
                           ("about 1/4 cup", ("28", "g", "flour"))):
            self.assertEqual(self.also(*item), want, item)
        self.assertEqual(self.also("325", "g", "AP flour"), "", "a real weight needs no cups")

    def test_it_stays_out_where_a_weight_does_not_help(self):
        for item in (("4", "", "eggs"), ("1", "pinch", "salt"), ("1", "teaspoon", "kosher salt"), ("1/2", "cup", "salt"), ("1", "teaspoon", "sugar"),
                     ("1", "tablespoon", "dried oregano"), ("2 to 3", "tablespoons", "olive oil"), ("1+", "cups", "EVOO"), ("10", "cups", "water"),
                     ("1", "cup", "something new"), ("50", "g", "granulated sugar", "1/4 cup"), ("1/4", "cup", "flour", "about 35 g"),
                     ("1", "pint", "parmesan"), ("3", "cups", "sushi rice", "cooked")):
            self.assertEqual(self.also(*item), "", item)
        self.assertEqual(self.also("2", "oz", "vodka", drinks=True), "")

    def test_every_name_in_the_table_has_a_weight(self):
        self.assertEqual(set(grams.NAMES) - set(grams.CUP), set())
        self.assertTrue(all(name == name.lower() for name in grams.KIND))

    def test_no_recipe_file_holds_a_conversion(self):
        for path in glob.glob(os.path.join(ROOT, "recipes", "*.json")):
            with open(path, encoding="utf-8") as fh:
                items = [i for g in json.load(fh)["ingredients"] for i in g["items"]]
            self.assertFalse([i["name"] for i in items if "also" in i], path)

    def test_one_that_came_with_a_file_is_worked_out_again(self):
        r = recipe(ingredients=[{"section": "", "items": [{"qty": "2", "unit": "cups", "name": "flour", "note": "", "also": "120 g"},
                                                          {"qty": "2", "unit": "", "name": "eggs", "note": "", "also": "100 g"}]}])
        self.assertEqual([i.get("also") for i in grams.with_also(r)["ingredients"][0]["items"]], ["240 g", None])
        self.assertEqual(r["ingredients"][0]["items"][0]["also"], "120 g", "the recipe handed in is left as it was")

    def test_the_pdf_shows_it_after_the_amount(self):
        r = recipe(ingredients=[{"section": "", "items": [{"qty": "2", "unit": "cups", "name": "flour", "note": "sifted"}]}])
        self.assertIn('<span class="q">2 cups</span> (240 g) flour, sifted', make_pdf.build_html(r))


if __name__ == "__main__":
    unittest.main(verbosity=1)
