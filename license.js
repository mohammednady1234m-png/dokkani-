/* التفعيل: تجربة 14 يوماً ثم كود موقّع لكل جهاز */
(() => {
  const PUB = {"key_ops":["verify"],"ext":true,"kty":"EC","x":"mzJRx-YOmHSbPDWNmjqvtycQYr0VIGA5ko-P3Jj48hU","y":"qaG7g4n94UzYHStoR-ONX4j526UTY-SwgGb_zfwpa7E","crv":"P-256"}, TRIAL = 14, K = 'dk-lic', DAY = 864e5;
  let L; try { L = JSON.parse(localStorage.getItem(K)); } catch (e) { /* تجاهل */ }
  if (!L || !L.id) L = { id: [...crypto.getRandomValues(new Uint8Array(4))].map((x) => x.toString(16).padStart(2, '0')).join('').toUpperCase(), start: Date.now(), last: Date.now() };
  const keep = () => localStorage.setItem(K, JSON.stringify(L));
  const now = () => { L.last = Math.max(L.last || 0, Date.now()); keep(); return L.last; }; // إرجاع ساعة الهاتف لا يمدد المدة
  async function valid(code) {
    try {
      const [exp, sig] = String(code).replace(/\s/g, '').split('.');
      const key = await crypto.subtle.importKey('jwk', PUB, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
      const bytes = Uint8Array.from(atob(sig.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
      if (!(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, bytes, new TextEncoder().encode(L.id + '|' + exp)))) return false;
      if (exp === '0') return true;
      return now() < new Date(exp.slice(0, 4), exp.slice(4, 6) - 1, +exp.slice(6) + 1).getTime();
    } catch (e) { return false; }
  }
  const box = document.createElement('dialog');
  box.className = 'askbox';
  box.innerHTML = '<div class="dt">تفعيل دكاني</div><p></p><small></small><br><b dir="ltr"></b><input placeholder="الصق كود التفعيل" dir="ltr"><div><button data-a="ok">تفعيل</button></div><p><button data-a="wa">طلب الكود واتساب</button></p><p><button data-a="save">حفظ نسخة من بياناتي</button></p><button data-a="close">إغلاق</button>';
  document.body.appendChild(box);
  const el = (s) => box.querySelector(s);
  let locked = false;
  function show(msg) { el('p').textContent = msg; el('b').textContent = L.id; el('small').textContent = 'رقم اشتراكك'; el('[data-a="close"]').hidden = locked; if (!box.open) box.showModal(); }
  box.addEventListener('cancel', (e) => { if (locked) e.preventDefault(); });
  box.addEventListener('close', () => { if (locked) setTimeout(() => { if (!box.open) box.showModal(); }); });
  box.addEventListener('click', async (e) => {
    const a = e.target.dataset.a;
    if (a === 'wa') wa(BUY_INTL, 'أريد تفعيل تطبيق دكاني، رقم اشتراكي: ' + L.id);
    if (a === 'save') actions.backup();
    if (a === 'close') box.close();
    if (a === 'ok') {
      const code = el('input').value.trim();
      if (!(await valid(code))) return show('الكود غير صحيح أو منتهي');
      L.code = code; keep(); locked = false; box.close(); toast('✔ تم تفعيل التطبيق');
    }
  });
  async function check() {
    if (L.code && (await valid(L.code))) { if (locked) { locked = false; box.close(); } return; }
    const left = Math.ceil((L.start + TRIAL * DAY - now()) / DAY);
    locked = left <= 0;
    if (locked) show('انتهت المدة، فعّل التطبيق للمتابعة. بياناتك محفوظة.');
    else if (!L.code) toast('تجربة مجانية: باقي ' + left + ' يوم', null, 3000);
  }
  actions.buy = () => show(L.code ? 'أدخل كوداً جديداً للتجديد' : 'أرسل رقم اشتراكك لتحصل على كود التفعيل. بياناتك محفوظة وآمنة على هاتفك');
  keep(); check();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
})();
