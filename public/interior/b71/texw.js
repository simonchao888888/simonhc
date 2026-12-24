import { compute } from './tex.js';
onmessage = (e) => { const { id, N } = e.data, r = compute(id, N); postMessage({ id, N, C: r.C, D: r.D, O: r.O }, [r.C.buffer, r.D.buffer, r.O.buffer]); };
postMessage({ hello: 1 });
