import { useMemo, useState, type ReactNode } from 'react';
import { Link, useSeo } from '../lib/router';
import { useStore, setState, today } from '../lib/store';
import { Btn, CopyBtn, GradeBadge, Notice, PageHead, Panel, StatusPill, Tabs, Wrap, fmtPct } from '../components/ui';
import { researchStats, researchRows } from '../data/research-db';
import { publishGate } from '../data/publish';
import { allPaths } from '../lib/paths';
import { buildLabel } from '../lib/version';
import { GAMES, RESULT_META } from '../data/games';
import { computeAll } from '../engine/registry';
import { SOURCES } from '../data/sources';
import { ARTICLES, CHANGELOG, LOYALTY } from '../data/content';
import { LESSONS } from '../data/courses';
import { ShieldAlert } from 'lucide-react';

type Tab = 'overview' | 'publish' | 'games' | 'rules' | 'sources' | 'review' | 'courses' | 'articles' | 'members' | 'loyalty' | 'newsletter' | 'changelog' | 'export';

/** 研究資料 → 衍生內容草稿：只重組已計算的數字、規則版本、來源與限制，不生成新的說法。 */
function repurposeResearch(id: string) {
  const r = researchRows().find((x) => x.id === id)!;
  const pct = (v: number | null, d = 2) => (v === null ? '仍未確認' : `${(v * 100).toFixed(d)}%`);
  const src = r.sources.map((s) => SOURCES.find((x) => x.id === s)?.title).filter(Boolean).join('；') || '純數學推導';
  const limit = [...r.limits, ...(r.note ? [r.note] : [])].join('\n- ');
  const head = `${r.game}・${r.bet}`;
  const facts = `規則版本：${r.ruleVersion}\n分母：${r.unit}\n淨贏 ${pct(r.pWin)}｜淨輸 ${pct(r.pLoss)}｜打平 ${pct(r.pPush)}\n莊家優勢 ${pct(r.he, 4)}（每下注 100 元的長期期望值約 ${r.ev === null ? '仍未確認' : (r.ev * 100).toFixed(2) + ' 元'}）\n證據評級：${r.grade} 級・${r.status}`;
  const foot = `\n\n來源：${src}\n研究限制：\n- ${limit}\n研究證據：simonhc.com/odds/evidence/${r.id}/\n（草稿・未發布｜本內容為數學教育，不提供投注建議）`;
  return {
    '原創研究文章': `# ${head}：勝率、期望值與規則版本\n\n${facts}\n\n## 計算方法\n${r.method}${foot}`,
    'Facebook 知識貼文': `${head}，長期期望值是多少？\n\n${facts}\n\n勝率高不等於期望值為正；派彩、抽佣與打平處理才決定長期結果。${foot}`,
    'Instagram 圖文': `第 1 張：${head}\n第 2 張：淨贏 ${pct(r.pWin)}／淨輸 ${pct(r.pLoss)}／打平 ${pct(r.pPush)}\n第 3 張：莊家優勢 ${pct(r.he, 2)}\n第 4 張：規則版本 ${r.ruleVersion}\n第 5 張：研究限制（見說明欄）${foot}`,
    '30–60 秒短影音腳本': `【0–3 秒】${head}，你以為的勝率可能不是重點。\n【3–25 秒】${facts.split('\n').slice(2, 4).join('；')}\n【25–50 秒】規則版本：${r.ruleVersion}。規則一改，數字就不同。\n【50–60 秒】看懂勝算，更要看懂風險。來源與限制在說明欄。${foot}`,
    '電子報': `主旨：本週研究｜${head}\n\n${facts}${foot}`,
    '課程教材': `學習目標：用「${head}」練習期望值計算\n\n${facts}\n\n課堂練習：\n1. 寫出淨贏、淨輸、打平三種結果的淨損益。\n2. 驗算機率合計是否為 1。\n3. 說明為什麼莊家優勢以初始下注為分母。${foot}`,
  } as Record<string, string>;
}

