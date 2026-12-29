#!/usr/bin/env python3
"""Build content artifacts for Popped Corn.

Run with the project-local venv:
    .venv/bin/python scripts/build_content.py

Reads:
  - src/server/movies_all.json   (source of truth, full metadata)
  - posterhints/*.jpg            (1024x1024 poster hints)
  - assets/                      (selected UI art)

Writes:
  - src/server/movies_all.json   (canonical, deduped by hash -> 1004 movies)
  - src/server/data/movies.json  (trimmed runtime data for the server bundle)
  - src/client/public/posters/*.webp (compressed poster hints for the client bundle)
  - src/client/public/*          (selected UI art)
"""
from __future__ import annotations

import json
import os
import re
import shutil
from collections import OrderedDict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MOVIES_PATH = ROOT / "src/server/movies_all.json"
RUNTIME_MOVIES_PATH = ROOT / "src/server/data/movies.json"
PAIRS_PATH = ROOT / "src/server/data/mascot-pairs.json"
MOVIE_MASCOTS_PATH = ROOT / "src/server/data/movie-mascots.json"
MASCOT_ASSETS_PATH = ROOT / "src/server/data/mascot-assets.json"
MASCOT_KERNEL_SRC = ROOT / "mascots/kernel"
MASCOT_POPCORN_SRC = ROOT / "mascots/popcorn"
MASCOT_OUT = ROOT / "src/client/public/mascots"
MASCOT_HEIGHT = 128
POSTER_SRC = ROOT / "posterhints"
POSTER_OUT = ROOT / "src/client/public/posters"
ASSETS_SRC = ROOT / "assets"
PUBLIC_OUT = ROOT / "src/client/public"

POSTER_SIZE = 512
POSTER_QUALITY = 62

UI_ASSETS = [
    "logo.png",
    "logo_no_text.png",
    "logo_no_face.png",
    "starburst.jpg",
    "popcorntime.gif",
    "lightbulb.gif",
    "croppedbulb.gif",
    "mcg.gif",
    "gold_trophy.png",
    "silver_trophy.png",
    "bronze_trophy.png",
    "pixelit.png",
    "pixelitanime.gif",
]


def norm(name: str) -> str:
    return re.sub(r"[^a-z0-9]", "", name.lower())


def poster_for(movie_name: str) -> Path:
    return POSTER_SRC / f"{norm(movie_name)}.jpg"


def mascot_slug(filename: str) -> str:
    base = Path(filename).stem.lower()
    return re.sub(r"-+", "-", re.sub(r"[^a-z0-9]+", "-", base)).strip("-")


def build_mascots() -> dict[str, str]:
    """Process used mascot pairs to trimmed WebP and return filename -> public URL map."""
    from PIL import Image

    pairs: dict[str, str] = json.loads(PAIRS_PATH.read_text())
    movie_mascots: list[dict] = json.loads(MOVIE_MASCOTS_PATH.read_text())

    used_kernels = {entry["kernel"] for entry in movie_mascots}
    missing_kernels = [k for k in used_kernels if k not in pairs]
    if missing_kernels:
        raise SystemExit(f"movie-mascots references kernels missing from mascot-pairs: {missing_kernels[:5]}")

    used_popcorns = {pairs[k] for k in used_kernels}

    MASCOT_OUT.mkdir(parents=True, exist_ok=True)
    for stale in MASCOT_OUT.glob("*.webp"):
        stale.unlink()

    manifest: dict[str, str] = {}
    total = 0
    for kind, folder, names in (
        ("kernel", MASCOT_KERNEL_SRC, sorted(used_kernels)),
        ("popcorn", MASCOT_POPCORN_SRC, sorted(used_popcorns)),
    ):
        for name in names:
            src = folder / name
            if not src.exists():
                raise SystemExit(f"Missing mascot source: {src}")
            img = Image.open(src).convert("RGBA")
            bbox = img.split()[3].getbbox()
            if bbox:
                img = img.crop(bbox)
            ratio = MASCOT_HEIGHT / img.height
            new_size = (max(1, round(img.width * ratio)), MASCOT_HEIGHT)
            img = img.resize(new_size, Image.LANCZOS)
            slug = f"{kind}-{mascot_slug(name)}.webp"
            out = MASCOT_OUT / slug
            img.save(out, "WEBP", quality=78, method=4)
            manifest[name] = f"/mascots/{slug}"
            total += out.stat().st_size

    MASCOT_ASSETS_PATH.write_text(json.dumps(dict(sorted(manifest.items())), indent=2) + "\n")
    print(f"Mascots: {len(manifest)} files ({len(used_kernels)} kernels, {len(used_popcorns)} popcorn), {total / 1e6:.2f} MB")
    return manifest


