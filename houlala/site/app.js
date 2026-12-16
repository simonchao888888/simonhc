/* HOULALA.WIN V4.0 — 前台 */
{
const H = window.H;
const $ = (s, r=document) => r.querySelector(s);
const $$ = (s, r=document) => [...r.querySelectorAll(s)];
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const br = (v) => esc(v).replace(/\n/g,'<br>');
const paras = (v) => String(v||'').split(/\n{2,}/).map(p => '<p>' + br(p) + '</p>').join('');
const safeUrl = (u) => { u = String(u||''); return /^(https:\/\/|\/_blob\/|media\/|assets\/|data:image\/|blob:)/.test(u) ? u : ''; };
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
  reels: () => H.works().some(w => (w.aspect_ratio === '9:16' || w.aspect_ratio === '4:5') && w.video_url),
  showcase: () => H.mode !== 'public' || (C().showcase||[]).some(x => x.before || x.after),
  bts: () => H.mode !== 'public' || (C().bts||[]).some(x => x.img),
  cases: () => (H.D.cases||[]).some(x => !x.deleted_at && (H.mode !== 'public' || (!x.is_demo && x.status === 'published')))
};
H.setMode = (m) => { H.mode = m; try { localStorage.setItem('houlala.mode', m); } catch(e){} render(); };
H.eff = (w) => (w.status === 'scheduled' && w.published_at && new Date(w.published_at) <= new Date()) ? 'published' : w.status;
H.isPublic = (w) => !w.deleted_at && !w.is_demo && H.eff(w) === 'published' && (w.visibility === 'public') && w.rights_status === 'cleared' && (w.consent_status === 'cleared' || w.consent_status === 'not_required');
H.whyNotPublic = (w) => { const r = []; if (w.deleted_at) r.push('已刪除'); if (w.is_demo) r.push('Demo 示意內容'); if (H.eff(w) !== 'published') r.push('狀態不是已發布'); if (w.visibility !== 'public') r.push('展示權限不是公開'); if (w.rights_status !== 'cleared') r.push('尚未取得使用授權'); if (!(w.consent_status === 'cleared' || w.consent_status === 'not_required')) r.push('尚未取得肖像／聲音同意'); return r; };
H.showDemo = !/(^|\.)houlala\.win$|\.workers\.dev$/.test(location.hostname) && !/[?&]demo=0/.test(location.search);
const seen = (w) => H.isPublic(w) || (H.showDemo && w.is_demo && !w.deleted_at);
H.works = () => H.D.works.filter(seen).sort((a,b) => (a.display_order||0) - (b.display_order||0));
const itemSeen = (x) => H.mode === 'public' ? (x.status === 'published' && !x.is_demo && !x.deleted_at) : !x.deleted_at;

