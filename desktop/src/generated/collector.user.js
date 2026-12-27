// ==UserScript==
// @name         Temu 爆款图案采集 → 灵图
// @namespace    temu-lingtu-collector
// @version      6.48.0
// @description  多平台（Temu / SHEIN / Etsy / Amazon / Shopee / Lazada / 速卖通）多国家筛选高销量黑色 T 恤，Gemini审核违规/IP/双面/满印，通过的自动点灵图插件「采集并同步」
// @match        https://www.temu.com/*
// @match        https://us.shein.com/*
// @match        https://www.shein.co.uk/*
// @match        https://ca.shein.com/*
// @match        https://au.shein.com/*
// @match        https://de.shein.com/*
// @match        https://fr.shein.com/*
// @match        https://it.shein.com/*
// @match        https://es.shein.com/*
// @match        https://www.shein.com.mx/*
// @match        https://www.shein.com.hk/*
// @match        https://nl.shein.com/*
// @match        https://pl.shein.com/*
// @match        https://www.shein.se/*
// @match        https://www.etsy.com/*
// @match        https://www.amazon.com/*
// @match        https://www.amazon.co.uk/*
// @match        https://www.amazon.ca/*
// @match        https://www.amazon.com.au/*
// @match        https://www.amazon.de/*
// @match        https://www.amazon.fr/*
// @match        https://www.amazon.it/*
// @match        https://www.amazon.es/*
// @match        https://www.amazon.com.mx/*
// @match        https://www.amazon.co.jp/*
// @match        https://www.amazon.nl/*
// @match        https://www.amazon.pl/*
// @match        https://www.amazon.se/*
// @match        https://shopee.sg/*
// @match        https://shopee.com.my/*
// @match        https://shopee.ph/*
// @match        https://shopee.co.th/*
// @match        https://shopee.vn/*
// @match        https://shopee.co.id/*
// @match        https://shopee.tw/*
// @match        https://shopee.com.br/*
// @match        https://www.lazada.sg/*
// @match        https://www.lazada.com.my/*
// @match        https://www.lazada.com.ph/*
// @match        https://www.lazada.co.th/*
// @match        https://www.lazada.vn/*
// @match        https://www.lazada.co.id/*
// @match        https://www.aliexpress.com/*
// @match        https://www.aliexpress.us/*
// @match        https://*.temu.com/*
// @match        https://*.shein.com/*
// @match        https://shein.com/*
// @match        https://*.shein.co.uk/*
// @match        https://*.shein.com.mx/*
// @match        https://*.shein.com.hk/*
// @match        https://shein.com.hk/*
// @match        https://*.shein.tw/*
// @match        https://*.shein.se/*
// @match        https://*.shein.co.nz/*
// @match        https://*.etsy.com/*
// @match        https://*.aliexpress.com/*
// @include      /^https?:\/\/([^/]+\.)?shein\.[a-z.]+\/.*$/
// @grant        GM_xmlhttpRequest
// @grant        GM_download
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @grant        GM_notification
// @connect      *
// @updateURL    https://quan-zi-dong-cai-ji-kou-tu-mo-te-sh.vercel.app/collector.user.js
// @downloadURL  https://quan-zi-dong-cai-ji-kou-tu-mo-te-sh.vercel.app/collector.user.js
// @run-at       document-idle
// @noframes
// ==/UserScript==


