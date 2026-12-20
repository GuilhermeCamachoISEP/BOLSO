/* Bolso: utilitários (datas, dinheiro em cêntimos, DOM) */
(function (g) {
  'use strict';
  const B = (g.B = g.B || {});
  const U = (B.U = {});

  const pad = (n) => String(n).padStart(2, '0');
  const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
  U.pad = pad;
  U.cap = cap;

  /* ---------- datas (sempre texto AAAA-MM-DD, hora local) ---------- */
  U.ymd = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  U.today = () => U.ymd(new Date());
  U.parseDate = (s) => {
    const p = String(s).split('-').map(Number);
    return new Date(p[0], p[1] - 1, p[2]);
  };
  U.validDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '') && !isNaN(U.parseDate(s).getTime());
  U.addDays = (s, n) => {
    const d = U.parseDate(s);
    d.setDate(d.getDate() + n);
    return U.ymd(d);
  };
  U.diffDays = (a, b) => Math.round((U.parseDate(b) - U.parseDate(a)) / 86400000);
  U.mk = (s) => s.slice(0, 7);
  U.addMonths = (mk, n) => {
    const y = +mk.slice(0, 4);
    const m = +mk.slice(5, 7);
    const d = new Date(y, m - 1 + n, 1);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1);
  };
  U.dim = (mk) => new Date(+mk.slice(0, 4), +mk.slice(5, 7), 0).getDate();
  U.monthName = (mk) => cap(new Intl.DateTimeFormat('pt-PT', { month: 'long' }).format(U.parseDate(mk + '-01')));
  U.monthLabel = (mk) => U.monthName(mk) + ' ' + mk.slice(0, 4);
  U.monthShort = (mk) =>
    cap(new Intl.DateTimeFormat('pt-PT', { month: 'short' }).format(U.parseDate(mk + '-01')).replace('.', ''));
  U.dayLabel = (s) => {
    const t = U.today();
    if (s === t) return 'Hoje';
    if (s === U.addDays(t, -1)) return 'Ontem';
    if (s === U.addDays(t, 1)) return 'Amanhã';
    return cap(
      new Intl.DateTimeFormat('pt-PT', { weekday: 'short', day: 'numeric', month: 'short' })
        .format(U.parseDate(s))
        .replace(/\./g, '')
    );
  };
  U.dateShort = (s) =>
    new Intl.DateTimeFormat('pt-PT', { day: 'numeric', month: 'short' }).format(U.parseDate(s)).replace(/\./g, '');
  U.dateLong = (s) =>
    new Intl.DateTimeFormat('pt-PT', { day: 'numeric', month: 'long', year: 'numeric' }).format(U.parseDate(s));
  U.weekdayName = (i) => ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'][i];

  /* ---------- dinheiro (inteiros em cêntimos) ---------- */
  const nf = new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR' });
  const nfWhole = new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
  U.hide = false;
  U.eur = (c) => nf.format((c || 0) / 100);
  U.eurWhole = (c) => nfWhole.format((c || 0) / 100);
  U.money = (c) => (U.hide ? '••••' : U.eur(c));
  U.moneyWhole = (c) => (U.hide ? '••••' : U.eurWhole(c));
  U.signedMoney = (c) => (U.hide ? '••••' : (c > 0 ? '+' : c < 0 ? '−' : '') + U.eur(Math.abs(c)));
  U.plain = (c) => (c / 100).toFixed(2).replace('.', ',');
  U.pct = (x) => Math.round(x * 100) + '%';

  /* "12,50", "12.50", "1.234,56", "1 234" -> cêntimos; NaN se inválido */
  U.parseCents = (input) => {
    if (typeof input === 'number') return isFinite(input) ? Math.round(input * 100) : NaN;
    let s = String(input == null ? '' : input).replace(/[€\s\u00a0]/g, '');
    if (!s) return NaN;
    let neg = false;
    if (s[0] === '-' || s[0] === '−') {
      neg = true;
      s = s.slice(1);
    } else if (s[0] === '+') s = s.slice(1);
    if (!s || !/^[\d.,]+$/.test(s)) return NaN;
    const hasC = s.indexOf(',') >= 0;
    const hasD = s.indexOf('.') >= 0;
    if (hasC && hasD) {
      const li = Math.max(s.lastIndexOf(','), s.lastIndexOf('.'));
      s = s.slice(0, li).replace(/[.,]/g, '') + '.' + s.slice(li + 1);
    } else if (hasC) {
      const parts = s.split(',');
      s = parts.length > 2 ? parts.join('') : parts[0] + '.' + parts[1];
    } else if (hasD) {
      if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
      else if (s.split('.').length > 2) return NaN;
    }
    const n = Number(s);
    if (!isFinite(n)) return NaN;
    const c = Math.round(n * 100);
    return neg ? -c : c;
  };

  U.uid = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
  U.clone = (o) => JSON.parse(JSON.stringify(o));
  U.clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  U.sum = (arr, f) => arr.reduce((a, x) => a + (f ? f(x) : x), 0);

  /* ---------- DOM ---------- */
  U.h = function h(tag, attrs) {
    const el = document.createElement(tag);
    if (attrs) {
      for (const k in attrs) {
        const v = attrs[k];
        if (v == null || v === false) continue;
        if (k === 'class') el.className = v;
        else if (k === 'style' && typeof v === 'object') {
          for (const sk in v) {
            if (v[sk] == null) continue;
            if (sk.slice(0, 2) === '--') el.style.setProperty(sk, v[sk]);
            else el.style[sk] = v[sk];
          }
        }
        else if (k.slice(0, 2) === 'on' && typeof v === 'function') el.addEventListener(k.slice(2), v);
        else if (k === 'value' || k === 'checked' || k === 'disabled' || k === 'selected') el[k] = v;
        else if (v === true) el.setAttribute(k, '');
        else el.setAttribute(k, String(v));
      }
    }
    for (let i = 2; i < arguments.length; i++) U.append(el, arguments[i]);
    return el;
  };
  U.append = (el, kid) => {
    if (kid == null || kid === false) return;
    if (Array.isArray(kid)) kid.forEach((k) => U.append(el, k));
    else if (kid instanceof Node) el.appendChild(kid);
    else el.appendChild(document.createTextNode(String(kid)));
  };
  const SVGNS = 'http://www.w3.org/2000/svg';
  U.svg = function svg(tag, attrs) {
    const el = document.createElementNS(SVGNS, tag);
    if (attrs) for (const k in attrs) if (attrs[k] != null && attrs[k] !== false) el.setAttribute(k, String(attrs[k]));
    for (let i = 2; i < arguments.length; i++) U.append(el, arguments[i]);
    return el;
  };

  /* texto -> id/ordem estável (para categorias criadas pelo utilizador) */
  U.slug = (s) =>
    String(s || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 24);

  U.debounce = (fn, ms) => {
    let t;
    return (...a) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...a), ms);
    };
  };
})(window);
