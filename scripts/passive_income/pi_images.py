"""被動收入研究所 V5 圖片管線（在 GitHub Actions 執行；本機沙盒連不到圖庫）。

模式：
  discover：依 image_queries.json 到 Wikimedia Commons（與 Openverse 的 StockSnap／Flickr／Rawpixel）
            搜尋開放授權候選圖，下載縮圖，產生 docs/passive-income/image-candidates/sheet-*.jpg 總表
            與 scripts/passive_income/image_candidates.json（候選編號、作者、授權、原始網址）。
  fetch：依 image_picks.json（人工挑選結果）下載大圖，轉成 WebP 多尺寸（640／1280／1920），
         寫入 public/pi-img/ 與 src/data/passive_income/image_manifest.json（來源、作者、授權、替代文字、主色）。

只接受可商用、可改作的授權：CC0、公眾領域（PD／PDM）、CC BY、CC BY-SA。其他一律略過。
"""
import hashlib, html, io, json, re, sys, time, urllib.parse, urllib.request
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parents[2]
Q = ROOT / 'scripts/passive_income/image_queries.json'
CAND = ROOT / 'scripts/passive_income/image_candidates.json'
PICKS = ROOT / 'scripts/passive_income/image_picks.json'
SHEETS = ROOT / 'docs/passive-income/image-candidates'
OUT = ROOT / 'public/pi-img'
MAN = ROOT / 'src/data/passive_income/image_manifest.json'
UA = {'User-Agent': 'simonhc.com passive-income image pipeline (https://simonhc.com/passive-income/; simon.chao888@gmail.com)'}
COMMONS = 'https://commons.wikimedia.org/w/api.php'
OPENVERSE = 'https://api.openverse.org/v1/images/'
OK_LICENSE = re.compile(r'^(CC0|Public domain|PD|PDM|CC BY(-SA)? ?[0-9.]*|BY(-SA)?|cc0|pdm|by(-sa)?)\b', re.I)
WIDTHS = [640, 960, 1280, 1920]


def get(url, tries=4, timeout=60):
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout) as r:
                return r.read()
        except Exception as e:  # noqa: BLE001
            if i == tries - 1:
                raise
            wait = 20 * (i + 1) if '429' in str(e) else 2 + i * 3  # 429 流量限制：退避久一點
            time.sleep(wait)
            print('  retry', url[:90], e, file=sys.stderr)


def jget(url, params):
    return json.loads(get(url + '?' + urllib.parse.urlencode(params)))


def strip(s):
    return html.unescape(re.sub(r'<[^>]+>', '', s or '')).strip()


def commons_search(q, n=10):
    out = []
    for extra in ('incategory:Quality_images', ''):
        r = jget(COMMONS, dict(action='query', list='search', srsearch=f'{q} filetype:bitmap filew:>1500 {extra}'.strip(), srnamespace=6, srlimit=n, format='json'))
        out += [x['title'] for x in r.get('query', {}).get('search', [])]
        time.sleep(0.4)
    return list(dict.fromkeys(out))


def commons_info(titles, width):
    info = {}
    for i in range(0, len(titles), 40):
        r = jget(COMMONS, dict(action='query', titles='|'.join(titles[i:i + 40]), prop='imageinfo', iiprop='url|size|extmetadata|mime', iiurlwidth=width, format='json'))
        for p in r.get('query', {}).get('pages', {}).values():
            ii = (p.get('imageinfo') or [None])[0]
            if not ii or ii.get('mime') not in ('image/jpeg', 'image/png', 'image/webp'):
                continue
            em = ii.get('extmetadata', {})
            lic = strip(em.get('LicenseShortName', {}).get('value'))
            if not OK_LICENSE.match(lic or ''):
                continue
            info[p['title']] = dict(id='commons:' + p['title'], source='wikimedia', title=p['title'][5:], author=strip(em.get('Artist', {}).get('value'))[:120] or '未署名',
                                    license=lic, license_url=em.get('LicenseUrl', {}).get('value', ''), page=ii.get('descriptionurl'),
                                    thumb=ii.get('thumburl') or ii.get('url'), w=ii.get('width'), h=ii.get('height'))
        time.sleep(0.4)
    return info


