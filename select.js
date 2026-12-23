/* التحديد بالضغط المطول على الحساب */
const sel = new Set();
let pressT = 0, px = 0, py = 0, longDone = false;

const selBar = document.createElement('div');
selBar.id = 'selbar';
selBar.hidden = true;
selBar.innerHTML = '<button data-s="back" aria-label="رجوع">→</button><b></b>' +
  '<button data-s="del" aria-label="حذف">🗑</button><button data-s="edit" aria-label="تعديل">✏️</button>' +
  '<button data-s="all" aria-label="تحديد الكل">☑</button>';
document.body.appendChild(selBar);

const style = document.createElement('style');
style.textContent = `
#selbar{position:fixed;top:0;left:0;right:0;z-index:50;display:flex;align-items:center;gap:6px;padding:12px 10px;background:#303030;color:#fff;font-size:19px}
#selbar[hidden]{display:none}
#selbar b{flex:1;font-weight:400}
#selbar button{background:none;border:0;color:#fff;font-size:23px;padding:6px 10px}
#list .card{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
#list .card.picked{background:#d3d3d3}
.dark #list .card.picked{background:#3a4a55}
#list .trow{-webkit-touch-callout:none}
#list .trow.picked{background:#b9e3f7;border-radius:10px;box-shadow:0 0 0 3px #00a8e8}
.dark #list .trow.picked{background:#3a4a55}`;
document.head.appendChild(style);

// الحسابات في الشاشة الرئيسية، والمبالغ (القيود) داخل الحساب
const PICK = 'li.card[data-id], li.trow[data-eid]';
const idOf = (li) => Number(li.dataset.eid || li.dataset.id);
const cards = () => [...document.querySelectorAll('#list li.card[data-id], #list li.trow[data-eid]')];
let selAcc = null; // الشاشة التي تم فيها التحديد

function paintSel() {
  cards().forEach((li) => li.classList.toggle('picked', sel.has(idOf(li))));
  selBar.hidden = !sel.size;
  selBar.querySelector('b').textContent = `${sel.size} محدد`;
  selBar.querySelector('[data-s="edit"]').hidden = sel.size !== 1;
}

function toggleSel(id) {
  if (!sel.delete(id)) sel.add(id);
  paintSel();
}

// بعد أي إعادة رسم: أبقِ المحدد الظاهر فقط
const _render3 = render;
render = function () {
  _render3();
  if (selAcc !== openId) { sel.clear(); selAcc = openId; }
  const shown = new Set(cards().map(idOf));
  [...sel].forEach((id) => { if (!shown.has(id)) sel.delete(id); });
  paintSel();
};

const stopPress = () => clearTimeout(pressT);
$('list').addEventListener('pointerdown', (e) => {
  stopPress();
  longDone = false;
  const li = e.target.closest(PICK);
  if (!li || e.target.closest('[data-add], [data-del]')) return;
  px = e.clientX; py = e.clientY;
  pressT = setTimeout(() => {
    longDone = true;
    if (navigator.vibrate) navigator.vibrate(30);
    toggleSel(idOf(li));
  }, 500);
});
$('list').addEventListener('pointermove', (e) => {
  if (Math.hypot(e.clientX - px, e.clientY - py) > 10) stopPress();
});
['pointerup', 'pointercancel', 'pointerleave'].forEach((n) => $('list').addEventListener(n, stopPress));
$('list').addEventListener('contextmenu', (e) => { if (e.target.closest(PICK)) e.preventDefault(); });

// في وضع التحديد: الضغطة العادية تحدد أو تلغي بدل فتح الحساب
$('list').addEventListener('click', (e) => {
  const li = e.target.closest(PICK);
  if (!li || (!longDone && !sel.size)) return;
  e.stopImmediatePropagation();
  if (longDone) longDone = false;
  else toggleSel(idOf(li));
}, true);

selBar.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-s]');
  if (!b) return;
  const act = b.dataset.s;
  if (act === 'all') {
    cards().forEach((li) => sel.add(idOf(li)));
    return paintSel();
  }
  const inAcc = openId !== null;
  if (act === 'del') {
    if (!(await appConfirm(inAcc ? `حذف ${sel.size} قيد؟` : `حذف ${sel.size} حساب وكل قيودهم؟`))) return;
    if (inAcc) db.entries = db.entries.filter((x) => !sel.has(x.id));
    else {
      db.entries = db.entries.filter((x) => !sel.has(x.accountId));
      db.accounts = db.accounts.filter((a) => !sel.has(a.id));
    }
    save();
  }
  const item = act === 'edit' && (inAcc ? db.entries : db.accounts).find((x) => sel.has(x.id));
  sel.clear();
  render();
  if (!item) return;
  if (inAcc) openDlg('ent', null, item, openId);
  else openDlg('ea', item);
});

