/* HOULALA.WIN V4.0 — 前台 */
{
const H = window.H;
const $ = (s, r=document) => r.querySelector(s);
const $$ = (s, r=document) => [...r.querySelectorAll(s)];
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const br = (v) => esc(v).replace(/\n/g,'<br>');
const paras = (v) => String(v||'').split(/\n{2,}/).map(p => '<p>' + br(p) + '</p>').join('');
const safeUrl = (u) => { u = String(u||''); return /^(https:\/\/|\/_blob\/|media\/|data:image\/|blob:)/.test(u) ? u : ''; };
H.esc = esc; H.br = br; H.safeUrl = safeUrl; H.$ = $; H.$$ = $$;
const SITE = 'https://houlala.win';
const C = () => H.D.content || {};
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0'); };
const fmtDate = (s) => s ? String(s).slice(0,10).replace(/-/g,'.') : '';
const fmtDur = (s) => { s = Math.round(+s||0); return s ? Math.floor(s/60) + ':' + String(s%60).padStart(2,'0') : ''; };
H.fmtDur = fmtDur; H.fmtDate = fmtDate;
const hash = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };

/* ── 模式：預覽 / 正式 ─────────────────────────────── */
H.mode = H.STATIC ? 'public' : (() => { try { return localStorage.getItem('houlala.mode') || 'preview'; } catch(e){ return 'preview'; } })();
/* 正式網站：沒有真實素材的區塊自動隱藏 */
H.has = {
  works: () => H.works().length > 0,
  reels: () => H.works().some(w => w.aspect_ratio === '9:16' || w.aspect_ratio === '4:5'),
  showcase: () => H.mode !== 'public' || (C().showcase||[]).some(x => x.before || x.after),
  bts: () => H.mode !== 'public' || (C().bts||[]).some(x => x.img),
  cases: () => (H.D.cases||[]).some(x => !x.deleted_at && (H.mode !== 'public' || (!x.is_demo && x.status === 'published')))
};
H.setMode = (m) => { H.mode = m; try { localStorage.setItem('houlala.mode', m); } catch(e){} render(); };
H.eff = (w) => (w.status === 'scheduled' && w.published_at && new Date(w.published_at) <= new Date()) ? 'published' : w.status;
H.isPublic = (w) => !w.deleted_at && !w.is_demo && H.eff(w) === 'published' && (w.visibility === 'public') && w.rights_status === 'cleared' && (w.consent_status === 'cleared' || w.consent_status === 'not_required');
H.whyNotPublic = (w) => { const r = []; if (w.deleted_at) r.push('已刪除'); if (w.is_demo) r.push('Demo 示意內容'); if (H.eff(w) !== 'published') r.push('狀態不是已發布'); if (w.visibility !== 'public') r.push('展示權限不是公開'); if (w.rights_status !== 'cleared') r.push('尚未取得使用授權'); if (!(w.consent_status === 'cleared' || w.consent_status === 'not_required')) r.push('尚未取得肖像／聲音同意'); return r; };
const seen = (w) => H.mode === 'public' ? H.isPublic(w) : (!w.deleted_at && w.status !== 'archived');
H.works = () => H.D.works.filter(seen).sort((a,b) => (a.display_order||0) - (b.display_order||0));
const itemSeen = (x) => H.mode === 'public' ? (x.status === 'published' && !x.is_demo && !x.deleted_at) : !x.deleted_at;

/* 預覽標記：正式模式永遠不會出現 */
H.badge = (w) => {
  if (H.mode === 'public') return '';
  if (w.is_demo) return '<span class="bdg demo">' + (w.video_url ? '示意作品' : '預覽素材') + '</span>';
  if (!w.video_url) return '<span class="bdg wait">籌備中・待匯入</span>';
  if (!H.isPublic(w)) return '<span class="bdg wait">未公開</span>';
  return '';
};

/* ── 原創品牌圖像：沒有正式素材時的電影感示意畫面（不含任何可辨識人物） ── */
const PAL = [['#1c0905','#ff4a1c','#ffb38a'],['#0d0b0c','#d9300f','#ff9466'],['#160a04','#ff7a2e','#ffd2a8'],['#0a0707','#c4210a','#ff6a3d'],['#120806','#ff5a28','#ffc49c']];
let pid = 0;
H.poster = (key, motif, ratio) => {
  const s = hash(key || 'x'); const p = PAL[s % PAL.length]; const id = 'p' + (++pid);
  const [vw, vh] = ratio === '9:16' ? [90,160] : ratio === '4:5' ? [100,125] : ratio === '1:1' ? [100,100] : [160,90];
  const r = (i) => (((s >>> (i % 24)) ^ Math.imul(s, i+7)) >>> 0) % 1000 / 1000;
  const gx = (20 + r(1)*60).toFixed(0), gy = (15 + r(2)*40).toFixed(0);
  const L = 'stroke="' + p[2] + '" stroke-opacity=".55" fill="none" stroke-width="' + (Math.min(vw,vh)/120).toFixed(2) + '"';
  const base = vh * .8, cx = vw/2, u = Math.min(vw, vh)/100;
  let m = '';
  const head = (x, y, k, fill) => '<circle cx="'+x+'" cy="'+y+'" r="'+(k*7)+'" fill="'+fill+'"/><path d="M'+(x-k*20)+' '+(y+k*38)+' Q'+(x-k*19)+' '+(y+k*12)+' '+x+' '+(y+k*10)+' Q'+(x+k*19)+' '+(y+k*12)+' '+(x+k*20)+' '+(y+k*38)+'Z" fill="'+fill+'"/>';
  switch (motif) {
    case 'city': { let x = 0; while (x < vw) { const w = (6 + r(x|0)*14)*u, h = (16 + r((x|0)+3)*46)*u*(vh>vw?1.6:1); m += '<rect x="'+x.toFixed(1)+'" y="'+(base-h).toFixed(1)+'" width="'+(w-1.2*u).toFixed(1)+'" height="'+h.toFixed(1)+'" fill="#000" fill-opacity=".55" '+L+'/>'; for (let k=0;k<4;k++) if (r(k+(x|0))>.5) m += '<rect x="'+(x+2*u).toFixed(1)+'" y="'+(base-h+(4+k*7)*u).toFixed(1)+'" width="'+(2*u).toFixed(1)+'" height="'+(3*u).toFixed(1)+'" fill="'+p[1]+'" opacity=".9"/>'; x += w; } m += '<path d="M'+(cx-14*u)+' '+(base-30*u)+' l'+(14*u)+' '+(-12*u)+' l'+(14*u)+' '+(12*u)+'" '+L+' stroke-width="'+(1.2*u)+'" stroke="'+p[1]+'" stroke-opacity="1"/>'; break; }
    case 'chart': { let d = 'M0 '+(base-5*u); for (let i=1;i<=10;i++) d += ' L'+(i*vw/10).toFixed(1)+' '+(base - (6+i*4+r(i)*14)*u*(vh>vw?1.4:1)).toFixed(1); m += '<path d="'+d+'" stroke="'+p[1]+'" stroke-width="'+(1.4*u)+'" fill="none"/>'; for (let i=0;i<8;i++) { const h=(4+r(i+20)*18)*u; m += '<rect x="'+(i*vw/8+2*u).toFixed(1)+'" y="'+(vh-h).toFixed(1)+'" width="'+(vw/8-4*u).toFixed(1)+'" height="'+h.toFixed(1)+'" fill="#fff" fill-opacity=".08"/>'; } break; }
    case 'person': m += head(cx + (r(4)-.5)*vw*.3, base - 34*u, u*1.15, '#050302') + '<path d="M'+(cx-30*u)+' '+(base+12*u)+' L'+(cx+30*u)+' '+(base+12*u)+'" '+L+'/>'; break;
    case 'face': { const fy = vh*.45, fr = 24*u; m += '<ellipse cx="'+cx+'" cy="'+fy+'" rx="'+fr*.78+'" ry="'+fr+'" '+L+'/>'; for (let i=1;i<6;i++) m += '<path d="M'+(cx-fr*.78)+' '+(fy-fr+i*fr/3)+' Q'+cx+' '+(fy-fr+i*fr/3+6*u)+' '+(cx+fr*.78)+' '+(fy-fr+i*fr/3)+'" '+L+'/>'; for (let i=-2;i<=2;i++) m += '<path d="M'+(cx+i*fr*.3)+' '+(fy-fr)+' Q'+(cx+i*fr*.45)+' '+fy+' '+(cx+i*fr*.3)+' '+(fy+fr)+'" '+L+'/>'; for (let i=0;i<14;i++) m += '<circle cx="'+(cx+(r(i)-.5)*fr*1.5).toFixed(1)+'" cy="'+(fy+(r(i+9)-.5)*fr*1.8).toFixed(1)+'" r="'+(.9*u)+'" fill="'+p[1]+'"/>'; break; }
    case 'ai': { const g = 9*u; for (let x=g/2;x<vw;x+=g) for (let y=g/2;y<vh;y+=g) m += '<circle cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" r="'+(.5*u)+'" fill="#fff" fill-opacity=".25"/>'; m += '<rect x="'+(cx-22*u)+'" y="'+(vh*.5-22*u)+'" width="'+(44*u)+'" height="'+(44*u)+'" rx="'+(4*u)+'" '+L+' stroke="'+p[1]+'" stroke-opacity="1"/><path d="M'+(cx-10*u)+' '+(vh*.5)+' l'+(10*u)+' '+(-14*u)+' l'+(10*u)+' '+(14*u)+' l'+(-10*u)+' '+(14*u)+'Z" fill="'+p[1]+'"/>'; break; }
    case 'stage': m += '<path d="M'+(cx-4*u)+' 0 L'+(cx-36*u)+' '+base+' L'+(cx+36*u)+' '+base+' L'+(cx+4*u)+' 0Z" fill="'+p[2]+'" fill-opacity=".14"/><path d="M'+cx+' '+(base-30*u)+' v'+(30*u)+'" '+L+'/><circle cx="'+cx+'" cy="'+(base-32*u)+'" r="'+(2.6*u)+'" fill="'+p[1]+'"/>'; for (let i=0;i<9;i++) m += head((i+.5)*vw/9, vh - 8*u, u*.55, '#000'); break;
    case 'studio': m += '<rect x="'+(cx-16*u)+'" y="'+(vh*.42)+'" width="'+(32*u)+'" height="'+(20*u)+'" rx="'+(2*u)+'" fill="#000" fill-opacity=".6" '+L+'/><circle cx="'+cx+'" cy="'+(vh*.42+10*u)+'" r="'+(7*u)+'" '+L+' stroke="'+p[1]+'" stroke-opacity="1"/><path d="M'+cx+' '+(vh*.42+20*u)+' L'+(cx-14*u)+' '+(vh*.95)+' M'+cx+' '+(vh*.42+20*u)+' L'+(cx+14*u)+' '+(vh*.95)+' M'+cx+' '+(vh*.42+20*u)+' L'+cx+' '+(vh*.95)+'" '+L+'/><rect x="'+(vw*.08)+'" y="'+(vh*.18)+'" width="'+(14*u)+'" height="'+(18*u)+'" fill="'+p[2]+'" fill-opacity=".25"/>'; break;
    case 'film': { const fw = vw*.62, fh = fw*.62, fx = cx - fw/2, fy = vh*.5 - fh/2; for (let i=2;i>=0;i--) m += '<rect x="'+(fx+i*4*u)+'" y="'+(fy-i*4*u)+'" width="'+fw+'" height="'+fh+'" fill="#000" fill-opacity=".45" '+L+' transform="rotate('+((i-1)*4)+' '+cx+' '+(vh*.5)+')"/>'; m += '<rect x="0" y="'+(vh-10*u)+'" width="'+vw+'" height="'+(10*u)+'" fill="#000"/>'; for (let x=2*u;x<vw;x+=6*u) m += '<rect x="'+x.toFixed(1)+'" y="'+(vh-7*u)+'" width="'+(3*u)+'" height="'+(4*u)+'" fill="#fff" fill-opacity=".4"/>'; break; }
    default: m += '<circle cx="'+cx+'" cy="'+(vh*.5)+'" r="'+(18*u)+'" '+L+'/>';
  }
  return '<svg class="pst" viewBox="0 0 '+vw+' '+vh+'" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="'+id+'a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="'+p[0]+'"/><stop offset="1" stop-color="#000"/></linearGradient><radialGradient id="'+id+'b" cx="'+gx+'%" cy="'+gy+'%" r="70%"><stop offset="0" stop-color="'+p[1]+'" stop-opacity=".75"/><stop offset=".55" stop-color="'+p[1]+'" stop-opacity=".12"/><stop offset="1" stop-color="'+p[1]+'" stop-opacity="0"/></radialGradient></defs><rect width="'+vw+'" height="'+vh+'" fill="url(#'+id+'a)"/><rect width="'+vw+'" height="'+vh+'" fill="url(#'+id+'b)"/>' + m + '</svg>';
};
const imgOr = (url, key, motif, ratio, alt) => safeUrl(url) ? '<img src="'+esc(safeUrl(url))+'" alt="'+esc(alt||'')+'" loading="lazy">' : H.poster(key, motif, ratio);
H.imgOr = imgOr;
H.cover = (w) => imgOr(w.thumbnail_url || w.poster_url, w.id, w.motif, w.aspect_ratio, w.title);

