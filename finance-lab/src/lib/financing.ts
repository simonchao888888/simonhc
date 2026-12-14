// 十二大融資分類與 60 種資金工具研究資料庫（資料來源：research/instruments.py 產生的 JSON）
import CATS from '../data/financing_categories.json';
import REG from '../data/instruments.json';
export const FIN_CATS = CATS as { id: string; name: string; en: string; desc: string; theme: string; count: number }[];
export const INSTRUMENTS = (REG as any).items as any[];
export const UNV = (REG as any).unverified_label as string;
export const catById = Object.fromEntries(FIN_CATS.map((c) => [c.id, c]));
export const instById = Object.fromEntries(INSTRUMENTS.map((i) => [i.instrument_id, i]));
// 既有文章 → 新版十二大分類（文章原有的 category 與 URL 不變）
export const ARTICLE_MAP: Record<string, string[]> = {
  realestate: ['mortgage-basics', 'home-equity-top-up', 'mortgage-refinance', 'revolving-mortgage', 'interest-rate-risk'],
  'bank-credit': ['personal-credit-loan', 'bank-credit-underwriting', 'credit-score', 'jcic-credit-report', 'total-cost-of-borrowing', 'tech-income-recognition'],
  securities: ['stock-pledge', 'margin-call-risk', 'employee-stock-proof', 'tech-rsu-espp'],
  'fund-bond': ['fund-pledge', 'bond-pledge'],
  insurance: ['policy-loan'],
  vehicle: ['auto-loan'],
  leasing: ['financial-leasing-companies'],
  pawn: ['pawnshop-law', 'private-lending-pawnshop'],
  private: ['rotating-savings-hui', 'private-lending-pawnshop'],
  business: ['sme-loan', 'credit-guarantee-fund', 'youth-startup-loan', 'career-to-startup-credit'],
  digital: ['fraud-detection'],
  'high-risk': ['usury-and-illegal-lending', 'fraud-detection'],
};
export const FIELD_LABELS: [string, string][] = [
  ['contract_type', '契約類型'], ['legal_status', '法律地位'], ['provider_type', '提供者'], ['regulator', '主管機關'], ['legal_basis', '法律依據'],
  ['eligibility', '申請資格'], ['collateral_type', '擔保品'], ['interest_calculation', '利息計算'], ['repayment_structure', '還款方式'], ['fees', '費用'],
  ['apr_method', '成本揭露方式'], ['credit_reporting', '聯徵紀錄'], ['early_repayment', '提前清償'], ['default_consequences', '違約後果'],
  ['collateral_enforcement', '擔保品處分'], ['consumer_protection', '消費者保護'], ['complaint_channel', '申訴管道'],
];
