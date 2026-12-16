/* HOULALA.WIN V4.0 — 預設內容（種子資料）
   只在資料庫是空的、或本機預覽時使用。正式內容一律以後台資料為準。 */
window.H = window.H || {};

H.CATS = ['創辦人 Simon','房地產','金融理財','專業知識','企業形象','業務行銷','AI 數位人','AI 教學','活動紀錄','人生故事'];
H.STATUS = {demo:'DEMO 示意',draft:'草稿',published:'已發布',scheduled:'預約發布',archived:'已封存'};
H.VIS = {internal:'內部預覽',public:'公開展示',unlisted:'限定連結',pending:'尚待授權',blocked:'禁止公開'};
H.RIGHTS = {pending:'尚待確認',cleared:'已取得授權',restricted:'限制使用'};
H.CONSENT = {pending:'尚待同意',cleared:'已取得肖像／聲音同意',not_required:'不需要（無可辨識人物）'};

(function(){
  const base = {subtitle:'',description:'',industry:'',service_type:'',creator:'',client_name:'',video_source:'upload',video_url:'',thumbnail_url:'',poster_url:'',duration:0,aspect_ratio:'9:16',subtitle_url:'',transcript:'',production_date:'',published_at:'',featured:false,tags:[],seo_title:'',seo_description:'',og_image:'',status:'draft',is_demo:false,rights_status:'pending',consent_status:'pending',visibility:'internal',background:'',need:'',strategy:'',method:'',ai_tech:'',motif:'',deleted_at:''};
  let n = 0; const list = [];
  const W = (o) => { n++; const id = o.id || ('w' + String(n).padStart(3,'0')); const w = Object.assign({}, base, {id, display_order:n*10, created_at:'2026-12-15T22:00:00+08:00', updated_at:'2026-12-15T22:00:00+08:00'}, o, {id}); list.push(w); return w; };

  /* 第一批待匯入作品（第 07 節）：正式作品槽位，尚未取得影片前一律為草稿 */
  const A = [
    ['rate-hike-mortgage','升息對房貸的影響','升息一碼，每月房貸會多繳多少？用一支短片說清楚。'],
    ['landlord-tenant-rent','房東與房客的租金議題','漲租、押金、修繕責任，房東與房客最常吵的三件事。'],
    ['presale-default-risk','預售屋違約與交屋風險','簽約之後才發現問題？預售屋違約與交屋前要注意的事。'],
    ['rental-dispute-quality','租屋糾紛與居住品質','租屋糾紛怎麼避免，居住品質怎麼看。'],
    ['three-years-no-buy','看房三年仍然沒有買房','為什麼看了三年還是沒買？卡住的往往不是預算。'],
    ['resale-spread-analysis','中古屋投資與價差分析','看懂價差，先算風險：中古屋買進、整修、轉售怎麼算。']
  ];
  A.forEach(([slug,title,sub]) => W({slug,title,subtitle:sub,category:'房地產',industry:'房地產',service_type:'知識短影音',creator:'Simon',aspect_ratio:'9:16',tags:['創辦人 Simon','房地產'],motif:'city',featured: slug==='rate-hike-mortgage'||slug==='resale-spread-analysis'}));

  const B = [
    ['first-ai-sharing','火辣辣首次 AI 分享會','活動紀錄','16:9','活動紀錄影片','stage','2026-12-12'],
    ['ai-shorts-tutorial','AI 短影音製作教學','AI 教學','9:16','AI 教學影片','ai',''],
    ['ai-clone-demo','AI 分身製作展示','AI 數位人','9:16','AI 數位人','face',''],
    ['ai-image-demo','AI 圖片生成展示','AI 教學','9:16','AI 教學影片','ai',''],
    ['ai-edit-before-after','AI 短影音剪輯前後比較','AI 教學','16:9','剪輯包裝','studio',''],
    ['course-bts','課程幕後花絮','活動紀錄','16:9','活動紀錄影片','studio','']
  ];
  B.forEach(([slug,title,cat,ratio,svc,motif,date]) => W({slug,title,category:cat,industry:'AI 教育',service_type:svc,aspect_ratio:ratio,motif,production_date:date,tags:[cat]}));

  const C = [
    ['agent-personal-brand','房仲個人品牌','業務行銷','房地產','9:16','person'],
    ['founder-introduction','企業創辦人介紹','企業形象','企業','16:9','person'],
    ['sales-self-intro','業務自我介紹','業務行銷','業務','9:16','person'],
    ['lecturer-introduction','專業講師介紹','專業知識','教育','9:16','stage'],
    ['product-film','產品形象影片','企業形象','企業','16:9','studio'],
    ['brand-story-film','企業品牌故事','企業形象','企業','16:9','film']
  ];
  C.forEach(([slug,title,cat,ind,ratio,motif]) => W({slug,title,category:cat,industry:ind,service_type:cat==='企業形象'?'品牌影片':'個人品牌短影音',aspect_ratio:ratio,motif,tags:[cat]}));

  const D = [
    ['parents-life-story','父母人生故事'],['old-photo-revival','老照片影像重建'],['startup-journey-film','創業歷程紀錄'],['family-memory-film','家庭回憶電影']
  ];
  D.forEach(([slug,title]) => W({slug,title,category:'人生故事',industry:'個人與家庭',service_type:'人生故事電影',aspect_ratio:'16:9',motif:'film',tags:['人生故事']}));

  /* Demo 示意作品：只在預覽模式出現，正式模式永遠不會公開 */
  const demo = (o) => W(Object.assign({status:'demo',is_demo:true,visibility:'internal',rights_status:'cleared',consent_status:'not_required',video_source:'upload',duration:6,description:'這是網站預覽用的示意作品，用來呈現版面與播放效果，不代表真實客戶或成果。'}, o));
  const V = ['media/demo-v1.mp4','media/demo-v2.mp4'];
  [['房地產','city','買房前一定要算的三筆錢'],['金融理財','chart','現金流與負債比，一張圖看懂'],['業務行銷','person','業務的 30 秒自我介紹'],['專業知識','stage','講師的一分鐘觀點'],['AI 教學','ai','一張照片做出短影音'],['企業形象','studio','創辦人的品牌一句話'],['房地產','city','租金報酬率怎麼算'],['業務行銷','person','客戶最常問的五個問題']]
    .forEach(([cat,motif,title],i) => demo({slug:'demo-reel-'+(i+1),title,category:cat,industry:cat,service_type:'知識短影音',aspect_ratio:'9:16',motif,video_url:V[i%2],featured:i<4,tags:[cat],production_date:'2026-12-0'+(i%9+1)}));
  [['企業形象','studio','品牌形象片（概念）'],['專業知識','stage','講座精華（概念）'],['人生故事','film','人生故事電影預告（概念）']]
    .forEach(([cat,motif,title],i) => demo({slug:'demo-film-'+(i+1),title,category:cat,industry:cat,service_type:cat==='人生故事'?'人生故事電影':'品牌影片',aspect_ratio:'16:9',motif,video_url:'media/demo-h1.mp4',featured:i===0,tags:[cat]}));
  [['9:16','AI 數位人播報（概念）'],['16:9','AI 數位人課程講解（概念）'],['9:16','多語言數位人（概念）'],['9:16','數位人產品介紹（概念）']]
    .forEach(([ratio,title],i) => demo({slug:'demo-avatar-'+(i+1),title,category:'AI 數位人',industry:'AI 應用',service_type:'AI 數位人',aspect_ratio:ratio,motif:'face',video_url: ratio==='9:16'?V[i%2]:'media/demo-h1.mp4',tags:['AI 數位人']}));
  [['工作坊實作（概念）'],['講座現場（概念）'],['學員成果發表（概念）'],['企業內訓（概念）']]
    .forEach(([title],i) => demo({slug:'demo-event-'+(i+1),title,category:'活動紀錄',industry:'AI 教育',service_type:'活動紀錄影片',aspect_ratio:'16:9',motif:'stage',video_url:'media/demo-h1.mp4',tags:['活動紀錄']}));

  H.SEED_WORKS = list;
})();

