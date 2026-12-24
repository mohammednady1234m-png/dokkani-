
// Disable browser pinch-zoom gestures while keeping normal scrolling and taps.
['gesturestart','gesturechange','gestureend'].forEach(function(type){
  document.addEventListener(type, function(event){ event.preventDefault(); }, {passive:false});
});

/* ───────────── البيانات ───────────── */

const KEY = 'ledger-data';
let db = load();
let book = 0;          // التصنيف الحالي
let openId = null;     // الحساب المفتوح (null = شاشة الحسابات)
let shownCur = 'محلي'; // العملة المعروضة في الإجماليات
let deep = false;   // بحث شامل في كل التصنيفات
let searchOn = false;
let mode = '', editAcc = null, editEnt = null, entAcc = null;

function load() {
  let d;
  try { d = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* تجاهل */ }
  if (!d || !Array.isArray(d.accounts) || !Array.isArray(d.entries)) d = { accounts: [], entries: [], nextId: 1 };
  clean(d);
  d.currencies = d.currencies || ['محلي'];
  d.profile = d.profile || {};
  d.set = Object.assign({ zoom: 'm', hideZero: false, notify: false, cc: '20', sortBy: 'name', balMode: 'all', bookSort: 'add', autoSync: true, snapMonthly: true, dailySave: true, dailyTime: '00:00', syncNotify: true }, d.set);
  d.books.forEach((b) => { if (b.on === undefined) b.on = true; });
  d.accounts.forEach((a) => {
    if (a.bookId == null) a.bookId = 0;
    if (!a.currency) a.currency = 'محلي';
  });
  return d;
}

// تنقية أي بيانات قادمة من التخزين أو من ملف أو من السحابة
function clean(d) {
  const str = (v) => (v == null ? '' : String(v));
  const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
  const obj = (x) => x && typeof x === 'object';
  const day = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '');
  d.accounts = d.accounts.filter(obj);
  d.entries = d.entries.filter(obj);
  d.books = (Array.isArray(d.books) ? d.books : []).filter(obj);
  if (!d.books.length) d.books = [{ id: 0, name: 'عام' }];
  d.currencies = (Array.isArray(d.currencies) ? d.currencies : []).map(str).filter(Boolean);
  if (!d.currencies.length) d.currencies = ['محلي'];
  d.books.forEach((b) => { b.id = num(b.id); b.name = str(b.name); });
  d.accounts.forEach((a) => { a.id = num(a.id); a.bookId = num(a.bookId); a.name = str(a.name); a.phone = str(a.phone); a.currency = str(a.currency); });
  d.entries.forEach((e) => { e.id = num(e.id); e.accountId = num(e.accountId); e.amount = Math.abs(num(e.amount)); e.debit = !!e.debit; e.note = str(e.note); e.date = day(e.date) || '1970-01-01'; e.time = /^\d{2}:\d{2}$/.test(e.time) ? e.time : ''; });
  const ids = new Set(d.accounts.map((a) => a.id));
  d.entries = d.entries.filter((e) => ids.has(e.accountId));
  d.profile = obj(d.profile) ? d.profile : {};
  ['logo', 'signature', 'stamp'].forEach((k) => { if (d.profile[k] && !/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(d.profile[k])) delete d.profile[k]; });
  if (obj(d.set) && d.set.lastBackup && !day(d.set.lastBackup)) delete d.set.lastBackup;
  d.nextId = Math.max(num(d.nextId) || 1, 1 + [...d.accounts, ...d.entries, ...d.books].reduce((m, x) => Math.max(m, x.id), 0));
}

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(db)); }
  catch (e) { alert('تعذر حفظ البيانات: مساحة التخزين ممتلئة أو غير متاحة'); }
}

/* ───────────── أدوات ───────────── */

const $ = (id) => document.getElementById(id);
const money = (n) => new Intl.NumberFormat('en-US', { maximumFractionDigits: 3 }).format(n);
const pad2 = (n) => String(n).padStart(2, '0');
const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; };
const nowTime = () => { const d = new Date(); return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`; };
const fmtDT = (e) => e.date + (e.time ? ' ' + fmtTm(e.time) : '');
const r3 = (n) => Math.round(n * 1000) / 1000 || 0;
const fmtTm = (t) => { if (!t || db.set.timeFormat !== '12') return t || ''; const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}:${pad2(m)} ${h < 12 ? 'ص' : 'م'}`; };
const balLabel = (b) => (r3(b) === 0 ? 'متزن' : b > 0 ? 'عليه' : 'له');
const bookName = () => (db.books.find((b) => b.id === book) || db.books[0]).name;