/* تصغير وترتيب نافذة الإضافة */
style.textContent += `
#dlg{padding:10px;width:min(90vw,380px)}
#dlg .dt{font-size:18px;padding:8px;margin-bottom:8px}
#dlg .row{gap:6px;margin-bottom:6px}
#dlg .row[hidden],#dlg .kinds[hidden]{display:none}
#dlg .ic{width:32px;height:32px;font-size:15px}
#dlg .lbl{font-size:15px;min-width:32px;text-align:center}
#dlg .row input,#dlg .row select{padding:0 6px;height:38px;font-size:15px}
#dlg .row input[type=date],#dlg .row input[type=time]{flex:1 1 0;width:0;height:36px;font-size:14px}
#dlg .act{margin-top:2px;gap:8px}
#dlg .kinds{gap:12px;font-size:15px}
#dlg .kinds input{width:18px;height:18px}
#dlg .save{padding:7px 16px;font-size:15px}
#dlg .save2{margin-top:8px;padding:8px;font-size:14px}`;

/* منع تكرار اسم الحساب في كل التصنيفات */
const nameKey = (s) => String(s).replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا')
  .replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, ' ').trim().toLowerCase();

const _submitDlg = submitDlg;
submitDlg = function (next) {
  if (mode === 'na' || mode === 'ea') {
    const k = nameKey($('f-name').value);
    const sameAsBefore = editAcc && nameKey(editAcc.name) === k;
    const dup = k && !sameAsBefore && db.accounts.find((a) => a !== editAcc && nameKey(a.name) === k);
    if (dup) {
      const bk = db.books.find((b) => b.id === dup.bookId);
      return alert(`الاسم «${dup.name}» موجود بالفعل${bk ? ` في تصنيف «${bk.name}»` : ''}`);
    }
  }
  return _submitDlg(next);
};

/* تصغير إضافي */
style.textContent += `
#dlg{padding:8px;width:min(80vw,320px)}
#dlg .dt{font-size:15px;padding:6px;margin-bottom:6px}
#dlg .row{margin-bottom:4px}
#dlg .ic{width:26px;height:26px;font-size:12px}
#dlg .lbl{font-size:13px;min-width:26px}
#dlg .row input,#dlg .row select{height:32px;font-size:13px}
#dlg .row input[type=date],#dlg .row input[type=time]{height:30px;font-size:12px}
#dlg .kinds{font-size:13px}
#dlg .kinds input{width:16px;height:16px}
#dlg .save{padding:5px 12px;font-size:13px}
#dlg .save2{margin-top:6px;padding:6px;font-size:12px}`;

/* العملة مع التاريخ، والهاتف مع الساعة */
(function () {
  const curRow = $('f-cur').closest('.row');
  const phoneRow = $('f-phone').closest('.row');
  const oldRow = $('f-date').closest('.row');
  const tag = (row) => [...row.children].forEach((el) => { el.dataset.m = row.dataset.m; });
  tag(curRow);
  tag(phoneRow);
  $('f-date').dataset.m = $('f-time').dataset.m = 'na ent';
  curRow.querySelector('.lbl').remove();
  curRow.appendChild($('f-date'));
  phoneRow.appendChild($('f-time'));
  curRow.dataset.m = phoneRow.dataset.m = 'na ea ent';
  oldRow.remove();
})();
style.textContent += `
#dlg .row>[hidden]{display:none}
#dlg .row>select,#dlg .row>input[type=tel]{flex:1 1 0;width:0}`;

/* رسائل التنبيه بشكل التطبيق بدل رسالة المتصفح */
const msgBox = document.createElement('dialog');
msgBox.id = 'msgbox';
msgBox.innerHTML = '<div class="dt">دكاني</div><p></p><button type="button">حسناً</button>';
document.body.appendChild(msgBox);
msgBox.querySelector('button').addEventListener('click', () => msgBox.close());
style.textContent += `
#msgbox{width:min(80vw,320px);padding:10px;text-align:center}
#msgbox .dt{font-size:16px;padding:6px;margin-bottom:8px}
#msgbox p{margin:12px 4px;font-size:17px;white-space:pre-line}
#msgbox button{background:#00a8e8;color:#fff;border:0;border-radius:8px;padding:8px 34px;font-size:16px}`;
window.alert = (msg) => {
  msgBox.querySelector('p').textContent = msg;
  if (!msgBox.open) msgBox.showModal();
};

