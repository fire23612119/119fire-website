#!/usr/bin/env node
/* =====================================================================
   build-course-pages.js — GitHub 自動產生「課程 × 地區」頁面
   ── 由 .github/workflows/deploy-site.yml 在每次上傳網站檔案時自動執行
   ── 讀取：網站根目錄的 register.html、scripts/course-pages-config.json
   ── 產生：courses/*.html、courses/sitemap.xml，並更新首頁「依地區找課程」區塊
      （只存在於發布的網站，不會寫回 GitHub 專案）
   ── 頁面內容與「課程地區頁面產生器.html」完全相同（共用下方核心程式）
===================================================================== */
'use strict';
const fs = require('fs');
const path = require('path');

/* =====================================================================
   課程地區頁面：共用核心（課程地區頁面產生器.html 與 build-course-pages.js 共用同一段程式）
===================================================================== */
/* =====================================================================
   可修改的文字：各課程的說明與常見問題（會出現在每個地區頁面上）
   ── 請依基金會實際規定檢查用字，改完存檔即可
===================================================================== */
const TYPE_INFO = {
  fire: {
    label: '防火管理人',
    intro: '依消防法第13條，一定規模以上之建築物，管理權人應遴用場所之管理或監督層次人員擔任防火管理人，負責訂定消防防護計畫並執行防火管理業務。防火管理人須經訓練並領有合格證書，始得充任。',
    faq: [
      ['誰需要參加防火管理人初訓？', '依消防法第13條，一定規模以上之建築物應設置防火管理人。被指派擔任防火管理人、或公司預定由您接任者，須先完成初訓並領有合格證書。'],
      ['初訓和複訓有什麼不同？', '初訓合格後取得防火管理人資格，之後自訓練結束之日起，每三年至少應接受複訓一次。初訓不得少於12小時，複訓不得少於6小時。'],
      ['公司要派多位同仁參訓，可以團體報名嗎？', '可以，歡迎來電洽詢團體報名與專案合作。']
    ]
  },
  security: {
    label: '保安監督人',
    intro: '公共危險物品及可燃性高壓氣體製造、儲存或處理場所，依規定應設置保安監督人，負責場所的安全管理。本會開辦保安監督人初訓（三天／二天）及複訓。',
    faq: [
      ['初訓三天班和二天班要選哪一種？', '兩種班別的參訓資格不同，請參閱各梯次招生簡章，或來電洽詢。'],
      ['公司要派多位同仁參訓，可以團體報名嗎？', '可以，歡迎來電洽詢團體報名與專案合作。']
    ]
  },
  inspector: {
    label: '保安檢查員',
    intro: '本會開辦保安檢查員訓練，參訓資格、課程內容與上課須知請參閱各梯次招生簡章。',
    hideKind: true,   // 只有一種課：頁面上不顯示「初訓」
    titleNote: '（複訓學員可報名）',
    lead: '初次受訓及證書屆期複訓者，均適用本課程。',
    leadMore: '兩者之課程內容、時數及費用均相同，如未開設複訓班，請直接選擇梯次報名。',
    faq: [
      ['證書即將到期，需要複訓，應報名哪一個班別？', '如未開設複訓班，請直接報名本頁任一梯次。保安檢查員初訓與複訓之課程名稱、時數（8 小時）及費用均相同。上課當日請攜帶上期證書影本。'],
      ['如未開設複訓班，是否需要等候？', '無須等候。因兩者課程相同，複訓學員可直接報名本課程，與初次受訓學員於同一班別上課。'],
      ['複訓學員上課後，證書會如何記載？', '本課程核發之合格證書載明為「初訓」，有效期間自訓練結束之日起三年，效力與複訓證書相同。如服務單位對證書名稱另有要求，請於報名前先行確認。'],
      ['公司要派多位同仁參訓，可以團體報名嗎？', '可以，歡迎來電洽詢團體報名與專案合作。']
    ]
  }
};
const ORG = '財團法人消防教育學術研究基金會';
const PHONE = '(02)2361-2119';

