"""Rebuild the frozen monthly exhibit inputs: python3 gold-china-data.py PINK.xlsx EASTMONEY.json"""
import csv
import json
import sys
import zipfile
from pathlib import Path
from xml.etree import ElementTree as ET

out = Path(__file__).resolve().parents[2] / "apps/web/public/research/gold-china"
out.mkdir(parents=True, exist_ok=True)
ns = {"s": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
with zipfile.ZipFile(sys.argv[1]) as book:
    strings = ["".join(s.itertext()) for s in ET.fromstring(book.read("xl/sharedStrings.xml"))]
    rows = ET.fromstring(book.read("xl/worksheets/sheet2.xml")).findall(".//s:row", ns)
    prices = {}
    for row in rows:
        cells = {}
        for cell in row:
            v = cell.find("s:v", ns)
            if v is not None:
                col = cell.attrib["r"].rstrip("0123456789")
                cells[col] = strings[int(v.text)] if cell.get("t") == "s" else v.text
        if row.get("r") == "5":
            gold = next(k for k, v in cells.items() if v == "Gold")
        if cells.get("A", "")[4:5] == "M":
            prices[cells["A"].replace("M", "-")] = float(cells[gold])

m2 = {r["REPORT_DATE"][:7]: r for r in json.loads(Path(sys.argv[2]).read_text())["result"]["data"]}
months = sorted(m for m in prices if "2008-01" <= m <= "2026-10")
assert len(months) == 226 and all(m in m2 for m in months)
assert abs(m2["2026-09"]["BASIC_CURRENCY"] / 10000 - 359.63) < .01
with (out / "monthly.csv").open("w", newline="") as file:
    w = csv.writer(file, lineterminator="\n")
    w.writerow(["month", "gold_usd_per_troy_oz_monthly_mean", "china_m2_trillion_cny_eom", "china_m2_reported_yoy_pct"])
    for m in months:
        w.writerow([m, prices[m], round(m2[m]["BASIC_CURRENCY"] / 10000, 6), m2[m]["BASIC_CURRENCY_SAME"]])
