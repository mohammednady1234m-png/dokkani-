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
