#!/usr/bin/env python3
"""被動收入研究所：新竹在地統計（店面、車位、社宅包租代管、包租業租約）
資料：內政部實價登錄原始檔（repo 的 raw-lvr 分支，由 fetch-raw 工作流程下載），新竹市 o_、新竹縣 j_。
期間：最近 4 季＋最新批次（依租賃／交易日期取最近 12 個月）。全部用中位數，樣本少於 5 筆不公布。
用法：python3 scripts/passive_income/build_local_stats.py --raw <raw-lvr 資料夾>
輸出：src/data/passive_income/local_stats.json
"""
import argparse, csv, glob, io, json, os, re, statistics, zipfile
from datetime import date

PING = 3.30579
SPECIAL = re.compile(r"親友|員工|關係人|特殊|二親等|股東|瑕疵|凶|債權|法拍|急售|含增建|政府機關|公司間")


def rows(text):
    lines = text.lstrip("﻿").splitlines()
    if len(lines) > 1 and lines[1].startswith("The villages"):
        lines = [lines[0]] + lines[2:]
    return list(csv.DictReader(io.StringIO("\n".join(lines))))


def num(x):
    try:
        return float(x)
    except (TypeError, ValueError):
        return 0.0


def roc(s):
    s = (s or "").strip()
    if len(s) < 7:
        return None
    try:
        return date(int(s[:-4]) + 1911, int(s[-4:-2]), int(s[-2:]))
    except ValueError:
        return None


def med(v, nd=0):
    if len(v) < 5:
        return None
    m = statistics.median(v)
    return round(m, nd) if nd else int(round(m))


def pct(v, q):
    if len(v) < 5:
        return None
    v = sorted(v)
    return int(round(v[int((len(v) - 1) * q)]))


