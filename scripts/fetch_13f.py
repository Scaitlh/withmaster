#!/usr/bin/env python3
"""WithMaster 13F pipeline.

Fetches the latest SEC 13F-HR filings for every configured guru, parses the
information table, computes quarter-over-quarter position changes, and emits
the JSON snapshots consumed by the React frontend.

No paid API key is required: everything comes from public SEC EDGAR data.
"""
from __future__ import annotations

import difflib
import hashlib
import json
import re
import time
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "public" / "data"
CONFIG = ROOT / "scripts" / "gurus_config.json"
USER_AGENT = "WithMaster/1.0 (contact: hello@withmaster.dev)"
HEADERS = {"User-Agent": USER_AGENT, "Accept": "application/json, application/xml, text/xml, */*"}

# ---------------------------------------------------------------------------
# Reference maps. SEC 13F filings identify securities by CUSIP and issuer
# name; these maps turn them into readable tickers, Chinese names and sectors.
# ---------------------------------------------------------------------------
CUSIP_TICKER = {
    "037833100": "AAPL", "594918104": "MSFT", "023135106": "AMZN",
    "02079K305": "GOOGL", "02079K107": "GOOG", "30303M102": "META",
    "67066G104": "NVDA", "084670702": "BRK.B", "874039100": "TSM",
    "92826C839": "V", "57636Q104": "MA", "46625H100": "JPM",
    "060505104": "BAC", "025816109": "AXP", "90353T100": "UNH",
    "14040H105": "COF", "11135F101": "AVGO", "19260Q107": "COST",
    "191216100": "KO", "713448108": "PEP", "931142103": "WMT",
    "254687106": "DIS", "166764100": "CVX", "30231G102": "XOM",
    "580135101": "MCD", "79466L302": "CRM", "00724F101": "ADBE",
    "458140100": "INTC", "007903107": "AMD", "747525103": "QCOM",
    "882508104": "TXN", "595112103": "MU", "007315109": "AMAT",
    "532457108": "LLY", "478160104": "JNJ", "00287Y109": "ABBV",
    "58933Y105": "MRK", "883556102": "TMO", "26441C204": "DHR",
    "742718109": "PG", "428236103": "HD", "548661107": "LOW",
    "654106103": "NKE", "78486Q101": "SBUX", "149123101": "CAT",
    "244199105": "DE", "097023105": "BA", "78462F103": "SPY",
    "73935A104": "QQQ", "922908629": "IWM", "464287232": "TLT",
    "464287226": "IEF", "78463V107": "GLD", "922908769": "VTI",
    "922908769": "VTI", "922908735": "VO", "922908744": "VB",
    "454937705": "IVV", "921932973": "VXUS", "46654Q203": "JPM",
    "026874784": "AXP", "17275R102": "CSCO", "24702R101": "DIS",
    "17275R103": "CSCO", "149123101": "CAT", "655044105": "NEE",
    "12572Q105": "CMG", "67011U104": "NOW", "19260Q107": "COST",
}

