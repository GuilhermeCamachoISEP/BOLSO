/* Bolso: estado, persistência (conta Claude via db + cópia local) */
(function (g) {
  'use strict';
  const B = g.B;
  const U = B.U;

  const KEY = 'bolso-v1';

  /* ---------- categorias por omissão ---------- */
  const EXP = [
    ['alimentacao', 'Alimentação', '🍽️', '#e07a1f', 0],
    ['transportes', 'Transportes', '🚌', '#2b7fd4', 0],
    ['casa', 'Casa', '🏠', '#7c5cd6', 0],
    ['faculdade', 'Faculdade', '🎓', '#0f9d8a', 0],
    ['lazer', 'Lazer', '🎉', '#d6458a', 1],
    ['compras', 'Compras', '🛍️', '#b8860b', 1],
    ['saude', 'Saúde', '💊', '#d64545', 0],
    ['investimentos', 'Investimentos', '📈', '#3d8f3d', 0],
    ['outros', 'Outros', '📦', '#7a8791', 0],
  ];
  const INC = [
    ['salario', 'Salário', '💼', '#0a7f5a'],
    ['bolsa', 'Bolsa / Mesada', '🎁', '#2f9e8f'],
    ['extra', 'Extra', '✨', '#5b8def'],
    ['reembolso', 'Reembolsos', '↩️', '#8a6fd1'],
    ['rendimentos', 'Rendimentos', '🪙', '#c28a00'],
  ];
  B.defaultCats = () =>
    EXP.map((c) => ({ id: c[0], name: c[1], emoji: c[2], color: c[3], type: 'exp', fun: !!c[4] })).concat(
      INC.map((c) => ({ id: c[0], name: c[1], emoji: c[2], color: c[3], type: 'inc', fun: false }))
    );
  B.SPECIAL = {
    tr: { name: 'Transferência', emoji: '🔁', color: '#6b7c85' },
    goal: { name: 'Cofre', emoji: '🎯', color: '#0a7f5a' },
    adj: { name: 'Acerto de saldo', emoji: '⚖️', color: '#6b7c85' },
  };

  B.defaultCore = () => ({
    v: 1,
    cards: [],
    cats: B.defaultCats(),
    budgets: { total: null, byCat: {} },
    recurring: [],
    goals: [],
    debts: [],
    cash: [],
    prefs: { privacy: false, roundup: { on: false, goalId: null } },
    demo: false,
  });

  function migrate(c) {
    const d = B.defaultCore();
    c = c || {};
    const out = Object.assign(d, c);
    out.prefs = Object.assign({ privacy: false }, c.prefs || {});
    out.prefs.roundup = Object.assign({ on: false, goalId: null }, (c.prefs || {}).roundup || {});
    out.budgets = Object.assign({ total: null, byCat: {} }, c.budgets || {});
    if (!out.budgets.byCat) out.budgets.byCat = {};
    ['cards', 'cats', 'recurring', 'goals', 'debts', 'cash'].forEach((k) => {
      if (!Array.isArray(out[k])) out[k] = [];
    });
    if (!out.cats.length) out.cats = B.defaultCats();
    return out;
  }
  B.migrate = migrate;

  /* ---------- estado ---------- */
  const S = (B.S = {
    core: B.defaultCore(),
    tx: {}, // 'AAAA-MM' -> [movimento]
    ver: 0,
    ui: {
      tab: 'home',
      month: U.mk(U.today()),
      seg: 'budgets',
      filter: { type: 'all', card: '', cat: '', q: '' },
    },
    status: { mode: 'local', detail: '' }, // local | loading | cloud | offline | error
  });

  const idx = new Map(); // id do movimento -> mês
  const dirty = { core: false, months: new Set() };
  const listeners = [];
  B.on = (f) => listeners.push(f);
  B.emit = () =>
    listeners.forEach((f) => {
      try {
        f();
      } catch (e) {
        console.error(e);
      }
    });

  function rebuildIdx() {
    idx.clear();
    for (const mk in S.tx) S.tx[mk].forEach((t) => idx.set(t.id, mk));
  }

  const Store = (B.Store = {});

  /* ---------- movimentos ---------- */
  Store.touchCore = () => {
    dirty.core = true;
  };
  Store.addTx = (t) => {
    if (!t.id) t.id = 'x' + U.uid();
    if (!t.created) t.created = Date.now();
    const mk = U.mk(t.date);
    (S.tx[mk] = S.tx[mk] || []).push(t);
    idx.set(t.id, mk);
    dirty.months.add(mk);
    return t;
  };
  Store.hasTx = (id) => idx.has(id);
  Store.getTx = (id) => {
    const mk = idx.get(id);
    if (!mk) return null;
    return (S.tx[mk] || []).find((x) => x.id === id) || null;
  };
  Store.removeTx = (id) => {
    const mk = idx.get(id);
    if (!mk) return null;
    const arr = S.tx[mk] || [];
    const i = arr.findIndex((x) => x.id === id);
    if (i < 0) return null;
    const t = arr.splice(i, 1)[0];
    if (!arr.length) delete S.tx[mk];
    idx.delete(id);
    dirty.months.add(mk);
    return t;
  };
  Store.updateTx = (id, patch) => {
    const t = Store.getTx(id);
    if (!t) return null;
    const oldMk = idx.get(id);
    Object.assign(t, patch);
    const newMk = U.mk(t.date);
    dirty.months.add(oldMk);
    if (newMk !== oldMk) {
      const arr = S.tx[oldMk];
      arr.splice(arr.indexOf(t), 1);
      if (!arr.length) delete S.tx[oldMk];
      (S.tx[newMk] = S.tx[newMk] || []).push(t);
      idx.set(id, newMk);
      dirty.months.add(newMk);
    }
    return t;
  };
  Store.replaceAll = (core, tx) => {
    Object.keys(S.tx).forEach((mk) => dirty.months.add(mk));
    S.core = migrate(core);
    S.tx = tx || {};
    rebuildIdx();
    Object.keys(S.tx).forEach((mk) => dirty.months.add(mk));
    dirty.core = true;
    Store.commit();
  };

  Store.commit = () => {
    S.ver++;
    U.hide = !!S.core.prefs.privacy;
    saveLocal();
    schedule();
    B.emit();
  };

  /* ---------- cópia local ---------- */
  function saveLocal() {
    try {
      localStorage.setItem(
        KEY,
        JSON.stringify({ core: S.core, tx: S.tx, pending: { core: dirty.core, months: Array.from(dirty.months) } })
      );
    } catch (e) {
      /* sem armazenamento local */
    }
  }
  function readLocal() {
    try {
      const r = JSON.parse(localStorage.getItem(KEY) || 'null');
      return r && r.core ? r : null;
    } catch (e) {
      return null;
    }
  }
  const hasData = () => S.core.cards.length > 0 || Object.keys(S.tx).length > 0 || S.core.goals.length > 0;

  /* ---------- nuvem (db do artefacto, privado por pessoa) ---------- */
  let cloud = null;
  let flushing = false;
  let flushTimer = null;
  let retryTimer = null;
  const clean = (o) => JSON.parse(JSON.stringify(o));
  const withTimeout = (p, ms) =>
    Promise.race([p, new Promise((_, rej) => setTimeout(() => rej({ code: 'timeout', message: 'tempo esgotado' }), ms))]);

  function setStatus(mode, detail) {
    S.status = { mode: mode, detail: detail || '' };
    B.emit();
  }

  async function initCloud() {
    try {
      if (!g.claude || typeof g.claude.use !== 'function') return false;
      const pair = await withTimeout(Promise.all([g.claude.use('db'), g.claude.use('user')]), 10000);
      const db = pair[0];
      const user = pair[1];
      if (!db || !user) return false;
      const id = await user.id();
      if (!id) return false;
      const core = db.doc('data/users/' + id + '/core');
      cloud = { core: core, tx: core.collection('tx') };
      return true;
    } catch (e) {
      return false;
    }
  }

  function schedule() {
    if (!cloud) return;
    clearTimeout(flushTimer);
    flushTimer = setTimeout(flush, 500);
  }

  async function flush() {
    if (!cloud || flushing) return;
    flushing = true;
    let failed = false;
    try {
      while (dirty.core || dirty.months.size) {
        if (dirty.core) {
          dirty.core = false;
          try {
            await withTimeout(cloud.core.set(clean(S.core)), 15000);
          } catch (e) {
            dirty.core = true;
            throw e;
          }
        }
        const months = Array.from(dirty.months);
        for (const mk of months) {
          dirty.months.delete(mk);
          try {
            const items = S.tx[mk] || [];
            if (items.length) await withTimeout(cloud.tx.doc(mk).set({ items: clean(items) }), 15000);
            else await withTimeout(cloud.tx.doc(mk).delete(), 15000);
          } catch (e) {
            dirty.months.add(mk);
            throw e;
          }
        }
        saveLocal();
      }
      if (S.status.mode !== 'cloud') setStatus('cloud');
    } catch (e) {
      failed = true;
      saveLocal();
      setStatus('error', (e && (e.code || e.message)) || 'erro');
    } finally {
      flushing = false;
    }
    if (failed) {
      clearTimeout(retryTimer);
      retryTimer = setTimeout(flush, 20000);
    }
  }
  Store.flush = flush;

  async function loadCloud() {
    const pair = await Promise.all([cloud.core.get(), cloud.tx.get()]);
    return { coreSnap: pair[0], txSnap: pair[1] };
  }

  Store.sync = async function sync() {
    if (!cloud) return;
    if (dirty.core || dirty.months.size || flushing) {
      flush();
      return;
    }
    try {
      const r = await withTimeout(loadCloud(), 10000);
      if (r.coreSnap.exists) {
        S.core = migrate(r.coreSnap.data());
        S.tx = {};
        r.txSnap.docs.forEach((d) => {
          const data = d.data() || {};
          if (Array.isArray(data.items) && data.items.length) S.tx[d.id] = data.items.map((t) => Object.assign({}, t));
        });
        rebuildIdx();
        S.ver++;
        U.hide = !!S.core.prefs.privacy;
        saveLocal();
        setStatus('cloud');
      } else if (!r.coreSnap.metadata.fromCache) {
        if (hasData()) {
          dirty.core = true;
          Object.keys(S.tx).forEach((mk) => dirty.months.add(mk));
          await flush();
        } else setStatus('cloud');
      } else setStatus('offline');
    } catch (e) {
      setStatus('offline', (e && e.code) || '');
    }
  };

  Store.boot = async function boot() {
    const local = readLocal();
    if (local) {
      S.core = migrate(local.core);
      S.tx = local.tx || {};
      if (local.pending) {
        dirty.core = !!local.pending.core;
        (local.pending.months || []).forEach((m) => dirty.months.add(m));
      }
    }
    rebuildIdx();
    U.hide = !!S.core.prefs.privacy;
    S.ver++;
    B.emit();
    setStatus('loading');
    const ok = await initCloud();
    if (!ok) {
      setStatus('local');
      return;
    }
    await Store.sync();
    S.ver++;
    B.emit();
  };

  Store.status = () => S.status;
  Store.hasCloud = () => !!cloud;
})(window);
