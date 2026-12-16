/* HOULALA.WIN V4.0 — 預設內容（種子資料）
   只在資料庫是空的、或本機預覽時使用。正式內容一律以後台資料為準。 */
window.H = window.H || {};

/* 作品館分類與產業（篩選用） */
H.CATS = ['個人品牌','AI 數位人','知識型短影音','人物故事','企業品牌','AI 創意影像','活動紀錄','學員作品'];
H.INDS = ['房地產','金融保險','教育培訓','醫療健康','餐飲零售','室內設計','專業服務','家庭與人生紀錄','其他產業'];
H.STATUS = {demo:'Demo',draft:'草稿',published:'已發布',archived:'已下架'};

/* ════════ 影音作品資料（全站唯一來源） ════════
   新增作品：複製一筆 W({...})，填好欄位即可。
   正式公開的條件（缺一不可）：status:'published'、visibility:'public'、rights_status:'cleared'、
   consent_status:'cleared' 或 'not_required'、is_demo:false。
   欄位：slug 網址代稱｜title 名稱｜subtitle 一句故事摘要｜description 說明｜thumbnail_url 封面｜
   video_url 影片（mp4 路徑、YouTube 或其他平台網址）｜preview_url 靜音預覽（可省略）｜duration 秒數｜
   aspect_ratio '9:16' 或 '16:9'｜category 分類｜industry 產業｜tags｜nature 作品性質｜service 對應服務｜
   background 故事背景｜need 客戶需求或創作目的｜strategy 創意發想｜method 製作方式｜ai_tech AI 技術應用｜
   featured 精選｜display_order 排序（小的在前）｜published_at｜seo_title｜seo_description */