/* 品牌文案（可在後台修改，有草稿、發布與歷史版本） */
H.SEED_CONTENT = {
  heroes: [
    {title:'讓專業被看見', sub:'一小時訪談，一整個月的影音內容。火辣辣用 AI 與影像，把你的專業變成市場看得見的作品。'},
    {title:'讓故事被聽見', sub:'每一個有價值的人，都值得被更多人看見。從訪談、腳本到成片，我們陪你把故事說清楚。'},
    {title:'讓人生被記住', sub:'把父母一輩子的故事，做成一部可以留給下一代的電影。'}
  ],
  mission: '透過 AI 與影像創作，讓更多人有機會被市場認識，也讓更多珍貴的人生故事能夠被保留下來。',
  brand_story: '火辣辣 AI 影像工作室是一家 AI 影音製作工作室，也是一個 AI 教育品牌。我們幫業務、專業工作者與企業主，用每月一次的深度訪談，產出一整個月的影音內容；也透過課程與分享會，讓更多人學會用 AI 說自己的故事。',
  founder_name: 'Simon',
  founder_title: 'Founder of Houlala AI Studio',
  founder_title_zh: '火辣辣 AI 影像工作室創辦人',
  founder_headline: '一個做了17年業務的人，\n為什麼決定成立 AI 影像工作室？',
  founder_sub: '因為我相信，\n每一個有價值的人，\n都值得被更多人看見。',
  founder_home: '我做了17年的業務，深刻了解一個人有多好的專業，往往需要被市場看見，才有機會轉化成真正的影響力。\n\n因此，我們成立了火辣辣。',
  founder_story: '我一直相信，這個世界上最可惜的事情之一，就是一個明明很有能力的人，卻始終沒有機會讓別人看見他的價值。\n\n過去17年，我從事電子零組件的業務工作，也長期投入房地產投資、教學與個人品牌經營。\n\n在這段過程中，我接觸了許多優秀的業務、企業主、創業者及專業工作者。他們擁有豐富的經驗、專業的知識，以及許多值得分享的故事。\n\n但是許多人沒有時間拍影片，不知道該分享什麼，不習慣面對鏡頭，也難以負擔長期的影像製作成本。\n\nAI 時代的到來，讓我開始重新思考這件事情。\n\n如果一個人只需要花一個小時，分享自己的專業，就有機會產出一整個月的影音內容呢？\n\n如果每一位業務，都能擁有自己的影音團隊呢？\n\n如果有一天，我們甚至能夠將父母一輩子的故事，製作成一部可以留給下一代的電影呢？\n\n這些想法，成為火辣辣的起點。\n\n我們希望透過 AI 與影像創作，讓更多人有機會被市場認識，也讓更多珍貴的人生故事能夠被保留下來。\n\n讓專業被看見。\n讓故事被聽見。\n讓人生被記住。\n\n這就是我們成立火辣辣的初心。',
  founder_story_confirmed: false,
  founder_photo_url: '', founder_photo_mobile_url: '', founder_signature_url: '',
  founder_video_url: '', founder_video_poster: '', founder_short_url: '', founder_video_subtitle: '',
  founder_video_summary: '創辦人 Simon 談為什麼從 17 年業務工作走進 AI 影像：讓有能力的人被看見、讓每位業務擁有自己的影音團隊，以及把父母的人生故事留給下一代。',
  founder_transcript: '',
  beliefs: ['專業值得被看見。','知識值得被傳承。','人生值得被記住。'],
  founder_cta: '讓我們一起，\n把你的故事變成影像。',
  team: [{name:'Simon', role:'創辦人', bio:'', photo_url:''}],
  needs: [
    {t:'業務與房仲', d:'沒時間拍片，但需要持續曝光與信任感。'},
    {t:'專業工作者', d:'律師、會計師、顧問，把專業講成大家聽得懂的短片。'},
    {t:'企業創辦人', d:'用創辦人的故事，建立品牌溫度。'},
    {t:'講師與教練', d:'把課程精華變成招生用的影音內容。'},
    {t:'想學 AI 影音的人', d:'從零開始，學會用 AI 做自己的短影音。'},
    {t:'想留下家人故事的人', d:'把長輩的人生，做成一部可以傳下去的電影。'}
  ],
  services: [
    {t:'個人品牌短影音', d:'每月一次深度訪談，產出整月份的 9:16 知識短影音。', motif:'person'},
    {t:'AI 數位人與分身', d:'在取得本人肖像與聲音授權下，製作 AI 分身影片，減少反覆拍攝。', motif:'face'},
    {t:'企業與品牌影片', d:'創辦人介紹、產品形象、企業故事的完整 16:9 影片。', motif:'studio'},
    {t:'人生故事電影', d:'訪談、老照片整理與影像重建，製作家庭紀錄電影。（籌備中）', motif:'film'}
  ],
  process: [
    {t:'深度訪談', d:'每月一次、約一小時，聊你的專業與故事。'},
    {t:'AI 選題', d:'從訪談整理出一整個月的主題與腳本。'},
    {t:'製作與剪輯', d:'數位人、字幕、配樂與包裝。'},
    {t:'你審核', d:'確認內容正確、語氣像你。'},
    {t:'交付成片', d:'交付可直接發布的影片檔。'}
  ],
  plans: [
    {name:'個人品牌短影音', price:'待設定', note:'價格由後台設定', items:['每月深度訪談','9:16 知識短影音','內容與支數待設定']},
    {name:'AI 數位人', price:'待設定', note:'價格由後台設定', items:['需本人肖像與聲音授權','內容待設定']},
    {name:'企業與品牌影片', price:'待設定', note:'價格由後台設定', items:['創辦人介紹、產品形象','內容待設定']},
    {name:'課程與活動', price:'面議', note:'企業內訓・講座', items:['AI 短影音工作坊','企業內訓','活動紀錄']}
  ],
  pricing_confirmed: false,
  life_film: {title:'一部屬於你們家的電影', sub:'從訪談、老照片到動態影像，把長輩的一生整理成可以留給下一代的作品。', status:'籌備中'},
  tools: [
    {t:'短影音選題產生器', d:'輸入你的行業，產生 30 個可以拍的題目。', status:'籌備中'},
    {t:'拍攝前準備清單', d:'第一次面對鏡頭前，該準備的 12 件事。', status:'籌備中'},
    {t:'口播字數計算', d:'貼上講稿，估算影片長度。', status:'籌備中'}
  ],
  knowledge: [
    {t:'AI 分身影片需要哪些授權？', d:'肖像、聲音與使用範圍，一次說清楚。', status:'籌備中'},
    {t:'一小時訪談如何變成 10 支短片', d:'火辣辣的選題與腳本方法。', status:'籌備中'},
    {t:'直式與橫式影片該怎麼選', d:'不同平台與用途的比例建議。', status:'籌備中'}
  ],
  faq: [
    {q:'我不習慣面對鏡頭，也可以做嗎？', a:'可以。我們從訪談開始，你只要像聊天一樣分享專業；是否露臉、是否使用 AI 分身，都可以和你討論後決定。'},
    {q:'AI 分身會不會被拿去做別的用途？', a:'AI 分身與聲音只會在取得你書面同意的範圍內使用，素材的保存與刪除方式會寫在合約中。'},
    {q:'影片交付後由誰發布？', a:'我們負責製作與交付影片檔，發布由你自己的帳號進行。'},
    {q:'網站上的作品都是真實客戶嗎？', a:'正式網站只會展示已取得公開授權的真實作品；標示為示意或概念的內容不代表真實客戶。'}
  ],
  bts: [
    {t:'客戶深度訪談',img:''},{t:'團隊討論腳本',img:''},{t:'AI 選題畫面',img:''},{t:'數位人製作過程',img:''},{t:'攝影燈光與拍攝',img:''},
    {t:'剪輯工作畫面',img:''},{t:'配音與字幕',img:''},{t:'客戶作品審核',img:''},{t:'教學活動準備',img:''},{t:'影片正式交付',img:''}
  ],
  bts_flow: [
    {t:'原始訪談',d:'約一小時的錄音與錄影，保留客戶原本的說法。',img:''},
    {t:'整理後腳本',d:'把口語整理成 60 秒內講得完的段落。',img:''},
    {t:'分鏡設計',d:'決定每一句話搭配的畫面、字幕與節奏。',img:''},
    {t:'剪輯畫面',d:'數位人、B-roll、字幕與配樂合成。',img:''},
    {t:'正式成品',d:'客戶確認後交付，可直接發布。',img:''}
  ],
  showcase: [
    {t:'原始照片與數位人',a:'原始照片',b:'數位人',how:'以本人授權的照片建立人物模型，再依腳本產生說話影像。',fit:'個人品牌短影音、AI 數位人',limit:'必須取得本人肖像授權；動作幅度有限。',before:'',after:''},
    {t:'真人影片與 AI 分身',a:'真人影片',b:'AI 分身',how:'用一段真人錄影訓練分身，之後只需要文字腳本。',fit:'高頻短影音',limit:'需肖像與聲音雙重授權。',before:'',after:''},
    {t:'原始訪談與完成短影音',a:'原始訪談',b:'完成短影音',how:'從長訪談挑出觀點，剪成 30～60 秒短片。',fit:'所有短影音方案',limit:'內容需由本人審核。',before:'',after:''},
    {t:'剪輯前後比較',a:'剪輯前',b:'剪輯後',how:'自動去除停頓與口誤，加上節奏與畫面切換。',fit:'口播影片',limit:'',before:'',after:''},
    {t:'字幕包裝前後比較',a:'無字幕',b:'字幕包裝',how:'繁體中文字幕、重點字放大與品牌色。',fit:'所有影片',limit:'',before:'',after:''},
    {t:'原始聲音與授權聲音生成',a:'原始聲音',b:'授權聲音',how:'在本人同意下建立聲音模型，用於旁白。',fit:'旁白、多語言版本',limit:'需本人書面同意，不得模仿他人聲音。',before:'',after:''},
    {t:'靜態老照片與動態影像',a:'老照片',b:'動態影像',how:'修復老照片並加入細微動態。',fit:'人生故事電影',limit:'動態為 AI 重建，非真實錄影。',before:'',after:''},
    {t:'原始背景與 AI 情境',a:'原始背景',b:'AI 情境',how:'替換或延伸背景，建立適合主題的場景。',fit:'品牌影片、短影音',limit:'',before:'',after:''},
    {t:'單一語言與多語言影像',a:'中文',b:'多語言',how:'翻譯腳本並以授權聲音產生其他語言版本。',fit:'企業、跨境業務',limit:'需本人聲音授權。',before:'',after:''},
    {t:'長影片轉換成多支短影音',a:'長影片',b:'多支短片',how:'一支長影片自動切成多支主題短片。',fit:'講座、課程、訪談',limit:'',before:'',after:''}
  ],
  contact: {email:'', phone:'', line:'', address:''},
  social: {facebook:'https://www.facebook.com/simonchao888/', youtube:'https://www.youtube.com/@simonhouse168', instagram:'', threads:''}
};

