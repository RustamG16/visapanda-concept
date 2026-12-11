/*
 * VisaPanda payment tool: pure calculation module (no DOM, no globals except the export).
 * Spec: the project build plan, section D (worked examples T1 to T5 are tested outside the published site).
 * All money is computed in integer cents and rounded only for display.
 * UI binding lives in deal-tool-ui.js.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) { module.exports = api; }
  else { root.VPDeal = api; }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var NBSP = ' ';

  var CONST = {
    P: 39898,            // EUR, full price (plan 10.1); never recomputed from RUB
    EARLY: 0.25,
    REGULAR: 0.10,
    MONTHS: 36,
    NOTICE_AFTER: 24
  };
  var P_CENTS = CONST.P * 100;
  var EARLY_PCT = 25;    // percent, integer maths
  var REGULAR_PCT = 10;

  // key, label, min, max, step, page step, default
  var INPUTS = {
    s: { label: 'Доля в рассрочку, %', min: 20, max: 100, step: 5, page: 5, def: 50, unit: 'процентов' },
    n: { label: 'Число ежемесячных платежей', min: 1, max: 12, step: 1, page: 5, def: 6, unit: 'платежей' },
    d: { label: 'Сделок в месяц', min: 1, max: 30, step: 1, page: 5, def: 6, unit: 'сделок' },
    v: { label: 'Средняя выручка со сделки, €', min: 200, max: 10000, step: 1, page: 100, def: 1500, unit: 'евро' },
    L: { label: 'Месяцев до первых сделок', min: 0, max: 6, step: 1, page: 5, def: 3, unit: 'месяцев' }
  };

  var PRESETS = {
    light:    { name: 'Лёгкий старт', s: 30, n: 6, commissionPart: 70 },
    balanced: { name: 'Сбалансированный (рекомендуем)', s: 50, n: 6, commissionPart: 50 },
    fast:     { name: 'Быстрое снижение', s: 80, n: 4, commissionPart: 20 }
  };

  var URL_KEYS = { s: 's', n: 'n', d: 'd', v: 'v', L: 'l' };

  function clamp(key, value) {
    var spec = INPUTS[key];
    var x = Number(value);
    if (!isFinite(x)) { return spec.def; }
    x = Math.round(x);
    if (x < spec.min) { x = spec.min; }
    if (x > spec.max) { x = spec.max; }
    if (key === 's') { x = Math.round(x / 5) * 5; if (x < spec.min) { x = spec.min; } if (x > spec.max) { x = spec.max; } }
    return x;
  }

  function defaults() {
    return { s: INPUTS.s.def, n: INPUTS.n.def, d: INPUTS.d.def, v: INPUTS.v.def, L: INPUTS.L.def };
  }

  function normalize(state) {
    var out = {};
    var src = state || {};
    Object.keys(INPUTS).forEach(function (k) {
      out[k] = (src[k] === undefined || src[k] === null || src[k] === '') ? INPUTS[k].def : clamp(k, src[k]);
    });
    return out;
  }

  function applyPreset(state, name) {
    var p = PRESETS[name];
    var out = normalize(state);
    if (p) { out.s = p.s; out.n = p.n; }
    return out;
  }

  function presetOf(state) {
    var st = normalize(state);
    var found = null;
    Object.keys(PRESETS).forEach(function (k) {
      if (PRESETS[k].s === st.s && PRESETS[k].n === st.n) { found = k; }
    });
    return found;
  }

  /** Russian plural form: ruPlural(4, 'платёж', 'платежа', 'платежей') -> 'платежа'. */
  function ruPlural(n, one, few, many) {
    var a = Math.abs(Math.round(n));
    var m10 = a % 10, m100 = a % 100;
    if (m10 === 1 && m100 !== 11) { return one; }
    if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) { return few; }
    return many;
  }
  var FORMS = {
    n: ['платёж', 'платежа', 'платежей'],
    d: ['сделка', 'сделки', 'сделок'],
    L: ['месяц', 'месяца', 'месяцев'],
    s: ['процент', 'процента', 'процентов']
  };
  /** "4 платежа", "21 сделка", "12 месяцев". */
  function count(key, n) { var f = FORMS[key]; return n + ' ' + ruPlural(n, f[0], f[1], f[2]); }

  function roundDiv(a, b) { return Math.round(a / b); }

  /** Main calculation. Returns cents and euro values. */
  function calc(input) {
    var st = normalize(input);
    var s = st.s, n = st.n, d = st.d, v = st.v, L = st.L;

    var Ic = roundDiv(P_CENTS * s, 100 * n);              // instalment, cents
    var Cc = roundDiv(P_CENTS * (100 - s), 100);          // compensated part, cents
    var Ec = d * v * EARLY_PCT;                            // d*v*100*0.25 cents
    var Rc = d * v * REGULAR_PCT;                          // d*v*100*0.10 cents
    var K = Cc === 0 ? 0 : Math.ceil(Cc / Ec);
    var M = L + K;

    var months = [];
    var rest = Cc;
    var t12 = 0, t24 = 0, t36 = 0;
    for (var m = 1; m <= CONST.MONTHS; m++) {
      var inst = m <= n ? Ic : 0;
      var early = 0, regular = 0, comm = 0;
      if (m <= L) {
        comm = 0;
      } else if (rest > 0) {
        var paid = Math.min(Ec, rest);
        rest -= paid;
        comm = Math.max(paid, Rc);
        early = paid;
        regular = comm - paid;
      } else {
        comm = Rc;
        regular = Rc;
      }
      var tot = inst + comm;
      months.push({ m: m, instalment: inst, early: early, regular: regular, commission: comm, total: tot });
      if (m <= 12) { t12 += tot; }
      if (m <= 24) { t24 += tot; }
      t36 += tot;
    }

    var res = {
      input: st,
      P: CONST.P,
      I_c: Ic, C_c: Cc, E_c: Ec, R_c: Rc,
      I: Ic / 100, C: Cc / 100, E: Ec / 100, R: Rc / 100,
      K: K, M: M,
      dropAfter: M,                       // hairline sits after this month
      dropFrom: M + 1,                    // "Ставка снижается с месяца"
      T12_c: t12, T24_c: t24, T36_c: t36,
      T12: t12 / 100, T24: t24 / 100, T36: t36 / 100,
      notice: M > CONST.NOTICE_AFTER,
      beyondChart: M > CONST.MONTHS,
      months: months,
      preset: presetOf(st)
    };
    res.mrz = mrz(res);
    res.summary = summary(res);
    return res;
  }

  // ----- number formatting (deterministic, no Intl dependency) -----
  function groupDigits(intStr) {
    var out = '';
    for (var i = 0; i < intStr.length; i++) {
      if (i > 0 && (intStr.length - i) % 3 === 0) { out += NBSP; }
      out += intStr.charAt(i);
    }
    return out;
  }
  /** Whole euros from cents: "19 949". */
  function num(cents) {
    var eur = Math.round(cents / 100);
    var neg = eur < 0;
    return (neg ? '-' : '') + groupDigits(String(Math.abs(eur)));
  }
  function eur(cents) { return num(cents) + NBSP + '€'; }
  function pct(x) { return x + '%'; }
  /** Two-decimal form for tests and tooltips: "3324,83". */
  function exact(cents) {
    var neg = cents < 0; var a = Math.abs(cents);
    var whole = Math.floor(a / 100); var fr = String(a % 100); if (fr.length < 2) { fr = '0' + fr; }
    return (neg ? '-' : '') + whole + ',' + fr;
  }

  // ----- MRZ -----
  function pad(x, len) { var s = String(x); while (s.length < len) { s = '0' + s; } return s; }
  function checkDigit(str) {
    var weights = [7, 3, 1];
    var sum = 0;
    for (var i = 0; i < str.length; i++) {
      var ch = str.charAt(i);
      var val;
      if (ch >= '0' && ch <= '9') { val = ch.charCodeAt(0) - 48; }
      else if (ch >= 'A' && ch <= 'Z') { val = ch.charCodeAt(0) - 55; }
      else { val = 0; }
      sum += val * weights[i % 3];
    }
    return sum % 10;
  }
  var MRZ_LINE_1 = 'VE<EUR<<KNRVISA<SCOPG<<CONVENIUM<<<<<<<<<<<<';
  function mrz(r) {
    var i = r.input;
    var body = 'S' + pad(i.s, 3) + 'N' + pad(i.n, 2) + 'D' + pad(i.d, 2) + 'V' + pad(i.v, 5) +
      'L' + pad(i.L, 1) + 'C' + pad(r.K, 3) + 'M' + pad(r.M, 3);
    while (body.length < 43) { body += '<'; }
    return [MRZ_LINE_1, body + checkDigit(body)];
  }

  // ----- texts -----
  function summary(r) {
    var i = r.input;
    return 'Расчёт: доля в рассрочку ' + i.s + '%, ' + count('n', i.n) + ', ' + count('d', i.d) + ' в месяц по ' +
      num(i.v * 100) + ' €, старт через ' + i.L + ' мес., покрытие за ' + r.K + ' мес., ставка снижается с месяца ' + r.dropFrom + '.';
  }
  /** "месяцы 4–12": the months in which the 25% rate runs (after L months without deals, K months of covering). */
  function termRange(r) {
    if (r.K === 0) { return ''; }
    // non-breaking: the range never splits across lines
    return 'месяцы' + NBSP + (r.input.L + 1) + '\u2060–\u2060' + r.M;
  }
  function outputs(r) {
    var i = r.input;
    return {
      I: 'Платёж по рассрочке: ' + eur(r.I_c) + ' в месяц, ' + count('n', i.n),
      C: 'Покрывается комиссией: ' + eur(r.C_c),
      K: 'Месяцев до покрытия: ' + r.K + (r.K === 0 ? '' : ' (' + termRange(r) + ')'),
      M: r.K === 0 ? 'Ранней ставки нет: сразу 10%' : 'Ставка снижается с месяца ' + r.dropFrom,
      E: 'Комиссия до снижения (25%): ' + eur(r.E_c) + ' в месяц',
      R: 'Комиссия после снижения (10%): ' + eur(r.R_c) + ' в месяц',
      T12: 'Всего выплачено к 12-му месяцу: ' + eur(r.T12_c),
      T24: 'к 24-му месяцу: ' + eur(r.T24_c),
      notice: r.notice ? 'Покрытие дольше 24 месяцев. По условиям защиты остаток после 24-го месяца обсуждается заново и не становится долгом автоматически.' : '',
      beyond: r.beyondChart ? 'Покрытие за пределами графика: месяц ' + r.M : '',
      sticker: {
        no: '№ ' + i.s + '' + i.n + '' + i.d,
        entries: String(i.n),
        term: r.K === 0 ? '0 мес. (сразу 10%)' : r.K + ' мес. (' + termRange(r) + ')',
        validFrom: r.K === 0 ? 'сразу' : 'месяц ' + r.dropFrom,
        instalment: num(r.I_c) + ' € × ' + i.n,
        commission: '25% → 10%'
      },
      valuetext: {
        s: count('s', i.s), n: count('n', i.n), d: count('d', i.d), v: num(i.v * 100) + ' евро', L: count('L', i.L)
      }
    };
  }
  function valuetext(key, value) {
    if (key === 'v') { return num(value * 100) + ' ' + INPUTS[key].unit; }
    return count(key, value);
  }

  // ----- URL state -----
  function toQuery(state) {
    var st = normalize(state);
    return 's=' + st.s + '&n=' + st.n + '&d=' + st.d + '&v=' + st.v + '&l=' + st.L;
  }
  function fromQuery(search) {
    var q = String(search || '').replace(/^\?/, '');
    var out = {};
    q.split('&').forEach(function (pair) {
      if (!pair) { return; }
      var kv = pair.split('=');
      var k = decodeURIComponent(kv[0] || '');
      var v = kv[1] === undefined ? '' : decodeURIComponent(kv[1]);
      Object.keys(URL_KEYS).forEach(function (key) {
        if (URL_KEYS[key] === k && /^-?\d+(\.\d+)?$/.test(v)) { out[key] = v; }
      });
    });
    return normalize(out);
  }

  // ----- chart and table (pure string builders; no DOM) -----
  function niceMax(cents) {
    var eurv = Math.max(1, cents / 100);
    var pow = Math.pow(10, Math.floor(Math.log(eurv) / Math.LN10));
    var f = eurv / pow;
    var nice = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
    return Math.round(nice * pow * 100);
  }
  function f1(x) { return Math.round(x * 10) / 10; }
  /** SVG string. opts.width, opts.height in px (user units equal CSS px). */
  // Presentation fallbacks (tokens: ink-soft, seal-red, ink-blue): bars stay visible even if the stylesheet is late or absent.
  var SEG_FILL = { inst: '#4A4239', early: '#C93119', reg: '#1F4FD8' };
  function chartSvg(r, opts) {
    opts = opts || {};
    var W = Math.max(280, Math.round(opts.width || 720));
    var H = Math.round(opts.height || (W < 520 ? 240 : 280));
    var ml = W < 420 ? 50 : 58, mr = 8, mt = 30, mb = 26;
    var pw = W - ml - mr, ph = H - mt - mb;
    var pitch = pw / CONST.MONTHS;
    var bw = Math.max(3, pitch * 0.74);
    var maxTot = 0;
    r.months.forEach(function (x) { if (x.total > maxTot) { maxTot = x.total; } });
    var top = niceMax(maxTot);
    var y = function (c) { return f1(mt + ph - (c / top) * ph); };
    var out = [];
    out.push('<svg class="o-chart__svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="График выплат по месяцам, 36 месяцев. ' + r.summary.replace(/"/g, '') + '">');
    // grid
    [0, 0.5, 1].forEach(function (g) {
      var yy = y(top * g);
      out.push('<line class="o-chart__grid" x1="' + ml + '" x2="' + (W - mr) + '" y1="' + yy + '" y2="' + yy + '"/>');
      out.push('<text class="o-chart__tick" x="' + (ml - 6) + '" y="' + (yy + 4) + '" text-anchor="end">' + num(top * g) + '</text>');
    });
    r.months.forEach(function (x, idx) {
      var bx = f1(ml + idx * pitch + (pitch - bw) / 2);
      var base = 0;
      var segs = [['inst', x.instalment], ['early', x.early], ['reg', x.regular]];
      var parts = [];
      segs.forEach(function (sg) {
        if (sg[1] <= 0) { return; }
        var y1 = y(base + sg[1]);
        var h = f1(y(base) - y1);
        parts.push('<rect class="o-col o-col--' + sg[0] + '" fill="' + SEG_FILL[sg[0]] + '" x="' + bx + '" y="' + y1 + '" width="' + f1(bw) + '" height="' + Math.max(0.5, h) + '"/>');
        base += sg[1];
      });
      out.push('<g data-m="' + x.m + '">' + parts.join('') + '</g>');
      if (x.m % 6 === 0) {
        out.push('<text class="o-chart__tick" x="' + f1(ml + idx * pitch + pitch / 2) + '" y="' + (H - 8) + '" text-anchor="middle">' + x.m + '</text>');
      }
    });
    out.push('<text class="o-chart__tick o-chart__unit" x="' + ml + '" y="' + (H - 8) + '" text-anchor="end">мес.</text>');
    if (!r.beyondChart) {
      var dx = f1(ml + r.dropAfter * pitch);
      out.push('<line class="o-chart__drop" x1="' + dx + '" x2="' + dx + '" y1="' + (mt - 6) + '" y2="' + (mt + ph) + '"/>');
      var right = dx > W - 150;
      out.push('<text class="o-chart__droplabel" x="' + (right ? dx - 4 : dx + 4) + '" y="' + (mt - 12) + '" text-anchor="' + (right ? 'end' : 'start') + '">СНИЖЕНИЕ СТАВКИ</text>');
    }
    out.push('</svg>');
    return out.join('');
  }
  function tableRows(r) {
    return r.months.map(function (x) {
      return '<tr><th scope="row">' + x.m + '</th><td>' + num(x.instalment) + '</td><td>' + num(x.commission) + '</td><td>' + num(x.total) + '</td></tr>';
    }).join('');
  }

  return {
    chartSvg: chartSvg, tableRows: tableRows,
    CONST: CONST, INPUTS: INPUTS, PRESETS: PRESETS, MRZ_LINE_1: MRZ_LINE_1,
    defaults: defaults, normalize: normalize, clamp: clamp, applyPreset: applyPreset, presetOf: presetOf,
    ruPlural: ruPlural, count: count, calc: calc, outputs: outputs, summary: summary, valuetext: valuetext,
    num: num, eur: eur, pct: pct, exact: exact, checkDigit: checkDigit,
    toQuery: toQuery, fromQuery: fromQuery
  };
});
