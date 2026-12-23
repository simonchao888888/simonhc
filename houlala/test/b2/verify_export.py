#!/usr/bin/env python3
"""B2 驗收 A04／A05／A06：用 ffprobe／ffmpeg 檢查匯出的影片是否真的剪對、音畫同步。
測試素材 t30.mp4：每一秒亮度不同（20+秒數×7），每秒開頭 2 格白閃＋50ms 嗶聲。
用法：verify_export.py 輸出檔 '刪除區間JSON' [原始素材]，例如 '[[5,10],[20,23]]'"""
import json, subprocess, sys
f = sys.argv[1]; cuts = json.loads(sys.argv[2]) if len(sys.argv) > 2 else []
src = sys.argv[3] if len(sys.argv) > 3 else __import__('os').path.join(__import__('os').path.dirname(__file__), 'fixtures', 't30.mp4')
def run(a): return subprocess.run(a, capture_output=True, text=True).stdout
info = json.loads(run(['ffprobe', '-v', 'error', '-show_format', '-show_streams', '-of', 'json', f]))
vs = [s for s in info['streams'] if s['codec_type'] == 'video'][0]; aus = [s for s in info['streams'] if s['codec_type'] == 'audio']
dur = float(info['format']['duration']); fmt = info['format']['format_name']
src_len = 30 - sum(b - a for a, b in cuts)
res = {'container': fmt, 'video': f"{vs['codec_name']} {vs['width']}x{vs['height']}", 'audio': aus[0]['codec_name'] if aus else None, 'duration': round(dur, 3), 'expected': src_len}
ok = 'mp4' in fmt and vs['codec_name'] == 'h264' and bool(aus) and abs(dur - src_len) <= 0.25
# 畫面對應：輸出時間 → 應該是原片第幾秒
def src_of(t):
    s = t
    for a, b in sorted(cuts):
        if s >= a: s += b - a
    return s
W, H = 16, 16
def lumas(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-vf', f'scale={W}:{H},format=gray', '-f', 'rawvideo', '-'], capture_output=True).stdout
    return [raw[i * W * H + (H // 2) * W + W // 2] for i in range(len(raw) // (W * H))]
fps = eval(vs['r_frame_rate']); luma = lumas(f); n = len(luma)
# 參考值：原始素材每一秒（避開白閃）的亮度
sl = lumas(src); ref = {}
for k, v in enumerate(sl):
    if k % 30 >= 4: ref.setdefault(k // 30, []).append(v)
ref = {k: sorted(v)[len(v) // 2] for k, v in ref.items()}
bad = []
for k in range(n):
    t = (k + .5) / fps; s = src_of(t); frac = s - int(s)
    if frac < 0.12 or frac > 0.92 or int(s) not in ref: continue  # 避開白閃與邊界
    if abs(luma[k] - ref[int(s)]) > 3: bad.append((round(t, 2), round(s, 2), luma[k], ref[int(s)]))
res['frame_check'] = f'{n} 格，對錯 {len(bad)} 格'
ok = ok and len(bad) <= n * 0.02
# 音畫同步：白閃出現時間 vs 嗶聲開始時間
flashes = [k / fps for k in range(1, n) if luma[k] > 200 and luma[k - 1] <= 200]
pcm = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', '8000', '-f', 's16le', '-'], capture_output=True).stdout
import struct; a = struct.unpack(f'<{len(pcm)//2}h', pcm); win = 40  # 5ms
en = [sum(abs(x) for x in a[i:i + win]) / win for i in range(0, len(a) - win, win)]
beeps = [i * win / 8000 for i in range(1, len(en)) if en[i] > 2000 and en[i - 1] <= 2000]
offs = []
for fl in flashes:
    near = min(beeps, key=lambda b: abs(b - fl)) if beeps else None
    if near is not None and abs(near - fl) < .5: offs.append(round((near - fl) * 1000))
res['av_sync_ms'] = {'n': len(offs), 'max_abs': max(map(abs, offs)) if offs else None, 'samples': offs[:8]}
ok = ok and offs and max(map(abs, offs)) <= 100
res['PASS'] = bool(ok)
if bad: res['bad_frames'] = bad[:6]
print(json.dumps(res, ensure_ascii=False, indent=1))
sys.exit(0 if ok else 1)
