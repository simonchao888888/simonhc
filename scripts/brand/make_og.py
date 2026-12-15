"""產生被動收入研究所的 Facebook 分享圖（1200×630 JPG）。
只用 Simon 本人提供的形象照（public/founder.jpg）與文字，不使用第三方授權照片，避免衍生著作授權問題。
用法：python3 scripts/brand/make_og.py  → public/passive-income/og-launch.jpg、public/passive-income/og/<研究id>.jpg
"""
import asyncio, base64, json, pathlib, html
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / 'public/passive-income'; (OUT / 'og').mkdir(parents=True, exist_ok=True)
photo = 'data:image/jpeg;base64,' + base64.b64encode((ROOT / 'public/founder.jpg').read_bytes()).decode()
CSS = """*{margin:0;box-sizing:border-box}body{width:1200px;height:630px;background:#0B1F33;font-family:'Noto Sans CJK TC','Noto Sans TC',sans-serif;color:#F6F2E8;overflow:hidden;position:relative}
.ph{position:absolute;right:0;top:0;width:470px;height:630px;background:url(PHOTO) 55% 18%/cover}
.ph:before{content:'';position:absolute;inset:0;background:linear-gradient(90deg,#0B1F33 0%,rgba(11,31,51,.55) 22%,rgba(11,31,51,0) 50%)}
.tx{position:absolute;left:72px;top:64px;width:700px;height:502px;display:flex;flex-direction:column}
.hc{display:flex;align-items:center;gap:14px;font-size:22px;letter-spacing:.18em;font-weight:800;color:#fff}
.mk{display:inline-grid;place-items:center;width:40px;height:40px;border:2px solid #C9A96E;color:#C9A96E;font-size:16px;letter-spacing:0;border-radius:4px}
.br{margin-top:34px;font-size:30px;font-weight:700;color:#C9A96E}.sub{margin-top:8px;font-size:24px;color:#C9D2DA}
h1{margin-top:auto;font-size:58px;line-height:1.28;font-weight:900;color:#fff}
.k{margin-top:22px;font-size:24px;color:#E9E4D8}.line{width:96px;height:4px;background:#C9A96E;margin-top:26px}
.u{position:absolute;left:72px;bottom:40px;font-size:20px;color:#A9B4BF;letter-spacing:.04em}"""
def page(h1, k, brand='Simon 被動收入研究所', sub='台灣全資產現金流百科'):
    return f"""<html><head><style>{CSS.replace('PHOTO', photo)}</style></head><body><div class=ph></div><div class=tx>
<div class=hc><svg width='44' height='44' xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><rect width='32' height='32' rx='7' fill='#0B1F33'/><path d='M6 15 16 7l10 8' fill='none' stroke='#C9A96E' stroke-width='2.6' stroke-linecap='round' stroke-linejoin='round'/><path d='M9.5 24.5l4.5-4.5 3.5 3 5.5-6.5' fill='none' stroke='#fff' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'/><circle cx='23' cy='16.5' r='1.6' fill='#C9A96E'/></svg><span>SIMON<span style='color:#C9A96E;font-size:.8em;margin-left:6px'>HC</span></span><span style='font-size:.62em;letter-spacing:.04em;color:#E9E4D8;border-left:1px solid #C9A96E;padding-left:12px;margin-left:4px'>Simon 哥資產研究</span></div><div class=br>{html.escape(brand)}</div><div class=sub>{html.escape(sub)}</div>
<h1>{h1}</h1><div class=line></div><div class=k>{html.escape(k)}</div></div><div class=u>simonhc.com/passive-income</div></body></html>"""
async def main():
    entries = json.load(open(ROOT / 'src/data/passive_income/entries.json'))
    jobs = [('og-launch.jpg', page('讓資產替你工作，<br>創造人生更多選擇。', '看懂價差，先算風險。'))]
    for e in entries:
        name = e['name']; size = 58 if len(name) <= 10 else 50 if len(name) <= 14 else 42
        jobs.append((f"og/{e['id']}.jpg", page(f'<span style="font-size:{size}px">{html.escape(name)}</span><br><span style="font-size:34px;font-weight:700;color:#E9E4D8">真實淨現金流、稅費與風險</span>', '研究初稿・數字附來源與查證日期')))
    BA = ROOT / 'public/brands-assets'; BA.mkdir(exist_ok=True)
    jobs.append(('../brands-assets/og-brands.jpg', page('資產研究・價值再造・<br>智慧工具', '看懂價差，先算風險。', brand='SIMON HC 品牌中心', sub='Simon House & Capital・由 Simon 哥創立').replace('simonhc.com/passive-income', 'simonhc.com/brands')))
    jobs.append(('../brands-assets/og-founder.jpg', page('Simon 哥', '2010 年開始投資・2025 年起全職・買賣實戰 250 間以上', brand='創辦人 Simon Chao', sub='SIMON HC').replace('simonhc.com/passive-income', 'simonhc.com/brands/founder')))
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 1200, 'height': 630})
        for fn, h in jobs:
            await pg.set_content(h); await pg.wait_for_timeout(60)
            await pg.screenshot(path=str(OUT / fn), type='jpeg', quality=84)
        await b.close()
    print(len(jobs), 'images')
asyncio.run(main())
