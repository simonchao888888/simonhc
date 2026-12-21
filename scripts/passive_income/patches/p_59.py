"""補強 59：清掉器材出租三頁的「待查證」資金欄位。2026-12-21 查證（維護模式）。"""
D = '2026-12-21'

SOURCES = {
 'p59-techbang-rf50': dict(t='T客邦：Canon RF 50mm F1.8 STM 台灣上市與建議售價（2021/1/10）', u='https://www.techbang.com/posts/83703-canon-rf-50mm-f18-stm', g='B',
     note='RF 50mm F1.8 STM 台灣建議售價 5,900 元（2021 年 1 月上市時）'),
 'p59-ctee-r6m2': dict(t='工商時報：Canon EOS R6 Mark II 台灣上市（2022/12/8）', u='https://www.ctee.com.tw/news/20221208700457-431202', g='B',
     note='EOS R6 Mark II 單機身台灣建議售價 76,900 元（含稅），報導未列鏡頭組價格'),
 'p59-tvbs-usedboat': dict(t='TVBS：二手船市漸夯 26 萬入門（2013/9/13）', u='https://news.tvbs.com.tw/life/503529', g='B',
     note='入門二手小帆船約 26 萬元、二手小船約 65 萬元；駕照訓練約 25 萬元；每年維護約船價 5%；含船、證照、維護、停泊可在 100 萬元內入門。屬自用船，2013 年資料'),
}

PATCH = {
 'camera-rental': dict(
  set=dict(minCapital=dict(v=5900, note='以一支入門定焦鏡 Canon RF 50mm F1.8 STM 的台灣建議售價 5,900 元計（2021 年上市價，現售價請以通路為準）；只出租單一鏡頭的最低門檻'),
           typicalCapital=dict(v=None, note='依出租組合而定；參考 EOS R6 Mark II 單機身 2022 年建議售價 76,900 元，加上鏡頭與保險後會再高出許多，本站不估整組金額')),
  facts=[('入門鏡頭購入價', 'Canon RF 50mm F1.8 STM 台灣建議售價 5,900 元（2021 年上市時）', 'p59-techbang-rf50', '2021-01-10'),
         ('入門鏡頭回本天數（本站換算）', '5,900 元 ÷ 日租 300 元 ≈ 20 個出租日，未扣平台抽成、清潔、損壞與閒置', 'p59-techbang-rf50', '2021-01-10'),
         ('中階機身購入價', 'Canon EOS R6 Mark II 單機身台灣建議售價 76,900 元（2022 年 12 月上市時）', 'p59-ctee-r6m2', '2022-12-08')],
  note='最低資金由「待查證」改為入門定焦鏡建議售價 5,900 元，補回本天數換算與中階機身價格參考'),
 'excavator-rental': dict(
  set=dict(minCapital=dict(v=None, note='查過工程行報價與電商比價頁，只查到日租行情，沒有可信的新機或二手機售價（電商列表多未標噸級與年份），因此不填，請向代理商詢價'),
           typicalCapital=dict(v=None, note='未揭露：機台價格依噸級、年份與品牌差很多，本站沒有查到可引用的公開售價')),
  note='資金欄位由「待查證」改為說明查過哪些資料、為何不填'),
 'yacht-charter': dict(
  set=dict(minCapital=dict(v=None, note='可合法包船出租的非自用遊艇要通過檢查、投保並有合格船長，沒有查到這類船的最低購船價，因此不填；自用二手小船 2013 年約 65 萬元，不能直接當出租門檻'),
           typicalCapital=dict(v=None, note='未揭露：沒有查到台灣非自用遊艇的公開成交價')),
  facts=[('自用二手小船價格（2013）', '入門二手小帆船約 26 萬元、二手小船約 65 萬元；每年維護約船價 5%（屬自用船，不是可出租的非自用遊艇）', 'p59-tvbs-usedboat', '2013-09-13')],
  note='資金欄位由「待查證」改為說明；補一筆自用二手船價格作為對照，並註明不能當出租門檻'),
}
