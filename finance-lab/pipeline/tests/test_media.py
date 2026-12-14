"""圖庫與新聞圖片配對引擎的測試（不連網）。"""
import io, json, unittest
from pathlib import Path

from PIL import Image

from pipeline.media import matcher, images
from pipeline.media.providers import normalize_license, ALLOWED

ROOT = Path(__file__).resolve().parents[2]


def asset(aid, cat, tier=3, inst=None, country=None, tags=(), ai=False, provider="commons", roles=()):
    return {"asset_id": aid, "category": cat, "tier": tier, "institution": inst, "country": country, "tags": list(tags),
            "ai_generated": ai, "provider": provider, "roles": list(roles)}


LIB = [
    asset("fed-eccles-1", "policy", inst="fed", country="US", tags=["Federal Reserve", "Washington"]),
    asset("fed-eccles-2", "policy", inst="fed", country="US"),
    asset("cbc-taipei-1", "policy", inst="cbc", country="TW", tags=["中央銀行"]),
    asset("ecb-frankfurt-1", "policy", inst="ecb", country="EU"),
    asset("policy-skyline-1", "policy", country="TW"),
    asset("realestate-taipei-1", "realestate", country="TW", tags=["住宅"]),
    asset("realestate-hsinchu-1", "realestate", country="TW"),
    asset("bonds-cert-1", "bonds"),
    asset("tech-wafer-1", "tech", tags=["半導體"]),
    asset("banking-hall-1", "banking"),
    asset("ai-policy-1", "policy", tier=4, ai=True, provider="ai"),
    asset("brand-policy", "policy", tier=5, ai=True, provider="brand", roles=["default"]),
    asset("brand-realestate", "realestate", tier=5, ai=True, provider="brand", roles=["default"]),
    asset("brand-bonds", "bonds", tier=5, ai=True, provider="brand", roles=["default"]),
    asset("brand-tech", "tech", tier=5, ai=True, provider="brand", roles=["default"]),
]


def ev(eid, title, inst, country, summary=None):
    return {"id": eid, "title": title, "institution": inst, "country": country, "extract": {"summary_zh": summary} if summary else {}}


