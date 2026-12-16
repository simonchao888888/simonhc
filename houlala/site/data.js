/* HOULALA.WIN V4.0 — 預設內容（種子資料）
   只在資料庫是空的、或本機預覽時使用。正式內容一律以後台資料為準。 */
window.H = window.H || {};

H.CATS = ['Simon','房地產','金融理財','專業知識','企業形象','業務行銷','AI 數位人','AI 教學','活動紀錄','人生故事'];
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
  A.forEach(([slug,title,sub]) => W({slug,title,subtitle:sub,category:'房地產',industry:'房地產',service_type:'知識短影音',creator:'Simon',aspect_ratio:'9:16',tags:['Simon','房地產'],motif:'city',featured: slug==='rate-hike-mortgage'||slug==='resale-spread-analysis'}));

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
    {title:'讓專業被看見。\n讓故事被聽見。\n讓人生被記住。', sub:'AI 短影音製作與代操、個人故事與品牌影像、AI 短影音教學學院。火辣辣用 AI 與影像，陪你把想說的故事做成作品。'}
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
    hero:         {src:'assets/edit.jpg',  focus:'62% 50%', label:'AI 情境示意', alt:'桌上攤著老照片，筆電上正在剪輯一段重現的教室畫面', caption:''},
    founder_home: {src:'assets/album.jpg', focus:'73% 50%', label:'AI 情境示意・非家庭實拍', alt:'母女倚在窗邊，一起翻看相簿', caption:''},
    founder_hero: {src:'assets/album.jpg', focus:'73% 50%', label:'AI 情境示意・非家庭實拍', alt:'母女倚在窗邊，一起翻看相簿', caption:''},
    story_shop:   {src:'assets/shop.jpg',  focus:'70% 50%', label:'AI 情境示意', alt:'書包放在一旁，小女孩在家裡的店裡幫忙', caption:'書包放在一旁，小女孩在家裡的店裡幫忙'},
    story_class:  {src:'assets/class.jpg', focus:'70% 50%', label:'AI 情境示意', alt:'年輕老師站在午後的黑板前', caption:'年輕老師站在午後的黑板前'},
    story_edit:   {src:'assets/edit.jpg',  focus:'60% 50%', label:'AI 情境示意', alt:'桌上攤著老照片，剪輯畫面中重現了教室', caption:'桌上攤著老照片，剪輯畫面中重現了教室'},
    svc_shorts:   {src:'assets/edit.jpg',  focus:'78% 45%', label:'AI 情境示意・非客戶作品', alt:'筆電上的剪輯時間軸', caption:''},
    svc_story:    {src:'assets/album.jpg', focus:'60% 40%', label:'AI 情境示意・非家庭實拍', alt:'窗邊的相簿與一對母女的背影', caption:''},
    svc_academy:  {src:'assets/events/1212/class-3.jpg', focus:'50% 50%', label:'活動實拍｜2026.12.12 分享會', alt:'火辣辣 AI 短影音分享會現場，講師在投影幕前講課，學員坐在台下', caption:''},
    life_film:    {src:'assets/shop.jpg',  focus:'30% 55%', label:'AI 情境示意', alt:'午後的老街店門口，櫃台上放著書包和磅秤', caption:''},
    process:      {src:'assets/edit.jpg',  focus:'20% 70%', label:'AI 情境示意', alt:'書桌上的老相機與幾張黑白老照片', caption:''}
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
    {t:'AI 短影音製作與代操', k:'01', d:'從訪談、選題、腳本到 AI 生成與剪輯，幫你持續產出短影音；也可以連同發布排程一起交給我們代操。', items:['每月訪談與選題','AI 生成、剪輯與字幕','發布排程與代操（依方案）'], ill:'svc_shorts', motif:'ai'},
    {t:'個人故事與品牌影像製作', k:'02', d:'把一個人的經歷、一個品牌的起點，做成有溫度的影像。可以是創辦人故事、品牌影片，也可以是留給家人的人生故事。', items:['深度訪談與故事整理','老照片與記憶場景重現','品牌影片與人生故事電影（籌備中）'], ill:'svc_story', motif:'film'},
    {t:'AI 短影音完整教學學院', k:'03', d:'從零開始，帶你學會用 AI 做出自己的短影音。不必會拍攝，也不必先露臉，課堂上直接動手做。', items:['分享會與入門班','現場實作與作品發表','企業內訓與講座'], ill:'svc_academy', motif:'stage'}
  ],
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
    cover:'assets/events/1212/group.jpg',highlight_url:'assets/events/1212/highlight.mp4',highlight_poster:'assets/events/1212/highlight-poster.jpg',full_url:'',
    photos:[{src:'assets/events/1212/group.jpg',cap:'課後大合照'},{src:'assets/events/1212/class-1.jpg',cap:'今天你將學會什麼？'},{src:'assets/events/1212/practice.jpg',cap:'現場實作：每個人用手機完成自己的作品'},{src:'assets/events/1212/class-3.jpg',cap:'開場：不必會拍攝、不必先露臉、今天就動手'},{src:'assets/events/1212/class-2.jpg',cap:'講師 T娜 分享'}],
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
