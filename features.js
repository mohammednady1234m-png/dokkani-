/* ───────────── ثوابت وأدوات ───────────── */

const BUY = '01113406541';        // رقم الشراء والتواصل (واتساب)
const BUY_INTL = '201113406541';

function wa(phone, text) {
  window.open(`https://wa.me/${phone}?text=${encodeURIComponent(text)}`, '_blank');
}
function intl(local) {
  const d = String(local).replace(/\D/g, '');
  if (d.startsWith('00')) return d.slice(2);
  return d.startsWith('0') ? db.set.cc + d.slice(1) : d;
}
const escA = (s) => esc(s).replace(/"/g, '&quot;');
const applyZoom = () => { document.body.style.zoom = { s: 0.9, m: 1, l: 1.15 }[db.set.zoom] || 1; };
const setOpt = (k, v) => { db.set[k] = v; save(); render(); };
const sortedBooks = () => {
  const b = [...db.books];
  if (db.set.bookSort === 'name') b.sort((x, y) => x.name.localeCompare(y.name, 'ar'));
  return b;
};
const sendText = (text) => (navigator.share ? navigator.share({ text }).catch(() => {}) : wa('', text));

async function sendDb() {
  const file = new File([JSON.stringify(payload())], `ledger-backup-${today()}.json`, { type: 'application/json' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'نسخة احتياطية' }); return; }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  actions.backup();
}

/* إشعار الرصيد التلقائي عبر واتساب */
function notifyBalance(id) {
  if (!db.set.notify) return;
  const a = db.accounts.find((x) => x.id === id);
  if (!a || !a.phone) return;
  const t = totals(id);
  const who = t.balance > 0 ? 'عليكم' : t.balance < 0 ? 'لكم' : 'متزن';
  wa(intl(a.phone), `السلام عليكم ${a.name}\nرصيدكم الحالي: ${money(Math.abs(t.balance))} ${a.currency} (${who})\n${db.profile.nameAr || ''}`);
}

/* ───────────── الصفحات الداخلية ───────────── */

function showPage(title, html, bind) {
  const b = $('page-body');
  b.onclick = b.oninput = b.onchange = null;
  $('page-title').textContent = title;
  b.innerHTML = html;
  $('page-fab').hidden = true;
  $('page').hidden = false;
  if (bind) bind(b);
}
$('page-back').addEventListener('click', () => { $('page').hidden = true; render(); });

function listPage(title, items, o) {
  showPage(title, '');
  const body = $('page-body');
  const draw = () => {
    body.innerHTML = items().map((x) => `
      <div class="item" data-k="${escA(x.id)}"><span class="n">${esc(x.name)}</span><span class="c">${x.count}</span>
      ${o.toggle ? `<label class="sw"><input type="checkbox" data-on="${escA(x.id)}" ${x.on ? 'checked' : ''}><i></i></label>` : ''}</div>`).join('');
  };
  draw();
  $('page-fab').hidden = false;
  $('page-fab').onclick = () => o.add(draw);
  body.onclick = (ev) => {
    const sw = ev.target.closest('[data-on]');
    if (sw) return o.toggle(sw.dataset.on, sw.checked);
    const it = ev.target.closest('.item');
    if (it) o.tap(it.dataset.k, draw);
  };
}

function booksPage() {
  const cnt = (id) => db.accounts.filter((a) => a.bookId === id).length;
  listPage('إدارة التصنيفات',
    () => sortedBooks().map((b) => ({ id: b.id, name: b.name, count: cnt(b.id), on: b.on })),
    {
      toggle: (id, on) => { db.books.find((b) => b.id === Number(id)).on = on; save(); },
      add: async (draw) => {
        const n = ((await appPrompt('اسم التصنيف الجديد')) || '').trim();
        if (n) { db.books.push({ id: db.nextId++, name: n, on: true }); save(); draw(); }
      },
      tap: (id, draw) => {
        const b = db.books.find((x) => x.id === Number(id));
        sheet(b.name, [
          { t: '📂 فتح التصنيف', fn: () => { book = b.id; openId = null; $('page').hidden = true; render(); } },
          { t: '✏️ إعادة تسمية', fn: async () => { const n = ((await appPrompt('الاسم الجديد', b.name)) || '').trim(); if (n) { b.name = n; save(); draw(); } } },
          ...(b.id === 0 ? [] : [{ t: '🗑 حذف', fn: async () => {
            if (!(await appConfirm('حذف التصنيف وكل حساباته؟'))) return;
            const ids = db.accounts.filter((a) => a.bookId === b.id).map((a) => a.id);
            db.entries = db.entries.filter((e) => !ids.includes(e.accountId));
            db.accounts = db.accounts.filter((a) => a.bookId !== b.id);
            db.books = db.books.filter((x) => x.id !== b.id);
            if (book === b.id) book = 0;
            save(); draw();
          } }]),
        ]);
      },
    });
}

function currenciesPage() {
  const cnt = (c) => db.accounts.filter((a) => a.currency === c).length;
  listPage('العملات', () => db.currencies.map((c) => ({ id: c, name: c, count: cnt(c) })), {
    add: async (draw) => {
      const n = ((await appPrompt('اسم العملة الجديدة')) || '').trim();
      if (n && !db.currencies.includes(n)) { db.currencies.push(n); save(); draw(); }
    },
    tap: (c, draw) => sheet(c, [
      { t: '✏️ إعادة تسمية', fn: async () => {
        const n = ((await appPrompt('الاسم الجديد', c)) || '').trim();
        if (!n || db.currencies.includes(n)) return;
        db.currencies[db.currencies.indexOf(c)] = n;
        db.accounts.forEach((a) => { if (a.currency === c) a.currency = n; });
        if (shownCur === c) shownCur = n;
        save(); draw();
      } },
      { t: '🗑 حذف', fn: () => {
        if (cnt(c) || db.currencies.length < 2) return alert('لا يمكن حذف عملة مستخدمة أو العملة الوحيدة');
        db.currencies = db.currencies.filter((x) => x !== c);
        save(); draw();
      } },
    ]),
  });
}

/* البيانات الشخصية (ترويسة التقارير) */
let imgKey = '';
function profilePage() {
  const p = db.profile;
  const f = (k, l, t = 'text') => `<label class="pf">${l}<input data-k="${k}" type="${t}" value="${escA(p[k] || '')}"></label>`;
  const im = (k, l) => `<div class="pimg"><b>${l}</b>${p[k] ? `<img src="${p[k]}" alt="">` : ''}
    <div class="pb"><button data-pick="${k}">${p[k] ? 'تغيير' : 'اختيار'}</button>${p[k] ? `<button data-del="${k}">حذف</button>` : ''}
    ${k !== 'logo' ? `<label class="sw"><input type="checkbox" data-show="${k}" ${p[k + 'On'] !== false ? 'checked' : ''}><i></i></label>` : ''}</div></div>`;
  showPage('البيانات الشخصية',
    `<p>البيانات التي تظهر في ترويسة التقارير</p>${im('logo', 'الشعار')}${f('nameAr', 'الاسم (عربي)')}${f('nameEn', 'الاسم (إنجليزي)')}
     ${f('addrAr', 'العنوان (عربي)')}${f('addrEn', 'العنوان (إنجليزي)')}${f('phone', 'رقم الهاتف', 'tel')}${f('email', 'البريد الإلكتروني', 'email')}
     ${im('signature', 'إضافة توقيع')}${im('stamp', 'اختيار الختم')}`,
    (el) => {
      el.oninput = (e) => { if (e.target.dataset.k) { p[e.target.dataset.k] = e.target.value; save(); } };
      el.onchange = (e) => { if (e.target.dataset.show) { p[e.target.dataset.show + 'On'] = e.target.checked; save(); } };
      el.onclick = (e) => {
        if (e.target.dataset.pick) { imgKey = e.target.dataset.pick; $('img-in').click(); }
        if (e.target.dataset.del) { delete p[e.target.dataset.del]; save(); profilePage(); }
      };
    });
}

$('img-in').addEventListener('change', (e) => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  const url = URL.createObjectURL(f);
  const img = new Image();
  img.onload = () => {
    const k = Math.min(1, 400 / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * k);
    c.height = Math.round(img.height * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    db.profile[imgKey] = c.toDataURL('image/png');
    URL.revokeObjectURL(url);
    save(); profilePage();
  };
  img.src = url;
});

function settingsPage() {
  const s = db.set;
  const row = (id, label, on) => `<div class="item"><span class="n">${label}</span><label class="sw"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}><i></i></label></div>`;
  showPage('الإعدادات', `
    <label class="pf">حجم الخط<select id="s-zoom"><option value="s">صغير</option><option value="m">متوسط</option><option value="l">كبير</option></select></label>
    ${row('s-dark', '🌙 الوضع الليلي', s.dark)}
    ${row('s-zero', 'إخفاء الحسابات المتزنة', s.hideZero)}
    ${row('s-pin', '🔒 قفل التطبيق برمز سري', !!s.pin)}`,
  (el) => {
    $('s-zoom').value = s.zoom;
    el.onchange = async (e) => {
      const id = e.target.id;
      if (id === 's-zoom') { s.zoom = e.target.value; applyZoom(); }
      if (id === 's-dark') { s.dark = e.target.checked; applyTheme(); }
      if (id === 's-zero') s.hideZero = e.target.checked;
      if (id === 's-pin') {
        if (e.target.checked) {
          const p = ((await appPrompt('اكتب رمزاً سرياً (4 أرقام على الأقل)')) || '').replace(/\D/g, '');
          if (p.length >= 4) s.pin = p; else { e.target.checked = false; alert('الرمز يجب ألا يقل عن 4 أرقام'); }
        } else if ((await appPrompt('اكتب الرمز الحالي لإلغاء القفل')) === s.pin) delete s.pin;
        else { e.target.checked = true; alert('رمز خاطئ'); }
      }
      save();
    };
  });
}

