/* Houlala 網感模板（可版本化 JSON）；剪輯器啟動時讀取。修改請同步遞增 v 與 version。 */
window.HL_TEMPLATES = {
 "schema": "houlala.templates",
 "version": "2.0",
 "updated": "2026-12-23",
 "note": "網感模板定義。style 對應剪輯器的濾鏡、特效、字幕、標題、轉場代號；每套模板有自己的版本號 v，修改模板時請遞增。",
 "templates": [
  {
   "id": "none",
   "v": 1,
   "name": "原片",
   "category": "全部",
   "desc": "不套任何效果",
   "pro": false,
   "thumb": {
    "emoji": "🎬",
    "bg": "#2E323A"
   },
   "sample": "",
   "style": {
    "filter": "none",
    "fx": [],
    "subtitle": "classic",
    "title": "box",
    "titleDur": 0,
    "accent": "#FFD400",
    "sticker": "",
    "label": "",
    "transition": "none"
   }
  },
  {
   "id": "talk",
   "v": 1,
   "name": "知識口播",
   "category": "知識",
   "desc": "大標題＋黃字幕＋進度條",
   "pro": false,
   "thumb": {
    "emoji": "🎤",
    "bg": "linear-gradient(135deg,#1b2a6b,#3a7bd5)"
   },
   "sample": "3 個*一定要知道*的重點",
   "style": {
    "filter": "bright",
    "fx": [
     "progress",
     "intro"
    ],
    "subtitle": "yellow",
    "title": "box",
    "titleDur": 0,
    "accent": "#FFD400",
    "sticker": "",
    "label": "",
    "transition": "none"
   }
  },
  {
   "id": "vlog",
   "v": 1,
   "name": "Vlog 日常",
   "category": "生活",
   "desc": "奶油色調＋日期戳記",
   "pro": false,
   "thumb": {
    "emoji": "☕",
    "bg": "linear-gradient(135deg,#d7b08a,#f6e6cf)"
   },
   "sample": "週末的*小日子*",
   "style": {
    "filter": "cream",
    "fx": [
     "date"
    ],
    "subtitle": "clean",
    "title": "hand",
    "titleDur": 0,
    "accent": "#FFFFFF",
    "sticker": "",
    "label": "",
    "transition": "none"
   }
  },
  {
   "id": "jp",
   "v": 1,
   "name": "清新日系",
   "category": "生活",
   "desc": "低對比淡藍調",
   "pro": false,
   "thumb": {
    "emoji": "🌿",
    "bg": "linear-gradient(135deg,#a1c4fd,#c2e9fb)"
   },
   "sample": "慢慢生活",
   "style": {
    "filter": "jp",
    "fx": [],
    "subtitle": "clean",
    "title": "hand",
    "titleDur": 0,
    "accent": "#FFFFFF",
    "sticker": "",
    "label": "",
    "transition": "none"
   }
  },
  {
   "id": "retro",
   "v": 1,
   "name": "復古底片",
   "category": "電影",
   "desc": "顆粒＋暗角＋相框",
   "pro": false,
   "thumb": {
    "emoji": "📼",
    "bg": "linear-gradient(135deg,#8e5b2f,#e8c39e)"
   },
   "sample": "那年夏天",
   "style": {
    "filter": "retro",
    "fx": [
     "grain",
     "vignette",
     "date",
     "frame"
    ],
    "subtitle": "classic",
    "title": "hand",
    "titleDur": 0,
    "accent": "#FF8A2A",
    "sticker": "",
    "label": "",
    "transition": "none"
   }
  },
  {
   "id": "bw",
   "v": 1,
   "name": "黑白質感",
   "category": "電影",
   "desc": "高反差黑白＋顆粒",
   "pro": false,
   "thumb": {
    "emoji": "🖤",
    "bg": "linear-gradient(135deg,#000,#777)"
   },
   "sample": "回憶",
   "style": {
    "filter": "bw",
    "fx": [
     "grain",
     "vignette"
    ],
    "subtitle": "classic",
    "title": "cinema",
    "titleDur": 3,
    "accent": "#FFFFFF",
    "sticker": "",
    "label": "",
    "transition": "none"
   }
  },
  {
   "id": "house",
   "v": 1,
   "name": "房產開箱",
   "category": "房產",
   "desc": "金色標題＋黑底字幕",
   "pro": true,
   "thumb": {
    "emoji": "🏠",
    "bg": "linear-gradient(135deg,#122B40,#D4A04B)"
   },
   "sample": "新竹三房*開箱*",
   "style": {
    "filter": "bright",
    "fx": [
     "progress",
     "intro"
    ],
    "subtitle": "box",
    "title": "box",
    "titleDur": 0,
    "accent": "#D4A04B",
    "sticker": "",
    "label": "開箱",
    "transition": "none"
   }
  },
  {
   "id": "kara",
   "v": 1,
   "name": "逐字字幕",
   "category": "知識",
   "desc": "字幕跟著講話亮起",
   "pro": true,
   "thumb": {
    "emoji": "💬",
    "bg": "linear-gradient(135deg,#232526,#5b5f66)"
   },
   "sample": "一分鐘*看懂*",
   "style": {
    "filter": "bright",
    "fx": [
     "progress"
    ],
    "subtitle": "kara",
    "title": "yellow",
    "titleDur": 0,
    "accent": "#FFE100",
    "sticker": "",
    "label": "",
    "transition": "none"
   }
  },
  {
   "id": "beat",
   "v": 1,
   "name": "快節奏卡點",
   "category": "動感",
   "desc": "跟拍縮放＋閃白＋跳字",
   "pro": true,
   "thumb": {
    "emoji": "⚡",
    "bg": "linear-gradient(135deg,#ff0844,#ffb199)"
   },
   "sample": "*30 秒*看完",
   "style": {
    "filter": "vivid",
    "fx": [
     "pulse",
     "flash",
     "progress"
    ],
    "subtitle": "pop",
    "title": "yellow",
    "titleDur": 0,
    "accent": "#FFE100",
    "sticker": "",
    "label": "",
    "transition": "white"
   }
  },
  {
   "id": "cinema",
   "v": 1,
   "name": "電影感",
   "category": "電影",
   "desc": "黑邊＋青橙調＋字卡",
   "pro": true,
   "thumb": {
    "emoji": "🎞️",
    "bg": "linear-gradient(135deg,#0f3443,#d98c3a)"
   },
   "sample": "這一天",
   "style": {
    "filter": "film",
    "fx": [
     "letterbox",
     "vignette",
     "intro"
    ],
    "subtitle": "clean",
    "title": "cinema",
    "titleDur": 3,
    "accent": "#FFFFFF",
    "sticker": "",
    "label": "",
    "transition": "black"
   }
  },
  {
   "id": "food",
   "v": 1,
   "name": "美食探店",
   "category": "生活",
   "desc": "暖色＋黃底字幕＋貼圖",
   "pro": true,
   "thumb": {
    "emoji": "🍜",
    "bg": "linear-gradient(135deg,#f12711,#f5af19)"
   },
   "sample": "這家*必吃*",
   "style": {
    "filter": "food",
    "fx": [
     "intro",
     "progress"
    ],
    "subtitle": "bubble",
    "title": "yellow",
    "titleDur": 0,
    "accent": "#FF4D4F",
    "sticker": "🔥",
    "label": "",
    "transition": "zoom"
   }
  },
  {
   "id": "neon",
   "v": 1,
   "name": "霓虹夜景",
   "category": "動感",
   "desc": "紫調＋發光字",
   "pro": true,
   "thumb": {
    "emoji": "🌃",
    "bg": "linear-gradient(135deg,#200122,#6f0000 60%,#ff3df2)"
   },
   "sample": "CITY *NIGHT*",
   "style": {
    "filter": "night",
    "fx": [
     "vignette",
     "pulse"
    ],
    "subtitle": "neon",
    "title": "neon",
    "titleDur": 0,
    "accent": "#FF5FC8",
    "sticker": "",
    "label": "",
    "transition": "none"
   }
  },
  {
   "id": "news",
   "v": 1,
   "name": "新聞快報",
   "category": "知識",
   "desc": "新聞下標＋色條＋進度條",
   "pro": true,
   "thumb": {
    "emoji": "📰",
    "bg": "linear-gradient(135deg,#8E0E00,#1F1C18)"
   },
   "sample": "今日*重點*一次看",
   "style": {
    "filter": "bright",
    "fx": [
     "bars",
     "progress"
    ],
    "subtitle": "box",
    "title": "news",
    "titleDur": 0,
    "accent": "#E8322C",
    "sticker": "",
    "label": "",
    "transition": "none"
   }
  },
  {
   "id": "finance",
   "v": 1,
   "name": "財經觀點",
   "category": "房產",
   "desc": "金色下標＋黑底字幕",
   "pro": true,
   "thumb": {
    "emoji": "📈",
    "bg": "linear-gradient(135deg,#0f2027,#2c5364)"
   },
   "sample": "房價*還會漲*嗎？",
   "style": {
    "filter": "cool",
    "fx": [
     "progress",
     "intro"
    ],
    "subtitle": "box",
    "title": "news",
    "titleDur": 0,
    "accent": "#D4A04B",
    "sticker": "",
    "label": "",
    "transition": "none"
   }
  },
  {
   "id": "interview",
   "v": 1,
   "name": "街頭訪問",
   "category": "知識",
   "desc": "黃色下標＋手持晃動",
   "pro": true,
   "thumb": {
    "emoji": "🎙️",
    "bg": "linear-gradient(135deg,#f7971e,#ffd200)"
   },
   "sample": "你*最想買*哪一區？",
   "style": {
    "filter": "bright",
    "fx": [
     "shake",
     "progress"
    ],
    "subtitle": "yellow",
    "title": "news",
    "titleDur": 0,
    "accent": "#FFD400",
    "sticker": "",
    "label": "",
    "transition": "none"
   }
  },
  {
   "id": "study",
   "v": 1,
   "name": "讀書筆記",
   "category": "知識",
   "desc": "打字機標題＋清新色調",
   "pro": true,
   "thumb": {
    "emoji": "📚",
    "bg": "linear-gradient(135deg,#e0eafc,#cfdef3)"
   },
   "sample": "今天學到的*一件事*",
   "style": {
    "filter": "jp",
    "fx": [
     "progress"
    ],
    "subtitle": "clean",
    "title": "typing",
    "titleDur": 0,
    "accent": "#3AA0FF",
    "sticker": "",
    "label": "",
    "transition": "none"
   }
  },
  {
   "id": "tech",
   "v": 1,
   "name": "科技評測",
   "category": "企業",
   "desc": "冷色調＋藍框大字＋分色",
   "pro": true,
   "thumb": {
    "emoji": "💻",
    "bg": "linear-gradient(135deg,#000428,#004e92)"
   },
   "sample": "這台*值得買*嗎",
   "style": {
    "filter": "cool",
    "fx": [
     "rgb",
     "progress",
     "intro"
    ],
    "subtitle": "classic",
    "title": "outline",
    "titleDur": 0,
    "accent": "#3AA0FF",
    "sticker": "",
    "label": "",
    "transition": "none"
   }
  },
  {
   "id": "ecom",
   "v": 1,
   "name": "好物開箱",
   "category": "企業",
   "desc": "斜角標籤＋泡泡字幕＋錢貼圖",
   "pro": true,
   "thumb": {
    "emoji": "🛍️",
    "bg": "linear-gradient(135deg,#ff416c,#ff4b2b)"
   },
   "sample": "這個*真的好用*",
   "style": {
    "filter": "bright",
    "fx": [
     "intro",
     "progress",
     "sparkle"
    ],
    "subtitle": "bubble",
    "title": "tag",
    "titleDur": 0,
    "accent": "#FF4D4F",
    "sticker": "💰",
    "label": "",
    "transition": "none"
   }
  },
  {
   "id": "recipe",
   "v": 1,
   "name": "料理教學",
   "category": "生活",
   "desc": "對話泡泡＋暖色緩慢推近",
   "pro": true,
   "thumb": {
    "emoji": "🍳",
    "bg": "linear-gradient(135deg,#f46b45,#eea849)"
   },
   "sample": "3 步驟*零失敗*",
   "style": {
    "filter": "food",
    "fx": [
     "kenburns",
     "progress"
    ],
    "subtitle": "yellow",
    "title": "bubble",
    "titleDur": 0,
    "accent": "#FF8A2A",
    "sticker": "",
    "label": "",
    "transition": "none"
   }
  },
  {
   "id": "travel",
   "v": 1,
   "name": "旅行紀錄",
   "category": "生活",
   "desc": "暖陽＋緩慢推近＋日期",
   "pro": true,
   "thumb": {
    "emoji": "✈️",
    "bg": "linear-gradient(135deg,#56ccf2,#2f80ed)"
   },
   "sample": "說走*就走*",
   "style": {
    "filter": "warm",
    "fx": [
     "kenburns",
     "date"
    ],
    "subtitle": "clean",
    "title": "hand",
    "titleDur": 0,
    "accent": "#FFFFFF",
    "sticker": "",
    "label": "",
    "transition": "cross"
   }
  },
  {
   "id": "pet",
   "v": 1,
   "name": "萌寵萌娃",
   "category": "生活",
   "desc": "飄愛心＋對話泡泡",
   "pro": true,
   "thumb": {
    "emoji": "🐶",
    "bg": "linear-gradient(135deg,#ffecd2,#fcb69f)"
   },
   "sample": "今天也*超可愛*",
   "style": {
    "filter": "cream",
    "fx": [
     "hearts"
    ],
    "subtitle": "bubble",
    "title": "bubble",
    "titleDur": 0,
    "accent": "#FF5FC8",
    "sticker": "❤️",
    "label": "",
    "transition": "none"
   }
  },
  {
   "id": "love",
   "v": 1,
   "name": "甜蜜戀愛",
   "category": "生活",
   "desc": "粉色重點＋愛心＋光點",
   "pro": true,
   "thumb": {
    "emoji": "💕",
    "bg": "linear-gradient(135deg,#ff9a9e,#fecfef)"
   },
   "sample": "和你的*每一天*",
   "style": {
    "filter": "cream",
    "fx": [
     "hearts",
     "sparkle"
    ],
    "subtitle": "clean",
    "title": "hand",
    "titleDur": 0,
    "accent": "#FF5FC8",
    "sticker": "",
    "label": "",
    "transition": "cross"
   }
  },
  {
   "id": "kstyle",
   "v": 1,
   "name": "韓系質感",
   "category": "生活",
   "desc": "奶油色＋漸層字＋光點",
   "pro": true,
   "thumb": {
    "emoji": "🌸",
    "bg": "linear-gradient(135deg,#fbc2eb,#a6c1ee)"
   },
   "sample": "今日*穿搭*",
   "style": {
    "filter": "cream",
    "fx": [
     "sparkle"
    ],
    "subtitle": "clean",
    "title": "gradient",
    "titleDur": 0,
    "accent": "#FF5FC8",
    "sticker": "",
    "label": "",
    "transition": "none"
   }
  },
  {
   "id": "festival",
   "v": 1,
   "name": "節慶祝賀",
   "category": "生活",
   "desc": "漸層大字＋閃亮光點＋彩帶貼圖",
   "pro": true,
   "thumb": {
    "emoji": "🎉",
    "bg": "linear-gradient(135deg,#f83600,#f9d423)"
   },
   "sample": "*新年快樂*",
   "style": {
    "filter": "vivid",
    "fx": [
     "sparkle",
     "intro"
    ],
    "subtitle": "pop",
    "title": "gradient",
    "titleDur": 0,
    "accent": "#FFD400",
    "sticker": "🎉",
    "label": "",
    "transition": "none"
   }
  },
  {
   "id": "fitness",
   "v": 1,
   "name": "健身運動",
   "category": "動感",
   "desc": "斜角標籤＋卡點＋晃動",
   "pro": true,
   "thumb": {
    "emoji": "💪",
    "bg": "linear-gradient(135deg,#11998e,#38ef7d)"
   },
   "sample": "*10 分鐘*燃脂",
   "style": {
    "filter": "vivid",
    "fx": [
     "pulse",
     "shake",
     "progress"
    ],
    "subtitle": "pop",
    "title": "tag",
    "titleDur": 0,
    "accent": "#2EE59D",
    "sticker": "",
    "label": "",
    "transition": "zoom"
   }
  },
  {
   "id": "glitch",
   "v": 1,
   "name": "故障藝術",
   "category": "動感",
   "desc": "分色故障＋閃白＋霓虹",
   "pro": true,
   "thumb": {
    "emoji": "📺",
    "bg": "linear-gradient(135deg,#0f0c29,#302b63,#24243e)"
   },
   "sample": "ERROR *404*",
   "style": {
    "filter": "night",
    "fx": [
     "rgb",
     "flash",
     "grain"
    ],
    "subtitle": "pop",
    "title": "neon",
    "titleDur": 0,
    "accent": "#3AA0FF",
    "sticker": "",
    "label": "",
    "transition": "glitch"
   }
  },
  {
   "id": "sport",
   "v": 1,
   "name": "運動賽事",
   "category": "動感",
   "desc": "黃字大標＋晃動＋縮放轉場",
   "pro": true,
   "thumb": {
    "emoji": "🏀",
    "bg": "linear-gradient(135deg,#f12711,#2c3e50)"
   },
   "sample": "*絕殺*瞬間",
   "style": {
    "filter": "vivid",
    "fx": [
     "shake",
     "flash",
     "intro"
    ],
    "subtitle": "yellow",
    "title": "yellow",
    "titleDur": 0,
    "accent": "#FFD400",
    "sticker": "",
    "label": "",
    "transition": "zoom"
   }
  },
  {
   "id": "dv",
   "v": 1,
   "name": "復古 DV",
   "category": "電影",
   "desc": "REC 錄影框＋打字機＋顆粒",
   "pro": true,
   "thumb": {
    "emoji": "📹",
    "bg": "linear-gradient(135deg,#434343,#000)"
   },
   "sample": "2006 年的夏天",
   "style": {
    "filter": "retro",
    "fx": [
     "rec",
     "grain"
    ],
    "subtitle": "classic",
    "title": "typing",
    "titleDur": 0,
    "accent": "#FF8A2A",
    "sticker": "",
    "label": "",
    "transition": "none"
   }
  },
  {
   "id": "moody",
   "v": 1,
   "name": "夜晚心情",
   "category": "電影",
   "desc": "電影黑邊＋低調＋顆粒",
   "pro": true,
   "thumb": {
    "emoji": "🌙",
    "bg": "linear-gradient(135deg,#141e30,#243b55)"
   },
   "sample": "有些話*只想說給自己聽*",
   "style": {
    "filter": "film",
    "fx": [
     "letterbox",
     "grain",
     "vignette"
    ],
    "subtitle": "clean",
    "title": "cinema",
    "titleDur": 4,
    "accent": "#FFFFFF",
    "sticker": "",
    "label": "",
    "transition": "black"
   }
  },
  {
   "id": "drama",
   "v": 1,
   "name": "劇情短片",
   "category": "電影",
   "desc": "打字機字卡＋黑邊＋暗角",
   "pro": true,
   "thumb": {
    "emoji": "🎭",
    "bg": "linear-gradient(135deg,#3a1c71,#d76d77,#ffaf7b)"
   },
   "sample": "第一集：*相遇*",
   "style": {
    "filter": "film",
    "fx": [
     "letterbox",
     "vignette",
     "intro"
    ],
    "subtitle": "classic",
    "title": "typing",
    "titleDur": 4,
    "accent": "#FFFFFF",
    "sticker": "",
    "label": "",
    "transition": "black"
   }
  },
  {
   "id": "deal",
   "v": 1,
   "name": "成交故事",
   "category": "房產",
   "desc": "暖色電影感＋手記標題＋鑰匙貼圖",
   "pro": true,
   "thumb": {
    "emoji": "🔑",
    "bg": "linear-gradient(135deg,#5b3a29,#d9a066)"
   },
   "sample": "他們終於*有家了*",
   "style": {
    "filter": "warm",
    "fx": [
     "kenburns",
     "vignette",
     "intro"
    ],
    "subtitle": "clean",
    "title": "hand",
    "titleDur": 4,
    "accent": "#FFD38B",
    "sticker": "🔑",
    "label": "",
    "transition": "cross"
   }
  },
  {
   "id": "market",
   "v": 1,
   "name": "區域行情",
   "category": "房產",
   "desc": "新聞下標＋金色色條＋黑底字幕",
   "pro": true,
   "thumb": {
    "emoji": "📊",
    "bg": "linear-gradient(135deg,#101116,#5a4a2a)"
   },
   "sample": "竹北房價*最新整理*",
   "style": {
    "filter": "bright",
    "fx": [
     "bars",
     "progress"
    ],
    "subtitle": "box",
    "title": "news",
    "titleDur": 0,
    "accent": "#D4A04B",
    "sticker": "",
    "label": "行情",
    "transition": "push"
   }
  },
  {
   "id": "presale",
   "v": 1,
   "name": "預售建案",
   "category": "房產",
   "desc": "漸層金字＋緩慢推近＋電影黑邊",
   "pro": true,
   "thumb": {
    "emoji": "🏙️",
    "bg": "linear-gradient(135deg,#0f2027,#b8860b)"
   },
   "sample": "*預售*一次看懂",
   "style": {
    "filter": "film",
    "fx": [
     "kenburns",
     "letterbox",
     "intro"
    ],
    "subtitle": "classic",
    "title": "gradient",
    "titleDur": 5,
    "accent": "#FFD38B",
    "sticker": "",
    "label": "建案",
    "transition": "black"
   }
  }
 ]
};