NAME_TICKER = [
    ("BERKSHIRE HATHAWAY", "BRK.B"), ("TAIWAN SEMICONDUCTOR", "TSM"),
    ("ALPHABET", "GOOGL"), ("GOOGLE", "GOOGL"), ("META PLATFORMS", "META"),
    ("FACEBOOK", "META"), ("APPLE INC", "AAPL"), ("MICROSOFT CORP", "MSFT"),
    ("AMAZON COM", "AMZN"), ("NVIDIA CORP", "NVDA"), ("VISA INC", "V"),
    ("MASTERCARD INC", "MA"), ("JPMORGAN CHASE", "JPM"),
    ("BANK OF AMERICA", "BAC"), ("AMERICAN EXPRESS", "AXP"),
    ("UNITEDHEALTH GROUP", "UNH"), ("CAPITAL ONE FINANCIAL", "COF"),
    ("BROADCOM INC", "AVGO"), ("COSTCO WHOLESALE", "COST"),
    ("COCA COLA", "KO"), ("PEPSICO", "PEP"), ("WALMART", "WMT"),
    ("WALT DISNEY", "DIS"), ("CHEVRON CORP", "CVX"),
    ("EXXON MOBIL", "XOM"), ("MCDONALDS", "MCD"),
    ("SALESFORCE", "CRM"), ("ADOBE INC", "ADBE"),
    ("INTEL CORP", "INTC"), ("ADVANCED MICRO DEVICES", "AMD"),
    ("QUALCOMM", "QCOM"), ("TEXAS INSTRUMENTS", "TXN"),
    ("MICRON TECHNOLOGY", "MU"), ("APPLIED MATERIALS", "AMAT"),
    ("ELI LILLY", "LLY"), ("JOHNSON JOHNSON", "JNJ"),
    ("ABBVIE", "ABBV"), ("MERCK CO", "MRK"),
    ("THERMO FISHER", "TMO"), ("DANAHER CORP", "DHR"),
    ("PROCTER GAMBLE", "PG"), ("HOME DEPOT", "HD"),
    ("LOWES COMPANIES", "LOW"), ("NIKE INC", "NKE"),
    ("STARBUCKS", "SBUX"), ("CATERPILLAR", "CAT"),
    ("DEERE CO", "DE"), ("BOEING CO", "BA"),
    ("SERVICENOW", "NOW"), ("CHIPOTLE", "CMG"),
    ("PALANTIR", "PLTR"), ("UBER TECHNOLOGIES", "UBER"),
    ("TESCO", "TSCO"), ("ALIBABA", "BABA"), ("PDD HOLDINGS", "PDD"),
    ("NETFLIX", "NFLX"), ("GOLDMAN SACHS", "GS"),
    ("MORGAN STANLEY", "MS"), ("WELLS FARGO", "WFC"),
    ("CITIGROUP", "C"), ("BLACKROCK", "BLK"),
    ("BLACKSTONE", "BX"), ("KKR CO", "KKR"),
    ("CROWDSTRIKE", "CRWD"), ("SNOWFLAKE", "SNOW"),
    ("ARISTA NETWORKS", "ANET"), ("VERTIV", "VRT"),
    ("CONOCOPHILLIPS", "COP"), ("SCHLUMBERGER", "SLB"),
    ("LINDE PLC", "LIN"), ("AIR PRODUCTS", "APD"),
    ("NEXTEEL", "NEE"), ("DUKE ENERGY", "DUK"),
    ("AMERICAN ELECTRIC POWER", "AEP"), ("ENTERGY", "ETR"),
    ("VISTRA", "VST"), ("GE AEROSPACE", "GE"),
    ("GENERAL ELECTRIC", "GE"), ("HONEYWELL", "HON"),
    ("3M CO", "MMM"), ("EMERSON ELECTRIC", "EMR"),
    ("EATON CORP", "ETN"), ("TRANE TECHNOLOGIES", "TT"),
    ("LENNOX", "LII"), ("CARRIER GLOBAL", "CARR"),
    ("LAM RESEARCH", "LRCX"), ("KLA CORP", "KLAC"),
    ("ASML HOLDING", "ASML"), ("BROADCOM LTD", "AVGO"),
    ("SEAGATE", "STX"), ("WESTERN DIGITAL", "WDC"),
    ("HP INC", "HPQ"), ("DELL TECHNOLOGIES", "DELL"),
    ("IBM CORP", "IBM"), ("ORACLE CORP", "ORCL"),
    ("WORKDAY", "WDAY"), ("SERVICENOW", "NOW"),
    ("INTUIT", "INTU"), ("AUTOMATIC DATA PROCESSING", "ADP"),
    ("PAYPAL", "PYPL"), ("BLOCK INC", "XYZ"),
    ("COINBASE", "COIN"), ("ROBINHOOD", "HOOD"),
    ("DOORDASH", "DASH"), ("AIRBNB", "ABNB"),
    ("BOOKING HOLDINGS", "BKNG"), ("EXPEDIA", "EXPE"),
    ("MARRIOTT", "MAR"), ("HILTON", "HLT"),
    ("DELTA AIR LINES", "DAL"), ("UNITED AIRLINES", "UAL"),
    ("SOUTHWEST AIRLINES", "LUV"), ("AMERICAN AIRLINES", "AAL"),
    ("FEDEX CORP", "FDX"), ("UNITED PARCEL", "UPS"),
    ("UNION PACIFIC", "UNP"), ("CSX CORP", "CSX"),
    ("NORFOLK SOUTHERN", "NSC"), ("BNSF", "BRK.B"),
    ("OCCIDENTAL PETROLEUM", "OXY"), ("EQT CORP", "EQT"),
    ("CHESAPEAKE", "CHK"), ("KOSMOS ENERGY", "KOS"),
    ("CVR ENERGY", "CVI"), ("MARATHON PETROLEUM", "MPC"),
    ("VALERO ENERGY", "VLO"), ("PHILLIPS 66", "PSX"),
    ("KINDER MORGAN", "KMI"), ("ONEOK", "OKE"),
    ("WILLIAMS COMPANIES", "WMB"), ("ENERGY TRANSFER", "ET"),
    ("ARCH CAPITAL", "ACGL"), ("CHUBB LTD", "CB"),
    ("AIG", "AIG"), ("METLIFE", "MET"),
    ("PRUDENTIAL FINANCIAL", "PRU"), ("ALLSTATE", "ALL"),
    ("TRAVELERS COMPANIES", "TRV"), ("CINCINNATI FINANCIAL", "CINF"),
    ("BERKSHIRE", "BRK.B"), ("MOODYS", "MCO"),
    ("S&P GLOBAL", "SPGI"), ("CME GROUP", "CME"),
    ("INTERCONTINENTAL EXCHANGE", "ICE"), ("NASDAQ INC", "NDAQ"),
    ("CBOE GLOBAL", "CBOE"), ("FISERV", "FI"),
    ("FIS", "FIS"), ("GLOBAL PAYMENTS", "GPN"),
    ("CAPITAL ONE", "COF"), ("DISCOVER FINANCIAL", "DFS"),
    ("SYNCHRONY FINANCIAL", "SYF"), ("AMERICAN EXPRESS", "AXP"),
    ("WELLS FARGO", "WFC"), ("US BANCORP", "USB"),
    ("PNC FINANCIAL", "PNC"), ("TRUIST", "TFC"),
    ("CHARLES SCHWAB", "SCHW"), ("RAYMOND JAMES", "RJ"),
    ("JEFFERIES", "JEF"), ("MORGAN STANLEY", "MS"),
    ("GOLDMAN SACHS", "GS"), ("JPMORGAN", "JPM"),
    ("BANK NEW YORK", "BK"), ("STATE STREET", "STT"),
    ("NORTHERN TRUST", "NTRS"), ("BANK OF MONTREAL", "BMO"),
    ("TORONTO DOMINION", "TD"), ("ROYAL BANK CANADA", "RY"),
    ("HSBC", "HSBC"), ("BARCLAYS", "BCS"),
    ("CREDIT SUISSE", "CS"), ("UBS GROUP", "UBS"),
    ("DEUTSCHE BANK", "DB"), ("SOCIAL GENERALE", "SG"),
]

