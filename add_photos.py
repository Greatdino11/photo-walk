# /// script
# requires-python = ">=3.10"
# dependencies = ["pillow>=11"]
# ///
"""Add photos to the walk.

    uv run add_photos.py ~/Pictures/walk/*.jpg            add to the end of the walk
    uv run add_photos.py --fresh ~/Pictures/walk/*.jpg    start over with only these

Makes the three sizes the site uses, drops everything hidden in the files (location, camera, date),
picks each photo's page color, and writes the entries in photos.js.
"""
import argparse
import colorsys
import re
from pathlib import Path

from PIL import Image, ImageCms, ImageOps

SIZES = {"full": 2000, "medium": 1200, "thumb": 480}   # longest side, in pixels
HERE = Path(__file__).resolve().parent


def slug(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-") or "photo"


def to_srgb(img: Image.Image) -> Image.Image:
    """iPhone photos are Display P3. Without their profile they would look dull, so convert before dropping it."""
    profile = img.info.get("icc_profile")
    if profile:
        import io
        try:
            img = ImageCms.profileToProfile(img, ImageCms.ImageCmsProfile(io.BytesIO(profile)),
                                            ImageCms.createProfile("sRGB"), outputMode="RGB")
        except ImageCms.PyCMSError:
            pass
    return img.convert("RGB")


def page_color(img: Image.Image) -> str:
    """The photo's average color, leaning toward its more colorful parts."""
    total = [0.0, 0.0, 0.0]
    weights = 0.0
    for r, g, b in img.resize((48, 48)).get_flattened_data():
        _, light, sat = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)
        w = 0.05 + sat * (1 - abs(2 * light - 1))
        weights += w
        for i, v in enumerate((r, g, b)):
            total[i] += v * w
    return "#" + "".join(f"{round(v / weights):02x}" for v in total)


def add(path: Path, taken: set[str], site: Path) -> tuple[str, str]:
    """Writes the image files. Returns the photo's id and its photos.js line."""
    base = name = slug(path.stem)
    n = 2
    while name in taken:
        name, n = f"{base}-{n}", n + 1
    taken.add(name)

    with Image.open(path) as raw:
        img = to_srgb(ImageOps.exif_transpose(raw))
    img.info.clear()
    for folder, side in SIZES.items():
        out = img.copy()
        out.thumbnail((side, side), Image.Resampling.LANCZOS)
        (site / "photos" / folder).mkdir(parents=True, exist_ok=True)
        out.save(site / "photos" / folder / f"{name}.jpg", quality=86, optimize=True, progressive=True)
        if folder == "full":
            w, h = out.size
    return name, f'  "{name}": {{ w: {w}, h: {h}, color: "{page_color(img)}", alt: "" }},\n'


def main(argv=None) -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("photos", nargs="+", type=Path)
    ap.add_argument("--fresh", action="store_true", help="forget the photos already listed")
    ap.add_argument("--site", type=Path, default=HERE, help=argparse.SUPPRESS)
    args = ap.parse_args(argv)

    js = args.site / "photos.js"
    text = js.read_text()
    parts = re.fullmatch(r"(.*?const PHOTOS = \{\n)(.*?)(^\};\n.*?const SEQUENCE = \[\n)(.*?)(^\];\n.*)", text, re.S | re.M)
    if not parts:
        raise SystemExit("photos.js doesn't have the PHOTOS and SEQUENCE lists where they are expected")
    head, photos, middle, sequence, tail = parts.groups()
    if args.fresh:
        photos = sequence = ""
    taken = set(re.findall(r'^\s*"([^"]+)":', photos, re.M))

    for path in args.photos:
        name, line = add(path, taken, args.site)
        photos += line
        sequence += f'  "{name}",\n'
        print(f"added {name}")
    js.write_text(head + photos + middle + sequence + tail)
    print('Now describe each photo in photos.js (alt: "..."), for people who can\'t see it.')


if __name__ == "__main__":
    main()
