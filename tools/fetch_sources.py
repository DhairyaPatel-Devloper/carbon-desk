#!/usr/bin/env python3
"""Download the official source files listed in tools/sources.json into tools/.cache/."""
import hashlib
import json
import pathlib
import urllib.request

HERE = pathlib.Path(__file__).resolve().parent
CACHE = HERE / ".cache"


def main() -> None:
    CACHE.mkdir(exist_ok=True)
    sources = json.loads((HERE / "sources.json").read_text())
    for key, src in sources.items():
        target = CACHE / src["file"]
        if not target.exists():
            req = urllib.request.Request(src["url"], headers={"User-Agent": "carbon-desk-tools"})
            with urllib.request.urlopen(req, timeout=120) as resp:
                target.write_bytes(resp.read())
        digest = hashlib.sha256(target.read_bytes()).hexdigest()
        print(f"{key}: {target.name} sha256={digest}")


if __name__ == "__main__":
    main()
