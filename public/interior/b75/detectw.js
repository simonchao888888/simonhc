// 平面圖辨識 Worker：只做不碰 DOM 的前處理；圖片不離開瀏覽器
import { prepare } from './detect.js';
onmessage = (e) => { const { id, raw } = e.data; try { const base = prepare(raw); postMessage({ id, base }, [...new Set([base.D.buffer, base.img.buffer, base.line.buffer])]); } catch (x) { postMessage({ id, err: x.message }); } };
