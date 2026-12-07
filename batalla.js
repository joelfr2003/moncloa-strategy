/* BATALLA.JS — Campo de batalla por frentes para MONCLOA STRATEGY.
   Mientras hay guerra: tropas por frente (infantería, blindados y aviación), reserva, reclutamiento, coste de despliegue
   y mantenimiento, enemigo que reacciona, y gobierno automático del resto del país para centrarse en la guerra.
   En cooperativo toda orden pasa por BAT.order, que necesita el visto bueno de todos (ver coop.js). */
(function () {
  'use strict';
  const day = () => gameState.daysInOffice || 0;
  const W = () => gameState && gameState.wr;
  const WAR = () => (W() && W().war) || null;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const fmt = n => Math.round(n).toLocaleString('es-ES');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = (h, c) => { try { goalsToast(h, c || '#d9a726'); } catch (e) { /* sin aviso */ } };
  const money = () => Number(gameState.treasury) || 0;
  const pay = (why, n) => { try { registerFinancialTransaction(why, -n); } catch (e) { gameState.treasury -= n; } };
  const bump = (k, v) => { try { focusMetricAdd(k, v); } catch (e) { const m = gameState.metrics; if (m) m[k] = clamp((m[k] || 0) + v, 0, 100); } };
  const guest = () => { try { const i = window.COOP && COOP.info(); return !!(i && i.on && i.role === 'guest'); } catch (e) { return false; } };
  const joint = () => { try { const i = window.COOP && COOP.info(); return !!(i && i.on && i.started && i.players.filter(p => p.on).length > 1); } catch (e) { return false; } };
  const K = () => clamp((Number((window.MC || {}).budget) || 200000) / 200000, 0.2, 2.5);
  const OWNW = () => (window.MC && MC.war) || (typeof COUNTRY_ECON !== 'undefined' && COUNTRY_ECON.war) || { lat: 40, lon: -4, name: 'España' };
  const nation = () => ((window.MC || {}).t || {}).nation || OWNW().name || 'Tu país';
  const enemy = w => (window.WAR_C || []).find(c => c.id === w.id) || { n: 'Enemigo', s: 35, lat: 0, lon: 0 };

  const U = {
    inf: { n: 'Infantería', one: 'brigada de infantería', ic: 'fa-person-rifle', pow: 1, dep: 120, up: 22, rec: 400, d: 20, br: 't', eta: 4 },
    arm: { n: 'Blindados', one: 'brigada blindada', ic: 'fa-truck-monster', pow: 2.1, dep: 280, up: 55, rec: 900, d: 35, br: 't', eta: 5 },
    air: { n: 'Aviación', one: 'escuadrón', ic: 'fa-jet-fighter', pow: 1.8, dep: 340, up: 70, rec: 1200, d: 40, br: 'a', eta: 1 }
  };
  const UK = Object.keys(U);
  const cost = (t, f) => Math.max(5, Math.round(U[t][f] * K()));
  const TER = {
    llano: { n: 'Llanura', ic: 'fa-wheat-awn', m: { inf: 1, arm: 1.3, air: 1.05 }, h: 'Los blindados rinden +30 %' },
    monte: { n: 'Montaña', ic: 'fa-mountain', m: { inf: 1.3, arm: .65, air: .9 }, h: 'Infantería +30 % · blindados −35 %' },
    urbano: { n: 'Zona urbana', ic: 'fa-city', m: { inf: 1.25, arm: .8, air: .85 }, h: 'Infantería +25 % · blindados y aviación sufren' },
    costa: { n: 'Costa y mar', ic: 'fa-anchor', m: { inf: .9, arm: .8, air: 1.35 }, h: 'Aviación +35 % · tu Armada pesa mucho aquí' }
  };
  const POST = {
    def: { n: 'Defender', ic: 'fa-shield-halved', v: .55, loss: .55, up: 1, h: 'Pocas bajas, avance mínimo' },
    adv: { n: 'Avanzar', ic: 'fa-arrow-right', v: 1.15, loss: 1, up: 1.2, h: 'Equilibrado' },
    all: { n: 'Ofensiva total', ic: 'fa-bolt', v: 2, loss: 1.8, up: 1.6, h: 'Rápido y sangriento: gasta suministros' }
  };

  // ---------- Geografía: regiones propias orientadas hacia el enemigo ----------
  let GEO = null, GEOKEY = '';
  function geo() {
    const M = typeof SPAIN_MAP_PATHS !== 'undefined' ? { paths: SPAIN_MAP_PATHS } : null, key = (window.CURRENT_COUNTRY || {}).id || '';
    if (GEO && GEOKEY === key) return GEO;
    if (!M || !M.paths || !document.body) return [];
    const ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg');
    s.setAttribute('width', '500'); s.setAttribute('height', '400'); s.style.cssText = 'position:absolute;left:-9999px;top:0';
    document.body.appendChild(s);
    GEO = M.paths.map(p => { const e = document.createElementNS(ns, 'path'); e.setAttribute('d', p.d); s.appendChild(e); let b = { x: 0, y: 0, width: 0, height: 0 }; try { b = e.getBBox(); } catch (x) { /* sin geometría */ } return { id: p.id, n: p.name, d: p.d, x: b.x + b.width / 2, y: b.y + b.height / 2, a: b.width * b.height }; });
    s.remove(); GEOKEY = key; return GEO;
  }
  function borderRegions(c, n) {
    const g = geo(); if (!g.length) return [];
    const o = OWNW(); let dx = (c.lon || 0) - (o.lon || 0), dy = -((c.lat || 0) - (o.lat || 0));
    if (dx > 180) dx -= 360; if (dx < -180) dx += 360;
    const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
    return g.filter(r => r.a > 40).sort((a, b) => (b.x * dx + b.y * dy) - (a.x * dx + a.y * dy)).slice(0, n);
  }
  const terrainFor = (name, i) => /pirin|pirine|atlas|alp|navarr|aragón|aragon|asturias|cáucas|caucas|montañ|savoie|bavier|baviera|colorado|ryanggang|jagang|béni|drâa/i.test(name) ? 'monte'
    : /madrid|parís|paris|île|ile-de|berlín|berlin|hamburg|moscú|moscu|rabat|casablanca|pyongyang|washington|new york|nueva york/i.test(name) ? 'urbano'
      : /galicia|valencia|murcia|andaluc|balear|canarias|bretagne|bretaña|norman|corse|florida|california|dakhla|laâyoune|sahara|schleswig|primorie|kaliningr|nampo|hamgyong/i.test(name) ? 'costa'
        : ['llano', 'monte', 'llano', 'costa'][i % 4];

  // ---------- Creación del campo de batalla ----------
  function init(w) {
    if (w.bf) return w.bf;
    const c = enemy(w), Wr = W(), def = w.goal === 'def', regs = borderRegions(c, 3);
    const names = [0, 1, 2].map(i => regs[i] ? regs[i].n : ['Norte', 'Centro', 'Sur'][i]);
    const fronts = names.map((r, i) => ({ k: 'f' + i, n: (def ? 'Defensa de ' : 'Eje ') + r, r: regs[i] ? regs[i].id : null, ter: terrainFor(r, i), w: i === 1 ? 1.15 : 1 }));
    fronts.push({ k: 'f3', n: (OWNW().m != null && OWNW().m < 20) ? 'Flanco exterior' : 'Frente marítimo y aéreo', r: null, ter: 'costa', w: .8 });
    const pool = { inf: Math.max(6, Math.round((Wr.t || 40) / 4)), arm: Math.max(2, Math.round((Wr.t || 40) / 12)), air: Math.max(2, Math.round((Wr.a || 40) / 12)) };
    const en = Math.max(12, Math.round((c.s || 35) * .36));
    fronts.forEach((f, i) => {
      f.p = def ? -4 : 3; f.u = { inf: 0, arm: 0, air: 0 }; f.post = def ? 'def' : 'adv'; f.d = 0; f.dmg = 0; f.edmg = 0;
      f.e = Math.max(2, Math.round(en * [.28, .32, .24, .16][i] * (.85 + Math.random() * .3)));
    });
    // despliegue inicial de un tercio de las fuerzas; el resto queda en reserva
    for (let i = 0; i < Math.round(pool.inf * .4); i++) { fronts[i % 4].u.inf++; pool.inf--; }
    fronts[1].u.arm++; pool.arm--; fronts[0].u.air++; pool.air--;
    w.bf = { fronts, res: pool, transit: [], rec: [], last: w.prog || 0, start: day(), nextE: day() + 12, bond: 0, dead: { inf: 0, arm: 0, air: 0 }, edead: 0, log: ['Se abre el teatro de operaciones contra ' + c.n + '.'] };
    avg(w, true);
    return w.bf;
  }
  const blog = (bf, t) => { bf.log.unshift('Día ' + day() + ' · ' + t); bf.log = bf.log.slice(0, 14); };
  const mean = bf => bf.fronts.reduce((s, f) => s + f.p * f.w, 0) / bf.fronts.reduce((s, f) => s + f.w, 0);
  function avg(w, keep) {
    const bf = w.bf; if (keep) { const d = (w.prog || 0) * .6 - mean(bf); bf.fronts.forEach(f => f.p = clamp(f.p + d, -100, 100)); }
    w.prog = clamp(mean(bf) / .6, -100, 100); bf.last = w.prog;
  }
  function quality(t) {
    const Wr = W(), br = t === 'air' ? Wr.a : Wr.t, m = gameState.metrics || {};
    return clamp((br || 45) / 50, .55, 1.7) * (0.75 + (m.mil || 50) / 200) * (Wr.genPow || 1) * (1 + .05 * ((Wr.tech || {}).dron || 0));
  }
  function strength(w, f) {
    const T = TER[f.ter], sea = f.ter === 'costa' ? clamp((W().m || 40) / 45, .7, 1.6) : 1;
    let s = UK.reduce((a, t) => a + f.u[t] * U[t].pow * T.m[t] * quality(t), 0) * sea;
    if (f.post === 'def') s *= 1.25;
    if (f.post === 'all') s *= 1.15;
    if (w.sup != null && w.sup < 25) s *= .7;
    if (w.deb > 0) s *= 1.08;
    return s;
  }
  const eStrength = (w, f) => f.e * 1.05 * clamp((enemy(w).s || 35) / 50, .6, 1.5) * (f.ter === 'monte' && w.goal !== 'def' ? 1.15 : 1);
  const odds = (w, f) => { const a = strength(w, f), b = eStrength(w, f); return a / (b || 1); };
  const deployed = bf => UK.reduce((o, t) => { o[t] = bf.fronts.reduce((s, f) => s + f.u[t], 0); return o; }, {});
  const upkeep = bf => Math.round(bf.fronts.reduce((s, f) => s + UK.reduce((a, t) => a + f.u[t] * cost(t, 'up'), 0) * POST[f.post].up, 0));

  // ---------- Simulación diaria ----------
  function step(w) {
    const fresh = !w.bf, bf = init(w), c = enemy(w), d = day();
    if (fresh) return;
    const ext = clamp((w.prog - bf.last) * .25, -4, 4);
    bf.transit = bf.transit.filter(x => { if (d < x.eta) return true; const f = bf.fronts.find(z => z.k === x.f); if (f) { f.u[x.t] += x.n; blog(bf, x.n + ' × ' + U[x.t].n.toLowerCase() + ' llega(n) a «' + f.n + '».'); } else bf.res[x.t] += x.n; return false; });
    bf.rec = bf.rec.filter(x => { if (d < x.eta) return true; bf.res[x.t] += x.n; blog(bf, x.n + ' × ' + U[x.t].n.toLowerCase() + ' listo(s) en la reserva.'); toast('<i class="fa-solid ' + U[x.t].ic + '"></i> <b>Refuerzos en la reserva:</b> ' + x.n + ' × ' + U[x.t].n); return false; });
    bf.fronts.forEach(f => {
      const my = strength(w, f), en = eStrength(w, f), r = (my - en) / (my + en + .5), P = POST[f.post];
      let mv = r * 2.4 * (r > 0 ? P.v : (f.post === 'def' ? .55 : f.post === 'all' ? 1.5 : 1)) + (Math.random() - .5) * .5;
      if (my === 0 && f.e > 0) mv = -2.4;
      f.d = f.d * .7 + mv * .3; f.p = clamp(f.p + mv + ext, -100, 100);
      // bajas
      const units = f.u.inf + f.u.arm + f.u.air;
      if (units && f.e) {
        f.dmg += Math.min(units, f.e) * .013 * P.loss * clamp(en / (my + .5), .4, 2);
        f.edmg += Math.min(units * 1.6, f.e) * .015 * P.loss * clamp(my / (en + .5), .4, 2);
        w.baj += units * .05 * P.loss;
      }
      while (f.dmg >= 1) {
        f.dmg -= 1; const pool = UK.filter(t => f.u[t] > 0); if (!pool.length) break;
        const t = f.u.inf && Math.random() < .7 ? 'inf' : pool[Math.floor(Math.random() * pool.length)];
        f.u[t]--; bf.dead[t]++; w.baj += t === 'inf' ? 12 : 7; bump('apr', -.5); blog(bf, 'Perdida una unidad (' + U[t].one + ') en «' + f.n + '».');
      }
      while (f.edmg >= 1 && f.e > 0) { f.edmg -= 1; f.e--; bf.edead++; }
      if (f.post === 'all' && units) w.sup = Math.max(0, w.sup - .3);
      if (f.p <= -60 && !f.al) { f.al = 1; blog(bf, '¡«' + f.n + '» se hunde!'); toast('<i class="fa-solid fa-triangle-exclamation text-red-400"></i> <b>El frente «' + esc(f.n) + '» se hunde</b>', '#ef4444'); bump('est', -2); }
      if (f.p >= 60 && !f.won) { f.won = 1; blog(bf, 'Ruptura enemiga: dominamos «' + f.n + '».'); toast('<i class="fa-solid fa-flag text-emerald-400"></i> <b>Ruptura en «' + esc(f.n) + '»</b>', '#10b981'); bump('apr', 2); }
      if (Math.abs(f.p) < 35) { f.al = 0; f.won = 0; }
    });
    // el enemigo recibe refuerzos y vuelca fuerzas sobre el punto débil
    if (d >= bf.nextE) {
      bf.nextE = d + 12 + Math.floor(Math.random() * 8);
      const weak = bf.fronts.slice().sort((a, b) => odds(w, b) - odds(w, a))[0];
      const n = Math.max(1, Math.round((c.s || 35) / 28));
      weak.e += n;
      const donor = bf.fronts.filter(f => f !== weak && f.e > 3).sort((a, b) => b.p - a.p)[0];
      if (donor && Math.random() < .5) { donor.e -= 2; weak.e += 2; }
      blog(bf, 'Inteligencia: ' + c.n + ' concentra fuerzas contra «' + weak.n + '».');
    }
    if (d % 10 === 0) {
      const u = upkeep(bf);
      if (u > 0) { if (money() < u) { w.sup = Math.max(0, w.sup - 25); bump('mil', -3); blog(bf, 'Sin dinero para mantener las tropas: faltan suministros.'); toast('<b>No hay fondos para las tropas:</b> −25 suministros', '#ef4444'); } else pay('Mantenimiento del frente (' + c.n + ')', u); }
    }
    avg(w);
    if (mean(bf) >= 60) w.prog = 100; else if (mean(bf) <= -60) w.prog = -100;
    bf.last = w.prog;
  }

  // ---------- Órdenes ----------
  const frontOf = (bf, k) => bf.fronts.find(f => f.k === k);
  function sanitize(o) {
    const w = WAR(); if (!w || !o || typeof o !== 'object') return null;
    const bf = init(w), r = { mv: {}, ps: {}, rc: {}, bond: o.bond ? 1 : 0 };
    bf.fronts.forEach(f => {
      UK.forEach(t => { const n = Math.trunc(Number(((o.mv || {})[f.k] || {})[t]) || 0); if (n) (r.mv[f.k] = r.mv[f.k] || {})[t] = clamp(n, -99, 99); });
      const p = (o.ps || {})[f.k]; if (p && Object.prototype.hasOwnProperty.call(POST, p) && p !== f.post) r.ps[f.k] = p;
    });
    UK.forEach(t => { const n = Math.trunc(Number((o.rc || {})[t]) || 0); if (n > 0) r.rc[t] = Math.min(10, n); });
    if (typeof o.auto === 'boolean') r.auto = o.auto;
    return r;
  }
  function bill(o) {
    let c = 0; Object.values(o.mv || {}).forEach(m => UK.forEach(t => { if (m[t] > 0) c += m[t] * cost(t, 'dep'); }));
    UK.forEach(t => { c += ((o.rc || {})[t] || 0) * cost(t, 'rec'); });
    return c;
  }
  const bondAmount = () => Math.round(3000 * K());
  function describe(o) {
    const w = WAR(); if (!w) return 'Orden militar'; const bf = init(w), p = [];
    Object.keys(o.mv || {}).forEach(k => { const f = frontOf(bf, k); if (!f) return; UK.forEach(t => { const n = o.mv[k][t]; if (n) p.push((n > 0 ? 'enviar ' + n : 'retirar ' + (-n)) + ' de ' + U[t].n.toLowerCase() + (n > 0 ? ' a ' : ' de ') + '«' + f.n + '»'); }); });
    Object.keys(o.ps || {}).forEach(k => { const f = frontOf(bf, k); if (f && POST[o.ps[k]]) p.push('«' + f.n + '»: ' + POST[o.ps[k]].n.toLowerCase()); });
    UK.forEach(t => { const n = (o.rc || {})[t]; if (n) p.push('reclutar ' + n + ' de ' + U[t].n.toLowerCase()); });
    if (o.bond) p.push('emitir bonos de guerra');
    if (typeof o.auto === 'boolean') p.push((o.auto ? 'activar' : 'desactivar') + ' el gobierno automático');
    const c = bill(o);
    return 'Orden de guerra: ' + (p.join(' · ') || 'sin cambios') + (c ? ' (' + fmt(c) + ' M€)' : '');
  }
  function order(raw) {   // aplica una orden ya aprobada
    const w = WAR(), o = sanitize(raw); if (!w || !o) return false;
    const bf = init(w), d = day(), c = bill(o), income = o.bond && d >= bf.bond ? bondAmount() : 0;
    if (c > money() + income) { toast('Fondos insuficientes para la orden: ' + fmt(c) + ' M€.', '#ef4444'); return false; }
    const need = { inf: 0, arm: 0, air: 0 }; let bad = false;
    Object.keys(o.mv).forEach(k => { const f = frontOf(bf, k); UK.forEach(t => { const n = o.mv[k][t] || 0; if (n > 0) need[t] += n; if (n < 0 && f.u[t] < -n) bad = true; }); });
    const back = { inf: 0, arm: 0, air: 0 }; Object.values(o.mv).forEach(m => UK.forEach(t => { if (m[t] < 0) back[t] -= m[t]; }));
    UK.forEach(t => { if (need[t] > bf.res[t] + back[t]) bad = true; });
    if (bad) { toast('La orden ya no es posible: no quedan esas unidades.', '#ef4444'); return false; }
    const text = describe(o);
    if (income) { gameState.treasury += income; try { debtInit().amount += income; } catch (e) { /* sin deuda */ } bf.bond = d + 30; bump('apr', -1); }
    Object.keys(o.mv).forEach(k => { const f = frontOf(bf, k); UK.forEach(t => { const n = o.mv[k][t] || 0; if (n < 0) { f.u[t] += n; bf.res[t] -= n; } }); });
    Object.keys(o.mv).forEach(k => UK.forEach(t => { const n = o.mv[k][t] || 0; if (n > 0) { bf.res[t] -= n; bf.transit.push({ f: k, t, n, eta: d + U[t].eta }); pay('Despliegue: ' + n + ' × ' + U[t].n, n * cost(t, 'dep')); } }));
    Object.keys(o.ps).forEach(k => { frontOf(bf, k).post = o.ps[k]; });
    UK.forEach(t => { const n = o.rc[t]; if (n) { pay('Reclutamiento: ' + n + ' × ' + U[t].n, n * cost(t, 'rec')); bf.rec.push({ t, n, eta: d + U[t].d }); if (t === 'inf') bump('apr', -.5 * n); } });
    if (typeof o.auto === 'boolean') { W().auto = o.auto; }
    blog(bf, text); try { fxPlay('op'); } catch (e) { /* sin sonido */ }
    if (!gameState.activeDynamicEvent) render();
    return true;
  }

  // ---------- Borrador local de la orden ----------
  let D = { mv: {}, ps: {}, rc: {}, bond: 0 }, SEL = 'f1', DKEY = '';
  const blank = () => { D = { mv: {}, ps: {}, rc: {}, bond: 0 }; };
  const empty = () => !Object.values(D.mv).some(m => UK.some(t => m[t])) && !Object.keys(D.ps).length && !UK.some(t => D.rc[t]) && !D.bond;
  const resLeft = (bf, t) => bf.res[t] - Object.values(D.mv).reduce((s, m) => s + (m[t] || 0), 0);
  const redraw = () => render();
  const api = {
    order, describe: o => describe(sanitize(o) || {}), bill, init, strength, mean,
    dm: (k, t, n) => { const w = WAR(); if (!w || !U[t]) return; const bf = init(w), f = frontOf(bf, k); if (!f) return; const m = D.mv[k] = D.mv[k] || {}, v = (m[t] || 0) + n; if (n > 0 && v > 0 && resLeft(bf, t) <= 0) return toast('No quedan unidades de ' + U[t].n.toLowerCase() + ' en la reserva.', '#ef4444'); if (f.u[t] + v < 0) return; m[t] = v; SEL = k; redraw(); },
    dp: (k, p) => { const w = WAR(); if (!w) return; const f = frontOf(init(w), k); if (!f) return; if (f.post === p) delete D.ps[k]; else D.ps[k] = p; SEL = k; redraw(); },
    dr: (t, n) => { D.rc[t] = clamp((D.rc[t] || 0) + n, 0, 10); redraw(); },
    dbond: () => { D.bond = D.bond ? 0 : 1; redraw(); },
    sel: k => { SEL = k; redraw(); },
    clear: () => { blank(); redraw(); },
    send: () => { if (empty()) return toast('Prepara primero la orden: añade tropas, cambia una postura o recluta.'); const o = JSON.parse(JSON.stringify(D)); const ok = window.BAT.order(o); if (ok !== false) { blank(); redraw(); } },
    sendAuto: () => window.BAT.order({ auto: !(W() && W().auto !== false) }),
    draft: () => D
  };
  window.BAT = api;

  // ---------- Gobierno automático mientras dura la guerra ----------
  let speed = 1, lastMin = 0, lastCart = 0, busy = false;
  const autoOn = () => !!(WAR() && W().auto !== false);
  function score(o) {
    const st = o.stats || o.e || {}, wt = { eco: 1, est: 1.2, emp: .8, apr: 1.2, mil: 1, con: .4 };
    let s = Object.keys(wt).reduce((t, k) => t + (st[k] || 0) * wt[k], 0) - (o.cost || 0) / (1200 * K());
    if ((o.cost || 0) > money() * .5) s -= 40; return s;
  }
  const best = opts => opts.reduce((b, o, i) => score(o) > score(opts[b]) ? i : b, 0);
  const alog = t => { const Wr = W(); const l = Wr.alog || (Wr.alog = []); l.unshift('Día ' + day() + ' · ' + t); Wr.alog = l.slice(0, 8); };
  function resume() { if (!gameState.gameSpeed && !(window.COOP && COOP.jointPending && COOP.jointPending())) { try { setGameSpeed(speed); } catch (e) { gameState.gameSpeed = speed; } } }
  function govern() {
    if (busy || !gameState || gameState.step !== 4 || !gameState.metrics || guest()) return;
    if (gameState.gameSpeed > 0) speed = gameState.gameSpeed;
    if (!autoOn() || gameState.coupActive || document.getElementById('dl-ov')) return;
    busy = true;
    try {
      const ev = gameState.activeDynamicEvent, nw = gameState.activeNewsPopup, x = document.getElementById('xm-modal');
      if (x && /Parte de operaciones/.test(x.textContent)) { window.warOpen(); resume(); }
      else if (ev && ev.options && ev.options.length) { const i = best(ev.options); alog((ev.title || 'Asunto') + ' → ' + (ev.options[i].text || 'resuelto')); makeDecision(i); if (gameState.activeDynamicEvent === ev) gameState.activeDynamicEvent = null; render(); resume(); }
      else if (nw && nw.options && nw.options.length && typeof resolveNewsOption === 'function') { const i = best(nw.options); alog((nw.title || 'Noticia') + ' → ' + (nw.options[i].text || 'resuelta')); resolveNewsOption(i); if (gameState.activeNewsPopup === nw) gameState.activeNewsPopup = null; render(); resume(); }
      else if (document.getElementById('council-modal')) { window.councilChoose(0); alog('El Consejo de Ministros se resuelve sin ti.'); resume(); }
      else if (document.getElementById('crisis-modal')) { window.crisisChoose(0); alog('El gabinete de crisis actúa.'); resume(); }
      else if (gameState.pgeActive && typeof submitBudget === 'function') {
        let a = Object.assign({}, gameState.pgeLast || gameState.budgetAllocation || (window.MC || {}).preset); const T = (window.MC || {}).budget, s = Object.values(a).reduce((p, q) => p + q, 0);
        if (T && s && s !== T) { Object.keys(a).forEach(k => a[k] = Math.round(a[k] * T / s)); a[Object.keys(a)[0]] += T - Object.values(a).reduce((p, q) => p + q, 0); }
        gameState.budgetAllocation = a; alog('Hacienda presenta los presupuestos de guerra.'); submitBudget(); const o = document.querySelector('#dl-ov button[data-i="1"]'); if (o) o.click(); resume();
      } else if (window.CART && CART.bank && day() !== lastCart && gameState.cart && gameState.cart.pend.length) {
        lastCart = day(); const q = gameState.cart.pend[0], d = CART.bank[q.m] && CART.bank[q.m].d[q.i];
        if (d) { const opts = d.o.map(o => ({ e: o.e, cost: o.c ? CART.price(o.c) : 0 })), i = best(opts); if (CART.decide(q.m, q.i, i) !== false) alog(d.t + ' → ' + d.o[i].t); }
      } else if (window.MIN && Math.abs(day() - lastMin) >= 4) {
        lastMin = day(); const q = MIN.state().dos[0];
        if (q) { const info = MIN.dossierInfo(q.uid), n = info ? info.opts.length : 0; for (let i = 0; i < n; i++) if (MIN.optCost(q.uid, i) <= money() * .2) { if (MIN.solve(q.uid, i) !== false) alog(info.t + ' → ' + info.opts[i]); break; } }
        if (window.govAct) window.govAct('d');
      }
    } catch (e) { console.error('[batalla] auto', e); } finally { busy = false; }
  }
  setInterval(govern, 500);

  // ---------- Interfaz ----------
  const css = document.createElement('style');
  css.textContent = `.bt{background:linear-gradient(#10160f,#080b09);border:2px solid #854d0e;border-radius:12px;padding:12px;margin-bottom:12px;color:#e2e8f0}
  .bt h3{margin:0;font-size:20px;color:#fbbf24}.bt-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.bt-chip{background:#0f172a;border:1px solid #334155;border-radius:8px;padding:5px 10px;font-size:11px;color:#94a3b8}.bt-chip b{display:block;font-size:15px;color:#f8fafc}
  .bt-main{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);gap:10px;margin-top:10px}@media(max-width:900px){.bt-main{grid-template-columns:1fr}}
  .bt svg.bt-map{width:100%;height:auto;display:block;border-radius:8px;background:#1a2418;border:1px solid #3f3f2a}
  .bt-btn{background:#1e293b;border:1px solid #475569;color:#f1f5f9;border-radius:6px;padding:5px 10px;font-size:11px;cursor:pointer;min-height:30px}.bt-btn:hover{border-color:#fbbf24}.bt-btn.on{background:#d9a726;border-color:#d9a726;color:#111}
  .bt-go{background:#b45309;border-color:#fbbf24;font-weight:700;font-size:13px;padding:9px 16px}
  .bt-card{background:#0f172a;border:1px solid #334155;border-radius:10px;padding:10px}.bt-u{display:grid;grid-template-columns:1fr auto auto auto;gap:6px;align-items:center;font-size:12px;margin-top:6px}
  .bt-s{font-size:11px;color:#94a3b8}`;
  document.head.appendChild(css);

  function battleModel() {
    const w = WAR(); if (!w || !w.bf) return null; const bf = w.bf, c = enemy(w), n = bf.fronts.length;
    return { n, seed: 'bt' + w.id + ':' + bf.start, sea: bf.fronts.some(f => f.ter === 'costa'), fx: bf.fronts.map(f => 450 + f.p * 3.8), dir: bf.fronts.map(f => f.d),
      my: bf.fronts.map(f => f.u.inf + f.u.arm * 2 + f.u.air), en: bf.fronts.map(f => f.e), tk: bf.fronts.map(f => f.u.arm), tke: bf.fronts.map(f => Math.round(f.e / 8)),
      air: clamp(bf.fronts.reduce((s, f) => s + f.u.air, 0) / 3 + .25, 0, 1), aire: clamp((c.s || 35) / 100, .15, .6), int: bf.fronts.map(f => (f.post === 'all' ? 1.7 : f.post === 'def' ? .8 : 1.1) + Math.min(.8, Math.abs(f.d) * .4)),
      heat: Math.min(1.5, Math.abs(w.prog || 0) / 60), names: bf.fronts.map(f => f.n), own: nation(), foe: c.n, sel: bf.fronts.findIndex(f => f.k === SEL),
      onsel: i => { const f = bf.fronts[i]; if (f) api.sel(f.k); } };
  }
  function battleSvg(w, bf) {
    if (window.CAMPO) { CAMPO.src('bt', battleModel); return CAMPO.html('bt'); }
    return '';
  }
  function miniMap(w, bf) {
    const g = geo(); if (!g.length) return '';
    return `<svg viewBox="0 0 500 400" style="width:100%;max-height:230px;background:#0b1220;border-radius:8px">${g.map(r => { const f = bf.fronts.find(z => z.r === r.id); return `<path d="${r.d}" fill="${f ? (f.p > 15 ? '#047857' : f.p < -15 ? '#b91c1c' : '#b45309') : '#334155'}" stroke="#0f172a" stroke-width="1"${f ? ` onclick="BAT.sel('${f.k}')" style="cursor:pointer"` : ''}><title>${esc(r.n)}</title></path>`; }).join('')}${bf.fronts.map(f => { const r = g.find(z => z.id === f.r); return r ? `<circle cx="${r.x}" cy="${r.y}" r="${SEL === f.k ? 11 : 7}" fill="#fde047" stroke="#7f1d1d" stroke-width="3"/>` : ''; }).join('')}</svg>`;
  }
  function frontCard(w, bf) {
    const f = frontOf(bf, SEL) || bf.fronts[0]; SEL = f.k; const o = odds(w, f), ps = D.ps[f.k] || f.post;
    const rows = UK.map(t => { const n = ((D.mv[f.k] || {})[t]) || 0; return `<div class="bt-u"><span><i class="fa-solid ${U[t].ic}"></i> ${U[t].n}: <b>${f.u[t]}</b>${n ? ` <b style="color:${n > 0 ? '#34d399' : '#f87171'}">${n > 0 ? '+' : ''}${n}</b>` : ''}<span class="bt-s"> · reserva ${resLeft(bf, t)}</span></span><button type="button" class="bt-btn" onclick="BAT.dm('${f.k}','${t}',-1)">−1</button><button type="button" class="bt-btn" onclick="BAT.dm('${f.k}','${t}',1)">+1</button><span class="bt-s">${fmt(cost(t, 'dep'))} M€</span></div>`; }).join('');
    return `<div class="bt-card"><b style="color:#fbbf24">${esc(f.n)}</b><div class="bt-s"><i class="fa-solid ${TER[f.ter].ic}"></i> ${TER[f.ter].n}: ${TER[f.ter].h}</div>
      <div class="bt-s">Correlación de fuerzas: <b style="color:${o > 1.15 ? '#34d399' : o < .87 ? '#f87171' : '#fbbf24'}">${o.toFixed(2)} a 1</b></div>${rows}
      <div class="bt-row" style="margin-top:8px">${Object.keys(POST).map(k => `<button type="button" class="bt-btn${ps === k ? ' on' : ''}" title="${POST[k].h}" onclick="BAT.dp('${f.k}','${k}')"><i class="fa-solid ${POST[k].ic}"></i> ${POST[k].n}</button>`).join('')}</div><div class="bt-s">${POST[ps].h}</div></div>`;
  }
  function view(w) {
    const bf = init(w), c = enemy(w), key = w.id + ':' + bf.start; if (DKEY !== key) { DKEY = key; blank(); }
    const g = mean(bf), dep = deployed(bf), total = bill(D), win = bf.fronts.filter(f => f.p > 15).length, lose = bf.fronts.filter(f => f.p < -15).length;
    const chip = (l, v, col) => `<div class="bt-chip">${l}<b${col ? ` style="color:${col}"` : ''}>${v}</b></div>`;
    const rec = UK.map(t => `<div class="bt-u"><span><i class="fa-solid ${U[t].ic}"></i> ${U[t].n} <span class="bt-s">${fmt(cost(t, 'rec'))} M€ · ${U[t].d} d</span>${D.rc[t] ? ` <b style="color:#34d399">+${D.rc[t]}</b>` : ''}</span><button type="button" class="bt-btn" onclick="BAT.dr('${t}',-1)">−1</button><button type="button" class="bt-btn" onclick="BAT.dr('${t}',1)">+1</button><span></span></div>`).join('');
    return `<div class="bt font-hoi-tech" id="bt-root"><div class="bt-row" style="justify-content:space-between"><h3 class="font-hoi-header"><i class="fa-solid fa-map-location-dot"></i> CAMPO DE BATALLA · ${esc(nation())} vs ${esc(c.n)}</h3><span class="bt-s">Día ${day() - w.start} de guerra · ganas en ${win} frente(s), pierdes en ${lose}</span></div>
      <div class="bt-row" style="margin-top:8px">${chip('GUERRA GLOBAL', (g > 0 ? '+' : '') + Math.round(g) + ' / ±60', g >= 0 ? '#34d399' : '#f87171')}${chip('TESORERÍA', fmt(money()) + ' M€')}${chip('COSTE DE TROPAS / 10 días', fmt(upkeep(bf)) + ' M€', '#fbbf24')}${chip('SUMINISTROS', Math.round(w.sup) + ' %', w.sup < 25 ? '#f87171' : '')}${chip('EN RESERVA', bf.res.inf + ' inf · ' + bf.res.arm + ' bld · ' + bf.res.air + ' air')}${chip('DESPLEGADAS', dep.inf + ' · ' + dep.arm + ' · ' + dep.air)}${chip('UNIDADES PERDIDAS', (bf.dead.inf + bf.dead.arm + bf.dead.air) + ' vs ' + bf.edead + ' enemigas')}</div>
      <div class="bt-s" style="margin-top:6px">Ganas la guerra si el promedio de los frentes llega a +60; la pierdes si cae a −60. Toca un frente para darle órdenes.</div>
      <div class="bt-main"><div>${battleSvg(w, bf)}</div><div style="display:flex;flex-direction:column;gap:8px">${frontCard(w, bf)}${miniMap(w, bf)}</div></div>
      <div class="bt-card" style="margin-top:10px;border-color:#fbbf24"><b>ORDEN EN PREPARACIÓN</b><div style="font-size:12px;margin:4px 0">${empty() ? '<span class="bt-s">Nada todavía.</span>' : esc(describe(sanitize(D)))}</div>
        <div class="bt-row"><button type="button" class="bt-btn bt-go" onclick="BAT.send()"><i class="fa-solid fa-paper-plane"></i> ${joint() ? 'Proponer la orden (necesita el visto bueno de todos)' : 'Dar la orden'}</button><button type="button" class="bt-btn" onclick="BAT.clear()">Descartar</button><span class="bt-s">Coste inmediato: <b style="color:${total > money() ? '#f87171' : '#fbbf24'}">${fmt(total)} M€</b></span></div>
        ${joint() ? '<div class="bt-s" style="margin-top:4px">Si alguien no está de acuerdo o no contesta, la orden se pierde, no se vuelve a preguntar y el país lo paga.</div>' : ''}</div>
      <div class="bt-main"><div class="bt-card"><b>RECLUTAR Y FINANCIAR</b>${rec}<div class="bt-row" style="margin-top:8px"><button type="button" class="bt-btn${D.bond ? ' on' : ''}" ${day() < bf.bond ? 'disabled' : ''} onclick="BAT.dbond()"><i class="fa-solid fa-money-bill-trend-up"></i> Bonos de guerra +${fmt(bondAmount())} M€ (más deuda)${day() < bf.bond ? ' · en ' + (bf.bond - day()) + ' d' : ''}</button></div>${bf.rec.length ? '<div class="bt-s">Instruyéndose: ' + bf.rec.map(x => x.n + ' ' + U[x.t].n.toLowerCase() + ' (' + Math.max(0, x.eta - day()) + ' d)').join(', ') + '</div>' : ''}</div>
        <div class="bt-card"><b>DESPACHO DE GUERRA</b>${bf.log.slice(0, 6).map(t => `<div class="bt-s">${esc(t)}</div>`).join('')}</div></div>
      <div class="bt-card" style="margin-top:10px"><div class="bt-row" style="justify-content:space-between"><b><i class="fa-solid fa-robot"></i> GOBIERNO AUTOMÁTICO: ${W().auto !== false ? '<span style="color:#34d399">ACTIVADO</span>' : '<span style="color:#f87171">desactivado</span>'}</b><button type="button" class="bt-btn" onclick="BAT.sendAuto()">${W().auto !== false ? 'Quiero decidirlo yo' : 'Activar'}</button></div><div class="bt-s">Mientras dura la guerra, el resto del Gobierno resuelve eventos, noticias, carteras, expedientes y presupuestos. Tú, al frente.</div>${(W().alog || []).slice(0, 4).map(t => `<div class="bt-s">• ${esc(t)}</div>`).join('')}</div></div>`;
  }

  window.BATTLE = true;
  const _rtc = renderTabContent;
  renderTabContent = function () {
    const out = _rtc.apply(this, arguments), w = WAR();
    if (gameState.activeTab !== 'war' || !w || (W().pane || 'op') !== 'op') return out;
    try { return view(w) + out; } catch (e) { console.error('[batalla]', e); return out; }
  };
  // al estallar la guerra se abre el campo de batalla
  let seen = '';
  setInterval(() => {
    const w = gameState && gameState.step === 4 && WAR(); if (!w) { seen = ''; return; }
    const k = w.id + ':' + w.start; if (k === seen || document.getElementById('xm-modal')) return;
    seen = k; if (!guest()) { init(w); W().pane = 'op'; if (W().auto == null) W().auto = true; }
    gameState.activeTab = 'war'; render();
  }, 600);
  const _op = window.warOp;
  window.warOp = function () {
    const w = WAR(), p0 = w ? w.prog : 0, r = _op.apply(this, arguments), n = WAR();
    if (n && n.bf) { const dp = (n.prog - p0) * .6; if (dp) { n.bf.fronts.forEach(f => f.p = clamp(f.p + dp, -100, 100)); n.prog = clamp(mean(n.bf) / .6, -100, 100); n.bf.last = n.prog; if (!document.getElementById('xm-modal')) render(); } }
    return r;
  };
  const _t = gameTick;
  gameTick = function () {
    const b = day(); _t.apply(this, arguments);
    if (day() !== b && gameState.step === 4 && !guest()) { const w = WAR(); if (w) { try { step(w); if (gameState.activeTab === 'war' && !document.getElementById('xm-modal')) render(); } catch (e) { console.error('[batalla]', e); } } }
  };
})();