function repurpose(slug: string) {
  if (!ARTICLES.some((x) => x.slug === slug)) return repurposeResearch(slug);
  const a = ARTICLES.find((x) => x.slug === slug)!;
  const core = a.body[0];
  return {
    '網站研究長文': `# ${a.title}\n\n> ${a.dek}\n\n${a.body.join('\n\n')}\n\n— ${a.author}｜研究狀態：${a.status}｜更新：${a.date}`,
    '30–60 秒短影音腳本': `【0–3 秒鉤子】${a.title}\n【3–20 秒】${core}\n【20–45 秒】${a.body[1] ?? ''}\n【45–60 秒】看懂勝算，更要看懂風險。完整推導與來源在勝算研究室。\n【字幕註記】所有數字皆附規則版本與分母；本影片不構成投注建議。`,
    'Facebook 貼文': `${a.title}\n\n${core}\n\n${a.body[1] ?? ''}\n\n📎 完整研究與原始來源：勝算研究室\n#勝算研究室 #機率 #數學教育`,
    'Instagram 圖文': `第 1 張：${a.title}\n第 2 張：${core}\n第 3 張：${a.body[1] ?? ''}\n第 4 張：${a.body[2] ?? '看懂勝算，更要看懂風險。'}\n第 5 張：來源與限制請見勝算研究室`,
    'YouTube 長影音大綱': `1. 開場：${a.title}\n2. 常見說法\n3. 數學拆解：${core}\n4. 規則版本與分母\n5. 實驗示範（勝算實驗室）\n6. 研究限制與來源\n7. 結語：知識勝於運氣`,
    '電子報': `主旨：${a.title}\n\n${a.dek}\n\n${core}\n\n閱讀全文 → 勝算研究室\n（退訂連結）`,
    '教育教材': `學習目標：理解「${a.title}」背後的數學\n\n講義重點：\n- ${a.body.join('\n- ')}\n\n課堂練習：請找出本文使用的分母與規則版本。`,
  } as Record<string, string>;
}

