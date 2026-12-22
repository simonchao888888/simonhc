// 壓縮自製模型（焊接、簡化、量化）與轉換 Khronos 模型
import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {weld,simplify,quantize,prune,dedup,flatten,join,textureCompress,normals} from '@gltf-transform/functions';import {MeshoptSimplifier} from 'meshoptimizer';import sharp from 'sharp';import fs from 'fs';
const [,,raw,out,kh]=process.argv;await MeshoptSimplifier.ready;const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);
await Promise.all(fs.readdirSync(raw).map(async f=>{const d=await io.read(raw+'/'+f);const heavy=/sofa|bed|armchair/.test(f);await d.transform(weld(),...(heavy?[simplify({simplifier:MeshoptSimplifier,ratio:.45,error:.0006})]:[]),quantize({pattern:/^(POSITION|NORMAL)$/}),prune({keepAttributes:true}));await io.write(out+'/'+f,d);}));
