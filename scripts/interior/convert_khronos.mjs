// Khronos glTF-Sample-Assets → 本站模型：只留網格、材質槽改名、置中落地、重算公尺 UV。來源與授權見 docs/interior-v31/ASSETS.md
import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {weld,unweld,quantize,prune,simplify,flatten,textureCompress,clearNodeTransform} from '@gltf-transform/functions';import {MeshoptSimplifier} from 'meshoptimizer';import sharp from 'sharp';
const [,,src,out]=process.argv;await MeshoptSimplifier.ready;const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);
const JOB=[['GlamVelvetSofa','kh_glam_sofa',{legs:'metal',feet:'brass',fabric:'fabric'},1.16,.8],['SheenChair','kh_chair',{fabric:'fabric',wood:'wood',metal:'metal'},.92,.55],['DiffuseTransmissionPlant','kh_plant',null,1,.6]];
for(const [m,name,map,scale,ratio] of JOB){
  const d=await io.read(`${src}/${m}/glTF-Binary/${m}.glb`),r=d.getRoot();
  for(const a of r.listAnimations())a.dispose();for(const n of r.listNodes())if(/firefly|path|chase|light|label/i.test(n.getName()))n.dispose();
  for(const n of r.listNodes()){n.setExtension('KHR_lights_punctual',null);}
  await d.transform(flatten());let lo=[9,9,9],hi=[-9,-9,-9];
  for(const n of r.listNodes()){const me=n.getMesh();if(!me)continue;clearNodeTransform(n);for(const p of me.listPrimitives()){const a=p.getAttribute('POSITION'),v=[];for(let i=0;i<a.getCount();i++){a.getElement(i,v);for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],v[k]);hi[k]=Math.max(hi[k],v[k]);}}}}
  const cx=(lo[0]+hi[0])/2,cz=(lo[2]+hi[2])/2;
  if(map)await d.transform(unweld());
  for(const n of r.listNodes()){const me=n.getMesh();if(!me)continue;const key=map&&Object.keys(map).find(k=>n.getName().includes(k));
    for(const p of me.listPrimitives()){const a=p.getAttribute('POSITION'),v=[];for(let i=0;i<a.getCount();i++){a.getElement(i,v);a.setElement(i,[(v[0]-cx)*scale,(v[1]-lo[1])*scale,(v[2]-cz)*scale]);}
      for(const e of p.listExtensions())p.setExtension(e.extensionName,null);
      if(map){const uv=p.getAttribute('TEXCOORD_0'),N=p.getAttribute('NORMAL');const A=[],B=[],C=[],q=[];for(let i=0;i<a.getCount();i+=3){a.getElement(i,A);a.getElement(i+1,B);a.getElement(i+2,C);const u=B.map((x,k)=>x-A[k]),w=C.map((x,k)=>x-A[k]),nn=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]].map(Math.abs),ax=nn.indexOf(Math.max(...nn)),rest=[0,1,2].filter(k=>k!==ax);[A,B,C].forEach((z,j)=>uv.setElement(i+j,[z[rest[0]],z[rest[1]]]));}
        for(const s of p.listSemantics())if(!['POSITION','NORMAL','TEXCOORD_0'].includes(s))p.setAttribute(s,null);p.setMaterial(d.createMaterial(map[key]));}}}
  for(const mt of r.listMaterials()){for(const e of mt.listExtensions())mt.setExtension(e.extensionName,null);if(!map)mt.setName('own_'+mt.getName());}
  for(const e of r.listExtensionsUsed())if(!/webp|texture_transform/.test(e.extensionName))e.dispose();
  await d.transform(prune({keepAttributes:true}),weld(),simplify({simplifier:MeshoptSimplifier,ratio,error:.001}),quantize({pattern:/^(POSITION|NORMAL)$/}),...(map?[]:[textureCompress({encoder:sharp,targetFormat:'webp',resize:[512,512]})]),prune({keepAttributes:true}));
  await io.write(`${out}/${name}.glb`,d);console.log(name,[0,1,2].map(k=>((hi[k]-lo[k])*scale).toFixed(2)));
}
