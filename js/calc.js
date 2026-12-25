/* Bolso: cálculos (saldos, estatísticas, recorrentes, orçamentos, dívidas, extras) */
(function (g) {
  'use strict';
  const B = g.B;
  const U = B.U;
  const S = B.S;
  const C = (B.C = {});

  /* ---------- acesso simples ---------- */
  C.activeCards = () => S.core.cards.filter((c) => !c.archived);
  /* dinheiro físico (notas e moedas guardadas fora das contas) */
  C.cashItems = () => (S.core.cash || []).slice();
  C.cashTotal = () => C.cashItems().reduce((a, x) => a + (x.amount || 0), 0);
  C.backupDue = () => {
    if (S.core.demo || S.status.mode === 'cloud') return false;
    const has = S.core.cards.length > 0 || S.core.cash.length > 0 || Object.keys(S.tx).length > 0;
    if (!has) return false;
    const p = S.core.prefs || {};
    const today = U.today();
    if (p.backupSnooze && p.backupSnooze > today) return false;
    if (!p.lastBackup) return true;
    return U.diffDays(p.lastBackup, today) >= 14;
  };
  C.card = (id) => S.core.cards.find((c) => c.id === id) || null;
  C.cat = (id, type) => {
    const c = S.core.cats.find((x) => x.id === id);
    if (c) return c;
    if (B.SPECIAL[id]) return Object.assign({ id: id }, B.SPECIAL[id]);
    return { id: id || '', name: type === 'inc' ? 'Receita' : 'Sem categoria', emoji: '❔', color: '#7a8791' };
  };
  C.catsOf = (type) => S.core.cats.filter((c) => c.type === type);
  C.goal = (id) => S.core.goals.find((x) => x.id === id) || null;

  let allCache = { ver: -1, list: [] };
  C.all = () => {
    if (allCache.ver !== S.ver) {
      const a = [];
      for (const mk in S.tx) for (const t of S.tx[mk]) a.push(t);
      a.sort((x, y) => (x.date < y.date ? 1 : x.date > y.date ? -1 : (y.created || 0) - (x.created || 0)));
      allCache = { ver: S.ver, list: a };
    }
    return allCache.list;
  };

  /* efeito de um movimento no saldo de um cartão */
  C.delta = (t, cardId) => {
    switch (t.type) {
      case 'exp':
        return t.cardId === cardId ? -t.amount : 0;
      case 'inc':
        return t.cardId === cardId ? t.amount : 0;
      case 'tr':
        return (t.cardId === cardId ? -t.amount : 0) + (t.toCardId === cardId ? t.amount : 0);
      case 'goal':
        return t.cardId === cardId ? -t.amount : 0;
      case 'adj':
        return t.cardId === cardId ? t.amount : 0;
      default:
        return 0;
    }
  };

  /* saldo de cada cartão até uma data (inclusive) */
  C.balances = (asOf) => {
    asOf = asOf || U.today();
    const out = {};
    S.core.cards.forEach((c) => (out[c.id] = c.opening || 0));
    for (const t of C.all()) {
      if (t.date > asOf) continue;
      if (t.type === 'tr') {
        if (t.cardId in out) out[t.cardId] -= t.amount;
        if (t.toCardId in out) out[t.toCardId] += t.amount;
      } else if (t.cardId in out) {
        out[t.cardId] += C.delta(t, t.cardId);
      }
    }
    return out;
  };
  C.cardBalance = (id, asOf) => C.balances(asOf)[id] || 0;
  C.totalBalance = (asOf) => {
    const b = C.balances(asOf);
    return C.activeCards().reduce((a, c) => a + (b[c.id] || 0), 0);
  };

  /* saldo diário (total ou de um cartão) nos últimos `days` dias */
  C.balanceSeries = (cardId, days) => {
    const today = U.today();
    const start = U.addDays(today, -(days - 1));
    const ids = cardId ? [cardId] : C.activeCards().map((c) => c.id);
    const set = new Set(ids);
    const before = C.balances(U.addDays(start, -1));
    let bal = ids.reduce((a, id) => a + (before[id] || 0), 0);
    const perDay = {};
    for (const t of C.all()) {
      if (t.date < start || t.date > today) continue;
      let d = 0;
      set.forEach((id) => {
        d += C.delta(t, id);
      });
      if (d) perDay[t.date] = (perDay[t.date] || 0) + d;
    }
    const out = [];
    for (let i = 0; i < days; i++) {
      const date = U.addDays(start, i);
      bal += perDay[date] || 0;
      out.push({ date: date, bal: bal });
    }
    return out;
  };

  /* ---------- estatísticas mensais (só despesas e receitas) ---------- */
  const statCache = new Map();
  C.monthStats = (mk) => {
    const key = S.ver + '|' + mk;
    if (statCache.has(key)) return statCache.get(key);
    if (statCache.size > 60) statCache.clear();
    const st = { inc: 0, exp: 0, net: 0, byCat: {}, byCatInc: {}, byDay: {}, count: 0, biggest: null, expCount: 0 };
    (S.tx[mk] || []).forEach((t) => {
      if (t.type === 'exp') {
        st.exp += t.amount;
        st.expCount++;
        st.byCat[t.catId] = (st.byCat[t.catId] || 0) + t.amount;
        st.byDay[t.date] = (st.byDay[t.date] || 0) + t.amount;
        if (!st.biggest || t.amount > st.biggest.amount) st.biggest = t;
      } else if (t.type === 'inc') {
        st.inc += t.amount;
        st.byCatInc[t.catId] = (st.byCatInc[t.catId] || 0) + t.amount;
      } else return;
      st.count++;
    });
    st.net = st.inc - st.exp;
    statCache.set(key, st);
    return st;
  };

  C.series = (mk, n) => {
    const out = [];
    for (let i = n - 1; i >= 0; i--) {
      const m = U.addMonths(mk, -i);
      const s = C.monthStats(m);
      out.push({ mk: m, inc: s.inc, exp: s.exp });
    }
    return out;
  };

  C.catBreakdown = (mk) => {
    const st = C.monthStats(mk);
    const rows = Object.keys(st.byCat)
      .map((id) => {
        const c = C.cat(id, 'exp');
        return { id: id, name: c.name, emoji: c.emoji, color: c.color, value: st.byCat[id] };
      })
      .sort((a, b) => b.value - a.value);
    rows.forEach((r) => (r.pct = st.exp ? r.value / st.exp : 0));
    return rows;
  };

  /* ---------- orçamentos ---------- */
  C.budgetRows = (mk) => {
    const st = C.monthStats(mk);
    const rows = [];
    C.catsOf('exp').forEach((c) => {
      const b = S.core.budgets.byCat[c.id];
      if (b > 0) rows.push({ cat: c, budget: b, spent: st.byCat[c.id] || 0, pct: (st.byCat[c.id] || 0) / b });
    });
    return rows.sort((a, b) => b.pct - a.pct);
  };
  C.budgetState = (pct) => (pct > 1 ? 'over' : pct >= 0.8 ? 'warn' : 'ok');

  C.allowance = (mk) => {
    const total = S.core.budgets.total;
    const today = U.today();
    if (!(total > 0) || U.mk(today) !== mk) return null;
    const st = C.monthStats(mk);
    const dayIdx = +today.slice(8);
    const daysLeft = U.dim(mk) - dayIdx + 1;
    const remaining = total - st.exp;
    return { remaining: remaining, perDay: Math.max(0, Math.floor(remaining / daysLeft)), daysLeft: daysLeft, over: remaining < 0 };
  };

  C.projection = (mk) => {
    const today = U.today();
    if (U.mk(today) !== mk) return null;
    const dayIdx = +today.slice(8);
    if (dayIdx < 3) return null;
    const st = C.monthStats(mk);
    let spent = 0;
    for (const d in st.byDay) if (d <= today) spent += st.byDay[d];
    if (!spent) return null;
    const total = Math.round((spent / dayIdx) * U.dim(mk));
    return { total: total, budget: S.core.budgets.total || null };
  };

  /* ---------- recorrentes ---------- */
  C.FREQ = { monthly: 'Todos os meses', weekly: 'Todas as semanas', biweekly: 'De 15 em 15 dias', yearly: 'Todos os anos' };

  C.occurrences = (rec, from, to) => {
    const out = [];
    if (!rec.start || from > to) return out;
    const lo = from > rec.start ? from : rec.start;
    const hi = rec.end && rec.end < to ? rec.end : to;
    if (lo > hi) return out;
    const dd = +rec.start.slice(8, 10);
    if (rec.freq === 'monthly') {
      let mk = U.mk(lo);
      while (mk <= U.mk(hi) && out.length < 600) {
        const day = Math.min(dd, U.dim(mk));
        const d = mk + '-' + U.pad(day);
        if (d >= lo && d <= hi) out.push(d);
        mk = U.addMonths(mk, 1);
      }
    } else if (rec.freq === 'weekly' || rec.freq === 'biweekly') {
      const step = rec.freq === 'weekly' ? 7 : 14;
      const skip = Math.max(0, Math.ceil(U.diffDays(rec.start, lo) / step));
      for (let d = U.addDays(rec.start, skip * step); d <= hi && out.length < 600; d = U.addDays(d, step)) out.push(d);
    } else if (rec.freq === 'yearly') {
      const mm = rec.start.slice(5, 7);
      for (let y = +lo.slice(0, 4); y <= +hi.slice(0, 4) && out.length < 100; y++) {
        const mk = y + '-' + mm;
        const d = mk + '-' + U.pad(Math.min(dd, U.dim(mk)));
        if (d >= lo && d <= hi) out.push(d);
      }
    }
    return out;
  };

  C.nextOccurrence = (rec) => {
    const today = U.today();
    const from = U.addDays(today, 1);
    const list = C.occurrences(rec, from, U.addDays(today, 800));
    return list[0] || null;
  };

  /* ---------- dívidas ---------- */
  C.debtPaid = (d) => U.sum(d.payments || [], (p) => p.amount);
  C.debtLeft = (d) => Math.max(0, d.amount - C.debtPaid(d));
  C.debtStatus = (d) => {
    if (C.debtLeft(d) <= 0) return 'paid';
    if (d.due && d.due < U.today()) return 'overdue';
    return C.debtPaid(d) > 0 ? 'partial' : 'open';
  };
  C.debtTotals = () => {
    const t = { inLeft: 0, inCount: 0, inOverdue: 0, outLeft: 0, outCount: 0, outOverdue: 0 };
    S.core.debts.forEach((d) => {
      const left = C.debtLeft(d);
      if (left <= 0) return;
      const over = d.due && d.due < U.today();
      if (d.dir === 'out') {
        t.outLeft += left;
        t.outCount++;
        if (over) t.outOverdue += left;
      } else {
        t.inLeft += left;
        t.inCount++;
        if (over) t.inOverdue += left;
      }
    });
    return t;
  };

  /* ---------- saldo previsto ---------- */
  C.forecast = (days) => {
    const today = U.today();
    const end = U.addDays(today, days);
    const items = [];
    S.core.recurring.forEach((r) => {
      if (r.active === false) return;
      C.occurrences(r, U.addDays(today, 1), end).forEach((d) => {
        items.push({ date: d, title: r.title, amount: r.type === 'inc' ? r.amount : -r.amount, kind: 'rec', catId: r.catId, type: r.type });
      });
    });
    for (const t of C.all()) {
      if (t.date > today && t.date <= end && (t.type === 'exp' || t.type === 'inc')) {
        items.push({ date: t.date, title: t.note || C.cat(t.catId, t.type).name, amount: t.type === 'inc' ? t.amount : -t.amount, kind: 'tx', catId: t.catId, type: t.type });
      }
    }
    S.core.debts.forEach((d) => {
      const left = C.debtLeft(d);
      if (left > 0 && d.due && d.due > today && d.due <= end) {
        items.push({ date: d.due, title: (d.dir === 'out' ? 'Pagar a ' : 'Receber de ') + d.who, amount: d.dir === 'out' ? -left : left, kind: 'debt', type: d.dir === 'out' ? 'exp' : 'inc' });
      }
    });
    items.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    const start = C.totalBalance(today);
    const net = items.reduce((a, i) => a + i.amount, 0);
    return { start: start, end: start + net, net: net, items: items, endDate: end };
  };

  /* ---------- metas ---------- */
  C.goalSaved = (goal) => {
    let s = goal.initial || 0;
    for (const t of C.all()) if (t.type === 'goal' && t.goalId === goal.id) s += t.amount;
    return s;
  };
  C.goalPlan = (goal) => {
    const saved = C.goalSaved(goal);
    const remaining = Math.max(0, goal.target - saved);
    const out = { saved: saved, remaining: remaining, pct: goal.target > 0 ? U.clamp(saved / goal.target, 0, 1) : 0, done: saved >= goal.target, perMonth: null, monthsLeft: null };
    if (goal.deadline && !out.done) {
      const days = U.diffDays(U.today(), goal.deadline);
      if (days > 0) {
        out.monthsLeft = Math.max(1, Math.round(days / 30.4));
        out.perMonth = Math.ceil(remaining / out.monthsLeft);
      } else out.late = true;
    }
    return out;
  };
  C.roundupTotal = () => {
    let s = 0;
    for (const t of C.all()) if (t.type === 'goal' && t.parent) s += t.amount;
    return s;
  };
  C.roundupAmount = (cents) => {
    const up = Math.ceil(cents / 100) * 100 - cents;
    return up > 0 ? up : 0;
  };

  /* ---------- extras divertidos ---------- */
  C.firstDate = () => {
    const all = C.all();
    return all.length ? all[all.length - 1].date : null;
  };

  /* dias seguidos sem despesas "supérfluas" (categorias marcadas) */
  C.streak = () => {
    const first = C.firstDate();
    if (!first) return { cur: 0, best: 0, has: false };
    const fun = new Set(S.core.cats.filter((c) => c.fun).map((c) => c.id));
    const days = new Set();
    for (const t of C.all()) if (t.type === 'exp' && fun.has(t.catId)) days.add(t.date);
    const today = U.today();
    let cur = 0;
    for (let d = today; d >= first; d = U.addDays(d, -1)) {
      if (days.has(d)) break;
      cur++;
    }
    let best = 0;
    let run = 0;
    for (let d = first; d <= today; d = U.addDays(d, 1)) {
      if (days.has(d)) run = 0;
      else {
        run++;
        if (run > best) best = run;
      }
    }
    return { cur: cur, best: best, has: true, funNames: S.core.cats.filter((c) => c.fun).map((c) => c.name) };
  };

  C.quickChips = () => {
    const since = U.addDays(U.today(), -90);
    const map = new Map();
    for (const t of C.all()) {
      if (t.type !== 'exp' || t.date < since || t.recId || t.debtId) continue;
      const k =[t.catId, t.cardId, t.note || '', t.amount].join('|');
      const e = map.get(k) || { n: 0, t: t };
      e.n++;
      map.set(k, e);
    }
    return Array.from(map.values())
      .filter((e) => e.n >= 2 && C.card(e.t.cardId))
      .sort((a, b) => b.n - a.n)
      .slice(0, 4)
      .map((e) => e.t);
  };

  C.insights = (mk) => {
    const out = [];
    const st = C.monthStats(mk);
    const prev = C.monthStats(U.addMonths(mk, -1));
    const rows = C.catBreakdown(mk);
    if (rows.length) {
      const top = rows[0];
      const pr = prev.byCat[top.id] || 0;
      let extra = '';
      if (pr > 0) {
        const d = Math.round(((top.value - pr) / pr) * 100);
        extra = d === 0 ? ' Igual a ' + U.monthName(U.addMonths(mk, -1)).toLowerCase() + '.' : ' ' + (d > 0 ? '+' : '−') + Math.abs(d) + '% face a ' + U.monthName(U.addMonths(mk, -1)).toLowerCase() + '.';
      }
      out.push({ icon: top.emoji, title: top.name + ' lidera', text: U.pct(top.pct) + ' do que gastaste, ' + U.moneyWhole(top.value) + '.' + extra });
    }
    if (st.biggest) {
      const b = st.biggest;
      out.push({ icon: '💥', title: 'Maior despesa', text: U.money(b.amount) + ' em ' + (b.note || C.cat(b.catId, 'exp').name) + ', ' + U.dateShort(b.date) + '.' });
    }
    if (st.inc > 0 && st.exp > 0) {
      const rate = (st.inc - st.exp) / st.inc;
      out.push({
        icon: rate >= 0 ? '🐷' : '🔻',
        title: rate >= 0 ? 'Taxa de poupança' : 'A gastar acima das receitas',
        text: rate >= 0 ? 'Estás a guardar ' + U.pct(rate) + ' do que entrou este mês.' : 'Gastaste ' + U.moneyWhole(st.exp - st.inc) + ' a mais do que recebeste.',
      });
    }
    /* dia da semana mais caro, nos últimos 90 dias */
    const first = C.firstDate();
    const today = U.today();
    if (first && U.diffDays(first, today) >= 28) {
      const start = U.addDays(today, -89) > first ? U.addDays(today, -89) : first;
      const tot = [0, 0, 0, 0, 0, 0, 0];
      const cnt = [0, 0, 0, 0, 0, 0, 0];
      let n = 0;
      for (let d = start; d <= today; d = U.addDays(d, 1)) cnt[U.parseDate(d).getDay()]++;
      for (const t of C.all()) {
        if (t.type !== 'exp' || t.date < start || t.date > today) continue;
        tot[U.parseDate(t.date).getDay()] += t.amount;
        n++;
      }
      if (n >= 20) {
        let bi = 0;
        let bv = -1;
        for (let i = 0; i < 7; i++) {
          const v = cnt[i] ? tot[i] / cnt[i] : 0;
          if (v > bv) {
            bv = v;
            bi = i;
          }
        }
        out.push({ icon: '📅', title: 'Dia mais caro', text: 'Ao(à) ' + U.weekdayName(bi) + ' gastas em média ' + U.money(Math.round(bv)) + '.' });
      }
    }
    const ru = C.roundupTotal();
    if (ru > 0) out.push({ icon: '🪙', title: 'Cofrinho', text: 'Os arredondamentos já juntaram ' + U.money(ru) + '.' });
    return out.slice(0, 5);
  };

  C.badges = () => {
    const all = C.all();
    const today = U.today();
    const curMk = U.mk(today);
    const st = C.streak();
    const months = Object.keys(S.tx).filter((m) => m < curMk);
    const budget = S.core.budgets.total;
    const rate20 = months.some((m) => {
      const s = C.monthStats(m);
      return s.inc > 0 && (s.inc - s.exp) / s.inc >= 0.2;
    });
    const inBudget = budget > 0 && months.some((m) => {
      const s = C.monthStats(m);
      return s.exp > 0 && s.exp <= budget;
    });
    const goalMoney = all.some((t) => t.type === 'goal' && t.amount > 0) || S.core.goals.some((x) => (x.initial || 0) > 0);
    const goalDone = S.core.goals.some((x) => C.goalSaved(x) >= x.target && x.target > 0);
    return [
      { id: 'start', emoji: '🌱', name: 'Primeiro passo', desc: 'Um cartão e um movimento registados', earned: C.activeCards().length > 0 && all.length > 0 },
      { id: 'streak7', emoji: '🔥', name: 'Semana focada', desc: '7 dias seguidos sem gastos supérfluos', earned: st.best >= 7 },
      { id: 'streak30', emoji: '🧘', name: 'Mês zen', desc: '30 dias seguidos sem gastos supérfluos', earned: st.best >= 30 },
      { id: 'budget', emoji: '🧮', name: 'Orçamento cumprido', desc: 'Um mês fechado dentro do orçamento total', earned: inBudget },
      { id: 'saver', emoji: '💚', name: 'Poupador', desc: 'Um mês fechado a guardar 20% das receitas', earned: rate20 },
      { id: 'piggy', emoji: '🐷', name: 'Cofrinho', desc: 'Dinheiro guardado numa meta', earned: goalMoney },
      { id: 'goal', emoji: '🏁', name: 'Meta cumprida', desc: 'Uma meta de poupança completa', earned: goalDone },
      { id: 'auto', emoji: '🔁', name: 'Piloto automático', desc: '3 lançamentos recorrentes ativos', earned: S.core.recurring.filter((r) => r.active !== false).length >= 3 },
    ];
  };
})(window);
