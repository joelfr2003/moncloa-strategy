/* COOPERATIVO POR PARTIDOS — cada jugador lleva un partido del mismo país.
   Pactan el gobierno (investidura real, puede fracasar), se reparten ministerios, gobiernan juntos,
   hacen campaña según lo que decidieron y, si quedan fuera, juegan una pantalla de oposición completa.
   El anfitrión manda; el estado vive en gameState.pc y viaja en las instantáneas del cooperativo. */
(function () {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const CO = () => window.COOP;
  const PC = () => (typeof gameState !== 'undefined' && gameState.pc) || null;
  const on = () => !!(CO() && CO().partyMode && CO().partyMode());
  const isHost = () => CO().isHost();
  const me = () => CO().me();
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const day = () => gameState.daysInOffice || 0;
  const K = () => clamp(((window.MC || {}).budget || 200000) / 200000, 0.2, 2.5);
  const parties = () => gameState.parties || [];
  const pBy = id => parties().find(p => p.id === id);
  const pName = id => (pBy(id) || { name: id }).name;
  const pCol = id => (pBy(id) || {}).color || '#94a3b8';
  const seats = id => (pBy(id) || {}).seats || 0;
  const MAJ = () => (typeof SEATS_MAJ !== 'undefined' ? SEATS_MAJ : 176);
  const plist = () => ((typeof SCENARIOS !== 'undefined' && SCENARIOS.ACTUAL && SCENARIOS.ACTUAL.parties) || parties());
  const partyOfPid = pid => { const pc = PC(); return pc && pc.pmap ? pc.pmap[pid] : null; };
  const pidOfParty = id => { const pc = PC(); if (!pc) return null; return Object.keys(pc.pmap || {}).find(k => pc.pmap[k] === id) || null; };
  const humanParties = () => Object.keys((PC() || {}).pmap || {}).map(k => PC().pmap[k]);
  const pl = pid => CO().players().find(p => p.id === pid);
  const isOn = pid => { const p = pl(pid); return !!(p && p.on); };
  const nm = pid => (pl(pid) || {}).name || '?';
  const isGov = pid => { const pc = PC(); return !!(pc && pc.gov && pc.gov.indexOf(pid) >= 0); };
  const metrics = () => gameState.metrics || (gameState.metrics = {});
  const bump = (k, d) => { const m = metrics(); if (typeof m[k] === 'number') m[k] = clamp(m[k] + d, 0, 100); };
  const toastS = (h, c) => { try { toast(h, c || '#d9a726'); } catch (e) { /* sin aviso */ } };
  const areas = () => CO().areas();
  const areaName = a => a === 'presidencia' ? 'Presidencia' : (window.MIN ? MIN.name(a) : a);

  // ============================================================ LOBBY
  function lobbyHtml() {
    return '<p class="text-xs text-slate-300 font-sans text-center">Cuando el anfitrión empiece, <b>repartirá los escaños</b> del Congreso (como en el modo normal) y después <b>cada jugador elegirá su partido</b> entre los que haya en ese parlamento.</p>'
      + '<p class="text-[11px] text-slate-400 font-sans text-center">Luego el partido más fuerte propone gobierno; si no hay acuerdo en la investidura, no hay gobierno. Quien se queda fuera pasa a la oposición.</p>';
  }
  const canStart = () => CO().players().filter(p => p.on).length >= 2;
  const waiting = { v: false };

  // ============================================================ ESTADO
  function newNeg(proposer, n, censure) {
    return { n: n || 1, proposer, draft: autoSplit({ coal: [proposer], pres: proposer, split: {} }), prop: null, log: [], censure: !!censure };
  }
  function autoSplit(d) {
    const cnt = {}; d.coal.forEach(id => { cnt[id] = 0; }); d.split = {};
    d.split.presidencia = d.pres; cnt[d.pres] = 1;
    areas().filter(a => a !== 'presidencia').forEach(a => {
      let best = null, bv = -1; d.coal.forEach(id => { const v = (seats(id) || 1) / (cnt[id] + 1); if (v > bv) { bv = v; best = id; } });
      d.split[a] = best; cnt[best]++;
    });
    return d;
  }
  function initPc() {
    gameState.pc = { on: true, phase: 'pick', legis: 1, started: false, pmap: {}, gov: [], pres: null, rec: {}, res: {}, swing: {}, cd: {}, hist: [], neg: null, camp: null, result: null, censureAt: -999 };
    if (typeof setGameSpeed === 'function') setGameSpeed(0);
    CO().feed('Los escaños están repartidos: cada jugador elige su partido.'); CO().meta(); CO().soon(100);
  }
  function startNeg() {
    const pc = PC();
    Object.keys(pc.pmap).forEach(pid => { pc.res[pid] = { cap: 40, fin: 200 + seats(pc.pmap[pid]) * 2 }; });
    const top = humanParties().sort((a, b) => seats(b) - seats(a))[0];
    pc.neg = newNeg(top, 1); pc.phase = 'neg';
    CO().feed('Empieza la negociación: ' + pName(top) + ' propone gobierno.'); CO().meta(); CO().soon(100);
  }
  function tickPick() {
    const pc = PC(); if (!pc || pc.phase !== 'pick') return;
    const on = CO().players().filter(p => p.on);
    if (on.length >= 2 && on.every(p => pc.pmap[p.id])) startNeg();
  }
  function bootGov() {
    const top = parties().slice().sort((a, b) => (b.seats || 0) - (a.seats || 0))[0];
    gameState.leaderPartyId = top.id; gameState.coalitionIds = [top.id]; gameState.step = 3;
    startGovernance(); initPc();
  }
  function boot() { if (isHost()) waiting.v = true; }
  function snap() { const m = metrics(); return { a: m.apr || 0, e: m.est || 0, c: m.eco || 0 }; }
  function credit(pid, B0, name, ok) {
    const pc = PC(); if (!pc || pc.phase !== 'gov' || !ok || !isGov(pid)) return;
    const m = metrics(), d = 0.5 * ((m.apr || 0) - B0.a) + 0.3 * ((m.est || 0) - B0.e) + 0.2 * ((m.eco || 0) - B0.c);
    const id = partyOfPid(pid); if (!id) return;
    const r = pc.rec[id] || (pc.rec[id] = { score: 0, n: 0, opp: 0 });
    r.score += d; r.n++;
  }
  const rec = id => (PC().rec[id] || { score: 0, n: 0, opp: 0 });

  // ============================================================ NEGOCIACIÓN (anfitrión)
  const hostile = (p, leader) => !!(leader && p && ((p.redLines || []).indexOf(leader.id) >= 0 || (leader.redLines || []).indexOf(p.id) >= 0 || Math.abs(p.spectrumOrder - leader.spectrumOrder) >= 3));
  function validate(d) {
    if (d.coal.indexOf(d.pres) < 0 || !pidOfParty(d.pres)) return 'El presidente debe ser un partido de jugador dentro de la coalición.';
    for (let i = 0; i < d.coal.length; i++) for (let j = i + 1; j < d.coal.length; j++) {
      const a = pBy(d.coal[i]), b = pBy(d.coal[j]);
      if ((a.redLines || []).indexOf(b.id) >= 0) return a.name + ' rechaza gobernar con ' + b.name + '.';
      if ((b.redLines || []).indexOf(a.id) >= 0) return b.name + ' rechaza gobernar con ' + a.name + '.';
    }
    const lead = pBy(d.pres), ai = {};
    for (const id of d.coal) {
      if (pidOfParty(id)) continue;
      const p = pBy(id), got = areas().filter(a => a !== 'presidencia' && d.split[a] === id).length;
      if (Math.abs(p.spectrumOrder - lead.spectrumOrder) >= 3) return p.name + ' no ve encaje ideológico con ' + lead.name + '.';
      if ((p.seats || 0) >= 6 && !got) return p.name + ' exige al menos una cartera para apoyar el pacto.';
      ai[id] = true;
    }
    return null;
  }
  function propose(pid, msg) {
    const pc = PC(), n = pc.neg; if (!n || n.prop || partyOfPid(pid) !== n.proposer) return;
    const d = JSON.parse(JSON.stringify(n.draft));
    areas().forEach(a => { if (d.coal.indexOf(d.split[a]) < 0) d.split[a] = d.pres; });
    const err = validate(d); if (err) { n.msg = err; return; }
    n.msg = '';
    const acc = {}, opp = {};
    humanParties().forEach(id => {
      const p = pidOfParty(id);
      if (id === n.proposer) return;
      if (d.coal.indexOf(id) >= 0) acc[p] = isOn(p) ? null : true; else opp[p] = isOn(p) ? null : 'abs';
    });
    n.prop = { coal: d.coal, pres: d.pres, split: d.split, acc, opp, t: Date.now() };
    CO().feed(pName(n.proposer) + ' presenta su propuesta de gobierno (' + d.coal.map(pName).join(' + ') + ').');
  }
  function tickNeg() {
    const pc = PC(); if (!pc || pc.phase !== 'neg' || !pc.neg || !pc.neg.prop) return;
    const n = pc.neg, pr = n.prop, late = Date.now() - pr.t > 90000;
    Object.keys(pr.acc).forEach(k => { if (pr.acc[k] === null && (!isOn(k) || late)) pr.acc[k] = isOn(k) ? false : true; });
    Object.keys(pr.opp).forEach(k => { if (pr.opp[k] === null && (!isOn(k) || late)) pr.opp[k] = isOn(k) ? 'no' : 'abs'; });
    const who = Object.keys(pr.acc).find(k => pr.acc[k] === false);
    if (who) return failed(nm(who) + ' rechaza el pacto: no hay propuesta de gobierno.', false);
    if (Object.keys(pr.acc).some(k => pr.acc[k] === null) || Object.keys(pr.opp).some(k => pr.opp[k] === null)) return;
    const lead = pBy(pr.pres); let yes = 0, no = 0, abst = 0;
    parties().forEach(p => {
      if (pr.coal.indexOf(p.id) >= 0) { yes += p.seats; return; }
      const pid = pidOfParty(p.id);
      if (pid) { if (pr.opp[pid] === 'no') no += p.seats; else abst += p.seats; }
      else if (hostile(p, lead)) no += p.seats; else abst += p.seats;
    });
    const ok = yes >= MAJ() || yes > no;
    n.log.unshift('Investidura: ' + yes + ' sí · ' + no + ' no · ' + abst + ' abst. → ' + (ok ? (yes >= MAJ() ? 'mayoría absoluta' : 'segunda votación, mayoría simple') : 'FRACASA'));
    if (ok) formGov(); else failed('Investidura fallida (' + yes + ' sí contra ' + no + ' no).', true);
  }
  function failed(msg, counts) {
    const pc = PC(), n = pc.neg; n.log.unshift(msg); CO().feed(msg);
    n.n++; n.prop = null;
    const order = humanParties().sort((a, b) => seats(b) - seats(a)), i = order.indexOf(n.proposer);
    if (n.n > 3 * order.length) return deadlock();
    n.proposer = order[(i + 1) % order.length]; n.draft = newNeg(n.proposer).draft; n.msg = 'Turno de ' + pName(n.proposer) + ' para proponer.';
  }
  function deadlock() {
    const pc = PC(); CO().feed('BLOQUEO: nadie logra formar gobierno. Se repiten las elecciones.');
    bump('apr', -3); bump('est', -3);
    pc.swing = {}; calculateDHondtResults(); finishLeg('Repetición electoral por bloqueo');
  }
  function formGov() {
    const pc = PC(), n = pc.neg, d = n.prop, first = !pc.started, censure = n.censure;
    gameState.leaderPartyId = d.pres; gameState.coalitionIds = d.coal.slice();
    if (!first && !censure) { gameState.isContinuingLegislature = true; startGovernance(); }
    else {
      gameState.partnerLoyalty = {}; d.coal.forEach(id => { if (id !== d.pres) gameState.partnerLoyalty[id] = 80; });
      const tot = d.coal.reduce((s, id) => s + seats(id), 0); gameState.isMinorityGov = tot < MAJ(); gameState.oppositionTolerance = gameState.isMinorityGov ? 60 : 100;
      if (first) gameState.daysInOffice = 1;
    }
    gameState.ministers = gameState.ministers || {};
    areas().forEach(a => { if (a !== 'presidencia') gameState.ministers[a] = d.split[a] || d.pres; });
    const presPid = pidOfParty(d.pres), map = {};
    areas().forEach(a => { map[a] = pidOfParty(d.split[a]) || presPid; });
    map.presidencia = presPid;
    pc.gov = humanParties().filter(id => d.coal.indexOf(id) >= 0).map(pidOfParty); pc.pres = presPid; pc.started = true;
    pc.coal = d.coal.slice(); pc.phase = 'gov'; pc.neg = null; pc.camp = null; pc.result = null;
    if (!censure) pc.rec = {};
    CO().setAssign(map);
    const opp = Object.keys(pc.pmap).filter(k => pc.gov.indexOf(k) < 0).map(k => nm(k));
    CO().feed('GOBIERNO FORMADO: preside ' + pName(d.pres) + ' con ' + d.coal.map(pName).join(' + ') + (opp.length ? ' · Oposición: ' + opp.join(', ') : '') + '.');
    toastS('<i class="fa-solid fa-landmark text-emerald-400"></i> <b>Gobierno formado</b><br><span class="text-xs">Preside ' + esc(pName(d.pres)) + '. Pulsad ▶ cuando estéis listos.</span>', '#10b981');
    CO().meta(); CO().soon(100);
  }

  // ============================================================ ELECCIONES Y CAMPAÑA
  const CA = [
    { id: 'gest', who: 'gov', t: 'Defender mi gestión', d: 'Rinde según el balance de tus decisiones en el Gobierno (si fueron buenas, mucho; si no, poco).' },
    { id: 'socio', who: 'gov', t: 'Culpar a mis socios', d: 'Ganas algo de voto a costa de un socio de coalición (y de la relación).' },
    { id: 'contra', who: 'opp', t: 'Campaña contra el Gobierno', d: 'Rinde más cuanto peor haya ido el país.' },
    { id: 'estrella', who: 'all', t: 'Propuesta estrella', d: 'Un compromiso de gran impacto. Si luego gobiernas, cuesta dinero al Estado.' },
    { id: 'mitin', who: 'all', t: 'Mitin masivo (100 M€ del partido)', d: 'Movilización segura. Necesita fondos propios.' },
    { id: 'moderar', who: 'all', t: 'Giro al centro', d: 'Poco voto propio, pero resta menos a los demás y baja el riesgo de bloqueo.' }
  ];
  function startElection(title) {
    const pc = PC(); if (!pc || !pc.on || pc.phase !== 'gov') return;
    pc.phase = 'camp'; pc.camp = { title: String(title || 'Elecciones generales'), acts: {}, ready: {}, t: Date.now() };
    if (typeof setGameSpeed === 'function') setGameSpeed(0);
    CO().feed('ELECCIONES: ' + pc.camp.title + '. Cada partido prepara su campaña.'); CO().meta(); CO().soon(100);
  }
  function resolveCamp() {
    const pc = PC(), c = pc.camp, sw = {}, perf = typeof perfRel === 'function' ? perfRel() : 0;
    parties().forEach(p => { sw[p.id] = 0; });
    const govIds = gameState.coalitionIds || [];
    Object.keys(c.acts).forEach(pid => {
      const id = partyOfPid(pid); if (!id) return;
      const inGov = govIds.indexOf(id) >= 0;
      (c.acts[pid] || []).forEach(a => {
        if (a === 'gest' && inGov) sw[id] += 0.6 + clamp(rec(id).score * 0.15, -1.2, 1.5);
        else if (a === 'socio' && inGov) { sw[id] += 0.9; const o = govIds.filter(x => x !== id); if (o.length) sw[o[0]] -= 0.7; }
        else if (a === 'contra' && !inGov) sw[id] += 0.5 + clamp(-perf * 4, -0.5, 1.5);
        else if (a === 'estrella') { sw[id] += 0.9; pc.promises = (pc.promises || 0) + 1; }
        else if (a === 'mitin') { const r = pc.res[pid]; if (r && r.fin >= 100) { r.fin -= 100; sw[id] += 0.7; } }
        else if (a === 'moderar') { sw[id] += 0.3; }
      });
    });
    humanParties().forEach(id => { const r = rec(id); sw[id] += clamp(r.score * 0.25, -4, 4) + clamp(r.opp || 0, -3, 3); });
    pc.swing = sw; calculateDHondtResults(); pc.swing = {};
    finishLeg(c.title);
  }
  function finishLeg(title) {
    const pc = PC();
    pc.result = { title: String(title), rows: parties().slice().sort((a, b) => b.seats - a.seats).map(p => ({ id: p.id, n: p.name, s: p.seats, d: p.seatsDiff || 0 })) };
    pc.hist.push({ y: pc.legis, t: String(title), top: pc.result.rows[0].id });
    pc.legis++; pc.phase = 'res'; pc.camp = null;
    if (gameState.currentDate) gameState.currentDate.setMonth(gameState.currentDate.getMonth() + 3);
    gameState.daysInOffice = 1; gameState.daysInCoup = 0; gameState.coupActive = false; gameState.snapElection = false;
    gameState.usedCampaignIds = []; gameState.currentCampaignQuestion = null;
    if (typeof resetLegislatureMetrics === 'function') resetLegislatureMetrics();
    pc.gov = []; pc.cd = {}; pc.rec = {};
    Object.keys(pc.pmap).forEach(pid => { const r = pc.res[pid] || (pc.res[pid] = { cap: 40, fin: 200 }); r.cap = Math.max(r.cap, 40); r.fin += 100 + seats(pc.pmap[pid]) * 2; });
    CO().feed('Resultados: ' + pc.result.rows.slice(0, 3).map(r => r.n + ' ' + r.s).join(' · ') + '.'); CO().meta(); CO().soon(100);
  }
  function openNeg() {
    const pc = PC(); if (!pc || pc.phase !== 'res') return;
    const top = humanParties().sort((a, b) => seats(b) - seats(a))[0];
    pc.neg = newNeg(top, 1); pc.phase = 'neg'; pc.result = null;
    if (pc.promises) { try { addTransaction('Promesas electorales cumplidas', -Math.round(pc.promises * 250 * K())); } catch (e) { /* sin tesorería */ } pc.promises = 0; }
    CO().feed('Negociación de gobierno: propone ' + pName(top) + '.'); CO().meta(); CO().soon(100);
  }

  // ============================================================ OPOSICIÓN
  const OPP = [
    { id: 'pregunta', ic: 'fa-microphone-lines', t: 'Comparecencia y control', cap: 6, fin: 0, cd: 10, d: 'Pides cuentas al Gobierno en el pleno. Aprobación −0,5. Pequeño rédito.' },
    { id: 'repro', ic: 'fa-gavel', t: 'Reprobar a un ministro', cap: 12, fin: 0, cd: 20, tg: true, d: 'El partido del ministro pierde crédito electoral y el Gobierno aprobación −1.' },
    { id: 'filtr', ic: 'fa-user-secret', t: 'Filtración a la prensa', cap: 10, fin: 30, cd: 25, d: '65 %: escándalo (Aprobación −3, Estabilidad −2). Si sale mal, pierdes credibilidad.' },
    { id: 'calle', ic: 'fa-people-roof', t: 'Convocar manifestación', cap: 8, fin: 80, cd: 30, d: 'Estabilidad −3 y Aprobación −2 (menos si el Gobierno es muy popular).' },
    { id: 'ley', ic: 'fa-file-signature', t: 'Proposición de ley propia', cap: 20, fin: 0, cd: 60, d: 'Si el Gobierno la deja pasar (más probable si está en minoría), apuntas un tanto. Si no, mártir.' },
    { id: 'apoyo', ic: 'fa-handshake', t: 'Apoyar los presupuestos', cap: 0, fin: 0, cd: 40, d: 'Das estabilidad al Gobierno (Est. +3, Aprob. +1) y recibes capital +10 y fondos +60. Te acusan de colaborar.' },
    { id: 'censura', ic: 'fa-bolt', t: 'Moción de censura', cap: 40, fin: 0, cd: 120, d: 'Si suman escaños no vetados por ti, tumbas al Gobierno y proponéis uno nuevo. Si falla, pierdes voto.' }
  ];
  function oppAct(pid, id, arg) {
    const pc = PC(); if (!pc || pc.phase !== 'gov' || isGov(pid)) return;
    const A = OPP.find(x => x.id === id), r = pc.res[pid]; if (!A || !r) return;
    const key = pid + ':' + id; if ((pc.cd[key] || -999) + A.cd > day()) return toastS('Esa acción aún está en enfriamiento.');
    if (r.cap < A.cap) return toastS('Capital político insuficiente.'); if (r.fin < A.fin) return toastS('Fondos del partido insuficientes.');
    const party = partyOfPid(pid), rc = pc.rec[party] || (pc.rec[party] = { score: 0, n: 0, opp: 0 });
    const lead = gameState.leaderPartyId, lr = pc.rec[lead] || (pc.rec[lead] = { score: 0, n: 0, opp: 0 });
    let msg = '';
    if (id === 'censura') {
      const pool = parties().filter(p => !(gameState.coalitionIds || []).includes(p.id) && !hostile(p, pBy(party))).reduce((s, p) => s + p.seats, 0);
      r.cap -= A.cap; pc.cd[key] = day();
      if (pool >= MAJ()) {
        pc.phase = 'neg'; pc.neg = newNeg(party, 1, true); pc.neg.msg = 'Moción de censura de ' + pName(party) + ': el Gobierno cae. Hay que formar uno nuevo.';
        gameState.leaderPartyId = party; if (typeof setGameSpeed === 'function') setGameSpeed(0);
        CO().feed('MOCIÓN DE CENSURA triunfante de ' + pName(party) + '.'); toastS('<b>¡Moción de censura triunfante!</b>', '#10b981');
        CO().meta(); CO().soon(100); return;
      }
      rc.opp -= 0.8; msg = 'Moción fallida: sumáis ' + pool + ' de ' + MAJ() + '. Pierdes crédito.';
    } else {
      r.cap -= A.cap; r.fin -= A.fin; pc.cd[key] = day();
      if (id === 'pregunta') { bump('apr', -0.5); rc.opp += 0.15; msg = 'Comparecencia ejecutada.'; }
      else if (id === 'repro') {
        const a = areas().indexOf(arg) >= 0 ? arg : areas()[1], own = (gameState.ministers || {})[a] || gameState.leaderPartyId;
        const o = pc.rec[own] || (pc.rec[own] = { score: 0, n: 0, opp: 0 }); o.score -= 1.5; bump('apr', -1); rc.opp += 0.3; msg = 'Reprobado el ministro de ' + areaName(a) + ' (' + pName(own) + ').';
      }
      else if (id === 'filtr') {
        if (Math.random() < 0.65) { bump('apr', -3); bump('est', -2); lr.score -= 1; rc.opp += 0.4; gameState.latestNews = 'Filtración de ' + pName(party) + ' sacude al Gobierno.'; msg = 'Filtración con éxito: escándalo.'; }
        else { rc.opp -= 0.5; msg = 'La filtración se vuelve en tu contra.'; }
      }
      else if (id === 'calle') { const f = (metrics().apr || 50) > 65 ? 0.5 : 1; bump('est', -3 * f); bump('apr', -2 * f); rc.opp += 0.3; msg = 'Manifestación multitudinaria.'; }
      else if (id === 'ley') {
        const p = gameState.isMinorityGov ? 0.65 : 0.35;
        if (Math.random() < p) { rc.opp += 1.0; bump('apr', 1); msg = 'El Gobierno deja pasar tu proposición de ley: tanto para ti.'; } else { rc.opp += 0.4; msg = 'La mayoría rechaza tu ley; te presentas como víctima.'; }
      }
      else if (id === 'apoyo') { bump('est', 3); bump('apr', 1); r.cap = Math.min(100, r.cap + 10); r.fin += 60; rc.opp -= 0.3; lr.score += 0.5; msg = 'Apoyas los presupuestos a cambio de concesiones.'; }
    }
    CO().feed(nm(pid) + ' (oposición): ' + msg); toastS(esc(msg)); CO().meta(); CO().soon(100);
  }


  // ============================================================ VIDA INTERNA DEL PARTIDO
  const PE = [
    { id: 'congreso', t: 'Congreso del partido', d: 'Se acerca el congreso y la militancia pide una dirección clara.', o: [
      ['Blindar al líder (dirección cerrada)', { cap: 10, fin: 0, s: 0.2, ap: -0.5 }], ['Abrir primarias a la militancia', { cap: -5, fin: -50, s: 0.5 }], ['Pactar con los críticos', { cap: -5, fin: 0, s: 0.2 }]] },
    { id: 'dinero', t: 'Sospechas de financiación irregular', d: 'La prensa investiga las cuentas de una agrupación local.', o: [
      ['Investigar y expulsar a los responsables', { cap: 5, fin: 0, s: -0.4 }], ['Negarlo todo y resistir', { cap: 0, fin: 0, s: 0, risk: [0.5, -1.6, -2] }], ['Pagar un bufete y callar', { cap: 0, fin: -90, s: 0.1 }]] },
    { id: 'escision', t: 'Los críticos amenazan con irse', d: 'Un sector del partido exige más peso o se marcha con su marca.', o: [
      ['Ceder cargos y listas', { cap: -8, fin: -60, s: 0.3 }], ['Plantar cara', { cap: 8, fin: 0, s: 0, risk: [0.4, -1.2, 0] }], ['Dejarles marchar', { cap: 0, fin: 0, s: -0.6 }]] },
    { id: 'militancia', t: 'Crisis de militancia y bases', d: 'Bajan los afiliados y las agrupaciones locales están desmovilizadas.', o: [
      ['Plan de captación y formación', { cap: -4, fin: -80, s: 0.4 }], ['Campaña digital barata', { cap: 0, fin: -20, s: 0.15 }], ['Ignorarlo hasta las elecciones', { cap: 0, fin: 0, s: -0.3 }]] },
    { id: 'alianza', t: 'Oferta de un partido hermano', d: 'Un partido afín propone una plataforma común y un programa compartido.', o: [
      ['Aceptar la plataforma común', { cap: 6, fin: 40, s: 0.3 }], ['Mantener la marca propia', { cap: 0, fin: 0, s: 0.1 }], ['Pedir contrapartidas duras', { cap: -5, fin: 0, s: 0.2, risk: [0.5, -0.5, 0] }]] }
  ];
  const MARCA = { id: 'marca', t: 'Cambio de marca', d: '', o: [
    ['Lanzar la nueva marca con gran campaña', { cap: -3, fin: -100, s: 0.3 }], ['Cambio cosmético, sin gastar', { cap: 0, fin: 0, s: -0.3 }], ['Resistir y mantener los símbolos históricos', { cap: -5, fin: 0, s: 0 }]] };
  function peMake(pid, base, extra) {
    const pc = PC(); pc.pe = pc.pe || {}; if (pc.pe[pid]) return;
    pc.pe[pid] = { id: base.id, t: base.t, d: extra || base.d, o: base.o.map(x => x[0]), due: (pc.clk || 0) + 45 };
    const id = partyOfPid(pid); CO().feed(nm(pid) + ': asunto interno en ' + pName(id) + ' («' + base.t + '»).');
    if (pid === me()) toastS('<i class="fa-solid fa-people-group text-sky-400"></i> <b>Asunto interno de tu partido:</b> ' + esc(base.t) + '. Míralo en tu pantalla.', '#38bdf8');
  }
  function peApply(pid, i, forced) {
    const pc = PC(), e = pc.pe && pc.pe[pid]; if (!e) return;
    const base = e.id === 'marca' ? MARCA : PE.find(x => x.id === e.id); if (!base) { delete pc.pe[pid]; return; }
    const id = partyOfPid(pid), r = pc.res[pid] || (pc.res[pid] = { cap: 40, fin: 200 }), rc = pc.rec[id] || (pc.rec[id] = { score: 0, n: 0, opp: 0 });
    const x = (base.o[i] || base.o[base.o.length - 1])[1];
    if (r.fin + (x.fin || 0) < 0) { if (pid === me()) toastS('Tu partido no tiene fondos para esa opción.'); return; }
    r.cap = clamp(r.cap + (x.cap || 0), 0, 100); r.fin = Math.max(0, r.fin + (x.fin || 0)); rc.opp += x.s || 0;
    if (x.ap) bump('apr', x.ap);
    if (x.risk && Math.random() < x.risk[0]) { rc.opp += x.risk[1]; if (x.risk[2]) bump('apr', x.risk[2] / 2); CO().feed('Mala suerte en ' + pName(id) + ': el asunto interno se complica.'); }
    CO().feed(nm(pid) + ' resuelve en ' + pName(id) + ': «' + base.t + '» → ' + (base.o[i] || [''])[0] + '.');
    delete pc.pe[pid];
  }
  function peTick() {
    const pc = PC(); if (!pc || !pc.on || pc.phase !== 'gov') return;
    pc.clk = (pc.clk || 0) + 1; pc.pe = pc.pe || {}; pc.pn = pc.pn || {}; pc.names = pc.names || {};
    Object.keys(pc.pmap).forEach(pid => {
      const id = pc.pmap[pid], p = pBy(id); if (!p) return;
      const e = pc.pe[pid];
      if (e && pc.clk > e.due) { rec(id); (pc.rec[id] || (pc.rec[id] = { score: 0, n: 0, opp: 0 })).opp -= 0.5; CO().feed('Sin respuesta en ' + pName(id) + ': «' + e.t + '» se pudre (−0,5 en las urnas).'); delete pc.pe[pid]; }
      if (pc.names[id] && pc.names[id] !== p.name) { const old = pc.names[id]; pc.names[id] = p.name; peMake(pid, MARCA, old + ' pasa a llamarse ' + p.name + '. Hay que decidir cómo se presenta el cambio a votantes y militancia.'); }
      else if (!pc.names[id]) pc.names[id] = p.name;
      if (!(id in pc.pn)) pc.pn[id] = pc.clk + 80 + Math.floor(Math.random() * 60);
      if (!pc.pe[pid] && pc.clk >= pc.pn[id]) { peMake(pid, PE[Math.floor(Math.random() * PE.length)]); pc.pn[id] = pc.clk + 130 + Math.floor(Math.random() * 90); }
    });
  }
  function peHtml(pid) {
    const pc = PC(), e = pc.pe && pc.pe[pid]; if (!e) return '';
    const r = pc.res[pid] || { fin: 0 }, left = Math.max(0, e.due - (pc.clk || 0));
    return hold('ASUNTO INTERNO DEL PARTIDO · ' + e.t.toUpperCase() + ' (' + left + ' d)', '<div class="text-sm font-sans text-slate-200">' + esc(e.d) + '</div><div class="grid gap-2" style="grid-template-columns:repeat(auto-fill,minmax(230px,1fr))">' + e.o.map((o, i) => '<button type="button" class="co-btn" style="text-align:left" onclick="PARTY.act(\'pe\',' + i + ')">' + esc(o) + '</button>').join('') + '</div><div class="text-[11px] text-slate-400">Capital político: ' + Math.round(r.cap) + ' · Fondos del partido: ' + Math.round(r.fin) + ' M€. Lo que decidas pesa en tu resultado electoral.</div>');
  }

  // ============================================================ MENSAJES (anfitrión)
  function onMsg(from, m) {
    if (!isHost()) return;
    const pc = PC(); if (!pc || !pc.on) return;
    const a = m.a, n = pc.neg, mine = partyOfPid(from);
    if (pc.phase === 'pick') { if (a === 'take') { const id = String(m.id); if (pBy(id) && pBy(id).seats > 0 && !humanParties().some(x => x === id && partyOfPid(from) !== id)) pc.pmap[from] = id; } else if (a === 'untake') delete pc.pmap[from]; tickPick(); CO().meta(); CO().soon(120); return; }
    if (pc.phase === 'neg' && n) {
      const prop = mine === n.proposer && !n.prop, d = n.draft;
      if (a === 'tog' && prop) { const id = String(m.id); if (!pBy(id) || id === n.proposer) return; const i = d.coal.indexOf(id); if (i >= 0) { d.coal.splice(i, 1); if (d.pres === id) d.pres = n.proposer; } else d.coal.push(id); autoSplit(d); }
      else if (a === 'pres' && prop) { const id = String(m.id); if (d.coal.indexOf(id) >= 0 && pidOfParty(id)) { d.pres = id; autoSplit(d); } }
      else if (a === 'area' && prop) { const id = String(m.id); if (d.coal.indexOf(id) >= 0 && areas().indexOf(m.ar) >= 0 && m.ar !== 'presidencia') d.split[m.ar] = id; }
      else if (a === 'auto' && prop) autoSplit(d);
      else if (a === 'send' && prop) propose(from);
      else if (a === 'withdraw' && mine === n.proposer && n.prop) { n.prop = null; }
      else if (a === 'yes' && n.prop && n.prop.acc[from] === null) n.prop.acc[from] = !!m.v;
      else if (a === 'opp' && n.prop && n.prop.opp[from] === null) n.prop.opp[from] = m.v === 'no' ? 'no' : 'abs';
      tickNeg();
    } else if (pc.phase === 'camp' && pc.camp) {
      const c = pc.camp;
      if (a === 'camp' && mine) { const L = c.acts[from] || (c.acts[from] = []), i = L.indexOf(m.id); if (i >= 0) L.splice(i, 1); else if (L.length < 3 && CA.some(x => x.id === m.id)) L.push(m.id); c.ready[from] = false; }
      else if (a === 'ready' && mine) c.ready[from] = true;
      tickCamp();
    } else if (pc.phase === 'res' && a === 'next') openNeg();
    else if (pc.phase === 'gov' && a === 'opp') oppAct(from, String(m.id), m.arg);
    else if (pc.phase === 'gov' && a === 'pe') peApply(from, +m.id);
    CO().meta(); CO().soon(120);
  }
  function tickCamp() {
    const pc = PC(); if (!pc || pc.phase !== 'camp' || !pc.camp) return;
    const c = pc.camp, late = Date.now() - c.t > 150000;
    const all = Object.keys(pc.pmap).filter(isOn).every(k => c.ready[k]);
    if (all || late) resolveCamp();
  }
  function act(o) { if (isHost()) onMsg(me(), Object.assign({ k: 'pcm' }, o)); else CO().send(Object.assign({ k: 'pcm' }, o)); }

  // ============================================================ INTERFAZ
  const bar = (l, v, c) => '<div class="text-[11px]"><div class="flex justify-between"><span>' + l + '</span><b>' + Math.round(v) + '</b></div><div style="height:6px;background:#1e293b;border-radius:3px"><div style="height:6px;width:' + clamp(v, 0, 100) + '%;background:' + c + ';border-radius:3px"></div></div></div>';
  const chipP = id => '<span class="px-2 py-0.5 rounded text-[11px] font-bold" style="background:' + pCol(id) + '33;border:1px solid ' + pCol(id) + ';color:' + pCol(id) + '">' + esc(pName(id)) + '</span>';
  function hemi(highlight) {
    const tot = parties().reduce((s, p) => s + (p.seats || 0), 0) || 1;
    return '<div style="display:flex;height:22px;border-radius:5px;overflow:hidden;border:1px solid #334155">' + parties().slice().sort((a, b) => a.spectrumOrder - b.spectrumOrder).map(p => '<div title="' + esc(p.name) + ' ' + p.seats + '" style="width:' + (p.seats / tot * 100) + '%;background:' + (p.color || '#888') + ';opacity:' + (!highlight || highlight.indexOf(p.id) >= 0 ? 1 : .35) + '"></div>').join('') + '</div><div class="text-[10px] text-slate-400 mt-1">Mayoría absoluta: ' + MAJ() + ' escaños</div>';
  }
  const btn = (cls, oc, txt, dis) => '<button type="button" ' + (dis ? 'disabled style="opacity:.45"' : '') + ' class="' + cls + ' px-3 py-1.5 rounded text-xs font-hoi-tech" onclick="' + oc + '">' + txt + '</button>';
  const hold = (t, s) => '<div class="hoi-box p-4 rounded-xl space-y-2"><div class="text-[11px] text-amber-400 tracking-wider">' + t + '</div>' + s + '</div>';

  function pickHtml() {
    const pc = PC(), mine = pc.pmap[me()];
    return '<h2 class="font-hoi-header text-2xl text-amber-400"><i class="fa-solid fa-flag mr-2"></i>ELIGE TU PARTIDO</h2><div class="text-sm font-sans text-slate-300">Cada jugador lleva un partido distinto del parlamento que ha repartido el anfitrión.</div>'
      + hold('PARLAMENTO', hemi()) + hold('PARTIDOS', '<div class="grid gap-2" style="grid-template-columns:repeat(auto-fill,minmax(210px,1fr))">' + parties().filter(p => p.seats > 0).sort((a, b) => b.seats - a.seats).map(p => { const o = pidOfParty(p.id), off = o && o !== me();
        return '<button type="button" ' + (off ? 'disabled' : '') + ' class="co-btn' + (mine === p.id ? ' on' : '') + '" style="text-align:left;border-color:' + pCol(p.id) + ';' + (off ? 'opacity:.45' : '') + '" onclick="PARTY.act(\'take\',\'' + esc(p.id) + '\')"><b style="color:' + pCol(p.id) + '">' + esc(p.name) + '</b><br><span class="text-[10px] text-slate-400">' + p.seats + ' escaños · ' + esc(p.leader || '') + (o ? ' · ' + esc(nm(o)) : '') + '</span></button>'; }).join('') + '</div>')
      + hold('JUGADORES', CO().players().filter(p => p.on).map(p => '<span class="text-sm mr-3">' + esc(p.name) + ': ' + (pc.pmap[p.id] ? chipP(pc.pmap[p.id]) : '<span class="text-amber-300">eligiendo…</span>') + '</span>').join('') + '<div class="text-[11px] text-slate-400">La negociación empieza cuando todos han elegido.</div>');
  }
  function negHtml() {
    const pc = PC(), n = pc.neg, iAm = partyOfPid(me()), mineT = iAm === n.proposer && !n.prop;
    let h = '<h2 class="font-hoi-header text-2xl text-amber-400"><i class="fa-solid fa-handshake mr-2"></i>' + (n.censure ? 'MOCIÓN DE CENSURA · NUEVO GOBIERNO' : 'NEGOCIACIÓN DE GOBIERNO') + '</h2>';
    h += hold('PARLAMENTO', hemi(n.prop ? n.prop.coal : n.draft.coal) + '<div class="flex gap-1 flex-wrap mt-2">' + parties().slice().sort((a, b) => b.seats - a.seats).map(p => chipP(p.id) + '<span class="text-[11px] mr-2">' + p.seats + (pidOfParty(p.id) ? ' · ' + esc(nm(pidOfParty(p.id))) : '') + '</span>').join('') + '</div>');
    h += '<div class="text-sm font-sans text-slate-300">Propone: ' + chipP(n.proposer) + ' <span class="text-slate-400">(' + esc(nm(pidOfParty(n.proposer))) + ') · propuesta ' + n.n + '</span></div>';
    if (n.msg) h += '<div class="text-xs text-rose-300 font-sans">' + esc(n.msg) + '</div>';
    if (!n.prop) {
      const d = n.draft, tot = d.coal.reduce((s, id) => s + seats(id), 0);
      h += hold(mineT ? 'TU BORRADOR DE GOBIERNO' : 'BORRADOR DE ' + esc(pName(n.proposer)).toUpperCase() + ' (en directo)',
        '<div class="flex gap-1 flex-wrap">' + parties().map(p => { const inn = d.coal.indexOf(p.id) >= 0; return '<button type="button" ' + (mineT && p.id !== n.proposer ? '' : 'disabled') + ' class="co-btn' + (inn ? ' on' : '') + '" onclick="PARTY.act(\'tog\',\'' + esc(p.id) + '\')" style="border-color:' + pCol(p.id) + '">' + esc(p.name) + ' · ' + p.seats + (pidOfParty(p.id) ? ' ★' : '') + '</button>'; }).join('') + '</div>'
        + '<div class="text-sm"><b>' + tot + '</b> escaños ' + (tot >= MAJ() ? '<span class="text-emerald-400">mayoría absoluta</span>' : '<span class="text-amber-400">en minoría: necesita segunda votación</span>') + '</div>'
        + '<div class="text-[11px] text-slate-400">Presidente: ' + d.coal.filter(pidOfParty).map(id => '<button type="button" ' + (mineT ? '' : 'disabled') + ' class="co-btn' + (d.pres === id ? ' on' : '') + '" onclick="PARTY.act(\'pres\',\'' + esc(id) + '\')">' + esc(pName(id)) + '</button>').join(' ') + '</div>'
        + '<div class="text-[11px] text-amber-400 tracking-wider mt-1">REPARTO DE CARTERAS</div><div class="grid gap-1" style="grid-template-columns:repeat(auto-fill,minmax(210px,1fr))">' + areas().map(a => '<div class="flex items-center justify-between gap-1 text-[11px] bg-slate-900/60 rounded px-2 py-1"><span>' + esc(areaName(a)) + '</span>' + (a === 'presidencia' || !mineT ? chipP(d.split[a]) : '<select onchange="PARTY.act(\'area\',this.value,\'' + a + '\')" class="bg-slate-800 text-[11px] rounded">' + d.coal.map(id => '<option value="' + esc(id) + '"' + (d.split[a] === id ? ' selected' : '') + '>' + esc(pName(id)) + '</option>').join('') + '</select>') + '</div>').join('') + '</div>'
        + (mineT ? '<div class="flex gap-2 mt-2">' + btn('hoi-button', "PARTY.act('auto')", 'Repartir según escaños') + btn('hoi-button-gold', "PARTY.act('send')", 'Presentar propuesta') + '</div>' : ''));
    } else {
      const pr = n.prop;
      h += hold('PROPUESTA SOBRE LA MESA', '<div class="text-sm">Coalición: ' + pr.coal.map(chipP).join(' ') + ' · Preside ' + chipP(pr.pres) + '</div><div class="text-[11px] text-slate-300">' + areas().map(a => esc(areaName(a)) + ': <b style="color:' + pCol(pr.split[a]) + '">' + esc(pName(pr.split[a])) + '</b>').join(' · ') + '</div>');
      Object.keys(pr.acc).forEach(k => { h += '<div class="text-sm font-sans">' + esc(nm(k)) + ' (' + esc(pName(partyOfPid(k))) + '): ' + (pr.acc[k] === null ? '<span class="text-amber-300">decidiendo…</span>' : pr.acc[k] ? '<span class="text-emerald-400">ACEPTA</span>' : '<span class="text-rose-400">RECHAZA</span>') + '</div>'; });
      if (pr.acc[me()] === null) h += '<div class="flex gap-2">' + btn('hoi-button-gold', "PARTY.act('yes',1)", 'Aceptar el pacto') + btn('hoi-button', "PARTY.act('yes',0)", 'Rechazar') + '</div>';
      if (pr.opp[me()] === null) h += '<div class="text-sm font-sans text-slate-200">Quedas fuera del Gobierno. Vota la investidura:</div><div class="flex gap-2">' + btn('hoi-button', "PARTY.act('opp','abs')", 'Abstenerme (dejar gobernar)') + btn('hoi-button', "PARTY.act('opp','no')", 'Votar NO') + '</div>';
      Object.keys(pr.opp).forEach(k => { if (pr.opp[k] !== null) h += '<div class="text-[12px] font-sans text-slate-400">' + esc(nm(k)) + ': ' + (pr.opp[k] === 'no' ? 'vota NO' : 'se abstiene') + '</div>'; });
      if (iAm === n.proposer) h += btn('hoi-button', "PARTY.act('withdraw')", 'Retirar la propuesta');
    }
    if (n.log.length) h += hold('REGISTRO', n.log.slice(0, 5).map(l => '<div class="text-[12px] font-sans text-slate-300">' + esc(l) + '</div>').join(''));
    return h;
  }
  function campHtml() {
    const pc = PC(), c = pc.camp, pid = me(), id = partyOfPid(pid), inGov = (gameState.coalitionIds || []).indexOf(id) >= 0, mineA = c.acts[pid] || [], r = rec(id), res = pc.res[pid] || { fin: 0 };
    let h = '<h2 class="font-hoi-header text-2xl text-amber-400"><i class="fa-solid fa-bullhorn mr-2"></i>CAMPAÑA ELECTORAL</h2><div class="text-sm font-sans text-slate-300">' + esc(c.title) + '</div>';
    h += hold('TU BALANCE · ' + esc(pName(id)).toUpperCase(), inGov ? '<div class="text-sm font-sans">Decisiones tomadas en el Gobierno: <b>' + r.n + '</b> · efecto neto sobre el país: <b class="' + (r.score >= 0 ? 'text-emerald-400' : 'text-rose-400') + '">' + (r.score >= 0 ? '+' : '') + r.score.toFixed(1) + '</b> → ' + (r.score >= 0 ? 'te ayuda en las urnas.' : 'te perjudica en las urnas.') + '</div>' : '<div class="text-sm font-sans">Tu labor en la oposición pesa: <b class="' + ((r.opp || 0) >= 0 ? 'text-emerald-400' : 'text-rose-400') + '">' + ((r.opp || 0) >= 0 ? '+' : '') + (r.opp || 0).toFixed(1) + '</b> puntos. Fondos del partido: ' + res.fin + ' M€.</div>');
    h += hold('ELIGE HASTA 3 ACCIONES DE CAMPAÑA (' + mineA.length + '/3)', '<div class="grid gap-2" style="grid-template-columns:repeat(auto-fill,minmax(240px,1fr))">' + CA.filter(a => a.who === 'all' || (a.who === 'gov') === inGov).map(a => '<button type="button" class="co-btn' + (mineA.indexOf(a.id) >= 0 ? ' on' : '') + '" style="text-align:left" onclick="PARTY.act(\'camp\',\'' + a.id + '\')"><b>' + esc(a.t) + '</b><br><span class="text-[10px] text-slate-400">' + esc(a.d) + '</span></button>').join('') + '</div>' + btn('hoi-button-gold', "PARTY.act('ready')", c.ready[pid] ? 'Listo ✓' : 'Cerrar campaña y esperar a los demás'));
    h += hold('ESTADO', Object.keys(pc.pmap).map(k => '<span class="text-sm mr-3">' + chipP(pc.pmap[k]) + ' ' + (c.ready[k] ? '✓ listo' : '… preparando') + '</span>').join(''));
    return h;
  }
  function resHtml() {
    const pc = PC(), R = pc.result;
    return '<h2 class="font-hoi-header text-2xl text-amber-400"><i class="fa-solid fa-square-poll-vertical mr-2"></i>NOCHE ELECTORAL</h2><div class="text-sm font-sans text-slate-300">' + esc(R.title) + '</div>'
      + hold('RESULTADOS', R.rows.map(r => '<div class="flex items-center gap-2 text-sm"><span style="width:' + Math.max(6, r.s / 3) + 'px;height:14px;background:' + pCol(r.id) + ';display:inline-block"></span>' + chipP(r.id) + ' <b>' + r.s + '</b> <span class="' + (r.d >= 0 ? 'text-emerald-400' : 'text-rose-400') + '">' + (r.d >= 0 ? '+' : '') + r.d + '</span>' + (pidOfParty(r.id) ? '<span class="text-[11px] text-slate-400">(' + esc(nm(pidOfParty(r.id))) + ')</span>' : '') + '</div>').join('')) + hemi()
      + '<div>' + btn('hoi-button-gold', "PARTY.act('next')", 'Abrir la negociación de gobierno →') + '</div>';
  }
  const SEL = { t: null };
  function oppHtml() {
    const pc = PC(), pid = me(), id = partyOfPid(pid), r = pc.res[pid] || { cap: 0, fin: 0 }, m = metrics(), left = Math.max(0, 1460 - day());
    let h = '<div class="flex items-center justify-between flex-wrap gap-2"><h2 class="font-hoi-header text-3xl text-rose-300"><i class="fa-solid fa-landmark-dome mr-2"></i>OPOSICIÓN · ' + esc(pName(id)).toUpperCase() + '</h2><div class="text-sm">Elecciones en <b>' + left + '</b> días</div></div>';
    h += '<div class="grid gap-3" style="grid-template-columns:repeat(auto-fit,minmax(280px,1fr))">';
    h += hold('EL PAÍS (lo que decide el Gobierno)', bar('Aprobación del Gobierno', m.apr || 0, '#38bdf8') + bar('Estabilidad', m.est || 0, '#34d399') + bar('Economía', m.eco || 0, '#fbbf24') + '<div class="text-[11px] text-slate-400">Tesorería: ' + Math.round(gameState.treasury || 0).toLocaleString('es-ES') + ' M€ · Cuanto peor vaya el país, más rinde tu oposición.</div>');
    h += hold('TUS RECURSOS', bar('Capital político', r.cap, '#f59e0b') + '<div class="text-sm">Fondos del partido: <b>' + Math.round(r.fin) + ' M€</b></div><div class="text-[11px] text-slate-400">Tu balance de oposición para las urnas: <b>' + ((rec(id).opp || 0) >= 0 ? '+' : '') + (rec(id).opp || 0).toFixed(1) + '</b> puntos · Escaños: ' + seats(id) + '</div>');
    h += hold('PARLAMENTO', hemi(gameState.coalitionIds) + '<div class="text-[11px] text-slate-300 mt-1">Gobierno: ' + (gameState.coalitionIds || []).map(chipP).join(' ') + (gameState.isMinorityGov ? ' · <b class="text-amber-300">en minoría</b>' : '') + '</div>');
    h += '</div>';
    const tg = SEL.t && areas().indexOf(SEL.t) >= 0 ? SEL.t : areas()[1];
    h += peHtml(pid);
    h += hold('TUS DECISIONES DE OPOSICIÓN', '<div class="grid gap-2" style="grid-template-columns:repeat(auto-fill,minmax(250px,1fr))">' + OPP.map(a => { const cd = Math.max(0, (pc.cd[pid + ':' + a.id] || -999) + a.cd - day()), no = cd > 0 || r.cap < a.cap || r.fin < a.fin;
      return '<div class="bg-slate-900/60 rounded p-2 space-y-1" style="border:1px solid #334155"><div class="text-sm"><i class="fa-solid ' + a.ic + ' mr-1 text-rose-300"></i><b>' + a.t + '</b></div><div class="text-[11px] text-slate-400 font-sans">' + a.d + '</div><div class="text-[10px] text-amber-300">Coste: ' + (a.cap ? a.cap + ' capital ' : '') + (a.fin ? a.fin + ' M€ ' : '') + (!a.cap && !a.fin ? 'gratis' : '') + (cd ? ' · enfriamiento ' + cd + ' d' : '') + '</div>'
        + (a.tg ? '<select onchange="PARTY.sel(this.value)" class="bg-slate-800 text-[11px] rounded w-full">' + areas().map(x => '<option value="' + x + '"' + (x === tg ? ' selected' : '') + '>' + esc(areaName(x)) + ' · ' + esc(pName((gameState.ministers || {})[x] || gameState.leaderPartyId)) + '</option>').join('') + '</select>' : '')
        + btn('hoi-button', "PARTY.opp('" + a.id + "')", 'Ejecutar', no) + '</div>'; }).join('') + '</div>');
    h += hold('EL GOBIERNO', '<div class="text-sm">Preside ' + chipP(gameState.leaderPartyId) + ' (' + esc(nm(pc.pres)) + ')</div><div class="grid gap-1" style="grid-template-columns:repeat(auto-fill,minmax(200px,1fr))">' + areas().map(a => '<div class="text-[11px] bg-slate-900/60 rounded px-2 py-1">' + esc(areaName(a)) + ': <b style="color:' + pCol((gameState.ministers || {})[a] || gameState.leaderPartyId) + '">' + esc(pName(a === 'presidencia' ? gameState.leaderPartyId : ((gameState.ministers || {})[a] || gameState.leaderPartyId))) + '</b></div>').join('') + '</div>');
    h += hold('ACTIVIDAD', CO().feedLog().slice(0, 8).map(f => '<div class="text-[11px] font-sans text-slate-300">Día ' + f.d + ' · ' + esc(f.t) + '</div>').join(''));
    return h;
  }
  function chatHtml() { return CO().chatLog().slice(-8).map(c => '<div class="text-[12px] font-sans"><b>' + esc(nm(c.by)) + ':</b> ' + esc(c.t) + '</div>').join(''); }
  let last = '';
  function paint() {
    const pc = PC(); let ov = document.getElementById('pc-ov');
    const mode = !on() || !pc || !pc.on || gameState.step < 4 ? null : pc.phase !== 'gov' ? pc.phase : (isGov(me()) || !pc.pmap[me()] ? null : 'opp');
    if (!mode) { if (ov) ov.remove(); last = ''; return; }
    if (!ov) {
      ov = document.createElement('div'); ov.id = 'pc-ov';
      ov.style.cssText = 'position:fixed;inset:0;z-index:99900;overflow:auto;background:radial-gradient(circle at 20% 0,#1b1030 0,#070b12 60%);padding:14px';
      ov.innerHTML = '<div style="max-width:980px;margin:0 auto" class="font-hoi-tech space-y-3"><div id="pc-body" class="space-y-3"></div><div class="hoi-box p-3 rounded-xl"><div class="text-[11px] text-amber-400 tracking-wider mb-1">CHAT ENTRE PARTIDOS</div><div id="pc-chat"></div><div class="flex gap-2 mt-1"><input id="pc-msg" maxlength="200" class="flex-1 bg-slate-900 rounded px-2 py-1 text-sm" placeholder="Escribe a los demás partidos…" onkeydown="if(event.key===\'Enter\')PARTY.say()"><button type="button" class="hoi-button px-3 rounded text-xs" onclick="PARTY.say()">Enviar</button></div><div class="mt-2"><button type="button" class="co-btn" onclick="COOP.leave()">Salir de la sala</button></div></div></div>';
      document.body.appendChild(ov);
    }
    let body = mode === 'pick' ? pickHtml() : mode === 'neg' && pc.neg ? negHtml() : mode === 'camp' && pc.camp ? campHtml() : mode === 'res' && pc.result ? resHtml() : mode === 'opp' ? oppHtml() : '<div class="hoi-box p-4 text-sm">Cargando…</div>';
    const ch = chatHtml(), k = body + '|' + ch;
    if (k !== last) { last = k; const b = document.getElementById('pc-body'), c = document.getElementById('pc-chat'); if (b) b.innerHTML = body; if (c) c.innerHTML = ch; }
  }

  // Sección de partido para quien gobierna (pestaña «Gobierno compartido»)
  function govBox() {
    const pc = PC(), id = partyOfPid(me()); if (!pc || !id || pc.phase !== 'gov') return '';
    const r = rec(id), left = Math.max(0, 1460 - day());
    return peHtml(me()) + '<div class="hoi-box p-4 rounded-xl space-y-2 font-hoi-tech"><div class="text-[11px] text-amber-400 tracking-wider">MI PARTIDO · ' + esc(pName(id)).toUpperCase() + '</div><div class="text-sm font-sans">Gobierno: ' + (gameState.coalitionIds || []).map(chipP).join(' ') + (gameState.isMinorityGov ? ' · en minoría' : '') + '</div>'
      + '<div class="text-sm font-sans">Decisiones tuyas: <b>' + r.n + '</b> · efecto acumulado sobre el país: <b class="' + (r.score >= 0 ? 'text-emerald-400' : 'text-rose-400') + '">' + (r.score >= 0 ? '+' : '') + r.score.toFixed(1) + '</b></div><div class="text-[11px] text-slate-400 font-sans">Lo que decidas en tus carteras será tu balance en las elecciones (faltan ' + left + ' días). Los socios también cuentan su parte.</div></div>';
  }
  const _rtc = window.renderTabContent || renderTabContent;
  renderTabContent = function () { const r = _rtc.apply(this, arguments); return (gameState.activeTab === 'co' && on()) ? govBox() + r : r; };

  // Reloj: solo corre durante el gobierno
  const _gp = window.goToPactometer;
  goToPactometer = function () { if (waiting.v && on() && isHost()) { waiting.v = false; return bootGov(); } return _gp.apply(this, arguments); };
  const _sgs = window.setGameSpeed;
  setGameSpeed = function (s) { const pc = PC(); if (pc && pc.on && pc.phase !== 'gov' && s > 0) s = 0; return _sgs.call(this, s); };
  const _gt = window.gameTick;
  gameTick = function () {
    const pc = PC();
    if (pc && pc.on && pc.phase !== 'gov') { gameState.gameSpeed = 0; return; }
    const b = gameState.daysInOffice, r = _gt.apply(this, arguments);
    if (pc && pc.on && gameState.daysInOffice !== b) { try { peTick(); } catch (e) { console.error(e); } }
    if (pc && pc.on && gameState.daysInOffice !== b) Object.keys(pc.res || {}).forEach(k => { const x = pc.res[k]; x.cap = Math.min(100, x.cap + 0.15); x.fin = Math.min(800, x.fin + 1.5); });
    return r;
  };
  // Las elecciones del motor pasan por la campaña de partidos
  const _tem = window.triggerElectionsWithModal;
  triggerElectionsWithModal = function (t) { const pc = PC(); if (pc && pc.on && on()) { if (isHost()) startElection(t); return; } return _tem.apply(this, arguments); };
  const _cis = window.cisElectionSwing;
  cisElectionSwing = function (id) { const pc = PC(); return (_cis ? _cis(id) : 0) + (pc && pc.swing ? (pc.swing[id] || 0) : 0); };

  setInterval(() => {
    try { if (isHostSafe()) { tickPick(); tickNeg(); tickCamp(); if (PC() && PC().on) { CO().meta(); } } paint(); } catch (e) { console.error('partidos', e); }
  }, 900);
  const isHostSafe = () => on() && CO().isHost() && PC() && PC().on && gameState.step >= 4;

  window.PARTY = {
    lobbyHtml, canStart, boot, snap, credit, onMsg,
    act: (a, id, ar) => act({ a, id, ar, v: id }),
    voter: pid => { const pc = PC(); return !pc || !pc.on || pc.phase !== 'gov' || isGov(pid); },
    opp: id => act({ a: 'opp', id, arg: SEL.t }),
    sel: v => { SEL.t = v; },
    say: () => { const i = document.getElementById('pc-msg'); if (!i || !i.value.trim()) return; CO().say(i.value.trim()); i.value = ''; },
    pe: pid => { const pc = PC(); return pc && pc.pe && pc.pe[pid] ? pc.pe[pid] : null; },
    state: () => PC()
  };
})();
