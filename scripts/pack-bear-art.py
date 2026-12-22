"""Pack the pictures from build-bear.py into the app's images.

    python scripts/pack-bear-art.py RENDERS_DIR      (needs Pillow)

items.webp is a 6-wide grid in the order of ITEMS in src/lib/bear.ts.
"""
import re
import sys
from pathlib import Path

from PIL import Image

src = Path(sys.argv[1])
root = Path(__file__).resolve().parents[1]
out = root / "public" / "bear"
ids = re.findall(r'id: "(\w+)", name', (root / "src/lib/bear.ts").read_text(encoding="utf8"))
CELL, COLS = 192, 6


def load(name, size):
    return Image.open(src / f"{name}.png").convert("RGBA").resize((size, size), Image.LANCZOS)


sheet = Image.new("RGBA", (COLS * CELL, -(-len(ids) // COLS) * CELL))
# These come from scripts/build-extras.mjs, not Blender: keep their pictures from the current sheet.
EXTRAS = ("wings", "dandelion", "paperhat", "twig")
old = Image.open(out / "items.webp").convert("RGBA")
for i, name in enumerate(ids):
    if name in EXTRAS:
        spot = (i % COLS * CELL, i // COLS * CELL)
        sheet.paste(old.crop((*spot, spot[0] + CELL, spot[1] + CELL)), spot)
        continue
    sheet.paste(load(f"item-{name}", CELL - 16), (i % COLS * CELL + 8, i // COLS * CELL + 8))
sheet.save(out / "items.webp", quality=86, method=6)

poses = Image.new("RGBA", (836, 836))
for i, name in enumerate(("sky-idle", "blush-idle", "sky-read", "blush-read")):
    poses.paste(load(name, 418), (i % 2 * 418, i // 2 * 418))
poses.save(root / "public" / "study-bears.webp", quality=88, method=6)

face = Image.open(src / "sky-idle.png").convert("RGBA").crop((85, 5, 333, 253))
face.resize((96, 96), Image.LANCZOS).save(out / "face.webp", quality=90, method=6)
