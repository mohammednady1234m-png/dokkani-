/* دكاني: إضافة أزرار اتصال وواتساب بجوار رقم العميل في الشريط العلوي */
(() => {
  'use strict';
  const PHONE_RE = /(?:\+?\d[\d\s().-]{7,}\d)/;

  function normalizePhone(value) {
    let digits = String(value || '').replace(/\D/g, '');
    if (digits.startsWith('00')) digits = digits.slice(2);
    else if (digits.startsWith('0')) digits = db.set.cc + digits.slice(1);
    return digits;
  }

  function enhanceContactNumber() {
    const host = document.getElementById('count');
    if (!host) return;

    // Ignore our own rendered content; the original app updates this element on navigation.
    const raw = host.dataset.contactRaw !== undefined
      ? host.dataset.contactRaw
      : host.textContent.trim();

    const match = raw.match(PHONE_RE);
    if (!match) {
      if (host.dataset.contactRendered === '1') {
        host.textContent = raw;
        delete host.dataset.contactRendered;
        delete host.dataset.contactRaw;
      }
      return;
    }

    const phone = match[0].trim();
    const digits = normalizePhone(phone);
    if (!digits || digits.length < 8) return;

    // Avoid rebuilding the controls when the original value has not changed.
    if (host.dataset.contactRendered === '1' && host.dataset.contactRaw === raw) return;

    host.dataset.contactRaw = raw;
    host.dataset.contactRendered = '1';
    host.replaceChildren();

    const before = raw.slice(0, match.index).trim();
    const after = raw.slice(match.index + match[0].length).trim();

    if (before) {
      const prefix = document.createElement('span');
      prefix.className = 'contact-prefix';
      prefix.textContent = before;
      host.appendChild(prefix);
    }

    const number = document.createElement('span');
    number.className = 'contact-number';
    number.textContent = phone;
    host.appendChild(number);

    const call = document.createElement('a');
    call.className = 'top-contact-btn top-call-btn';
    call.href = 'tel:' + digits;
    call.textContent = 'اتصال';
    call.setAttribute('aria-label', 'الاتصال بالعميل');
    call.title = 'اتصال بالعميل';
    host.appendChild(call);

    const whatsapp = document.createElement('a');
    whatsapp.className = 'top-contact-btn top-wa-btn';
    whatsapp.href = 'https://wa.me/' + digits;
    whatsapp.target = '_blank';
    whatsapp.rel = 'noopener noreferrer';
    whatsapp.textContent = 'واتساب';
    whatsapp.setAttribute('aria-label', 'مراسلة العميل على واتساب');
    whatsapp.title = 'واتساب';
    host.appendChild(whatsapp);

    if (after) {
      const suffix = document.createElement('span');
      suffix.className = 'contact-suffix';
      suffix.textContent = after;
      host.appendChild(suffix);
    }
  }

  function start() {
    const host = document.getElementById('count');
    if (!host) return;
    enhanceContactNumber();
    const observer = new MutationObserver(() => {
      // The app changes #count.textContent when opening another account.
      if (host.dataset.contactRendered === '1') {
        const visible = host.textContent.trim();
        const stored = host.dataset.contactRaw || '';
        if (visible === stored || visible.includes('اتصال') || visible.includes('واتساب')) return;
        delete host.dataset.contactRendered;
        delete host.dataset.contactRaw;
      }
      enhanceContactNumber();
    });
    observer.observe(host, { childList: true, characterData: true, subtree: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
})();
