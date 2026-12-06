// =====================================================================
//  MODO MULTIJUGADOR (online)
//  Cada jugador corre su PROPIA partida completa con su país (?pais=espana, ?pais=marruecos…).
//  Por la red solo viajan mensajes de diplomacia: propuestas, aceptaciones/rechazos, ayudas,
//  acciones hostiles y el valor de la relación bilateral. Nunca se envían estadísticas,
//  escaños, tesorería ni coaliciones del otro jugador.
// =====================================================================
(function () {
  'use strict';
  // ---------------- RELÉ ONLINE OPCIONAL (Supabase Realtime, plan gratuito) ----------------
  // Déjalo vacío para usar conexión directa PeerJS.
  const RELAY = { url: 'https://yvqhhgtwuzytpbttqxem.supabase.co/rest/v1/', key: 'sb_publishable_VpXQABhAAWy5slgKgxk5pw_1tSvVHrl' };
  const useRelay = () => !!(RELAY.url && RELAY.key);

  const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ---------------- PAÍSES ----------------
  // Para añadir un país: su fichero en Countries/ y, si quieres, su bandera y clave INTL aquí.
  const FLAGS = { espana: '🇪🇸', marruecos: '🇲🇦' };
  const INTL_KEY = { espana: 'es', marruecos: 'ma', eeuu: 'us' };   // clave de la relación bilateral en gameState.intl.rel (si existe)
  const myC = () => window.CURRENT_COUNTRY || { id: 'espana', name: 'España' };
  const myNm = () => (window.MC && MC.t && MC.t.nation) || myC().name;
  const flagOf = id => FLAGS[id] || '🏳️';
  // Bandera como imagen (flagcdn.com; si no carga, flags/<iso>.png; y por último el emoji)
  const isoOf = id => { const c = (window.COUNTRIES || []).filter(x => x.id === id)[0]; return c && c.flag ? String(c.flag).toLowerCase().replace(/[^a-z-]/g, '') : ''; };
  const flagImg = id => { const code = isoOf(id); return code ? '<img class="lb-fimg" alt="" src="https://flagcdn.com/w320/' + code + '.png" data-e="' + flagOf(id) + '" onerror="if(!this.dataset.l){this.dataset.l=1;this.src=\'flags/' + code + '.png\'}else{this.replaceWith(document.createTextNode(this.dataset.e))}">' : flagOf(id); };
  const nameOf = id => { const c = (window.COUNTRIES || []).filter(x => x.id === id)[0]; return c ? c.name : id; };

  // ---------------- ACCIONES DIPLOMÁTICAS ----------------
  // A = quien actúa/propone, B = el otro. Cada lado aplica SOLO sus propios efectos en su partida.
  // k:'prop' = el otro debe aceptar · k:'now' = efecto inmediato (hostil) · pact = pacto estable
  const ACTIONS = [
    { id: 'aid', t: 'Ofrecer ayuda económica', ic: 'fa-hand-holding-dollar', k: 'prop', cap: 5, escrow: 500, A: { cash: -500, apr: -1 }, B: { cash: 500, eco: 3, apr: 2 }, rel: 7,
      d: 'Envías 500 M€ al otro país (se descuentan al proponer; se devuelven si lo rechaza). Mejora su economía y la relación.' },
    { id: 'aidreq', t: 'Solicitar ayuda económica', ic: 'fa-hand-holding-heart', k: 'prop', cap: 3, A: { cash: 500, eco: 3, apr: 2 }, B: { cash: -500, apr: -1 }, rel: 6,
      d: 'Pides 500 M€ al otro país. Solo se transfiere si acepta y tiene fondos.' },
    { id: 'trade', t: 'Acuerdo comercial', ic: 'fa-ship', k: 'prop', pact: true, cap: 5, A: { eco: 1 }, B: { eco: 1 }, rel: 5,
      d: 'Pacto estable: ambos ganan economía e ingresos cada mes.' },
    { id: 'border', t: 'Pacto fronterizo y migratorio', ic: 'fa-shield-halved', k: 'prop', pact: true, cap: 5, A: { est: 2 }, B: { est: 2 }, rel: 5,
      d: 'Cooperación en las fronteras: ambos ganan estabilidad.' },
    { id: 'defense', t: 'Alianza de defensa', ic: 'fa-jet-fighter', k: 'prop', pact: true, cap: 7, A: { mil: 2 }, B: { mil: 2 }, rel: 4,
      d: 'Maniobras e inteligencia conjuntas: ambos ganan poder militar.' },
    { id: 'press', t: 'Presión diplomática', ic: 'fa-bullhorn', k: 'now', cap: 4, A: { apr: 2 }, B: { apr: -3, est: -3 }, rel: -9,
      d: 'Presionas al otro gobierno: baja su aprobación y estabilidad; la relación se resiente.' },
    { id: 'embargo', t: 'Cierre de frontera y aranceles', ic: 'fa-ban', k: 'now', cap: 6, A: { eco: -2 }, B: { eco: -5 }, rel: -14, breaks: ['trade', 'border', 'science', 'market'],
      d: 'Golpe económico al otro (y algo a ti). Rompe los pactos comercial y fronterizo.' }
  ];
  ACTIONS.push(
    { id: 'summit', t: 'Cumbre bilateral', ic: 'fa-handshake', k: 'prop', cap: 8, A: { cash: -300, apr: 3, con: 2 }, B: { cash: -300, apr: 3, con: 2 }, rel: 10,
      d: 'Foto, discursos y acuerdos: cada país paga 300 M€ y ambos ganan aprobación y confianza.' },
    { id: 'science', t: 'Tratado científico y energético', ic: 'fa-atom', k: 'prop', pact: true, cap: 7, need: { rel: 55 }, A: { eco: 1, emp: 1 }, B: { eco: 1, emp: 1 }, rel: 5,
      d: 'Condición: relación de 55 o más. Mejora economía y empleo de forma estable.' },
    { id: 'market', t: 'Mercado común', ic: 'fa-store', k: 'prop', pact: true, cap: 10, need: { rel: 70, pact: 'trade' }, A: { eco: 3 }, B: { eco: 3 }, rel: 6,
      d: 'Condiciones: acuerdo comercial vigente y relación de 70 o más. Ingresos y crecimiento para ambos.' },
    { id: 'spy', t: 'Operación de espionaje', ic: 'fa-user-secret', k: 'now', cap: 8, spy: true, A: { cash: 250, mil: 2 }, B: { eco: -2 }, rel: 0,
      d: 'Robas secretos (+250 M€ y +2 Ejército). 40 % de que te descubran: escándalo y relación hundida.' });
  ACTIONS.push({ id: 'ceasefire', t: 'Proponer alto el fuego', ic: 'fa-dove', k: 'prop', cap: 0, A: {}, B: {}, rel: 8, war: true,
    d: 'Propones terminar la guerra. Si el otro jugador acepta, la guerra acaba en las dos partidas.' });
  const ACT = id => ACTIONS.filter(x => x.id === id)[0];
  const PACT_FX = { trade: ['eco', 0.02], border: ['est', 0.025], defense: ['mil', 0.025], science: ['emp', 0.025], market: ['eco', 0.035] };
  const unmet = (m, x) => !x.need ? '' : m.rel < x.need.rel ? 'Requiere relación ' + x.need.rel : x.need.pact && !m.pacts[x.need.pact] ? 'Requiere acuerdo comercial' : '';
  const STAT = { eco: 1, est: 1, apr: 1, mil: 1, emp: 1, con: 1 };

  // ---------------- ESTADO ----------------
  let peer = null, link = null, USER = '';
  try { USER = localStorage.getItem('moncloa_user') || ''; } catch (e) { /* sin almacenamiento */ }
  const blank = () => ({ on: true, role: null, code: '', other: null, linked: false, rel: 50, pacts: { trade: false, border: false, defense: false }, inbox: [], log: [], cd: {}, pvp: null });
  const S = () => gameState.mp;
  function ensure() {
    if (!gameState.mp) gameState.mp = blank();
    return gameState.mp;
  }
  const oname = () => { const m = S(); return m && m.other ? m.other.name : 'el otro país'; };
  const oflag = () => { const m = S(); return m && m.other ? flagOf(m.other.id) : '🏳️'; };
  const toast = (t, c) => { try { goalsToast(t, c || '#ef4444'); } catch (e) { console.log(t); } };
  const fmt = n => Math.round(n).toLocaleString('es-ES');

  // ---------------- EFECTOS EN MI PROPIA PARTIDA ----------------
  const treas = () => Number(gameState.treasury) || 0;
  const cap = () => { goalsInit(); return gameState.goals.capital; };
  const spendCap = v => { goalsInit(); gameState.goals.capital -= v; };
  function cash(v, why) { try { registerFinancialTransaction(why || 'Cooperación con ' + oname(), v); } catch (e) { gameState.treasury = treas() + v; } }
  function fx(o, why) {
    Object.keys(o || {}).forEach(k => {
      if (k === 'cash') cash(o.cash, why);
      else if (STAT[k]) { try { focusAccum(focusInit(), k, o[k]); } catch (e) { focusMetricAdd(k, o[k]); } }
    });
  }
  // La relación es UN solo valor compartido (m.rel). Cada cambio se envía al otro jugador como diferencia,
  // y las pestañas Guerra / Relaciones exteriores leen y escriben ese mismo valor (propiedad enlazada).
  function setRel(v, quiet) {
    const m = S(); if (!m) return;
    const old = m.rel; m.rel = clamp(Number(v) || 0);
    if (!quiet && m.linked && Math.abs(m.rel - old) > 1e-6) tx({ t: 'reld', dr: Math.round((m.rel - old) * 1000) / 1000 });
    bindRel();
  }
  function bindRel() {
    if (S() && S().coop) return;
    const m = S(); if (!m || !m.other || !m.linked) return;
    const hook = (o, k) => {
      if (!o || k == null) return;
      const ds = Object.getOwnPropertyDescriptor(o, k); if (ds && ds.get && ds.get.mp) return;
      const g = () => { const mm = S(); return mm ? mm.rel : 50; }; g.mp = 1;
      try { Object.defineProperty(o, k, { get: g, set: v => { if (S()) setRel(v); }, enumerable: true, configurable: true }); } catch (e) { /* propiedad bloqueada */ }
    };
    try { const k = INTL_KEY[m.other.id], I = intlInit(); if (k && I.rel) hook(I.rel, k); } catch (e) { /* sin INTL */ }
    try { const id = wiso(m.other.id), W = gameState.wr || (gameState.wr = {}); if (id != null) { W.rel = W.rel || {}; hook(W.rel, id); } } catch (e) { /* sin mapa de Guerra */ }
  }
  function log(t) {
    const m = S(); if (!m) return;
    m.log.unshift({ d: gameState.daysInOffice || 0, t }); m.log.length = Math.min(m.log.length, 12);
    try { addNewsToTicker(t, 'Cooperación'); } catch (e) { /* sin ticker */ }
  }

  // ---------------- MENSAJES (lo único que viaja por la red) ----------------
  const tx = o => { const m = S(); if (link && link.open) link.send(Object.assign({ rel: m ? Math.round(m.rel * 100) / 100 : undefined, p: m ? m.pacts : undefined }, o)); };
  const adopt = d => {   // confirma la relación y los pactos con los valores del emisor
    const m = S(); if (!m || !d) return;
    if (d.auth && typeof d.rel === 'number' && isFinite(d.rel)) setRel(d.rel, true);   // solo el anfitrión corrige el valor absoluto
    if (d.p && typeof d.p === 'object') Object.keys(m.pacts).forEach(k => { if (typeof d.p[k] === 'boolean') m.pacts[k] = d.p[k]; });
  };

  // ---------------- RELOJ COMPARTIDO (lockstep) ----------------
  // Cada jugador corre su partida, pero ningún reloj puede ir más de 1 día por delante del otro:
  //  · el día común de inicio (m.day0) se fija una sola vez y se guarda con la partida (sobrevive a las reconexiones);
  //  · si vas por delante, el tick se SALTA (no se toca la velocidad, así no hay bloqueos cruzados);
  //  · pausa y velocidad solo se comparten cuando las cambia una persona (botones o barra espaciadora),
  //    no cuando las cambia un popup, una campaña o unas elecciones;
  //  · si se cae la conexión el tiempo se detiene en los dos hasta reconectar.
  const X = { ready: false, sent: false, day: null, seen: 0, waiting: false, applying: false, shared: 0, pend: null, fast: 1 };
  const inGame = () => gameState.step === 4 || gameState.step === 5;
  const started = () => { const m = S(); return !!(m && m.day0 != null); };
  const elapsed = () => { const m = S(); return (gameState.daysInOffice || 0) - (m && m.day0 != null ? m.day0 : (gameState.daysInOffice || 0)); };
  const inSession = () => { const m = S(); return !!(m && m.role && m.other && !m.coop); };
  const resetClock = () => { X.ready = false; X.sent = false; X.day = null; X.waiting = false; X.seen = Date.now(); };
  const MODALS = ['vito-quiles-modal', 'campus-modal', 'xm-modal', 'council-modal', 'crisis-modal', 'election-overlay', 'emergent-alert-modal'];
  const busy = () => !(gameState.step === 4 || gameState.step === 5) || !!(gameState.pgeActive || gameState.activeDynamicEvent || gameState.activeNewsPopup || gameState.coupActive || gameState.currentCampaignQuestion || MODALS.some(id => document.getElementById(id)));
  function userSpeedAct() {   // ¿lo ha cambiado una persona con los controles de tiempo?
    const e = window.event; if (!e || !e.isTrusted) return false;
    if (e.type === 'keydown') return e.code === 'Space';
    if (e.type !== 'click') return false;
    const t = e.target && e.target.closest ? e.target.closest('[onclick]') : null;
    return !!(t && /speed|togglePause/i.test(t.getAttribute('onclick') || ''));   // setGameSpeed, CAMP.speed, MA.speed (pestaña de Marruecos)…
  }
  const _sg = setGameSpeed;
  function localSpeed(v) { X.applying = true; try { _sg(v); } finally { X.applying = false; } }
  setGameSpeed = function (v) {
    const m = S();
    if (m && inSession() && !X.applying) {
      if (v > 0 && !started()) { localSpeed(0); toast('Reloj compartido: esperando a que el otro jugador llegue a la partida.', '#d9a726'); return; }
      if (v > 0 && !m.linked) { localSpeed(0); toast('Sin conexión con ' + oname() + ': el tiempo está detenido hasta reconectar.', '#d9a726'); return; }
      if (started() && m.linked) {
        if (userSpeedAct()) { X.shared = v; tx({ t: 'spd', v }); }
        else if (v > 0 && X.shared === 0) { localSpeed(0); return; }   // el otro jugador tiene la partida en pausa
      }
    }
    return _sg.apply(this, arguments);
  };
  function applyRemoteSpeed(v) {
    if (!started() || [0, 1, 2, 3].indexOf(v) < 0) return;
    X.shared = v;
    if (v === 0) { X.pend = null; if (gameState.gameSpeed !== 0) localSpeed(0); return; }
    if (busy()) { X.pend = v; return; }   // tienes un popup o una pantalla abierta: se aplicará al cerrarla
    X.pend = null; localSpeed(v);
  }
  function sendReady() { const m = S(); if (m && m.linked) { X.sent = inGame(); tx({ t: 'rdy', r: X.sent }); } }
  function checkStart() {   // cuando los dos están dentro por primera vez: se pausa y se fija el día 0 común
    const m = S(); if (!m || m.coop || !m.linked || started() || !X.ready || !inGame()) return;
    m.day0 = gameState.daysInOffice || 0; X.day = 0; X.shared = 0; localSpeed(0);
    toast('Reloj compartido: pulsad ▶ para empezar a la vez.', '#d9a726');
  }
  function clockMsg(d) {
    if (d.t === 'rdy') { X.ready = !!d.r; checkStart(); }
    else if (d.t === 'spd') applyRemoteSpeed(d.v);
    else if ((d.t === 'day' || d.t === 'hb') && typeof d.n === 'number' && isFinite(d.n)) X.day = d.n;
  }
  function clockUi() {   // aviso fijo cuando el reloj está esperando al otro jugador o sin conexión
    const m = S(); let txt = '', red = false;
    if (m && inSession() && started() && gameState.step >= 4) {
      if (!m.linked) { txt = '⚠ Sin conexión con ' + oname() + ' · reconectando… (el tiempo está detenido)'; red = true; }
      else if (X.waiting) txt = '⏳ Esperando a ' + oname() + ' · tu día ' + elapsed() + ' · su día ' + (X.day == null ? '?' : X.day);
    }
    let b = document.getElementById('mp-clock');
    if (!txt) { if (b) b.remove(); return; }
    if (!b) {
      b = document.createElement('div'); b.id = 'mp-clock';
      b.style.cssText = 'position:fixed;left:50%;top:calc(8px + env(safe-area-inset-top,0px));transform:translateX(-50%);z-index:9000;padding:6px 14px;border-radius:999px;font:600 12px "Chakra Petch",sans-serif;color:#fff;cursor:pointer;box-shadow:0 8px 24px rgba(0,0,0,.5);max-width:94vw;text-align:center';
      b.onclick = () => { try { switchTab('mp'); } catch (e) { /* sin pestaña */ } };
      document.body.appendChild(b);
    }
    b.style.background = red ? '#b91c1c' : '#a16207'; b.textContent = txt;
  }
  // Latido: cada segundo se avisa del día propio (así el otro sabe cuánto vas aunque estés en pausa o en un popup)
  setInterval(() => {
    const m = S(); if (!m || !m.role) return;
    if (m.linked) {
      tx({ t: 'hb', n: started() ? elapsed() : null, st: gameState.step });
      if (X.seen && Date.now() - X.seen > 15000) lostLink('sin respuesta');
      else if (X.pend != null && !busy()) { const v = X.pend; X.pend = null; if (X.shared === v) localSpeed(v); }
    }
    try { clockUi(); } catch (e) { /* sin DOM */ }
  }, 1000);
  // ---------------- CONFIGURACIÓN (la decide el anfitrión) ----------------
  const FREE = 99;   // «Sin límite»: el motor usa 99 legislaturas para el modo libre
  const diffName = k => (typeof DIFFICULTY !== 'undefined' && DIFFICULTY[k]) ? DIFFICULTY[k].name : k;
  function applyCfg() { const m = S(); if (m && m.cfg) { gameState.difficulty = m.cfg.diff; gameState.campaignLegs = m.cfg.legs; } }
  const cfgLine = m => 'Dificultad: <b class="text-amber-300">' + esc(diffName(m.cfg && m.cfg.diff)) + '</b> · Modo: <b class="text-amber-300">Sin límite</b> <span class="text-slate-500">(lo decide el anfitrión)</span>';
  // Al empezar, los dos jugadores van directo al reparto de escaños y coaliciones (sin elegir escenario)
  function startGame() {
    if (gameState.step !== 1) { L.on = false; render(); return; }
    applyCfg(); L.on = false;
    const all = typeof SCENARIOS !== 'undefined' ? SCENARIOS : {}, ids = Object.keys(all);
    if (!ids.length) { render(); return; }
    selectScenario(all.ACTUAL ? 'ACTUAL' : ids[0]);   // pasa al paso 2: reparto de escaños (luego, pactómetro)
  }
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  // ---------------- LÓGICA DIPLOMÁTICA ----------------
  function act(id) {
    const m = S(), x = ACT(id);
    if (!m || !x) return;
    if (!m.linked) return toast('No hay conexión con el otro jugador.');
    if ((x.pact && m.pacts[id]) || (m.cd[id] || 0) > 0) return;
    if (cap() < x.cap) return toast('Capital político insuficiente.');
    if (unmet(m, x)) return toast(unmet(m, x) + '.');
    if (x.k === 'prop') {
      if (m.inbox.some(i => i.mine && i.id === id)) return toast('Ya hay una propuesta pendiente.');
      if (x.escrow && treas() < x.escrow) return toast('Fondos insuficientes.');
      spendCap(x.cap);
      if (x.escrow) cash(-x.escrow, 'Ayuda a ' + oname());
      const u = uid(); m.inbox.push({ uid: u, id, mine: true });
      tx({ t: 'prop', uid: u, id });
      log('Propones a ' + oname() + ': ' + x.t + '.');
    } else {
      spendCap(x.cap); m.cd[id] = 20;
      const caught = x.spy && Math.random() < 0.4;
      if (caught) { fx({ apr: -4, con: -3 }); setRel(m.rel - 18); toast('Tus agentes han sido <b>descubiertos</b>: escándalo internacional.', '#ef4444'); }
      else { fx(x.A, x.t); setRel(m.rel + x.rel); if (x.spy) toast('Operación completada sin dejar rastro.', '#10b981'); }
      (x.breaks || []).forEach(k => { m.pacts[k] = false; });
      tx({ t: 'now', id, caught: !!caught });
      log((caught ? 'Descubierta tu ' : 'Acción contra ' + oname() + ': ') + x.t + '.');
    }
    render();
  }
  function answer(u, ok) {
    const m = S(), it = m && m.inbox.filter(i => i.uid === u && !i.mine)[0], x = it && ACT(it.id);
    if (!it || !x) return;
    if (ok) {
      if (x.B.cash < 0 && treas() < -x.B.cash) return toast('Fondos insuficientes para aceptar.');
      fx(x.B, (x.B.cash < 0 ? 'Ayuda a ' : 'Ayuda recibida de ') + oname());
      if (x.pact) m.pacts[x.id] = true; else m.cd[x.id] = 20;
      setRel(m.rel + x.rel);
      if (x.id === 'summit') toast('Cumbre celebrada.', '#10b981');
      if (x.id === 'ceasefire') { m.pvp = null; try { realPeace(); } catch (e) { /* sin guerra local */ } }
      log('Aceptas «' + x.t + '» de ' + oname() + '.');
    } else { setRel(m.rel - 2); log('Rechazas «' + x.t + '» de ' + oname() + '.'); }
    m.inbox = m.inbox.filter(i => i.uid !== u);
    tx({ t: 'res', uid: u, id: x.id, ok: !!ok });
    render();
  }
  function onData(d) {
    const m = S(); if (!m || !d || typeof d.t !== 'string') return;
    X.seen = Date.now();
    if (d.t === 'name') { if (m.other) { m.other.name = String(d.n || m.other.name).slice(0, 40); toast('<b>' + esc(m.other.user || m.other.name) + '</b> ahora gobierna: <b>' + esc(m.other.name) + '</b>', '#38bdf8'); try { render(); } catch (e) { /* sin render */ } } return; }
    if (d.t === 'hello') {
      m.linked = true; R.n = 0;
      if (!d.re) tx({ t: 'hello', re: true, c: myC().id, n: myNm(), u: USER });   // el otro (re)entra: se le contesta para que sepa que estás ahí
      m.other = { id: String(d.c || '').slice(0, 24), name: String(d.n || d.c || 'Otro país').slice(0, 30), user: String(d.u || '').slice(0, 16) };
      if (m.role === 'host') {   // el anfitrión arbitra el valor inicial de la relación (el de su propia partida, si existe)
        try { const k = INTL_KEY[m.other.id], I = intlInit(); if (k && I.rel && I.rel[k] != null) m.rel = clamp(I.rel[k]); } catch (e) { /* sin INTL */ }
        tx({ t: 'sync', auth: true, cfg: m.cfg, go: !L.on });
      }
      if (m.other.id === myC().id) {   // mismo país: eso se juega en el modo Cooperativo
        toast('Habéis elegido el mismo país. Para gobernarlo juntos usad el modo <b>Cooperativo (2–4)</b> de la pantalla de inicio.', '#d9a726');
        closeNet(); gameState.mp = null; L.view = 'home'; L.err = 'Mismo país: usad «Cooperativo (2–4)».'; render(); return;
      }
      m.coop = false;
      if (started()) {   // reconexión en mitad de la partida: los dos paran y reanudan a la vez
        X.shared = 0; X.pend = null; X.day = null; if (gameState.gameSpeed) localSpeed(0);
        toast(esc(m.other.user || m.other.name) + ' (' + esc(m.other.name) + ') ha vuelto. Pulsad ▶ para seguir a la vez.', '#10b981');
      } else toast(esc(m.other.user || m.other.name) + ' (' + esc(m.other.name) + ') se ha conectado.', '#10b981');
      sendReady(); checkStart(); render(); return;
    }
    if (d.t === 'reld') { if (typeof d.dr === 'number' && isFinite(d.dr)) setRel(m.rel + Math.max(-100, Math.min(100, d.dr)), true); render(); return; }
    if (d.t === 'rdy' || d.t === 'spd' || d.t === 'day' || d.t === 'hb') { clockMsg(d); return; }
    if (d.t === 'sync') {
      if (d.auth && m.role === 'guest') {
        adopt(d);
        if (d.go && L.on && m.role === 'guest') setTimeout(startGame, 0);
        if (d.cfg && typeof d.cfg.diff === 'string') { m.cfg = { diff: (typeof DIFFICULTY !== 'undefined' && DIFFICULTY[d.cfg.diff]) ? d.cfg.diff : 'normal', legs: FREE }; applyCfg(); }
      }
      render(); return;
    }
    if (d.t === 'go') { if (m.role === 'guest' && L.on) startGame(); return; }
    if (d.t === 'wdec' || d.t === 'wst' || d.t === 'wabs' || d.t === 'wend') { onWar(d); return; }
    if (d.t === 'wpz' || d.t === 'wterm' || d.t === 'wdebt' || d.t === 'wtrib' || d.t === 'wocc') { onPeace(d); return; }
    if (d.t === 'wown') { const v = Number(d.s); if (isFinite(v)) m.rivalScore = Math.max(0, Math.min(100, v)); return; }
    if (d.t === 'wpact') {   // el otro jugador te paga un pacto de cooperación: el dinero llega a tu tesorería
      const amt = Math.max(0, Math.min(400, Number(d.amt) || 0));
      if (amt) cash(amt, 'Pacto de cooperación con ' + oname());
      adopt(d); log(oname() + ' firma un pacto de cooperación contigo (+' + amt + ' M€).');
      toast(oflag() + ' ' + esc(oname()) + ' te envía <b>' + amt + ' M€</b> por un pacto de cooperación', '#10b981'); render(); return;
    }
    if (d.t === 'wsanc') {   // sanciones del otro jugador: tu relación con él también baja
      adopt(d); log(oname() + ' te impone sanciones.');
      toast(oflag() + ' ' + esc(oname()) + ' te ha impuesto <b>sanciones</b>: la relación empeora'); render(); return;
    }
    const x = ACT(d.id);
    if (d.t === 'prop' && x && x.k === 'prop' && typeof d.uid === 'string') {
      if (m.inbox.some(i => i.uid === d.uid)) return;
      m.inbox.push({ uid: d.uid, id: x.id, mine: false });
      log(oname() + ' te propone: ' + x.t + '.'); toast(oflag() + ' ' + esc(oname()) + ' te propone: ' + esc(x.t), '#d9a726');
    } else if (d.t === 'res' && x) {
      const it = m.inbox.filter(i => i.uid === d.uid && i.mine)[0]; if (!it) return;
      m.inbox = m.inbox.filter(i => i.uid !== d.uid);
      if (d.ok) {
        const a = Object.assign({}, x.A); if (x.escrow) delete a.cash;   // la ayuda ya se pagó al proponer
        fx(a, 'Ayuda de ' + oname()); if (!x.pact) m.cd[x.id] = 20;
        if (x.id === 'ceasefire') { m.pvp = null; try { realPeace(); } catch (e) { /* sin guerra local */ } }
        log(oname() + ' acepta «' + x.t + '».'); toast(oflag() + ' ' + esc(oname()) + ' acepta: ' + esc(x.t), '#10b981');
      } else {
        if (x.escrow) cash(x.escrow, 'Ayuda devuelta por ' + oname());
        log(oname() + ' rechaza «' + x.t + '».'); toast(oflag() + ' ' + esc(oname()) + ' rechaza: ' + esc(x.t));
      }
      adopt(d);
    } else if (d.t === 'now' && x && x.k === 'now') {
      if (!(x.spy && d.caught)) fx(x.B); (x.breaks || []).forEach(k => { m.pacts[k] = false; }); adopt(d);
      if (x.spy && !d.caught) { log('Se detectan fugas de información de origen desconocido.'); toast('Se detectan <b>fugas de información</b> de origen desconocido.', '#d9a726'); }
      else { const t = x.spy ? 'Has descubierto espías de ' + oname() : oname() + ' aplica contra ti: ' + x.t; log(t + '.'); toast(oflag() + ' ' + esc(t)); }
    }
    render();
  }
  // Cada día: efectos propios de los pactos. La deriva de la relación solo la calcula el anfitrión y la confirma al otro.
  function daily() {
    const m = S(); if (!m) return;
    const d = gameState.daysInOffice || 0, pk = Object.keys(m.pacts).filter(k => m.pacts[k]);
    Object.keys(m.cd).forEach(k => { if (m.cd[k] > 0) m.cd[k]--; });
    pk.forEach(k => fx({ [PACT_FX[k][0]]: PACT_FX[k][1] }));
    try { pvpDaily(); } catch (e) { console.error(e); }
    try { const W = gameState.wr; if (W && m.linked) tx({ t: 'wown', s: Math.round((W.t + W.m + W.a) / 3) }); } catch (e) { /* sin ejército */ }
    try { bindRel(); } catch (e) { /* sin mapa */ }
    try { debtDaily(m, d); } catch (e) { console.error(e); }
    try { aftermath(m, d); } catch (e) { console.error(e); }
    if (m.pacts.trade && d % 30 === 0) cash(150, 'Pacto comercial con ' + oname());
    if (m.linked && started()) tx({ t: 'day', n: elapsed() });
    if (m.role === 'host' && m.linked) {
      if (pk.length) setRel(m.rel + 0.05 * pk.length);
      if (!m._s || d % 5 === 0) { tx({ t: 'sync', auth: true }); m._s = true; }   // el anfitrión fija el valor exacto de la relación al empezar y cada 5 días
    }
  }


  // ---------------- GUERRA ENTRE JUGADORES ----------------
  // Si atacas desde el mapa de Guerra al país del otro jugador: la relación se desploma, se rompen los pactos,
  // y el otro recibe el aviso, inicia una guerra defensiva en su partida y puede resistir con sus operaciones.
  // Cada 5 días los dos frentes se empujan entre sí; quien gana o pide paz lo comunica al otro.
  const WISO = { espana: 724, marruecos: 504, eeuu: 840, francia: 250, alemania: 276, rusia: 643, coreanorte: 408 };   // código del país en el mapa de Guerra (añade aquí los países nuevos)
  const wiso = id => WISO[id] || ((window.COUNTRIES || []).filter(c => c.id === id)[0] || {}).iso;
  const WAR = () => gameState.wr && gameState.wr.war;
  const pvpTarget = id => { const m = S(); return !!(m && m.linked && m.other && wiso(m.other.id) === id); };
  // Cualquier cambio de relación con el otro jugador (Relaciones exteriores, Guerra, eventos) pasa por el valor compartido
  const _is0 = window.intlShift;
  window.intlShift = function (c) {
    try { const m = S(); if (m && m.linked && m.other && INTL_KEY[m.other.id] === c) bindRel(); } catch (e) { /* sin enlace */ }
    return _is0.apply(this, arguments);
  };
  const _wp = window.warPact, _wsn = window.warSanction;
  window.warPact = function (id) {
    const m = S(); if (!pvpTarget(id)) return _wp.apply(this, arguments);
    if (treas() < 400) return toast('Fondos insuficientes (400 M€).');
    cash(-400, 'Pacto de cooperación con ' + oname()); setRel(m.rel + 15);
    tx({ t: 'wpact', amt: 400 }); log('Pacto de cooperación con ' + oname() + ' (−400 M€, enviados a su tesorería).');
    toast(oflag() + ' Pacto con ' + esc(oname()) + ': <b>400 M€</b> enviados a su tesorería', '#10b981'); render();
  };
  window.warSanction = function (id) {
    const m = S(); if (!pvpTarget(id)) return _wsn.apply(this, arguments);
    const b0 = m.rel, r = _wsn.apply(this, arguments); if (m.rel === b0) setRel(b0 - 15);
    tx({ t: 'wsanc' }); log('Sanciones contra ' + oname() + '.'); render(); return r;
  };
  const _peace0 = window.warPeace;

  // ================= PAZ NEGOCIADA · TÉRMINOS DE VICTORIA · DEUDA Y CAMBIO DE PRESIDENTE =================
  const realPeace = () => { try { _peace0(); } catch (e) { /* sin guerra local */ } };
  function ov(html) { ovClose(); const d = document.createElement('div'); d.id = 'mp-ov'; d.className = 'fixed inset-0 bg-black/85 z-[10000] flex items-center justify-center p-4 overflow-y-auto'; d.innerHTML = '<div class="hoi-box border-2 border-amber-500 max-w-md w-full p-5 rounded space-y-3 font-hoi-tech">' + html + '</div>'; document.body.appendChild(d); }
  function ovClose() { const o = document.getElementById('mp-ov'); if (o) o.remove(); }
  const obtn = (fn, t, sub) => '<button onclick="' + fn + '" class="hoi-button w-full text-left px-3 py-2 rounded text-xs"><b>' + t + '</b>' + (sub ? '<div class="text-[10px] text-slate-400 font-sans">' + sub + '</div>' : '') + '</button>';
  window.mpRival = () => { const m = S(); return (m && m.linked && m.other && m.rivalScore != null) ? { id: wiso(m.other.id), s: m.rivalScore } : null; };
  const legLeft = () => Math.max(0, 1460 - (gameState.daysInOffice || 0));
  const kEco = () => { try { return (typeof MC !== 'undefined' && MC.k) || 1; } catch (e) { return 1; } };
  function newLeader() {   // el ministro de Exteriores o, si no hay, uno al azar de los que tengas asignados
    const ids = gameState.ministers || {}; let id = ids.exteriores;
    if (!id) { const l = Object.values(ids).filter(Boolean); id = l.length ? l[Math.floor(Math.random() * l.length)] : null; }
    let nm = null; try { const r = (typeof REAL_MINISTERS !== 'undefined' ? REAL_MINISTERS : []).filter(x => x.id === id)[0]; nm = r && r.name; } catch (e) { /* sin lista */ }
    return nm || 'un ministro de tu gabinete';
  }
  // El perdedor asume el cambio de presidente y/o la deuda; avisa al vencedor con los importes
  function takeTerms(k) {
    const m = S(); if (!m) return;
    const total = Math.round((k === 'gob' ? 9000 : 6000) * kEco()), months = Math.max(1, Math.floor(legLeft() / 30));
    m.debt = { to: oname(), total, left: total, monthly: Math.max(1, Math.round(total / months)) };
    if (k === 'gob') { m.puppet = { name: newLeader(), by: oname() }; fx({ apr: -4, est: -3 }); setRel(60); }
    tx({ t: 'wdebt', total, monthly: m.debt.monthly, puppet: m.puppet ? m.puppet.name : null });
    log(k === 'gob' ? 'Un régimen impuesto por ' + oname() + ': ' + m.puppet.name + ' pasa a presidir el país y debes pagar ' + fmt(total) + ' M€.' : 'Debes pagar ' + fmt(total) + ' M€ a ' + oname() + ' hasta fin de legislatura.');
    if (k === 'gob') { try { ov('<span class="bg-red-600 text-white text-[10px] px-2 py-0.5 rounded font-bold">PAÍS INTERVENIDO</span><h3 class="font-hoi-header text-2xl text-red-400">' + esc(oname()) + ' te ha impuesto un gobierno títere</h3>'
      + '<div class="text-xs text-slate-300 space-y-1 font-sans"><p>Tu nuevo presidente es <b class="text-red-300">' + esc(m.puppet.name) + '</b>, nombrado por ' + esc(oname()) + '. El país queda como títere <b>hasta el final de la legislatura</b> (' + legLeft() + ' días).</p>'
      + '<p>Deuda total: <b>' + fmt(total) + ' M€</b> · pago mensual: <b>' + fmt(m.debt.monthly) + ' M€</b> · pendiente: <b>' + fmt(m.debt.left) + ' M€</b>. Pierdes apoyo y estabilidad mientras dure.</p></div>'
      + obtn('MPW.close()', 'Entendido')); } catch (e) { /* sin modal */ } }
    toast(oflag() + (k === 'gob' ? ' <b>' + esc(m.puppet.name) + '</b> sustituye al presidente. ' : ' ') + 'Deuda con ' + esc(oname()) + ': <b>' + fmt(total) + ' M€</b> en pagos mensuales', '#ef4444');
  }
  function debtDaily(m, d) {
    if (m.debt && m.debt.left > 0 && d % 30 === 0 && m.linked) {
      const pay = Math.min(m.debt.monthly, m.debt.left); cash(-pay, 'Pago de la deuda a ' + oname()); m.debt.left -= pay; tx({ t: 'wtrib', amt: pay });
      log('Pagas ' + fmt(pay) + ' M€ de deuda a ' + oname() + ' (quedan ' + fmt(m.debt.left) + ').');
    }
    if (m.annexIncome && d % 30 === 0) cash(m.annexIncome, 'Administración del territorio anexionado');
    if (m.occupied && d % 30 === 0 && m.linked) {
      if (d >= m.occupied.until) { m.occupied = null; log('Termina la anexión: recuperas el control de tu país.'); }
      else { const tr = Math.round(800 * kEco()); cash(-tr, 'Tributo a ' + oname() + ' (país anexionado)'); tx({ t: 'wtrib', amt: tr }); }
    }
  }
  function termsModal() {
    const m = S(); if (!m || !m.terms) return;
    try { window.warCancel(); } catch (e) { /* sin modal del motor */ }   // sustituye al cuadro de términos del motor
    ov('<span class="bg-emerald-500 text-black text-[10px] px-2 py-0.5 rounded font-bold">VICTORIA</span><h3 class="font-hoi-header text-2xl text-emerald-400">Términos de paz con ' + esc(oname()) + '</h3>'
      + obtn("MPW.terms('rep')", 'Exigir una deuda de guerra', 'Pagará ' + fmt(6000 * kEco()) + ' M€ en pagos mensuales hasta fin de legislatura. Conserva a su presidente.')
      + obtn("MPW.terms('gob')", 'Cambiar al presidente', 'Su presidente es sustituido por su ministro de Exteriores (o uno de su gabinete al azar). Sigue siendo ' + esc(oname()) + ' quien gobierna, y te paga ' + fmt(9000 * kEco()) + ' M€ hasta fin de legislatura.')
      + obtn("MPW.terms('anex')", 'Anexionar el país', 'Pasa a ser tuyo hasta las próximas elecciones: controlas sus recursos (ingresos mensuales y tributo) y restringes sus decisiones de gobierno. Puedes liberarlo convocando elecciones.'));
  }
  function applyTerms(k) {   // en el vencedor
    const m = S(); if (!m) return; m.terms = false; ovClose();
    const W = gameState.wr; if (W) W.pend = null;
    try { focusMetricAdd('apr', 8); focusMetricAdd('mil', 6); goalsInit(); gameState.goals.capital = Math.min(100, gameState.goals.capital + 12); } catch (e) { /* sin metas */ }
    if (k === 'anex') {
      try { if (W) { W.terr = W.terr || []; W.terr.push({ id: wiso(m.other.id), n: oname() }); } } catch (e) { /* sin territorios */ }
      m.annexIncome = Math.round(500 * kEco()); fx({ eco: 3, est: -2 }); setRel(100);
      tx({ t: 'wterm', k }); log('Anexionas ' + oname() + ': ahora la administras tú.'); toast(oflag() + ' <b>' + esc(oname()) + ' anexionado</b>', '#10b981');
    } else { tx({ t: 'wterm', k }); log('Impones a ' + oname() + (k === 'gob' ? ' un cambio de presidente y una deuda.' : ' una deuda de guerra.')); }
    try { if (W) { W.hist = W.hist || []; W.hist.unshift(oname() + ': VICTORIA (' + { rep: 'deuda de guerra', gob: 'cambio de presidente', anex: 'anexión' }[k] + ')'); W.hist = W.hist.slice(0, 8); } } catch (e) { /* sin historial */ }
    render();
  }
  function annexed() {   // en el perdedor: el país queda ANEXIONADO hasta que se convoquen elecciones (el vencedor decide por él)
    const m = S(); if (!m) return;
    m.occupied = { by: oname(), until: (gameState.daysInOffice || 0) + legLeft() };
    log(oname() + ' anexiona tu país hasta las próximas elecciones.');
    try { fxPlay('event'); } catch (e) { /* sin audio */ }
    ov('<span class="bg-red-600 text-black text-[10px] px-2 py-0.5 rounded font-bold">PAÍS ANEXIONADO</span><h3 class="font-hoi-header text-xl text-red-300">' + oflag() + ' ' + esc(oname()) + ' controla tu país</h3>'
      + '<p class="text-xs text-slate-300 font-sans">Hasta que se convoquen elecciones (como máximo ' + legLeft() + ' días) ' + esc(oname()) + ' administra tus recursos: te exige un tributo mensual y <b>decide por ti</b> los decretos, nombramientos, presupuestos, deuda, proyectos y operaciones militares. Solo puedes atender las crisis y noticias que surjan.</p>'
      + obtn('MPW.close()', 'Entendido', 'La partida continúa.'));
    toast(oflag() + ' <b>País anexionado</b> por ' + esc(oname()), '#ef4444'); render();
  }
  const OCC = () => { const m = S(); return m && m.occupied && (gameState.daysInOffice || 0) < m.occupied.until ? m.occupied : null; };
  function occBlock(name) {
    const o = OCC(); if (!o) return false;
    toast('<i class="fa-solid fa-lock"></i> País anexionado: ' + name + ' lo decide ' + esc(o.by) + ' hasta que se convoquen elecciones.', '#ef4444'); return true;
  }
  ['enactPolicy|Decretos', 'updateMinister|Nombramientos', 'abolishMinistry|Ministerios', 'restoreMinistry|Ministerios', 'submitBudget|Presupuestos', 'debtIssue|Deuda', 'debtRepay|Deuda', 'goalsAct|Grandes decisiones', 'warBuild|Rearme', 'warTech|Investigación militar', 'warOp|Operaciones militares', 'warAsk|Declaraciones de guerra', 'adelantarElecciones|Elecciones anticipadas'].forEach(x => {
    const [fn, nm] = x.split('|'), o = window[fn]; if (typeof o !== 'function') return;
    window[fn] = function () { if (occBlock(nm)) return; return o.apply(this, arguments); };
  });
  // Mensajería de paz y términos
  function onPeace(d) {
    const m = S(); if (!m) return;
    if (d.t === 'wpz') {
      if (d.k === 'ask') {
        if (m.peaceOut) { m.pvp = null; m.peaceOut = false; ovClose(); realPeace(); tx({ t: 'wpz', k: 'yes' }); log('Ambos pedís la paz: alto el fuego.'); render(); return; }
        m.peaceIn = true; try { fxPlay('event'); } catch (e) { /* sin audio */ }
        ov('<span class="bg-amber-500 text-black text-[10px] px-2 py-0.5 rounded font-bold">NEGOCIACIÓN</span><h3 class="font-hoi-header text-xl text-amber-300">' + oflag() + ' ' + esc(oname()) + ' pide la paz</h3><p class="text-xs text-slate-300 font-sans">Puedes aceptar el alto el fuego, rechazarlo y seguir luchando, o exigir como condición que cambie de presidente y pague una deuda.</p>'
          + obtn('MPW.pz(\'yes\')', 'Aceptar el alto el fuego', 'La guerra termina en las dos partidas.') + obtn('MPW.pz(\'no\')', 'Rechazar', 'La guerra continúa.')
          + obtn('MPW.pz(\'demand\')', 'Exigir cambio de presidente', 'Su presidente será sustituido por su ministro de Exteriores (o uno al azar) y pagará ' + fmt(9000 * kEco()) + ' M€ hasta fin de legislatura.'));
      } else if (d.k === 'yes') { m.pvp = null; m.peaceOut = false; ovClose(); realPeace(); log(oname() + ' acepta el alto el fuego.'); toast(oflag() + ' ' + esc(oname()) + ' acepta el alto el fuego', '#10b981'); }
      else if (d.k === 'no') { m.peaceOut = false; ovClose(); log(oname() + ' rechaza la paz.'); toast(oflag() + ' ' + esc(oname()) + ' rechaza el alto el fuego'); }
      else if (d.k === 'demand') {
        m.peaceOut = false; const nm = newLeader(); m.nextLeader = nm;
        ov('<span class="bg-red-600 text-black text-[10px] px-2 py-0.5 rounded font-bold">CONDICIÓN</span><h3 class="font-hoi-header text-xl text-red-300">' + oflag() + ' ' + esc(oname()) + ' exige un cambio de presidente</h3><p class="text-xs text-slate-300 font-sans">A cambio de la paz, tu presidente sería sustituido por <b>' + esc(nm) + '</b> y pagarías ' + fmt(9000 * kEco()) + ' M€ hasta fin de legislatura. Seguirías gobernando tú.</p>'
          + obtn("MPW.cond(true)", 'Aceptar la condición', 'Termina la guerra.') + obtn("MPW.cond(false)", 'Rechazar', 'La guerra continúa.'));
      } else if (d.k === 'agree') { m.pvp = null; ovClose(); realPeace(); log(oname() + ' acepta tus condiciones.'); toast(oflag() + ' ' + esc(oname()) + ' acepta: cambia de presidente y te pagará la deuda', '#10b981'); }
      else if (d.k === 'refuse') { ovClose(); log(oname() + ' rechaza tu condición.'); toast(oflag() + ' ' + esc(oname()) + ' rechaza la condición: la guerra continúa'); }
    } else if (d.t === 'wterm') {
      if (d.k === 'anex') annexed(); else takeTerms(d.k);
    } else if (d.t === 'wocc') {
      if (d.k === 'release') { m.occupied = null; ovClose(); log(oname() + ' convoca elecciones y te devuelve el control de tu país.'); toast(oflag() + ' <b>' + esc(oname()) + ' pone fin a la anexión</b>: vuelves a gobernar', '#10b981'); try { fxPlay('ok'); } catch (e) { /* sin audio */ } }
      else if (d.k === 'tribute') { const a = Math.max(0, Math.min(1e6, Number(d.amt) || 0)); cash(-a, 'Tributo extraordinario a ' + oname()); log(oname() + ' te exige un tributo extraordinario de ' + fmt(a) + ' M€.'); tx({ t: 'wtrib', amt: a }); }
    } else if (d.t === 'wdebt') {
      m.debtIn = { total: d.total, monthly: d.monthly, left: d.total }; if (d.puppet) m.puppetOther = d.puppet;
      log(oname() + ' deberá pagarte ' + fmt(d.total) + ' M€.'); toast(oflag() + ' ' + esc(oname()) + ' te pagará <b>' + fmt(d.total) + ' M€</b>' + (d.puppet ? ' y su presidente pasa a ser <b>' + esc(d.puppet) + '</b>' : ''), '#10b981');
    } else if (d.t === 'wtrib') {
      const amt = Math.max(0, Math.min(1e6, Number(d.amt) || 0)); if (amt) { cash(amt, 'Pago de la deuda de ' + oname()); if (m.debtIn) m.debtIn.left = Math.max(0, m.debtIn.left - amt); log(oname() + ' te paga ' + fmt(amt) + ' M€ de su deuda.'); }
    }
    render();
  }

  // ================= REPERCUSIONES DE LA GUERRA E INTERVENCIÓN EXTERIOR =================
  // Efectos diarios sobre el país (también si el atacante te bombardea y no tienes guerra local) + titulares.
  function aftermath(m, d) {
    const w = WAR(), id = m.other && wiso(m.other.id), live = m.pvp && w && w.id === id;
    const f = live ? w.prog : 0, nm = oname();
    if (m.pvp) {
      fx({ eco: -0.02, est: -0.02 });                       // economía de guerra
      if (f <= -50) fx({ eco: -0.04, est: -0.05, apr: -0.03 });   // territorio ocupado y ciudades bajo ataque
      else if (f >= 50) fx({ apr: 0.03, mil: 0.02 });             // euforia de las victorias
      if (d % 6 === 0) {
        const pos = ['Las tropas avanzan sobre ' + nm + ' y el país celebra los avances en el frente.', 'Mercados y bolsa respiran: el frente contra ' + nm + ' favorece al Gobierno.'],
              neg = ['Ciudades bajo los ataques de ' + nm + ': colas, apagones y protestas pidiendo la paz.', 'Los refugiados del frente colapsan los servicios y crece el miedo al desabastecimiento.'],
              mid = ['La guerra con ' + nm + ' se estanca: el gasto militar dispara el déficit.', 'Las familias sufren la subida de precios por la economía de guerra.'];
        const a = f >= 25 ? pos : f <= -25 ? neg : mid;
        try { addNewsToTicker(a[Math.floor(Math.random() * a.length)], 'Guerra'); } catch (e) { /* sin ticker */ }
        if (f >= 25) fx({ apr: 1 }); else if (f <= -25) fx({ apr: -1.5, est: -1 });
        if (f <= -60) fx({ eco: -1.5 });
      }
    }
    if (m.puppet) fx({ est: -0.02, apr: -0.03 });           // resentimiento por el presidente impuesto
    if (m.debt && m.debt.left > 0) fx({ apr: -0.01 });      // la deuda con el vencedor pesa en la opinión pública
    if (d % 2 === 0) statusBadge();
  }
  // Cuadro fijo en el menú lateral: guerra, intervención exterior, deuda y tutela sobre el otro país
  function statusBadge() {
    const host = document.querySelector('header .sidebar-nav-list'); if (!host) return;
    const m = S(), rows = [];
    if (m && gameState.step === 4) {
      const w = WAR();
      if (m.pvp) rows.push(['fa-person-rifle', 'EN GUERRA con ' + oname() + (w && m.pvp.local ? ' · frente ' + Math.round(w.prog) : ''), '#ef4444']);
      if (m.peaceOut) rows.push(['fa-dove', 'Paz propuesta a ' + oname() + ': esperando respuesta', '#d9a726']);
      if (m.puppet) rows.push(['fa-user-lock', 'PAÍS TÍTERE de ' + m.puppet.by + ' hasta fin de legislatura (' + legLeft() + ' d) · presidente impuesto: ' + m.puppet.name, '#ef4444']);
      if (m.debt && m.debt.left > 0) rows.push(['fa-coins', 'Deuda con ' + m.debt.to + ': quedan ' + fmt(m.debt.left) + ' de ' + fmt(m.debt.total) + ' M€ (' + fmt(m.debt.monthly) + '/mes)', '#d9a726']);
      if (m.debtIn && m.debtIn.left > 0) rows.push(['fa-hand-holding-dollar', 'Tutelas a ' + oname() + (m.puppetOther ? ' (presidente: ' + m.puppetOther + ')' : '') + ' hasta fin de legislatura · te debe ' + fmt(m.debtIn.left) + ' de ' + fmt(m.debtIn.total) + ' M€ (' + fmt(m.debtIn.monthly) + '/mes)', '#10b981']);
      if (OCC()) rows.push(['fa-lock', 'ANEXIONADO por ' + OCC().by + ': decisiones de gobierno restringidas hasta elecciones', '#ef4444']);
      if (m.annexIncome) rows.push(['fa-flag', 'Has anexionado ' + oname() + ': +' + fmt(m.annexIncome) + ' M€/mes', '#10b981']);
    }
    let b = document.getElementById('mp-status');
    if (!rows.length) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('div'); b.id = 'mp-status'; b.style.cssText = 'margin:8px 0;padding:8px;border:1px solid #475569;border-radius:6px;background:rgba(15,23,42,.85);font-size:10px;line-height:1.35;cursor:pointer'; b.onclick = () => { try { switchTab('mp'); } catch (e) { /* sin pestaña */ } }; host.parentNode.insertBefore(b, host); }
    b.innerHTML = rows.map(r => '<div style="color:' + r[2] + ';margin:2px 0"><i class="fa-solid ' + r[0] + '" style="width:14px;text-align:center"></i> ' + esc(r[1]) + '</div>').join('');
  }
  window.MPW = {
    terms: k => applyTerms(k),
    close: () => ovClose(),
    pz: k => { const m = S(); if (!m) return; ovClose(); m.peaceIn = false;
      if (k === 'yes') { m.pvp = null; realPeace(); setRel(m.rel + 15); tx({ t: 'wpz', k: 'yes' }); log('Aceptas el alto el fuego con ' + oname() + '.'); }
      else if (k === 'no') { setRel(m.rel - 2); tx({ t: 'wpz', k: 'no' }); log('Rechazas la paz con ' + oname() + '.'); }
      else { m.waitCond = true; tx({ t: 'wpz', k: 'demand' }); log('Exiges a ' + oname() + ' que cambie de presidente.'); }
      render(); },
    occ: k => { const m = S(); if (!m || !m.annexIncome) return;
      if (k === 'tribute') { const a = Math.round(1500 * kEco()); if ((m.occCd || 0) > (gameState.daysInOffice || 0)) return toast('Tributo extraordinario en enfriamiento.', '#ef4444'); m.occCd = (gameState.daysInOffice || 0) + 60; tx({ t: 'wocc', k: 'tribute', amt: a }); log('Exiges a ' + oname() + ' un tributo extraordinario de ' + fmt(a) + ' M€.'); }
      else { m.annexIncome = 0; tx({ t: 'wocc', k: 'release' }); log('Convocas elecciones en ' + oname() + ': recupera su soberanía.'); toast(oflag() + ' ' + esc(oname()) + ' recupera su soberanía', '#10b981'); try { if (gameState.wr) gameState.wr.terr = (gameState.wr.terr || []).filter(t => t.n !== oname()); } catch (e) { /* sin territorios */ } }
      render(); },
    cond: ok => { const m = S(); if (!m) return; ovClose();
      if (ok) { m.pvp = null; takeTerms('gob'); tx({ t: 'wpz', k: 'agree' }); realPeace(); } else tx({ t: 'wpz', k: 'refuse' });
      render(); }
  };
  // "Negociar la paz" en una guerra contra el otro jugador ya no la termina por la fuerza: se la propone
  window.warPeace = function () {
    const m = S(); if (!m || !m.pvp || !m.linked) return _peace0.apply(this, arguments);
    if (m.peaceOut) return toast('Ya has propuesto la paz a ' + oname() + '.', '#d9a726');
    m.peaceOut = true; tx({ t: 'wpz', k: 'ask' }); log('Propones la paz a ' + oname() + '.');
    toast(oflag() + ' Propuesta de paz enviada a ' + esc(oname()), '#d9a726'); render();
  };

  const _wg = window.warGo;
  window.warGo = function (id, goal) {
    const m = S(), pv = goal !== 'def' && pvpTarget(id);
    if (pv && m.pvp) return toast('Ya estás en guerra con ' + oname() + '.');
    const had = WAR(), r = _wg.apply(this, arguments), w = WAR();
    if (pv && !had && w && w.id === id) {
      m.pvp = { role: 'att', goal, since: gameState.daysInOffice || 0, local: true, base: w.prog };
      Object.keys(m.pacts).forEach(k => { m.pacts[k] = false; });
      setRel(m.rel - 35);
      tx({ t: 'wdec', goal, since: elapsed(), prog: Math.round(w.prog * 100) / 100 });
      log('Declaras la guerra a ' + oname() + '.');
      toast(oflag() + ' <b>GUERRA contra ' + esc(oname()) + '</b><br><span class="text-xs">La relación se desploma y se rompen los pactos.</span>');
    }
    return r;
  };
  function endPvp(r, mine) {   // r = resultado desde MI punto de vista: win | lose | peace
    const m = S(); if (!m || !m.pvp) return;
    m.pvp = null; m.peaceOut = false; m.peaceIn = null; ovClose();
    if (r === 'win' && mine) { m.terms = true; setTimeout(termsModal, 400); }   // el vencedor elige los términos
    if (mine) { setRel(m.rel + (r === 'peace' ? 15 : r === 'win' ? -10 : 0)); tx({ t: 'wend', r }); }
    log('Fin de la guerra con ' + oname() + ': ' + (r === 'win' ? 'victoria' : r === 'lose' ? 'derrota' : 'alto el fuego') + '.');
  }
  function onWar(d) {
    const m = S(), id = m.other && wiso(m.other.id), w = WAR();
    if (d.t === 'wdec') {
      adopt(d);
      m.pvp = { role: 'def', goal: d.goal, since: gameState.daysInOffice || 0, local: false };
      fx({ apr: 3, est: -2 });
      try { if (id && !w) { _wg.call(window, id, 'def'); m.pvp.local = !!(WAR() && WAR().id === id);
        const nw = WAR();   // el frente del defensor es el espejo del atacante y los días de guerra coinciden
        if (m.pvp.local && nw) {
          nw.prog = Math.max(-100, Math.min(100, -(Number(d.prog) || 0))); m.pvp.base = nw.prog;
          if (typeof d.since === 'number' && started()) nw.start = (gameState.daysInOffice || 0) - (elapsed() - d.since);
        } } } catch (e) { console.error(e); }
      log(oname() + ' te declara la guerra.');
      toast(oflag() + ' <b>¡' + esc(oname()).toUpperCase() + ' TE HA DECLARADO LA GUERRA!</b><br><span class="text-xs">' + (m.pvp.local ? 'Defiéndete desde Militar y Guerra: tus operaciones empujan el frente contra el atacante.' : 'Ya estás en otra guerra: no puedes abrir el frente contra el atacante.') + '</span>');
      try { fxPlay('guerra'); } catch (e) { /* sin audio */ }
    } else if (d.t === 'wst') {
      if (m.pvp && m.pvp.local && w && w.id === id && typeof d.dp === 'number' && isFinite(d.dp)) {
        const before = w.prog; w.prog = Math.max(-100, Math.min(100, w.prog - d.dp));
        m.pvp.base = (m.pvp.base == null ? before : m.pvp.base) - (before - w.prog);
      }
    } else if (d.t === 'wabs') {
      if (m.role === 'guest' && m.pvp && m.pvp.local && w && w.id === id && typeof d.p === 'number') { w.prog = Math.max(-100, Math.min(100, -d.p)); m.pvp.base = w.prog; }
    } else if (d.t === 'wend') {
      adopt(d);
      if (m.pvp && m.pvp.local && w && w.id === id) {
        if (d.r === 'win') w.prog = -100; else if (d.r === 'lose') w.prog = 100; else { try { realPeace(); } catch (e) { /* ya acabó */ } }
      }
      toast(oflag() + ' ' + esc(oname()) + ': ' + (d.r === 'win' ? 'ha ganado la guerra' : d.r === 'lose' ? 'ha perdido la guerra' : 'pide el alto el fuego'), '#d9a726');
      const mine = d.r === 'win' ? 'lose' : d.r === 'lose' ? 'win' : 'peace'; endPvp(mine, false);
    }
    render();
  }
  function pvpDaily() {
    const m = S(); if (!m || !m.pvp) return;
    const id = m.other && wiso(m.other.id), w = WAR(), d = gameState.daysInOffice || 0;
    if (w && w.id === id) {
      if (m.pvp.base == null) m.pvp.base = w.prog;
      m.pvp.hold = w.prog >= 70 ? (m.pvp.hold || 0) + 1 : 0;   // victoria por desgaste: +70 de frente durante 20 días
      if (m.pvp.hold >= 20) { w.prog = 100; toast('Tus tropas han roto las líneas enemigas: <b>victoria decisiva</b>', '#10b981'); }
      if (m.role === 'host' && m.linked && d % 10 === 0) tx({ t: 'wabs', p: Math.round(w.prog * 100) / 100 });
      if (m.linked && d % 2 === 0) { const dp = w.prog - m.pvp.base; if (Math.abs(dp) >= 0.01) { tx({ t: 'wst', dp: Math.round(dp * 100) / 100 }); m.pvp.base = w.prog; } }
      return;
    }
    if (!m.pvp.local || !m.linked) return;
    const W = gameState.wr || {}, h = (W.hist || [])[0] || '';
    endPvp(W.pend === id ? 'win' : /DERROTA/.test(h) ? 'lose' : 'peace', true);
  }
  function debtBox(m) {
    const o = [];
    if (m.puppet) o.push('PAÍS TÍTERE de ' + esc(m.puppet.by) + ' hasta el final de la legislatura (' + legLeft() + ' días). Presidente impuesto: <b class="text-red-300">' + esc(m.puppet.name) + '</b>');
    if (m.debt) o.push('Debes ' + fmt(m.debt.left) + ' M€ de ' + fmt(m.debt.total) + ' · pagado ' + fmt(m.debt.total - m.debt.left) + ' M€ · pago mensual ' + fmt(m.debt.monthly) + ' M€');
    if (m.debtIn) o.push((m.puppetOther ? 'Tienes a ' + esc(oname()) + ' como país títere hasta fin de legislatura (' + legLeft() + ' días) · su presidente ahora es ' + esc(m.puppetOther) + '. ' : '') + 'Te deben ' + fmt(m.debtIn.left) + ' M€ de ' + fmt(m.debtIn.total) + ' · cobrado ' + fmt(m.debtIn.total - m.debtIn.left) + ' M€ · ' + fmt(m.debtIn.monthly) + ' M€/mes');
    if (m.annexIncome) o.push('Territorio anexionado: +' + fmt(m.annexIncome) + ' M€/mes · ' + esc(oname()) + ' queda bajo tu control (decretos, ministros, presupuesto y ejército) hasta que se convoquen elecciones. <span class="inline-flex gap-2 mt-1"><button class="hoi-button-gold px-2 py-1 rounded text-[10px] cursor-pointer" onclick="MPW.occ(\'tribute\')">Exigir tributo extraordinario</button><button class="bg-slate-800 border border-slate-600 px-2 py-1 rounded text-[10px] cursor-pointer" onclick="MPW.occ(\'release\')">Convocar elecciones y liberar</button></span>');
    if (m.occupied && (gameState.daysInOffice || 0) < m.occupied.until) o.push('PAÍS ANEXIONADO por <b class="text-red-300">' + esc(m.occupied.by) + '</b>: paga un tributo mensual y no puede tomar decretos, nombramientos, presupuestos, deuda ni operaciones militares hasta que se convoquen elecciones.');
    return o.length ? '<div class="bg-slate-900 border border-amber-500/50 rounded-lg p-3 text-[11px] text-slate-200 space-y-1 font-hoi-tech"><b class="text-amber-300">TÉRMINOS DE LA GUERRA</b>' + o.map(x => '<div>' + x + '</div>').join('') + '</div>' : '';
  }
  function warBox(m) {
    const p = m.pvp; if (!p) return '';
    const w = WAR(), id = m.other && wiso(m.other.id), on = w && w.id === id;
    return `<div class="bg-red-950/60 border border-red-500/60 rounded-lg p-3 space-y-2 font-hoi-tech"><div class="flex justify-between items-center"><b class="text-sm text-red-300"><i class="fa-solid fa-person-rifle mr-1"></i>GUERRA CON ${esc(oname()).toUpperCase()}</b><span class="text-[10px] text-red-200">${p.role === 'att' ? 'Eres el atacante' : 'Te han atacado'}${on ? ' · frente ' + Math.round(w.prog) : ''}</span></div>
      <div class="text-[11px] text-slate-300">${p.role === 'def' ? 'Resiste: cada operación que lances desde Militar y Guerra empuja el frente contra el atacante. ' : ''}Los dos frentes son el mismo (con signo contrario). <b>Victoria:</b> frente a +100, o mantener +70 durante 20 días. <b>Derrota:</b> frente a −100. También puedes abrir negociaciones de paz: el otro jugador acepta, rechaza o impone condiciones.</div>
      ${on ? '<button onclick="switchTab(\'war\')" class="hoi-button-gold px-3 py-1 rounded text-[11px]">Ir al Estado Mayor</button>' : ''}</div>`;
  }

  // ---------------- ONLINE (PeerJS directo o relé Supabase) ----------------
  function loadPeer(cb) {
    if (window.Peer) return cb();
    const el = document.createElement('script'); el.src = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js';
    el.onload = cb; el.onerror = () => toast('No se pudo cargar PeerJS (¿sin conexión?).'); document.head.appendChild(el);
  }
  function loadSb(cb) {
    if (window.supabase) return cb();
    const el = document.createElement('script'); el.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js';
    el.onload = cb; el.onerror = () => toast('No se pudo cargar Supabase (¿sin conexión?).'); document.head.appendChild(el);
  }
  // Canal de Supabase con la misma interfaz que una conexión PeerJS (open, send, on, close)
  function relayLink(code, role) {
    // Normaliza y valida los datos antes de conectar, para dar un error claro
    RELAY.url = (RELAY.url || '').trim().replace(/^(https?:\/\/[^\/]+).*$/i, '$1').replace(/^http:/i, 'https:'); RELAY.key = (RELAY.key || '').trim();
    if (!/^https:\/\/[a-z0-9-]+\.supabase\.(co|in)$/i.test(RELAY.url)) toast('La URL debe ser la «Project URL», tipo https://xxxx.supabase.co (sin /rest/v1).');
    if (/^sb_secret_/.test(RELAY.key)) toast('Has pegado una clave SECRETA. Usa la «anon» (eyJ…) o la «publishable».');
    const sb = window.supabase.createClient(RELAY.url, RELAY.key), other = role === 'host' ? 'guest' : 'host';
    const ch = sb.channel('moncloa-' + code, { config: { broadcast: { self: false }, presence: { key: role + Math.random().toString(36).slice(2, 7) } } });
    const L = { open: false, relay: true, subscribed: false, h: {}, on(e, f) { this.h[e] = f; }, send(d) { ch.send({ type: 'broadcast', event: 'm', payload: { from: role, d } }); }, close() { L.open = false; L.subscribed = false; try { sb.removeChannel(ch); } catch (e) { /* ya cerrado */ } } };
    ch.on('broadcast', { event: 'm' }, ({ payload }) => { if (payload && payload.from !== role && L.h.data) L.h.data(payload.d); });
    ch.on('presence', { event: 'sync' }, () => {
      const has = Object.keys(ch.presenceState()).some(k => k.indexOf(other) === 0);
      if (has && !L.open) { L.open = true; if (L.h.open) L.h.open(); }
      else if (!has && L.open) { L.open = false; if (L.h.close) L.h.close(); }
    });
    let ok = false;
    setTimeout(() => { if (!ok) toast('Supabase no responde tras 10 s: ¿proyecto pausado, URL mal o websockets bloqueados?'); }, 10000);
    ch.subscribe((st, err) => {
      if (st === 'SUBSCRIBED') { ok = true; L.subscribed = true; ch.track({ role }); }
      else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT' || st === 'CLOSED') { L.subscribed = false; console.error('Supabase Realtime:', st, err); toast('Supabase: ' + st + (err && err.message ? ' — ' + err.message : '') + '. Si no has cambiado nada, lo más probable es que el proyecto gratuito esté PAUSADO por inactividad: entra en supabase.com, abre tu proyecto y pulsa «Restore project»; comprueba también que Realtime está activado. Mientras tanto puedes jugar con conexión directa (código de sala).'); }
    });
    return L;
  }

  // ---------------- CONEXIÓN (con reconexión automática) ----------------
  const R = { t: null, n: 0, last: 0 };
  const SESS = 'moncloa_mp_session';
  function saveSess(role, code) { try { localStorage.setItem(SESS, JSON.stringify({ role, code, c: myC().id, at: Date.now() })); } catch (e) { /* nada */ } }
  function loadSess() { try { const o = JSON.parse(localStorage.getItem(SESS) || 'null'); return o && o.code && o.role && Date.now() - (o.at || 0) < 12 * 3600e3 ? o : null; } catch (e) { return null; } }
  function clearSess() { try { localStorage.removeItem(SESS); } catch (e) { /* nada */ } }
  function teardown() {   // suelta el transporte sin tocar sala, rol ni reloj
    const l = link, p = peer; link = peer = null;
    try { if (l) l.close(); } catch (e) { /* ya cerrado */ }
    try { if (p) p.destroy(); } catch (e) { /* ya cerrado */ }
  }
  function wire(c) {
    link = c;
    const mine = () => c === link;   // ignora eventos de conexiones viejas
    c.on('open', () => { if (!mine()) return; const m = ensure(); m.linked = true; R.n = 0; resetClock(); tx({ t: 'hello', c: myC().id, n: myNm(), u: USER }); render(); });
    c.on('data', d => { if (mine()) onData(d); });
    c.on('error', err => { if (mine()) console.warn('Error de enlace:', err); });
    c.on('close', () => {
      if (!mine()) return;
      const m = S(); if (m && m.linked) { m.linked = false; log('Conexión con ' + oname() + ' perdida.'); }
      if (!c.relay) link = null;   // PeerJS: la conexión murió; el canal de Supabase se reabre solo
      scheduleReconnect(); render();
    });
  }
  function lostLink(why) {   // el otro no da señales (red caída, pestaña congelada…)
    const m = S(); if (!m || !m.linked) return;
    m.linked = false; log('Conexión con ' + oname() + ' perdida (' + why + ').');
    teardown(); scheduleReconnect(); render();
  }
  function connect(role, code) {
    (useRelay() ? loadSb : loadPeer)(() => {
      const m = ensure(); if (!m.role && !S()) return;
      teardown(); m.role = role; m.code = code; R.last = Date.now(); saveSess(role, code);
      if (useRelay()) { const Lk = relayLink(code, role); peer = { destroy: () => Lk.close() }; wire(Lk); render(); return; }
      if (role === 'host') {
        const p = peer = new Peer('moncloa-' + code);
        p.on('open', () => render());
        p.on('disconnected', () => { if (p === peer) try { p.reconnect(); } catch (e) { /* se reintenta */ } });
        p.on('error', e => { if (p !== peer) return; if (e.type !== 'unavailable-id') toast('Error de conexión: ' + e.type); teardown(); scheduleReconnect(); render(); });
        p.on('connection', c => { if (p !== peer) return; if (link && link !== c) { const old = link; link = null; try { old.close(); } catch (er) { /* ya cerrado */ } } wire(c); });
      } else {
        const p = peer = new Peer();
        p.on('error', e => { if (p !== peer) return; if (R.n < 2 || R.n % 5 === 0) toast('No se pudo conectar: ' + e.type); teardown(); scheduleReconnect(); render(); });
        p.on('open', () => { if (p === peer) wire(p.connect('moncloa-' + code, { reliable: true })); });
      }
      render();
    });
  }
  function scheduleReconnect() {
    const m = S(); if (!m || !m.role || !m.code || m.linked || R.t) return;
    if (L.on && R.n >= 3) return;   // en la pantalla de inicio no se insiste
    R.t = setTimeout(() => {
      R.t = null; const mm = S(); if (!mm || !mm.role || mm.linked) { R.n = 0; return; }
      R.n++;
      const waiting = (useRelay() && link && link.subscribed) || (!useRelay() && mm.role === 'host' && peer && peer.open && !peer.destroyed);
      if (!waiting && Date.now() - R.last > 8000) connect(mm.role, mm.code);   // si ya está a la escucha, solo se espera al otro
      scheduleReconnect(); try { render(); } catch (e) { /* sin DOM */ }
    }, Math.min(15000, 4000 + R.n * 2000));
  }
  function retryNow() {
    const m = S(); if (!m || !m.role || !m.code) return;
    if (R.t) { clearTimeout(R.t); R.t = null; } R.n = 0; R.last = 0; connect(m.role, m.code); scheduleReconnect();
    toast('Reintentando conexión…', '#d9a726');
  }
  function closeNet() {
    resetClock(); if (R.t) { clearTimeout(R.t); R.t = null; } R.n = 0; clearSess(); teardown();
    const m = S(); if (m) { m.linked = false; m.role = null; m.code = ''; }
  }
  function host() {
    if (!userOk()) return need();
    (useRelay() ? loadSb : loadPeer)(() => {
      closeNet(); const m = ensure(); if (!started()) m.other = null; if (!m.cfg) m.cfg = { diff: L.diff, legs: FREE }; applyCfg();
      connect('host', Math.random().toString(36).slice(2, 7).toUpperCase());
    });
  }
  function join(code) {
    code = (code || '').trim().toUpperCase(); if (!code) return;
    if (!userOk()) return need();
    (useRelay() ? loadSb : loadPeer)(() => { closeNet(); const m = ensure(); if (!started()) m.other = null; connect('guest', code); });
  }

  // ---------------- PESTAÑA «MULTIJUGADOR» DENTRO DE LA PARTIDA ----------------
  function connPanel() {
    const m = S() || {};
    if (m.linked) return '';
    if (m.role === 'host') return `<div class="hoi-box p-4 rounded-xl space-y-2 font-hoi-tech"><div class="text-[11px] text-amber-400 tracking-wider">SALA CREADA · ESPERANDO AL OTRO JUGADOR</div>
      <div class="text-3xl tracking-[.35em] text-amber-300 font-bold">${esc(m.code)}</div>
      <button onclick="MP.copy('${esc(location.origin + location.pathname)}#sala=${esc(m.code)}')" class="hoi-button px-3 py-1.5 rounded text-xs"><i class="fa-solid fa-link mr-1"></i>Copiar enlace de invitación</button>
      <button onclick="MP.retry()" class="hoi-button px-3 py-1.5 rounded text-xs ml-2">Reintentar</button>
      <button onclick="MP.leave()" class="hoi-button px-3 py-1.5 rounded text-xs ml-2">${started() ? 'Seguir en solitario' : 'Cancelar'}</button>
      ${started() ? '<p class="text-[11px] text-slate-400 font-sans">Reconexión automática activada. Tu tiempo está detenido hasta que vuelva el otro jugador: al reconectar, los dos pararéis y reanudaréis a la vez.</p>' : ''}</div>`;
    if (m.role === 'guest') return `<div class="hoi-box p-4 rounded-xl font-hoi-tech text-xs text-slate-300">${started() ? 'Reconectando con' : 'Conectando con'} la sala <b class="text-amber-300">${esc(m.code)}</b>… <button onclick="MP.retry()" class="hoi-button px-3 py-1.5 rounded text-xs ml-2">Reintentar</button> <button onclick="MP.leave()" class="hoi-button px-3 py-1.5 rounded text-xs ml-2">${started() ? 'Seguir en solitario' : 'Cancelar'}</button>${started() ? '<p class="text-[11px] text-slate-400 font-sans mt-2">Reconexión automática activada. El tiempo está detenido hasta que vuelva el otro jugador.</p>' : ''}</div>`;
    return `<div class="hoi-box p-4 rounded-xl space-y-3 font-hoi-tech"><div class="text-[11px] text-amber-400 tracking-wider">RECONECTAR</div>
      <div class="flex gap-2 flex-wrap items-center"><button onclick="MP.host()" class="hoi-button-gold px-4 py-2 rounded text-sm"><i class="fa-solid fa-globe mr-1"></i>Crear sala</button>
      <input id="mp-code2" maxlength="5" placeholder="CÓDIGO" class="lb-input" style="width:130px;text-transform:uppercase;letter-spacing:.2em">
      <button onclick="MP.enter(document.getElementById('mp-code2').value)" class="hoi-button px-4 py-2 rounded text-sm">Unirse</button></div></div>`;
  }
  function renderMulti() {
    const head = `<div class="border-b border-slate-800 pb-3"><h3 class="font-hoi-header text-2xl text-amber-400"><i class="fa-solid fa-people-arrows mr-2"></i>MULTIJUGADOR</h3></div>`;
    const m = S(), me = myC();
    const sub = `<p class="text-xs text-slate-400 font-sans">Gobiernas ${flagOf(me.id)} <b class="text-amber-300">${esc(me.name)}</b> con tu propia partida completa. Solo se comparte la diplomacia: propuestas, pactos, ayudas y la relación; el otro jugador nunca ve tus estadísticas.</p>`;
    if (!m || !m.linked) return `<div class="hoi-box p-5 rounded-xl space-y-3 font-hoi-tech">${head}${sub}</div>${connPanel()}${m && m.log.length ? logHtml(m) : ''}`;
    const r = Math.round(m.rel);
    const inbox = m.inbox.filter(i => !i.mine).map(it => { const x = ACT(it.id); if (!x) return '';
      return `<div class="bg-slate-900 border border-amber-500/40 rounded p-2 text-[11px] space-y-1"><div><b>${oflag()} ${esc(oname())}</b> te propone: <b class="text-amber-300">${x.t}</b></div><div class="text-slate-400">${x.d}</div>
      <div class="flex gap-2"><button onclick="MP.answer('${it.uid}',true)" class="hoi-button-gold px-3 py-1 rounded">Aceptar</button><button onclick="MP.answer('${it.uid}',false)" class="hoi-button px-3 py-1 rounded">Rechazar</button></div></div>`; }).join('');
    const acts = ACTIONS.filter(x => !x.war || m.pvp).map(x => {
      const on = x.pact && m.pacts[x.id], cd = m.cd[x.id] || 0, pend = m.inbox.some(i => i.mine && i.id === x.id), lock = unmet(m, x), off = on || cd > 0 || pend || !!lock || cap() < x.cap;
      return `<button ${off ? 'disabled' : ''} onclick="MP.act('${x.id}')" class="hoi-button p-2 rounded text-[11px] text-left ${off ? 'opacity-50' : ''} ${x.k === 'now' ? 'border-red-500/40' : ''}"><div><i class="fa-solid ${x.ic} mr-1"></i><b>${x.t}</b> <span class="text-slate-500">· ${x.cap} cap.</span></div><div class="text-slate-400 mt-0.5">${lock ? '<span class="text-amber-400">' + lock + '. </span>' : ''}${x.d}</div><div class="text-[10px] mt-1 ${on ? 'text-emerald-400' : 'text-slate-500'}">${on ? '✔ ACTIVO' : pend ? 'Propuesta pendiente' : cd > 0 ? 'Disponible en ' + cd + ' días' : x.k === 'prop' ? 'Requiere aceptación' : 'Efecto inmediato'}</div></button>`; }).join('');
    const pk = [['trade', 'Comercio'], ['border', 'Frontera'], ['defense', 'Defensa'], ['science', 'Ciencia'], ['market', 'Mercado común']].map(([k, l]) => `<span class="text-[10px] px-2 py-0.5 rounded border ${m.pacts[k] ? 'border-emerald-500 text-emerald-400' : 'border-slate-700 text-slate-500'}">${l}</span>`).join(' ');
    return `<div class="hoi-box p-5 rounded-xl space-y-3 font-hoi-tech">${head}${sub}</div>
      <div class="bg-slate-950 border border-amber-500/40 rounded-lg p-3 space-y-2 font-hoi-tech">
        <div class="flex justify-between items-center"><b class="text-sm text-slate-100">${oflag()} ${esc(oname())}</b><span class="text-[10px] text-emerald-400">● ${esc(m.other.user || 'conectado')}</span></div>
        <div class="flex justify-between text-[11px] text-slate-300"><span>Relación ${esc(me.name)} – ${esc(oname())}</span><span class="font-mono">${r}/100</span></div>
        <div class="h-1.5 bg-slate-900 rounded overflow-hidden"><div class="h-full ${r >= 60 ? 'bg-emerald-500' : r >= 35 ? 'bg-amber-500' : 'bg-red-500'}" style="width:${r}%"></div></div>
        <div class="flex gap-1 flex-wrap">${pk}</div>
        ${m.cfg ? `<div class="text-[11px] text-slate-300">${cfgLine(m)}</div>` : ''}
        <div class="text-[11px] ${!started() || X.waiting ? 'text-amber-400' : 'text-emerald-400'}"><i class="fa-solid fa-clock mr-1"></i>Reloj compartido: ${!started() ? 'esperando a que los dos estéis en la partida' : X.waiting ? 'esperando al otro jugador' : 'sincronizado'}${started() ? ' · tu día ' + elapsed() + ' · su día ' + (X.day == null ? '?' : X.day) : ''}${X.fast > 1 ? '<br><span class="text-red-400">⚠ Tu partida avanza ' + X.fast + ' días por tick: el reloj se frena para igualar al otro.</span>' : ''}</div>
        <div class="flex justify-between text-[11px] text-slate-400"><span>Tu capital político: <b class="text-slate-200">${Math.floor(cap())}</b></span><span>Tu tesorería: <b class="text-slate-200">${fmt(treas())} M€</b></span></div>
        <button onclick="MP.leave()" class="hoi-button px-3 py-1 rounded text-[10px]">Desconectar</button></div>
      ${warBox(m)}${debtBox(m)}
      ${inbox ? `<div class="space-y-2"><div class="text-[11px] text-amber-400 tracking-wider">PROPUESTAS RECIBIDAS</div>${inbox}</div>` : ''}
      <div class="hoi-box p-4 rounded-xl space-y-2"><div class="text-[11px] text-amber-400 tracking-wider font-hoi-tech">DIPLOMACIA CON ${esc(oname()).toUpperCase()}</div><div class="grid grid-cols-1 md:grid-cols-2 gap-2">${acts}</div></div>
      ${logHtml(m)}`;
  }
  const logHtml = m => `<div class="hoi-box p-4 rounded-xl space-y-1"><div class="text-[11px] text-amber-400 tracking-wider font-hoi-tech">REGISTRO</div>${m.log.map(l => `<div class="text-[11px] text-slate-400"><span class="text-slate-600 font-mono">día ${l.d}</span> · ${esc(l.t)}</div>`).join('') || '<div class="text-[11px] text-slate-600">Sin movimientos.</div>'}</div>`;

  // ---------------- ENGANCHES CON EL JUEGO ----------------
  function addTab() {
    if (document.getElementById('tab-btn-mp')) return;
    const b = document.createElement('button'); b.id = 'tab-btn-mp'; b.className = 'nav-tab-btn'; b.setAttribute('onclick', "switchTab('mp')");
    b.innerHTML = '<i class="fa-solid fa-people-arrows text-sky-400 w-4 text-center"></i><span>Multijugador</span>';
    const g = document.querySelector('.nav-group[data-ids*="war"]');
    if (g) { g.querySelector('.nav-group-body').appendChild(b); g.dataset.ids += ',mp'; }
    else { const l = document.querySelector('.sidebar-nav-list'); if (l) l.appendChild(b); }
  }
  addTab();
  const _rtc = renderTabContent;
  renderTabContent = function () { return gameState.activeTab === 'mp' ? renderMulti() : _rtc(); };
  const _t = gameTick;
  gameTick = function () {
    const m = S();
    if (m && inSession() && started()) {
      if (!m.linked) return;   // sin conexión el tiempo se detiene
      if (X.day != null && elapsed() - X.day >= 2) { if (!X.waiting) { X.waiting = true; clockUi(); } return; }   // vas por delante: se espera
      if (X.waiting) { X.waiting = false; clockUi(); }
    }
    const b = gameState.daysInOffice;
    _t.apply(this, arguments);
    const adv = (gameState.daysInOffice || 0) - (b || 0);
    if (adv > 0) X.fast = adv;
    if (gameState.daysInOffice !== b && S() && !S().coop) { try { daily(); } catch (e) { console.error(e); } }
  };

  // ---------------- PANTALLA DE INICIO (LOBBY) ----------------
  const css = document.createElement('style');
  css.textContent = `
  body.mp-lobby header, body.mp-lobby footer, body.mp-lobby #top-hud { display: none !important; }
  body.mp-lobby main#app { margin: 0 !important; width: 100% !important; max-width: none !important; padding: 0 !important; }
  .lb-root { position: fixed; inset: 0; overflow-y: auto; background: #050b14; z-index: 5; }
  .lb-bg, .lb-photo, .lb-shade { position: absolute; inset: 0; width: 100%; height: 100%; }
  .lb-photo { background: url(img/portada.jpg) center / cover no-repeat; opacity: .55; }
  .lb-shade { background: radial-gradient(ellipse at 50% 30%, rgba(5,11,20,.02), rgba(5,11,20,.88) 72%); }
  .lb-far { animation: lbdrift 90s linear infinite alternate; } .lb-near { animation: lbdrift 55s linear infinite alternate-reverse; }
  .lb-star { animation: lbtw 4s ease-in-out infinite; }
  @keyframes lbdrift { from { transform: translateX(-30px); } to { transform: translateX(30px); } }
  @keyframes lbtw { 50% { opacity: .25; } }
  @keyframes lbIn { from { opacity: 0; transform: translateY(16px) scale(.98); } to { opacity: 1; transform: none; } }
  .lb-wrap { position: relative; min-height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 32px 16px; gap: 20px; }
  .lb-title { font-family: 'Teko', sans-serif; font-weight: 700; font-size: clamp(56px, 11vw, 112px); letter-spacing: .14em; line-height: .88; text-align: center; background: linear-gradient(180deg, #ffe9a0 0%, #e0b33a 45%, #a67a12 100%); -webkit-background-clip: text; background-clip: text; color: transparent; filter: drop-shadow(0 8px 28px rgba(224,179,58,.32)); animation: lbIn .6s cubic-bezier(.22,1,.36,1) both; }
  .lb-sub { font-family: 'Chakra Petch', sans-serif; font-size: 12px; letter-spacing: .42em; color: #94a3b8; text-transform: uppercase; text-align: center; animation: lbIn .7s .08s cubic-bezier(.22,1,.36,1) both; }
  .lb-card { width: min(820px, 100%); background: rgba(8,14,20,.82); -webkit-backdrop-filter: blur(18px); backdrop-filter: blur(18px); border: 1px solid rgba(224,179,58,.4); border-radius: 16px; padding: 26px; box-shadow: 0 32px 90px rgba(0,0,0,.7), 0 0 0 1px rgba(255,255,255,.04), inset 0 1px 0 rgba(255,255,255,.07); display: flex; flex-direction: column; gap: 18px; font-family: 'Chakra Petch', sans-serif; animation: lbIn .75s .12s cubic-bezier(.22,1,.36,1) both; }
  .lb-label { font-size: 11px; letter-spacing: .28em; color: #e0b33a; text-transform: uppercase; font-weight: 600; }
  .lb-input { width: 100%; background: rgba(2,6,10,.75); border: 1px solid #2c3940; border-radius: 10px; padding: 13px 16px; color: #f1f5f9; font-size: 17px; outline: none; transition: border-color .2s, box-shadow .2s; }
  .lb-input:focus { border-color: #e0b33a; box-shadow: 0 0 0 3px rgba(224,179,58,.2); }
  .lb-countries { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px; }
  .lb-country { cursor: pointer; border: 1px solid #2c3940; border-radius: 12px; padding: 14px 16px; background: rgba(12,18,24,.85); transition: all .22s cubic-bezier(.22,1,.36,1); text-align: left; }
  .lb-country:hover { border-color: #e0b33a; transform: translateY(-3px); box-shadow: 0 10px 28px rgba(0,0,0,.4), 0 0 20px rgba(224,179,58,.1); }
  .lb-country.sel { border-color: #f5cf68; background: linear-gradient(165deg, rgba(224,179,58,.22), rgba(12,18,24,.9)); box-shadow: 0 0 28px rgba(224,179,58,.25), inset 0 1px 0 rgba(255,255,255,.08); }
  .lb-cc { text-align: center; padding: 12px 12px 14px; }
  .lb-cc .lb-cn { margin-top: 10px; }
  .lb-fimg { display: block; width: 100%; aspect-ratio: 3 / 2; object-fit: cover; border-radius: 6px; border: 1px solid rgba(255,255,255,.18); box-shadow: 0 4px 14px rgba(0,0,0,.45); }
  .lb-small { width: 84px; } .lb-small .lb-fimg { border-radius: 4px; }
  .lb-flag { font-size: 38px; line-height: 1; filter: drop-shadow(0 2px 6px rgba(0,0,0,.35)); }
  .lb-cn { font-family: 'Teko', sans-serif; font-size: 26px; letter-spacing: .06em; color: #f1f5f9; line-height: 1.1; }
  .lb-tag { display: inline-block; font-size: 10px; letter-spacing: .12em; padding: 3px 9px; border-radius: 999px; border: 1px solid #3d4f59; color: #94a3b8; margin-top: 4px; }
  .lb-country.sel .lb-tag { border-color: rgba(224,179,58,.5); color: #e0b33a; }
  .lb-err { color: #f87171; font-size: 12px; min-height: 16px; }
  .lb-foot { font-size: 10px; letter-spacing: .22em; color: #64748b; text-align: center; animation: lbIn .8s .2s cubic-bezier(.22,1,.36,1) both; }
  .lb-card .hoi-button-gold { box-shadow: inset 0 1px 0 rgba(255,255,255,.35), 0 6px 18px rgba(184,137,26,.4); }
  .lb-card .hoi-button-gold:hover:not(:disabled) { transform: translateY(-2px); }`;
  document.head.appendChild(css);

  function bgSvg() {   // portada generada: cielo, estrellas, siluetas de ciudad y un enlace España–Marruecos
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let stars = ''; for (let i = 0; i < 90; i++) stars += `<circle class="lb-star" style="animation-delay:${(rnd() * 4).toFixed(1)}s" cx="${(rnd() * 1600).toFixed(0)}" cy="${(rnd() * 480).toFixed(0)}" r="${(rnd() * 1.3 + .3).toFixed(1)}" fill="#e2e8f0" opacity="${(rnd() * .6 + .3).toFixed(2)}"/>`;
    const sky = (base, amp, w, fill, op) => { let x = -60, d = ''; while (x < 1700) { const h = base + rnd() * amp, ww = w + rnd() * w; d += `<rect x="${x.toFixed(0)}" y="${(900 - h).toFixed(0)}" width="${ww.toFixed(0)}" height="${h.toFixed(0)}"/>`; x += ww + rnd() * 6; } return `<g fill="${fill}" opacity="${op}">${d}</g>`; };
    const columns = [0, 1, 2, 3, 4, 5].map(i => `<rect x="${150 + i * 34}" y="620" width="14" height="140"/>`).join('');
    return `<svg class="lb-bg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>
      <linearGradient id="lbs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#03070d"/><stop offset=".55" stop-color="#0e2035"/><stop offset=".82" stop-color="#3b2b1d"/><stop offset="1" stop-color="#7a5418"/></linearGradient>
      <radialGradient id="lbg" cx=".5" cy=".86" r=".55"><stop offset="0" stop-color="#f5cf68" stop-opacity=".45"/><stop offset="1" stop-color="#f5cf68" stop-opacity="0"/></radialGradient></defs>
      <rect width="1600" height="900" fill="url(#lbs)"/><rect width="1600" height="900" fill="url(#lbg)"/>${stars}
      <path d="M470 330 Q800 150 1130 330" fill="none" stroke="#f5cf68" stroke-width="1.5" stroke-dasharray="6 8" opacity=".55"/><circle cx="470" cy="330" r="6" fill="#ef4444"/><circle cx="1130" cy="330" r="6" fill="#22c55e"/><circle cx="470" cy="330" r="16" fill="none" stroke="#ef4444" opacity=".5"/><circle cx="1130" cy="330" r="16" fill="none" stroke="#22c55e" opacity=".5"/>
      <g class="lb-far">${sky(120, 150, 28, '#13243a', .9)}</g><g class="lb-near">${sky(60, 110, 34, '#0a1522', 1)}</g>
      <g fill="#070e17"><rect x="120" y="760" width="260" height="140"/>${columns}<polygon points="130,620 250,560 370,620"/><rect x="120" y="760" width="260" height="14" fill="#0c1826"/>
      <rect x="1230" y="540" width="70" height="360"/><rect x="1215" y="525" width="100" height="22"/><path d="M1248 640 a17 22 0 0 1 34 0 v40 h-34z" fill="#f5cf68" opacity=".35"/><rect x="1180" y="780" width="170" height="120"/></g>
      <rect y="860" width="1600" height="40" fill="#04080e"/></svg>`;
  }

  const L = { on: true, view: 'home', err: '', code: '', diff: 'normal' };
  try { const c = sessionStorage.getItem('mp_code'); if (c) { L.code = c; sessionStorage.removeItem('mp_code'); } } catch (e) { /* nada */ }
  function userOk() { return USER.trim().length >= 2; }
  function need() { if (userOk()) return true; L.err = 'Escribe un nombre de usuario (mínimo 2 caracteres).'; render(); const i = document.getElementById('lb-user'); if (i) i.focus(); return false; }
  const btn = (c, ic, t, f, dis) => `<button ${dis ? 'disabled' : `onclick="${f}"`} class="${c} px-5 py-2.5 rounded-lg text-sm ${dis ? 'opacity-50' : ''}"><i class="fa-solid ${ic} mr-2"></i>${t}</button>`;

  function lobbyCard() {
    const m = S(), me = myC();
    const back = '<button onclick="MP.lobby(\'home\')" class="hoi-button px-3 py-1.5 rounded text-xs text-slate-300 self-start"><i class="fa-solid fa-chevron-left mr-1"></i>Volver</button>';
    if (m && m.role && peer) {   // sala de espera
      const ok = m.linked, isHost = m.role === 'host', url = location.origin + location.pathname + '#sala=' + m.code;
      return `<div class="text-center space-y-1"><div class="lb-label">${isHost ? 'Código de sala' : 'Conectando a la sala'}</div><div class="lb-cn" style="font-size:60px;letter-spacing:.35em;color:#f5cf68">${esc(m.code)}</div>
        ${isHost ? `<button onclick="MP.copy('${esc(url)}')" class="hoi-button px-3 py-1.5 rounded text-xs"><i class="fa-solid fa-link mr-1"></i>Copiar enlace de invitación</button>` : ''}</div>
        <div class="lb-countries"><div class="lb-country sel"><div class="lb-flag lb-small">${flagImg(me.id)}</div><div class="lb-cn">${esc(me.name)}</div><div class="text-xs text-emerald-400">${esc(USER)} · tú${isHost ? ' (anfitrión)' : ''}</div></div>
        <div class="lb-country ${ok ? 'sel' : ''}"><div class="lb-flag lb-small">${ok ? flagImg(m.other.id) : '⏳'}</div><div class="lb-cn">${ok ? esc(oname()) : 'Esperando…'}</div><div class="text-xs ${ok ? 'text-emerald-400' : 'text-slate-500'}">${ok ? esc(m.other && m.other.user || 'conectado') : 'sin conectar'}</div></div></div>
        ${m.cfg ? `<div class="text-xs text-slate-300 text-center">${cfgLine(m)}</div>` : ''}
        <p class="text-[11px] text-slate-500 font-sans text-center">Cada jugador gobierna su país en su propia partida y los dos os relacionáis por la diplomacia. El anfitrión decide la dificultad y da la salida; el reloj es compartido.</p>
        <div class="flex gap-2 justify-center flex-wrap">${isHost ? btn('hoi-button-gold', 'fa-play', ok ? 'Empezar partida' : 'Esperando al otro jugador…', 'MP.begin()', !ok) : '<span class="text-xs text-amber-300">' + (ok ? 'Esperando a que el anfitrión empiece la partida…' : 'Conectando…') + '</span>'}${btn('hoi-button', 'fa-xmark', 'Salir', 'MP.cancel()')}</div>`;
    }
    if (L.view === 'coop' && window.COOP) return COOP.lobbyHtml();
    if (L.view === 'settings') {   // ajustes que fija el anfitrión
      const diffs = (typeof DIFFICULTY !== 'undefined' ? Object.keys(DIFFICULTY) : []).map(k => { const d = DIFFICULTY[k];
        return `<div class="lb-country ${L.diff === k ? 'sel' : ''}" onclick="MP.diff('${k}')"><div class="lb-cn" style="font-size:20px"><i class="fa-solid ${d.icon} mr-2"></i>${esc(d.name)}</div><div class="text-xs text-slate-400 mt-1">${esc(d.desc)}</div></div>`; }).join('');
      return `${back}<div class="lb-label">Ajustes de la partida (los fijas tú como anfitrión)</div>
        <div><div class="lb-label mb-2">Dificultad</div><div class="lb-countries">${diffs}</div></div>
        <div><div class="lb-label mb-2">Modo</div><div class="lb-country sel"><div class="lb-cn" style="font-size:20px"><i class="fa-solid fa-infinity mr-2"></i>SIN LÍMITE</div><div class="text-xs text-slate-400 mt-1">Sin legislatura final: gobernáis hasta que os echen. La dificultad sube con cada legislatura.</div></div></div>
        <div class="flex gap-2 flex-wrap">${btn('hoi-button-gold', 'fa-globe', 'Crear sala', 'MP.host()')}</div>`;
    }
    const cards = (window.COUNTRIES || []).map(c => `<div class="lb-country lb-cc ${me.id === c.id ? 'sel' : ''}" onclick="MP.country('${esc(c.id)}')"><div class="lb-flag">${flagImg(c.id)}</div><div class="lb-cn">${esc(c.name)}</div><div class="lb-tag">${me.id === c.id ? 'Tu país' : 'Cambiar a este país'}</div></div>`).join('');
    return `<div><div class="lb-label mb-1">1 · Nombre de usuario</div><input id="lb-user" class="lb-input" maxlength="16" placeholder="Ej.: Presidente_Moncloa" value="${esc(USER)}" oninput="MP.user(this.value)"></div>
      <div><div class="lb-label mb-2">2 · Elige tu país (cada jugador, uno distinto)</div><div class="lb-countries">${cards}</div></div>
      <div><div class="lb-label mb-2">3 · Modo de juego</div>
        <div class="flex flex-col gap-3">
          <button onclick="MP.solo()" class="hoi-button-gold w-full px-5 py-3 rounded-lg text-sm text-left flex items-center gap-3">
            <i class="fa-solid fa-user text-lg"></i>
            <span><b>UN JUGADOR</b><br><span class="text-[11px] opacity-80 font-normal">Juega solo. Sin conexión ni código de sala.</span></span>
          </button>
          <button onclick="COOP.partyMode0(false);MP.lobby('coop')" class="hoi-button w-full px-5 py-3 rounded-lg text-sm text-left flex items-center gap-3 border-emerald-500/60">
            <i class="fa-solid fa-people-group text-lg text-emerald-400"></i>
            <span><b>COOPERATIVO (2–4)</b><br><span class="text-[11px] opacity-80 font-normal">Gobernad el mismo país repartiendo los ministerios.</span></span>
          </button>
          <button onclick="COOP.partyMode0(true);MP.lobby('coop')" class="hoi-button w-full px-5 py-3 rounded-lg text-sm text-left flex items-center gap-3 border-sky-500/60">
            <i class="fa-solid fa-landmark-flag text-lg text-sky-400"></i>
            <span><b>COOPERATIVO POR PARTIDOS (2–4)</b><br><span class="text-[11px] opacity-80 font-normal">Cada uno lleva un partido del mismo país: pactad el gobierno, gobernad juntos, haced campaña… o sufrid la oposición.</span></span>
          </button>
          <div class="text-[10px] text-slate-500 tracking-wider text-center">— o dos países distintos —</div>
          <div class="flex gap-2 flex-wrap items-center">
            ${btn('hoi-button', 'fa-globe', 'Crear sala (anfitrión)', 'MP.create()')}
            <input id="mp-code" maxlength="5" value="${esc(L.code)}" placeholder="CÓDIGO DE SALA" class="lb-input" style="width:190px;text-transform:uppercase;letter-spacing:.2em" oninput="MP.codeIn(this.value)">
            ${btn('hoi-button', 'fa-right-to-bracket', 'Unirse', "MP.enter(document.getElementById('mp-code').value)")}
          </div>
        </div>
      </div>
      <div class="lb-err">${esc(L.err)}</div>`;
  }

  window.MP_sendName = () => { try { if (S() && link && link.open) tx({ t: 'name', n: myNm() }); } catch (e) { /* sin enlace */ } };
  window.MPX = { tx: o => tx(o), S, linked: () => !!(S() && S().linked && link && link.open) };
  window.MPNET = {   // lo que necesita el modo cooperativo (coop.js)
    RELAY, loadSb, loadPeer, needUser: () => need(), lobbyOpen: () => !!L.on,
    lobby: v => { L.on = true; L.view = v; L.err = ''; render(); },
    hideLobby: () => { L.on = false; document.body.classList.remove('mp-lobby'); },
    start: () => { closeNet(); gameState.mp = null; L.on = false; gameState.difficulty = gameState.difficulty || 'normal'; gameState.campaignLegs = FREE; startGame(); }
  };
  window.MP = {
    host, act, answer,
    join: c => join(c), enter: c => { L.code = (c || '').toUpperCase(); join(L.code); },
    leave: () => { closeNet(); render(); },
    retry: retryNow,
    resume: () => { const q = loadSess(); if (!q) return; if (!userOk()) return need(); if (q.role === 'host') { const m = ensure(); if (!started()) m.other = null; if (!m.cfg) m.cfg = { diff: L.diff, legs: FREE }; applyCfg(); connect('host', q.code); } else join(q.code); },
    cancel: () => { closeNet(); gameState.mp = null; L.err = ''; L.view = 'home'; render(); },
    codeIn: v => { L.code = v.toUpperCase(); },
    user: v => { USER = v.slice(0, 16); L.err = ''; try { localStorage.setItem('moncloa_user', USER); } catch (e) { /* nada */ } },
    country: id => {   // cambiar de país recarga la página (cada país carga su propio fichero); la conexión debe crearse después
      if (id === myC().id) return;
      try { if (L.code) sessionStorage.setItem('mp_code', L.code); } catch (e) { /* nada */ }
      if (typeof window.switchCountry === 'function') window.switchCountry(id);
    },
    lobby: v => { L.view = v; L.err = ''; render(); },
    create: () => { if (need()) { L.view = 'settings'; L.err = ''; render(); } },
    diff: k => { if (typeof DIFFICULTY !== 'undefined' && DIFFICULTY[k]) { L.diff = k; render(); } },
    solo: () => { if (!need()) return; L.on = false; gameState.mp = null; closeNet(); startGame(); },
    begin: () => { const m = S(); if (!m || m.role !== 'host' || !m.linked) return; tx({ t: 'go' }); startGame(); },
    copy: u => { try { navigator.clipboard.writeText(u); goalsToast('Enlace copiado.', '#10b981'); } catch (e) { prompt('Copia el enlace:', u); } },
    rel: () => (S() ? S().rel : null), pacts: () => (S() ? Object.assign({}, S().pacts) : {}), isLinked: () => !!(S() && S().linked),
    tab: () => render(), toast
  };

  const _sd = setDifficulty;
  setDifficulty = function () { if (S() && S().cfg) { toast('La dificultad la fija el anfitrión.', '#d9a726'); return; } return _sd.apply(this, arguments); };
  const _scm = setCampaignMode;
  setCampaignMode = function () { if (S() && S().cfg) { toast('El modo lo fija el anfitrión.', '#d9a726'); return; } return _scm.apply(this, arguments); };
  const _ss = selectScenario;
  selectScenario = function () { applyCfg(); return _ss.apply(this, arguments); };
  const _rs = renderScenarioSelect;
  renderScenarioSelect = function (app) {
    if (!L.on) {
      _rs(app);
      const m = S();
      if (m && m.cfg) {
        const secs = Array.from(app.querySelectorAll('section'));
        secs.filter(x => /ELIGE TU CAMPAÑA|ELIGE LA DIFICULTAD/i.test(x.textContent)).forEach(x => x.remove());
        Array.from(app.querySelectorAll('section')).forEach((x, i) => { const n = x.querySelector('span.font-hoi-header'); if (n) n.textContent = String(i + 1); });
        const first = app.querySelector('section');
        if (first) first.insertAdjacentHTML('beforebegin', '<div class="hoi-box p-3 rounded-lg text-xs text-slate-300 font-hoi-tech text-center"><i class="fa-solid fa-people-arrows text-sky-400 mr-1"></i>Partida multijugador con ' + esc(oname()) + ' · ' + cfgLine(m) + '</div>');
      }
      return;
    }
    app.innerHTML = `<div class="lb-root"><div class="lb-photo"></div>${bgSvg()}<div class="lb-shade"></div><div class="lb-wrap">
      <div><div class="lb-title">MONCLOA<br>STRATEGY</div></div><div class="lb-sub">Simulador político y estratégico · Siglo XXI</div>
      <div class="lb-card">${lobbyCard()}</div><div class="lb-foot">MONCLOA STRATEGY © 2026 · @joelfr302003</div></div></div>`;
  };
  const hm = location.hash.match(/sala=([A-Za-z0-9]{5})/);
  if (hm) { L.code = hm[1].toUpperCase(); if (userOk()) setTimeout(() => join(L.code), 400); else L.err = 'Escribe tu nombre de usuario y pulsa «Unirse».'; }
  let lastStep = 1;

  const _r = render;
  render = function () {
    if (gameState.step === 1 && lastStep > 1) { L.on = true; L.view = 'home'; if (gameState.mp) { closeNet(); gameState.mp = null; } }
    lastStep = gameState.step;
    document.body.classList.toggle('mp-lobby', gameState.step === 1 && L.on);
    const mm = S(); if (mm && mm.linked && !(link && link.open)) mm.linked = false;   // partida cargada: sin conexión viva
    if (mm && mm.role && mm.code && !mm.linked && !peer && !link && !R.t && (inGame() || mm.day0 != null)) { R.n = 0; R.t = setTimeout(() => { R.t = null; const q = S(); if (q && q.role && q.code && !q.linked && !peer) connect(q.role, q.code); scheduleReconnect(); }, 400); }   // partida cargada o conexión caída: se reconecta sola
    if (mm && mm.linked && inGame() !== X.sent) { sendReady(); checkStart(); }
    try { if (mm && mm.linked && inGame()) bindRel(); } catch (e) { /* sin enlace */ }   // la relación compartida se ve igual desde el primer día
    const r = _r.apply(this, arguments);
    try { statusBadge(); } catch (e) { /* sin menú */ }
    const b = document.getElementById('tab-btn-mp');
    if (b) {
      b.style.display = (gameState.step === 4 || gameState.step === 5) ? '' : 'none';
      const n = mm ? mm.inbox.filter(i => !i.mine).length : 0;
      b.querySelector('span').textContent = 'Multijugador' + (n ? ' (' + n + ')' : '');
    }
    return r;
  };
})();