/* تأكيد وإدخال بشكل التطبيق */
function appAsk(msg, value) {
  return new Promise((done) => {
    const isText = value !== undefined;
    const d = document.createElement('dialog');
    d.className = 'askbox';
    d.innerHTML = '<div class="dt">دكاني</div><p></p><input><div><button type="button" data-y>حسناً</button><button type="button" data-n>إلغاء</button></div>';
    d.querySelector('p').textContent = msg;
    const inp = d.querySelector('input');
    if (isText) inp.value = value; else inp.remove();
    const end = (ok) => { d.close(); d.remove(); done(isText ? (ok ? inp.value : null) : ok); };
    d.querySelector('[data-y]').onclick = () => end(true);
    d.querySelector('[data-n]').onclick = () => end(false);
    d.addEventListener('cancel', (e) => { e.preventDefault(); end(false); });
    document.body.appendChild(d);
    d.showModal();
  });
}
function appConfirm(msg) { return appAsk(msg); }
function appPrompt(msg, value = '') { return appAsk(msg, value); }
style.textContent += `
.askbox{width:min(80vw,320px);padding:10px;text-align:center}
.askbox .dt{font-size:16px;padding:6px;margin-bottom:8px}
.askbox p{margin:12px 4px;font-size:17px;white-space:pre-line}
.askbox input{width:100%;box-sizing:border-box;padding:8px;font-size:17px;text-align:center;border:1px solid #00a8e8;border-radius:6px;margin-bottom:10px}
.askbox button{background:#00a8e8;color:#fff;border:0;border-radius:8px;padding:8px 24px;font-size:16px;margin:0 6px}
.askbox button[data-n]{background:#777}`;

/* منع تحديد النص وقائمة "نسخ / مشاركة" في كل التطبيق ما عدا خانات الكتابة */
style.textContent += `
body,body *{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
body input,body textarea{-webkit-user-select:text;user-select:text}`;
['contextmenu', 'selectstart'].forEach((n) => document.addEventListener(n, (e) => {
  const t = e.target.nodeType === 1 ? e.target : e.target.parentElement;
  if (!t || !t.closest('input,textarea')) e.preventDefault();
}));

/* شريط التحديد بنفس شكل شريط التطبيق */
style.textContent += `
#selbar{background:linear-gradient(135deg,#00b4f5,#0072c6);box-shadow:0 2px 10px rgba(0,60,100,.3);box-sizing:border-box}`;
const fitSelBar = () => {
  const h = document.querySelector('header.top').offsetHeight;
  if (h) selBar.style.minHeight = `${h}px`;
};
const _paintSel = paintSel;
paintSel = function () { _paintSel(); if (sel.size) fitSelBar(); };



