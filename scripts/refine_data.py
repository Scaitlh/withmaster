#!/usr/bin/env python3
"""Offline refinement of an existing data snapshot.

Re-maps security identifiers using SEC's official ticker list without making
any network requests. Useful when SEC EDGAR rate-limits a live re-fetch but a
previous snapshot is available locally.
"""
from __future__ import annotations

import json
import sys
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(Path(__file__).resolve().parent))
import fetch_13f as f  # noqa: E402

DATA = ROOT / "public" / "data"


def main() -> None:
    doc = json.loads((DATA / "gurus.json").read_text(encoding="utf-8"))
    config = json.loads((ROOT / "scripts" / "gurus_config.json").read_text(encoding="utf-8"))
    scales = {c["id"]: int(c.get("valueScale", 1)) for c in config}
    ticker_index = f.load_ticker_index()
    print(f"Using {len(ticker_index)} SEC tickers for offline refinement")

    gurus = []
    for g in doc["gurus"]:
        scale = scales.get(g["id"], int(g.get("valueScale", 1)))
        remap: dict[str, str] = {}
        by_ticker: dict[str, dict] = {}
        for h in g["holdings"]:
            issuer = h.get("issuer", h["name"])
            ticker = f.resolve_ticker(h.get("cusip", ""), issuer, "", ticker_index)
            remap[h["ticker"]] = ticker
            name, sector = f.ticker_info(ticker, issuer)
            if ticker not in by_ticker:
                by_ticker[ticker] = {
                    "rank": 0, "ticker": ticker, "name": name, "issuer": issuer,
                    "sector": sector, "cusip": h.get("cusip", ""),
                    "shares": 0, "value": 0, "weight": 0,
                    "changePct": 0, "changeType": "持有", "prevShares": 0,
                }
            row = by_ticker[ticker]
            row["shares"] += h["shares"]
            row["value"] += h["value"] * scale
            row["prevShares"] += h.get("prevShares", 0)

        total = sum(r["value"] for r in by_ticker.values())
        holdings = sorted(by_ticker.values(), key=lambda r: r["value"], reverse=True)
        for i, h in enumerate(holdings, 1):
            h["rank"] = i
            h["weight"] = round(h["value"] / total * 100, 2) if total else 0
            prev = h["prevShares"]
            pct = ((h["shares"] - prev) / prev * 100) if prev else 0
            h["changePct"] = round(pct, 2)
            h["changeType"] = "新建仓" if not prev else ("增持" if pct > 5 else "减持" if pct < -5 else "持有")

        changes = []
        for c in g.get("changes", []):
            changes.append({**c, "ticker": remap.get(c["ticker"], c["ticker"])})
        for c in changes:
            c["valueDelta"] = int(c["valueDelta"] * scale) if c.get("valueDelta") else 0

        sector_map: dict[str, int] = defaultdict(int)
        for h in holdings:
            sector_map[h["sector"]] += h["value"]
        sectors = [
            {"sector": s, "value": v, "weight": round(v / total * 100, 2)}
            for s, v in sorted(sector_map.items(), key=lambda kv: kv[1], reverse=True)
        ] if total else []

        history = [
            {**h, "value": h["value"] * scale} for h in g.get("history", [])
        ]

        g.update({
            "totalValue": total,
            "holdingsCount": len(holdings),
            "holdings": holdings[:200],
            "topHoldings": holdings[:10],
            "changes": changes[:30],
            "sectors": sectors,
            "history": history,
        })
        gurus.append(g)
        print(f"  {g['name']}: {len(holdings)} holdings, {total / 1e8:.1f}亿")

    gurus.sort(key=lambda x: x["totalValue"], reverse=True)
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    doc.update({"generatedAt": now, "gurus": gurus})
    (DATA / "gurus.json").write_text(json.dumps(doc, ensure_ascii=False, indent=2), encoding="utf-8")

    consensus = f.build_consensus(gurus)
    (DATA / "consensus.json").write_text(
        json.dumps({**consensus, "generatedAt": now}, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    (DATA / "stocks.json").write_text(
        json.dumps({"generatedAt": now, "stocks": consensus["stocks"]}, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    (DATA / "sector-flow.json").write_text(
        json.dumps({**f.build_sector_flow(gurus), "generatedAt": now}, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    meta = {
        "generatedAt": now,
        "guruCount": len(gurus),
        "stockCount": len({h["ticker"] for g in gurus for h in g["holdings"]}),
        "totalValue": sum(g["totalValue"] for g in gurus),
        "quarter": doc["quarter"],
        "reportDate": doc["reportDate"],
    }
    (DATA / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Refined: {len(gurus)} gurus, {meta['stockCount']} stocks, {meta['totalValue'] / 1e12:.2f}T")


if __name__ == "__main__":
    main()