/* 地區 → 網址用英文名稱（新增地區時在這裡加一行；沒列到的會自動用 region1、region2…） */
const REGION_SLUG = {
  '台北市':'taipei','新北市':'newtaipei','基隆市':'keelung','宜蘭縣':'yilan','桃園區':'taoyuan','中壢區':'zhongli','桃園市':'taoyuan',
  '新竹市':'hsinchu','新竹縣':'hsinchu-county','苗栗縣':'miaoli','台中市':'taichung','彰化縣':'changhua','南投縣':'nantou','雲林縣':'yunlin',
  '嘉義市':'chiayi','嘉義縣':'chiayi-county','台南市':'tainan','高雄市':'kaohsiung','屏東縣':'pingtung','花蓮縣':'hualien','台東縣':'taitung',
  '澎湖縣':'penghu','金門縣':'kinmen','連江縣':'matsu'
};
const KIND_ORDER = ['初訓', '初訓(三天)', '初訓(二天)', '複訓'];
/* 首頁「依地區找課程」的分區（新增地區時加進對應的區域；沒列到的會放在「其他」） */
const REGION_AREAS = [
  ['北部', ['台北市', '新北市', '基隆市', '宜蘭縣', '桃園區', '中壢區', '桃園市', '新竹市', '新竹縣', '苗栗縣']],
  ['中部', ['台中市', '彰化縣', '南投縣', '雲林縣']],
  ['南部', ['嘉義市', '嘉義縣', '台南市', '高雄市', '屏東縣']],
  ['東部及離島', ['花蓮縣', '台東縣', '澎湖縣', '金門縣', '連江縣']]
];
const FEE_KEYS = [
  ['fire|初訓', '防火管理人 初訓'], ['fire|複訓', '防火管理人 複訓'],
  ['security|初訓(三天)', '保安監督人 初訓(三天)'], ['security|初訓(二天)', '保安監督人 初訓(二天)'], ['security|複訓', '保安監督人 複訓'],
  ['inspector|初訓', '保安檢查員 初訓']
];

function findMatching(s, start) {      // 從 start 的 [ 或 { 找到對應的結尾，跳過字串內容
  const open = s[start], close = open === '[' ? ']' : '}';
  let depth = 0, q = null;
  for (let i = start; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '\\') { i++; continue; } if (c === q) q = null; continue; }
    if (c === '"' || c === "'" || c === '`') { q = c; continue; }
    if (c === open) depth++;
    else if (c === close) { depth--; if (depth === 0) return i; }
  }
  throw new Error('COURSE_DATA 結構不完整');
}
function between(s, a, b, required) {
  const i = s.indexOf(a);
  if (i < 0) { if (required) throw new Error('register.html 裡找不到：「' + a + '」'); return ''; }
  const j = s.indexOf(b, i + a.length);
  if (j < 0) { if (required) throw new Error('register.html 裡找不到：「' + b + '」'); return ''; }
  return s.slice(i, j);
}

function parseRegister(html) {
  const m = html.indexOf('const COURSE_DATA');
  if (m < 0) throw new Error('register.html 裡找不到 COURSE_DATA');
  const a = html.indexOf('[', m), z = findMatching(html, a);
  const txt = html.slice(a, z + 1);
  let data;
  try { data = JSON.parse(txt); } catch (e) { data = new Function('return ' + txt)(); }

  // 澎湖 116年起自動加註費用（register.html 內的同一段程式）
  const ph = html.indexOf('/* ---- 澎湖縣');
  if (ph > -1) {
    const end = html.indexOf('})();', ph);
    const code = html.slice(html.indexOf('*/', ph) + 2, end + 5);
    new Function('COURSE_DATA', code)(data);
  }
  // 日期判斷、地址、上課時間：直接沿用 register.html 的函式，規則永遠一致
  const dateBlock = between(html, 'function getSessionDateRange', '/* =====', true);
  const placeBlock = between(html, 'const DEFAULT_CLASS_TIME', 'async function renderBatches', true);
  const fn = new Function(dateBlock + '\n' + placeBlock +
    '\nreturn { getSessionDateRange, isSessionExpired, getSessionTime, getSessionAddress, REGION_INFO };')();
  return { data, fn };
}

