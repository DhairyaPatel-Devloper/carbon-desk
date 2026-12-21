#!/usr/bin/env python3
"""Turn the Commission's default values workbook into app/src/data/default-values.mjs.

Workbook layout (one sheet per country, plus 'Annex IV' for the fallback values):
  row 1: country name; row 2: column titles; then sector title rows and goods rows.
  Goods row: CN code | description | direct | indirect | total | production route marker
  Parent rows carry 'see below'. Missing values are '-' or 'N/A'. Decimals use a comma.
"""
import openpyxl

from common import digits, number, source, write_module

SKIP_SHEETS = {"Overview", "Version History"}
FALLBACK_SHEET = "Annex IV"
OTHER_SHEET_PREFIX = "_Other Countries"


def read_rows(ws):
    for row in ws.iter_rows(values_only=True):
        # Empty strings and whitespace count as empty cells.
        cells = [None if (c is None or str(c).strip() == "") else c for c in row] + [None] * 6
        if any(c is not None for c in cells):
            yield cells[:6]


def main() -> None:
    src = source("default_values")
    wb = openpyxl.load_workbook(src["path"], read_only=True, data_only=True)

    version_notes = []
    for row in wb["Version History"].iter_rows(values_only=True):
        if row and row[0] is not None and str(row[0]).strip().isdigit():
            version_notes.append({"version": int(row[0]), "date": str(row[1])[:10], "note": str(row[2]).strip()})

    goods = {}        # cn digits -> [cn text, description, sector, is_parent]
    goods_order = []
    fallback = {}     # cn digits -> [highest default total, route marker]
    countries = {}    # country -> {cn digits: [direct, indirect, total, route marker]}

    # The fallback sheet lists every good, so it defines the goods catalogue.
    sector = None
    rows = list(read_rows(wb[FALLBACK_SHEET]))
    for cells in rows[2:]:
        cn, desc, value, route = cells[0], cells[1], cells[2], cells[3]
        if cn is not None and desc is None:
            sector = str(cn).strip()
            continue
        key = digits(cn)
        if not key:
            continue
        is_parent = str(value).strip().lower() == "see below"
        goods[key] = [str(cn).strip(), str(desc).strip(), sector, is_parent]
        goods_order.append(key)
        if not is_parent:
            fallback[key] = [number(value), (str(route).strip() if route else "")]

    for name in wb.sheetnames:
        if name in SKIP_SHEETS or name == FALLBACK_SHEET:
            continue
        rows = list(read_rows(wb[name]))
        country = str(rows[0][0]).strip()
        if name.startswith(OTHER_SHEET_PREFIX):
            country = "Other countries and territories"
        table = {}
        sector = None
        for cells in rows[2:]:
            cn, desc, direct, indirect, total, route = cells
            if cn is not None and desc is None:
                sector = str(cn).strip()
                continue  # sector title
            key = digits(cn)
            if not key:
                continue
            if key not in goods:
                is_parent = str(direct).strip().lower() == "see below"
                goods[key] = [str(cn).strip(), str(desc).strip(), sector, is_parent]
                goods_order.append(key)
            elif goods[key][2] is None:
                goods[key][2] = sector
            d, i, t = number(direct), number(indirect), number(total)
            if d is None and t is None:
                continue  # parent row or no value for this country
            table[key] = [d, i, t, (str(route).strip() if route else "")]
        countries[country] = table

    header = (
        f"Source: {src['info']['title']} ({src['info']['publisher']}, {src['info']['published']})\n"
        f"Legal basis: {src['info']['legal_basis']}\n"
        f"File SHA-256: {src['info']['sha256']}\n"
        "Units: tonnes CO2e per tonne of good. Values are before the yearly mark-up.\n"
        "Regenerate with: python3 tools/import_default_values.py"
    )
    path = write_module(
        "default-values.mjs",
        header,
        {
            "DEFAULT_VALUES_SOURCE": {**src["info"], "versions": version_notes},
            # cn digits -> [cn as printed, description, sector, isParentRow]
            "GOODS": {k: goods[k] for k in goods_order},
            # country -> cn digits -> [direct, indirect, total, routeMarker]
            "COUNTRY_DEFAULTS": {c: countries[c] for c in sorted(countries)},
            # cn digits -> [highest default (total), routeMarker]; used when the country has no value
            "FALLBACK_DEFAULTS": fallback,
        },
    )
    n_values = sum(len(t) for t in countries.values())
    print(f"wrote {path} ({path.stat().st_size // 1024} KB): {len(goods)} goods, "
          f"{len(countries)} countries, {n_values} country values, {len(fallback)} fallback values")


if __name__ == "__main__":
    main()
