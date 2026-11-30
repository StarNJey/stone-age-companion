#!/usr/bin/env python3
"""Validate the connected 2D character expression assets and optional scenes."""
from __future__ import annotations
import argparse
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
ARU_STATES = ["neutral", "soft-smile", "speaking-open", "concerned", "thinking", "sincere", "surprised", "laugh", "serious"]
ARA_STATES = ["neutral", "soft-smile", "speaking-open", "concerned", "thinking", "sincere", "surprised", "serious"]
SCENES = ["campfire-evening", "campfire-night", "village-day", "forest-morning", "rain-shelter"]
WORLD_ART = {
    "rabbit": "creatures/rabbit.webp", "squirrel": "creatures/squirrel.webp",
    "deer": "creatures/deer.webp", "bird": "creatures/bird.webp",
    "butterfly": "creatures/butterfly.webp", "firefly": "creatures/firefly.webp",
    "tree": "environment/tree.webp", "rock": "environment/rock.webp",
    "hut": "environment/hut.webp", "campfire": "environment/campfire.webp",
    "flower": "environment/flower.webp",
}
ARU_SPRITES = ["idle", "walk-a", "walk-b", "look-left", "look-right", "wave", "sit", "inspect", "confident"]
ARA_SPRITES = ARU_SPRITES.copy()


def inspect_image(path: Path, require_transparency: bool = False) -> tuple[bool, str]:
    if not path.is_file():
        return False, "MISSING"
    try:
        with Image.open(path) as image:
            image.verify()
        with Image.open(path) as image:
            if image.width < 16 or image.height < 16:
                return False, f"too small ({image.width}×{image.height})"
            if require_transparency:
                rgba = image.convert("RGBA")
                alpha_min, alpha_max = rgba.getchannel("A").getextrema()
                if alpha_min == 255:
                    return False, "opaque image; transparent background required"
            return True, f"{path.stat().st_size:,} bytes · {image.width}×{image.height}"
    except Exception as error:
        return False, f"invalid image ({error})"


def requires_transparency(label: str) -> bool:
    return "/sprites/" in label or label.startswith("art/")


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--strict", action="store_true", help="Fail when optional sprite, scene, or world art is missing")
    args = parser.parse_args()

    required = []
    for state in ARU_STATES:
        required.append((f"aru/{state}.webp", ROOT / "public/characters/aru/expressions" / f"{state}.webp"))
    for state in ARA_STATES:
        required.append((f"ara/{state}.webp", ROOT / "public/characters/ara/expressions" / f"{state}.webp"))
    for pose in ARU_SPRITES:
        required.append((f"aru/sprites/{pose}.webp", ROOT / "public/characters/aru/sprites" / f"{pose}.webp"))

    optional = [(f"ara/sprites/{pose}.webp", ROOT / "public/characters/ara/sprites" / f"{pose}.webp") for pose in ARA_SPRITES]
    optional += [("ara/laugh.webp", ROOT / "public/characters/ara/expressions/laugh.webp")]
    optional += [(f"scenes/{name}.webp", ROOT / "public/scenes" / f"{name}.webp") for name in SCENES]
    optional += [(f"art/{name}", ROOT / "public/art" / name) for name in WORLD_ART.values()]

    missing_required = []
    for label, path in required:
        valid, detail = inspect_image(path, requires_transparency(label))
        if not valid:
            missing_required.append(label)
        print(f"{'OK  ' if valid else 'FAIL'} {label}: {detail}")

    missing_optional = []
    for label, path in optional:
        exists = path.is_file()
        valid, detail = inspect_image(path, requires_transparency(label))
        if not exists:
            detail = "optional / procedural fallback used"
        if not valid:
            missing_optional.append(label)
        print(f"{'OK  ' if valid else 'OPTIONAL' if not exists else 'FAIL'} {label}: {detail}")

    print(f"\nRequired connected character assets: {len(required) - len(missing_required)}/{len(required)}")
    print(f"Optional art assets present: {len(optional) - len(missing_optional)}/{len(optional)}")
    if missing_required:
        return 1
    if args.strict and missing_optional:
        return 1
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