/* ===================== 產生頁面 ===================== */
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const ld = o => JSON.stringify(o).replace(/</g, '\\u003c');
const shortRegion = r => String(r).replace(/[市縣區]$/, '');
const kindOf = course => { const m = String(course).match(/（(.+)）$/); return m ? m[1] : ''; };
const iso = d => d ? d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') : '';

function build(html, opt) {
  opt = opt || {};
  if (opt.typeInfo) Object.keys(opt.typeInfo).forEach(k => { TYPE_INFO[k] = Object.assign({}, TYPE_INFO[k] || {}, opt.typeInfo[k]); });
  const { data, fn } = parseRegister(html);
  let base = String(opt.base || 'https://www.119fire.org.tw/').trim(); if (!/\/$/.test(base)) base += '/';
  const dir = String(opt.dir || 'courses').trim().replace(/^\/+|\/+$/g, '') || 'courses';
  const fees = opt.fees || {};
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const genDate = iso(today);
  let extraSlug = 0; const slugOf = {};
  const slug = r => slugOf[r] || (slugOf[r] = REGION_SLUG[r] || ('region' + (++extraSlug)));

  // 依「課程類別 × 地區」分組
  const groups = {};
  data.forEach(d => {
    if (!TYPE_INFO[d.type]) return;
    const key = d.type + '|' + d.region;
    const g = groups[key] || (groups[key] = { type: d.type, region: d.region, sessions: [] });
    d.sessions.forEach(s => {
      if (s.status === 'ended' || s.status === 'cancelled' || fn.isSessionExpired(s)) return;
      const full = Object.assign({ course: d.course, kind: kindOf(d.course) }, s, { region: d.region });
      const rg = fn.getSessionDateRange(full);
      full._start = rg ? rg.startDate : null; full._end = rg ? rg.endDate : null;
      g.sessions.push(full);
    });
  });
  Object.values(groups).forEach(g => g.sessions.sort((a, b) => (a._start || 0) - (b._start || 0)));
  const list = Object.values(groups).sort((a, b) =>
    Object.keys(TYPE_INFO).indexOf(a.type) - Object.keys(TYPE_INFO).indexOf(b.type) || a.region.localeCompare(b.region, 'zh-Hant'));
  list.forEach(g => g.file = g.type + '-' + slug(g.region) + '.html');

  const out = list.map(g => ({ name: g.file, title: shortRegion(g.region) + TYPE_INFO[g.type].label, sub: g.sessions.length + ' 個梯次', html: regionPage(g, list, fn, fees, base, dir) }));
  out.unshift({ name: 'index.html', title: '總覽頁', sub: '所有課程 × 地區連結', html: hubPage(list, base, dir) });
  const urls = out.map(o => base + dir + '/' + (o.name === 'index.html' ? '' : o.name));
  out.push({ name: 'sitemap.xml', title: 'sitemap.xml', sub: '提交到 Google Search Console', html:
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls.map(u => '  <url><loc>' + esc(u) + '</loc><lastmod>' + genDate + '</lastmod></url>').join('\n') + '\n</urlset>\n' });
  out.regionBlock = regionBlock(list, dir);   // 首頁「依地區找課程」區塊（GitHub 自動更新 index.html 用）
  return out;
}

/* ---------- 首頁「依地區找課程」區塊：只列目前有梯次的地區 ---------- */
function regionBlock(all, dir) {
  const types = Object.keys(TYPE_INFO).filter(t => all.some(g => g.type === t && g.sessions.length));
  const md = s => { const m = String(s.label).match(/(\d{1,2})月(\d{1,2})日/); return m ? m[1] + '/' + m[2] : ''; };
  const tabs = types.map((t, i) =>
    `<button type="button" class="rg-tab${i ? '' : ' on'}" data-t="${t}" role="tab" aria-selected="${i ? 'false' : 'true'}">${esc(TYPE_INFO[t].label)}</button>`).join('');
  const panels = types.map((t, i) => {
    const gs = all.filter(g => g.type === t && g.sessions.length);
    const known = REGION_AREAS.reduce((a, x) => a.concat(x[1]), []);
    const areas = REGION_AREAS.concat([['其他', gs.map(g => g.region).filter(r => known.indexOf(r) < 0)]]);
    const groups = areas.map(([area, regions]) => {
      const chips = regions.map(r => gs.find(g => g.region === r)).filter(Boolean).map(g => {
        const next = g.sessions.find(s => s.status !== 'paused');
        return `<a href="${dir}/${g.file}">${esc(shortRegion(g.region))}${next && md(next) ? `<small>${md(next)} 起</small>` : ''}</a>`;
      }).join('');
      return chips ? `<div class="rg-group"><div class="rg-area">${esc(area)}</div><div class="rg-chips">${chips}</div></div>` : '';
    }).join('');
    return `<div class="rg-panel${i ? '' : ' on'}" data-t="${t}" role="tabpanel">${groups}</div>`;
  }).join('');
  return `<div class="rg-tabs" role="tablist">${tabs}</div>${panels}<p class="rg-more"><a href="${dir}/">開課地區總覽 →</a></p>`;
}

