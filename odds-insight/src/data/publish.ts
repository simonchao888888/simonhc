// 正式發布清單（品質閘門）：決定每一頁是否允許搜尋引擎索引。
// 規則寫在程式裡，預渲染、瀏覽器端 robots 標籤、頁尾提示與後台「發布清單」都使用同一個函式。
// 解除 noindex 的唯一方式：該內容通過下列條件（研究完成、雙實作或官方規則、已發布）——不以手動開關覆寫。
import { GAMES, RESULT_META } from './games';
import { LESSONS } from './courses';
import { ARTICLES } from './content';
import { ASKS } from './faq';
import { GLOSSARY } from './glossary';
import { AP_CASES } from './ap-cases';
import { REPLAYS } from './holdem-replays';

export interface Gate { indexable: boolean; reason: string; kind: string }

const DEMO: Record<string, string> = {
  '/admin': '管理後台 Demo（本地資料，非正式內容）',
  '/dashboard': '個人研究中心 Demo（資料只存在瀏覽器）',
  '/newsletter': '訂閱表單 Demo（未串接寄信服務）',
  '/membership': '會員方案為測試價格，未啟用收款',
  '/audit': 'AI 研究流程為本地 Demo，未串接真實模型',
  '/404': '錯誤頁',
};

const norm = (p: string) => (p.length > 1 ? p.replace(/\/+$/, '') : p);

export function publishGate(rawPath: string): Gate {
  const path = norm(rawPath.split('?')[0].split('#')[0]) || '/';
  if (DEMO[path]) return { indexable: false, reason: DEMO[path], kind: 'Demo／功能頁' };
  const [, sec, slug] = path.split('/');
  if (sec === 'games' && slug) {
    const g = GAMES.find((x) => x.slug === slug);
    if (!g) return { indexable: false, reason: '找不到遊戲', kind: '遊戲研究' };
    if (g.depth !== 'full') return { indexable: false, reason: '研究框架尚未完成（部分完成），暫不索引', kind: '遊戲研究' };
    if (g.grade === 'D') return { indexable: false, reason: '證據評級 D', kind: '遊戲研究' };
    return { indexable: true, reason: `完整研究・證據評級 ${g.grade}`, kind: '遊戲研究' };
  }
  if ((sec === 'rules' || sec === 'evidence') && slug) {
    const m = RESULT_META[slug];
    if (!m) return { indexable: false, reason: '找不到研究資料', kind: sec === 'rules' ? '規則版本' : '研究證據' };
    if (m.grade !== 'S' && m.grade !== 'A') return { indexable: false, reason: `證據評級 ${m.grade}，未達發布門檻（S／A）`, kind: '規則版本' };
    return { indexable: true, reason: `證據評級 ${m.grade}・${m.status}`, kind: sec === 'rules' ? '規則版本' : '研究證據' };
  }
  if (sec === 'academy' && slug) {
    const l = LESSONS.find((x) => x.slug === slug);
    return l?.published ? { indexable: true, reason: '課程已發布', kind: '課程' } : { indexable: false, reason: l ? '課程尚未發布' : '找不到課程', kind: '課程' };
  }
  if (sec === 'research' && slug) {
    const a = ARTICLES.find((x) => x.slug === slug);
    return a?.status === '已發布' ? { indexable: true, reason: '文章已發布', kind: '文章' } : { indexable: false, reason: a ? '文章研究中、未發布' : '找不到文章', kind: '文章' };
  }
  if (sec === 'ask' && slug) return ASKS.some((a) => a.slug === slug) ? { indexable: true, reason: '問答已完成並審核', kind: '勝算問答' } : { indexable: false, reason: '找不到問答', kind: '勝算問答' };
  if (sec === 'dictionary' && slug) return GLOSSARY.some((g) => g.id === slug) ? { indexable: true, reason: '辭典詞條', kind: '辭典' } : { indexable: false, reason: '找不到詞條', kind: '辭典' };
  if (sec === 'advantage-play' && slug) return AP_CASES.some((c) => c.slug === slug) ? { indexable: true, reason: '案例已查證來源', kind: '優勢玩家案例' } : { indexable: false, reason: '找不到案例', kind: '優勢玩家案例' };
  if (sec === 'holdem-replay' && slug) return slug === 'custom' || REPLAYS.some((r) => r.slug === slug) ? { indexable: true, reason: slug === 'custom' ? '教育工具' : '牌局三套程式交叉驗證', kind: '德州牌局復刻' } : { indexable: false, reason: '找不到牌局', kind: '德州牌局復刻' };
  return { indexable: true, reason: '公開資訊頁', kind: '一般頁面' };
}