def stat(v, nd=0):
    return {"n": len(v), "median": med(v, nd), "p25": pct(v, 0.25), "p75": pct(v, 0.75)}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--raw", required=True)
    ap.add_argument("--out", default=os.path.join(os.path.dirname(__file__), "../../src/data/passive_income/local_stats.json"))
    a = ap.parse_args()
    files = sorted(glob.glob(os.path.join(a.raw, "*.zip")))
    rent, sale = [], []
    seen_r, seen_s = set(), set()
    for f in files:
        z = zipfile.ZipFile(f)
        for p, reg in (("o", "city"), ("j", "county")):
            for kind, bucket, seen in (("c", rent, seen_r), ("a", sale, seen_s)):
                n = f"{p}_lvr_land_{kind}.csv"
                if n not in z.namelist():
                    continue
                for r in rows(z.read(n).decode("utf-8")):
                    key = r.get("編號")
                    if not key or key in seen:
                        continue
                    seen.add(key)
                    d = roc(r.get("租賃年月日" if kind == "c" else "交易年月日"))
                    if d:
                        bucket.append((reg, d, r))
    latest_r = max(d for _, d, _ in rent)
    latest_s = max(d for _, d, _ in sale)
    cut_r = date(latest_r.year - 1, latest_r.month, 1)
    cut_s = date(latest_s.year - 1, latest_s.month, 1)
    out = {"meta": {"rentPeriod": [cut_r.isoformat(), latest_r.isoformat()], "salePeriod": [cut_s.isoformat(), latest_s.isoformat()],
                    "files": [os.path.basename(f)[:-4] for f in files],
                    "note": "內政部實價登錄原始資料，新竹市＋新竹縣，最近 12 個月；排除備註含特殊關係、瑕疵、法拍等交易；中位數與 25/75 百分位，樣本 < 5 不公布。"}}

    def rr(reg=None):
        return [(g, r) for g, d, r in rent if d >= cut_r and (reg is None or g == reg) and not SPECIAL.search(r.get("備註", ""))]

    def ss(reg=None):
        return [(g, r) for g, d, r in sale if d >= cut_s and (reg is None or g == reg) and not SPECIAL.search(r.get("備註", ""))]

    for reg in ("city", "county", "all"):
        R = rr(None if reg == "all" else reg)
        S = ss(None if reg == "all" else reg)
        # 店面：租金（扣車位）／每坪；買賣單價（扣車位）
        shop_rent, shop_rent_pp = [], []
        for _, r in R:
            if "店面" in r.get("建物型態", "") and r.get("交易標的", "").startswith("租賃房屋") or ("店面" in r.get("建物型態", "") and "房地" in r.get("交易標的", "")):
                m = num(r["總額元"]) - num(r.get("車位總額元"))
                area = num(r.get("建物總面積平方公尺")) / PING
                if 3000 <= m <= 2_000_000 and 3 <= area <= 500:
                    shop_rent.append(m); shop_rent_pp.append(m / area)
        shop_pp = []
        for _, r in S:
            # 新竹店面買賣多登記為透天厝／住宅大樓，以「主要用途含商業、移轉層次為一層」辨識一樓店面
            if ("店面" in r.get("建物型態", "") or ("商業" in r.get("主要用途", "") and r.get("移轉層次", "").strip() in ("一層", "一層,騎樓"))) and "建物" in r.get("交易標的", ""):
                area = (num(r.get("建物移轉總面積平方公尺")) - num(r.get("車位移轉總面積平方公尺"))) / PING
                price = num(r["總價元"]) - num(r.get("車位總價元"))
                if 3 <= area <= 500 and price > 1_000_000:
                    shop_pp.append(price / area)
        # 車位：單獨出租車位月租；單獨或併同買賣的車位單價（車位數＝1）
        park_rent, park_rent_by = [], {}
        for _, r in R:
            cnt = re.search(r"車位(\d+)", r.get("租賃筆棟數", ""))
            # 單獨承租車位，或租屋併租 1 個車位且車位租金另列
            if r.get("交易標的", "") == "車位" or (cnt and cnt.group(1) == "1" and num(r.get("車位總額元")) > 0):
                m = num(r["總額元"]) if r.get("交易標的", "") == "車位" else num(r.get("車位總額元"))
                if 300 <= m <= 30000:
                    park_rent.append(m); park_rent_by.setdefault(r.get("車位類別") or "未註明", []).append(m)
        park_price, park_price_by = [], {}
        for _, r in S:
            cnt = re.search(r"車位(\d+)", r.get("交易筆棟數", ""))
            pv = num(r.get("車位總價元"))
            if cnt and cnt.group(1) == "1" and 100_000 <= pv <= 10_000_000:
                park_price.append(pv); park_price_by.setdefault(r.get("車位類別") or "未註明", []).append(pv)
        # 租賃住宅服務：社宅包租代管、一般包租代管（整戶住宅）
        svc = {}
        for _, r in R:
            s = (r.get("租賃住宅服務") or "").strip()
            if not s or s == "無":
                continue
            m = num(r["總額元"]) - num(r.get("車位總額元"))
            area = num(r.get("建物總面積平方公尺")) / PING
            if 2000 <= m <= 300000:
                svc.setdefault(s, {"rent": [], "pp": []})
                svc[s]["rent"].append(m)
                if 5 <= area <= 150:
                    svc[s]["pp"].append(m / area)
        gy = lambda r_, p_: round(r_ * 12 / p_, 4) if r_ and p_ else None
        out[reg] = {
            "shop": {"rent": stat(shop_rent), "rentPerPing": stat(shop_rent_pp), "pricePerPing": stat(shop_pp),
                     "grossYield": gy(med(shop_rent_pp), med(shop_pp))},
            "parking": {"rent": stat(park_rent), "rentByType": {k: stat(v) for k, v in park_rent_by.items() if len(v) >= 5},
                        "price": stat(park_price), "priceByType": {k: stat(v) for k, v in park_price_by.items() if len(v) >= 5},
                        "grossYield": gy(med(park_rent), med(park_price))},
            "rentalService": {k: {"rent": stat(v["rent"]), "rentPerPing": stat(v["pp"])} for k, v in sorted(svc.items(), key=lambda x: -len(x[1]["rent"]))},
        }
    os.makedirs(os.path.dirname(a.out), exist_ok=True)
    json.dump(out, open(a.out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    al = out["all"]
    print("店面", al["shop"]["rent"], al["shop"]["rentPerPing"], al["shop"]["pricePerPing"], al["shop"]["grossYield"])
    print("車位", al["parking"]["rent"], al["parking"]["price"], al["parking"]["grossYield"])
    print("車位類別租金", {k: v["median"] for k, v in al["parking"]["rentByType"].items()})
    print("車位類別價格", {k: v["median"] for k, v in al["parking"]["priceByType"].items()})
    print("服務", {k: (v["rent"]["n"], v["rent"]["median"], v["rentPerPing"]["median"]) for k, v in al["rentalService"].items()})
    print(out["meta"])


if __name__ == "__main__":
    main()
