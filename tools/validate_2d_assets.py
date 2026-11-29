#!/usr/bin/env python3
"""Validate the connected 2D character expression assets and optional scenes."""
from __future__ import annotations
import argparse
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ARU_STATES = ["neutral", "soft-smile", "speaking-open", "concerned", "thinking", "sincere", "surprised", "laugh", "serious"]
ARA_STATES = ["neutral", "soft-smile", "speaking-open", "concerned", "thinking", "sincere", "surprised", "serious"]
SCENES = ["campfire-evening", "campfire-night", "village-day", "forest-morning", "rain-shelter"]


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--strict", action="store_true", help="Fail when optional scene or laugh art is missing")
    args = parser.parse_args()

    required = []
    for state in ARU_STATES:
        required.append((f"aru/{state}.webp", ROOT / "public/characters/aru/expressions" / f"{state}.webp"))
    for state in ARA_STATES:
        required.append((f"ara/{state}.webp", ROOT / "public/characters/ara/expressions" / f"{state}.webp"))

    optional = [("ara/laugh.webp", ROOT / "public/characters/ara/expressions/laugh.webp")]
    optional += [(f"scenes/{name}.webp", ROOT / "public/scenes" / f"{name}.webp") for name in SCENES]

    missing_required = []
    for label, path in required:
        exists = path.is_file()
        if not exists:
            missing_required.append(label)
        size = f"{path.stat().st_size:,} bytes" if exists else "MISSING"
        print(f"{'OK  ' if exists else 'FAIL'} {label}: {size}")

    missing_optional = []
    for label, path in optional:
        exists = path.is_file()
        if not exists:
            missing_optional.append(label)
        size = f"{path.stat().st_size:,} bytes" if exists else "optional / fallback used"
        print(f"{'OK  ' if exists else 'OPTIONAL'} {label}: {size}")

    print(f"\nRequired connected expression assets: {len(required) - len(missing_required)}/{len(required)}")
    print(f"Optional art assets present: {len(optional) - len(missing_optional)}/{len(optional)}")
    if missing_required:
        return 1
    if args.strict and missing_optional:
        return 1
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
