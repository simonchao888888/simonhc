// B6.0：焊接 → 保留法線與頂點 AO 的簡化 → 量化 → gzip（瀏覽器用 DecompressionStream 解壓）
// 用法：node optimize_b60.mjs <raw 資料夾> <輸出資料夾> [模型…]（需在裝有 @gltf-transform/* 與 meshoptimizer 的資料夾執行）
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { weld, quantize, prune, reorder } from '@gltf-transform/functions'; import { MeshoptSimplifier, MeshoptEncoder } from 'meshoptimizer'; import fs from 'fs'; import zlib from 'zlib';
const [, , raw, out, ...only] = process.argv; await MeshoptSimplifier.ready; await MeshoptEncoder.ready; MeshoptSimplifier.useExperimentalFeatures = true; const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const CLOTH = new Set(['fabric', 'fabric2', 'fabric3', 'accentfab', 'throw', 'duvet', 'linen', 'leather', 'plaid', 'cord', 'rug', 'sheer', 'curtain']);
for (const f of fs.readdirSync(raw).filter((f) => f.endsWith('.glb') && (!only.length || only.includes(f.slice(0, -4))))) {
  const id = f.slice(0, -4), d = await io.read(`${raw}/${f}`), prims = d.getRoot().listMeshes().flatMap((m) => m.listPrimitives()); let t0 = 0, t1 = 0;
  for (const p of prims) {
    const uv = p.getAttribute('TEXCOORD_0'), col = p.getAttribute('COLOR_0'), nor = p.getAttribute('NORMAL'), slot = p.getMaterial()?.getName() || '';
    if (uv && !slot.startsWith('own_')) uv.setArray(Float32Array.from(uv.getArray(), (v) => Math.round(v * 2048) / 2048));
    if (nor) nor.setArray(Float32Array.from(nor.getArray(), (v) => Math.round(v * 127) / 127));
    if (col) { const a = col.getArray(), n = col.getElementSize(), s = col.getNormalized() ? 1 / (a instanceof Uint8Array ? 255 : 65535) : 1, u = new Uint8Array(col.getCount() * 3); for (let i = 0; i < col.getCount(); i++) u[i * 3] = u[i * 3 + 1] = u[i * 3 + 2] = Math.round(Math.min(1, a[i * n] * s) * 51) * 5; col.setType('VEC3').setNormalized(true).setArray(u); }
  }
  await d.transform(weld());
  const total = prims.reduce((s, p) => s + p.getIndices().getCount() / 3, 0), press = Math.max(1, total / 90000);
  for (const p of prims) {
    const pos = p.getAttribute('POSITION').getArray(), nor = p.getAttribute('NORMAL')?.getArray(), col = p.getAttribute('COLOR_0')?.getArray(), I = Uint32Array.from(p.getIndices().getArray()), slot = p.getMaterial()?.getName() || '', n = pos.length / 3; t0 += I.length / 3; if (slot.startsWith('own_') || I.length < 120) { t1 += I.length / 3; continue; }
    let ext = 0; for (let k = 0; k < 3; k++) { let a = 1e9, b = -1e9; for (let i = k; i < pos.length; i += 3) { a = Math.min(a, pos[i]); b = Math.max(b, pos[i]); } ext = Math.max(ext, b - a); }
    const S = 4, at = new Float32Array(n * S); for (let i = 0; i < n; i++) { at[i * S] = nor ? nor[i * 3] : 0; at[i * S + 1] = nor ? nor[i * 3 + 1] : 0; at[i * S + 2] = nor ? nor[i * 3 + 2] : 0; at[i * S + 3] = col ? col[i * 3] / 255 : 1; }
    const soft = CLOTH.has(slot), mm = Math.min(ext * (soft ? .0012 : .0007), soft ? .0016 * Math.min(2.2, Math.sqrt(press)) : .0006), wn = (soft ? .007 : .012) / ext, wc = (soft ? .02 : .025) / ext;
    const [r] = MeshoptSimplifier.simplifyWithAttributes(I, Float32Array.from(pos), 3, at, S, [wn, wn, wn, wc], null, 3 * Math.floor(I.length / 3 * (soft ? .12 : .06)), mm / ext, slot === 'leaf' ? ['LockBorder'] : []);
    p.getIndices().setArray(r); t1 += r.length / 3;
  }
  await d.transform(prune({ keepAttributes: true }), weld(), quantize({ pattern: /^(POSITION|NORMAL)$/, quantizePosition: 14 }), reorder({ encoder: MeshoptEncoder }), prune({ keepAttributes: true }));
  const z = zlib.gzipSync(Buffer.from(await io.writeBinary(d)), { level: 9 }); fs.writeFileSync(`${out}/${id}.bin`, z); console.log(id, t0, '→', t1, (z.length / 1024).toFixed(0) + 'K');
}