OV_FAIL = [0]


def openverse(q, n=4):
    if OV_FAIL[0] >= 2:  # Openverse 匿名額度用完時不再重試，避免整批卡住數十分鐘
        return []
    try:
        r = json.loads(get(OPENVERSE + '?' + urllib.parse.urlencode(dict(q=q, license='cc0,pdm,by,by-sa', size='large', aspect_ratio='wide', mature='false', source='stocksnap,flickr,rawpixel', page_size=n)), tries=1))
    except Exception as e:  # noqa: BLE001
        OV_FAIL[0] += 1
        print('  openverse skip', q, e, file=sys.stderr)
        return []
    res = []
    for x in r.get('results', []):
        url = x.get('url') or ''
        thumb = re.sub(r'_[bczk]\.jpg$', '_n.jpg', url) if 'staticflickr' in url else url
        lic = (x.get('license') or '').upper().replace('BY-SA', 'BY-SA')
        res.append(dict(id='ov:' + x['id'], source=x.get('source'), title=x.get('title') or '', author=(x.get('creator') or '未署名')[:120],
                        license=('CC0' if lic == 'CC0' else 'Public domain' if lic == 'PDM' else f"CC {lic} {x.get('license_version') or ''}".strip()),
                        license_url=x.get('license_url', ''), page=x.get('foreign_landing_url'), thumb=thumb, url=url, w=x.get('width'), h=x.get('height')))
    return res


def font(size):
    for p in ('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'):
        if Path(p).exists():
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()


