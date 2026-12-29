/* ============================================================
   共用系統清單（4 位同仁都看得到）
   要新增、改名、換網址，只改這一區
   有限制的系統請改 admin/index.html 或 owner/index.html，不要寫在這裡
   ［名稱, 說明, 連結］
   連結寫 tools/檔名.html ＝放在 tools 資料夾的工具
   連結寫 https://...     ＝已經有網址的系統
   連結留空 ''            ＝畫面顯示「準備中」
   ============================================================ */
const SITE = 'https://www.119fire.org.tw/courses/';
const COURSES = {   // 報名：課程 → 地區: 官網頁面代號（例 fire-taipei.html）
  '防火管理人': ['fire', {台北:'taipei', 基隆:'keelung', 宜蘭:'yilan', 桃園:'taoyuan', 中壢:'zhongli', 新竹:'hsinchu', 苗栗:'miaoli', 台中:'taichung', 南投:'nantou', 嘉義:'chiayi', 台南:'tainan', 高雄:'kaohsiung', 花蓮:'hualien', 澎湖:'penghu', 金門:'kinmen'}],
  '保安監督人': ['security', {台北:'taipei', 桃園:'taoyuan', 中壢:'zhongli', 新竹:'hsinchu', 台中:'taichung', 嘉義:'chiayi'}],
  '保安檢查員': ['inspector', {台北:'taipei', 桃園:'taoyuan', 中壢:'zhongli', 新竹:'hsinchu', 台中:'taichung', 嘉義:'chiayi', 台南:'tainan', 高雄:'kaohsiung'}],
};
const SYSTEMS = {
  '團體報名': [
    ['團體報名進度', '每一團有哪些人、名單確認、通知、追加與換人', 'tools/group.html#board'],
    ['保留名額', '公司還沒給名單，先把位子留下來（手機也可以用）', 'tools/group.html#reserve'],
    ['公司名單匯入', '公司寄來的 Excel，上傳或貼上後寫進主資料庫', 'tools/group.html#import'],
    ['保留名額補姓名', '把先保留的名額改成正確的學員', 'tools/group.html#reserved'],
  ],
  '報名資料查詢': [
    ['學員資料查詢', '報名、匯款、發票狀態，也可以改班、取消報名', 'tools/student.html#reg'],
    ['駐班前作業', '匯出特定梯次名單／未來班級人數／紙本、手開發票清單確認', 'tools/reg-work.html'],
  ],
  '課前與駐班': [
    ['上課通知產生器', '寄送上課通知並記錄寄送情形', 'tools/notice.html'],
    ['課前電話確認表', '課前提醒電話與匯款核對', 'tools/phone.html'],
    ['PT駐班SOP', '各地區駐班流程檢核', 'tools/pt-sop.html'],
    ['特定梯次未確認名單', '開課當天：還沒做資料確認的學員', 'tools/reg-work.html#unconfirmed'],
  ],
  '班務': [
    ['班務管理系統', '名冊匯入、開班到結案的各式表單', 'tools/class-admin.html'],
    ['上課證明產生系統', '課前、課後上課證明列印', 'tools/certificate.html'],
  ],
  '證書與月報': [
    ['照片排版列印', '1 吋照片排滿 A4，載入待印照片', 'tools/photo-print.html'],
    ['製作證書、標籤、大宗單', '填入核准字號，產生標籤及大宗單', 'tools/doc-label.html'],
    ['資料彙整合併工具', '消防署月報、滿意度月報、師資表', 'tools/monthly-report.html'],
  ],
  '結訓學員': [
    ['回訓電話提醒', '列出證書到期、還沒回訓的學員，記錄電話結果', 'tools/grad-work.html#call'],
    ['結訓學員轉報名', '舊學員直接報名新的梯次', 'tools/grad-work.html#transfer'],
  ],
  '查詢': [
    ['證書證號、寄件日期與掛號單', '查證號與寄件日期，一鍵到郵局查件', 'tools/student.html#cert'],
    ['消防署安全管理系統', '消防署網站，需用機構帳號登入', 'https://fsms.nfa.gov.tw/FSMS/Function/login/Login.aspx'],
    ['學員查詢專區', '學員自行查詢與資料確認頁面', 'https://www.119fire.org.tw/lookup.html'],
  ],
  '雲端資料庫': [
    ['報名主資料庫', 'Google 試算表，需有權限的帳號', 'https://docs.google.com/spreadsheets/d/1-xU8tZELA8UlPgnMJGjF34XYkXomwcat3b9EWlI5x44/edit'],
    ['學員結訓資料庫', 'Google 試算表，需有權限的帳號', 'https://docs.google.com/spreadsheets/d/1FzFCWOn1z-k1imkFJ9BdpbVp70NUX8CDA7ukS9C6ZAo/edit'],
  ],
};
/* ================= 以下不用修改 ================= */
const ROOT = window.EXTRA ? '../' : '';
const GROUPS = {...window.EXTRA, ...SYSTEMS};
function card(name, desc, url){
  const el = document.createElement(url ? 'a' : 'div');
  el.className = url ? 'item' : 'item off';
  if(url){ el.href = url; el.target = '_blank'; el.rel = 'noopener'; }
  const b = document.createElement('b'), s = document.createElement('span');
  b.textContent = name; s.textContent = url ? desc : '準備中';
  el.append(b, s);
  return el;
}
const list = document.getElementById('list');
function link(text, url, cls){
  const a = document.createElement('a');
  a.textContent = text; a.href = url; a.target = '_blank'; a.rel = 'noopener'; if(cls) a.className = cls;
  return a;
}
{
  const sec = document.createElement('section'), h = document.createElement('h2'), box = document.createElement('div'),
        tabs = document.createElement('div'), areas = document.createElement('div');
  h.textContent = '協助學員報名、課程表'; tabs.className = 'tabs'; areas.className = 'areas';
  for(const [course, [code, regions]] of Object.entries(COURSES)){
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = course;
    b.onclick = () => {
      for(const x of tabs.children) x.setAttribute('aria-pressed', x === b);
      areas.replaceChildren(...Object.entries(regions).map(([n, p]) => link(n, SITE + code + '-' + p + '.html')));
    };
    tabs.append(b);
  }
  tabs.firstChild.click();
  box.append(tabs, areas, link('全部課程與地區總覽', SITE, 'more'));
  sec.append(h, box); list.append(sec);
}
for(const [group, items] of Object.entries(GROUPS)){
  const sec = document.createElement('section'), h = document.createElement('h2'), ul = document.createElement('ul');
  h.textContent = group;
  for(let [name, desc, url] of items){
    if(/^(tools|admin|owner)\//.test(url)){
      // 檔案還沒上傳就顯示準備中；上傳後自動變成可點
      url = window.FILES && !window.FILES.includes(url.split('#')[0]) ? '' : ROOT + url;
    }
    const li = document.createElement('li');
    li.append(card(name, desc, url));
    ul.append(li);
  }
  sec.append(h, ul); list.append(sec);
}
// 上課通知：已發通知的班有人還沒寄，就在卡片上顯示人數（沒有就不顯示；讀不到也不影響入口）
(async () => {
  const el = document.querySelector('a[href$="tools/notice.html"]'); if(!el) return;
  try {
    const key = localStorage.getItem('reg-work-key'); if(!key) return;
    const url = localStorage.getItem('reg-work-url') || 'https://script.google.com/macros/s/AKfycbzkIaz1EegxlRQ9NjeygvC3iah7nuT7clXfMXc3NKLar94bpMBfJ9Lnb-FFC0sBi734/exec';
    const j = await (await fetch(url, {method:'POST', headers:{'Content-Type':'text/plain;charset=utf-8'}, body:JSON.stringify({action:'ptlLate', key})})).json();
    const skip = JSON.parse(localStorage.getItem('notice-late-skip') || '[]');
    const n = (j.list || []).reduce((a, s) => a + s.left.filter(p => !skip.includes(p.key)).length, 0);
    if(!n) return;
    const t = document.createElement('span');
    t.textContent = `已發通知的班，還有 ${n} 人沒寄`;
    t.style.cssText = 'display:inline-block;margin-top:6px;padding:2px 10px;border-radius:6px;background:#FFF0CC;color:#7A4B00;font-weight:700';
    el.append(t);
  } catch(e) {}
})();
