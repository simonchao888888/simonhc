// 測試紀錄的型別包裝（資料由 scripts/run-evidence.mjs 實際執行後寫入 test-evidence.json）
import raw from './test-evidence.json';
export interface TestResult { name: string; command: string; passed: boolean; detail: string; durationMs: number }
export interface TestEvidence { runAt: string; environment: Record<string, string>; passed: number; total: number; results: TestResult[] }
export const TESTS = raw as unknown as TestEvidence;