function notifyPage() {
  const s = db.set;
  showPage('إشعارات الرصيد التلقائية', `
    <p>بعد تسجيل أي قيد جديد، يفتح التطبيق واتساب برسالة فيها رصيد الحساب (للحسابات التي لها رقم هاتف).</p>
    <div class="item"><span class="n">تفعيل الإشعارات</span><label class="sw"><input type="checkbox" id="n-on" ${s.notify ? 'checked' : ''}><i></i></label></div>
    <label class="pf">كود الدولة (20 لمصر)<input id="n-cc" inputmode="numeric" value="${escA(s.cc)}"></label>`,
  (el) => {
    el.onchange = (e) => {
      if (e.target.id === 'n-on') s.notify = e.target.checked;
      if (e.target.id === 'n-cc') s.cc = e.target.value.replace(/\D/g, '') || '20';
      save();
    };
  });
}

/* ───────────── التقارير ───────────── */

function buildReport(type, from, to, sortMode) {
  const inRange = (e) => (!from || e.date >= from) && (!to || e.date <= to);
  const accs = db.accounts.filter((a) => a.bookId === book);
  const ids = new Set(accs.map((a) => a.id));
  const accOf = (id) => db.accounts.find((a) => a.id === id);
  const lab = (n) => `${money(Math.abs(n))} ${balLabel(n)}`;
  const sum = (list) => list.reduce((r, e) => (e.debit ? [r[0] + e.amount, r[1]] : [r[0], r[1] + e.amount]), [0, 0]);
  const group = (list, keyFn) => {
    const m = new Map();
    list.forEach((e) => { const k = keyFn(e); m.set(k, [...(m.get(k) || []), e]); });
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  };
  const bookEnts = db.entries.filter((e) => ids.has(e.accountId) && inRange(e));
  let title, head, rows;

  if (type === 'totals') {
    title = 'إجمالي المبالغ'; head = ['الحساب', 'العملة', 'عليه', 'له', 'الرصيد'];
    rows = accs.map((a) => { const [d, c] = sum(bookEnts.filter((e) => e.accountId === a.id)); return [a.name, a.currency, d, c, lab(d - c)]; });
  } else if (type === 'details') {
    title = 'تفاصيل جميع المبالغ'; head = ['التاريخ', 'الحساب', 'التفاصيل', 'عليه', 'له'];
    rows = [...bookEnts].sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id)
      .map((e) => [fmtDT(e), accOf(e.accountId).name, e.note, e.debit ? e.amount : '', e.debit ? '' : e.amount]);
  } else if (type === 'monthly') {
    title = 'إجمالي المبالغ شهرياً'; head = ['الشهر', 'العملة', 'عليه', 'له', 'الرصيد'];
    rows = group(bookEnts, (e) => `${e.date.slice(0, 7)}|${accOf(e.accountId).currency}`)
      .map(([k, l]) => { const [d, c] = sum(l); return [...k.split('|'), d, c, lab(d - c)]; });
  } else if (type === 'bookscur') {
    title = 'إجمالي التصنيفات والعملات'; head = ['التصنيف', 'العملة', 'عليه', 'له', 'الرصيد'];
    const nm = (a) => (db.books.find((b) => b.id === a.bookId) || {}).name;
    rows = group(db.entries.filter(inRange), (e) => `${nm(accOf(e.accountId))}|${accOf(e.accountId).currency}`)
      .map(([k, l]) => { const [d, c] = sum(l); return [...k.split('|'), d, c, lab(d - c)]; });
  } else if (type === 'bookmonthly') {
    title = `تفصيلي المبالغ شهرياً - ${bookName()}`; head = ['الشهر', 'الحساب', 'عليه', 'له', 'الرصيد'];
    rows = group(bookEnts, (e) => `${e.date.slice(0, 7)}|${accOf(e.accountId).name}`)
      .map(([k, l]) => { const [d, c] = sum(l); return [...k.split('|'), d, c, lab(d - c)]; });
  } else { // كشف حساب واحد
    const a = accOf(openId);
    title = `كشف حساب: ${a.name}`; head = ['التاريخ', 'التفاصيل', 'عليه', 'له', 'الرصيد'];
    let run = 0;
    rows = accEntries(openId).map((e) => { run = r3(run + (e.debit ? e.amount : -e.amount)); return [fmtDT(e), e.note, e.debit ? e.amount : '', e.debit ? '' : e.amount, lab(run)]; });
  }

  const col = (n) => head.indexOf(n);
  const numOf = (v) => parseFloat(String(v).replace(/,/g, '')) || 0;
  const keys = {
    date: (r) => String(r[col('التاريخ') >= 0 ? col('التاريخ') : col('الشهر')] ?? ''),
    bal: (r) => (col('الرصيد') >= 0 ? numOf(r[col('الرصيد')]) : Math.max(0, ...r.filter((x) => typeof x === 'number'))),
    name: (r) => String(r[col('الحساب') >= 0 ? col('الحساب') : 0] ?? ''),
  };
  const [sk, sd] = String(sortMode || '').split('-');
  if (keys[sk] && sd) rows.sort((a, b) => { const x = keys[sk](a), y = keys[sk](b); const c = typeof x === 'number' ? x - y : x.localeCompare(y, 'ar'); return sd === 'asc' ? c : -c; });

  const iD = head.indexOf('عليه'), iC = head.indexOf('له');
  if (rows.length) {
    const d = rows.reduce((s, r) => s + (+r[iD] || 0), 0), c = rows.reduce((s, r) => s + (+r[iC] || 0), 0);
    const t = Array(head.length).fill('');
    t[0] = 'الإجمالي'; t[iD] = d; t[iC] = c;
    if (head[head.length - 1] === 'الرصيد') t[head.length - 1] = lab(d - c);
    rows.push(t);
  }
  return { title, head, rows, acct: type === 'acct' || title.startsWith('كشف حساب') ? db.accounts.find((a) => a.id === openId) : null };
}

const ST_CSS = `<style>.st th{background:#bfbfbf !important;color:#0000d6;font-style:italic;font-weight:bold;text-align:center;border:1px solid #222}
    .st td{border:1px solid #222;text-align:center;background:#fff;color:#000}.st td.n{text-align:right}
    .st .r{color:#c00000;font-weight:bold}.st .g{color:#0a8a0a;font-weight:bold}
    .st .lbl{color:#0000d6;font-weight:bold;font-style:italic}.st .gr{background:#e6e6e6}
    .st .fr{background:#f28585}.st .fg{background:#a9dfa9}
    .st,.st th,.st td{-webkit-print-color-adjust:exact;print-color-adjust:exact}
    .st td.cr,.st td.r{background:#fbcaca}.st td.cg,.st td.g{background:#cdeecd}</style>`;

// باقي التقارير بنفس الشكل، مع إجمالي ملوّن لكل عملة على حدة
function allTable(rep) {
  const col = (n) => rep.head.indexOf(n);
  const iD = col('عليه'), iC = col('له'), iB = col('الرصيد'), iCur = col('العملة'), iAcc = col('الحساب');
  const rows = rep.rows.filter((r) => r[0] !== 'الإجمالي');
  const curOf = (r) => (iCur >= 0 ? r[iCur] : (db.accounts.find((a) => a.bookId === book && a.name === r[iAcc]) || {}).currency || '');
  const sums = new Map();
  rows.forEach((r) => { const s = sums.get(curOf(r)) || [0, 0]; sums.set(curOf(r), [s[0] + (+r[iD] || 0), s[1] + (+r[iC] || 0)]); });
  const cell = (v, i) => {
    if (i === iD || i === iC) return `<td class="${+v ? (i === iD ? 'cr' : 'cg') : ''}">${money(+v || 0)}</td>`;
    if (i === iB) return `<td class="${String(v).endsWith('له') ? 'g' : 'r'}">${esc(String(v))}</td>`;
    return `<td>${esc(String(v ?? ''))}</td>`;
  };
  const span = Math.min(iD, iC);
  const foot = [...sums].map(([cur, [d, c]]) => {
    const bal = r3(d - c);
    return `<tr><td colspan="${span}" class="lbl">إجمالي العمليات ${esc(cur)}</td><td class="r">${money(d)}</td><td class="g">${money(c)}</td>${iB >= 0 ? '<td></td>' : ''}</tr>
      <tr><td colspan="${span}" class="lbl">الرصيد الإجمالي - ${balLabel(bal)}</td><td colspan="${rep.head.length - span}" class="${bal < 0 ? 'fg' : 'fr'}"><b>${money(Math.abs(bal))} ${esc(cur)}</b></td></tr>`;
  }).join('');
  return `${ST_CSS}<table class="st"><thead><tr>${rep.head.map((h) => `<th>${h}</th>`).join('')}</tr></thead>
    <tbody>${rows.map((r) => `<tr>${r.map(cell).join('')}</tr>`).join('')}${foot}</tbody></table>`;
}