(function () {
  'use strict';
  if (window.top !== window.self || window.__temuPatternCollector) return;
  window.__temuPatternCollector = true;

  var SITES = [{"id":"temu-us","p":"temu","name":"美国","origin":"https://www.temu.com","prefix":"","lang":"英文","men":"black graphic t shirt men","women":"black graphic t shirt women"},{"id":"temu-uk","p":"temu","name":"英国","origin":"https://www.temu.com","prefix":"uk","lang":"英文","men":"black graphic t shirt men","women":"black graphic t shirt women"},{"id":"temu-ca","p":"temu","name":"加拿大","origin":"https://www.temu.com","prefix":"ca","lang":"英文","men":"black graphic t shirt men","women":"black graphic t shirt women"},{"id":"temu-au","p":"temu","name":"澳大利亚","origin":"https://www.temu.com","prefix":"au","lang":"英文","men":"black graphic t shirt men","women":"black graphic t shirt women"},{"id":"temu-de","p":"temu","name":"德国","origin":"https://www.temu.com","prefix":"de","lang":"德文","men":"schwarzes t-shirt herren print","women":"schwarzes t-shirt damen print"},{"id":"temu-fr","p":"temu","name":"法国","origin":"https://www.temu.com","prefix":"fr","lang":"法文","men":"t-shirt noir homme imprimé","women":"t-shirt noir femme imprimé"},{"id":"temu-it","p":"temu","name":"意大利","origin":"https://www.temu.com","prefix":"it","lang":"意大利文","men":"maglietta nera uomo stampa","women":"maglietta nera donna stampa"},{"id":"temu-es","p":"temu","name":"西班牙","origin":"https://www.temu.com","prefix":"es","lang":"西班牙文","men":"camiseta negra hombre estampada","women":"camiseta negra mujer estampada"},{"id":"temu-mx","p":"temu","name":"墨西哥","origin":"https://www.temu.com","prefix":"mx","lang":"西班牙文","men":"playera negra hombre estampada","women":"playera negra mujer estampada"},{"id":"temu-jp","p":"temu","name":"日本","origin":"https://www.temu.com","prefix":"jp","lang":"日文","men":"tシャツ 黒 メンズ プリント","women":"tシャツ 黒 レディース プリント"},{"id":"temu-nl","p":"temu","name":"荷兰","origin":"https://www.temu.com","prefix":"nl","lang":"荷兰文","men":"zwart t-shirt heren print","women":"zwart t-shirt dames print"},{"id":"temu-pl","p":"temu","name":"波兰","origin":"https://www.temu.com","prefix":"pl","lang":"波兰文","men":"czarna koszulka męska z nadrukiem","women":"czarna koszulka damska z nadrukiem"},{"id":"temu-se","p":"temu","name":"瑞典","origin":"https://www.temu.com","prefix":"se","lang":"瑞典文","men":"svart t-shirt herr tryck","women":"svart t-shirt dam tryck"},{"id":"shein-us","p":"shein","name":"美国","origin":"https://us.shein.com","prefix":"","lang":"英文","men":"black graphic t shirt men","women":"black graphic t shirt women"},{"id":"shein-uk","p":"shein","name":"英国","origin":"https://www.shein.co.uk","prefix":"","lang":"英文","men":"black graphic t shirt men","women":"black graphic t shirt women"},{"id":"shein-ca","p":"shein","name":"加拿大","origin":"https://ca.shein.com","prefix":"","lang":"英文","men":"black graphic t shirt men","women":"black graphic t shirt women"},{"id":"shein-au","p":"shein","name":"澳大利亚","origin":"https://au.shein.com","prefix":"","lang":"英文","men":"black graphic t shirt men","women":"black graphic t shirt women"},{"id":"shein-de","p":"shein","name":"德国","origin":"https://de.shein.com","prefix":"","lang":"德文","men":"schwarzes t-shirt herren print","women":"schwarzes t-shirt damen print"},{"id":"shein-fr","p":"shein","name":"法国","origin":"https://fr.shein.com","prefix":"","lang":"法文","men":"t-shirt noir homme imprimé","women":"t-shirt noir femme imprimé"},{"id":"shein-it","p":"shein","name":"意大利","origin":"https://it.shein.com","prefix":"","lang":"意大利文","men":"maglietta nera uomo stampa","women":"maglietta nera donna stampa"},{"id":"shein-es","p":"shein","name":"西班牙","origin":"https://es.shein.com","prefix":"","lang":"西班牙文","men":"camiseta negra hombre estampada","women":"camiseta negra mujer estampada"},{"id":"shein-mx","p":"shein","name":"墨西哥","origin":"https://www.shein.com.mx","prefix":"","lang":"西班牙文","men":"playera negra hombre estampada","women":"playera negra mujer estampada"},{"id":"shein-hk","p":"shein","name":"香港","origin":"https://www.shein.com.hk","prefix":"","lang":"英文","men":"black graphic t shirt men","women":"black graphic t shirt women"},{"id":"shein-nl","p":"shein","name":"荷兰","origin":"https://nl.shein.com","prefix":"","lang":"荷兰文","men":"zwart t-shirt heren print","women":"zwart t-shirt dames print"},{"id":"shein-pl","p":"shein","name":"波兰","origin":"https://pl.shein.com","prefix":"","lang":"波兰文","men":"czarna koszulka męska z nadrukiem","women":"czarna koszulka damska z nadrukiem"},{"id":"shein-se","p":"shein","name":"瑞典","origin":"https://www.shein.se","prefix":"","lang":"瑞典文","men":"svart t-shirt herr tryck","women":"svart t-shirt dam tryck"},{"id":"etsy-us","p":"etsy","name":"全球","origin":"https://www.etsy.com","prefix":"","lang":"英文","men":"black graphic t shirt men","women":"black graphic t shirt women"},{"id":"etsy-uk","p":"etsy","name":"英国","origin":"https://www.etsy.com","prefix":"uk","lang":"英文","men":"black graphic t shirt men","women":"black graphic t shirt women"},{"id":"etsy-de","p":"etsy","name":"德国","origin":"https://www.etsy.com","prefix":"de","lang":"德文","men":"schwarzes t-shirt herren print","women":"schwarzes t-shirt damen print"},{"id":"etsy-fr","p":"etsy","name":"法国","origin":"https://www.etsy.com","prefix":"fr","lang":"法文","men":"t-shirt noir homme imprimé","women":"t-shirt noir femme imprimé"},{"id":"amazon-us","p":"amazon","name":"美国","origin":"https://www.amazon.com","prefix":"","lang":"英文","men":"black graphic t shirt men","women":"black graphic t shirt women"},{"id":"amazon-uk","p":"amazon","name":"英国","origin":"https://www.amazon.co.uk","prefix":"","lang":"英文","men":"black graphic t shirt men","women":"black graphic t shirt women"},{"id":"amazon-ca","p":"amazon","name":"加拿大","origin":"https://www.amazon.ca","prefix":"","lang":"英文","men":"black graphic t shirt men","women":"black graphic t shirt women"},{"id":"amazon-au","p":"amazon","name":"澳大利亚","origin":"https://www.amazon.com.au","prefix":"","lang":"英文","men":"black graphic t shirt men","women":"black graphic t shirt women"},{"id":"amazon-de","p":"amazon","name":"德国","origin":"https://www.amazon.de","prefix":"","lang":"德文","men":"schwarzes t-shirt herren print","women":"schwarzes t-shirt damen print"},{"id":"amazon-fr","p":"amazon","name":"法国","origin":"https://www.amazon.fr","prefix":"","lang":"法文","men":"t-shirt noir homme imprimé","women":"t-shirt noir femme imprimé"},{"id":"amazon-it","p":"amazon","name":"意大利","origin":"https://www.amazon.it","prefix":"","lang":"意大利文","men":"maglietta nera uomo stampa","women":"maglietta nera donna stampa"},{"id":"amazon-es","p":"amazon","name":"西班牙","origin":"https://www.amazon.es","prefix":"","lang":"西班牙文","men":"camiseta negra hombre estampada","women":"camiseta negra mujer estampada"},{"id":"amazon-mx","p":"amazon","name":"墨西哥","origin":"https://www.amazon.com.mx","prefix":"","lang":"西班牙文","men":"playera negra hombre estampada","women":"playera negra mujer estampada"},{"id":"amazon-jp","p":"amazon","name":"日本","origin":"https://www.amazon.co.jp","prefix":"","lang":"日文","men":"tシャツ 黒 メンズ プリント","women":"tシャツ 黒 レディース プリント"},{"id":"amazon-nl","p":"amazon","name":"荷兰","origin":"https://www.amazon.nl","prefix":"","lang":"荷兰文","men":"zwart t-shirt heren print","women":"zwart t-shirt dames print"},{"id":"amazon-pl","p":"amazon","name":"波兰","origin":"https://www.amazon.pl","prefix":"","lang":"波兰文","men":"czarna koszulka męska z nadrukiem","women":"czarna koszulka damska z nadrukiem"},{"id":"amazon-se","p":"amazon","name":"瑞典","origin":"https://www.amazon.se","prefix":"","lang":"瑞典文","men":"svart t-shirt herr tryck","women":"svart t-shirt dam tryck"},{"id":"shopee-sg","p":"shopee","name":"新加坡","origin":"https://shopee.sg","prefix":"","lang":"英文","men":"black graphic t shirt men","women":"black graphic t shirt women"},{"id":"shopee-my","p":"shopee","name":"马来西亚","origin":"https://shopee.com.my","prefix":"","lang":"英文","men":"black graphic t shirt men","women":"black graphic t shirt women"},{"id":"shopee-ph","p":"shopee","name":"菲律宾","origin":"https://shopee.ph","prefix":"","lang":"英文","men":"black graphic t shirt men","women":"black graphic t shirt women"},{"id":"shopee-th","p":"shopee","name":"泰国","origin":"https://shopee.co.th","prefix":"","lang":"泰文","men":"เสื้อยืดสีดำ ผู้ชาย สกรีนลาย","women":"เสื้อยืดสีดำ ผู้หญิง สกรีนลาย"},{"id":"shopee-vn","p":"shopee","name":"越南","origin":"https://shopee.vn","prefix":"","lang":"越南文","men":"áo thun đen nam in hình","women":"áo thun đen nữ in hình"},{"id":"shopee-id","p":"shopee","name":"印尼","origin":"https://shopee.co.id","prefix":"","lang":"印尼文","men":"kaos hitam pria sablon","women":"kaos hitam wanita sablon"},{"id":"shopee-tw","p":"shopee","name":"台湾","origin":"https://shopee.tw","prefix":"","lang":"繁体中文","men":"黑色印花T恤 男","women":"黑色印花T恤 女"},{"id":"shopee-br","p":"shopee","name":"巴西","origin":"https://shopee.com.br","prefix":"","lang":"葡萄牙文","men":"camiseta preta masculina estampada","women":"camiseta preta feminina estampada"},{"id":"lazada-sg","p":"lazada","name":"新加坡","origin":"https://www.lazada.sg","prefix":"","lang":"英文","men":"black graphic t shirt men","women":"black graphic t shirt women"},{"id":"lazada-my","p":"lazada","name":"马来西亚","origin":"https://www.lazada.com.my","prefix":"","lang":"英文","men":"black graphic t shirt men","women":"black graphic t shirt women"},{"id":"lazada-ph","p":"lazada","name":"菲律宾","origin":"https://www.lazada.com.ph","prefix":"","lang":"英文","men":"black graphic t shirt men","women":"black graphic t shirt women"},{"id":"lazada-th","p":"lazada","name":"泰国","origin":"https://www.lazada.co.th","prefix":"","lang":"泰文","men":"เสื้อยืดสีดำ ผู้ชาย สกรีนลาย","women":"เสื้อยืดสีดำ ผู้หญิง สกรีนลาย"},{"id":"lazada-vn","p":"lazada","name":"越南","origin":"https://www.lazada.vn","prefix":"","lang":"越南文","men":"áo thun đen nam in hình","women":"áo thun đen nữ in hình"},{"id":"lazada-id","p":"lazada","name":"印尼","origin":"https://www.lazada.co.id","prefix":"","lang":"印尼文","men":"kaos hitam pria sablon","women":"kaos hitam wanita sablon"},{"id":"aliexpress-global","p":"aliexpress","name":"全球","origin":"https://www.aliexpress.com","prefix":"","lang":"英文","men":"black graphic t shirt men","women":"black graphic t shirt women"},{"id":"aliexpress-us","p":"aliexpress","name":"美国","origin":"https://www.aliexpress.us","prefix":"","lang":"英文","men":"black graphic t shirt men","women":"black graphic t shirt women"}];
  var PNAMES = {"temu":"Temu","shein":"SHEIN","etsy":"Etsy","amazon":"Amazon","shopee":"Shopee","lazada":"Lazada","aliexpress":"速卖通"};
  var DEFAULT_SKIP = ["毒品","大麻","吸毒","可卡因","冰毒","海洛因","摇头丸","色情","扫黄","裸体","情趣","weed","marijuana","cannabis","420","stoner","kush","cocaine","heroin","meth","lsd","drug","drugs","dope","porn","nude","naked","sex","sexy","nsfw","xxx","boobs","fuck","迪士尼","disney","三丽鸥","sanrio","hello kitty","怪物猎人","monster hunter","满印","全身印花","all over print","allover print","full print"];
  var DEFAULT_REMOVE = ["涤纶","聚酯","纤维","混纺","针织","氨纶","纯棉","棉质","棉衣","棉服","套装","棉","儿童","小孩","男孩","女孩","男童","女童","青少年","学校","卫衣","衬衫","连帽","长袖","无袖","背心","毛衣","开衫","夹克","马甲","修身","露脐","露肩","运动衫","套头衫","外套","拉链","抓绒","保暖","摇粒绒","加绒","亲子","婴儿","帽衫","套衫","热卖","限时优惠","迪士尼","三丽鸥","怪物猎人","monster hunter","polyester","fiber","blend","knit","knitted","spandex","elastane","100% cotton","cotton","set","kids","kid","children","child","boys","girls","boy","girl","teen","teens","youth","toddler","baby","school","hoodie","hooded","sweatshirt","blouse","long sleeve","long-sleeve","sleeveless","tank top","vest","sweater","cardigan","jacket","slim fit","crop top","cropped","off shoulder","pullover","coat","zipper","zip up","fleece","thermal","warm","family matching","parent-child","hot sale","limited time","disney","sanrio"];
  var GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions';

  // ---------- per-platform adapters ----------
  function stripSuffix(u) { return u.split('?')[0].replace(/(\.(?:jpe?g|png|webp))_.*$/i, '$1'); }
  var PLATFORMS = {
    temu: {
      host: /(^|\.)temu\.com$/i, img: /(^|\.)(kwcdn\.com|temu\.com)$/i, metric: 'sales',
      search: function (s, k) { return s.origin + '/' + (s.prefix ? s.prefix + '/' : '') + 'search_result.html?search_key=' + encodeURIComponent(k) + '&search_method=user'; },
      isSearch: function () { return /search_result/.test(location.pathname); },
      goods: function (h) { var m = h.match(/-g-(\d{6,})\.html/) || h.match(/[?&]goods_id=(\d{6,})/); return m ? m[1] : null; },
      store: function (h) { var m = h.match(/-m-(\d{6,})\.html/) || h.match(/[?&]mall_id=(\d{6,})/); return m ? m[1] : null; },
      storeSearch: function (s, id, k) { return s.origin + '/' + (s.prefix ? s.prefix + '/' : '') + 'search_result.html?search_key=' + encodeURIComponent(k) + '&mall_id=' + id + '&search_method=user'; },
      hi: function (u) { return u.split('?')[0]; }
    },
    shein: {
      host: /(^|\.)shein\.[a-z.]+$/i, img: /(ltwebstatic\.com|sheinimg\.com|shein\.[a-z.]+)$/i, metric: 'optional',
      search: function (s, k) { return s.origin + '/pdsearch/' + encodeURIComponent(k) + '/'; },
      isSearch: function () { return /\/pdsearch\//.test(location.pathname); },
      goods: function (h) { var m = h.match(/-p-(\d{5,})(?:-cat-\d+)?\.html/); return m ? m[1] : null; },
      store: function (h) { var m = h.match(/[?&]store_code=(\d+)/); return m ? m[1] : null; },
      hi: function (u) { return u.split('?')[0].replace(/_thumbnail_\d+x\d*/i, ''); }
    },
    etsy: {
      // Many Etsy cards show no review count, so a missing metric must not hide the card.
      host: /(^|\.)etsy\.com$/i, img: /etsystatic\.com$/i, metric: 'optional',
      search: function (s, k) { return s.origin + (s.prefix ? '/' + s.prefix : '') + '/search?q=' + encodeURIComponent(k); },
      isSearch: function () { return /\/search(\/|$)/.test(location.pathname); },
      goods: function (h) { var m = h.match(/\/listing\/(\d{6,})/); return m ? m[1] : null; },
      store: function (h) { var m = h.match(/\/shop\/([A-Za-z0-9]{3,})(?=[/?#]|$)/); return m ? m[1] : null; },
      storeSearch: function (s, id, k) { return s.origin + (s.prefix ? '/' + s.prefix : '') + '/shop/' + id + '?search_query=' + encodeURIComponent(k); },
      hi: function (u) { return u.split('?')[0].replace(/il_\d+x[\dN]+\./, 'il_fullxfull.'); }
    },
    amazon: {
      host: /(^|\.)amazon\.[a-z.]+$/i, img: /(media-amazon\.com|ssl-images-amazon\.com)$/i, metric: 'reviews',
      search: function (s, k) { return s.origin + '/s?k=' + encodeURIComponent(k); },
      isSearch: function () { return location.pathname === '/s' && /[?&]k=/.test(location.search); },
      goods: function (h) { var m = h.match(/\/(?:dp|gp\/product)\/([A-Z0-9]{10})(?=[/?#]|$)/); return m ? m[1] : null; },
      store: function (h) { var m = h.match(/[?&](?:me|seller)=([A-Z0-9]{10,16})(?=[&#]|$)/); return m ? m[1] : null; },
      storeUrl: function (id) { return location.origin + '/s?me=' + id; },
      storeSearch: function (s, id, k) { return location.origin + '/s?me=' + id + '&k=' + encodeURIComponent(k); },
      hi: function (u) { return u.split('?')[0].replace(/\._[^/]+_\.(jpe?g|png|webp)$/i, '.$1'); }
    },
    shopee: {
      host: /(^|\.)shopee\.[a-z.]+$/i, img: /(susercontent\.com|shopeemobile\.com|shopee\.[a-z.]+)$/i, metric: 'sales',
      search: function (s, k) { return s.origin + '/search?keyword=' + encodeURIComponent(k); },
      isSearch: function () { return location.pathname === '/search'; },
      goods: function (h) { var m = h.match(/-i\.(\d+)\.(\d+)/) || h.match(/\/product\/(\d+)\/(\d+)/); return m ? m[1] + '.' + m[2] : null; },
      store: function (h) { var m = h.match(/\/shop\/(\d+)/); return m ? m[1] : null; },
      storeFromGoods: function (g) { var id = g.split('.')[0]; return { storeId: id, url: location.origin + '/shop/' + id }; },
      storeSearch: function (s, id, k) { return location.origin + '/shop/' + id + '/search?keyword=' + encodeURIComponent(k); },
      hi: function (u) { return u.split('?')[0].replace(/_tn$/, ''); }
    },
    lazada: {
      host: /(^|\.)lazada\.[a-z.]+$/i, img: /(slatic\.net|lazcdn\.com|alicdn\.com)$/i, metric: 'sales',
      search: function (s, k) { return s.origin + '/catalog/?q=' + encodeURIComponent(k); },
      isSearch: function () { return /^\/catalog/.test(location.pathname) || /[?&]q=/.test(location.search); },
      goods: function (h) { var m = h.match(/-i(\d{5,})(?:-s\d+)?\.html/); return m ? m[1] : null; },
      store: function (h) { var m = h.match(/\/shop\/([a-z0-9-]{3,})/i); return m ? m[1] : null; },
      hi: stripSuffix
    },
    aliexpress: {
      host: /(^|\.)aliexpress\.[a-z.]+$/i, img: /(alicdn\.com|aliexpress-media\.com)$/i, metric: 'sales',
      search: function (s, k) { return s.origin + '/w/wholesale-' + encodeURIComponent(k.trim().replace(/\s+/g, '-')) + '.html'; },
      isSearch: function () { return /\/w\/wholesale-/.test(location.pathname); },
      goods: function (h) { var m = h.match(/\/item\/(\d{8,})\.html/); return m ? m[1] : null; },
      store: function (h) { var m = h.match(/\/store\/(\d{4,})/); return m ? m[1] : null; },
      hi: stripSuffix
    }
  };
  var PKEY = null;
  for (var pk in PLATFORMS) if (PLATFORMS[pk].host.test(location.hostname)) { PKEY = pk; break; }
  if (!PKEY) return;
  var PLAT = PLATFORMS[PKEY];

  var MULT = { '万': 10000, '萬': 10000, 'w': 10000, '千': 1000, 'k': 1000, 'rb': 1000, 'พัน': 1000, 'หมื่น': 10000, 'm': 1000000, 'jt': 1000000 };
  var UNIT = '(万|萬|千|rb|พัน|หมื่น|jt|[kwm])?';
  var SOLD_WORDS = '(?:sold|bought|verkauft|vendus?|vendidos?|venduti|verkocht|sprzedano|terjual|ขายแล้ว|đã bán|販売済み?|点販売|已售出?|售出|件已售)';
  var SALES_RES = [
    new RegExp('(\\d[\\d.,]*)\\s*' + UNIT + '\\s*\\+?\\s*(?:件|个|個|点)?\\s*' + SOLD_WORDS, 'i'),
    new RegExp(SOLD_WORDS + '\\s*(\\d[\\d.,]*)\\s*' + UNIT + '\\s*\\+?', 'i')
  ];
  var REVIEW_RES = [
    /\((\d[\d.,]*)\s*([kK])?\+?\)/,
    /(\d[\d.,]*)\s*([kK])?\s*(?:reviews?|ratings?|bewertungen|avis|valutazioni|reseñas|valoraciones|件の評価|評価)/i
  ];
  var RETRY_RE = /^(再试一次|重试|重新加载|再試一次|Try again|Retry|Reload|Erneut versuchen|Nochmal versuchen|Réessayer|Reintentar|Volver a intentar|Tentar novamente|Riprova|もう一度|再試行|Thử lại|Coba lagi|ลองอีกครั้ง)/i;
  var MORE_RE = /^(查看更多|显示更多|更多商品|加载更多|See more|Show more|Load more|View more|Mehr anzeigen|Voir plus|Ver más|Ver mais|Mostra altro|もっと見る|Xem thêm|Lihat lainnya|ดูเพิ่มเติม|再试一次|重试|重新加载|再試一次|Try again|Retry|Reload|Erneut versuchen|Nochmal versuchen|Réessayer|Reintentar|Volver a intentar|Tentar novamente|Riprova|もう一度|再試行|Thử lại|Coba lagi|ลองอีกครั้ง)/i;
  var NEXT_SEL = 'a[rel="next"], .s-pagination-next:not(.s-pagination-disabled), a[aria-label*="next page" i], button[aria-label*="next page" i], .shopee-mini-page-controller__next-btn, .shopee-icon-button--right:not(.shopee-icon-button--disabled), li.ant-pagination-next:not(.ant-pagination-disabled) > *, li.comet-pagination-next:not(.comet-pagination-disabled) > *';
  var BLACK_RE = /黑|black|schwarz|noir|negr[ao]|ner[ao]|zwart|czarn|黒|ブラック|ดำ|đen|hitam|pret[ao]|svart/i;
  var WHITE_RE = /白|white|weiß|weiss|blanc|blanc[ao]s?|bianc[ao]|bianche|bianchi|witte?\b|biał|ホワイト|ขาว|trắng|putih|branc[ao]|\bvit(a|t)?\b/i;
  // Washed / acid-wash / garment-dyed tees: faded charcoal body, mottled texture, lighter collar and seams.
  var WASH_RE = /水洗|做旧|酸洗|石洗|雪花洗|炒色|褪色|washed|acid\s*-?\s*wash|stone\s*-?\s*wash|snow\s*-?\s*wash|vintage\s*wash|garment\s*-?\s*dyed|pigment\s*-?\s*dyed|faded|distressed|gewaschen|délavé|delave|lavado|lavata|slavato|sprane|ウォッシュ|加工/i;
  // Apparel categories. Every category follows the shared color mode (black / white / rotate).
  var CATS = {
    cotton: {
      name: '纯棉T', ai: '纯棉 T 恤', zh: '黑色/白色纯棉印花短袖 T 恤', tee: true,
      look: '纯棉 T：面料颜色均匀、平整挺括，纯黑或纯白，没有褪色、斑驳或雪花纹理',
      color: { black: ['black', 'jet black', 'all black', 'black graphic'], white: ['white', 'bright white', 'white graphic', 'off white'] },
      garment: ['t shirt', 't-shirt', 'tee', 'graphic tee', 'crew neck tee', 'short sleeve tee', 'cotton tee', 'oversized tee', 'casual tee', 'summer tee'],
      kws: { men: ['black graphic tee men'], women: ['black graphic tee women'] }
    },
    washed: {
      name: '水洗T', ai: '水洗 T 恤', zh: '水洗做旧印花短袖 T 恤', tee: true,
      look: '水洗 T：经过水洗/酸洗/石洗/做旧处理，颜色不均匀（黑色发灰呈炭灰色，白色发黄呈米白色），有斑驳雪花纹理，领口和缝线处颜色不同，常见复古恐怖片、骷髅、哥特、乐队、复古漫画大图印花',
      color: { black: ['washed black', 'vintage black', 'faded black', 'black acid wash', 'charcoal'], white: ['washed white', 'vintage white', 'faded white', 'off white washed', 'cream'] },
      garment: ['acid wash tee', 'washed t shirt', 'vintage wash tee', 'stone wash t-shirt', 'oversized washed tee', 'garment dyed tee', 'distressed tee', 'washed graphic tee'],
      kws: { men: ['black acid wash graphic tee men', 'black vintage washed t shirt men'], women: ['black acid wash graphic tee women', 'black vintage washed oversized tee women'] }
    },
    vest: {
      name: '马甲棉服', ai: '马甲棉服（无袖棉马甲/羽绒马甲）', zh: '印花棉马甲（无袖棉服马甲）', tee: false,
      look: '马甲棉服：无袖、有填充棉的绗缝/羽绒马甲，前面拉链或按扣',
      color: { black: ['black', 'all black', 'matte black'], white: ['white', 'cream white', 'off white'] },
      garment: ['puffer vest', 'padded vest', 'quilted vest', 'down vest', 'gilet', 'sleeveless puffer jacket', 'winter vest'],
      kws: { men: ['black puffer vest men'], women: ['black puffer vest women'] }
    },
    puffer: {
      name: '棉服', ai: '棉服（有袖棉衣/羽绒服外套）', zh: '印花棉服外套（有袖棉衣/面包服）', tee: false,
      look: '棉服：有袖子、有填充棉的绗缝棉衣/面包服/羽绒服外套',
      color: { black: ['black', 'all black', 'matte black'], white: ['white', 'cream white', 'off white'] },
      garment: ['puffer jacket', 'padded jacket', 'quilted jacket', 'cotton padded coat', 'winter coat', 'down jacket', 'bubble jacket'],
      kws: { men: ['black puffer jacket men'], women: ['black puffer jacket women'] }
    }
  };
  var TO_WHITE = [['schwarzes', 'weißes'], ['schwarze', 'weiße'], ['schwarz', 'weiß'], ['noire', 'blanche'], ['noir', 'blanc'],
    ['negras', 'blancas'], ['negros', 'blancos'], ['negra', 'blanca'], ['negro', 'blanco'], ['nere', 'bianche'], ['neri', 'bianchi'],
    ['nera', 'bianca'], ['nero', 'bianco'], ['pretas', 'brancas'], ['pretos', 'brancos'], ['preta', 'branca'], ['preto', 'branco'],
    ['zwarte', 'witte'], ['zwart', 'wit'], ['czarne', 'białe'], ['czarny', 'biały'], ['czarna', 'biała'], ['svarta', 'vita'], ['svart', 'vit'], ['hitam', 'putih'],
    ['đen', 'trắng'], ['ดำ', 'ขาว'], ['ブラック', 'ホワイト'], ['黒', '白'], ['黑', '白'], ['black', 'white']];
  var FEMALE_WORDS = ['女装', '女士', '女款', '女式', '女性', '女生', '女', "women's", 'womens', 'women', 'woman', 'ladies', 'lady', 'female', 'damen', 'femme', 'mujer', 'donna', 'feminina', 'wanita', 'レディース'];
  var MALE_WORDS = ['男装', '男士', '男款', '男式', '男性', '男生', '男', "men's", 'mens', 'men', 'man', 'male', 'herren', 'homme', 'hombre', 'uomo', 'masculina', 'pria', 'メンズ'];

  var DEFAULTS = {
    useAi: true, gemKey: '', gemModel: 'gemini-4-hydrogen', gemBase: '',
    minSales: 20, target: 60, maxPages: 5, badRunMax: 10, botRetries: 2, botWait: 5, blackOnly: true, pixelCheck: true, darkMin: 40, gender: 'men',
    enterStore: false, storeCount: 3, storeTarget: 30,
    handoff: 'host', clickGap: 3, saveOriginal: false, aiCheck: true, aiVision: true,
    skipWords: DEFAULT_SKIP.join('，'), removeWords: DEFAULT_REMOVE.join('，'), mustWords: '', maxSales: 0,
    sites: {}, v: 6,
    imgDedupe: true, schedule: '', dailyCap: 0, restEvery: 30, restMin: 3, autoResume: true,
    pushType: 'none', pushKey: '', beep: true, reportTime: '22:00',
    storeMinSales: 500, userFirst: false, colorMode: 'black', blackCount: 30, whiteCount: 30, lightMin: 35,
    myKeywords: '', kwTranslate: true,
    kwRandCount: 10, kwRandColor: 'both', kwAutoRand: false, autoPick: true,
    noPlain: true, printMin: 3, printOne: true, printTwo: false, printMulti: false, kwScope: 'temu-us', category: 'cotton', grayMin: 40, catKws: {}
  };
  var cfg = Object.assign({}, DEFAULTS, GM_getValue('cfg', {}));
  if (!cfg.gemModel || !/^gemini-/i.test(cfg.gemModel) || /image|tts|live|omni|embedding|banana/i.test(cfg.gemModel)) cfg.gemModel = DEFAULTS.gemModel;
  if ([6, 7, 8, 9].indexOf(cfg.v) < 0) { cfg.v = 6; cfg.aiCheck = true; cfg.saveOriginal = false; cfg.handoff = 'alt1'; }
  if (cfg.v === 6) { cfg.v = 7; if (cfg.minSales === 100) cfg.minSales = DEFAULTS.minSales; }
  if (cfg.v === 7) { cfg.v = 8; cfg.enterStore = false; }
  if (cfg.v === 8) { cfg.v = 9; cfg.enterStore = true; GM_setValue('cfg', cfg); }
  if (['black', 'white', 'rotate'].indexOf(cfg.colorMode) < 0) cfg.colorMode = 'black';
  if (!CATS[cfg.category]) cfg.category = 'cotton';
  cfg.catKws = Object.assign({}, cfg.catKws);
  function cat() { return CATS[cfg.category] || CATS.cotton; }
  function colorModeNow() { return cfg.colorMode; }
  // 'host' sends to the host machine, 'both' sends to the host and also presses Alt+1 for 灵图; its address and key are baked in when the script is served.
  if (['host', 'both', 'alt1', 'click', 'mark'].indexOf(cfg.handoff) < 0) cfg.handoff = 'host';
  var HOST_URL = 'https://quan-zi-dong-cai-ji-kou-tu-mo-te-sh.vercel.app';
  var HOST_KEY = '__HOST_KEY__';
  if (!cfg.deviceName) { cfg.deviceName = '采集机-' + Math.random().toString(36).slice(2, 6); GM_setValue('cfg', cfg); }
  ['apiBase', 'appId', 'secret', 'crop', 'matting', 'dress', 'stanceId', 'backgroundId', 'dressAr', 'dressNum', 'lingtuTitle'].forEach(function (k) { delete cfg[k]; });
  var oldCountries = cfg.countries || {};
  cfg.sites = Object.assign({}, cfg.sites);
  SITES.forEach(function (s) {
    var cur = cfg.sites[s.id] || (s.p === 'temu' ? oldCountries[s.id.slice(5)] : null) || {};
    cfg.sites[s.id] = { on: cur.on != null ? cur.on : s.id === 'temu-us', keyword: cur.keyword || s[cfg.gender], kws: cur.kws || '' };
  });
  delete cfg.countries;
  if (!String(cfg.myKeywords || '').trim()) cfg.myKeywords = splitKeywords(cfg.sites['temu-us'].keyword || SITES[0][cfg.gender]).join('\n');
  // v6.24: no more shared list. Enabled sites that used the shared list keep it as their own list.
  if (!cfg.kwPerSite) {
    SITES.forEach(function (s) { var o = cfg.sites[s.id]; if (!splitKeywords(o.kws).length && o.on) o.kws = splitKeywords(cfg.myKeywords).join('\n'); });
    cfg.kwPerSite = 1;
    GM_setValue('cfg', cfg);
  }
  // v6.30: one keyword list per platform (Temu / SHEIN ...); each country site translates it at search time.
  if (!cfg.platKws) {
    cfg.platKws = {};
    SITES.forEach(function (s) {
      if (splitKeywords(cfg.platKws[s.p] || '').length) return;
      var own = splitKeywords(cfg.sites[s.id].kws || '');
      if (own.length) cfg.platKws[s.p] = own.join('\n');
    });
    GM_setValue('cfg', cfg);
  }
  if (cfg.sites[cfg.kwScope]) cfg.kwScope = siteBy(cfg.kwScope).p;
  if (!PNAMES[cfg.kwScope]) cfg.kwScope = (SITES.find(function (s) { return cfg.sites[s.id].on; }) || SITES[0]).p;
  var done = new Set(GM_getValue('done', []));
  var records = GM_getValue('records', []);
  // synced = actually sent to 灵图 (costs 灵豆) and must never be sent again; done also includes reviewed-and-skipped items.
  var synced = new Set(GM_getValue('synced', null) || []);
  if (GM_getValue('synced', null) == null) {
    var skippedIds = {};
    records.forEach(function (r) { if (r.status === '跳过') skippedIds[r.key || r.goodsId] = 1; });
    done.forEach(function (k) { if (!skippedIds[k] && !skippedIds[String(k).replace(/^[a-z]+_/, '')]) synced.add(k); });
    GM_setValue('synced', Array.from(synced));
  }
  var hashes = GM_getValue('hashes', []);
  var lastProgress = Date.now(), waitingHuman = false, resting = false;
  var queue = [], working = 0, running = false;
  var stats = { found: 0, candidates: 0, skipped: 0, saved: 0, failed: 0, dup: 0 };
  var skipList = [], removeList = [], mustList = [], femaleList = [], maleList = [];

  function save() { GM_setValue('cfg', cfg); }
  function rawSleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  // Every wait in the run loop goes through sleep, so blocking here pauses the whole job while offline.
  async function sleep(ms) { await rawSleep(ms); if (netOffline || !navigator.onLine) await waitOnline(); }
  var netOffline = false, netWaiter = null;
  function probeNet() {
    if (!navigator.onLine) return Promise.resolve(false);
    return new Promise(function (r) {
      var settled = false;
      function finish(ok) { if (!settled) { settled = true; r(ok); } }
      setTimeout(function () { finish(false); }, 10000);
      try {
        // GM_xmlhttpRequest bypasses page CSP; any HTTP status (even 403/404) means the network is up.
        GM_xmlhttpRequest({ method: 'HEAD', url: location.origin + '/robots.txt?_=' + Date.now(), timeout: 9000,
          onload: function () { finish(true); }, onerror: function () { finish(false); }, ontimeout: function () { finish(false); } });
      } catch (e) { finish(navigator.onLine); }
    });
  }
  function waitOnline() {
    if (netWaiter) return netWaiter;
    netWaiter = (async function () {
      var since = Date.now();
      if (!netOffline) { netOffline = true; log('网络断开，采集已自动暂停，联网后会自动继续', true); render(); }
      while (!(await probeNet())) await rawSleep(5000);
      // Give DNS / proxy a moment to settle before hitting the shop again.
      await rawSleep(3000);
      netOffline = false; netWaiter = null; lastProgress = Date.now();
      log('网络已恢复（断网 ' + Math.max(1, Math.round((Date.now() - since) / 1000)) + ' 秒），继续采集');
      render();
    })();
    return netWaiter;
  }
  window.addEventListener('offline', function () { if (getJob()) waitOnline(); });
  window.addEventListener('online', function () { if (netOffline) log('检测到网络已连接，正在确认…'); });
  function today() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function pad(n) { return String(n).padStart(2, '0'); }
  function normTime(x) { var m = String(x || '').trim().match(/^(\d{1,2})[:：](\d{2})$/); return m && +m[1] < 24 && +m[2] < 60 ? pad(m[1]) + ':' + m[2] : ''; }
  function toMin(hm) { var p = hm.split(':'); return +p[0] * 60 + +p[1]; }
  function nowHM() { var d = new Date(); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function safe(s) { return String(s).replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 40); }
  function pending() { return queue.length + working; }
  function siteBy(id) { for (var i = 0; i < SITES.length; i++) if (SITES[i].id === id) return SITES[i]; return SITES[0]; }
  function siteLabel(s) { return PNAMES[s.p] + ' ' + s.name; }
  function currentSite() {
    // Temu locale segments look like "uk-zh-Hans" / "us-en", so compare the leading country code too.
    var seg = (location.pathname.split('/')[1] || '').toLowerCase(), segCode = seg.split('-')[0];
    var fallback = null, plain = null;
    for (var i = 0; i < SITES.length; i++) {
      var s = SITES[i];
      if (s.p !== PKEY) continue;
      if (!fallback) fallback = s;
      if (new URL(s.origin).hostname !== location.hostname) continue;
      if (s.prefix && (s.prefix === seg || s.prefix === segCode)) return s;
      if (!s.prefix && !plain) plain = s;
    }
    if (PKEY === 'temu' && segCode !== 'us') {
      var real = temuRealRegion(), code = real && real.code;
      if (real && !code) for (var k in TEMU_CUR) if (TEMU_CUR[k] === real.cur && k !== 'de' && k !== 'it' && k !== 'es') { code = k; break; }
      if (code) for (var j = 0; j < SITES.length; j++) if (SITES[j].id === 'temu-' + code) return SITES[j];
    }
    return plain || fallback;
  }
  var TEMU_CUR = { us: 'USD', uk: 'GBP', ca: 'CAD', au: 'AUD', de: 'EUR', fr: 'EUR', it: 'EUR', es: 'EUR', mx: 'MXN', jp: 'JPY' };
  var TEMU_CN = { '美国': 'us', '英国': 'uk', '加拿大': 'ca', '澳大利亚': 'au', '德国': 'de', '法国': 'fr', '意大利': 'it', '西班牙': 'es', '墨西哥': 'mx', '日本': 'jp', '荷兰': 'nl', '波兰': 'pl', '瑞典': 'se' };
  function temuRealRegion() {
    var txt = (document.body && document.body.textContent) || '';
    var m = txt.match(/所在站点为\s*Temu\s*([\u4e00-\u9fa5]{2,4})/);
    if (m && TEMU_CN[m[1]]) return { code: TEMU_CN[m[1]], how: 'site' };
    var c = txt.match(/\b(USD|GBP|EUR|JPY|CAD|AUD|MXN)\s*:\s*\S/);
    if (c) return { cur: c[1], how: 'currency' };
    var counts = { GBP: (txt.match(/£\s?\d/g) || []).length, EUR: (txt.match(/€\s?\d|\d\s?€/g) || []).length, JPY: (txt.match(/[¥￥]\s?\d/g) || []).length };
    var best = null;
    for (var k in counts) if (counts[k] >= 3 && (!best || counts[k] > counts[best])) best = k;
    return best ? { cur: best, how: 'price' } : null;
  }
  function temuRegionMismatch(siteId) {
    var want = siteId.replace(/^temu-/, ''), real = temuRealRegion();
    if (!real) return null;
    if (real.code) return real.code === want ? null : real.code;
    if (real.cur === TEMU_CUR[want]) return null;
    for (var k in TEMU_CUR) if (TEMU_CUR[k] === real.cur) return k;
    return null;
  }
  function searchUrl(id, keyword) { var s = siteBy(id); return PLATFORMS[s.p].search(s, keyword); }
  function hrefHas(k) {
    try { return decodeURIComponent(location.href.replace(/\+/g, ' ')).toLowerCase().indexOf(String(k).toLowerCase()) >= 0; } catch (e) { return false; }
  }
  // True only on the store's own search results for this keyword (not the store home, not the site-wide search).
  function onStoreKeywordResults(t) {
    if (!hrefHas(t.keyword)) return false;
    var sid = PLAT.store(location.href);
    return sid ? sid === t.storeId : !isMainSearch() && !PLAT.goods(location.href);
  }
  var KW_STOP = /^(t|tee|tees|shirt|shirts|tshirt|tshirts|men|mens|man|male|women|womens|woman|female|for|the|and|with|of|a|an|guys|guy|unisex|graphic|graphics|print|printed|prints|casual|crew|neck|top|tops|black|white|jet|all|plain|summer|short|sleeve|sleeves|cotton|oversized|loose|fit|new|cool|funny)$/i;
  // Latin-script titles must share at least one meaningful word with the keyword; CJK titles can't be compared, so they pass.
  function titleMatchesKeyword(title, kw) {
    title = String(title || '');
    if (/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/.test(title)) return true;
    var core = String(kw || '').toLowerCase().split(/[^a-z0-9\u00c0-\u024f]+/).filter(function (w) { return w.length >= 3 && !KW_STOP.test(w); });
    if (!core.length) return true;
    var low = title.toLowerCase();
    return core.some(function (w) { return low.indexOf(w.length > 4 ? w.slice(0, w.length - 1) : w) >= 0; });
  }

  // ---------- keyword rules ----------
  function esc(s) { return s.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&'); }
  function compile(words) {
    return words.map(function (w) { return w.trim(); }).filter(Boolean)
      .sort(function (a, b) { return b.length - a.length; })
      .map(function (w) {
        var latin = /^[\x00-\x7f]+$/.test(w);
        var src = latin ? '(^|[^a-z0-9])' + esc(w) + '(?=$|[^a-z0-9])' : esc(w);
        return { word: w, test: new RegExp(src, 'i'), all: new RegExp(src, 'gi'), latin: latin };
      });
  }
  function splitWords(s) { return String(s || '').split(/[\n,，、;；]+/); }
  function compileRules() {
    skipList = compile(splitWords(cfg.skipWords));
    removeList = compile(splitWords(cfg.removeWords));
    mustList = compile(splitWords(cfg.mustWords));
    femaleList = compile(FEMALE_WORDS);
    maleList = compile(MALE_WORDS);
  }
  function findHit(text, list) {
    for (var i = 0; i < list.length; i++) if (list[i].test.test(text)) return list[i].word;
    return null;
  }
  function stripWords(text, list) {
    for (var i = 0; i < list.length; i++) text = text.replace(list[i].all, list[i].latin ? '$1' : '');
    return text;
  }
  function cleanTitle(title) {
    var t = String(title || '');
    t = t.replace(/秋冬|春秋|秋季|冬季|秋款|冬款/g, '四季').replace(/(四季)+/g, '四季');
    t = t.replace(/\b(autumn\s*(and|&|\/)\s*winter|fall\s*(and|&|\/)\s*winter|autumn|winter)\b/gi, 'All Season').replace(/(All Season\s*)+/g, 'All Season ');
    t = stripWords(t, removeList);
    t = stripWords(t, cfg.gender === 'men' ? femaleList : maleList);
    t = t.replace(/加大码|大码|尺码|码数|[SMLX\d]+码/g, '');
    t = t.replace(/\b(plus[\s-]?size|big\s*(and|&)\s*tall|sizes?)\b/gi, '');
    t = t.replace(/\b(XXS|XS|S|M|L|XL|XXL|XXXL|[2-6]XL|[2-6]X)\b/g, '');
    t = t.replace(/\(\s*\)|（\s*）|\[\s*\]/g, '').replace(/(^|\s)[-–\/,，、|+&]+(?=\s|$)/g, '$1');
    return t.replace(/\s{2,}/g, ' ').replace(/^[\s,，、|\/-]+|[\s,，、|\/-]+$/g, '').trim();
  }

  // ---------- page parsing ----------
  function parseNum(m) {
    var n = parseFloat(m[1].replace(/,(?=\d{3}\b)/g, '').replace(',', '.'));
    return isFinite(n) ? Math.round(n * (MULT[String(m[2] || '').toLowerCase()] || 1)) : null;
  }
  // Sales first; platforms that hide sales (Etsy / Amazon / SHEIN) fall back to the review count.
  // Prices like "$13.48 已售 371件" must not be read as the sales count.
  function stripPrices(text) {
    return String(text || '')
      .replace(/(?:US\$|C\$|A\$|S\$|MX\$|R\$|NZ\$|HK\$|Rp|RM|₱|฿|₫|[$£€¥￥₩₹])\s*\d[\d.,]*/gi, ' ')
      .replace(/\d[\d.,]*\s*(?:€|zł|lei|kr|円|元|₫|đ)/gi, ' ');
  }
  function parseMetric(text) {
    text = stripPrices(text);
    var groups = [[SALES_RES, '']];
    if (PLAT.metric !== 'sales') groups.push([REVIEW_RES, '评价 ']);
    for (var g = 0; g < groups.length; g++) {
      for (var i = 0; i < groups[g][0].length; i++) {
        var m = text.match(groups[g][0][i]);
        if (!m) continue;
        var n = parseNum(m);
        if (n != null) return { text: groups[g][1] + m[0].replace(/\s+/g, ' ').trim(), count: n };
      }
    }
    return null;
  }
  function isGoodsPage() { return !!PLAT.goods(location.href); }
  function isStorePage() { return !!PLAT.store(location.href); }
  function isMainSearch() { return PLAT.isSearch() && !isStorePage() && !PLAT.goods(location.href); }
  // Site home page such as temu.com/ or temu.com/us-zh-Hans (locale segment only, no product/store/search).
  function isHomePage() {
    if (PLAT.isSearch() || isStorePage() || PLAT.goods(location.href) || PLAT.store(location.href)) return false;
    return /^\/([a-z]{2}(-[A-Za-z]{2,8}){0,2})?\/?$/.test(location.pathname);
  }
  function homeUrl(id) { var s = siteBy(id); return s.origin + '/' + (s.prefix ? s.prefix : ''); }
  function cleanImage(src) {
    if (!src || src.indexOf('data:') === 0) return null;
    try {
      var u = new URL(src, location.href);
      if (!PLAT.img.test(u.hostname)) return null;
      return PLAT.hi('https://' + u.hostname + u.pathname + u.search);
    } catch (e) { return null; }
  }
  function distinctGoods(el) {
    var ids = {}, n = 0, links = el.querySelectorAll('a[href]');
    for (var i = 0; i < links.length; i++) {
      var g = PLAT.goods(links[i].href);
      if (g && !ids[g]) { ids[g] = 1; if (++n > 1) return n; }
    }
    return n;
  }
  function findCard(a, optional) {
    var el = a, best = null;
    for (var i = 0; i < 9 && el && el !== document.body; i++) {
      if (distinctGoods(el) > 1) break;
      if (el.querySelector && el.querySelector('img')) {
        best = el;
        var metric = parseMetric(el.innerText || '');
        if (metric) return { el: el, metric: metric };
      }
      el = el.parentElement;
    }
    return optional && best ? { el: best, metric: null } : null;
  }
  function pickImage(card) {
    var imgs = card.querySelectorAll('img'), best = null, bestArea = 0;
    for (var i = 0; i < imgs.length; i++) {
      var img = imgs[i];
      var src = cleanImage(img.currentSrc || img.src || img.getAttribute('data-src'));
      if (!src) continue;
      var area = (img.naturalWidth || img.width || 1) * (img.naturalHeight || img.height || 1);
      if (area > bestArea) { bestArea = area; best = { src: src, alt: img.alt || '' }; }
    }
    return best;
  }
  function extract(optional) {
    var anchors = document.querySelectorAll('a[href]'), seen = {}, out = [];
    for (var i = 0; i < anchors.length; i++) {
      var a = anchors[i], id = PLAT.goods(a.href);
      if (!id || seen[id]) continue;
      var found = findCard(a, optional);
      if (!found) continue;
      seen[id] = 1;
      var card = found.el, img = pickImage(card);
      if (!img) continue;
      var head = card.querySelector('h2, h3, [title]');
      var lines = (card.innerText || '').split('\n').filter(function (l) { return l.trim().length > 8; });
      var title = ((img.alt.length > 8 ? img.alt : '') || (head && (head.getAttribute('title') || head.innerText)) || a.getAttribute('title') || a.getAttribute('aria-label') || lines[0] || PNAMES[PKEY]);
      title = String(title).replace(/\s+/g, ' ').trim().slice(0, 200);
      var u = new URL(a.href, location.href);
      out.push({
        goodsId: id, key: PKEY === 'temu' ? id : PKEY + '_' + id, title: title, el: card,
        productUrl: 'https://' + u.hostname + u.pathname, imageUrl: img.src,
        salesText: found.metric ? found.metric.text : '无销量数据', salesCount: found.metric ? found.metric.count : 0, noMetric: !found.metric
      });
    }
    return out;
  }
  var SHEIN_ALL_ITEMS_RE = /^(All Items|View All|Visit Store|Alle Artikel|Tous les articles|Tutti gli articoli|Todos los art[ií]culos|Todos os itens|Alle items|Wszystkie produkty|全部商品|所有商品|すべての商品|전체 상품|كل المنتجات)$/i;
  function sheinStoreBlock() {
    var heads = document.querySelectorAll('h1,h2,h3,h4,div,span,p');
    for (var i = 0; i < heads.length; i++) {
      var el = heads[i];
      if (el.children.length > 2 || !/^(About Store|Über den Shop|À propos de la boutique|Informazioni sul negozio|Acerca de la tienda|Sobre a loja|关于店铺|店铺信息)$/i.test((el.textContent || '').trim())) continue;
      for (var p = el.parentElement, d = 0; p && d < 5; p = p.parentElement, d++) {
        if (p.querySelector('a[href*="store_code="]') || findAllItemsIn(p)) return p;
      }
    }
    return null;
  }
  function findAllItemsIn(root) {
    var els = root.querySelectorAll('a,button,div,span');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (host.contains(el)) continue;
      var t = (el.textContent || '').trim();
      if (t.length > 30 || !SHEIN_ALL_ITEMS_RE.test(t)) continue;
      var r = el.getBoundingClientRect();
      if (r.width < 20 || r.height < 12) continue;
      return el;
    }
    return null;
  }
  function sheinStoreUrl(id) { return location.origin + '/store/home?store_code=' + id; }
  function findSheinStore() {
    var block = sheinStoreBlock();
    if (block) {
      var a = block.querySelector('a[href*="store_code="]');
      var id0 = a && PLAT.store(a.href);
      if (id0) return { storeId: id0, url: a.href };
    }
    // The product's own store is in the page data; recommendation widgets use other keys, so this stays specific.
    var html = document.documentElement.innerHTML;
    var m = html.match(/["']?store_?[cC]ode["']?\s*[:=]\s*["']?(\d{4,})/);
    if (m) return { storeId: m[1], url: sheinStoreUrl(m[1]) };
    var btn = (block && findAllItemsIn(block)) || findAllItemsIn(document.body);
    if (btn) return { storeId: '', url: '', clickEl: btn };
    return null;
  }
  function findStoreLink() {
    var here = PLAT.store(location.href);
    if (here) return { storeId: here, url: location.href };
    if (PKEY === 'shein') { var sh = findSheinStore(); if (sh) return sh; }
    var anchors = document.querySelectorAll('a[href]');
    for (var i = 0; i < anchors.length; i++) {
      var id = PLAT.store(anchors[i].href);
      if (id) return { storeId: id, url: PLAT.storeUrl ? PLAT.storeUrl(id) : anchors[i].href };
    }
    var g = PLAT.goods(location.href);
    if (PLAT.storeFromGoods && g) return PLAT.storeFromGoods(g);
    // Temu's product page often renders the store block as a clickable div with no href; the mall id is in the page data.
    if (PKEY === 'temu') {
      var html = document.documentElement.innerHTML;
      var m = html.match(/["']?mall_?[iI]d["']?\s*[:=]\s*["']?(\d{6,})/) || html.match(/-m-(\d{6,})\.html/);
      if (m) {
        var s = currentSite();
        return { storeId: m[1], url: location.origin + '/' + (s.prefix ? s.prefix + '/' : '') + 'mall.html?mall_id=' + m[1] };
      }
    }
    return null;
  }

  // ---------- network ----------
  function gmRequestOnce(opts) {
    return new Promise(function (resolve, reject) {
      GM_xmlhttpRequest(Object.assign({ timeout: 90000 }, opts, {
        onload: resolve,
        onerror: function () { reject(new Error('网络错误')); },
        ontimeout: function () { reject(new Error('请求超时')); }
      }));
    });
  }
  // A request that dies because the connection dropped waits for the network and is retried, instead of counting as 失败.
  async function gmRequest(opts) {
    for (var attempt = 0; ; attempt++) {
      try { return await gmRequestOnce(opts); }
      catch (e) {
        if (attempt >= 5 || (await probeNet())) throw e;
        await waitOnline();
      }
    }
  }
  // ---------- hand-off to the 灵图卖家辅助工具 Chrome extension ----------
  // The extension injects a 「采集并同步 (Alt+1)」 button into each product card on hover.
  var LT_BTN_RE = /采集并同步|采集\s*[（(]\s*Alt\s*\+\s*1/i;
  function walkAll(root, fn) {
    var stack = [root];
    while (stack.length) {
      var node = stack.pop();
      if (!node) continue;
      if (node.nodeType === 1) { if (fn(node) === false) return; if (node.shadowRoot) stack.push(node.shadowRoot); }
      for (var c = node.lastElementChild; c; c = c.previousElementSibling) stack.push(c);
    }
  }
  function isLtButton(el) {
    if (el === host || host.contains(el)) return false;
    if (el.closest && el.closest('[data-collector-tag]')) return false;
    var t = (el.textContent || '').trim();
    if (t.length > 30 || !LT_BTN_RE.test(t)) return false;
    for (var c = el.firstElementChild; c; c = c.nextElementSibling) if (LT_BTN_RE.test(c.textContent || '')) return false;
    return true;
  }
  function overlaps(a, b) { return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top; }
  function findLtButton(card) {
    var hit = null;
    walkAll(card, function (el) { if (isLtButton(el)) { hit = el; return false; } });
    if (hit) return hit;
    var rect = card.getBoundingClientRect();
    walkAll(document.documentElement, function (el) {
      if (!isLtButton(el)) return;
      var r = el.getBoundingClientRect();
      if (r.width && overlaps(r, rect)) { hit = el; return false; }
    });
    return hit;
  }
  // Tampermonkey's sandbox can hand the page a proxied window, which makes UIEvent constructors throw.
  // Try the page's own constructors, then the sandbox ones, then a plain Event, so dispatching never fails.
  function makeEvent(kind, type, opts, el) {
    var wins = [];
    try { if (typeof unsafeWindow !== 'undefined') wins.push(unsafeWindow); } catch (e) {}
    try { if (el && el.ownerDocument && el.ownerDocument.defaultView) wins.push(el.ownerDocument.defaultView); } catch (e) {}
    wins.push(null);
    for (var i = 0; i < wins.length; i++) {
      try {
        var C = wins[i] ? wins[i][kind] : (typeof self !== 'undefined' ? self[kind] : null);
        if (typeof C === 'function') return new C(type, opts);
      } catch (e) {}
    }
    try { return new Event(type, { bubbles: true, cancelable: true, composed: true }); } catch (e) { return null; }
  }
  function dispatch(el, ev) { try { if (el && ev) el.dispatchEvent(ev); } catch (e) {} }
  function fire(el, types, x, y) {
    types.forEach(function (type) {
      var opts = { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y };
      var kind = /^pointer/.test(type) ? 'PointerEvent' : 'MouseEvent';
      var ev = makeEvent(kind, type, opts, el);
      if (!ev && kind === 'PointerEvent') ev = makeEvent('MouseEvent', type.replace(/^pointer/, 'mouse'), opts, el);
      dispatch(el, ev);
    });
    if (types.indexOf('click') >= 0 && typeof el.click === 'function') { try { el.click(); } catch (e) {} }
  }
  // Script-dispatched events carry isTrusted=false, and Temu ignores them on「再试一次」. React apps keep the real
  // handler on the DOM node (__reactProps$xxx), so call it directly with an event object that looks trusted.
  function reactHandler(el, name) {
    for (var node = el, depth = 0; node && depth < 6; node = node.parentElement, depth++) {
      var raw = node;
      try { if (node.wrappedJSObject) raw = node.wrappedJSObject; } catch (e) {}
      var keys = [];
      try { keys = Object.keys(raw); } catch (e) {}
      for (var i = 0; i < keys.length; i++) {
        if (!/^__react(Props|EventHandlers)\$/.test(keys[i])) continue;
        var props = raw[keys[i]];
        if (props && typeof props[name] === 'function') return { fn: props[name], node: node };
      }
    }
    return null;
  }
  function callReact(el, x, y) {
    var h = reactHandler(el, 'onClick') || reactHandler(el, 'onMouseUp') || reactHandler(el, 'onPointerUp');
    if (!h) return false;
    var noop = function () {};
    var fake = {
      type: 'click', isTrusted: true, target: el, currentTarget: h.node, button: 0, buttons: 0, detail: 1,
      clientX: x, clientY: y, pageX: x + scrollX, pageY: y + scrollY, screenX: x + (screenX || 0), screenY: y + (screenY || 0) + 80,
      altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, defaultPrevented: false,
      preventDefault: noop, stopPropagation: noop, persist: noop, isDefaultPrevented: function () { return false; }, isPropagationStopped: function () { return false; },
      timeStamp: performance.now()
    };
    fake.nativeEvent = fake;
    try { h.fn(fake); return true; } catch (e) { return false; }
  }
  // Move the pointer in small jittered steps toward the target, rest on it, then press and release with a human hold time.
  async function humanClick(el) {
    try { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {}
    await sleep(700 + Math.random() * 600);
    var r = el.getBoundingClientRect();
    var x = r.left + r.width * (0.35 + Math.random() * 0.3), y = r.top + r.height * (0.35 + Math.random() * 0.3);
    var sx = x + (Math.random() - 0.5) * 400, sy = y + 120 + Math.random() * 160, steps = 8 + Math.floor(Math.random() * 8);
    for (var i = 1; i <= steps; i++) {
      var t = i / steps, e = t * t * (3 - 2 * t);
      var px = sx + (x - sx) * e + (Math.random() - 0.5) * 3, py = sy + (y - sy) * e + (Math.random() - 0.5) * 3;
      var under = document.elementFromPoint(px, py);
      if (under && !host.contains(under)) fire(under, ['pointermove', 'mousemove'], px, py);
      await sleep(12 + Math.random() * 28);
    }
    var target = document.elementFromPoint(x, y);
    if (!target || host.contains(target) || !(el.contains(target) || target.contains(el))) target = el;
    fire(target, ['pointerover', 'pointerenter', 'mouseover', 'mouseenter'], x, y);
    await sleep(150 + Math.random() * 350);
    fire(target, ['pointerdown', 'mousedown'], x, y);
    await sleep(70 + Math.random() * 110);
    fire(target, ['pointerup', 'mouseup'], x, y);
    var viaReact = callReact(target, x, y) || (target !== el && callReact(el, x, y));
    if (!viaReact) fire(target, ['click'], x, y);
    return viaReact;
  }
  function hover(el) {
    var r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 3;
    var targets = [el].concat(Array.prototype.slice.call(el.querySelectorAll('img')).slice(0, 2));
    targets.forEach(function (t) { fire(t, ['pointerover', 'pointerenter', 'mouseover', 'mouseenter', 'pointermove', 'mousemove'], x, y); });
  }
  function pressAlt1(target) {
    ['keydown', 'keyup'].forEach(function (type) {
      [target, document.body, document].forEach(function (t) {
        if (t) dispatch(t, makeEvent('KeyboardEvent', type, { key: '1', code: 'Digit1', keyCode: 49, which: 49, altKey: true, bubbles: true, cancelable: true, composed: true }, target));
      });
    });
  }
  function liveCard(item) {
    if (item.el && item.el.isConnected) return item.el;
    var anchors = document.querySelectorAll('a[href]');
    for (var i = 0; i < anchors.length; i++) {
      if (PLAT.goods(anchors[i].href) !== item.goodsId) continue;
      var f = findCard(anchors[i], true);
      if (f) return (item.el = f.el);
    }
    return null;
  }
  function markCard(el, kind, text) {
    if (!el) return;
    var color = { ok: '#1f9d55', bad: '#d93a2b', warn: '#d98a00' }[kind];
    el.style.outline = '3px solid ' + color;
    el.style.outlineOffset = '-3px';
    if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
    var tag = el.querySelector(':scope > [data-collector-tag]');
    if (!tag) {
      tag = document.createElement('div');
      tag.setAttribute('data-collector-tag', '');
      el.appendChild(tag);
    }
    tag.setAttribute('style', 'position:absolute;left:4px;bottom:4px;right:4px;z-index:5;padding:3px 6px;border-radius:4px;font:12px/1.4 system-ui,"Microsoft YaHei",sans-serif;color:#fff;pointer-events:none;background:' + color);
    tag.textContent = text;
  }
  // 灵图 relabels its button to 「再次采集并同步」 once a product was synced, even from another browser.
  var ALREADY_RE = /再次采集/;
  function humanGap() { return sleep(cfg.clickGap * 1000 * (0.7 + Math.random() * 0.9)); }
  async function maybeRest() {
    if (!cfg.restEvery || !cfg.restMin) return;
    var n = (GM_getValue('sinceRest', 0) || 0) + 1;
    var limit = GM_getValue('restLimit', 0) || cfg.restEvery;
    if (n < limit) { GM_setValue('sinceRest', n); return; }
    GM_setValue('sinceRest', 0);
    GM_setValue('restLimit', Math.max(3, Math.round(cfg.restEvery * (0.8 + Math.random() * 0.4))));
    var ms = cfg.restMin * 60000 * (0.7 + Math.random() * 0.6);
    resting = true; render();
    log('已连续采集 ' + n + ' 张，休息 ' + (Math.round(ms / 6000) / 10) + ' 分钟（模拟人工，降低风控）');
    var end = Date.now() + ms;
    while (running && Date.now() < end) { await sleep(2000); lastProgress = Date.now(); }
    resting = false; render();
  }
  var handoffLock = Promise.resolve();
  function handoff(item) {
    var run = handoffLock.then(async function () {
      var card = liveCard(item);
      if (!card) return { ok: false, note: '卡片已不在页面上' };
      var hostNote = '';
      if (cfg.handoff === 'host' || cfg.handoff === 'both') {
        var payload = {
          site: siteLabel(item.ctx.country), sourceUrl: item.productUrl,
          title: item.title, imageUrl: item.imageUrl, device: cfg.deviceName
        };
        var hr;
        try {
          hr = await gmRequest({
            method: 'POST', url: HOST_URL + '/api/ingest',
            headers: { 'content-type': 'application/json', 'x-pod-key': HOST_KEY },
            data: JSON.stringify(payload)
          });
        } catch (e) { return { ok: false, note: '连不上主机 ' + HOST_URL + '，请确认主机已开机且在同一网络' }; }
        if (hr.status !== 200) {
          var msg = '';
          try { msg = JSON.parse(hr.responseText).error || ''; } catch (e2) {}
          return { ok: false, note: '主机拒绝 ' + hr.status + ' ' + msg };
        }
        if (cfg.handoff === 'host') {
          markCard(card, 'ok', '已发送到主机');
          await humanGap();
          await maybeRest();
          return { ok: true, note: '已发送到主机' };
        }
        hostNote = '已发送到主机，';
      }
      if (cfg.handoff === 'mark') { markCard(card, 'ok', '审核通过，鼠标移上去按 Alt+1'); return { ok: true, note: '已标记，待手动 Alt+1' }; }
      card.scrollIntoView({ block: 'center', behavior: 'instant' });
      await sleep(350 + Math.random() * 500);
      var btn = null, tries = cfg.handoff === 'click' ? 8 : 3;
      for (var t = 0; t < tries && !btn; t++) { hover(card); await sleep(250 + Math.random() * 200); btn = findLtButton(card); }
      if (btn && ALREADY_RE.test(btn.textContent || '')) {
        markCard(card, 'warn', '灵图显示已同步过，不重复采');
        return { ok: false, already: true, note: '灵图按钮显示「再次采集」，已同步过' };
      }
      var note;
      if (cfg.handoff === 'click' && btn) {
        var r = btn.getBoundingClientRect();
        fire(btn, ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'], r.left + r.width / 2, r.top + r.height / 2);
        markCard(card, 'ok', '已交给灵图采集并同步');
        note = '已点击灵图「采集并同步」';
      } else {
        hover(card);
        pressAlt1(card);
        if (cfg.handoff === 'click') { markCard(card, 'warn', '没找到灵图按钮，已试 Alt+1，请确认'); note = '没找到灵图按钮，已发送 Alt+1，请到灵图核对'; }
        else { markCard(card, 'ok', '已按 Alt+1 采集并同步'); note = '已发送 Alt+1 采集并同步'; }
      }
      await humanGap();
      await maybeRest();
      return { ok: true, note: hostNote + note };
    });
    handoffLock = run.catch(function () {});
    return run;
  }

  // Gemini's OpenAI-compatible endpoint only accepts inline (base64) images, so product image URLs are fetched first.
  async function toDataUrl(url) {
    var r = await gmRequest({ method: 'GET', url: url, responseType: 'blob' });
    if (r.status >= 400) throw new Error('图片 HTTP ' + r.status);
    return await new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onload = function () { resolve(fr.result); };
      fr.onerror = function () { reject(new Error('图片读取失败')); };
      fr.readAsDataURL(r.response);
    });
  }
  function geminiUrl() {
    var base = String(cfg.gemBase || '').trim().replace(/\/+$/, '');
    if (!base) return GEMINI_URL;
    return /\/chat\/completions$/.test(base) ? base : base + '/chat/completions';
  }
  async function askAi(content) {
    if (!cfg.useAi) throw new Error('Gemini 功能已关闭，要用请在「AI/去重」里勾选「启用 Gemini」');
    if (!cfg.gemKey) throw new Error('请先在「AI/去重」里填写 Gemini API Key');
    if (Array.isArray(content)) {
      content = await Promise.all(content.map(async function (part) {
        if (part.type !== 'image_url' || /^data:/.test(part.image_url.url)) return part;
        return { type: 'image_url', image_url: { url: await toDataUrl(part.image_url.url) } };
      }));
    }
    var body = JSON.stringify({ model: cfg.gemModel, temperature: 0.1, reasoning_effort: 'low', messages: [{ role: 'user', content: content }] });
    for (var attempt = 0; ; attempt++) {
      var r = await gmRequest({
        method: 'POST', url: geminiUrl(),
        headers: { 'content-type': 'application/json', authorization: 'Bearer ' + cfg.gemKey },
        data: body
      });
      var json = null;
      try { json = JSON.parse(r.responseText); } catch (e) {}
      if ((r.status === 429 || r.status >= 500) && attempt < 3) { await sleep(5000 * (attempt + 1)); continue; }
      var err = json && (json.error || (Array.isArray(json) && json[0] && json[0].error));
      if (r.status >= 400 || !json || !json.choices) {
        var emsg = (err && err.message) || ('HTTP ' + r.status);
        if (/location is not supported/i.test(emsg)) emsg += '（当前出口地区不支持 Gemini：香港和中国大陆节点都不行，请把代理节点换成美国 / 日本 / 新加坡并设为「全局」；或在「AI/去重」里填写「Gemini 接口地址」）';
        throw new Error('Gemini 接口出错：' + emsg);
      }
      var text = (json.choices[0] && json.choices[0].message && json.choices[0].message.content) || '';
      var m = text.match(/\{[\s\S]*\}/);
      if (!m) throw new Error('Gemini 没有返回 JSON');
      return JSON.parse(m[0]);
    }
  }

  function download(url, name) {
    return new Promise(function (resolve, reject) {
      GM_download({ url: url, name: name, saveAs: false, onload: resolve, onerror: function (e) { reject(new Error('下载失败：' + (e && e.error || ''))); }, ontimeout: function () { reject(new Error('下载超时')); } });
    });
  }
  function downloadText(text, name) {
    var url = URL.createObjectURL(new Blob(['\ufeff' + text], { type: 'text/plain;charset=utf-8' }));
    return download(url, name).finally(function () { URL.revokeObjectURL(url); });
  }
  function extOf(url, fallback) { return (url.split('?')[0].match(/\.(png|jpe?g|webp|psd)$/i) || [0, fallback])[1]; }

  // ---------- checks ----------
  // Share of near-black pixels in the torso area. Low = not a black shirt, or the print covers most of it.
  // Also returns a 64-bit difference hash of the print area, so the same design from another seller is caught as a duplicate.
  async function imageInfo(url) {
    var r = await gmRequest({ method: 'GET', url: url, responseType: 'blob' });
    if (r.status >= 400) throw new Error('图片 HTTP ' + r.status);
    var bmp = await createImageBitmap(r.response);
    var W = 160, H = 160, cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    var g = cv.getContext('2d', { willReadFrequently: true });
    g.drawImage(bmp, 0, 0, W, H);
    var x0 = Math.round(W * 0.22), y0 = Math.round(H * 0.28), w = Math.round(W * 0.56), h = Math.round(H * 0.54);
    var shirt = shirtStats(g.getImageData(0, 0, W, H).data, W, H);
    var dark, light, gray, printRatio;
    if (shirt) {
      dark = shirt.dark; light = shirt.light; gray = shirt.gray; printRatio = shirt.print;
    } else {
      // Couldn't find the shirt body: fall back to the fixed chest box.
      var d = g.getImageData(x0, y0, w, h).data;
      var nd = 0, nl = 0, ng = 0, n = 0;
      for (var i = 0; i < d.length; i += 4) {
        var mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]);
        n++;
        if (mx < 75 && mx - mn < 45) nd++;
        else if (mn > 185 && mx - mn < 40) nl++;
        if (mx < 135 && mx - mn < 45) ng++;
      }
      gray = ng / n;
      var edges = 0, colored = 0, cells = 0;
      var lum = function (o) { return d[o] * 0.299 + d[o + 1] * 0.587 + d[o + 2] * 0.114; };
      for (var yy = 0; yy < h - 1; yy++) {
        for (var xx = 0; xx < w - 1; xx++) {
          var o = (yy * w + xx) * 4, l0 = lum(o);
          cells++;
          if (Math.abs(l0 - lum(o + 4)) > 38 || Math.abs(l0 - lum(o + w * 4)) > 38) edges++;
          if (Math.max(d[o], d[o + 1], d[o + 2]) - Math.min(d[o], d[o + 1], d[o + 2]) > 60) colored++;
        }
      }
      dark = nd / n; light = nl / n; printRatio = Math.max(edges / cells, colored / cells);
    }
    var sc = document.createElement('canvas');
    sc.width = 9; sc.height = 8;
    var sg = sc.getContext('2d', { willReadFrequently: true });
    sg.drawImage(cv, x0, y0, w, h, 0, 0, 9, 8);
    var p = sg.getImageData(0, 0, 9, 8).data, bits = '', hex = '';
    function lumAt(x, y) { var o = (y * 9 + x) * 4; return p[o] * 0.299 + p[o + 1] * 0.587 + p[o + 2] * 0.114; }
    for (var y = 0; y < 8; y++) for (var x = 0; x < 8; x++) bits += lumAt(x, y) > lumAt(x + 1, y) ? '1' : '0';
    for (var b = 0; b < 64; b += 4) hex += parseInt(bits.substr(b, 4), 2).toString(16);
    var stairs = stackedShirts(g.getImageData(0, 0, W, H).data, W, H);
    return {
      dark: dark, light: light, gray: gray, hash: hex, print: printRatio, shirt: !!shirt,
      sleeve: shirt ? shirt.sleeve : 0, multiColor: shirt ? shirt.multiColor : 0, stairs: stairs
    };
  }
  // Finds the top garment by its main color (sampled from the chest sides, where prints rarely sit),
  // walks down row by row until the color stops (pants / skirt / bag start), and measures
  // dark/light share and print only inside that shirt body. Pants, bags, arms and background are ignored.
  function shirtStats(px, W, H) {
    function L(o) { return px[o] * 0.299 + px[o + 1] * 0.587 + px[o + 2] * 0.114; }
    var bins = {}, bestK = null, best = 0;
    for (var y = Math.round(H * 0.28); y < H * 0.5; y += 2) {
      for (var x = Math.round(W * 0.26); x < W * 0.74; x += 2) {
        if (x > W * 0.4 && x < W * 0.6) continue;
        var o = (y * W + x) * 4, k = (px[o] >> 5) + ',' + (px[o + 1] >> 5) + ',' + (px[o + 2] >> 5);
        var b = bins[k] || (bins[k] = { n: 0, r: 0, g: 0, b: 0 });
        b.n++; b.r += px[o]; b.g += px[o + 1]; b.b += px[o + 2];
        if (b.n > best) { best = b.n; bestK = k; }
      }
    }
    if (!bestK) return null;
    var B = bins[bestK], br = B.r / B.n, bg = B.g / B.n, bb = B.b / B.n, bl = br * 0.299 + bg * 0.587 + bb * 0.114;
    function isBody(o) {
      var dr = px[o] - br, dg = px[o + 1] - bg, db = px[o + 2] - bb;
      if (dr * dr + dg * dg + db * db < 3600) return true;
      var dl = L(o) - bl;
      // Same hue, just lighter/darker = fabric shading or folds, still the shirt.
      return Math.abs(dl) < 90 && Math.max(Math.abs(dr - dl), Math.abs(dg - dl), Math.abs(db - dl)) < 30;
    }
    var xa = Math.round(W * 0.08), xb = Math.round(W * 0.92), rows = [];
    for (y = 0; y < H; y++) {
      var lo = -1, hi = -1, cnt = 0;
      for (x = xa; x < xb; x++) if (isBody((y * W + x) * 4)) { cnt++; if (lo < 0) lo = x; hi = x; }
      rows.push(hi - lo >= W * 0.25 && cnt >= W * 0.08 ? { lo: lo, hi: hi } : null);
    }
    var seed = -1;
    for (var s = 0; s < 20 && seed < 0; s++) {
      var a = Math.round(H * 0.4) + (s % 2 ? -1 : 1) * Math.ceil(s / 2);
      if (rows[a]) seed = a;
    }
    if (seed < 0) return null;
    function extend(from, step, limit) {
      var last = from, gap = 0;
      for (var yy = from + step; yy >= 0 && yy < H && (step > 0 ? yy <= limit : yy >= limit); yy += step) {
        if (rows[yy]) { last = yy; gap = 0; } else if (++gap > 5) break;
      }
      return last;
    }
    var top = extend(seed, -1, Math.round(H * 0.08)), bot = extend(seed, 1, Math.round(H * 0.8));
    if (bot - top < H * 0.15) return null;
    // The gaps between stacked/fanned multipack shirts are background, not a print.
    var bgInfo = bgMask(px, W, H), bgm = bgInfo.m;
    var bm = new Uint8Array(W * H);
    for (var q = 0; q < W * H; q++) bm[q] = isBody(q * 4) ? 1 : 0;
    // A real print sits inside the shirt: shirt color on all four sides. A second shirt next to it
    // (black + gray 2-pack, red/black/white 3-pack) is open on one side, so it is not a print.
    function enclosedR(x1, y1, RX, RY) {
      var k, okL = false, okR = false, okU = false, okD = false;
      for (k = 1; k <= RX && !okL; k++) { if (x1 - k < 0 || bgm[y1 * W + x1 - k]) break; okL = !!bm[y1 * W + x1 - k]; }
      for (k = 1; k <= RX && !okR; k++) { if (x1 + k >= W || bgm[y1 * W + x1 + k]) break; okR = !!bm[y1 * W + x1 + k]; }
      if (!okL || !okR) return false;
      for (k = 1; k <= RY && !okU; k++) { if (y1 - k < 0 || bgm[(y1 - k) * W + x1]) break; okU = !!bm[(y1 - k) * W + x1]; }
      for (k = 1; k <= RY && !okD; k++) { if (y1 + k >= H || bgm[(y1 + k) * W + x1]) break; okD = !!bm[(y1 + k) * W + x1]; }
      return okU && okD;
    }
    var RX0 = Math.round(W * 0.2), RY0 = Math.round(H * 0.18);
    function enclosed(x1, y1) { return enclosedR(x1, y1, RX0, RY0); }
    // Torso columns = median body width of the lower shirt rows (below the armpits, no sleeves there).
    var los = [], his = [];
    for (y = Math.round(top + (bot - top) * 0.6); y <= bot; y++) if (rows[y]) { los.push(rows[y].lo); his.push(rows[y].hi); }
    los.sort(function (m, n) { return m - n; }); his.sort(function (m, n) { return m - n; });
    var tlo = los.length ? los[los.length >> 1] : 0, thi = his.length ? his[his.length >> 1] : W - 1;
    if (thi - tlo < W * 0.2) { tlo = 0; thi = W - 1; }
    var tm = Math.round((thi - tlo) * 0.06), sleeveTo = Math.round(top + (bot - top) * 0.45);
    function skin(o) { var r0 = px[o], g0 = px[o + 1], b0 = px[o + 2]; return r0 > 95 && r0 > g0 && g0 > b0 && r0 - b0 > 25 && r0 - b0 < 140; }
    var tot = 0, nd = 0, nl = 0, ng = 0, off = 0, edges = 0, sTot = 0, sPrint = 0, fg = 0, other = 0;
    for (y = top; y <= bot; y++) {
      var r = rows[y]; if (!r) continue;
      var span = r.hi - r.lo, il = Math.max(r.lo + Math.round(span * 0.12), Math.round(W * 0.18), tlo + tm), ir = Math.min(r.hi - Math.round(span * 0.12), Math.round(W * 0.82), thi - tm);
      for (x = Math.round(W * 0.04); x < W * 0.96; x++) {
        var pi = y * W + x;
        if (bgm[pi]) continue;
        var o2 = pi * 4, mx = Math.max(px[o2], px[o2 + 1], px[o2 + 2]), mn = Math.min(px[o2], px[o2 + 1], px[o2 + 2]);
        var body = bm[pi], l0 = L(o2);
        var eR = x + 1 < W && !bgm[pi + 1] && Math.abs(l0 - L(o2 + 4)) > 38;
        var eD = y < bot && !bgm[pi + W] && Math.abs(l0 - L(o2 + W * 4)) > 38;
        fg++;
        // A second garment: flat fabric that is not the main shirt color, not skin, and not surrounded by the shirt.
        if (!body && !eR && !eD && !skin(o2) && !enclosedR(x, y, Math.round(W * 0.45), Math.round(H * 0.4))) other++;
        if (x >= il && x < ir) {
          tot++;
          if (mx < 75 && mx - mn < 45) nd++; else if (mn > 185 && mx - mn < 40) nl++;
          if (mx < 135 && mx - mn < 45) ng++;
          if (!body && enclosed(x, y)) off++;
          if ((eR || eD) && enclosed(x, y)) edges++;
        } else if (y <= sleeveTo && x >= r.lo && x <= r.hi && (x < tlo || x > thi)) {
          // Sleeve area: outside the torso columns, upper part of the shirt.
          sTot++;
          if ((!body || eR || eD) && enclosedR(x, y, Math.round(W * 0.1), Math.round(H * 0.08))) sPrint++;
        }
      }
    }
    if (tot < 300) return null;
    return {
      dark: nd / tot, light: nl / tot, gray: ng / tot, print: Math.max(edges / tot, off / tot),
      sleeve: sTot >= 80 ? sPrint / sTot : 0,
      multiColor: bgInfo.share >= 0.15 && fg > 0 ? other / fg : 0
    };
  }
  // Studio background = pixels like the image corners that connect to the border.
  function bgMask(px, W, H) {
    var bgm = new Uint8Array(W * H), cr = 0, cg = 0, cb = 0, cs = [[1, 1], [W - 2, 1], [1, H - 2], [W - 2, H - 2]];
    cs.forEach(function (c) { var o = (c[1] * W + c[0]) * 4; cr += px[o]; cg += px[o + 1]; cb += px[o + 2]; });
    cr /= 4; cg /= 4; cb /= 4;
    function bgLike(i) { var o = i * 4, a = px[o] - cr, b2 = px[o + 1] - cg, c2 = px[o + 2] - cb; return a * a + b2 * b2 + c2 * c2 < 1600; }
    var stack = [], n = 0, x, y;
    for (x = 0; x < W; x++) { stack.push(x, (H - 1) * W + x); }
    for (y = 0; y < H; y++) { stack.push(y * W, y * W + W - 1); }
    while (stack.length) {
      var i0 = stack.pop();
      if (bgm[i0] || !bgLike(i0)) continue;
      bgm[i0] = 1; n++;
      var cx = i0 % W, cy = (i0 - cx) / W;
      if (cx > 0) stack.push(i0 - 1); if (cx < W - 1) stack.push(i0 + 1);
      if (cy > 0) stack.push(i0 - W); if (cy < H - 1) stack.push(i0 + W);
    }
    return { m: bgm, share: n / (W * H) };
  }
  // Stacked / fanned multipacks: the top outline of the clothing is a staircase of 3+ shoulder
  // plateaus each lower (or higher) than the last. A single tee is shoulder-neck-shoulder, never a staircase.
  function stackedShirts(px, W, H) {
    var bg = bgMask(px, W, H);
    if (bg.share < 0.15) return 0;
    var raw = [], x, y;
    for (x = 0; x < W; x++) { var t = -1; for (y = 0; y < H; y++) if (!bg.m[y * W + x]) { t = y; break; } raw.push(t); }
    var topY = raw.map(function (v, i) {
      var a = raw.slice(Math.max(0, i - 2), i + 3).filter(function (z) { return z >= 0; }).sort(function (m, n) { return m - n; });
      return a.length ? a[a.length >> 1] : -1;
    });
    var plats = [], st = 0;
    for (x = 1; x <= W; x++) {
      if (x < W && topY[x] >= 0 && topY[st] >= 0 && Math.abs(topY[x] - topY[st]) <= H * 0.025) continue;
      if (topY[st] >= 0 && x - st >= W * 0.06) {
        var lv = 0; for (var k = st; k < x; k++) lv += topY[k];
        lv /= (x - st);
        var last = plats[plats.length - 1];
        if (last && Math.abs(last - lv) < H * 0.03) plats[plats.length - 1] = (last + lv) / 2; else plats.push(lv);
      }
      st = x;
    }
    var best = 1, run = 1, dir = 0;
    for (var i = 1; i < plats.length; i++) {
      var d = plats[i] - plats[i - 1], sd = Math.abs(d) >= H * 0.05 ? (d > 0 ? 1 : -1) : 0;
      if (sd && sd === dir) run++; else run = sd ? 2 : 1;
      dir = sd; if (run > best) best = run;
    }
    return best;
  }
  var POP = [0, 1, 1, 2, 1, 2, 2, 3, 1, 2, 2, 3, 2, 3, 3, 4];
  function bitsOf(h) { var c = 0; for (var i = 0; i < h.length; i++) c += POP[parseInt(h[i], 16)]; return c; }
  function hamming(a, b) { var c = 0; for (var i = 0; i < 16; i++) c += POP[parseInt(a[i], 16) ^ parseInt(b[i], 16)]; return c; }
  function similarSynced(hash) {
    // Near-blank prints carry almost no signal and would all look alike, so don't judge those by image.
    if (!hash || hash.length !== 16) return null;
    var c = bitsOf(hash);
    if (c < 8 || c > 56) return null;
    hashes = GM_getValue('hashes', []);
    for (var i = 0; i < hashes.length; i++) if (hamming(hash, hashes[i].h) <= 5) return hashes[i];
    return null;
  }
  // Printed faces: front, back, left sleeve, right sleeve each count as one. None ticked = no limit.
  function facesAny() { return !cfg.printOne && !cfg.printTwo && !cfg.printMulti; }
  function facesAllowed(n) { return facesAny() || (n <= 1 ? !!cfg.printOne : n === 2 ? !!cfg.printTwo : !!cfg.printMulti); }
  function facesMultiOk() { return facesAny() || cfg.printTwo || cfg.printMulti; }
  function facesWanted() {
    var w = [];
    if (cfg.printOne) w.push('单印花');
    if (cfg.printTwo) w.push('两个印花');
    if (cfg.printMulti) w.push('多印花');
    return '只要' + (w.join(' / ') || '不限');
  }
  var DOUBLE_RE = /双面|两面|[2二两]\s*面|正反|前后|背面印花|背印|后背印|double.?sided|two.?sided|dual.?sided|[2two]+.?sides?\b|front\s*(?:and|&|\+|\/|-)?\s*back|back\s*(?:and|&|\+|\/|-)?\s*front|back.?print(?:ed|ing)?|print(?:ed)?\s+on\s+(?:the\s+)?back|both.?sides?|reversible|double.?print(?:ed)?/gi;
  function shirtColorBad(r, ctx) {
    var sc = String(r.shirtColor || '');
    if (!sc) return !!(r.notColor || r.notBlack);
    var white = colorOf(ctx) === 'white';
    if (white) return !/白|white|米|奶/i.test(sc);
    if (cfg.category === 'washed') return !/黑|灰|black|gr[ae]y|炭/i.test(sc);
    return !/黑|black/i.test(sc);
  }
  async function aiCheck(item) {
    var c = cat();
    var aiTitle = String(item.title || '').replace(DOUBLE_RE, ' ').replace(/\by2k\b/gi, 'Y2K复古风').replace(/\s{2,}/g, ' ').trim();
    var prompt = '你是跨境电商服装上架审核员，要判断能否采集这件' + c.ai + '的印花图案。商品标题：' + aiTitle +
      '\n标题只用来判断违规/IP/品类；印花面数（单面还是双面）只能看图片，标题里写的双面、两面、正反面、前后印花、front and back 等字样一律无效，图里没拍到第二面就是单面。' + '\n请根据标题' + (cfg.aiVision ? '和图片' : '') + '判断。注意：图片可能是模特穿搭图，带裤子、包、帽子、鞋等配饰，只看上身那件衣服本身，裤子和配饰的颜色、图案一律忽略。' +
      '\nY2K 只是千禧年复古风格的名字，和双面无关；图案里印的 Y2K、数字 2、2 SIDED 之类文字也不代表双面，一律按图里实际拍到几面来判断。' +
      '\n双面判断只看图片，完全不要看标题。这件衣服有 4 个可以印花的面：正面、背面、左袖（含袖口）、右袖（含袖口）。请逐个判断每个面在图里是否「实际看得到印花」：看不到的面（没拍到）一律算 false，不要根据标题或常识推断。' +
      '\n只要有 2 个或以上的面有印花就算双面，合格组合是：正面 + 背面、正面 + 袖口、背面 + 袖口、左袖 + 右袖。只拍到一面有印花（例如只拍背面大印花、衣架挂拍只看到一面、平铺只看到一面）就不是双面。常见的真双面排版是「大图拍背面大印花 + 角落小圆圈/小方框拍同一件衣服的正面胸口小 logo」，或「两个模特一正一背穿同一款」，这是同一件衣服的两个面，multiple=false，不要当成多件衣服；只有不同款式/不同颜色的多件衣服才算 multiple。' +
      '\n颜色判断：先看衣领、肩膀、两只袖子、下摆这些没有印花的布料，再决定颜色；' +
      '只看这件衣服大面积布料的颜色（肩膀、袖子、下摆、没有印花的地方），忽略背景、墙面、皮肤、纹身、裤子、印花图案本身的颜色，也忽略角落小图；大面积白色印花的黑衣服仍是黑色，大面积彩色印花的白衣服仍是白色。' +
      '\n品类区分：' + CATS.washed.look + '；' + CATS.cotton.look + '。' + (c.tee ? '' : '本次要的品类是 ' + c.look + '。') +
      '\n只返回 JSON：{"violation":是否涉及毒品/大麻/色情/暴力/仇恨等违规内容,"ipRisk":是否是迪士尼/三丽鸥/动漫/游戏/影视等知名 IP 或品牌,"frontPrint":图里是否看得到正面有印花（胸口小 logo 也算）,"backPrint":图里是否看得到背面有印花,"leftSleevePrint":图里是否看得到左袖/左袖口有印花,"rightSleevePrint":图里是否看得到右袖/右袖口有印花,"faceEvidence":用一句话说明每个有印花的面在图里哪里看到（例如「大图是背面印花，右下角圆圈小图是正面胸口小 logo」）,"fullPrint":是否满身印花或图案特别满（含满身波点、豹纹、星星等小碎花纹）,"multiple":主图里是否出现 2 件或以上衣服（多件装、叠放、多个模特穿不同衣服）,"plain":是否纯色素面没有任何印花图案,"shirtColor":衣服布料主体颜色，只能填 "黑色"、"白色"、"灰色"、"其他" 之一（米白/奶白算白色，深炭灰算灰色）,"washed":是否是水洗/做旧/酸洗面料（炭灰褪色、斑驳雪花纹理）,"wrongType":这件衣服是否不是' + c.ai + ',"reason":"一句话中文原因"}，布尔值用 true/false。';
    var content = cfg.aiVision
      ? [{ type: 'text', text: prompt }, { type: 'image_url', image_url: { url: item.imageUrl } }]
      : prompt;
    var r = await askAi(content);
    var bad = r.violation ? '违规内容' : r.ipRisk ? 'IP/品牌侵权风险' : null;
    if (!bad && r.wrongType) bad = '品类不对，不是' + c.name;
    if (!bad && cfg.category === 'cotton' && r.washed && cfg.aiVision) bad = '是水洗T，不是纯棉T';
    if (!bad && cfg.category === 'washed' && r.washed === false && cfg.aiVision && !WASH_RE.test(item.title)) bad = '不是水洗T（面料颜色均匀，像纯棉T）';
    // Faces are counted from per-face booleans the model reports; any two printed faces (front/back/either sleeve) = double-sided.
    var faceKeys = ['frontPrint', 'backPrint', 'leftSleevePrint', 'rightSleevePrint'];
    var perFace = faceKeys.some(function (k) { return typeof r[k] === 'boolean'; });
    var sleeveOk = c.tee || !!r.leftSleevePrint || !!r.rightSleevePrint;
    var faces = perFace
      ? (r.frontPrint ? 1 : 0) + (r.backPrint ? 1 : 0) + (sleeveOk && r.leftSleevePrint ? 1 : 0) + (sleeveOk && r.rightSleevePrint ? 1 : 0)
      : Number(r.printFaces);
    if (!isFinite(faces)) faces = r.plain ? 0 : 1;
    if (!r.plain && faces < 1) faces = 1;
    faces = Math.max(0, Math.min(4, Math.round(faces)));
    r.sleevePrint = !!(r.leftSleevePrint || r.rightSleevePrint || r.sleevePrint);
    // Double-sided must be backed by what the model saw in the image, never by the title.
    var ev = String(r.faceEvidence || '');
    if (faces >= 2 && (!ev.trim() || /标题|title|写着|写了|描述|文字说明|推断|可能|应该/i.test(ev))) faces = 1;
    var dbl = cfg.aiVision && faces >= 2;
    if (!cfg.aiVision) faces = Math.min(faces, 1);
    if (dbl && faces < 2) faces = 2;
    r.doubleSided = dbl;
    var multi = r.multiple && !dbl;
    var colorBad = shirtColorBad(r, item.ctx);
    if (!bad && cfg.aiVision) bad = (cfg.noPlain && c.tee && r.plain) ? '纯色无图案' : multi ? '多件衣服的主图' : (faces >= 1 && !facesAllowed(faces)) ? '印花面数不符（' + faces + ' 个印花，' + facesWanted() + '）' : r.fullPrint ? '印花太满' : (cfg.blackOnly && colorBad) ? '不是' + colorName(item.ctx) + (r.shirtColor ? '（识别为' + r.shirtColor + '）' : '') : null;
    return bad ? bad + (r.reason ? '：' + r.reason : '') : null;
  }

  // ---------- pipeline ----------
  // ---------- dedupe store (shared by every tab through GM storage; always merge, never overwrite) ----------
  function refreshSets() {
    GM_getValue('done', []).forEach(function (k) { done.add(k); });
    GM_getValue('synced', []).forEach(function (k) { synced.add(k); });
  }
  function addKey(name, set, key) {
    var arr = GM_getValue(name, []);
    if (arr.indexOf(key) < 0) { arr.push(key); GM_setValue(name, arr); }
    arr.forEach(function (k) { set.add(k); });
  }
  function removeKey(name, set, key) {
    GM_setValue(name, GM_getValue(name, []).filter(function (k) { return k !== key; }));
    set.delete(key);
  }
  function markDone(item) { addKey('done', done, item.key); }
  function markSynced(item, hash) {
    addKey('synced', synced, item.key);
    markDone(item);
    if (hash) { hashes = GM_getValue('hashes', []); hashes.push({ h: hash, k: item.key }); GM_setValue('hashes', hashes); }
  }
  function unmarkSynced(item) {
    removeKey('synced', synced, item.key);
    removeKey('done', done, item.key);
    hashes = GM_getValue('hashes', []).filter(function (x) { return x.k !== item.key; });
    GM_setValue('hashes', hashes);
  }
  function isKnown(key) { refreshSets(); return synced.has(key) || done.has(key); }
  function pushRecord(rec) {
    rec.time = new Date().toISOString();
    records = GM_getValue('records', []);
    records.push(rec);
    if (records.length > 30000) records = records.slice(-30000);
    GM_setValue('records', records);
  }
  function recOf(item, status, reason, extra) {
    return Object.assign({ status: status, reason: reason, key: item.key, country: siteLabel(item.ctx.country), source: item.ctx.source, goodsId: item.goodsId, title: item.title, sales: item.salesText, salesCount: item.salesCount, productUrl: item.productUrl, imageUrl: item.imageUrl }, extra || {});
  }

  // ---------- daily stats / report ----------
  function emptyDay() { return { saved: 0, skipped: 0, dup: 0, failed: 0, sites: {}, reasons: {} }; }
  function dayStats(d) { return GM_getValue('daily', {})[d || today()] || emptyDay(); }
  function reasonGroup(r) {
    r = String(r || '');
    return /违规/.test(r) ? '违规内容' : /IP|品牌/.test(r) ? 'IP/品牌' : /多件|叠放|不同颜色衣服/.test(r) ? '多件装' : /纯色|无图案/.test(r) ? '纯色无图案' :
      /双面|印花面数|袖子有印花/.test(r) ? '印花面数' : /太满/.test(r) ? '印花太满' : /品类|水洗|纯棉/.test(r) ? '品类不对' :
      /白色/.test(r) ? '非白色' : /黑色|颜色|炭灰/.test(r) ? '非黑色' : /标题含/.test(r) ? '跳过词' : '其他';
  }
  function bump(kind, site, reason) {
    var all = GM_getValue('daily', {}), d = today(), s = Object.assign(emptyDay(), all[d]);
    s[kind] = (s[kind] || 0) + 1;
    if (kind === 'saved' && site) s.sites[site] = (s.sites[site] || 0) + 1;
    if (kind === 'skipped' && reason) { var g = reasonGroup(reason); s.reasons[g] = (s.reasons[g] || 0) + 1; }
    all[d] = s;
    var keys = Object.keys(all).sort();
    while (keys.length > 60) delete all[keys.shift()];
    GM_setValue('daily', all);
  }
  function capReached() { return cfg.dailyCap > 0 && dayStats().saved >= cfg.dailyCap; }
  function passRate(s) {
    var reviewed = s.saved + s.skipped;
    return reviewed ? Math.round(s.saved * 100 / reviewed) + '%' : '-';
  }
  function joinMap(m) { return Object.keys(m).map(function (k) { return k + ' ' + m[k]; }).join('、') || '无'; }
  function reportText(d) {
    var s = dayStats(d);
    return ['日期：' + d,
      '已采集并同步：' + s.saved + ' 张' + (cfg.dailyCap ? '（每日上限 ' + cfg.dailyCap + '）' : ''),
      '去重拦截（没花灵豆）：' + s.dup + ' 张',
      '审核跳过：' + s.skipped + ' 张',
      '失败：' + s.failed,
      '审核通过率：' + passRate(s),
      '各站点：' + joinMap(s.sites),
      '跳过原因：' + joinMap(s.reasons),
      '去重库累计已同步：' + synced.size + ' 张'].join('\n');
  }
  function exportReport() {
    var all = GM_getValue('daily', {});
    var rows = [['日期', '已同步', '去重拦截', '审核跳过', '失败', '审核通过率', '各站点', '跳过原因'].join(',')];
    Object.keys(all).sort().reverse().forEach(function (d) {
      var s = Object.assign(emptyDay(), all[d]);
      rows.push([d, s.saved, s.dup, s.skipped, s.failed, passRate(s), joinMap(s.sites), joinMap(s.reasons)].map(function (v) { return '"' + String(v).replace(/"/g, '""') + '"'; }).join(','));
    });
    var url = URL.createObjectURL(new Blob(['\ufeff' + rows.join('\n')], { type: 'text/csv' }));
    GM_download({ url: url, name: '爆款图案/采集日报_' + today() + '.csv', saveAs: false, onload: function () { URL.revokeObjectURL(url); } });
  }

  // ---------- alerts: sound + desktop notification + WeChat push ----------
  var lastAlert = {};
  function beep() {
    try {
      var A = window.AudioContext || window.webkitAudioContext, ac = new A();
      [0, 0.35, 0.7].forEach(function (t) {
        var o = ac.createOscillator(), g = ac.createGain();
        o.frequency.value = 880; g.gain.value = 0.15;
        o.connect(g); g.connect(ac.destination);
        o.start(ac.currentTime + t); o.stop(ac.currentTime + t + 0.2);
      });
      setTimeout(function () { ac.close(); }, 1500);
    } catch (e) {}
  }
  async function push(title, body) {
    if (cfg.pushType === 'none' || !cfg.pushKey) return false;
    try {
      var r;
      if (cfg.pushType === 'serverchan') {
        var m = cfg.pushKey.match(/^sctp(\d+)t/i);
        var url = m ? 'https://' + m[1] + '.push.ft07.com/send/' + encodeURIComponent(cfg.pushKey) + '.send' : 'https://sctapi.ftqq.com/' + encodeURIComponent(cfg.pushKey) + '.send';
        r = await gmRequest({ method: 'POST', url: url, headers: { 'content-type': 'application/x-www-form-urlencoded' }, data: 'title=' + encodeURIComponent(title) + '&desp=' + encodeURIComponent(body.replace(/\n/g, '\n\n')) });
      } else {
        r = await gmRequest({ method: 'POST', url: 'https://www.pushplus.plus/send', headers: { 'content-type': 'application/json' }, data: JSON.stringify({ token: cfg.pushKey, title: title, content: body, template: 'txt' }) });
      }
      if (r.status >= 400) { log('微信推送失败：HTTP ' + r.status, true); return false; }
      return true;
    } catch (e) { log('微信推送失败：' + e.message, true); return false; }
  }
  function notify(title, body, opts) {
    opts = opts || {};
    var now = Date.now();
    if (!opts.force && lastAlert[title] && now - lastAlert[title] < 10 * 60000) return Promise.resolve(false);
    lastAlert[title] = now;
    if (cfg.beep && opts.sound !== false) beep();
    try { if (typeof GM_notification === 'function') GM_notification({ title: title, text: String(body).slice(0, 220), timeout: 20000 }); } catch (e) {}
    return push(title, body);
  }

  // ---------- pipeline ----------
  function markSkipped(item, reason) {
    markDone(item);
    pushRecord(recOf(item, '跳过', reason));
    stats.skipped++;
    bump('skipped', null, reason);
    if (item.ctx && item.ctx.task) item.ctx.task.badRun = (item.ctx.task.badRun || 0) + 1;
    log('跳过 ' + item.goodsId + '：' + reason);
    markCard(liveCard(item), 'bad', '不采：' + reason.slice(0, 40));
  }
  function markDup(item, reason) {
    markDone(item);
    pushRecord(recOf(item, '重复不采', reason));
    stats.dup++;
    bump('dup');
    log('去重 ' + item.goodsId + '：' + reason);
    markCard(liveCard(item), 'warn', '重复不采：' + reason.slice(0, 36));
  }
  var PLAIN_RE = /(^|[^a-z])(plain|solid|blank|basic|einfarbig|unifarben|uni|liso|lisa|tinta unita|semplice)([^a-z]|$)|纯色|纯白|纯黑|素色|素面|无图案|无印花|空白|光板|基础款|打底|無地|무지/i;
  var PRINT_RE = /graphic|print|pattern|design|logo|letter|slogan|druck|motif|imprim|estampad|stampa|印花|图案|圖案|字母|文字|プリント|프린트/i;
  // 2/3/6-packs of basic tees ("3 件装", "6-Pack", "Pack of 4", "Multipack") are almost always plain colors.
  var MULTI_RE = /([2-9]|1\d)\s*(件装|件套|件入|枚組|枚セット|入り|장|-?\s*(pack|pk|pcs|pieces|piece|stück|stuck|pièces|pezzi|piezas|unidades|teile))(?![a-z])|(pack|set|lot)\s*(of|de|di|von)\s*([2-9]|1\d)(?!\d)|multi\s*-?\s*pack|value\s*pack|variety\s*pack|assorted|combo\s*pack|(\d+)\s*er[\s-]*(pack|set)|[两二三四五六七八九十]\s*件(装|套|入)?|[2-9]\s*件|多件|组合装|[2-9]\s*(色|colou?rs?)\s*(装|pack|set)/i;
  // Second opinion on the AI color: the measured shirt body (print excluded) must not clearly be the opposite color.
  function fabricColorBad(info, ctx) {
    if (!cfg.blackOnly || !info || !info.shirt || cfg.category === 'washed') return null;
    var dark = info.dark || 0, light = info.light || 0;
    if (colorOf(ctx) === 'white') return dark >= 0.3 && dark > light * 1.5 ? '不是白色（布料像素检测为深色：深色 ' + Math.round(dark * 100) + '%，白色 ' + Math.round(light * 100) + '%）' : null;
    return light >= 0.3 && light > dark * 1.5 ? '不是黑色（布料像素检测为浅色：白色 ' + Math.round(light * 100) + '%，深色 ' + Math.round(dark * 100) + '%）' : null;
  }
  function isPlainTitle(t) { t = String(t || ''); return (PLAIN_RE.test(t) || MULTI_RE.test(t)) && !PRINT_RE.test(t); }
  async function processItem(item) {
    var ctx = item.ctx;
    if (isKnown(item.key)) { stats.dup++; markCard(liveCard(item), 'warn', '已处理过，不重复采'); return false; }
    if (cfg.noPlain && MULTI_RE.test(String(item.title || ''))) { markSkipped(item, '多件装主图（标题）'); return false; }
    if (cfg.noPlain && isPlainTitle(item.title)) { markSkipped(item, '纯色无图案（标题）'); return false; }
    var info = null;
    if (cfg.imgDedupe || cfg.noPlain || cfg.blackOnly) {
      try { info = await imageInfo(item.imageUrl); } catch (e) { log('图片检测失败，继续：' + e.message, true); }
    }
    var twin = info && cfg.imgDedupe ? similarSynced(info.hash) : null;
    if (twin) { markDup(item, '图案和已同步的 ' + twin.k + ' 几乎一样'); return false; }
    // Pixel heuristics were tuned on tees; jackets/vests have quilting seams and no sleeves to measure.
    var tee = cat().tee;
    var aiEyes = cfg.useAi && cfg.aiCheck && cfg.aiVision;
    // Front/back insets of the same shirt fool the stacked/multi-color heuristics; let the vision check decide.
    var shapeDoubt = aiEyes;
    if (info && cfg.noPlain && !shapeDoubt && info.stairs >= 3) { markSkipped(item, '多件衣服叠放的主图（' + info.stairs + ' 层）'); return false; }
    if (info && cfg.noPlain && tee && !shapeDoubt && info.multiColor >= 0.22) { markSkipped(item, '多件不同颜色衣服的主图（另一件占 ' + Math.round(info.multiColor * 100) + '%）'); return false; }
    if (info && cfg.noPlain && tee && !aiEyes && !facesMultiOk() && info.sleeve >= 0.06) { markSkipped(item, '袖子有印花，不是单印花（袖子印花占比 ' + (info.sleeve * 100).toFixed(1) + '%）'); return false; }
    if (info && cfg.noPlain && tee && info.print < cfg.printMin / 100) {
      markSkipped(item, '纯色无图案（印花占比 ' + (info.print * 100).toFixed(1) + '%）'); return false;
    }
    // Big back prints cover the chest sides the pixel check samples, so a miss is only a hint when
    // the vision check will look at the fabric anyway, or the title already names the wanted color.
    var colorTrust = aiEyes || item.black;
    if (info && cfg.blackOnly && cfg.pixelCheck && !colorTrust) {
      if (cfg.category === 'washed' && colorOf(ctx) !== 'white') {
        if ((info.gray || 0) < cfg.grayMin / 100) { markSkipped(item, '非水洗黑/炭灰或印花太满（炭灰占比 ' + Math.round((info.gray || 0) * 100) + '%）'); return false; }
      } else if (colorOf(ctx) === 'white') {
        if (info.light < cfg.lightMin / 100) { markSkipped(item, '非白色或印花太满（白色占比 ' + Math.round(info.light * 100) + '%）'); return false; }
      } else if (info.dark < cfg.darkMin / 100) { markSkipped(item, '非黑色或印花太满（黑色占比 ' + Math.round(info.dark * 100) + '%）'); return false; }
    }
    if (cfg.useAi && cfg.aiCheck) {
      var bad = await aiCheck(item);
      if (bad) { markSkipped(item, 'Gemini：' + bad); return false; }
    }
    var fabricBad = fabricColorBad(info, ctx);
    if (fabricBad) { markSkipped(item, fabricBad); return false; }
    if (capReached()) { queue.length = 0; return false; }

    var clean = cleanTitle(item.title), files = [];
    if (cfg.saveOriginal) {
      var base = '爆款图案/' + safe(siteLabel(ctx.country)) + '_' + safe(ctx.label) + '_' + today() + '/' + item.salesCount + '_' + safe(item.goodsId);
      await download(item.imageUrl, base + '_原图.' + extOf(item.imageUrl, 'jpg'));
      await downloadText(['平台站点：' + siteLabel(ctx.country), '原标题：' + item.title, '清洗后标题：' + clean, '销量：' + item.salesText, '链接：' + item.productUrl].join('\n'), base + '_标题.txt');
      files.push(base + '_原图', base + '_标题.txt');
    }

    // Claim the product before sending: a crash, reload or second tab can then never send it to 灵图 twice.
    // If something throws mid-send the claim stays, losing at most one item instead of paying twice.
    if (isKnown(item.key)) { stats.dup++; markCard(liveCard(item), 'warn', '其他标签页刚采过'); return false; }
    twin = info && cfg.imgDedupe ? similarSynced(info.hash) : null;
    if (twin) { markDup(item, '图案和已同步的 ' + twin.k + ' 几乎一样'); return false; }
    markSynced(item, info && info.hash);
    var res = await handoff(item);
    if (res.already) { pushRecord(recOf(item, '灵图已同步过', res.note)); stats.dup++; bump('dup'); log('去重 ' + item.goodsId + '：' + res.note); return false; }
    if (!res.ok) { unmarkSynced(item); stats.failed++; bump('failed'); log('交给灵图失败 ' + item.goodsId + '：' + res.note, true); return false; }
    pushRecord(recOf(item, cfg.handoff === 'mark' ? '已标记' : '已采集并同步', res.note, { cleanTitle: clean, files: files.join(' | ') }));
    bump('saved', siteLabel(ctx.country));
    return true;
  }

  async function worker() {
    working++;
    while (queue.length) {
      var item = queue.shift();
      try {
        if (await processItem(item)) {
          stats.saved++; item.ctx.saved++;
          item.ctx.task.carry = item.ctx.saved;
          item.ctx.task.badRun = 0;
          if (item.ctx.job) {
            var ck = colorKey(item.ctx.task);
            if (ck) { item.ctx.job.colorSaved = item.ctx.job.colorSaved || {}; item.ctx.job.colorSaved[ck] = (item.ctx.job.colorSaved[ck] || 0) + 1; }
            setJob(item.ctx.job);
          }
          log('已保存 ' + item.goodsId + '（' + item.salesText + '）');
        }
        lastProgress = Date.now();
      } catch (e) {
        stats.failed++;
        bump('failed');
        log('失败 ' + item.goodsId + '：' + e.message, true);
        if (/请先|Gemini 接口/.test(e.message)) { queue.length = 0; pause(); }
      }
      render();
    }
    working--;
    render();
  }
  function fill(ctx) {
    while (ctx.backlog.length && pending() < 3 && ctx.saved + pending() < ctx.target) {
      queue.push(ctx.backlog.shift());
      if (working < 2) worker();
    }
  }
  function scan(ctx) {
    var all = extract(ctx.optional), fresh = 0;
    stats.found = Math.max(stats.found, all.length);
    if (!all.length && PKEY === 'etsy' && !ctx.diagLogged && document.readyState === 'complete') {
      ctx.diagLogged = true;
      var listingLinks = document.querySelectorAll('a[href*="/listing/"]').length;
      var etsyImgs = document.querySelectorAll('img[src*="etsystatic.com"], img[srcset*="etsystatic.com"]').length;
      log('Etsy 诊断：页面上商品链接 ' + listingLinks + ' 个、商品图 ' + etsyImgs + ' 张、地址 ' + location.pathname + location.search.slice(0, 60) + '。若都是 0，说明页面不是搜索结果页；若不是 0 但识别为 0，请把这行日志截图发我', true);
    }
    all.forEach(function (x) {
      if (ctx.seen.has(x.goodsId)) return;
      ctx.seen.add(x.goodsId);
      fresh++;
      if (!x.noMetric) ctx.maxSales = Math.max(ctx.maxSales || 0, x.salesCount);
      if (!x.noMetric && x.salesCount < cfg.minSales) {
        stats.skipped++;
        ctx.lowSales = (ctx.lowSales || 0) + 1;
        markCard(x.el, 'warn', '不采：' + x.salesText + '，低于最低销量 ' + cfg.minSales);
        return;
      }
      if (!x.noMetric && cfg.maxSales > 0 && x.salesCount > cfg.maxSales) {
        stats.skipped++;
        markCard(x.el, 'warn', '不采：' + x.salesText + '，高于最高销量 ' + cfg.maxSales);
        return;
      }
      if (mustList.length && !findHit(x.title, mustList)) {
        stats.skipped++;
        markCard(x.el, 'warn', '不采：标题不含任何必含词');
        return;
      }
      var hit = findHit(x.title, skipList);
      if (hit) { DOUBLE_RE.lastIndex = 0; if (DOUBLE_RE.test(hit)) hit = null; DOUBLE_RE.lastIndex = 0; }
      if (hit) { stats.skipped++; log('跳过 ' + x.goodsId + '：标题含「' + hit + '」'); markCard(x.el, 'bad', '不采：标题含「' + hit + '」'); return; }
      var st = ctx.task;
      if (st && st.type === 'store' && st.keyword && !titleMatchesKeyword(x.title, st.keyword)) {
        stats.skipped++; markCard(x.el, 'warn', '不采：与「' + st.keyword.slice(0, 20) + '」无关'); return;
      }
      if (cfg.category === 'cotton' && WASH_RE.test(x.title)) { stats.skipped++; markCard(x.el, 'warn', '不采：标题是水洗T，当前品类是纯棉T'); return; }
      var cre = colorOf(ctx) === 'white' ? WHITE_RE : BLACK_RE, other = colorOf(ctx) === 'white' ? BLACK_RE : WHITE_RE;
      if (cfg.blackOnly && cfg.category !== 'washed' && other.test(x.title) && !cre.test(x.title)) { stats.skipped++; markCard(x.el, 'warn', '不采：标题写的是' + (colorOf(ctx) === 'white' ? '黑色' : '白色')); return; }
      if (cfg.blackOnly && !cfg.pixelCheck && !cre.test(x.title)) return;
      x.ctx = ctx;
      x.black = cre.test(x.title);
      ctx.candidates.push(x);
      stats.candidates++;
      if (!done.has(x.key) && !synced.has(x.key)) ctx.backlog.push(x);
      else markCard(x.el, 'warn', '已处理过，不重复采');
    });
    ctx.backlog.sort(function (a, b) { return (b.black - a.black) || (b.salesCount - a.salesCount); });
    render();
    return fresh;
  }
  function visible(el) { return el.offsetParent !== null && !el.disabled && el.getAttribute('aria-disabled') !== 'true'; }
  function findMore() {
    // Amazon has no "load more" button; its "See more" links are sidebar filters. It pages with「下一页」instead.
    // Etsy also pages with arrows; its "Show more"/"See more" are filter and footer links that navigate away.
    if (isAmazon() || PKEY === 'etsy') return null;
    var els = document.querySelectorAll('button, [role="button"], a, div, span');
    var best = null, bestBottom = -Infinity;
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el === host || host.contains(el)) continue;
      var t = (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim();
      if (!t || t.length > 24 || !MORE_RE.test(t)) continue;
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      var bottom = r.bottom + window.scrollY;
      // Same button: keep the innermost match; otherwise prefer the one lowest on the page (the list's own "see more").
      if (best && best.contains(el)) { best = el; bestBottom = bottom; continue; }
      if (bottom > bestBottom) { best = el; bestBottom = bottom; }
    }
    return best;
  }
  function productCount() { return document.querySelectorAll('a[href]').length + document.querySelectorAll('img').length; }
  var retryGaveUp = false;
  // Returns true when the page is being reloaded (caller must stop), false when this listing should just end.
  async function handleRetryGiveUp(ctx) {
    if (!retryGaveUp) return false;
    retryGaveUp = false;
    var t = ctx.task;
    if (!ctx.job || !t || (t.type !== 'search' && t.type !== 'store')) return false;
    t.reloads = (t.reloads || 0) + 1;
    if (t.reloads > 3) { log('「' + (t.keyword || ctx.label) + '」已刷新 3 次仍加载失败，换下一个任务'); return false; }
    t.carry = ctx.saved;
    if (t.type === 'search') t.storeCands = keepStoreCands(ctx.candidates);
    setJob(ctx.job);
    while (pending()) await sleep(800);
    var wait = 20000 + Math.random() * 25000;
    log('第 ' + t.reloads + ' 次自动刷新页面（' + Math.round(wait / 1000) + ' 秒后），刷新后从头扫描，已采的自动跳过');
    await sleep(wait);
    if (!running) return true;
    location.reload();
    await sleep(60000);
    return true;
  }
  async function clickMore() {
    var hit = findMore();
    if (!hit) return false;
    var btn = hit.closest('button, [role="button"], a') || hit;
    var before = productCount();
    var retryClicks = 0;
    for (var attempt = 0; attempt < 3 + retryClicks; attempt++) {
      var label = (hit.innerText || hit.textContent || '').replace(/\s+/g, ' ').trim();
      var isRetry = RETRY_RE.test(label);
      // Temu shows「再试一次」when a batch fails to load: keep clicking it (up to 8 times, backing off) instead of treating it as the end of the list.
      // Temu ignores script clicks (isTrusted=false) on this button, so endless clicking never helps:
      // try twice, give a person 45 s to click, then let collectPage reload the page (a real navigation works).
      if (isRetry) {
        if (retryClicks >= 2) {
          notify('「再试一次」加载失败', '脚本点击没反应。45 秒内你手动点一下即可；不点的话脚本会自动刷新页面接着采（已采的不会重复）。');
          log('「再试一次」脚本点击无效，45 秒内可手动点一下；否则自动刷新页面继续（已采过的会跳过，不重复花灵豆）');
          if (await waitFor(function () { return productCount() > before; }, 45000)) { await sleep(1200); return true; }
          retryGaveUp = true;
          return false;
        }
        retryClicks++;
        var cool = retryClicks === 1 ? 2500 + Math.random() * 2000 : 12000 + Math.random() * 8000;
        log('出现「' + label + '」，等 ' + Math.round(cool / 1000) + ' 秒后第 ' + retryClicks + ' 次模拟人工点击');
        await sleep(cool);
        if (retryClicks >= 2) {
          try { scrollBy({ top: -(300 + Math.random() * 500), behavior: 'smooth' }); } catch (e) {}
          await sleep(1200 + Math.random() * 1500);
          try { scrollBy({ top: 200 + Math.random() * 300, behavior: 'smooth' }); } catch (e) {}
          await sleep(800 + Math.random() * 1000);
        }
      }
      var viaReact = await humanClick(btn);
      if (!viaReact && hit !== btn) callReact(hit, 0, 0);
      if (!isRetry) log('点击「查看更多」加载下一批' + (attempt ? '（第 ' + (attempt + 1) + ' 次尝试）' : ''));
      var grew = await waitFor(function () { return productCount() > before; }, isRetry ? 9000 : 6000);
      if (grew) { await sleep(1200); return true; }
      hit = findMore();
      if (!hit) return productCount() > before;
      btn = hit.closest('button, [role="button"], a') || hit;
    }
    log(retryClicks ? '「再试一次」点了 ' + retryClicks + ' 次仍没加载出新商品，先跳过这一批' : '「查看更多」点了 3 次没加载出新商品，可能已到底');
    return false;
  }
  function isAmazon() { return /(^|\.)amazon\./i.test(location.hostname); }
  var NEXT_TEXT_RE = /^(下一页|下一頁|Next|Weiter|Suivant|Siguiente|Successivo|Próximo|Seguinte|次へ)\s*[›>»]?$/i;
  var NEXT_LABEL_RE = /^(next( page| results)?|go to next page|下一页|下一頁|下一页结果|nächste seite|weiter|page suivante|suivant|página siguiente|siguiente|pagina successiva|successiva|próxima página|próxima|次のページ|次へ)\s*[→›>»]?$/i;
  function findNext() {
    var els = document.querySelectorAll(NEXT_SEL);
    for (var i = 0; i < els.length; i++) {
      if (host && host.contains(els[i])) continue;
      if (visible(els[i]) && !/disabled/i.test(els[i].className || '')) return els[i];
    }
    // Text / label fallback: Amazon's「下一页 ›」, Etsy's arrow-only「→」(its name lives in aria-label or screen-reader text).
    var cands = document.querySelectorAll('a, button, [role="button"], [role="link"]');
    for (var j = 0; j < cands.length; j++) {
      var el = cands[j];
      if (host && host.contains(el)) continue;
      if (/disabled/i.test(el.className || '') || el.getAttribute('aria-disabled') === 'true' || el.disabled) continue;
      var t = (el.textContent || '').replace(/\s+/g, ' ').trim();
      var label = (el.getAttribute('aria-label') || el.getAttribute('title') || '').replace(/\s+/g, ' ').trim();
      var inPager = !!el.closest('nav, [role="navigation"], [class*="pagination" i], [class*="pager" i]');
      var ok = (t && t.length <= 24 && (NEXT_TEXT_RE.test(t) || NEXT_LABEL_RE.test(t))) ||
        (label && NEXT_LABEL_RE.test(label)) ||
        (inPager && /^[→›»>]$/.test(t));
      if (ok && visible(el)) return el;
    }
    return nextByUrl();
  }
  // The pager is often rendered lazily at the bottom of the page, so scroll down and look again before giving up.
  async function findNextLazy() {
    var el = findNext();
    for (var i = 0; !el && i < 3; i++) {
      window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' });
      await sleep(1800 + Math.random() * 600);
      el = findNext();
    }
    return el;
  }
  function pageSig() { return extract(true).slice(0, 6).map(function (x) { return x.goodsId; }).join(','); }
  // Last resort: a pagination link whose ?page= is exactly current + 1 (Etsy, Shopee, many others).
  function pageParam(u) {
    try { var p = new URL(u, location.href).searchParams; return parseInt(p.get('page') || p.get('p') || p.get('pg') || '', 10) || 0; } catch (e) { return 0; }
  }
  function nextByUrl() {
    var cur = pageParam(location.href) || 1;
    var links = document.querySelectorAll('a[href*="page="], a[href*="p="], a[href*="pg="]');
    for (var i = 0; i < links.length; i++) {
      if (host && host.contains(links[i])) continue;
      if (pageParam(links[i].getAttribute('href')) === cur + 1 && visible(links[i])) return links[i];
    }
    return null;
  }
  // Anti-bot walls (Etsy uses DataDome; others use PerimeterX / hCaptcha / reCAPTCHA).
  var HARD_BLOCK_RE = /access is temporarily restricted|unusual activity|we detected unusual|you have been blocked|your access .{0,20}blocked|request (was|has been) blocked|zugriff .{0,20}eingeschränkt|accès .{0,20}restreint|访问受限|访问被拒绝/i;
  // DataDome's hard block page has no captcha to solve: it is a tiny page with a short message.
  function hardBlocked() {
    var body = document.body;
    if (!body || document.querySelectorAll('a[href]').length > 40) return false;
    return HARD_BLOCK_RE.test((body.innerText || '').slice(0, 2000));
  }
  function botWall() {
    if (document.querySelector('iframe[src*="captcha-delivery.com"], iframe[src*="hcaptcha.com"], iframe[src*="recaptcha"], #px-captcha, [id^="ddChallenge"]')) return true;
    if (/captcha|verify you are (a )?human|are you a robot|access denied|请验证|人机验证/i.test(document.title || '')) return true;
    return hardBlocked();
  }
  // Anti-bot strikes are kept per platform across page reloads. After cfg.botRetries failed attempts the whole
  // platform is skipped and the job moves on to the next site.
  var skipPlat = '';
  function botLimit() { return Math.max(1, cfg.botRetries || 2); }
  function botStrikes() { return GM_getValue('botStrikes', {}) || {}; }
  function strikeCount(p) { var e = botStrikes()[p]; return e && Date.now() - e.ts < 3600000 ? e.n : 0; }
  function addStrike(p) { var s = botStrikes(), n = strikeCount(p) + 1; s[p] = { n: n, ts: Date.now() }; GM_setValue('botStrikes', s); return n; }
  function clearStrikes(p) { var s = botStrikes(); if (s[p]) { delete s[p]; GM_setValue('botStrikes', s); } }
  function taskPlat(t) { return t.type === 'here' || !t.site ? PKEY : siteBy(t.site).p; }
  function giveUpSite(why) {
    skipPlat = PKEY; clearStrikes(PKEY);
    notify('已跳过站点', siteLabel(currentSite()) + '：' + why);
    log(siteLabel(currentSite()) + '：' + why + '，已连续失败 ' + botLimit() + ' 次，跳过这个站点剩下的任务，换下一个站点继续采集', true);
  }
  async function waitBotWall() {
    if (!botWall()) return true;
    if (strikeCount(PKEY) >= botLimit()) { giveUpSite('反爬一直没通过'); return false; }
    var hard = hardBlocked() && !document.querySelector('iframe[src*="captcha-delivery.com"]');
    var waitMs = hard ? 60000 + Math.random() * 30000 : Math.max(1, cfg.botWait || 5) * 60000;
    var tryNo = strikeCount(PKEY) + 1;
    if (hard) {
      notify('网站暂时限制访问', siteLabel(currentSite()) + ' 判定访问太频繁，暂时封了这个 IP');
      log((PKEY === 'etsy' ? 'Etsy（DataDome）' : '网站') + '判定访问异常，暂时限制了这个网络/IP，页面上没有验证码可点（第 ' + tryNo + '/' + botLimit() + ' 次）。等 1 分钟后刷新再试，连续 ' + botLimit() + ' 次不行就换下一个站点', true);
    } else {
      notify('需要人工验证', siteLabel(currentSite()) + ' 弹出了反爬验证，请在页面上完成验证，脚本会自动继续');
      log('检测到网站反爬验证（' + (PKEY === 'etsy' ? 'Etsy DataDome' : '验证码') + '，第 ' + tryNo + '/' + botLimit() + ' 次），请在 ' + (waitMs / 60000) + ' 分钟内手动完成；超时会刷新再试，连续 ' + botLimit() + ' 次不行就换下一个站点', true);
    }
    var start = Date.now();
    while (running && botWall() && Date.now() - start < waitMs) await sleep(3000);
    if (!running) return false;
    if (!botWall()) {
      clearStrikes(PKEY);
      log('验证已通过，放慢速度继续采集'); await sleep(4000 + Math.random() * 4000);
      return true;
    }
    var n = addStrike(PKEY);
    if (n >= botLimit()) { giveUpSite(hard ? '网站限制了这个网络' : '验证码一直没通过'); return false; }
    // A hard block only lifts on a fresh request; the job is saved, so reloading resumes where it stopped.
    log('第 ' + n + ' 次没通过，刷新页面再试');
    location.reload(); await sleep(60000);
    return false;
  }
  async function clickNext(el) {
    // Etsy's DataDome flags script-generated mouse events (isTrusted=false); a plain navigation looks like a person opening the link.
    if (PKEY === 'etsy') {
      var raw = el.tagName === 'A' ? el.getAttribute('href') : '';
      var next = new URL(raw && !/^(#|javascript:)/i.test(raw) ? raw : location.href, location.href);
      if (pageParam(next.href) <= (pageParam(location.href) || 1)) next.searchParams.set('page', String((pageParam(location.href) || 1) + 1));
      await sleep(2000 + Math.random() * 2000);
      location.href = next.href;
      await sleep(8000);
      return;
    }
    try { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {}
    await sleep(900 + Math.random() * 900);
    var href = el.tagName === 'A' ? el.getAttribute('href') : '';
    await humanClick(el);
    // Amazon pages are real navigations; if the click was swallowed, follow the link directly.
    if (href && !/^(#|javascript:)/i.test(href)) {
      var before = location.href;
      await sleep(4000);
      if (location.href === before && document.contains(el)) location.href = new URL(href, location.href).href;
    }
  }
  async function collectPage(ctx) {
    var idle = 0, t = ctx.task;
    refreshSets();
    while (running && ctx.saved < ctx.target && !capReached()) {
      if (cfg.badRunMax > 0 && (t.badRun || 0) >= cfg.badRunMax) {
        ctx.backlog.length = 0; queue.length = 0;
        log('「' + (t.keyword || ctx.label) + '」连续 ' + t.badRun + ' 个商品都不可用，换下一个关键词（本次已保存 ' + ctx.saved + ' 个）', true);
        break;
      }
      if (botWall() && !(await waitBotWall())) break;
      fill(ctx);
      if (ctx.backlog.length) { await sleep(800); continue; }
      if (idle >= (isAmazon() ? 2 : 6)) {
        if (pending() && !resting) { await sleep(800); continue; }
        if (await clickMore()) { idle = 0; continue; }
        if (retryGaveUp) { if (await handleRetryGiveUp(ctx)) return; break; }
        // Paginated sites: go to the next page. Full reloads resume from t.page / t.carry; SPA pages just keep scanning.
        var canPage = (t.page || 0) < cfg.maxPages - 1;
        var nextEl = canPage ? await findNextLazy() : null;
        if (nextEl) {
          // Save progress before clicking: on Amazon the click navigates away immediately.
          t.page = (t.page || 0) + 1; t.carry = ctx.saved;
          if (t.type === 'search') t.storeCands = keepStoreCands(ctx.candidates);
          if (ctx.job) setJob(ctx.job);
          log('点击「下一页」，翻到第 ' + (t.page + 1) + ' 页');
          var sig0 = pageSig(), url0 = location.href;
          await clickNext(nextEl);
          // A swallowed click leaves the same page behind; open the next page by URL instead.
          var moved = await waitFor(function () { return location.href !== url0 || pageSig() !== sig0; }, 8000);
          if (!moved) {
            var nu = new URL(location.href);
            nu.searchParams.set('page', String((pageParam(location.href) || 1) + 1));
            log('点了「下一页」页面没变化，直接打开第 ' + (t.page + 1) + ' 页网址');
            location.href = nu.href;
            await sleep(8000);
          }
          idle = 0;
          await sleep(3500 + Math.random() * 1500);
          continue;
        }
        if (!canPage) log('已翻到「最多翻页」设置的 ' + cfg.maxPages + ' 页，停止翻页');
        else log('没找到「下一页」按钮或页码链接，这个搜索到此为止（已翻 ' + ((t.page || 0) + 1) + ' 页，本次保存 ' + ctx.saved + ' 个）');
        break;
      }
      if (scan(ctx) > 0) {
        idle = 0; lastProgress = Date.now();
        if (strikeCount(PKEY)) clearStrikes(PKEY);
        // High-sales products are only remembered here; stores are visited after the whole search is collected.
        continue;
      }
      // While the sync worker rests, nothing else scrolls the page, so loading the next batch is safe.
      if (pending() && !resting) { await sleep(800); continue; }
      if (findMore() && await clickMore()) { idle = 0; lastProgress = Date.now(); continue; }
      if (retryGaveUp) { if (await handleRetryGiveUp(ctx)) return; break; }
      idle++;
      window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' });
      // Etsy's DataDome flags fast scrolling, so move at a more human pace there.
      await sleep(PKEY === 'etsy' ? 3500 + Math.random() * 3000 : 1800 + Math.random() * 1500);
    }
    if (!running) queue.length = 0;
    while (pending()) await sleep(800);
    if (ctx.lowSales) log(ctx.lowSales + ' 个商品销量低于 ' + cfg.minSales + '，没采（本页最高销量 ' + (ctx.maxSales || 0) + '）。想多采可以到「过滤」把「最低销量」调低', !ctx.saved);
    log(ctx.source + '完成：本次保存 ' + ctx.saved + ' 个' + (ctx.saved < ctx.target ? '（没有更多达标商品）' : ''));
  }

  // ---------- multi-page job (survives page navigation, across platforms) ----------
  var SCRIPT_VERSION = (typeof GM_info !== 'undefined' && GM_info.script && GM_info.script.version) || '6.48.0';
  var JOB_VERSION = 4;
  function getJob() { return GM_getValue('job', null); }
  function setJob(j) { GM_setValue('job', j); }
  function taskLabel(t) {
    if (t.type === 'search') return siteLabel(siteBy(t.site)) + (t.resumed ? ' 退出店铺，回到搜索' : t.user ? ' 你搜的' : ' 搜索') + '「' + t.keyword + '」' + (colorModeNow() !== 'black' && t.color ? '（' + (t.color === 'white' ? '白T' : '黑T') + '）' : '');
    if (t.type === 'goods') return PNAMES[siteBy(t.site).p] + ' 商品 ' + t.goodsId + ' → 找店铺';
    if (t.type === 'store') return PNAMES[siteBy(t.site).p] + ' 店铺 ' + t.storeId + (t.keyword ? ' 内搜索「' + t.keyword + '」' : '');
    return '当前页';
  }
  function taskUrl(t) { return t.type === 'search' ? (t.returnUrl || searchUrl(t.site, t.keyword)) : t.url; }
  function onTaskPage(t) {
    if (t.type === 'here') return location.pathname === t.path;
    if (siteBy(t.site).p !== PKEY) return false;
    // A store's own search results (e.g. Temu search_result with mall_id) are never the site-wide search.
    // Temu may keep the account's remembered country after we navigate; the region check right after handles that.
    if (t.type === 'search') return (currentSite().id === t.site || (PKEY === 'temu' && !!t.navigated)) && isMainSearch() && (!!t.navigated || hrefHas(t.keyword));
    if (t.type === 'goods') return PLAT.goods(location.href) === t.goodsId;
    // Some stores (e.g. Shopee /shop/123) redirect to a vanity URL, so accept any non-search, non-product page after navigating.
    if (t.type === 'store') return PLAT.store(location.href) === t.storeId || (!!t.navigated && !PLAT.isSearch() && !PLAT.goods(location.href));
    return false;
  }
  async function waitFor(fn, ms) {
    for (var t = 0; t < ms; t += 500) { if (fn()) return true; await sleep(500); }
    return false;
  }
  // SHEIN's「All Items」is often a scripted button, not a link. Click it like a person and catch where it goes:
  // a new-tab open is intercepted, an in-page route change is read from the URL, and a full navigation reloads
  // this script on the store page, where findStoreLink reads the store id straight from location.
  async function clickStoreEntry(el, t, job) {
    log('商品 ' + t.goodsId + ' 点击「About Store → All Items」进入店铺');
    t.clickedStore = (t.clickedStore || 0) + 1; setJob(job);
    if (t.clickedStore > 2) { log('点了 2 次「All Items」都没进到店铺，跳过', true); return null; }
    var W = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
    var opened = '', origOpen = W.open;
    try { W.open = function (u) { opened = String(u || ''); return null; }; } catch (e) {}
    var a = el.closest && el.closest('a[target]');
    if (a) a.removeAttribute('target');
    try {
      await humanClick(el);
      await waitFor(function () { return opened || PLAT.store(location.href); }, 10000);
    } finally {
      try { W.open = origOpen; } catch (e) {}
    }
    if (opened) {
      var url = new URL(opened, location.href).href, id = PLAT.store(url);
      if (id) return { storeId: id, url: url };
    }
    var here = PLAT.store(location.href);
    return here ? { storeId: here, url: location.href } : null;
  }
  async function runTask(t, job) {
    if (t.type === 'goods') {
      var soldOut = function () {
        var txt = ((document.body && document.body.innerText) || '').slice(0, 4000);
        return /此商品已售罄|商品已下架|已售罄|This item is sold out|Sold out|no longer available|Ausverkauft|Épuisé|Esaurito|Agotado|Esgotado|売り切れ/i.test(txt);
      };
      await waitFor(function () { return findStoreLink() || soldOut(); }, 15000);
      if (soldOut()) { log('商品 ' + t.goodsId + ' 已售罄/下架，跳过进店'); ensureReturn(t, job); return; }
      var link = findStoreLink();
      if (link && link.clickEl) link = await clickStoreEntry(link.clickEl, t, job);
      if (!link) { log('商品 ' + t.goodsId + ' 没找到店铺入口', true); ensureReturn(t, job); return; }
      var sk = PKEY + ':' + link.storeId;
      if (job.visitedStores.indexOf(sk) >= 0) { log('店铺 ' + link.storeId + ' 已采过，跳过'); ensureReturn(t, job); return; }
      job.visitedStores.push(sk);
      var nst = storeTask(t.site, link.storeId, link.url, t.keyword, t.color);
      nst.back = t.back;
      job.tasks.splice(job.idx + 1, 0, nst);
      return;
    }
    if (t.type === 'store') {
      await runStoreTask(t, job);
      ensureReturn(t, job);
      return;
    }
    var optional = PLAT.metric === 'optional';
    var hasGoods = function () { return extract(optional).length > 0; };
    if (botWall() && !(await waitBotWall())) return;
    var found = await waitFor(hasGoods, 15000);
    if (!found && botWall()) { if (!(await waitBotWall())) return; found = await waitFor(hasGoods, 15000); }
    // A URL-opened search can come back empty even though typing the same words into the site's box works.
    if (!found && t.type === 'search' && !t.typed) {
      t.typed = true; setJob(job);
      log('网址搜索没出商品，改用页面搜索框重新搜「' + t.keyword + '」');
      if (await typeSearch(t.keyword)) found = await waitFor(hasGoods, 20000);
    }
    if (!found && t.type === 'search' && noResultsText()) { log('「' + t.keyword + '」在' + siteLabel(siteBy(t.site)) + '确实没有结果，换下一个关键词', true); return; }
    if (found) {
      // keep going
    } else if (cfg.autoResume) {
      var ok = await waitHuman(t, job, '「' + taskLabel(t) + '」没识别到商品：可能要登录或出现了验证码', function () { return extract(optional).length > 0; }, Math.max(1, cfg.botWait || 5));
      if (!running) return;
      if (!ok) {
        var sn = addStrike(PKEY);
        if (sn >= botLimit()) { giveUpSite('连续没识别到商品'); return; }
        log('等了 ' + Math.max(1, cfg.botWait || 5) + ' 分钟还是没商品（第 ' + sn + '/' + botLimit() + ' 次），刷新页面再试');
        setJob(job); location.reload(); await sleep(60000);
        return;
      }
    } else if (!extract(optional).length) {
      t.empty = (t.empty || 0) + 1;
      notify('采集需要人工处理', taskLabel(t) + '：没识别到商品，可能要登录或出现了验证码');
      if (t.empty === 1) { log('「' + taskLabel(t) + '」没识别到商品：可能要先登录，或出现了验证码。在页面上处理好后点「继续」', true); running = false; return; }
      log('仍然没识别到商品，跳过「' + taskLabel(t) + '」', true);
      return;
    }
    var site = t.site ? siteBy(t.site) : currentSite();
    var baseTarget = t.type === 'store' ? cfg.storeTarget : cfg.target;
    var ctx = {
      country: site, task: t, job: job, optional: optional, color: t.color,
      saved: t.carry || 0, backlog: [], seen: new Set(), candidates: (t.type === 'search' && t.storeCands) ? t.storeCands.slice() : [],
      target: Math.min(baseTarget, (t.carry || 0) + colorLeft(job, t)),
      source: t.type === 'store' ? '店铺' + t.storeId : t.type === 'search' ? siteLabel(site) + '搜索' : '当前页',
      label: t.type === 'search' ? t.keyword : t.type === 'store' ? '店铺' + t.storeId + (t.keyword ? '「' + t.keyword + '」' : '') : (PLAT.isSearch() ? '搜索页' : '当前页')
    };
    await collectPage(ctx);
    if (!running || skipPlat || t.type !== 'search' || !cfg.enterStore) return;
    t.storeCands = null;
    var picks = storePicks(ctx);
    if (!picks.length) {
      if ((t.storesEntered || 0) >= cfg.storeCount) log('这个关键词已进了 ' + cfg.storeCount + ' 家店（进店数量上限）');
      else log('「' + t.keyword + '」搜索结果里没有销量 ≥ ' + cfg.storeMinSales + ' 的商品，不进店（最高 ' + (ctx.maxSales || 0) + '）');
      return;
    }
    log('「' + t.keyword + '」搜索页已采完，开始进入高销量店铺（共 ' + picks.length + ' 家候选）');
    var added = 0;
    // The search page is fully collected before any store visit, so stores never send the job back to it.
    var back = {
      id: Date.now() + '-' + Math.random().toString(36).slice(2, 7),
      site: t.site, keyword: t.keyword, user: t.user, color: t.color,
      carry: ctx.saved, done: true,
      storesEntered: (t.storesEntered || 0) + picks.length,
      returnUrl: isMainSearch() ? location.href : (t.returnUrl || '')
    };
    picks.forEach(function (x) {
      job.visitedGoods.push(x.key);
      var task;
      if (PLAT.storeFromGoods) {
        var st = PLAT.storeFromGoods(x.goodsId), key = PKEY + ':' + st.storeId;
        if (job.visitedStores.indexOf(key) >= 0) return;
        job.visitedStores.push(key);
        task = storeTask(t.site, st.storeId, st.url, t.keyword, t.color);
      } else {
        task = { type: 'goods', site: t.site, goodsId: x.goodsId, url: x.productUrl, color: t.color, keyword: t.keyword };
      }
      task.back = back;
      log('高销量 ' + x.goodsId + '（' + x.salesText + '）≥ 门槛 ' + cfg.storeMinSales + ' → 进店采集');
      job.tasks.splice(job.idx + 1 + added, 0, task);
      added++;
    });
    t.storesEntered = (t.storesEntered || 0) + added;
    if (added) log('将按销量从高到低进入 ' + added + ' 个店铺，店内搜「' + t.keyword + '」采集，全部采完再进行下一个关键词');
  }
  function keepStoreCands(list) {
    return list.filter(function (x) { return !x.noMetric && x.salesCount >= cfg.storeMinSales; })
      .sort(function (a, b) { return b.salesCount - a.salesCount; }).slice(0, 20)
      .map(function (x) { return { key: x.key, goodsId: x.goodsId, salesCount: x.salesCount, salesText: x.salesText, productUrl: x.productUrl }; });
  }
  // Inside a store only the store's own search results for the keyword are collected.
  // No matching products (or no way to search the store) means: close the store and go back to the search page.
  async function runStoreTask(t, job) {
    if (t.keyword) {
      await sleep(2500);
      if (!onStoreKeywordResults(t)) {
        if (!t.storeTyped) {
          t.storeTyped = true; setJob(job);
          log('店铺 ' + t.storeId + ' 还没在搜「' + t.keyword + '」，在店内搜索框输入并搜索');
          await typeSearch(t.keyword, { store: true });
          await waitFor(function () { return onStoreKeywordResults(t); }, 8000);
        }
        if (!onStoreKeywordResults(t)) {
          log('店铺 ' + t.storeId + ' 无法在店内搜索「' + t.keyword + '」，关闭店铺，回到搜索页继续');
          return;
        }
      }
      log('已在店铺 ' + t.storeId + ' 内搜索「' + t.keyword + '」，只采搜索结果');
    }
    var matching = function () {
      return extract(true).filter(function (x) { return !t.keyword || titleMatchesKeyword(x.title, t.keyword); }).length > 0;
    };
    var found = await waitFor(function () { return noResultsText() || matching(); }, 12000) && !noResultsText() && matching();
    if (!found) {
      log('店铺 ' + t.storeId + ' 里没有「' + t.keyword + '」的商品，关闭店铺，回到搜索页继续');
      return;
    }
    var site = siteBy(t.site);
    var ctx = {
      country: site, task: t, job: job, optional: true, color: t.color,
      saved: 0, backlog: [], seen: new Set(), candidates: [],
      target: Math.min(cfg.storeTarget, colorLeft(job, t)),
      source: '店铺' + t.storeId,
      label: '店铺' + t.storeId + (t.keyword ? '「' + t.keyword + '」' : '')
    };
    await collectPage(ctx);
    if (running) log('店铺 ' + t.storeId + ' 采完（同步 ' + ctx.saved + ' 张），退出店铺');
  }
  // After a store/product detour, make sure the next stop is the search page it came from.
  function ensureReturn(t, job) {
    var b = t.back;
    if (!running || !b) return;
    var j = job.idx + 1;
    while (j < job.tasks.length && job.tasks[j].back && job.tasks[j].back.id === b.id && job.tasks[j].type !== 'search') j++;
    if (j > job.idx + 1) { log('下一家高销量店铺排队中，处理完再回到「' + b.keyword + '」搜索页'); return; }
    var nx = job.tasks[j];
    if (nx && nx.type === 'search' && nx.site === b.site && nx.keyword === b.keyword) return;
    if (b.done) return;
    job.tasks.splice(j, 0, {
      type: 'search', site: b.site, keyword: b.keyword, user: b.user, color: b.color,
      carry: b.carry, storesEntered: b.storesEntered, resumed: true, returnUrl: b.returnUrl
    });
    setJob(job);
  }
  // Store visits search the store with the same keyword that found the hit product.
  function storeTask(siteId, storeId, plainUrl, keyword, color) {
    var url = plainUrl;
    if (keyword && PLAT.storeSearch) url = PLAT.storeSearch(siteBy(siteId), storeId, keyword);
    return { type: 'store', site: siteId, storeId: storeId, url: url, plainUrl: plainUrl, keyword: keyword || '', color: color };
  }
  function storePicks(ctx) {
    var t = ctx.task, job = ctx.job;
    if (!cfg.enterStore || !t || t.type !== 'search' || !job) return [];
    var left = cfg.storeCount - (t.storesEntered || 0);
    if (left <= 0) return [];
    return ctx.candidates.slice().sort(function (a, b) { return b.salesCount - a.salesCount; })
      .filter(function (x) { return !x.noMetric && x.salesCount >= cfg.storeMinSales && job.visitedGoods.indexOf(x.key) < 0; }).slice(0, left);
  }
  async function runJob() {
    var job = getJob();
    if (job && job.v !== JOB_VERSION) { setJob(null); job = null; }
    if (!job || job.paused) { render(); return; }
    running = true; lastProgress = Date.now(); render();
    while (job.idx < job.tasks.length) {
      var t = job.tasks[job.idx];
      if (capReached()) { finishJob('今日已同步 ' + dayStats().saved + ' 张，达到每日上限 ' + cfg.dailyCap); return; }
      if (t.type !== 'store' && colorLeft(job, t) <= 0) {
        log(siteLabel(siteBy(t.site)) + ' ' + colorName(t) + 'T 已采够「服饰品类 → 每站' + (t.color === 'white' ? '白' : '黑') + ' T 采集」设定的 ' + (t.color === 'white' ? cfg.whiteCount : cfg.blackCount) + ' 张（填 0 = 不限），跳过「' + taskLabel(t) + '」');
        job.idx++; setJob(job); continue;
      }
      // Temu keyword searches start from the site's home page search box, never from inside a store.
      var viaHome = PKEY === 'temu' && t.type === 'search' && !t.returnUrl && siteBy(t.site).p === PKEY;
      // Temu redirects to the remembered country's home (e.g. US -> /ca); after one redirect, search from whatever home we land on.
      if (viaHome && !onTaskPage(t) && !t.homeTyped && isHomePage() && (currentSite().id === t.site || (t.tries || 0) > 0)) {
        t.homeTyped = true; t.navigated = true; setJob(job);
        log('在 Temu 首页搜索框输入「' + t.keyword + '」并搜索');
        await sleep(2500 + Math.random() * 1000);
        if (!(await typeSearch(t.keyword))) { location.href = searchUrl(t.site, t.keyword); return; }
        // Temu's search is an in-page route change, so this script is not reloaded: keep going on the results page.
        if (await waitFor(isMainSearch, 8000)) { await sleep(2000); continue; }
        log('搜索框提交后没进入搜索结果页，直接打开搜索网址「' + t.keyword + '」');
        location.href = searchUrl(t.site, t.keyword);
        return;
      }
      if (!onTaskPage(t)) {
        if (viaHome && !t.homeTyped) {
          t.tries = (t.tries || 0) + 1;
          if (t.tries > 3) { log('打不开 Temu 首页，跳过「' + taskLabel(t) + '」', true); job.idx++; setJob(job); continue; }
          setJob(job);
          log('回到 Temu 首页，准备搜索「' + t.keyword + '」');
          await sleep(1500 + Math.random() * 1500);
          location.href = homeUrl(t.site);
          return;
        }
        t.tries = (t.tries || 0) + 1;
        if (t.tries > 3) { log('打不开「' + taskLabel(t) + '」，跳过', true); job.idx++; setJob(job); continue; }
        t.navigated = true; setJob(job);
        log('前往：' + taskLabel(t));
        // Etsy's DataDome scores request rhythm; back-to-back page loads get the IP restricted.
        await sleep(PKEY === 'etsy' ? 8000 + Math.random() * 7000 : 1500 + Math.random() * 1500);
        location.href = taskUrl(t);
        return;
      }
      if (PKEY === 'temu' && t.site) {
        await sleep(2000);
        var wrong = temuRegionMismatch(t.site);
        if (wrong) {
          var realName = siteBy('temu-' + wrong).name, wantName = siteBy(t.site).name;
          if (cfg.autoResume) {
            var fixed = await waitHuman(t, job, '当前 Temu 是「' + realName + '」站，不是「' + wantName + '」。请点页面顶部「更改国家/地区」选「' + wantName + '」', function () { return !temuRegionMismatch(t.site); });
            if (!running) { job.paused = true; setJob(job); render(); return; }
            if (!fixed) { log('等了 30 分钟国家还没切换，跳过「' + taskLabel(t) + '」', true); job.idx++; setJob(job); continue; }
            t.navigated = true; setJob(job);
            log('国家已切换到「' + wantName + '」，重新打开搜索页');
            location.href = taskUrl(t);
            return;
          }
          notify('Temu 国家不对', '当前是「' + realName + '」站，需要切换到「' + wantName + '」');
          job.paused = true; t.tries = 0; t.navigated = false; setJob(job); running = false;
          log('当前 Temu 实际是「' + realName + '」站，不是你选的「' + wantName + '」。Temu 的国家记在账号/浏览器里，脚本改不了网址切换。请点页面顶部语言旁的「更改国家/地区」→ 选「' + wantName + '」，切好后点面板「继续」', true);
          render();
          return;
        }
      }
      log('开始：' + taskLabel(t) + '（' + (job.idx + 1) + '/' + job.tasks.length + '）');
      lastProgress = Date.now();
      await runTask(t, job);
      if (!running) { job.paused = true; setJob(job); render(); return; }
      if (skipPlat) {
        var gone = skipPlat, from = job.idx;
        skipPlat = '';
        while (job.idx < job.tasks.length && taskPlat(job.tasks[job.idx]) === gone) job.idx++;
        log('已跳过 ' + (job.idx - from) + ' 个「' + (PNAMES[gone] || gone) + '」任务' + (job.idx < job.tasks.length ? '，下一个：' + taskLabel(job.tasks[job.idx]) : ''));
        setJob(job); render();
        continue;
      }
      job.idx++; setJob(job); render();
    }
    finishJob('全部任务完成');
  }
  function finishJob(reason) {
    setJob(null); running = false; queue.length = 0;
    log(reason + '，可以导出 CSV / 日报');
    notify('灵图采集结束', reason + '\n' + reportText(today()), { sound: false, force: true });
    render();
  }
  // Unattended mode: alert the user, keep the job alive, and continue on its own once the page is fixed.
  async function waitHuman(t, job, what, check, mins) {
    mins = mins || 30;
    waitingHuman = true; t.tries = 0; setJob(job); render();
    log(what + '。已提醒你，处理好后会自动继续（最多等 ' + mins + ' 分钟）', true);
    notify('采集需要人工处理', siteLabel(currentSite()) + '：' + what);
    var end = Date.now() + mins * 60000, ok = false;
    while (running && Date.now() < end) {
      await sleep(8000);
      lastProgress = Date.now();
      if (check()) { ok = true; break; }
    }
    waitingHuman = false; render();
    if (ok) log('检测到已处理，自动继续');
    return ok;
  }
  function splitKeywords(s) {
    var out = [];
    String(s || '').split(/[|｜\n;；]+/).forEach(function (k) {
      k = k.replace(/[\s\u3000\u00a0]+/g, ' ').replace(/^["'“”‘’]+|["'“”‘’]+$/g, '').trim();
      if (k && out.indexOf(k) < 0) out.push(k);
    });
    return out;
  }
  // ---------- color phases: black only / white only / black N then white N per site ----------
  function colorOf(ctx) { return (ctx && ctx.color) || (cfg.colorMode === 'white' ? 'white' : 'black'); }
  function colorName(x) {
    var white = colorOf(x) === 'white';
    if (cfg.category === 'washed') return white ? '水洗白/米白色' : '水洗黑/炭灰色';
    return white ? '白色' : '黑色';
  }
  function colorKey(t) { return t && t.site && t.color ? t.site + ':' + t.color : ''; }
  function colorLeft(job, t) {
    if (colorModeNow() !== 'rotate' || !t.color || !job) return Infinity;
    var limit = t.color === 'white' ? cfg.whiteCount : cfg.blackCount;
    if (!limit) return Infinity;
    return limit - ((job.colorSaved || {})[colorKey(t)] || 0);
  }
  function toWhite(k) {
    var out = k;
    TO_WHITE.forEach(function (p) { out = out.replace(new RegExp(p[0], 'gi'), p[1]); });
    return out === k && !WHITE_RE.test(k) ? 'white ' + k : out;
  }
  function currentKeyword() {
    if (!PLAT.isSearch()) return '';
    var u = new URL(location.href), p = u.searchParams;
    var k = p.get('search_key') || p.get('q') || p.get('k') || p.get('keyword') || '';
    if (!k) {
      var m = location.pathname.match(/\/pdsearch\/([^/]+)/) || location.pathname.match(/\/w\/wholesale-([^/.]+)\.html/);
      if (m) { try { k = decodeURIComponent(m[1]); } catch (e) { k = m[1]; } k = k.replace(/-/g, ' '); }
    }
    return k.trim();
  }
  // ---------- keywords: one shared list, auto-translated into each selected site's language ----------
  function needsTrans(kw, s) {
    if (s.lang === '英文') return !/^[\x00-\x7f]+$/.test(kw);
    if (s.lang === '繁体中文') return !/[\u4e00-\u9fff]/.test(kw);
    return true;
  }
  // Offline fallback so Chinese keywords still work on English sites without a Gemini key.
  var ZH_EN = [
    ['纯白色', 'white'], ['纯黑色', 'black'], ['黑色', 'black'], ['白色', 'white'], ['黑', 'black'], ['白', 'white'],
    ['短袖', 'short sleeve'], ['长袖', 'long sleeve'], ['圆领', 'crew neck'], ['宽松', 'oversized'], ['纯棉', 'cotton'],
    ['印花', 'graphic'], ['图案', 'graphic'], ['字母', 'letter print'], ['文字', 'text print'], ['复古', 'vintage'], ['搞笑', 'funny'],
    ['幽默', 'funny'], ['潮流', 'streetwear'], ['街头', 'streetwear'], ['骷髅', 'skull'], ['动漫', 'anime'], ['卡通', 'cartoon'],
    ['摇滚', 'rock'], ['乐队', 'band'], ['健身', 'gym'], ['猫', 'cat'], ['狗', 'dog'], ['龙', 'dragon'], ['老鹰', 'eagle'],
    ['美国', 'american'], ['国旗', 'flag'], ['摩托', 'motorcycle'], ['汽车', 'car'], ['钓鱼', 'fishing'], ['游戏', 'gaming'],
    ['T恤衫', 't shirt'], ['T恤', 't shirt'], ['t恤', 't shirt'], ['体恤', 't shirt'], ['衬衫', 't shirt'], ['上衣', 'top'],
    ['男士', 'men'], ['男款', 'men'], ['男装', 'men'], ['男', 'men'], ['女士', 'women'], ['女款', 'women'], ['女', 'women']
  ];
  function localZhToEn(kw) {
    var s = kw;
    ZH_EN.forEach(function (p) { s = s.split(p[0]).join(' ' + p[1] + ' '); });
    s = s.replace(/[\u4e00-\u9fff，、]+/g, ' ').replace(/\s+/g, ' ').trim();
    var words = s.split(' '), out = [];
    words.forEach(function (w) { if (w && out.indexOf(w) < 0) out.push(w); });
    s = out.join(' ').replace(/\b(men|women)\b(.*)$/, '$2 $1').replace(/\s+/g, ' ').trim();
    return s || kw;
  }
  async function translateMany(pairs) {
    var cache = GM_getValue('kwTrans', {}), out = {}, miss = [];
    pairs.forEach(function (p) {
      var key = p.lang + '|' + p.kw;
      if (cache[key]) out[key] = cache[key];
      else if (!miss.some(function (m) { return m.lang + '|' + m.kw === key; })) miss.push(p);
    });
    if (!miss.length || !cfg.kwTranslate) return out;
    if (!cfg.useAi) { log('Gemini已关闭，关键词不翻译，外语站点直接用原词搜索'); return out; }
    if (!cfg.gemKey) { log('没填Gemini API Key，关键词不会自动翻译，外语站点会直接用原词搜索', true); return out; }
    log('正在用Gemini把 ' + miss.length + ' 个关键词翻译成各站点语言…');
    try {
      var r = await askAi('把下面的电商搜索关键词翻译成指定语言。要求：译成当地买家在 Temu / Amazon 搜索框里真实会输入的简短说法，保留颜色、印花/图案、服饰品类（T 恤 / 水洗做旧 T 恤 / 棉马甲 / 棉服外套）、男女含义，水洗/acid wash 不能译成普通 T 恤；不要加品牌、引号、解释；已经是该语言的原样返回。\n' +
        miss.map(function (p, i) { return i + '. [' + p.lang + '] ' + p.kw; }).join('\n') +
        '\n只返回 JSON：{"items":[{"i":序号,"t":"译文"}]}');
      (r.items || []).forEach(function (it) {
        var p = miss[+it.i], tr = splitKeywords(it.t)[0];
        if (p && tr) { cache[p.lang + '|' + p.kw] = tr; out[p.lang + '|' + p.kw] = tr; }
      });
      GM_setValue('kwTrans', cache);
    } catch (e) { log('关键词翻译失败，用原词搜索：' + e.message, true); }
    return out;
  }
  // Every site has its own keyword list; a site left empty uses its built-in local-language keyword.
  // Keywords belong to a platform (Temu, SHEIN …); scope may be a platform key or a site id.
  function platOf(scope) { return PNAMES[scope] ? scope : siteBy(scope).p; }
  function platSites(p) { return SITES.filter(function (s) { return s.p === p; }); }
  function platList() { return Object.keys(PNAMES).filter(function (p) { return platSites(p).length; }); }
  // 纯棉T keeps the original per-platform lists; every other category has its own lists.
  function kwStore() { return cfg.category === 'cotton' ? cfg.platKws : (cfg.catKws[cfg.category] = cfg.catKws[cfg.category] || {}); }
  function getScopeKws(scope) { return kwStore()[platOf(scope)] || ''; }
  function setScopeKws(scope, text) {
    kwStore()[platOf(scope)] = splitKeywords(text).join('\n');
    save(); refreshKwBox();
  }
  function builtinKws(id) {
    if (cfg.category !== 'cotton') return cat().kws[cfg.gender === 'women' ? 'women' : 'men'].slice();
    var s = PNAMES[id] ? platSites(id)[0] : siteBy(id); return splitKeywords(s[cfg.gender] || s.men);
  }
  function siteKws(id) { var own = splitKeywords(getScopeKws(id)); return own.length ? own : builtinKws(id); }
  function refreshKwBox() {
    var box = typeof host !== 'undefined' && host ? $('myKeywords') : null;
    if (!box) return;
    var p = platOf(cfg.kwScope);
    box.value = getScopeKws(p);
    box.placeholder = '留空 = 自动用' + PNAMES[p] + '各国站点的当地默认词，例如：' + builtinKws(p).join(' / ');
    var info = $('kwScopeInfo');
    if (info) {
      var langs = {};
      platSites(p).filter(function (s) { return cfg.sites[s.id].on; }).forEach(function (s) { (langs[s.lang] = langs[s.lang] || []).push(s.name); });
      var parts = Object.keys(langs).map(function (l) { return l + '（' + langs[l].join('、') + '）'; });
      info.textContent = PNAMES[p] + ' 所有国家共用这一份关键词，搜索时自动翻译成当地语言。' + (parts.length ? '已选站点：' + parts.join('；') : '还没勾选 ' + PNAMES[p] + ' 的站点');
    }
  }
  function fallbackTrans(k, s) { return /[\u4e00-\u9fff]/.test(k) && !/中文|日文/.test(s.lang) ? localZhToEn(k) : k; }
  function copyScopeToOthers() {
    var p = platOf(cfg.kwScope), kws = siteKws(p), n = 0;
    platList().forEach(function (x) {
      if (x !== p && platSites(x).some(function (s) { return cfg.sites[s.id].on; })) { cfg.platKws[x] = kws.join('\n'); n++; }
    });
    save(); refreshKwBox();
    log(n ? '已把「' + PNAMES[p] + '」的 ' + kws.length + ' 个关键词复制到 ' + n + ' 个已勾选站点的网站，搜索时各国自动翻译' : '没有其他已勾选站点的网站', !n);
  }
  async function buildTasks(only) {
    var on = SITES.filter(function (s) { return (only ? only.indexOf(s.id) >= 0 : cfg.sites[s.id].on) && siteKws(s.id).length; });
    if (!on.length) return [];
    var cm = colorModeNow(), colors = cm === 'rotate' ? ['black', 'white'] : [cm === 'white' ? 'white' : 'black'];
    var srcOf = {};
    on.forEach(function (s) {
      var kws = siteKws(s.id);
      srcOf[s.id] = {};
      colors.forEach(function (c) { srcOf[s.id][c] = c === 'white' ? splitKeywords(kws.map(toWhite).join('\n')) : kws; });
    });
    var pairs = [];
    on.forEach(function (s) { colors.forEach(function (c) { srcOf[s.id][c].forEach(function (k) { if (needsTrans(k, s)) pairs.push({ kw: k, lang: s.lang }); }); }); });
    var tr = await translateMany(pairs), tasks = [];
    on.forEach(function (s) {
      colors.forEach(function (c) {
        var seen = [];
        srcOf[s.id][c].forEach(function (k) {
          var kk = needsTrans(k, s) ? (tr[s.lang + '|' + k] || fallbackTrans(k, s)) : k;
          if (seen.indexOf(kk.toLowerCase()) >= 0) return;
          seen.push(kk.toLowerCase());
          tasks.push({ type: 'search', site: s.id, keyword: kk, src: k, color: c });
        });
      });
    });
    return tasks;
  }
  function noResultsText() {
    var txt = ((document.body && document.body.innerText) || '').slice(0, 30000);
    return /没有[“"「].{0,80}[”"」]的结果|没有找到相关|No results for|0 results for|couldn.t find any|did not match any|Keine Ergebnisse|Aucun résultat|Nessun risultato|No se encontraron|No hay resultados|Nenhum resultado|検索結果がありません|一致する商品はありません|ไม่พบสินค้า|Không tìm thấy|Tidak ditemukan/i.test(txt);
  }
  // Types into the site's own search box like a person would (some sites only return results this way).
  async function typeSearch(kw, opts) {
    var W = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
    var inStore = !!(opts && opts.store);
    // Site-wide searches never type into a store/product page's box (that would search inside the store).
    if (!inStore && !isMainSearch() && !isHomePage()) {
      log('当前在店铺/商品页，不在店内搜索，先回首页再搜「' + kw + '」');
      location.href = homeUrl(currentSite().id);
      return true;
    }
    var STORE_BOX = /本店|店内|店铺|this store|in store|this shop|in shop|im shop|dans la boutique|nel negozio|en la tienda|search .*shop|search all/i;
    var sel = 'input[type="search"], input[name="search_key"], input[name="q"], input[name="k"], input[name="keyword"], input[name="search_query"], input[name="field-keywords"], input[id*="search" i], input[class*="search" i], input[placeholder]';
    var boxes = Array.prototype.filter.call(document.querySelectorAll(sel), function (el) {
      if (host.contains(el) || el.type === 'hidden' || el.type === 'checkbox') return false;
      var r = el.getBoundingClientRect();
      return r.width > 80 && r.height > 15 && (inStore ? r.top < W.innerHeight : r.top < 320);
    });
    var isStoreBox = function (el) { return STORE_BOX.test((el.placeholder || '') + ' ' + (el.getAttribute('aria-label') || '') + ' ' + (el.className || '')); };
    var inp = inStore ? (boxes.find(isStoreBox) || null) : boxes.find(function (el) { return !isStoreBox(el); });
    if (!inp && inStore) { log('店铺页没找到店内搜索框', true); return false; }
    if (!inp) { log('页面上没找到搜索框', true); return false; }
    // Events must be built with the page's own constructors, or the site's framework ignores them.
    var Ev = W.Event || Event, KEv = W.KeyboardEvent || KeyboardEvent, IEv = W.InputEvent || Ev;
    var setter = Object.getOwnPropertyDescriptor((W.HTMLInputElement || HTMLInputElement).prototype, 'value').set;
    var fire = function (el, type, C, init) { try { el.dispatchEvent(new C(type, init)); } catch (e) { el.dispatchEvent(new Ev(type, { bubbles: true })); } };
    var startHref = location.href;
    var submitted = function () { return location.href !== startHref || (hrefHas(kw) && PLAT.isSearch()); };
    var waitNav = async function (ms) { var end = Date.now() + ms; while (Date.now() < end) { if (submitted()) return true; await sleep(250); } return submitted(); };

    inp.scrollIntoView({ block: 'center' });
    inp.click(); inp.focus();
    inp.select && inp.select();
    var typed = false;
    try { typed = document.execCommand('selectAll', false) && document.execCommand('insertText', false, kw); } catch (e) { typed = false; }
    if (!typed || inp.value !== kw) {
      setter.call(inp, '');
      fire(inp, 'input', IEv, { bubbles: true, inputType: 'deleteContentBackward' });
      for (var c = 0; c < kw.length; c++) {
        setter.call(inp, kw.slice(0, c + 1));
        fire(inp, 'input', IEv, { bubbles: true, data: kw[c], inputType: 'insertText' });
        await sleep(20 + Math.random() * 40);
      }
    }
    fire(inp, 'change', Ev, { bubbles: true });
    await sleep(700);
    if (inp.value !== kw) { setter.call(inp, kw); fire(inp, 'input', IEv, { bubbles: true }); await sleep(300); }

    // 1) press Enter
    ['keydown', 'keypress', 'keyup'].forEach(function (type) {
      fire(inp, type, KEv, { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, charCode: type === 'keypress' ? 13 : 0, bubbles: true, cancelable: true, composed: true });
    });
    if (await waitNav(3000)) return true;

    // 2) click the magnifier button (skip the clear "x" button, which would wipe the text)
    if (inp.value !== kw) { setter.call(inp, kw); fire(inp, 'input', IEv, { bubbles: true }); await sleep(300); }
    var ir = inp.getBoundingClientRect(), best = null, box = inp.parentElement;
    for (var i = 0; i < 5 && box && !best; i++, box = box.parentElement) {
      var cands = Array.prototype.filter.call(box.querySelectorAll('button, [type="submit"], [role="button"], [class*="search" i][class*="btn" i], [class*="search" i][class*="icon" i], svg'), function (el) {
        if (host.contains(el) || el === inp || el.contains(inp)) return false;
        var s = ((el.getAttribute('aria-label') || '') + ' ' + (el.className && el.className.baseVal != null ? el.className.baseVal : el.className || '') + ' ' + (el.title || '')).toLowerCase();
        if (/clear|close|delete|清除|删除|remove/.test(s)) return false;
        var r = el.getBoundingClientRect();
        return r.width >= 16 && r.height >= 16 && r.width < 160 && Math.abs((r.top + r.height / 2) - (ir.top + ir.height / 2)) < ir.height && r.left > ir.left + ir.width * 0.6;
      });
      if (cands.length) best = cands.sort(function (a, b) { return b.getBoundingClientRect().right - a.getBoundingClientRect().right; })[0];
    }
    if (best) {
      var clickEl = best.closest('button, [role="button"], a, div') || best;
      ['pointerdown', 'mousedown', 'pointerup', 'mouseup'].forEach(function (type) {
        fire(clickEl, type, /pointer/.test(type) ? (W.PointerEvent || W.MouseEvent || Ev) : (W.MouseEvent || Ev), { bubbles: true, cancelable: true, composed: true, view: W, button: 0 });
      });
      clickEl.click();
      if (await waitNav(4000)) return true;
    }

    // 3) submit the form
    var form = inp.closest('form');
    if (form) {
      try { if (form.requestSubmit) form.requestSubmit(); else form.submit(); } catch (e) {}
      if (await waitNav(4000)) return true;
    }

    // 4) last resort: open the site's search URL directly
    log('搜索框没能提交，改为直接打开搜索网址「' + kw + '」');
    try {
      var u = searchUrl(currentSite().id, kw);
      if (u) { location.href = u; return true; }
    } catch (e) {}
    return false;
  }
  // The keyword the user already searched on this page goes first, then the built-in keywords.
  function withUserFirst(tasks) {
    var kw = cfg.userFirst ? currentKeyword() : '';
    if (!kw) return tasks;
    var sid = currentSite().id;
    var color = WHITE_RE.test(kw) ? 'white' : BLACK_RE.test(kw) ? 'black' : (cfg.colorMode === 'white' ? 'white' : 'black');
    var low = kw.toLowerCase();
    tasks = tasks.filter(function (t) { return !(t.site === sid && String(t.keyword).toLowerCase() === low); });
    tasks.unshift({ type: 'search', site: sid, keyword: kw, color: color, user: true, navigated: false });
    log('先重新搜索你当前的「' + kw + '」，搜出结果后再采集，采完再用内置关键词');
    return tasks;
  }
  function startJob(tasks) {
    setJob({ v: JOB_VERSION, tasks: tasks, idx: 0, paused: false, visitedGoods: [], visitedStores: [] });
    runJob();
  }
  function pause() { running = false; var j = getJob(); if (j) { j.paused = true; setJob(j); } render(); }

  async function genKeywords() {
    var men = cfg.gender === 'men', scope = platOf(cfg.kwScope), pname = PNAMES[scope], have = siteKws(scope);
    log('正在让Gemini为 ' + pname + ' 想更多关键词（搜索时会自动翻译成各国语言）…');
    var r = await askAi('我做跨境电商，在 ' + pname + ' 上要搜索' + (men ? '男士' : '女士') + cat().zh + '的爆款图案。我已有这些关键词：' + have.join('；') +
      '。请再给 5 个买家真实会在搜索框输入的英文关键词，彼此说法不同，都要表达「' + cat().zh + ' + ' + (men ? '男' : '女') + '」，必须带具体图案主题，不要纯色/素色/plain/solid/blank，不要品牌、IP、儿童' + (cat().tee ? '、长袖、卫衣' : '') + (cfg.category === 'cotton' ? '、水洗/acid wash/vintage wash' : '') + '。只返回 JSON：{"keywords":["..."]}');
    var list = splitKeywords(have.concat(r.keywords || []).join('\n'));
    setScopeKws(scope, list.join('\n'));
    log(pname + ' 关键词共 ' + list.length + ' 个');
  }
  // ---------- random black / white tee keywords: built locally (free), never repeats across runs ----------
  var KW_PARTS = {
    black: ['black', 'jet black', 'all black', 'black graphic'],
    white: ['white', 'bright white', 'white graphic', 'off white'],
    garment: ['t shirt', 't-shirt', 'tee', 'graphic tee', 'crew neck tee', 'short sleeve tee', 'cotton tee', 'oversized tee', 'casual tee', 'summer tee'],
    style: ['graphic', 'print', 'printed', 'design', 'pattern'],
    theme: ['funny', 'vintage', 'retro', 'skull', 'gothic', 'streetwear', 'sarcastic', 'motivational quote', 'gym', 'fishing', 'hunting', 'camping',
      'dad joke', 'rock', 'biker', 'american flag', 'patriotic', 'cat', 'dog', 'horror', 'halloween', 'christmas', 'faith', 'bible verse', 'eagle',
      'wolf', 'dragon', 'floral', 'geometric', 'minimalist', 'abstract', 'sunset', 'mountain', 'surf', 'beach', 'gaming', 'math', 'science', 'coffee',
      'beer', 'bbq', 'cowboy', 'western', 'tattoo style', 'grunge', 'y2k', '90s', 'cartoon', 'meme', 'lion', 'tiger', 'butterfly', 'rose', 'cross',
      'samurai', 'space', 'alien', 'astronaut', 'skateboard', 'motorcycle', 'car', 'guitar', 'wildlife', 'bear', 'snake', 'mushroom', 'dinosaur',
      'pirate', 'viking', 'anchor', 'compass', 'tropical', 'palm tree', 'sun and moon', 'zodiac', 'tarot', 'line art', 'word art', 'letter print'],
    men: ['men', 'mens', 'for men', 'male', 'guys'],
    women: ['women', 'womens', 'for women', 'ladies', 'female']
  };
  var KW_SHAPES = [
    ['color', 'theme', 'style', 'garment', 'gender'],
    ['theme', 'color', 'garment', 'gender'],
    ['color', 'garment', 'theme', 'style', 'gender'],
    ['gender', 'color', 'theme', 'style', 'garment'],
    ['color', 'theme', 'garment', 'gender'],
    ['theme', 'style', 'color', 'garment', 'gender']
  ];
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function kwKey(k) {
    return String(k).toLowerCase().replace(/t-shirt|t shirt|tshirt/g, 'tee').split(/[^a-z0-9]+/).filter(Boolean).sort().join(' ');
  }
  function randomKeywords(n, colorPref, gender) {
    var hist = GM_getValue('kwHistory', []), seen = {}, out = [];
    hist.forEach(function (k) { seen[k] = 1; });
    splitKeywords(getScopeKws(cfg.kwScope)).forEach(function (k) { seen[kwKey(k)] = 1; });
    for (var tries = 0; out.length < n && tries < n * 80; tries++) {
      var c = cat(), color = !c.color.white ? 'black' : colorPref === 'both' ? (out.length % 2 ? 'white' : 'black') : colorPref;
      var parts = {
        color: pick(c.color[color]), garment: pick(c.garment), style: pick(KW_PARTS.style),
        theme: pick(KW_PARTS.theme), gender: pick(KW_PARTS[gender === 'women' ? 'women' : 'men'])
      };
      if (/graphic|print/.test(parts.garment) || /print|letter|word art|line art/.test(parts.theme)) parts.style = '';
      var kw = pick(KW_SHAPES).map(function (p) { return parts[p]; }).filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
      var key = kwKey(kw);
      if (seen[key]) continue;
      seen[key] = 1; out.push(kw); hist.push(key);
    }
    GM_setValue('kwHistory', hist.slice(-20000));
    return out;
  }
  function scopeName(scope) { return PNAMES[platOf(scope)]; }
  function addRandomKeywords(n, scope) {
    var prev = cfg.kwScope;
    if (scope) cfg.kwScope = scope;
    var list = randomKeywords(n || cfg.kwRandCount || 10, cfg.kwRandColor || 'both', cfg.gender);
    var target = cfg.kwScope;
    cfg.kwScope = prev;
    if (!list.length) { log('能组合的新词已经用完了，点「清空生成记录」后可重新生成', true); return 0; }
    setScopeKws(target, splitKeywords(getScopeKws(target)).concat(list).join('\n'));
    var total = GM_getValue('kwHistory', []).length;
    log('「' + scopeName(target) + '」新生成 ' + list.length + ' 个不重复关键词（累计 ' + total + ' 个）：' + list.slice(0, 4).join(' / ') + (list.length > 4 ? ' …' : ''));
    return list.length;
  }
  async function previewKeywords() {
    var tasks = await buildTasks();
    if (!tasks.length) { log('请先填写关键词并勾选站点', true); return; }
    var bySite = {};
    tasks.forEach(function (t) { (bySite[t.site] = bySite[t.site] || []).push(t.keyword); });
    Object.keys(bySite).forEach(function (id) { log(siteLabel(siteBy(id)) + '：' + bySite[id].join(' / ')); });
  }

  // Stalled page (blank, frozen, endless spinner): reload; the saved job resumes where it left off.
  setInterval(function () {
    if (netOffline) { lastProgress = Date.now(); return; }
    if (!running || waitingHuman || resting || Date.now() - lastProgress < 6 * 60000) return;
    var j = getJob(), t = j && j.tasks[j.idx];
    if (!t) return;
    t.reloads = (t.reloads || 0) + 1;
    if (t.reloads > 2) { log('「' + taskLabel(t) + '」连续卡住，跳到下一个任务', true); j.idx++; }
    else { log('6 分钟没有进展，刷新页面后自动续采', true); t.navigated = true; }
    running = false;
    setJob(j);
    location.reload();
  }, 30000);

  // Schedule + daily report. Needs this Chrome open with at least one platform tab.
  setInterval(function () {
    var hm = nowHM(), d = today(), rt = normTime(cfg.reportTime);
    if (rt && hm >= rt && GM_getValue('reportedDay', '') !== d) {
      GM_setValue('reportedDay', d);
      notify('灵图采集日报 ' + d, reportText(d), { sound: false, force: true });
      log('已发送今日日报');
    }
    if (getJob()) return;
    String(cfg.schedule || '').split(/[,，\s]+/).map(normTime).filter(Boolean).forEach(async function (slot) {
      var key = d + ' ' + slot, diff = toMin(hm) - toMin(slot);
      if (diff < 0 || diff > 15) return;
      var ran = GM_getValue('schedRan', {});
      if (ran[key] || getJob()) return;
      ran[key] = 1;
      Object.keys(ran).forEach(function (k) { if (k.slice(0, 10) !== d) delete ran[k]; });
      GM_setValue('schedRan', ran);
      if (capReached()) { log('定时 ' + slot + '：今日已达上限，不开工'); return; }
      if (!preflight()) return;
      var tasks = await buildTasks();
      if (!tasks.length || getJob()) return;
      log('定时开工 ' + slot + '：共 ' + tasks.length + ' 个搜索任务');
      notify('定时采集开始', slot + ' 开始，共 ' + tasks.length + ' 个搜索任务', { sound: false, force: true });
      startJob(tasks);
    });
  }, 20000);

  async function recommendSites() {
    var list = SITES.map(function (s) { return s.id + '=' + siteLabel(s); }).join('，');
    log('正在问Gemini哪些平台和国家黑色印花 T 恤卖得好…');
    var r = await askAi('我做跨境电商，卖' + (cfg.gender === 'men' ? '男士' : '女士') + '黑色印花短袖 T 恤，想去销量高的平台和国家站点采集爆款图案。请从这些站点里推荐 5-8 个黑色印花 T 恤需求最大的：' + list + '。只返回 JSON：{"sites":["站点代码"],"reason":"一句话中文原因"}');
    var ids = (r.sites || r.countries || []).map(function (x) { return String(x).toLowerCase(); });
    SITES.forEach(function (s) { cfg.sites[s.id].on = ids.indexOf(s.id) >= 0; });
    if (!ids.some(function (id) { return cfg.sites[id]; })) cfg.sites['temu-us'].on = true;
    save(); syncSites();
    log('Gemini推荐：' + ids.filter(function (id) { return cfg.sites[id]; }).map(function (id) { return siteLabel(siteBy(id)); }).join('、') + (r.reason ? '。' + r.reason : ''));
  }
  function localDay(iso) {
    var t = new Date(iso);
    return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0');
  }
  function exportCsv(todayOnly) {
    records = GM_getValue('records', []);
    var day = today();
    var list = todayOnly === true ? records.filter(function (r) { return r.time && localDay(r.time) === day; }) : records;
    if (!list.length) { log(todayOnly === true ? '今天还没有采集记录' : '还没有采集记录', true); return; }
    var cols = ['status', 'reason', 'country', 'source', 'goodsId', 'title', 'cleanTitle', 'sales', 'salesCount', 'productUrl', 'imageUrl', 'files', 'time'];
    var head = ['状态', '原因/备注', '平台站点', '来源', '商品ID', '原标题', '清洗后标题', '销量', '销量数值', '商品链接', '图片链接', '文件', '时间'];
    var rows = [head.join(',')].concat(list.map(function (r) { return cols.map(function (k) { return '"' + String(r[k] == null ? '' : r[k]).replace(/"/g, '""') + '"'; }).join(','); }));
    var url = URL.createObjectURL(new Blob(['\ufeff' + rows.join('\n')], { type: 'text/csv' }));
    GM_download({ url: url, name: '爆款图案/采集记录_' + (todayOnly === true ? '今日_' : '') + today() + '.csv', saveAs: false, onload: function () { URL.revokeObjectURL(url); } });
  }

  // ---------- panel ----------
  var C = { bg: '#161616', panel: '#202020', line: '#343434', text: '#f1f1ec', dim: '#a3a39c', blue: '#2f55e4', red: '#ff5c5c', green: '#3ee07a', yellow: '#ffd23f', cyan: '#4fd8ff' };
  var inputCss = 'width:100%;box-sizing:border-box;padding:5px 7px;border-radius:5px;border:1px solid ' + C.line + ';background:' + C.panel + ';color:inherit;font:inherit';
  var btnCss = 'flex:1;padding:7px;border-radius:6px;border:1px solid ' + C.line + ';background:' + C.panel + ';color:inherit;cursor:pointer;font:inherit';
  var linkCss = 'background:none;border:0;color:' + C.dim + ';cursor:pointer;padding:0;font:inherit;text-decoration:underline';
  function field(label, inner) { return '<label style="display:block;flex:1;margin-bottom:6px">' + label + inner + '</label>'; }
  function input(k, attrs) { return '<input data-k="' + k + '" ' + (attrs || '') + ' style="' + inputCss + '">'; }
  function check(k, label) { return '<label style="display:flex;gap:6px;align-items:center;margin-bottom:5px"><input data-k="' + k + '" type="checkbox">' + label + '</label>'; }
  function row(a, b) { return '<div style="display:flex;gap:8px">' + a + b + '</div>'; }
  function tabBtn(k, label) { return '<button data-tab="' + k + '" style="flex:1;padding:5px 0;border:0;border-bottom:2px solid transparent;background:none;color:inherit;cursor:pointer;font:inherit">' + label + '</button>'; }
  function hint(t) { return '<p style="margin:2px 0 8px;font-size:11px;color:' + C.dim + '">' + t + '</p>'; }

  var siteRows = Object.keys(PLATFORMS).map(function (p) {
    var rows = SITES.filter(function (s) { return s.p === p; }).map(function (s) {
      return '<label style="display:flex;gap:5px;align-items:center;width:50%;box-sizing:border-box;margin-bottom:4px;cursor:pointer"><input type="checkbox" data-c="' + s.id + '">' + s.name + ' <span style="font-size:11px;color:' + C.dim + '">' + s.lang + '</span></label>';
    }).join('');
    return '<details data-plat="' + p + '" style="margin-bottom:6px;border-bottom:1px solid ' + C.line + ';padding-bottom:4px"><summary style="cursor:pointer;padding:3px 0"><strong>' + PNAMES[p] + '</strong> <span data-pc="' + p + '" style="font-size:11px;color:' + C.dim + '"></span></summary>' +
      '<div style="display:flex;gap:10px;font-size:11px;margin:2px 0 4px"><button data-all="' + p + '" style="' + linkCss + '">全选</button><button data-none="' + p + '" style="' + linkCss + '">全不选</button></div>' +
      '<div style="display:flex;flex-wrap:wrap">' + rows + '</div></details>';
  }).join('');

  // SHEIN enforces Trusted Types; a raw innerHTML string throws there and the panel never appears.
  var ttPolicy = null;
  try { if (window.trustedTypes && trustedTypes.createPolicy) ttPolicy = trustedTypes.createPolicy('lingtuCollector', { createHTML: function (x) { return x; } }); } catch (e) {}
  function safeHTML(x) { return ttPolicy ? ttPolicy.createHTML(x) : x; }
  var host = document.createElement('div');
  host.setAttribute('style', 'position:fixed;top:0;right:0;height:100vh;max-height:100vh;overflow:hidden;z-index:2147483647;width:350px;box-sizing:border-box;display:flex;flex-direction:column;background:' + C.bg + ';color:' + C.text + ';font:13px/1.5 system-ui,"PingFang SC","Microsoft YaHei",sans-serif;border-radius:10px 0 0 10px;box-shadow:-10px 0 30px rgba(0,0,0,.35);padding:14px');
  host.innerHTML = safeHTML(
    '<div data-k="drag" style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin:-14px -14px 8px;padding:10px 14px 6px;user-select:none;flex-shrink:0">' +
      '<strong style="font-size:14px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">爆款图案采集 → 灵图 · ' + PNAMES[PKEY] + ' <span style="color:' + C.dim + ';font-weight:400;font-size:12px">v' + SCRIPT_VERSION + '</span></strong>' +
      '<span style="display:flex;align-items:center;gap:6px;flex-shrink:0">' +
        '<button data-k="reload" title="装了新版本后点这里刷新页面，让新版本生效" style="background:' + C.green + ';border:0;color:#111;border-radius:6px;padding:3px 10px;cursor:pointer;font-size:12px;font-weight:600">刷新版本</button>' +
        '<button data-k="min" aria-label="收起" style="background:none;border:0;color:' + C.dim + ';cursor:pointer;font-size:16px">–</button>' +
      '</span></div>' +
    '<div data-k="body" style="flex:1;min-height:0;display:flex;flex-direction:column">' +
      '<div style="display:flex;margin-bottom:10px;border-bottom:1px solid ' + C.line + '">' + tabBtn('main', '采集') + tabBtn('country', '站点') + tabBtn('filter', '过滤') + tabBtn('auto', '自动') + tabBtn('api', 'AI/去重') + '</div>' +
      '<div data-k="scroll" style="flex:1 1 0;min-height:0;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;padding-right:6px;scrollbar-width:thin">' +
        '<div data-pane="main">' +
          row(field('最低销量/评价数', input('minSales', 'type="number" min="1"')), field('每次搜索采集', input('target', 'type="number" min="1"'))) +
          row(field('卖', '<select data-k="gender" style="' + inputCss + '"><option value="men">男装</option><option value="women">女装</option></select>'), field('进店数量', input('storeCount', 'type="number" min="0"'))) +
          row(field('每家店采集', input('storeTarget', 'type="number" min="1"')), field('最多翻页', input('maxPages', 'type="number" min="1"'))) +
          row(field('反爬失败几次就换站', input('botRetries', 'type="number" min="1"')), field('每次等人工验证(分钟)', input('botWait', 'type="number" min="1"'))) +
          row(field('连续几个不可用就换词（0=不限）', input('badRunMax', 'type="number" min="0"')), '') +
          check('userFirst', '把我当前搜索框里的关键词排在第一个（也会先重新搜索再采）') +
          check('enterStore', '高销量商品自动进店铺采集，采完退出店铺继续') +
          row(field('进店销量门槛（≥）', input('storeMinSales', 'type="number" min="0"')), '<span style="flex:1"></span>') +
          '<div style="border-top:1px solid ' + C.line + ';margin:6px 0;padding-top:6px"><strong>服饰品类</strong></div>' +
          field('品类', '<select data-k="category" style="' + inputCss + '">' + Object.keys(CATS).map(function (k) { return '<option value="' + k + '">' + CATS[k].name + '</option>'; }).join('') + '</select>') +
          '<div data-k="catInfo" style="font-size:11px;color:' + C.dim + ';margin:-4px 0 8px"></div>' +
          check('blackOnly', '只要指定颜色款（按品类 / 颜色模式过滤）') +
          field('颜色模式（所有品类通用）', '<select data-k="colorMode" style="' + inputCss + '"><option value="black">只采黑色</option><option value="white">只采白色</option><option value="rotate">轮换：先黑色再白色</option></select>') +
          row(field('每站黑 T 采集（张）', input('blackCount', 'type="number" min="0"')), field('每站白 T 采集（张）', input('whiteCount', 'type="number" min="0"'))) +
          hint('轮换模式：每个站点先用黑 T 关键词采够设定张数，再自动换成白 T 关键词（自动把 black/schwarz/noir/黑 等换成 white/weiß/blanc/白）。0 = 不限。') +
          hint('Etsy / Amazon 卡片不显示销量，用评价数代替；SHEIN 没有销量也没有评价时照样采，按黑色优先排序。') +
        '</div>' +
        '<div data-pane="country" style="display:none">' +
          field('编辑哪个网站的关键词（各国站点共用，自动翻译）', '<select data-k="kwScope" style="' + inputCss + '">' +
            platList().map(function (p) { return '<option value="' + p + '">' + PNAMES[p] + '</option>'; }).join('') + '</select>') +
          field('该网站关键词（每行一个，依次轮询搜索）', '<textarea data-k="myKeywords" rows="4" style="' + inputCss + ';resize:vertical"></textarea>') +
          '<div data-k="kwScopeInfo" style="font-size:11px;color:' + C.dim + ';margin:-4px 0 8px"></div>' +
          check('kwTranslate', '搜索前自动把关键词翻译成该站点当地语言再搜索（用Gemini）') +
          '<div style="display:flex;gap:6px;margin-bottom:8px"><button data-k="genKw" style="' + btnCss + '">Gemini帮我想更多词</button><button data-k="previewKw" style="' + btnCss + '">预览各站搜索词</button></div>' +
          '<div style="display:flex;gap:6px;margin-bottom:8px"><button data-k="copyKw" style="' + btnCss + '">复制到其他网站</button></div>' +
          '<div style="display:flex;gap:6px;align-items:center;margin-bottom:6px">' +
            '<select data-k="kwRandColor" style="' + inputCss + ';flex:1"><option value="both">黑白各半</option><option value="black">只要黑 T</option><option value="white">只要白 T</option></select>' +
            '<input data-k="kwRandCount" type="number" min="1" max="100" style="' + inputCss + ';width:64px" aria-label="生成个数">' +
            '<button data-k="randKw" style="' + btnCss + '">随机生成</button>' +
          '</div>' +
          check('kwAutoRand', '每次「开始多站点采集」前自动追加一批新随机词') +
          check('autoPick', '勾选站点后自动打开该站并输入关键词开始采集') +
          '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><span data-k="kwHistInfo" style="font-size:11px;opacity:.7"></span><button data-k="clearKwHist" style="' + linkCss + ';font-size:11px">清空生成记录</button></div>' +
          hint('随机词在本地组合（颜色 + 主题 + 印花 + T 恤 + 男女），不花灵豆也不花Gemini费用；所有生成过的词都会记录，词序不同也算重复，永远不会再生成同一个词。') +
          hint('翻译结果会缓存，同一个词只翻译一次。下面勾选要采集的站点，不勾就不采；跨平台会自动跳转，请先在这个浏览器里登录这些网站。') +
          '<div style="display:flex;justify-content:flex-end;margin-bottom:4px"><button data-k="noneAll" style="' + linkCss + ';font-size:11px">取消全部站点</button></div>' +
          siteRows +
          '<button data-k="recommend" style="' + btnCss + ';width:100%;margin-top:4px">问Gemini：黑 T 在哪些平台/国家卖得多</button>' +
        '</div>' +
        '<div data-pane="auto" style="display:none">' +
          field('定时开工（多个用逗号隔开，如 09:00,20:00）', input('schedule', 'placeholder="留空 = 不定时"')) +
          row(field('每日最多同步（0 = 不限）', input('dailyCap', 'type="number" min="0"')), field('日报推送时间', input('reportTime', 'placeholder="22:00"'))) +
          row(field('每采几张休息一次', input('restEvery', 'type="number" min="0"')), field('每次休息分钟', input('restMin', 'type="number" min="0"'))) +
          check('autoResume', '遇到验证码 / 要登录 / 国家不对：提醒我，处理好后自动继续') +
          check('beep', '需要处理时电脑响提示音') +
          field('微信提醒', '<select data-k="pushType" style="' + inputCss + '"><option value="none">不推送</option><option value="serverchan">Server 酱</option><option value="pushplus">PushPlus</option></select>') +
          field('推送 SendKey / Token', input('pushKey', 'type="password"')) +
          '<div style="display:flex;gap:6px;margin-bottom:6px"><button data-k="testPush" style="' + btnCss + '">测试提醒</button><button data-k="report" style="' + btnCss + '">导出日报</button></div>' +
          hint('定时开工需要这个 Chrome 开着，并至少打开一个平台网页（如 Temu 首页）。页面刷新或崩溃后会自动从中断处续采；6 分钟没进展会自动刷新。') +
        '</div>' +
        '<div data-pane="filter" style="display:none">' +
          check('noPlain', '不采纯色款（纯黑 / 纯白 / 素色），必须有印花图案') +
          row(field('印花占比下限 %（低于算纯色）', input('printMin', 'type="number" min="0" max="50" step="0.5"')), field('最高销量（0 = 不限）', input('maxSales', 'type="number" min="0"'))) +
          hint('设了最高销量就只采还没卖爆的潜力款，避开已经被大量跟卖的老爆款。') +
          field('必含词（标题至少含一个才采，留空 = 不限）', '<textarea data-k="mustWords" rows="2" style="' + inputCss + ';resize:vertical" placeholder="如：skull，vintage，gothic"></textarea>') +
          '<div style="font-weight:600;margin:6px 0 4px">印花数量（可多选）</div>' +
          check('printOne', '单个印花（只有前面或只有后面一个印花）') +
          check('printTwo', '两个印花（前 + 后，或 一面 + 袖子）') +
          check('printMulti', '多印花（3 个及以上，如后背 + 左右袖）') +
          hint('正面、背面、左袖、右袖各算一个印花面，用Gemini看图判断。都不勾 = 不限。') +
          check('pixelCheck', '检测图片：颜色不对 / 印花太满的不要') +
          row(field('黑色占比下限 %', input('darkMin', 'type="number" min="5" max="95"')), field('白色占比下限 %', input('lightMin', 'type="number" min="5" max="95"'))) +
          field('跳过词（标题出现就不采）', '<textarea data-k="skipWords" rows="5" style="' + inputCss + ';resize:vertical"></textarea>') +
          field('标题删除词（上架标题里去掉）', '<textarea data-k="removeWords" rows="5" style="' + inputCss + ';resize:vertical"></textarea>') +
          hint('另外会自动：删除所有尺码；秋季/冬季/秋冬 → 四季；卖男装删女性词，卖女装删男性词。') +
          '<button data-k="resetWords" style="' + linkCss + '">恢复默认词库</button>' +
        '</div>' +
        '<div data-pane="api" style="display:none">' +
          '<div style="margin-bottom:6px"><strong>Gemini审核</strong></div>' +
          check('useAi', '启用Gemini（总开关）') +
          hint('不勾选＝所有功能都不用Gemini：不审核、不翻译关键词、「Gemini帮我想更多词」和「推荐站点」也停用，不产生任何Gemini费用。随机生成关键词、像素颜色判断、去重照常工作。') +
          field('Gemini API Key（Google AI Studio）', input('gemKey', 'type="password"')) +
          field('模型 / 接入点 ID', input('gemModel')) +
          field('Gemini 接口地址（可选）', input('gemBase', 'placeholder="留空 = 官方地址"')) +
          hint('提示「User location is not supported」说明当前出口地区不能用 Gemini（香港、中国大陆节点都不支持）：请把代理节点换成美国 / 日本 / 新加坡，并设为全局模式；或者填一个可用的中转地址（形如 https://你的中转/v1beta/openai，不要带 /chat/completions）。') +
          hint('在 aistudio.google.com/apikey 免费创建 Key。模型推荐 gemini-4-hydrogen（准）；想更省钱可填 gemini-3.5-flash-lite。画图/语音/视频模型不能用，填了会自动改回。') +
          check('aiCheck', '用Gemini审核每个商品（违规 / IP 侵权）') +
          check('aiVision', '审核时看图（双面 / 满印 / 颜色）') +
          '<div style="border-top:1px solid ' + C.line + ';margin:8px 0;padding-top:8px"><strong>同步到主机</strong></div>' +
          hint('审核通过的商品（原标题 + 原主图）自动发送到主机：' + HOST_URL) +
          field('审核通过后', '<select data-k="handoff" style="' + inputCss + '">' +
            '<option value="host">只发送到主机</option>' +
            '<option value="both">发送到主机 + 同时按 Alt+1 交给灵图</option>' +
            '<option value="alt1">只按 Alt+1（灵图采集并同步）</option>' +
            '<option value="click">只点灵图「采集并同步」按钮</option>' +
            '<option value="mark">只标记，手动 Alt+1</option>' +
            '</select>') +
          field('本机名称', input('deviceName', 'type="text"')) +
          field('每次采集间隔（秒）', input('clickGap', 'type="number" min="1" max="30"')) +
          check('saveOriginal', '同时把原图和标题保存到电脑') +
          '<div style="border-top:1px solid ' + C.line + ';margin:8px 0;padding-top:8px"><strong>去重（防止重复花灵豆）</strong></div>' +
          hint('同一个商品 ID 永远只同步一次；灵图按钮显示「再次采集」的也会跳过；所有标签页共用一个去重库。') +
          check('imgDedupe', '图案相似去重：不同卖家的同款图也不重复采') +
          '<div data-k="dbInfo" style="font-size:12px;color:' + C.dim + ';margin-bottom:6px"></div>' +
          '<div style="display:flex;gap:6px;margin-bottom:6px"><button data-k="exportDb" style="' + btnCss + '">备份去重库</button><button data-k="importDb" style="' + btnCss + '">导入去重库</button></div>' +
          '<input data-k="dbFile" type="file" accept=".json,application/json" style="display:none">' +
          hint('重装油猴或换电脑前先备份，导入后旧商品不会再被同步。') +
          '<button data-k="clear" style="' + linkCss + ';display:block;margin-top:4px">重新审核跳过的商品（已同步的仍不会重复）</button>' +
          '<button data-k="clearSynced" style="' + linkCss + ';display:block;margin-top:6px;color:' + C.red + '">清空全部记录（会重复花灵豆）</button>' +
        '</div>' +
      '</div>' +
      '<div style="display:flex;gap:6px;margin:10px 0 6px"><button data-k="start" style="' + btnCss + ';border:0;background:' + C.blue + ';color:#fff">开始多站点采集</button>' +
        '<button data-k="here" style="' + btnCss + '">只采当前页</button></div>' +
      '<div style="display:flex;gap:6px;margin-bottom:6px"><button data-k="store" style="' + btnCss + ';display:none">进入本店采集</button>' +
        '<button data-k="pause" style="' + btnCss + '">暂停</button><button data-k="end" style="' + btnCss + '">结束任务</button><button data-k="csv" style="' + btnCss + '">导出 CSV</button><button data-k="csvToday" style="' + btnCss + '">今日 CSV</button></div>' +
      '<div data-k="job" style="font-size:12px;color:' + C.dim + '"></div>' +
      '<div data-k="today" style="margin-top:4px;font-size:12px;color:' + C.text + '"></div>' +
      '<div data-k="stats" style="margin-top:4px;font-family:ui-monospace,monospace;font-size:12px;color:' + C.dim + '"></div>' +
      '<div data-k="log" style="margin-top:6px;max-height:110px;overflow:auto;font-family:ui-monospace,monospace;font-size:11px;color:' + C.cyan + '"></div>' +
    '</div>' +
    '<div data-k="resize" title="拖动左边缘调整面板宽度（双击恢复默认）" aria-label="调整面板宽度" style="position:absolute;left:0;top:0;bottom:0;width:6px;cursor:ew-resize;touch-action:none"></div>');
  host.id = 'temu-lingtu-collector-panel';
  // Some sites re-render <body> during hydration and drop foreign nodes, so mount on <html> and re-attach if removed.
  function mountPanel() {
    if (!host.isConnected) {
      try { (document.documentElement || document.body).appendChild(host); }
      catch (e) { if (document.body) document.body.appendChild(host); }
    }
    host.style.display = '';
  }
  mountPanel();
  setInterval(function () { if (!host.isConnected) mountPanel(); }, 1500);
  if (typeof GM_registerMenuCommand === 'function') {
    GM_registerMenuCommand('显示采集面板', function () {
      mountPanel();
    });
  }

  // ---------- self update (Tampermonkey etc.; the desktop app updates the script itself) ----------
  var SCRIPT_UPDATE_URL = HOST_URL + '/collector.user.js';
  var IN_DESKTOP = typeof GM_info !== 'undefined' && GM_info.scriptHandler === 'TM Collector Desktop';
  function verNewer(a, b) {
    var pa = String(a).split('.'), pb = String(b).split('.');
    for (var i = 0; i < 3; i++) { var x = +pa[i] || 0, y = +pb[i] || 0; if (x !== y) return x > y; }
    return false;
  }
  function showUpdateBar(v) {
    if (host.querySelector('[data-k="updBar"]')) return;
    var bar = document.createElement('button');
    bar.type = 'button';
    bar.setAttribute('data-k', 'updBar');
    bar.style.cssText = 'display:block;width:100%;box-sizing:border-box;margin:0 0 8px;padding:8px 10px;border:0;border-radius:6px;cursor:pointer;font-size:13px;text-align:left;color:#fff;background:' + C.blue;
    bar.textContent = '采集脚本有新版本 v' + v + '（当前 v' + SCRIPT_VERSION + '），点这里更新';
    bar.onclick = function () { window.open(SCRIPT_UPDATE_URL + '?v=' + v, '_blank'); };
    host.insertBefore(bar, host.firstChild);
  }
  function checkScriptUpdate(manual) {
    if (typeof GM_xmlhttpRequest !== 'function') return;
    GM_xmlhttpRequest({
      method: 'GET',
      url: SCRIPT_UPDATE_URL + '?t=' + Date.now(),
      timeout: 15000,
      onload: function (r) {
        var m = /\/\/ @version\s+(\d+\.\d+\.\d+)/.exec(r.responseText || '');
        if (!m) { if (manual) alert('检查更新失败：服务器返回内容不对，稍后再试'); return; }
        GM_setValue('updCheckedAt', Date.now());
        if (verNewer(m[1], SCRIPT_VERSION)) {
          showUpdateBar(m[1]);
          if (manual && confirm('发现新版本 v' + m[1] + '，现在更新吗？')) window.open(SCRIPT_UPDATE_URL + '?v=' + m[1], '_blank');
        } else if (manual) alert('已是最新版本 v' + SCRIPT_VERSION);
      },
      onerror: function () { if (manual) alert('检查更新失败：连不上更新服务器'); },
      ontimeout: function () { if (manual) alert('检查更新失败：连接超时'); },
    });
  }
  if (!IN_DESKTOP) {
    if (typeof GM_registerMenuCommand === 'function') GM_registerMenuCommand('检查脚本更新', function () { checkScriptUpdate(true); });
    if (Date.now() - (+GM_getValue('updCheckedAt', 0) || 0) > 6 * 3600000) setTimeout(function () { checkScriptUpdate(false); }, 5000);
  }
  function $(k) { return host.querySelector('[data-k="' + k + '"]'); }

  function showTab(k) {
    host.querySelectorAll('[data-pane]').forEach(function (p) { p.style.display = p.getAttribute('data-pane') === k ? '' : 'none'; });
    host.querySelectorAll('[data-tab]').forEach(function (b) { b.style.borderBottomColor = b.getAttribute('data-tab') === k ? C.blue : 'transparent'; });
  }
  host.querySelectorAll('[data-tab]').forEach(function (b) { b.onclick = function () { showTab(b.getAttribute('data-tab')); }; });
  showTab(cfg.gemKey || !cfg.aiCheck || !cfg.useAi ? 'main' : 'api');

  // 有的页面（桌面版内嵌的 Temu 等）会让嵌套 flex 的滚动区塌成 0 高，设置/站点/过滤全看不到；这里按窗口高度直接算出滚动区高度。
  function fitScroll() {
    var s = host.querySelector('[data-k="scroll"]'), b = host.querySelector('[data-k="body"]'), d = host.querySelector('[data-k="drag"]');
    if (!s || !b || !host.isConnected) return;
    var used = 0;
    Array.prototype.forEach.call(b.children, function (c) { if (c !== s) used += c.offsetHeight + 8; });
    var avail = window.innerHeight - 28 - (d ? d.offsetHeight : 0) - used - 24;
    s.style.flex = 'none';
    s.style.height = Math.max(180, avail) + 'px';
  }
  fitScroll();
  window.addEventListener('resize', fitScroll);
  setInterval(fitScroll, 1000);

  function syncCounts() {
    Object.keys(PLATFORMS).forEach(function (p) {
      var n = SITES.filter(function (s) { return s.p === p && cfg.sites[s.id].on; }).length;
      host.querySelector('[data-pc="' + p + '"]').textContent = n ? '已选 ' + n : '';
    });
  }
  function syncSites() {
    SITES.forEach(function (s) {
      host.querySelector('[data-c="' + s.id + '"]').checked = cfg.sites[s.id].on;
    });
    Object.keys(PLATFORMS).forEach(function (p) {
      host.querySelector('[data-plat="' + p + '"]').open = p === PKEY || SITES.some(function (s) { return s.p === p && cfg.sites[s.id].on; });
    });
    syncCounts();
  }
  SITES.forEach(function (s) {
    host.querySelector('[data-c="' + s.id + '"]').onchange = function (e) {
      cfg.sites[s.id].on = e.target.checked; save(); syncCounts();
      if (e.target.checked && cfg.autoPick) pickSites([s.id]);
    };
  });
  function setPlatform(p, on) {
    SITES.forEach(function (s) { if (!p || s.p === p) cfg.sites[s.id].on = on; });
    save(); syncSites();
  }
  Object.keys(PLATFORMS).forEach(function (p) {
    host.querySelector('[data-all="' + p + '"]').onclick = function () {
      setPlatform(p, true);
      if (cfg.autoPick) pickSites(SITES.filter(function (s) { return s.p === p; }).map(function (s) { return s.id; }));
    };
    host.querySelector('[data-none="' + p + '"]').onclick = function () { setPlatform(p, false); };
  });
  $('noneAll').onclick = function () { setPlatform(null, false); log('已取消全部站点'); };
  syncSites();
  cfg.kwScope = platOf(cfg.kwScope);
  $('kwScope').value = cfg.kwScope;
  $('kwScope').onchange = function () { cfg.kwScope = $('kwScope').value; save(); refreshKwBox(); };
  $('myKeywords').onchange = function () { setScopeKws(cfg.kwScope, $('myKeywords').value); };
  refreshKwBox();
  $('previewKw').onclick = function () { previewKeywords().catch(function (e) { log(e.message, true); }); };
  $('copyKw').onclick = copyScopeToOthers;

  ['gemKey', 'gemModel', 'gemBase', 'skipWords', 'removeWords', 'mustWords', 'handoff', 'schedule', 'reportTime', 'pushType', 'pushKey', 'colorMode'].forEach(function (k) {
    $(k).value = cfg[k];
    $(k).onchange = function () {
      var v = $(k).value.trim();
      if (k === 'reportTime') v = normTime(v);
      if (k === 'schedule') v = v.split(/[,，\s]+/).map(normTime).filter(Boolean).join(',');
      cfg[k] = v; $(k).value = v; save();
      if (/Words$/.test(k)) compileRules();
      if (k === 'schedule') log(v ? '定时开工：' + v : '已关闭定时开工');
    };
  });
  ['minSales', 'target', 'maxPages', 'badRunMax', 'botRetries', 'botWait', 'storeCount', 'storeTarget', 'darkMin', 'clickGap', 'dailyCap', 'restEvery', 'restMin', 'storeMinSales', 'blackCount', 'whiteCount', 'lightMin', 'printMin', 'maxSales'].forEach(function (k) {
    $(k).value = cfg[k];
    $(k).onchange = function () { var v = parseInt($(k).value, 10); cfg[k] = isFinite(v) && v >= 0 ? v : DEFAULTS[k]; $(k).value = cfg[k]; save(); render(); };
  });
  ['blackOnly', 'pixelCheck', 'enterStore', 'saveOriginal', 'aiCheck', 'aiVision', 'imgDedupe', 'autoResume', 'beep', 'userFirst', 'kwTranslate', 'noPlain', 'printOne', 'printTwo', 'printMulti'].forEach(function (k) {
    $(k).checked = !!cfg[k];
    $(k).onchange = function () { cfg[k] = $(k).checked; save(); };
  });
  function applyAiState() {
    ['aiCheck', 'aiVision', 'kwTranslate', 'genKw', 'recommend', 'gemKey', 'gemModel', 'gemBase'].forEach(function (k) {
      var el = $(k);
      if (!el) return;
      el.disabled = !cfg.useAi;
      var box = el.closest('label') || el;
      box.style.opacity = cfg.useAi ? '' : '0.4';
    });
  }
  $('useAi').checked = !!cfg.useAi;
  $('useAi').onchange = function () {
    cfg.useAi = $('useAi').checked;
    save();
    applyAiState();
    log(cfg.useAi ? '已启用Gemini' : '已关闭Gemini：审核、翻译、想词、推荐站点全部不调用Gemini');
  };
  applyAiState();
  $('gender').value = cfg.gender;
  $('gender').onchange = function () {
    var prev = cfg.gender;
    cfg.gender = $('gender').value;
    platList().forEach(function (p) {
      var f = platSites(p)[0];
      if (cfg.platKws[p] && cfg.platKws[p] === splitKeywords(f[prev]).join('\n')) cfg.platKws[p] = splitKeywords(f[cfg.gender]).join('\n');
    });
    refreshKwBox();
    save();
  };
  $('resetWords').onclick = function () {
    cfg.skipWords = DEFAULT_SKIP.join('，'); cfg.removeWords = DEFAULT_REMOVE.join('，');
    $('skipWords').value = cfg.skipWords; $('removeWords').value = cfg.removeWords;
    save(); compileRules(); log('已恢复默认词库');
  };
  $('min').onclick = function () {
    var b = $('body'), hide = b.style.display !== 'none';
    b.style.display = hide ? 'none' : 'flex';
    host.style.height = hide ? 'auto' : '100vh';
    host.style.borderBottomLeftRadius = '10px';
  };
  $('reload').onclick = function () {
    if (running && !confirm('正在采集中，刷新后会从当前任务接着跑（已采过的不会重复）。确定刷新吗？')) return;
    log('正在刷新页面加载最新版本…');
    location.reload();
  };
  // Panel is docked to the right edge at full height; drag its left edge to change the width (remembered).
  (function () {
    var grip = $('resize');
    GM_setValue('panelPos', null);
    function apply(w) { host.style.width = (w ? Math.max(300, Math.min(window.innerWidth - 40, w)) : 350) + 'px'; }
    var saved = GM_getValue('panelSize', null);
    apply(saved && saved.w);
    if (!grip) return;
    grip.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return;
      e.preventDefault();
      var sx = e.clientX, w0 = host.getBoundingClientRect().width, changed = false;
      try { grip.setPointerCapture(e.pointerId); } catch (err) {}
      function move(ev) { changed = true; apply(w0 + (sx - ev.clientX)); }
      function up() {
        grip.removeEventListener('pointermove', move);
        grip.removeEventListener('pointerup', up);
        grip.removeEventListener('pointercancel', up);
        if (changed) GM_setValue('panelSize', { w: Math.round(host.getBoundingClientRect().width) });
      }
      grip.addEventListener('pointermove', move);
      grip.addEventListener('pointerup', up);
      grip.addEventListener('pointercancel', up);
    });
    grip.addEventListener('dblclick', function () { GM_setValue('panelSize', null); apply(null); });
  })();
  $('clear').onclick = function () {
    if (!confirm('之前被审核跳过的商品会重新审核（会再用Gemini），已同步到灵图的仍然不会重复。确定吗？')) return;
    refreshSets();
    var keep = Array.from(done).filter(function (k) { return synced.has(k); });
    done = new Set(keep); GM_setValue('done', keep);
    log('已允许重新审核跳过的商品，已同步 ' + synced.size + ' 张仍受保护'); render();
  };
  $('clearSynced').onclick = function () {
    var ans = prompt('这会让已同步到灵图的 ' + synced.size + ' 张图可以再次被同步，会重复花灵豆。确定请输入「清空」：');
    if (ans !== '清空') { log('已取消清空'); return; }
    done.clear(); synced.clear(); records = []; hashes = [];
    ['done', 'synced', 'records', 'hashes'].forEach(function (k) { GM_setValue(k, []); });
    log('已清空全部记录', true); render();
  };
  $('exportDb').onclick = function () {
    refreshSets();
    var data = JSON.stringify({ v: 1, exportedAt: new Date().toISOString(), synced: Array.from(synced), done: Array.from(done), hashes: GM_getValue('hashes', []) });
    var url = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
    GM_download({ url: url, name: '爆款图案/去重库备份_' + today() + '.json', saveAs: false, onload: function () { URL.revokeObjectURL(url); } });
    log('已备份去重库：已同步 ' + synced.size + ' 张');
  };
  $('importDb').onclick = function () { $('dbFile').value = ''; $('dbFile').click(); };
  $('dbFile').onchange = function () {
    var f = $('dbFile').files[0];
    if (!f) return;
    f.text().then(function (txt) {
      var data = JSON.parse(txt), before = synced.size;
      refreshSets();
      (data.synced || []).forEach(function (k) { synced.add(k); done.add(k); });
      (data.done || []).forEach(function (k) { done.add(k); });
      var hs = GM_getValue('hashes', []), seenK = {};
      hs.forEach(function (x) { seenK[x.k] = 1; });
      (data.hashes || []).forEach(function (x) { if (x && x.h && !seenK[x.k]) { hs.push(x); seenK[x.k] = 1; } });
      GM_setValue('synced', Array.from(synced)); GM_setValue('done', Array.from(done)); GM_setValue('hashes', hs); hashes = hs;
      log('已导入去重库：新增已同步 ' + (synced.size - before) + ' 张，共 ' + synced.size + ' 张'); render();
    }).catch(function (e) { log('导入失败：' + e.message, true); });
  };
  $('testPush').onclick = function () {
    beep();
    notify('灵图采集测试提醒', '收到这条说明提醒设置正确。\n' + reportText(today()), { sound: false, force: true }).then(function (ok) {
      log(cfg.pushType === 'none' ? '已播放提示音（没开微信推送）' : ok ? '测试推送已发送，请看微信' : '微信推送失败，检查 Key', !ok && cfg.pushType !== 'none');
    });
  };
  $('report').onclick = exportReport;
  $('genKw').onclick = function () { genKeywords().catch(function (e) { log(e.message, true); }); };
  function kwHistInfo() { $('kwHistInfo').textContent = '已生成过 ' + GM_getValue('kwHistory', []).length + ' 个词'; }
  function refreshCat() {
    var cotton = cfg.category === 'cotton';
    $('catInfo').textContent = cat().look + (cotton ? '。标题带「水洗/acid wash/做旧」的会跳过。' : '。颜色按上面的颜色模式采，关键词单独一份，和纯棉T互不影响。');
    $('kwRandColor').disabled = !cotton;
  }
  $('category').value = cfg.category;
  $('category').onchange = function () { cfg.category = $('category').value; save(); refreshCat(); refreshKwBox(); log('品类切换为「' + cat().name + '」'); };
  refreshCat();
  $('kwRandColor').value = cfg.kwRandColor || 'both';
  $('kwRandColor').onchange = function () { cfg.kwRandColor = $('kwRandColor').value; save(); };
  $('kwRandCount').value = cfg.kwRandCount || 10;
  $('kwRandCount').onchange = function () {
    cfg.kwRandCount = Math.max(1, Math.min(100, parseInt($('kwRandCount').value, 10) || 10));
    $('kwRandCount').value = cfg.kwRandCount; save();
  };
  $('kwAutoRand').checked = !!cfg.kwAutoRand;
  $('kwAutoRand').onchange = function () { cfg.kwAutoRand = $('kwAutoRand').checked; save(); };
  $('autoPick').checked = cfg.autoPick !== false;
  $('autoPick').onchange = function () { cfg.autoPick = $('autoPick').checked; save(); };
  $('randKw').onclick = function () { addRandomKeywords(); kwHistInfo(); };
  $('clearKwHist').onclick = function () {
    if (!confirm('清空后，以前生成过的随机词可能会再次出现。只影响随机生成，不影响已采商品的去重记录。确定清空？')) return;
    GM_setValue('kwHistory', []); kwHistInfo(); log('随机词生成记录已清空');
  };
  kwHistInfo();
  $('recommend').onclick = function () { recommendSites().catch(function (e) { log(e.message, true); }); };

  function preflight() {
    if (cfg.useAi && cfg.aiCheck && !cfg.gemKey) { showTab('api'); log('开了Gemini审核，请先填写Gemini API Key', true); return false; }
    return true;
  }
  var starting = false;
  $('start').onclick = async function () {
    if (getJob() || starting) { log('已有任务，点「暂停/继续」或先「结束任务」'); return; }
    if (!preflight()) return;
    if (capReached()) { log('今日已达每日上限 ' + cfg.dailyCap + '，到「自动」里调高或改成 0', true); return; }
    if (cfg.kwAutoRand) {
      platList().forEach(function (p) { if (platSites(p).some(function (s) { return cfg.sites[s.id].on; })) addRandomKeywords(0, p); });
      kwHistInfo();
    }
    if (!SITES.some(function (s) { return cfg.sites[s.id].on && siteKws(s.id).length; })) { showTab('country'); log('请先在「站点」里勾选站点并填写关键词', true); return; }
    starting = true; render();
    try {
      var tasks = withUserFirst(await buildTasks());
      if (!tasks.length) { showTab('country'); log('请至少勾选一个站点', true); return; }
      startJob(tasks);
    } finally { starting = false; render(); }
  };
  // Picking a site in the panel opens it and starts a keyword search job there right away.
  async function pickSites(ids) {
    if (starting) return;
    var names = ids.map(function (id) { return siteLabel(siteBy(id)); }).join('、');
    if (getJob()) {
      if (!confirm('当前有采集任务在进行。结束它，改为打开「' + names + '」并开始采集吗？')) { log('已勾选「' + names + '」，会在下次「开始多站点采集」时一起采'); return; }
      running = false; queue.length = 0; setJob(null);
    }
    if (!preflight()) return;
    if (capReached()) { log('今日已达每日上限 ' + cfg.dailyCap + '，到「自动」里调高或改成 0', true); return; }
    if (cfg.kwAutoRand) ids.map(platOf).filter(function (p, i, a) { return a.indexOf(p) === i; }).forEach(function (p) { addRandomKeywords(0, p); });
    starting = true; render();
    try {
      var tasks = await buildTasks(ids);
      if (!tasks.length) { showTab('country'); log('「' + names + '」还没有关键词，请先填写或点「自动生成」', true); return; }
      log('已选「' + names + '」，正在打开网站并搜索「' + tasks[0].keyword + '」，共 ' + tasks.length + ' 个关键词');
      startJob(withUserFirst(tasks));
    } finally { starting = false; render(); }
  }
  $('here').onclick = function () {
    if (getJob()) { log('已有任务，请先「结束任务」'); return; }
    if (!preflight()) return;
    // The home page is only recommendations, not search results: run the keyword search instead.
    if (isHomePage()) { log('当前是首页推荐，不是搜索结果，改为按关键词搜索后再采集'); $('start').onclick(); return; }
    startJob([{ type: 'here', site: currentSite().id, path: location.pathname }]);
  };
  $('store').onclick = function () {
    if (getJob()) { log('已有任务，请先「结束任务」'); return; }
    if (!preflight()) return;
    var link = findStoreLink();
    if (!link) { log('这个页面没找到店铺入口', true); return; }
    startJob([{ type: 'store', site: currentSite().id, storeId: link.storeId, url: link.url }]);
  };
  $('pause').onclick = function () {
    var j = getJob();
    if (!j) return;
    if (running) { pause(); log('已暂停，当前商品处理完就停'); }
    else { j.paused = false; setJob(j); runJob(); }
  };
  $('end').onclick = function () { running = false; queue.length = 0; setJob(null); log('任务已结束'); render(); };
  $('csv').onclick = function () { exportCsv(false); };
  $('csvToday').onclick = function () { exportCsv(true); };

  // Heartbeat to the host console: report progress, receive remote commands and pushed settings (applied once per revision).
  var HOST_CFG_KEYS = ['sites', 'platKws', 'catKws', 'category', 'colorMode', 'skipWords', 'removeWords', 'mustWords', 'handoff', 'aiCheck', 'aiVision', 'gemKey', 'gemModel',
    'clickGap', 'saveOriginal', 'dailyCap', 'schedule', 'reportTime', 'pushType', 'pushKey', 'beep', 'kwAutoRand', 'userFirst', 'storeMinSales', 'blackCount', 'whiteCount', 'lightMin'];
  var seenCmds = {};
  function applyHostCfg(pushed, rev) {
    Object.keys(pushed).forEach(function (k) {
      var v = pushed[k];
      if (k === 'sites' && v && typeof v === 'object') {
        Object.keys(v).forEach(function (id) { if (cfg.sites[id]) cfg.sites[id].on = !!(v[id] && v[id].on); });
      } else if ((k === 'platKws' || k === 'catKws') && v && typeof v === 'object') {
        cfg[k] = Object.assign({}, cfg[k], v);
      } else if (HOST_CFG_KEYS.indexOf(k) >= 0 && v !== undefined && v !== null && v !== '') {
        cfg[k] = v;
      }
    });
    save();
    compileRules();
    GM_setValue('hostRev', rev);
    log('已应用主机下发的设置 v' + rev + '（面板里的输入框刷新页面后同步显示）');
  }
  function runRemote(cmd) {
    if (cmd === 'start') $('start').onclick();
    else if (cmd === 'here') $('here').onclick();
    else if (cmd === 'pause') $('pause').onclick();
    else if (cmd === 'end') $('end').onclick();
    else if (cmd === 'csv') exportCsv(false);
    else if (cmd === 'reload') location.reload();
    log('主机指令：' + cmd);
  }
  async function heartbeat() {
    var j = getJob(), t = j && j.tasks && j.tasks[j.idx], st = dayStats();
    var status = {
      running: !!j, paused: !!(j && !running), site: t && t.site ? siteLabel(siteBy(t.site)) : '', keyword: t && t.keyword ? t.keyword : '',
      collected: st.saved || 0, synced: st.saved || 0, url: location.href.slice(0, 200)
    };
    try {
      var r = await gmRequest({
        method: 'POST', url: HOST_URL + '/api/collector/poll', timeout: 8000,
        headers: { 'content-type': 'application/json', 'x-pod-key': HOST_KEY },
        data: JSON.stringify({ device: cfg.deviceName, status: status, rev: GM_getValue('hostRev', 0) })
      });
      if (r.status !== 200) return;
      var res = JSON.parse(r.responseText);
      if (res.cfg) applyHostCfg(res.cfg, res.rev);
      (res.commands || []).forEach(function (c) {
        var key = c + ':' + Math.floor(Date.now() / 60000);
        if (seenCmds[key]) return;
        seenCmds[key] = 1;
        runRemote(c);
      });
    } catch (e) {}
  }
  setInterval(heartbeat, 4000);
  heartbeat();

  function log(msg, err) {
    var line = document.createElement('div');
    line.textContent = new Date().toTimeString().slice(0, 8) + ' ' + msg;
    line.style.color = err || /失败|出错|错误|验证码|请先|请手动/.test(msg) ? C.red
      : /已保存|已同步|同步成功|通过|完成|就绪/.test(msg) ? C.green
      : /跳过|休息|等|暂停|不采|已采够|再试一次/.test(msg) ? C.yellow : C.cyan;
    $('log').prepend(line);
    while ($('log').childNodes.length > 80) $('log').lastChild.remove();
  }
  function render() {
    var j = getJob();
    $('pause').textContent = j && !running ? '继续' : '暂停';
    var sb = $('start');
    sb.textContent = j ? (running ? (netOffline ? '断网暂停中…' : '采集中…') : '已暂停') : starting ? '准备中…' : '开始多站点采集';
    sb.style.background = j ? (running ? '#16a34a' : '#b7791f') : C.blue;
    sb.style.cursor = j || starting ? 'default' : 'pointer';
    $('pause').disabled = !j;
    $('store').style.display = isGoodsPage() && !j ? '' : 'none';
    $('job').textContent = j ? '任务 ' + Math.min(j.idx + 1, j.tasks.length) + '/' + j.tasks.length + '：' + (j.tasks[j.idx] ? taskLabel(j.tasks[j.idx]) : '收尾') + (j.paused ? '（已暂停）' : '') : '没有进行中的任务';
    $('stats').textContent = siteLabel(currentSite()) + ' · 识别 ' + stats.found + ' · 达标 ' + stats.candidates + ' · 跳过 ' + stats.skipped + ' · 保存 ' + stats.saved + ' · 失败 ' + stats.failed + ' · 去重 ' + stats.dup + ' · 排队 ' + pending();
    var s = dayStats();
    $('today').textContent = '今日：同步 ' + s.saved + (cfg.dailyCap ? '/' + cfg.dailyCap : '') + ' · 去重拦截 ' + s.dup + ' · 跳过 ' + s.skipped +
      (waitingHuman ? ' · 等待人工处理' : '') + (resting ? ' · 休息中' : '') + (cfg.schedule && !j ? ' · 定时 ' + cfg.schedule : '');
    $('dbInfo').textContent = '去重库：已同步 ' + synced.size + ' 张 · 已审核 ' + done.size + ' 个 · 图案指纹 ' + hashes.length + ' 个';
  }

  compileRules();
  render();
  log('就绪 v' + SCRIPT_VERSION + (cfg.useAi ? '' : ' · Gemini已关闭') + ' · 当前站点：' + siteLabel(currentSite()) + (isStorePage() ? '（店铺页）' : isGoodsPage() ? '（商品页）' : ''));
  if (getJob()) setTimeout(runJob, 2500);

  // Desktop app: the panel is rendered natively by the exe, so keep it off-page and mirror it over IPC.
  // Desktop app: the panel stays in the page like Tampermonkey; the exe only sends shortcut keys (auto-start, all-window actions).
  if (typeof TM_onPanelAct === 'function' && typeof TM_panelPush !== 'function') {
    TM_onPanelAct(function (m) {
      try {
        if (m && m.t === 'key') { var kb = /^[A-Za-z]+$/.test(m.k) && host.querySelector('button[data-k="' + m.k + '"]'); if (kb) kb.click(); }
      } catch (e) { log('面板操作失败：' + e.message, true); }
    });
  }
  // Older desktop builds mirrored the panel into a native view.
  if (typeof TM_panelPush === 'function' && typeof TM_onPanelAct === 'function') {
    host.style.setProperty('left', '-100000px', 'important');
    host.style.setProperty('right', 'auto', 'important');
    host.style.setProperty('visibility', 'hidden', 'important');
    host.style.setProperty('pointer-events', 'none', 'important');
    var lastPanelSnap = '';
    var panelControls = function () { return host.querySelectorAll('input,select,textarea'); };
    var pushPanel = function () {
      var vals = Array.prototype.map.call(panelControls(), function (el) { return [el.type === 'file' ? '' : el.value, !!el.checked]; });
      var snap = JSON.stringify({ style: host.getAttribute('style'), html: host.innerHTML, vals: vals });
      if (snap !== lastPanelSnap) { lastPanelSnap = snap; TM_panelPush(snap); }
    };
    var resolvePanelPath = function (path) {
      var el = host;
      for (var i = 0; el && i < path.length; i++) el = el.children[path[i]];
      return el;
    };
    TM_onPanelAct(function (m) {
      try {
        if (m.t === 'click') { var b = resolvePanelPath(m.path || []); if (b && b.click) b.click(); }
        else if (m.t === 'key') { var kb = /^[A-Za-z]+$/.test(m.k) && host.querySelector('button[data-k="' + m.k + '"]'); if (kb) kb.click(); }
        else if (m.t === 'toggle') { var d = resolvePanelPath(m.path || []); if (d) d.open = !!m.open; }
        else if (m.t === 'set' || m.t === 'file') {
          var el = panelControls()[m.i];
          if (!el) return;
          if (m.t === 'file') {
            var dt = new DataTransfer();
            dt.items.add(new File([m.text], m.name || 'import.json', { type: 'application/json' }));
            el.files = dt.files;
          } else if (el.type === 'checkbox' || el.type === 'radio') el.checked = !!m.c;
          else el.value = m.v;
          el.dispatchEvent(new Event('input', { bubbles: true }));
          el.dispatchEvent(new Event('change', { bubbles: true }));
        } else if (m.t === 'sync') lastPanelSnap = '';
      } catch (e) { log('面板操作失败：' + e.message, true); }
      setTimeout(pushPanel, 20);
    });
    pushPanel();
    setInterval(pushPanel, 250);
  }
})();
