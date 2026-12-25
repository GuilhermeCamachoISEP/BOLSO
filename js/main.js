/* Bolso: arranque */
(function (g) {
  'use strict';
  const B = g.B;

  function start(d) {
    d = d || {};
    if (d.tab && B.UI.views[d.tab]) B.S.ui.tab = d.tab;
    if (d.month && /^\d{4}-\d{2}$/.test(d.month)) B.S.ui.month = d.month;
    try {
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
    } catch (e) { /* sem suporte */ }
    B.UI.render();
    B.Store.boot().then(function () {
      B.Act.runRecurring();
    });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) return;
      B.Act.runRecurring();
      B.Store.sync();
    });
    /* à meia-noite os lançamentos do dia seguinte passam a valer */
    setInterval(function () {
      B.Act.runRecurring();
    }, 15 * 60 * 1000);
  }

  const hot = g.claude && g.claude.hot;
  if (hot && typeof hot.snapshot === 'function') {
    hot.snapshot(function () {
      return { tab: B.S.ui.tab, month: B.S.ui.month };
    });
  }
  if (hot && typeof hot.ready === 'function') hot.ready(start);
  else start((hot && hot.data) || {});

  g.addEventListener('error', function (e) {
    try {
      console.error('Bolso:', e.message);
    } catch (x) {
      /* nada */
    }
  });
})(window);
