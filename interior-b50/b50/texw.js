import { compute } from './tex.js';
onmessage = (e) => { const { id, N } = e.data, r = compute(id, N); postMessage({ id, N, C: r.C, D: r.D }, [r.C.buffer, r.D.buffer]); };
postMessage({ hello: 1 });