/* 預覽標記：正式模式永遠不會出現 */
H.badge = (w) => w.is_demo ? '<span class="bdg demo">Demo・' + esc(w.nature || '概念展示') + '</span>' : (w.nature && w.nature !== '正式作品' ? '<span class="bdg">' + esc(w.nature) + '</span>' : '');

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
  document.title = !title ? 'HOULALA.WIN｜火辣辣 AI 影像工作室' : title.includes('｜') ? title : title + '｜HOULALA.WIN 火辣辣 AI 影像工作室';
  const set = (sel, attr, val) => { let el = $(sel); if (!el) { el = document.createElement('meta'); const [k,v] = sel.slice(5,-1).split('='); el.setAttribute(k, v.replace(/"/g,'')); document.head.appendChild(el); } el.setAttribute(attr, val); };
  set('meta[name="description"]','content', desc || C().mission || '');
  set('meta[property="og:title"]','content', document.title);
  set('meta[property="og:description"]','content', desc || '');
  set('meta[property="og:url"]','content', SITE + (path||'/'));
  if (img) set('meta[property="og:image"]','content', img);
  const cn = $('link[rel="canonical"]'); if (cn) cn.href = SITE + (path||'/');
  let s = $('#ld'); if (!s) { s = document.createElement('script'); s.type = 'application/ld+json'; s.id = 'ld'; document.head.appendChild(s); }
  s.textContent = JSON.stringify(ld || {'@context':'https://schema.org','@type':'Organization',name:'HOULALA.WIN 火辣辣 AI 影像工作室',alternateName:'Houlala AI Studio',url:SITE,founder:{'@type':'Person',name:C().founder_name,url:SITE+'/founder/'}}).replace(/</g,'\\u003c');
}

/* ── 共用區塊 ── */
const sec = (cls, inner, id) => '<section class="'+cls+'"'+(id?' id="'+id+'"':'')+'><div class="in">'+inner+'</div></section>';
const head = (k, t, s) => '<header class="sh"><p class="k">'+esc(k)+'</p><h2>'+br(t)+'</h2>'+(s?'<p class="lead">'+br(s)+'</p>':'')+'</header>';
const more = (href, t) => '<a class="more" href="'+href+'">'+esc(t)+' →</a>';
const items = (arr) => (arr||[]).filter(x => H.mode !== 'public' || x.status !== '籌備中');

/* ── 首頁 ── */
/* 故事插圖（editorial_illustration）：每一格由 data.js 的 illustrations 控制，可逐張更換 */
const illOf = (key) => (C().illustrations || {})[key];
const illImg = (key, eager) => { const x = illOf(key); if (!x || !safeUrl(x.src)) return ''; return '<img data-ill="'+esc(key)+'" src="'+esc(safeUrl(x.src))+'" alt="'+esc(x.alt||'')+'" width="1672" height="941" style="object-position:'+esc(x.focus||'50% 50%')+'" '+(eager?'fetchpriority="high"':'loading="lazy" decoding="async"')+'>'; };
const illTag = (key) => { const x = illOf(key); return x && x.label ? '<span class="illtag">'+esc(x.label)+'</span>' : ''; };
const illBox = (key, cls, eager) => { const im = illImg(key, eager); return im ? '<div class="illbox '+(cls||'')+'" data-illbox>'+im+illTag(key)+'</div>' : ''; };
document.addEventListener('error', (e) => { const t = e.target; if (t && t.matches && t.matches('img[data-ill]')) { const b = t.closest('[data-illbox]'); if (b) b.classList.add('noimg'); t.remove(); } }, true);

function pageHome(){
  const c = C(), ws = H.works();
  const hero = (c.heroes || [])[0] || {};
  const heroVid = safeUrl(c.hero_video_url);
  /* 1 主視覺 */
  let h = '<section class="hero" id="top" data-illbox><div class="hbg">' + (heroVid ? '<video class="hvid on" muted loop playsinline autoplay preload="metadata" src="'+esc(heroVid)+'"></video>' : illImg('hero', true)) + '</div><div class="hshade"></div>' +
    '<div class="in hcopy"><p class="k">HOULALA.WIN・火辣辣 AI 影像工作室</p><h1>'+br(hero.title)+'</h1><p class="lead">'+br(hero.sub)+'</p>' +
    '<div class="cta">'+(ws.length?'<a class="btn hot" href="#portfolio">觀看影音作品</a>':'<a class="btn hot" href="#services">了解三大服務</a>')+'<a class="btn" href="#book">預約諮詢</a></div></div>' + (heroVid ? '' : illTag('hero')) + '</section>';
  /* 2 精選影音作品 */
  const sel = ws.filter(w => w.featured).concat(ws.filter(w => !w.featured)).slice(0, 6);
  if (sel.length) h += '<section class="band dark" id="selected"><div class="in">' + head('HOULALA SELECTED WORKS','精選影音作品') + demoNote() + (sel.length < 4 ? '<div class="wrows">' + sel.map(wrow).join('') + '</div>' : wgrid(sel, 'sel')) + '<div class="cta ctr"><a class="btn" href="#portfolio">觀看全部作品</a></div></div></section>';
  /* 3 三大服務 */
  h += '<section class="band cream" id="services"><div class="in">' + head('三大服務','我們能為你做的三件事') + '<div class="biz">' + (c.services||[]).map((s,i) => '<article class="bz bz'+i+'" data-illbox><div class="bzimg">'+(illImg(s.ill) || H.poster('svc'+i, s.motif, '16:9'))+illTag(s.ill)+'</div><div class="bzc"><span class="bzn">'+esc(s.k||String(i+1).padStart(2,'0'))+'</span><h3>'+esc(s.t)+'</h3><p>'+esc(s.d)+'</p><ul>'+(s.items||[]).map(x => '<li>'+esc(x)+'</li>').join('')+'</ul><div class="cta"><a class="btn hot sm" href="#svc-'+(i+1)+'">了解服務內容</a><a class="btn sm ink" href="#book" data-need="'+esc(s.t)+'">預約諮詢</a></div></div></article>').join('') + '</div></div></section>';
  /* 4 作品分類入口 */
  const cats = H.CATS.map(k => [k, ws.filter(w => w.category === k)]).filter(x => x[1].length);
  if (cats.length > 1) h += sec('band dark', head('作品分類','想看哪一種影片？') + '<div class="cattiles">' + cats.map(([k, l]) => '<a class="cattile" href="#portfolio" data-wcat="'+esc(k)+'">'+wcover(l[0])+'<span><b>'+esc(k)+'</b><small>'+l.length+' 支作品</small></span></a>').join('') + '</div>');
  /* 5 Tingna 的故事 */
  h += founderSplit();
  const lf = c.life_film || {};
  h += '<section class="band film" data-illbox><div class="letter">' + (illImg('life_film') || H.poster('lifefilm','film','16:9')) + '<div class="lcopy"><p class="k">人生故事電影・'+esc(lf.status||'籌備中')+'</p><h2>'+br(lf.title)+'</h2><p class="lead">'+br(lf.sub)+'</p><div class="cta"><a class="btn hot" href="#founder">讀 Tingna 的故事</a><a class="btn" href="#svc-2">看故事影像服務</a></div></div>'+illTag('life_film')+'</div></section>';
  /* 6 適合對象 */
  h += sec('band light', head('適合對象','我們最常幫助的六種需求') + '<div class="needs">' + (c.needs||[]).map((n,i) => '<a class="need" href="#book" data-note="'+esc(n.t)+'"><span class="nn">'+String(i+1).padStart(2,'0')+'</span><b>'+esc(n.t)+'</b><p>'+esc(n.d)+'</p></a>').join('') + '</div>');
  /* 7 製作流程 */
  h += '<section class="band ember proc" data-illbox><div class="in procg"><div>' + head('製作流程','一小時訪談，一整個月的影音內容') + '<ol class="steps v">' + (c.process||[]).map((p,i) => '<li><span>'+(i+1)+'</span><b>'+esc(p.t)+'</b><p>'+esc(p.d)+'</p></li>').join('') + '</ol></div>' + illBox('process','procimg') + '</div></section>';
  /* 8 真實客戶案例（沒有真實案例時不顯示） */
  const cs = (H.D.cases||[]).filter(itemSeenCase).slice(0,3);
  if (cs.length) h += sec('band light', head('客戶案例','每一個案例，都是一個人的故事') + '<div class="cases">' + cs.map(caseCard).join('') + '</div>' + more('#cases','看所有案例'));
  const sc = (c.showcase||[])[2] || (c.showcase||[])[0];
  if (sc && H.has.showcase()) h += sec('band dark', head('AI 技術展示','看看 AI 能為你的影像做到什麼') + compareHTML(sc, 2) + more('#showcase','看全部展示'));
  /* 9 AI 短影音學院 */
  const evs = (H.D.events||[]).filter(itemSeen).sort((a,b) => a.date < b.date ? 1 : -1);
  h += '<section class="band cream" id="academy"><div class="in">' + head('火辣辣 AI 學院','從零開始，學會做自己的 AI 短影音','不必會拍攝，也不必先露臉。課堂上直接動手做。') + '<div class="acg"><div><h3>課程會帶你走過的五步</h3><ol class="syl">' + (c.syllabus||[]).map((x,i) => '<li><span>'+String(i+1).padStart(2,'0')+'</span><div><b>'+esc(x.t)+'</b><p>'+esc(x.d)+'</p></div></li>').join('') + '</ol><p class="dim sm">實際課程內容以每場開課公告為準。</p>' + more('#svc-3','看完整 14 單元課程架構') + '</div><div><h3>分享會與活動</h3><div class="acad one">' + evs.slice(0,2).map(eventCard).join('') + '</div>' + more('#events','看活動紀錄') + '</div></div></div></section>';
  if (H.has.bts()) h += sec('band light', head('幕後花絮','每一支影片背後，\n都有一群認真說故事的人。') + btsWall(5) + more('#bts','看幕後製作'));
  /* 10 合作方案 */
  h += sec('band dark', head('合作方案','每個故事都不一樣，方案也是', c.pricing_confirmed ? '' : '費用依內容、數量與製作方式而定，告訴我們需求後提供報價。') + plansHTML(), 'plans');
  /* 11 品牌活動及歷程 */
  h += sec('band cream', head('品牌活動及歷程','從一部想拍給女兒看的電影開始') + journeyMini() + more('#journey','看完整歷程'));
  /* 12 FAQ */
  h += sec('band light', head('常見問題','FAQ') + '<div class="faq">' + (c.faq||[]).map(f => '<details><summary>'+esc(f.q)+'</summary><p>'+br(f.a)+'</p></details>').join('') + '</div>');
  /* 13 預約諮詢 */
  h += bookHTML();
  setMeta('', c.mission, SITE + '/assets/edit.jpg', null, '/');
  return h;
}
function founderSplit(){
  const c = C();
  return '<section class="band fstory" data-illbox>' + illImg('founder_home') + '<div class="fsshade"></div><div class="in fsin"><div class="fstext"><p class="k">FOUNDER’S STORY</p><h2>'+esc(c.founder_home_title)+'</h2>'+paras(c.founder_home)+'<p class="sig2">'+esc(c.founder_name)+'｜'+esc(c.founder_title_zh)+'</p><div class="cta"><a class="btn hot" href="#founder">讀 Tingna 的故事</a></div></div></div>'+illTag('founder_home')+'</section>';
}
function btsWall(n){
  const b = (C().bts||[]).slice(0, n||99);
  return '<div class="wall">' + b.map((x,i) => '<button class="wt w'+(i%5)+'" data-lb="'+i+'">'+imgOr(x.img, 'bts'+i, ['person','studio','ai','face','studio','studio','stage','person','stage','film'][i%10], i%5===0?'16:9':'4:5', x.t)+'<span>'+esc(x.t)+'</span>'+(!safeUrl(x.img) && H.mode!=='public' ? '<i class="bdg demo">預覽素材</i>' : '')+'</button>').join('') + '</div>';
}
function journeyMini(){
  const j = (H.D.journey||[]).filter(itemSeenJ).sort((a,b) => a.order - b.order);
  return '<ol class="jmini">' + j.map(x => '<li class="'+x.state+'"><span>'+(x.date ? esc(fmtDate(x.date)) : x.state==='origin' ? '起點' : (H.mode==='public'?'':'日期待補'))+'</span><b>'+esc(x.title)+'</b>'+(x.state==='planned'?'<em>預定</em>':'')+'</li>').join('') + '</ol>';
}
const itemSeenJ = (x) => !x.deleted_at && (H.mode !== 'public' || x.date || x.state === 'planned' || x.body);
const itemSeenCase = (x) => !x.deleted_at && (H.mode !== 'public' || (!x.is_demo && x.status === 'published'));
function caseCard(x){ return '<a class="case" href="#case-'+esc(x.slug)+'">'+imgOr(x.cover, x.id, x.motif, '16:9', x.title)+(x.is_demo && H.mode!=='public' ? '<span class="bdg demo">案例範本</span>' : '')+'<div><small>'+esc(x.template)+'</small><b>'+esc(x.title)+'</b></div></a>'; }
function eventCard(e){
  const up = e.date >= today(), d = String(e.date||'').split('-');
  const top = safeUrl(e.cover) ? '<img src="'+esc(safeUrl(e.cover))+'" alt="'+esc(e.title)+'" loading="lazy">' : '<div class="evdate"><b>'+esc(d[1]||'')+'.'+esc(d[2]||'')+'</b><span>'+esc(d[0]||'')+'</span></div>';
  return '<a class="evc" href="#event-'+esc(e.id)+'">'+top+'<div><span class="bdg '+(up?'hot':'')+'">'+(up?'預定':'已舉辦')+'</span><b>'+esc(e.title)+'</b><small>'+esc(e.summary||'')+'</small></div></a>';
}


/* ── 預約表單（帶入參考作品 ID） ── */
function plansHTML(){
  const c = C();
  return '<div class="plans">' + (c.plans||[]).map(p => '<div class="plan"><b>'+esc(p.name)+'</b>'+(c.pricing_confirmed && p.price ? '<p class="price">'+esc(p.price)+'</p>' : '')+'<small>'+esc(p.note)+'</small><ul>'+(p.items||[]).map(x => '<li>'+esc(x)+'</li>').join('')+'</ul><a class="btn" href="#book" data-need="'+esc(p.svc||'')+'" data-note="'+esc(p.name)+'">詢價</a></div>').join('') + '</div>';
}
H.bookRef = ''; H.bookNeed = ''; H.bookNote = '';
function bookHTML(){
  const c = C(), ref = H.D.works.find(w => w.id === H.bookRef);
  const svcs = (c.services||[]).map(s => s.t).concat(['還不確定，想先聊聊']);
  const types = [...new Set((c.services||[]).flatMap(s => s.open||[]).concat(['知識型短影音','AI 數位人影片','活動紀錄']))];
  const opt = (arr, cur) => '<option value="">請選擇</option>' + arr.map(x => '<option'+(cur===x?' selected':'')+'>'+esc(x)+'</option>').join('');
  const line = c.contact && /^https:\/\//.test(c.contact.line||'') ? '<p class="alt">也可以直接 <a href="'+esc(c.contact.line)+'" target="_blank" rel="noopener">加 LINE 詢問</a>。</p>' : '';
  return '<section class="band ember" id="book-sec"><div class="in book"><div>'+head('預約諮詢','讓我們一起，\n把你的故事變成影像。','留下聯絡方式與需求，我們會盡快與你聯繫。')+line+'</div><form id="bookf" class="form" novalidate>' +
    (ref ? '<div class="refbox">參考作品：<b>'+esc(ref.title)+'</b><button type="button" id="clrref" aria-label="移除參考作品">✕</button></div>' : '') +
    '<label>姓名<input name="name" required autocomplete="name"></label><label>電話、LINE 或 Email<input name="contact" required></label>' +
    '<div class="two"><label>客戶身分類型<select name="who">'+opt(c.identities||[], '')+'</select></label><label>需要的服務<select name="need">'+opt(svcs, H.bookNeed)+'</select></label></div>' +
    '<details class="opt"'+(H.bookNote||ref?' open':'')+'><summary>補充更多（選填）</summary><div class="two"><label>影片類型<select name="type">'+opt(types, '')+'</select></label><label>預計數量<input name="qty" placeholder="例如：每月 8 支、單支"></label></div><div class="two"><label>預算範圍<select name="budget">'+opt(c.budgets||[], '')+'</select></label><label>參考作品<input name="refx" placeholder="作品名稱或網址" value="'+esc(ref ? ref.title : '')+'"></label></div><label>需求說明<textarea name="msg" rows="3">'+esc(H.bookNote ? '我想了解：' + H.bookNote : '')+'</textarea></label></details>' +
    '<label class="chk"><input type="checkbox" name="agree" required> 我同意火辣辣使用以上資料與我聯繫</label><button class="btn hot" type="submit">送出預約</button><p class="fmsg" role="status"></p></form></div></section>';
}
function bindBook(){
  const f = $('#bookf'); if (!f) return;
  $('#clrref')?.addEventListener('click', () => { H.bookRef = ''; render(); });
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); const d = Object.fromEntries(new FormData(f)); const m = $('.fmsg', f);
    if (!d.name || !d.contact || !d.agree) { m.textContent = '請填寫姓名、聯絡方式並勾選同意。'; return; }
    m.textContent = '';
    const rows = [['姓名', d.name], ['聯絡方式', d.contact], ['身分', d.who], ['需要的服務', d.need], ['影片類型', d.type], ['預計數量', d.qty], ['預算範圍', d.budget], ['參考作品', d.refx], ['需求說明', d.msg]].filter(r => r[1]);
    if (H.STATIC) { contactBox(f, ['【HOULALA.WIN 預約諮詢】'].concat(rows.map(r => r[0] + '：' + r[1])).join('\n')); return; }
    try { await H.put('leads', {id:H.uid('lead'), name:d.name, contact:d.contact, who:d.who, need:d.need, type:d.type, qty:d.qty, budget:d.budget, ref:d.refx, msg:d.msg, ref_work_id:H.bookRef, source:location.hash||'#', status:'new'}); f.reset(); m.textContent = '已收到預約，我們會盡快與你聯繫。'; H.bookRef = ''; }
    catch(err){ m.textContent = '目前無法送出（' + (err.code||'錯誤') + '），請改用社群私訊聯繫。'; }
  });
}

