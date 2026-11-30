#!/usr/bin/env python3
"""Split a transparent 3x3 character sprite sheet into named WebP poses.

Example:
  python tools/slice_character_sprite_sheet.py ara_sheet.png ara

The default cell order is the order requested in ASSET_QUEUE_PROTOTYPE_20_KO.md:
  idle, walk-a, walk-b, look-left, look-right, wave, sit, inspect, confident

Use --order to override it when an image generator places poses in another order.
"""
from __future__ import annotations

import argparse
from pathlib import Path
from PIL import Image

DEFAULT_ORDER = [
    "idle", "walk-a", "walk-b",
    "look-left", "look-right", "wave",
    "sit", "inspect", "confident",
]
ALLOWED_CHARACTERS = {"aru", "ara"}


def split_bounds(total: int, count: int, index: int) -> tuple[int, int]:
    """Evenly divide an axis without losing remainder pixels."""
    start = round(index * total / count)
    end = round((index + 1) * total / count)
    return start, end


def crop_pose(sheet: Image.Image, row: int, col: int, padding_ratio: float) -> Image.Image:
    x0, x1 = split_bounds(sheet.width, 3, col)
    y0, y1 = split_bounds(sheet.height, 3, row)
    cell = sheet.crop((x0, y0, x1, y1)).convert("RGBA")
    alpha = cell.getchannel("A")
    # Ignore antialiasing noise while preserving soft fur edges and shadows.
    mask = alpha.point(lambda value: 255 if value > 7 else 0)
    bbox = mask.getbbox()
    if bbox is None:
        raise ValueError(f"Empty sprite cell at row {row + 1}, column {col + 1}")
    left, top, right, bottom = bbox
    pad_x = max(4, round(cell.width * padding_ratio))
    pad_y = max(4, round(cell.height * padding_ratio))
    left = max(0, left - pad_x)
    top = max(0, top - pad_y)
    right = min(cell.width, right + pad_x)
    bottom = min(cell.height, bottom + pad_y)
    return cell.crop((left, top, right, bottom))


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("sheet", type=Path, help="Transparent 3x3 PNG/WebP sprite sheet")
    parser.add_argument("character", choices=sorted(ALLOWED_CHARACTERS), help="Character folder name")
    parser.add_argument("--out-dir", type=Path, help="Output directory (default: public/characters/<character>/sprites)")
    parser.add_argument("--order", default=",".join(DEFAULT_ORDER), help="Nine comma-separated pose names in row-major order")
    parser.add_argument("--padding", type=float, default=0.035, help="Transparent padding around each cropped pose (ratio of cell size)")
    parser.add_argument("--quality", type=int, default=95, help="WebP quality, 1-100")
    args = parser.parse_args()

    poses = [name.strip() for name in args.order.split(",") if name.strip()]
    if len(poses) != 9 or len(set(poses)) != 9:
        parser.error("--order must contain exactly nine unique pose names")
    if not 0 <= args.padding <= 0.2:
        parser.error("--padding must be between 0 and 0.2")
    if not 1 <= args.quality <= 100:
        parser.error("--quality must be between 1 and 100")
    if not args.sheet.is_file():
        parser.error(f"Sprite sheet not found: {args.sheet}")

    with Image.open(args.sheet) as source:
        sheet = source.convert("RGBA")
    if sheet.width < 300 or sheet.height < 300:
        parser.error("Sprite sheet is too small; expected a high-resolution 3x3 sheet")
    if sheet.getchannel("A").getextrema() == (255, 255):
        parser.error("Sprite sheet has no transparent pixels. Regenerate it with a transparent background.")

    output = args.out_dir or Path("public/characters") / args.character / "sprites"
    output.mkdir(parents=True, exist_ok=True)
    print(f"Source: {args.sheet} ({sheet.width}×{sheet.height})")
    print(f"Output: {output}")
    for index, pose in enumerate(poses):
        row, col = divmod(index, 3)
        sprite = crop_pose(sheet, row, col, args.padding)
        destination = output / f"{pose}.webp"
        sprite.save(destination, "WEBP", quality=args.quality, method=6, exact=True)
        print(f"OK  {pose:12s} {sprite.width:4d}×{sprite.height:<4d} {destination}")
    print("Done. The game loads available sibling pose files automatically.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
