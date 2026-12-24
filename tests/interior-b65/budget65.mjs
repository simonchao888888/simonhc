globalThis.document = { createElement: () => ({ getContext: () => ({}) }) };
import {stage65} from "../../public/interior/b71/decision.js";import {totals} from "../../public/interior/b71/budget.js";
import assert from 'node:assert/strict';
import {HOUSES} from '../../public/interior/b71/houses.js';
import {buildHouse,scheme} from '../../public/interior/b71/plan.js';
import {freshBudget} from '../../public/interior/b71/budget.js';
import {PURPOSE,invest} from '../../public/interior/b71/purpose.js';
import {sync,split,input,phase,preview} from '../../public/interior/b71/decision.js';
for(const h of HOUSES){
 const plan=buildHouse(h.id),p={budget:freshBudget()},offers={};
 for(const [k,q] of Object.entries(PURPOSE)){
  offers[k]=preview(p,plan,k,scheme(plan,q.style,q.scheme));
  const t=offers[k].t;
  assert(t.total>0);const v=split(t);
  assert.equal((v.reno+v.furn).toFixed(1),t.total.toFixed(1));
  for(const cap of [0,80,200]){
   const a=phase(t,cap,10);assert(a.total>=t.need*1.1-1e-6 && a.total<=t.total+1e-6);
   const stage=stage65(offers[k],cap);assert(Math.abs(totals(stage,plan,offers[k].items).total-a.total)<1e-6);assert.equal(preview({budget:stage},plan,k,offers[k].items).t.total,t.total);
   assert(a.later.every(n=>t.cuts.some(r=>r.name===n)));
  }
 }
 for(const a of Object.values(offers))for(const [k,b] of Object.entries(offers)){
  const x=preview({budget:a.budget},plan,k,b.items);
  assert.equal(x.t.total,b.t.total);
  const m={link65:true};sync(m,a.t);sync(m,x.t);assert.deepEqual(m.invest,split(b.t));
  input(m,'reno',77);sync(m,a.t);assert.equal(m.invest.reno,77);
  sync(m,a.t,true);assert.deepEqual(m.invest,split(a.t));
 }
 const old={invest:{reno:80,furn:5},link65:true};sync(old,offers.flip.t);assert.equal(old.invest.reno,80);
 console.log(h.id,...['rent','flip','live'].map(k=>offers[k].t.total.toFixed(1)))
}
assert.equal(invest({buy:1},20).total,null);
const v={buy:1000,fee:20,reno:80,furn:10,other:0,hold:12,months:6,sell:1300,sfee:5,vac:101,rent:3};
assert.equal(invest(v,20).gain,119);assert.equal(invest(v,20).net,null);
console.log('PASS 10 layouts / 50 estimates / 250 switches / 150 caps / manual, legacy & investment checks')
