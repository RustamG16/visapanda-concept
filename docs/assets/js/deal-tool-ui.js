/*
 * VisaPanda payment tool: UI binding. Needs deal-tool.js (window.VPDeal).
 * Markup contract: see docs/offer/index.html, element [data-deal-tool].
 * Nothing is sent anywhere; "send" opens a mailto: link, "copy" uses the clipboard.
 */
(function () {
  'use strict';
  var D = window.VPDeal;
  var root = document.querySelector('[data-deal-tool]');
  if (!D || !root) { return; }

  var VP = window.VP || {};
  var state = D.fromQuery(location.search);
  var KEYS = ['s', 'n', 'd', 'v', 'L'];
  var result = null;

  var $ = function (sel, el) { return (el || root).querySelector(sel); };
  var $$ = function (sel, el) { return Array.prototype.slice.call((el || root).querySelectorAll(sel)); };
  var ranges = {}, numbers = {};
  KEYS.forEach(function (k) {
    ranges[k] = $('[data-range="' + k + '"]');
    numbers[k] = $('[data-number="' + k + '"]');
  });
  var liveMsg = $('[data-msg]');
  var liveOut = $('[data-live]');
  var chartBox = $('[data-chart]');
  var tableBody = $('[data-table-body]');
  var stampEl = $('[data-deal-stamp]');
  var sendLink = $('[data-send-calc]');
  var copyBtn = $('[data-copy-link]');
  var copyLive = $('[data-copy-live]');

  function setText(sel, text) {
    $$(sel).forEach(function (el) { el.textContent = text; });
  }

  function pressStamp() {
    if (!stampEl) { return; }
    var word = stampEl.querySelector('.o-stamp__word');
    if (word) { word.textContent = state.s + '%'; }
    stampEl.classList.remove('is-pressed');
    void stampEl.getBoundingClientRect();
    stampEl.classList.add('is-pressed');
  }

  function renderChart() {
    if (!chartBox || !result) { return; }
    var w = Math.floor(chartBox.clientWidth) || 340;
    var html = D.chartSvg(result, { width: w });
    // swap in one step so the previous bars stay on screen until the new ones exist
    var tpl = document.createElement('template');
    tpl.innerHTML = html;
    if (chartBox.replaceChildren) { chartBox.replaceChildren(tpl.content); } else { chartBox.innerHTML = html; }
  }

  function currentUrl() {
    return location.origin + location.pathname + '?' + D.toQuery(state) + '#raschet';
  }

  function render(opts) {
    opts = opts || {};
    result = D.calc(state);
    var o = D.outputs(result);
    KEYS.forEach(function (k) {
      if (document.activeElement !== numbers[k]) { numbers[k].value = state[k]; }
      ranges[k].value = state[k];
      ranges[k].setAttribute('aria-valuetext', D.valuetext(k, state[k]));
      var fill = (state[k] - D.INPUTS[k].min) / (D.INPUTS[k].max - D.INPUTS[k].min) * 100;
      ranges[k].style.setProperty('--fill', fill + '%');
    });
    $$('[data-preset]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(result.preset === b.getAttribute('data-preset')));
    });
    setText('[data-out="I"]', o.I);
    setText('[data-out="C"]', o.C);
    setText('[data-out="K"]', o.K);
    setText('[data-out="M"]', o.M);
    setText('[data-out="E"]', o.E);
    setText('[data-out="R"]', o.R);
    setText('[data-out="T12"]', o.T12);
    setText('[data-out="T24"]', o.T24);
    setText('[data-out="summary"]', result.summary);
    var notice = $('[data-out="notice"]');
    if (notice) { notice.textContent = o.notice; notice.hidden = !o.notice; }
    var beyond = $('[data-out="beyond"]');
    if (beyond) { beyond.textContent = o.beyond; beyond.hidden = !o.beyond; }
    var st = o.sticker;
    setText('[data-sticker="no"]', st.no);
    setText('[data-sticker="entries"]', st.entries);
    setText('[data-sticker="term"]', st.term);
    setText('[data-sticker="validFrom"]', st.validFrom);
    setText('[data-sticker="instalment"]', st.instalment);
    setText('[data-sticker="commission"]', st.commission);
    setText('[data-mrz="1"]', result.mrz[0]);
    setText('[data-mrz="2"]', result.mrz[1]);
    if (tableBody) { tableBody.innerHTML = D.tableRows(result); }
    renderChart();
    updateLinks();
    scheduleLive(o);
    scheduleUrl();
    if (opts.stamp) { pressStamp(); }
  }

  // ----- links: mailto and copy -----
  function mailto() {
    var to = VP.CONTACT_EMAIL ? String(VP.CONTACT_EMAIL) : '';
    var brand = VP.BRAND_NAME || 'VisaPanda';
    var body = result.summary + '\n' + currentUrl();
    return 'mailto:' + to + '?subject=' + encodeURIComponent('Расчёт ' + brand) + '&body=' + encodeURIComponent(body);
  }
  function updateLinks() {
    var href = mailto();
    $$('[data-send-calc]').concat(Array.prototype.slice.call(document.querySelectorAll('[data-send-calc-global]'))).forEach(function (a) {
      a.setAttribute('href', href);
    });
    document.dispatchEvent(new CustomEvent('vp:deal-change', { detail: { mailto: href, summary: result.summary } }));
  }

  var urlTimer = null;
  function scheduleUrl() {
    clearTimeout(urlTimer);
    urlTimer = setTimeout(function () {
      try { history.replaceState(null, '', '?' + D.toQuery(state) + '#raschet'); } catch (e) { /* file: or sandbox */ }
    }, 250);
  }

  var liveTimer = null, liveLast = 0, livePending = null;
  function scheduleLive(o) {
    livePending = o;
    var now = Date.now();
    var wait = Math.max(0, 500 - (now - liveLast));
    if (liveTimer) { return; }
    liveTimer = setTimeout(function () {
      liveTimer = null; liveLast = Date.now();
      if (liveOut && livePending) {
        liveOut.textContent = result.summary + ' ' + livePending.I + '. ' + livePending.M + '. ' + livePending.T12 + '.';
      }
    }, wait);
  }

  // ----- inputs -----
  function setMsg(text) {
    if (!liveMsg) { return; }
    liveMsg.textContent = text;
    if (text) { setTimeout(function () { if (liveMsg.textContent === text) { liveMsg.textContent = ''; } }, 4000); }
  }

  var raf = null;
  KEYS.forEach(function (k) {
    var spec = D.INPUTS[k];
    ranges[k].addEventListener('input', function () {
      state[k] = D.clamp(k, ranges[k].value);
      if (raf) { cancelAnimationFrame(raf); }
      raf = requestAnimationFrame(function () { render(); });
    });
    ranges[k].addEventListener('keydown', function (e) {
      // Page Up/Down: 5 units (v: 100); Home/End: min/max. Arrow keys are native.
      var dir = 0, big = spec.page;
      if (e.key === 'PageUp') { dir = 1; }
      else if (e.key === 'PageDown') { dir = -1; }
      if (dir) {
        e.preventDefault();
        state[k] = D.clamp(k, state[k] + dir * big);
        render();
      }
    });
    numbers[k].addEventListener('change', function () {
      var raw = numbers[k].value;
      var val = Number(raw);
      if (raw === '' || !isFinite(val) || val < spec.min || val > spec.max) {
        setMsg('Допустимо от ' + D.num(spec.min * 100) + ' до ' + D.num(spec.max * 100));
        if (raw !== '' && isFinite(val)) { state[k] = D.clamp(k, val); }
        numbers[k].value = state[k];
      } else {
        state[k] = D.clamp(k, val);
        numbers[k].value = state[k];
      }
      render();
    });
    numbers[k].addEventListener('blur', function () { numbers[k].value = state[k]; });
  });

  $$('[data-preset]').forEach(function (b) {
    b.addEventListener('click', function () {
      state = D.applyPreset(state, b.getAttribute('data-preset'));
      render({ stamp: true });
    });
  });
  var refresh = $('[data-refresh]');
  if (refresh) { refresh.addEventListener('click', function () { render({ stamp: true }); }); }

  if (copyBtn) {
    var label = copyBtn.textContent;
    var timer = null;
    copyBtn.addEventListener('click', function () {
      var url = currentUrl();
      var done = function () {
        copyBtn.textContent = 'Ссылка скопирована';
        if (copyLive) { copyLive.textContent = 'Ссылка скопирована'; }
        clearTimeout(timer);
        timer = setTimeout(function () { copyBtn.textContent = label; if (copyLive) { copyLive.textContent = ''; } }, 2000);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(done, function () { legacyCopy(url); done(); });
      } else { legacyCopy(url); done(); }
    });
  }
  function legacyCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (e) { /* ignore */ }
    document.body.removeChild(ta);
  }

  // re-render the chart when its box changes width
  var lastW = 0;
  if (window.ResizeObserver && chartBox) {
    new ResizeObserver(function () {
      var w = Math.floor(chartBox.clientWidth);
      if (w && Math.abs(w - lastW) > 1) { lastW = w; renderChart(); }
    }).observe(chartBox);
  }

  document.documentElement.classList.remove('no-js');
  document.documentElement.classList.add('js');
  root.setAttribute('data-ready', '');
  render();
  window.VPDealUI = { getState: function () { return Object.assign({}, state); }, getResult: function () { return result; }, mailto: mailto };
})();