/* 創辦人時間軸：沒有確認年份的節點不補年份 */
H.SEED_FTL = [
  {id:'f1',order:1,year:'',title:'電子零組件業務職涯',body:'17 年電子零組件業務工作。',img:'',img_m:'',video:'',link:''},
  {id:'f2',order:2,year:'2010',title:'房地產投資歷程',body:'2010 年開始投資房地產，累積 250 間以上實際交易。',img:'',img_m:'',video:'',link:''},
  {id:'f3',order:3,year:'',title:'教育與知識分享',body:'',img:'',img_m:'',video:'',link:''},
  {id:'f4',order:4,year:'',title:'個人品牌經營',body:'',img:'',img_m:'',video:'',link:'https://www.youtube.com/@simonhouse168'},
  {id:'f5',order:5,year:'',title:'開始研究 AI 影像',body:'',img:'',img_m:'',video:'',link:''},
  {id:'f6',order:6,year:'',title:'成立火辣辣',body:'',img:'',img_m:'',video:'',link:''},
  {id:'f7',order:7,year:'',title:'未來願景',body:'讓每一位業務都擁有自己的影音團隊。',img:'',img_m:'',video:'',link:''}
];

/* 品牌發展歷程：未來活動一律標示預定 */
H.SEED_JOURNEY = [
  {id:'j1',order:1,date:'',title:'創業構想',body:'',state:'pending',img:'',video:'',link:''},
  {id:'j2',order:2,date:'',title:'首次 AI 影像研究',body:'',state:'pending',img:'',video:'',link:''},
  {id:'j3',order:3,date:'',title:'第一支短影音',body:'',state:'pending',img:'',video:'',link:''},
  {id:'j4',order:4,date:'',title:'第一次客戶訪談',body:'',state:'pending',img:'',video:'',link:''},
  {id:'j5',order:5,date:'2026-12-12',title:'火辣辣首次 AI 分享會',body:'第一場 AI 短影音分享會。',state:'done',img:'',video:'',link:'#event-ai-sharing-20261212'},
  {id:'j6',order:6,date:'2027-01-09',title:'下一場分享會（預定）',body:'時間、地點與報名方式公布於活動頁。',state:'planned',img:'',video:'',link:'#event-ai-sharing-20270109'},
  {id:'j7',order:7,date:'',title:'AI 工作坊',body:'',state:'pending',img:'',video:'',link:''},
  {id:'j8',order:8,date:'',title:'首次企業合作',body:'',state:'pending',img:'',video:'',link:''},
  {id:'j9',order:9,date:'',title:'人生電影計畫',body:'',state:'planned',img:'',video:'',link:''},
  {id:'j10',order:10,date:'',title:'未來 AI 自動化平台',body:'',state:'planned',img:'',video:'',link:''}
];