/* 正式網站沒有後端：把填好的內容整理成訊息，讓訪客一鍵私訊或複製 */
function contactBox(f, text){
  const c = C(), s = c.social || {}, ct = c.contact || {};
  const fb = c.inbox_messenger ? [0, c.inbox_messenger] : null;
  const links = [fb ? '<a class="btn hot" target="_blank" rel="noopener" href="https://m.me/' + esc(fb[1]) + '">用 Facebook 私訊送出</a>' : '', ct.line && /^https:\/\//.test(ct.line) ? '<a class="btn" target="_blank" rel="noopener" href="' + esc(ct.line) + '">用 LINE 送出</a>' : '', ct.email ? '<a class="btn" href="mailto:' + esc(ct.email) + '?subject=' + encodeURIComponent('HOULALA.WIN 預約諮詢') + '&body=' + encodeURIComponent(text) + '">寄 Email</a>' : ''].filter(Boolean).join('');
  let box = f.parentElement.querySelector('.sendbox'); if (!box) { box = document.createElement('div'); box.className = 'sendbox'; f.after(box); }
  box.innerHTML = '<p><b>最後一步：</b>按「複製訊息」，再用下面的方式傳給我們。</p><pre></pre><div class="cta"><button class="btn" type="button" data-copy="x">複製訊息</button>' + links + '</div>' + (ct.email ? '<p class="note">Email：' + esc(ct.email) + '</p>' : '');
  box.querySelector('pre').textContent = text; box.querySelector('[data-copy]').dataset.copy = text;
  box.scrollIntoView({block:'nearest'});
}

/* ── 創辦人故事 ── */
function pageFounder(){
  const c = C(); let n = 1;
  const body = (c.founder_story||[]).map(b => {
    if (b.h) return '<h2>'+esc(b.h)+'</h2>';
    if (b.quote) return '<blockquote class="fq">'+esc(b.quote)+'</blockquote>';
    if (b.fig) { const x = illOf(b.fig), im = illImg(b.fig); n++; return im ? '<figure class="ffig" data-illbox>'+im+'<figcaption>'+String(n).padStart(2,'0')+'　/　'+esc(x.caption||x.alt||'')+'　·　'+esc(x.label||'')+'</figcaption></figure>' : ''; }
    return '<p'+(b.lead?' class="flead"':'')+'>'+br(b.p)+'</p>';
  }).join('');
  let h = '<section class="fhero2" data-illbox>'+illImg('founder_hero', true)+'<div class="fsshade"></div><div class="in fh2"><p class="k">FOUNDER’S STORY　/　TINGNA</p><h1>'+br(c.founder_headline)+'</h1><p class="sig2">'+esc(c.founder_name)+'｜'+esc(c.founder_title_zh)+'</p></div>'+illTag('founder_hero')+'</section>';
  h += '<article class="fart"><div class="fartin"><p class="k">創辦人手記</p>'+body+'<p class="fsign">'+esc(c.founder_sign)+'</p></div></article>';
  h += '<section class="fend"><div class="in"><p class="ftag">'+esc(c.founder_tagline)+'</p><div class="cta"><a class="btn hot" href="#book">'+esc(c.founder_cta)+'</a><a class="btn" href="#services">看三大服務</a></div><div class="share">'+shareBtns(SITE+'/founder/', c.founder_seo_title+'｜火辣辣 AI 影像工作室')+'</div></div></section>';
  setMeta(c.founder_seo_title+'｜火辣辣 AI 影像工作室', c.founder_seo_desc, SITE+'/assets/album.jpg', {'@context':'https://schema.org','@type':'ProfilePage',name:c.founder_seo_title,description:c.founder_seo_desc,mainEntity:{'@type':'Person',name:c.founder_name,jobTitle:'創辦人',worksFor:{'@type':'Organization',name:'火辣辣 AI 影像工作室',alternateName:'HOULALA.WIN',url:SITE}}}, '/founder/');
  return h;
}
function socialRow(){ const s = C().social || {}; const L = [['facebook','Facebook'],['youtube','YouTube'],['instagram','Instagram'],['threads','Threads']].filter(([k]) => /^https:\/\//.test(s[k]||'')); return L.length ? '<p class="social">' + L.map(([k,n]) => '<a href="'+esc(s[k])+'" target="_blank" rel="noopener">'+n+' ↗</a>').join('') + '</p>' : ''; }
function shareBtns(url, text){
  const u = encodeURIComponent(url), t = encodeURIComponent(text);
  return '<a class="sb" target="_blank" rel="noopener" href="https://social-plugins.line.me/lineit/share?url='+u+'">LINE</a><a class="sb" target="_blank" rel="noopener" href="https://www.facebook.com/sharer/sharer.php?u='+u+'">Facebook</a><a class="sb" target="_blank" rel="noopener" href="https://www.threads.net/intent/post?text='+t+'%20'+u+'">Threads</a><button class="sb" data-copy="'+esc(url)+'">複製連結</button>';
}

/* ── 作品集 ── */
/* ════════ V6：HOULALA ORIGINALS 作品館 ════════ */
const vtype = (w) => { const u = String(w.video_url||''); if (!u) return ''; if (/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)[\w-]{11}/.test(u)) return 'youtube'; if (/^https:\/\//.test(u) && !/\.(mp4|webm|mov)(\?|$)/i.test(u)) return 'external'; return safeUrl(u) ? 'file' : ''; };
const ytId = (u) => (String(u).match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/) || [])[1] || '';
H.vtype = vtype;
const wurl = (w) => SITE + '/portfolio/' + w.slug + '/';
const wcover = (w, big) => { const u = safeUrl(big ? w.thumbnail_url : (w.thumbnail_small || w.thumbnail_url)); return u ? '<img src="'+esc(u)+'" alt="'+esc(w.title)+'" loading="lazy" decoding="async">' : H.poster(w.id, w.motif, big ? '16:9' : '4:5'); };
const wline = (w) => [w.category, w.industry].filter(Boolean).map(esc).join(' · ');
const wcard = (w) => { const t = vtype(w), pv = t === 'file' ? safeUrl(w.preview_url || w.video_url) : '';
  return '<a class="wc" href="#work-'+esc(w.slug)+'"'+(t?' data-play="'+esc(w.id)+'"':'')+(pv?' data-pv="'+esc(pv)+'"':'')+'><div class="wcm">'+wcover(w)+(t?'<span class="wplay" aria-hidden="true">▶</span>':'')+(t && w.duration?'<span class="wdur">'+fmtDur(w.duration)+'</span>':'')+(w.featured?'<span class="wfeat">精選</span>':'')+H.badge(w)+'</div><div class="wct"><b>'+esc(w.title)+'</b>'+(w.subtitle?'<p>'+esc(w.subtitle)+'</p>':'')+'<small>'+wline(w)+'</small>'+(t?'':'<span class="wview">'+(w.is_demo?'查看概念':'查看作品')+' →</span>')+'</div></a>'; };
const wrow = (w) => { const t = vtype(w);
  return '<article class="wrow"><a class="wrm" href="#work-'+esc(w.slug)+'"'+(t?' data-play="'+esc(w.id)+'"':'')+'>'+wcover(w, true)+(t?'<span class="wplay" aria-hidden="true">▶</span>':'')+(t && w.duration?'<span class="wdur">'+fmtDur(w.duration)+'</span>':'')+'</a><div class="wrc">'+H.badge(w)+'<p class="k">'+wline(w)+'</p><h3>'+esc(w.title)+'</h3>'+(w.subtitle?'<p class="lead">'+esc(w.subtitle)+'</p>':'')+'<div class="cta">'+(t?'<button class="btn hot" data-play="'+esc(w.id)+'">▶ 播放作品</button>':'')+'<a class="btn" href="#work-'+esc(w.slug)+'">'+(w.is_demo && !t?'查看概念':'作品介紹')+'</a></div></div></article>'; };
const wgrid = (list, cls) => '<div class="wgrid'+(cls?' '+cls:'')+'">' + list.map(wcard).join('') + '</div>';
const demoNote = () => H.showDemo ? '<p class="pvnote">預覽模式：標示「Demo」的作品是版面示意，不是真實客戶作品；正式網站 houlala.win 不會顯示。</p>' : '';

H.pf = {cat:'全部作品', ind:'', n:12};
function pageWorks(){
  const ws = H.works(), f = H.pf;
  const feat = ws.find(w => w.featured) || ws[0], ft = vtype(feat);
  const cats = ['全部作品','精選作品'].concat(H.CATS).filter(c => c === '全部作品' || (c === '精選作品' ? ws.some(w => w.featured) && ws.length > 1 : ws.some(w => w.category === c)));
  const inds = H.INDS.filter(i => ws.some(w => w.industry === i));
  if (!cats.includes(f.cat)) f.cat = '全部作品'; if (f.ind && !inds.includes(f.ind)) f.ind = '';
  const list = ws.filter(w => (f.cat === '全部作品' || (f.cat === '精選作品' ? w.featured : w.category === f.cat)) && (!f.ind || w.industry === f.ind));
  const few = ws.length < 4;
  let h = '<section class="ohero" data-illbox><div class="obg">'+wcover(feat, true)+'</div><div class="oshade"></div><div class="in ocopy"><p class="k">HOULALA ORIGINALS</p><h1>火辣辣影像作品館</h1><p class="otag">每一支影片的背後，都有一個值得被看見的故事。</p><p class="lead">從個人品牌、企業形象到人生故事，我們透過 AI 與影像創作，讓每一個值得記住的瞬間被看見。</p>' +
    '<div class="ofeat"><p class="k">精選作品'+(feat.is_demo?'・Demo':'')+'</p><b>'+esc(feat.title)+'</b>'+(feat.subtitle?'<span>'+esc(feat.subtitle)+'</span>':'')+'<div class="cta">'+(ft?'<button class="btn hot" data-play="'+esc(feat.id)+'">▶ 播放作品</button>':'')+'<a class="btn" href="#work-'+esc(feat.slug)+'">'+(ft?'作品介紹':'查看概念')+'</a></div></div></div></section>';
  h += '<section class="band dark"><div class="in wide">' + demoNote();
  if (cats.length > 2 || inds.length > 1) h += '<div class="wfil">' + (cats.length > 2 ? '<div class="chips" role="group" aria-label="作品分類">' + cats.map(c => '<button class="chip'+(f.cat===c?' on':'')+'" data-wcat="'+esc(c)+'">'+esc(c)+'</button>').join('') + '</div>' : '') + (inds.length > 1 ? '<div class="chips ind" role="group" aria-label="產業"><span class="fl">產業</span><button class="chip sm'+(!f.ind?' on':'')+'" data-wind="">全部</button>' + inds.map(c => '<button class="chip sm'+(f.ind===c?' on':'')+'" data-wind="'+esc(c)+'">'+esc(c)+'</button>').join('') + '</div>' : '') + '</div>';
  if (few) h += '<div class="wrows">' + list.map(wrow).join('') + '</div><div class="wsoon"><div><h2 class="h3">更多作品製作與授權中</h2><p>每一支作品都會在取得當事人同意後才公開。想先了解我們能為你做什麼，歡迎直接聊聊。</p></div><div class="cta"><a class="btn hot" href="#book">預約諮詢</a><a class="btn" href="#events">看活動紀錄</a></div></div>';
  else h += '<p class="count">共 '+list.length+' 支作品</p>' + (list.length ? wgrid(list.slice(0, f.n)) : '<p class="empty">這個分類目前沒有作品。</p>') + (list.length > f.n ? '<div class="cta ctr"><button class="btn" data-more>載入更多作品（還有 '+(list.length - f.n)+' 支）</button></div>' : '');
  h += '</div></section>' + bookHTML();
  setMeta('HOULALA ORIGINALS 火辣辣影像作品館｜AI 短影音與品牌影像作品','每一支影片的背後，都有一個值得被看見的故事。火辣辣 AI 影像工作室的個人品牌短影音、AI 數位人、人物故事、企業品牌影片與活動紀錄作品。', '', {'@context':'https://schema.org','@graph':[{'@type':'CollectionPage',name:'HOULALA ORIGINALS 火辣辣影像作品館',url:SITE+'/portfolio/'},crumbs([['作品館','/portfolio/']])]}, '/portfolio/');
  return h;
}
const crumbs = (arr) => ({'@type':'BreadcrumbList',itemListElement:[['首頁','/']].concat(arr).map((x,i) => ({'@type':'ListItem',position:i+1,name:x[0],item:SITE+x[1]}))});
const isoDur = (s) => s ? 'PT'+Math.floor(s/60)+'M'+Math.round(s%60)+'S' : undefined;
const absUrl = (u) => !u ? '' : /^https:/.test(u) ? u : SITE + '/' + String(u).replace(/^\//,'');
H.workLd = (w) => { const t = vtype(w), g = [crumbs([['作品館','/portfolio/'],[w.title,'/portfolio/'+w.slug+'/']])];
  if (t && !w.is_demo) g.unshift({'@type':'VideoObject',name:w.title,description:w.seo_description||w.description||w.subtitle||w.title,thumbnailUrl:absUrl(w.thumbnail_url)||undefined,uploadDate:w.published_at||undefined,duration:isoDur(w.duration),contentUrl:t==='file'?absUrl(w.video_url):undefined,embedUrl:t==='youtube'?'https://www.youtube.com/embed/'+ytId(w.video_url):undefined,url:wurl(w)});
  return {'@context':'https://schema.org','@graph':g}; };

/* 作品獨立頁 /portfolio/[slug] */
function wmedia(w){
  const t = vtype(w), cls = 'media r' + String(w.aspect_ratio||'16:9').replace(':','x');
  if (t === 'file') return H.media(Object.assign({video_source:'upload'}, w), {controls:true, play:true});
  if (t === 'youtube') return '<div class="'+cls+'"><div class="cov">'+wcover(w, true)+'</div><button class="playbtn" data-yt="'+esc(ytId(w.video_url))+'" aria-label="播放影片">▶</button></div>';
  if (t === 'external') return '<div class="'+cls+'"><div class="cov">'+wcover(w, true)+'</div><a class="extlink" href="'+esc(w.video_url)+'" target="_blank" rel="noopener">前往觀看 ↗</a></div>';
  return '<div class="'+cls+' still"><div class="cov">'+wcover(w, true)+'</div></div>';
}
function pageWork(slug){
  const w = H.D.works.find(x => x.slug === slug && seen(x));
  if (!w) return notFound();
  const t = vtype(w), url = wurl(w);
  const rel = H.works().filter(x => x.id !== w.id && (x.category === w.category || x.industry === w.industry)).slice(0, 6);
  const rows = [['影片長度', t ? fmtDur(w.duration) : ''], ['影片比例', t ? w.aspect_ratio : ''], ['分類', w.category], ['產業', w.industry], ['作品性質', w.nature], ['發布日期', fmtDate(w.published_at)]].filter(r => r[1]);
  const blocks = [['故事背景', w.background], [w.client_name ? '客戶需求' : '創作目的', w.need], ['創意發想', w.strategy], ['製作方式', w.method], ['AI 技術應用', w.ai_tech]].filter(b => b[1]);
  let h = '<section class="wk"><div class="in"><nav class="crumb" aria-label="麵包屑"><a href="#">首頁</a><span>/</span><a href="#portfolio">作品館</a><span>/</span><b>'+esc(w.title)+'</b></nav><div class="wkg"><div class="wkm">'+wmedia(w)+'</div><div class="wkc">'+H.badge(w)+'<p class="k">'+wline(w)+'</p><h1>'+esc(w.title)+'</h1>'+(w.subtitle?'<p class="lead">'+esc(w.subtitle)+'</p>':'')+(w.description?'<p>'+br(w.description)+'</p>':'')+'<div class="cta"><a class="btn hot" href="#book" data-ref="'+esc(w.id)+'" data-need="'+esc(w.service)+'">我也想製作這類影片</a></div><div class="share">'+shareBtns(url, w.title)+'</div></div></div></div></section>';
  h += sec('band light', '<div class="narrow">' + blocks.map(b => '<h2 class="h3">'+b[0]+'</h2><p>'+br(b[1])+'</p>').join('') + '<h2 class="h3">成品規格</h2><dl class="spec">'+rows.map(r => '<div><dt>'+r[0]+'</dt><dd>'+esc(r[1])+'</dd></div>').join('')+'</dl></div>');
  if (rel.length) h += sec('band dark', head('相關作品','你可能也想看') + wgrid(rel, 'rel'));
  h += bookHTML();
  setMeta(w.seo_title || (w.title + '｜火辣辣影像作品館'), w.seo_description || w.description || w.subtitle, absUrl(w.thumbnail_url), H.workLd(w), '/portfolio/' + w.slug + '/');
  return h;
}

/* 沉浸式播放器：一次只播一支，不自動帶聲音連播 */
function openPlayer(id, ids){
  const all = H.works().filter(vtype);
  let list = (ids||[]).map(i => all.find(w => w.id === i)).filter(Boolean); if (!list.some(w => w.id === id)) list = all;
  let k = Math.max(0, list.findIndex(w => w.id === id));
  stopAll();
  const ov = document.createElement('div'); ov.className = 'pl'; ov.setAttribute('role','dialog'); ov.setAttribute('aria-modal','true'); ov.setAttribute('aria-label','影片播放器');
  const close = () => { ov.remove(); document.body.classList.remove('lock'); document.removeEventListener('keydown', key); };
  const go = (d) => { if (list.length < 2) return; k = (k + d + list.length) % list.length; draw(); };
  const key = (e) => { const v = $('video', ov); if (e.key === 'Escape') close(); else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); go(1); } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); go(-1); } else if (e.key === ' ' && v && e.target.tagName !== 'BUTTON' && e.target.tagName !== 'INPUT') { e.preventDefault(); v.paused ? v.play() : v.pause(); } };
  function draw(){
    const w = list[k], t = vtype(w), url = wurl(w), many = list.length > 1;
    const stage = t === 'file' ? '<video playsinline preload="metadata"'+(safeUrl(w.thumbnail_url)?' poster="'+esc(safeUrl(w.thumbnail_url))+'"':'')+' src="'+esc(safeUrl(w.video_url))+'"></video>' : t === 'youtube' ? '<iframe src="https://www.youtube-nocookie.com/embed/'+esc(ytId(w.video_url))+'?autoplay=1&rel=0&playsinline=1" title="'+esc(w.title)+'" allow="autoplay; fullscreen; encrypted-media; picture-in-picture" allowfullscreen></iframe>' : '<div class="plext">'+wcover(w, true)+'<a class="btn hot" href="'+esc(w.video_url)+'" target="_blank" rel="noopener">前往觀看 ↗</a></div>';
    ov.innerHTML = '<button class="plx" aria-label="關閉播放器">✕</button><div class="plstage r'+String(w.aspect_ratio).replace(':','x')+'">'+stage+(many?'<button class="plnav prev" data-pl="prev" aria-label="上一支影片">‹</button><button class="plnav next" data-pl="next" aria-label="下一支影片">›</button>':'')+'</div>' +
      '<aside class="plside">'+(many?'<p class="plcount">'+(k+1)+' / '+list.length+'</p>':'')+H.badge(w)+'<p class="k">'+wline(w)+'</p><h2>'+esc(w.title)+'</h2>'+(w.subtitle?'<p>'+esc(w.subtitle)+'</p>':'') +
      (t === 'file' ? '<div class="plc"><button class="plb" data-pl="toggle" aria-label="播放或暫停">暫停</button><input class="plseek" type="range" min="0" max="1000" value="0" aria-label="播放進度"><span class="pltime">0:00</span></div><div class="plc"><button class="plb" data-pl="mute">靜音</button><input class="plvol" type="range" min="0" max="100" value="100" aria-label="音量"><button class="plb" data-pl="fs">全螢幕</button></div>' : '') +
      '<div class="cta col"><a class="btn hot" href="#book" data-ref="'+esc(w.id)+'" data-need="'+esc(w.service)+'">我也想製作這類影片</a><a class="btn" href="#work-'+esc(w.slug)+'">作品介紹</a></div><div class="plc"><button class="plb" data-pl="share" data-url="'+esc(url)+'" data-title="'+esc(w.title)+'">分享</button><button class="plb" data-copy="'+esc(url)+'">複製作品連結</button></div>'+(many?'<p class="dim sm">手機可上下滑動切換影片。</p>':'')+'</aside>';
    const v = $('video', ov);
    if (v) {
      const tg = $('[data-pl="toggle"]', ov), sk = $('.plseek', ov), tm = $('.pltime', ov), vol = $('.plvol', ov), mu = $('[data-pl="mute"]', ov);
      const sync = () => { tg.textContent = v.paused ? '播放' : '暫停'; };
      v.addEventListener('play', sync); v.addEventListener('pause', sync);
      v.addEventListener('timeupdate', () => { if (v.duration) { sk.value = Math.round(v.currentTime / v.duration * 1000); tm.textContent = fmtDur(v.currentTime) || '0:00'; tm.textContent += ' / ' + fmtDur(v.duration); } });
      v.addEventListener('click', () => v.paused ? v.play() : v.pause());
      sk.addEventListener('input', () => { if (v.duration) v.currentTime = sk.value / 1000 * v.duration; });
      vol.addEventListener('input', () => { v.volume = vol.value / 100; v.muted = +vol.value === 0; mu.textContent = v.muted ? '開聲音' : '靜音'; });
      v.play().catch(() => sync());
    }
    $('.plx', ov).focus();
  }
  ov.addEventListener('click', (e) => {
    const b = e.target.closest('[data-pl],.plx,a[href^="#"]'); if (!b) return;
    if (b.matches('.plx') || b.matches('a[href^="#"]')) { close(); return; }
    const a = b.dataset.pl, v = $('video', ov);
    if (a === 'prev') go(-1); else if (a === 'next') go(1);
    else if (a === 'toggle' && v) v.paused ? v.play() : v.pause();
    else if (a === 'mute' && v) { v.muted = !v.muted; b.textContent = v.muted ? '開聲音' : '靜音'; }
    else if (a === 'fs') { const s = $('.plstage', ov); if (document.fullscreenElement) document.exitFullscreen(); else if (s.requestFullscreen) s.requestFullscreen().catch(()=>{}); else if (v && v.webkitEnterFullscreen) v.webkitEnterFullscreen(); }
    else if (a === 'share') { if (navigator.share) navigator.share({title:b.dataset.title, url:b.dataset.url}).catch(()=>{}); else navigator.clipboard.writeText(b.dataset.url).then(() => toast('已複製作品連結'), () => toast('請手動複製：' + b.dataset.url)); }
  });
  let ty = null;
  ov.addEventListener('touchstart', (e) => { ty = e.target.closest('.plstage') && !e.target.closest('button') ? e.touches[0].clientY : null; }, {passive:true});
  ov.addEventListener('touchend', (e) => { if (ty === null) return; const d = e.changedTouches[0].clientY - ty; ty = null; if (Math.abs(d) > 70) go(d < 0 ? 1 : -1); }, {passive:true});
  document.body.appendChild(ov); document.body.classList.add('lock'); document.addEventListener('keydown', key);
  draw();
}
H.openPlayer = openPlayer;