(function(){
  const base = {subtitle:'',description:'',industry:'其他產業',service:'',creator:'',video_url:'',preview_url:'',thumbnail_url:'',duration:0,aspect_ratio:'9:16',published_at:'',featured:false,tags:[],seo_title:'',seo_description:'',status:'draft',is_demo:false,rights_status:'pending',consent_status:'pending',visibility:'internal',nature:'正式作品',background:'',need:'',strategy:'',method:'',ai_tech:'',motif:'',deleted_at:''};
  let n = 0; const list = [];
  const W = (o) => { n++; const w = Object.assign({}, base, {id:'w'+String(n).padStart(3,'0'), display_order:n*10}, o); list.push(w); return w; };
  const S1 = 'AI 短影音製作與代操', S2 = '個人故事與品牌影像製作', S3 = 'AI 短影音完整教學學院';

  /* ── 正式作品 ── */
  W({slug:'ai-sharing-20261212-highlight', title:'火辣辣 AI 短影音分享會｜活動精華', subtitle:'第一堂課：不必會拍攝、不必先露臉，今天就動手。',
     description:'2026 年 12 月 12 日，火辣辣第一場 AI 短影音分享會的現場紀錄。',
     category:'活動紀錄', industry:'教育培訓', service:S3, nature:'活動實拍', aspect_ratio:'16:9', duration:24,
     video_url:'assets/events/1212/highlight-v2.mp4', thumbnail_url:'assets/events/1212/group.webp', thumbnail_small:'assets/events/1212/group-800.webp',
     background:'火辣辣第一場 AI 短影音分享會，在新竹的火辣辣共享空間舉辦。',
     need:'記錄第一堂課的現場，讓還沒參加過的人知道課堂上會做什麼。',
     method:'現場手機錄影與照片剪輯，加上字幕，搭配課堂現場的收音。',
     featured:true, status:'published', visibility:'public', rights_status:'cleared', consent_status:'cleared', published_at:'2026-12-16', tags:['分享會','AI 短影音教學']});

  /* ── 待上架的正式作品槽位（草稿，任何模式都不會顯示；拿到影片後補上 video_url、thumbnail_url 再改成 published） ── */
  [['rate-hike-mortgage','升息對房貸的影響','升息一碼，每月房貸會多繳多少？'],['landlord-tenant-rent','房東與房客的租金議題','漲租、押金、修繕責任，最常吵的三件事。'],['presale-default-risk','預售屋違約與交屋風險','簽約之後才發現問題？交屋前要注意的事。'],['rental-dispute-quality','租屋糾紛與居住品質','租屋糾紛怎麼避免，居住品質怎麼看。'],['three-years-no-buy','看房三年仍然沒有買房','卡住的往往不是預算。'],['resale-spread-analysis','中古屋投資與價差分析','看懂價差，先算風險。']]
    .forEach(([slug,title,sub]) => W({slug,title,subtitle:sub,category:'知識型短影音',industry:'房地產',service:S1,creator:'Simon',tags:['Simon','房地產'],motif:'city'}));

  /* ── Demo 示意作品（只在預覽環境出現，正式站不會顯示；替換方式：把 is_demo 改成 false 並填入真實影片與授權） ── */
  const D = (o) => W(Object.assign({thumbnail_small:(o.thumbnail_url||'').replace(/\.webp$/,'-800.webp'), status:'demo', is_demo:true, nature: o.thumbnail_url ? 'AI 情境示意' : '概念展示', description:'這是預覽用的概念展示，用來呈現作品館的版面與分類，不是真實客戶案例。'}, o));
  D({slug:'demo-mother-daughter', title:'翻開相簿的那一頁', subtitle:'母女故事：我想讓女兒認識還不是媽媽的我。', category:'人物故事', industry:'家庭與人生紀錄', service:S2, aspect_ratio:'16:9', thumbnail_url:'assets/album.webp', featured:true});
  D({slug:'demo-realestate-3', title:'買房前一定要算的三筆錢', subtitle:'房地產知識：頭期款之外，最常被忽略的支出。', category:'知識型短影音', industry:'房地產', service:S1, motif:'city', featured:true});
  D({slug:'demo-avatar-lecturer', title:'講師分身的一分鐘課', subtitle:'AI 數位人：不進棚，也能每週更新。', category:'AI 數位人', industry:'教育培訓', service:S1, motif:'face', featured:true});
  D({slug:'demo-shop-memory', title:'柑仔店的下午', subtitle:'家庭回憶：書包放在一旁，幫忙顧店的那個小女孩。', category:'人物故事', industry:'家庭與人生紀錄', service:S2, aspect_ratio:'16:9', thumbnail_url:'assets/shop.webp', featured:true});
  D({slug:'demo-insurance-30s', title:'30 秒說清楚一張保單', subtitle:'保險業務：把條款講成客戶聽得懂的話。', category:'個人品牌', industry:'金融保險', service:S1, motif:'person', featured:true});
  D({slug:'demo-women-founder', title:'26 歲的第一塊招牌', subtitle:'女性創業：從講台到自己的補習班。', category:'人物故事', industry:'教育培訓', service:S2, aspect_ratio:'16:9', thumbnail_url:'assets/class.webp'});
  D({slug:'demo-coffee', title:'巷口的那杯手沖', subtitle:'咖啡店品牌：一間小店為什麼開在這裡。', category:'企業品牌', industry:'餐飲零售', service:S2, motif:'studio'});
  D({slug:'demo-rent-yield', title:'租金報酬率怎麼看', subtitle:'房地產知識：一張圖看懂毛報酬與淨報酬。', category:'知識型短影音', industry:'房地產', service:S1, motif:'chart'});
  D({slug:'demo-old-photo', title:'把老照片變成會動的回憶', subtitle:'AI 創意影像：依照記憶重現一間教室。', category:'AI 創意影像', industry:'家庭與人生紀錄', service:S2, aspect_ratio:'16:9', thumbnail_url:'assets/edit.webp'});
  D({slug:'demo-interior-before-after', title:'老屋翻新前後', subtitle:'室內設計：三十年老屋的三個改變。', category:'個人品牌', industry:'室內設計', service:S1, motif:'city'});
  D({slug:'demo-startup-day1', title:'第一間店開張那天', subtitle:'創業故事：鐵門拉起來的那個早上。', category:'人物故事', industry:'餐飲零售', service:S2, aspect_ratio:'16:9', motif:'film'});
  D({slug:'demo-avatar-multilang', title:'多語言產品介紹', subtitle:'AI 數位人：同一支影片，三種語言。', category:'AI 數位人', industry:'專業服務', service:S1, motif:'face'});
  D({slug:'demo-lawyer-1min', title:'律師的一分鐘觀點', subtitle:'職場專業：租約裡最該看的一條。', category:'知識型短影音', industry:'專業服務', service:S1, motif:'stage'});
  D({slug:'demo-factory', title:'三十年的工廠，第二代的選擇', subtitle:'企業形象：留下來的理由。', category:'企業品牌', industry:'其他產業', service:S2, aspect_ratio:'16:9', motif:'studio'});
  D({slug:'demo-student-first', title:'我的第一支 AI 短影音', subtitle:'學員作品：從一個想法到一支成品。', category:'學員作品', industry:'教育培訓', service:S3, motif:'ai'});
  D({slug:'demo-father-youth', title:'二十歲的那台機車', subtitle:'父親的青春：他年輕時的樣子。', category:'人物故事', industry:'家庭與人生紀錄', service:S2, aspect_ratio:'16:9', motif:'film'});
  D({slug:'demo-insurance-faq', title:'客戶最常問的五個問題', subtitle:'保險業務：一次回答，重複使用。', category:'知識型短影音', industry:'金融保險', service:S1, motif:'chart'});
  D({slug:'demo-old-street', title:'五十年前的老街', subtitle:'歷史城市重現：阿公口中的那條街。', category:'AI 創意影像', industry:'其他產業', service:S2, aspect_ratio:'16:9', motif:'city'});
  D({slug:'demo-designer-quote', title:'設計師的一句話', subtitle:'室內設計：好住比好看重要。', category:'個人品牌', industry:'室內設計', service:S1, motif:'person'});
  D({slug:'demo-doctor-sleep', title:'醫師談睡眠', subtitle:'職場專業：把門診最常講的話做成短片。', category:'知識型短影音', industry:'醫療健康', service:S1, motif:'person'});
  D({slug:'demo-company-day', title:'我們的一天', subtitle:'企業形象：從早會到收工。', category:'企業品牌', industry:'專業服務', service:S2, aspect_ratio:'16:9', motif:'stage'});
  D({slug:'demo-student-shop', title:'用 AI 介紹我的店', subtitle:'學員作品：課堂上完成的店家短片。', category:'學員作品', industry:'餐飲零售', service:S3, motif:'ai'});
  D({slug:'demo-station-morning', title:'火車站前的早晨', subtitle:'歷史城市重現：通勤的人與賣早點的攤子。', category:'AI 創意影像', industry:'其他產業', service:S2, aspect_ratio:'16:9', motif:'film'});
  D({slug:'demo-workshop', title:'工作坊實作花絮', subtitle:'活動紀錄：大家一起動手的兩個小時。', category:'活動紀錄', industry:'教育培訓', service:S3, aspect_ratio:'16:9', motif:'stage'});

  H.SEED_WORKS = list;
})();

