/* إضافات الإعدادات والتذكير وحدود سحب التصنيفات */
(() => {
  'use strict';
  const oldSettingsPage = settingsPage;
  settingsPage = function () {
    oldSettingsPage();
    const body = document.getElementById('page-body');
    if (!body || body.querySelector('#s-time-format')) return;
    const row = document.createElement('label');
    row.className = 'pf';
    row.innerHTML = 'تنسيق الساعة<select id="s-time-format"><option value="24">24 ساعة</option><option value="12">12 ساعة</option></select>';
    body.insertBefore(row, body.firstChild);
    const select = row.querySelector('select');
    select.value = db.set.timeFormat === '12' ? '12' : '24';
    select.addEventListener('change', () => {
      db.set.timeFormat = select.value;
      save();
      toast('تم حفظ تنسيق الساعة');
    });
  };

  remind = async function () {
    const a = db.accounts.find((x) => x.id === openId);
    if (!a) return;
    const t = totals(a.id);
    if (t.balance <= 0) return alert('لا يوجد مبلغ مستحق على هذا الحساب');
    const msg = `السلام عليكم ${a.name}،\nنذكّركم بوجود رصيد مستحق قدره ${money(t.balance)} ${a.currency}.\nنرجو التكرّم بالسداد في أقرب وقت. شكراً لتعاملكم 🌷\n${db.profile.nameAr || ''}`;
    const phone = a.phone ? intl(a.phone) : '';
    try {
      const rep = buildReport('acct', '', '', 'default');
      const sub = `${a.name} • ${today()} ${nowTime()}`;
      const blob = await makePdf(rep, sub);
      const file = new File([blob], `${safeName('كشف حساب ' + a.name)}.pdf`, {type:'application/pdf'});
      if (navigator.canShare && navigator.canShare({files:[file]})) {
        await navigator.share({title:`تذكير ${a.name}`, text:msg, files:[file]});
        return;
      }
      download(file.name, blob, file.type);
      if (phone) wa(phone, msg); else sendText(msg);
      alert('تم تجهيز كشف PDF. أرفقه من التنزيلات في واتساب إذا لم يظهر مرفقاً تلقائياً.');
    } catch (e) {
      if (e && e.name === 'AbortError') return;
      if (phone) wa(phone, msg); else sendText(msg);
      alert('تعذّر إرفاق PDF تلقائياً؛ تم تجهيز رسالة التذكير ويمكنك إرفاق الكشف يدوياً.');
    }
  };

  const style = document.createElement('style');
  style.textContent = `
    #tabs { overflow-x:auto!important; overflow-y:hidden!important; overscroll-behavior-x:contain;
      -webkit-overflow-scrolling:touch; touch-action:pan-x pan-y; scroll-behavior:smooth; }
    #tabs .tab { flex:0 0 auto; }
    html,body { overscroll-behavior-y:none; }
  `;
  document.head.appendChild(style);
  const tabs = document.getElementById('tabs');
  if (tabs) {
    let x0=0,y0=0,active=false;
    tabs.addEventListener('touchstart',e=>{
      if(!e.touches||e.touches.length!==1)return;
      x0=e.touches[0].clientX; y0=e.touches[0].clientY; active=true;
    },{passive:true});
    tabs.addEventListener('touchmove',e=>{
      if(!active||!e.touches||e.touches.length!==1)return;
      const dx=e.touches[0].clientX-x0, dy=e.touches[0].clientY-y0;
      if(Math.abs(dx)>Math.abs(dy)&&e.cancelable){
        const atStart=tabs.scrollLeft<=0;
        const atEnd=tabs.scrollLeft+tabs.clientWidth>=tabs.scrollWidth-1;
        if((dx>0&&atStart)||(dx<0&&atEnd))e.preventDefault();
      }
    },{passive:false});
    ['touchend','touchcancel'].forEach(n=>tabs.addEventListener(n,()=>active=false,{passive:true}));
  }
})();