/* 三大服務細節頁 */
function pageService(n){
  const c = C(), s = (c.services||[])[n]; if (!s) return notFound();
  const ws = H.works().filter(w => w.service === s.t).slice(0, 6);
  const evs = (H.D.events||[]).filter(itemSeen).sort((a,b) => a.date < b.date ? 1 : -1);
  let h = '<section class="chero" data-illbox>'+(illImg(s.ill, true) || H.poster('svc'+n, s.motif, '16:9'))+'<div class="fhshade"></div><div class="in fhcopy"><p class="k">服務 '+esc(s.k)+'</p><h1>'+esc(s.t)+'</h1><p class="lead">'+esc(s.d)+'</p></div>'+illTag(s.ill)+'</section>';
  h += sec('band light', '<div class="narrow">' + (s.detail||[]).map(d => '<h2 class="h3">'+esc(d[0])+'</h2><p>'+esc(d[1])+'</p>').join('') + '</div>');
  if (n === 0) h += sec('band ember', head('製作流程','一小時訪談，一整個月的影音內容') + '<ol class="steps v">' + (c.process||[]).map((p,i) => '<li><span>'+(i+1)+'</span><b>'+esc(p.t)+'</b><p>'+esc(p.d)+'</p></li>').join('') + '</ol>');
  if (n === 1) h += sec('band cream', head('可以製作的影片','目前開放的短片服務') + '<ul class="tags">' + (s.open||[]).map(x => '<li>'+esc(x)+'</li>').join('') + (s.soon||[]).map(x => '<li class="soon">'+esc(x)+'<span class="bdg wait">籌備中</span></li>').join('') + '</ul><p class="dim sm">人生長篇電影仍在籌備中，尚未開放預約；目前可以先從短片開始。</p>');
  if (n === 2) {
    const up = evs.filter(e => e.date >= today()), past = evs.filter(e => e.date < today())[0];
    h += sec('band cream', head('課程架構','從基礎到完成作品的 14 個單元','以下是完整課程的規劃。目前已舉辦入門分享會，各單元的正式開課時間以活動公告為準。') + '<ol class="mods">' + (c.curriculum||[]).map((m,i) => '<li><span>'+String(i+1).padStart(2,'0')+'</span><b>'+esc(m.t)+'</b>'+(m.state==='open'?'<em class="bdg ok">已開課</em>':'<em class="bdg wait">規劃中</em>')+'</li>').join('') + '</ol>');
    if (past && (past.photos||[]).length) h += sec('band dark', head('活動實拍', past.title, fmtDate(past.date) + (past.place ? '・' + past.place : '')) + '<div class="pgrid three">' + past.photos.slice(0,3).map(p => '<figure class="real" data-illbox><img data-ill="ev" src="'+esc(safeUrl(p.src||p))+'" alt="'+esc(p.cap||past.title)+'" loading="lazy" decoding="async">'+(p.cap?'<figcaption>'+esc(p.cap)+'</figcaption>':'')+'</figure>').join('') + '</div>' + more('#event-'+past.id,'看完整活動紀錄'));
    if (up.length) h += sec('band ember', '<p class="k">報名入口</p><h2>'+esc(up[up.length-1].title)+'</h2><p class="lead">'+esc(fmtDate(up[up.length-1].date))+'（預定）</p><a class="btn" href="#event-'+esc(up[up.length-1].id)+'">查看與報名</a>');
  }
  if (ws.length) h += sec('band dark', head('相關作品', n === 2 ? '課程與學員成果' : '這項服務的作品') + wgrid(ws, 'rel') + more('#portfolio','觀看全部作品'));
  h += bookHTML();
  setMeta(s.t + '｜火辣辣 AI 影像工作室', s.d, '', {'@context':'https://schema.org','@graph':[{'@type':'Service',name:s.t,description:s.d,provider:{'@type':'Organization',name:'HOULALA.WIN 火辣辣 AI 影像工作室',url:SITE}},crumbs([['三大服務','/#services'],[s.t,'/#svc-'+(n+1)]])]}, '/#svc-'+(n+1));
  return h;
}
function comingSoon(){
  setMeta('影音作品集');
  const keys = ['founder_hero','story_shop','story_class','story_edit'];
  return '<section class="band cream"><div class="in">' + head('PORTFOLIO','作品陸續上線中','第一批客戶作品正在製作與取得授權。在那之前，先看看創辦人 Tingna 那部微電影的故事分鏡。') + '<div class="sb4">' + keys.map((k,i) => { const x = illOf(k) || {}; return '<a class="sbf" href="#founder" data-illbox>'+illImg(k)+illTag(k)+'<div><span>分鏡 '+String(i+1).padStart(2,'0')+'</span><b>'+esc(x.caption||x.alt||'')+'</b></div></a>'; }).join('') + '</div><div class="cta"><a class="btn hot" href="#founder">讀 Tingna 的故事</a><a class="btn" href="#book">預約諮詢</a></div></div></section>';
}
function notFound(){ setMeta('找不到頁面'); return sec('band dark', '<h1>找不到這個頁面</h1><p class="lead">作品可能尚未公開或已下架。</p><a class="btn hot" href="#">回首頁</a>'); }