function parseNum(s) {
  let t = String(s).replace(/[٠-٩]/g, (c) => c.charCodeAt(0) - 0x660).replace(/[۰-۹]/g, (c) => c.charCodeAt(0) - 0x6f0)
    .replace(/[\s٬]/g, '').replace(/٫/g, '.').replace(/،/g, ',');
  if (/^[1-9]\d{0,2}(,\d{3})+(\.\d+)?$/.test(t)) t = t.replace(/,/g, '');          // 1,500 = ألف وخمسمائة
  else if (/^[1-9]\d{0,2}(\.\d{3})+,\d+$/.test(t) || /^[1-9]\d{0,2}(\.\d{3}){2,}$/.test(t)) t = t.replace(/\./g, '').replace(',', '.');
  else t = t.replace(',', '.');
  return /^-?(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : null;
}

function esc(s) {
  const d = document.createElement('div');
  d.textContent = s ?? '';
  return d.innerHTML;
}

function totals(id) {
  let debit = 0, credit = 0;
  for (const e of db.entries) {
    if (e.accountId !== id) continue;
    if (e.debit) debit += e.amount; else credit += e.amount;
  }
  return { debit, credit, balance: r3(debit - credit) };
}

const accEntries = (id) => db.entries.filter((e) => e.accountId === id)
  .sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')) || a.id - b.id);

function download(name, text, type) {
  if (window.FreeApp && FreeApp.saveFile) {            // داخل التطبيق: حفظ الملف في التنزيلات
    FreeApp.saveFile(name, type || 'application/octet-stream', new Blob([text], { type }));
    if (typeof toast === 'function') toast('✔ تم حفظ الملف في التنزيلات');
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/* ───────────── العرض ───────────── */

function setFooter(forThem, onThem, curName) {
  const net = onThem - forThem;
  $('f-on').textContent = 'عليه: ' + money(onThem);
  $('f-less').textContent = 'له: ' + money(forThem);
  $('f-net').textContent = `الرصيد ${balLabel(net)}: ${money(Math.abs(net))} ${curName}`;
}

function render() {
  const inAcc = openId !== null;
  $('btn-menu').textContent = inAcc ? '←' : '☰';
  $('btn-search').hidden = inAcc;
  $('search').hidden = inAcc || !searchOn;
  if (inAcc) renderEntries(); else renderAccounts();
}

function renderAccounts() {
  $('title').textContent = deep ? 'نتائج البحث' : bookName();
  const q = $('search').value.trim();
  const s = db.set;
  const all = db.accounts.filter((a) => deep || a.bookId === book)
    .map((a) => ({ ...a, ...totals(a.id), n: db.entries.filter((e) => e.accountId === a.id).length }));

  all.sort(s.sortBy === 'bal' ? (x, y) => Math.abs(y.balance) - Math.abs(x.balance)
    : s.sortBy === 'new' ? (x, y) => y.id - x.id
    : (x, y) => x.name.localeCompare(y.name, 'ar'));

  const curs = [...new Set(all.map((r) => r.currency))];
  if (curs.length && !curs.includes(shownCur)) shownCur = curs[0];
  let onThem = 0, forThem = 0;
  all.filter((r) => r.currency === shownCur).forEach((r) => {
    if (r.balance > 0) onThem += r.balance; else forThem -= r.balance;
  });
  setFooter(forThem, onThem, shownCur);

  const match = (r) => !q || r.name.includes(q) ||
    (deep && ((r.phone || '').includes(q) || db.entries.some((e) => e.accountId === r.id && (e.note || '').includes(q))));
  const modeOk = (r) => deep || s.balMode === 'all' || (s.balMode === 'on' && r.balance > 0) ||
    (s.balMode === 'less' && r.balance < 0) || (s.balMode === 'nz' && r.balance !== 0);
  const shown = all.filter((r) => match(r) && modeOk(r) && !(s.hideZero && !deep && r.balance === 0));
  $('count').textContent = `(${shown.length})`;

  $('list').innerHTML = shown.length ? shown.map((r) => {
    const k = r.balance === 0 ? 'zero' : r.balance > 0 ? 'down' : 'up';
    const bn = deep ? ` <small class="muted">• ${esc((db.books.find((b) => b.id === r.bookId) || {}).name)}</small>` : '';
    return `
      <li class="card" data-id="${r.id}">
        <div class="side">
          <svg class="doc" data-add="${r.id}"><use href="#doc"/></svg>
          <span class="badge">${r.n}</span>
        </div>
        <div class="mid">
          <div class="name">${esc(r.name)}${bn}</div>
          <div class="amt">${money(Math.abs(r.balance))} <small>${esc(r.currency)}</small></div>
        </div>
        <div class="arrow ${k}">${k === 'down' ? '▼' : k === 'up' ? '▲' : '–'}</div>
      </li>`;
  }).join('') : '<li class="empty">لا توجد حسابات</li>';
}

function renderEntries() {
  const acc = db.accounts.find((a) => a.id === openId);
  if (!acc) { openId = null; return render(); }

  $('title').textContent = acc.name;
  $('count').textContent = acc.currency + (acc.phone ? ' • ' + acc.phone : '');
  const t = totals(acc.id);
  setFooter(t.credit, t.debit, acc.currency);

  let run = 0;
  const rows = accEntries(acc.id).map((e) => {
    run = r3(run + (e.debit ? e.amount : -e.amount));
    const ec = e.debit ? 'red' : 'green', bc = run > 0 ? 'red' : run < 0 ? 'green' : 'gray';
    return `
      <li class="trow" data-eid="${e.id}">
        <span class="td-d">${e.date.replace(/-/g, '/')}${e.time ? ` <small>${fmtTm(e.time)}</small>` : ''}</span>
        <span class="td-a ${ec}">${money(e.amount)}</span>
        <span class="td-n">${esc(e.note || '')}</span>
        <span class="td-b ${bc}">${money(Math.abs(run))}</span>
        <button class="del" data-del="${e.id}" aria-label="حذف">🗑</button>
      </li>`;
  });
  const head = '<li class="thead"><span>التاريخ</span><span>المبلغ</span><span>التفاصيل</span><span>الرصيد</span><span></span></li>';
  $('list').innerHTML = rows.length ? head + rows.join('') : '<li class="empty">لا توجد قيود</li>';
}

/* ───────────── نافذة الحساب والقيد ───────────── */

function openDlg(m, acc, ent, accId) {
  mode = m; editAcc = acc || null; editEnt = ent || null; entAcc = accId || null;
  $('dlg-title').textContent = { na: 'إضافة حساب جديد', ea: 'تعديل الحساب', ent: ent ? 'تعديل القيد' : 'إضافة قيد جديد' }[m];
  $('save-new').textContent = m === 'na' ? '＋ حفظ وإضافة حساب آخر' : '＋ حفظ وحساب جديد';
  $('dlg').querySelectorAll('[data-m]').forEach((r) => { r.hidden = !r.dataset.m.split(' ').includes(m); });
  $('f-cur').innerHTML = db.currencies.map((c) => `<option>${esc(c)}</option>`).join('');
  $('f-name').value = acc ? acc.name : '';
  $('f-phone').value = acc ? acc.phone || '' : '';
  $('f-cur').value = acc ? acc.currency : db.currencies[0];
  $('f-amount').value = ent ? ent.amount : '';
  $('f-note').value = ent ? ent.note : '';
  $('f-date').value = ent ? ent.date : today();
  $('f-time').value = ent ? ent.time || '' : nowTime();
  document.querySelector(`input[name="kind"][value="${ent && !ent.debit ? 'credit' : 'debit'}"]`).checked = true;
  { const _a = db.accounts.find((x) => x.id === accId); $('f-accname').value = _a ? _a.name : ''; }
  $('dlg').showModal();
}

function submitDlg(next) {
  const amount = parseNum($('f-amount').value);
  const debit = document.querySelector('input[name="kind"]:checked').value === 'debit';
  const note = $('f-note').value.trim();
  const date = $('f-date').value || today();
  const time = $('f-time').value || '';

  if (mode === 'na' || mode === 'ea') {
    const name = $('f-name').value.trim();
    if (!name) return alert('أدخل اسم الحساب');
    if (mode === 'na' && $('f-amount').value.trim() && !(amount > 0)) return alert('المبلغ غير صحيح');
    const data = { name, phone: $('f-phone').value.trim(), currency: $('f-cur').value };
    if (editAcc) Object.assign(editAcc, data);
    else {
      const a = { id: db.nextId++, bookId: book, ...data };
      db.accounts.push(a);
      if (amount > 0) db.entries.push({ id: db.nextId++, accountId: a.id, amount, debit, note, date, time });
    }
  } else {
    if (!(amount > 0)) return alert('أدخل مبلغًا صحيحًا أكبر من صفر');
    const d = { amount, debit, note, date, time };
    if (editEnt) Object.assign(editEnt, d);
    else db.entries.push({ id: db.nextId++, accountId: entAcc, ...d });
  }
  const wasNewEntry = mode === 'ent' && !editEnt;
  const acc = entAcc;
  const keep = {
    cur: mode === 'ent' ? (db.accounts.find((x) => x.id === entAcc) || {}).currency : $('f-cur').value,
    kind: debit ? 'debit' : 'credit',
    date,
  };
  save();
  $('dlg').close();
  if (next === 'acc') openId = null;
  render();
  if (wasNewEntry && !next) notifyBalance(acc);
  if (next === 'ent') {
    openDlg('ent', null, null, acc);
    document.querySelector(`input[name="kind"][value="${keep.kind}"]`).checked = true;
    $('f-date').value = keep.date;
    $('f-amount').focus();
    if (typeof toast === 'function') toast('✔ تم الحفظ — أضف العملية التالية');
  }
  if (next === 'acc') {
    openDlg('na');
    if (keep.cur && db.currencies.includes(keep.cur)) $('f-cur').value = keep.cur;
    document.querySelector(`input[name="kind"][value="${keep.kind}"]`).checked = true;
    $('f-date').value = keep.date;
    $('f-name').focus();
    if (typeof toast === 'function') toast('✔ تم الحفظ — أضف الحساب التالي');
  }
}
$('form').addEventListener('submit', (ev) => { ev.preventDefault(); submitDlg(false); });
$('save-new').addEventListener('click', () => submitDlg('acc'));
$('save-again').addEventListener('click', () => submitDlg('ent'));

/* ───────────── قائمة الاختيارات ───────────── */

function sheet(title, items) {
  $('sh-title').textContent = title;
  const box = $('sh-items');
  box.innerHTML = '';
  items.forEach((it) => {
    const b = document.createElement('button');
    b.innerHTML = (it.ic ? `<svg class="ico"><use href="#${it.ic}"/></svg>` : '') + esc(it.t);
    b.onclick = () => { $('sheet').close(); if (it.fn) it.fn(); };
    box.appendChild(b);
  });
  $('sheet').showModal();
}
$('sheet').addEventListener('click', (e) => { if (e.target.id === 'sheet') e.target.close(); });

function csv() {
  const rows = [];
  if (openId === null) {
    rows.push(['الحساب', 'العملة', 'مدين (عليه)', 'دائن (له)', 'الرصيد']);
    db.accounts.filter((a) => a.bookId === book).forEach((a) => {
      const t = totals(a.id);
      rows.push([a.name, a.currency, t.debit, t.credit, t.balance]);
    });
  } else {
    rows.push(['التاريخ', 'البيان', 'مدين (عليه)', 'دائن (له)']);
    accEntries(openId).forEach((e) => rows.push([e.date, e.note, e.debit ? e.amount : '', e.debit ? '' : e.amount]));
  }
  const text = '\ufeff' + rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\r\n');
  download(`ledger-${today()}.csv`, text, 'text/csv;charset=utf-8');
}

function statementText() {
  const acc = db.accounts.find((a) => a.id === openId);
  const t = totals(acc.id);
  let run = 0;
  const lines = accEntries(acc.id).map((e) => {
    run = r3(run + (e.debit ? e.amount : -e.amount));
    return `${e.date.replace(/-/g, '/')} | ${e.note || '-'} | ${e.debit ? 'عليه' : 'له'} ${money(e.amount)} | الرصيد ${money(Math.abs(run))} ${balLabel(run)}`;
  });
  return [`كشف حساب: ${acc.name}`, '', ...lines, '',
    `عليه: ${money(t.debit)}`, `له: ${money(t.credit)}`,
    `الرصيد: ${money(Math.abs(t.balance))} ${balLabel(t.balance)} ${acc.currency}`].join('\n');
}

async function shareStatement() {
  const text = statementText();
  if (navigator.share) {
    try { await navigator.share({ text }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank');
}

async function addNamed(kind, listName, onDone) {
  const n = await appPrompt(kind);
  if (!n || !n.trim()) return;
  if (listName === 'books') db.books.push({ id: db.nextId++, name: n.trim() });
  else if (!db.currencies.includes(n.trim())) db.currencies.push(n.trim());
  save();
  onDone();
}

/* ───────────── الأحداث ───────────── */

$('btn-menu').addEventListener('click', () => {
  if (openId !== null) { openId = null; render(); }
  else document.body.classList.add('open');
});
$('scrim').addEventListener('click', () => document.body.classList.remove('open'));

$('btn-search').addEventListener('click', () => {
  searchOn = !searchOn;
  if (!searchOn) deep = false;
  render();
  if (searchOn) $('search').focus();
});
$('search').addEventListener('input', renderAccounts);

$('btn-export').addEventListener('click', () => exportMenu());

$('btn-more').addEventListener('click', () => moreMenu());

$('btn-add').addEventListener('click', () => (openId === null ? openDlg('na') : openDlg('ent', null, null, openId)));

// تبديل العملة المعروضة في الإجماليات
$('sumbox').addEventListener('click', () => {
  if (openId !== null) return;
  const curs = [...new Set(db.accounts.filter((a) => a.bookId === book).map((a) => a.currency))];
  if (curs.length > 1) { shownCur = curs[(curs.indexOf(shownCur) + 1) % curs.length]; render(); }
});

$('list').addEventListener('click', async (ev) => {
  const del = ev.target.closest('[data-del]');
  if (del) {
    if (!(await appConfirm('حذف هذا القيد؟'))) return;
    db.entries = db.entries.filter((e) => e.id !== Number(del.dataset.del));
    save(); return render();
  }
  const add = ev.target.closest('[data-add]');
  if (add) return openDlg('ent', null, null, Number(add.dataset.add));
  const eli = ev.target.closest('li[data-eid]');
  if (eli) return openDlg('ent', null, db.entries.find((e) => e.id === Number(eli.dataset.eid)), openId);
  const li = ev.target.closest('li[data-id]');
  if (li) { openId = Number(li.dataset.id); render(); window.scrollTo(0, 0); }
});

/* القائمة الجانبية */
const actions = {
  books() {
    sheet('التصنيفات', [
      ...db.books.map((b) => ({ t: (b.id === book ? '✔ ' : '') + b.name, fn: () => { book = b.id; openId = null; render(); } })),
      { t: '➕ تصنيف جديد', fn: () => addNamed('اسم التصنيف', 'books', () => { book = db.books[db.books.length - 1].id; render(); }) },
    ]);
  },
  currencies() {
    sheet('العملات', [
      ...db.currencies.map((c) => ({ t: c })),
      { t: '➕ عملة جديدة', fn: () => addNamed('اسم العملة', 'cur', render) },
    ]);
  },
  backup() {
    download(`ledger-backup-${today()}.json`, JSON.stringify(payload(), null, 2), 'application/json');
  },
  restore() { $('file-import').click(); },
  async shareapp() {
    if (navigator.share) { try { await navigator.share({ title: 'دكاني', url: location.href }); } catch (e) { /* تجاهل */ } }
    else prompt('انسخ الرابط', location.href);
  },
};

$('drawer').addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-act]');
  if (!b) return;
  document.body.classList.remove('open');
  actions[b.dataset.act]();
});

$('file-import').addEventListener('change', async (ev) => {
  const file = ev.target.files[0];
  ev.target.value = '';
  if (!file) return;
  try {
    const d = JSON.parse(await file.text());
    if (!Array.isArray(d.accounts) || !Array.isArray(d.entries)) throw new Error();
    if (!(await appConfirm('سيتم استبدال كل البيانات الحالية بالنسخة المختارة. متابعة؟'))) return;
    applyData(d);
    alert('تمت استعادة البيانات');
  } catch (e) { alert('الملف غير صالح'); }
});

/* ───────────── البدء ───────────── */

render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});


/* منع سحب التطبيق كله إلى الخارج عند الحافة العلوية (مع بقاء التمرير الطبيعي) */
(() => {
  let startY = 0;
  const scrollableCanMoveDown = (node) => {
    for (let el = node; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
      const style = getComputedStyle(el);
      const canScroll = /(auto|scroll)/.test(style.overflowY) && el.scrollHeight > el.clientHeight + 1;
      if (canScroll && el.scrollTop > 0) return true;
    }
    return window.scrollY > 0 || document.documentElement.scrollTop > 0 || document.body.scrollTop > 0;
  };
  document.addEventListener('touchstart', (e) => {
    if (e.touches && e.touches.length === 1) startY = e.touches[0].clientY;
  }, { passive: true, capture: true });
  document.addEventListener('touchmove', (e) => {
    if (!e.touches || e.touches.length !== 1) return;
    const currentY = e.touches[0].clientY;
    const movingDown = currentY > startY + 2;
    startY = currentY;
    if (movingDown && !scrollableCanMoveDown(e.target)) {
      if (e.cancelable) e.preventDefault();
    }
  }, { passive: false, capture: true });
})();
