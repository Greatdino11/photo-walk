# /// script
# requires-python = ">=3.10"
# dependencies = ["pillow>=11", "playwright>=1.50"]
# ///
"""Builds the site from made-up photos, then walks through it in Chrome."""
import http.server
import io
import shutil
import sys
import tempfile
import threading
import unittest
from functools import partial
from pathlib import Path

from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
import add_photos  # noqa: E402

COLORS = {"Red Wall": (190, 60, 50), "green field": (70, 140, 70), "blue-hour": (60, 80, 150), "sand": (200, 170, 120)}


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_): pass


class SiteTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = Path(tempfile.mkdtemp(prefix="photo-walk-"))
        cls.site = cls.tmp / "site"
        cls.site.mkdir()
        for f in ("index.html", "main.js", "photos.js", "styles.css"):
            shutil.copy(ROOT / f, cls.site)
        made = []
        for i, (name, color) in enumerate(COLORS.items()):
            img = Image.new("RGB", (1500, 2250) if i % 2 else (2400, 1600), color)
            exif = Image.Exif()
            exif[0x010F] = "SecretCamera"                    # maker
            exif.get_ifd(0x8825)[1] = "N"                    # location
            if name == "sand":
                exif[0x0112] = 6                             # stored on its side
            made.append(cls.tmp / f"{name}.jpg")
            img.save(made[-1], exif=exif)
        add_photos.main(["--site", str(cls.site), "--fresh", *map(str, made)])

        cls.server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(cls.site)))
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()
        cls.play = sync_playwright().start()
        cls.browser = cls.play.chromium.launch(channel="chrome", args=["--enable-unsafe-swiftshader"])

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.play.stop()
        cls.server.shutdown()
        cls.server.server_close()
        shutil.rmtree(cls.tmp)

    def open(self, **options):
        page = self.browser.new_page(**({"viewport": {"width": 1200, "height": 750}} | options))
        self.addCleanup(page.close)
        self.errors = []
        page.on("pageerror", lambda e: self.errors.append(str(e)))
        page.on("response", lambda r: self.errors.append(f"{r.status} {r.url}") if r.status >= 400 and "favicon" not in r.url else None)
        page.goto(f"http://127.0.0.1:{self.server.server_port}/")
        page.wait_for_function("!document.documentElement.classList.contains('loading')")
        return page

    def press_right(self, page):
        """One press, then wait until the page has stopped scrolling for a dozen frames."""
        page.keyboard.press("ArrowRight")
        page.evaluate("""new Promise(done => {
            let last = -1, still = 0;
            (function frame() {
                still = scrollY > 0 && scrollY === last ? still + 1 : 0;
                last = scrollY;
                still >= 12 ? done() : requestAnimationFrame(frame);
            })();
        })""")

    def walk_through(self, page):
        for n in range(1, len(COLORS) + 1):
            self.press_right(page)
            page.wait_for_function(f"document.querySelector('#walk-num').textContent.startsWith('0{n} ')", timeout=20000)
        self.assertEqual(self.errors, [])

    def test_right_arrow_from_the_title_stops_at_the_first_photo(self):
        page = self.open(reduced_motion="reduce")
        self.press_right(page)
        self.assertTrue(page.text_content("#walk-num").startswith("01 "), page.text_content("#walk-num"))

    def test_three_sizes_with_nothing_hidden_inside(self):
        for folder, side in add_photos.SIZES.items():
            files = sorted(p.name for p in (self.site / "photos" / folder).iterdir())
            self.assertEqual(files, ["blue-hour.jpg", "green-field.jpg", "red-wall.jpg", "sand.jpg"])
            for p in (self.site / "photos" / folder).iterdir():
                with Image.open(p) as img:
                    self.assertEqual(max(img.size), side)
                    self.assertEqual(dict(img.getexif()), {})
                self.assertNotIn(b"SecretCamera", p.read_bytes())

    def test_sideways_photos_are_turned_upright(self):
        with Image.open(self.site / "photos/full/sand.jpg") as img:
            self.assertGreater(img.width, img.height)

    def test_page_colors_match_the_photos(self):
        js = (self.site / "photos.js").read_text()
        r, g, b = COLORS["Red Wall"]
        line = next(x for x in js.splitlines() if '"red-wall": {' in x)
        got = [int(line.split('color: "#')[1][i:i + 2], 16) for i in (0, 2, 4)]
        self.assertTrue(all(abs(a - e) <= 3 for a, e in zip(got, (r, g, b))), got)

    def test_curved_walk(self):
        page = self.open()
        self.assertTrue(page.evaluate("document.body.classList.contains('curved')"), "WebGL should be on in this test")
        self.walk_through(page)

    def test_no_hard_line_where_photos_meet(self):
        page = self.open()
        worst = 0
        for part in range(20, 81, 5):                        # the title and the closing panel are outside this range
            page.evaluate(f"""scrollTo({{ behavior: "instant",
                top: (document.querySelector("#walk").offsetHeight - innerHeight) * {part / 100} }})""")
            page.wait_for_timeout(1500 if part == 20 else 350)
            shot = Image.open(io.BytesIO(page.screenshot(clip={"x": 150, "y": 200, "width": 900, "height": 250}))).convert("RGB")
            # The photos are plain colors, so a big step between two neighboring columns can only be a seam.
            step = ImageChops.difference(shot.crop((1, 0, 900, 250)), shot.crop((0, 0, 899, 250)))
            worst = max([worst] + [high for _, high in step.getextrema()])
        self.assertLess(worst, 10, "a straight edge shows between two photos")

    def test_flat_walk_for_people_who_ask_for_less_motion(self):
        page = self.open(reduced_motion="reduce")
        self.assertFalse(page.evaluate("document.body.classList.contains('curved')"))
        self.walk_through(page)

    def test_phone(self):
        page = self.open(viewport={"width": 390, "height": 760}, has_touch=True, is_mobile=True)
        self.assertLessEqual(page.evaluate("document.documentElement.scrollWidth"), 390)
        self.walk_through(page)

    def test_no_box_around_a_photo_after_closing_it(self):
        page = self.open()
        page.keyboard.press("ArrowRight")
        page.wait_for_function("document.querySelector('#walk-num').textContent.startsWith('01')")
        page.wait_for_timeout(1500)

        def outline_after_closing(open_photo):
            open_photo()
            page.wait_for_selector("#viewer:not([hidden])")
            page.keyboard.press("Escape")
            page.wait_for_selector("#viewer", state="hidden")
            return page.evaluate("getComputedStyle(document.activeElement).outlineStyle")

        self.assertEqual(outline_after_closing(lambda: page.mouse.click(640, 400)), "none")
        # People who opened it with the keyboard still need to see where they are.
        self.assertEqual(outline_after_closing(lambda: page.keyboard.press("Enter")), "solid")
        page.click("[data-view=sheet]")
        self.assertEqual(outline_after_closing(page.locator("#sheet-grid .frame").first.click), "none")
        page.keyboard.press("Tab")
        self.assertEqual(page.evaluate("getComputedStyle(document.activeElement).outlineStyle"), "solid")
        self.assertEqual(self.errors, [])

    def test_contact_sheet_and_viewer(self):
        page = self.open()
        page.click("[data-view=sheet]")
        self.assertEqual(page.locator("#sheet-grid img").count(), len(COLORS))
        page.locator("#sheet-grid button, #sheet-grid a").first.click()
        page.wait_for_selector("#viewer:not([hidden])")
        page.wait_for_function("document.querySelector('#v-num').textContent.includes('01')")
        page.keyboard.press("ArrowRight")
        page.wait_for_function("document.querySelector('#v-num').textContent.includes('02')")
        page.keyboard.press("Escape")
        page.wait_for_selector("#viewer", state="hidden")
        self.assertEqual(self.errors, [])


if __name__ == "__main__":
    unittest.main(verbosity=2)