/* ---------- 共用的頁首、頁尾、樣式 ---------- */
function pageShell({ title, desc, canonical, jsonld, body }) {
  return `<!DOCTYPE html>
<html lang="zh-TW">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(canonical)}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(canonical)}">
<link rel="icon" type="image/png" sizes="32x32" href="../favicon_32.png">
<link rel="icon" type="image/x-icon" href="../favicon.ico">
${jsonld.map(j => '<script type="application/ld+json">' + ld(j) + '<\/script>').join('\n')}
<style>
  :root { --teal-900:#0D373D; --teal-700:#1C575F; --cyan-500:#2FB3C4; --cyan-400:#4FC8D8; --cyan-100:#E3F5F7; --bg:#F6FAFA; --text-900:#14272A; --text-600:#5C7174; --border:#DEE7E8; --topbar:#D6ECEF; }
  * { box-sizing:border-box; margin:0; padding:0; }
  body { font-family:'Noto Sans TC','Microsoft JhengHei','PingFang TC',sans-serif; color:var(--text-900); background:var(--bg); line-height:1.75; }
  a { color:inherit; }
  header { background:var(--topbar); border-bottom:1px solid rgba(13,55,61,.08); }
  .nav { max-width:1040px; margin:0 auto; padding:12px 20px; display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; }
  .nav img { height:40px; display:block; }
  .nav-links { display:flex; gap:4px; flex-wrap:wrap; font-size:.88rem; font-weight:500; }
  .nav-links a { text-decoration:none; color:var(--teal-700); padding:6px 10px; border-radius:6px; }
  .nav-links a:hover { background:rgba(13,55,61,.06); }
  .nav-links .cta { background:var(--cyan-500); color:var(--teal-900); font-weight:700; border-radius:999px; padding:6px 16px; }
  .hero { background:var(--teal-900); color:#fff; }
  .hero-inner { max-width:1040px; margin:0 auto; padding:28px 20px 30px; }
  .crumb { font-size:.8rem; color:rgba(255,255,255,.65); margin-bottom:8px; }
  .crumb a { color:rgba(255,255,255,.85); text-decoration:none; }
  h1 { font-size:clamp(1.45rem,3.2vw,2rem); font-weight:900; line-height:1.35; }
  .hero p { color:rgba(255,255,255,.8); margin-top:8px; max-width:720px; font-size:.95rem; }
  main { max-width:1040px; margin:0 auto; padding:26px 20px 60px; }
  section { background:#fff; border:1px solid var(--border); border-radius:14px; padding:22px 24px; margin-bottom:18px; }
  h2 { font-size:1.2rem; color:var(--teal-900); margin-bottom:12px; }
  h3 { font-size:1.02rem; color:var(--teal-900); margin:18px 0 8px; }
  h3:first-of-type { margin-top:0; }
  table { width:100%; border-collapse:collapse; font-size:.93rem; table-layout:fixed; }
  th:nth-child(1) { width:34%; } th:nth-child(2) { width:44%; } th:nth-child(3) { width:22%; }
  th { text-align:left; font-size:.8rem; color:var(--text-600); font-weight:600; border-bottom:2px solid var(--border); padding:8px 10px; white-space:nowrap; }
  td { border-bottom:1px solid var(--border); padding:10px; vertical-align:top; }
  td.date { font-weight:700; color:var(--teal-900); white-space:nowrap; }
  .go { display:inline-block; background:var(--cyan-500); color:var(--teal-900); font-weight:700; text-decoration:none; padding:6px 14px; border-radius:999px; font-size:.85rem; white-space:nowrap; }
  .go.wait { background:#F7C27D; color:#5A2E00; }
  .off { display:inline-block; background:#EDEDED; color:#666; font-size:.8rem; font-weight:700; padding:3px 10px; border-radius:999px; white-space:nowrap; }
  .note { display:inline-block; font-size:.8rem; color:#7A5C00; background:#FFF7E0; border-radius:6px; padding:2px 8px; margin-top:4px; }
  .small { font-size:.8rem; color:var(--text-600); }
  .small a { color:var(--teal-700); }
  .empty { color:var(--text-600); font-size:.92rem; }
  .cta-box { display:flex; flex-wrap:wrap; gap:10px; margin-top:14px; }
  .btn { display:inline-block; text-decoration:none; font-weight:700; padding:11px 24px; border-radius:999px; background:var(--teal-900); color:#fff; }
  .btn.light { background:var(--cyan-500); color:var(--teal-900); }
  dl dt { font-weight:700; color:var(--teal-900); margin-top:12px; }
  dl dd { color:var(--text-900); font-size:.94rem; }
  .links { display:flex; flex-wrap:wrap; gap:8px; }
  .links a { text-decoration:none; border:1.5px solid var(--border); border-radius:999px; padding:5px 14px; font-size:.88rem; color:var(--teal-700); background:#fff; }
  .links a:hover { border-color:var(--cyan-500); background:var(--cyan-100); }
  .grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(210px,1fr)); gap:10px; }
  .grid a { display:block; text-decoration:none; border:1.5px solid var(--border); border-radius:12px; padding:12px 14px; background:#fff; }
  .grid a:hover { border-color:var(--cyan-500); background:var(--cyan-100); }
  .grid b { color:var(--teal-900); }
  .grid span { display:block; font-size:.8rem; color:var(--text-600); }
  footer { background:var(--teal-900); color:rgba(255,255,255,.65); font-size:.85rem; }
  .foot { max-width:1040px; margin:0 auto; padding:28px 20px; display:flex; flex-wrap:wrap; gap:20px 48px; }
  .foot b { color:#fff; display:block; margin-bottom:4px; }
  .foot a { color:rgba(255,255,255,.75); }
  @media (max-width:640px) {
    section { padding:18px 16px; }
    table, tbody, tr, td { display:block; width:100%; }
    thead { display:none; }
    tr { border-bottom:1px solid var(--border); padding:10px 0; }
    td { border:none; padding:2px 0; }
  }
</style>
</head>
<body>
<header>
  <nav class="nav">
    <a href="../index.html"><img src="../logo_nav.png" alt="${ORG}" height="40"></a>
    <div class="nav-links">
      <a href="../index.html">首頁</a>
      <a href="../about.html">關於我們</a>
      <a href="index.html">開課地區</a>
      <a href="../lookup.html">查詢專區</a>
      <a href="../contact.html">聯絡我們</a>
      <a class="cta" href="../index.html#courses">線上報名</a>
    </div>
  </nav>
</header>
${body}
<footer>
  <div class="foot">
    <div><b>${ORG}</b>以教育推動防災，以研究支持實務</div>
    <div><b>台北總管理處</b>台北市中正區延平南路65號2樓<br>TEL：${PHONE}<br><a href="mailto:feaf@119fire.org.tw">feaf@119fire.org.tw</a></div>
    <div><b>中區南區營運中心</b>TEL：(05)283-8119<br><a href="mailto:sfireman119@gmail.com">sfireman119@gmail.com</a></div>
  </div>
</footer>
<script>
/* 已結束的梯次自動隱藏（頁面一段時間沒重新產生也不會顯示過期日期） */
(function () {
  var t = new Date(); t.setHours(0, 0, 0, 0);
  document.querySelectorAll('tr[data-end]').forEach(function (tr) {
    var p = tr.getAttribute('data-end').split('-');
    if (new Date(+p[0], +p[1] - 1, +p[2]) < t) tr.parentNode.removeChild(tr);
  });
  document.querySelectorAll('table[data-kind]').forEach(function (tb) {
    if (!tb.querySelector('tbody tr')) {
      var p = document.createElement('p'); p.className = 'empty';
      p.innerHTML = '本頁列出的梯次已結束，請<a href="' + tb.getAttribute('data-more') + '">點此查看最新梯次</a>。';
      tb.parentNode.replaceChild(p, tb);
    }
  });
})();
<\/script>
</body>
</html>
`;
}