// جدول كشف الحساب: أصفار، رصيد ملوّن، إجمالي العمليات ثم الرصيد الإجمالي
function acctTable(rep) {
  const rows = rep.rows.filter((r) => r[0] !== 'الإجمالي');
  const d = rows.reduce((s, r) => s + (+r[2] || 0), 0), c = rows.reduce((s, r) => s + (+r[3] || 0), 0), bal = r3(d - c);
  const color = (lab) => (String(lab).endsWith('له') ? 'g' : 'r');
  return `${ST_CSS}
    <table class="st"><thead><tr><th>التاريخ</th><th>التفاصيل</th><th>عليه</th><th>له</th><th>الرصيد</th></tr></thead><tbody>
    ${rows.map((r) => `<tr><td>${esc(String(r[0]).slice(0, 10))}</td><td class="n">${esc(r[1])}</td><td class="${+r[2] ? 'cr' : ''}">${money(+r[2] || 0)}</td><td class="${+r[3] ? 'cg' : ''}">${money(+r[3] || 0)}</td><td class="${color(r[4])}">${esc(String(r[4]).split(' ')[0])}</td></tr>`).join('')}
    <tr><td colspan="2" class="lbl">إجمالي العمليات</td><td class="r">${money(d)}</td><td class="g">${money(c)}</td><td></td></tr>
    <tr><td colspan="2" class="lbl">الرصيد الإجمالي - ${balLabel(bal)}</td><td colspan="3" class="${bal < 0 ? 'fg' : 'fr'}"><b>${money(Math.abs(bal))} ${esc(rep.acct.currency)}</b></td></tr>
    </tbody></table>`;
}

function outReport(rep, fmt, sub) {
  const cell = (v) => (typeof v === 'number' ? money(v) : v ?? '');
  if (fmt === 'csv') {
    const text = '\ufeff' + [rep.head, ...rep.rows].map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
    download(`report-${today()}.csv`, text, 'text/csv;charset=utf-8');
  } else if (fmt === 'wa') {
    fileChooser(rep, sub);
  } else {
    $('print-area').innerHTML = reportHtml(rep, sub, wantChart);
    document.body.classList.add('printing');
    window.onafterprint = () => document.body.classList.remove('printing');
    setTimeout(() => window.print(), 150);
  }
}

const subtitle = (from, to) => `${bookName()} • ${today()} ${nowTime()}${from || to ? ` • من ${from || '…'} إلى ${to || '…'}` : ''}`;

$('rep-period').addEventListener('change', (e) => { $('rep-dates').hidden = !e.target.checked; });
$('rep').addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-r]');
  if (!b) { if (ev.target.id === 'rep') $('rep').close(); return; }
  const per = $('rep-period').checked;
  const from = per ? $('rep-from').value : '', to = per ? $('rep-to').value : '';
  const type = document.querySelector('input[name="rt"]:checked').value;
  wantChart = $('rep-chart').checked;
  const go = (mode) => outReport(buildReport(type, from, to, mode), b.dataset.r, subtitle(from, to));
  $('rep').close();
  if ($('rep-sortopt').checked) sheet('طريقة ترتيب التقرير', SORTS.map(([v, t]) => ({ t, fn: () => go(v) })));
  else go('default');
});

function exportMenu() {
  if (openId === null) return $('rep').showModal();
  const a = db.accounts.find((x) => x.id === openId);
  const go = (fmt) => () => outReport(buildReport('acct', '', '', 'default'), fmt, `${a.name} • ${today()} ${nowTime()}`);
  sheet('تصدير الكشف', [{ t: 'PDF', ic: 'i-pdf', fn: go('pdf') }, { t: 'Excel (CSV)', ic: 'i-xls', fn: go('csv') }, { t: 'واتساب', ic: 'i-wa', fn: go('wa') }]);
}

/* ───────────── قائمة ⋮ ───────────── */

function switchBook() {
  sheet('الانتقال إلى تصنيف', sortedBooks().filter((b) => b.on).map((b) => ({
    t: (b.id === book ? '✔ ' : '') + b.name, fn: () => { book = b.id; openId = null; deep = false; render(); },
  })));
}

function moreMenu() {
  if (openId !== null) {
    const acc = db.accounts.find((a) => a.id === openId);
    return sheet(acc.name, [
      { t: '✏️ تعديل الحساب', fn: () => openDlg('ea', acc) },
      { t: '📤 مشاركة الكشف (PDF)', fn: shareStatement },
      { t: '📲 تذكير بالسداد عبر واتساب', fn: remind },
      { t: '🗂 نقل الحساب إلى تصنيف', fn: () => sheet('نقل إلى', db.books.map((b) => ({
        t: b.name, fn: () => { acc.bookId = b.id; save(); openId = null; render(); },
      }))) },
      { t: '🗑 حذف الحساب', fn: async () => {
        if (!(await appConfirm('حذف الحساب وكل قيوده؟'))) return;
        db.entries = db.entries.filter((e) => e.accountId !== openId);
        db.accounts = db.accounts.filter((a) => a.id !== openId);
        save(); openId = null; render();
      } },
    ]);
  }
  const pick = (title, key, opts) => () => sheet(title, opts.map(([v, t]) => ({ t: (db.set[key] === v ? '✔ ' : '') + t, fn: () => setOpt(key, v) })));
  sheet('خيارات', [
    { t: 'البحث في جميع الحسابات والتفاصيل', fn: () => { deep = true; searchOn = true; render(); $('search').focus(); } },
    { t: 'إرسال قاعدة البيانات', fn: sendDb },
    { t: 'تصدير تقرير', fn: () => $('rep').showModal() },
    { t: '📊 الرسوم البيانية', fn: () => chartsPage() },
    { t: 'طريقة ترتيب الحسابات', fn: pick('ترتيب الحسابات', 'sortBy', [['name', 'حسب الاسم'], ['bal', 'حسب الرصيد'], ['new', 'الأحدث أولاً']]) },
    { t: 'طريقة عرض الرصيد في التصنيف', fn: pick('عرض الرصيد', 'balMode', [['all', 'كل الحسابات'], ['on', 'عليه فقط'], ['less', 'له فقط'], ['nz', 'إخفاء المتزنة']]) },
    { t: 'طريقة ترتيب التصنيفات', fn: pick('ترتيب التصنيفات', 'bookSort', [['add', 'حسب الإضافة'], ['name', 'حسب الاسم']]) },
    { t: 'الإعدادات', fn: settingsPage },
    { t: 'الانتقال إلى تصنيف', fn: switchBook },
    { t: 'شارك التطبيق', fn: () => actions.shareapp() },
    { t: 'إمنحنا خمس نجوم ⭐', fn: () => actions.rate() },
    { t: 'حول التطبيق', fn: () => sheet('حول التطبيق', [
      { t: 'دكاني - الإصدار 1.0' },
      { t: '🛒 للشراء والتواصل: واتساب', fn: () => wa(BUY_INTL, 'مرحباً، أرغب في شراء تطبيق دكاني') },
    ]) },
  ]);
}

/* ───────────── القائمة الجانبية ───────────── */

Object.assign(actions, {
  books: booksPage,
  currencies: currenciesPage,
  profile: profilePage,
  settings: () => settingsPage(),
  notify: notifyPage,
  buy: () => sheet('شراء التطبيق', [
    { t: 'واتساب', ic: 'i-wa', fn: () => wa(BUY_INTL, 'مرحباً، أرغب في شراء تطبيق دكاني') },
  ]),
  contact: () => wa(BUY_INTL, 'مرحباً، أحتاج مساعدة بخصوص تطبيق دكاني'),
  device: () => sheet('حفظ واسترجاع البيانات', [
    { t: '💾 حفظ نسخة في الجهاز', fn: () => actions.backup() },
    { t: '📂 استرجاع نسخة من الجهاز', fn: () => actions.restore() },
  ]),
  gdrive: () => sheet('جوجل درايف', [
    { t: '⬆️ حفظ نسخة (اختر Drive من قائمة المشاركة)', fn: sendDb },
    { t: '⬇️ استرجاع (اختر الملف من Drive)', fn: () => actions.restore() },
  ]),
  gsync: sendDb,
  senddb: sendDb,
  demo: loadDemo,
  rate: () => wa(BUY_INTL, 'تقييمي لتطبيق دكاني: '),
});


/* ───────────── مظهر جذاب: ثيم + لوحة معلومات + قفل ───────────── */

function applyTheme() {
  document.body.classList.toggle('dark', !!db.set.dark);
  const m = document.querySelector('meta[name=theme-color]');
  if (m) m.setAttribute('content', db.set.dark ? '#0e2233' : '#00a8e8');
}

