"""補強 73（整合者）：債券 ETF 與 BDC 的排名口徑統一。2026-12-23。"""
D = '2026-12-23'
SOURCES = {}
PATCH = {
 'ig-bond-etf': dict(
  set=dict(scenario=dict(anchored=False, capital=1000000, capitalItems=[['ETF 買進金額', 1000000]], gross=58100,
    grossBasis='100 萬 × 5.81%（00937B 近四季現金殖利率，截至 2026/6），假設債券價格與匯率都不變。配息率不是報酬率：同類的 00720B 近一年含息只有 1.08%、近五年年化是 -0.71%，實際結果可能比這裡少很多',
    grossCalc=[['買進金額（元）', 1000000], ['近四季現金殖利率', 0.0581]], costs=[], tax=dict(model='overseas'), nhi=False,
    nhiNote='配息以海外利息為主，屬海外所得，不扣補充保費；若當次含國內來源收益，以投信收益分配通知為準', principalRetained=True, years=10, dataYears=1,
    evidence=dict(capital='sino-00937b', gross='sino-00937b'))),
  note='試算只算配息、沒有算價格漲跌，和其他債券 ETF 頁的口徑不同，因此改列「含假設」、退出正式排名，並把同類 ETF 的含息報酬寫進說明'),
 'business-development-company': dict(
  set=dict(scenario=dict(anchored=False, capital=1000000, capitalItems=[['BDC 本金（台幣計）', 1000000]], gross=99000,
    grossBasis='100 萬 × 9.9%（ARCC 殖利率），假設股價與匯率不變、配息不減。2025 年每股淨利 1.86 美元低於股利 1.92 美元，配息不是保證',
    grossCalc=[['本金（元）', 1000000], ['ARCC 殖利率', 0.099]], costs=[dict(k='美國預扣稅（以 30% 保守估）', v=29700, kind='variable', basis='股息 × 30%')],
    tax=dict(model='overseas'), nhi=False, nhiNote='複委託股息不扣補充保費', principalRetained=True, years=10, dataYears=1,
    evidence=dict(capital='fool-arcc-2026', gross='fool-arcc-2026'))),
  note='試算只算配息、沒有算股價漲跌，且收入來自單一公司的殖利率，因此改列「含假設」、退出正式排名'),
}
