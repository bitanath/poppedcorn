#!/usr/bin/env python3
"""Validate Popped Corn content integrity.

Fails (exit 1) if:
  - movies_all.json has duplicate hashes or is not exactly 1004 canonical movies
  - any movie lacks a matching file in posterhints/
  - any posterhint is orphaned (no matching movie)
  - the runtime movies.json is out of sync with canonical data
  - any runtime movie lacks a built WebP poster in src/client/public/posters/
  - mascot mappings are incomplete / inconsistent or generated mascot assets are missing
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MOVIES_PATH = ROOT / "src/server/movies_all.json"
RUNTIME_PATH = ROOT / "src/server/data/movies.json"
PAIRS_PATH = ROOT / "src/server/data/mascot-pairs.json"
MOVIE_MASCOTS_PATH = ROOT / "src/server/data/movie-mascots.json"
MASCOT_ASSETS_PATH = ROOT / "src/server/data/mascot-assets.json"
POSTERS_DIR = ROOT / "assets/posterhints"
CLIENT_POSTERS = ROOT / "src/client/public/posters"
CLIENT_UNPIXELLATED = ROOT / "src/client/public/unpixellated"
CLIENT_PUBLIC = ROOT / "src/client/public"


def norm(name: str) -> str:
    return re.sub(r"[^a-z0-9]", "", name.lower())


def fail(message: str) -> None:
    print(f"CONTENT VALIDATION FAILED: {message}", file=sys.stderr)
    sys.exit(1)


def main() -> None:
    movies = json.loads(MOVIES_PATH.read_text())
    hashes = [m["hash"] for m in movies]
    if len(hashes) != len(set(hashes)):
        fail("movies_all.json contains duplicate hashes")
    if len(movies) != 1004:
        fail(f"expected 1004 canonical movies, found {len(movies)}")

    poster_files = {p.stem for p in POSTERS_DIR.glob("*.jpg")}
    movie_files = {norm(m["name"]) for m in movies}

    missing = movie_files - poster_files
    if missing:
        fail(f"movies missing posterhints image: {sorted(missing)[:10]}")

    orphans = poster_files - movie_files
    if orphans:
        fail(f"posterhints images without a movie: {sorted(orphans)[:10]}")

    if not RUNTIME_PATH.exists():
        fail("src/server/data/movies.json missing — run scripts/build_content.py")
    runtime = json.loads(RUNTIME_PATH.read_text())
    runtime_hashes = {m["hash"] for m in runtime}
    if runtime_hashes != set(hashes):
        fail("runtime movies.json is out of sync with movies_all.json")

    missing_webp = [m["name"] for m in runtime if not (CLIENT_POSTERS / f"{norm(m['name'])}.webp").exists()]
    if missing_webp:
        fail(f"missing built client poster webp: {missing_webp[:10]}")

    missing_unpixellated = [
        m["name"] for m in runtime if not (CLIENT_UNPIXELLATED / f"{norm(m['name'])}.webp").exists()
    ]
    if missing_unpixellated:
        fail(f"missing built unpixellated webp: {missing_unpixellated[:10]}")

    for m in movies:
        if not m.get("clues"):
            fail(f"movie has no clues: {m['name']}")
        funfact = (m.get("funfact") or "").strip()
        clue_norms = {norm(c) for c in m.get("clues", []) if c.strip()}
        if not funfact:
            fail(f"movie has no funfact: {m['name']}")
        if norm(funfact) in clue_norms or norm(funfact) == norm(m.get("description", "")):
            fail(f"funfact recycles a clue/description: {m['name']}")

    # Mascot mappings & generated assets.
    if not PAIRS_PATH.exists():
        fail("mascot-pairs.json missing")
    pairs = json.loads(PAIRS_PATH.read_text())
    if not pairs:
        fail("mascot-pairs.json is empty")

    if not MOVIE_MASCOTS_PATH.exists():
        fail("movie-mascots.json missing")
    movie_mascots = json.loads(MOVIE_MASCOTS_PATH.read_text())
    mapped_hashes = {entry["hash"] for entry in movie_mascots}
    if mapped_hashes != set(hashes):
        fail(
            f"movie-mascots.json must cover all 1004 movies (missing {len(set(hashes) - mapped_hashes)}, extra {len(mapped_hashes - set(hashes))})"
        )
    for entry in movie_mascots:
        kernel = entry["kernel"]
        if kernel not in pairs:
            fail(f"movie {entry['movie']} references kernel without popcorn pair: {kernel}")

    if not MASCOT_ASSETS_PATH.exists():
        fail("mascot-assets.json missing — run scripts/build_content.py")
    assets = json.loads(MASCOT_ASSETS_PATH.read_text())
    referenced = {entry["kernel"] for entry in movie_mascots} | {
        pairs[entry["kernel"]] for entry in movie_mascots
    }
    missing_manifest = [name for name in referenced if name not in assets]
    if missing_manifest:
        fail(f"mascots missing from manifest: {missing_manifest[:5]}")
    for name in referenced:
        rel = assets[name].lstrip("/")
        path = CLIENT_PUBLIC / rel
        if not path.exists() or path.stat().st_size == 0:
            fail(f"missing built mascot asset for {name}: {path}")

    print(
        f"OK: {len(movies)} canonical movies, all with posterhints, webp posters, unpixellated art, funfacts, and mascot mappings ({len(referenced)} mascot assets)."
    )


if __name__ == "__main__":
    main()
