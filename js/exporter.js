/* Bolso: exportar (CSV, Excel, cópia de segurança) e importar */
(function (g) {
  'use strict';
  const B = g.B;
  const U = B.U;
  const S = B.S;
  const C = B.C;
  const UI = B.UI;
  const h = U.h;
  const E = (B.Export = {});

  const TYPE = { exp: 'Despesa', inc: 'Receita', tr: 'Transferência', goal: 'Cofre', adj: 'Acerto de saldo' };
  const impact = (t) => (t.type === 'exp' ? -t.amount : t.type === 'inc' ? t.amount : t.type === 'tr' ? -t.amount : t.type === 'goal' ? -t.amount : t.amount);

  /* linhas em ordem cronológica */
  E.rows = () =>
    C.all()
      .slice()
      .reverse()
      .map((t) => {
        const card = C.card(t.cardId);
        const to = C.card(t.toCardId);
        const gl = t.type === 'goal' ? C.goal(t.goalId) : null;
        return {
          date: t.date,
          type: TYPE[t.type] || t.type,
          cat: t.type === 'exp' || t.type === 'inc' ? C.cat(t.catId, t.type).name : '',
          note: t.note || '',
          card: card ? card.name : '',
          toCard: to ? to.name : '',
          goal: gl ? gl.name : '',
          amount: t.amount,
          impact: impact(t),
        };
      });

  const HEAD = ['Data', 'Tipo', 'Categoria', 'Descrição', 'Cartão', 'Cartão destino', 'Meta', 'Valor (€)', 'Impacto no saldo (€)'];

  const csvCell = (v) => {
    const s = String(v == null ? '' : v);
    return /[";\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  E.csvText = () => {
    const lines = [HEAD.map(csvCell).join(';')];
    E.rows().forEach((r) => lines.push([r.date, r.type, r.cat, r.note, r.card, r.toCard, r.goal, U.plain(r.amount), U.plain(r.impact)].map(csvCell).join(';')));
    return '\uFEFF' + lines.join('\r\n') + '\r\n';
  };

  E.jsonText = () => JSON.stringify({ app: 'bolso', v: 1, exported: new Date().toISOString(), core: S.core, tx: S.tx }, null, 1);

  /* ---------- guardar ficheiro (capacidade de descargas) ---------- */
  function showCopy(filename, text) {
    const ta = h('textarea', { class: 'copybox', readonly: true, rows: 10, 'aria-label': 'Conteúdo de ' + filename });
    ta.value = text;
    const sh = UI.sheet({
      title: 'Copiar ' + filename,
      tall: true,
      body: h('div', { class: 'stack' }, h('p', { class: 'note' }, 'Neste ecrã não dá para descarregar ficheiros. Copia o texto e cola-o num ficheiro ' + filename.split('.').pop().toUpperCase() + ' ou num e-mail para ti.'), ta, UI.btn('Copiar tudo', 'primary', async () => {
        try {
          await navigator.clipboard.writeText(text);
          UI.toast('Copiado');
        } catch (e) {
          ta.focus();
          ta.select();
          UI.toast('Seleciona o texto e copia manualmente');
        }
      }), UI.btn('Fechar', 'ghost', () => sh.close())),
    });
  }

  async function saveFile(filename, data, copyText) {
    try {
      const dl = g.claude && typeof g.claude.use === 'function' ? await g.claude.use('downloads') : null;
      if (dl) {
        await dl.save({ filename: filename, data: data });
        UI.toast('Ficheiro pronto: ' + filename);
        return true;
      }
    } catch (e) {
      if (e && e.code === 'declined') return false;
      if (e && e.code === 'host_unavailable') {
        UI.toast('Abre a app num navegador ou computador para guardar ficheiros.');
        return false;
      }
    }
    if (!g.claude) {
      try {
        const type = /\.json$/.test(filename) ? 'application/json' : /\.xlsx$/.test(filename) ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : 'text/csv;charset=utf-8';
        const blob = new Blob([data], { type: type });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        UI.toast('Ficheiro guardado: ' + filename);
        return true;
      } catch (e) { /* cai para o texto copiável */ }
    }
    if (copyText) showCopy(filename, copyText);
    else UI.toast('Não foi possível guardar o ficheiro aqui. Usa o CSV ou a cópia de segurança.');
    return false;
  }

  const stamp = () => U.today();
  E.csv = () => saveFile('bolso-movimentos-' + stamp() + '.csv', E.csvText(), E.csvText());
  E.json = async () => {
    const text = E.jsonText();
    const ok = await saveFile('bolso-copia-' + stamp() + '.json', text, text);
    if (ok) B.Act.markBackup();
    return ok;
  };

  E.xlsx = async () => {
    if (!g.XLSX) {
      UI.toast('O Excel não está disponível neste momento. Usa o CSV, que abre no Excel.');
      return;
    }
    const X = g.XLSX;
    const wb = X.utils.book_new();
    const euro = (c) => Math.round(c) / 100;
    const mov = [HEAD].concat(E.rows().map((r) => [r.date, r.type, r.cat, r.note, r.card, r.toCard, r.goal, euro(r.amount), euro(r.impact)]));
    const bal = C.balances();
    const cards = [['Cartão', 'Tipo', 'Saldo atual (€)', 'Arquivado']].concat(S.core.cards.map((c) => [c.name, B.KIND[c.kind] || '', euro(bal[c.id] || 0), c.archived ? 'Sim' : 'Não']));
    const months = Object.keys(S.tx).sort();
    const res = [['Mês', 'Receitas (€)', 'Despesas (€)', 'Saldo do mês (€)']].concat(
      months.map((mk) => {
        const s = C.monthStats(mk);
        return [mk, euro(s.inc), euro(s.exp), euro(s.net)];
      })
    );
    const cats = [['Mês', 'Categoria', 'Despesa (€)']];
    months.forEach((mk) => {
      const s = C.monthStats(mk);
      Object.keys(s.byCat).forEach((id) => cats.push([mk, C.cat(id, 'exp').name, euro(s.byCat[id])]));
    });
    const debts = [['Pessoa', 'Sentido', 'Total (€)', 'Pago (€)', 'Em falta (€)', 'Prazo', 'Estado', 'Nota']].concat(
      S.core.debts.map((d) => [d.who, d.dir === 'out' ? 'Eu devo' : 'Devem-me', euro(d.amount), euro(C.debtPaid(d)), euro(C.debtLeft(d)), d.due || '', { paid: 'Liquidada', overdue: 'Atrasada', partial: 'Parcial', open: 'Em aberto' }[C.debtStatus(d)], d.note || ''])
    );
    const cash = [['Local', 'Valor (€)', 'Atualizado']].concat(S.core.cash.map((x) => [x.name, euro(x.amount || 0), x.updated || '']));
    [['Movimentos', mov], ['Cartões', cards], ['Dinheiro físico', cash], ['Resumo mensal', res], ['Por categoria', cats], ['Dívidas', debts]].forEach((p) => {
      const ws = X.utils.aoa_to_sheet(p[1]);
      ws['!cols'] = p[1][0].map((_, i) => ({ wch: Math.min(34, Math.max(10, ...p[1].map((r) => String(r[i] == null ? '' : r[i]).length)) + 2) }));
      X.utils.book_append_sheet(wb, ws, p[0]);
    });
    const buf = X.write(wb, { bookType: 'xlsx', type: 'array' });
    await saveFile('bolso-' + stamp() + '.xlsx', new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), null);
  };

  /* ---------- importar cópia de segurança ---------- */
  const TYPES = { exp: 1, inc: 1, tr: 1, goal: 1, adj: 1 };
  E.validate = (obj) => {
    if (!obj || obj.app !== 'bolso' || !obj.core || typeof obj.core !== 'object' || !obj.tx || typeof obj.tx !== 'object') return null;
    const tx = {};
    let n = 0;
    Object.keys(obj.tx).forEach((mk) => {
      if (!/^\d{4}-\d{2}$/.test(mk) || !Array.isArray(obj.tx[mk])) return;
      obj.tx[mk].forEach((t) => {
        if (!t || typeof t.id !== 'string' || !TYPES[t.type] || !U.validDate(t.date) || !Number.isInteger(t.amount) || typeof t.cardId !== 'string') return;
        const key = U.mk(t.date);
        (tx[key] = tx[key] || []).push(t);
        n++;
      });
    });
    return { core: B.migrate(obj.core), tx: tx, count: n };
  };

  E.pickFile = () => {
    const err = h('p', { class: 'form-err', role: 'alert' });
    const file = h('input', { id: 'imp-file', type: 'file', accept: '.json,application/json', 'aria-label': 'Ficheiro de cópia de segurança' });
    const sh = UI.sheet({
      title: 'Importar cópia de segurança',
      body: h('div', { class: 'stack' }, h('p', { class: 'note' }, 'Escolhe um ficheiro .json criado em «Cópia de segurança». Isto substitui os dados atuais.'), file, err),
    });
    file.addEventListener('change', () => {
      const f = file.files && file.files[0];
      if (!f) return;
      const rd = new FileReader();
      rd.onload = async () => {
        let obj = null;
        try {
          obj = JSON.parse(String(rd.result));
        } catch (e) {
          obj = null;
        }
        const ok = E.validate(obj);
        if (!ok) {
          err.textContent = 'Este ficheiro não parece uma cópia de segurança do Bolso.';
          err.classList.add('on');
          return;
        }
        const yes = await UI.confirm({ title: 'Substituir os dados?', text: 'A cópia tem ' + ok.core.cards.length + ' cartões e ' + ok.count + ' movimentos. Os dados atuais serão substituídos.', ok: 'Substituir', danger: true });
        if (!yes) return;
        B.Store.replaceAll(ok.core, ok.tx);
        sh.close();
        UI.go('home');
        UI.toast('Cópia importada');
      };
      rd.onerror = () => {
        err.textContent = 'Não foi possível ler o ficheiro.';
        err.classList.add('on');
      };
      rd.readAsText(f);
    });
  };
})(window);