def discover():
    keys = json.loads(Q.read_text())['keys']
    old = json.loads(CAND.read_text()) if CAND.exists() else {}
    cands = dict(old)
    todo = {k: v for k, v in keys.items() if k not in old}  # 只搜尋新增的 key，已挑選過的編號不會變動
    for k, qs in todo.items():
        titles = []
        for q in qs:
            titles += commons_search(q)
        titles = list(dict.fromkeys(titles))[:24]
        info = commons_info(titles, 330)  # Wikimedia 標準縮圖寬度，避免即時轉檔被限流
        lst = [info[t] for t in titles if t in info][:8]
        ov = openverse(qs[0]) + (openverse(qs[1]) if len(qs) > 1 else [])
        time.sleep(3)
        lst += ov[:8 - len(lst)] if len(lst) < 8 else []
        cands[k] = lst[:8]
        print(k, len(cands[k]), flush=True)
    CAND.write_text(json.dumps(cands, ensure_ascii=False, indent=1))
    # 縮圖總表：每個 key 一列，最多 8 張，左上角標示編號
    SHEETS.mkdir(parents=True, exist_ok=True)
    TW, TH, LAB, PER = 200, 125, 22, 10
    f1, f2 = font(16), font(14)
    items = [(k, cands[k]) for k in todo]
    run = len(list(SHEETS.glob('sheet-*.jpg')))
    for s in range(0, len(items), PER):
        chunk = items[s:s + PER]
        sheet = Image.new('RGB', (8 * (TW + 4) + 4, len(chunk) * (TH + LAB + 6)), 'white')
        d = ImageDraw.Draw(sheet)
        for r, (k, lst) in enumerate(chunk):
            y = r * (TH + LAB + 6)
            d.text((4, y + 2), k, fill='black', font=f1)
            for i, c in enumerate(lst):
                x = 4 + i * (TW + 4)
                try:
                    time.sleep(0.8)
                    im = Image.open(io.BytesIO(get(c['thumb'], tries=2, timeout=40))).convert('RGB')
                    im = ImageOps.fit(im, (TW, TH))
                except Exception as e:  # noqa: BLE001
                    im = Image.new('RGB', (TW, TH), '#ddd')
                    print('  thumb fail', k, i, e, file=sys.stderr)
                sheet.paste(im, (x, y + LAB))
                d.rectangle([x, y + LAB, x + 26, y + LAB + 20], fill='black')
                d.text((x + 7, y + LAB + 2), str(i), fill='white', font=f2)
                tag = {'wikimedia': 'W', 'stocksnap': 'S', 'flickr': 'F', 'rawpixel': 'R'}.get(c['source'], '?')
                d.text((x + TW - 16, y + LAB + 2), tag, fill='yellow', font=f2)
        sheet.save(SHEETS / f'sheet-{run + s // PER + 1:02d}.jpg', quality=82)
    print('sheets', (len(items) + PER - 1) // PER)


def big_url(c):
    if c['source'] == 'wikimedia':
        info = commons_info(['File:' + c['title']], 1920)  # 標準尺寸
        v = next(iter(info.values()), None)
        return v['thumb'] if v else None
    url = c.get('url') or c['thumb']
    if c['source'] == 'flickr' and c.get('page'):
        try:  # 嘗試取得 2048px（_k）或 1600px（_h）版本
            page = get(c['page'].rstrip('/') + '/sizes/k/', tries=1).decode('utf8', 'ignore')
            m = re.search(r'https://live\.staticflickr\.com/[^"\']+_[kh]\.jpg', page)
            if m:
                return m.group(0)
        except Exception:  # noqa: BLE001
            pass
    return url


def fetch():
    picks = json.loads(PICKS.read_text())['picks']
    cands = json.loads(CAND.read_text())
    man = json.loads(MAN.read_text()) if MAN.exists() else {}
    OUT.mkdir(parents=True, exist_ok=True)
    for k, p in picks.items():
        c = cands[p['from']][p['i']] if 'from' in p else cands[k][p['i']]
        sig = hashlib.sha1(c['id'].encode()).hexdigest()[:8]
        if man.get(k, {}).get('sig') == sig and all((OUT / f'{k}-{w}.webp').exists() for w in man[k]['widths']):
            man[k].update(alt=p['alt'], pos=p.get('pos', '50% 50%'))
            continue
        url = big_url(c)
        try:
            im = Image.open(io.BytesIO(get(url, timeout=120)))
        except Exception as e:  # noqa: BLE001
            print('  FAIL', k, url, e, file=sys.stderr)
            continue
        im = ImageOps.exif_transpose(im).convert('RGB')
        widths = [w for w in WIDTHS if w <= im.width] or [im.width]
        for old in OUT.glob(f'{k}-*.webp'):
            old.unlink()
        for w in widths:
            h = round(im.height * w / im.width)
            im.resize((w, h), Image.LANCZOS).save(OUT / f'{k}-{w}.webp', 'WEBP', quality=(58 if w in (960, 1280) else 60), method=6)
        avg = im.resize((1, 1), Image.BOX).getpixel((0, 0))
        man[k] = dict(key=k, sig=sig, widths=widths, w=im.width, h=im.height, ratio=round(im.width / im.height, 4), color='#%02x%02x%02x' % avg,
                      alt=p['alt'], pos=p.get('pos', '50% 50%'), source=c['source'], title=c['title'], author=c['author'], license=c['license'],
                      license_url=c['license_url'], page=c['page'], original=url)
        print('ok', k, widths, flush=True)
        time.sleep(0.5)
    MAN.write_text(json.dumps(dict(sorted(man.items())), ensure_ascii=False, indent=1))


if __name__ == '__main__':
    mode = sys.argv[1] if len(sys.argv) > 1 else 'auto'
    if mode in ('discover', 'auto') and (not CAND.exists() or set(json.loads(Q.read_text())['keys']) - set(json.loads(CAND.read_text()))):
        discover()
    if mode in ('fetch', 'auto') and PICKS.exists():
        fetch()
