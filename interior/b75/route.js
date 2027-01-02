// 網址狀態：#/頁面/專案，工作室為 #/studio/專案/檢視/面板。只放畫面位置，不放圖檔、坪數或金額。
const VIEW = ['room', 'bird', 'plan', 'compare', 'dual'], TAB = ['style', 'furniture', 'material', 'layout', 'light', 'health', 'budget', 'renovate'], PAGE = ['cases', 'gallery', 'saved', 'consult', 'real'], OWN = ['budget', 'purpose', 'report'];
export const TITLES = { cases: '住宅案例', gallery: '設計風格', budget: '裝修預算', purpose: '投資活化', saved: '我的設計', report: '裝修決策報告', consult: '填寫需求', real: '真實案例', studio: '設計工作室' };
export const route = {
  build: ({ page, pid, mode, tab, cid }) => (page === 'studio' ? ['studio', pid, VIEW[mode], ...(tab >= 0 ? [TAB[tab]] : [])].join('/') : page === 'case' ? 'case/' + cid : OWN.includes(page) ? `${page}/${pid}` : page === 'home' ? '' : page),
  parse(hash) {
    const [a, b, c, d] = hash.replace(/^#\/?/, '').split('/').map((q) => { try { return decodeURIComponent(q); } catch { return ''; } }); if (a === 'demo') return { page: 'studio', pid: 'house-hsinchu', mode: 0, tab: -1, fresh: 1 };
    if (a === 'studio' && b) return { page: a, pid: b, mode: Math.max(0, VIEW.indexOf(c)), tab: TAB.indexOf(d) }; if (a === 'case' && b) return { page: a, cid: b }; if (OWN.includes(a)) return { page: a, pid: b || '' }; return { page: PAGE.includes(a) ? a : 'home' };
  },
};
