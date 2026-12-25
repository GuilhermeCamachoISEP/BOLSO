/* Bolso: vistas Planear (orçamento, recorrentes, metas, dívidas) e Definições */
(function (g) {
  'use strict';
  const B = g.B;
  const U = B.U;
  const S = B.S;
  const C = B.C;
  const Act = B.Act;
  const Ch = B.Charts;
  const UI = B.UI;
  const h = U.h;

  UI.switch = (on, label, onchange) =>
    h('button', { class: 'switch' + (on ? ' on' : ''), type: 'button', role: 'switch', 'aria-checked': on ? 'true' : 'false', 'aria-label': label, onclick: () => onchange(!on) }, h('span', null));

  /* ---------- Orçamento ---------- */
  function budgetsTab() {
    const mk = S.ui.month;
    const st = C.monthStats(mk);
    const total = S.core.budgets.total;
    const out = [UI.monthBar()];
    const pct = total > 0 ? st.exp / total : 0;
    const state = C.budgetState(pct);
    out.push(
      h('section', { class: 'card budget ' + (total > 0 ? state : '') }, h('div', { class: 'row between' }, h('strong', null, 'Orçamento total do mês'), UI.btn(total > 0 ? 'Editar' : 'Definir', 'small', () => B.F.openBudget('total'))), total > 0 ? [UI.bar(pct, state), h('div', { class: 'row between small-t' }, h('span', null, 'Gasto ', h('b', { class: 'num' }, U.moneyWhole(st.exp)), ' de ', U.moneyWhole(total)), h('span', { class: 'num' }, st.exp <= total ? 'Restam ' + U.moneyWhole(total - st.exp) : 'Excedeste ' + U.moneyWhole(st.exp - total)))] : h('p', { class: 'note' }, 'Define um limite mensal para ver quanto podes gastar por dia.'))
    );
    const cats = C.catsOf('exp')
      .map((c) => ({ cat: c, budget: S.core.budgets.byCat[c.id] || 0, spent: st.byCat[c.id] || 0 }))
      .filter((r) => r.budget > 0 || r.spent > 0)
      .sort((a, b) => (b.budget > 0) - (a.budget > 0) || (b.budget ? b.spent / b.budget - a.spent / a.budget : b.spent - a.spent));
    const rows = cats.map((r) => {
      const p = r.budget > 0 ? r.spent / r.budget : 0;
      const s = r.budget > 0 ? C.budgetState(p) : '';
      return h('button', { class: 'row-bud', type: 'button', onclick: () => B.F.openBudget(r.cat.id) }, UI.catDot(r.cat.emoji, r.cat.color), h('span', { class: 'rb-main' }, h('span', { class: 'row between' }, h('span', { class: 'rt-title' }, r.cat.name), h('span', { class: 'num small-t' }, U.moneyWhole(r.spent), r.budget > 0 ? ' / ' + U.moneyWhole(r.budget) : ' · sem limite')), r.budget > 0 ? UI.bar(p, s) : null));
    });
    out.push(UI.section('Por categoria', UI.btn('Novo limite', 'small', () => B.F.openBudget('pick')), rows.length ? h('div', { class: 'card list' }, rows) : h('p', { class: 'muted pad' }, 'Sem despesas nem limites neste mês.')));
    return out;
  }

  /* ---------- Recorrentes ---------- */
  function recTab() {
    const fc = C.forecast(30);
    const inc = U.sum(fc.items.filter((i) => i.amount > 0), (i) => i.amount);
    const exp = U.sum(fc.items.filter((i) => i.amount < 0), (i) => -i.amount);
    const out = [];
    out.push(
      h('section', { class: 'card' }, h('div', { class: 'row between' }, h('strong', null, 'Próximos 30 dias'), h('span', { class: 'muted small-t' }, 'até ' + U.dateShort(fc.endDate))), h('div', { class: 'stats tight' }, h('div', { class: 'stat' }, h('span', null, 'Entra'), h('b', { class: 'num inc' }, U.money(inc))), h('div', { class: 'stat' }, h('span', null, 'Sai'), h('b', { class: 'num' }, U.money(exp))), h('div', { class: 'stat' }, h('span', null, 'Saldo previsto'), h('b', { class: 'num' }, U.money(fc.end)))), fc.items.length ? h('ul', { class: 'upcoming' }, fc.items.slice(0, 10).map((i) => h('li', null, h('span', { class: 'up-date' }, U.dateShort(i.date)), h('span', { class: 'up-title' }, i.title), h('b', { class: 'num ' + (i.amount > 0 ? 'inc' : '') }, U.signedMoney(i.amount))))) : h('p', { class: 'note' }, 'Nada agendado. Adiciona uma renda, subscrição ou mesada.'), fc.items.length > 10 ? h('p', { class: 'muted small-t' }, '+ ' + (fc.items.length - 10) + ' mais') : null)
    );
    const recs = S.core.recurring;
    const list = recs.map((r) => {
      const cat = C.cat(r.catId, r.type);
      const card = C.card(r.cardId);
      const nx = r.active === false ? null : C.nextOccurrence(r);
      return h('div', { class: 'row-rec' + (r.active === false ? ' off' : '') }, h('button', { class: 'row-tx', type: 'button', onclick: () => B.F.openRecurring(r.id) }, UI.catDot(cat.emoji, cat.color), h('span', { class: 'rt-main' }, h('span', { class: 'rt-title' }, r.title), h('span', { class: 'rt-sub' }, C.FREQ[r.freq] + ' · ' + (card ? card.name : '—') + (nx ? ' · próximo ' + U.dateShort(nx) : r.active === false ? ' · em pausa' : ''))), h('span', { class: 'rt-amt num ' + (r.type === 'inc' ? 'inc' : 'exp') }, (r.type === 'inc' ? '+' : '−') + U.money(r.amount))), UI.switch(r.active !== false, 'Ativar ' + r.title, () => Act.toggleRecurring(r.id)));
    });
    out.push(UI.section('Lançamentos automáticos', UI.btn('Novo', 'small', () => B.F.openRecurring()), list.length ? h('div', { class: 'card list' }, list) : h('p', { class: 'muted pad' }, 'Ainda sem lançamentos recorrentes. Rendas, subscrições e mesadas podem ser lançadas sozinhas.')));
    return out;
  }

  /* ---------- Metas ---------- */
  function goalsTab() {
    const goals = S.core.goals;
    const ru = S.core.prefs.roundup;
    const out = [];
    const sel = h('select', { id: 'ru-goal', 'aria-label': 'Meta do cofrinho', disabled: !goals.length, onchange: (e) => Act.setRoundup(ru.on, e.target.value) }, goals.map((x) => h('option', { value: x.id, selected: ru.goalId === x.id }, x.emoji + ' ' + x.name)));
    out.push(
      h('section', { class: 'card' }, h('div', { class: 'row between' }, h('strong', null, '🪙 Cofrinho de arredondamentos'), UI.switch(ru.on, 'Ativar cofrinho', (v) => (goals.length ? Act.setRoundup(v, ru.goalId || goals[0].id) : UI.toast('Cria primeiro uma meta')))), h('p', { class: 'note' }, 'Cada despesa é arredondada ao euro seguinte e a diferença vai para a meta escolhida. Um café de 1,20 € guarda 0,80 €.'), goals.length ? h('div', { class: 'row gap center' }, sel, h('span', { class: 'muted small-t num' }, 'Já juntou ' + U.money(C.roundupTotal()))) : null)
    );
    const rows = goals.map((gl) => {
      const p = C.goalPlan(gl);
      let line;
      if (p.done) line = 'Meta cumprida 🎉';
      else if (p.late) line = 'Prazo ultrapassado. Faltam ' + U.moneyWhole(p.remaining) + '.';
      else if (p.perMonth) line = 'Precisas de ' + U.moneyWhole(p.perMonth) + '/mês até ' + U.dateShort(gl.deadline) + '.';
      else line = 'Faltam ' + U.moneyWhole(p.remaining) + '.';
      return h('section', { class: 'card goal' }, h('div', { class: 'goal-top' }, Ch.ring(p.pct, Math.round(p.pct * 100) + '%', p.done), h('div', { class: 'goal-info' }, h('strong', null, gl.emoji + ' ' + gl.name), h('span', { class: 'num' }, U.money(p.saved) + ' de ' + U.money(gl.target)), h('span', { class: 'muted small-t' }, line))), h('div', { class: 'row gap wrap' }, UI.btn('Depositar', 'small primary', () => B.F.openGoalMove(gl.id, 1)), UI.btn('Levantar', 'small', () => B.F.openGoalMove(gl.id, -1)), UI.btn('Editar', 'small', () => B.F.openGoalForm(gl.id))));
    });
    out.push(UI.section('As tuas metas', UI.btn('Nova meta', 'small', () => B.F.openGoalForm()), rows.length ? rows : h('p', { class: 'muted pad' }, 'Cria uma meta (viagem, computador, fundo de emergência) e vai depositando a partir dos teus cartões.')));
    const badges = C.badges();
    out.push(UI.section('Conquistas · ' + badges.filter((b) => b.earned).length + '/' + badges.length, null, h('div', { class: 'badges' }, badges.map((b) => h('div', { class: 'badge' + (b.earned ? ' got' : '') }, h('span', { class: 'bd-ico', 'aria-hidden': 'true' }, b.emoji), h('b', null, b.name), h('span', null, b.desc), h('em', { class: 'sr' }, b.earned ? 'Conquistada' : 'Por conquistar'))))));
    return out;
  }

  /* ---------- Dívidas ---------- */
  UI.dueLabel = (d) => {
    if (!d.due) return { text: 'Sem prazo', cls: '' };
    const n = U.diffDays(U.today(), d.due);
    if (n < 0) return { text: 'Atrasada há ' + -n + (n === -1 ? ' dia' : ' dias'), cls: 'late' };
    if (n === 0) return { text: 'Vence hoje', cls: 'soon' };
    if (n === 1) return { text: 'Vence amanhã', cls: 'soon' };
    return { text: 'Vence em ' + n + ' dias · ' + U.dateShort(d.due), cls: n <= 7 ? 'soon' : '' };
  };

  /* ---------- dinheiro físico ---------- */
  UI.cashView = () => {
    const items = C.cashItems();
    const root = h('div', { class: 'stack' });
    if (!items.length) {
      root.appendChild(UI.empty('👛', 'Dinheiro guardado', 'Regista as notas e moedas que tens na carteira, numa gaveta ou num cofre. Conta-as por notas e moedas e acompanha o total.', h('div', { class: 'row gap center wrap' }, B.F.CASH_PRESETS.map((p) => UI.btn(p[1] + ' ' + p[0], 'primary', () => B.F.openCashForm(null, p))), UI.btn('Outro', 'ghost', () => B.F.openCashForm()))));
      return root;
    }
    const total = C.cashTotal();
    root.appendChild(h('div', { class: 'total-line' }, h('span', null, 'Total em dinheiro físico'), h('b', { class: 'num' }, U.money(total))));
    if (C.activeCards().length) root.appendChild(h('div', { class: 'total-line sub' }, h('span', null, 'Cartões + dinheiro físico'), h('b', { class: 'num' }, U.money(C.totalBalance() + total))));
    root.appendChild(h('div', { class: 'card list' }, items.map((x) => h('button', { class: 'row-tx', type: 'button', onclick: () => B.F.openCash(x.id) }, UI.catDot(x.emoji, x.color), h('span', { class: 'rt-main' }, h('span', { class: 'rt-title' }, x.name), h('span', { class: 'rt-sub' }, x.updated ? 'Atualizado ' + U.dateShort(x.updated) : 'Sem valor')), h('span', { class: 'rt-amt num' }, U.money(x.amount || 0))))));
    root.appendChild(h('div', { class: 'row gap wrap' }, UI.btn('Novo local', 'primary', () => B.F.openCashForm())));
    root.appendChild(h('p', { class: 'note' }, 'O dinheiro físico fica à parte dos cartões: não entra nos orçamentos nem na previsão. Aparece no Início como uma linha própria.'));
    return root;
  };

  UI.backupCard = () => {
    if (!C.backupDue()) return null;
    const p = S.core.prefs || {};
    const txt = p.lastBackup ? 'A tua última cópia de segurança foi há ' + U.diffDays(p.lastBackup, U.today()) + ' dias.' : 'Ainda não fizeste nenhuma cópia de segurança.';
    return h('section', { class: 'card backup-card' }, h('strong', null, '💾 Protege os teus dados'), h('p', { class: 'note' }, txt + ' Os dados ficam só neste telemóvel: se apagares a app ou os dados do navegador, perdem-se.'), h('div', { class: 'row gap wrap' }, UI.btn('Fazer cópia agora', 'primary', () => B.Export.json()), UI.btn('Mais tarde', 'ghost', () => B.Act.snoozeBackup(7))));
  };

  function debtRow(d) {
    const left = C.debtLeft(d);
    const paid = C.debtPaid(d);
    const stt = C.debtStatus(d);
    const due = UI.dueLabel(d);
    const main = h('button', { class: 'row-tx debt', type: 'button', onclick: () => B.F.openDebt(d.id) }, h('span', { class: 'avatar ' + (d.dir === 'out' ? 'out' : ''), 'aria-hidden': 'true' }, (d.who || '?').trim().charAt(0).toUpperCase()), h('span', { class: 'rt-main' }, h('span', { class: 'rt-title' }, d.who), h('span', { class: 'rt-sub' }, stt === 'paid' ? 'Liquidada' + (d.note ? ' · ' + d.note : '') : [h('em', { class: 'chip-soft ' + due.cls }, due.text), d.note ? ' ' + d.note : '']), paid > 0 && stt !== 'paid' ? UI.bar(paid / d.amount, '') : null), h('span', { class: 'rt-amt num ' + (d.dir === 'out' ? '' : 'inc') }, stt === 'paid' ? U.money(d.amount) : U.money(left)));
    if (stt === 'paid' || left <= 0) return main;
    return h('div', { class: 'debt-wrap' }, main, h('button', { class: 'pay-pill', type: 'button', 'aria-label': (d.dir === 'out' ? 'Marcar como paga a dívida a ' : 'Marcar como paga a dívida de ') + d.who, onclick: () => B.F.openPaid(d.id) }, d.dir === 'out' ? 'Paguei' : 'Pago'));
  }

  function debtsTab() {
    const dt = C.debtTotals();
    const debts = S.core.debts;
    const open = (dir) => debts.filter((d) => (d.dir === 'out' ? 'out' : 'in') === dir && C.debtLeft(d) > 0).sort((a, b) => (a.due || '9999') < (b.due || '9999') ? -1 : 1);
    const paid = debts.filter((d) => C.debtLeft(d) <= 0).slice(-6).reverse();
    const out = [];
    out.push(
      h('div', { class: 'stats' }, h('div', { class: 'stat' }, h('span', null, 'Devem-me'), h('b', { class: 'num inc' }, U.money(dt.inLeft)), dt.inOverdue > 0 ? h('small', { class: 'late-t' }, U.moneyWhole(dt.inOverdue) + ' em atraso') : h('small', null, dt.inCount + (dt.inCount === 1 ? ' pessoa' : ' pessoas'))), h('div', { class: 'stat' }, h('span', null, 'Devo'), h('b', { class: 'num' }, U.money(dt.outLeft)), h('small', null, dt.outCount + (dt.outCount === 1 ? ' dívida' : ' dívidas'))), h('div', { class: 'stat' }, h('span', null, 'Saldo líquido'), h('b', { class: 'num ' + (dt.inLeft - dt.outLeft >= 0 ? 'inc' : 'exp') }, U.signedMoney(dt.inLeft - dt.outLeft)), h('small', null, 'a receber − a pagar')))
    );
    out.push(h('div', { class: 'row gap wrap' }, UI.btn('Alguém me deve', 'primary', () => B.F.openDebtForm(null, 'in')), UI.btn('Eu devo', 'ghost', () => B.F.openDebtForm(null, 'out'))));
    const r1 = open('in');
    const r2 = open('out');
    if (!debts.length) out.push(UI.empty('🤝', 'Ninguém te deve nada', 'Regista aqui quem te deve dinheiro. Quando pagarem, a receita entra no cartão que escolheres.'));
    if (r1.length) out.push(UI.section('A receber', null, h('div', { class: 'card list' }, r1.map(debtRow))));
    if (r2.length) out.push(UI.section('A pagar', null, h('div', { class: 'card list' }, r2.map(debtRow))));
    if (paid.length) out.push(UI.section('Liquidadas', null, h('div', { class: 'card list dim' }, paid.map(debtRow))));
    return out;
  }

  function planView() {
    const root = h('div', { class: 'view' });
    root.appendChild(h('div', { class: 'page-head' }, h('h1', null, 'Planear')));
    const seg = S.ui.seg || 'budgets';
    const tabs = [['budgets', 'Orçamento'], ['rec', 'Recorrentes'], ['goals', 'Metas'], ['debts', 'Dívidas']];
    root.appendChild(h('div', { class: 'seg scroll', role: 'tablist' }, tabs.map((t) => h('button', { type: 'button', role: 'tab', 'aria-selected': seg === t[0] ? 'true' : 'false', class: seg === t[0] ? 'on' : '', onclick: () => { S.ui.seg = t[0]; B.emit(); } }, t[1]))));
    const body = seg === 'rec' ? recTab() : seg === 'goals' ? goalsTab() : seg === 'debts' ? debtsTab() : budgetsTab();
    root.appendChild(h('div', { class: 'stack' }, body));
    return root;
  }

  /* ---------- Definições e dados ---------- */
  function moreView() {
    const root = h('div', { class: 'view' });
    root.appendChild(h('div', { class: 'page-head' }, h('button', { class: 'link-btn back', type: 'button', onclick: () => UI.go(S.ui.prevTab && S.ui.prevTab !== 'more' ? S.ui.prevTab : 'home') }, '‹ Voltar'), h('h1', null, 'Definições')));
    const stt = S.status;
    const msg = {
      cloud: 'Guardado na tua conta e sincronizado entre dispositivos.',
      loading: 'A sincronizar com a tua conta…',
      local: 'Guardado só neste navegador. Exporta uma cópia de segurança de vez em quando.',
      offline: 'Sem ligação à conta. As alterações ficam aqui e sincronizam mais tarde.',
      error: 'Não foi possível guardar na conta (' + (stt.detail || 'erro') + '). Vou tentar outra vez.',
    }[stt.mode];
    root.appendChild(UI.section('Dados', null, h('div', { class: 'card' }, h('div', { class: 'row gap' }, h('i', { class: 'status-dot ' + stt.mode }), h('span', null, msg)), B.Store.hasCloud() ? UI.btn('Sincronizar agora', 'small', async () => { await B.Store.sync(); UI.toast('Sincronizado'); }) : null)));
    root.appendChild(UI.section('Privacidade', null, h('div', { class: 'card row between' }, h('span', null, 'Esconder valores'), UI.switch(!!S.core.prefs.privacy, 'Esconder valores', (v) => Act.setPrivacy(v)))));

    const catRow = (c) => h('button', { class: 'row-tx', type: 'button', onclick: () => B.F.openCatForm(c.id) }, UI.catDot(c.emoji, c.color), h('span', { class: 'rt-main' }, h('span', { class: 'rt-title' }, c.name), c.fun ? h('span', { class: 'rt-sub' }, 'Conta para os dias sem gastos supérfluos') : null), UI.icon('fwd', 18));
    root.appendChild(UI.section('Categorias de despesas', UI.btn('Nova', 'small', () => B.F.openCatForm(null, 'exp')), h('div', { class: 'card list' }, C.catsOf('exp').map(catRow))));
    root.appendChild(UI.section('Categorias de receitas', UI.btn('Nova', 'small', () => B.F.openCatForm(null, 'inc')), h('div', { class: 'card list' }, C.catsOf('inc').map(catRow))));

    root.appendChild(UI.section('Exportar e importar', null, h('div', { class: 'card stack tight' }, h('div', { class: 'row gap wrap' }, UI.btn('Excel (.xlsx)', 'primary', () => B.Export.xlsx()), UI.btn('CSV', 'ghost', () => B.Export.csv()), UI.btn('Cópia de segurança', 'ghost', () => B.Export.json())), h('p', { class: 'note' }, 'O CSV abre direto no Excel em português. A cópia de segurança guarda tudo e pode ser importada aqui.' + (S.core.prefs.lastBackup ? ' Última cópia: ' + U.dateShort(S.core.prefs.lastBackup) + '.' : ' Ainda sem cópia de segurança.')), UI.btn('Importar cópia de segurança', 'ghost', () => B.Export.pickFile()))));

    const danger = [];
    if (S.core.demo) danger.push(h('p', { class: 'note' }, 'Estás a usar dados de exemplo.'));
    danger.push(UI.btn(S.core.demo ? 'Apagar exemplo e começar' : 'Apagar todos os dados', 'danger', async () => {
      if (await UI.confirm({ title: 'Apagar tudo?', text: 'Remove cartões, movimentos, metas e dívidas desta app. Não dá para desfazer. Faz antes uma cópia de segurança se tiveres dúvidas.', ok: 'Apagar tudo', danger: true })) {
        Act.resetAll();
        UI.go('home');
        UI.toast('Dados apagados');
      }
    }));
    if (!S.core.cards.length && !S.core.demo) danger.push(UI.btn('Carregar dados de exemplo', 'ghost', () => { Act.loadDemo(); UI.go('home'); }));
    root.appendChild(UI.section('Zona de risco', null, h('div', { class: 'card stack tight' }, danger)));
    root.appendChild(h('p', { class: 'foot' }, 'Bolso · os valores são guardados em cêntimos, sem arredondamentos escondidos.'));
    return root;
  }

  UI.views.plan = planView;
  UI.views.more = moreView;
})(window);