/* كتابة المبلغ بالحروف العربية أسفل خانة المبلغ */
(function amountWordsFeature(){
  const amount = $('f-amount');
  if (!amount) return;
  const row = amount.closest('.row');
  const words = document.createElement('div');
  words.id = 'f-amount-words';
  words.setAttribute('aria-live','polite');
  row.insertAdjacentElement('afterend', words);

  const ones = ['صفر','واحد','اثنان','ثلاثة','أربعة','خمسة','ستة','سبعة','ثمانية','تسعة'];
  const tens = ['','','عشرون','ثلاثون','أربعون','خمسون','ستون','سبعون','ثمانون','تسعون'];
  const teens = ['عشرة','أحد عشر','اثنا عشر','ثلاثة عشر','أربعة عشر','خمسة عشر','ستة عشر','سبعة عشر','ثمانية عشر','تسعة عشر'];
  const hundreds = ['','مائة','مائتان','ثلاثمائة','أربعمائة','خمسمائة','ستمائة','سبعمائة','ثمانمائة','تسعمائة'];
  function under100(n){
    if(n<10)return ones[n];
    if(n<20)return teens[n-10];
    const u=n%10,t=Math.floor(n/10);
    return u ? ones[u]+' و'+tens[t] : tens[t];
  }
  function under1000(n){
    const h=Math.floor(n/100),r=n%100;
    if(!h)return under100(r);
    return hundreds[h]+(r?' و'+under100(r):'');
  }
  function integerWords(n){
    if(n===0)return 'صفر';
    const parts=[];
    const millions=Math.floor(n/1000000); n%=1000000;
    const thousands=Math.floor(n/1000); n%=1000;
    if(millions) parts.push(millions===1?'مليون':millions===2?'مليونان':under1000(millions)+' مليون');
    if(thousands) parts.push(thousands===1?'ألف':thousands===2?'ألفان':thousands<11?under1000(thousands)+' آلاف':under1000(thousands)+' ألف');
    if(n) parts.push(under1000(n));
    return parts.join(' و');
  }
  function currencyName(){
    const c = mode==='ent' ? ((db.accounts.find(a=>a.id===entAcc)||{}).currency||'محلي') : ($('f-cur')?.value||'محلي');
    const names={
      'محلي':['وحدة','وحدتان','وحدات','وحدة'], 'EGP':['جنيه','جنيهان','جنيهات','جنيه'],
      'جنيه مصري':['جنيه','جنيهان','جنيهات','جنيه'], 'SAR':['ريال','ريالان','ريالات','ريال'],
      'ريال سعودي':['ريال','ريالان','ريالات','ريال'], 'AED':['درهم','درهمان','دراهم','درهم'],
      'درهم إماراتي':['درهم','درهمان','دراهم','درهم'], 'KWD':['دينار','ديناران','دنانير','دينار'],
      'دينار كويتي':['دينار','ديناران','دنانير','دينار'], 'QAR':['ريال','ريالان','ريالات','ريال'],
      'BHD':['دينار','ديناران','دنانير','دينار'],'OMR':['ريال','ريالان','ريالات','ريال'],
      'JOD':['دينار','ديناران','دنانير','دينار'],'IQD':['دينار','ديناران','دنانير','دينار'],
      'LYD':['دينار','ديناران','دنانير','دينار'],'TND':['دينار','ديناران','دنانير','دينار'],
      'DZD':['دينار','ديناران','دنانير','دينار'],'MAD':['درهم','درهمان','دراهم','درهم'],
      'SDG':['جنيه','جنيهان','جنيهات','جنيه'],'LBP':['ليرة','ليرتان','ليرات','ليرة'],
      'SYP':['ليرة','ليرتان','ليرات','ليرة'],'ILS':['شيكل','شيكلان','شواكل','شيكل'],
      'YER':['ريال','ريالان','ريالات','ريال']
    };
    return names[c]||[c,c,c,c];
  }
  function currencyForm(n, forms){
    if(n===1)return forms[0];
    if(n===2)return forms[1];
    if(n%100>=3&&n%100<=10)return forms[2];
    return forms[3];
  }
  function update(){
    const raw=String(amount.value||'').trim();
    if(!raw){words.textContent='';return;}
    const n=parseNum(raw);
    if(n===null||n<0){words.textContent='';return;}
    const whole=Math.floor(n), frac=Math.round((n-whole)*100);
    if(whole>999999999){words.textContent='';return;}
    const forms=currencyName();
    let text=integerWords(whole)+' '+currencyForm(whole,forms);
    if(frac) text+=' و '+integerWords(frac)+' قرش';
    words.textContent=text;
  }
  amount.addEventListener('input',update);
  $('f-cur')?.addEventListener('change',update);
  document.querySelectorAll('input[name="kind"]').forEach(x=>x.addEventListener('change',update));
  const oldOpenDlg= openDlg;
  openDlg=function(...args){oldOpenDlg(...args);update();};
  const dlg=$('dlg');
  // منع إغلاق النافذة أو فقدان موضعها بسبب تمرير الصفحة خلفها.
  dlg.addEventListener('touchstart',()=>{document.body.classList.add('dialog-touch-lock');},{passive:true});
  dlg.addEventListener('close',()=>document.body.classList.remove('dialog-touch-lock'));
  dlg.addEventListener('cancel',()=>document.body.classList.remove('dialog-touch-lock'));
})();


/* قفل السحب الرأسي أثناء الكتابة داخل نافذة القيد، لمنع فقدان تركيز الخانة */
(() => {
  const dlg = document.getElementById('dlg');
  if (!dlg) return;
  let startY = 0;
  let tracking = false;
  const isTyping = () => dlg.open && !!dlg.querySelector('input:focus, textarea:focus, select:focus');
  dlg.addEventListener('focusin', (e) => {
    if (e.target.matches('input,textarea,select')) dlg.classList.add('input-focused');
  });
  dlg.addEventListener('focusout', () => {
    requestAnimationFrame(() => {
      if (!isTyping()) dlg.classList.remove('input-focused');
    });
  });
  document.addEventListener('touchstart', (e) => {
    if (!isTyping() || !e.touches || !e.touches.length) { tracking = false; return; }
    startY = e.touches[0].clientY;
    tracking = true;
  }, {capture:true, passive:true});
  document.addEventListener('touchmove', (e) => {
    if (!tracking || !isTyping() || !e.touches || !e.touches.length) return;
    const deltaY = e.touches[0].clientY - startY;
    // السحب لأسفل أثناء الكتابة لا يمرر الصفحة ولا يغيّر الخانة النشطة.
    if (deltaY > 5 && e.cancelable) e.preventDefault();
  }, {capture:true, passive:false});
  ['touchend','touchcancel'].forEach(type => document.addEventListener(type, () => { tracking = false; }, {capture:true, passive:true}));
  dlg.addEventListener('close', () => { tracking = false; dlg.classList.remove('input-focused'); });
})();