/* 品牌文案（可在後台修改，有草稿、發布與歷史版本） */
H.SEED_CONTENT = {
  heroes: [
    {title:'讓專業被看見。\n讓故事被聽見。\n讓人生被記住。', sub:'AI 是我們的工具，故事才是我們的靈魂。AI 短影音製作與代操、個人故事與品牌影像、AI 短影音教學學院，陪你把想說的故事做成作品。'}
  ],
  mission: '透過 AI 與影像創作，讓更多人有機會被市場認識，也讓更多珍貴的人生故事能夠被保留下來。',
  brand_story: '火辣辣 AI 影像工作室從創辦人 Tingna 想拍給女兒看的一部微電影開始。現在我們做三件事：幫你製作並代操 AI 短影音、把個人故事與品牌做成影像，以及開課教你自己做 AI 短影音。',
  founder_name: 'Tingna',
  founder_title: '火辣辣 AI 影像工作室創辦人',
  founder_title_zh: '火辣辣 AI 影像工作室創辦人',
  founder_home_title: '我想讓女兒認識我，從我還不是她媽媽的時候開始。',
  founder_home: '小學二年級，我在家裡幫忙顧店。18 歲，我站上講台。26 歲，我開了自己的補習班。這些日子，我很想讓女兒看看，卻發現好多重要的時刻，當年根本沒拍下來。於是，我開始試著用 AI，把自己的故事拍成一部微電影。',
  founder_headline: '每個人的人生，\n都值得被拍成一部電影。',
  founder_seo_title: '創辦人 Tingna 的故事',
  founder_seo_desc: '從小學二年級幫忙顧店，到 18 歲教書、26 歲創業，Tingna 想讓女兒看見媽媽年輕時的模樣。這部用 AI 重現記憶的微電影，是火辣辣 AI 影像工作室的起點。',
  /* 創辦人頁正文：p 段落、h 小標、fig 插圖（對應 illustrations 的欄位名稱）、quote 引言 */
  founder_story: [
    {p:'我是 Tingna，火辣辣 AI 影像工作室的創辦人。', lead:true},
    {p:'我常想，等女兒長大了，如果她想知道媽媽年輕時是什麼樣子，我能拿什麼給她看？'},
    {fig:'story_shop'},
    {p:'我想讓她看見小學二年級就在家裡幫忙顧店的我，也想讓她看見 18 歲那年，站在補習班講台上教書的我。到了 26 歲，我有了自己的補習班，第一次當起了老闆。'},
    {h:'有些日子，忙著過，就忘了拍'},
    {p:'後來，我陸續投入房地產投資、室內設計，也經營過共享空間。一路上，我遇過挫折，也有過低潮。有時候，光是顧好生活、想清楚下一步該往哪裡走，就得花上好大的力氣。'},
    {p:'這二十多年來，我習慣拍照、寫字，記下創業和生活的點滴。一直以為自己留下了很多，直到想把這些故事串起來，才發現有些照片找不到了，有些細節也記不清了。還有好多我最想讓女兒看見的時刻，當年根本沒拍下來。'},
    {fig:'story_class'},
    {p:'現在的我有時間，也有能力拍一部電影，卻再也回不到 18 歲，替那個站在講台上的自己拍一段影片。'},
    {h:'我想拍給女兒看的那部電影'},
    {p:'接觸 AI 影像技術後，我開始試著把自己的經歷做成一部微電影。從年輕時打工、第一次創業，到遇見人生伴侶、結婚、生下女兒，我把還記得的片段，一幕一幕做成畫面。'},
    {fig:'story_edit'},
    {p:'看著那些依照記憶重現的場景，我忽然覺得，科技也可以這麼有溫度。'},
    {p:'我希望有一天，女兒看這部電影時，能認識那個還沒當媽媽的我。她會知道，媽媽也曾經不知道下一步該怎麼走，也曾經在生活和夢想之間，一步一步摸索自己的方向。'},
    {p:'這就是我創辦火辣辣的初衷。'},
    {h:'有一段故事，你最想留給誰？'},
    {p:'現在，我更想把時間留給自己喜歡、也覺得有意義的事。我不追求接很多案子。我想留夠時間，聽一個人慢慢說，哪一段經歷對他最重要，哪一個畫面他最捨不得忘記。'},
    {p:'也許，是父母一輩子為家裡忙碌的身影。也許，是創業第一天的自己，是兩個人相愛幾十年後，依然記得的那次相遇。又或許，你也跟我一樣，想讓孩子看看，自己曾經多麼努力地生活。'},
    {p:'每一個認真生活的人，都是自己人生故事裡的主角。'},
    {quote:'AI 是我們的工具，故事才是我們的靈魂。'},
    {p:'人生不能重來，但我們可以把記得的事說出來，做成影像，留給想念的人，也留給下一代。'}
  ],
  founder_sign: '—— Tingna｜火辣辣 AI 影像工作室創辦人',
  founder_tagline: '用科技重現回憶，用影像傳承情感，用電影收藏人生。',
  founder_cta: '聊聊我想留下的故事',
  /* Tingna 本人授權照片或影片提供前維持空白，頁面採純文字與故事插圖，不顯示播放鍵 */
  founder_photo_url: '', founder_video_url: '',
  team: [{name:'Tingna', role:'創辦人', bio:'', photo_url:''}],
  /* 故事插圖（editorial_illustration）：獨立於作品資料，每一格都可更換 src、alt、caption、label、focus。
     換成授權照片時，請同步把 label 與 caption 改成正確的圖說。 */
  illustrations: {
    hero:         {src:'assets/edit.webp',  focus:'62% 50%', label:'AI 情境示意', alt:'桌上攤著老照片，筆電上正在剪輯一段重現的教室畫面', caption:''},
    founder_home: {src:'assets/album.webp', focus:'73% 50%', label:'AI 情境示意・非家庭實拍', alt:'母女倚在窗邊，一起翻看相簿', caption:''},
    founder_hero: {src:'assets/album.webp', focus:'73% 50%', label:'AI 情境示意・非家庭實拍', alt:'母女倚在窗邊，一起翻看相簿', caption:''},
    story_shop:   {src:'assets/shop.webp',  focus:'70% 50%', label:'AI 情境示意', alt:'書包放在一旁，小女孩在家裡的店裡幫忙', caption:'書包放在一旁，小女孩在家裡的店裡幫忙'},
    story_class:  {src:'assets/class.webp', focus:'70% 50%', label:'AI 情境示意', alt:'年輕老師站在午後的黑板前', caption:'年輕老師站在午後的黑板前'},
    story_edit:   {src:'assets/edit.webp',  focus:'60% 50%', label:'AI 情境示意', alt:'桌上攤著老照片，剪輯畫面中重現了教室', caption:'桌上攤著老照片，剪輯畫面中重現了教室'},
    svc_shorts:   {src:'assets/edit.webp',  focus:'78% 45%', label:'AI 情境示意・非客戶作品', alt:'筆電上的剪輯時間軸', caption:''},
    svc_story:    {src:'assets/album.webp', focus:'60% 40%', label:'AI 情境示意・非家庭實拍', alt:'窗邊的相簿與一對母女的背影', caption:''},
    svc_academy:  {src:'assets/events/1212/class-3.webp', focus:'50% 50%', label:'活動實拍｜2026.12.12 分享會', alt:'火辣辣 AI 短影音分享會現場，講師在投影幕前講課，學員坐在台下', caption:''},
    life_film:    {src:'assets/shop.webp',  focus:'30% 55%', label:'AI 情境示意', alt:'午後的老街店門口，櫃台上放著書包和磅秤', caption:''},
    process:      {src:'assets/edit.webp',  focus:'20% 70%', label:'AI 情境示意', alt:'書桌上的老相機與幾張黑白老照片', caption:''}
  },
  needs: [
    {t:'業務與房仲', d:'沒時間拍片，但需要持續曝光與信任感。'},
    {t:'專業工作者', d:'律師、會計師、顧問，把專業講成大家聽得懂的短片。'},
    {t:'企業創辦人', d:'用創辦人的故事，建立品牌溫度。'},
    {t:'講師與教練', d:'把課程精華變成招生用的影音內容。'},
    {t:'想學 AI 影音的人', d:'從零開始，學會用 AI 做自己的短影音。'},
    {t:'想留下家人故事的人', d:'把長輩的人生，做成一部可以傳下去的電影。'}
  ],
  services: [
    {t:'AI 短影音製作與代操', k:'01', d:'從訪談、選題、腳本到 AI 生成與剪輯，幫你持續產出短影音；也可以連同發布排程一起交給我們代操。', items:['每月訪談與選題','AI 生成、剪輯與字幕','發布排程與代操（依方案）'], ill:'svc_shorts', motif:'ai',
      detail:[['服務內容','訪談與選題、腳本撰寫、AI 生成與剪輯、字幕與配樂；需要的話再加上發布排程與代操。'],['訪談方式','每月一次、約一小時，像聊天一樣談你的專業與故事。線上或面對面，於諮詢時確認。'],['影片交付方式','交付可以直接發布的影片檔。'],['發布平台','依你實際經營的社群平台安排，於諮詢時確認。'],['修改機制','修改的次數與範圍會寫進合作內容，於諮詢時說明。']]},
    {t:'個人故事與品牌影像製作', k:'02', d:'把一個人的經歷、一個品牌的起點，做成有溫度的影像。目前開放短片製作；人生長篇電影仍在籌備中。', items:['深度訪談與故事整理','老照片與記憶場景重現','短片已開放，長篇電影籌備中'], ill:'svc_story', motif:'film',
      open:['個人品牌故事','創業故事','家庭回憶短片','人物專訪','品牌形象短片','人生故事微電影'], soon:['人生長篇電影'],
      detail:[['服務內容','從訪談開始，整理故事、重現記憶中的場景，做成一支有情感的短片。'],['製作方式','深度訪談、老照片與資料整理、AI 影像生成與剪輯。'],['肖像與素材','具身分辨識的人像與聲音，必須先取得本人授權才會使用。']]},
    {t:'AI 短影音完整教學學院', k:'03', d:'從零開始，帶你學會用 AI 做出自己的短影音。不必會拍攝，也不必先露臉，課堂上直接動手做。', items:['分享會與入門班','現場實作與作品發表','企業內訓與講座'], ill:'svc_academy', motif:'stage',
      detail:[['上課方式','以分享會與實作課為主，場次、地點與形式以活動公告為準。'],['適合對象','沒有拍攝或剪輯經驗、想開始經營個人品牌的人。']]}
  ],
  /* 學院課程架構：state 為 planned（規劃中）或 open（已正式開課）。正式開課後把該單元改成 open */
  curriculum: [
    {t:'AI 影音基礎', state:'planned'},{t:'個人品牌定位', state:'planned'},{t:'影音選題', state:'planned'},{t:'AI 腳本生成', state:'planned'},
    {t:'分鏡設計', state:'planned'},{t:'AI 圖像生成', state:'planned'},{t:'AI 影片生成', state:'planned'},{t:'AI 數位人', state:'planned'},
    {t:'聲音與旁白製作', state:'planned'},{t:'影片剪輯', state:'planned'},{t:'字幕與配樂', state:'planned'},{t:'社群發布', state:'planned'},
    {t:'影片數據分析', state:'planned'},{t:'實際作品完成', state:'planned'}
  ],
  /* 預約表單選項 */
  identities: ['業務與房仲','保險與金融從業','專業工作者（律師、會計師、顧問等）','企業主或創辦人','講師與教練','店家與品牌經營者','想學 AI 影音的人','想留下家人故事的人','其他'],
  budgets: ['還不確定','NT$30,000 以下','NT$30,000～100,000','NT$100,000 以上'],
  syllabus: [
    {t:'從一個想法開始', d:'找出你想說的故事與想對話的人。'},
    {t:'觀察與拆解', d:'人物、故事、畫面、情緒，一支短影音的四個要素。'},
    {t:'角色與腳本', d:'用適合自己的角色說故事，寫出 30 秒腳本。'},
    {t:'AI 生成與剪輯', d:'把腳本變成畫面，加上字幕與配樂。'},
    {t:'現場實作', d:'當天完成一支自己的短影音。'}
  ],
  process: [
    {t:'深度訪談', d:'每月一次、約一小時，聊你的專業與故事。'},
    {t:'AI 選題', d:'從訪談整理出一整個月的主題與腳本。'},
    {t:'製作與剪輯', d:'數位人、字幕、配樂與包裝。'},
    {t:'你審核', d:'確認內容正確、語氣像你。'},
    {t:'交付成片', d:'交付可直接發布的影片檔。'}
  ],
  plans: [
    {name:'短影音製作', price:'', note:'只做影片，由你自己發布', items:['每月訪談與選題','腳本、AI 生成、剪輯與字幕','交付可直接發布的影片檔'], svc:'AI 短影音製作與代操'},
    {name:'短影音製作＋代操', price:'', note:'連同發布一起交給我們', items:['包含短影音製作的全部內容','發布排程與代操','平台與頻率於諮詢時確認'], svc:'AI 短影音製作與代操'},
    {name:'故事與品牌短片', price:'', note:'單支專案製作', items:['深度訪談與故事整理','記憶場景或品牌情境重現','一支完整短片'], svc:'個人故事與品牌影像製作'},
    {name:'課程與企業內訓', price:'', note:'分享會、入門班、內訓', items:['AI 短影音入門與實作','依對象調整內容','場次與人數於諮詢時確認'], svc:'AI 短影音完整教學學院'}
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
    {q:'影片做好後由誰發布？', a:'可以只請我們製作、由你自己發布，也可以連同發布排程一起交給我們代操，依合作方案而定。'},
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
  social: {facebook:'', youtube:'', instagram:'', threads:''},
  /* 預約表單的私訊收件帳號（目前沿用上線時的設定，可改成火辣辣品牌帳號） */
  inbox_messenger: 'simonchao888'
};

H.SEED_FTL = [];

/* 品牌發展歷程：未來活動一律標示預定 */
H.SEED_JOURNEY = [
  {id:'j1',order:1,date:'',title:'一部想拍給女兒看的微電影',body:'創辦人 Tingna 開始用 AI 把自己的故事做成影像，這是火辣辣的起點。',state:'origin',img:'',video:'',link:''},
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
  {id:'ai-sharing-20261212',title:'火辣辣 AI 短影音分享會',date:'2026-12-12',time:'',place:'火辣辣共享空間（新竹）',theme:'AI 短影音生成與教學｜幼幼班：從零開始，打造自己的 AI 個人品牌',speaker:'T娜',status:'published',
    summary:'火辣辣第一場 AI 短影音分享會。不必會拍攝，不必先露臉，從一個想法開始，當天就動手做出自己的作品。',
    review:'這堂課的目標不是一次精通，而是先完成一個可以重複的流程：認識工具、寫出指令、完成作品並加上字幕。\n\n課堂後半段，每個人都拿起手機實際操作，把自己的想法做成第一支 AI 短影音，最後一起在投影幕前合照，為第一堂課畫下句點。',
    cover:'assets/events/1212/group.webp',highlight_url:'assets/events/1212/highlight-v2.mp4',highlight_poster:'assets/events/1212/highlight-poster.webp',full_url:'',
    photos:[{src:'assets/events/1212/group.webp',cap:'課後大合照'},{src:'assets/events/1212/class-1.webp',cap:'今天你將學會什麼？'},{src:'assets/events/1212/practice.webp',cap:'現場實作：每個人用手機完成自己的作品'},{src:'assets/events/1212/class-3.webp',cap:'開場：不必會拍攝、不必先露臉、今天就動手'},{src:'assets/events/1212/class-2.webp',cap:'講師 T娜 分享'}],
    speaker_photos:[],slides:[],student_works:[],testimonials:[],fee:'',seats:'',signup_open:false},
  {id:'ai-sharing-20270109',title:'火辣辣 AI 分享會（第二場）',date:'2027-01-09',time:'',place:'',theme:'',speaker:'',status:'published',summary:'第二場分享會預定於 2027 年 1 月 9 日舉辦，時間、地點與報名方式將另行公布。',review:'',cover:'',highlight_url:'',full_url:'',photos:[],speaker_photos:[],slides:[],student_works:[],testimonials:[],fee:'',seats:'',signup_open:true}
];

H.CASE_SECTIONS = ['客戶背景','原本面對的問題','品牌經營目標','火辣辣提供的解決方案','訪談及製作過程','原始素材','製作完成的影片','實際成效','客戶回饋','預約同類型服務'];
H.SEED_CASES = [
  ['realestate','房地產業務','city'],['insurance','金融保險業務','chart'],['founder','企業創辦人','person'],['lecturer','專業講師','stage'],['personal','個人品牌','person'],['event','活動紀錄','stage']
].map(([slug,t,motif],i) => ({id:'case-'+slug, slug, order:i+1, template:t, title:t+'案例範本', motif, status:'demo', is_demo:true,
  sections: H.CASE_SECTIONS.map(s => ({h:s, body:''})), work_ids:[],
  show:{client_name:false,real_name:false,logo:false,views:false,reach:false,inquiries:false,deals:false,video_count:false,review:false},
  client_name:'', real_name:'', logo:'', views:'', reach:'', inquiries:'', deals:'', video_count:'', review:'', cover:''}));