/* ---------- 單一「課程 × 地區」頁 ---------- */
function regionPage(g, all, fn, fees, base, dir) {
  const info = TYPE_INFO[g.type], R = shortRegion(g.region);
  const canonical = base + dir + '/' + g.file;
  const regInfo = fn.REGION_INFO[g.region];
  const address = regInfo ? regInfo.address : '';
  const kinds = KIND_ORDER.filter(k => g.sessions.some(s => s.kind === k))
    .concat([...new Set(g.sessions.map(s => s.kind))].filter(k => KIND_ORDER.indexOf(k) < 0));
  const kindText = info.hideKind ? '' : kinds.length ? kinds.map(k => k.replace(/\(.+\)/, '')).filter((v, i, a) => a.indexOf(v) === i).join('・') : '初訓・複訓';
  const regLink = k => '../register.html?type=' + g.type + (k ? '&kind=' + encodeURIComponent(k) : '') + '&region=' + encodeURIComponent(g.region) + '&mode=region';
  // 標題直接寫出最近一梯的日期（優先選可報名的梯次；額滿的可候補，其次才用）。GitHub 每天自動更新
  const md = s => { const m = String(s.label).match(/(\d{1,2})月(\d{1,2})日/); return m ? m[1] + '/' + m[2] : ''; };
  const nextOpen = g.sessions.find(s => s.status !== 'paused' && s.status !== 'full') || g.sessions.find(s => s.status !== 'paused');
  const nextMD = nextOpen ? md(nextOpen) : '';
  const title = nextMD
    ? `${R}${info.label}${kindText}${info.titleNote || ''}｜${nextMD} 開課｜線上報名｜${ORG}`
    : `${R}${info.label}訓練${info.titleNote || ''}｜${kindText} 開課日期與線上報名｜${ORG}`;
  const firstDates = g.sessions.filter(s => s.status !== 'paused').slice(0, 3).map(s => s.label.replace(/（[一二三四五六日]）/g, '')).join('、');
  const desc = `${nextMD ? R + info.label + '最近 ' + nextMD + ' 開課。' : ''}${R}${info.label}${kindText}近期梯次：${firstDates || '請洽本會'}。${info.lead || ''}上課地點：${address || g.region}。可線上報名並查看即時名額。`;

  const tables = kinds.map(k => {
    const ss = g.sessions.filter(s => s.kind === k);
    const rows = ss.map(s => {
      const t = fn.getSessionTime(s);
      const addr = s.address && s.address !== address ? `<div class="small">地點：${esc(s.address)}</div>` : '';
      let act;
      if (s.status === 'paused') act = `<span class="off">${esc(s.statusText || '暫停報名')}</span>`;
      else if (s.status === 'full') act = `<a class="go wait" href="${regLink(k)}">候補登記</a>`;
      else act = `<a class="go" href="${regLink(k)}">查看名額・報名</a>`;
      return `<tr data-end="${iso(s._end)}">
        <td class="date">${esc(s.label)}</td>
        <td>${esc(t)}${addr}${s.note ? `<div class="note">${esc(s.note)}</div>` : ''}</td>
        <td>${act}<div class="small" style="margin-top:4px"><a href="../brochure.html?batch=${encodeURIComponent(s.id)}">招生簡章</a></div></td>
      </tr>`;
    }).join('');
    return `<h3>${esc(info.label)}${info.hideKind && k === '初訓' ? '' : `（${esc(k)}）`}</h3>
      <table data-kind="${esc(k)}" data-more="${regLink(k)}"><thead><tr><th>上課日期</th><th>上課時間</th><th>報名</th></tr></thead><tbody>${rows}</tbody></table>`;
  }).join('');

  const feeLines = kinds.map(k => fees[g.type + '|' + k] ? `${info.hideKind ? '' : k + ' '}${Number(fees[g.type + '|' + k]).toLocaleString()} 元` : '').filter(Boolean);
  const feeHtml = feeLines.length ? `<h3>報名費用</h3><p>${esc(feeLines.join('、'))}（個別梯次另有標示者，以該梯次標示為準）</p>` : '';
  const timeLine = regInfo && regInfo.time ? Object.keys(regInfo.time).map(k => `${k}：${regInfo.time[k]}`).join('<br>') : '';

  const sameCourse = all.filter(x => x.type === g.type && x !== g).map(x => `<a href="${x.file}">${esc(shortRegion(x.region))}</a>`).join('');
  const sameRegion = all.filter(x => x.region === g.region && x !== g).map(x => `<a href="${x.file}">${esc(R)}${esc(TYPE_INFO[x.type].label)}</a>`).join('');

  const jsonld = [{
    '@context': 'https://schema.org', '@type': 'Course',
    name: `${R}${info.label}訓練${kindText ? `（${kindText}）` : ''}`, description: desc,
    provider: { '@type': 'Organization', name: ORG, url: base },
    hasCourseInstance: g.sessions.filter(s => s._start).map(s => ({
      '@type': 'CourseInstance', name: info.hideKind ? info.label : s.course, courseMode: 'Onsite',
      startDate: iso(s._start), endDate: iso(s._end),
      location: { '@type': 'Place', name: g.region, address: s.address || address || g.region }
    }))
  }, {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: '首頁', item: base },
      { '@type': 'ListItem', position: 2, name: '開課地區', item: base + dir + '/' },
      { '@type': 'ListItem', position: 3, name: `${R}${info.label}`, item: canonical }
    ]
  }, {
    '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: info.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } }))
  }];

  const body = `
<div class="hero"><div class="hero-inner">
  <div class="crumb"><a href="../index.html">首頁</a> › <a href="index.html">開課地區</a> › ${esc(R)}${esc(info.label)}</div>
  <h1>${esc(R)}${esc(info.label)}訓練｜${esc(kindText)}開課日期</h1>
  <p>${esc(ORG)}在${esc(g.region)}開辦${esc(info.label)}${info.hideKind ? '訓練' : esc(kindText)}，以下為近期梯次。點選「查看名額・報名」即可查看即時名額並線上報名。</p>
</div></div>
<main>
  <section>
    <h2>${esc(R)}近期梯次</h2>
    ${info.lead ? `<div style="margin:10px 0 14px;padding:14px 16px;background:#FFF7E0;border-left:5px solid #E0A100;border-radius:0 8px 8px 0"><b style="font-size:1.1rem">${esc(info.lead)}</b><br>${esc(info.leadMore || '')}</div>` : ''}
    ${g.sessions.length ? tables : `<p class="empty">${esc(g.region)}目前沒有排定的梯次，請參考<a href="index.html">其他地區</a>，或來電 ${PHONE} 洽詢。</p>`}
    <div class="cta-box"><a class="btn" href="${regLink(kinds.length === 1 ? kinds[0] : '')}">線上報名 ${esc(R)}${esc(info.label)}</a><a class="btn light" href="tel:0223612119">電話洽詢 ${PHONE}</a></div>
  </section>
  <section>
    <h2>上課地點與時間</h2>
    ${address ? `<p><b>${esc(g.region)}上課地點：</b>${esc(address)}</p>` : ''}
    ${timeLine && g.type === 'fire' ? `<p style="margin-top:6px"><b>上課時間：</b><br>${esc(timeLine).replace(/&lt;br&gt;/g, '<br>')}</p>` : ''}
    <p class="small" style="margin-top:6px">各梯次實際時間以上表及上課通知為準。</p>
    ${feeHtml}
  </section>
  <section>
    <h2>關於${esc(info.label)}訓練</h2>
    <p>${esc(info.intro)}</p>
    <dl>${info.faq.map(([q, a]) => `<dt>${esc(q)}</dt><dd>${esc(a)}</dd>`).join('')}</dl>
  </section>
  <section>
    <h2>其他地區與課程</h2>
    ${sameCourse ? `<h3>其他地區的${esc(info.label)}</h3><div class="links">${sameCourse}</div>` : ''}
    ${sameRegion ? `<h3>${esc(R)}的其他課程</h3><div class="links">${sameRegion}</div>` : ''}
    <p class="small" style="margin-top:12px"><a href="index.html">查看所有開課地區</a></p>
  </section>
</main>`;
  return pageShell({ title, desc, canonical, jsonld, body });
}

