// 蘋果的播放器把聲音放在哪裡（在 Mac 上跑）：aac/ 裡每個檔案的「嗒」應該在第 0.25、0.75… 秒，印出早或晚幾毫秒
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), T = fs.mkdtempSync(path.join(os.tmpdir(), 'aac-')), bin = path.join(T, 'avread'), c = spawnSync('swiftc', ['-O', '-suppress-warnings', path.join(here, 'avread.swift'), '-o', bin], { encoding: 'utf8' }); if (c.status) { console.log('編譯失敗', c.stderr.slice(0, 600)); process.exit(); }
for (const f of ['ff', 'old', 'elst', 'new']) {
  const w = path.join(T, f + '.pcm'), r = spawnSync(bin, [path.join(here, 'aac', f + '.mp4'), w, '48000'], { encoding: 'utf8', timeout: 60e3 }), b = fs.existsSync(w) ? fs.readFileSync(w) : Buffer.alloc(0), a = new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.length >> 1 << 1))), at = []; let m = 0; for (const x of a) m = Math.max(m, Math.abs(x)); for (let i = 0; i < a.length; i++) if (Math.abs(a[i]) > m / 2) { at.push(i / 48); i += 9600; }
  console.log(`蘋果播放器讀 ${f}.mp4：`, at.map((x, i) => (x - 250 - i * 500).toFixed(1)).join(' '), `毫秒（${at.length} 聲）｜`, (r.stdout + r.stderr).trim().split('\n').join('｜').slice(0, 330));
}
