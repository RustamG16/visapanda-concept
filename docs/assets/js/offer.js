/*
 * VisaPanda offer page: stamps, drawer, bottom bar, contact buttons, QR placeholder or QR, clip, brand fill.
 * The payment tool lives in deal-tool.js (calculation) and deal-tool-ui.js (binding).
 * Constants come from window.VP (brand.js): BRAND_NAME, AGENT_URL, CONTACT_EMAIL, CONTACT_TELEGRAM.
 */
(function () {
  'use strict';

  var VP = window.VP || {};
  var BRAND = typeof VP.BRAND_NAME === 'string' && VP.BRAND_NAME ? VP.BRAND_NAME : 'VisaPanda';
  var AGENT_URL = typeof VP.AGENT_URL === 'string' ? VP.AGENT_URL.trim() : '';
  var CONTACT_EMAIL = typeof VP.CONTACT_EMAIL === 'string' ? VP.CONTACT_EMAIL.trim() : '';
  var CONTACT_TELEGRAM = typeof VP.CONTACT_TELEGRAM === 'string' ? VP.CONTACT_TELEGRAM.trim() : '';

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var saveData = !!(navigator.connection && navigator.connection.saveData);
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };

  // ---------- brand ----------
  $$('[data-brand]').forEach(function (el) { el.textContent = BRAND; });

  // ---------- stamps ----------
  var NS = 'http://www.w3.org/2000/svg';
  var REST = [-6, 3, -3, 5, -8, 2, 4, -5];
  var PX = { S: 72, M: 112, L: 160, XL: 240 };
  var RING = { S: 3, M: 4, L: 5, XL: 6 };
  var uid = 0;

  function n2(x) { return Math.round(x * 100) / 100; }

  function buildStamp(el) {
    var size = el.getAttribute('data-stamp-size') || 'M';
    var idx = parseInt(el.getAttribute('data-stamp-index') || '0', 10) || 0;
    var kind = el.getAttribute('data-stamp-kind') || 'word';
    var word = el.getAttribute('data-stamp-word') || '';
    var ring = el.getAttribute('data-stamp-ring') || (BRAND.toUpperCase() + ' · EUROPE');
    var date = el.getAttribute('data-stamp-date') || '11.12.2026';
    var k = 200 / PX[size];
    var outer = 100 - (RING[size] * k) / 2 - 1;
    var inner = outer * 0.82;
    var fs = size === 'S' ? 14 : 12;
    var mid = (outer + inner) / 2;
    var base = mid - fs * 0.35;
    var id = ++uid;
    var base2 = mid + fs * 0.35;     // bottom arc: counter-clockwise, so the words read upright
    var lines = word ? word.split('|') : [];
    var maxChars = 1;
    lines.forEach(function (l) { if (l.length > maxChars) { maxChars = l.length; } });

    var centre = '';
    var showDate = kind !== 'rate' ? lines.length < 3 : false;
    if (kind === 'page') {
      centre += '<text class="o-stamp__word" x="100" y="118" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-weight="600" font-size="62">' + word + '</text>';
    } else if (kind === 'rate' || kind === 'deal') {
      var bigFs = Math.min(50, 112 / (Math.max(2, maxChars) * 0.9));
      centre += '<text class="o-stamp__word" x="100" y="' + (kind === 'deal' ? 112 : 116) + '" text-anchor="middle" font-family="Unbounded, sans-serif" font-weight="800" font-size="' + n2(bigFs) + '">' + word + '</text>';
      showDate = kind === 'deal';
    } else {
      var f = Math.min(30, 140 / (maxChars * 0.62));
      var lh = f * 1.18;
      var blockH = lines.length * lh;
      var centreY = showDate ? 90 : 100;
      var y0 = centreY - blockH / 2 + f * 0.82;
      lines.forEach(function (l, j) {
        centre += '<text class="o-stamp__word" x="100" y="' + n2(y0 + j * lh) + '" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-weight="600" font-size="' + n2(f) + '" letter-spacing="0.5">' + l + '</text>';
      });
    }
    if (showDate) {
      centre += '<text x="100" y="' + (kind === 'page' ? 146 : kind === 'deal' ? 142 : 138) + '" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-weight="600" font-size="' + (kind === 'page' ? 17 : 15) + '" letter-spacing="0.5">' + date + '</text>';
    }

    var fid = 'o-ink-' + id, pid = 'o-ring-' + id;
    var svg =
      '<svg viewBox="0 0 200 200" aria-hidden="true" focusable="false" xmlns="' + NS + '">' +
      '<defs>' +
      '<filter id="' + fid + '" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">' +
      '<feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="' + (idx + 1) + '" result="t"/>' +
      '<feDisplacementMap in="SourceGraphic" in2="t" scale="1.5" xChannelSelector="R" yChannelSelector="G" result="d"/>' +
      '<feColorMatrix in="t" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 14 0 0 0 -5" result="m"/>' +
      '<feComposite in="d" in2="m" operator="in"/>' +
      '</filter>' +
      '<path id="' + pid + 't" d="M' + n2(100 - base) + ',100 A' + n2(base) + ',' + n2(base) + ' 0 0 1 ' + n2(100 + base) + ',100"/>' +
      '<path id="' + pid + 'b" d="M' + n2(100 - base2) + ',100 A' + n2(base2) + ',' + n2(base2) + ' 0 0 0 ' + n2(100 + base2) + ',100"/>' +
      '</defs>' +
      '<circle class="o-stamp__echo" cx="100" cy="100" r="' + n2(outer) + '" fill="none" stroke="currentColor" stroke-width="2"/>' +
      '<g class="o-stamp__ink" filter="url(#' + fid + ')" fill="currentColor">' +
      '<circle cx="100" cy="100" r="' + n2(outer) + '" fill="none" stroke="currentColor" stroke-width="' + n2(RING[size] * k) + '"/>' +
      '<circle cx="100" cy="100" r="' + n2(inner) + '" fill="none" stroke="currentColor" stroke-width="' + n2(k) + '"/>' +
      '<text font-family="IBM Plex Mono, monospace" font-weight="600" font-size="' + fs + '" letter-spacing="1.5"><textPath href="#' + pid + 't" startOffset="50%" text-anchor="middle">' + ring + '</textPath></text>' +
      '<text font-family="IBM Plex Mono, monospace" font-weight="600" font-size="' + fs + '" letter-spacing="1.5"><textPath href="#' + pid + 'b" startOffset="50%" text-anchor="middle">' + ring + '</textPath></text>' +
      '<circle cx="' + n2(100 - mid) + '" cy="100" r="' + n2(fs * 0.14) + '"/><circle cx="' + n2(100 + mid) + '" cy="100" r="' + n2(fs * 0.14) + '"/>' +
      centre +
      '</g></svg>';
    el.innerHTML = svg;
    el.setAttribute('data-rest', String(((idx % 8) + 8) % 8));
    el.setAttribute('data-built', '');
    el.style.setProperty('--rot', REST[((idx % 8) + 8) % 8] + 'deg');
  }

  var stamps = $$('.o-stamp');
  stamps.forEach(buildStamp);

  function press(el) { el.classList.add('is-pressed'); }
  if (reduce || !('IntersectionObserver' in window)) {
    stamps.forEach(press);
  } else {
    // stagger stamps that sit in the same row
    $$('.o-stamps-row').forEach(function (row) {
      $$('.o-stamp', row).forEach(function (s, i) { s.style.setProperty('--d', (i * 360) + 'ms'); });
    });
    stamps.forEach(function (s) { s.setAttribute('data-arm', ''); });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting && e.intersectionRatio >= 0.4) { press(e.target); io.unobserve(e.target); }
      });
    }, { threshold: [0.4] });
    stamps.forEach(function (s) {
      if (s.hasAttribute('data-deal-stamp')) { press(s); return; } // the sticker seal is pressed by the tool
      io.observe(s);
    });
  }

  // ---------- drawer ----------
  var drawer = $('#drawer');
  var openBtn = $('[data-drawer-open]');
  var closeBtn = $('[data-drawer-close]');
  var lastFocus = null;
  function focusables() {
    return $$('a[href], button:not([disabled])', drawer).filter(function (el) { return el.offsetParent !== null; });
  }
  function openDrawer() {
    lastFocus = document.activeElement;
    drawer.hidden = false;
    openBtn.setAttribute('aria-expanded', 'true');
    document.body.style.overflow = 'hidden';
    closeBtn.focus();
  }
  function closeDrawer() {
    drawer.hidden = true;
    openBtn.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
    if (lastFocus && lastFocus.focus) { lastFocus.focus(); }
  }
  if (drawer && openBtn && closeBtn) {
    openBtn.addEventListener('click', openDrawer);
    closeBtn.addEventListener('click', closeDrawer);
    drawer.addEventListener('click', function (e) {
      if (e.target === drawer) { closeDrawer(); }
      var a = e.target.closest && e.target.closest('.o-toc a');
      if (a) { lastFocus = null; closeDrawer(); }
    });
    document.addEventListener('keydown', function (e) {
      if (drawer.hidden) { return; }
      if (e.key === 'Escape') { e.preventDefault(); closeDrawer(); return; }
      if (e.key === 'Tab') {
        var f = focusables();
        if (!f.length) { return; }
        var first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
  }

  // ---------- pillars: open all on wide screens ----------
  var wide = window.matchMedia ? window.matchMedia('(min-width: 1024px)') : null;
  function pillars() {
    if (wide && wide.matches) { $$('.o-pillar').forEach(function (d) { d.open = true; }); }
  }
  pillars();
  if (wide && wide.addEventListener) { wide.addEventListener('change', pillars); }

  // ---------- bottom bar: label swap inside the tool ----------
  var bar = $('[data-bar]');
  var calc = $('#raschet');
  var inCalc = false;
  var mailtoHref = '';
  function applyBar() {
    if (!bar) { return; }
    if (inCalc) {
      bar.textContent = 'Отправить этот расчёт';
      var send = $('[data-send-calc]');
      bar.setAttribute('href', mailtoHref || (send ? send.getAttribute('href') : '#raschet'));
    } else {
      bar.textContent = 'Открыть расчёт';
      bar.setAttribute('href', '#raschet');
    }
  }
  document.addEventListener('vp:deal-change', function (e) { mailtoHref = e.detail.mailto; if (inCalc) { applyBar(); } });
  if (bar && calc && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { inCalc = e.isIntersecting; applyBar(); });
    }, { rootMargin: '-45% 0px -45% 0px' }).observe(calc);
  }

  // ---------- contacts ----------
  function contact(kind, value, text, href) {
    var slot = $('[data-contact="' + kind + '"]');
    if (!slot || !value) { return; }
    var a = document.createElement('a');
    a.className = 'o-btn o-btn--secondary';
    a.textContent = text;
    a.href = href;
    if (kind === 'telegram') { a.target = '_blank'; a.rel = 'noopener'; }
    slot.textContent = '';
    slot.appendChild(a);
  }
  contact('email', CONTACT_EMAIL, 'Написать на почту', 'mailto:' + CONTACT_EMAIL);
  contact('telegram', CONTACT_TELEGRAM, 'Написать в Telegram', CONTACT_TELEGRAM);

  // ---------- QR: placeholder until AGENT_URL is set; never a code from an empty or fake URL ----------
  var link = $('[data-agent-link]');
  var okUrl = /^https:\/\/[^\s]+$/i.test(AGENT_URL);
  if (okUrl && typeof window.qrcode === 'function') {
    $$('[data-qr-slot]').forEach(function (slot) {
      var qr = window.qrcode(0, 'M');
      qr.addData(AGENT_URL);
      qr.make();
      slot.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
      var svg = slot.querySelector('svg');
      if (svg) { svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'Код для открытия ассистента проекта'); }
    });
    if (link) {
      var a = document.createElement('a');
      a.href = AGENT_URL; a.target = '_blank'; a.rel = 'noopener';
      a.textContent = 'Открыть ассистента';
      link.textContent = ''; link.appendChild(a);
    }
  }

  // ---------- clip: plays only on wide screens with motion allowed; button always works ----------
  $$('[data-clip]').forEach(function (fig) {
    var v = $('video', fig), b = $('[data-clip-btn]', fig);
    if (!v || !b) { return; }
    var userSet = false;
    function sync() { var playing = !v.paused; b.setAttribute('aria-pressed', String(playing)); b.setAttribute('aria-label', playing ? 'Пауза' : 'Воспроизвести ролик'); }
    b.addEventListener('click', function () {
      userSet = true;
      if (v.paused) { v.preload = 'auto'; var p = v.play(); if (p && p.catch) { p.catch(function () {}); } } else { v.pause(); }
    });
    v.addEventListener('play', sync); v.addEventListener('pause', sync);
    var auto = !reduce && !saveData && wide && wide.matches && 'IntersectionObserver' in window;
    if (auto) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (userSet) { return; }
          if (e.isIntersecting) { v.preload = 'auto'; var p = v.play(); if (p && p.catch) { p.catch(function () {}); } } else { v.pause(); }
        });
      }, { threshold: 0.4 }).observe(v);
    }
  });
})();