class MatcherTest(unittest.TestCase):
    def test_fed_news_gets_fed_building(self):
        m = matcher.match(ev("e1", "Federal Reserve issues FOMC statement", "Federal Reserve Board", "US"), LIB, use_ai=False)
        self.assertEqual(m["theme"], "policy")
        self.assertEqual(m["institution"], "fed")
        self.assertIn(m["candidates"][0], ("fed-eccles-1", "fed-eccles-2"))

    def test_taiwan_cbc_news_gets_cbc_image(self):
        m = matcher.match(ev("e2", "中央銀行理監事聯席會議決議", "中央銀行", "TW"), LIB, use_ai=False)
        self.assertEqual(m["candidates"][0], "cbc-taipei-1")

    def test_mortgage_news_goes_to_real_estate(self):
        m = matcher.match(ev("e3", "金管會說明銀行不動產放款與房貸成數規定", "金融監督管理委員會", "TW", "購屋貸款與寬限期"), LIB, use_ai=False)
        self.assertEqual(m["theme"], "realestate")
        self.assertTrue(m["candidates"][0].startswith("realestate-"))

    def test_bond_and_tech_news(self):
        self.assertEqual(matcher.match(ev("e4", "增額發行 10 年期中央政府建設公債開標結果", "中央銀行", "TW"), LIB, use_ai=False)["theme"], "bonds")
        self.assertEqual(matcher.match(ev("e5", "金管會督促業者加強資安防護與半導體供應鏈融資", "金融監督管理委員會", "TW"), LIB, use_ai=False)["theme"], "tech")

    def test_institution_news_on_other_theme_prefers_theme_images(self):
        # V5.3：台灣央行的公債標售 → 國家不明的債券圖片不到 80 分，改用發布機構（台灣央行）大樓
        m = matcher.match(ev("e8", "增額發行 10 年期中央政府建設公債開標結果", "中央銀行", "TW"), LIB, use_ai=False)
        self.assertEqual(m["theme"], "bonds")
        self.assertEqual(m["candidates"][0], "cbc-taipei-1")
        self.assertNotIn("bonds-cert-1", m["candidates"])

    def test_tag_relevance_beats_country(self):
        lib = LIB + [asset("tech-park-tw", "tech", country="TW", tags=["科學園區"]), asset("tech-dc-1", "tech", tags=["資安", "資料中心"])]
        m = matcher.match(ev("e9", "金管會督促業者加強資安防護", "金融監督管理委員會", "TW"), lib, use_ai=False)
        self.assertEqual(m["theme"], "tech")
        self.assertEqual(m["candidates"][0], "tech-dc-1")

    def test_never_uses_other_institutions_buildings(self):
        m = matcher.match(ev("e10", "Federal Reserve Board announces final rule", "Federal Reserve Board", "US"), LIB, use_ai=False)
        self.assertFalse({"cbc-taipei-1", "ecb-frankfurt-1"} & set(m["candidates"]))
        m = matcher.match(ev("e11", "Speech on monetary policy", "Some Agency", None), LIB, use_ai=False)
        self.assertFalse({"fed-eccles-1", "fed-eccles-2", "cbc-taipei-1", "ecb-frankfurt-1"} & set(m["candidates"]))

    def test_never_uses_ai_generated_photos_for_news(self):
        for i in range(20):
            m = matcher.match(ev(f"x{i}", "Monetary policy decision", "European Central Bank", "EU"), LIB, use_ai=False)
            self.assertNotIn("ai-policy-1", m["candidates"])

    def test_brand_default_is_last_resort_and_ranking_is_stable(self):
        m1 = matcher.match(ev("e6", "央行公布外匯存底", "中央銀行", "TW"), LIB, use_ai=False)
        m2 = matcher.match(ev("e6", "央行公布外匯存底", "中央銀行", "TW"), LIB, use_ai=False)
        self.assertEqual(m1["candidates"], m2["candidates"])
        self.assertNotIn("brand-policy", m1["candidates"])  # 有 80 分以上的照片時不用品牌插圖
        only_foreign = [a for a in LIB if a["country"] in ("US", "EU") or a["tier"] == 5]
        m3 = matcher.match(ev("e6b", "央行公布外匯存底", "中央銀行", "TW"), only_foreign, use_ai=False)
        self.assertEqual(m3["candidates"], ["brand-policy"]); self.assertEqual(m3.get("fallback"), "brand")

    def test_v53_country_institution_era_exclusions(self):
        lib = LIB + [asset("bk-us-hall", "banking", country="US", tags=["銀行"]),
                     asset("bd-soviet", "bonds", tags=["債券"]) | {"title": "Облигация 1928"},
                     asset("re-hsinchu-night", "realestate", country="TW", tags=["新竹", "住宅"])]
        m = matcher.match(ev("v1", "金管會發布銀行業資本適足規定", "金融監督管理委員會", "TW", "銀行"), lib, use_ai=False)
        self.assertNotIn("bk-us-hall", m["candidates"])          # 台灣金管會新聞不用美國銀行照片
        m = matcher.match(ev("v2", "中央政府公債標售結果", "中央銀行", "TW", "債券"), lib, use_ai=False)
        self.assertNotIn("bd-soviet", m["candidates"])           # 不用歷史外國債券
        m = matcher.match(ev("v3", "Agencies issue mortgage rule for home loans", "Federal Reserve Board", "US", "房貸 住宅"), lib, use_ai=False)
        self.assertNotIn("re-hsinchu-night", m["candidates"])    # 美國房貸政策不用新竹夜景
        for c in m.get("scored", []):
            self.assertGreaterEqual(c["score"], 80)

    def test_unknown_institution_falls_back_to_policy(self):
        m = matcher.match(ev("e7", "Speech", "Some Agency", None), LIB, use_ai=False)
        self.assertEqual(m["theme"], "policy")