function renderDash() {
  const el = $('dash');
  el.hidden = openId !== null || deep;
  if (el.hidden) return;
  const accs = db.accounts.filter((a) => a.bookId === book && a.currency === shownCur).map((a) => ({ ...a, ...totals(a.id) }));
  const ids = new Set(accs.map((a) => a.id));
  const now = new Date();
  const months = [5, 4, 3, 2, 1, 0].map((i) => {
    const x = new Date(now.getFullYear(), now.getMonth() - i, 1);
    return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`;
  });
  const data = months.map((m) => db.entries.filter((e) => ids.has(e.accountId) && e.date.slice(0, 7) === m)
    .reduce((r, e) => (e.debit ? [r[0] + e.amount, r[1]] : [r[0], r[1] + e.amount]), [0, 0]));
  const max = Math.max(1, ...data.flat());
  const bars = data.map(([d, c], i) => {
    const hd = (d / max) * 62, hc = (c / max) * 62, x = i * 50;
    return `<rect x="${x + 8}" y="${78 - hd}" width="15" height="${hd}" rx="3" fill="#d9534f"/>
      <rect x="${x + 26}" y="${78 - hc}" width="15" height="${hc}" rx="3" fill="#43a047"/>
      <text x="${x + 25}" y="94" text-anchor="middle">${Number(months[i].slice(5))}</text>`;
  }).join('');
  const top = accs.filter((a) => a.balance > 0).sort((a, b) => b.balance - a.balance)[0];
  el.innerHTML = `
    <div class="dt2">حركة آخر 6 أشهر <span class="lg"><i class="r"></i>عليه <i class="g"></i>له</span></div>
    <svg viewBox="0 0 300 100">${bars}</svg>
    <div class="tiles"><div><b>${accs.length}</b><span>حساب</span></div>
    <div><b>${top ? esc(top.name) : '—'}</b><span>أكبر مدين${top ? ': ' + money(top.balance) : ''}</span></div></div>`;
}
const _render = render;
render = function () { _render(); renderDash(); };

/* تذكير بالسداد */
function remind() {
  const a = db.accounts.find((x) => x.id === openId);
  const t = totals(a.id);
  if (t.balance <= 0) return alert('لا يوجد مبلغ مستحق على هذا الحساب');
  const msg = `السلام عليكم ${a.name}،\nنذكّركم بوجود رصيد مستحق قدره ${money(t.balance)} ${a.currency}.\nنرجو التكرّم بالسداد في أقرب وقت. شكراً لتعاملكم 🌷\n${db.profile.nameAr || ''}`;
  if (a.phone) wa(intl(a.phone), msg); else sendText(msg);
}

/* بيانات تجريبية للعرض على المشتري */
async function loadDemo() {
  if (!(await appConfirm('إضافة بيانات تجريبية للتصنيف الحالي؟'))) return;
  const day = (back) => {
    const d = new Date(Date.now() - back * 864e5);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  ['محمد أحمد', 'سوبر ماركت النور', 'أحمد علي', 'مؤسسة الأمل', 'ياسر محمود'].forEach((name, i) => {
    const a = { id: db.nextId++, bookId: book, name, phone: '', currency: db.currencies[0] };
    db.accounts.push(a);
    for (let k = 0; k < 4; k++) {
      db.entries.push({ id: db.nextId++, accountId: a.id, amount: (i + 1) * 100 * (k + 2) - k * 50,
        debit: (i + k) % 3 !== 0, note: ['فاتورة بضاعة', 'دفعة نقدية', 'سلف', 'تسوية'][k], date: day(k * 40 + i * 7) });
    }
  });
  save(); $('page').hidden = true; openId = null; render();
}

/* قفل التطبيق */
function tryPin() {
  if ($('pin-in').value === db.set.pin) { $('lock').hidden = true; $('pin-err').textContent = ''; }
  else $('pin-err').textContent = 'رمز خاطئ';
  $('pin-in').value = '';
}
$('pin-ok').addEventListener('click', tryPin);
$('pin-in').addEventListener('keydown', (e) => { if (e.key === 'Enter') tryPin(); });
$('lock').hidden = !db.set.pin;

/* البدء */
applyTheme();
applyZoom();
render();
setTimeout(() => $('splash').classList.add('hide'), 1100);

/* ───────────── تبويبات التصنيفات + قيد سريع ───────────── */

function renderTabs() {
  const el = $('tabs');
  el.hidden = openId !== null || deep;
  $('quick').hidden = openId === null;
  $('atools').hidden = openId === null;
  if (el.hidden) return;
  el.innerHTML = sortedBooks().filter((b) => b.on || b.id === book)
    .map((b) => `<button class="tab ${b.id === book ? 'on' : ''}" data-b="${b.id}">${esc(b.name)}</button>`).join('')
    + '<button class="tab add" data-b="new">＋ تصنيف</button>';
}
const _render2 = render;
render = function () { _render2(); renderTabs(); };

$('tabs').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-b]');
  if (!b) return;
  if (b.dataset.b === 'new') {
    const n = ((await appPrompt('اسم التصنيف الجديد')) || '').trim();
    if (!n) return;
    db.books.push({ id: db.nextId++, name: n, on: true });
    save();
    book = db.books[db.books.length - 1].id;
  } else book = Number(b.dataset.b);
  render();
});

$('quick').addEventListener('click', (e) => {
  const b = e.target.closest('[data-k]');
  if (!b) return;
  openDlg('ent', null, null, openId);
  document.querySelector(`input[name="kind"][value="${b.dataset.k}"]`).checked = true;
});

/* ───────────── تنبيه صغير ───────────── */

function toast(msg, fn, ms = 2200) {
  let t = $('toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; document.body.appendChild(t); }
  t.textContent = msg;
  t.onclick = fn || null;
  t.classList.add('show');
  clearTimeout(t._t);
  t._t = setTimeout(() => t.classList.remove('show'), ms);
}

/* ───────────── التسجيل بالبريد والنسخ الاحتياطي ───────────── */

const gmailOk = (s) => /^[a-z0-9._%+-]+@(gmail|googlemail)\.com$/i.test(s);
const userLabel = () => { $('dh-user').textContent = db.user ? `${db.user.name} • ${db.user.email}${cloudOn() ? (db.set.dirty ? ' ⏳' : db.set.lastSync ? ' ☁️✔' : '') : ''}` : 'غير مسجّل'; };

function showReg(edit) {
  const g = useGoogle();
  $('reg-name').value = db.user ? db.user.name : '';
  $('reg-email').value = db.user ? db.user.email : '';
  $('reg-name').hidden = g;
  document.querySelector('.mailrow').hidden = g;
  $('reg-go').hidden = g;
  $('reg-google').hidden = !g;
  $('reg-go').textContent = edit ? 'حفظ' : 'تسجيل ودخول';
  $('reg-skip').hidden = !edit;   // التسجيل إجباري عند أول فتح
  $('reg-note').textContent = g
    ? 'بياناتك تُحفظ في مساحة التطبيق الخاصة داخل حسابك على Google Drive، ولا يطّلع عليها مطوّر التطبيق.'
    : 'بياناتك تبقى على جهازك ولا تُرسل لأي جهة.';
  $('reg').hidden = false;
}

$('reg-skip').addEventListener('click', () => {
  if (!db.user) { db.set.skipReg = true; save(); }
  $('reg').hidden = true;
});

async function mailBackup() {
  if (!db.user) return showReg(true);
  const file = new File([JSON.stringify(payload())], `dokkani-backup-${today()}.json`, { type: 'application/json' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'نسخة دكاني الاحتياطية', text: `أرسلها إلى بريدك: ${db.user.email}` });
      db.set.lastBackup = today(); save();
      return;
    } catch (e) { if (e.name === 'AbortError') return; }
  }
  actions.backup();
  window.open(`mailto:${db.user.email}?subject=${encodeURIComponent('نسخة دكاني الاحتياطية ' + today())}&body=${encodeURIComponent('أرفق ملف النسخة الاحتياطية الذي تم تنزيله بهذه الرسالة.')}`, '_self');
  db.set.lastBackup = today(); save();
}
Object.assign(actions, { account: () => showReg(true), mail: mailBackup });

/* ───────────── زر الرجوع في الهاتف ───────────── */

function closeTop() {
  if (!$('lock').hidden) return true;
  const d = document.querySelector('dialog[open]');
  if (d) { d.close(); return true; }
  if (!$('reg').hidden) { if (!$('reg-skip').hidden) $('reg-skip').click(); return true; }
  if (document.body.classList.contains('open')) { document.body.classList.remove('open'); return true; }
  if (!$('page').hidden) { $('page').hidden = true; render(); return true; }
  if (openId !== null) { openId = null; render(); return true; }
  if (deep || searchOn) { deep = false; searchOn = false; render(); return true; }
  return false;
}
history.replaceState({ r: 1 }, '');
history.pushState({ a: 1 }, '');
window.addEventListener('popstate', () => {
  if (closeTop()) history.pushState({ a: 1 }, '');
  else {
    toast('اضغط رجوع مرة أخرى للخروج');
    setTimeout(() => history.pushState({ a: 1 }, ''), 2300);
  }
});

/* ───────────── البدء ───────────── */

userLabel();
render();
if (!db.user || (useGoogle() && !db.user.google)) showReg(false);
const stale = !db.set.lastBackup || Date.now() - new Date(db.set.lastBackup) > 7 * 864e5;
if (db.user && db.accounts.length && stale) setTimeout(() => toast('📧 اضغط هنا لإرسال نسخة احتياطية إلى بريدك', mailBackup, 6000), 2500);

/* ───────────── السحب بين التصنيفات ───────────── */

let sx = 0, sy = 0, st = 0, sOk = false;
document.addEventListener('touchstart', (e) => {
  const t = e.touches[0];
  sx = t.clientX; sy = t.clientY; st = Date.now();
  sOk = e.touches.length === 1 && !e.target.closest('input,textarea,select,dialog,#drawer,#page,#reg,#lock,#tabs');
}, { passive: true });

document.addEventListener('touchend', (e) => {
  if (!sOk || openId !== null || deep || document.querySelector('dialog[open]') || document.body.classList.contains('open')) return;
  const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
  if (Date.now() - st > 700 || Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.6) return;
  swipeBook(dx > 0 ? 1 : -1);   // السحب لليمين = التصنيف التالي (الواجهة عربية)
}, { passive: true });

function swipeBook(dir) {
  const bs = sortedBooks().filter((b) => b.on || b.id === book);
  if (bs.length < 2) return toast('أضف تصنيفاً آخر للتنقل بينهما بالسحب');
  const i = bs.findIndex((b) => b.id === book);
  // إيقاف التنقل عند أول وآخر تصنيف: لا يوجد انتقال دائري بين الطرفين.
  const nextIndex = Math.max(0, Math.min(bs.length - 1, i + dir));
  if (nextIndex === i) return;
  book = bs[nextIndex].id;
  render();
  const l = $('list');
  l.classList.remove('sl', 'sr');
  void l.offsetWidth;
  l.classList.add(dir > 0 ? 'sl' : 'sr');
  const on = document.querySelector('#tabs .on');
  if (on) on.scrollIntoView({ inline: 'center', block: 'nearest' });
  toast(`🗂 ${bookName()}`, null, 900);
}

if (db.books.length > 1 && !db.set.swipeHint) {
  db.set.swipeHint = true; save();
  setTimeout(() => toast('↔️ اسحب يميناً أو يساراً للتنقل بين التصنيفات', null, 4000), 3500);
}

/* ───────────── صفحة حسابي ───────────── */


/* ───────────── الحفظ السحابي: Google Drive (مساحة التطبيق الخاصة داخل حساب العميل نفسه) ───────────── */

const GSCOPE = 'https://www.googleapis.com/auth/drive.appdata https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/userinfo.profile';
const MAIN = 'dokkani-data.json';
const DRIVE = 'https://www.googleapis.com/drive/v3/files';
let syncT = 0, syncLock = false, needAuth = false, reauthing = false, authCool = 0, gToken = null, gExp = 0;

function useGoogle() { return !!GOOGLE_CLIENT_ID && !window.FreeApp; }
function cloudOn() { return !!(useGoogle() && db.user && db.user.google); }

function validToken() {
  if (gToken && Date.now() < gExp - 60000) return true;
  try {
    const s = JSON.parse(localStorage.getItem('dk-gt'));
    if (s && Date.now() < s.exp - 60000) { gToken = s.t; gExp = s.exp; return true; }
  } catch (e) { /* تجاهل */ }
  return false;
}

function loadGis() {
  return new Promise((ok, no) => {
    if (window.google && google.accounts && google.accounts.oauth2) return ok();
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
    s.onload = ok; s.onerror = () => no(new Error('offline'));
    document.head.appendChild(s);
  });
}

async function getToken(prompt) {   // يفتح نافذة Google، ويجب أن يُستدعى من ضغطة المستخدم
  await loadGis();
  return new Promise((ok, no) => {
    const c = google.accounts.oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID, scope: GSCOPE, hint: db.user ? db.user.email : undefined,
      callback: (r) => {
        if (r.error) return no(new Error(r.error));
        if (!google.accounts.oauth2.hasGrantedAllScopes(r, ...GSCOPE.split(' '))) return no(new Error('scope'));
        gToken = r.access_token; gExp = Date.now() + r.expires_in * 1000; needAuth = false;
        localStorage.setItem('dk-gt', JSON.stringify({ t: gToken, exp: gExp }));
        ok(gToken);
      },
      error_callback: (e) => no(new Error((e && e.type) || 'popup')),
    });
    c.requestAccessToken({ prompt });
  });
}

async function ensureAuth() {
  if (validToken()) return true;
  try { await getToken(''); return true; } catch (e) { markAuth(e); return false; }
}
function markAuth(e) {
  if (e && ['auth', 'popup', 'popup_failed_to_open', 'popup_closed', 'access_denied'].includes(e.message)) { needAuth = true; authCool = Date.now() + 120000; }
}

function gErr(e) {
  return ({
    popup_closed: 'تم إلغاء تسجيل الدخول', popup_failed_to_open: 'تعذّر فتح نافذة Google، اسمح بالنوافذ المنبثقة',
    access_denied: 'لم تتم الموافقة على الصلاحية', scope: 'يجب الموافقة على صلاحية حفظ بيانات التطبيق في Drive',
    offline: 'تحقق من الاتصال بالإنترنت', auth: 'انتهت الجلسة، سجّل الدخول من جديد',
  })[e && e.message] || 'تعذّر الاتصال بـ Google، حاول مرة أخرى';
}

/* واجهة Drive (مجلد appDataFolder الخاص بالتطبيق، ولا يصل إليه المطوّر) */
async function gfetch(url, opt = {}) {
  if (!validToken()) { needAuth = true; throw new Error('auth'); }
  const r = await fetch(url, { ...opt, headers: { Authorization: 'Bearer ' + gToken, ...(opt.headers || {}) } });
  if (r.status === 401) { gToken = null; localStorage.removeItem('dk-gt'); needAuth = true; throw new Error('auth'); }
  if (!r.ok) throw new Error('drive');
  return r;
}
async function driveFind(name) {
  const q = encodeURIComponent(`name='${name}' and 'appDataFolder' in parents`);
  const r = await (await gfetch(`${DRIVE}?spaces=appDataFolder&q=${q}&fields=files(id,modifiedTime)`)).json();
  return r.files && r.files[0];
}
async function driveWrite(name, obj) {
  const body = JSON.stringify(obj), f = await driveFind(name), fields = '&fields=id,modifiedTime';
  if (f) {
    const r = await gfetch(`https://www.googleapis.com/upload/drive/v3/files/${f.id}?uploadType=media${fields}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body });
    return (await r.json()).modifiedTime;
  }
  const b = 'dk' + Date.now();
  const multi = `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name, parents: ['appDataFolder'] })}\r\n--${b}\r\nContent-Type: application/json\r\n\r\n${body}\r\n--${b}--`;
  const r = await gfetch(`https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart${fields}`, { method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${b}` }, body: multi });
  return (await r.json()).modifiedTime;
}
async function driveRead(name) {
  const f = await driveFind(name);
  return f ? { data: await (await gfetch(`${DRIVE}/${f.id}?alt=media`)).json(), updated: f.modifiedTime } : null;
}
async function driveList() {
  const q = encodeURIComponent("name contains 'snap-' and 'appDataFolder' in parents");
  const r = await (await gfetch(`${DRIVE}?spaces=appDataFolder&q=${q}&orderBy=${encodeURIComponent('modifiedTime desc')}&pageSize=100&fields=files(id,name,modifiedTime)`)).json();
  return r.files || [];
}
async function driveSnaps() {
  return { list: (await driveList()).slice(0, 30).map((f) => ({ label: f.name.replace(/^snap-|\.json$/g, ''), updated: f.modifiedTime })) };
}
async function driveSnapLoad(label) {
  const r = await driveRead(`snap-${label}.json`);
  if (!r) throw new Error('notfound');
  return r.data;
}
async function pruneSnaps() {
  try { for (const f of (await driveList()).slice(45)) await gfetch(`${DRIVE}/${f.id}`, { method: 'DELETE' }); } catch (e) { /* تجاهل */ }
}

function payload() {
  const { user, ...rest } = db;
  const set = { ...rest.set };
  ['pin', 'dirty', 'lastSync', 'cloudStamp', 'lastBackup', 'lastDaily'].forEach((k) => delete set[k]);
  return { ...rest, set };
}

const _save = save;
save = function () {
  if (cloudOn()) db.set.dirty = true;
  _save();
  queueSync();
};
function queueSync() {
  if (!cloudOn() || syncLock || db.set.autoSync === false) return;
  clearTimeout(syncT);
  syncT = setTimeout(pushCloud, 4000);
}

const stampNow = () => `${today()}-${nowTime().replace(':', '')}${pad2(new Date().getSeconds())}`;
let pushing = false;
async function pushCloud(extra) {
  if (pushing) return false;
  pushing = true;
  try { return await pushNow(extra); } finally { pushing = false; }
}
async function pushNow(extra) {
  if (!cloudOn() || syncLock) return false;
  try {
    const remote = await driveFind(MAIN);
    if (remote && remote.modifiedTime !== db.set.cloudStamp) {
      if (!db.set.dirty) { await pullCloud(true); return true; }
      const old = await driveRead(MAIN);
      await driveWrite(`snap-d-${stampNow()}-conflict.json`, old.data);
      toast('⚠️ وُجدت تعديلات من جهاز آخر، حُفظت في الملفات المحفوظة', null, 6000);
    }
    const data = payload();
    const stamp = await driveWrite(MAIN, data);
    for (const l of new Set([...snapLabels(), ...(extra || [])])) await driveWrite(`snap-${l}.json`, data);
    pruneSnaps();
    db.set.dirty = false; db.set.cloudStamp = stamp; db.set.lastSync = new Date().toISOString();
    _save(); userLabel();
    if (db.set.syncNotify !== false) toast('☁️ تمت المزامنة', null, 1500);
    return true;
  } catch (e) { markAuth(e); return false; }
}

async function pullCloud(force) {
  const r = await driveRead(MAIN);
  if (!r || (!force && (db.set.dirty || r.updated === db.set.cloudStamp))) return;
  const d = r.data;
  d.user = db.user;
  d.set = Object.assign({}, d.set, { pin: db.set.pin, cloudStamp: r.updated, lastSync: new Date().toISOString(), dirty: false });
  localStorage.setItem(KEY, JSON.stringify(d));
  db = load(); book = 0; openId = null;
  applyTheme(); applyZoom(); render(); userLabel();
  toast('☁️ تم تحديث بياناتك من السحابة');
}

/* تسجيل الدخول بحساب Google */
async function googleSignIn() {
  const btn = $('reg-google');
  btn.disabled = true;
  syncLock = true;
  try {
    const t = await getToken('select_account');
    const info = await (await fetch('https://www.googleapis.com/oauth2/v3/userinfo', { headers: { Authorization: 'Bearer ' + t } })).json();
    if (!info.email) throw new Error('nomail');
    db.user = { name: info.name || info.email.split('@')[0], email: info.email.toLowerCase(), google: true, at: db.user ? db.user.at : today() };
    _save();
    const remote = await driveRead(MAIN);
    $('reg').hidden = true;
    userLabel();
    syncLock = false;
    delete db.set.cloudStamp;
    const has = db.accounts.length > 0;
    if (remote && (!has || await appConfirm(`وجدنا بيانات محفوظة في حسابك (${String(remote.updated).slice(0, 10)}).\nحسناً = استرجاعها\nإلغاء = استخدام بيانات هذا الجهاز`))) {
      if (has) await driveWrite(`snap-d-${stampNow()}-device.json`, payload());
      await pullCloud(true);
    } else if (has || !remote) { db.set.dirty = true; await pushCloud(); }
    toast('✔ تم تسجيل الدخول');
  } catch (e) { alert(gErr(e)); }
  syncLock = false;
  btn.disabled = false;
}
$('reg-google').addEventListener('click', googleSignIn);

/* تسجيل محلي (عند عدم توفر Google، مثل التطبيق المحوّل من موقع HTML إلى APK) */
function finishReg(name, email) {
  db.user = { name, email, at: db.user ? db.user.at : today() };
  save();
  $('reg').hidden = true;
  userLabel();
  toast('تم حفظ التسجيل ✔');
  if (!$('page').hidden && $('page-title').textContent === 'حسابي') accountPage();
}
$('reg-go').addEventListener('click', () => {
  const name = $('reg-name').value.trim(), email = $('reg-email').value.trim().toLowerCase();
  if (!name) return alert('اكتب اسمك');
  if (!gmailOk(email)) return alert('اكتب عنوان Gmail صحيحاً مثل: name@gmail.com');
  finishReg(name, email);
});

function accountPage() {
  const u = db.user, on = cloudOn();
  showPage('حسابي', `
    <div class="pimg"><b>${u ? esc(u.name) : 'غير مسجّل'}</b><div>${u ? esc(u.email) : ''}</div>
      <div class="muted">${on ? 'آخر مزامنة: ' + fmtTime(db.set.lastSync) : 'آخر نسخة احتياطية: ' + (db.set.lastBackup || 'لم تتم بعد')}</div></div>
    <p class="note">${on ? 'بياناتك تُحفظ على جهازك وتُرفع تلقائياً إلى مساحة التطبيق الخاصة داخل حسابك على Google Drive. لاسترجاعها على أي جهاز سجّل الدخول بنفس الحساب.'
      : useGoogle() ? 'سجّل الدخول بحساب Google لحفظ بياناتك في Drive الخاص بك.' : 'بياناتك تُحفظ على هذا الجهاز مع كل تعديل. لنسخة خارج الجهاز أرسلها إلى بريدك.'}</p>
    ${on ? '<div class="item" data-go="syncp"><span class="n">☁️ إعدادات المزامنة</span></div>' : ''}
    <div class="item" data-go="reg"><span class="n">✏️ ${useGoogle() ? 'تسجيل الدخول / تبديل الحساب' : 'تعديل بيانات التسجيل'}</span></div>
    <div class="item" data-go="mail"><span class="n">📧 إرسال نسخة إلى بريدي</span></div>
    <div class="item" data-go="restore"><span class="n">📥 استرجاع نسخة من ملف</span></div>`,
  (el) => {
    el.onclick = (e) => {
      const g = e.target.closest('[data-go]');
      if (g) ({ reg: () => showReg(true), mail: mailBackup, restore: () => actions.restore(), syncp: () => syncPage() })[g.dataset.go]();
    };
  });
}
actions.account = accountPage;

/* إعادة ربط Google بعد انتهاء الجلسة (ساعة) عند أول ضغطة للمستخدم */
document.addEventListener('pointerdown', () => {
  if (!needAuth || !cloudOn() || reauthing || Date.now() < authCool) return;
  reauthing = true;
  getToken('').then(() => (db.set.dirty ? pushCloud() : pullCloud(false))).catch(markAuth).finally(() => { reauthing = false; });
}, true);

window.addEventListener('online', () => { if (db.set.dirty) pushCloud(); });
userLabel();
needAuth = cloudOn() && !validToken();
if (cloudOn() && validToken()) pullCloud(false).catch(markAuth).then(() => { if (db.set.dirty) pushCloud(); });

/* ───────────── الرسوم البيانية ───────────── */

function monthlyChartSvg(ids, n = 6) {
  const now = new Date();
  const months = Array.from({ length: n }, (_, i) => {
    const x = new Date(now.getFullYear(), now.getMonth() - (n - 1 - i), 1);
    return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`;
  });
  const data = months.map((m) => db.entries.filter((e) => ids.has(e.accountId) && e.date.slice(0, 7) === m)
    .reduce((r, e) => (e.debit ? [r[0] + e.amount, r[1]] : [r[0], r[1] + e.amount]), [0, 0]));
  const max = Math.max(1, ...data.flat()), slot = 300 / n, bw = Math.min(16, slot / 2 - 3);
  const bars = data.map(([d, c], i) => {
    const hd = (d / max) * 62, hc = (c / max) * 62, x = i * slot + slot / 2;
    return `<rect x="${x - bw - 1}" y="${78 - hd}" width="${bw}" height="${hd}" rx="3" fill="#d9534f"/>
      <rect x="${x + 1}" y="${78 - hc}" width="${bw}" height="${hc}" rx="3" fill="#43a047"/>
      <text x="${x}" y="94" text-anchor="middle" font-size="9" fill="#789">${Number(months[i].slice(5))}</text>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 100" width="100%" height="110">${bars}<line x1="0" y1="78" x2="300" y2="78" stroke="#ccc"/></svg>`;
}

function donutSvg(on, less) {
  const t = on + less || 1, c = 2 * Math.PI * 40, a = (on / t) * c;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="150" height="150">
    <circle cx="60" cy="60" r="40" fill="none" stroke="#43a047" stroke-width="18"/>
    <circle cx="60" cy="60" r="40" fill="none" stroke="#d9534f" stroke-width="18" stroke-dasharray="${a} ${c}" transform="rotate(-90 60 60)"/>
    <text x="60" y="65" text-anchor="middle" font-size="14" font-weight="700" fill="#888">${Math.round((on / t) * 100)}%</text></svg>`;
}

function balanceLineSvg(id) {
  let run = 0;
  const pts = accEntries(id).map((e) => (run = r3(run + (e.debit ? e.amount : -e.amount))));
  if (pts.length < 2) return '<div class="muted">لا توجد بيانات كافية</div>';
  const mx = Math.max(...pts.map(Math.abs), 1);
  const xy = pts.map((v, i) => `${(i / (pts.length - 1)) * 300},${50 - (v / mx) * 40}`).join(' ');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 100" width="100%" height="110"><line x1="0" y1="50" x2="300" y2="50" stroke="#ccc"/><polyline points="${xy}" fill="none" stroke="#0072c6" stroke-width="2.5"/></svg>`;
}

function chartsPage(accId) {
  const one = accId != null;
  const accs = one ? db.accounts.filter((a) => a.id === accId) : db.accounts.filter((a) => a.bookId === book && a.currency === shownCur);
  const ids = new Set(accs.map((a) => a.id));
  const t = accs.map((a) => ({ name: a.name, ...totals(a.id) }));
  const on = t.reduce((s, x) => s + Math.max(0, x.balance), 0), less = t.reduce((s, x) => s + Math.max(0, -x.balance), 0);
  const top = [...t].sort((a, b) => Math.abs(b.balance) - Math.abs(a.balance)).slice(0, 5);
  const mx = Math.max(1, ...top.map((x) => Math.abs(x.balance)));
  const topHtml = top.map((x) => `<div class="crow"><span>${esc(x.name)}</span><div class="bar"><i class="${x.balance > 0 ? 'rb' : 'gb'}" style="width:${(Math.abs(x.balance) / mx) * 100}%"></i></div><b>${money(Math.abs(x.balance))}</b></div>`).join('');
  showPage(one ? `📊 ${accs[0].name}` : '📊 الرسوم البيانية', `
    <div class="cbox"><h3>حركة آخر 12 شهر <small><i class="r"></i>عليه <i class="g"></i>له</small></h3>${monthlyChartSvg(ids, 12)}</div>
    <div class="cbox"><h3>${one ? 'تطور الرصيد' : 'إجمالي عليهم / لهم'}</h3>${one ? balanceLineSvg(accId)
      : `<div class="donut">${donutSvg(on, less)}<div><b class="red">عليهم: ${money(on)}</b><br><b class="green">لهم: ${money(less)}</b></div></div>`}</div>
    ${one ? '' : `<div class="cbox"><h3>أكبر 5 أرصدة (${esc(shownCur)})</h3>${topHtml || '<div class="muted">لا توجد بيانات</div>'}</div>`}`);
}
$('dash').addEventListener('click', () => chartsPage());

/* ───────────── تحويل مبلغ + أدوات الحساب ───────────── */

function openTransfer() {
  const a = db.accounts.find((x) => x.id === openId);
  const opts = db.accounts.filter((x) => x.id !== a.id && x.currency === a.currency);
  if (!opts.length) return alert('لا يوجد حساب آخر بنفس العملة');
  $('tr-from').value = a.name;
  $('tr-to').innerHTML = opts.map((x) => `<option value="${x.id}">${esc(x.name)}</option>`).join('');
  $('tr-amount').value = ''; $('tr-note').value = ''; $('tr-date').value = today();
  $('dlg-tr').showModal();
}
$('tr-cancel').addEventListener('click', () => $('dlg-tr').close());
$('tr-save').addEventListener('click', () => {
  const amount = parseNum($('tr-amount').value);
  if (!(amount > 0)) return alert('أدخل مبلغًا صحيحًا');
  const from = db.accounts.find((x) => x.id === openId), to = db.accounts.find((x) => x.id === Number($('tr-to').value));
  const time = nowTime(), date = $('tr-date').value || today(), note = $('tr-note').value.trim(), extra = note ? ' - ' + note : '';
  db.entries.push({ id: db.nextId++, accountId: from.id, amount, debit: false, note: `تحويل إلى ${to.name}${extra}`, date, time });
  db.entries.push({ id: db.nextId++, accountId: to.id, amount, debit: true, note: `تحويل من ${from.name}${extra}`, date, time });
  save(); $('dlg-tr').close(); render(); toast('✔ تم التحويل');
});
$('atools').addEventListener('click', (e) => {
  const b = e.target.closest('[data-t]');
  if (b) ({ transfer: openTransfer, remind, msg: sendCustomerPdf, chart: () => chartsPage(openId) })[b.dataset.t]();
});

/* ───────────── التقرير: تصميم موحّد + مشاركة ملف PDF / Excel ───────────── */

const SORTS = [['date-asc', 'تصاعدي حسب تاريخ العمليات'], ['date-desc', 'تنازلي حسب تاريخ العمليات'], ['bal-asc', 'تصاعدي حسب الرصيد'],
  ['bal-desc', 'تنازلي حسب الرصيد'], ['name-asc', 'تصاعدي حسب إسم الحساب'], ['name-desc', 'تنازلي حسب إسم الحساب']];
let wantChart = false;

const REPORT_CSS = `
.rpt{direction:rtl;font-family:Tahoma,Arial,sans-serif;color:#000;padding:24px;background:#fff}
.rpt .rh{display:flex;justify-content:space-between;align-items:flex-start;font-size:13px;line-height:1.7}
.rpt .rh div{flex:1}.rpt .rh .c{text-align:center}.rpt .rh .l{text-align:left;direction:ltr}
.rpt .plogo{width:80px;height:80px;object-fit:contain}
.rpt h3{margin:12px 0 4px;text-align:center;color:#0b3fbf;text-decoration:underline;font-size:18px}
.rpt .sub{text-align:center;font-size:13px;color:#444;margin-bottom:8px}
.rpt table{width:100%;border-collapse:collapse;margin-top:8px}
.rpt th{background:#c9c9c9;color:#0b3fbf;border:1px solid #444;padding:8px;font-size:14px}
.rpt td{border:1px solid #444;padding:7px;text-align:center;font-size:13px}
.rpt tr.tot td{color:#000;font-weight:900;font-size:17px;background:#ff9800;border:2px solid #000;-webkit-text-stroke:.5px #000;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.rpt .chart{margin:10px 0}
.rpt .pfoot{display:flex;justify-content:space-between;margin-top:30px;text-align:center}.rpt .pfoot img{max-height:90px}
.rpt .foot{display:flex;justify-content:space-between;border-top:1px solid #999;margin-top:20px;padding-top:6px;font-size:12px;color:#444}`;

function reportHtml(rep, sub, withChart) {
  const p = db.profile;
  const cell = (v) => (typeof v === 'number' ? money(v) : v ?? '');
  const img = (k, l) => (p[k] && p[k + 'On'] !== false ? `<div><img src="${p[k]}" alt=""/><div>${l}</div></div>` : '<div></div>');
  const ids = openId !== null ? new Set([openId]) : new Set(db.accounts.filter((a) => a.bookId === book).map((a) => a.id));
  return `<div class="rpt"><style>${REPORT_CSS}</style>
    <div class="rh"><div>${esc(p.nameAr || 'دكاني')}<br/>${esc(p.addrAr || '')}<br/>${esc(p.phone || '')}</div>
      <div class="c">${p.logo ? `<img class="plogo" src="${p.logo}" alt=""/>` : ''}</div>
      <div class="l">${esc(p.nameEn || '')}<br/>${esc(p.addrEn || '')}</div></div>
    <h3${rep.acct ? ' style="color:#0000d6;text-decoration:underline"' : ''}>${esc(rep.acct ? `كشف حساب - ${rep.acct.name}` : rep.title)}</h3><div class="sub">${esc(sub)}</div>
    ${withChart ? `<div class="chart">${monthlyChartSvg(ids, 6)}</div>` : ''}
    ${rep.acct ? acctTable(rep) : allTable(rep)}
    <div class="pfoot">${img('signature', 'التوقيع')}${img('stamp', 'الختم')}</div>
    <div class="foot"><span>${today()} ${nowTime()}</span><span>${esc(p.nameAr || 'دكاني')}</span></div></div>`;
}

const safeName = (s) => String(s).replace(/[\\/:*?"<>|]/g, '-');
const csvOf = (rep) => '\ufeff' + [rep.head, ...rep.rows].map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
const reportText = (rep, sub) => [rep.title, sub, '', ...rep.rows.map((r) => {
  const l = r.map((v) => (typeof v === 'number' ? money(v) : v ?? '')).join(' | ');
  return r[0] === 'الإجمالي' ? `*${l}*` : l;
})].join('\n');

function fileChooser(rep, sub) {
  sheet('نوع ملف المشاركة', [
    { t: 'PDF / بي دي إف', ic: 'i-pdf', fn: () => shareFile(rep, 'pdf', sub) },
    { t: 'Excel / إكسل', ic: 'i-xls', fn: () => shareFile(rep, 'xls', sub) },
  ]);
}

const blobToDataUrl = (blob) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(blob); });

async function shareFile(rep, kind, sub) {
  try {
    let blob, name, mime;
    if (kind === 'xls') { mime = 'text/csv'; blob = new Blob([csvOf(rep)], { type: mime }); name = `${safeName(rep.title)}.csv`; }
    else {
      toast('جارٍ إنشاء ملف PDF…', null, 10000);
      mime = 'application/pdf'; blob = await makePdf(rep, sub); name = `${safeName(rep.title)}.pdf`;
    }
    if (window.FreeApp && FreeApp.shareFile) {            // داخل التطبيق: مشاركة الملف الحقيقي (واتساب وغيره)
      if (FreeApp.shareFile(name, mime, await blobToDataUrl(blob)) !== false) return;
    }
    const file = new File([blob], name, { type: mime });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: rep.title }); return; }
    download(name, blob, mime);
    toast('تم تنزيل الملف');
  } catch (e) {
    if (e && e.name === 'AbortError') return;
    alert(kind === 'pdf' ? 'تعذّر إنشاء ملف PDF هنا. استخدم زر PDF في نافذة التقارير (طباعة / حفظ PDF).' : 'تعذّرت المشاركة');
  }
}

