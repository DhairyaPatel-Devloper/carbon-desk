"""Shared helpers for the import scripts."""
import hashlib
import json
import pathlib

HERE = pathlib.Path(__file__).resolve().parent
CACHE = HERE / ".cache"
DATA_DIR = HERE.parent / "app" / "src" / "data"


def source(key: str) -> dict:
    src = json.loads((HERE / "sources.json").read_text())[key]
    path = CACHE / src["file"]
    if not path.exists():
        raise SystemExit(f"{path} is missing. Run: python3 tools/fetch_sources.py")
    info = {k: src[k] for k in ("title", "publisher", "published", "legal_basis", "url")}
    info["sha256"] = hashlib.sha256(path.read_bytes()).hexdigest()
    return {"path": path, "info": info}


def number(cell):
    """Parse a cell such as '4,280', 4.28, '-', 'N/A' or 'see below'. Returns float or None."""
    if cell is None:
        return None
    if isinstance(cell, (int, float)):
        return round(float(cell), 6)
    text = str(cell).strip()
    if text in ("", "-", "N/A", "n/a", "see below"):
        return None
    try:
        return round(float(text.replace(" ", "").replace(",", ".")), 6)
    except ValueError:
        return None


def digits(cn) -> str:
    return "".join(ch for ch in str(cn) if ch.isdigit())


def write_module(name: str, header: str, exports: dict) -> pathlib.Path:
    """Write an ES module with one `export const` per key. Output is deterministic."""
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    lines = ["// GENERATED FILE. Do not edit by hand.", *[f"// {h}" for h in header.splitlines()], ""]
    for key, value in exports.items():
        body = json.dumps(value, ensure_ascii=False, separators=(",", ":"), sort_keys=False)
        lines.append(f"export const {key} = {body};")
        lines.append("")
    path = DATA_DIR / name
    path.write_text("\n".join(lines), encoding="utf-8")
    return path