/* ---------- 總覽頁 ---------- */
function hubPage(all, base, dir) {
  const canonical = base + dir + '/';
  const title = `開課地區總覽｜防火管理人・保安監督人・保安檢查員訓練｜${ORG}`;
  const desc = `${ORG}全台開課地區：` + [...new Set(all.map(g => shortRegion(g.region)))].join('、') + '。查看各地區近期梯次並線上報名。';
  const blocks = Object.keys(TYPE_INFO).map(t => {
    const gs = all.filter(g => g.type === t);
    if (!gs.length) return '';
    return `<section><h2>${esc(TYPE_INFO[t].label)}訓練</h2><div class="grid">${gs.map(g => {
      const next = g.sessions.find(s => s.status !== 'paused');
      return `<a href="${g.file}"><b>${esc(shortRegion(g.region))}${esc(TYPE_INFO[t].label)}</b><span>${next ? '最近梯次：' + esc(next.label.replace(/（[一二三四五六日]）/g, '')) : '目前無排定梯次'}</span></a>`;
    }).join('')}</div></section>`;
  }).join('');
  const body = `
<div class="hero"><div class="hero-inner">
  <div class="crumb"><a href="../index.html">首頁</a> › 開課地區</div>
  <h1>開課地區總覽</h1>
  <p>選擇課程與地區，查看近期梯次、上課地點，並線上報名。</p>
</div></div>
<main>${blocks}</main>`;
  const jsonld = [{ '@context': 'https://schema.org', '@type': 'Organization', name: ORG, url: base, telephone: '+886-2-2361-2119', email: 'feaf@119fire.org.tw' }];
  return pageShell({ title, desc, canonical, jsonld, body });
}