TICKER_INFO = {
    "AAPL": ("苹果", "科技"), "MSFT": ("微软", "科技"), "AMZN": ("亚马逊", "可选消费"),
    "GOOGL": ("谷歌A", "通信服务"), "GOOG": ("谷歌C", "通信服务"),
    "META": ("Meta", "通信服务"), "NVDA": ("英伟达", "科技"),
    "BRK.B": ("伯克希尔·哈撒韦", "金融"), "TSM": ("台积电", "科技"),
    "V": ("维萨", "金融"), "MA": ("万事达", "金融"), "JPM": ("摩根大通", "金融"),
    "BAC": ("美国银行", "金融"), "AXP": ("美国运通", "金融"),
    "UNH": ("联合健康", "医疗健康"), "COF": ("第一资本金融", "金融"),
    "AVGO": ("博通", "科技"), "COST": ("好市多", "必需消费"),
    "KO": ("可口可乐", "必需消费"), "PEP": ("百事可乐", "必需消费"),
    "WMT": ("沃尔玛", "必需消费"), "DIS": ("迪士尼", "通信服务"),
    "CVX": ("雪佛龙", "能源"), "XOM": ("埃克森美孚", "能源"),
    "MCD": ("麦当劳", "可选消费"), "CRM": ("赛富时", "科技"),
    "ADBE": ("奥多比", "科技"), "INTC": ("英特尔", "科技"),
    "AMD": ("超威半导体", "科技"), "QCOM": ("高通", "科技"),
    "TXN": ("德州仪器", "科技"), "MU": ("美光科技", "科技"),
    "AMAT": ("应用材料", "科技"), "LLY": ("礼来", "医疗健康"),
    "JNJ": ("强生", "医疗健康"), "ABBV": ("艾伯维", "医疗健康"),
    "MRK": ("默沙东", "医疗健康"), "TMO": ("赛默飞世尔", "医疗健康"),
    "DHR": ("丹纳赫", "医疗健康"), "PG": ("宝洁", "必需消费"),
    "HD": ("家得宝", "可选消费"), "LOW": ("劳氏", "可选消费"),
    "NKE": ("耐克", "可选消费"), "SBUX": ("星巴克", "可选消费"),
    "CAT": ("卡特彼勒", "工业"), "DE": ("迪尔", "工业"),
    "BA": ("波音", "工业"), "SPY": ("标普500 ETF", "ETF"),
    "QQQ": ("纳指100 ETF", "ETF"), "IWM": ("罗素2000 ETF", "ETF"),
    "TLT": ("20年期美债 ETF", "ETF"), "IEF": ("7-10年美债 ETF", "ETF"),
    "GLD": ("黄金 ETF", "ETF"), "VTI": ("全市场 ETF", "ETF"),
    "IVV": ("标普500 ETF", "ETF"), "VXUS": ("全球股票 ETF", "ETF"),
    "OXY": ("西方石油", "能源"), "VLO": ("瓦莱罗能源", "能源"),
    "CVI": ("CVR能源", "能源"), "DAL": ("达美航空", "工业"),
    "DVA": ("达维塔保健", "医疗健康"), "IEP": ("伊坎企业", "金融"),
    "LEN": ("莱纳建筑", "可选消费"), "VRSN": ("威瑞信", "科技"),
    "BAC": ("美国银行", "金融"), "MCO": ("穆迪", "金融"),
    "CB": ("安达保险", "金融"), "NOW": ("ServiceNow", "科技"),
    "CMG": ("Chipotle", "可选消费"), "PLTR": ("Palantir", "科技"),
    "UBER": ("优步", "工业"), "BABA": ("阿里巴巴", "可选消费"),
    "PDD": ("拼多多", "可选消费"), "NFLX": ("奈飞", "通信服务"),
    "GS": ("高盛", "金融"), "MS": ("摩根士丹利", "金融"),
    "WFC": ("富国银行", "金融"), "C": ("花旗集团", "金融"),
    "BLK": ("贝莱德", "金融"), "KKR": ("KKR", "金融"),
    "CRWD": ("CrowdStrike", "科技"), "SNOW": ("Snowflake", "科技"),
    "ANET": ("Arista网络", "科技"), "VRT": ("Vertiv", "工业"),
    "COP": ("康菲石油", "能源"), "SLB": ("斯伦贝谢", "能源"),
    "LIN": ("林德", "材料"), "NEE": ("新纪元能源", "公用事业"),
    "GE": ("GE航空航天", "工业"), "HON": ("霍尼韦尔", "工业"),
    "MMM": ("3M", "工业"), "EMR": ("艾默生电气", "工业"),
    "ETN": ("伊顿", "工业"), "TT": ("特灵科技", "工业"),
    "LRCX": ("泛林集团", "科技"), "KLAC": ("科磊", "科技"),
    "ASML": ("阿斯麦", "科技"), "IBM": ("IBM", "科技"),
    "ORCL": ("甲骨文", "科技"), "WDAY": ("Workday", "科技"),
    "INTU": ("财捷", "科技"), "ADP": ("ADP", "工业"),
    "PYPL": ("PayPal", "金融"), "XYZ": ("Block", "金融"),
    "COIN": ("Coinbase", "金融"), "HOOD": ("Robinhood", "金融"),
    "DASH": ("DoorDash", "可选消费"), "ABNB": ("爱彼迎", "可选消费"),
    "BKNG": ("Booking", "可选消费"), "MAR": ("万豪", "可选消费"),
    "HLT": ("希尔顿", "可选消费"), "UAL": ("联合航空", "工业"),
    "FDX": ("联邦快递", "工业"), "UPS": ("联合包裹", "工业"),
    "UNP": ("联合太平洋", "工业"), "CSX": ("CSX运输", "工业"),
    "NSC": ("诺福克南方", "工业"), "EQT": ("EQT", "能源"),
    "MPC": ("马拉松石油", "能源"), "PSX": ("Phillips 66", "能源"),
    "KMI": ("金德尔摩根", "能源"), "OKE": ("ONEOK", "能源"),
    "WMB": ("威廉姆斯", "能源"), "ACGL": ("Arch Capital", "金融"),
    "AIG": ("美国国际集团", "金融"), "SPGI": ("标普全球", "金融"),
    "CME": ("芝加哥商品交易所", "金融"), "ICE": ("洲际交易所", "金融"),
    "FI": ("Fiserv", "科技"), "GPN": ("环汇", "科技"),
    "DFS": ("Discover", "金融"), "SYF": ("Synchrony", "金融"),
    "SCHW": ("嘉信理财", "金融"), "STT": ("道富银行", "金融"),
    "NTRS": ("北方信托", "金融"), "TFC": (" Truist", "金融"),
    "USB": ("美国合众银行", "金融"), "PNC": ("PNC金融服务", "金融"),
}

