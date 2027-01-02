import {PURPOSE,purposeBudget} from './purpose.js';
import {totals,ITEMS,rg,rgN,scope} from './budget.js';
import {COND} from './prices.js';
import {cleanSite} from './site65.js';
import {risk,riskHTML,riskName,capFrom} from './risk.js';
const keys=['reno','furn'];
const round=x=>Math.round((x+1e-9)*10)/10;
export function split(t){
 const furn=round(t.rows.filter(r=>r.on&&['furn','app'].includes(r.k)).reduce((a,r)=>a+r.sum,0));
 return {reno:round(round(t.total)-furn),furn};
}
export function sync(p,t,force=false){
 const src=split(t), v=p.invest??={}, m=p.manual65??=Object.fromEntries(keys.map(k=>[k,v[k]!=null]));
 if(force)p.link65=true;
 for(const k of keys){
   if(force)m[k]=false;
   if(p.link65&&!m[k])v[k]=src[k];
 }
}
export function input(p,k,value){
 const v=p.invest??={};
 if(keys.includes(k)){p.manual65??=Object.fromEntries(keys.map(x=>[x,v[x]!=null]));p.manual65[k]=true}
 if(value==='')delete v[k];else v[k]=Math.max(0,+value||0);
}
export function preview(p,plan,k,items){
 const budget=purposeBudget(p.budget,k);
 const t=totals(budget,plan,items);
 for(const r of t.rows)r.pinned=!!budget.over[r.k]?.manual65;
 return {budget,items,t,plan};
}
// Keep unit prices fixed. Only postpone discretionary finishes.
export function phase(t,cap,reserve){
 let sub=t.sub;const later=[];
 const missing=t.rows.filter(r=>r.need&&(!r.on||r.blank||(!r.sum&&r.qty>0))).map(r=>r.name),off=t.rows.filter(r=>r.need&&!r.on).map(r=>r.name);
 const total=()=>sub*(1+reserve/100);
 for(const k of ['wood','curtain','ceil','cab']){
   if(total()<=cap+1e-8)break;
   const r=t.cuts.find(r=>r.k===k);
   if(r&&!r.pinned){sub-=r.sum;later.push(r.name)}
 }
 return {later,total:total(),gap:total()-cap,missing,off};
}
/** 首期方案：用同一套總額計算，才有低標、中間值與高標 */
export const stage=(offer,cap)=>totals(stage65(offer,cap),offer.plan,offer.items);
export function compare(p,offers,pic=()=>'',look=()=>''){
 const cap=p.budget.limit,rs=p.budget.reserve;
 return ['rent','flip','live'].map(k=>{
  const q=PURPOSE[k],t=offers[k].t,d=phase(t,cap,rs);
  const s=d.later.length?stage(offers[k],cap):t;
  return `<article class="choice65 ${p.purpose===k?'chosen':''}"><div class="ph65" data-shot="${k}">${pic(k)}</div><div><b>${q.name}</b><strong>${rgN(t)} <small>萬</small></strong>
  <p>${look(k)}</p>
  <p>屋況：${COND[t.cond]?.name||'舊版單價'}${offers[k].budget.cond0?'（這個用途改用此屋況計算）':''}</p>
  <p>必要項 ${t.need.toFixed(1)} ＋ 選配 ${(t.sub-t.need).toFixed(1)} ＋ 預備金 ${t.res.toFixed(1)}</p>
  ${riskHTML(risk(t,cap),{small:1})}
  <p>${d.missing.length?'待核對 '+d.missing.join('、'):d.later.length?'建議延後 '+d.later.join('、'):'按完整方案估算'}</p>
  <details class="sc65"><summary>看包含哪些工項 ▾</summary><p><b>含</b> ${scope(t).on.join('、')}</p></details><p class="no65"><b>不含</b> ${scope(t).off.join('、')}</p>
  ${d.later.length?`<div class="gap65"><b>延後後的首期 ${rgN(s)} 萬</b>${riskHTML(risk(s,cap),{small:1})}</div>`:''}
  <button class="edge" data-a="purpose:${k}">套用完整方案</button>${d.later.length&&!d.off.length?`<button class="edge" data-a="purpose:${k}:part">套用首期預算 · ${rg(s)}</button>`:''}</div></article>`
 }).join('');
}
export function panel(p,offers,pic,look){
 return `<section class="panel65"><div class="head65"><div><small>SIMON HC　/　概念試算，非報價</small><h2>這筆預算，可以改到哪裡？</h2></div><label>預算上限　<input type="number" min="0" step="0.1" data-c="cap65" value="${Number(p.budget.limit)}"> 萬<small id="cap65n">${capFrom(p.budget)}</small></label></div>
 <div id="list65" aria-live="polite">${compare(p,offers,pic,look)}</div>
 <p class="note">三張圖是你這一戶套用各方案後，由 3D 引擎算出的實際畫面，同一個鏡頭、光線與曝光。金額含 ${Number(p.budget.reserve)}% 預備金，低標、中間值與高標用同一份工項。超支依序延後木作造型、窗簾、天花板、系統櫃，仍須現場確認。首期僅調整預算，3D 保留完整配置。金額分項四捨五入。套用會更新配置及工項，保留鎖定家具、自填數量與單價。</p></section>`
}
export function origin(p,t){
 const m=keys.filter(k=>p.manual65?.[k]).map(k=>k==='reno'?'裝修工程':'家具家電');
 const prev=p.delta65;
 return `${t.blank.length?'<span class="warn65">'+t.blank.join('、')+' 還沒有單價，沒有計入總額。</span><br>':''}${t.later.length?'延後項目：'+t.later.join('、')+'<br>':''}<b>${PURPOSE[p.purpose]?.name||'目前設計'} · ${p.budget.phase65?'首期':'目前'}預算${rg(t)}</b>，帶入中間值 ${t.total.toFixed(1)} 萬，風險：${riskName(risk(t,p.budget.limit))}　${Number.isFinite(prev)?'上次切換 '+(prev>0?'+':'')+prev.toFixed(1)+' 萬':''}<br>${p.link65?'未自填欄位自動同步':'可按下方按鈕帶入預算'}${m.length?'　保留自填或舊版欄位「'+m.join('、')+'」，試算可能不同。重新帶入可恢復同步。':''}`
}

