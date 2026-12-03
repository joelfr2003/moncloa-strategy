/* DELEGAR.JS — Presupuestos según el modelo de cada país (prórroga en España, 49.3 en Francia, cierre en EE. UU.…),
   gabinete que gestiona por ti (decisiones, eventos menores y presupuestos) e informe mensual con recomendación.
   No toca el multijugador entre países. */
(function () {
  'use strict';
  const cid = () => (window.CURRENT_COUNTRY && CURRENT_COUNTRY.id) || 'espana';
  const day = () => gameState.daysInOffice || 0;
  const M = () => gameState.metrics;
  const live = () => gameState.step === 4 && M();
  const toast = (h, c) => { try { goalsToast(h, c || '#38bdf8'); } catch (e) { /* sin aviso */ } };
  const clamp = v => Math.max(0, Math.min(100, v));
  const bump = (k, v) => { const m = M(); if (m) m[k] = clamp((m[k] || 0) + v); };
  const auth = () => !!(window.MC && MC.regime && MC.regime.noEarly);

  // ================= 1) PRESUPUESTOS SEGÚN EL MODELO DEL PAÍS =================
  const MODEL = {
    espana: { n: 'prórroga automática de los presupuestos anteriores (art. 134.4 de la Constitución)', mode: 'prorroga', est: -4, apr: -2, eco: 0 },
    alemania: { n: 'gestión provisional del presupuesto (solo gastos obligatorios y compromisos vigentes)', mode: 'prorroga', est: -3, apr: -2, eco: -1 },
    marruecos: { n: 'el Gobierno abre los créditos por decreto, como prevé la Constitución', mode: 'prorroga', est: -2, apr: -1, eco: 0 },
    francia: { n: 'artículo 49.3 o ley especial', mode: 'francia' },
    eeuu: { n: 'cierre parcial del Gobierno federal hasta una resolución de continuidad', mode: 'cierre' },
    rusia: { n: 'la Duma aprueba el presupuesto', mode: 'pasa' },
    coreanorte: { n: 'la Asamblea aprueba el presupuesto por unanimidad', mode: 'pasa' }
  };
  const lastAlloc = () => { const a = gameState.pgeLast; if (a && Object.keys(a).length) return Object.assign({}, a); const p = window.MC && MC.preset; return p ? Object.assign({}, p) : null; };
  function runBudget(prev) {
    // ejecuta el presupuesto (aprobado o prorrogado) con la asignación indicada
    if (prev) gameState.budgetAllocation = prev;
    gameState.pgeTriggered = true; gameState.pgeActive = false;
    executePGE({ income: estimatePGEIncome(MC.budget), expenses: calcPGEExpenses() }); render();
  }
  function modal(title, desc, btns) {
    const o = document.getElementById('dl-ov'); if (o) o.remove();
    const d = document.createElement('div'); d.id = 'dl-ov'; d.style.cssText = 'position:fixed;inset:0;z-index:9998;background:rgba(0,0,0,.7);display:flex;align-items:center;justify-content:center;padding:16px';
    d.innerHTML = '<div style="max-width:560px;width:100%;background:#1f2d3d;border:2px solid #d9a726;border-radius:12px;padding:20px;color:#e8eef5;font-family:system-ui,sans-serif"><h3 style="font-size:20px;color:#fbbf24;margin:0 0 8px">' + title + '</h3><p style="font-size:13px;line-height:1.5;color:#cbd5e1;margin:0 0 14px">' + desc + '</p>'
      + btns.map((b, i) => '<button data-i="' + i + '" style="display:block;width:100%;text-align:left;margin-top:8px;padding:10px 12px;border-radius:8px;background:#34475c;border:1px solid #587089;color:#f1f5f9;cursor:pointer;font-size:13px">' + b[0] + '</button>').join('') + '</div>';
    document.body.appendChild(d);
    d.querySelectorAll('button').forEach(bt => bt.onclick = () => { d.remove(); btns[Number(bt.dataset.i)][1](); });
  }
  const _sb = window.submitBudget;
  if (typeof _sb === 'function') submitBudget = function () {
    try {
      const m = MODEL[cid()] || MODEL.espana;
      const ev = evaluatePartyBudget(gameState.budgetAllocation, MC.budget), ok = ev.totalSeats >= SEATS_MAJ;
      if (gameState.coupActive) return _sb.apply(this, arguments);
      if (ok) { gameState.pgeLast = Object.assign({}, gameState.budgetAllocation); return _sb.apply(this, arguments); }
      if (auth() || m.mode === 'pasa') {   // regímenes sin oposición real: se aprueba siempre
        gameState.pgeLast = Object.assign({}, gameState.budgetAllocation);
        bump('est', 2); bump('apr', 1); toast('<i class="fa-solid fa-file-invoice-dollar text-emerald-400"></i> <b>Presupuestos aprobados</b><br><span class="text-xs">' + (m.mode === 'pasa' ? m.n : 'El régimen los aprueba sin oposición real') + '.</span>', '#10b981');
        return runBudget();
      }
      const prev = lastAlloc() || Object.assign({}, gameState.budgetAllocation);
      if (m.mode === 'prorroga') {
        bump('est', m.est); bump('apr', m.apr); bump('eco', m.eco);
        gameState.lastNews = 'No hay apoyos para los presupuestos: ' + m.n + '.';
        toast('<i class="fa-solid fa-file-circle-xmark text-amber-400"></i> <b>PRESUPUESTOS PRORROGADOS</b><br><span class="text-xs">Sin mayoría para aprobarlos: ' + m.n + '. Seguirás con las partidas del año anterior; tu aprobación y estabilidad se resienten.</span>', '#d9a726');
        return runBudget(prev);
      }
      if (m.mode === 'cierre') {
        bump('eco', -3); bump('apr', -4); bump('est', -2);
        gameState.lastNews = 'Cierre parcial del Gobierno federal por falta de acuerdo presupuestario.';
        toast('<i class="fa-solid fa-building-circle-xmark text-red-400"></i> <b>CIERRE DEL GOBIERNO FEDERAL</b><br><span class="text-xs">El Congreso no aprueba los presupuestos. Tras el cierre se aprueba una resolución de continuidad con el gasto anterior. Economía −3, aprobación −4.</span>', '#ef4444');
        return runBudget(prev);
      }
      if (m.mode === 'francia') {
        gameState.gameSpeed = 0;
        return modal('SIN MAYORÍA PARA LOS PRESUPUESTOS', 'La Asamblea Nacional no respalda las cuentas. La Constitución te ofrece dos salidas.', [
          ['Aplicar el artículo 49.3: aprobarlos sin votación. Riesgo de moción de censura (≈30 %: si prospera, hay elecciones). Estabilidad −5, aprobación −4.', () => {
            bump('est', -5); bump('apr', -4);
            if (Math.random() < 0.3) { gameState.pgeActive = false; triggerElectionsWithModal('CAE EL GOBIERNO', 'Tras el 49.3 prospera la moción de censura. Se disuelve la Asamblea y se convocan elecciones.'); }
            else { gameState.pgeLast = Object.assign({}, gameState.budgetAllocation); toast('<b>49.3 aplicado</b><br><span class="text-xs">Sobrevives a la moción de censura y los presupuestos salen adelante.</span>', '#d9a726'); runBudget(); }
          }],
          ['Ley especial (loi spéciale): prorrogar el presupuesto anterior. Estabilidad −3, aprobación −2.', () => { bump('est', -3); bump('apr', -2); toast('<b>Ley especial</b><br><span class="text-xs">Se prorrogan las partidas del año anterior.</span>', '#d9a726'); runBudget(prev); }]]);
      }
    } catch (e) { console.error(e); }
    return _sb.apply(this, arguments);
  };

  // ================= 2) GABINETE DELEGADO =================
  const D = () => gameState.dlg || (gameState.dlg = { events: false, weekly: false, budget: false, style: 'eq', n: 0, log: [] });
  const STY = { pru: 'Prudente (evita el gasto y el riesgo)', eq: 'Equilibrado', exp: 'Expansivo (gasta por crecer y ganar apoyo)' };
  function score(o) {
    const m = M() || {}, st = o.stats || {}; let s = 0;
    ['eco', 'est', 'emp', 'apr'].forEach(k => { s += (st[k] || 0) * Math.max(0.4, Math.min(3, (65 - (m[k] === undefined ? 50 : m[k])) / 15)); });
    s += ((st.mil || 0) + (st.con || 0)) * 0.3;
    const kk = { pru: 2, eq: 1, exp: 0.4 }[D().style] || 1, B = (window.MC && MC.budget) || 100000, c = o.cost || 0, tre = Number(gameState.treasury) || 0;
    s -= c / Math.max(2000, B * 0.02) * kk * 3; if (c > tre) s -= 50; if (o.debt) s -= o.debt / B * 10 * kk;
    return s;
  }
  const best = opts => { let bi = -1, bs = -1e9; (opts || []).forEach((o, i) => { const s = score(o); if (s > bs) { bs = s; bi = i; } }); return bi; };
  function note(t) { const d = D(); d.n++; d.log.unshift(t); d.log.length = Math.min(d.log.length, 6); }
  function auto(sp) {
    const d = D(), ev = gameState.activeDynamicEvent;
    if (document.getElementById('xm-modal') || document.getElementById('dl-ov')) return;
    if (d.events && ev && !/^(H_|B_|EU_|GOV_|X_)/.test(ev.id || '') && ev.options && ev.options.length) {
      const i = best(ev.options); if (i >= 0) { note((ev.title || ev.cat || 'Evento') + ' → ' + ev.options[i].text); toast('<i class="fa-solid fa-user-tie text-sky-400"></i> <b>Tu gabinete ha decidido</b><br><span class="text-xs">' + (ev.title || '') + ': ' + ev.options[i].text + '</span>', '#38bdf8'); makeDecision(i); if (!gameState.gameSpeed && sp) { try { setGameSpeed(sp); } catch (e) { gameState.gameSpeed = sp; } } return; }
    }
    const nw = gameState.activeNewsPopup;
    if (d.events && nw && nw.options && nw.options.length && typeof resolveNewsOption === 'function') {
      const i = best(nw.options); if (i >= 0) { note((nw.title || 'Noticia') + ' → ' + nw.options[i].text); resolveNewsOption(i); if (!gameState.gameSpeed && sp) { try { setGameSpeed(sp); } catch (e) { gameState.gameSpeed = sp; } } return; }
    }
    if (d.weekly && !gameState.activeDynamicEvent && !nw && gameState.gameSpeed > 0 && Array.isArray(gameState.decisions) && day() % 2 === 0 && (gameState.decisionsThisWeek || 0) < 3) {
      const dc = gameState.decisions[gameState.currentDecisionIdx]; if (dc && dc.options) { const i = best(dc.options); if (i >= 0) { note((dc.title || 'Decisión') + ' → ' + dc.options[i].text); makeDecision(i); } }
    }
    if (d.budget && gameState.pgeActive && !gameState.coupActive) {
      let a = lastAlloc() || Object.assign({}, gameState.budgetAllocation); const T = MC.budget, s = Object.values(a).reduce((x, y) => x + y, 0) || 1;
      if (s !== T) { const f = T / s; Object.keys(a).forEach(k => a[k] = Math.round(a[k] * f)); const r = T - Object.values(a).reduce((x, y) => x + y, 0), k0 = Object.keys(a)[0]; a[k0] += r; }
      gameState.budgetAllocation = a; note('Presupuestos: se mantiene el reparto anterior'); toast('<i class="fa-solid fa-user-tie text-sky-400"></i> <b>Tu gabinete presenta los presupuestos</b><br><span class="text-xs">Mismo reparto que el año anterior.</span>', '#38bdf8'); submitBudget();
    }
  }
  window.dlgSet = function (k, v) { const d = D(); if (k === 'style') d.style = v; else d[k] = !d[k]; dlgOpen(); };
  window.dlgOpen = function () {
    const d = D(), old = document.getElementById('dl-modal'); if (old) old.remove();
    const row = (k, t, desc) => '<div style="display:flex;align-items:center;gap:10px;margin-top:8px;background:#34475c;border:1px solid #4a6078;border-radius:8px;padding:8px 10px"><div style="flex:1"><b>' + t + '</b><div style="font-size:11px;color:#b6c4d4">' + desc + '</div></div><button onclick="dlgSet(\'' + k + '\')" style="min-width:70px;padding:5px 10px;border-radius:6px;border:1px solid #587089;cursor:pointer;color:#fff;background:' + (d[k] ? '#10b981' : '#3e5369') + '">' + (d[k] ? 'DELEGADO' : 'Yo') + '</button></div>';
    const m = document.createElement('div'); m.id = 'dl-modal'; m.style.cssText = 'position:fixed;inset:0;z-index:9997;background:rgba(0,0,0,.7);display:flex;align-items:center;justify-content:center;padding:16px';
    m.innerHTML = '<div style="max-width:640px;width:100%;background:#1f2d3d;border:2px solid #38bdf8;border-radius:12px;padding:18px;color:#e8eef5;font-family:system-ui,sans-serif;max-height:92vh;overflow:auto"><h3 style="font-size:20px;color:#7dd3fc;margin:0 0 4px">GABINETE DE GESTIÓN</h3>'
      + '<p style="font-size:12px;color:#b6c4d4;margin:0 0 6px;line-height:1.45">Delega lo rutinario y quédate con lo importante. Tu gabinete elige la opción que más ayuda a tus indicadores más bajos, sin pasarse de gasto. <b>Los grandes sucesos históricos, las decisiones de empresas, de la UE, la guerra y las crisis de régimen siempre las decides tú.</b></p>'
      + row('events', 'Eventos y noticias menores', 'Resuelve solos los avisos del día a día.') + row('weekly', 'Decisiones de la semana', 'Toma hasta 3 decisiones por semana (cuentan para tu Iniciativa).') + row('budget', 'Presupuestos', 'Presenta cada año el mismo reparto que el anterior.')
      + '<div style="margin-top:10px;font-size:12px">Estilo del gabinete: ' + ['pru', 'eq', 'exp'].map(s => '<button onclick="dlgSet(\'style\',\'' + s + '\')" style="margin:3px 4px 0 0;padding:4px 8px;border-radius:6px;border:1px solid #587089;cursor:pointer;color:#fff;background:' + (d.style === s ? '#0ea5e9' : '#3e5369') + '">' + STY[s] + '</button>').join('') + '</div>'
      + (d.log.length ? '<div style="margin-top:12px;font-size:11px;color:#b6c4d4"><b>Últimas decisiones del gabinete (' + d.n + ' en total):</b><br>' + d.log.map(x => '· ' + x).join('<br>') + '</div>' : '')
      + '<button onclick="document.getElementById(\'dl-modal\').remove()" style="margin-top:14px;background:none;border:1px solid #587089;border-radius:6px;padding:6px 12px;color:#b6c4d4;cursor:pointer">Cerrar</button></div>';
    document.body.appendChild(m); try { uxClose(); } catch (e) { /* sin panel */ }
  };

  // ================= 3) INFORME MENSUAL CON RECOMENDACIÓN =================
  const NM = { eco: 'Economía', est: 'Estabilidad', emp: 'Empleo', apr: 'Aprobación' };
  const TIP = { eco: 'prueba «Economía, empresas e industria» (inversión extranjera, I+D).', est: 'refuerza la estabilidad con el Consejo de Ministros o el diálogo social.', emp: 'sube el empleo público o apoya a las empresas nacionales.', apr: 'usa una entrevista o una rueda de prensa y ajusta impuestos o pensiones.' };
  function report() {
    const m = M(), s = gameState.rep || {}; gameState.rep = Object.assign({}, m);
    if (!s.eco && s.eco !== 0) return;
    const ch = Object.keys(NM).map(k => [k, (m[k] || 0) - (s[k] || 0)]), low = Object.keys(NM).sort((a, b) => m[a] - m[b])[0];
    toast('<i class="fa-solid fa-clipboard-list text-sky-400"></i> <b>INFORME DEL MES</b><br><span class="text-xs">' + ch.map(c => NM[c[0]] + ' ' + (c[1] >= 0 ? '+' : '') + c[1].toFixed(1)).join(' · ') + '<br><b>Lo más urgente:</b> ' + NM[low] + ' (' + Math.round(m[low]) + '): ' + TIP[low] + '</span>', '#38bdf8');
  }

  // ================= Enganches =================
  const _gt = window.gameTick;
  if (typeof _gt === 'function') gameTick = function () {
    const b = day(), sp = gameState.gameSpeed, r = _gt.apply(this, arguments);
    if (live() && day() !== b) { try { auto(sp); if (day() % 30 === 1 && day() > 30) report(); } catch (e) { console.error(e); } }
    return r;
  };
  const hook = () => {
    const pop = document.getElementById('ux-pop'); if (!pop) return setTimeout(hook, 900);
    const mo = new MutationObserver(() => {
      if (pop.querySelector('#dl-box')) return; mo.disconnect();
      const d = document.createElement('div'); d.id = 'dl-box';
      d.innerHTML = '<button class="ux-mode" style="width:100%;margin-top:6px" onclick="dlgOpen()"><i class="fa-solid fa-user-tie"></i> Gabinete de gestión (delegar)</button>';
      pop.appendChild(d); mo.observe(pop, { childList: true });
    });
    mo.observe(pop, { childList: true });
  };
  hook();
})();
