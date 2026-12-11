// AI 研究自動化架構（V3.1）
// 原始官方資料 → 多模型獨立研究 → 結構化 JSON → 規則版本正規化 → 數學引擎 → 來源原文核對 → 差異判定 → 人工審核 → 正式發布
// 重要：目前沒有任何模型串接。API 金鑰只能放在伺服器端（例如 Cloudflare Worker 的環境變數），前端程式不得保存或傳送金鑰。

export type StageState = '已實作（本地）' | '已實作（使用本站資料）' | '預留介面（未串接）' | '需人工';
export interface Stage { id: string; name: string; does: string; state: StageState; impl: string }

export const PIPELINE: Stage[] = [
  { id: 'source', name: '原始官方資料', does: '登錄官方規則文件、條款原文網址、版本與查閱日期。', state: '已實作（使用本站資料）', impl: 'src/data/sources.ts' },
  { id: 'models', name: '多模型獨立研究', does: '同一份規則交給不同模型各自研究，彼此看不到對方答案。', state: '預留介面（未串接）', impl: 'PROVIDERS（下表）' },
  { id: 'json', name: '結構化 JSON', does: '把每份答案轉成固定欄位：研究 ID、指標、數值、規則版本、來源網址與原文摘錄。', state: '已實作（本地）', impl: 'parseSubmission()' },
  { id: 'normalize', name: '規則版本正規化', does: '把「莊注」「Banker」等不同說法對應到同一個研究 ID 與規則版本。', state: '已實作（本地）', impl: 'runAudit()' },
  { id: 'engine', name: '數學引擎', does: '以本站精確計算引擎重算，作為唯一的數學依據。', state: '已實作（使用本站資料）', impl: 'src/engine/registry.ts' },
  { id: 'verify', name: '來源原文核對', does: '檢查原文摘錄是否真的寫出該數字與規則條件；只有網址存在不算通過。', state: '已實作（本地）', impl: 'verifySourceText()' },
  { id: 'judge', name: '差異判定', does: '以數學引擎與原文核對結果判定，不以多數模型答案一致取代驗證。', state: '已實作（本地）', impl: 'runAudit()' },
  { id: 'human', name: '人工審核', does: '由具名審稿人確認判定、退回或要求補官方來源。', state: '需人工', impl: '目前沒有任何人工審稿紀錄' },
  { id: 'publish', name: '正式發布', does: '通過品質閘門才開放索引；重大修正寫入公開修正紀錄。', state: '已實作（使用本站資料）', impl: 'src/data/publish.ts' },
];

export interface ResearchRequest { researchId: string; ruleVersion: string; sourceUrls: string[] }
export interface ResearchAnswer { provider: string; metric: string; valuePct: number; ruleVersion: string; sourceUrl: string; excerpt: string; locator: string }
export interface ResearchProvider { id: 'claude' | 'openai' | 'gemini'; name: string; serverEnvKey: string; configured: boolean; research: (req: ResearchRequest) => Promise<ResearchAnswer[]> }

const notConfigured = (name: string, key: string) => async (): Promise<ResearchAnswer[]> => {
  throw new Error(`${name} 尚未串接：需要在伺服器端設定 ${key}。前端不保存金鑰，本頁只提供本地 Demo。`);
};
export const PROVIDERS: ResearchProvider[] = [
  { id: 'claude', name: 'Claude（Anthropic API）', serverEnvKey: 'ANTHROPIC_API_KEY', configured: false, research: notConfigured('Claude', 'ANTHROPIC_API_KEY') },
  { id: 'openai', name: 'OpenAI API', serverEnvKey: 'OPENAI_API_KEY', configured: false, research: notConfigured('OpenAI', 'OPENAI_API_KEY') },
  { id: 'gemini', name: 'Gemini API', serverEnvKey: 'GEMINI_API_KEY', configured: false, research: notConfigured('Gemini', 'GEMINI_API_KEY') },
];

/** 每份模型答案必須符合的 JSON 結構 */
export const RESEARCH_JSON_SCHEMA = {
  type: 'object', required: ['provider', 'metric', 'valuePct', 'ruleVersion', 'sourceUrl', 'excerpt', 'locator'],
  properties: {
    provider: { type: 'string' }, metric: { type: 'string', description: '本站研究 ID，例如 baccarat-8d-banker' },
    valuePct: { type: 'number', description: '百分比數值，例如 1.0579' }, ruleVersion: { type: 'string' },
    sourceUrl: { type: 'string', format: 'uri' }, excerpt: { type: 'string', maxLength: 300, description: '原文中直接寫出該數字或規則的一小段文字' },
    locator: { type: 'string', description: '章節、條號或表格名稱' },
  },
} as const;

export type SourceVerdict = '原文支持' | '原文未寫出該數字' | '缺少原文摘錄' | '缺少章節位置' | '規則版本未對應';
/**
 * 來源原文核對：不檢查網址是否存在，而是檢查「原文摘錄」本身是否寫出同一個數字（到指定位數）、
 * 是否標出章節位置，以及摘錄中是否出現規則版本的關鍵字。
 */
export function verifySourceText(a: { valuePct: number; excerpt: string; locator: string; ruleKeywords?: string[] }, digits = 2): { verdict: SourceVerdict; reasons: string[] } {
  const reasons: string[] = [];
  if (!a.excerpt.trim()) return { verdict: '缺少原文摘錄', reasons: ['只有網址不能證明來源支持這個數字。'] };
  if (!a.locator.trim()) return { verdict: '缺少章節位置', reasons: ['必須標出章節、條號或表格，才能讓他人回查。'] };
  const nums = (a.excerpt.match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
  const target = Math.round(a.valuePct * 10 ** digits) / 10 ** digits;
  const hit = nums.some((n) => Math.abs(Math.round(n * 10 ** digits) / 10 ** digits - target) < 10 ** -(digits + 2));
  if (!hit) return { verdict: '原文未寫出該數字', reasons: [`摘錄中找不到 ${target}（${digits} 位小數）。`] };
  const missing = (a.ruleKeywords ?? []).filter((k) => !a.excerpt.toLowerCase().includes(k.toLowerCase()));
  if (missing.length) return { verdict: '規則版本未對應', reasons: [`摘錄沒有提到：${missing.join('、')}`] };
  reasons.push('摘錄寫出相同數字，且章節位置與規則關鍵字都對應。');
  return { verdict: '原文支持', reasons };
}
