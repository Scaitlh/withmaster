#!/usr/bin/env python3
"""Resolve missing CIKs in gurus_config.json via SEC EFTS full-text search."""
import json
import re
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent
CONFIG = ROOT / "gurus_config.json"
HEADERS = {
    "User-Agent": "WithMaster/1.0 (contact: hello@withmaster.dev)",
    "Accept": "application/json",
}


def get_json(url: str, timeout: int = 30):
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.load(resp)


def search_cik(query: str) -> str:
    q = urllib.parse.quote(query)
    url = (
        "https://efts.sec.gov/LATEST/search-index?q=" + q
        + "&forms=13F-HR&dateRange=custom&startdt=2025-01-01&enddt=2026-12-31"
    )
    try:
        data = get_json(url)
    except Exception as exc:  # noqa: BLE001
        print(f"  search failed: {exc}")
        return ""
    hits = data.get("hits", {}).get("hits", [])
    for hit in hits:
        src = hit.get("_source", {})
        names = " ".join(src.get("display_names", []))
        if query.split()[0].lower() not in names.lower():
            continue
        ciks = src.get("ciks", [])
        if ciks:
            return str(ciks[0]).lstrip("0") or "0"
    return ""


def main() -> None:
    cfg = json.loads(CONFIG.read_text(encoding="utf-8"))
    changed = False
    for guru in cfg:
        if guru.get("cik"):
            continue
        query = re.sub(r"\b(LP|LLC|INC|L\.P\.|Ltd|LTD|Corp)\b", "", guru["firmQuery"]).strip()
        print(f"{guru['name']}: searching {query} ...")
        cik = search_cik(query)
        if cik:
            guru["cik"] = cik
            changed = True
            print(f"  -> CIK {cik}")
        else:
            print("  -> not found")
        time.sleep(0.2)
    if changed:
        CONFIG.write_text(json.dumps(cfg, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print("Saved gurus_config.json")
    else:
        print("No changes")


if __name__ == "__main__":
    main()
