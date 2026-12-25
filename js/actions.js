/* Bolso: ações (alterações aos dados) e dados de exemplo */
(function (g) {
  'use strict';
  const B = g.B;
  const U = B.U;
  const S = B.S;
  const St = B.Store;
  const C = B.C;
  const Act = (B.Act = {});

  const commit = () => St.commit();
  const nid = (p) => p + U.uid();
  const children = (id) => {
    const out = [];
    for (const mk in S.tx) S.tx[mk].forEach((t) => t.parent === id && out.push(t));
    return out;
  };

  /* ---------- cartões ---------- */
  Act.addCard = (d) => {
    const card = {
      id: d.id || nid('k'),
      name: d.name,
      bank: d.bank || '',
      kind: d.kind || 'debito',
      color: d.color || '#0a7f5a',
      last4: d.last4 || '',
      opening: d.balance || 0,
      limit: d.limit || 0,
    };
    S.core.cards.push(card);
    St.touchCore();
    commit();
    return card;
  };
  Act.updateCard = (id, patch) => {
    const c = C.card(id);
    if (!c) return;
    Object.assign(c, patch);
    St.touchCore();
    commit();
  };
  Act.cardHasTx = (id) => C.all().some((t) => t.cardId === id || t.toCardId === id);
  Act.deleteCard = (id) => {
    S.core.cards = S.core.cards.filter((c) => c.id !== id);
    S.core.recurring.forEach((r) => {
      if (r.cardId === id) r.active = false;
    });
    St.touchCore();
    commit();
  };
  Act.adjust = (cardId, target) => {
    const diff = target - C.cardBalance(cardId);
    if (!diff) return null;
    const t = St.addTx({ type: 'adj', amount: diff, cardId: cardId, date: U.today(), note: 'Acerto de saldo' });
    commit();
    return t;
  };

  /* ---------- movimentos ---------- */
  function syncCompanion(t, isNew) {
    const ru = S.core.prefs.roundup;
    const comp = children(t.id)[0];
    const amt = C.roundupAmount(t.amount);
    if (comp) {
      if (amt > 0) St.updateTx(comp.id, { amount: amt, cardId: t.cardId, date: t.date });
      else St.removeTx(comp.id);
    } else if (isNew && ru.on && ru.goalId && C.goal(ru.goalId) && amt > 0) {
      St.addTx({ type: 'goal', amount: amt, cardId: t.cardId, goalId: ru.goalId, date: t.date, note: 'Arredondamento', parent: t.id });
    }
  }

  Act.saveTx = (f, id) => {
    const base = { type: f.type, date: f.date, amount: f.amount, cardId: f.cardId, note: (f.note || '').trim() };
    if (f.type === 'exp' || f.type === 'inc') base.catId = f.catId;
    let t;
    if (id) {
      t = St.updateTx(id, base);
      if (!t) return null;
      if (f.type === 'tr') t.toCardId = f.toCardId;
      else delete t.toCardId;
      if (t.type === 'exp') syncCompanion(t, false);
      if (t.debtId) {
        const d = S.core.debts.find((x) => x.id === t.debtId);
        const p = d && (d.payments || []).find((x) => x.txId === t.id);
        if (p) {
          p.amount = t.amount;
          p.date = t.date;
          p.cardId = t.cardId;
          St.touchCore();
        }
      }
    } else {
      if (f.type === 'tr') base.toCardId = f.toCardId;
      t = St.addTx(base);
      if (t.type === 'exp') syncCompanion(t, true);
      if (f.repeat && f.repeat !== 'none' && (t.type === 'exp' || t.type === 'inc')) {
        const rec = {
          id: nid('r'),
          title: t.note || C.cat(t.catId, t.type).name,
          type: t.type,
          amount: t.amount,
          cardId: t.cardId,
          catId: t.catId,
          freq: f.repeat,
          start: t.date,
          end: null,
          lastRun: t.date,
          active: true,
        };
        S.core.recurring.push(rec);
        t.recId = rec.id;
        St.touchCore();
      }
    }
    commit();
    return t;
  };

  Act.deleteTx = (id) => {
    const removed = { txs: [], payments: [] };
    const t = St.removeTx(id);
    if (!t) return null;
    removed.txs.push(t);
    children(id).forEach((ch) => {
      const r = St.removeTx(ch.id);
      if (r) removed.txs.push(r);
    });
    if (t.debtId) {
      const d = S.core.debts.find((x) => x.id === t.debtId);
      if (d && d.payments) {
        const i = d.payments.findIndex((p) => p.txId === id);
        if (i >= 0) {
          removed.payments.push({ debtId: d.id, payment: d.payments.splice(i, 1)[0] });
          St.touchCore();
        }
      }
    }
    commit();
    return removed;
  };
  Act.restore = (removed) => {
    removed.txs.forEach((t) => St.addTx(t));
    removed.payments.forEach((r) => {
      const d = S.core.debts.find((x) => x.id === r.debtId);
      if (d) {
        d.payments = d.payments || [];
        d.payments.push(r.payment);
      }
    });
    St.touchCore();
    commit();
  };

  /* ---------- recorrentes ---------- */
  Act.saveRecurring = (f, id) => {
    if (id) {
      const r = S.core.recurring.find((x) => x.id === id);
      if (!r) return null;
      Object.assign(r, f);
      if (r.lastRun && r.start > r.lastRun) r.lastRun = null;
      St.touchCore();
      commit();
      return r;
    }
    const r = Object.assign({ id: nid('r'), end: null, lastRun: null, active: true }, f);
    S.core.recurring.push(r);
    St.touchCore();
    Act.runRecurring();
    commit();
    return r;
  };
  Act.deleteRecurring = (id) => {
    S.core.recurring = S.core.recurring.filter((r) => r.id !== id);
    St.touchCore();
    commit();
  };
  Act.toggleRecurring = (id) => {
    const r = S.core.recurring.find((x) => x.id === id);
    if (!r) return;
    r.active = r.active === false;
    if (r.active) r.lastRun = U.addDays(U.today(), -1); /* ao reativar, não recupera o que ficou em pausa */
    St.touchCore();
    commit();
  };

  /* lança os movimentos recorrentes que já venceram; devolve quantos criou */
  Act.runRecurring = () => {
    const today = U.today();
    let created = 0;
    let changed = false;
    S.core.recurring.forEach((r) => {
      if (r.active === false || !r.start) return;
      const from = r.lastRun ? U.addDays(r.lastRun, 1) : r.start;
      if (from <= today) {
        C.occurrences(r, from, today).forEach((d) => {
          const id = 'r' + r.id + '_' + d;
          if (St.hasTx(id)) return;
          const card = C.card(r.cardId);
          if (!card) return;
          St.addTx({ id: id, type: r.type, date: d, amount: r.amount, cardId: r.cardId, catId: r.catId, note: r.title, recId: r.id });
          created++;
        });
        if (r.lastRun !== today) {
          r.lastRun = today;
          changed = true;
        }
      }
    });
    if (changed || created) {
      St.touchCore();
      commit();
    }
    return created;
  };

  /* ---------- metas ---------- */
  Act.saveGoal = (f, id) => {
    if (id) {
      const gl = C.goal(id);
      if (!gl) return null;
      Object.assign(gl, f);
      St.touchCore();
      commit();
      return gl;
    }
    const gl = Object.assign({ id: nid('g') }, f);
    S.core.goals.push(gl);
    St.touchCore();
    commit();
    return gl;
  };
  Act.deleteGoal = (id) => {
    const rm = [];
    for (const mk in S.tx) S.tx[mk].forEach((t) => t.type === 'goal' && t.goalId === id && rm.push(t.id));
    rm.forEach((x) => St.removeTx(x));
    S.core.goals = S.core.goals.filter((x) => x.id !== id);
    if (S.core.prefs.roundup.goalId === id) S.core.prefs.roundup = { on: false, goalId: null };
    St.touchCore();
    commit();
  };
  Act.moveGoal = (goalId, signed, cardId, date, note) => {
    St.addTx({ type: 'goal', amount: signed, cardId: cardId, goalId: goalId, date: date, note: note || (signed > 0 ? 'Depósito' : 'Levantamento') });
    commit();
  };
  Act.setRoundup = (on, goalId) => {
    S.core.prefs.roundup = { on: !!on && !!goalId, goalId: goalId || null };
    St.touchCore();
    commit();
  };

  /* ---------- dívidas ---------- */
  Act.saveDebt = (f, id) => {
    if (id) {
      const d = S.core.debts.find((x) => x.id === id);
      if (!d) return null;
      Object.assign(d, f);
      St.touchCore();
      commit();
      return d;
    }
    const d = Object.assign({ id: nid('d'), payments: [] }, f);
    S.core.debts.push(d);
    St.touchCore();
    commit();
    return d;
  };
  Act.deleteDebt = (id) => {
    S.core.debts = S.core.debts.filter((d) => d.id !== id);
    St.touchCore();
    commit();
  };
  Act.receivePayment = (debtId, amount, cardId, date) => {
    const d = S.core.debts.find((x) => x.id === debtId);
    if (!d) return null;
    amount = Math.min(amount, C.debtLeft(d));
    if (amount <= 0) return null;
    const isIn = d.dir !== 'out';
    const has = (id) => S.core.cats.some((c) => c.id === id);
    const catId = isIn ? (has('reembolso') ? 'reembolso' : (C.catsOf('inc')[0] || {}).id || '') : has('outros') ? 'outros' : (C.catsOf('exp')[0] || {}).id || '';
    const t = St.addTx({ type: isIn ? 'inc' : 'exp', amount: amount, cardId: cardId, catId: catId, date: date, note: isIn ? d.who + ' pagou' : 'Pagamento a ' + d.who, debtId: d.id });
    d.payments = d.payments || [];
    d.payments.push({ id: nid('p'), date: date, amount: amount, cardId: cardId, txId: t.id });
    St.touchCore();
    commit();
    return t;
  };

  /* ---------- categorias e orçamentos ---------- */
  Act.saveCat = (f, id) => {
    if (id) {
      const c = S.core.cats.find((x) => x.id === id);
      if (!c) return null;
      Object.assign(c, f);
    } else {
      let base = U.slug(f.name) || 'cat';
      let nidc = base;
      let i = 2;
      while (S.core.cats.some((x) => x.id === nidc)) nidc = base + '-' + i++;
      S.core.cats.push(Object.assign({ id: nidc }, f));
    }
    St.touchCore();
    commit();
  };
  Act.deleteCat = (id) => {
    const cat = S.core.cats.find((c) => c.id === id);
    if (!cat) return;
    const rest = S.core.cats.filter((c) => c.id !== id && c.type === cat.type);
    const fb = (rest.find((c) => c.id === (cat.type === 'exp' ? 'outros' : 'extra')) || rest[0] || {}).id || '';
    for (const mk in S.tx) S.tx[mk].forEach((t) => (t.catId === id && t.type !== 'goal' ? St.updateTx(t.id, { catId: fb }) : null));
    S.core.recurring.forEach((r) => {
      if (r.catId === id) r.catId = fb;
    });
    delete S.core.budgets.byCat[id];
    S.core.cats = S.core.cats.filter((c) => c.id !== id);
    St.touchCore();
    commit();
  };
  Act.setBudgetTotal = (cents) => {
    S.core.budgets.total = cents > 0 ? cents : null;
    St.touchCore();
    commit();
  };
  Act.setBudgetCat = (id, cents) => {
    if (cents > 0) S.core.budgets.byCat[id] = cents;
    else delete S.core.budgets.byCat[id];
    St.touchCore();
    commit();
  };
  /* ---------- dinheiro físico ---------- */
  function logCash(x, amount, note, counts) {
    const delta = amount - (x.amount || 0);
    x.amount = amount;
    if (counts) x.counts = counts;
    x.updated = U.today();
    x.log = x.log || [];
    x.log.unshift({ id: nid('l'), date: U.today(), ts: Date.now(), amount: amount, delta: delta, note: note || '' });
    if (x.log.length > 60) x.log.length = 60;
  }
  Act.saveCash = (f, id) => {
    let x = id ? S.core.cash.find((c) => c.id === id) : null;
    if (!x) {
      x = { id: nid('m'), name: '', emoji: '👛', color: '#0a7f5a', amount: 0, counts: {}, log: [], created: U.today(), updated: U.today() };
      S.core.cash.push(x);
    }
    x.name = f.name;
    x.emoji = f.emoji || x.emoji;
    x.color = f.color || x.color;
    if (!id && f.amount > 0) logCash(x, f.amount, 'Valor inicial');
    St.touchCore();
    commit();
    return x;
  };
  Act.setCash = (id, amount, note, counts) => {
    const x = S.core.cash.find((c) => c.id === id);
    if (!x) return;
    logCash(x, Math.max(0, Math.round(amount)), note, counts);
    St.touchCore();
    commit();
  };
  Act.moveCash = (id, delta, note) => {
    const x = S.core.cash.find((c) => c.id === id);
    if (!x) return;
    logCash(x, Math.max(0, (x.amount || 0) + Math.round(delta)), note);
    St.touchCore();
    commit();
  };
  Act.deleteCash = (id) => {
    S.core.cash = S.core.cash.filter((c) => c.id !== id);
    St.touchCore();
    commit();
  };
  Act.markBackup = () => {
    S.core.prefs.lastBackup = U.today();
    S.core.prefs.backupSnooze = null;
    St.touchCore();
    commit();
  };
  Act.snoozeBackup = (days) => {
    S.core.prefs.backupSnooze = U.addDays(U.today(), days);
    St.touchCore();
    commit();
  };
  Act.setPrivacy = (on) => {
    S.core.prefs.privacy = !!on;
    St.touchCore();
    commit();
  };
  Act.resetAll = () => {
    St.replaceAll(B.defaultCore(), {});
  };

  /* ---------- dados de exemplo (claramente marcados) ---------- */
  function mulberry32(a) {
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  Act.loadDemo = () => {
    const today = U.today();
    const rnd = mulberry32(20261220);
    const pick = (a) => a[Math.floor(rnd() * a.length)];
    const R = (a, b) => Math.round((a + (b - a) * rnd()) * 100);
    const core = B.defaultCore();
    core.demo = true;
    core.cards = [
      { id: 'c_san', name: 'Santander', bank: 'santander', kind: 'debito', color: '#d40000', last4: '4821', opening: 0, limit: 0 },
      { id: 'c_cgd', name: 'Caixa', bank: 'caixa', kind: 'poupanca', color: '#0a5aa8', last4: '1190', opening: 0, limit: 0 },
      { id: 'c_cash', name: 'Dinheiro', bank: 'dinheiro', kind: 'dinheiro', color: '#4b5563', last4: '', opening: 0, limit: 0 },
    ];
    core.budgets = { total: 90000, byCat: { alimentacao: 22000, lazer: 9000, transportes: 6000, compras: 8000 } };
    core.goals = [
      { id: 'g_inter', name: 'Interrail no verão', emoji: '🚆', target: 80000, deadline: U.addDays(today, 170), initial: 15000 },
      { id: 'g_fundo', name: 'Fundo de emergência', emoji: '🛟', target: 150000, deadline: null, initial: 40000 },
    ];
    core.prefs.roundup = { on: true, goalId: 'g_inter' };
    const startMk = U.addMonths(U.mk(today), -3);
    const rec = (id, title, type, amount, cardId, catId, day, freq) => ({
      id: id, title: title, type: type, amount: amount, cardId: cardId, catId: catId, freq: freq || 'monthly',
      start: startMk + '-' + U.pad(day), end: null, lastRun: null, active: true,
    });
    core.recurring = [
      rec('rr1', 'Renda do quarto', 'exp', 28000, 'c_san', 'casa', 1),
      rec('rr2', 'Mesada', 'inc', 35000, 'c_san', 'bolsa', 3),
      rec('rr3', 'Passe Andante', 'exp', 4000, 'c_san', 'transportes', 2),
      rec('rr4', 'Propina', 'exp', 6970, 'c_san', 'faculdade', 8),
      rec('rr5', 'Ginásio', 'exp', 2490, 'c_san', 'saude', 3),
      rec('rr6', 'Spotify', 'exp', 799, 'c_san', 'outros', 12),
    ];
    core.debts = [
      { id: 'dd1', who: 'João Silva', dir: 'in', amount: 3500, date: U.addDays(today, -9), due: U.addDays(today, 9), note: 'Jantar de aniversário', payments: [] },
      { id: 'dd2', who: 'Maria Costa', dir: 'in', amount: 12000, date: U.addDays(today, -40), due: U.addDays(today, -6), note: 'Bilhetes do festival', payments: [] },
      { id: 'dd3', who: 'Ana', dir: 'out', amount: 2000, date: U.addDays(today, -4), due: U.addDays(today, 3), note: 'Cinema e jantar', payments: [] },
    ];

    const out = [];
    let n = 0;
    const add = (date, type, amount, cardId, catId, note) => {
      const t = { id: 'd' + n, type: type, date: date, amount: amount, cardId: cardId, catId: catId, note: note, created: ++n };
      out.push(t);
      if (type === 'exp' && cardId === 'c_san' && date >= U.addDays(today, -30)) {
        const ru = C.roundupAmount(amount);
        if (ru > 0) out.push({ id: 'd' + n, type: 'goal', date: date, amount: ru, cardId: cardId, goalId: 'g_inter', note: 'Arredondamento', parent: t.id, created: ++n });
      }
      return t;
    };
    for (let i = 89; i >= 0; i--) {
      const d = U.addDays(today, -i);
      const wd = U.parseDate(d).getDay();
      const week = wd >= 1 && wd <= 5;
      if (i % 3 === 0) add(d, 'exp', R(8, 34), 'c_san', 'alimentacao', pick(['Continente', 'Pingo Doce', 'Lidl', 'Mercado']));
      if (week && rnd() < 0.55) add(d, 'exp', R(1.2, 8.5), rnd() < 0.3 ? 'c_cash' : 'c_san', 'alimentacao', pick(['Café', 'Almoço cantina', 'Pastel de nata', 'Sandes']));
      if ((wd === 2 || wd === 4) && rnd() < 0.35) add(d, 'exp', R(3, 11), 'c_san', 'transportes', pick(['Uber', 'Bolt', 'Metro']));
      if (i >= 5 && (wd === 5 || wd === 6 || wd === 0) && rnd() < 0.5) add(d, 'exp', R(9, 38), rnd() < 0.25 ? 'c_cash' : 'c_san', 'lazer', pick(['Cinema', 'Jantar fora', 'Bar', 'Concerto']));
      if (i >= 5 && i % 11 === 4) add(d, 'exp', R(14, 62), 'c_san', 'compras', pick(['Zara', 'Amazon', 'Fnac', 'Decathlon']));
      if (i % 29 === 17) add(d, 'exp', R(11, 26), 'c_san', 'saude', 'Farmácia');
      if (i % 30 === 12) {
        const t = { id: 'd' + n, type: 'tr', date: d, amount: 10000, cardId: 'c_san', toCardId: 'c_cgd', note: 'Poupança mensal', created: ++n };
        out.push(t);
      }
    }
    out.push({ id: 'd' + n, type: 'goal', date: U.addDays(today, -41), amount: 5000, cardId: 'c_cgd', goalId: 'g_inter', note: 'Depósito', created: ++n });
    out.push({ id: 'd' + n, type: 'goal', date: U.addDays(today, -13), amount: 5000, cardId: 'c_cgd', goalId: 'g_inter', note: 'Depósito', created: ++n });
    out.push({ id: 'd' + n, type: 'inc', date: U.addDays(today, -21), amount: 6000, cardId: 'c_san', catId: 'extra', note: 'Explicações', created: ++n });

    const tx = {};
    out.forEach((t) => (tx[U.mk(t.date)] = tx[U.mk(t.date)] || []).push(t));
    St.replaceAll(core, tx);
    Act.runRecurring();
    Act.receivePayment('dd2', 4000, 'c_san', U.addDays(today, -3));
    const target = { c_san: 118640, c_cgd: 254000, c_cash: 3750 };
    const bal = C.balances();
    S.core.cards.forEach((c) => (c.opening += target[c.id] - bal[c.id]));
    St.touchCore();
    S.ui.month = U.mk(today);
    commit();
  };
})(window);
