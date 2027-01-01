"""Assemble the GitHub Pages artifact: the site files plus, for the newest episodes, their video from the GitHub release.

Videos live in releases (one per episode, tag ep-YYYY-MM-DD, th-ep-YYYY-MM-DD for the Transhuman Daily section under daily/th
and edu-ep-YYYY-MM-DD for the Microsoft for Education Daily section under daily/edu) so the git history stays small. GitHub
serves release assets as application/octet-stream downloads, which Safari on iPhone won't play inline, so the newest
`videosOnPages` episodes of each show are copied into the Pages site, where they're served as video/mp4 with range requests.
Older episodes stream from the release.

It also writes daily/build.json, the commit the site was built from (with the workflow run), so a publisher can tell when its
push is live: `publish.py sync` waits for it (since 12 Dec 2026).
"""
import argparse
import datetime as dt
import json
import os
import shutil
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SITE_FILES = ["index.html", "404.html", "robots.txt", "support.html", "speaking.html", "play.html", "navigate.html",
              "eacc-vs-ea.html", "neural-clash.html", "vector-raid.html", "lifelong-loop.html",
              "light-geometry.html", "chiral-lattice.html", "de-sitter-lab.html", "ruliad-lab.html", "shape-of-now.html", "afterlight.html",
              "hypothesis-atlas.html", "gravity-lab.html", "2027.html"]
# the specials' films: a page of their own, not an episode, so no index lists them -> (where it's served, its release asset, its size)
SPECIALS = [("daily/2027/video.mp4", "https://github.com/peterxing/singularity-daily/releases/download/special-2027/Forecast-2027.mp4", 59199375)]


def download(url, dest, tries=4):
    dest.parent.mkdir(parents=True, exist_ok=True)
    tmp = dest.with_suffix(".part")
    for attempt in range(1, tries + 1):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "singularity-daily-pages"})
            with urllib.request.urlopen(req, timeout=300) as r, open(tmp, "wb") as f:
                shutil.copyfileobj(r, f, 1 << 20)
            tmp.replace(dest)
            return dest.stat().st_size
        except Exception as e:  # transient network errors: retry
            print(f"  attempt {attempt} failed for {url}: {e}", flush=True)
            time.sleep(5 * attempt)
    raise SystemExit(f"could not download {url}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="_site")
    a = ap.parse_args()
    out = (ROOT / a.out).resolve()
    if out.exists():
        shutil.rmtree(out)
    out.mkdir(parents=True)
    for f in SITE_FILES:
        if (ROOT / f).exists():
            shutil.copy2(ROOT / f, out / f)
    shutil.copytree(ROOT / "daily", out / "daily")
    (out / ".nojekyll").write_text("", encoding="utf-8")
    # the commit checked out: a redeploy run (on the pages-redeploy branch) builds main's newest commit, not its own
    sha = subprocess.run(["git", "-C", str(ROOT), "rev-parse", "HEAD"], capture_output=True, text=True).stdout.strip() \
        or os.environ.get("GITHUB_SHA")
    build = {"sha": sha or None, "run": os.environ.get("GITHUB_RUN_ID"), "attempt": os.environ.get("GITHUB_RUN_ATTEMPT"),
             "built": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds")}
    (out / "daily" / "build.json").write_text(json.dumps(build) + "\n", encoding="utf-8")
    total = 0
    # the Singularity Daily, then the Transhuman Daily and the Microsoft for Education Daily sections (each absent until its
    # first episode)
    for rel in (("daily", "data", "index.json"), ("daily", "th", "data", "index.json"), ("daily", "edu", "data", "index.json")):
        path = ROOT.joinpath(*rel)
        if not path.exists():
            continue
        index = json.loads(path.read_text(encoding="utf-8"))
        for ep in index.get("episodes", []):
            v = ep.get("video") or {}
            if v.get("pages") and v.get("release") and v.get("file"):
                dest = out / v["file"]
                size = download(v["release"], dest)
                if v.get("bytes") and size != v["bytes"]:
                    raise SystemExit(f"{v['file']}: got {size} bytes, expected {v['bytes']}")
                total += size
                print(f"video {v['file']}: {size / 1e6:.1f} MB", flush=True)
    for file, url, want in SPECIALS:
        size = download(url, out / file)
        if size != want:
            raise SystemExit(f"{file}: got {size} bytes, expected {want}")
        total += size
        print(f"video {file}: {size / 1e6:.1f} MB", flush=True)
    print(f"site assembled in {out} ({total / 1e6:.0f} MB of video)", flush=True)
    if total > 900e6:
        sys.exit("site would exceed GitHub Pages' 1 GB limit: lower videosOnPages in publish.json (either show's)")


if __name__ == "__main__":
    main()
