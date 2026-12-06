/* COOP.JS — Cooperativo de 2 a 4 jugadores en el MISMO país.
   El anfitrión (Presidencia) ejecuta la partida: reloj, azar y simulación. Los demás reciben el estado completo y envían
   órdenes, que el anfitrión solo ejecuta si la cartera es suya. Incluye reparto de ministerios, Consejo de Ministros con
   votaciones, peticiones de fondos a Hacienda, chat y registro de actividad.
   Conexión: «Nube» (Supabase Realtime) o «Directa» (PeerJS). Usa window.MPNET, definido en multijugador.js. */
(function () {
  'use strict';
  const NET = () => window.MPNET;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = (h, c) => { try { goalsToast(h, c || '#38bdf8'); } catch (e) { console.log(h); } };
  const COLORS = ['#f5cf68', '#38bdf8', '#34d399', '#f472b6'];
  const MAX = 4;
  const store = {
    get: k => { try { return sessionStorage.getItem(k); } catch (e) { return null; } },
    set: (k, v) => { try { if (v == null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) { /* sin almacenamiento */ } }
  };
  let PID = store.get('coop_pid'); if (!PID) { PID = 'p' + Math.random().toString(36).slice(2, 9); store.set('coop_pid', PID); }
  const userName = () => { let u = ''; try { u = (localStorage.getItem('moncloa_user') || '').trim(); } catch (e) { /* nada */ } return u.slice(0, 16) || 'Jugador'; };
  const country = () => (window.CURRENT_COUNTRY || {}).id || '';

  const C = { on: false, role: null, code: '', t: 'nube', link: null, ready: false, players: [], assign: {}, votes: [], reqs: [], chat: [], feed: [], opts: { vote: true, funds: true }, started: false, synced: false, err: '', seq: 0, lastHost: 0, unread: 0 };
  const isHost = () => C.on && C.role === 'host';
  const isGuest = () => C.on && C.role === 'guest';

  // ---------- Carteras ----------
  const BLOCKS = [['presidencia', 'justicia', 'territorio', 'cultura'], ['economia', 'trabajo', 'vivienda', 'transicion_ecologica'], ['defensa', 'exteriores', 'interior'], ['sanidad', 'educacion', 'igualdad']];
  const areas = () => ['presidencia'].concat(MIN.visible());
  const areaName = a => a === 'presidencia' ? 'Presidencia del Gobierno' : MIN.name(a);
  const player = id => C.players.find(p => p.id === id);
  const hostP = () => C.players.find(p => p.host);
  function ownerId(a) { if (a === 'presidencia') { const q = C.assign[a]; if (q && player(q) && player(q).on) return q; } else { const q = C.assign[a]; if (q && player(q) && player(q).on) return q; } const h = C.opts.party && player(C.assign.presidencia) ? player(C.assign.presidencia) : hostP(); return h ? h.id : PID; }
  const has = (pid, a) => ownerId(a) === pid;
  const nameOf = pid => (player(pid) || {}).name || '?';
  const colorOf = pid => COLORS[Math.max(0, C.players.findIndex(p => p.id === pid)) % COLORS.length];
  function distribute() {
    if (C.opts.party) return;
    const ps = C.players.filter(p => p.on), n = ps.length, a = {}, av = areas();
    let plan;
    if (n <= 1) plan = [BLOCKS.flat()];
    else if (n === 2) plan = [BLOCKS[0].concat(BLOCKS[1]), BLOCKS[2].concat(BLOCKS[3])];
    else if (n === 3) plan = [BLOCKS[0].concat('sanidad'), BLOCKS[1].concat('educacion'), BLOCKS[2].concat('igualdad')];
    else plan = BLOCKS;
    plan.forEach((list, i) => list.forEach(x => { if (ps[i] && av.indexOf(x) >= 0) a[x] = ps[i].id; }));
    C.assign = a;
  }

  // ---------- Qué cartera manda en cada orden ----------
  const FN = {
    presidencia: ['goalsAct', 'adelantarElecciones', 'govEarly', 'govReformDo', 'negotiateOppositionSupport', 'negotiatePact', 'adjustOppLoyalty', 'focusStart', 'startNextCampaignTurn', 'answerCampaignOption', 'continueNextLegislature', 'triggerSnapElectionsFromPactometer', 'resolveEuIntervention', 'resolveMilitaryCoup', 'councilChoose', 'councilFreq', 'crisisChoose', 'govAutoDebt', 'setDifficulty', 'setCampaignMode', 'undoDecision', 'startGovernance', 'goToPactometer', 'selectScenario', 'setLeader', 'leaderPick', 'updateSeats', 'freeSet', 'sxAuto', 'sxStep', 'loadGame', 'showTutorialModal'],
    economia: ['submitBudget', 'submitMilitaryBudget', 'updateBudgetCategory', 'debtIssue', 'debtRepay', 'ecoSet', 'bdeAct', 'bdeSetGov'],
    defensa: ['warBuild', 'warTech', 'warOp', 'warGo', 'warGen', 'warMob', 'warGen', 'warOrder', 'warPeace', 'warUpgrade', 'armResearch', 'armSvcSet', 'armToggle', 'nucAct', 'nucThreat', 'nucStrikeAsk', 'nucStrike', 'nucIn'],
    exteriores: ['euAct', 'intlAct', 'linkAct', 'warPact', 'warSanction'],
    interior: ['resolveProvinceCrisis'],
    territorio: ['projStart', 'projApprove', 'projCancel'],
    justicia: ['enactPolicy'],
    cultura: ['prAct'],
    trabajo: ['socChoose'],
    igualdad: ['demoAct']
  };
  const AREA_OF = {}; Object.keys(FN).forEach(a => FN[a].forEach(f => { AREA_OF[f] = a; }));
  const SHARED = ['makeDecision', 'resolveNewsOption', 'setGameSpeed', 'saveGame'];
  const SPECIAL = ['updateMinister', 'abolishMinistry', 'restoreMinistry', 'MIN.act', 'MIN.solve', 'CART.decide', 'CART.law', 'BAT.order', 'warUlt', 'warTerm'];
  const JOINT = ['BAT.order', 'warOp', 'warPeace', 'warMob', 'warGo', 'warUlt', 'warTerm', 'nucStrike'];   // necesitan el visto bueno de todos
  const ALL = Object.keys(AREA_OF).concat(SHARED, SPECIAL);
  function areaFor(fn, args) {
    if (fn === 'updateMinister' || fn === 'abolishMinistry' || fn === 'restoreMinistry' || fn === 'MIN.act' || fn === 'CART.decide' || fn === 'CART.law') return String(args[0]);
    if (fn === 'MIN.solve') { const d = MIN.dossierInfo(args[0]); return d ? d.m : 'presidencia'; }
    let a = AREA_OF[fn] || null;
    if (a && a !== 'presidencia' && MIN.visible().indexOf(a) < 0) a = 'presidencia';
    return a;
  }
  const allowed = (pid, fn, args) => { if (JOINT.indexOf(fn) >= 0 && fn !== 'nucStrike') return true; const a = areaFor(fn, args); if (!a || has(pid, a)) return true; return (fn === 'abolishMinistry' || fn === 'restoreMinistry' || fn === 'updateMinister') && has(pid, 'presidencia'); };

  // ---------- Referencias a las funciones originales ----------
  const ORIG = {};
  const getFn = n => { const p = n.split('.'); return p.length === 2 ? window[p[0]] && window[p[0]][p[1]] : window[n]; };
  const setFn = (n, f) => { const p = n.split('.'); if (p.length === 2) window[p[0]][p[1]] = f; else window[n] = f; };
  let depth = 0;
  const userEvent = () => { const e = window.event; return !!(e && e.isTrusted && ['click', 'change', 'input', 'keydown', 'pointerup', 'touchend'].indexOf(e.type) >= 0); };
  function clean(args) {   // solo datos planos viajan por la red
    try { const s = JSON.stringify(Array.prototype.slice.call(args, 0, 6).map(a => (a && typeof a === 'object' && (a.nodeType || a.target)) ? null : a)); if (s.length > 4000 || /"(__proto__|constructor|prototype)"/.test(s)) return null; return JSON.parse(s); } catch (e) { return null; }
  }
  function wrap(name) {
    const o = getFn(name); if (typeof o !== 'function') return;
    ORIG[name] = o;
    setFn(name, function () {
      if (C.noSave && name === 'saveGame') return;   // el invitado que sale no pisa su propia partida guardada
      // Sin cooperativo, o llamadas internas del motor: comportamiento normal
      if (!C.on || depth > 0 || !userEvent()) {
        if (isGuest() && C.synced && depth === 0) return;   // el motor del invitado no modifica nada: manda el anfitrión
        return o.apply(this, arguments);
      }
      if (name === 'setGameSpeed' && window.event.type === 'click') { const t = window.event.target.closest && window.event.target.closest('[onclick]'); if (t && !/speed|pause/i.test(t.getAttribute('onclick') || '')) return isHost() ? o.apply(this, arguments) : undefined; }
      const args = clean(arguments); if (!args) return;
      return order(name, args, this, arguments);
    });
  }
  function order(name, args, self, raw) {
    if (name === 'saveGame') { if (isGuest()) return toast('La partida la guarda el anfitrión.', '#d9a726'); return ORIG[name].apply(self, raw); }
    if (!allowed(PID, name, args)) { const a = areaFor(name, args); return toast('<i class="fa-solid fa-lock text-amber-400"></i> Es competencia de <b>' + esc(areaName(a)) + '</b> (' + esc(nameOf(ownerId(a))) + '). Pídeselo por el chat del Consejo.', '#d9a726'); }
    if (name === 'abolishMinistry' && !confirm('¿Proponer la supresión de «' + MIN.name(args[0]) + '»?')) return;
    if (isHost()) return execute(PID, name, args, self, raw);
    if (!C.synced || !C.link || !C.link.open) return toast('Sin conexión con el anfitrión.', '#ef4444');
    if (name === 'updateBudgetCategory') {   // deslizadores: respuesta inmediata y se envía el último valor
      RX.edit = Date.now(); depth++; try { ORIG[name].apply(self, raw); } finally { depth--; }
      clearTimeout(RX.pend[args[0]]); RX.pend[args[0]] = setTimeout(() => send({ k: 'act', fn: name, args }), 300); return;
    }
    send({ k: 'act', fn: name, args });
    if (name === 'warGen' || name === 'warGo') { RX.gen = Date.now(); const x = document.getElementById('xm-modal'); if (x) x.remove(); }
  }
  function run(name, args, self, raw) {
    const speed = !raw && (name === 'warGen' || name === 'warGo') ? gameState.gameSpeed : null;
    depth++;
    const cf = window.confirm; if (name === 'abolishMinistry') window.confirm = () => true;
    try { return ORIG[name].apply(self || null, raw || args); }
    catch (e) { console.error('coop', name, e); }
    finally { window.confirm = cf; if (speed != null && ORIG.setGameSpeed) ORIG.setGameSpeed(speed); depth--; }
  }
  function execute(pid, name, args, self, raw) {   // solo en el anfitrión
    if (ALL.indexOf(name) < 0 || !ORIG[name] || !allowed(pid, name, args)) return;
    const online = voters().length;
    if (online > 1 && JOINT.indexOf(name) >= 0) return openJoint(pid, name, args);
    if (online > 1 && C.opts.vote) {
      if (name === 'makeDecision' && gameState.activeDynamicEvent) return voteEvent(pid, +args[0]);
      if (name === 'abolishMinistry') return openVote('abolish:' + args[0], 'Suprimir «' + MIN.name(args[0]) + '»', ['A favor', 'En contra'], { fn: name, args: [args[0]], yes: 0 }, pid, 0);
      if (name === 'adelantarElecciones' || name === 'govEarly') return openVote('early', 'Adelantar las elecciones', ['A favor', 'En contra'], { fn: name, args, yes: 0 }, pid, 0);
    }
    if (online > 1 && C.opts.funds && !has(pid, 'economia') && (name === 'MIN.act' || name === 'MIN.solve' || name.indexOf('CART.') === 0)) {
      const amt = name.indexOf('CART.') === 0 ? CART.cost(name, args) : name === 'MIN.act' ? MIN.cost(args[0], +args[1]) : MIN.optCost(args[0], args[1]);
      if (amt >= bigSpend()) return askFunds(pid, name, args, amt);
    }
    const B0 = window.PARTY && C.opts.party ? PARTY.snap() : null;
    const r = run(name, args, self, raw);
    if (B0) { try { PARTY.credit(pid, B0, name, r !== false); } catch (e) { console.error(e); } }
    if ((name === 'MIN.solve' || name === 'CART.decide') && r !== false && player(pid)) player(pid).solved = (player(pid).solved || 0) + 1;
    if (gameState.step === 4 && name !== 'setGameSpeed' && name !== 'updateBudgetCategory') credit(pid, describe(name, args), r !== false);
    soon(150);
    return r;
  }
  const bigSpend = () => Math.round(500 * Math.max(0.2, Math.min(6, (Number((window.MC || {}).budget) || 200000) / 200000)));
  const LABEL = { enactPolicy: 'aprueba un decreto', submitBudget: 'presenta los presupuestos', makeDecision: 'toma una decisión de gobierno', resolveNewsOption: 'responde a la actualidad', updateMinister: 'cambia un ministro', abolishMinistry: 'suprime un ministerio', restoreMinistry: 'restaura un ministerio', 'MIN.act': 'pone en marcha una actuación', 'MIN.solve': 'resuelve un expediente' };
  function describe(name, args) {
    if (name.indexOf('CART.') === 0) return (name === 'CART.law' ? 'lanza «' : 'resuelve «') + CART.title(name, args) + '»';
    if (name === 'MIN.act') return 'aprueba «' + MIN.actTitle(args[0], +args[1]) + '»';
    if (name === 'enactPolicy') return 'aprueba el decreto «' + String(args[1]).slice(0, 60) + '»';
    if (LABEL[name]) return LABEL[name];
    const a = AREA_OF[name]; return 'actúa en ' + (a ? areaName(MIN.visible().indexOf(a) >= 0 ? a : 'presidencia') : 'el Gobierno');
  }
  function feed(t) { C.feed.unshift({ d: gameState.daysInOffice || 0, t: String(t).slice(0, 160) }); if (C.feed.length > 25) C.feed.length = 25; }
  function credit(pid, what, ok) { if (!ok) return; const p = player(pid); if (!p) return; p.n = (p.n || 0) + 1; feed(p.name + ' ' + what + '.'); meta(); }

  // ---------- Decisiones conjuntas: sin acuerdo no se hace, no se vuelve a preguntar y el país lo paga ----------
  const denied = () => gameState.coopDenied || (gameState.coopDenied = {});
  const blocked = key => (denied()[key] || 0) > (gameState.daysInOffice || 0);
  function jointTitle(name, args) {
    const foe = id => (((window.WAR_C || []).find(c => c.id === +id)) || { n: 'otro país' }).n;
    if (name === 'BAT.order') return BAT.describe(args[0]);
    if (name === 'warGo') return (args[1] === 'def' ? 'Responder con las armas a ' : 'Declarar la guerra a ') + foe(args[0]);
    if (name === 'warOp') return 'Lanzar la operación «' + ({ air: 'Ataque aéreo', sea: 'Bloqueo naval', land: 'Ofensiva terrestre', cyber: 'Ciberataque', log: 'Convoy logístico', prop: 'Campaña informativa' }[args[0]] || args[0]) + '»';
    if (name === 'warUlt') return 'Ultimátum de ' + foe(args[0]) + ': ' + ['movilizar y resistir', 'negociar y ceder', 'pedir mediación'][+args[1]];
    if (name === 'warTerm') return 'Paz: ' + ({ rep: 'exigir reparaciones', anex: 'anexionar territorio', gob: 'imponer un gobierno afín' }[args[0]] || args[0]);
    return ({ warPeace: 'Negociar un alto el fuego', warMob: 'Decretar la movilización general', nucStrike: 'Lanzar un ataque nuclear' })[name] || name;
  }
  const lastSpeed = { v: 1 };
  const voters = () => C.players.filter(p => p.on && (!C.opts.party || !window.PARTY || PARTY.voter(p.id)));
  const jointPending = () => C.votes.some(v => v.action.joint);
  function openJoint(pid, name, args) {
    const key = 'joint:' + name + ':' + JSON.stringify(args);
    if (blocked(key)) { feed('Esa propuesta ya quedó sin acuerdo y no se vuelve a plantear por ahora.'); meta(); return false; }
    if (jointPending()) { feed(nameOf(pid) + ': hay otra orden pendiente de visto bueno.'); toast('Hay otra orden pendiente de visto bueno.', '#d9a726'); meta(); return false; }
    if (name === 'warUlt' || name === 'warTerm') { const x = document.getElementById('xm-modal'); if (x) x.remove(); }
    if (gameState.gameSpeed > 0) lastSpeed.v = gameState.gameSpeed;
    if (ORIG.setGameSpeed) run('setGameSpeed', [0]);   // el reloj se detiene mientras se decide
    openVote(key, jointTitle(name, args), ['Visto bueno', 'No estoy de acuerdo'], { joint: true, fn: name, args }, pid, 0);
    soon(150); return true;
  }
  function penalty(title, key, war) {
    const m = gameState.metrics; denied()[key] = (gameState.daysInOffice || 0) + 60;
    if (m) { m.apr = Math.max(0, m.apr - 3); m.est = Math.max(0, m.est - 4); if (war) m.mil = Math.max(0, m.mil - 4); }
    if (gameState.goals) gameState.goals.capital = Math.max(0, gameState.goals.capital - 5);
    const w = gameState.wr && gameState.wr.war; if (war && w) w.sup = Math.max(0, w.sup - 8);
    const cost = 'Aprobación −3 · Estabilidad −4 · Capital −5' + (war ? ' · Ejército −4 · Suministros −8' : '');
    gameState.latestNews = 'El Gobierno, dividido, deja sin decidir: ' + title.slice(0, 90) + '.';
    feed('SIN ACUERDO: «' + title + '» queda sin tomar. ' + cost + '.');
    toast('<i class="fa-solid fa-handshake-slash text-rose-400"></i> <b>Gobierno dividido: no se decide</b><br><span class="text-xs">' + esc(title) + '<br>' + cost + '</span>', '#ef4444');
  }
  function restart() { if (gameState.step === 4 && !jointPending() && ORIG.setGameSpeed) run('setGameSpeed', [lastSpeed.v || 1]); depth++; try { render(); } finally { depth--; } soon(150); }
  function resolveJoint(v) {
    const online = voters(), no = online.some(p => v.votes[p.id] === 1), yes = online.every(p => v.votes[p.id] === 0);
    if (!no && !yes && Date.now() <= v.until) return;
    C.votes = C.votes.filter(x => x !== v);
    const war = true;
    if (yes) { feed('Visto bueno de todos: ' + v.title + '.'); toast('<i class="fa-solid fa-handshake text-emerald-400"></i> <b>Orden aprobada</b><br><span class="text-xs">' + esc(v.title) + '</span>', '#10b981'); run(v.action.fn, v.action.args); }
    else { penalty(v.title, v.key, war); if (v.action.fn === 'warUlt') gameState.wr.last = gameState.daysInOffice || 0; }
    meta(); restart();
  }

  // ---------- Consejo de Ministros: votaciones ----------
  function openVote(key, title, options, action, pid, first) {
    let v = C.votes.find(x => x.key === key);
    if (!v && blocked(key)) { feed('«' + title + '» ya quedó sin acuerdo: no se vuelve a plantear.'); meta(); return; }
    if (!v) { v = { id: ++C.seq, key, title, options, action, votes: {}, until: Date.now() + 45000, by: pid }; C.votes.push(v); feed(nameOf(pid) + ' lleva al Consejo: ' + title + '.'); }
    if (!(v.action.joint && v.votes[pid] != null)) v.votes[pid] = first; resolveVotes(); meta();
  }
  function voteEvent(pid, i) {
    const ev = gameState.activeDynamicEvent; if (!ev || !ev.options || !ev.options[i]) return;
    const opts = ev.options.map((o, n) => String(o.text || o.label || o.title || ('Opción ' + (n + 1))).slice(0, 140));
    openVote('event:' + (ev.id || ev.title), String(ev.title || 'Crisis'), opts, { event: ev.id || ev.title }, pid, i);
  }
  function cast(pid, id, i) { const v = C.votes.find(x => x.id === id); if (!v || !v.options[i]) return; v.votes[pid] = i; resolveVotes(); meta(); }
  function resolveVotes() {
    if (!isHost()) return;
    C.votes.slice().forEach(v => {
      if (v.action.event) { const ev = gameState.activeDynamicEvent; if (!ev || (ev.id || ev.title) !== v.action.event) { C.votes = C.votes.filter(x => x !== v); return; } }
      if (v.action.joint) return resolveJoint(v);
      const online = C.players.filter(p => p.on), n = online.length;
      const count = v.options.map((_, i) => online.filter(p => v.votes[p.id] === i).length), voted = count.reduce((a, b) => a + b, 0);
      const win = count.findIndex(c => c > n / 2), stuck = Math.max.apply(null, count) + (n - voted) <= n / 2;
      if (win < 0 && !stuck && Date.now() <= v.until) return;
      C.votes = C.votes.filter(x => x !== v);
      if (win < 0) {   // no hay acuerdo: la decisión se queda sin tomar
        penalty(v.title, v.key, false);
        if (v.action.event) { const ev = gameState.activeDynamicEvent; if (ev && ev.id && gameState.triggeredDynamicEvents && gameState.triggeredDynamicEvents.indexOf && gameState.triggeredDynamicEvents.indexOf(ev.id) < 0) gameState.triggeredDynamicEvents.push(ev.id); gameState.activeDynamicEvent = null; }
        meta(); restart(); return;
      }
      feed('El Consejo decide sobre «' + v.title + '»: ' + v.options[win] + ' (' + count[win] + '/' + n + ').');
      toast('<i class="fa-solid fa-gavel text-amber-400"></i> <b>Consejo:</b> ' + esc(v.title) + ' → ' + esc(v.options[win]), '#d9a726');
      if (v.action.event) run('makeDecision', [win]);
      else if (win === v.action.yes) run(v.action.fn, v.action.args);
      soon(150);
    });
  }

  // ---------- Agendas secretas e intrigas ----------
  const own = pid => MIN.visible().filter(a => has(pid, a) && !(gameState.abolished || {})[a]);
  const AG = {
    estrella: ['Que tus ministerios promedien 62 de gestión', p => { const o = own(p.id); return o.length > 0 && o.reduce((s, a) => s + MIN.state().perf[a], 0) / o.length >= 62; }],
    caja: ['Que la Tesorería no baje de como está hoy', (p, g) => (gameState.treasury || 0) >= g.base],
    popular: ['Cerrar el trimestre con 55 de aprobación', () => gameState.metrics.apr >= 55],
    orden: ['Cerrar el trimestre con 58 de estabilidad', () => gameState.metrics.est >= 58],
    bombero: ['Resolver 3 expedientes de tus carteras', (p, g) => (p.solved || 0) - g.base >= 3],
    activo: ['Sacar adelante 8 órdenes propias', (p, g) => (p.n || 0) - g.base >= 8]
  };
  function newAgenda(p) {
    const ks = Object.keys(AG).filter(k => !p.ag || p.ag.k !== k), k = ks[Math.floor(Math.random() * ks.length)];
    p.ag = { k, t: AG[k][0], until: (gameState.daysInOffice || 0) + 90, base: k === 'caja' ? gameState.treasury || 0 : k === 'bombero' ? p.solved || 0 : p.n || 0 };
  }
  function agendas() {
    if (!isHost() || gameState.step !== 4) return;
    let ch = false;
    C.players.filter(p => p.on).forEach(p => {
      if (!p.ag) { newAgenda(p); ch = true; return; }
      if ((gameState.daysInOffice || 0) < p.ag.until) return;
      const ok = AG[p.ag.k][1](p, p.ag); if (ok) p.pts = (p.pts || 0) + 10;
      feed(p.name + (ok ? ' cumple su agenda secreta' : ' fracasa en su agenda secreta') + ': «' + p.ag.t + '».'); newAgenda(p); ch = true;
    });
    gameState.coopScore = C.players.map(p => ({ name: p.name, pts: p.pts || 0, n: p.n || 0, solved: p.solved || 0 }));
    if (ch) meta();
  }
  function intrigue(pid, kind, arg) {
    const p = player(pid), day = gameState.daysInOffice || 0; if (!p || gameState.step !== 4) return;
    if (kind === 'leak') {
      const t = player(arg); if (!t || t === p || (p.leakAt || 0) > day) return;
      const o = own(t.id); if (!o.length) return;
      p.leakAt = day + 60; const m = o[Math.floor(Math.random() * o.length)], s = MIN.state();
      s.perf[m] = Math.max(0, s.perf[m] - 14); gameState.metrics.apr = Math.max(0, gameState.metrics.apr - 2); p.pts = (p.pts || 0) + 4;
      if (Math.random() < 0.4) { p.pts -= 12; gameState.metrics.est = Math.max(0, gameState.metrics.est - 3); feed('¡Escándalo! Se descubre que ' + p.name + ' filtró contra ' + MIN.name(m) + '.'); }
      else feed('Una filtración anónima golpea a ' + MIN.name(m) + '.');
    } else if (kind === 'resign') {
      if (arg === 'presidencia' || !has(pid, arg) || pid === ownerId('presidencia')) return;
      C.assign[arg] = ownerId('presidencia'); p.pts = (p.pts || 0) - 5;
      gameState.metrics.apr = Math.max(0, gameState.metrics.apr - 2); gameState.metrics.est = Math.max(0, gameState.metrics.est - 2);
      feed(p.name + ' dimite de ' + MIN.name(arg) + '.');
    } else return;
    meta(); soon(150);
  }
  function intrigueHtml() {
    const me = player(PID); if (!me || !C.started) return '';
    const others = C.players.filter(p => p.id !== PID && p.on);
    return '<div class="hoi-box p-4 rounded-xl space-y-2"><div class="text-[11px] text-amber-400 tracking-wider">TU AGENDA SECRETA</div>'
      + (me.ag ? '<div class="text-[12px] font-sans">' + esc(me.ag.t) + ' <span class="text-slate-400">(antes del día ' + me.ag.until + ' · +10 puntos)</span></div>' : '<div class="text-[11px] text-slate-400">Llegará al empezar a correr los días.</div>')
      + '<div class="text-[11px] text-slate-300">Tus puntos: <b class="text-amber-300">' + (me.pts || 0) + '</b></div>'
      + '<div class="flex gap-2 flex-wrap">' + others.map(p => '<button type="button" class="co-btn" onclick="COOP.leak(\'' + p.id + '\')"><i class="fa-solid fa-newspaper mr-1"></i>Filtrar contra ' + esc(p.name) + '</button>').join('') + '</div>'
      + '<div class="text-[10px] text-slate-400">Filtrar: cada 60 días, +4 puntos y daña su gestión. 40 % de que te descubran (−12).</div>'
      + (PID !== ownerId('presidencia') ? '<div class="flex gap-1 flex-wrap">' + MIN.visible().filter(a => has(PID, a)).map(a => '<button type="button" class="co-btn" onclick="COOP.resign(\'' + a + '\')">Dimitir de ' + esc(MIN.name(a)) + '</button>').join('') + '</div>' : '') + '</div>';
  }

  // ---------- Peticiones de fondos a Hacienda ----------
  function askFunds(pid, fn, args, amt) {
    const key = fn + ':' + args.join(','); if (C.reqs.some(r => r.key === key)) return;
    if (blocked('funds:' + key)) { feed('Hacienda ya denegó esos fondos: no se vuelve a pedir por ahora.'); meta(); return; }
    const what = fn.indexOf('CART.') === 0 ? CART.title(fn, args) : fn === 'MIN.act' ? MIN.actTitle(args[0], +args[1]) : ((MIN.dossierInfo(args[0]) || {}).t || 'Expediente');
    C.reqs.push({ id: ++C.seq, key, by: pid, fn, args, amt, what });
    feed(nameOf(pid) + ' pide ' + amt.toLocaleString('es-ES') + ' M€ a Hacienda para «' + what + '».'); meta();
  }
  function answerFunds(pid, id, ok) {
    const r = C.reqs.find(x => x.id === id); if (!r || (!has(pid, 'economia') && !has(pid, 'presidencia'))) return;
    C.reqs = C.reqs.filter(x => x !== r);
    if (ok) { const res = run(r.fn, r.args); if (res !== false) { credit(r.by, 'ejecuta «' + r.what + '» con visto bueno de Hacienda', true); } else feed('No se pudo ejecutar «' + r.what + '».'); }
    else { feed(nameOf(pid) + ' deniega los fondos para «' + r.what + '».'); penalty('Fondos para «' + r.what + '»', 'funds:' + r.key, false); }
    meta(); soon(150);
  }

  // ---------- Estado compartido ----------
  const SKIP = new Set(['mp', 'history', 'undoStack', 'timerInterval', 'activeTab']);
  const rep = function (k, v) { const raw = this[k]; if (raw instanceof Date) return { __d: raw.toISOString() }; if (this === gameState && SKIP.has(k)) return undefined; return v; };
  const rev = (k, v) => (v && typeof v === 'object' && v.__d ? new Date(v.__d) : v);
  const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
  const unb64 = t => { const s = atob(t), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
  async function pack(str) {
    if (typeof CompressionStream === 'undefined') return { z: 0, d: btoa(unescape(encodeURIComponent(str))) };
    const cs = new CompressionStream('gzip'), w = cs.writable.getWriter(); w.write(new TextEncoder().encode(str)); w.close();
    return { z: 1, d: b64(new Uint8Array(await new Response(cs.readable).arrayBuffer())) };
  }
  async function unpack(z, d) {
    if (!z) return decodeURIComponent(escape(atob(d)));
    const ds = new DecompressionStream('gzip'), w = ds.writable.getWriter(); w.write(unb64(d)); w.close();
    return new TextDecoder().decode(await new Response(ds.readable).arrayBuffer());
  }
  const TX = { id: 0, last: '', t: 0, busy: false, force: false, timer: null };
  const sig = () => { const g = gameState; try { return JSON.stringify([g.daysInOffice, g.step, g.gameSpeed, g.treasury, g.metrics, g.budgetAllocation, g.activeDynamicEvent && g.activeDynamicEvent.id, g.activeNewsPopup && g.activeNewsPopup.title, g.decisionsThisWeek, g.currentDecisionIdx, g.ministers, g.abolished, g.min && [g.min.dos, g.min.cd], g.goals && g.goals.capital, g.pgeActive, g.coupActive, g.latestNews, g.pc]); } catch (e) { return String(Math.random()); } };
  function soon(ms) { TX.force = true; if (!TX.timer) TX.timer = setTimeout(() => { TX.timer = null; snap(); }, ms || 150); }
  async function snap() {
    if (!isHost() || !C.started || TX.busy || !C.link || !C.link.open || gameState.step < 4 || C.players.filter(p => p.on).length < 2) return;
    const now = Date.now(), sg = sig(), force = TX.force;
    if (!force && ((sg === TX.last && now - TX.t < 12000) || now - TX.t < 2200)) return;   // ahorra cuota del plan gratuito
    TX.busy = true; TX.force = false;
    try {
      const p = await pack(JSON.stringify(gameState, rep)), id = ++TX.id, n = Math.ceil(p.d.length / 60000);
      for (let i = 0; i < n; i++) send({ k: 'snap', id, i, n, z: p.z, d: p.d.slice(i * 60000, (i + 1) * 60000) });
      TX.last = sg; TX.t = now; TX.size = p.d.length;
    } catch (e) { console.error('coop snap', e); } finally { TX.busy = false; }
  }
  const RX = { id: 0, parts: [], got: 0, edit: 0, pend: {}, tries: 0 };
  async function onSnap(d) {
    if (d.id !== RX.id) { RX.id = d.id; RX.parts = []; RX.got = 0; }
    if (RX.parts[d.i] == null) { RX.parts[d.i] = d.d; RX.got++; }
    if (RX.got < d.n) return;
    const txt = RX.parts.join(''); RX.parts = []; RX.got = 0; RX.id = 0;
    if (Date.now() - RX.edit < 900) return;   // estás moviendo un control: no se te pisa
    try {
      const s = JSON.parse(await unpack(d.z, txt), rev);
      if (!isGuest()) return;
      const first = !C.synced; C.synced = true;
      if (first) { NET().hideLobby(); if (gameState.timerInterval) { clearInterval(gameState.timerInterval); gameState.timerInterval = null; } gameState.activeTab = 'min'; }
      const scroll = [window.scrollY, (document.getElementById('app') || {}).scrollTop || 0];
      const focus = document.activeElement && document.activeElement.id === 'co-msg' ? document.activeElement.value : null;
      Object.keys(s).forEach(k => { if (!SKIP.has(k)) gameState[k] = s[k]; });
      depth++; try { render(); } finally { depth--; }
      window.scrollTo(0, scroll[0]); const a = document.getElementById('app'); if (a) a.scrollTop = scroll[1];
      if (focus != null) { const i = document.getElementById('co-msg'); if (i) { i.value = focus; i.focus(); } }
      ui(); askGeneral();
    } catch (e) { console.error('coop apply', e); }
  }
  function askGeneral() {   // el mando militar lo elige quien lleva Defensa
    const W = gameState.wr;
    if (!isGuest() || !has(PID, 'defensa') || !W || W.gen || (gameState.daysInOffice || 0) < 2 || document.getElementById('xm-modal') || gameState.activeDynamicEvent || Date.now() - (RX.gen || 0) < 8000) return;
    depth++; try { window.warGenAsk(); } finally { depth--; }
  }
  // Ventanas militares: se abren en la pantalla de quien lleva Defensa; solo la orden final viaja al anfitrión
  ['warAsk', 'warGenOpen'].forEach(n => { const o = window[n]; if (typeof o !== 'function') return; window[n] = function () { if (C.on && userEvent() && !has(PID, 'defensa')) return toast('Es competencia de <b>Defensa</b> (' + esc(nameOf(ownerId('defensa'))) + ').', '#d9a726'); return o.apply(this, arguments); }; });

  function pub() { return { k: 'meta', players: C.players, assign: C.assign, votes: C.votes.map(v => ({ id: v.id, title: v.title, options: v.options, votes: v.votes, left: Math.max(0, v.until - Date.now()) })), reqs: C.reqs.map(r => ({ id: r.id, by: r.by, amt: r.amt, what: r.what })), chat: C.chat.slice(-30), feed: C.feed.slice(0, 15), opts: C.opts, started: C.started, country: country(), diff: gameState.difficulty || 'normal' }; }
  function meta() { if (isHost()) { send(pub()); refresh(); } }
  function refresh() { ui(); if (NET().lobbyOpen()) render(); else if (gameState.activeTab === 'co' || gameState.activeTab === 'min') { depth++; try { render(); } finally { depth--; } } }

  // ---------- Red ----------
  function send(o) { if (C.link && C.link.open) C.link.send(Object.assign({ from: PID }, o)); }
  function openCloud(code, role) {
    return new Promise((res, rej) => NET().loadSb(() => {
      try {
        const R = NET().RELAY, url = (R.url || '').trim().replace(/^(https?:\/\/[^\/]+).*$/i, '$1');
        const sb = window.supabase.createClient(url, R.key.trim()), ch = sb.channel('moncloa-co-' + code, { config: { broadcast: { self: false }, presence: { key: PID } } });
        const L = { open: false, send: o => ch.send({ type: 'broadcast', event: 'c', payload: o }), close: () => { L.open = false; try { sb.removeChannel(ch); } catch (e) { /* cerrado */ } } };
        ch.on('broadcast', { event: 'c' }, m => recv(m.payload));
        ch.on('presence', { event: 'sync' }, () => presence(Object.keys(ch.presenceState())));
        ch.subscribe(st => { if (st === 'SUBSCRIBED') { L.open = true; ch.track({ at: Date.now() }); res(L); } else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') { L.open = false; C.err = 'No se pudo conectar con la nube. Revisa que el proyecto de Supabase no esté en pausa, o usa la conexión directa.'; refresh(); } });
      } catch (e) { rej(e); }
    }));
  }
  function openDirect(code, role) {
    return new Promise((res, rej) => NET().loadPeer(() => {
      const hostId = 'moncloa-co-' + code, peer = role === 'host' ? new window.Peer(hostId) : new window.Peer(), conns = [];
      const L = { open: false, send: o => conns.forEach(c => { if (c.open) c.send(o); }), close: () => { L.open = false; peer.destroy(); } };
      const attach = c => {
        c.on('open', () => { conns.push(c); L.open = true; if (role === 'guest') hello(); });
        c.on('data', o => { if (o && typeof o === 'object') { if (role === 'host') { c.pid = c.pid || o.from; if (o.from !== c.pid) return; } recv(o); if (role === 'host' && o.k === 'chat') meta(); } });
        c.on('close', () => { conns.splice(conns.indexOf(c), 1); if (role === 'host') drop(c.pid); else { L.open = false; lost(); } });
      };
      peer.on('open', () => { if (role === 'host') { L.open = true; res(L); } else { attach(peer.connect(hostId, { reliable: true })); res(L); } });
      if (role === 'host') peer.on('connection', attach);
      peer.on('error', e => { C.err = e.type === 'peer-unavailable' ? 'No existe ninguna sala con ese código.' : 'Error de conexión directa (' + e.type + ').'; refresh(); });
    }));
  }
  function presence(keys) {
    if (isHost()) { let ch = false; C.players.forEach(p => { if (p.id === PID) return; const on = keys.indexOf(p.id) >= 0; if (p.on !== on) { p.on = on; ch = true; feed(p.name + (on ? ' vuelve a la sala.' : ' se desconecta; sus carteras pasan temporalmente a Presidencia.')); } }); if (ch) meta(); }
    else if (isGuest()) { const h = hostP(); if (h && keys.indexOf(h.id) < 0) lost(); else if (!C.lastHost || Date.now() - C.lastHost > 8000) hello(); }
  }
  function drop(pid) { const p = player(pid); if (p) { p.on = false; feed(p.name + ' se desconecta.'); meta(); } }
  function lost() { if (!isGuest()) return; C.lastHost = 0; C.err = 'Sin conexión con el anfitrión. Reintentando…'; ui(); }
  function hello() { send({ k: 'hello', u: userName(), c: country() }); }
  function recv(m) {
    if (!C.on || !m || typeof m.k !== 'string' || typeof m.from !== 'string' || m.from === PID) return;
    if (isHost()) {
      if (m.k === 'hello') {
        let p = player(m.from), fresh = !p;
        if (!p) { if (C.players.length >= MAX) return send({ k: 'full', to: m.from }); p = { id: m.from, name: '', on: true, n: 0 }; C.players.push(p); }
        const wasOff = !p.on; p.on = true; p.seen = Date.now(); p.name = String(m.u || 'Jugador').slice(0, 16);
        if (fresh) { distribute(); feed(p.name + ' se une al Gobierno.'); toast('<b>' + esc(p.name) + '</b> se une al Gobierno.', '#10b981'); }
        if (fresh || wasOff) { TX.force = true; } meta(); soon(300); return;
      }
      const p = player(m.from); if (!p) return; p.seen = Date.now(); if (!p.on) { p.on = true; meta(); }
      if (m.k === 'act' && typeof m.fn === 'string' && C.started) { const a = clean(Array.isArray(m.args) ? m.args : []); if (a) execute(m.from, m.fn, a); }
      else if (m.k === 'vote') cast(m.from, +m.id, +m.i);
      else if (m.k === 'funds') answerFunds(m.from, +m.id, !!m.ok);
      else if (m.k === 'chat') addChat(m.from, m.t);
      else if (m.k === 'intr') intrigue(m.from, m.kind, m.arg);
      else if ((m.k === 'pcm' || m.k === 'pty') && window.PARTY) { try { PARTY.onMsg(m.from, m); } catch (e) { console.error(e); } }
      else if (m.k === 'need') { if (Date.now() - TX.t > 1500) soon(200); }
      else if (m.k === 'bye') { C.players = C.players.filter(x => x.id !== m.from); feed(p.name + ' abandona el Gobierno.'); distribute(); meta(); }
      return;
    }
    // invitado: solo se obedece al anfitrión
    if (m.k === 'full' && m.to === PID) { C.err = 'La sala está completa (máximo 4 jugadores).'; leave(true); return; }
    if (m.k === 'meta' && Array.isArray(m.players)) {
      const h = m.players.find(p => p.host); if (!h || h.id !== m.from) return;
      if (m.country && m.country !== country() && typeof window.switchCountry === 'function') {
        if ((window.COUNTRIES || []).some(c => c.id === m.country)) { store.set('coop_auto', JSON.stringify({ code: C.code, t: C.t })); window.switchCountry(m.country); }
        return;
      }
      C.lastHost = Date.now(); C.err = '';
      if (!m.players.some(p => p.id === PID) && m.players.length < MAX && Date.now() - (RX.hi || 0) > 3000) { RX.hi = Date.now(); hello(); }   // el anfitrión reabrió la sala
      const nChat = (m.chat || []).length && C.chat.length && m.chat[m.chat.length - 1].id !== C.chat[C.chat.length - 1].id;
      C.players = m.players; C.assign = m.assign || {}; C.reqs = m.reqs || []; C.chat = m.chat || []; C.feed = m.feed || []; C.opts = m.opts || C.opts; C.started = !!m.started;
      C.votes = (m.votes || []).map(v => Object.assign(v, { until: Date.now() + v.left }));
      if (typeof m.diff === 'string' && !C.synced) gameState.difficulty = m.diff;
      if (nChat && gameState.activeTab !== 'co') C.unread++;
      if (C.started && !C.synced && Date.now() - (RX.asked || 0) > 3000) { RX.asked = Date.now(); send({ k: 'need' }); }
      refresh(); return;
    }
    if (m.k === 'snap' && hostP() && hostP().id === m.from) { C.lastHost = Date.now(); onSnap(m); }
    if (m.k === 'end' && hostP() && hostP().id === m.from) { toast('El anfitrión ha cerrado la sala.', '#ef4444'); leave(true); }
  }
  async function connect(role, code, t) {
    Object.assign(C, { on: true, role, code, t, err: '', synced: false, started: false, votes: [], reqs: [], chat: [], feed: [], assign: {}, players: [] });
    if (role === 'host') { C.players = [{ id: PID, name: userName(), on: true, host: true, n: 0 }]; distribute(); }
    store.set('coop_sess', JSON.stringify({ role, code, t }));
    refresh();
    try { C.link = await (t === 'directa' ? openDirect : openCloud)(code, role); if (role === 'guest' && C.link.open) hello(); refresh(); }
    catch (e) { console.error(e); C.err = 'No se pudo conectar.'; refresh(); }
  }
  function leave(silent) {
    if (!silent && C.on) send(isHost() ? { k: 'end' } : { k: 'bye' });
    const l = C.link, wasGuestPlaying = isGuest() && C.synced; C.on = false; C.link = null; C.role = null; store.set('coop_sess', null);
    setTimeout(() => { try { if (l) l.close(); } catch (e) { /* cerrado */ } }, 300);
    if (wasGuestPlaying) { C.noSave = true; location.hash = ''; location.reload(); return; }
    ui(); render();
  }
  setInterval(() => {
    if (!C.on) return;
    if (isHost()) { resolveVotes(); if (C.started) agendas(); snap(); if (C.votes.length) ui(); if (Date.now() - (TX.meta || 0) > 5000) { TX.meta = Date.now(); send(pub()); } }
    else { if (!C.lastHost || Date.now() - C.lastHost > 12000) { if (C.link && C.link.open) hello(); if (C.lastHost) { C.err = 'El anfitrión no responde…'; ui(); } } if (C.votes.length) ui(); }
  }, 1000);

  // ---------- Chat ----------
  function addChat(pid, t) { t = String(t || '').trim().slice(0, 200); if (!t) return; C.chat.push({ id: ++C.seq, by: pid, t }); if (C.chat.length > 40) C.chat.shift(); if (pid !== PID && gameState.activeTab !== 'co') { C.unread++; toast('<i class="fa-solid fa-comment"></i> <b>' + esc(nameOf(pid)) + ':</b> ' + esc(t), colorOf(pid)); } meta(); }

  // ---------- Interfaz ----------
  const css = document.createElement('style');
  css.textContent = '#co-dock{position:fixed;left:12px;bottom:12px;z-index:99989;display:flex;flex-direction:column;gap:8px;width:min(340px,calc(100vw - 24px));max-height:62vh;overflow:auto;font-family:"Chakra Petch",sans-serif;pointer-events:none}#co-dock>*{pointer-events:auto}.co-box{background:#0b1114f2;border:1px solid #d9a726;border-radius:12px;padding:10px;color:#e2e8f0;font-size:12px;box-shadow:0 10px 30px rgba(0,0,0,.6)}.co-btn{background:#1b242b;border:1px solid #3d4f59;border-radius:7px;padding:6px 9px;color:#e2e8f0;font-size:11px;cursor:pointer;text-align:left}.co-btn:hover{border-color:#d9a726}.co-btn.on{background:#d9a726;color:#111;border-color:#d9a726}.co-pill{align-self:flex-start;background:#11171b;border:1px solid #38bdf8;border-radius:999px;padding:7px 13px;color:#e2e8f0;font-size:11px;cursor:pointer}#co-wait{position:fixed;inset:0;z-index:99980;background:#050b14f5;display:flex;align-items:center;justify-content:center;padding:20px;color:#e2e8f0;text-align:center;font-family:"Chakra Petch",sans-serif}';
  document.head.appendChild(css);
  const lastHtml = {};
  function put(id, html, parent) {
    let e = document.getElementById(id);
    if (!html) { if (e) e.remove(); delete lastHtml[id]; return; }
    if (!e) { e = document.createElement('div'); e.id = id; (parent || document.body).appendChild(e); delete lastHtml[id]; }
    if (lastHtml[id] !== html) { e.innerHTML = html; lastHtml[id] = html; }
  }
  function votesHtml() {
    return C.votes.map(v => '<div class="co-box space-y-2"><div><i class="fa-solid fa-gavel text-amber-400 mr-1"></i><b>CONSEJO DE MINISTROS</b> <span class="text-slate-400" data-vote="' + v.id + '"></span></div><div>' + esc(v.title) + '</div><div class="flex flex-col gap-1">'
      + v.options.map((o, i) => '<button type="button" class="co-btn' + (v.votes[PID] === i ? ' on' : '') + '" onclick="COOP.vote(' + v.id + ',' + i + ')">' + esc(o) + ' <b>' + Object.keys(v.votes).filter(k => v.votes[k] === i).map(k => '●').join('') + '</b></button>').join('') + '</div></div>').join('');
  }
  function reqsHtml() {
    const can = has(PID, 'economia') || has(PID, 'presidencia');
    return C.reqs.filter(r => can || r.by === PID).map(r => '<div class="co-box space-y-1"><div><i class="fa-solid fa-sack-dollar text-emerald-400 mr-1"></i><b>' + esc(nameOf(r.by)) + '</b> pide <b>' + r.amt.toLocaleString('es-ES') + ' M€</b> para «' + esc(r.what) + '»</div>'
      + (can ? '<div class="flex gap-2"><button type="button" class="co-btn" onclick="COOP.funds(' + r.id + ',1)">Conceder</button><button type="button" class="co-btn" onclick="COOP.funds(' + r.id + ',0)">Denegar</button></div>' : '<div class="text-slate-400">Esperando a Hacienda…</div>') + '</div>').join('');
  }
  function ui() {
    const playing = C.on && !NET().lobbyOpen() && (isHost() ? C.started : C.synced);
    if (!playing) put('co-dock', '');
    else put('co-dock', votesHtml() + reqsHtml() + '<button type="button" class="co-pill" onclick="switchTab(\'co\')"><i class="fa-solid fa-people-group mr-1"></i>' + C.players.filter(p => p.on).length + ' en el Gobierno' + (C.unread ? ' · <b style="color:#f87171">' + C.unread + ' mensajes</b>' : '') + (C.err ? ' · <b style="color:#f87171">' + esc(C.err) + '</b>' : '') + '</button>');
    C.votes.forEach(v => { const e = document.querySelector('[data-vote="' + v.id + '"]'); if (e) e.textContent = '· ' + Math.max(0, Math.round((v.until - Date.now()) / 1000)) + ' s'; });
    // el invitado espera mientras el presidente forma gobierno
    put('co-wait', isGuest() && C.started && !C.synced && !NET().lobbyOpen() ? '<div class="co-box" style="max-width:440px"><div class="text-3xl mb-2"><i class="fa-solid fa-landmark text-amber-400"></i></div><b>FORMANDO GOBIERNO</b><p>El anfitrión está cerrando escaños, pactos e investidura. Tu despacho se abrirá en cuanto empiece la legislatura.</p><button type="button" class="co-btn" onclick="COOP.leave()">Salir</button></div>' : '');
  }
  const chip = p => '<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px]" style="border-color:' + colorOf(p.id) + ';color:' + colorOf(p.id) + '">' + (p.on ? '●' : '○') + ' ' + esc(p.name) + (p.id === PID ? ' (tú)' : '') + (p.host ? ' ★' : '') + '</span>';
  function assignHtml() {
    return '<div class="grid grid-cols-1 md:grid-cols-2 gap-1">' + areas().map(a => {
      const w = ownerId(a), off = gameState.abolished && gameState.abolished[a];
      return '<div class="flex items-center gap-2 border border-slate-700 rounded p-1.5 text-[11px]"><span class="flex-1 text-left" style="' + (off ? 'text-decoration:line-through;opacity:.6' : '') + '">' + esc(areaName(a)) + '</span>'
        + (isHost() ? '<select class="bg-slate-950 border border-slate-600 rounded p-1 text-[11px]" style="color:' + colorOf(w) + '" onchange="COOP.assign(\'' + a + '\',this.value)">' + C.players.filter(p => p.on).map(p => '<option value="' + p.id + '"' + (p.id === w ? ' selected' : '') + '>' + esc(p.name) + '</option>').join('') + '</select>' : '<b style="color:' + colorOf(w) + '">' + esc(nameOf(w)) + (w === PID ? ' (tú)' : '') + '</b>') + '</div>';
    }).join('') + '</div>';
  }
  const optsHtml = () => '<div class="flex gap-2 flex-wrap">' + [['vote', 'Crisis, supresiones y elecciones se votan'], ['funds', 'Gastos grandes piden permiso a Hacienda']].map(o => '<button type="button" class="co-btn' + (C.opts[o[0]] ? ' on' : '') + '" ' + (isHost() ? 'onclick="COOP.opt(\'' + o[0] + '\')"' : 'disabled') + '>' + (C.opts[o[0]] ? '✔ ' : '✖ ') + o[1] + '</button>').join('') + '</div>';
  function panel() {
    if (!C.on) return '<div class="hoi-box p-5 rounded-xl font-hoi-tech text-sm">No estás en una sala cooperativa. Vuelve a la pantalla de inicio (recarga la página) y elige <b>Cooperativo (2–4)</b>.</div>';
    C.unread = 0;
    return '<div class="space-y-3 font-hoi-tech"><div class="hoi-box p-4 rounded-xl space-y-2"><h3 class="font-hoi-header text-2xl text-amber-400"><i class="fa-solid fa-people-group mr-2"></i>GOBIERNO COMPARTIDO · SALA ' + esc(C.code) + '</h3><div class="flex gap-2 flex-wrap">' + C.players.map(chip).join('') + '</div><div class="text-[11px] text-slate-400">Acciones realizadas: ' + C.players.map(p => esc(p.name) + ' ' + (p.n || 0)).join(' · ') + '</div>' + (C.err ? '<div class="text-rose-400 text-xs">' + esc(C.err) + '</div>' : '') + '</div>'
      + '<div class="hoi-box p-4 rounded-xl space-y-2"><div class="text-[11px] text-amber-400 tracking-wider">REPARTO DE CARTERAS</div>' + assignHtml() + (isHost() ? '<button type="button" class="co-btn" onclick="COOP.redistribute()">Repartir automáticamente</button>' : '') + optsHtml() + '</div>'
      + intrigueHtml()
      + '<div class="hoi-box p-4 rounded-xl space-y-2"><div class="text-[11px] text-amber-400 tracking-wider">CHAT DEL CONSEJO</div><div class="space-y-1 text-[12px] font-sans" style="max-height:180px;overflow:auto">' + (C.chat.slice(-15).map(c => '<div><b style="color:' + colorOf(c.by) + '">' + esc(nameOf(c.by)) + ':</b> ' + esc(c.t) + '</div>').join('') || '<span class="text-slate-500">Sin mensajes.</span>') + '</div><div class="flex gap-2"><input id="co-msg" maxlength="200" class="flex-1 bg-slate-950 border border-slate-700 rounded p-2 text-xs" placeholder="Escribe y pulsa Intro" onkeydown="if(event.key===\'Enter\')COOP.say()"><button type="button" class="co-btn" onclick="COOP.say()">Enviar</button></div></div>'
      + '<div class="hoi-box p-4 rounded-xl space-y-1"><div class="text-[11px] text-amber-400 tracking-wider">ACTIVIDAD</div>' + C.feed.slice(0, 12).map(f => '<div class="text-[11px] font-sans text-slate-300">Día ' + f.d + ' · ' + esc(f.t) + '</div>').join('') + '</div>'
      + '<button type="button" class="co-btn" onclick="COOP.leave()">' + (isHost() ? 'Cerrar sala' : 'Abandonar el Gobierno') + '</button></div>';
  }
  const L = { t: 'nube', code: '' };
  try { const q = /^#coop=([A-Z0-9]{5})(-d)?/i.exec(location.hash); if (q) { L.code = q[1].toUpperCase(); if (q[2]) L.t = 'directa'; setTimeout(() => NET().lobby('coop'), 0); } } catch (e) { /* sin enlace */ }
  function lobbyHtml() {
    const back = '<button type="button" onclick="COOP.back()" class="hoi-button px-3 py-1.5 rounded text-xs text-slate-300 self-start"><i class="fa-solid fa-chevron-left mr-1"></i>Volver</button>';
    if (!C.on) {
      let prev = null; try { prev = JSON.parse(store.get('coop_sess') || 'null'); } catch (e) { /* nada */ }
      return back + '<div class="lb-label">' + (L.party ? 'Cooperativo por partidos · cada jugador lleva un partido de ' : 'Cooperativo · de 2 a 4 jugadores gobiernan ') + esc(((window.MC || {}).t || {}).nation || 'el mismo país') + '</div>'
        + '<p class="text-xs text-slate-300 font-sans">Uno crea la sala y preside. Los demás entran con el código. Los ministerios se reparten y cada jugador decide en los suyos desde su pantalla.</p>'
        + '<div class="flex gap-2">' + [['nube', 'Nube (recomendada)'], ['directa', 'Directa (sin servidor)']].map(o => '<button type="button" class="co-btn' + (L.t === o[0] ? ' on' : '') + '" onclick="COOP.transport(\'' + o[0] + '\')">' + o[1] + '</button>').join('') + '</div>'
        + '<div class="flex gap-2 flex-wrap items-center"><button type="button" class="hoi-button-gold px-5 py-2.5 rounded-lg text-sm" onclick="COOP.create()"><i class="fa-solid fa-plus mr-2"></i>Crear sala</button><input id="co-code" maxlength="5" value="' + esc(L.code) + '" placeholder="CÓDIGO" class="lb-input" style="width:150px;text-transform:uppercase;letter-spacing:.2em" oninput="COOP.codeIn(this.value)"><button type="button" class="hoi-button px-5 py-2.5 rounded-lg text-sm" onclick="COOP.join()">Unirse</button></div>'
        + (prev ? '<button type="button" class="co-btn" onclick="COOP.resume()">' + (prev.role === 'host' ? 'Reabrir mi sala ' : 'Volver a la sala ') + esc(prev.code) + '</button>' : '') + '<div class="lb-err">' + esc(C.err) + '</div>';
    }
    const url = location.origin + location.pathname + '#coop=' + C.code + (C.t === 'directa' ? '-d' : ''), n = C.players.filter(p => p.on).length;
    return '<div class="text-center"><div class="lb-label">Sala cooperativa</div><div class="lb-cn" style="font-size:52px;letter-spacing:.35em;color:#f5cf68">' + esc(C.code) + '</div>' + (isHost() ? '<button type="button" class="hoi-button px-3 py-1.5 rounded text-xs" onclick="MP.copy(\'' + esc(url) + '\')"><i class="fa-solid fa-link mr-1"></i>Copiar enlace de invitación</button>' : '') + '</div>'
      + (C.players.length ? '<div class="flex gap-2 flex-wrap justify-center">' + C.players.map(chip).join('') + '</div><div class="lb-label">Carteras</div>' + (C.opts.party && window.PARTY ? PARTY.lobbyHtml() : assignHtml() + optsHtml()) : '<div class="text-center text-sm text-slate-300">Conectando…</div>')
      + '<div class="lb-err text-center">' + esc(C.err) + '</div><div class="flex gap-2 justify-center flex-wrap">'
      + (isHost() ? '<button type="button" ' + (n < 2 ? 'disabled' : '') + ' class="hoi-button-gold px-5 py-2.5 rounded-lg text-sm ' + (n < 2 ? 'opacity-50' : '') + '" onclick="COOP.begin()"><i class="fa-solid fa-play mr-2"></i>' + (n < 2 ? 'Esperando jugadores…' : 'Empezar (' + n + ' jugadores)') + '</button>' : '<span class="text-xs text-slate-400">' + (C.players.length ? 'Esperando a que el anfitrión empiece…' : '') + '</span>')
      + (isHost() && hasSave() ? '<button type="button" class="hoi-button px-4 py-2 rounded text-xs" onclick="COOP.continueSaved()"><i class="fa-solid fa-folder-open mr-1"></i>Continuar mi partida guardada</button>' : '')
      + '<button type="button" class="hoi-button px-4 py-2 rounded text-xs" onclick="COOP.leave()">Salir</button></div>';
  }
  const newCode = () => { const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; const u = new Uint8Array(5); crypto.getRandomValues(u); return Array.from(u, x => a[x % a.length]).join(''); };

  const hasSave = () => { try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; } };
  window.COOP = {
    continueSaved: () => { if (!isHost()) return; depth++; try { loadGame(); } finally { depth--; } if (gameState.step < 4) return; C.started = true; NET().hideLobby(); render(); meta(); soon(200); },
    panel, lobbyHtml,
    ownerInfo: a => C.on && C.players.length ? { name: nameOf(ownerId(a)), color: colorOf(ownerId(a)), mine: ownerId(a) === PID } : null,
    transport: t => { L.t = t; render(); },
    codeIn: v => { L.code = String(v).toUpperCase(); },
    create: () => { if (NET().needUser()) { C.opts = Object.assign({}, C.opts, { party: !!L.party }); connect('host', newCode(), L.t); } },
    partyMode0: v => { L.party = !!v; },
    join: () => { if (!NET().needUser()) return; const c = (L.code || '').trim().toUpperCase(); if (c.length !== 5) { C.err = 'El código tiene 5 caracteres.'; render(); return; } connect('guest', c, L.t); },
    resume: () => { try { const p = JSON.parse(store.get('coop_sess')); connect(p.role, p.code, p.t); } catch (e) { /* sin sesión */ } },
    back: () => { if (C.on) leave(); NET().lobby('home'); },
    leave: () => leave(false),
    begin: () => { if (!isHost() || C.players.filter(p => p.on).length < 2) return; if (C.opts.party && window.PARTY && !PARTY.canStart()) return; C.started = true; meta(); NET().start(); if (C.opts.party && window.PARTY) setTimeout(() => PARTY.boot(), 120); setTimeout(() => { ui(); soon(100); }, 50); },
    assign: (a, pid) => { if (!isHost() || areas().indexOf(a) < 0 || !player(pid)) return; C.assign[a] = pid; meta(); },
    redistribute: () => { if (isHost()) { distribute(); meta(); } },
    opt: k => { if (isHost() && k in C.opts) { C.opts[k] = !C.opts[k]; meta(); } },
    vote: (id, i) => { if (isHost()) cast(PID, id, i); else { const v = C.votes.find(x => x.id === id); if (v) v.votes[PID] = i; send({ k: 'vote', id, i }); ui(); } },
    funds: (id, ok) => { if (isHost()) answerFunds(PID, id, !!ok); else send({ k: 'funds', id, ok: !!ok }); },
    say: () => { const i = document.getElementById('co-msg'); if (!i) return; const t = i.value.trim(); if (!t) return; i.value = ''; if (isHost()) addChat(PID, t); else send({ k: 'chat', t }); },
    leak: id => { if (isHost()) intrigue(PID, 'leak', id); else send({ k: 'intr', kind: 'leak', arg: id }); },
    resign: a => { if (!confirm('¿Dimitir de esta cartera? Pasará a Presidencia.')) return; if (isHost()) intrigue(PID, 'resign', a); else send({ k: 'intr', kind: 'resign', arg: a }); },
    info: () => ({ on: C.on, role: C.role, code: C.code, players: C.players, assign: C.assign, votes: C.votes, reqs: C.reqs, chat: C.chat, feed: C.feed, synced: C.synced, started: C.started, pid: PID, size: TX.size, err: C.err }),
    ownerId, partyMode: () => !!(C.on && C.opts.party), send: o => send(o), meta, soon, feed, voters: () => voters(),
    setAssign: m => { C.assign = m; meta(); },
    setParty: (pid, id) => { const p = player(pid); if (p) { p.party = id; meta(); } },
    chatLog: () => C.chat, feedLog: () => C.feed, say: t => { if (isHost()) addChat(PID, t); else send({ k: 'chat', t }); },
    defers: a => C.on && C.started && !has(PID, a),
    isHost, jointPending, players: () => C.players, me: () => PID, nameOf, has: (pid, a) => has(pid, a), areas
  };

  // ---------- Enganches ----------
  ALL.forEach(wrap);
  const _gt = window.gameTick;
  gameTick = function () { if (isGuest()) return; const r = _gt.apply(this, arguments); if (isHost() && C.votes.length) resolveVotes(); return r; };
  const _rtc = renderTabContent;
  renderTabContent = function () { return gameState.activeTab === 'co' ? panel() : _rtc.apply(this, arguments); };
  const _r = render;
  render = function () { const r = _r.apply(this, arguments); if (C.on) { try { ui(); } catch (e) { console.error(e); } } const b = document.getElementById('tab-btn-co'); if (b) b.style.display = C.on ? '' : 'none'; return r; };
  (function addTab() {
    const b = document.createElement('button'); b.id = 'tab-btn-co'; b.className = 'nav-tab-btn'; b.style.display = 'none'; b.setAttribute('onclick', "switchTab('co')");
    b.innerHTML = '<i class="fa-solid fa-people-group text-sky-400 w-4 text-center"></i><span>Gobierno compartido</span>';
    const m = document.getElementById('tab-btn-main'); if (m) m.parentNode.insertBefore(b, m.nextSibling);
  })();

  // En el invitado, ningún botón que no sea de consulta o una orden controlada puede tocar la partida
  const LOCAL = /^(PARTY\.|BAT\.(dm|dp|dr|dbond|sel|clear|send|sendAuto)\b|switchTab|render|COOP|LEG|MIN\.open|warAsk|warGenOpen|warCancel|showTooltip|MP\.copy|manual|ux|themeToggle|calmaSet|warSel|warView|warPane|xw|handleProvinceClick|nucSel|nucClose|socDialog|ecoOpen|dlgOpen|councilOpen|toggle|close|document|this|event|if|window\.scrollTo|setTimeout)/;
  document.addEventListener('click', e => {
    if (!isGuest() || !C.synced) return;
    const t = e.target.closest && e.target.closest('[onclick]'); if (!t) return;
    const code = t.getAttribute('onclick') || '';
    const calls = (code.match(/[A-Za-z_$][\w$]*(\.[\w$]+)*(?=\s*\()/g) || []);
    const bad = /gameState\.[\w.]+\s*=[^=]/.test(code) || calls.some(c => ALL.indexOf(c.replace(/^window\./, '')) < 0 && !LOCAL.test(c) && !/\.(remove|add|getElementById|querySelector|closest|stopPropagation|preventDefault|contains)$/.test(c));
    if (bad) { e.stopImmediatePropagation(); e.preventDefault(); toast('Esa orden la gestiona el anfitrión.', '#d9a726'); }
  }, true);

  // Reconexión automática tras cambiar al país del anfitrión
  try { const a = JSON.parse(store.get('coop_auto') || 'null'); if (a) { store.set('coop_auto', null); L.code = a.code; L.t = a.t; setTimeout(() => { NET().lobby('coop'); connect('guest', a.code, a.t); }, 50); } } catch (e) { /* nada */ }
})();
