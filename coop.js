/* COOP.JS — Modo cooperativo: dos jugadores gobiernan el MISMO país.
   El anfitrión lleva la partida (reloj, azar, simulación). El invitado ve el estado completo y envía sus decisiones,
   solo de las carteras que le correspondan. Se activa solo cuando los dos eligen el mismo país en el multijugador.
   No modifica el multijugador entre países distintos. */
(function () {
  'use strict';
  const MX = () => window.MPX;
  const S = () => (MX() && MX().S()) || null;
  const co = () => { const m = S(); return m && m.coop && m.role ? m : null; };
  const role = () => (co() ? co().role : null);
  const toast = (h, c) => { try { goalsToast(h, c || '#38bdf8'); } catch (e) { /* sin aviso */ } };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const other = () => { const m = S(); return (m && m.other && (m.other.user || m.other.name)) || 'el otro jugador'; };

  // ---------- Carteras ----------
  const AREAS = {
    presidencia: ['Presidencia', 'Grandes decisiones, elecciones anticipadas, Reforma del Estado, pactos con la oposición'],
    economia: ['Economía y Hacienda', 'Presupuestos, deuda, palancas económicas y empresas'],
    defensa: ['Defensa y Exteriores', 'Rearme, operaciones militares, guerra, Unión Europea'],
    gabinete: ['Ministerios y nombramientos', 'Nombrar, cesar, suprimir o restaurar ministerios'],
    decretos: ['Decretos (BOE) y sociedad', 'Decretos del Consejo de Ministros'],
    comunicacion: ['Portavoz y prensa', 'Entrevistas, ruedas de prensa y campañas']
  };
  const FN = {
    presidencia: ['goalsAct', 'adelantarElecciones', 'govEarly', 'govReformDo', 'negotiateOppositionSupport'],
    economia: ['submitBudget', 'updateBudgetCategory', 'debtIssue', 'debtRepay', 'ecoSet'],
    defensa: ['warBuild', 'warTech', 'warOp', 'warAsk', 'euAct'],
    gabinete: ['updateMinister', 'abolishMinistry', 'restoreMinistry'],
    decretos: ['enactPolicy'],
    comunicacion: ['prAct']
  };
  const SHARED = ['makeDecision', 'resolveNewsOption', 'setGameSpeed'];   // las pueden usar los dos
  const AREA_OF = {}; Object.keys(FN).forEach(a => FN[a].forEach(f => { AREA_OF[f] = a; }));
  const DEF = { presidencia: 'host', economia: 'host', comunicacion: 'host', defensa: 'guest', gabinete: 'guest', decretos: 'guest' };
  const areas = () => { const m = S(); if (!m) return DEF; return m.areas || (m.areas = Object.assign({}, DEF)); };
  const owner = a => areas()[a] || 'host';
  const mine = () => Object.keys(AREAS).filter(a => owner(a) === role());
  const FROM = { guest: false };

  // ---------- Instantánea del estado (anfitrión → invitado) ----------
  const SKIP = new Set(['mp', 'history', 'undoStack']);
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
  const A = { id: 0, last: '', sending: false, t0: 0 };
  const sig = () => { const g = gameState; try { return [g.daysInOffice, g.step, g.gameSpeed, g.treasury, JSON.stringify(g.metrics), JSON.stringify(g.budgetAllocation), g.activeDynamicEvent && g.activeDynamicEvent.id, g.activeNewsPopup && g.activeNewsPopup.title, g.decisionsThisWeek, g.currentDecisionIdx, g.goals && g.goals.capital, g.pgeActive, g.coupActive].join('|'); } catch (e) { return String(Math.random()); } };
  async function sendSnap(force) {
    if (role() !== 'host' || !MX().linked() || gameState.step < 4 || A.sending) return;
    const sg = sig(), now = Date.now();
    if (!force && sg === A.last && now - A.t0 < 6000) return;
    A.sending = true;
    try {
      const str = JSON.stringify(gameState, rep), p = await pack(str), id = ++A.id, n = Math.ceil(p.d.length / 30000);
      for (let i = 0; i < n; i++) MX().tx({ t: 'co', k: 'snap', id, i, n, z: p.z, d: p.d.slice(i * 30000, (i + 1) * 30000) });
      A.last = sg; A.t0 = now;
    } catch (e) { console.error('coop snap', e); } finally { A.sending = false; }
  }
  const RX = { id: 0, parts: {}, n: 0, got: 0, edit: 0 };
  async function onSnap(d) {
    if (role() !== 'guest') return;
    if (d.id !== RX.id) { RX.id = d.id; RX.parts = {}; RX.n = d.n; RX.got = 0; }
    if (!RX.parts[d.i]) { RX.parts[d.i] = d.d; RX.got++; }
    if (RX.got < RX.n) return;
    const txt = []; for (let i = 0; i < RX.n; i++) txt.push(RX.parts[i]); RX.parts = {};
    if (Date.now() - RX.edit < 700) return;   // estás moviendo un control: no se te pisa en ese momento
    try {
      const snap = JSON.parse(await unpack(d.z, txt.join('')), rev), keep = { mp: gameState.mp, activeTab: gameState.activeTab };
      Object.keys(snap).forEach(k => { if (!SKIP.has(k)) gameState[k] = snap[k]; });
      gameState.mp = keep.mp; gameState.activeTab = keep.activeTab || snap.activeTab || 'main';
      const ov = document.getElementById('co-wait'); if (ov) ov.remove();
      try { render(); } catch (e) { console.error(e); }
    } catch (e) { console.error('coop apply', e); }
  }

  // ---------- Acciones ----------
  function block(a) { toast('<i class="fa-solid fa-lock text-amber-400"></i> <b>' + AREAS[a][0] + '</b> es cartera de ' + (owner(a) === 'host' ? 'el anfitrión' : 'el invitado') + (owner(a) !== role() ? ' (' + esc(other()) + ')' : '') + '. Habladlo o cambiad el reparto en Multijugador.', '#d9a726'); }
  const pend = {};
  function wrap(fn) {
    const o = window[fn]; if (typeof o !== 'function') return;
    window[fn] = function () {
      const m = co(); if (!m) return o.apply(this, arguments);
      const a = AREA_OF[fn];
      if (role() === 'host') {
        if (FROM.guest) { if (a && owner(a) !== 'guest') return; const r = o.apply(this, arguments); setTimeout(() => sendSnap(true), 50); return r; }
        if (a && owner(a) !== 'host') return block(a);
        const r = o.apply(this, arguments); setTimeout(() => sendSnap(true), 50); return r;
      }
      // invitado
      if (a && owner(a) !== 'guest') return block(a);
      if (fn === 'setGameSpeed' && !(window.event && window.event.isTrusted)) return;   // solo órdenes de una persona, no del motor
      if (!m.linked) return toast('Sin conexión con el anfitrión.', '#ef4444');
      const args = Array.prototype.slice.call(arguments).filter(x => ['string', 'number', 'boolean'].indexOf(typeof x) >= 0);
      if (fn === 'updateBudgetCategory') {   // deslizadores: se aplica al momento y se envía el último valor
        RX.edit = Date.now(); o.apply(this, arguments); clearTimeout(pend[args[0]]);
        pend[args[0]] = setTimeout(() => MX().tx({ t: 'co', k: 'act', fn, args }), 250); return;
      }
      MX().tx({ t: 'co', k: 'act', fn, args });
    };
  }
  function onAct(d) {
    if (role() !== 'host' || typeof d.fn !== 'string') return;
    if (SHARED.indexOf(d.fn) < 0 && !AREA_OF[d.fn]) return;
    const a = AREA_OF[d.fn]; if (a && owner(a) !== 'guest') return;
    const args = (Array.isArray(d.args) ? d.args : []).filter(x => ['string', 'number', 'boolean'].indexOf(typeof x) >= 0).slice(0, 4);
    FROM.guest = true; try { window[d.fn].apply(null, args); } catch (e) { console.error(e); } finally { FROM.guest = false; }
    sendSnap(true);
  }

  // ---------- Mensajes ----------
  window.COOP = {
    onData(d) {
      if (d.k === 'snap') return onSnap(d);
      if (d.k === 'act') return onAct(d);
      if (d.k === 'areas' && role() === 'guest' && d.a && typeof d.a === 'object') { const m = S(); m.areas = {}; Object.keys(AREAS).forEach(k => { m.areas[k] = d.a[k] === 'guest' ? 'guest' : 'host'; }); render(); return; }
      if (d.k === 'need' && role() === 'host') { sendSnap(true); const m = S(); if (m && m.areas) MX().tx({ t: 'co', k: 'areas', a: m.areas }); }
    },
    start() {
      const m = co(); if (!m) return;
      if (role() === 'host') { areas(); MX().tx({ t: 'co', k: 'areas', a: m.areas }); sendSnap(true); }
      else { MX().tx({ t: 'co', k: 'need' }); }
    },
    set(a, who) { const m = co(); if (!m || role() !== 'host' || !AREAS[a]) return; areas()[a] = who; m.areasSet = true; MX().tx({ t: 'co', k: 'areas', a: m.areas }); render(); },
    swap() { const m = co(); if (!m || role() !== 'host') return; Object.keys(AREAS).forEach(a => { areas()[a] = owner(a) === 'host' ? 'guest' : 'host'; }); m.areasSet = true; MX().tx({ t: 'co', k: 'areas', a: m.areas }); render(); },
    panel() {
      const m = co(), me = role(), host = me === 'host';
      const row = a => { const w = owner(a), mineA = w === me; return '<div class="flex items-center gap-3 p-2 rounded border ' + (mineA ? 'border-emerald-600 bg-emerald-900/20' : 'border-slate-700') + '"><div class="flex-1"><b>' + AREAS[a][0] + '</b><div class="text-[11px] text-slate-400">' + AREAS[a][1] + '</div></div>'
        + (host ? '<button class="hoi-button px-2 py-1 rounded text-[11px]" onclick="COOP.set(\'' + a + '\',\'' + (w === 'host' ? 'guest' : 'host') + '\')">' + (w === 'host' ? 'La llevo yo → pasar' : esc(other()) + ' → quedármela') + '</button>' : '<span class="text-[11px] ' + (mineA ? 'text-emerald-400' : 'text-slate-400') + '">' + (mineA ? 'TUYA' : 'de ' + esc(other())) + '</span>') + '</div>'; };
      return '<div class="hoi-box p-5 rounded-xl space-y-4 font-hoi-tech"><h3 class="font-hoi-header text-2xl text-amber-400"><i class="fa-solid fa-people-group mr-2"></i>GOBIERNO COMPARTIDO</h3>'
        + '<p class="text-xs text-slate-300 font-sans">Gobernáis <b>' + esc((window.MC && MC.t && MC.t.nation) || 'el país') + '</b> a medias con <b>' + esc(other()) + '</b>' + (m.linked ? '' : ' <b class="text-red-400">(sin conexión)</b>') + '. ' + (host ? 'Tú llevas la partida (el tiempo corre aquí) y repartes las carteras.' : 'El anfitrión lleva la partida; tú decides en tus carteras y ves todo lo demás.') + ' Las decisiones semanales, los eventos y la velocidad del tiempo los puede usar cualquiera de los dos.</p>'
        + '<div class="space-y-2">' + Object.keys(AREAS).map(row).join('') + '</div>'
        + (host ? '<div class="flex gap-2"><button class="hoi-button px-3 py-1 rounded text-xs" onclick="COOP.swap()">Intercambiar todas</button></div>' : '')
        + '<p class="text-[11px] text-slate-500 font-sans">Los ministerios se reparten por carteras. Quien tiene «Ministerios y nombramientos» puede suprimir o restaurar ministerios. Si cae la conexión, el anfitrión sigue jugando y el invitado vuelve a ver el estado al reconectar.</p></div>';
    }
  };

  // ---------- Enganches ----------
  Object.keys(AREA_OF).concat(SHARED).forEach(wrap);
  const _gt = window.gameTick;
  if (typeof _gt === 'function') gameTick = function () { if (role() === 'guest') return; return _gt.apply(this, arguments); };
  setInterval(() => {
    const m = co(); if (!m) { const b = document.getElementById('co-badge'); if (b) b.remove(); const w = document.getElementById('co-wait'); if (w) w.remove(); return; }
    try {
      if (role() === 'host') {
        sendSnap(false);
        if (m.linked && gameState.step === 4 && !m.areasSet && !m.askedAreas) { m.askedAreas = true; toast('<b>Modo cooperativo</b><br><span class="text-xs">Repartid las carteras en la pestaña «Multijugador».</span>', '#10b981'); try { gameState.activeTab = 'mp'; render(); } catch (e) { /* sin render */ } }
      } else if (gameState.step >= 2 && gameState.step < 4 && !document.getElementById('co-wait')) {
        const o = document.createElement('div'); o.id = 'co-wait'; o.style.cssText = 'position:fixed;inset:0;z-index:9990;background:#1f2d3d;color:#e8eef5;display:flex;align-items:center;justify-content:center;text-align:center;font-family:system-ui,sans-serif;padding:24px';
        o.innerHTML = '<div><div style="font-size:26px;color:#fbbf24;font-weight:700;margin-bottom:8px">MODO COOPERATIVO</div><div style="font-size:15px;color:#cbd5e1">Esperando a que ' + esc(other()) + ' termine de configurar la partida…<br>Cuando empiece verás la misma partida y podrás decidir en tus carteras.</div></div>';
        document.body.appendChild(o);
      }
      let b = document.getElementById('co-badge');
      if (!b) { b = document.createElement('div'); b.id = 'co-badge'; b.style.cssText = 'position:fixed;right:10px;bottom:56px;z-index:9000;padding:5px 12px;border-radius:999px;font:600 11px system-ui,sans-serif;cursor:pointer;color:#fff;max-width:340px'; b.onclick = () => { try { switchTab('mp'); } catch (e) { /* sin pestaña */ } }; document.body.appendChild(b); }
      b.style.background = m.linked ? '#047857' : '#b91c1c';
      b.textContent = m.linked ? 'COOP · tus carteras: ' + (mine().map(a => AREAS[a][0]).join(', ') || 'ninguna') : '⚠ COOP · sin conexión con ' + other();
    } catch (e) { console.error(e); }
  }, 1000);
})();
