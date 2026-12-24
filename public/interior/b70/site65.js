// 屋況與施工條件：把使用者填的條件轉成「要多列哪些工項」與「動工前要查什麼」。
// 不使用任何加成係數。沒有可靠單價的項目一律留空，標示待填，不計入總額。
export const ASK = [
  ['age', '屋齡', 'n', '年'], ['floor', '所在樓層', 'n', '樓'], ['lift', '有電梯', 'yn'], ['pipe', '水電管線全部更新過', 'yn'], ['leaks', '漏水位置', 'n', '處'], ['mold', '壁癌面積', 'n', '坪'],
  ['sash', '要換的窗戶', 'n', '樘'], ['wall', '會拆或移動隔間', 'yn'], ['stay', '施工期間有人住', 'yn'], ['rule', '社區有裝潢管理規定', 'yn'],
];
const N = (s, k) => (s && s[k] !== undefined && s[k] !== null && s[k] !== '' && Number.isFinite(+s[k]) ? +s[k] : null);
// [代碼, 名稱, 類別（對應 GROUPS）, 單位, 數量, 說明]；數量為 null 代表條件沒有觸發
const RULES = [
  ['x_leak', '漏水查修', 4, '處', (s) => N(s, 'leaks'), '你填的漏水位置數；原因需現場查證'],
  ['x_mold', '壁癌處理', 7, '坪', (s) => N(s, 'mold'), '你填的壁癌面積；應先處理水源再上漆'],
  ['x_sash', '更換鋁窗', 12, '樘', (s) => N(s, 'sash'), '你填的更換數量；尺寸與隔音等級影響很大'],
  ['x_panel', '配電箱與迴路檢修', 3, '式', (s) => (s?.pipe === 'no' ? 1 : null), '管線沒有全部更新過時列入，由合格電匠評估'],
  ['x_carry', '無電梯人工搬運', 1, '式', (s) => (s?.lift === 'no' && N(s, 'floor') > 1 ? 1 : null), '沒有電梯且在二樓以上時列入'],
  ['x_struct', '隔間與結構評估', 17, '式', (s) => (s?.wall === 'yes' ? 1 : null), '拆除前確認是否為承重牆或剪力牆'],
  ['x_stay', '有人居住的分區施工與防塵', 18, '式', (s) => (s?.stay === 'yes' ? 1 : null), '分段施工、隔離與每日清潔'],
  ['x_rule', '社區裝潢清潔與管理費用', 18, '式', (s) => (s?.rule === 'yes' ? 1 : null), '依社區規定；可退還的保證金不要填入'],
];
/** 觸發的額外工項；格式與 budget.js 的 ITEMS 相同，單價為 null */
export const siteItems = (s) => RULES.map(([k, n, g, u, q, note]) => [k, n, g, u, null, q(s) || 0, note, 1]).filter((r) => r[5] > 0);
export const answered = (s) => ASK.filter(([k, , t]) => (t === 'n' ? N(s, k) !== null : s?.[k] === 'yes' || s?.[k] === 'no')).length;
/** 動工前的檢查提醒：設計經驗參考，不是結構、消防或法規審查 */
export function advice(s) {
  const a = N(s, 'age'), out = [];
  if (a !== null && a >= 30 && s?.pipe !== 'yes') out.push('屋齡 30 年以上且管線沒有全部更新：先請水電師傅檢查給水管鏽蝕、電線老化與接地。');
  if (a !== null && a >= 20) out.push('屋齡 20 年以上：衛浴、外牆與窗框周圍先做漏水檢查；較舊的板材或地磚拆除前，先確認是否含石綿。');
  if (N(s, 'leaks') > 0) out.push('有漏水：先找出水源並試水，確認不再漏，才進行油漆與木作。');
  if (N(s, 'mold') > 0) out.push('有壁癌：只重新刷漆容易復發，要先處理滲水與受損底材。');
  if (s?.wall === 'yes') out.push('會動到隔間：動工前請專業人員確認結構，並向管委會與主管機關確認是否需要申請。');
  if (s?.lift === 'no' && N(s, 'floor') > 1) out.push('沒有電梯：先量樓梯轉角，確認沙發、床墊、系統板材與冰箱搬得上去。');
  if (s?.stay === 'yes') out.push('施工期間有人住：先排定可用的衛浴與廚房，再決定分區順序。');
  if (s?.rule === 'yes') out.push('社區有規定：先確認可施工時段、保護範圍、保證金與清運方式。');
  return out;
}
/** 匯入或讀檔時只留合法值 */
export const cleanSite = (s) => Object.fromEntries(ASK.flatMap(([k, , t]) => { const v = s?.[k]; if (t === 'yn') return v === 'yes' || v === 'no' ? [[k, v]] : []; const n = N(s, k); return n === null || n < 0 ? [] : [[k, Math.min(200, n)]]; }));
export function siteForm(s, B) {
  const tip = advice(s), n = answered(s);
  return `<section class="box site65"><h3>屋況與施工條件</h3><p class="note">選填，已填 ${n}／${ASK.length} 項。條件只會多列工項與檢查提醒，不會用係數加價。換窗會用窗戶單價計入；其他新增工項沒有可靠的公開單價，請填入你拿到的報價，沒填的不計入總額。</p><div class="fm">${ASK.map(([k, name, t, u]) => (t === 'n' ? `<label>${name}<span><input id="site-${k}" type="number" inputmode="decimal" min="0" max="200" step="${k === 'mold' ? .1 : 1}" value="${N(s, k) ?? ''}" data-c="site:${k}"> ${u}</span></label>` : `<label>${name}<span><select id="site-${k}" data-c="site:${k}">${[['', '不確定'], ['yes', '是'], ['no', '否']].map(([v, l]) => `<option value="${v}" ${(s?.[k] || '') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></span></label>`)).join('')}</div>${tip.length ? `<h4>動工前先確認</h4><ul class="note">${tip.map((q) => `<li>${q}</li>`).join('')}</ul><p class="note">這是設計經驗參考，不是結構、消防或法規審查。</p>` : ''}${n ? B('清空屋況', 'siteclear', 'txt') : ''}</section>`;
}