H.SEED_EVENTS = [
  {id:'ai-sharing-20261212',title:'火辣辣 AI 短影音分享會',date:'2026-12-12',time:'',place:'',theme:'AI 短影音入門',speaker:'',status:'published',summary:'火辣辣第一場 AI 短影音分享會。',review:'',cover:'',highlight_url:'',full_url:'',photos:[],speaker_photos:[],slides:[],student_works:[],testimonials:[],fee:'',seats:'',signup_open:false},
  {id:'ai-sharing-20270109',title:'火辣辣 AI 分享會（第二場）',date:'2027-01-09',time:'',place:'',theme:'',speaker:'',status:'published',summary:'第二場分享會預定於 2027 年 1 月 9 日舉辦，時間、地點與報名方式將另行公布。',review:'',cover:'',highlight_url:'',full_url:'',photos:[],speaker_photos:[],slides:[],student_works:[],testimonials:[],fee:'',seats:'',signup_open:true}
];

H.CASE_SECTIONS = ['客戶背景','原本面對的問題','品牌經營目標','火辣辣提供的解決方案','訪談及製作過程','原始素材','製作完成的影片','實際成效','客戶回饋','預約同類型服務'];
H.SEED_CASES = [
  ['realestate','房地產業務','city'],['insurance','金融保險業務','chart'],['founder','企業創辦人','person'],['lecturer','專業講師','stage'],['personal','個人品牌','person'],['event','活動紀錄','stage']
].map(([slug,t,motif],i) => ({id:'case-'+slug, slug, order:i+1, template:t, title:t+'案例範本', motif, status:'demo', is_demo:true,
  sections: H.CASE_SECTIONS.map(s => ({h:s, body:''})), work_ids:[],
  show:{client_name:false,real_name:false,logo:false,views:false,reach:false,inquiries:false,deals:false,video_count:false,review:false},
  client_name:'', real_name:'', logo:'', views:'', reach:'', inquiries:'', deals:'', video_count:'', review:'', cover:''}));