export default function Admin() {
  useSeo({ title: '管理後台 Demo', description: '研究資料、規則版本、來源、課程、文章、會員與電子報管理（Demo）。', path: '/admin', noindex: true, breadcrumb: [{ name: '管理後台', path: '/admin' }] });
  const user = useStore((s) => s.user);
  const subs = useStore((s) => s.newsletter);
  const edits = useStore((s) => s.adminEdits);
  const [tab, setTab] = useState<Tab>('overview');
  const [art, setArt] = useState(ARTICLES[0].slug);
  const [fmt, setFmt] = useState('30–60 秒短影音腳本');
  const [corr, setCorr] = useState('');
  const st = useMemo(researchStats, []);
  const all = computeAll();
  if (user?.role !== 'admin') {
    return (
      <>
        <PageHead kicker="ADMIN" title="管理後台 Demo" crumbs={[{ name: '管理後台', path: '/admin' }]} />
        <Wrap className="py-10"><Panel className="max-w-xl p-6"><div className="flex items-center gap-2 font-semibold"><ShieldAlert size={18} className="text-gold" />需要模擬管理員身份</div><p className="mt-2 text-sm text-mute">這是介面展示，不是正式的權限或安全機制。正式後台須具備伺服器端身份驗證與角色權限管理。</p>
          <Btn className="mt-4" onClick={() => setState({ user: { name: user?.name ?? '模擬管理員', plan: user?.plan ?? 'pro', role: 'admin' } })}>以模擬管理員身份進入</Btn></Panel></Wrap>
      </>
    );
  }
  const pendingReview = GAMES.flatMap((g) => g.unconfirmed.map((u) => ({ g, u })));
  const csv = ['id,game,bet,rule_version,denominator,method,house_edge_exact,house_edge_pct,grade,status,audited', ...all.map((r) => [r.id, r.gameSlug, r.bet, r.ruleVersion, r.denominator, r.method, r.a.houseEdge.toString(), (r.a.houseEdge.toNumber() * 100).toFixed(6), RESULT_META[r.id].grade, RESULT_META[r.id].status, RESULT_META[r.id].audited].map((x) => `"${String(x).replace(/"/g, '""')}"`).join(','))].join('\n');
  const tabs: { id: Tab; label: string }[] = [{ id: 'overview', label: '總覽' }, { id: 'publish', label: '發布清單' }, { id: 'games', label: '遊戲資料' }, { id: 'rules', label: '規則版本' }, { id: 'sources', label: '原始來源' }, { id: 'review', label: '數學審稿' }, { id: 'courses', label: '課程' }, { id: 'articles', label: '文章與轉換' }, { id: 'members', label: '會員' }, { id: 'loyalty', label: '會員制度' }, { id: 'newsletter', label: '電子報' }, { id: 'changelog', label: '修正紀錄' }, { id: 'export', label: '資料匯出' }];
  return (
    <>
      <PageHead kicker="ADMIN・Demo" title="營運管理後台" lead="所有數字即時由資料庫計算。這是模擬管理員介面，不是正式安全機制。" crumbs={[{ name: '管理後台', path: '/admin' }]} right={<StatusPill s="模擬管理員" />} />
      <Wrap className="py-8">
        <Tabs label="後台分頁" value={tab} onChange={setTab} items={tabs} />
        <div className="mt-6">
          {tab === 'overview' && (
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
              {[['研究主題總數', st.topicsTotal], ['完整研究主題', st.topicsComplete], ['研究資料筆數', st.records], ['完成全部數學指標', st.fullMetrics], ['僅部分指標', st.partialMetrics], ['雙實作逐位一致', `${st.dualImpl}/${st.formalRecords}`], ['C 語言求解器', st.cSolver], ['S／A／B／C／D', `${st.grades.S}/${st.grades.A}/${st.grades.B}/${st.grades.C}/${st.grades.D}`], ['仍未確認', st.unconfirmed], ['來源原文已核對', `${st.sourcesTextChecked}/${st.sources}`], ['來源待人工點閱', SOURCES.filter((s) => s.status === '待人工點閱').length], ['內容發布數', ARTICLES.filter((a) => a.status === '已發布').length], ['課程數（已發布／總數）', `${st.lessonsPublished}/${st.lessonsTotal}`], ['會員狀態（本機）', user ? 1 : 0], ['電子報訂閱（本機）', subs.length], ['修正紀錄', CHANGELOG.length + edits.length]].map(([l, v]) => <Panel key={l as string} className="p-4"><div className="text-xs text-mute">{l}</div><div className="num mt-1 text-[26px] font-semibold text-gold">{v}</div></Panel>)}
            </div>
          )}
          {tab === 'publish' && <PublishList />}
          {tab === 'games' && <AdminTable head={['遊戲', '深度', '評級', '結果數', '仍未確認', '審核日']} rows={GAMES.map((g) => [<Link key="l" to={`/games/${g.slug}`} className="text-gold hover:underline">{g.zh}</Link>, g.depth === 'full' ? '完整' : '部分', <GradeBadge key="g" g={g.grade} compact />, g.resultIds.length, g.unconfirmed.length, g.audited])} />}
          {tab === 'rules' && <AdminTable head={['ID', '玩法', '版本', '莊家優勢', '評級']} rows={all.map((r) => [<Link key="l" to={`/rules/${r.id}`} className="num text-xs text-gold hover:underline">{r.id}</Link>, r.bet, r.ruleVersion, fmtPct(r.a.houseEdge.toNumber()), RESULT_META[r.id].grade])} />}
          {tab === 'sources' && (<><Notice tone="warn">來源失效檢查需伺服器端排程（瀏覽器的安全政策不允許直接檢查外部網址）。目前顯示人工查核狀態。</Notice><div className="mt-4"><AdminTable head={['來源', '類型', '狀態', '查核日']} rows={SOURCES.map((s) => [s.title, s.type, <StatusPill key="s" s={s.status} />, s.accessed])} /></div></>)}
          {tab === 'review' && <div className="space-y-3"><Btn variant="ghost" to="/audit">開啟 AI 研究匯入與交叉審核</Btn>{pendingReview.map(({ g, u }) => <Panel key={u.item} className="flex flex-wrap items-center justify-between gap-3 p-4"><div><div className="font-semibold">{g.zh}・{u.item}</div><div className="text-sm text-mute">{u.missing}</div></div><StatusPill s="待驗證" /></Panel>)}</div>}
          {tab === 'courses' && <AdminTable head={['堂次', '課程', '章節', '程度', '狀態']} rows={LESSONS.map((l) => [l.no, <Link key="l" to={`/academy/${l.slug}`} className="hover:text-gold">{l.title}</Link>, l.chapter, l.level, <StatusPill key="s" s={l.published ? '已發布' : '未發布'} />])} />}
          {tab === 'articles' && (
            <div className="grid gap-6 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
              <Panel className="space-y-3 p-5"><div className="font-semibold">研究內容轉換模板</div>
                <label className="block text-sm">來源內容<select className="mt-1 w-full" value={art} onChange={(e) => { setArt(e.target.value); setFmt(Object.keys(repurpose(e.target.value))[0]); }}><optgroup label="已發布文章">{ARTICLES.map((a) => <option key={a.slug} value={a.slug}>{a.title}</option>)}</optgroup><optgroup label="正式研究資料">{researchRows().filter((r) => r.formal).map((r) => <option key={r.id} value={r.id}>{r.game}・{r.bet}</option>)}</optgroup></select></label>
                <label className="block text-sm">輸出格式<select className="mt-1 w-full" value={fmt} onChange={(e) => setFmt(e.target.value)}>{Object.keys(repurpose(art)).map((k) => <option key={k}>{k}</option>)}</select></label>
                <p className="text-xs text-mute">模板只重組已審核的原文或已計算的研究數字，保留來源與研究限制，不生成新的數據或說法；輸出一律標示「草稿・未發布」，不會自動發布。</p></Panel>
              <Panel className="p-5"><pre className="formula max-h-[420px] overflow-auto whitespace-pre-wrap text-[13px]">{repurpose(art)[fmt] ?? ''}</pre><div className="mt-3"><CopyBtn text={repurpose(art)[fmt] ?? ''} /></div></Panel>
            </div>
          )}
          {tab === 'members' && <AdminTable head={['名稱', '方案', '身份', '儲存位置']} rows={[[user.name, user.plan, user.role === 'admin' ? '模擬管理員' : '會員', '本機 localStorage']]} />}
          {tab === 'loyalty' && <AdminTable head={['會員制度', '類型', '已查核', '來源分歧', '待查核', '查核日']} rows={LOYALTY.map((l) => [l.name, l.type, l.fields.filter((f) => f.check === '已查核').length, l.fields.filter((f) => f.check === '來源分歧').length, l.fields.filter((f) => f.check === '待查核').length, l.checked])} />}
          {tab === 'newsletter' && (<><Notice tone="warn">電子郵件服務未串接；不會寄出任何信件。</Notice><div className="mt-4"><AdminTable head={['Email', '主題', '訂閱日']} rows={subs.length ? subs.map((s) => [s.email, s.topics.join('、'), s.at]) : [['（尚無）', '', '']]} /></div></>)}
          {tab === 'changelog' && (
            <div className="space-y-4">
              <Panel className="flex flex-col gap-3 p-5 sm:flex-row"><input type="text" aria-label="新增修正紀錄" className="flex-1" placeholder="新增一筆修正紀錄（Demo：只存在本機）" value={corr} onChange={(e) => setCorr(e.target.value)} /><Btn disabled={!corr.trim()} onClick={() => { setState((s) => ({ adminEdits: [...s.adminEdits, { at: today(), what: corr.trim() }] })); setCorr(''); }}>新增</Btn></Panel>
              <AdminTable head={['日期', '項目', '來源']} rows={[...edits.map((e) => [e.at, e.what, '本機 Demo']), ...CHANGELOG.map((c) => [c.date, `${c.scope}：${c.after}`, '正式紀錄'])]} />
            </div>
          )}
          {tab === 'export' && (
            <div className="grid gap-4 md:grid-cols-2">
              <Panel className="p-5"><div className="font-semibold">規則版本資料（CSV）</div><p className="mt-1 text-sm text-mute">{all.length} 列，含精確分數。</p><div className="mt-3"><CopyBtn text={csv} label="複製 CSV" /></div></Panel>
              <Panel className="p-5"><div className="font-semibold">原始來源（JSON）</div><p className="mt-1 text-sm text-mute">{SOURCES.length} 筆。</p><div className="mt-3"><CopyBtn text={JSON.stringify(SOURCES, null, 2)} label="複製 JSON" /></div></Panel>
            </div>
          )}
        </div>
      </Wrap>
    </>
  );
}

