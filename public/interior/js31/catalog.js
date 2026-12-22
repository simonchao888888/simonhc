// 家具目錄：name 中文名、d=[寬,深,高] 公尺（模型實際尺寸）、slots 可換材質的部位、y 離地高度規則
const M = (name, cat, d, o = {}) => ({ name, cat, d, ...o });
const F = { fabric: '主布料', fabric2: '抱枕' }, W = { wood: '木作' }, S = { stone: '石材' };
export const MODELS = {
  sofa_modern: M('模組三人沙發', '沙發', [2.65, 1.03, .9], { slots: { ...F, throw: '披毯' }, kind: 'sofa' }),
  sofa_chaise: M('L 型貴妃沙發', '沙發', [2.92, 1.73, .9], { slots: { ...F, throw: '披毯' }, kind: 'sofa' }),
  sofa_wood: M('木框低座沙發', '沙發', [2.2, .8, .83], { slots: { fabric: '主布料', wood: '木作' }, kind: 'sofa' }),
  sofa_country: M('捲手布沙發', '沙發', [2.27, .96, .94], { slots: { fabric: '主布料', plaid: '抱枕' }, kind: 'sofa' }),
  kh_glam_sofa: M('曲線絲絨沙發', '沙發', [2.54, 1.19, .91], { slots: { fabric: '主布料' }, kind: 'sofa', by: 'kh' }),
  armchair: M('圓弧包覆單椅', '單椅', [.79, .77, .76], { slots: { ...F, ...W }, kind: 'armchair' }),
  kh_chair: M('絨布木腳單椅', '單椅', [.76, .52, .63], { slots: { fabric: '布料', wood: '木作' }, kind: 'armchair', by: 'kh' }),
  coffee_stone: M('洞石茶几', '茶几', [1.3, .75, .36], { slots: S, kind: 'coffee' }),
  coffee_round: M('圓形石面茶几', '茶几', [.96, .96, .42], { slots: S, kind: 'coffee' }),
  table_low: M('和風矮桌', '茶几', [1.2, .7, .34], { slots: W, kind: 'coffee' }),
  coffee_country: M('車腳實木茶几', '茶几', [1.2, .68, .45], { slots: W, kind: 'coffee' }),
  table_dining: M('雙柱餐桌', '餐桌', [1.8, .9, .75], { slots: W, kind: 'table' }),
  table_round: M('圓形餐桌', '餐桌', [1.3, 1.3, .75], { slots: W, kind: 'table' }),
  table_country: M('農莊長桌', '餐桌', [1.8, .9, .75], { slots: W, kind: 'table' }),
  chair_modern: M('弧背餐椅', '餐椅', [.55, .52, .79], { slots: { fabric: '布料', wood: '木作' }, kind: 'chair' }),
  chair_wood: M('直條木餐椅', '餐椅', [.44, .46, .84], { slots: { fabric: '座墊', wood: '木作' }, kind: 'chair' }),
  media: M('懸浮電視櫃', '收納', [2.42, .45, 1.41], { slots: { ...W, ...S }, kind: 'media' }),
  cabinet: M('展示收納高櫃', '收納', [1.8, .4, 2.35], { slots: W, kind: 'cabinet' }),
  sideboard: M('餐邊櫃', '收納', [1.6, .43, .76], { slots: W, kind: 'sideboard' }),
  shoe_cabinet: M('玄關櫃', '收納', [1.2, .37, 1.02], { slots: W, kind: 'shoe' }),
  wardrobe: M('四門衣櫃', '收納', [2.4, .62, 2.4], { slots: W, kind: 'wardrobe' }),
  pendant_disc: M('黃銅盤形吊燈', '燈具', [.87, .87, 1.2], { hang: 1.2, lamp: 1, kind: 'pendant' }),
  pendant_paper: M('和紙圓燈', '燈具', [.6, .6, 1.2], { hang: 1.2, lamp: 1, slots: W, kind: 'pendant' }),
  pendant_country: M('鐵件罩燈', '燈具', [.53, .53, 1.2], { hang: 1.2, lamp: 1, kind: 'pendant' }),
  chandelier: M('八臂燭型吊燈', '燈具', [.74, .74, 1.2], { hang: 1.2, lamp: 1, kind: 'pendant' }),
  lamp_floor: M('布罩立燈', '燈具', [.38, .38, 1.56], { lamp: 1.4, kind: 'lamp' }),
  lamp_table: M('陶瓷桌燈', '燈具', [.26, .26, .4], { y: .5, lamp: .3, kind: 'tlamp' }),
  rug: M('手織地毯', '軟件', [3, 2.2, .016], { slots: { rug: '地毯' }, flat: 1, kind: 'rug' }),
  art: M('抽象掛畫', '軟件', [1, .035, 1.3], { y: 1.0, wall: 1, slots: W, kind: 'art' }),
  plant_olive: M('橄欖樹盆栽', '植栽', [.78, .92, 1.85], { foot: .42, kind: 'plant' }),
  plant_leafy: M('大葉盆栽', '植栽', [.79, .78, 1.04], { foot: .36, kind: 'plant' }),
  kh_plant: M('彩葉芋陶盆', '植栽', [.7, .66, .84], { foot: .4, kind: 'plant', by: 'kh' }),
  bed: M('軟包雙人床 180', '臥室', [1.95, 2.25, 1.07], { slots: { fabric: '床頭布料', duvet: '被套', throw: '床尾毯', wood: '床架' }, kind: 'bed' }),
  bed_double: M('軟包雙人床 150', '臥室', [1.65, 2.25, 1.07], { slots: { fabric: '床頭布料', duvet: '被套', throw: '床尾毯', wood: '床架' }, kind: 'bed2' }),
  nightstand: M('床頭櫃', '臥室', [.48, .43, .5], { slots: W, kind: 'nightstand' }),
  desk: M('書桌', '書房', [1.4, .65, .75], { slots: W, kind: 'desk' }),
  kitchen_run: M('一字型廚具', '廚衛', [2.41, .62, 2.2], { slots: { ...W, ...S }, kind: 'kitchen' }),
  fridge: M('雙門冰箱', '廚衛', [.75, .74, 1.82], { kind: 'fridge' }),
  toilet: M('馬桶', '廚衛', [.39, .7, .79], { kind: 'toilet' }), vanity: M('浴櫃洗手台', '廚衛', [.82, .5, 2.06], { slots: { ...W, ...S }, kind: 'vanity' }),
  shower: M('淋浴間', '廚衛', [.9, .9, 2.11], { kind: 'shower' }), tub: M('獨立浴缸', '廚衛', [1.64, .82, .83], { kind: 'tub' }),
};
const base = { chairs: 'chair_modern', bath: 'stone-tile', deck: 'stone-tile' };
// 風格＝模型對應（依 kind）＋材質對應（依材質槽）
export const STYLES = {
  modern: { ...base, name: '現代簡約', en: 'MODERN', desc: '暖白、胡桃木與洞石，低矮的線條和柔和的光。', done: true, kit: { sofa: 'sofa_modern', armchair: 'armchair', coffee: 'coffee_stone', table: 'table_dining', chair: 'chair_modern', pendant: 'pendant_disc' },
    floor: 'greige-plank', wall: 'warm-white', wet: 'travertine-tile', m: { fabric: 'boucle', fabric2: 'linen-sand', fabric3: 'linen-white', accentfab: 'cocoa', throw: 'knit', duvet: 'linen-white', linen: 'linen-white', wood: 'walnut', stone: 'travertine', rug: 'rug-ivory', plaid: 'linen-sand' } },
  japanese: { ...base, name: '日式無印', en: 'JAPANDI', desc: '白橡木、亞麻與和紙燈，貼近地面的安定感。', kit: { sofa: 'sofa_wood', armchair: 'kh_chair', coffee: 'table_low', table: 'table_dining', chair: 'chair_wood', pendant: 'pendant_paper' },
    floor: 'oak-plank', wall: 'cream-wall', wet: 'stone-tile', bed: 'tatami', m: { fabric: 'linen-sand', fabric2: 'linen-white', fabric3: 'linen-white', accentfab: 'moss', throw: 'moss', duvet: 'linen-white', linen: 'linen-white', wood: 'oak', stone: 'travertine', rug: 'rug-ivory', plaid: 'linen-sand' } },
  french: { ...base, name: '現代法式', en: 'FRENCH', desc: '奶油白、乾燥玫瑰與黃銅，弧線與人字拼地板。', kit: { sofa: 'kh_glam_sofa', armchair: 'armchair', coffee: 'coffee_round', table: 'table_round', chair: 'chair_modern', pendant: 'chandelier' },
    floor: 'oak-herring', wall: 'cream-wall', wet: 'marble-tile', m: { fabric: 'velvet-rose', fabric2: 'linen-white', fabric3: 'linen-white', accentfab: 'velvet-rose', throw: 'linen-white', duvet: 'linen-white', linen: 'linen-white', wood: 'white-wood', stone: 'marble', rug: 'rug-rose', plaid: 'linen-white' } },
  country: { ...base, name: '美式鄉村', en: 'COUNTRY', desc: '鼠尾草綠、實木與格紋布，自然手作的溫度。', kit: { sofa: 'sofa_country', armchair: 'armchair', coffee: 'coffee_country', table: 'table_country', chair: 'chair_wood', pendant: 'pendant_country' },
    floor: 'rustic-plank', wall: 'cream-wall', wet: 'terracotta', m: { fabric: 'sage-cotton', fabric2: 'linen-white', fabric3: 'plaid', accentfab: 'rust', throw: 'rust', duvet: 'linen-white', linen: 'linen-white', wood: 'pine', stone: 'marble', rug: 'rug-plaid', plaid: 'plaid' } },
};
export const TYPES = { livdin: '客餐廳', living: '客廳', dining: '餐廳', kitchen: '廚房', master: '主臥室', bedroom: '臥室', study: '書房', bath: '衛浴', entry: '玄關', corridor: '走道', storage: '儲藏室', balcony: '陽台', none: '不配置' };
export const floorOf = (type, st) => (['bath', 'kitchen', 'balcony'].includes(type) ? st.wet : st.bed && ['bedroom', 'study'].includes(type) ? st.bed : st.floor);
