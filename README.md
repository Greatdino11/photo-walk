# photo-walk

A photo website you walk through. Scrolling carries you along one continuous panorama, curved around you, where each photo dissolves into the next.

**[Take the walk](https://anmoldeepak.netlify.app)**

![Scrolling through the site: autumn trees, a park bench, a pond, geese and flowers pass by as one curved strip](docs/walk.webp)

It's plain HTML, CSS and JavaScript, with no libraries and no build step.

## How it works

- **The curve.** Photos are laid out flat, side by side. A WebGL shader then works out, for every pixel, where on the inside of a cylinder you would be looking and which photo is there. Vertical lines stay vertical, and the strip bends like a rotunda painting.
- **The dissolves.** Neighboring photos overlap by 40%. Where they meet, the edge is irregular, shaped by noise, so you don't see a straight seam. The photo closest to the middle of the screen always wins the overlap, so the one in front of you is whole.
- **The page color.** The background takes on a faint wash of whichever photo you're in front of. A night photo turns the page dark.
- **Opening a photo.** It grows out of its place in the strip and flies back there when you close it. If you moved to another photo in between, it flies back to that one's place.
- **Phones.** Photos load nearest first, and ones far behind you are dropped from graphics memory.

If a browser has no WebGL, or you've asked your device for less motion, the strip slides flat instead. The arrow keys, Tab, Enter and Escape all work.

## Use it for your photos

My photos aren't in this repo, so add some first. You need [uv](https://docs.astral.sh/uv/), which fetches Python and Pillow for you.

```bash
uv run add_photos.py --fresh ~/Pictures/walk/*.jpg
python3 -m http.server
```

Then open http://localhost:8000. `add_photos.py` makes the three sizes the site uses, removes the location, camera and date from each file, and picks each photo's page color. Your name, email and the order of the walk are in `photos.js`.

To put it online, upload the folder to any static host. `_headers` sets caching on Netlify.

## Tests

```bash
uv run tests/test_site.py
```

This builds the site from made-up photos and walks through it in Chrome: curved, flat, and at phone size. It also checks that no location or camera details are left in the files. I haven't tested it in every browser, and Safari and Firefox aren't covered by the tests.

## How it was made

I built this with Claude (Anthropic). I took the photos, decided how the walk should look and feel, and sent back versions until the seams stopped glitching and each photo kept its own composition. Claude wrote most of the code.

The photos are mine, so please don't reuse them.
