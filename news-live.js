/* 新聞頁「最新快訊」即時版：讀 Cloudflare 每小時更新的 /api/news，在瀏覽器裡合併同一事件、分新竹／全國兩欄。
   讀取失敗時保留建置時的靜態內容（GitHub 每小時備援）。規則與 scripts/fetch_news.py 相同。 */
(function () {
  var box = document.getElementById('flash'); if (!box || !window.fetch) return;
  function grams(t) { t = t.replace(/[^一-鿿]+/g, ''); var g = new Set(); for (var i = 0; i < t.length - 1; i++) g.add(t.substr(i, 2)); return g; }
  function same(a, b) {
    if (Math.abs(a.ts - b.ts) > 3 * 864e5 || !a.g.size || !b.g.size) return false;
    var n = 0; a.g.forEach(function (x) { if (b.g.has(x)) n++; });
    var c = n / Math.min(a.g.size, b.g.size), j = n / (a.g.size + b.g.size - n);
    return c >= 0.5 || j >= 0.35 || (c >= 0.35 && n >= 8);
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function tw(ts) { var d = new Date(ts + 8 * 36e5).toISOString(); return { d: d.slice(5, 10).replace('-', '/'), t: d.slice(11, 16) }; }
  function cluster(items) {
    items.forEach(function (x) { x.g = grams(x.title); });
    var p = items.map(function (_, i) { return i; });
    function f(i) { while (p[i] !== i) { p[i] = p[p[i]]; i = p[i]; } return i; }
    for (var i = 0; i < items.length; i++) for (var k = i + 1; k < items.length; k++) if (same(items[i], items[k])) p[f(i)] = f(k);
    var groups = {}; items.forEach(function (x, i) { (groups[f(i)] = groups[f(i)] || []).push(x); });
    return Object.keys(groups).map(function (key) {
      var c = groups[key], hc = c.some(function (y) { return y.scope === 'hsinchu'; });
      var lead = c.slice().sort(function (a, b) { return ((b.scope === 'hsinchu') - (a.scope === 'hsinchu')) || (a.title.length - b.title.length); })[0];
      var srcs = {}; srcs[lead.source] = 1; var also = [];
      c.slice().sort(function (a, b) { return b.ts - a.ts; }).forEach(function (y) { if (y !== lead && !srcs[y.source]) { srcs[y.source] = 1; also.push(y); } });
      return { lead: lead, hc: hc, ts: Math.max.apply(null, c.map(function (y) { return y.ts; })), topic: hc ? '新竹房市' : lead.topic, also: also.slice(0, 6) };
    }).sort(function (a, b) { return b.ts - a.ts; });
  }
  function li(e) {
    var w = tw(e.ts), h = '<li><a href="' + esc(e.lead.link) + '" rel="nofollow noopener" target="_blank">' + esc(e.lead.title) + '</a>' +
      '<span class="ms">' + esc(e.lead.source) + '・' + w.d + ' ' + w.t + (e.topic !== '新竹房市' ? '・' + esc(e.topic) : '') + '</span>';
    if (e.also.length) h += '<details class="also"><summary>另有 ' + e.also.length + ' 家報導</summary>' + e.also.map(function (a) { return '<a href="' + esc(a.link) + '" rel="nofollow noopener" target="_blank">' + esc(a.source) + '</a>'; }).join('') + '</details>';
    return h + '</li>';
  }
  // 海外房市新聞不收（伺服器已過濾，這裡再擋一次，標題提到新竹的除外）
  var OVERSEAS = /美國|美房|聯準會|韓國|日本|東京|中國|大陸|香港|加拿大|澳洲|英國|倫敦|新加坡|越南|泰國|杜拜|歐洲|德國|冰島|紐西蘭|法國|義大利|西班牙|荷蘭|瑞士|瑞典|挪威|丹麥|芬蘭|愛爾蘭|葡萄牙|奧地利|比利時|俄羅斯|印度|馬來西亞|菲律賓|印尼|柬埔寨|墨西哥|巴西|海外|國外|全球/;
  fetch('/api/news', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
    if (!d || !d.items) return;
    d.items = d.items.filter(function (x) { return x.scope === 'hsinchu' || !OVERSEAS.test(x.title); });
    if (d.items.length < 5) return;
    var ev = cluster(d.items), cols = box.querySelectorAll('.w-col');
    var hc = ev.filter(function (e) { return e.hc; }).slice(0, 12), nat = ev.filter(function (e) { return !e.hc; }).slice(0, 12);
    var used = 0;
    [hc, nat].forEach(function (list, i) {
      if (!cols[i]) return;
      // 即時資料還不夠多時（例如剛開始累積），這一欄先保留建置時的靜態版
      var staticN = cols[i].querySelectorAll('li').length;
      if (list.length < Math.min(6, staticN)) return;
      used++;
      var ol = cols[i].querySelector('ol') || cols[i].appendChild(document.createElement('ol'));
      ol.className = 'wire-l'; var empty = cols[i].querySelector('p.note'); if (empty) empty.remove();
      ol.innerHTML = list.length ? list.map(li).join('') : '';
    });
    if (!used) return;
    var r = d.runs && d.runs[0], upd = box.querySelector('.w-upd');
    if (upd && r && used === 2) upd.innerHTML = '每小時自動更新（Cloudflare），最近一次 ' + esc(r.at) + '：抓到 ' + r.fetched + ' 則、符合 ' + r.kept + ' 則、新增 ' + r.added + ' 則；同一事件 ' + (d.items.length - ev.length) + ' 則已合併';
    box.setAttribute('data-live', '1');
  }).catch(function () {});
})();
