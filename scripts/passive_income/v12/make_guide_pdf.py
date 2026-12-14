"""產生《Simon 被動收入資產研究手冊》PDF：列印建置後的 /passive-income/guide/full/ 頁面。
用法：先 npm run build，並在 dist 啟動 http.server 8811；再執行
  python3 scripts/passive_income/v12/make_guide_pdf.py [http://localhost:8811]
輸出：public/pi-guide/simon-passive-income-guide.pdf（同時複製到建置目錄 dist）。內容全部來自研究資料庫，不另外手寫數字。
"""
import asyncio, pathlib, shutil, sys
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parents[3]
BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8811'
OUT = ROOT / 'public/pi-guide/simon-passive-income-guide.pdf'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page()
        await pg.goto(BASE + '/passive-income/guide/full/', wait_until='networkidle')
        await pg.emulate_media(media='print')
        OUT.parent.mkdir(parents=True, exist_ok=True)
        await pg.pdf(path=str(OUT), format='A4', print_background=True, margin=dict(top='16mm', bottom='16mm', left='14mm', right='14mm'),
                     display_header_footer=True, header_template='<div></div>',
                     footer_template='<div style="font-size:8px;width:100%;text-align:center;color:#6b7785">Simon 被動收入資產研究手冊・研究初稿・非投資建議・第 <span class="pageNumber"></span> / <span class="totalPages"></span> 頁</div>')
        await b.close()
    for d in (pathlib.Path('/home/claude/build/dist/pi-guide'),):
        if d.parent.exists(): d.mkdir(exist_ok=True); shutil.copy(OUT, d / OUT.name)
    print(OUT, OUT.stat().st_size // 1024, 'KB')
asyncio.run(main())