class LicenseAndImageTest(unittest.TestCase):
    def test_license_rules(self):
        self.assertEqual(normalize_license("CC BY-SA 4.0"), "cc-by-sa-4.0")
        self.assertEqual(normalize_license("cc-by-sa-3.0-migrated"), "cc-by-sa-3.0")
        self.assertEqual(normalize_license("Public domain"), "pd")
        for bad in ("CC BY-NC 2.0", "cc-by-nd-4.0", "GFDL", "fair use", ""):
            self.assertIsNone(normalize_license(bad), bad)

    def test_crop_and_dedupe(self):
        img = Image.new("RGB", (3000, 1000), (20, 40, 60))
        self.assertEqual(images.crop_ratio(img).size, (1500, 1000))
        a = Image.linear_gradient("L").rotate(90).convert("RGB").resize((600, 400))  # 左右漸層
        b = a.copy(); b.putpixel((5, 5), (255, 255, 255))
        c = a.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        self.assertLessEqual(images.hamming(images.dhash(a), images.dhash(b)), 6)
        self.assertGreater(images.hamming(images.dhash(a), images.dhash(c)), 6)

    def test_subject_stays_in_frame_after_crop(self):
        # 寬圖（2:1）主體在右側 80%：裁成 3:2 時往右取景，主體在母版中的位置換算正確
        box = images.crop_box((2000, 1000), (80, 30))
        self.assertEqual(box, (500, 0, 2000, 1000))
        self.assertEqual(images.focal_in_box((2000, 1000), box, (80, 30)), [73.3, 30.0])
        # 高圖（4:3）主體在頂端：裁切範圍貼齊上緣，主體仍在畫面內
        box = images.crop_box((1200, 900), (50, 5))
        self.assertEqual(box, (0, 0, 1200, 800))
        self.assertEqual(images.focal_in_box((1200, 900), box, (50, 5)), [50.0, 5.6])
        # 置中主體不受影響
        self.assertEqual(images.focal_in_box((1500, 1000), images.crop_box((1500, 1000)), (50, 50)), [50.0, 50.0])


class LibraryTest(unittest.TestCase):
    """驗證已提交的正式圖庫（src/data/media.json）：欄位完整、授權允許、檔案存在、大小符合目標、沒有重複。"""

    @classmethod
    def setUpClass(cls):
        p = ROOT / "src" / "data" / "media.json"
        cls.lib = json.loads(p.read_text("utf-8"))["assets"] if p.exists() else []

    def test_fields_and_licenses(self):
        req = ["asset_id", "category", "subcategory", "tags", "institution", "country", "source_url", "license_type", "attribution",
               "usage_rights", "ai_generated", "alt_text", "width", "height", "file_size", "storage_path", "content_hash", "created_at",
               "last_used_at", "usage_count"]
        for a in self.lib:
            for k in req:
                self.assertIn(k, a, f"{a.get('asset_id')} 缺少 {k}")
            self.assertTrue(a["alt_text"].strip(), a["asset_id"])
            if a["provider"] != "brand":
                self.assertIn(a["license_type"], ALLOWED, a["asset_id"])
                self.assertTrue(a["source_url"].startswith("https://"), a["asset_id"])
                self.assertFalse(a["ai_generated"], a["asset_id"])

    def test_files_exist_and_sizes(self):
        for a in self.lib:
            for name, size in a["files"].items():
                f = ROOT / "public" / a["storage_path"].lstrip("/").rsplit("/", 1)[0] / name
                self.assertTrue(f.exists(), f"{name} 不存在")
                self.assertEqual(f.stat().st_size, size, f"{name} 實際大小與紀錄不符")
                # 縮圖 ≤150KB、中圖 ≤250KB、大圖與主視覺 ≤350KB（AVIF、WebP、電子報 JPEG 都檢查）
                self.assertLessEqual(size, images.budget_for(name), f"{name} 超過該尺寸的大小上限")

    def test_no_duplicates(self):
        hashes = [a["content_hash"] for a in self.lib]
        self.assertEqual(len(hashes), len(set(hashes)))
        photos = [a for a in self.lib if a["provider"] != "brand"]
        for i, a in enumerate(photos):
            for b in photos[i + 1:]:
                self.assertGreater(images.hamming(a["dhash"], b["dhash"]), 6, f"{a['asset_id']} 與 {b['asset_id']} 近似重複")

    def test_each_theme_has_enough_dedicated_photos(self):
        photos = [a for a in self.lib if a["provider"] != "brand"]
        if not photos:
            self.skipTest("圖庫尚未建立")
        self.assertGreaterEqual(len(photos), 60)
        for t in matcher.ORDER:
            self.assertGreaterEqual(len([a for a in photos if a["category"] == t]), 5, t)


if __name__ == "__main__":
    unittest.main()