/* ── HOULALA REELS ── */
const reelList = () => H.works().filter(w => vert(w) && w.video_url);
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
  return '<section class="pfhead"><div class="in">'+head('OUR JOURNEY','從一個想法，\n到一個讓更多人被看見的品牌。')+'</div></section>' + sec('band dark', '<ol class="jt">' + j.map(x => '<li class="'+x.state+'"><div class="jd">'+(x.date?esc(fmtDate(x.date)):x.state==='origin'?'起點':(H.mode==='public'?'':'<span class="dim">日期待補</span>'))+'</div><div class="jb"><h3>'+esc(x.title)+(x.state==='planned'?' <span class="bdg hot">預定</span>':x.state==='done'?' <span class="bdg ok">已完成</span>':'')+'</h3>'+(x.body?'<p>'+br(x.body)+'</p>':'')+(safeUrl(x.img)?'<img src="'+esc(safeUrl(x.img))+'" alt="" loading="lazy">':'')+(x.link?(/^#/.test(x.link)?'<a class="more" href="'+esc(x.link)+'">延伸閱讀 →</a>':/^https:\/\//.test(x.link)?'<a class="more" target="_blank" rel="noopener" href="'+esc(x.link)+'">延伸連結 ↗</a>':''):'')+'</div></li>').join('') + '</ol>');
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
  const slot = (arr, n, key, ratio, label) => { const a = (arr||[]).map(u => typeof u === 'string' ? {src:u} : u).filter(u => safeUrl(u.src)); const out = a.map((u,i) => '<figure class="real" data-illbox><img data-ill="ev" src="'+esc(safeUrl(u.src))+'" alt="'+esc(u.cap||label+(i+1))+'" loading="lazy" decoding="async">'+(u.cap?'<figcaption>'+esc(u.cap)+'</figcaption>':'')+'</figure>'); if (!pub) for (let i = a.length; i < n; i++) out.push('<figure class="slot">'+H.poster(key+i, 'stage', ratio)+'<figcaption>'+esc(label)+' '+(i+1)+'・待匯入</figcaption></figure>'); return out.join(''); };
  const hl = {id:e.id+'-hl', motif:'stage', aspect_ratio:'16:9', video_url:e.highlight_url, thumbnail_url:e.highlight_poster, title:'活動精華'};
  const full = {id:e.id+'-full', motif:'stage', aspect_ratio:'16:9', video_url:e.full_url, title:'完整活動影片'};
  const info = [['日期', fmtDate(e.date) + (up ? '（預定）' : '')], ['時間', e.time], ['地點', e.place], ['主題', e.theme], ['講師', e.speaker], ['費用', e.fee], ['名額', e.seats]].map(([k,v]) => [k, v || (pub ? '' : '待公布')]).filter(r => r[1]);
  let h = '<section class="chero">'+imgOr(e.cover, e.id, 'stage', '16:9', e.title)+'<div class="fhshade"></div><div class="in fhcopy"><p class="k">'+(up?'即將舉辦・預定':'活動回顧')+'</p><h1>'+esc(e.title)+'</h1><p class="lead">'+esc(fmtDate(e.date))+(e.place?'・'+esc(e.place):'')+'</p></div></section>';
  h += '<section class="band dark"><div class="in evg"><div><dl class="spec">'+info.map(r => '<div><dt>'+r[0]+'</dt><dd>'+esc(r[1])+'</dd></div>').join('')+'</dl>'+(e.summary?'<p>'+br(e.summary)+'</p>':'')+'</div><div>'+((e.highlight_url||!pub) ? '<h3>活動精華</h3>'+H.media(hl,{controls:true,play:true}) : '')+'</div></div></section>';
  if (up && e.signup_open) h += '<section class="band ember"><div class="in book"><div>'+head('報名','報名 '+e.title)+'<p>時間、地點、費用與名額以本頁公布為準'+(e.time&&e.place?'':'（尚未公布的項目會另行通知）')+'。</p></div><form id="signf" class="form"><label>姓名<input name="name" required></label><label>電話或 Email<input name="contact" required></label><label>人數<input name="n" type="number" min="1" value="1" inputmode="numeric"></label><label class="chk"><input type="checkbox" name="agree" required> 我同意主辦單位使用以上資料聯繫我</label><button class="btn hot">送出報名</button><p class="fmsg" role="status"></p></form></div></section>';
  if (!up) {
    const blk = (t, html, cls) => html ? '<h2>' + t + '</h2><div class="pgrid' + (cls||'') + '">' + html + '</div>' : '';
    const pics = blk('現場照片・活動實拍', slot(e.photos, 12, e.id+'p', '4:5', '活動照片'), ' gal') + blk('講師', slot(e.speaker_photos, 3, e.id+'s', '4:5', '講師照片'), ' three') + blk('教學投影片與作品', slot(e.slides, 3, e.id+'d', '16:9', '投影片'), ' three');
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
const ROUTES = {'':pageHome, top:pageHome, services:pageHome, founder:pageFounder, 'founder-video':pageFounder, portfolio:pageWorks, reels:pageReels, cases:pageCases, bts:pageBts, showcase:pageShowcase, journey:pageJourney, events:pageEvents, book:pageHome, selected:pageHome, academy:pageHome};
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
  else if (/^svc-[123]$/.test(r)) html = pageService(+r.slice(4) - 1);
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
  if (r !== lastRoute) { if (r === 'book') $('#book-sec')?.scrollIntoView(); else if (r === 'selected') $('#selected')?.scrollIntoView(); else if (r === 'academy') $('#academy')?.scrollIntoView(); else if (r === 'services') $('#services')?.scrollIntoView(); else if (r === 'founder-video') $('#founder-video')?.scrollIntoView(); else window.scrollTo(0, 0); }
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
  // 桌機滑過卡片：靜音預覽（只載入滑到的那一支）
  if (matchMedia('(hover:hover) and (pointer:fine)').matches) $$('.wc[data-pv]').forEach(c => { let tm, v; c.addEventListener('mouseenter', () => { tm = setTimeout(() => { v = document.createElement('video'); v.muted = true; v.loop = true; v.playsInline = true; v.className = 'wpv'; v.src = c.dataset.pv; $('.wcm', c).appendChild(v); v.play().catch(()=>{}); }, 350); }); c.addEventListener('mouseleave', () => { clearTimeout(tm); if (v) { v.remove(); v = null; } }); });
  // 比較滑桿
  $$('[data-cmp]').forEach(c => { const rng = $('input', c); rng.addEventListener('input', () => c.style.setProperty('--p', rng.value + '%')); });
  // 精選輪播
  $$('[data-fs]').forEach(b => b.addEventListener('click', () => { const f = $('#featrail'); f.scrollBy({left: +b.dataset.fs * f.clientWidth, behavior:'smooth'}); }));
}

/* 全站點擊處理 */
document.addEventListener('click', async (e) => {
  const t = e.target.closest('[data-play],[data-yt],[data-wcat],[data-wind],[data-more],[data-note],[data-copy],[data-ref],[data-need],[data-cat],[data-mode],[data-reel],[data-lb],[data-flow],[data-sc],[data-ab],[data-sync],.playbtn');
  if (!t) return;
  if (t.dataset.yt) { const m = t.closest('.media'); m.innerHTML = '<iframe src="https://www.youtube-nocookie.com/embed/' + esc(t.dataset.yt) + '?autoplay=1&rel=0&playsinline=1" title="影片" allow="autoplay; fullscreen; encrypted-media; picture-in-picture" allowfullscreen></iframe>'; return; }
  if (t.dataset.play) { e.preventDefault(); openPlayer(t.dataset.play, [...new Set($$('#app [data-play]').map(x => x.dataset.play))]); return; }
  if (t.dataset.more !== undefined) { H.pf.n += 12; const y = scrollY; render(); scrollTo(0, y); return; }
  if (t.dataset.wcat !== undefined) { H.pf.cat = t.dataset.wcat; H.pf.n = 12; if (t.tagName === 'BUTTON') { const y = scrollY; render(); scrollTo(0, y); } return; }
  if (t.dataset.wind !== undefined) { H.pf.ind = t.dataset.wind; H.pf.n = 12; const y = scrollY; render(); scrollTo(0, y); return; }
  if (t.matches('.playbtn')) { const m = t.closest('.media'), v = $('video', m); if (v) { loadVid(v); v.controls = true; v.play().catch(()=>{}); t.remove(); } return; }
  if (t.dataset.copy) { try { await navigator.clipboard.writeText(t.dataset.copy); toast('已複製連結'); } catch(err){ toast('請手動複製：' + t.dataset.copy); } return; }
  if (t.dataset.mode) { H.setMode(t.dataset.mode); toast(t.dataset.mode === 'public' ? '已切換到正式模式：只顯示核准公開的內容' : '已切換到預覽模式'); return; }
  if (t.dataset.reel !== undefined) { openFeed(+t.dataset.reel); return; }
  if (t.dataset.lb !== undefined) { lightbox(+t.dataset.lb); return; }
  if (t.dataset.flow !== undefined) { flowI = +t.dataset.flow; render(); return; }
  if (t.dataset.sc !== undefined) { scI = +t.dataset.sc; render(); return; }
  if (t.dataset.ab !== undefined) { const c = $('[data-cmp]'); c.style.setProperty('--p', t.dataset.ab + '%'); $('input', c).value = t.dataset.ab; return; }
  if (t.dataset.sync !== undefined) { const vs = $$('[data-cmp] video'); if (!vs.length) { toast('這組展示目前是示意畫面，匯入前後影片後即可同步播放'); return; } vs.forEach(v => { loadVid(v); v.currentTime = 0; }); vs.forEach(v => v.play().catch(()=>{})); return; }
  if (t.dataset.ref) { H.bookRef = t.dataset.ref; H.bookNeed = ''; H.bookNote = ''; }
  if (t.dataset.need !== undefined) { H.bookNeed = t.dataset.need; if (!t.dataset.ref) H.bookRef = ''; if (!t.dataset.note) H.bookNote = ''; }
  if (t.dataset.note) { H.bookNote = t.dataset.note; if (t.dataset.need === undefined) H.bookNeed = ''; }
  if ((t.dataset.ref || t.dataset.need !== undefined || t.dataset.note) && location.hash === '#book') { render(); $('#book-sec')?.scrollIntoView(); }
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