def main() -> None:
    movies = json.loads(MOVIES_PATH.read_text())
    by_hash: "OrderedDict[str, dict]" = OrderedDict()
    clues_by_hash: dict[str, list[str]] = {}

    for movie in movies:
        h = movie["hash"]
        if h not in by_hash:
            by_hash[h] = movie
        clues = clues_by_hash.setdefault(h, [])
        if movie["description"] not in clues:
            clues.append(movie["description"])

    canonical: list[dict] = []
    missing = []
    for h, movie in by_hash.items():
        entry = dict(movie)
        entry["clues"] = clues_by_hash[h]
        entry["description"] = entry["clues"][0]
        canonical.append(entry)
        if not poster_for(entry["name"]).exists():
            missing.append(entry["name"])

    if missing:
        raise SystemExit(f"Missing posterhints for {len(missing)} movies: {missing[:10]}")

    # Canonical source of truth (full metadata) — 1004 unique movies.
    MOVIES_PATH.write_text(json.dumps(canonical, indent=2) + "\n")

    # Trimmed runtime bundle data.
    runtime = [
        {
            "name": m["name"],
            "hash": m["hash"],
            "clues": m["clues"],
            "similar": m.get("similar", []),
            "funfact": m.get("funfact", ""),
            "emoji": m.get("emoji", []),
        }
        for m in canonical
    ]
    RUNTIME_MOVIES_PATH.parent.mkdir(parents=True, exist_ok=True)
    RUNTIME_MOVIES_PATH.write_text(json.dumps(runtime, separators=(",", ":")) + "\n")

    # Compress poster hints to WebP for the client bundle.
    from PIL import Image

    POSTER_OUT.mkdir(parents=True, exist_ok=True)
    for stale in POSTER_OUT.glob("*.webp"):
        stale.unlink()
    total = 0
    for movie in canonical:
        src = poster_for(movie["name"])
        out = POSTER_OUT / f"{norm(movie['name'])}.webp"
        img = Image.open(src).convert("RGB").resize((POSTER_SIZE, POSTER_SIZE), Image.LANCZOS)
        img.save(out, "WEBP", quality=POSTER_QUALITY, method=4)
        total += out.stat().st_size

    # Copy selected UI art.
    for name in UI_ASSETS:
        src = ASSETS_SRC / name
        if src.exists():
            shutil.copy2(src, PUBLIC_OUT / name)

    # Compact confetti for the celebration screen (2.3 MB source -> ~80 KB).
    confetti_src = ASSETS_SRC / "confetti.gif"
    if confetti_src.exists():
        anim = Image.open(confetti_src)
        frames = getattr(anim, "n_frames", 1)
        step = max(1, frames // 20)
        times = list(range(0, frames, step))[:20]
        out_frames = []
        durations = []
        for idx in times:
            anim.seek(idx)
            frame = anim.convert("P", palette=Image.ADAPTIVE, colors=64).resize(
                (200, 200), Image.NEAREST
            )
            out_frames.append(frame)
            durations.append(anim.info.get("duration", 60))
        if out_frames:
            out_frames[0].save(
                PUBLIC_OUT / "confetti.gif",
                save_all=True,
                append_images=out_frames[1:],
                duration=durations,
                loop=0,
                optimize=True,
            )

    build_mascots()

    print(f"Canonical movies: {len(canonical)}")
    print(f"Runtime movies JSON: {RUNTIME_MOVIES_PATH.stat().st_size / 1024:.0f} KB")
    print(f"Poster webp: {len(canonical)} files, {total / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