/* ===================== 執行 ===================== */
function main() {
  const root = path.resolve(__dirname, '..');
  const cfgPath = path.join(__dirname, 'course-pages-config.json');
  const cfg = fs.existsSync(cfgPath) ? JSON.parse(fs.readFileSync(cfgPath, 'utf8')) : {};
  const regPath = path.join(root, 'register.html');
  if (!fs.existsSync(regPath)) throw new Error('找不到 register.html：' + regPath);
  const html = fs.readFileSync(regPath, 'utf8');

  const out = build(html, cfg);
  const dir = path.join(root, String(cfg.dir || 'courses').replace(/^\/+|\/+$/g, ''));
  fs.mkdirSync(dir, { recursive: true });
  out.forEach(o => fs.writeFileSync(path.join(dir, o.name), o.html, 'utf8'));

  // 首頁「依地區找課程」：更新 index.html 內兩個標記之間的內容（只改發布出去的網站，不改 GitHub 上的檔案）
  const idx = path.join(root, 'index.html');
  if (fs.existsSync(idx)) {
    const s = fs.readFileSync(idx, 'utf8');
    const re = /(<!--REGION-LINKS-START-->)[\s\S]*?(<!--REGION-LINKS-END-->)/;
    if (re.test(s)) {
      fs.writeFileSync(idx, s.replace(re, (m, a, b) => a + '\n' + out.regionBlock + '\n' + b), 'utf8');
      console.log('✅ 已更新首頁「依地區找課程」區塊');
    }
  }

  const pages = out.filter(o => o.name.endsWith('.html'));
  console.log('✅ 已產生 ' + pages.length + ' 個網頁＋sitemap.xml 到 ' + path.relative(root, dir) + '/');
  out.forEach(o => console.log('   ' + o.name.padEnd(28) + (o.sub || '')));
}

try { main(); }
catch (e) { console.error('❌ 課程地區頁面產生失敗：' + e.message); process.exit(1); }
