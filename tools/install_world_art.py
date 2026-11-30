#!/usr/bin/env python3
"""Convert a transparent generated image into an auto-loaded world-art WebP.

Examples:
  python tools/install_world_art.py rabbit /path/to/rabbit.png
  python tools/install_world_art.py hut /path/to/hut.png --quality 96
"""
from __future__ import annotations

import argparse
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
DESTINATIONS = {
    "campfire-evening": "public/scenes/campfire-evening.webp",
    "campfire-night": "public/scenes/campfire-night.webp",
    "village-day": "public/scenes/village-day.webp",
    "forest-morning": "public/scenes/forest-morning.webp",
    "rain-shelter": "public/scenes/rain-shelter.webp",
    "rabbit": "public/art/creatures/rabbit.webp",
    "squirrel": "public/art/creatures/squirrel.webp",
    "deer": "public/art/creatures/deer.webp",
    "bird": "public/art/creatures/bird.webp",
    "butterfly": "public/art/creatures/butterfly.webp",
    "firefly": "public/art/creatures/firefly.webp",
    "tree": "public/art/environment/tree.webp",
    "rock": "public/art/environment/rock.webp",
    "hut": "public/art/environment/hut.webp",
    "campfire": "public/art/environment/campfire.webp",
    "flower": "public/art/environment/flower.webp",
}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("asset", choices=sorted(DESTINATIONS), help="World-art asset key")
    parser.add_argument("source", type=Path, help="Generated transparent PNG or WebP")
    parser.add_argument("--quality", type=int, default=96, help="WebP quality, 1-100")
    args = parser.parse_args()
    if not args.source.is_file():
        parser.error(f"Source image not found: {args.source}")
    if not 1 <= args.quality <= 100:
        parser.error("--quality must be between 1 and 100")

    try:
        with Image.open(args.source) as opened:
            image = opened.convert("RGBA")
    except Exception as error:
        parser.error(f"Could not read source image: {error}")
    if image.width < 64 or image.height < 64:
        parser.error(f"Image is too small ({image.width}×{image.height}); use at least 64×64")
    requires_transparency = args.asset not in {"campfire-evening", "campfire-night", "village-day", "forest-morning", "rain-shelter"}
    alpha_min, alpha_max = image.getchannel("A").getextrema()
    if requires_transparency and alpha_min == 255:
        parser.error("Image has no transparent pixels. Generate an isolated object on transparent background.")

    destination = ROOT / DESTINATIONS[args.asset]
    destination.parent.mkdir(parents=True, exist_ok=True)
    image.save(destination, "WEBP", quality=args.quality, method=6, exact=True)
    with Image.open(destination) as check:
        check.verify()
    print(f"Installed {args.asset}: {destination.relative_to(ROOT)} ({image.width}×{image.height})")
    print("The game loads this asset automatically after refreshing the page.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
