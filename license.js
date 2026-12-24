/* التفعيل: تجربة 14 يوماً ثم كود موقّع لكل جهاز */
(() => {
  const PUB = {"key_ops":["verify"],"ext":true,"kty":"EC","x":"mzJRx-YOmHSbPDWNmjqvtycQYr0VIGA5ko-P3Jj48hU","y":"qaG7g4n94UzYHStoR-ONX4j526UTY-SwgGb_zfwpa7E","crv":"P-256"}, TRIAL = 14, K = 'dk-lic', DAY = 864e5;
  let L; try { L = JSON.parse(localStorage.getItem(K)); } catch (e) { /* تجاهل */ }
  if (!L || !L.id) L = { id: [...crypto.getRandomValues(new Uint8Array(4))].map((x) => x.toString(16).padStart(2, '0')).join('').toUpperCase(), start: Date.now(), last: Date.now() };
  const keep = () => localStorage.setItem(K, JSON.stringify(L));
  const now = () => { L.last = Math.max(L.last || 0, Date.now()); keep(); return L.last; }; // إرجاع ساعة الهاتف لا يمدد المدة
  const mail = () => (cloudOn() ? db.user.email.toLowerCase() : '');
  async function valid(code) {
    return (await signed(code, L.id)) || (!!mail() && (await signed(code, mail())));
  }
  async function signed(code, who) {
    try {
      const [exp, sig] = String(code).replace(/\s/g, '').split('.');
      const key = await crypto.subtle.importKey('jwk', PUB, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
      const bytes = Uint8Array.from(atob(sig.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
      if (!(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, bytes, new TextEncoder().encode(who + '|' + exp)))) return false;
      if (exp === '0') return true;
      return now() < new Date(exp.slice(0, 4), exp.slice(4, 6) - 1, +exp.slice(6) + 1).getTime();
    } catch (e) { return false; }
  }
  const box = document.createElement('dialog');
  box.className = 'askbox';
  box.innerHTML = '<div class="dt">تفعيل دكاني</div><p></p><small></small><br><b dir="ltr"></b><input placeholder="الصق كود التفعيل" dir="ltr"><div><button data-a="ok">تفعيل</button></div><p><button data-a="wa">طلب الكود واتساب</button></p><p><button data-a="save">حفظ نسخة من بياناتي</button></p><p><button data-a="google">استرجاع اشتراكي بحساب Google</button></p><button data-a="close">إغلاق</button>';
  document.body.appendChild(box);
  const el = (s) => box.querySelector(s);
  let locked = false;
  const buyBtn = document.querySelector('#drawer [data-act="buy"]');
  function paint(paid) { if (buyBtn) buyBtn.textContent = paid ? '✅ تم الشراء' : '🛒 شراء التطبيق'; }
  function show(msg, paid) { paint(paid); el('input').hidden = el('[data-a="ok"]').hidden = el('[data-a="wa"]').hidden = !!paid; el('input').value = ''; el('p').textContent = msg; el('b').textContent = mail() || L.id; el('small').textContent = mail() ? 'اشتراكك على حساب' : 'رقم اشتراكك'; el('[data-a="google"]').hidden = !useGoogle() || !!paid; el('[data-a="close"]').hidden = locked; if (!box.open) box.showModal(); }
  box.addEventListener('cancel', (e) => { if (locked) e.preventDefault(); });
  box.addEventListener('close', () => { if (locked) setTimeout(() => { if (!box.open) box.showModal(); }); });
  box.addEventListener('click', async (e) => {
    const a = e.target.dataset.a;
    if (a === 'wa') wa(BUY_INTL, 'أريد تفعيل تطبيق دكاني، ' + (mail() ? 'حسابي: ' + mail() : 'رقم اشتراكي: ' + L.id));
    if (a === 'save') actions.backup();
    if (a === 'google') { locked = false; box.close(); await googleSignIn(); await check(); }
    if (a === 'close') box.close();
    if (a === 'ok') {
      const code = el('input').value.trim();
      if (!(await valid(code))) return show('الكود غير صحيح أو منتهي');
      L.code = code; keep(); locked = false; bought(); cloud();
    }
  });
  function bought() {
    const x = L.code.replace(/\s/g, '').split('.')[0];
    paint(true); if (box.open) box.close();
    toast('✅ تم الشراء' + (x === '0' ? '، شكراً لثقتك' : '، ساري حتى ' + x.slice(0, 4) + '/' + x.slice(4, 6) + '/' + x.slice(6)), null, 4000);
  }
  const FILE = 'dokkani-license.json';
  async function cloud() {
    if (!cloudOn() || !validToken()) return;
    try {
      if (L.code && (await signed(L.code, mail()))) {
        if (L.saved !== mail() + L.code) { await driveWrite(FILE, { code: L.code }); L.saved = mail() + L.code; keep(); }
      } else if (!L.code || !(await valid(L.code))) {
        const r = await driveRead(FILE);
        if (r && (await valid(r.data.code))) { L.code = r.data.code; keep(); }
      }
    } catch (e) { /* يعاد لاحقاً */ }
  }
  async function check() {
    await cloud();
    if (L.code && (await valid(L.code))) { paint(true); if (locked) { locked = false; box.close(); } return; }
    const left = Math.ceil((L.start + TRIAL * DAY - now()) / DAY);
    paint(false); locked = left <= 0;
    if (locked) show('انتهت المدة، فعّل التطبيق للمتابعة. بياناتك محفوظة.');
    else if (!L.code) toast('تجربة مجانية: باقي ' + left + ' يوم', null, 3000);
  }
  actions.buy = async () => {
    if (L.code && (await valid(L.code))) return bought();
    el('[data-a="wa"]').textContent = 'طلب الكود واتساب';
    show('أرسل طلب الكود لتحصل على كود التفعيل. بياناتك محفوظة وآمنة على هاتفك');
  };
  new MutationObserver(() => { if ($('reg').hidden) check(); }).observe($('reg'), { attributes: true, attributeFilter: ['hidden'] });
  keep(); check();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
})();
