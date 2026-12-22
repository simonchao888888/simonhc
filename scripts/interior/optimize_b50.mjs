// B5.0：焊接、簡化、量化後以 gzip 儲存（瀏覽器用 DecompressionStream 解壓），下載量約為原本的三分之一
import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {weld,simplify,quantize,prune,reorder} from '@gltf-transform/functions';import {MeshoptSimplifier,MeshoptEncoder} from 'meshoptimizer';import fs from 'fs';import zlib from 'zlib';
const [,,raw,out]=process.argv;await MeshoptSimplifier.ready;await MeshoptEncoder.ready;const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);
await Promise.all(fs.readdirSync(raw).map(async f=>{const d=await io.read(raw+'/'+f),has=d.getRoot().listTextures().length;const tri=d.getRoot().listMeshes().flatMap(m=>m.listPrimitives()).reduce((s,p)=>s+(p.getIndices()?.getCount()||0)/3,0),ratio=tri>60000?.2:tri>24000?.35:tri>14000?.6:1;
if(!has)await d.transform(weld(),...(ratio<1?[simplify({simplifier:MeshoptSimplifier,ratio,error:.0012})]:[]),quantize({pattern:/^(POSITION|NORMAL)$/}),reorder({encoder:MeshoptEncoder}),prune({keepAttributes:true}));
fs.writeFileSync(out+'/'+f.replace('.glb','.bin'),zlib.gzipSync(Buffer.from(await io.writeBinary(d)),{level:9}));}));