/* 影片：預設不預先下載（preload=none），進入畫面或點擊才載入 */
const ext = (w) => w.video_source === 'youtube' || w.video_source === 'vimeo' || w.video_source === 'external';
H.media = (w, o = {}) => {
  const cls = 'media r' + String(w.aspect_ratio||'16:9').replace(':','x') + (o.cls ? ' ' + o.cls : '');
  const cover = '<div class="cov">' + H.cover(w) + '</div>';
  if (w.video_url && !ext(w) && safeUrl(w.video_url)) {
    const sub = safeUrl(w.subtitle_url) ? '<track kind="subtitles" srclang="zh-Hant" label="中文字幕" src="'+esc(safeUrl(w.subtitle_url))+'" default>' : '';
    return '<div class="'+cls+'">'+cover+'<video playsinline preload="none" '+(o.controls?'controls ':'')+(o.muted?'muted ':'')+(o.loop?'loop ':'')+'data-src="'+esc(safeUrl(w.video_url))+'">'+sub+'</video>'+(o.play?'<button class="playbtn" aria-label="播放影片">▶</button>':'')+'</div>';
  }
  if (w.video_url && ext(w) && /^https:\/\//.test(w.video_url)) return '<div class="'+cls+'">'+cover+'<a class="extlink" href="'+esc(w.video_url)+'" target="_blank" rel="noopener">在 '+(w.video_source==='youtube'?'YouTube':w.video_source==='vimeo'?'Vimeo':'原平台')+' 觀看 ↗</a></div>';
  return '<div class="'+cls+'">'+cover+(o.empty !== false && H.mode !== 'public' ? '<span class="waitlbl">影片待匯入</span>' : '')+'</div>';
};
const loadVid = (v) => { if (v && !v.src && v.dataset.src) { v.src = v.dataset.src; } return v; };
H.loadVid = loadVid;
const stopAll = (except) => $$('video').forEach(v => { if (v !== except && !v.paused) v.pause(); });
H.stopAll = stopAll;
document.addEventListener('play', (e) => { if (e.target.tagName === 'VIDEO') { stopAll(e.target); e.target.closest('.media')?.classList.add('on'); } }, true);
document.addEventListener('visibilitychange', () => { if (document.hidden) stopAll(); });

/* 卡片 */
const meta = (w) => [w.category, fmtDur(w.duration)].filter(Boolean).map(esc).join(' · ');
const card = (w, big) => '<a class="card c'+String(w.aspect_ratio).replace(':','x')+(big?' big':'')+'" href="#work-'+esc(w.slug)+'">'+H.media(w,{muted:true,loop:true,empty:true})+H.badge(w)+'<div class="ci"><b>'+esc(w.title)+'</b><small>'+meta(w)+'</small></div></a>';
H.card = card;
const rail = (list, big) => '<div class="rail">' + list.map(w => card(w, big)).join('') + '</div>';
const vert = (w) => w.aspect_ratio === '9:16' || w.aspect_ratio === '4:5';

/* 滑鼠移入預覽（只在桌面版） */
document.addEventListener('mouseover', (e) => { const c = e.target.closest && e.target.closest('.card'); if (!c || matchMedia('(hover:none)').matches) return; const v = c.querySelector('video'); if (v && v.paused) { loadVid(v); v.muted = true; v.play().catch(()=>{}); } });
document.addEventListener('mouseout', (e) => { const c = e.target.closest && e.target.closest('.card'); if (!c || (e.relatedTarget && c.contains(e.relatedTarget))) return; const v = c.querySelector('video'); if (v && !v.paused) { v.pause(); } });

/* ── SEO：每頁標題、描述、Open Graph、結構化資料 ── */
function setMeta(title, desc, img, ld, path){
  document.title = title ? title + '｜HOULALA.WIN 火辣辣 AI 影像工作室' : 'HOULALA.WIN｜火辣辣 AI 影像工作室';
  const set = (sel, attr, val) => { let el = $(sel); if (!el) { el = document.createElement('meta'); const [k,v] = sel.slice(5,-1).split('='); el.setAttribute(k, v.replace(/"/g,'')); document.head.appendChild(el); } el.setAttribute(attr, val); };
  set('meta[name="description"]','content', desc || C().mission || '');
  set('meta[property="og:title"]','content', document.title);
  set('meta[property="og:description"]','content', desc || '');
  set('meta[property="og:url"]','content', SITE + (path||'/'));
  if (img) set('meta[property="og:image"]','content', img);
  let s = $('#ld'); if (!s) { s = document.createElement('script'); s.type = 'application/ld+json'; s.id = 'ld'; document.head.appendChild(s); }
  s.textContent = JSON.stringify(ld || {'@context':'https://schema.org','@type':'Organization',name:'HOULALA.WIN 火辣辣 AI 影像工作室',alternateName:'Houlala AI Studio',url:SITE}).replace(/</g,'\\u003c');
}

/* ── 共用區塊 ── */
const sec = (cls, inner, id) => '<section class="'+cls+'"'+(id?' id="'+id+'"':'')+'><div class="in">'+inner+'</div></section>';
const head = (k, t, s) => '<header class="sh"><p class="k">'+esc(k)+'</p><h2>'+br(t)+'</h2>'+(s?'<p class="lead">'+br(s)+'</p>':'')+'</header>';
const more = (href, t) => '<a class="more" href="'+href+'">'+esc(t)+' →</a>';
const items = (arr) => (arr||[]).filter(x => H.mode !== 'public' || x.status !== '籌備中');

/* ── 首頁 ── */
function pageHome(){
  const c = C(), ws = H.works();
  const heroes = c.heroes || [];
  const shorts = ws.filter(w => vert(w) && w.featured).concat(ws.filter(w => vert(w) && !w.featured)).slice(0, 10);
  const pub = H.mode === 'public';
  const heroVid = c.hero_video_url ? {video_url:c.hero_video_url} : null;
  let h = '<section class="hero" id="top"><div class="hbg">' + ['person','studio','film'].map((m,i) => '<div class="hv'+(i===0?' on':'')+'">'+H.poster('hero'+i, m, '16:9')+'</div>').join('') +
    (heroVid && safeUrl(heroVid.video_url) ? '<video class="hvid" muted loop playsinline autoplay preload="metadata" src="'+esc(safeUrl(heroVid.video_url))+'"></video>' : '') + '</div><div class="hshade"></div>' +
    '<div class="in hcopy">' + heroes.map((x,i) => '<div class="hslide'+(i===0?' on':'')+'"><p class="k">HOULALA.WIN・火辣辣 AI 影像工作室</p><h1>'+br(x.title)+'</h1><p class="lead">'+br(x.sub)+'</p></div>').join('') +
    '<div class="cta">' + (H.has.works() ? '<a class="btn hot" href="#portfolio">觀看作品</a>' : '<a class="btn hot" href="#services">了解服務</a>') + '<a class="btn" href="#book">預約品牌諮詢</a></div><div class="dots">'+heroes.map((x,i) => '<button aria-label="主視覺 '+(i+1)+'" data-hero="'+i+'" class="'+(i===0?'on':'')+'"></button>').join('')+'</div>' +
    (!pub ? '<span class="bdg demo hb">概念影片・預覽素材</span>' : '') + '</div></section>';
  if (shorts.length) h += sec('band dark', head('精選作品','短影音作品牆') + rail(shorts) + more('#reels','看所有短影音'));
  h += founderSplit();
  h += sec('band light', head('你是哪一種人','我們最常幫助的六種需求') + '<div class="needs">' + (c.needs||[]).map((n,i) => '<a class="need" href="#book" data-need="'+esc(n.t)+'"><span class="nn">'+String(i+1).padStart(2,'0')+'</span><b>'+esc(n.t)+'</b><p>'+esc(n.d)+'</p></a>').join('') + '</div>');
  h += sec('band dark', head('核心服務','四種讓你被看見的方式') + '<div class="svcs">' + (c.services||[]).map((s,i) => '<article class="svc'+(i%2?' flip':'')+'"><div class="sv">'+H.poster('svc'+i, s.motif, '16:9')+'</div><div><h3>'+esc(s.t)+'</h3><p>'+esc(s.d)+'</p>'+(H.has.works()?'<a class="more" href="#portfolio" data-cat="'+esc(s.t)+'">看相關作品 →</a>':'<a class="more" href="#book" data-need="'+esc(s.t)+'">諮詢這項服務 →</a>')+'</div></article>').join('') + '</div>', 'services');
  h += sec('band ember', head('每月一次','一小時訪談，一整個月的影音內容') + '<ol class="steps">' + (c.process||[]).map((p,i) => '<li><span>'+(i+1)+'</span><b>'+esc(p.t)+'</b><p>'+esc(p.d)+'</p></li>').join('') + '</ol>');
  const sc = (c.showcase||[])[2] || (c.showcase||[])[0];
  if (sc && H.has.showcase()) h += sec('band dark', head('AI 技術展示','看看 AI 能為你的影像做到什麼') + compareHTML(sc, 2) + more('#showcase','看全部 10 種展示'));
  const cs = (H.D.cases||[]).filter(itemSeenCase).slice(0,3);
  if (cs.length) h += sec('band light', head('案例故事','每一個案例，都是一個人的故事') + '<div class="cases">' + cs.map(caseCard).join('') + '</div>' + more('#cases','看所有案例'));
  const evs = (H.D.events||[]).filter(itemSeen).sort((a,b) => a.date < b.date ? 1 : -1);
  const next = evs.filter(e => e.date >= today()).slice(-1)[0];
  h += sec('band dark', head('火辣辣 AI 學院','分享會、工作坊與企業內訓') + '<div class="acad">' + evs.slice(0,2).map(eventCard).join('') + '</div>' + (next ? '<p class="note">下一場：'+esc(fmtDate(next.date))+'（預定）</p>' : '') + more('#events','看活動紀錄'));
  if (H.has.bts()) h += sec('band light', head('幕後花絮','每一支影片背後，\n都有一群認真說故事的人。') + btsWall(5) + more('#bts','看幕後製作'));
  if (!pub || c.pricing_confirmed) h += sec('band dark', head('價格與方案', '選一個適合你的開始') + plansHTML());
  else h += sec('band dark', head('價格與方案','方案內容與價格請洽詢') + '<a class="btn hot" href="#book">預約品牌諮詢</a>');
  const lf = c.life_film || {};
  h += '<section class="band film"><div class="letter">' + H.poster('lifefilm','film','16:9') + '<div class="lcopy"><p class="k">人生故事電影・'+esc(lf.status||'籌備中')+'</p><h2>'+br(lf.title)+'</h2><p class="lead">'+br(lf.sub)+'</p>'+(H.has.works()?'<a class="btn" href="#portfolio" data-cat="人生故事">了解人生故事電影</a>':'<a class="btn" href="#book">預約諮詢</a>')+'</div></div></section>';
  h += sec('band light', head('品牌發展歷程','從一個想法，到一個讓更多人被看見的品牌。') + journeyMini() + more('#journey','看完整歷程'));
  const tl = items(c.tools), kb = items(c.knowledge);
  if (tl.length) h += sec('band dark', head('免費 AI 工具','先自己動手試試看') + '<div class="tiles">' + tl.map(t => '<div class="tile"><b>'+esc(t.t)+'</b><p>'+esc(t.d)+'</p>'+(t.status?'<span class="bdg wait">'+esc(t.status)+'</span>':'')+'</div>').join('') + '</div>');
  if (kb.length) h += sec('band dark', head('AI 影音知識庫','把常見問題一次講清楚') + '<div class="tiles">' + kb.map(t => '<div class="tile"><b>'+esc(t.t)+'</b><p>'+esc(t.d)+'</p>'+(t.status?'<span class="bdg wait">'+esc(t.status)+'</span>':'')+'</div>').join('') + '</div>');
  h += sec('band light', head('常見問題','FAQ') + '<div class="faq">' + (c.faq||[]).map(f => '<details><summary>'+esc(f.q)+'</summary><p>'+br(f.a)+'</p></details>').join('') + '</div>');
  h += bookHTML();
  setMeta('', c.mission, '', null, '/');
  return h;
}
function founderSplit(){
  const c = C();
  const photo = safeUrl(c.founder_photo_url) ? '<img src="'+esc(safeUrl(c.founder_photo_url))+'" alt="'+esc(c.founder_name)+'">' : H.poster('founder-home','person','4:5');
  return '<section class="band founder-split"><div class="in fs"><div class="fsimg">'+photo+(!safeUrl(c.founder_photo_url) && H.mode !== 'public' ? '<span class="bdg wait">待上傳創辦人照片</span>' : '')+'</div><div class="fscopy"><p class="k">FOUNDER\'S STORY</p>'+paras(c.founder_home)+'<p class="sig"><b>'+esc(c.founder_name)+'</b><span>'+esc(c.founder_title_zh)+'</span></p><div class="cta"><a class="btn hot" href="#founder">閱讀完整故事</a>'+(c.founder_video_url || H.mode !== 'public' ? '<a class="btn" href="#founder-video">觀看創辦人訪談</a>' : '')+'</div></div></div></section>';
}
function plansHTML(){
  const c = C();
  return (H.mode !== 'public' && !c.pricing_confirmed ? '<p class="note">預覽：方案內容與價格尚未設定，請在後台「服務與方案」填寫並勾選「價格已確認」；未確認時正式網站只顯示「請洽詢」。</p>' : '') +
    '<div class="plans">' + (c.plans||[]).map((p,i) => '<div class="plan'+(i===1?' hl':'')+'"><b>'+esc(p.name)+'</b><p class="price">'+esc(p.price)+'</p><small>'+esc(p.note)+'</small><ul>'+(p.items||[]).map(x => '<li>'+esc(x)+'</li>').join('')+'</ul><a class="btn'+(i===1?' hot':'')+'" href="#book" data-need="'+esc(p.name)+'">選擇這個方案</a></div>').join('') + '</div>';
}
function btsWall(n){
  const b = (C().bts||[]).slice(0, n||99);
  return '<div class="wall">' + b.map((x,i) => '<button class="wt w'+(i%5)+'" data-lb="'+i+'">'+imgOr(x.img, 'bts'+i, ['person','studio','ai','face','studio','studio','stage','person','stage','film'][i%10], i%5===0?'16:9':'4:5', x.t)+'<span>'+esc(x.t)+'</span>'+(!safeUrl(x.img) && H.mode!=='public' ? '<i class="bdg demo">預覽素材</i>' : '')+'</button>').join('') + '</div>';
}
function journeyMini(){
  const j = (H.D.journey||[]).filter(itemSeenJ).sort((a,b) => a.order - b.order);
  return '<ol class="jmini">' + j.map(x => '<li class="'+x.state+'"><span>'+(x.date ? esc(fmtDate(x.date)) : (H.mode==='public'?'':'日期待補'))+'</span><b>'+esc(x.title)+'</b>'+(x.state==='planned'?'<em>預定</em>':'')+'</li>').join('') + '</ol>';
}
const itemSeenJ = (x) => !x.deleted_at && (H.mode !== 'public' || x.date || x.state === 'planned' || x.body);
const itemSeenCase = (x) => !x.deleted_at && (H.mode !== 'public' || (!x.is_demo && x.status === 'published'));
function caseCard(x){ return '<a class="case" href="#case-'+esc(x.slug)+'">'+imgOr(x.cover, x.id, x.motif, '16:9', x.title)+(x.is_demo && H.mode!=='public' ? '<span class="bdg demo">案例範本</span>' : '')+'<div><small>'+esc(x.template)+'</small><b>'+esc(x.title)+'</b></div></a>'; }
function eventCard(e){
  const up = e.date >= today();
  return '<a class="evc" href="#event-'+esc(e.id)+'">'+imgOr(e.cover, e.id, 'stage', '16:9', e.title)+'<div><span class="bdg '+(up?'hot':'')+'">'+(up?'預定':'已舉辦')+'</span><b>'+esc(e.title)+'</b><small>'+esc(fmtDate(e.date))+(e.place?' · '+esc(e.place):'')+'</small></div></a>';
}

/* ── 預約表單（帶入參考作品 ID） ── */
H.bookRef = ''; H.bookNeed = '';
function bookHTML(){
  const c = C(), ref = H.D.works.find(w => w.id === H.bookRef);
  return '<section class="band ember" id="book-sec"><div class="in book"><div>'+head('預約諮詢','讓我們一起，\n把你的故事變成影像。','留下聯絡方式，我們會在兩個工作天內與你聯繫。')+'</div><form id="bookf" class="form" novalidate>' +
    (ref ? '<div class="refbox">參考作品：<b>'+esc(ref.title)+'</b>（'+esc(ref.id)+'）<button type="button" id="clrref" aria-label="移除參考作品">✕</button></div>' : '') +
    '<label>姓名<input name="name" required autocomplete="name"></label><label>電話、LINE 或 Email<input name="contact" required></label>' +
    '<label>需求類型<select name="need"><option value="">請選擇</option>'+(c.needs||[]).map(n => '<option'+(H.bookNeed===n.t?' selected':'')+'>'+esc(n.t)+'</option>').join('')+(c.plans||[]).map(p => '<option'+(H.bookNeed===p.name?' selected':'')+'>'+esc(p.name)+'</option>').join('')+'</select></label>' +
    '<label>想做什麼樣的影片<textarea name="msg" rows="3"></textarea></label><label class="chk"><input type="checkbox" name="agree" required> 我同意火辣辣使用以上資料與我聯繫</label><button class="btn hot" type="submit">送出預約</button><p class="fmsg" role="status"></p></form></div></section>';
}
function bindBook(){
  const f = $('#bookf'); if (!f) return;
  $('#clrref')?.addEventListener('click', () => { H.bookRef = ''; render(); });
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); const d = Object.fromEntries(new FormData(f)); const m = $('.fmsg', f);
    if (!d.name || !d.contact || !d.agree) { m.textContent = '請填寫姓名、聯絡方式並勾選同意。'; return; }
    if (H.STATIC) { const ref = H.D.works.find(w => w.id === H.bookRef); contactBox(f, ['【HOULALA.WIN 預約諮詢】', '姓名：' + d.name, '聯絡方式：' + d.contact, d.need ? '需求：' + d.need : '', ref ? '參考作品：' + ref.title + '（' + ref.id + '）' : '', d.msg ? '想做的影片：' + d.msg : ''].filter(Boolean).join('\n')); return; }
    try { await H.put('leads', {id:H.uid('lead'), name:d.name, contact:d.contact, need:d.need, msg:d.msg, ref_work_id:H.bookRef, source:location.hash||'#', status:'new'}); f.reset(); m.textContent = '已收到預約，我們會盡快與你聯繫。' + (H.bookRef ? '（已附上你喜歡的參考作品）' : ''); H.bookRef = ''; }
    catch(err){ m.textContent = '目前無法送出（' + (err.code||'錯誤') + '），請改用社群私訊聯繫。'; }
  });
}

/* 正式網站沒有後端：把填好的內容整理成訊息，讓訪客一鍵私訊或複製 */
function contactBox(f, text){
  const c = C(), s = c.social || {}, ct = c.contact || {};
  const fb = /^https:\/\/www\.facebook\.com\/([^/?#]+)/.exec(s.facebook || '');
  const links = [fb ? '<a class="btn hot" target="_blank" rel="noopener" href="https://m.me/' + esc(fb[1]) + '">用 Facebook 私訊送出</a>' : '', ct.line && /^https:\/\//.test(ct.line) ? '<a class="btn" target="_blank" rel="noopener" href="' + esc(ct.line) + '">用 LINE 送出</a>' : '', ct.email ? '<a class="btn" href="mailto:' + esc(ct.email) + '?subject=' + encodeURIComponent('HOULALA.WIN 預約諮詢') + '&body=' + encodeURIComponent(text) + '">寄 Email</a>' : ''].filter(Boolean).join('');
  let box = f.parentElement.querySelector('.sendbox'); if (!box) { box = document.createElement('div'); box.className = 'sendbox'; f.after(box); }
  box.innerHTML = '<p><b>最後一步：</b>按「複製訊息」，再用下面的方式傳給我們。</p><pre></pre><div class="cta"><button class="btn" type="button" data-copy="x">複製訊息</button>' + links + '</div>' + (ct.email ? '<p class="note">Email：' + esc(ct.email) + '</p>' : '');
  box.querySelector('pre').textContent = text; box.querySelector('[data-copy]').dataset.copy = text;
  box.scrollIntoView({block:'nearest'});
}

/* ── 創辦人故事 ── */
function pageFounder(){
  const c = C(), pub = H.mode === 'public';
  const ph = safeUrl(c.founder_photo_url), phm = safeUrl(c.founder_photo_mobile_url) || ph;
  const vid = {id:'founder-v', motif:'person', aspect_ratio:'16:9', video_url:c.founder_video_url, subtitle_url:c.founder_video_subtitle, thumbnail_url:c.founder_video_poster, title:'創辦人訪談'};
  const short = {id:'founder-s', motif:'person', aspect_ratio:'9:16', video_url:c.founder_short_url, thumbnail_url:'', title:'創辦人短版介紹'};
  const fworks = H.works().filter(w => w.creator === 'Simon' || (w.tags||[]).includes('創辦人 Simon'));
  const ftl = (H.D.ftl||[]).filter(x => !x.deleted_at).sort((a,b) => a.order - b.order);
  let h = '<section class="fhero"><picture class="fhimg">'+(ph ? '<source media="(max-width:700px)" srcset="'+esc(phm)+'"><img src="'+esc(ph)+'" alt="'+esc(c.founder_name)+'">' : H.poster('founder-hero','person','16:9'))+'</picture><div class="fhshade"></div><div class="in fhcopy"><p class="k">FOUNDER\'S STORY・創辦人的故事</p><h1>'+br(c.founder_headline)+'</h1><p class="lead">'+br(c.founder_sub)+'</p><p class="sig"><b>'+esc(c.founder_name)+'</b><span>'+esc(c.founder_title)+'</span></p>'+(!ph && !pub ? '<span class="bdg wait">待上傳 Simon 真實形象照（桌面 16:9／手機 4:5）</span>' : '')+'</div></section>';
  h += sec('band dark', head('創辦人訪談','為什麼是火辣辣') + '<div class="fvid" id="founder-video"><div>'+H.media(vid,{controls:true,play:true,empty:false})+(c.founder_video_url?'':'<p class="note">'+(pub?'':'品牌動態封面：尚未提供真人訪談影片（建議 60～180 秒、16:9）。')+'</p>')+'</div><div>'+H.media(short,{controls:true,play:true,empty:false})+(c.founder_short_url?'':(pub?'':'<p class="note">9:16 短版介紹待匯入</p>'))+'</div></div><div class="fsum"><h3>內容摘要</h3><p>'+br(c.founder_video_summary)+'</p>'+(c.founder_transcript?'<details><summary>訪談逐字稿</summary><div>'+paras(c.founder_transcript)+'</div></details>':'')+'<div class="share">'+shareBtns(SITE+'/founder','創辦人的故事｜HOULALA.WIN')+'</div></div>');
  h += '<section class="band light story"><div class="in narrow">'+(!c.founder_story_confirmed && !pub ? '<span class="bdg wait">品牌草稿・待本人確認</span>' : '')+'<div class="storytext">'+paras(c.founder_story)+'</div></div></section>';
  h += sec('band dark', head('經歷時間軸','一路走到火辣辣') + '<ol class="ftl">' + ftl.map((x,i) => '<li><div class="fy">'+(x.year?esc(x.year):(pub?'':'<span class="dim">年份待補</span>'))+'</div><div class="fb"><span class="nn">'+String(i+1).padStart(2,'0')+'</span><h3>'+esc(x.title)+'</h3>'+(x.body?'<p>'+br(x.body)+'</p>':(pub?'':'<p class="dim">故事內容待補</p>'))+(safeUrl(x.img)?'<img src="'+esc(safeUrl(x.img))+'" alt="'+esc(x.title)+'" loading="lazy">':'')+(/^https:\/\//.test(x.link||'')?'<a class="more" href="'+esc(x.link)+'" target="_blank" rel="noopener">相關連結 ↗</a>':'')+'</div></li>').join('') + '</ol>');
  h += '<section class="beliefs">' + (c.beliefs||[]).map((b,i) => '<div class="bl">'+H.poster('belief'+i, ['person','stage','film'][i%3], '16:9')+'<p>'+esc(b)+'</p></div>').join('') + '</section>';
  if (fworks.length) h += sec('band dark', head('創辦人作品','Simon 製作的短影音') + rail(fworks) + more('#portfolio','看作品集'));
  h += sec('band ember', '<h2 class="big">'+br(c.founder_cta)+'</h2><div class="cta"><a class="btn" href="#portfolio">觀看我的作品</a><a class="btn" href="#top">了解火辣辣</a><a class="btn hot" href="#book">預約品牌諮詢</a></div>' + socialRow());
  setMeta("創辦人的故事", (c.founder_sub||'').replace(/\n/g,''), '', {'@context':'https://schema.org','@type':'ProfilePage',mainEntity:{'@type':'Person',name:c.founder_name,jobTitle:c.founder_title,sameAs:Object.values(c.social||{}).filter(Boolean)}}, '/founder');
  return h;
}
function socialRow(){ const s = C().social || {}; const L = [['facebook','Facebook'],['youtube','YouTube'],['instagram','Instagram'],['threads','Threads']].filter(([k]) => /^https:\/\//.test(s[k]||'')); return L.length ? '<p class="social">' + L.map(([k,n]) => '<a href="'+esc(s[k])+'" target="_blank" rel="noopener">'+n+' ↗</a>').join('') + '</p>' : ''; }
function shareBtns(url, text){
  const u = encodeURIComponent(url), t = encodeURIComponent(text);
  return '<a class="sb" target="_blank" rel="noopener" href="https://social-plugins.line.me/lineit/share?url='+u+'">LINE</a><a class="sb" target="_blank" rel="noopener" href="https://www.facebook.com/sharer/sharer.php?u='+u+'">Facebook</a><a class="sb" target="_blank" rel="noopener" href="https://www.threads.net/intent/post?text='+t+'%20'+u+'">Threads</a><button class="sb" data-copy="'+esc(url)+'">複製連結</button>';
}

/* ── 作品集 ── */
H.pf = {cat:'全部', q:'', year:'', sort:'order'};
function pageWorks(){
  const ws = H.works(), f = H.pf;
  const years = [...new Set(ws.map(w => (w.production_date||w.published_at||'').slice(0,4)).filter(Boolean))].sort().reverse();
  const filtered = ws.filter(w => (f.cat === '全部' || w.category === f.cat || (w.tags||[]).includes(f.cat) || (f.cat === '創辦人 Simon' && w.creator === 'Simon')) && (!f.q || (w.title + w.subtitle + w.description + (w.tags||[]).join(' ')).toLowerCase().includes(f.q.toLowerCase())) && (!f.year || (w.production_date||w.published_at||'').startsWith(f.year)))
    .sort((a,b) => f.sort === 'new' ? String(b.production_date||b.published_at||'').localeCompare(String(a.production_date||a.published_at||'')) : f.sort === 'old' ? String(a.production_date||'9').localeCompare(String(b.production_date||'9')) : (a.display_order - b.display_order));
  const feat = ws.filter(w => w.featured).slice(0, 3);
  let h = '<section class="pfhead"><div class="in">'+head('PORTFOLIO','影音作品中心','短影音、品牌影片、AI 數位人、活動紀錄與人生故事。')+'</div></section>';
  if (feat.length) h += '<section class="feat"><div class="fscroll" id="featrail">' + feat.map(w => '<article class="fslide"><a href="#work-'+esc(w.slug)+'" class="fsm">'+H.media(Object.assign({}, w, {aspect_ratio:'16:9'}),{muted:true,loop:true,empty:true})+'</a><div class="fsc"><p class="k">Featured Production・本月精選</p>'+H.badge(w)+'<h2>'+esc(w.title)+'</h2><p>'+esc(w.subtitle || w.description || '')+'</p><small>'+esc(w.service_type)+(w.duration?' · '+fmtDur(w.duration):'')+'</small><div class="cta"><a class="btn hot" href="#work-'+esc(w.slug)+'">觀看作品</a><a class="btn" href="#book" data-ref="'+esc(w.id)+'">製作同類型影片</a></div></div></article>').join('') + '</div>'+(feat.length>1?'<div class="fnav"><button data-fs="-1" aria-label="上一支">←</button><button data-fs="1" aria-label="下一支">→</button></div>':'')+'</section>';
  h += '<section class="band dark"><div class="in"><div class="filters"><div class="chips">' + ['全部'].concat(H.CATS).map(c => '<button class="chip'+(f.cat===c?' on':'')+'" data-cat="'+esc(c)+'">'+esc(c)+'</button>').join('') + '</div><div class="frow"><input id="pfq" type="search" placeholder="搜尋作品" value="'+esc(f.q)+'" aria-label="搜尋作品"><select id="pfy" aria-label="年份"><option value="">全部年份</option>'+years.map(y => '<option'+(f.year===y?' selected':'')+'>'+y+'</option>').join('')+'</select><select id="pfs" aria-label="排序"><option value="order">精選排序</option><option value="new"'+(f.sort==='new'?' selected':'')+'>最新優先</option><option value="old"'+(f.sort==='old'?' selected':'')+'>最早優先</option></select></div></div>';
  const filtering = f.cat !== '全部' || f.q || f.year || f.sort !== 'order';
  if (filtering) h += '<p class="count">'+filtered.length+' 件作品</p><div class="grid">' + filtered.map(w => card(w)).join('') + '</div>' + (!filtered.length ? '<p class="empty">沒有符合條件的作品。</p>' : '');
  else {
    const groups = [['短影音精選', w => vert(w) && w.category !== 'AI 數位人', '#reels'], ['完整品牌影片', w => !vert(w) && ['企業形象','專業知識','業務行銷','房地產','金融理財','AI 教學'].includes(w.category)], ['AI 數位人作品', w => w.category === 'AI 數位人'], ['課程與活動紀錄', w => w.category === '活動紀錄'], ['人生故事電影', w => w.category === '人生故事']];
    groups.forEach(([t, fn, link]) => { const l = ws.filter(fn); if (l.length) h += '<div class="grp"><h2>'+esc(t)+(t==='人生故事電影'&&H.mode!=='public'?' <span class="bdg wait">籌備中</span>':'')+'</h2>'+rail(l)+(link?more(link,'沉浸式瀏覽'):'')+'</div>'; });
  }
  h += '</div></section>';
  setMeta('影音作品集','火辣辣 AI 影像工作室的短影音、品牌影片、AI 數位人與活動紀錄作品。','',{'@context':'https://schema.org','@type':'CollectionPage',name:'影音作品集',url:SITE+'/portfolio'},'/portfolio');
  return h;
}

/* ── 作品詳細頁（永久網址 /portfolio/[slug]） ── */
function pageWork(slug){
  const w = H.D.works.find(x => x.slug === slug && !x.deleted_at);
  if (!w || (H.mode === 'public' && !H.isPublic(w) && w.visibility !== 'unlisted')) return notFound();
  const rel = H.works().filter(x => x.id !== w.id && (x.category === w.category || (x.tags||[]).some(t => (w.tags||[]).includes(t)))).slice(0, 6);
  const url = SITE + '/portfolio/' + w.slug;
  const rows = [['發布日期', fmtDate(w.published_at || w.production_date)], ['影片長度', fmtDur(w.duration)], ['影片比例', w.aspect_ratio], ['製作類型', w.service_type], ['產業別', w.industry], ['分類', w.category]].filter(r => r[1]);
  const blocks = [['作品背景', w.background], ['客戶需求', w.need], ['創意策略', w.strategy], ['製作方式', w.method], ['AI 技術應用', w.ai_tech]].filter(b => b[1]);
  let h = '<section class="wk"><div class="in wkg"><div class="wkm">'+H.media(w,{controls:true,play:true})+'</div><div class="wkc">'+H.badge(w)+'<p class="k">'+esc(w.category)+'</p><h1>'+esc(w.title)+'</h1>'+(w.subtitle?'<p class="lead">'+esc(w.subtitle)+'</p>':'')+(w.description?'<p>'+br(w.description)+'</p>':'')+'<dl class="spec">'+rows.map(r => '<div><dt>'+r[0]+'</dt><dd>'+esc(r[1])+'</dd></div>').join('')+'</dl><div class="cta"><a class="btn hot" href="#book" data-ref="'+esc(w.id)+'">我也想製作這樣的影片</a></div><div class="share">'+shareBtns(url, w.title)+'</div></div></div></section>';
  if (blocks.length || w.transcript) h += sec('band light', '<div class="narrow">' + blocks.map(b => '<h2 class="h3">'+b[0]+'</h2><p>'+br(b[1])+'</p>').join('') + (w.transcript ? '<details class="ts"><summary>影片逐字稿</summary><div>'+paras(w.transcript)+'</div></details>' : '') + '</div>');
  else if (H.mode !== 'public') h += sec('band light', '<div class="narrow"><p class="dim">作品背景、客戶需求、創意策略、製作方式、AI 技術應用與逐字稿尚未填寫，可在後台「影音管理」編輯。</p></div>');
  if (rel.length) h += sec('band dark', head('相關作品','你可能也喜歡') + rail(rel));
  const svc = (C().services||[]).find(s => (w.service_type||'').includes(s.t.slice(0,2))) || (C().services||[])[0];
  if (svc) h += sec('band ember', '<p class="k">相關服務</p><h2>'+esc(svc.t)+'</h2><p class="lead">'+esc(svc.d)+'</p><a class="btn" href="#book" data-ref="'+esc(w.id)+'">預約製作</a>');
  const ld = {'@context':'https://schema.org','@type':'VideoObject',name:w.title,description:w.seo_description||w.description||w.subtitle||w.title,thumbnailUrl:[w.og_image||w.thumbnail_url||''].filter(x => /^https:/.test(x)),uploadDate:w.published_at||w.production_date||undefined,duration:w.duration?'PT'+Math.floor(w.duration/60)+'M'+Math.round(w.duration%60)+'S':undefined,contentUrl:/^https:/.test(w.video_url)?w.video_url:undefined,embedUrl:url};
  setMeta(w.seo_title || w.title, w.seo_description || w.description || w.subtitle, w.og_image || w.thumbnail_url, ld, '/portfolio/' + w.slug);
  return h;
}
function comingSoon(){ setMeta('影音作品集'); return sec('band dark', '<p class="k">PORTFOLIO</p><h1>作品陸續上線中</h1><p class="lead">第一批作品正在製作與取得授權，完成後會在這裡公開。想先聊聊你的影片需求嗎？</p><div class="cta"><a class="btn hot" href="#book">預約品牌諮詢</a><a class="btn" href="#founder">認識創辦人</a></div>'); }
function notFound(){ setMeta('找不到頁面'); return sec('band dark', '<h1>找不到這個頁面</h1><p class="lead">作品可能尚未公開或已下架。</p><a class="btn hot" href="#portfolio">回作品集</a>'); }

/* ── HOULALA REELS ── */
const reelList = () => { const l = H.works().filter(vert); return l.filter(w => w.video_url).concat(l.filter(w => !w.video_url)); };
function pageReels(){
  const rs = reelList();
  const mobile = matchMedia('(max-width:700px)').matches;
  setMeta('HOULALA REELS 火辣辣影音精選','沉浸式瀏覽火辣辣的直式短影音作品。','',{'@context':'https://schema.org','@type':'CollectionPage',name:'HOULALA REELS',url:SITE+'/reels'},'/reels');
  if (mobile) return '<div class="feedpage">' + feedHTML(rs) + '</div>';
  return '<section class="band dark reels"><div class="in">'+head('HOULALA REELS','火辣辣影音精選','滑鼠移入預覽，點擊進入沉浸式播放。')+'<div class="rgrid">' + rs.map((w,i) => '<button class="card c9x16 rc" data-reel="'+i+'">'+H.media(w,{muted:true,loop:true,empty:true})+H.badge(w)+'<div class="ci"><b>'+esc(w.title)+'</b><small>'+meta(w)+'</small></div></button>').join('') + '</div></div></section>';
}
function feedHTML(list){
  return '<div class="feed">' + list.map(w => '<article class="fd" data-id="'+esc(w.id)+'">'+H.media(w,{loop:true})+H.badge(w)+'<div class="fdui"><button class="fdmute" aria-label="切換靜音">🔇</button><div class="fdinfo"><b>'+esc(w.title)+'</b><small>'+[w.subtitle||'', w.category, w.service_type, fmtDate(w.published_at||w.production_date)].filter(Boolean).map(esc).join('・')+'</small><div class="fdbtn"><a class="btn hot sm" href="#book" data-ref="'+esc(w.id)+'">我也想製作這樣的影片</a><a class="btn sm" href="#work-'+esc(w.slug)+'">作品詳情</a><button class="btn sm" data-copy="'+esc(SITE+'/portfolio/'+w.slug)+'">分享</button></div></div><div class="fdbar"><i></i></div></div>'+(w.video_url?'':'<p class="fdwait">'+(H.mode==='public'?'':'影片待匯入')+'</p>')+'</article>').join('') + '</div>';
}
function bindFeed(root){
  const feed = $('.feed', root); if (!feed) return;
  let muted = true;
  const io = new IntersectionObserver((ents) => ents.forEach(en => {
    const v = $('video', en.target);
    if (!v) return;
    if (en.isIntersecting && en.intersectionRatio > .6) { loadVid(v); v.muted = muted; v.play().catch(() => { v.muted = true; v.play().catch(()=>{}); }); const nx = en.target.nextElementSibling && $('video', en.target.nextElementSibling); if (nx && !nx.src) { nx.preload = 'metadata'; loadVid(nx); } }
    else if (!v.paused) v.pause();
  }), {root: feed.closest('.overlay') ? feed : null, threshold:[0, .6, 1]});
  $$('.fd', feed).forEach(fd => {
    io.observe(fd);
    const v = $('video', fd), bar = $('.fdbar i', fd);
    if (v) { v.addEventListener('timeupdate', () => { if (v.duration) bar.style.width = (v.currentTime / v.duration * 100) + '%'; }); $('.media', fd).addEventListener('click', () => v.paused ? v.play().catch(()=>{}) : v.pause()); }
    $('.fdmute', fd).addEventListener('click', (e) => { muted = !muted; $$('video', feed).forEach(x => x.muted = muted); $$('.fdmute', feed).forEach(b => b.textContent = muted ? '🔇' : '🔊'); });
  });
  H.feedIO = io;
}
function openFeed(i){
  const rs = reelList();
  const ov = document.createElement('div'); ov.className = 'overlay'; ov.setAttribute('role','dialog'); ov.setAttribute('aria-label','沉浸式播放');
  ov.innerHTML = '<button class="ovx" aria-label="關閉">✕</button>' + feedHTML(rs);
  document.body.appendChild(ov); document.body.classList.add('lock');
  bindFeed(ov);
  const t = $$('.fd', ov)[i]; if (t) t.scrollIntoView({block:'start'});
  const close = () => { stopAll(); H.feedIO && H.feedIO.disconnect(); ov.remove(); document.body.classList.remove('lock'); document.removeEventListener('keydown', key); };
  const key = (e) => { if (e.key === 'Escape') close(); if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const f = $('.feed', ov); f.scrollBy({top: (e.key==='ArrowDown'?1:-1) * f.clientHeight, behavior:'smooth'}); } };
  $('.ovx', ov).addEventListener('click', close); document.addEventListener('keydown', key);
  ov.addEventListener('click', (e) => { if (e.target.closest('a[href^="#"]')) close(); });
  $('.ovx', ov).focus();
}

/* ── 客戶案例 ── */
function pageCases(){
  const cs = (H.D.cases||[]).filter(itemSeenCase).sort((a,b) => a.order - b.order);
  setMeta('客戶案例','火辣辣 AI 影像工作室的客戶案例研究。','',null,'/cases');
  return '<section class="pfhead"><div class="in">'+head('CASE STUDIES','客戶案例研究','每一個案例，以完整人物故事呈現。')+'</div></section>' + sec('band light', (H.mode!=='public'?'<p class="note">目前為 6 種案例範本，尚無真實客戶案例；正式模式不會顯示範本。客戶名稱、Logo 與成效數字預設不公開，取得真實資料與展示許可後才會顯示。</p>':'') + (cs.length ? '<div class="cases">' + cs.map(caseCard).join('') + '</div>' : '<p class="empty">案例整理中，歡迎先看看作品集。</p>' + more('#portfolio','作品集')));
}
function pageCase(slug){
  const x = (H.D.cases||[]).find(c => c.slug === slug);
  if (!x || !itemSeenCase(x)) return notFound();
  const show = x.show || {};
  const metrics = [['views','觀看數'],['reach','觸及量'],['inquiries','詢問量'],['deals','成交數'],['video_count','影片數量']].filter(([k]) => show[k] && x[k]);
  const ws = (x.work_ids||[]).map(id => H.D.works.find(w => w.id === id)).filter(w => w && seen(w));
  let h = '<section class="chero">'+imgOr(x.cover, x.id, x.motif, '16:9', x.title)+'<div class="fhshade"></div><div class="in fhcopy"><p class="k">'+esc(x.template)+'</p><h1>'+esc(show.client_name && x.client_name ? x.client_name : x.title)+'</h1>'+(x.is_demo && H.mode!=='public'?'<span class="bdg demo">案例範本・非真實客戶</span>':'')+'</div></section>';
  h += '<section class="band light"><div class="in narrow">' + (x.sections||[]).map((s,i) => {
    let body = s.body ? paras(s.body) : (H.mode==='public' ? '' : '<p class="dim">範本欄位：取得客戶資料與授權後填寫。</p>');
    if (s.h === '製作完成的影片' && ws.length) body += rail(ws);
    if (s.h === '實際成效') body = metrics.length ? '<div class="kpis">' + metrics.map(([k,n]) => '<div><b>'+esc(x[k])+'</b><span>'+n+'</span></div>').join('') + '</div>' : (H.mode==='public' ? '' : '<p class="dim">成效數字預設不公開，取得真實資料與展示許可後才會顯示。</p>');
    if (s.h === '客戶回饋') body = show.review && x.review ? '<blockquote>'+br(x.review)+'</blockquote>' : (H.mode==='public' ? '' : '<p class="dim">客戶評價需取得同意後才顯示。</p>');
    if (s.h === '預約同類型服務') body = '<a class="btn hot" href="#book" data-need="'+esc(x.template)+'">預約同類型服務</a>';
    return body ? '<div class="cs"><span class="nn">'+String(i+1).padStart(2,'0')+'</span><h2 class="h3">'+esc(s.h)+'</h2>'+body+'</div>' : '';
  }).join('') + '</div></section>';
  setMeta(x.title, x.template + '案例', '', null, '/cases/' + x.slug);
  return h;
}

/* ── 幕後製作花絮 ── */
let flowI = 0;
function pageBts(){
  const c = C(), fl = c.bts_flow || [];
  setMeta('幕後製作花絮','每一支影片背後，都有一群認真說故事的人。','',null,'/behind-the-scenes');
  return '<section class="btshero">'+H.poster('btshero','studio','16:9')+'<div class="fhshade"></div><div class="in fhcopy"><p class="k">BEHIND THE SCENES</p><h1>每一支影片背後，<br>都有一群認真說故事的人。</h1></div></section>' +
    sec('band dark', head('製作現場','從訪談到交付的十個片刻') + btsWall()) +
    sec('band light', head('製作流程比較','從原始訪談到正式成品') + '<div class="flow"><div class="ftabs" role="tablist">' + fl.map((x,i) => '<button role="tab" class="'+(i===flowI?'on':'')+'" data-flow="'+i+'"><span>'+(i+1)+'</span>'+esc(x.t)+'</button>').join('') + '</div>' + (fl[flowI] ? '<div class="fpanel">'+imgOr(fl[flowI].img, 'flow'+flowI, ['person','ai','film','studio','film'][flowI], '16:9', fl[flowI].t)+'<div><h3>'+esc(fl[flowI].t)+'</h3><p>'+esc(fl[flowI].d)+'</p>'+(!safeUrl(fl[flowI].img)&&H.mode!=='public'?'<span class="bdg demo">預覽素材</span>':'')+'</div></div>' : '') + '</div>');
}
function lightbox(i){
  const b = C().bts || []; let k = i;
  const ov = document.createElement('div'); ov.className = 'overlay lb'; ov.setAttribute('role','dialog');
  const draw = () => { const x = b[k]; ov.innerHTML = '<button class="ovx" aria-label="關閉">✕</button><figure>'+imgOr(x.img, 'bts'+k, ['person','studio','ai','face','studio','studio','stage','person','stage','film'][k%10], '16:9', x.t)+'<figcaption>'+(k+1)+' / '+b.length+'　'+esc(x.t)+'</figcaption></figure><button class="lbp" aria-label="上一張">←</button><button class="lbn" aria-label="下一張">→</button>'; $('.ovx',ov).onclick = close; $('.lbp',ov).onclick = () => { k = (k + b.length - 1) % b.length; draw(); }; $('.lbn',ov).onclick = () => { k = (k + 1) % b.length; draw(); }; $('.ovx',ov).focus(); };
  const key = (e) => { if (e.key === 'Escape') close(); if (e.key === 'ArrowRight') { k = (k+1)%b.length; draw(); } if (e.key === 'ArrowLeft') { k = (k+b.length-1)%b.length; draw(); } };
  const close = () => { ov.remove(); document.removeEventListener('keydown', key); };
  document.addEventListener('keydown', key); document.body.appendChild(ov); draw();
}

/* ── AI 技術展示：左右拖曳比較 ── */
function compareHTML(x, i){
  const one = (url, side) => safeUrl(url) ? (/\.(mp4|webm|mov)(\?|$)/i.test(url) || url.startsWith('/_blob/') && x[side+'_is_video'] ? '<video muted loop playsinline preload="none" data-src="'+esc(safeUrl(url))+'"></video>' : '<img src="'+esc(safeUrl(url))+'" alt="">') : H.poster('cmp'+i+side, side === 'before' ? 'person' : ['face','face','studio','studio','studio','ai','film','ai','ai','film'][i%10], '16:9');
  return '<div class="cmp" data-cmp style="--p:50%"><div class="cl">'+one(x.before,'before')+'<span class="cla">'+esc(x.a)+'</span></div><div class="cr">'+one(x.after,'after')+'<span class="cra">'+esc(x.b)+'</span></div><div class="ch" aria-hidden="true"></div><input type="range" min="0" max="100" value="50" aria-label="拖曳比較'+esc(x.a)+'與'+esc(x.b)+'">'+(!x.before && !x.after && H.mode!=='public' ? '<span class="bdg demo">示意畫面</span>' : '')+'</div>';
}
let scI = 0;
function pageShowcase(){
  const s = C().showcase || [], x = s[scI] || s[0];
  setMeta('AI 技術展示中心','看看 AI 能為你的影像做到什麼。','',null,'/showcase');
  return '<section class="pfhead"><div class="in">'+head('AI SHOWCASE','看看 AI 能為你的影像做到什麼。','原始素材與成品對照，左右拖曳比較。')+'</div></section>' +
    '<section class="band dark"><div class="in scg"><nav class="sclist" aria-label="展示項目">' + s.map((y,i) => '<button class="'+(i===scI?'on':'')+'" data-sc="'+i+'"><span>'+String(i+1).padStart(2,'0')+'</span>'+esc(y.t)+'</button>').join('') + '</nav><div class="scmain">' + (x ? compareHTML(x, scI) + '<div class="scbtn"><button class="btn sm" data-ab="0">看原始素材</button><button class="btn sm" data-ab="100">看成品</button><button class="btn sm" data-sync>同步播放</button></div><div class="scinfo"><h2>'+esc(x.t)+'</h2><h3>技術原理</h3><p>'+esc(x.how)+'</p><h3>適用服務</h3><p>'+esc(x.fit)+'</p>'+(x.limit?'<h3>限制</h3><p>'+esc(x.limit)+'</p>':'')+'<p class="note">具身分辨識的人像與聲音，必須取得本人授權才能使用。</p></div>' : '') + '</div></div></section>';
}

/* ── 品牌發展歷程 ── */
function pageJourney(){
  const j = (H.D.journey||[]).filter(itemSeenJ).sort((a,b) => a.order - b.order);
  setMeta('品牌發展歷程','從一個想法，到一個讓更多人被看見的品牌。','',null,'/journey');
  return '<section class="pfhead"><div class="in">'+head('OUR JOURNEY','從一個想法，\n到一個讓更多人被看見的品牌。')+'</div></section>' + sec('band dark', '<ol class="jt">' + j.map(x => '<li class="'+x.state+'"><div class="jd">'+(x.date?esc(fmtDate(x.date)):(H.mode==='public'?'':'<span class="dim">日期待補</span>'))+'</div><div class="jb"><h3>'+esc(x.title)+(x.state==='planned'?' <span class="bdg hot">預定</span>':x.state==='done'?' <span class="bdg ok">已完成</span>':'')+'</h3>'+(x.body?'<p>'+br(x.body)+'</p>':'')+(safeUrl(x.img)?'<img src="'+esc(safeUrl(x.img))+'" alt="" loading="lazy">':'')+(x.link?(/^#/.test(x.link)?'<a class="more" href="'+esc(x.link)+'">延伸閱讀 →</a>':/^https:\/\//.test(x.link)?'<a class="more" target="_blank" rel="noopener" href="'+esc(x.link)+'">延伸連結 ↗</a>':''):'')+'</div></li>').join('') + '</ol>');
}

/* ── 活動紀錄 ── */
function pageEvents(){
  const evs = (H.D.events||[]).filter(itemSeen).sort((a,b) => a.date < b.date ? 1 : -1);
  const up = evs.filter(e => e.date >= today()), past = evs.filter(e => e.date < today());
  setMeta('活動紀錄與課程實績','火辣辣 AI 分享會、工作坊與課程紀錄。','',null,'/events/archive');
  return '<section class="pfhead"><div class="in">'+head('EVENTS','活動紀錄與課程實績')+'</div></section>' + sec('band dark', (up.length ? '<h2>即將舉辦</h2><div class="acad">' + up.map(eventCard).join('') + '</div>' : '') + (past.length ? '<h2>歷史活動</h2><div class="acad">' + past.map(eventCard).join('') + '</div>' : ''));
}
function pageEvent(id){
  const e = (H.D.events||[]).find(x => x.id === id);
  if (!e || !itemSeen(e)) return notFound();
  const up = e.date >= today(), pub = H.mode === 'public';
  const slot = (arr, n, key, ratio, label) => { const a = (arr||[]).filter(u => safeUrl(u)); const out = a.map((u,i) => '<figure>'+'<img src="'+esc(safeUrl(u))+'" alt="'+esc(label)+(i+1)+'" loading="lazy"></figure>'); if (!pub) for (let i = a.length; i < n; i++) out.push('<figure class="slot">'+H.poster(key+i, 'stage', ratio)+'<figcaption>'+esc(label)+' '+(i+1)+'・待匯入</figcaption></figure>'); return out.join(''); };
  const hl = {id:e.id+'-hl', motif:'stage', aspect_ratio:'16:9', video_url:e.highlight_url, title:'活動精華'};
  const full = {id:e.id+'-full', motif:'stage', aspect_ratio:'16:9', video_url:e.full_url, title:'完整活動影片'};
  const info = [['日期', fmtDate(e.date) + (up ? '（預定）' : '')], ['時間', e.time], ['地點', e.place], ['主題', e.theme], ['講師', e.speaker], ['費用', e.fee], ['名額', e.seats]].map(([k,v]) => [k, v || (pub ? '' : '待公布')]).filter(r => r[1]);
  let h = '<section class="chero">'+imgOr(e.cover, e.id, 'stage', '16:9', e.title)+'<div class="fhshade"></div><div class="in fhcopy"><p class="k">'+(up?'即將舉辦・預定':'活動回顧')+'</p><h1>'+esc(e.title)+'</h1><p class="lead">'+esc(fmtDate(e.date))+(e.place?'・'+esc(e.place):'')+'</p></div></section>';
  h += '<section class="band dark"><div class="in evg"><div><dl class="spec">'+info.map(r => '<div><dt>'+r[0]+'</dt><dd>'+esc(r[1])+'</dd></div>').join('')+'</dl>'+(e.summary?'<p>'+br(e.summary)+'</p>':'')+'</div><div>'+((e.highlight_url||!pub) ? '<h3>活動精華（30～45 秒）</h3>'+H.media(hl,{controls:true,play:true}) : '')+'</div></div></section>';
  if (up && e.signup_open) h += '<section class="band ember"><div class="in book"><div>'+head('報名','報名 '+e.title)+'<p>時間、地點、費用與名額以本頁公布為準'+(e.time&&e.place?'':'（尚未公布的項目會另行通知）')+'。</p></div><form id="signf" class="form"><label>姓名<input name="name" required></label><label>電話或 Email<input name="contact" required></label><label>人數<input name="n" type="number" min="1" value="1" inputmode="numeric"></label><label class="chk"><input type="checkbox" name="agree" required> 我同意主辦單位使用以上資料聯繫我</label><button class="btn hot">送出報名</button><p class="fmsg" role="status"></p></form></div></section>';
  if (!up) {
    const blk = (t, html, cls) => html ? '<h2>' + t + '</h2><div class="pgrid' + (cls||'') + '">' + html + '</div>' : '';
    const pics = blk('現場照片', slot(e.photos, 12, e.id+'p', '4:5', '活動照片')) + blk('講師', slot(e.speaker_photos, 3, e.id+'s', '4:5', '講師照片'), ' three') + blk('教學投影片與作品', slot(e.slides, 3, e.id+'d', '16:9', '投影片'), ' three');
    if (pics || e.review || (e.testimonials||[]).length || !pub) h += sec('band light', pics + (e.review ? '<h2>活動回顧</h2>'+paras(e.review) : '') + ((e.testimonials||[]).length ? '<h2>學員心得</h2><div class="tiles">' + e.testimonials.map(t => '<blockquote>'+br(t)+'</blockquote>').join('') + '</div>' : (pub ? '' : '<h2>學員心得</h2><p class="dim">學員心得需取得本人同意後才會展示。</p>')));
    if (e.full_url || !pub) h += sec('band dark', '<h2>完整活動影片</h2>' + H.media(full,{controls:true,play:true}));
    const nxt = (H.D.events||[]).filter(x => itemSeen(x) && x.date >= today()).sort((a,b) => a.date > b.date ? 1 : -1)[0];
    if (nxt) h += sec('band ember', '<p class="k">下一場活動</p><h2>'+esc(nxt.title)+'</h2><p class="lead">'+esc(fmtDate(nxt.date))+'（預定）</p><a class="btn" href="#event-'+esc(nxt.id)+'">查看與報名</a>');
  }
  setMeta(e.title, e.summary, '', {'@context':'https://schema.org','@type':'Event',name:e.title,startDate:e.date,eventStatus:'https://schema.org/EventScheduled',location:e.place?{'@type':'Place',name:e.place}:undefined,organizer:{'@type':'Organization',name:'HOULALA.WIN 火辣辣 AI 影像工作室'}}, '/events/archive/' + e.id);
  return h;
}
function bindSign(id){
  const f = $('#signf'); if (!f) return;
  f.addEventListener('submit', async (ev) => { ev.preventDefault(); const d = Object.fromEntries(new FormData(f)); const m = $('.fmsg', f); if (!d.name || !d.contact || !d.agree) { m.textContent = '請填寫姓名、聯絡方式並勾選同意。'; return; }
    if (H.STATIC) { const e = (H.D.events||[]).find(x => x.id === id) || {}; contactBox(f, ['【HOULALA.WIN 活動報名】', '活動：' + (e.title||'') + '（' + fmtDate(e.date) + '）', '姓名：' + d.name, '聯絡方式：' + d.contact, '人數：' + (d.n||1)].join('\n')); return; }
    try { await H.put('leads', {id:H.uid('signup'), name:d.name, contact:d.contact, n:+d.n||1, event_id:id, need:'活動報名', status:'new'}); f.reset(); m.textContent = '報名已送出，我們會再通知你活動細節。'; } catch(err){ m.textContent = '目前無法送出，請稍後再試。'; } });
}

/* ── 路由（網站上的 /founder 在預覽版中以 #founder 表示） ── */
const ROUTES = {'':pageHome, top:pageHome, services:pageHome, founder:pageFounder, 'founder-video':pageFounder, portfolio:pageWorks, reels:pageReels, cases:pageCases, bts:pageBts, showcase:pageShowcase, journey:pageJourney, events:pageEvents, book:pageHome};
H.ROUTES = ROUTES;
H.PATHS = {'':'/', founder:'/founder', portfolio:'/portfolio', reels:'/reels', cases:'/cases', bts:'/behind-the-scenes', showcase:'/showcase', journey:'/journey', events:'/events/archive', 'admin-media':'/admin/media', 'admin-content':'/admin/content', 'admin-checklist':'/admin/assets-checklist', 'admin-leads':'/admin/leads', 'admin-guide':'/admin/guide'};
let lastRoute = null;
function render(){
  const r = location.hash.slice(1);
  stopAll(); H.feedIO && H.feedIO.disconnect();
  const app = $('#app'); let html;
  const isAdmin = r.startsWith('admin');
  document.body.classList.toggle('is-adm', isAdmin);
  const gate = {portfolio:'works', reels:'reels', showcase:'showcase', bts:'bts', cases:'cases'}[r];
  if (isAdmin && !H.adminPage) html = notFound();
  else if (gate && !H.has[gate]()) html = r === 'portfolio' || r === 'reels' ? comingSoon() : notFound();
  else if (isAdmin && H.adminPage) html = H.adminPage(r);
  else if (r.startsWith('work-')) html = pageWork(r.slice(5));
  else if (r.startsWith('case-')) html = pageCase(r.slice(5));
  else if (r.startsWith('event-')) html = pageEvent(r.slice(6));
  else html = (ROUTES[r] || pageHome)();
  app.innerHTML = html;
  $$('#nav a').forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + r));
  $$('.modeseg button').forEach(b => b.classList.toggle('on', b.dataset.mode === H.mode));
  if ($('#modebar')) $('#modebar').hidden = H.mode !== 'preview' || isAdmin;
  if ($('#pubbar')) $('#pubbar').hidden = H.mode !== 'public' || isAdmin;
  $$('[data-req]').forEach(a => { a.hidden = !(H.has[a.dataset.req] && H.has[a.dataset.req]()); });
  const sn = $('#storenote'); if (sn) sn.textContent = H.dbNote || '';
  bindPage(r, isAdmin);
  if (r !== lastRoute) { if (r === 'book') $('#book-sec')?.scrollIntoView(); else if (r === 'services') $('#services')?.scrollIntoView(); else if (r === 'founder-video') $('#founder-video')?.scrollIntoView(); else window.scrollTo(0, 0); }
  lastRoute = r;
}
H.render = render;
function bindPage(r, isAdmin){
  if (isAdmin) { H.adminBind && H.adminBind(r); return; }
  bindBook();
  if (r.startsWith('event-')) bindSign(r.slice(6));
  if (r === 'reels' && matchMedia('(max-width:700px)').matches) bindFeed($('#app'));
  // 主視覺輪播
  const hs = $$('.hslide'), hv = $$('.hv'), dots = $$('[data-hero]');
  if (hs.length > 1) { let k = 0; const go = (n) => { k = n; hs.forEach((s,i) => s.classList.toggle('on', i===k)); hv.forEach((s,i) => s.classList.toggle('on', i===k)); dots.forEach((s,i) => s.classList.toggle('on', i===k)); }; dots.forEach(d => d.addEventListener('click', () => { go(+d.dataset.hero); clearInterval(H.heroT); })); clearInterval(H.heroT); if (!matchMedia('(prefers-reduced-motion: reduce)').matches) H.heroT = setInterval(() => document.contains(hs[0]) ? go((k+1)%hs.length) : clearInterval(H.heroT), 6500); }
  const hvid = $('.hvid'); if (hvid) { hvid.addEventListener('playing', () => hvid.classList.add('on')); hvid.play().catch(()=>{}); }
  // 作品集篩選
  const q = $('#pfq'); if (q) { q.addEventListener('input', () => { H.pf.q = q.value; clearTimeout(H.qT); H.qT = setTimeout(() => { render(); const n = $('#pfq'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250); }); $('#pfy').onchange = (e) => { H.pf.year = e.target.value; render(); }; $('#pfs').onchange = (e) => { H.pf.sort = e.target.value; render(); }; }
  // 比較滑桿
  $$('[data-cmp]').forEach(c => { const rng = $('input', c); rng.addEventListener('input', () => c.style.setProperty('--p', rng.value + '%')); });
  // 精選輪播
  $$('[data-fs]').forEach(b => b.addEventListener('click', () => { const f = $('#featrail'); f.scrollBy({left: +b.dataset.fs * f.clientWidth, behavior:'smooth'}); }));
}

/* 全站點擊處理 */
document.addEventListener('click', async (e) => {
  const t = e.target.closest('[data-copy],[data-ref],[data-need],[data-cat],[data-mode],[data-reel],[data-lb],[data-flow],[data-sc],[data-ab],[data-sync],.playbtn');
  if (!t) return;
  if (t.matches('.playbtn')) { const m = t.closest('.media'), v = $('video', m); if (v) { loadVid(v); v.controls = true; v.play().catch(()=>{}); t.remove(); } return; }
  if (t.dataset.copy) { try { await navigator.clipboard.writeText(t.dataset.copy); toast('已複製連結'); } catch(err){ toast('請手動複製：' + t.dataset.copy); } return; }
  if (t.dataset.mode) { H.setMode(t.dataset.mode); toast(t.dataset.mode === 'public' ? '已切換到正式模式：只顯示核准公開的內容' : '已切換到預覽模式'); return; }
  if (t.dataset.reel !== undefined) { openFeed(+t.dataset.reel); return; }
  if (t.dataset.lb !== undefined) { lightbox(+t.dataset.lb); return; }
  if (t.dataset.flow !== undefined) { flowI = +t.dataset.flow; render(); return; }
  if (t.dataset.sc !== undefined) { scI = +t.dataset.sc; render(); return; }
  if (t.dataset.ab !== undefined) { const c = $('[data-cmp]'); c.style.setProperty('--p', t.dataset.ab + '%'); $('input', c).value = t.dataset.ab; return; }
  if (t.dataset.sync !== undefined) { const vs = $$('[data-cmp] video'); if (!vs.length) { toast('這組展示目前是示意畫面，匯入前後影片後即可同步播放'); return; } vs.forEach(v => { loadVid(v); v.currentTime = 0; }); vs.forEach(v => v.play().catch(()=>{})); return; }
  if (t.dataset.ref) { H.bookRef = t.dataset.ref; H.bookNeed = ''; }
  if (t.dataset.need) { H.bookNeed = t.dataset.need; }
  if (t.dataset.cat && t.closest('#app') && !t.closest('a[href="#book"]')) {
    const map = {'個人品牌短影音':'業務行銷','AI 數位人與分身':'AI 數位人','企業與品牌影片':'企業形象','人生故事電影':'人生故事'};
    H.pf.cat = map[t.dataset.cat] || (H.CATS.includes(t.dataset.cat) ? t.dataset.cat : '全部');
    if (t.tagName === 'BUTTON') { e.preventDefault(); render(); }
  }
});
function toast(msg){ const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(H.toastT); H.toastT = setTimeout(() => t.classList.remove('on'), 2600); }
H.toast = toast;

window.addEventListener('hashchange', render);
H.onData = (what) => {
  if (what.includes('note')) { const sn = $('#storenote'); if (sn) sn.textContent = H.dbNote || ''; if (what.length === 1) return; }
  const ae = document.activeElement;
  if (ae && ae.closest && ae.closest('.editor, form') && /INPUT|TEXTAREA|SELECT/.test(ae.tagName)) { H.dirtyRender = true; H.adminRefreshSide && H.adminRefreshSide(); return; }
  if ($('.overlay')) { H.dirtyRender = true; return; }
  render();
};
H.initLocal();
render();
H.initDb();
}