SECTOR_ORDER = ["科技", "金融", "医疗健康", "可选消费", "必需消费", "工业", "能源", "通信服务", "材料", "公用事业", "房地产", "ETF", "其他"]


def fetch(url: str, retries: int = 4) -> bytes:
    # SEC filing documents are immutable, so cache them locally. This keeps
    # re-runs fast and polite to EDGAR (GitHub Actions starts from a cold cache).
    cache_file = None
    if "/Archives/edgar/data/" in url:
        cache_dir = DATA / "_cache"
        cache_dir.mkdir(parents=True, exist_ok=True)
        cache_file = cache_dir / (hashlib.md5(url.encode("utf-8")).hexdigest() + ".bin")
        if cache_file.exists():
            return cache_file.read_bytes()
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=60) as resp:
                raw = resp.read()
            if cache_file:
                cache_file.write_bytes(raw)
            return raw
        except (urllib.error.URLError, TimeoutError, OSError) as exc:
            if attempt == retries - 1:
                raise
            print(f"    retry {attempt + 1}: {exc}")
            time.sleep(2.5 * (attempt + 1))
    raise RuntimeError("unreachable")


def fetch_json(url: str) -> Any:
    return json.loads(fetch(url).decode("utf-8", "ignore"))


def local(tag: str) -> str:
    return tag.split("}")[-1] if "}" in tag else tag