async function makePdf(rep, sub) {
  const W = 794, PH = 1123, S = 2;
  const host = document.createElement('div');
  host.style.cssText = `position:fixed;left:-99999px;top:0;width:${W}px;background:#fff`;
  host.innerHTML = reportHtml(rep, sub, wantChart);
  document.body.appendChild(host);
  const H = Math.max(PH, host.scrollHeight);
  const xhtml = new XMLSerializer().serializeToString(host.firstElementChild);
  host.remove();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><foreignObject x="0" y="0" width="${W}" height="${H}">${xhtml}</foreignObject></svg>`;
  const img = new Image();
  await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
  const full = document.createElement('canvas');
  full.width = W * S; full.height = H * S;
  const fx = full.getContext('2d');
  fx.fillStyle = '#fff'; fx.fillRect(0, 0, full.width, full.height);
  fx.drawImage(img, 0, 0, W * S, H * S);
  const pages = [];
  for (let y = 0; y < H; y += PH) {
    const c = document.createElement('canvas');
    c.width = W * S; c.height = PH * S;
    const cx = c.getContext('2d');
    cx.fillStyle = '#fff'; cx.fillRect(0, 0, c.width, c.height);
    const hh = Math.min(PH, H - y) * S;
    cx.drawImage(full, 0, y * S, W * S, hh, 0, 0, W * S, hh);
    const bin = atob(c.toDataURL('image/jpeg', 0.92).split(',')[1]), bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    pages.push({ bytes, w: c.width, h: c.height });
  }
  return buildPdf(pages);
}

function buildPdf(pages) {
  const enc = new TextEncoder(), parts = [], offs = [];
  let len = 0;
  const push = (x) => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length; };
  const obj = (n, body) => { offs[n] = len; push(`${n} 0 obj\n${body}\nendobj\n`); };
  push('%PDF-1.4\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, `<< /Type /Pages /Kids [${pages.map((_, i) => `${3 + 3 * i} 0 R`).join(' ')}] /Count ${pages.length} >>`);
  pages.forEach((p, i) => {
    const n = 3 + 3 * i, c = 'q 595.28 0 0 841.89 0 0 cm /Im0 Do Q';
    obj(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 ${n + 2} 0 R >> >> /Contents ${n + 1} 0 R >>`);
    obj(n + 1, `<< /Length ${c.length} >>\nstream\n${c}\nendstream`);
    offs[n + 2] = len;
    push(`${n + 2} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.bytes.length} >>\nstream\n`);
    push(p.bytes);
    push('\nendstream\nendobj\n');
  });
  const total = 3 + 3 * pages.length, xref = len;
  push(`xref\n0 ${total}\n0000000000 65535 f \n`);
  for (let k = 1; k < total; k++) push(`${String(offs[k]).padStart(10, '0')} 00000 n \n`);
  push(`trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(parts, { type: 'application/pdf' });
}

/* ───────────── مشاركة الكشف كملف PDF (بدل الرسالة النصية) ───────────── */

shareStatement = function () {
  const a = db.accounts.find((x) => x.id === openId);
  wantChart = false;
  shareFile(buildReport('acct', '', '', 'default'), 'pdf', `${a.name} • ${today()} ${nowTime()}`);
};

/* زر إرسال PDF في شاشة العميل: مشاركة كشف الحساب كملف فقط دون رسالة نصية */
async function sendCustomerPdf() {
  const a = db.accounts.find((x) => x.id === openId);
  if (!a) return;
  if (!a.phone) return alert('أضف رقم هاتف العميل أولاً من تعديل الحساب.');

  const phone = intl(a.phone);
  if (!phone || phone.length < 8) return alert('رقم هاتف العميل غير صحيح.');

  try {
    wantChart = false;
    const rep = buildReport('acct', '', '', 'default');
    const sub = `${a.name} • ${today()} ${nowTime()}`;
    toast('جارٍ تجهيز كشف الحساب PDF…', null, 10000);
    const blob = await makePdf(rep, sub);
    const name = `${safeName(a.name)}-كشف-حساب.pdf`;
    const mime = 'application/pdf';

    // مشاركة ملف PDF فقط؛ لا تُرسل رسالة تذكير أو نصًا مع الملف.
    if (window.FreeApp && typeof FreeApp.shareFile === 'function') {
      const result = FreeApp.shareFile(name, mime, await blobToDataUrl(blob));
      if (result !== false) return;
    }

    const file = new File([blob], name, { type: mime });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: `كشف حساب ${a.name}` });
      return;
    }

    download(name, blob, mime);
    toast('تم تنزيل كشف الحساب PDF. أرفقه في محادثة العميل على واتساب.');
  } catch (e) {
    if (e && e.name === 'AbortError') return;
    alert('تعذّر تجهيز أو مشاركة كشف الحساب PDF. حاول مرة أخرى.');
  }
}

/* ───────────── شاشة مزامنة البيانات (السحابة) ───────────── */

const snapLabels = () => [db.set.snapMonthly !== false && 'm-' + today().slice(0, 7), db.set.snapDaily && 'd-' + today()].filter(Boolean);
const fmtTime = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso), p = (n) => String(n).padStart(2, '0');
  return `${p(d.getDate())}-${p(d.getMonth() + 1)}-${d.getFullYear()}-${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
};

function applyData(d) {
  d.user = db.user;
  d.set = Object.assign({}, d.set, { pin: db.set.pin, cloudStamp: db.set.cloudStamp, dirty: true });
  localStorage.setItem(KEY, JSON.stringify(d));
  db = load(); book = 0; openId = null;
  applyTheme(); applyZoom(); render(); userLabel(); queueSync();
  toast('✔ تم استرجاع النسخة');
}

async function restoreSnap(label) {
  if (!(await appConfirm(`استرجاع النسخة (${label})؟\nسيتم استبدال بياناتك الحالية.`))) return;
  try {
    if (!(await ensureAuth())) throw new Error('auth');
    const data = await driveSnapLoad(label);
    $('page').hidden = true;
    applyData(data);
  } catch (e) { alert(gErr(e)); }
}

function syncPage() {
  const s = db.set, u = db.user;
  if (!cloudOn()) {
    return showPage('مزامنة البيانات', `<p class="note">${useGoogle() ? 'سجّل الدخول بحساب Google لتفعيل الحفظ في Drive.' : 'المزامنة السحابية غير متاحة في هذه النسخة. استخدم "إرسال نسخة إلى بريدي" للحفظ.'}</p>
      <div class="item" data-go="reg"><span class="n">✏️ تسجيل الدخول</span></div>`,
    (el) => { el.onclick = (e) => { if (e.target.closest('[data-go]')) showReg(true); }; });
  }
  const sw = (id, label, on) => `<div class="item"><span class="n">${label}</span><label class="sw"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}><i></i></label></div>`;
  const ck = (id, label, on) => `<label class="ck"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}> ${label}</label>`;
  showPage('مزامنة البيانات (Google Drive)', `
    <div class="gbox"><div class="gt">الحساب المتصل بالسحابة</div>
      <div class="gacc"><span>${esc(u.email)}</span><button data-go="reg" aria-label="تعديل">✏️</button></div></div>
    <div class="gbox">
      <button class="gbtn" data-go="sync">☁️ مزامنة قاعدة البيانات الآن</button>
      ${sw('sy-auto', 'المزامنة التلقائية بعد كل تعديل', s.autoSync !== false)}
      ${ck('sy-m', 'إنشاء ملف جديد شهرياً', s.snapMonthly !== false)}
      ${ck('sy-d', 'إنشاء ملف جديد يومياً', s.snapDaily)}
      <div class="gst">حالة المزامنة: <b class="${s.dirty ? 'red' : 'green'}">[${s.dirty ? 'بانتظار المزامنة' : 'تمت بنجاح'}]</b><br>آخر عملية مزامنة تمت بتاريخ ${fmtTime(s.lastSync)}</div>
      ${sw('sy-n', 'تفعيل/إلغاء إشعارات المزامنة', s.syncNotify !== false)}
    </div>
    <div class="gbox">
      <div class="gt">الحفظ التلقائي للبيانات يومياً (في الوقت المحدد)</div>
      ${sw('sy-ds', 'تفعيل الحفظ اليومي', s.dailySave)}
      <label class="pf">تغيير وقت حفظ البيانات<input type="time" id="sy-t" value="${escA(s.dailyTime || '00:00')}"></label>
      <div class="gst">آخر عملية حفظ يومي تمت بتاريخ ${fmtTime(s.lastDaily)}<br><small>يتم الحفظ اليومي عند فتح التطبيق بعد الوقت المحدد.</small></div>
    </div>
    <div class="gbox"><div class="gt">الملفات المحفوظة (اضغط للاسترجاع)</div><div id="snaps" class="muted">جارٍ التحميل…</div></div>`,
  (el) => {
    el.onchange = (e) => {
      const id = e.target.id, c = e.target.checked;
      if (id === 'sy-auto') s.autoSync = c;
      if (id === 'sy-m') s.snapMonthly = c;
      if (id === 'sy-d') s.snapDaily = c;
      if (id === 'sy-n') s.syncNotify = c;
      if (id === 'sy-ds') s.dailySave = c;
      if (id === 'sy-t') s.dailyTime = e.target.value || '00:00';
      save();
    };
    el.onclick = async (e) => {
      const sn = e.target.closest('[data-snap]'), g = e.target.closest('[data-go]');
      if (sn) return restoreSnap(sn.dataset.snap);
      if (!g) return;
      if (g.dataset.go === 'reg') showReg(true);
      if (g.dataset.go === 'sync') {
        toast('جارٍ المزامنة…', null, 8000);
        const ok = (await ensureAuth()) && (await pushCloud());
        toast(ok ? '☁️ تمت المزامنة بنجاح' : 'تعذّرت المزامنة');
        syncPage();
      }
    };
    driveSnaps().then((r) => {
      const box = $('snaps');
      if (!box) return;
      box.className = '';
      box.innerHTML = (r.list || []).map((x) => `<div class="item" data-snap="${escA(x.label)}"><span class="n">${x.label[0] === 'm' ? 'ملف شهري' : 'ملف يومي'} ${esc(x.label.slice(2))}</span><span class="c">${fmtTime(x.updated).slice(0, 10)}</span></div>`).join('') || '<div class="muted">لا توجد ملفات بعد</div>';
    }).catch(() => { const box = $('snaps'); if (box) box.textContent = 'تعذّر تحميل القائمة'; });
  });
}
actions.gsync = syncPage;

/* الحفظ اليومي في الوقت المحدد (يعمل أثناء فتح التطبيق أو عند فتحه) */
async function dailySaveCheck() {
  const s = db.set;
  if (!s.dailySave || !cloudOn() || syncLock) return;
  const [h, m] = (s.dailyTime || '00:00').split(':').map(Number);
  const due = new Date();
  due.setHours(h || 0, m || 0, 0, 0);
  if (new Date() >= due && (!s.lastDaily || new Date(s.lastDaily) < due)) {
    if (await pushCloud(['d-' + today()])) {
      s.lastDaily = new Date().toISOString();
      _save();
      if (s.syncNotify !== false) toast('✔ تم الحفظ اليومي');
    }
  }
}
setInterval(dailySaveCheck, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) dailySaveCheck(); });
setTimeout(dailySaveCheck, 6000);

/* إخفاء Gmail العميل من بيانات التقارير */
if (db.user && db.profile.email && db.profile.email.toLowerCase() === db.user.email) { delete db.profile.email; _save(); }

/* ───────────── تشغيل المزامنة تلقائياً ───────────── */

// إرسال أي تعديل معلّق عند مغادرة التطبيق، وإعادة المحاولة كل 3 دقائق (مثلاً بعد انقطاع الإنترنت)
document.addEventListener('visibilitychange', () => { if (document.hidden && db.set.dirty && cloudOn()) pushCloud(); });
setInterval(() => { if (db.set.dirty && cloudOn() && db.set.autoSync !== false) pushCloud(); }, 180000);

/* في النسخة التي لا تدعم Google (مثل تطبيق APK المحوّل) نخفي بند المزامنة السحابية من القائمة */
if (!useGoogle()) document.querySelectorAll('#drawer [data-act="gsync"]').forEach((b) => { b.hidden = true; });