export function stage65(offer,cap){
 const b=structuredClone(offer.budget),d=phase(offer.t,cap,b.reserve);
 b.limit=cap;
 for(const r of offer.t.rows)if(d.later.includes(r.name))
   b.over[r.k]={...b.over[r.k],on:false,defer65:true};
 b.phase65=true;
 return b;
}

/** B6.0 以前的專案沒有記錄「工項勾選是誰改的」。和使用目的預設不同的，一定是使用者改的，保留；相同的無法分辨，列出來讓使用者決定。 */
export function adopt65(p){
 const b=p.budget;if(!b||b.v65)return [];
 const q=PURPOSE[p.purpose],same=[];
 b.over=Object.fromEntries(Object.entries(b.over).map(([k,o])=>{
  if(o.on===undefined||o.manual65)return [k,o];
  const preset=q?(q.on.includes(k)?true:q.off.includes(k)?false:null):null;
  if(preset===o.on){same.push(k);return [k,o]}
  return [k,{...o,manual65:true}];
 }));
 b.v65=1;if(same.length)b.ask65=same;
 return same;
}
/** 復原時：工項勾選與方案回到過去，使用者填的單價、數量、上限、預備金與屋況留下。 */
export function restore65(now,then){
 const over=structuredClone(then.over);
 for(const k of new Set([...Object.keys(now.over),...Object.keys(over)])){
  const a={...over[k]};for(const f of ['qty','price','date']){delete a[f];if(now.over[k]?.[f]!==undefined)a[f]=now.over[k][f]}
  if(now.over[k]?.manual65){a.on=now.over[k].on;a.manual65=true;delete a.defer65}
  if(Object.keys(a).length)over[k]=a;else delete over[k];
 }
 const cd=!!now.cond0===!!then.cond0?{cond:now.cond,cond0:now.cond0}:then.cond0?(now.cond===then.cond0?{cond:then.cond,cond0:then.cond0}:{cond:now.cond,cond0:undefined}):{cond:now.cond0,cond0:undefined}; // 復原或重做用途時，屋況跟著回來
 return {...then,...cd,limAuto:now.limAuto,over,limit:now.limit,reserve:now.reserve,site:now.site,ask65:now.ask65,v65:now.v65};
}

/** 匯入檔不可信：預算只留數字、布林與已知工項 */
export function cleanBudget(b){
 const num=(v,lo,hi,d)=>Number.isFinite(+v)&&v!==null&&v!==''?Math.min(hi,Math.max(lo,+v)):d,over={};
 for(const [k,o] of Object.entries(b.over||{})){
  if(!o||typeof o!=='object'||!(ITEMS.some(r=>r[0]===k)||/^x_[a-z]{2,8}$/.test(k)))continue;const q={};
  for(const f of ['qty','price']){const v=num(o[f],0,1e7);if(v!==undefined)q[f]=v}
  for(const f of ['on','manual65','defer65'])if(typeof o[f]==='boolean')q[f]=o[f];
  if(/^\d{4}-\d\d-\d\d$/.test(o.date))q.date=o.date;
  over[k]=q;
 }
 return {v:6,cond:['new','used','old'].includes(b.cond)?b.cond:null,limAuto:b.limAuto===true,level:Math.round(num(b.level,0,3,1)),reserve:num(b.reserve,0,50,10),limit:num(b.limit,0,1e6,120),over,...(b.cond0==='new'?{cond0:'new'}:{}),...(b.v65?{v65:1}:{}),...(b.phase65?{phase65:true}:{}),...(Array.isArray(b.ask65)?{ask65:b.ask65.filter(k=>over[k])}:{}),site:cleanSite(b.site)};
}