function PublishList() {
  const rows = allPaths().map((p) => ({ p, g: publishGate(p) }));
  const ok = rows.filter((r) => r.g.indexable).length;
  return (
    <div className="space-y-4">
      <Notice tone="info">目前版本 {buildLabel()}。共 {rows.length} 頁，{ok} 頁通過品質閘門、開放索引，{rows.length - ok} 頁維持 noindex。規則寫在 src/data/publish.ts：遊戲研究需「完整研究且評級非 D」、規則版本與研究證據需 S／A 級、課程與文章需「已發布」；Demo 與功能頁一律不索引。</Notice>
      <Panel className="p-5 text-sm"><div className="font-semibold">Google Search Console 驗證指引（需網站擁有者本人操作）</div>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-mute">
          <li>登入 Google Search Console，新增資源時選「網域」並輸入 simonhc.com（會涵蓋 /odds/ 及其他子網站）。</li>
          <li>依畫面指示到網域的 DNS 設定（Cloudflare）新增 TXT 記錄完成驗證；此步驟需要網域管理權限，本站不會代為修改 DNS。</li>
          <li>驗證後在「Sitemap」提交 https://simonhc.com/odds/sitemap.xml（robots.txt 也已列出這個網址）。</li>
          <li>用「網址審查」抽查 /odds/、/odds/terminal/、/odds/evidence/ 的「已轉譯的 HTML」，確認看得到研究內容。</li>
          <li>noindex 頁面（下表「不索引」）出現在「已排除」屬正常；要開放索引，請先讓內容通過上述品質條件，而不是手動移除標記。</li>
        </ol></Panel>
      <AdminTable head={['路徑', '類型', '索引', '原因']} rows={rows.map(({ p, g }) => [<Link key="l" to={p} className="num text-xs text-gold hover:underline">{p}</Link>, g.kind, g.indexable ? '開放' : '不索引', g.reason])} />
    </div>
  );
}

function AdminTable({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <div className="overflow-hidden rounded-xl border border-line bg-panel"><div className="scroll-x"><table className="stack min-w-[640px] text-sm">
      <thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} data-l={head[j]}>{c}</td>)}</tr>)}</tbody>
    </table></div></div>
  );
}
