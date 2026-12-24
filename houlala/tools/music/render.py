"""python3 tools/music/render.py [輸出資料夾] [id…]：把 songs.py 的曲子算成 public/app/music/<id>.m4a（只重算指定的）"""
import sys, os, json, subprocess, time
os.environ.setdefault('OPENBLAS_NUM_THREADS', '1')
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from concurrent.futures import ProcessPoolExecutor
import songs
from engine import *


def one(a):
    id, out = a; bpm, f = songs.S[id]
    try:
        t = time.time(); s = Song(id, bpm, songs.bars_of(bpm)); f(s); x = s.mix(); y = np.concatenate([x, x[:, :int(.05 * SR)]], 1); p = f'{out}/{id}.m4a'
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'aac', '-b:a', '112k', '-movflags', '+faststart', p], input=y.T.astype('<f4').tobytes(), check=True)
        j = np.abs(x[:, 0] - x[:, -1]).max(); sp = np.abs(np.fft.rfft(x.mean(0))) ** 2; fr = np.fft.rfftfreq(x.shape[1], 1 / SR); tot = sp.sum(); band = [float(sp[(fr >= a) & (fr < b)].sum() / tot) for a, b in ((0, 150), (150, 600), (600, 3000), (3000, 9000))]
        return id, dict(sec=round(s.n / SR, 2), kb=os.path.getsize(p) // 1024, seam=round(float(j), 3), band=[round(v, 2) for v in band], stems={k: round(20 * np.log10(v + 1e-9), 1) for k, v in s.stems.items()}, t=round(time.time() - t, 1))
    except Exception as e:
        import traceback; return id, dict(err=traceback.format_exc()[-500:])


if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/app/music'); ids = sys.argv[2:] or list(songs.S); os.makedirs(out, exist_ok=True)
    with ProcessPoolExecutor(4) as ex:
        for id, r in ex.map(one, [(i, out) for i in ids]): print(id, json.dumps(r, ensure_ascii=False), flush=True)
