/* Bolso: formulários e detalhes (folhas) */
(function (g) {
  'use strict';
  const B = g.B;
  const U = B.U;
  const S = B.S;
  const St = B.Store;
  const C = B.C;
  const Act = B.Act;
  const Ch = B.Charts;
  const UI = B.UI;
  const h = U.h;
  const F = (B.F = {});

  /* ---------- peças de formulário ---------- */
  let fn = 0;
  const fid = () => 'f' + ++fn;
  const COLORS = ['#d40000', '#0a5aa8', '#0f766e', '#6d28d9', '#c2410c', '#be185d', '#4b5563', '#1d4ed8', '#15803d', '#92400e'];
  const BANKS = {
    santander: { name: 'Santander', color: '#d40000', kind: 'debito' },
    caixa: { name: 'Caixa', color: '#0a5aa8', kind: 'debito' },
    millennium: { name: 'Millennium bcp', color: '#be185d', kind: 'debito' },
    novobanco: { name: 'Novo Banco', color: '#15803d', kind: 'debito' },
    activobank: { name: 'ActivoBank', color: '#c2410c', kind: 'debito' },
    revolut: { name: 'Revolut', color: '#1d4ed8', kind: 'debito' },
    mbway: { name: 'MB WAY', color: '#b91c1c', kind: 'debito' },
    dinheiro: { name: 'Dinheiro', color: '#4b5563', kind: 'dinheiro' },
  };
  const EMOJI_GOAL = ['🎯', '🚆', '✈️', '🏖️', '💻', '📱', '🚗', '🏠', '🎓', '🛟', '🎁', '💍', '🎸', '📷'];
  const EMOJI_CAT = ['🛒', '☕', '🍕', '🎬', '🎮', '👕', '🐶', '📚', '💡', '📶', '🧴', '⚽', '🎁', '🔧', '🧾', '💰'];

  const field = (label, control, hint) => h('div', { class: 'fld' }, h('label', { for: control.id }, label), control, hint ? h('small', null, hint) : null);
  const input = (o) =>
    h('input', {
      id: o.id || fid(), type: o.type || 'text', value: o.value == null ? '' : o.value, placeholder: o.ph || '', inputmode: o.mode || null, maxlength: o.max || null, autocomplete: 'off', min: o.min || null, 'aria-label': o.aria || null, oninput: o.oninput || null,
    });
  const money = (cents, ph, oninput) => input({ mode: 'decimal', ph: ph || '0,00', value: cents ? U.plain(cents) : '', oninput: oninput });
  const select = (opts, value) => h('select', { id: fid() }, opts.map((o) => h('option', { value: o.v, selected: o.v === value }, o.label)));
  const errBox = () => h('p', { class: 'form-err', role: 'alert' });
  const showErr = (el, msg) => {
    el.textContent = msg;
    el.classList.add('on');
  };

  function chips(opts, value, onchange, cls) {
    let cur = value;
    const el = h('div', { class: 'chips ' + (cls || ''), role: 'radiogroup' });
    const paint = () =>
      el.replaceChildren.apply(
        el,
        opts.map((o) =>
          h('button', { type: 'button', role: 'radio', 'aria-checked': String(cur === o.v), class: 'chip-opt' + (cur === o.v ? ' on' : ''), style: o.color ? { '--c': o.color } : null, onclick: () => { cur = o.v; paint(); if (onchange) onchange(cur); } }, o.dot ? h('i', { class: 'sw', style: { background: o.color } }) : null, o.emoji ? o.emoji + ' ' : '', o.label)
        )
      );
    paint();
    return { el: el, get: () => cur, set: (v) => { cur = v; paint(); }, setOptions: (o) => { opts = o; paint(); } };
  }
  const segCtl = (opts, value, onchange) => {
    let cur = value;
    const el = h('div', { class: 'seg', role: 'tablist' });
    const paint = () =>
      el.replaceChildren.apply(
        el,
        opts.map((o) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(cur === o.v), class: cur === o.v ? 'on' : '', onclick: () => { cur = o.v; paint(); if (onchange) onchange(cur); } }, o.label))
      );
    paint();
    return { el: el, get: () => cur, set: (v) => { cur = v; paint(); } };
  };
  const swatches = (value, onchange) => {
    let cur = value;
    const el = h('div', { class: 'swatches', role: 'radiogroup', 'aria-label': 'Cor' });
    const paint = () =>
      el.replaceChildren.apply(
        el,
        COLORS.map((c) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(cur === c), 'aria-label': 'Cor ' + c, class: 'swatch' + (cur === c ? ' on' : ''), style: { '--c': c }, onclick: () => { cur = c; paint(); if (onchange) onchange(c); } }))
      );
    paint();
    return { el: el, get: () => cur, set: (v) => { cur = v; paint(); } };
  };
  const cardChips = (value, onchange, includeId) => {
    const list = S.core.cards.filter((c) => !c.archived || c.id === includeId);
    return chips(list.map((c) => ({ v: c.id, label: c.name, dot: true, color: c.color })), value, onchange);
  };
  const catChips = (type, value, onchange) => chips(C.catsOf(type).map((c) => ({ v: c.id, label: c.name, emoji: c.emoji, color: c.color })), value, onchange, 'cats');
  const firstChar = (s) => {
    s = String(s || '').trim();
    if (!s) return '';
    try {
      return Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(s))[0].segment;
    } catch (e) {
      return Array.from(s)[0];
    }
  };
  const formEl = (kids, onsubmit) => h('form', { class: 'form', novalidate: true, onsubmit: (e) => { e.preventDefault(); onsubmit(); } }, kids);
  const submitRow = (label, extra) => h('div', { class: 'row gap form-actions' }, extra || null, h('button', { class: 'btn primary grow', type: 'submit' }, label));
  const focusSoon = (el) => setTimeout(() => { try { el.focus(); } catch (e) { /* sem foco */ } }, 320);
  const typeLabel = { exp: 'Despesa', inc: 'Receita', tr: 'Transferência' };

  /* ---------- movimento ---------- */
  F.openTx = (id, preset) => {
    const ex = id ? St.getTx(id) : null;
    if (id && !ex) return;
    if (ex && (ex.type === 'goal' || ex.type === 'adj')) return txDetail(ex);
    const cards = C.activeCards();
    if (!cards.length) {
      UI.toast('Adiciona primeiro um cartão.');
      return F.openCardForm();
    }
    const last = C.all()[0];
    const lc = last && C.card(last.cardId);
    const defCard = lc && !lc.archived ? lc.id : cards[0].id;
    const f = ex
      ? { type: ex.type, date: ex.date, cardId: ex.cardId, toCardId: ex.toCardId || '', catId: ex.catId || '', repeat: 'none' }
      : Object.assign({ type: 'exp', date: U.today(), cardId: defCard, toCardId: '', catId: '', repeat: 'none' }, preset || {});
    if (f.type === 'tr' && (!f.toCardId || f.toCardId === f.cardId)) {
      const other = cards.find((c) => c.id !== f.cardId);
      f.toCardId = other ? other.id : '';
    }
    const err = errBox();
    const amount = money(ex ? ex.amount : 0, '0,00', () => hint());
    amount.classList.add('amount-input');
    amount.setAttribute('aria-label', 'Valor em euros');
    const date = input({ type: 'date', value: f.date });
    const note = input({ ph: 'Descrição (opcional)', value: ex ? ex.note || '' : '', max: 80 });
    const hintEl = h('p', { class: 'hint-ru' });
    const dyn = h('div', { class: 'stack tight' });
    let catC;
    let fromC;
    let toC;
    let repSel;

    const hint = () => {
      hintEl.textContent = '';
      const ru = S.core.prefs.roundup;
      if (ex || f.type !== 'exp' || !ru.on || !C.goal(ru.goalId)) return;
      const c = U.parseCents(amount.value);
      if (c > 0 && C.roundupAmount(c) > 0) hintEl.textContent = '🪙 ' + U.eur(C.roundupAmount(c)) + ' vão para «' + C.goal(ru.goalId).name + '».';
    };

    const drawDyn = () => {
      dyn.replaceChildren();
      if (f.type === 'tr') {
        fromC = cardChips(f.cardId, (v) => {
          f.cardId = v;
        }, f.cardId);
        toC = cardChips(f.toCardId, (v) => {
          f.toCardId = v;
        }, f.toCardId);
        dyn.appendChild(h('div', { class: 'fld' }, h('span', { class: 'lbl' }, 'De'), fromC.el));
        dyn.appendChild(h('div', { class: 'fld' }, h('span', { class: 'lbl' }, 'Para'), toC.el));
      } else {
        const list = C.catsOf(f.type);
        if (!list.some((c) => c.id === f.catId)) f.catId = list.length ? list[0].id : '';
        catC = catChips(f.type, f.catId, (v) => {
          f.catId = v;
        });
        dyn.appendChild(h('div', { class: 'fld' }, h('span', { class: 'lbl' }, 'Categoria'), catC.el));
        fromC = cardChips(f.cardId, (v) => {
          f.cardId = v;
        }, f.cardId);
        dyn.appendChild(h('div', { class: 'fld' }, h('span', { class: 'lbl' }, f.type === 'inc' ? 'Entra em' : 'Paga com'), fromC.el));
      }
    };
    drawDyn();
    const typeSeg = ex
      ? h('p', { class: 'type-fixed' }, typeLabel[ex.type] + (ex.recId ? ' · lançamento automático' : '') + (ex.debtId ? ' · pagamento de dívida' : ''))
      : segCtl([{ v: 'exp', label: 'Despesa' }, { v: 'inc', label: 'Receita' }, { v: 'tr', label: 'Transferência' }], f.type, (v) => {
          f.type = v;
          if (v === 'tr' && (!f.toCardId || f.toCardId === f.cardId)) {
            const o = cards.find((c) => c.id !== f.cardId);
            f.toCardId = o ? o.id : '';
          }
          drawDyn();
          drawRep();
          hint();
        }).el;
    const repBox = h('div');
    const drawRep = () => {
      repBox.replaceChildren();
      if (ex || f.type === 'tr') return;
      repSel = select([{ v: 'none', label: 'Não repetir' }, { v: 'monthly', label: 'Repetir todos os meses' }, { v: 'weekly', label: 'Repetir todas as semanas' }, { v: 'yearly', label: 'Repetir todos os anos' }], f.repeat);
      repSel.addEventListener('change', () => (f.repeat = repSel.value));
      repBox.appendChild(field('Repetição', repSel));
    };
    drawRep();
    const del = ex ? UI.btn('Apagar', 'danger', () => {
      const removed = Act.deleteTx(ex.id);
      sh.close();
      if (removed) UI.toast('Movimento apagado', { label: 'Desfazer', run: () => Act.restore(removed) });
    }) : null;

    const form = formEl([typeSeg, h('div', { class: 'fld' }, h('label', { for: amount.id }, 'Valor (€)'), amount), hintEl, dyn, field('Data', date), field('Descrição', note), repBox, err, submitRow(ex ? 'Guardar alterações' : 'Guardar', del)], () => {
      const cents = U.parseCents(amount.value);
      if (!(cents > 0)) return showErr(err, 'Indica um valor maior que zero, por exemplo 12,50.');
      if (!U.validDate(date.value)) return showErr(err, 'Escolhe uma data válida.');
      if (!C.card(f.cardId)) return showErr(err, 'Escolhe um cartão.');
      if (f.type === 'tr') {
        if (!C.card(f.toCardId) || f.toCardId === f.cardId) return showErr(err, 'Escolhe dois cartões diferentes.');
      } else if (!f.catId) return showErr(err, 'Escolhe uma categoria.');
      const saved = Act.saveTx({ type: f.type, date: date.value, amount: cents, cardId: f.cardId, toCardId: f.toCardId, catId: f.catId, note: note.value, repeat: f.repeat }, ex && ex.id);
      sh.close();
      const mk = U.mk(saved.date);
      if (S.ui.month !== mk && (S.ui.tab === 'home' || S.ui.tab === 'movs')) {
        S.ui.month = mk;
        B.emit();
      }
      UI.toast((ex ? typeLabel[saved.type] + ' atualizada' : typeLabel[saved.type] + ' de ' + U.eur(cents) + ' guardada') + (!ex && f.repeat !== 'none' && saved.type !== 'tr' ? ' e repetida' : ''));
    });
    const sh = UI.sheet({ title: ex ? 'Editar movimento' : 'Novo movimento', body: form, tall: true });
    if (!ex) focusSoon(amount);
  };

  function txDetail(t) {
    const i = UI.txInfo(t);
    const sh = UI.sheet({
      title: i.title,
      body: h('div', { class: 'stack' }, h('div', { class: 'row gap' }, UI.catDot(i.emoji, i.color), h('div', null, h('b', { class: 'num' }, i.text), h('div', { class: 'muted' }, U.dateLong(t.date) + ' · ' + i.sub))), t.parent ? h('p', { class: 'note' }, 'Criado pelo cofrinho a partir de uma despesa. Apaga a despesa para o remover também.') : null, UI.btn('Apagar movimento', 'danger', () => {
        const removed = Act.deleteTx(t.id);
        sh.close();
        if (removed) UI.toast('Movimento apagado', { label: 'Desfazer', run: () => Act.restore(removed) });
      })),
    });
  }

  F.openTransfer = (from) => F.openTx(null, from ? { type: 'tr', cardId: from } : { type: 'tr' });

  /* ---------- cartão: detalhe ---------- */
  F.openCard = (id) => {
    UI.sheet({
      title: 'Cartão',
      tall: true,
      render: () => {
        const card = C.card(id);
        if (!card) return h('p', { class: 'muted' }, 'Este cartão já não existe.');
        const bal = C.cardBalance(id);
        const mk = S.ui.month;
        let inn = 0;
        let out = 0;
        (S.tx[mk] || []).forEach((t) => {
          const d = C.delta(t, id);
          if (d > 0) inn += d;
          else out -= d;
        });
        const txs = C.all().filter((t) => t.date <= U.today() && (t.cardId === id || t.toCardId === id)).slice(0, 12);
        return h('div', { class: 'stack' },
          UI.tile(card, bal, { wide: true, static: true }),
          h('div', { class: 'row gap wrap' }, UI.btn('Acertar saldo', 'small primary', () => F.openAdjust(id)), card.archived ? null : UI.btn('Transferir', 'small', () => F.openTransfer(id)), UI.btn('Editar', 'small', () => F.openCardForm(id))),
          h('div', { class: 'stats tight' }, h('div', { class: 'stat' }, h('span', null, 'Entrou · ' + U.monthShort(mk)), h('b', { class: 'num inc' }, U.money(inn))), h('div', { class: 'stat' }, h('span', null, 'Saiu · ' + U.monthShort(mk)), h('b', { class: 'num' }, U.money(out)))),
          h('div', { class: 'card' }, h('strong', null, 'Saldo nos últimos 60 dias'), Ch.area(C.balanceSeries(id, 60), { label: 'Saldo de ' + card.name })),
          h('div', null, h('div', { class: 'sec-head' }, h('h2', null, 'Movimentos'), txs.length ? h('button', { class: 'link-btn', type: 'button', onclick: () => { S.ui.filter = { type: 'all', card: id, cat: '', q: '' }; UI.go('movs'); } }, 'Ver todos') : null), txs.length ? h('div', { class: 'card list' }, txs.map((t) => UI.txRow(t, { date: true }))) : h('p', { class: 'muted pad' }, 'Sem movimentos neste cartão.'))
        );
      },
    });
  };

  /* ---------- cartão: criar/editar ---------- */
  F.openCardForm = (id, presetKey) => {
    const ex = id ? C.card(id) : null;
    const err = errBox();
    const pre = presetKey && BANKS[presetKey] ? BANKS[presetKey] : null;
    const st = { bank: ex ? ex.bank || '' : presetKey || '', color: ex ? ex.color : pre ? pre.color : COLORS[0], kind: ex ? ex.kind : pre ? pre.kind : 'debito' };
    const name = input({ ph: 'Ex.: Santander', value: ex ? ex.name : pre ? pre.name : '', max: 30 });
    const kindC = segCtl([{ v: 'debito', label: 'Débito' }, { v: 'credito', label: 'Crédito' }, { v: 'poupanca', label: 'Poupança' }, { v: 'dinheiro', label: 'Dinheiro' }], st.kind, (v) => {
      st.kind = v;
      limitBox.style.display = v === 'credito' ? '' : 'none';
    });
    const colorC = swatches(st.color, (c) => (st.color = c));
    const last4 = input({ mode: 'numeric', ph: '1234', value: ex ? ex.last4 : '', max: 4 });
    const bal = money(0, '0,00');
    const limit = money(ex ? ex.limit : 0, '0,00');
    const limitBox = h('div', { style: { display: st.kind === 'credito' ? '' : 'none' } }, field('Limite do cartão (€)', limit));
    let archive = ex ? !!ex.archived : false;
    const presetChips = chips(Object.keys(BANKS).map((k) => ({ v: k, label: BANKS[k].name, dot: true, color: BANKS[k].color })), st.bank, (k) => {
      const b = BANKS[k];
      const prev = BANKS[st.bank];
      if (!name.value.trim() || (prev && name.value === prev.name)) name.value = b.name;
      st.bank = k;
      st.color = b.color;
      colorC.set(b.color);
      st.kind = b.kind;
      kindC.set(b.kind);
      limitBox.style.display = 'none';
    });
    const del = ex
      ? UI.btn(Act.cardHasTx(ex.id) ? 'Arquivar' : 'Apagar', 'danger', async () => {
          if (Act.cardHasTx(ex.id)) {
            Act.updateCard(ex.id, { archived: !ex.archived });
            sh.close();
            UI.toast(ex.archived ? 'Cartão reativado' : 'Cartão arquivado. Os movimentos ficam guardados.');
          } else if (await UI.confirm({ title: 'Apagar cartão?', text: 'O cartão ainda não tem movimentos. Os lançamentos recorrentes associados ficam em pausa.', ok: 'Apagar', danger: true })) {
            Act.deleteCard(ex.id);
            sh.close();
          }
        })
      : null;
    const kids = [];
    if (!ex) kids.push(h('div', { class: 'fld' }, h('span', { class: 'lbl' }, 'Banco'), presetChips.el));
    kids.push(field('Nome', name), h('div', { class: 'fld' }, h('span', { class: 'lbl' }, 'Cor'), colorC.el), h('div', { class: 'fld' }, h('span', { class: 'lbl' }, 'Tipo'), kindC.el), field('Últimos 4 dígitos (opcional)', last4), limitBox);
    if (!ex) kids.push(field('Saldo atual (€)', bal, 'Podes usar valores negativos, por exemplo -120,00.'));
    else kids.push(h('p', { class: 'note' }, 'Saldo atual ' + U.eur(C.cardBalance(ex.id)) + '. Para o corrigir usa «Acertar saldo» no detalhe do cartão.'));
    kids.push(err, submitRow(ex ? 'Guardar' : 'Adicionar cartão', del));
    const sh = UI.sheet({
      title: ex ? 'Editar cartão' : 'Novo cartão',
      tall: true,
      body: formEl(kids, () => {
        const nm = name.value.trim();
        if (!nm) return showErr(err, 'Dá um nome ao cartão.');
        if (!/^\d{0,4}$/.test(last4.value.trim())) return showErr(err, 'Os últimos dígitos são só números (até 4).');
        let b = 0;
        if (!ex && bal.value.trim()) {
          b = U.parseCents(bal.value);
          if (isNaN(b)) return showErr(err, 'O saldo não é um valor válido. Exemplo: 1250,40.');
        }
        let lm = 0;
        if (st.kind === 'credito' && limit.value.trim()) {
          lm = U.parseCents(limit.value);
          if (isNaN(lm) || lm < 0) return showErr(err, 'O limite não é um valor válido.');
        }
        if (ex) {
          Act.updateCard(ex.id, { name: nm, bank: st.bank, color: st.color, kind: st.kind, last4: last4.value.trim(), limit: lm });
          UI.toast('Cartão atualizado');
        } else {
          Act.addCard({ name: nm, bank: st.bank, color: st.color, kind: st.kind, last4: last4.value.trim(), balance: b, limit: lm });
          UI.toast('Cartão «' + nm + '» adicionado');
        }
        sh.close();
      }),
    });
    if (!ex) focusSoon(bal);
  };

  F.openAdjust = (cardId) => {
    const card = C.card(cardId);
    if (!card) return;
    const cur = C.cardBalance(cardId);
    const err = errBox();
    const v = money(cur, U.plain(cur), () => preview());
    v.value = U.plain(cur);
    const pv = h('p', { class: 'note' });
    const preview = () => {
      const c = U.parseCents(v.value);
      pv.textContent = isNaN(c) ? '' : c === cur ? 'Já está certo.' : 'Vou criar um acerto de ' + U.signedMoney(c - cur) + ' para o saldo ficar em ' + U.eur(c) + '.';
    };
    preview();
    const sh = UI.sheet({
      title: 'Acertar saldo · ' + card.name,
      body: formEl([h('p', { class: 'note' }, 'Escreve o saldo que o banco mostra agora. Os movimentos anteriores mantêm-se.'), field('Saldo real (€)', v), pv, err, submitRow('Acertar')], () => {
        const c = U.parseCents(v.value);
        if (isNaN(c)) return showErr(err, 'Indica um valor válido, por exemplo 1250,40.');
        const t = Act.adjust(cardId, c);
        sh.close();
        UI.toast(t ? 'Saldo acertado em ' + U.eur(c) : 'O saldo já estava certo');
      }),
    });
    focusSoon(v);
  };

  /* ---------- metas ---------- */
  F.openGoalForm = (id) => {
    const ex = id ? C.goal(id) : null;
    const err = errBox();
    let emoji = ex ? ex.emoji : '🎯';
    const name = input({ ph: 'Ex.: Interrail no verão', value: ex ? ex.name : '', max: 40 });
    const target = money(ex ? ex.target : 0, '800,00');
    const initial = money(ex ? ex.initial || 0 : 0, '0,00');
    const deadline = input({ type: 'date', value: ex && ex.deadline ? ex.deadline : '' });
    const em = chips(EMOJI_GOAL.map((e) => ({ v: e, label: e })), emoji, (v) => (emoji = v), 'emoji');
    const del = ex ? UI.btn('Apagar', 'danger', async () => {
      if (await UI.confirm({ title: 'Apagar meta?', text: 'Os depósitos desta meta voltam ao saldo dos cartões de onde saíram.', ok: 'Apagar', danger: true })) {
        Act.deleteGoal(ex.id);
        sh.close();
      }
    }) : null;
    const sh = UI.sheet({
      title: ex ? 'Editar meta' : 'Nova meta',
      tall: true,
      body: formEl([field('Nome', name), h('div', { class: 'fld' }, h('span', { class: 'lbl' }, 'Ícone'), em.el), field('Objetivo (€)', target), field('Já tenho guardado (€)', initial, 'Dinheiro que já juntaste fora dos teus cartões.'), field('Data limite (opcional)', deadline), err, submitRow(ex ? 'Guardar' : 'Criar meta', del)], () => {
        const nm = name.value.trim();
        const tg = U.parseCents(target.value);
        const ini = initial.value.trim() ? U.parseCents(initial.value) : 0;
        if (!nm) return showErr(err, 'Dá um nome à meta.');
        if (!(tg > 0)) return showErr(err, 'Indica o valor do objetivo.');
        if (isNaN(ini) || ini < 0) return showErr(err, 'O valor já guardado não é válido.');
        if (deadline.value && !U.validDate(deadline.value)) return showErr(err, 'A data limite não é válida.');
        Act.saveGoal({ name: nm, emoji: emoji, target: tg, initial: ini, deadline: deadline.value || null }, ex && ex.id);
        sh.close();
        UI.toast(ex ? 'Meta atualizada' : 'Meta criada');
      }),
    });
    if (!ex) focusSoon(name);
  };

  F.openGoalMove = (goalId, dir) => {
    const gl = C.goal(goalId);
    if (!gl) return;
    if (!C.activeCards().length) return UI.toast('Adiciona primeiro um cartão.');
    const saved = C.goalSaved(gl);
    const err = errBox();
    const last = C.all()[0];
    const def = last && C.card(last.cardId) && !C.card(last.cardId).archived ? last.cardId : C.activeCards()[0].id;
    let cardId = def;
    const amount = money(0);
    amount.classList.add('amount-input');
    const cc = cardChips(cardId, (v) => (cardId = v));
    const date = input({ type: 'date', value: U.today() });
    const dep = dir > 0;
    const sh = UI.sheet({
      title: (dep ? 'Depositar em ' : 'Levantar de ') + gl.name,
      body: formEl([h('p', { class: 'note' }, 'Guardado: ' + U.money(saved) + ' de ' + U.money(gl.target)), field('Valor (€)', amount), h('div', { class: 'fld' }, h('span', { class: 'lbl' }, dep ? 'Sai de' : 'Volta para'), cc.el), field('Data', date), err, submitRow(dep ? 'Depositar' : 'Levantar')], () => {
        const c = U.parseCents(amount.value);
        if (!(c > 0)) return showErr(err, 'Indica um valor maior que zero.');
        if (!dep && c > saved) return showErr(err, 'Só tens ' + U.eur(saved) + ' nesta meta.');
        if (!U.validDate(date.value)) return showErr(err, 'Escolhe uma data válida.');
        Act.moveGoal(goalId, dep ? c : -c, cardId, date.value);
        sh.close();
        UI.toast((dep ? 'Depositaste ' : 'Levantaste ') + U.eur(c) + (dep ? ' em ' : ' de ') + gl.name);
      }),
    });
    focusSoon(amount);
  };

  /* ---------- recorrentes ---------- */
  F.openRecurring = (id) => {
    const ex = id ? S.core.recurring.find((r) => r.id === id) : null;
    const cards = C.activeCards();
    if (!ex && !cards.length) return UI.toast('Adiciona primeiro um cartão.');
    const f = ex ? { type: ex.type, catId: ex.catId, cardId: ex.cardId, freq: ex.freq } : { type: 'exp', catId: '', cardId: cards[0].id, freq: 'monthly' };
    const err = errBox();
    const title = input({ ph: 'Ex.: Renda, Spotify, Mesada', value: ex ? ex.title : '', max: 40 });
    const amount = money(ex ? ex.amount : 0);
    const start = input({ type: 'date', value: ex ? ex.start : U.today() });
    const end = input({ type: 'date', value: ex && ex.end ? ex.end : '' });
    const freq = select(Object.keys(C.FREQ).map((k) => ({ v: k, label: C.FREQ[k] })), f.freq);
    freq.addEventListener('change', () => (f.freq = freq.value));
    const catBox = h('div', { class: 'fld' });
    const drawCats = () => {
      const list = C.catsOf(f.type);
      if (!list.some((c) => c.id === f.catId)) f.catId = list.length ? list[0].id : '';
      catBox.replaceChildren(h('span', { class: 'lbl' }, 'Categoria'), catChips(f.type, f.catId, (v) => (f.catId = v)).el);
    };
    drawCats();
    const typeSeg = segCtl([{ v: 'exp', label: 'Despesa' }, { v: 'inc', label: 'Receita' }], f.type, (v) => {
      f.type = v;
      drawCats();
    });
    const cc = cardChips(f.cardId, (v) => (f.cardId = v), f.cardId);
    const del = ex ? UI.btn('Apagar', 'danger', async () => {
      if (await UI.confirm({ title: 'Apagar lançamento?', text: 'Os movimentos já lançados ficam como estão. Só deixa de lançar novos.', ok: 'Apagar', danger: true })) {
        Act.deleteRecurring(ex.id);
        sh.close();
      }
    }) : null;
    const sh = UI.sheet({
      title: ex ? 'Editar lançamento' : 'Novo lançamento automático',
      tall: true,
      body: formEl([typeSeg.el, field('Nome', title), field('Valor (€)', amount), catBox, h('div', { class: 'fld' }, h('span', { class: 'lbl' }, 'Cartão'), cc.el), field('Frequência', freq), field('Primeira data', start, 'Se a data já passou, os lançamentos em atraso entram agora.'), field('Termina em (opcional)', end), err, submitRow(ex ? 'Guardar' : 'Criar', del)], () => {
        const nm = title.value.trim();
        const c = U.parseCents(amount.value);
        if (!nm) return showErr(err, 'Dá um nome ao lançamento.');
        if (!(c > 0)) return showErr(err, 'Indica um valor maior que zero.');
        if (!U.validDate(start.value)) return showErr(err, 'Escolhe a primeira data.');
        if (end.value && (!U.validDate(end.value) || end.value < start.value)) return showErr(err, 'A data final tem de ser depois da primeira.');
        if (!f.catId || !C.card(f.cardId)) return showErr(err, 'Escolhe categoria e cartão.');
        const rec = Act.saveRecurring({ title: nm, type: f.type, amount: c, cardId: f.cardId, catId: f.catId, freq: f.freq, start: start.value, end: end.value || null }, ex && ex.id);
        sh.close();
        UI.toast(ex ? 'Lançamento atualizado' : 'Lançamento criado' + (rec && rec.lastRun && rec.lastRun >= rec.start ? '' : ''));
      }),
    });
    if (!ex) focusSoon(title);
  };

  /* ---------- orçamentos ---------- */
  F.openBudget = (target) => {
    if (target === 'pick') {
      const sh = UI.sheet({
        title: 'Novo limite por categoria',
        body: h('div', { class: 'card list' }, C.catsOf('exp').map((c) => h('button', { class: 'row-tx', type: 'button', onclick: () => { sh.close(); F.openBudget(c.id); } }, UI.catDot(c.emoji, c.color), h('span', { class: 'rt-main' }, h('span', { class: 'rt-title' }, c.name), S.core.budgets.byCat[c.id] ? h('span', { class: 'rt-sub' }, 'Limite atual ' + U.money(S.core.budgets.byCat[c.id])) : null), UI.icon('fwd', 18)))),
      });
      return;
    }
    const isTotal = target === 'total';
    const cat = isTotal ? null : C.cat(target, 'exp');
    const cur = isTotal ? S.core.budgets.total || 0 : S.core.budgets.byCat[target] || 0;
    const st = C.monthStats(S.ui.month);
    const spent = isTotal ? st.exp : st.byCat[target] || 0;
    const err = errBox();
    const v = money(cur, isTotal ? '900,00' : '100,00');
    const rm = cur > 0 ? UI.btn('Remover limite', 'danger', () => {
      isTotal ? Act.setBudgetTotal(0) : Act.setBudgetCat(target, 0);
      sh.close();
      UI.toast('Limite removido');
    }) : null;
    const sh = UI.sheet({
      title: isTotal ? 'Orçamento total do mês' : 'Limite · ' + cat.name,
      body: formEl([h('p', { class: 'note' }, 'Em ' + U.monthName(S.ui.month).toLowerCase() + ' já gastaste ' + U.money(spent) + (isTotal ? '.' : ' nesta categoria.')), field('Limite mensal (€)', v), err, submitRow('Guardar', rm)], () => {
        const c = U.parseCents(v.value);
        if (!(c > 0)) return showErr(err, 'Indica um limite maior que zero, por exemplo 250.');
        isTotal ? Act.setBudgetTotal(c) : Act.setBudgetCat(target, c);
        sh.close();
        UI.toast('Limite guardado');
      }),
    });
    focusSoon(v);
  };

  /* ---------- categorias ---------- */
  F.openCatForm = (id, type) => {
    const ex = id ? S.core.cats.find((c) => c.id === id) : null;
    const f = { type: ex ? ex.type : type || 'exp', color: ex ? ex.color : COLORS[2], fun: ex ? !!ex.fun : false };
    const err = errBox();
    const name = input({ ph: 'Ex.: Animais', value: ex ? ex.name : '', max: 24 });
    const emoji = input({ ph: '🙂', value: ex ? ex.emoji : '', max: 8 });
    emoji.classList.add('emoji-input');
    const sug = chips(EMOJI_CAT.map((e) => ({ v: e, label: e })), '', (v) => (emoji.value = v), 'emoji');
    const colorC = swatches(f.color, (c) => (f.color = c));
    const funBox = h('div', { class: 'row between fun-row' }, h('span', null, 'Conta como gasto supérfluo', h('small', { class: 'block muted' }, 'Entra nos dias seguidos sem gastos.')));
    const funSw = () => funBox.replaceChildren(h('span', null, 'Conta como gasto supérfluo', h('small', { class: 'block muted' }, 'Entra nos dias seguidos sem gastos.')), UI.switch(f.fun, 'Gasto supérfluo', (v) => { f.fun = v; funSw(); }));
    funSw();
    const typeC = ex ? null : segCtl([{ v: 'exp', label: 'Despesa' }, { v: 'inc', label: 'Receita' }], f.type, (v) => {
      f.type = v;
      funBox.style.display = v === 'exp' ? '' : 'none';
    });
    funBox.style.display = f.type === 'exp' ? '' : 'none';
    const canDel = ex && C.catsOf(ex.type).length > 1;
    const del = canDel ? UI.btn('Apagar', 'danger', async () => {
      if (await UI.confirm({ title: 'Apagar categoria?', text: 'Os movimentos desta categoria passam para «' + (ex.type === 'exp' ? 'Outros' : 'Extra') + '» ou outra categoria do mesmo tipo.', ok: 'Apagar', danger: true })) {
        Act.deleteCat(ex.id);
        sh.close();
      }
    }) : null;
    const sh = UI.sheet({
      title: ex ? 'Editar categoria' : 'Nova categoria',
      tall: true,
      body: formEl([typeC ? typeC.el : null, field('Nome', name), h('div', { class: 'fld' }, h('label', { for: emoji.id }, 'Ícone (emoji)'), emoji, sug.el), h('div', { class: 'fld' }, h('span', { class: 'lbl' }, 'Cor'), colorC.el), funBox, err, submitRow(ex ? 'Guardar' : 'Criar categoria', del)], () => {
        const nm = name.value.trim();
        const em = firstChar(emoji.value);
        if (!nm) return showErr(err, 'Dá um nome à categoria.');
        if (!em) return showErr(err, 'Escolhe um ícone.');
        Act.saveCat({ name: nm, emoji: em, color: f.color, type: f.type, fun: f.type === 'exp' ? f.fun : false }, ex && ex.id);
        sh.close();
        UI.toast(ex ? 'Categoria atualizada' : 'Categoria criada');
      }),
    });
    if (!ex) focusSoon(name);
  };

  /* ---------- dívidas ---------- */
  F.openDebtForm = (id, dir) => {
    const ex = id ? S.core.debts.find((d) => d.id === id) : null;
    const f = { dir: ex ? ex.dir || 'in' : dir || 'in' };
    const paid = ex ? C.debtPaid(ex) : 0;
    const err = errBox();
    const who = input({ ph: 'Ex.: João', value: ex ? ex.who : '', max: 40 });
    const amount = money(ex ? ex.amount : 0);
    const date = input({ type: 'date', value: ex ? ex.date : U.today() });
    const due = input({ type: 'date', value: ex && ex.due ? ex.due : '' });
    const note = input({ ph: 'Ex.: jantar de anos', value: ex ? ex.note || '' : '', max: 80 });
    const quick = h('div', { class: 'chips' }, [['+7 dias', () => U.addDays(U.today(), 7)], ['+30 dias', () => U.addDays(U.today(), 30)], ['Fim do mês', () => U.mk(U.today()) + '-' + U.pad(U.dim(U.mk(U.today())))], ['Sem prazo', () => '']].map((q) => h('button', { type: 'button', class: 'chip-opt', onclick: () => (due.value = q[1]()) }, q[0])));
    const dirC = ex ? null : segCtl([{ v: 'in', label: 'Alguém me deve' }, { v: 'out', label: 'Eu devo' }], f.dir, (v) => {
      f.dir = v;
      who.placeholder = v === 'in' ? 'Quem te deve?' : 'A quem deves?';
    });
    who.placeholder = f.dir === 'in' ? 'Quem te deve?' : 'A quem deves?';
    const del = ex ? UI.btn('Apagar', 'danger', async () => {
      if (await UI.confirm({ title: 'Apagar dívida?', text: 'Os pagamentos já registados ficam nos teus movimentos.', ok: 'Apagar', danger: true })) {
        Act.deleteDebt(ex.id);
        UI.closeAll();
      }
    }) : null;
    const sh = UI.sheet({
      title: ex ? 'Editar dívida' : f.dir === 'out' ? 'Nova dívida minha' : 'Alguém me deve',
      tall: true,
      body: formEl([dirC ? dirC.el : null, field('Pessoa', who), field('Valor total (€)', amount, paid > 0 ? 'Já foram pagos ' + U.eur(paid) + '.' : null), field('Data', date), field('Prazo (opcional)', due), quick, field('Nota (opcional)', note), err, submitRow(ex ? 'Guardar' : 'Registar', del)], () => {
        const nm = who.value.trim();
        const c = U.parseCents(amount.value);
        if (!nm) return showErr(err, 'Indica o nome da pessoa.');
        if (!(c > 0)) return showErr(err, 'Indica um valor maior que zero.');
        if (c < paid) return showErr(err, 'O valor não pode ser menor do que já foi pago (' + U.eur(paid) + ').');
        if (!U.validDate(date.value)) return showErr(err, 'Escolhe uma data válida.');
        if (due.value && !U.validDate(due.value)) return showErr(err, 'O prazo não é uma data válida.');
        Act.saveDebt({ who: nm, dir: f.dir, amount: c, date: date.value, due: due.value || null, note: note.value.trim() }, ex && ex.id);
        sh.close();
        UI.toast(ex ? 'Dívida atualizada' : 'Dívida registada');
      }),
    });
    if (!ex) focusSoon(who);
  };

  F.openDebt = (id) => {
    UI.sheet({
      title: 'Dívida',
      tall: true,
      render: () => {
        const d = S.core.debts.find((x) => x.id === id);
        if (!d) return h('p', { class: 'muted' }, 'Esta dívida já não existe.');
        const left = C.debtLeft(d);
        const paid = C.debtPaid(d);
        const due = UI.dueLabel(d);
        const stt = C.debtStatus(d);
        const isIn = d.dir !== 'out';
        const pays = (d.payments || []).slice().sort((a, b) => (a.date < b.date ? 1 : -1));
        return h('div', { class: 'stack' },
          h('div', { class: 'row gap' }, h('span', { class: 'avatar big ' + (isIn ? '' : 'out'), 'aria-hidden': 'true' }, (d.who || '?').trim().charAt(0).toUpperCase()), h('div', null, h('strong', { class: 'big-t' }, d.who), h('div', { class: 'muted' }, (isIn ? 'Deve-te' : 'Deves a esta pessoa') + (d.note ? ' · ' + d.note : '')))),
          h('div', { class: 'stats' }, h('div', { class: 'stat' }, h('span', null, 'Total'), h('b', { class: 'num' }, U.money(d.amount))), h('div', { class: 'stat' }, h('span', null, isIn ? 'Recebido' : 'Pago'), h('b', { class: 'num inc' }, U.money(paid))), h('div', { class: 'stat' }, h('span', null, 'Em falta'), h('b', { class: 'num' }, U.money(left)))),
          UI.bar(d.amount ? paid / d.amount : 0, ''),
          h('p', { class: 'row gap center' }, h('em', { class: 'chip-soft ' + (stt === 'paid' ? '' : due.cls) }, stt === 'paid' ? 'Liquidada' : due.text), h('span', { class: 'muted small-t' }, 'Desde ' + U.dateShort(d.date))),
          h('div', { class: 'row gap wrap' }, left > 0 ? UI.btn(isIn ? 'Registar pagamento recebido' : 'Registar pagamento', 'primary', () => F.openPay(d.id)) : null, UI.btn('Editar', 'ghost', () => F.openDebtForm(d.id))),
          pays.length ? h('div', null, h('div', { class: 'sec-head' }, h('h2', null, 'Pagamentos')), h('div', { class: 'card list' }, pays.map((p) => { const c = C.card(p.cardId); return h('button', { class: 'row-tx', type: 'button', onclick: () => p.txId && St.hasTx(p.txId) && F.openTx(p.txId) }, UI.catDot(isIn ? '↩️' : '💸', '#8a6fd1'), h('span', { class: 'rt-main' }, h('span', { class: 'rt-title' }, U.dateLong(p.date)), h('span', { class: 'rt-sub' }, c ? c.name : '—')), h('span', { class: 'rt-amt num inc' }, (isIn ? '+' : '−') + U.money(p.amount))); }))) : h('p', { class: 'muted' }, 'Ainda sem pagamentos registados.')
        );
      },
    });
  };


  /* ---------- dinheiro físico ---------- */
  const EMOJI_CASH = ['👛', '🏠', '🔐', '🐷', '🎒', '📦', '💼', '🧰'];
  const CASH_PRESETS = [['Carteira', '👛'], ['Em casa', '🏠'], ['Cofre', '🔐'], ['Mealheiro', '🐷']];
  const DENOMS = [
    [50000, '500 €', 'n'], [20000, '200 €', 'n'], [10000, '100 €', 'n'], [5000, '50 €', 'n'], [2000, '20 €', 'n'], [1000, '10 €', 'n'], [500, '5 €', 'n'],
    [200, '2 €', 'm'], [100, '1 €', 'm'], [50, '50 cênt.', 'm'], [20, '20 cênt.', 'm'], [10, '10 cênt.', 'm'], [5, '5 cênt.', 'm'], [2, '2 cênt.', 'm'], [1, '1 cênt.', 'm'],
  ];

  F.openCashForm = (id, presetName) => {
    const ex = id ? S.core.cash.find((x) => x.id === id) : null;
    if (id && !ex) return;
    const err = errBox();
    const name = input({ ph: 'Ex.: Carteira, gaveta, cofre', value: ex ? ex.name : presetName ? presetName[0] : '', max: 30 });
    let emoji = ex ? ex.emoji : presetName ? presetName[1] : '👛';
    let color = ex ? ex.color : '#0a7f5a';
    const em = chips(EMOJI_CASH.map((e) => ({ v: e, label: e })), emoji, (v) => (emoji = v));
    const sw = swatches(color, (v) => (color = v));
    const amount = money(0, '0,00');
    amount.classList.add('amount-input');
    const kids = [field('Nome', name), h('div', { class: 'fld' }, h('span', { class: 'lbl' }, 'Ícone'), em.el), h('div', { class: 'fld' }, h('span', { class: 'lbl' }, 'Cor'), sw.el)];
    if (!ex) kids.push(field('Quanto tens agora (€)', amount, 'Podes contar por notas e moedas depois.'));
    kids.push(err);
    const del = ex ? UI.btn('Apagar', 'danger', async () => {
      if (await UI.confirm({ title: 'Apagar «' + ex.name + '»?', text: 'Remove este local e o histórico. Não dá para desfazer.', ok: 'Apagar', danger: true })) {
        Act.deleteCash(ex.id);
        UI.closeAll();
        UI.toast('«' + ex.name + '» apagado');
      }
    }) : null;
    kids.push(submitRow(ex ? 'Guardar' : 'Criar', del));
    const sh = UI.sheet({
      title: ex ? 'Editar local' : 'Novo local de dinheiro',
      body: formEl(kids, () => {
        const n = name.value.trim();
        if (!n) return showErr(err, 'Dá um nome a este local.');
        const c = ex ? 0 : U.parseCents(amount.value);
        if (!ex && amount.value.trim() && !(c >= 0)) return showErr(err, 'O valor não é válido.');
        const x = Act.saveCash({ name: n, emoji: emoji, color: color, amount: c > 0 ? c : 0 }, ex ? ex.id : null);
        sh.close();
        UI.toast(ex ? 'Guardado' : '«' + x.name + '» criado');
      }),
    });
    focusSoon(name);
  };

  F.openCashMove = (id, sign) => {
    const x = S.core.cash.find((c) => c.id === id);
    if (!x) return;
    const err = errBox();
    const amount = money(0, '0,00');
    amount.classList.add('amount-input');
    const note = input({ ph: sign > 0 ? 'De onde veio? (opcional)' : 'Para quê? (opcional)', max: 60 });
    const sh = UI.sheet({
      title: sign > 0 ? 'Entrou dinheiro' : 'Saiu dinheiro',
      body: formEl([h('p', { class: 'note' }, x.name + ' tem ' + U.money(x.amount || 0) + '.'), field('Valor (€)', amount), field('Nota', note), err, submitRow(sign > 0 ? 'Adicionar' : 'Retirar')], () => {
        const c = U.parseCents(amount.value);
        if (!(c > 0)) return showErr(err, 'Indica um valor maior que zero.');
        if (sign < 0 && c > (x.amount || 0)) return showErr(err, 'Só tens ' + U.eur(x.amount || 0) + ' neste local.');
        Act.moveCash(id, sign * c, note.value.trim());
        sh.close();
        UI.toast((sign > 0 ? 'Entraram ' : 'Saíram ') + U.eur(c) + (sign > 0 ? ' em ' : ' de ') + x.name);
      }),
    });
    focusSoon(amount);
  };

  F.openCashSet = (id) => {
    const x = S.core.cash.find((c) => c.id === id);
    if (!x) return;
    const err = errBox();
    const amount = money(x.amount || 0, '0,00');
    amount.classList.add('amount-input');
    const sh = UI.sheet({
      title: 'Definir o valor certo',
      body: formEl([h('p', { class: 'note' }, 'Usa isto quando já contaste e queres acertar o total de «' + x.name + '».'), field('Valor total (€)', amount), err, submitRow('Guardar')], () => {
        const c = U.parseCents(amount.value);
        if (!(c >= 0) || amount.value.trim() === '') return showErr(err, 'Indica um valor válido.');
        Act.setCash(id, c, 'Acerto do total');
        sh.close();
        UI.toast(x.name + ': ' + U.eur(c));
      }),
    });
    focusSoon(amount);
  };

  F.openCashCount = (id) => {
    const x = S.core.cash.find((c) => c.id === id);
    if (!x) return;
    const counts = {};
    DENOMS.forEach((d) => (counts[d[0]] = Math.max(0, parseInt((x.counts || {})[d[0]], 10) || 0)));
    const total = () => DENOMS.reduce((a, d) => a + d[0] * counts[d[0]], 0);
    const totalEl = h('b', { class: 'num cnt-total' });
    const inputs = {};
    const subs = {};
    const refresh = () => {
      totalEl.textContent = U.eur(total());
      DENOMS.forEach((d) => {
        inputs[d[0]].value = counts[d[0]] ? String(counts[d[0]]) : '';
        subs[d[0]].textContent = counts[d[0]] ? U.eur(d[0] * counts[d[0]]) : '';
      });
    };
    const set = (v, n) => {
      counts[v] = Math.max(0, Math.min(9999, n | 0));
      refresh();
    };
    const row = (d) => {
      const v = d[0];
      inputs[v] = h('input', { type: 'text', inputmode: 'numeric', 'aria-label': 'Quantidade de ' + d[1], placeholder: '0', autocomplete: 'off', oninput: (e) => { counts[v] = Math.max(0, Math.min(9999, parseInt(e.target.value.replace(/\D/g, ''), 10) || 0)); subs[v].textContent = counts[v] ? U.eur(v * counts[v]) : ''; totalEl.textContent = U.eur(total()); }, onblur: () => refresh() });
      subs[v] = h('span', { class: 'cnt-sub num' });
      return h('div', { class: 'cnt-row' + (d[2] === 'n' ? ' note-row' : '') }, h('span', { class: 'cnt-lbl' }, d[1]), h('div', { class: 'cnt-step' }, h('button', { type: 'button', class: 'step', 'aria-label': 'Menos ' + d[1], onclick: () => set(v, counts[v] - 1) }, '−'), inputs[v], h('button', { type: 'button', class: 'step', 'aria-label': 'Mais ' + d[1], onclick: () => set(v, counts[v] + 1) }, '+')), subs[v]);
    };
    const prev = DENOMS.reduce((a, d) => a + d[0] * counts[d[0]], 0);
    const body = h('div', { class: 'stack' },
      prev > 0 && prev !== (x.amount || 0) ? h('p', { class: 'note' }, 'O valor atual (' + U.money(x.amount || 0) + ') é diferente da última contagem. Ao guardar, passa a valer o que contares agora.') : null,
      h('h3', { class: 'cnt-h' }, 'Notas'), h('div', { class: 'cnt-grid' }, DENOMS.filter((d) => d[2] === 'n').map(row)),
      h('h3', { class: 'cnt-h' }, 'Moedas'), h('div', { class: 'cnt-grid' }, DENOMS.filter((d) => d[2] === 'm').map(row)),
      h('div', { class: 'cnt-foot' }, h('div', { class: 'cnt-sum' }, h('span', null, 'Total contado'), totalEl), h('button', { type: 'button', class: 'btn primary', onclick: () => { const t = total(); Act.setCash(id, t, 'Contagem de notas e moedas', Object.assign({}, counts)); sh.close(); UI.toast(x.name + ': ' + U.eur(t)); } }, 'Guardar contagem')));
    const sh = UI.sheet({ title: 'Contar ' + x.name, tall: true, body: body });
    refresh();
  };

  F.openCash = (id) => {
    UI.sheet({
      title: 'Dinheiro físico',
      tall: true,
      render: () => {
        const x = S.core.cash.find((c) => c.id === id);
        if (!x) return h('p', { class: 'muted' }, 'Este local já não existe.');
        const log = (x.log || []).slice(0, 10);
        return h('div', { class: 'stack' },
          h('div', { class: 'row gap' }, UI.catDot(x.emoji, x.color, 'big'), h('div', null, h('strong', { class: 'big-t' }, x.name), h('div', { class: 'muted' }, x.updated ? 'Atualizado ' + U.dateShort(x.updated) : 'Ainda sem valor'))),
          h('div', { class: 'stat' }, h('span', null, 'Tens aqui'), h('b', { class: 'num inc' }, U.money(x.amount || 0))),
          h('div', { class: 'row gap wrap' }, UI.btn('Contar notas e moedas', 'primary', () => F.openCashCount(id))),
          h('div', { class: 'row gap wrap' }, UI.btn('Entrou', 'ghost', () => F.openCashMove(id, 1)), UI.btn('Saiu', 'ghost', () => F.openCashMove(id, -1)), UI.btn('Definir valor', 'ghost', () => F.openCashSet(id)), UI.btn('Editar', 'ghost', () => F.openCashForm(id))),
          log.length ? UI.section('Histórico', null, h('div', { class: 'card list' }, log.map((l) => h('div', { class: 'row-tx static' }, h('span', { class: 'rt-main' }, h('span', { class: 'rt-title' }, l.note || (l.delta >= 0 ? 'Entrou' : 'Saiu')), h('span', { class: 'rt-sub' }, U.dateShort(l.date))), h('span', { class: 'rt-amt num ' + (l.delta >= 0 ? 'inc' : '') }, U.signedMoney(l.delta)))))) : null);
      },
    });
  };
  F.CASH_PRESETS = CASH_PRESETS;

  /* atalho de um toque: marcar a dívida como paga (tudo o que falta) */
  F.openPaid = (debtId) => {
    const d = S.core.debts.find((x) => x.id === debtId);
    if (!d) return;
    if (!C.activeCards().length) return UI.toast('Adiciona primeiro um cartão.');
    const isIn = d.dir !== 'out';
    const left = C.debtLeft(d);
    if (!(left > 0)) return;
    let cardId = C.activeCards()[0].id;
    const lastP = (d.payments || []).slice(-1)[0];
    if (lastP && C.card(lastP.cardId) && !C.card(lastP.cardId).archived) cardId = lastP.cardId;
    const cc = cardChips(cardId, (v) => (cardId = v));
    const sh = UI.sheet({
      title: isIn ? d.who + ' pagou' : 'Pagaste a ' + d.who,
      body: h('div', { class: 'stack' },
        h('div', { class: 'stat' }, h('span', null, isIn ? 'Valor que entra' : 'Valor que sai'), h('b', { class: 'num ' + (isIn ? 'inc' : '') }, U.money(left))),
        h('div', { class: 'fld' }, h('span', { class: 'lbl' }, isIn ? 'Entrou em' : 'Saiu de'), cc.el),
        h('p', { class: 'note' }, isIn ? 'Soma ao saldo do cartão e fica como receita em «Reembolsos», com a data de hoje.' : 'Sai do saldo do cartão, com a data de hoje.'),
        h('div', { class: 'row gap wrap' },
          UI.btn(isIn ? 'Confirmar: pagou tudo' : 'Confirmar: paguei tudo', 'primary', () => {
            Act.receivePayment(debtId, left, cardId, U.today());
            sh.close();
            const card = C.card(cardId);
            UI.toast(isIn ? U.eur(left) + ' de ' + d.who + ' entraram em ' + (card ? card.name : 'cartão') : 'Pagaste ' + U.eur(left) + ' a ' + d.who);
          }),
          UI.btn('Só uma parte', 'ghost', () => { sh.close(); F.openPay(debtId); }))),
    });
  };

  F.openPay = (debtId) => {
    const d = S.core.debts.find((x) => x.id === debtId);
    if (!d) return;
    if (!C.activeCards().length) return UI.toast('Adiciona primeiro um cartão.');
    const isIn = d.dir !== 'out';
    const left = C.debtLeft(d);
    const err = errBox();
    let cardId = C.activeCards()[0].id;
    const lastP = (d.payments || []).slice(-1)[0];
    if (lastP && C.card(lastP.cardId) && !C.card(lastP.cardId).archived) cardId = lastP.cardId;
    const amount = money(left);
    amount.classList.add('amount-input');
    const cc = cardChips(cardId, (v) => (cardId = v));
    const date = input({ type: 'date', value: U.today() });
    const all = h('div', { class: 'chips' }, h('button', { type: 'button', class: 'chip-opt', onclick: () => (amount.value = U.plain(left)) }, 'Tudo (' + U.eur(left) + ')'), left >= 200 ? h('button', { type: 'button', class: 'chip-opt', onclick: () => (amount.value = U.plain(Math.round(left / 2))) }, 'Metade') : null);
    const sh = UI.sheet({
      title: isIn ? d.who + ' pagou' : 'Pagar a ' + d.who,
      body: formEl([h('p', { class: 'note' }, 'Em falta: ' + U.money(left) + '. ' + (isIn ? 'Entra como receita em «Reembolsos».' : 'Sai como despesa.')), field('Valor (€)', amount), all, h('div', { class: 'fld' }, h('span', { class: 'lbl' }, isIn ? 'Entrou em' : 'Saiu de'), cc.el), field('Data', date), err, submitRow('Registar')], () => {
        const c = U.parseCents(amount.value);
        if (!(c > 0)) return showErr(err, 'Indica um valor maior que zero.');
        if (c > left) return showErr(err, 'O valor é maior do que o que falta (' + U.eur(left) + ').');
        if (!U.validDate(date.value)) return showErr(err, 'Escolhe uma data válida.');
        Act.receivePayment(debtId, c, cardId, date.value);
        sh.close();
        const card = C.card(cardId);
        UI.toast(isIn ? U.eur(c) + ' de ' + d.who + ' entraram em ' + (card ? card.name : 'cartão') : 'Pagaste ' + U.eur(c) + ' a ' + d.who);
      }),
    });
    focusSoon(amount);
  };
})(window);
