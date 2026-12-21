#!/usr/bin/env python3
"""Turn the Commission's CBAM benchmarks workbook into app/src/data/benchmarks.mjs.

Sheet 'Benchmarks': CN code | description | Column A value | Column A route | Column B value | Column B route
A good can span several rows, one per production route; continuation rows have no CN code.
Column A is the benchmark of the production process itself (used with actual data).
Column B covers the whole production chain (used with default values).
"""
import openpyxl

from common import digits, number, source, write_module


def main() -> None:
    src = source("benchmarks")
    wb = openpyxl.load_workbook(src["path"], read_only=True, data_only=True)
    ws = wb["Benchmarks"]

    goods = {}
    order = []
    sector = None
    current = None
    first = True
    for row in ws.iter_rows(values_only=True):
        cells = list(row) + [None] * 6
        cn, desc, a_val, a_route, b_val, b_route = cells[:6]
        if first:
            first = False
            continue  # column titles
        if not any(c is not None for c in cells[:6]):
            continue
        if cn is not None and all(c is None for c in cells[1:6]):
            sector = str(cn).strip()
            continue
        if cn is not None:
            current = digits(cn)
            goods[current] = {"d": str(desc).strip(), "s": sector, "a": [], "b": []}
            order.append(current)
        if current is None:
            continue
        a, b = number(a_val), number(b_val)
        if a is not None:
            goods[current]["a"].append([a, str(a_route).strip() if a_route else ""])
        if b is not None:
            goods[current]["b"].append([b, str(b_route).strip() if b_route else ""])

    header = (
        f"Source: {src['info']['title']} ({src['info']['publisher']}, {src['info']['published']})\n"
        f"Legal basis: {src['info']['legal_basis']}\n"
        f"File SHA-256: {src['info']['sha256']}\n"
        "Units: tonnes CO2e per tonne of good.\n"
        "a = Column A (the production process only), b = Column B (whole chain), each a list of [value, routeMarker].\n"
        "Regenerate with: python3 tools/import_benchmarks.py"
    )
    path = write_module(
        "benchmarks.mjs",
        header,
        {
            "BENCHMARKS_SOURCE": src["info"],
            "BENCHMARKS": {k: goods[k] for k in order},
        },
    )
    print(f"wrote {path} ({path.stat().st_size // 1024} KB): {len(goods)} goods")


if __name__ == "__main__":
    main()
