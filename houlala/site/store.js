/* HOULALA.WIN V4.0 — 資料儲存層
   有雲端資料庫（db）時用資料庫，沒有時用本機瀏覽器儲存（只限本機預覽）。
   兩種模式用同一組函式，頁面不需要知道差別。 */
(function(){
  const H = window.H;
  const LS = 'houlala.v4.data';
  const COLLS = ['works','events','cases','ftl','journey','checklist','versions','leads'];
  const clone = (o) => JSON.parse(JSON.stringify(o));
  H.now = () => new Date().toISOString();
  H.uid = (p) => (p||'id') + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2,6);

  H.D = {works:[],events:[],cases:[],ftl:[],journey:[],checklist:[],versions:[],leads:[],content:{},draft:null};
  H.storeMode = 'local';       // 'local' | 'db'
  H.dbEmpty = false;
  H.dbNote = '';
  let db = null, assets = null;

  function seed(){
    return {works:clone(H.SEED_WORKS),events:clone(H.SEED_EVENTS),cases:clone(H.SEED_CASES),ftl:clone(H.SEED_FTL),journey:clone(H.SEED_JOURNEY),checklist:[],versions:[],leads:[],content:clone(H.SEED_CONTENT),draft:null};
  }
  function lsGet(){ try { const s = localStorage.getItem(LS); return s ? JSON.parse(s) : null; } catch(e){ return null; } }
  function lsSet(){ try { localStorage.setItem(LS, JSON.stringify(H.D)); H.lsOk = true; } catch(e){ H.lsOk = false; } }

  H.initLocal = function(){
    if (H.STATIC) { H.D = seed(); return; }
    const saved = lsGet();
    H.D = Object.assign(seed(), saved || {});
    if (!saved) lsSet();
  };

  /* 合併：作品等清單以 id 對應 */
  function upsert(list, item){ const i = list.findIndex(x => x.id === item.id); if (i < 0) list.push(item); else list[i] = item; }

  H.put = async function(coll, item){
    item = Object.assign({}, item, {updated_at: H.now()});
    if (!item.created_at) item.created_at = item.updated_at;
    upsert(H.D[coll], item);
    if (db) { await db.collection(coll).doc(item.id).set(clone(item)); }
    else lsSet();
    H.changed(coll);
    return item;
  };
  H.del = async function(coll, id){ // 只用於版本與名單清理；作品一律軟刪除
    H.D[coll] = H.D[coll].filter(x => x.id !== id);
    if (db) await db.collection(coll).doc(id).delete(); else lsSet();
    H.changed(coll);
  };
  H.putDoc = async function(key, obj){ // key: content | draft
    H.D[key] = obj ? clone(obj) : null;
    if (db) { if (obj) await db.doc('site/' + key).set(clone(obj)); else await db.doc('site/' + key).delete(); }
    else lsSet();
    H.changed(key);
  };

  /* 素材上傳：資料庫模式用 assets（永久保存），本機模式圖片轉成資料網址、影片只在本次瀏覽有效 */
  H.upload = async function(file){
    if (assets) { const r = await assets.upload(file); return {url: r.url, persistent:true, size:r.sizeBytes}; }
    if (file.type.startsWith('image/') && file.size < 3e6) {
      const url = await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(file); });
      return {url, persistent:true, size:file.size};
    }
    return {url: URL.createObjectURL(file), persistent:false, size:file.size};
  };

  /* 匯入預設內容到資料庫（只在管理者按下按鈕時執行，不會自動寫入） */
  H.importSeed = async function(){
    const s = seed();
    for (const c of ['works','events','cases','ftl','journey']) for (const it of s[c]) await db.collection(c).doc(it.id).set(it);
    await db.doc('site/content').set(s.content);
    H.dbEmpty = false;
  };

  H.resetLocal = function(){ try { localStorage.removeItem(LS); } catch(e){} H.initLocal(); H.changed('all'); };

  let timer = null; const pending = new Set();
  H.changed = function(what){ pending.add(what); clearTimeout(timer); timer = setTimeout(() => { const w = [...pending]; pending.clear(); H.onData && H.onData(w); }, 30); };

  H.initDb = async function(){
    if (H.STATIC) return;
    if (!window.claude || typeof window.claude.use !== 'function') return;
    let d = null;
    try { d = await window.claude.use('db'); } catch(e){ d = null; }
    if (!d) return;
    try { assets = await window.claude.use('assets'); } catch(e){ assets = null; }
    db = d; H.storeMode = 'db'; H.canUpload = !!assets;
    const got = {}; let warned = setTimeout(() => { H.dbNote = '雲端資料庫暫時連不上，目前顯示的可能是舊資料。'; H.changed('note'); }, 10000);
    const fresh = () => { if (got.content !== undefined && COLLS.every(c => got[c] !== undefined)) { clearTimeout(warned); H.dbNote=''; const empty = !got.content && got.works === 0; H.dbEmpty = empty; if (empty) { const s = seed(); Object.assign(H.D, s); } H.changed('all'); } };
    COLLS.forEach(c => {
      db.collection(c).onSnapshot(snap => {
        if (!snap.metadata.fromCache || snap.size) {
          if (snap.size || !H.dbEmpty) H.D[c] = snap.docs.map(x => clone(x.data()));
        }
        if (!snap.metadata.fromCache) got[c] = snap.size;
        fresh(); H.changed(c);
      }, err => { H.dbNote = '資料庫連線中斷（' + err.code + '）'; H.changed('note'); });
    });
    ['content','draft'].forEach(k => {
      db.doc('site/' + k).onSnapshot(snap => {
        if (snap.exists) H.D[k] = clone(snap.data()); else if (k === 'draft') H.D.draft = null;
        if (!snap.metadata.fromCache && k === 'content') got.content = snap.exists ? 1 : 0;
        fresh(); H.changed(k);
      }, err => { H.dbNote = '資料庫連線中斷（' + err.code + '）'; H.changed('note'); });
    });
  };
})();
