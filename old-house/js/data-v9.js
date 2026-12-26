/* V9 資料：政策版本（2026 第一梯次／2027 第二梯次分開）、縣市梯次狀態、六大服務、潛力基地研究樣本、條件引擎。
   原則：未知不顯示為受理中；無法核對的金額不顯示；研究樣本不是正式案件。 */
(function () {
  const D = window.SITE;
  D.version = 'V9';
  D.checkedAt = '2026-12-22';
  Object.assign(D.src, {
    tc0709: { t: '臺中市 老宅延壽說明會簡報（115/07/09）', u: 'https://www.ud.taichung.gov.tw/media/1439206/老宅延壽說明會簡報1150709.pdf', org: '臺中市政府都市發展局', date: '2026-07-09', kind: '官方' },
    udn0419: { t: '老宅延壽補助申請5月開跑 內政部揭六大加分項：非先搶先贏', u: 'https://udn.com/news/story/7238/9419573', org: '聯合報（引述內政部）', date: '2026-04', kind: '報導' },
    ey: { t: '行政院：老宅延壽機能復新計畫', u: 'https://www.ey.gov.tw/Page/5A8A0CB5B41DA11E/2fcc4669-ac6d-43af-bbe5-d1359c21c4c8', org: '行政院', kind: '官方' },
    lawUR: { t: '都市更新條例', u: 'https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=D0070299', org: '全國法規資料庫', kind: '官方' },
    lawDL: { t: '都市危險及老舊建築物加速重建條例', u: 'https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=D0070302', org: '全國法規資料庫', kind: '官方' },
    lawCondo: { t: '公寓大廈管理條例', u: 'https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=D0070118', org: '全國法規資料庫', kind: '官方' },
    eghouse: { t: '新竹市幸福宜居網', u: 'https://eghouse.hccg.gov.tw/', org: '新竹市政府', kind: '官方' },
    hurc: { t: '國家住宅及都市更新中心', u: 'https://www.hurc.org.tw/', org: '住都中心', kind: '官方' },
    plvr: { t: '實價登錄資料下載', u: 'https://plvr.land.moi.gov.tw/Download/', org: '內政部地政司', kind: '官方' }
  });
  delete D.landing.health; // V9：/health/ 改為不需個資的健診頁
  D.landing['extension-interest'] = { t: '老宅延壽第二梯次：意願登記與政策通知', needs: ['政府老宅延壽補助'], src: 'extension-interest' };
  D.statuses = ['新需求', '待聯絡', '已聯絡', '評估', '報價', '合作', '暫停', '結案'];
  D.stLabel = { open: '受理中', pending: '待公告', closed: '已截止', unknown: '未知' };

  /* 政策版本：每筆顯示主管機關、官方原文、公告日、適用期間、最後確認、受理狀態、資格、項目與上限、自籌、流程、免費輔導 */
  D.policies = [
    { id: 'ext-2026', short: '2026 第一梯次', name: '老宅延壽機能復新計畫｜第一梯次（115 年）', status: 'closed', statusNote: '多數縣市已截止；台北（8/28）、桃園、高雄、新竹縣（11/30）已確認截止，其餘縣市請以地方公告為準。',
      authority: '內政部國土管理署（中央）；各直轄市、縣（市）政府受理', docs: ['plan', 'moi0402', 'tcqa', 'tc0709'], announced: '2026-04-02（修繕補助辦法發布）', period: '各縣市於 2026 年分別公告受理期間（例：台北至 8/28、新竹縣 9/1–11/30）', confirmed: '2026-12-22',
      eligibility: ['屋齡 30 年以上、領有使用執照或合法房屋證明', '4–6 層公寓（住宅使用比例達 1/2 以上）或 6 層以下透天（整棟住宅）', '所有權人為自然人；公寓由全體區分所有權人推派代表或管委會申請', '公寓須取得 100% 區分所有權人同意', '須先申請建築物結構安全性能評估'],
      items: [['增設昇降設備', '每棟', '最高 400 萬元', 'moi0402'], ['建築物立面修繕', '每棟', '最高 300 萬元', 'moi0402'], ['其他公共項目（招牌違建拆除、外掛空調、樓梯間、公共管線、屋頂防水、無障礙）', '每棟每項', '40–50 萬元', 'moi0402'], ['室內安全優化（扶手、防滑、高低差、防墜、管線）', '每戶', '最高 20 萬元；有 65 歲以上長者或弱勢者最高 30 萬元', 'udn0419'], ['公寓作業費（整合、評估、提案）', '每棟', '1 萬元；增設電梯、立面修繕另各 5 萬元', 'tc0709']],
      ratio: '補助以實際工程費 65% 為限，且受各項上限限制（例：電梯工程 400 萬元，補助 260 萬元）。', ratioSrc: 'udn0419',
      self: '依 65% 上限推算，住戶至少自籌工程費的 35%；超過上限的部分全數自籌。', total: '每棟合計上限：本站尚未取得官方明文，暫不顯示。',
      steps: ['確認屋齡、樓層、合法性', '洽地方服務團免費諮詢', '申請結構安全性能評估（耐震初評）', '取得所有權人同意、推派代表', '於公告期間送件', '審查核定（非先搶先贏，超額依優先原則排序）', '依核定項目施工（主要建材以國產品牌為原則）', '完工查驗、撥款'],
      help: '行政院全額補助地方政府成立服務團，提供免費諮詢與整合協助；中央諮詢專線 02-7701-9919（週一至週五 08:00–17:00）。', helpSrc: ['moi0402', 'tc0709'] },
    { id: 'ext-2027', short: '2027 第二梯次', name: '老宅延壽機能復新計畫｜第二梯次（116 年）', status: 'pending', statusNote: '內政部 2026/10/22 表示，預估最快 116 年 1 月至 5 月由各縣市陸續公告第二梯次受理。本站尚未取得任何縣市第二梯次公告。',
      authority: '內政部國土管理署；各直轄市、縣（市）政府', docs: ['moi1022', 'plan'], announced: null, period: '待各縣市公告（計畫執行至 116 年 12 月 31 日）', confirmed: '2026-12-22',
      eligibility: ['資格以第二梯次公告為準；第一梯次規定僅供準備參考'], items: [], ratio: null, self: null,
      total: '第二梯次的補助項目與金額尚未公告，本站不顯示金額，避免把第一梯次數字套用到第二梯次。',
      steps: ['先完成建物耐震評估、確認修繕需求（內政部建議）', '取得鄰居初步共識', '留意所在縣市公告'], help: '內政部提醒：有意申請者可先完成建物耐震評估、確認修繕需求。', helpSrc: ['moi1022'] },
    { id: 'seismic', short: '耐震補強', name: '私有住宅耐震弱層補強補助', status: 'unknown', statusNote: '受理狀態依各地方政府與國家地震工程研究中心公告，本站未逐一確認，請以官方網站為準。',
      authority: '內政部；國家地震工程研究中心（資訊網）；地方政府', docs: ['ncree'], announced: null, period: '依官方公告', confirmed: '2026-12-22',
      eligibility: ['經評估具耐震弱層之私有住宅（詳細資格見官方網站）'], items: [['耐震弱層補強', '每幢（棟）', '上限 450 萬元；符合提高條件者以不超過總補強費用 85% 為限', 'ncree']],
      ratio: null, self: null, total: '一般補助比例本站未能從官方頁面確認，暫不顯示。', steps: ['申請耐震初評', '補強方案設計與審查', '施工與查驗'], help: '官方資訊網提供補強方案、講習與各地窗口。', helpSrc: ['ncree'] }
  ];

  /* 縣市梯次狀態：r1＝2026 第一梯次、r2＝2027 第二梯次 */
  const r1Known = { A: 'closed', H: 'closed', E: 'closed', J: 'closed' };
  D.counties.forEach(c => { c.r1 = r1Known[c.id] || 'unknown'; c.r2 = c.ext === 'check' ? 'unknown' : 'pending'; });
  D.roundNote = { r1: '第一梯次：已確認截止者標示「已截止」；其他縣市曾公告受理，但本站未確認目前是否仍受理，標示「未知」。', r2: '第二梯次：內政部預估 116 年 1–5 月陸續公告；本站尚未取得任何縣市公告，開辦過第一梯次者標示「待公告」，開辦狀況待查證者標示「未知」。' };
  D.metro = ['A', 'F', 'H', 'O', 'J', 'B', 'D', 'E'];

  /* 導覽六類 */
  D.nav = [['extension', '老宅延壽'], ['renovation', '翻新服務'], ['urban', '都更情報'], ['radar', '潛力基地'], ['tools', '研究工具'], ['about', '關於我們']];

  /* 六大服務（原 12 入口收納於此，原網址保留） */
  D.services6 = [
    { t: '老宅延壽與政府補助', d: '外牆、樓梯間、管線、電梯與室內安全改善的補助資格與準備文件。', img: 'facade', href: 'extension', subs: ['extension', 'subsidy'] },
    { t: '老屋翻新與住宅改善', d: '自住、出租、出售三種目的，預算優先順序不同。', img: 'renovation', href: 'renovation', subs: ['renovation'] },
    { t: '都市更新與危老重建', d: '公辦、民辦、自主更新、危老、整建維護與社會住宅的差異與情報。', img: 'urban', href: 'urban', subs: ['public-ur', 'private-ur', 'dangerous-old', 'social-housing'] },
    { t: '潛力基地與建商合建', d: '新竹市低樓層老公寓基地研究清冊，以基地面積排序。', img: 'radar', href: 'radar', subs: ['radar', 'joint-dev'] },
    { t: '老屋資產決策', d: '翻新、出租、出售、持有與都更等待，以淨現值比較。', img: 'improve', href: 'tools', subs: ['asset-calc', 'academy'] },
    { t: '專業顧問與合作', d: '屋主需求整理、專業轉介與工程團隊合作申請。', img: 'advisory', href: 'module-consulting', subs: ['consulting'] }
  ];

  /* 改善方案（取得授權前不展示施工實績） */
  D.plans = [
    { t: '自住型改善', d: '先處理漏水、管線、電力與無障礙，再談格局與收納。', pts: ['屋況與結構初步檢查', '水電管線、防水、窗戶優先', '高齡者：扶手、防滑、消除高低差'] },
    { t: '出租型改善', d: '耐用、好維修、好清潔，避免過度設計。', pts: ['設備標準化，降低維修成本', '以租金回收年限檢驗預算', '注意消防與用電安全'] },
    { t: '出售型改善', d: '讓買方看懂價值：屋況透明比表面裝修重要。', pts: ['保留修繕紀錄與保固', '處理漏水、壁癌等會被殺價的問題', '避免高價個人化裝潢'] }
  ];

  /* 知識學院主題（引用官方依據；查核日標示於頁面） */
  D.academy = [
    { t: '老宅延壽與整建維護', d: '不拆除，修繕外牆、管線、電梯與無障礙；公寓須全體同意。', src: ['moi0402', 'plan'], href: 'subsidies' },
    { t: '都市更新（權利變換、協議合建）', d: '依都市更新條例，經事業計畫與權利變換審議；同意比例依條例。', src: ['lawUR'], href: 'module-private-ur' },
    { t: '危老重建', d: '經結構安全性能評估，原則需全體土地及合法建築物所有權人同意。', src: ['lawDL'], href: 'module-dangerous-old' },
    { t: '公寓大廈與共有部分', d: '共用部分修繕、管委會與區分所有權人會議。', src: ['lawCondo'], href: 'extension' },
    { t: '共同負擔與分回', d: '權利變換的共同負擔、分回價值與找補，以核定的權利變換計畫為準。', src: ['lawUR'], href: 'module-private-ur' },
    { t: '合建契約重點', d: '分配比例、保證條款、履約保證與違約責任，建議由獨立專業審閱。', src: [], href: 'module-joint-dev' },
    { t: '補助與自籌', d: '補助以比例與上限計算，超過上限全數自籌；第二梯次以公告為準。', src: ['udn0419'], href: 'subsidies' },
    { t: '老屋安全', d: '鋼筋外露、明顯裂縫、傾斜等狀況，應由建築師或結構、土木技師鑑定。', src: ['ncree'], href: 'health' }
  ];

  /* 潛力基地：研究樣本（SEED_CANDIDATES.csv）。來源網址空白為刻意保留的資料缺口，不是已核實資料。 */
  D.sitesSeed = [{"id": "hc-001", "name": "孟竹國宅", "city": "新竹市", "district": "東區", "reported_area_ping": 9545.0, "area_m2": null, "built_year": null, "floors_max": null, "units": null, "building_type": null, "elevator": "未知", "ur_status": null, "verification": "待核研究樣本", "source_url": null, "verified_at": null, "notes": null}, {"id": "hc-002", "name": "空軍二村國宅", "city": "新竹市", "district": "北區", "reported_area_ping": 2436.0, "area_m2": null, "built_year": null, "floors_max": null, "units": null, "building_type": null, "elevator": "未知", "ur_status": null, "verification": "待核研究樣本", "source_url": null, "verified_at": null, "notes": null}, {"id": "hc-003", "name": "光復路一段385巷公寓", "city": "新竹市", "district": "東區", "reported_area_ping": 1118.0, "area_m2": null, "built_year": null, "floors_max": null, "units": null, "building_type": null, "elevator": "未知", "ur_status": null, "verification": "待核研究樣本", "source_url": null, "verified_at": null, "notes": null}, {"id": "hc-004", "name": "春福大地NO.1", "city": "新竹市", "district": "東區", "reported_area_ping": 1097.0, "area_m2": null, "built_year": null, "floors_max": null, "units": null, "building_type": null, "elevator": "未知", "ur_status": null, "verification": "待核研究樣本", "source_url": null, "verified_at": null, "notes": null}, {"id": "hc-005", "name": "甫園五期", "city": "新竹市", "district": "東區", "reported_area_ping": 1067.0, "area_m2": null, "built_year": null, "floors_max": null, "units": null, "building_type": null, "elevator": "未知", "ur_status": null, "verification": "待核研究樣本", "source_url": null, "verified_at": null, "notes": null}, {"id": "hc-006", "name": "中華路四段451巷110弄公寓", "city": "新竹市", "district": "香山區", "reported_area_ping": 853.0, "area_m2": null, "built_year": null, "floors_max": null, "units": null, "building_type": null, "elevator": "未知", "ur_status": null, "verification": "待核研究樣本", "source_url": null, "verified_at": null, "notes": null}, {"id": "hc-007", "name": "光華街62巷3號公寓", "city": "新竹市", "district": "北區", "reported_area_ping": 316.0, "area_m2": null, "built_year": null, "floors_max": null, "units": null, "building_type": null, "elevator": "未知", "ur_status": null, "verification": "待核研究樣本", "source_url": null, "verified_at": null, "notes": null}, {"id": "hc-008", "name": "仁愛國宅", "city": "新竹市", "district": "東區", "reported_area_ping": null, "area_m2": null, "built_year": null, "floors_max": null, "units": null, "building_type": null, "elevator": "未知", "ur_status": null, "verification": "待查", "source_url": null, "verified_at": null, "notes": null}, {"id": "hc-009", "name": "仁德國宅", "city": "新竹市", "district": "東區", "reported_area_ping": null, "area_m2": null, "built_year": null, "floors_max": null, "units": null, "building_type": null, "elevator": "未知", "ur_status": null, "verification": "待查", "source_url": null, "verified_at": null, "notes": null}, {"id": "hc-010", "name": "仁風國宅", "city": "新竹市", "district": "東區", "reported_area_ping": null, "area_m2": null, "built_year": null, "floors_max": null, "units": null, "building_type": null, "elevator": "未知", "ur_status": null, "verification": "待查", "source_url": null, "verified_at": null, "notes": null}, {"id": "hc-011", "name": "仁和國宅", "city": "新竹市", "district": null, "reported_area_ping": null, "area_m2": null, "built_year": null, "floors_max": null, "units": null, "building_type": null, "elevator": "未知", "ur_status": null, "verification": "待查", "source_url": null, "verified_at": null, "notes": null}, {"id": "hc-012", "name": "仁旺國宅", "city": "新竹市", "district": "北區", "reported_area_ping": null, "area_m2": null, "built_year": null, "floors_max": null, "units": null, "building_type": null, "elevator": "未知", "ur_status": null, "verification": "待查", "source_url": null, "verified_at": null, "notes": null}, {"id": "hc-013", "name": "甫園一期", "city": "新竹市", "district": null, "reported_area_ping": null, "area_m2": null, "built_year": null, "floors_max": null, "units": null, "building_type": null, "elevator": "未知", "ur_status": null, "verification": "待查", "source_url": null, "verified_at": null, "notes": null}, {"id": "hc-014", "name": "甫園二期", "city": "新竹市", "district": null, "reported_area_ping": null, "area_m2": null, "built_year": null, "floors_max": null, "units": null, "building_type": null, "elevator": "未知", "ur_status": null, "verification": "待查", "source_url": null, "verified_at": null, "notes": null}, {"id": "hc-015", "name": "甫園新廈", "city": "新竹市", "district": null, "reported_area_ping": null, "area_m2": null, "built_year": null, "floors_max": null, "units": null, "building_type": null, "elevator": "未知", "ur_status": null, "verification": "待查", "source_url": null, "verified_at": null, "notes": null}, {"id": "hc-016", "name": "清大二期", "city": "新竹市", "district": null, "reported_area_ping": null, "area_m2": null, "built_year": null, "floors_max": null, "units": null, "building_type": null, "elevator": "未知", "ur_status": null, "verification": "待查", "source_url": null, "verified_at": null, "notes": null}, {"id": "hc-017", "name": "琴韻園", "city": "新竹市", "district": "北區", "reported_area_ping": null, "area_m2": null, "built_year": null, "floors_max": null, "units": null, "building_type": null, "elevator": "未知", "ur_status": null, "verification": "待查", "source_url": null, "verified_at": null, "notes": null}];
  D.sitesNote = '研究候選不是政府認定、不是住戶意願、也不代表都更成功率。報載面積未經地籍核對，不用於條件判定。';

  /* 條件引擎（與後端 finance-lab/worker/src/renewal.js 的 evaluate 相同規則） */
  const PING = 3.305785;
  D.CRITERIA = { districts: ['東區', '北區', '香山區'], min_ping: 300, min_age: 30, max_floors: 5, excluded_types: ['獨立透天', '電梯華廈', '大樓', '已拆除'] };
  const num = v => (v === null || v === undefined || v === '' || Number.isNaN(Number(v)) ? null : Number(v));
  D.evaluate = function (x, year) {
    year = year || Number(new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 4));
    const C = D.CRITERIA, m2 = num(x.area_m2), rep = num(x.reported_area_ping), ping = m2 !== null ? m2 / PING : null;
    const age = num(x.built_year) !== null ? year - Number(x.built_year) : null, fl = num(x.floors_max);
    const c = { district: x.district ? (C.districts.includes(x.district) ? 'pass' : 'fail') : 'unknown', area: ping !== null ? (ping >= C.min_ping ? 'pass' : 'fail') : 'unknown',
      age: age !== null ? (age >= C.min_age ? 'pass' : 'fail') : 'unknown', floors: fl !== null ? (fl >= 1 && fl <= C.max_floors ? 'pass' : 'fail') : 'unknown',
      elevator: x.elevator === '無' ? 'pass' : x.elevator === '有' ? 'fail' : 'unknown', type: x.building_type ? (C.excluded_types.includes(x.building_type) ? 'fail' : 'pass') : 'unknown' };
    const v = Object.values(c);
    const result = x.verification === '排除' || v.includes('fail') ? '不符合' : v.every(t => t === 'pass') && x.verification === '已核實' ? '符合研究條件' : '資料不足';
    return { checks: c, result, ping: ping !== null ? Math.round(ping * 10) / 10 : null, reported_ping: rep, sort_ping: ping !== null ? ping : rep, age };
  };
  D.sortSites = rows => rows.slice().sort((a, b) => ((b.eval.sort_ping == null ? -1 : b.eval.sort_ping) - (a.eval.sort_ping == null ? -1 : a.eval.sort_ping)) || String(a.name).localeCompare(String(b.name), 'zh-Hant'));
  D.PING = PING;
  /* 與後端 validateSite 同規則：已核實必須有 https 來源、查證日、證據 */
  D.validateSite = x => { const e = []; if (!x.name) e.push('請填名稱'); if (x.area_m2 != null && x.area_m2 !== '' && !(+x.area_m2 > 0)) e.push('面積需為正數（平方公尺）');
    if (x.source_url && !/^https:\/\//.test(x.source_url)) e.push('來源網址須為 https'); if (x.verification === '已核實' && !(x.source_url && x.verified_at && x.evidence)) e.push('標為已核實前，需填來源網址、查證日與證據說明'); return e; };
})();
