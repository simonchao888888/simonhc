// 老屋價值再造：快速健檢的題目與規則（唯一來源）。只用固定規則整理「先處理什麼、比較哪些做法」，不打分數、不估價、不判定結構安全或是否合法。
export const QUESTIONS = [
  { id: 'use', t: '房子現在怎麼用？', opts: [['empty', '空著'], ['rented', '出租中'], ['living', '自己住'], ['inherited', '剛繼承或剛買']] },
  { id: 'type', t: '是哪一種房子？', opts: [['apt', '公寓（無電梯）'], ['house', '透天厝'], ['condo', '電梯大樓／華廈'], ['shop', '店面'], ['other', '其他']] },
  { id: 'issues', t: '有沒有這些狀況？', multi: true, alone: ['none', 'unsure'], opts: [['crack', '裂縫變寬，或看得到鋼筋'], ['elec', '常跳電，插座或開關會發燙'], ['leak', '漏水、壁癌'], ['pipe', '水電管線很久沒換'], ['layout', '採光差，格局不好用'], ['none', '沒有明顯問題'], ['unsure', '不清楚']] },
  { id: 'plan', t: '打算做這些工程嗎？', multi: true, alone: ['noplan'], opts: [['bath', '增加浴室或廁所'], ['rooms', '多隔房間，或改成套房'], ['wall', '拆牆、改格局'], ['noplan', '都沒有，或還沒想到']] },
  { id: 'owner', t: '房子登記在誰名下？', opts: [['self', '自己一個人'], ['shared', '跟別人共有'], ['notyet', '還沒辦好繼承登記'], ['family', '家人名下']] },
  { id: 'goal', t: '你比較想怎麼處理？', opts: [['hold', '還沒決定，想先比較'], ['rent', '想出租或提高租金'], ['sell', '出售前評估要不要整修'], ['live', '翻修自住'], ['rebuild', '長期重建評估']] },
];
const Q = Object.fromEntries(QUESTIONS.map((q) => [q.id, q]));
export const label = (q, k) => Q[q].opts.find((o) => o[0] === k)?.[1] || '';
/** 檢查回答是否完整、代碼是否存在；互斥選項（沒有問題、不清楚）不能和其他項目並存 */
export function valid(a) {
  return QUESTIONS.every((q) => { const v = a?.[q.id], ok = (k) => q.opts.some((o) => o[0] === k); return q.multi ? Array.isArray(v) && v.length > 0 && v.every(ok) && !(v.length > 1 && v.some((k) => q.alone.includes(k))) : ok(v); });
}
const COMPARE = {
  rent: [['rent', '你想收租，先看翻新後每年實際多收多少。'], ['hold', '再算一次「只做必要修繕」，當作比較基準。']],
  sell: [['sell', '比較現況賣，和整理後再賣，各剩多少。'], ['rent', '賣不到理想價格時，先出租是另一個選項。']],
  live: [['live', '自己住，看的是安全、好住和預算，不看回收年數。'], ['hold', '不急的話，先做安全和防水，其他分期做。']],
  rebuild: [['rebuild', '重建要看基地、分區和鄰居意願，資格由主管機關認定。'], ['hold', '等待的這幾年，只做安全和防水的必要修繕。']],
  empty: [['rent', '房子空著沒有收入，先看出租一年能收多少。'], ['sell', '也比較現在賣掉，和整理後再賣的差別。']],
  rented: [['hold', '已經有租金，先確認現在的租金離同區行情多遠。'], ['rent', '差距夠大，再算翻新值不值得。']],
  living: [['hold', '住得還可以，就先做必要修繕。'], ['live', '想長住，再規劃水電、廚衛和動線。']],
  inherited: [['sell', '先了解現況能賣多少，家人比較好討論。'], ['rent', '想留著，就比較出租的收入和要花的錢。']],
};
export function evaluate(a) {
  const has = (q, k) => a[q].includes(k), urgent = [], first = [], avoid = [], links = [];
  if (has('issues', 'crack')) urgent.push(['先找技師看結構', '裂縫變寬或露出鋼筋，要請結構技師、土木技師或建築師到場。裝修解決不了結構問題。']);
  if (has('issues', 'elec')) urgent.push(['先檢查用電', '會發燙的插座先不要用，請合格電匠檢查線路和配電盤。']);
  if (a.owner === 'notyet') first.push(['先辦好繼承登記', '還沒登記以前不能賣。期限是繼承開始起 6 個月內，超過可能會罰款。']);
  if (a.owner === 'shared') first.push(['先跟共有人談好', '誰出錢、租金怎麼分、要不要賣，先用書面寫下來。']);
  if (a.owner === 'family') first.push(['先取得屋主同意', '工程、出租和出售都要由登記的屋主簽約，討論時請他一起。']);
  if (has('issues', 'leak')) first.push(['先找到漏水來源', '只刷油漆，壁癌通常會再回來。找到水從哪裡來，再修表面。']);
  if (has('issues', 'pipe')) first.push(['水電排在裝潢前面', '管線要趁鋪地板、貼磁磚之前換，不然會付兩次錢。']);
  const add = has('plan', 'bath') || has('plan', 'rooms');
  if (a.type === 'condo') first.push(['先確認裝修許可', '六層以上的集合住宅，天花板、隔間這類裝修，通常要先申請許可。']);
  else if (add && a.type === 'apt') first.push(['先確認裝修許可', '集合住宅增設浴室、廁所，或多隔兩間以上房間，要先申請許可。老公寓也一樣。']);
  else if (add || has('plan', 'wall')) first.push(['先確認裝修許可', '要不要申請會因房子和工程而不同，動工前先問縣市政府的建築管理單位。']);
  if (has('plan', 'wall')) first.push(['拆牆前先查圖', '先確認不是承重牆。看不出來時，請建築師或技師判斷。']);
  if (has('issues', 'unsure')) first.push(['先把屋況看清楚', '下雨後看一次窗邊、頂樓和浴室外牆，再看水壓和配電盤。']);
  if (urgent.length || has('issues', 'leak')) avoid.push('先不要做天花板、油漆和系統櫃。問題沒處理好，之後要拆掉重做。');
  if (add) avoid.push('還沒確認許可以前，先不要付隔間的訂金。');
  if (a.owner === 'notyet' || a.owner === 'shared') avoid.push('家人還沒談好以前，先不要簽工程或買賣合約。');
  if (a.goal === 'rebuild') avoid.push('確定要重建以前，先不要投入大筆裝潢。');
  if (!avoid.length) avoid.push('先不要只看一家報價就簽約。拿同樣的工項，比兩三家再決定。');
  if (['rent', 'sell', 'hold'].includes(a.goal)) links.push(['calc', '用數字比較出租和出售']);
  if (a.goal === 'rebuild') links.push(['old-house', '到老屋再生研究所看重建條件']);
  if (['notyet', 'shared'].includes(a.owner) || a.use === 'inherited') links.push(['inherited-house', '繼承的房子，先做哪些事']);
  if (first.some((x) => x[0] === '先確認裝修許可')) links.push(['renovation-permit', '裝修要不要申請許可']);
  if (has('issues', 'leak') || has('issues', 'pipe') || a.goal === 'live') links.push(['repair-order', '照這個順序花錢']);
  if (a.goal === 'rent') links.push(['rental-ready', '出租前先想清楚的事']);
  links.push(['checklist', '動工前檢查表']);
  const title = urgent.length ? '先處理安全問題' : ['notyet', 'shared', 'family'].includes(a.owner) ? '先把產權和家人談好' : has('issues', 'leak') ? '先處理漏水，再談裝修' : first.length ? '動工前，先確認這幾件事' : '可以開始比較做法了';
  return { title, urgent, first, compare: COMPARE[a.goal === 'hold' ? a.use : a.goal], avoid, links: links.slice(0, 5) };
}
/** 帶去諮詢表單的內容：只有選項文字，沒有金額，也沒有個人資料 */
export function toLead(a) {
  const pick = (q) => a[q].filter((k) => !Q[q].alone.includes(k)).map((k) => label(q, k));
  const parts = [a.use === 'inherited' && '剛繼承或剛買', pick('issues').length && `屋況：${pick('issues').join('／')}`, pick('plan').length && `想做：${pick('plan').join('／')}`, a.owner !== 'self' && `產權：${label('owner', a.owner)}`].filter(Boolean);
  return { intent: a.goal, building_type: label('type', a.type), condition: { empty: '空著沒用', rented: '出租中', living: '自己住', inherited: '' }[a.use], message: parts.length ? `健檢回答：${parts.join('；')}` : '' };
}
/** 帶到 LINE 對話框的內容：六個回答加一句結果，短到一眼看完 */
export function toLine(a) {
  const T = { use: '現在', type: '房子', issues: '屋況', plan: '想做', owner: '登記', goal: '想法' };
  return ['我做了老屋快速健檢，想問 Simon：', ...QUESTIONS.map((q) => `・${T[q.id]}：${q.multi ? a[q.id].map((k) => label(q.id, k)).join('／') : label(q.id, a[q.id])}`), `結果：${evaluate(a).title}`].join('\n');
}
export function toText(a) {
  const r = evaluate(a), sec = (t, L) => (L.length ? ['', t, ...L.map((x) => (Array.isArray(x) ? `・${x[0]}：${x[1]}` : `・${x}`))] : []);
  return ['Simon 老屋價值再造｜快速健檢', '', ...QUESTIONS.map((q) => `${q.t} ${q.multi ? a[q.id].map((k) => label(q.id, k)).join('／') : label(q.id, a[q.id])}`), '', `結果：${r.title}`, ...sec('馬上處理', r.urgent), ...sec('動工前先做', r.first), ...sec('先不要做', r.avoid), '', '依固定規則整理，不是結構鑑定、估價或法律意見。'].join('\n');
}
