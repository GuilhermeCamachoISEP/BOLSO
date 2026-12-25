/* Bolso: interface base (folhas, avisos, navegação) e vistas Início, Movimentos, Cartões */
(function (g) {
  'use strict';
  const B = g.B;
  const U = B.U;
  const S = B.S;
  const C = B.C;
  const Act = B.Act;
  const Ch = B.Charts;
  const h = U.h;
  const UI = (B.UI = {});

  B.KIND = { debito: 'Débito', credito: 'Crédito', poupanca: 'Poupança', dinheiro: 'Dinheiro' };

  /* ---------- ícones ---------- */
  const ICONS = {
    home: ['M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z'],
    list: ['M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01'],
    card: ['M5 5h14a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3z', 'M2 10h20'],
    plan: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', 'M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9z', 'M12 11.2v.1'],
    plus: ['M12 5v14M5 12h14'],
    eye: ['M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z', 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z'],
    eyeoff: ['M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z', 'M3 3l18 18'],
    sliders: ['M4 7h8M18 7h2M4 12h2M12 12h8M4 17h10M20 17h0', 'M15 5v4M9 10v4M17 15v4'],
    back: ['M15 6l-6 6 6 6'],
    fwd: ['M9 6l6 6-6 6'],
    x: ['M6 6l12 12M18 6L6 18'],
  };
  UI.icon = (name, size) => {
    const s = size || 22;
    const el = U.svg('svg', { viewBox: '0 0 24 24', width: s, height: s, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.9, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' });
    (ICONS[name] || []).forEach((d) => el.appendChild(U.svg('path', { d: d })));
    return el;
  };

  /* ---------- componentes pequenos ---------- */
  UI.btn = (label, kind, onclick, attrs) =>
    h('button', Object.assign({ type: 'button', class: 'btn ' + (kind || 'ghost'), onclick: onclick }, attrs || {}), label);

  UI.catDot = (emoji, color, cls) => h('span', { class: 'dot ' + (cls || ''), style: { '--c': color || '#7a8791' }, 'aria-hidden': 'true' }, emoji);

  UI.empty = (emoji, title, text, action) =>
    h('div', { class: 'empty' }, h('div', { class: 'empty-emoji', 'aria-hidden': 'true' }, emoji), h('strong', null, title), text ? h('p', null, text) : null, action || null);

  UI.section = (title, right, kids) =>
    h('section', { class: 'sec' }, h('div', { class: 'sec-head' }, h('h2', null, title), right || null), kids);

  UI.bar = (pct, state) =>
    h('div', { class: 'bar ' + (state || ''), role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(U.clamp(pct, 0, 1) * 100) }, h('span', { style: { width: U.clamp(pct, 0, 1) * 100 + '%' } }));

  /* ---------- folhas (diálogos de baixo) ---------- */
  const stack = [];
  UI.sheet = (opts) => {
    const root = document.getElementById('sheet-root');
    const ov = h('div', { class: 'ov' });
    const body = h('div', { class: 'sheet-body' });
    const entry = { ov: ov, body: body, opts: opts, closed: false, prev: document.activeElement };
    const closeBtn = h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Fechar', onclick: () => entry.close() }, UI.icon('x', 20));
    const panel = h('section', { class: 'sheet' + (opts.tall ? ' tall' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': opts.title }, h('header', { class: 'sheet-head' }, h('h2', null, opts.title), closeBtn), body);
    ov.appendChild(panel);
    ov.addEventListener('click', (e) => {
      if (e.target === ov) entry.close();
    });
    entry.refresh = () => {
      if (!opts.render) return;
      const top = body.scrollTop;
      body.replaceChildren(opts.render());
      body.scrollTop = top;
    };
    entry.close = () => {
      if (entry.closed) return;
      entry.closed = true;
      const i = stack.indexOf(entry);
      if (i >= 0) stack.splice(i, 1);
      ov.classList.remove('in');
      setTimeout(() => ov.remove(), 200);
      document.body.classList.toggle('noscroll', stack.length > 0);
      if (opts.onClose) opts.onClose();
    };
    if (opts.render) body.appendChild(opts.render());
    else if (opts.body) body.appendChild(opts.body);
    root.appendChild(ov);
    stack.push(entry);
    document.body.classList.add('noscroll');
    requestAnimationFrame(() => ov.classList.add('in'));
    return entry;
  };
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && stack.length) stack[stack.length - 1].close();
  });
  UI.closeAll = () => stack.slice().forEach((s) => s.close());
  B.on(() => stack.forEach((s) => s.opts.render && !s.closed && s.refresh()));

  UI.confirm = (o) =>
    new Promise((res) => {
      let done = false;
      const finish = (v) => {
        if (done) return;
        done = true;
        sh.close();
        res(v);
      };
      const sh = UI.sheet({
        title: o.title,
        body: h('div', { class: 'confirm' }, h('p', null, o.text), h('div', { class: 'row gap' }, UI.btn('Cancelar', 'ghost', () => finish(false)), UI.btn(o.ok || 'Confirmar', o.danger ? 'danger' : 'primary', () => finish(true)))),
        onClose: () => {
          if (!done) {
            done = true;
            res(false);
          }
        },
      });
    });

  let toastTimer;
  UI.toast = (msg, action) => {
    const root = document.getElementById('toast');
    const t = h('div', { class: 'toast', role: 'status' }, h('span', null, msg), action ? h('button', { type: 'button', class: 'toast-btn', onclick: () => { action.run(); t.remove(); } }, action.label) : null);
    root.replaceChildren(t);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.remove(), action ? 7000 : 3500);
  };

  /* ---------- navegação ---------- */
  UI.go = (tab, seg) => {
    if (seg) S.ui.seg = seg;
    if (S.ui.tab !== tab) S.ui.prevTab = S.ui.tab;
    S.ui.tab = tab;
    UI.closeAll();
    B.emit();
    window.scrollTo(0, 0);
  };
  const shiftMonth = (n) => {
    S.ui.month = U.addMonths(S.ui.month, n);
    B.emit();
  };

  UI.monthBar = () => {
    const cur = U.mk(U.today());
    return h(
      'div',
      { class: 'monthbar' },
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Mês anterior', onclick: () => shiftMonth(-1) }, UI.icon('back')),
      h('div', { class: 'monthbar-label' }, h('strong', null, U.monthLabel(S.ui.month)), S.ui.month !== cur ? h('button', { class: 'link-btn', type: 'button', onclick: () => { S.ui.month = cur; B.emit(); } }, 'Ir para hoje') : null),
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Mês seguinte', onclick: () => shiftMonth(1) }, UI.icon('fwd'))
    );
  };

  /* ---------- cartões e movimentos (peças) ---------- */
  UI.tile = (card, bal, opts) => {
    opts = opts || {};
    const credit = card.kind === 'credito' && card.limit > 0;
    return h(
      'button',
      { class: 'cardtile' + (opts.wide ? ' wide' : ''), type: 'button', style: { '--c': card.color }, onclick: opts.static ? null : () => B.F.openCard(card.id), 'aria-label': card.name + ', saldo ' + U.eur(bal) },
      h('span', { class: 'ct-top' }, h('span', { class: 'ct-chip', 'aria-hidden': 'true' }), h('span', { class: 'ct-kind' }, B.KIND[card.kind] || '')),
      h('span', { class: 'ct-name' }, card.name),
      h('span', { class: 'ct-bal num' }, U.money(bal)),
      h('span', { class: 'ct-foot' }, h('span', null, card.last4 ? '•••• ' + card.last4 : ' '), credit ? h('span', null, 'Disponível ' + U.moneyWhole(card.limit + bal)) : null)
    );
  };

  UI.txInfo = (t) => {
    const card = C.card(t.cardId);
    const cn = card ? card.name : '—';
    if (t.type === 'exp' || t.type === 'inc') {
      const cat = C.cat(t.catId, t.type);
      return { emoji: cat.emoji, color: cat.color, title: t.note || cat.name, sub: (t.note ? cat.name + ' · ' : '') + cn, text: (t.type === 'exp' ? '−' : '+') + U.money(t.amount), cls: t.type };
    }
    if (t.type === 'tr') {
      const to = C.card(t.toCardId);
      return { emoji: '🔁', color: '#6b7c85', title: t.note || 'Transferência', sub: cn + ' → ' + (to ? to.name : '—'), text: U.money(t.amount), cls: 'tr' };
    }
    if (t.type === 'goal') {
      const gl = C.goal(t.goalId);
      return { emoji: gl ? gl.emoji : '🎯', color: '#0a7f5a', title: t.parent ? 'Arredondamento' : t.note || 'Cofre', sub: (gl ? gl.name : 'Meta') + ' · ' + cn, text: (t.amount > 0 ? '−' : '+') + U.money(Math.abs(t.amount)), cls: 'goal' };
    }
    return { emoji: '⚖️', color: '#6b7c85', title: 'Acerto de saldo', sub: cn, text: U.signedMoney(t.amount), cls: t.amount >= 0 ? 'inc' : 'exp' };
  };

  UI.txRow = (t, opts) => {
    opts = opts || {};
    const i = UI.txInfo(t);
    const future = t.date > U.today();
    return h(
      'button',
      { class: 'row-tx', type: 'button', onclick: () => B.F.openTx(t.id) },
      UI.catDot(i.emoji, i.color),
      h('span', { class: 'rt-main' }, h('span', { class: 'rt-title' }, i.title), h('span', { class: 'rt-sub' }, (opts.date ? U.dateShort(t.date) + ' · ' : '') + i.sub, future ? h('em', { class: 'chip-soft' }, 'agendado') : null)),
      h('span', { class: 'rt-amt num ' + i.cls }, i.text)
    );
  };

  /* ---------- Início ---------- */
  function onboarding() {
    const preset = (key) => () => B.F.openCardForm(null, key);
    return h(
      'div',
      { class: 'view welcome' },
      h('div', { class: 'welcome-hero' }, h('span', { class: 'eyebrow' }, 'Bolso'), h('h1', null, 'O teu dinheiro, cartão a cartão.'), h('p', null, 'Regista o saldo do Santander, da Caixa ou de qualquer conta. Cada receita, despesa e transferência ajusta o saldo certo, com categorias, orçamentos, metas e dívidas a receber.')),
      h('div', { class: 'welcome-cards' }, [
        h('button', { class: 'cardtile mini', type: 'button', style: { '--c': '#d40000' }, onclick: preset('santander') }, h('span', { class: 'ct-name' }, 'Santander'), h('span', { class: 'ct-kind' }, 'Adicionar')),
        h('button', { class: 'cardtile mini', type: 'button', style: { '--c': '#0a5aa8' }, onclick: preset('caixa') }, h('span', { class: 'ct-name' }, 'Caixa'), h('span', { class: 'ct-kind' }, 'Adicionar')),
        h('button', { class: 'cardtile mini', type: 'button', style: { '--c': '#4b5563' }, onclick: preset('') }, h('span', { class: 'ct-name' }, 'Outro'), h('span', { class: 'ct-kind' }, 'Adicionar')),
      ]),
      h('ul', { class: 'welcome-list' }, [
        h('li', null, h('strong', null, 'Saldos vivos. '), 'Escreve o saldo de hoje e deixa os movimentos e os lançamentos recorrentes fazerem o resto.'),
        h('li', null, h('strong', null, 'Quem te deve. '), 'Regista dívidas a receber e vê-as no saldo previsto.'),
        h('li', null, h('strong', null, 'Extras. '), 'Cofrinho de arredondamentos, dias sem gastos supérfluos, metas e conquistas.'),
      ]),
      h('div', { class: 'welcome-actions' }, UI.btn('Explorar com dados de exemplo', 'ghost', () => { Act.loadDemo(); UI.toast('Dados de exemplo carregados'); }))
    );
  }

  function demoBanner() {
    if (!S.core.demo) return null;
    return h('div', { class: 'banner' }, h('span', null, 'Estás a ver dados de exemplo.'), UI.btn('Começar do zero', 'small', async () => {
      if (await UI.confirm({ title: 'Apagar o exemplo?', text: 'Remove os dados de exemplo e deixa a app vazia, pronta para os teus cartões.', ok: 'Apagar', danger: true })) {
        Act.resetAll();
        UI.go('home');
      }
    }));
  }

  function homeView() {
    if (!C.activeCards().length) return onboarding();
    const mk = S.ui.month;
    const st = C.monthStats(mk);
    const today = U.today();
    const bal = C.balances();
    const total = C.totalBalance();
    const fc = C.forecast(30);
    const dt = C.debtTotals();
    const root = h('div', { class: 'view' });
    U.append(root, demoBanner());

    /* saldo total */
    const hero = h('section', { class: 'hero' }, h('span', { class: 'eyebrow' }, 'Saldo total'), h('div', { class: 'hero-amount num' }, U.money(total)), Ch.area(C.balanceSeries(null, 45), { mini: true, w: 320, h: 44, label: 'Saldo total nos últimos 45 dias' }));
    const foot = h('div', { class: 'hero-foot' });
    if (fc.items.length) foot.appendChild(h('span', { class: 'chip' }, 'Em 30 dias: ', h('b', { class: 'num' }, U.money(fc.end)), ' (' + U.signedMoney(fc.net) + ')'));
    if (dt.inLeft > 0)
      foot.appendChild(h('button', { class: 'chip chip-btn' + (dt.inOverdue > 0 ? ' warn' : ''), type: 'button', onclick: () => UI.go('plan', 'debts') }, 'A receber ', h('b', { class: 'num' }, U.money(dt.inLeft)), ' · ' + dt.inCount + (dt.inCount === 1 ? ' pessoa' : ' pessoas')));
    const cashT = C.cashTotal();
    if (cashT > 0)
      foot.appendChild(h('button', { class: 'chip chip-btn', type: 'button', onclick: () => { S.ui.cseg = 'cash'; UI.go('cards'); } }, '👛 Dinheiro físico ', h('b', { class: 'num' }, U.money(cashT))));
    if (foot.childNodes.length) hero.appendChild(foot);
    root.appendChild(hero);
    U.append(root, UI.backupCard());

    /* cartões */
    root.appendChild(UI.section('Cartões', h('button', { class: 'link-btn', type: 'button', onclick: () => UI.go('cards') }, 'Gerir'), h('div', { class: 'strip' }, [C.activeCards().map((c) => UI.tile(c, bal[c.id] || 0)), h('button', { class: 'cardtile add', type: 'button', onclick: () => B.F.openCardForm(), 'aria-label': 'Adicionar cartão' }, h('span', { class: 'add-plus' }, '+'), h('span', null, 'Novo cartão'))])));

    /* adicionar rápido */
    const chips = C.quickChips();
    if (chips.length)
      root.appendChild(
        h('div', { class: 'quick' }, h('span', { class: 'quick-label' }, 'Repetir'), chips.map((t) => {
          const cat = C.cat(t.catId, 'exp');
          return h('button', { class: 'chip chip-btn', type: 'button', onclick: () => {
            const nt = Act.saveTx({ type: 'exp', date: U.today(), amount: t.amount, cardId: t.cardId, catId: t.catId, note: t.note });
            UI.toast('Despesa de ' + U.eur(t.amount) + ' adicionada', { label: 'Desfazer', run: () => Act.deleteTx(nt.id) });
          } }, cat.emoji + ' ' + (t.note || cat.name) + ' · ' + U.eur(t.amount));
        }))
      );

    /* mês */
    root.appendChild(UI.monthBar());
    root.appendChild(
      h('div', { class: 'stats' }, [
        h('div', { class: 'stat' }, h('span', null, 'Receitas'), h('b', { class: 'num inc' }, U.money(st.inc))),
        h('div', { class: 'stat' }, h('span', null, 'Despesas'), h('b', { class: 'num' }, U.money(st.exp))),
        h('div', { class: 'stat' }, h('span', null, 'Saldo do mês'), h('b', { class: 'num ' + (st.net >= 0 ? 'inc' : 'exp') }, U.signedMoney(st.net))),
      ])
    );

    /* orçamento */
    const budget = S.core.budgets.total;
    if (budget > 0) {
      const pct = st.exp / budget;
      const state = C.budgetState(pct);
      const al = C.allowance(mk);
      const pr = C.projection(mk);
      const card = h('section', { class: 'card budget ' + state }, h('div', { class: 'row between' }, h('strong', null, 'Orçamento do mês'), h('span', { class: 'pill ' + state }, state === 'over' ? 'Ultrapassado' : state === 'warn' ? 'Quase no limite' : 'Dentro do limite')), UI.bar(pct, state), h('div', { class: 'row between small-t' }, h('span', null, 'Gastaste ', h('b', { class: 'num' }, U.moneyWhole(st.exp)), ' de ', U.moneyWhole(budget)), h('span', { class: 'num' }, st.exp <= budget ? 'Restam ' + U.moneyWhole(budget - st.exp) : 'Excedeste ' + U.moneyWhole(st.exp - budget))));
      if (al && !al.over) card.appendChild(h('p', { class: 'note' }, 'Podes gastar cerca de ', h('b', { class: 'num' }, U.money(al.perDay)), ' por dia nos próximos ' + al.daysLeft + ' dias.'));
      if (pr) card.appendChild(h('p', { class: 'note' + (pr.budget && pr.total > pr.budget ? ' warn-t' : '') }, 'A este ritmo, o mês fecha nos ', h('b', { class: 'num' }, U.moneyWhole(pr.total)), '.'));
      root.appendChild(card);
    } else if (st.exp > 0) {
      root.appendChild(h('section', { class: 'card row between' }, h('span', null, 'Define um orçamento para ver quanto podes gastar por dia.'), UI.btn('Definir', 'small', () => B.F.openBudget('total'))));
    }

    /* streak + insights */
    const sk = C.streak();
    const cards = [];
    if (sk.has)
      cards.push(
        h('div', { class: 'insight streak' }, h('span', { class: 'in-ico', 'aria-hidden': 'true' }, '🔥'), h('b', null, sk.cur === 1 ? '1 dia' : sk.cur + ' dias'), h('span', null, sk.cur > 0 ? 'sem gastos em ' + sk.funNames.join(' e ').toLowerCase() + '. Recorde: ' + sk.best + '.' : 'Houve gastos supérfluos hoje. Amanhã recomeças!'))
      );
    C.insights(mk).forEach((i) => cards.push(h('div', { class: 'insight' }, h('span', { class: 'in-ico', 'aria-hidden': 'true' }, i.icon), h('b', null, i.title), h('span', null, i.text))));
    if (cards.length) root.appendChild(h('div', { class: 'strip insights' }, cards));

    /* categorias */
    const rows = C.catBreakdown(mk);
    let catBody;
    if (!rows.length) catBody = h('p', { class: 'muted pad' }, 'Ainda sem despesas neste mês.');
    else {
      const top = rows.slice(0, 6);
      const rest = rows.slice(6);
      const donutRows = top.slice();
      if (rest.length) donutRows.push({ id: '_rest', name: 'Outras', emoji: '…', color: '#9aa8a2', value: U.sum(rest, (r) => r.value), pct: U.sum(rest, (r) => r.pct) });
      catBody = h('div', { class: 'cat-wrap' }, Ch.donut(donutRows, 'Despesas', U.moneyWhole(st.exp)), h('ul', { class: 'legend' }, donutRows.map((r) => h('li', null, h('button', { class: 'legend-row', type: 'button', disabled: r.id === '_rest', onclick: () => { S.ui.filter = { type: 'exp', card: '', cat: r.id, q: '' }; UI.go('movs'); } }, h('i', { class: 'sw', style: { background: r.color } }), h('span', { class: 'lg-name' }, r.name), h('span', { class: 'lg-val num' }, U.money(r.value)), h('span', { class: 'lg-pct num' }, U.pct(r.pct)))))));
    }
    root.appendChild(UI.section('Por categoria', null, h('div', { class: 'card' }, catBody)));

    /* barras */
    const series = C.series(mk, 6);
    const avg = Math.round(U.sum(series, (s) => s.exp) / series.length);
    root.appendChild(UI.section('Últimos 6 meses', null, h('div', { class: 'card' }, Ch.bars(series, mk), h('div', { class: 'legend-inline' }, h('span', null, h('i', { class: 'sw inc-sw' }), 'Receitas'), h('span', null, h('i', { class: 'sw exp-sw' }), 'Despesas'), h('span', { class: 'muted' }, 'Média de despesas: ' + U.moneyWhole(avg))))));

    /* recentes */
    const recent = C.all().filter((t) => t.date <= today && !t.parent).slice(0, 6);
    root.appendChild(UI.section('Últimos movimentos', h('button', { class: 'link-btn', type: 'button', onclick: () => { S.ui.filter = { type: 'all', card: '', cat: '', q: '' }; UI.go('movs'); } }, 'Ver todos'), recent.length ? h('div', { class: 'card list' }, recent.map((t) => UI.txRow(t, { date: true }))) : h('p', { class: 'muted pad' }, 'Sem movimentos ainda. Toca em + para começar.')));
    return root;
  }

  /* ---------- Movimentos ---------- */
  function movsView() {
    const root = h('div', { class: 'view' });
    U.append(root, demoBanner());
    if (!C.activeCards().length) {
      root.appendChild(UI.empty('💳', 'Ainda não tens cartões', 'Adiciona um cartão para registar movimentos.', UI.btn('Adicionar cartão', 'primary', () => B.F.openCardForm())));
      return root;
    }
    const mk = S.ui.month;
    const f = S.ui.filter;
    root.appendChild(h('div', { class: 'page-head' }, h('h1', null, 'Movimentos')));
    root.appendChild(UI.monthBar());

    const seg = h('div', { class: 'seg', role: 'tablist' }, [['all', 'Tudo'], ['exp', 'Despesas'], ['inc', 'Receitas'], ['oth', 'Outros']].map((o) => h('button', { type: 'button', role: 'tab', 'aria-selected': f.type === o[0] ? 'true' : 'false', class: f.type === o[0] ? 'on' : '', onclick: () => { f.type = o[0]; B.emit(); } }, o[1])));
    const cardSel = h('select', { id: 'f-card', 'aria-label': 'Filtrar por cartão', onchange: (e) => { f.card = e.target.value; B.emit(); } }, h('option', { value: '' }, 'Todos os cartões'), S.core.cards.map((c) => h('option', { value: c.id, selected: f.card === c.id }, c.name)));
    const catSel = h('select', { id: 'f-cat', 'aria-label': 'Filtrar por categoria', onchange: (e) => { f.cat = e.target.value; B.emit(); } }, h('option', { value: '' }, 'Todas as categorias'), S.core.cats.map((c) => h('option', { value: c.id, selected: f.cat === c.id }, c.emoji + ' ' + c.name)));
    const list = h('div', { class: 'tx-groups' });
    const sum = h('div', { class: 'tx-sum' });

    const fill = () => {
      const q = (f.q || '').trim().toLowerCase();
      const items = (S.tx[mk] || []).filter((t) => {
        if (f.type === 'exp' && t.type !== 'exp') return false;
        if (f.type === 'inc' && t.type !== 'inc') return false;
        if (f.type === 'oth' && (t.type === 'exp' || t.type === 'inc')) return false;
        if (f.card && t.cardId !== f.card && t.toCardId !== f.card) return false;
        if (f.cat && t.catId !== f.cat) return false;
        if (q) {
          const i = UI.txInfo(t);
          const hay = (i.title + ' ' + i.sub + ' ' + U.plain(t.amount)).toLowerCase();
          if (hay.indexOf(q) < 0) return false;
        }
        return true;
      });
      items.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (b.created || 0) - (a.created || 0)));
      const exp = U.sum(items.filter((t) => t.type === 'exp'), (t) => t.amount);
      const inc = U.sum(items.filter((t) => t.type === 'inc'), (t) => t.amount);
      sum.replaceChildren(h('span', null, items.length + (items.length === 1 ? ' movimento' : ' movimentos')), h('span', { class: 'num' }, 'Receitas ', h('b', { class: 'inc' }, U.money(inc)), ' · Despesas ', h('b', null, U.money(exp))));
      list.replaceChildren();
      if (!items.length) {
        list.appendChild(UI.empty('🧾', 'Nada para mostrar', 'Não há movimentos com estes filtros neste mês.'));
        return;
      }
      let day = '';
      let group = null;
      items.forEach((t) => {
        if (t.date !== day) {
          day = t.date;
          const dayExp = U.sum(items.filter((x) => x.date === day && x.type === 'exp'), (x) => x.amount);
          list.appendChild(h('div', { class: 'day-head' }, h('span', null, U.dayLabel(day)), dayExp ? h('span', { class: 'num' }, '−' + U.money(dayExp)) : null));
          group = h('div', { class: 'card list' });
          list.appendChild(group);
        }
        group.appendChild(UI.txRow(t));
      });
    };

    const search = h('input', { id: 'f-q', type: 'search', placeholder: 'Pesquisar', 'aria-label': 'Pesquisar movimentos', value: f.q || '', autocomplete: 'off', oninput: (e) => { f.q = e.target.value; fill(); } });
    root.appendChild(seg);
    root.appendChild(h('div', { class: 'filters' }, cardSel, catSel));
    root.appendChild(search);
    root.appendChild(sum);
    root.appendChild(list);
    fill();
    return root;
  }

  /* ---------- Cartões ---------- */
  function cardsView() {
    const root = h('div', { class: 'view' });
    U.append(root, demoBanner());
    root.appendChild(h('div', { class: 'page-head' }, h('h1', null, 'Cartões')));
    const cseg = S.ui.cseg || 'cards';
    root.appendChild(h('div', { class: 'seg', role: 'tablist' }, [['cards', 'Cartões'], ['cash', 'Dinheiro físico']].map((t) => h('button', { type: 'button', role: 'tab', 'aria-selected': cseg === t[0] ? 'true' : 'false', class: cseg === t[0] ? 'on' : '', onclick: () => { S.ui.cseg = t[0]; B.emit(); } }, t[1]))));
    if (cseg === 'cash') {
      root.appendChild(UI.cashView());
      return root;
    }
    const cards = C.activeCards();
    if (!cards.length) {
      root.appendChild(UI.empty('💳', 'Sem cartões', 'Adiciona o Santander, a Caixa ou outra conta para começar.', h('div', { class: 'row gap center' }, UI.btn('Santander', 'primary', () => B.F.openCardForm(null, 'santander')), UI.btn('Caixa', 'primary', () => B.F.openCardForm(null, 'caixa')), UI.btn('Outro', 'ghost', () => B.F.openCardForm()))));
    } else {
      const bal = C.balances();
      root.appendChild(h('div', { class: 'total-line' }, h('span', null, 'Total em ' + cards.length + (cards.length === 1 ? ' cartão' : ' cartões')), h('b', { class: 'num' }, U.money(C.totalBalance()))));
      root.appendChild(h('div', { class: 'tiles' }, cards.map((c) => UI.tile(c, bal[c.id] || 0, { wide: true }))));
      root.appendChild(h('div', { class: 'row gap wrap' }, UI.btn('Novo cartão', 'primary', () => B.F.openCardForm()), cards.length > 1 ? UI.btn('Transferir', 'ghost', () => B.F.openTransfer()) : null));
    }
    const arch = S.core.cards.filter((c) => c.archived);
    if (arch.length) {
      const bal = C.balances();
      root.appendChild(UI.section('Arquivados', null, h('div', { class: 'card list' }, arch.map((c) => h('button', { class: 'row-tx', type: 'button', onclick: () => B.F.openCard(c.id) }, UI.catDot('💳', c.color), h('span', { class: 'rt-main' }, h('span', { class: 'rt-title' }, c.name), h('span', { class: 'rt-sub' }, 'Arquivado')), h('span', { class: 'rt-amt num' }, U.money(bal[c.id] || 0)))))));
    }
    return root;
  }

  /* ---------- estrutura e desenho ---------- */
  UI.views = { home: homeView, movs: movsView, cards: cardsView };

  function header() {
    const tab = S.ui.tab;
    return h(
      'header',
      { class: 'top' },
      h('div', { class: 'brand' }, h('span', { class: 'brand-mark', 'aria-hidden': 'true' }, 'B'), h('span', null, 'Bolso')),
      h('div', { class: 'top-actions' }, h('button', { class: 'icon-btn', type: 'button', 'aria-label': S.core.prefs.privacy ? 'Mostrar valores' : 'Esconder valores', 'aria-pressed': S.core.prefs.privacy ? 'true' : 'false', onclick: () => Act.setPrivacy(!S.core.prefs.privacy) }, UI.icon(S.core.prefs.privacy ? 'eyeoff' : 'eye')), h('button', { class: 'icon-btn' + (tab === 'more' ? ' on' : ''), type: 'button', 'aria-label': 'Definições e dados', onclick: () => UI.go(tab === 'more' ? S.ui.prevTab || 'home' : 'more') }, UI.icon('sliders')))
    );
  }

  function tabs() {
    const t = S.ui.tab;
    const item = (id, label, icon) => h('button', { class: 'tab' + (t === id ? ' on' : ''), type: 'button', 'aria-current': t === id ? 'page' : null, onclick: () => UI.go(id) }, UI.icon(icon), h('span', null, label));
    return h('nav', { class: 'tabs', 'aria-label': 'Secções' }, item('home', 'Início', 'home'), item('movs', 'Movimentos', 'list'), h('button', { class: 'fab', type: 'button', 'aria-label': 'Novo movimento', onclick: () => B.F.openTx() }, UI.icon('plus', 26)), item('cards', 'Cartões', 'card'), item('plan', 'Planear', 'plan'));
  }

  let lastTab = null;
  UI.render = () => {
    const app = document.getElementById('app');
    if (!app) return;
    const y = window.scrollY;
    const view = UI.views[S.ui.tab] || UI.views.home;
    const main = h('main', { id: 'view', tabindex: '-1' }, view());
    app.replaceChildren(header(), main, tabs());
    if (lastTab === S.ui.tab) window.scrollTo(0, y);
    lastTab = S.ui.tab;
  };
  B.on(UI.render);
})(window);