def child_text(elem: ET.Element, name: str) -> str:
    for node in elem.iter():
        if local(node.tag) == name:
            return (node.text or "").strip()
    return ""


def normalize_company(name: str) -> str:
    text = name.upper()
    text = re.sub(r"[^A-Z0-9 ]", " ", text)
    words = [w for w in text.split() if w not in {
        "INC", "CORP", "CORPORATION", "COMPANY", "CO", "LTD", "LP", "LLC",
        "PLC", "THE", "HOLDINGS", "GROUP", "TRUST", "COM", "CLASS", "SERIES",
        "NEW", "FORMERLY", "INTL", "INTERNATIONAL", "HLD", "HOLDING",
    }]
    return " ".join(words)


def load_ticker_index() -> dict[str, str]:
    """Download SEC's public ticker list once and build a fuzzy-match index."""
    cache = DATA / "_sec_tickers.json"
    try:
        rows = json.loads(cache.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        rows = list(fetch_json("https://www.sec.gov/files/company_tickers.json").values())
        DATA.mkdir(parents=True, exist_ok=True)
        cache.write_text(json.dumps(rows, ensure_ascii=False), encoding="utf-8")
    index: dict[str, str] = {}
    for row in rows:
        key = normalize_company(row.get("title", ""))
        if key and key not in index:
            index[key] = row["ticker"]
    return index


ETF_HINTS = [
    ("BITCOIN", "IBIT"), ("20+ YEAR TREASURY", "TLT"),
    ("7-10 YEAR TREASURY", "IEF"), ("1-3 YEAR TREASURY", "SHY"),
    ("TIPS", "TIP"), ("HIGH YIELD", "HYG"), ("INVESTMENT GRADE", "LQD"),
    ("CORE S&P 500", "IVV"), ("S&P 500", "SPY"), ("NASDAQ 100", "QQQ"),
    ("RUSSELL 2000", "IWM"), ("TOTAL US STOCK MARKET", "VTI"),
    ("TOTAL STOCK MARKET", "VTI"), ("GOLD", "GLD"), ("SILVER", "SLV"),
    ("MSCI EAFE", "EFA"), ("EMERGING MARKETS", "EEM"),
    ("DIVIDEND APPRECIATION", "SCHD"), ("DIVIDEND ARISTOCRATS", "NOBL"),
]


_RESOLVE_CACHE: dict[tuple[str, str, str], str] = {}


def resolve_ticker(
    cusip: str, issuer: str, security_class: str,
    ticker_index: dict[str, str] | None = None,
) -> str:
    cache_key = (cusip, issuer, security_class)
    if cache_key in _RESOLVE_CACHE:
        return _RESOLVE_CACHE[cache_key]
    result = _resolve_ticker_uncached(cusip, issuer, security_class, ticker_index)
    _RESOLVE_CACHE[cache_key] = result
    return result


def _resolve_ticker_uncached(
    cusip: str, issuer: str, security_class: str,
    ticker_index: dict[str, str] | None = None,
) -> str:
    if cusip in CUSIP_TICKER:
        return CUSIP_TICKER[cusip]
    upper = issuer.upper()
    for keyword, ticker in NAME_TICKER:
        if keyword in upper:
            return ticker
    combined = f"{upper} {security_class.upper()}"
    for keyword, ticker in ETF_HINTS:
        if keyword in combined:
            return ticker
    normalized = normalize_company(issuer)
    if ticker_index and normalized:
        if normalized in ticker_index:
            return ticker_index[normalized]
        for key, ticker in ticker_index.items():
            if key.startswith(normalized) and len(normalized) >= 8:
                return ticker
        match = difflib.get_close_matches(normalized, ticker_index.keys(), n=1, cutoff=0.84)
        if match:
            return ticker_index[match[0]]
    words = re.sub(r"[^A-Z0-9 ]", "", upper).split()
    skip = {"INC", "CORP", "CORPORATION", "COMPANY", "CO", "LTD", "LP", "LLC", "PLC", "THE", "HOLDINGS", "GROUP", "TRUST", "COM", "SERIES", "CLASS"}
    meaningful = [w for w in words if w not in skip and len(w) > 1]
    return (meaningful[0][:5] if meaningful else cusip[-5:])


def ticker_info(ticker: str, issuer: str) -> tuple[str, str]:
    if ticker in TICKER_INFO:
        return TICKER_INFO[ticker]
    name = issuer.title()
    name = re.sub(r"\b(Inc|Corp|Corporation|Co|Ltd|LP|LLC|PLC|The)\b", "", name).strip()
    return (name[:16] or ticker, "其他")


def get_13f_filings(cik: str) -> list[dict[str, str]]:
    data = fetch_json(f"https://data.sec.gov/submissions/CIK{cik.zfill(10)}.json")
    recent = data.get("filings", {}).get("recent", {})
    out = []
    for i, form in enumerate(recent.get("form", [])):
        if form not in ("13F-HR", "13F-HR/A"):
            continue
        out.append({
            "form": form,
            "filingDate": recent["filingDate"][i],
            "reportDate": recent["reportDate"][i],
            "accession": recent["accessionNumber"][i],
            "primaryDoc": recent["primaryDocument"][i],
        })
    return out


def get_summary(accession: str, cik: str, primary_doc: str) -> dict[str, Any]:
    path = primary_doc.replace("/", "/")
    url = f"https://www.sec.gov/Archives/edgar/data/{int(cik)}/{accession.replace('-', '')}/{path}"
    try:
        root = ET.fromstring(fetch(url))
    except Exception:  # noqa: BLE001
        return {}
    result: dict[str, Any] = {}
    for node in root.iter():
        key = local(node.tag)
        if key in ("tableEntryTotal", "tableValueTotal", "tableValueTotalFootnote"):
            result[key] = (node.text or "").strip()
    return result


def get_info_table_url(accession: str, cik: str) -> str:
    base = f"https://www.sec.gov/Archives/edgar/data/{int(cik)}/{accession.replace('-', '')}/"
    index = fetch_json(base + "index.json")
    candidates = []
    for item in index.get("directory", {}).get("item", []):
        name = item.get("name", "")
        if not name.lower().endswith(".xml"):
            continue
        if "primary_doc" in name.lower():
            continue
        candidates.append(name)
    if not candidates:
        raise RuntimeError("no information table found")
    candidates.sort(key=lambda n: ("infotable" not in n.lower(), len(n)))
    return base + candidates[0]


def parse_info_table(url: str, ticker_index: dict[str, str] | None = None, scale: int = 1) -> dict[str, dict[str, Any]]:
    root = ET.fromstring(fetch(url))
    aggregated: dict[str, dict[str, Any]] = {}
    for row in root.iter():
        if local(row.tag) != "infoTable":
            continue
        cusip = child_text(row, "cusip")
        issuer = child_text(row, "nameOfIssuer")
        security_class = child_text(row, "titleOfClass")
        try:
            value = int(float(child_text(row, "value") or 0))
            shares = int(float(child_text(row, "sshPrnamt") or 0))
        except ValueError:
            continue
        if value <= 0 or shares <= 0:
            continue
        value *= scale
        ticker = resolve_ticker(cusip, issuer, security_class, ticker_index)
        key = cusip or f"{issuer}-{security_class}"
        if key not in aggregated:
            chinese, sector = ticker_info(ticker, issuer)
            aggregated[key] = {
                "ticker": ticker, "name": chinese, "issuer": issuer,
                "sector": sector, "cusip": cusip, "shares": 0, "value": 0,
            }
        aggregated[key]["shares"] += shares
        aggregated[key]["value"] += value
    return aggregated


def quarter_label(report_date: str) -> str:
    try:
        dt = datetime.strptime(report_date, "%Y-%m-%d")
    except ValueError:
        return report_date
    return f"Q{(dt.month - 1) // 3 + 1} {dt.year}"


def build_guru(config: dict[str, Any], ticker_index: dict[str, str]) -> dict[str, Any] | None:
    cik = str(config.get("cik", "")).strip()
    scale = int(config.get("valueScale", 1))
    if not cik:
        print(f"  skip {config['name']}: no CIK")
        return None
    print(f"  fetching {config['name']} (CIK {cik})")
    filings = get_13f_filings(cik)
    if not filings:
        print("    no 13F filings")
        return None
    # Prefer original filings over amendments when both are present.
    originals = [f for f in filings if f["form"] == "13F-HR"]
    usable = originals or filings
    current = usable[0]
    previous = usable[1] if len(usable) > 1 else None
    print(f"    latest {current['reportDate']} filed {current['filingDate']}")

    try:
        current_holdings = parse_info_table(get_info_table_url(current["accession"], cik), ticker_index, scale)
    except Exception as exc:  # noqa: BLE001
        print(f"    failed to parse holdings: {exc}")
        return None
    previous_holdings: dict[str, dict[str, Any]] = {}
    if previous:
        try:
            previous_holdings = parse_info_table(get_info_table_url(previous["accession"], cik), ticker_index, scale)
        except Exception as exc:  # noqa: BLE001
            print(f"    failed to parse previous quarter: {exc}")

    total_value = sum(h["value"] for h in current_holdings.values())
    by_ticker: dict[str, dict[str, Any]] = {}
    for row in current_holdings.values():
        t = row["ticker"]
        if t not in by_ticker:
            by_ticker[t] = {**row, "shares": 0, "value": 0}
        by_ticker[t]["shares"] += row["shares"]
        by_ticker[t]["value"] += row["value"]

    prev_by_ticker: dict[str, int] = defaultdict(int)
    for row in previous_holdings.values():
        prev_by_ticker[row["ticker"]] += row["shares"]

    holdings = []
    for ticker, row in sorted(by_ticker.items(), key=lambda kv: kv[1]["value"], reverse=True):
        prev_shares = prev_by_ticker.get(ticker, 0)
        change_pct = ((row["shares"] - prev_shares) / prev_shares * 100) if prev_shares else 0
        if prev_shares == 0:
            change_type = "新建仓"
        elif change_pct > 5:
            change_type = "增持"
        elif change_pct < -5:
            change_type = "减持"
        else:
            change_type = "持有"
        holdings.append({
            "rank": 0,
            "ticker": ticker,
            "name": row["name"],
            "issuer": row["issuer"],
            "sector": row["sector"],
            "cusip": row["cusip"],
            "shares": row["shares"],
            "value": row["value"],
            "weight": round(row["value"] / total_value * 100, 2) if total_value else 0,
            "changePct": round(change_pct, 2),
            "changeType": change_type,
            "prevShares": prev_shares,
        })
    for i, h in enumerate(holdings, 1):
        h["rank"] = i

    changes = []
    for h in holdings:
        if h["changeType"] != "持有":
            changes.append({
                "ticker": h["ticker"], "name": h["name"], "type": h["changeType"],
                "changePct": h["changePct"], "shares": h["shares"],
                "shareDelta": h["shares"] - h["prevShares"],
                "valueDelta": round(h["value"] * (h["changePct"] / 100), 0),
                "sector": h["sector"],
            })
    previous_tickers = set(prev_by_ticker)
    for ticker in sorted(previous_tickers - set(by_ticker)):
        row = next((r for r in previous_holdings.values() if r["ticker"] == ticker), None)
        if not row:
            continue
        changes.append({
            "ticker": ticker, "name": row["name"], "type": "清仓",
            "changePct": -100, "shares": 0,
            "shareDelta": -prev_by_ticker[ticker],
            "valueDelta": 0, "sector": row["sector"],
        })
    changes.sort(key=lambda c: abs(c["valueDelta"]), reverse=True)

    sector_map: dict[str, int] = defaultdict(int)
    for h in holdings:
        sector_map[h["sector"]] += h["value"]
    sectors = [
        {"sector": s, "value": v, "weight": round(v / total_value * 100, 2)}
        for s, v in sorted(sector_map.items(), key=lambda kv: kv[1], reverse=True)
    ] if total_value else []

    history = []
    for filing in usable[:6]:
        summary = get_summary(filing["accession"], cik, filing["primaryDoc"])
        if not summary:
            continue
        try:
            history.append({
                "quarter": quarter_label(filing["reportDate"]),
                "reportDate": filing["reportDate"],
                "value": int(float(summary.get("tableValueTotal", 0))) * scale,
                "count": int(float(summary.get("tableEntryTotal", 0))),
            })
        except ValueError:
            continue
        time.sleep(0.2)
    history.reverse()

    turnover = 0.0
    if total_value:
        turnover = min(100.0, sum(abs(c["valueDelta"]) for c in changes) / total_value * 100)

    return {
        **{k: v for k, v in config.items() if k != "firmQuery"},
        "cik": cik,
        "filingDate": current["filingDate"],
        "reportDate": current["reportDate"],
        "quarter": quarter_label(current["reportDate"]),
        "form": current["form"],
        "totalValue": total_value,
        "holdingsCount": len(holdings),
        "turnover": round(turnover, 2),
        "holdings": holdings[:200],
        "topHoldings": holdings[:10],
        "changes": changes[:30],
        "sectors": sectors,
        "history": history,
        "source": f"https://www.sec.gov/Archives/edgar/data/{int(cik)}/{current['accession'].replace('-', '')}/",
    }


def build_consensus(gurus: list[dict[str, Any]]) -> dict[str, Any]:
    stock_map: dict[str, dict[str, Any]] = {}
    matrix = []
    for guru in gurus:
        for h in guru["holdings"]:
            ticker = h["ticker"]
            if ticker not in stock_map:
                stock_map[ticker] = {
                    "ticker": ticker, "name": h["name"], "sector": h["sector"],
                    "holders": 0, "totalValue": 0, "weightSum": 0, "gurus": [],
                }
            s = stock_map[ticker]
            s["holders"] += 1
            s["totalValue"] += h["value"]
            s["weightSum"] += h["weight"]
            s["gurus"].append({"id": guru["id"], "name": guru["name"], "weight": h["weight"]})
            matrix.append({
                "guruId": guru["id"], "guruName": guru["name"],
                "ticker": ticker, "name": h["name"], "sector": h["sector"],
                "weight": h["weight"], "value": h["value"], "shares": h["shares"],
            })
    stocks = []
    for ticker, s in stock_map.items():
        stocks.append({
            **s,
            "avgWeight": round(s["weightSum"] / s["holders"], 2),
            "gurus": sorted(s["gurus"], key=lambda g: g["weight"], reverse=True),
        })
    stocks.sort(key=lambda s: (s["holders"], s["totalValue"]), reverse=True)
    # The consensus view is about overlap; single-holder names add noise.
    shared = [s for s in stocks if s["holders"] >= 2] or stocks[:200]
    shared = shared[:300]
    shared_tickers = {s["ticker"] for s in shared}
    return {
        "gurus": [{"id": g["id"], "name": g["name"], "firm": g["firm"], "tags": g["tags"]} for g in gurus],
        "stocks": shared,
        "matrix": [m for m in matrix if m["ticker"] in shared_tickers],
    }


def build_stocks(gurus: list[dict[str, Any]]) -> list[dict[str, Any]]:
    consensus = build_consensus(gurus)
    return consensus["stocks"]


def build_sector_flow(gurus: list[dict[str, Any]]) -> dict[str, Any]:
    inflow: dict[str, int] = defaultdict(int)
    outflow: dict[str, int] = defaultdict(int)
    for guru in gurus:
        for c in guru["changes"]:
            if c["valueDelta"] > 0:
                inflow[c["sector"]] += int(c["valueDelta"])
            else:
                outflow[c["sector"]] += int(-c["valueDelta"])
    rows = []
    for sector in set(inflow) | set(outflow):
        rows.append({
            "sector": sector,
            "inflow": inflow[sector],
            "outflow": outflow[sector],
            "net": inflow[sector] - outflow[sector],
        })
    rows.sort(key=lambda r: r["net"], reverse=True)
    return {"rows": rows}


def main() -> None:
    DATA.mkdir(parents=True, exist_ok=True)
    cfg = json.loads(CONFIG.read_text(encoding="utf-8"))
    ticker_index = load_ticker_index()
    print(f"Loaded {len(ticker_index)} SEC company tickers")
    print(f"Fetching {len(cfg)} gurus from SEC EDGAR ...")
    gurus = []
    for i, item in enumerate(cfg, 1):
        print(f"[{i}/{len(cfg)}]")
        try:
            guru = build_guru(item, ticker_index)
        except Exception as exc:  # noqa: BLE001 - one bad filing must not kill the whole snapshot
            print(f"  skipped {item['name']}: {exc}")
            guru = None
        if guru:
            gurus.append(guru)
        time.sleep(0.45)
    gurus.sort(key=lambda g: g["totalValue"], reverse=True)

    # Safety valve: a SEC rate-limit outage must never overwrite a good snapshot
    # with a partial/empty one. Keep the previous data and fail the job instead.
    minimum = max(3, len(cfg) // 2)
    if len(gurus) < minimum:
        raise SystemExit(
            f"Only {len(gurus)}/{len(cfg)} gurus fetched (need >= {minimum}). "
            "Keeping existing snapshot; no files were overwritten."
        )

    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    most_recent = max((g["reportDate"] for g in gurus), default="")
    snapshot = {
        "generatedAt": now,
        "quarter": quarter_label(most_recent),
        "reportDate": most_recent,
        "source": "SEC EDGAR 13F-HR (public filings)",
        "gurus": gurus,
    }
    (DATA / "gurus.json").write_text(json.dumps(snapshot, ensure_ascii=False, indent=2), encoding="utf-8")
    (DATA / "consensus.json").write_text(
        json.dumps({**build_consensus(gurus), "generatedAt": now}, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    (DATA / "stocks.json").write_text(
        json.dumps({"generatedAt": now, "stocks": build_stocks(gurus)}, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    (DATA / "sector-flow.json").write_text(
        json.dumps({**build_sector_flow(gurus), "generatedAt": now}, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    meta = {
        "generatedAt": now,
        "guruCount": len(gurus),
        "stockCount": len({h["ticker"] for g in gurus for h in g["holdings"]}),
        "totalValue": sum(g["totalValue"] for g in gurus),
        "quarter": snapshot["quarter"],
        "reportDate": most_recent,
    }
    (DATA / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Done: {len(gurus)} gurus, {meta['stockCount']} distinct stocks, {meta['totalValue'] / 1e12:.2f}T tracked")


if __name__ == "__main__":
    main()
