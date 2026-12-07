/* CAMPO.JS — Campo de batalla animado para MONCLOA STRATEGY.
   Dibuja en un canvas un frente de guerra «visto desde el aire»: terreno con campos, bosques, río, carreteras y pueblos;
   soldados que corren, se cubren, disparan y caen; tanques, artillería, aviones y bombas; humo, fuego y cráteres que
   se quedan marcados. El frente avanza o retrocede según el resultado real de la guerra.
   Uso: CAMPO.src(id, () => modelo)  y  CAMPO.html(id)  (ver frente.js y batalla.js).
   modelo = { n, fx:[x 0..900 por sector], dir:[], my:[], en:[], tk:[], tke:[], air, aire, sel, names:[], own, foe, seed, fx:bool, onsel:fn } */
(function () {
  'use strict';
  const Wd = 900, Hd = 420, S = 1.5;
  const srcs = {}, scenes = new Map();
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const R = Math.random, TAU = Math.PI * 2;
  const rnd = (a, b) => a + R() * (b - a);
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function hash(s) { let h = 2166136261; s = String(s || 'x'); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.round(w * S); c.height = Math.round(h * S); const x = c.getContext('2d'); x.scale(S, S); return [c, x]; };

  /* ---------- terreno ---------- */
  function buildTerrain(seed, sea) {
    const r = rng(seed), [T, g] = mk(Wd, Hd);
    // ruido de valor en tres escalas
    const gw = 150, gh = 70, [N, ng] = (() => { const c = document.createElement('canvas'); c.width = gw; c.height = gh; return [c, c.getContext('2d')]; })();
    const lat = (w, h) => { const a = []; for (let i = 0; i <= w; i++) { a[i] = []; for (let j = 0; j <= h; j++) a[i][j] = r(); } return a; };
    const L = [[lat(9, 5), .5], [lat(22, 11), .3], [lat(55, 26), .2]];
    const samp = (l, x, y, w, h) => { const fx = x / gw * w, fy = y / gh * h, i = Math.floor(fx), j = Math.floor(fy), tx = fx - i, ty = fy - j, s = t => t * t * (3 - 2 * t); const a = l[i][j], b = l[i + 1][j], c = l[i][j + 1], d = l[i + 1][j + 1]; return (a + (b - a) * s(tx)) * (1 - s(ty)) + (c + (d - c) * s(tx)) * s(ty); };
    const img = ng.createImageData(gw, gh), pal = [[63, 86, 44], [84, 108, 56], [112, 126, 66], [138, 128, 82], [120, 100, 68]];
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
      const v = clamp(samp(L[0][0], x, y, 9, 5) * L[0][1] + samp(L[1][0], x, y, 22, 11) * L[1][1] + samp(L[2][0], x, y, 55, 26) * L[2][1], 0, .999), k = v * (pal.length - 1), i = Math.floor(k), t = k - i, p = pal[i], q = pal[i + 1], o = (y * gw + x) * 4;
      img.data[o] = p[0] + (q[0] - p[0]) * t; img.data[o + 1] = p[1] + (q[1] - p[1]) * t; img.data[o + 2] = p[2] + (q[2] - p[2]) * t; img.data[o + 3] = 255;
    }
    ng.putImageData(img, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(N, 0, 0, Wd, Hd);
    // campos de cultivo
    for (let k = 0; k < 46; k++) {
      const x = r() * Wd, y = r() * Hd, w = 30 + r() * 70, h = 18 + r() * 40, a = (r() - .5) * .25, tone = r(), col = tone < .33 ? '150,160,70' : tone < .66 ? '170,150,80' : '90,125,60';
      g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = `rgba(${col},.42)`; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(40,50,25,.22)'; g.lineWidth = .6;
      for (let s = 3; s < h; s += 3.2) { g.beginPath(); g.moveTo(0, s); g.lineTo(w, s); g.stroke(); }
      g.strokeStyle = 'rgba(30,40,20,.35)'; g.lineWidth = 1; g.strokeRect(0, 0, w, h); g.restore();
    }
    // cerros (sombreado suave)
    for (let k = 0; k < 7; k++) { const x = r() * Wd, y = r() * Hd, rr = 40 + r() * 70, gr = g.createRadialGradient(x - rr * .2, y - rr * .2, 2, x, y, rr); gr.addColorStop(0, 'rgba(190,170,110,.28)'); gr.addColorStop(.7, 'rgba(60,50,30,.12)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, rr, 0, TAU); g.fill(); }
    // río
    let rx = 200 + r() * 500; const pts = []; for (let y = -10; y <= Hd + 10; y += 30) { rx += (r() - .5) * 70; pts.push([clamp(rx, 120, 780), y]); }
    const curve = () => { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length - 1; i++) { const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2; g.quadraticCurveTo(pts[i][0], pts[i][1], mx, my); } g.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]); };
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = 'rgba(70,90,45,.9)'; g.lineWidth = 17; curve(); g.stroke(); g.strokeStyle = '#5b7f93'; g.lineWidth = 11; curve(); g.stroke(); g.strokeStyle = '#7fa5b9'; g.lineWidth = 5; curve(); g.stroke();
    // carreteras (con puentes sobre el río)
    for (let k = 0; k < 2; k++) {
      const y0 = 70 + k * 190 + r() * 40; g.strokeStyle = 'rgba(60,50,35,.55)'; g.lineWidth = 5; g.beginPath(); g.moveTo(-10, y0);
      for (let x = 0; x <= Wd + 40; x += 90) g.lineTo(x, y0 + Math.sin(x / 130 + k * 2) * 26); g.stroke();
      g.strokeStyle = 'rgba(190,170,125,.85)'; g.lineWidth = 3; g.beginPath(); g.moveTo(-10, y0); for (let x = 0; x <= Wd + 40; x += 90) g.lineTo(x, y0 + Math.sin(x / 130 + k * 2) * 26); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = .7; g.setLineDash([6, 8]); g.beginPath(); g.moveTo(-10, y0); for (let x = 0; x <= Wd + 40; x += 90) g.lineTo(x, y0 + Math.sin(x / 130 + k * 2) * 26); g.stroke(); g.setLineDash([]);
    }
    // bosques
    for (let k = 0; k < 16; k++) {
      const cx = r() * Wd, cy = r() * Hd, n = 18 + Math.floor(r() * 26), sp = 14 + r() * 22;
      for (let i = 0; i < n; i++) { const a = r() * TAU, d = Math.sqrt(r()) * sp * 1.7, x = cx + Math.cos(a) * d * 1.4, y = cy + Math.sin(a) * d, rr = 3.4 + r() * 4.2; g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.arc(x + 2.5, y + 3, rr, 0, TAU); g.fill(); g.fillStyle = r() < .5 ? '#2f4d2c' : '#3a5a31'; g.beginPath(); g.arc(x, y, rr, 0, TAU); g.fill(); g.fillStyle = 'rgba(150,190,100,.3)'; g.beginPath(); g.arc(x - rr * .3, y - rr * .3, rr * .55, 0, TAU); g.fill(); }
    }
    // pueblos
    const roofs = ['#8c4a3a', '#a09384', '#6f5b48', '#9a5a40', '#7d7a74'];
    for (let k = 0; k < 7; k++) {
      const cx = 60 + r() * (Wd - 120), cy = 30 + r() * (Hd - 60), n = 7 + Math.floor(r() * 11);
      g.fillStyle = 'rgba(160,140,100,.35)'; g.beginPath(); g.ellipse(cx, cy, 34, 22, 0, 0, TAU); g.fill();
      for (let i = 0; i < n; i++) { const x = cx + (r() - .5) * 56, y = cy + (r() - .5) * 34, w = 6 + r() * 7, h = 5 + r() * 5; g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(x + 2, y + 2.5, w, h); g.fillStyle = roofs[Math.floor(r() * roofs.length)]; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(x, y, w, 1.5); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = .6; g.strokeRect(x, y, w, h); }
    }
    // mar en el flanco costero
    if (sea) {
      const y0 = Hd - 58; g.beginPath(); g.moveTo(0, Hd); g.lineTo(0, y0);
      for (let x = 0; x <= Wd; x += 30) g.lineTo(x, y0 + Math.sin(x / 55) * 9 + Math.sin(x / 23) * 4); g.lineTo(Wd, Hd); g.closePath();
      const gr = g.createLinearGradient(0, y0 - 10, 0, Hd); gr.addColorStop(0, '#4f93a8'); gr.addColorStop(.25, '#2f6b86'); gr.addColorStop(1, '#173d57'); g.fillStyle = gr; g.fill();
      g.strokeStyle = 'rgba(235,225,190,.85)'; g.lineWidth = 3; g.beginPath(); for (let x = 0; x <= Wd; x += 30) { const y = y0 + Math.sin(x / 55) * 9 + Math.sin(x / 23) * 4; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
    }
    // grano de película y rejilla muy tenue
    g.fillStyle = 'rgba(0,0,0,.035)'; for (let i = 0; i < 1800; i++) g.fillRect(r() * Wd, r() * Hd, 1, 1);
    return T;
  }

  /* ---------- escena ---------- */
  function newScene(id, m) {
    const seed = hash(m.seed || id), [D, dg] = mk(Wd, Hd);
    return { id, seed, n: m.n, T: buildTerrain(seed, !!m.sea), D, dg, ag: [], tk: [], wr: [], sh: [], pl: [], pa: [], fx: [], t: 0, shake: 0, tArty: 2, tAir: 4, spawnT: [], pop: null, kills: [0, 0], init: false, sea: !!m.sea, cv: null, ctx: null, hov: -1 };
  }
  function bind(sc, cv) {
    if (sc.cv === cv) return;
    sc.cv = cv; cv.width = Math.round(Wd * S); cv.height = Math.round(Hd * S); sc.ctx = cv.getContext('2d');
  }
  const front = (sc, i) => (sc.fx[i] == null ? 450 : sc.fx[i]) + Math.sin(sc.t * .8 + i * 1.7) * 3.5;
  const band = (sc, i) => { const h = Hd / sc.n; return [i * h + 10, (i + 1) * h - (sc.sea && i === sc.n - 1 ? 74 : 10)]; };

  function spawnAgent(sc, s, i, atEdge) {
    const [y0, y1] = band(sc, i), a = { s, i, x: 0, y: rnd(y0, y1), d: 8 + R() * 64, st: 'run', t: R() * 5, cd: rnd(.3, 2), vis: 1, kneel: R() < .35, sp: rnd(.8, 1.2), flash: 0, ret: false, ph: R() * 6 };
    const fx = front(sc, i); a.x = atEdge ? (s ? Wd + 8 : -8) : (s ? fx + a.d : fx - a.d) + rnd(-12, 12);
    sc.ag.push(a); return a;
  }
  function spawnTank(sc, s, i, atEdge) {
    const [y0, y1] = band(sc, i), fx = front(sc, i), d = 90 + R() * 40;
    const k = { s, i, x: atEdge ? (s ? Wd + 20 : -20) : (s ? fx + d : fx - d), y: rnd(y0 + 8, y1 - 8), d, tur: s ? Math.PI : 0, cd: rnd(1.5, 4), rec: 0, hp: 3, st: 'run', ph: R() * 6 };
    sc.tk.push(k);
  }
  const alive = (sc, s, i) => sc.ag.filter(a => a.s === s && a.i === i && a.st !== 'dead' && !a.ret).length;

  /* ---------- partículas ---------- */
  function P(sc, o) { if (sc.pa.length > 520) sc.pa.splice(0, 40); sc.pa.push(Object.assign({ t: 0, life: 1, x: 0, y: 0, vx: 0, vy: 0 }, o)); }
  function crater(sc, x, y, r) {
    const g = sc.dg, gr = g.createRadialGradient(x, y, 0, x, y, r * 1.5);
    gr.addColorStop(0, 'rgba(25,15,8,.85)'); gr.addColorStop(.55, 'rgba(45,32,18,.6)'); gr.addColorStop(.85, 'rgba(110,90,60,.28)'); gr.addColorStop(1, 'rgba(110,90,60,0)');
    g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, r * 1.5, r * 1.2, 0, 0, TAU); g.fill();
    g.fillStyle = 'rgba(0,0,0,.12)'; for (let i = 0; i < 6; i++) { g.fillRect(x + rnd(-r * 2.2, r * 2.2), y + rnd(-r * 1.8, r * 1.8), 1.4, 1.4); }
  }
  function body(sc, a) {
    const g = sc.dg; g.save(); g.translate(a.x, a.y); g.rotate(rnd(-1, 1) + (a.s ? 0 : Math.PI)); g.fillStyle = a.s ? 'rgba(90,40,36,.9)' : 'rgba(40,70,48,.9)'; g.fillRect(-4, -1.4, 7, 2.8); g.fillStyle = 'rgba(25,25,25,.9)'; g.beginPath(); g.arc(3.8, 0, 1.6, 0, TAU); g.fill();
    g.fillStyle = 'rgba(120,20,20,.45)'; g.beginPath(); g.arc(-1, 0, 2.6, 0, TAU); g.fill(); g.restore();
  }
  function boom(sc, x, y, size, fxOn) {
    size = size || 1; crater(sc, x, y, 6 * size + 2);
    P(sc, { k: 'fl', x, y, life: .16, r: 14 * size });
    for (let i = 0; i < 5 + size * 3; i++) P(sc, { k: 'fb', x: x + rnd(-4, 4) * size, y: y + rnd(-4, 4) * size, vx: rnd(-26, 26) * size, vy: rnd(-34, -6) * size, life: rnd(.3, .6), r: rnd(4, 8) * size });
    if (fxOn !== false) for (let i = 0; i < 4 + size * 3; i++) P(sc, { k: 'sm', x: x + rnd(-6, 6) * size, y: y + rnd(-3, 3), vx: rnd(-8, 12), vy: rnd(-22, -8), life: rnd(1.8, 3.6), r: rnd(5, 9) * size, g: rnd(8, 16) });
    for (let i = 0; i < 8 * size; i++) { const a = R() * TAU, v = rnd(40, 130) * size; P(sc, { k: 'sp', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, life: rnd(.25, .6) }); }
    P(sc, { k: 'ring', x, y, life: .5, r: 22 * size });
    sc.shake = Math.min(5, sc.shake + .6 * size);
  }
  function hurt(sc, x, y, rad, side) {   // mata a los soldados de «side» dentro del radio
    sc.ag.forEach(a => { if (a.st !== 'dead' && (side == null || a.s === side) && (a.x - x) ** 2 + (a.y - y) ** 2 < rad * rad && R() < .85) die(sc, a, true); });
  }
  function die(sc, a, blast) {
    if (a.st === 'dead') return; a.st = 'dead'; a.t = 0; a.fly = blast ? 1 : 0; a.vx = blast ? rnd(-30, 30) : 0; a.vy = blast ? rnd(-30, 10) : 0; sc.kills[a.s]++;
    P(sc, { k: 'blood', x: a.x, y: a.y, life: .5 });
  }
  function shoot(sc, x, y, tx, ty, col, dur) { P(sc, { k: 'tr', x, y, tx, ty, life: dur || .12, col: col || '#fde68a' }); }

  /* ---------- actualización ---------- */
  function strengthFactor(m, i, s) {
    const push = clamp((m.dir[i] || 0) / 1.1, -1, 1);
    return clamp(1 + (s ? -push : push) * .9, .35, 2.3);
  }
  function manage(sc, m, dt) {
    const n = sc.n;
    if (!sc.init) {
      sc.init = true;
      for (let i = 0; i < n; i++) for (let s = 0; s < 2; s++) { const c = clamp(Math.round(4 + (s ? m.en : m.my)[i] * 1.6), 4, 16); for (let k = 0; k < c; k++) spawnAgent(sc, s, i, false); const tn = clamp(Math.round((s ? m.tke : m.tk)[i] || 0), 0, 2); for (let k = 0; k < tn; k++) spawnTank(sc, s, i, false); }
    }
    for (let i = 0; i < n; i++) for (let s = 0; s < 2; s++) {
      const key = i * 2 + s; sc.spawnT[key] = (sc.spawnT[key] || 0) - dt; if (sc.spawnT[key] > 0) continue; sc.spawnT[key] = rnd(.5, 1.1);
      const want = clamp(Math.round(4 + (s ? m.en : m.my)[i] * 1.6), 4, 16), have = alive(sc, s, i);
      if (have < want) spawnAgent(sc, s, i, true); else if (have > want + 1) { const c = sc.ag.find(a => a.s === s && a.i === i && a.st !== 'dead' && !a.ret); if (c) c.ret = true; }
      const wt = clamp(Math.round((s ? m.tke : m.tk)[i] || 0), 0, 2), ht = sc.tk.filter(k => k.s === s && k.i === i && k.st !== 'dead').length;
      if (ht < wt && R() < .25) spawnTank(sc, s, i, true);
    }
  }
  function update(sc, m, dt) {
    const fxOn = m.fxOn !== false, n = sc.n;
    // soldados
    for (const a of sc.ag) {
      a.t += dt; a.flash = Math.max(0, a.flash - dt);
      if (a.st === 'dead') { if (a.fly) { a.x += a.vx * dt; a.y += a.vy * dt; a.vx *= .9; a.vy *= .9; } continue; }
      const fx = front(sc, a.i), push = clamp((m.dir[a.i] || 0) / 1.1, -1, 1), ownPush = a.s ? -push : push;
      let ideal = a.s ? fx + Math.max(5, a.d + 30 * (-ownPush) * -1 * 0 + 30 * push) : fx - Math.max(5, a.d - 30 * push);
      if (a.s === 1) ideal = fx + Math.max(5, a.d + 30 * push); else ideal = fx - Math.max(5, a.d - 30 * push);
      if (a.ret) ideal = a.s ? Wd + 30 : -30;
      const dx = ideal - a.x, adx = Math.abs(dx), sp = 34 * a.sp * (1 + Math.abs(push) * .45) * (a.ret ? 1.3 : 1);
      if (adx > 4) { a.st = 'run'; a.x += Math.sign(dx) * Math.min(adx, sp * dt); a.y += Math.sin(a.t * 3 + a.ph) * 6 * dt; } else { a.st = 'hold'; a.y += Math.sin(a.t * .7 + a.ph) * 1.2 * dt; }
      const [y0, y1] = band(sc, a.i); a.y = clamp(a.y, y0 - 4, y1 + 4);
      if (a.ret && (a.x < -20 || a.x > Wd + 20)) { a.st = 'dead'; a.t = 9; a.gone = 1; continue; }
      // dispara
      a.cd -= dt * (m.int ? m.int[a.i] || 1 : 1) * (a.st === 'run' ? .6 : 1);
      if (a.cd <= 0 && !a.ret) {
        a.cd = rnd(.7, 2.2);
        let best = null, bd = 1e9; for (let k = 0; k < 8; k++) { const o = sc.ag[Math.floor(R() * sc.ag.length)]; if (!o || o.s === a.s || o.st === 'dead' || Math.abs(o.i - a.i) > 1) continue; const d = Math.abs(o.x - a.x); if (d < 260 && d < bd) { bd = d; best = o; } }
        if (best) {
          const dirx = best.x > a.x ? 1 : -1; a.flash = .08; a.face = dirx;
          const hit = R() < .07 * strengthFactor(m, a.i, a.s) * (a.st === 'run' ? .5 : 1) * (best.kneel ? .75 : 1);
          shoot(sc, a.x + dirx * 7, a.y - 7, best.x + (hit ? 0 : rnd(-14, 14)), best.y - 5 + (hit ? 0 : rnd(-8, 8)));
          P(sc, { k: 'mf', x: a.x + dirx * 8, y: a.y - 7, life: .07, r: 3.2 });
          if (hit) die(sc, best, false); else if (R() < .4) P(sc, { k: 'dust', x: best.x + rnd(-14, 14), y: best.y + rnd(-6, 6), life: .4, r: 2.4 });
        }
      }
    }
    for (let i = sc.ag.length - 1; i >= 0; i--) { const a = sc.ag[i]; if (a.st === 'dead' && (a.gone || a.t > (a.fly ? .9 : 1.1))) { if (!a.gone) body(sc, a); sc.ag.splice(i, 1); } }
    // tanques
    for (const k of sc.tk) {
      k.ph += dt; k.rec = Math.max(0, k.rec - dt * 6);
      if (k.st === 'dead') continue;
      const fx = front(sc, k.i), push = clamp((m.dir[k.i] || 0) / 1.1, -1, 1), ideal = k.s ? fx + k.d + 30 * push : fx - k.d + 30 * push, dx = ideal - k.x;
      if (Math.abs(dx) > 3) { k.x += Math.sign(dx) * Math.min(Math.abs(dx), 16 * dt); if (R() < dt * 3) P(sc, { k: 'dust', x: k.x - Math.sign(dx) * 12, y: k.y + rnd(-4, 4), life: .7, r: 3.2 }); }
      k.cd -= dt;
      if (k.cd <= 0) {
        k.cd = rnd(2.4, 5); let tg = null; const foes = sc.tk.filter(o => o.s !== k.s && o.st !== 'dead' && Math.abs(o.i - k.i) <= 1);
        if (foes.length && R() < .4) { const o = foes[Math.floor(R() * foes.length)]; tg = { x: o.x, y: o.y, t: o }; }
        else { const cs = sc.ag.filter(o => o.s !== k.s && o.st !== 'dead' && Math.abs(o.i - k.i) <= 1); if (cs.length) { const o = cs[Math.floor(R() * cs.length)]; tg = { x: o.x, y: o.y }; } }
        if (tg) {
          k.tur = Math.atan2(tg.y - k.y, tg.x - k.x); k.rec = 1; const ux = Math.cos(k.tur), uy = Math.sin(k.tur);
          P(sc, { k: 'fl', x: k.x + ux * 16, y: k.y + uy * 16, life: .12, r: 9 }); P(sc, { k: 'sm', x: k.x + ux * 17, y: k.y + uy * 17, vx: ux * 8, vy: uy * 8 - 4, life: 1.2, r: 4, g: 8 });
          shoot(sc, k.x + ux * 16, k.y + uy * 16, tg.x, tg.y, '#fff3b0', .18);
          setTimeout(() => {
            if (!sc.ag) return; boom(sc, tg.x, tg.y, .8, fxOn); hurt(sc, tg.x, tg.y, 16, null);
            if (tg.t && tg.t.st !== 'dead' && R() < .35) { tg.t.hp--; if (tg.t.hp <= 0) { tg.t.st = 'dead'; boom(sc, tg.t.x, tg.t.y, 1.6, fxOn); sc.wr.push({ x: tg.t.x, y: tg.t.y, t: 0, s: tg.t.s }); } }
          }, 180);
        }
      }
    }
    sc.tk = sc.tk.filter(k => k.st !== 'dead');
    // restos ardiendo
    for (let i = sc.wr.length - 1; i >= 0; i--) { const w = sc.wr[i]; w.t += dt; if (fxOn && R() < dt * 14) P(sc, { k: 'sm', x: w.x + rnd(-5, 5), y: w.y - 2, vx: rnd(-3, 6), vy: rnd(-22, -12), life: rnd(1.6, 3), r: rnd(3, 6), g: 9 }); if (R() < dt * 10) P(sc, { k: 'fire', x: w.x + rnd(-6, 6), y: w.y + rnd(-3, 3), vy: -14, life: rnd(.3, .6), r: rnd(2, 4) }); if (w.t > 28) { stampWreck(sc, w); sc.wr.splice(i, 1); } }
    // artillería
    sc.tArty -= dt; if (sc.tArty <= 0 && fxOn) {
      const my = (m.my || []).reduce((a, b) => a + b, 0) + 1, en = (m.en || []).reduce((a, b) => a + b, 0) + 1, s = R() < en / (my + en) ? 1 : 0, i = Math.floor(R() * n), [y0, y1] = band(sc, i), fx = front(sc, i);
      const tx = s ? fx - rnd(10, 130) : fx + rnd(10, 130), ty = rnd(y0 - 6, y1 + 6), sx = s ? Wd - 20 : 20, sy = rnd(20, Hd - 20);
      sc.sh.push({ sx, sy, tx, ty, t: 0, dur: rnd(1, 1.5), s });
      P(sc, { k: 'mf', x: sx, y: sy, life: .1, r: 4 }); sc.tArty = rnd(.55, 1.5) / (1 + (m.heat || 0));
    }
    for (let i = sc.sh.length - 1; i >= 0; i--) { const h = sc.sh[i]; h.t += dt; if (h.t >= h.dur) { boom(sc, h.tx, h.ty, 1.15, fxOn); hurt(sc, h.tx, h.ty, 24, null); sc.sh.splice(i, 1); } }
    // aviones
    sc.tAir -= dt; if (sc.tAir <= 0 && fxOn) {
      sc.tAir = rnd(6, 13); const s = R() < (m.aire || .3) / ((m.air || .5) + (m.aire || .3)) ? 1 : 0, pr = s ? (m.aire || .3) : (m.air || .5);
      if (R() < clamp(pr + .35, 0, 1)) sc.pl.push({ s, x: s ? Wd + 40 : -40, y: rnd(40, Hd - 40), v: rnd(130, 180), bomb: 0, n: 0 });
    }
    for (let i = sc.pl.length - 1; i >= 0; i--) {
      const p = sc.pl[i]; p.x += (p.s ? -1 : 1) * p.v * dt; p.bomb -= dt; if (R() < dt * 30) P(sc, { k: 'sm', x: p.x - (p.s ? -14 : 14), y: p.y, vx: 0, vy: 0, life: 1.6, r: 2.2, g: 3, w: 1 });
      const sec = clamp(Math.floor(p.y / (Hd / n)), 0, n - 1), over = p.s ? p.x < front(sc, sec) : p.x > front(sc, sec);
      if (over && p.bomb <= 0 && p.n < 7 && p.x > 20 && p.x < Wd - 20) { p.bomb = .16; p.n++; sc.sh.push({ sx: p.x, sy: p.y, tx: p.x + (p.s ? -26 : 26), ty: p.y + rnd(-6, 6), t: 0, dur: .55, s: p.s, bomb: 1 }); }
      if (p.x < -80 || p.x > Wd + 80) sc.pl.splice(i, 1);
    }
    // partículas
    for (let i = sc.pa.length - 1; i >= 0; i--) {
      const p = sc.pa[i]; p.t += dt; if (p.t >= p.life) { sc.pa.splice(i, 1); continue; }
      p.x += (p.vx || 0) * dt; p.y += (p.vy || 0) * dt; if (p.k === 'sm') { p.r += (p.g || 6) * dt; p.vx *= .98; } if (p.k === 'sp') { p.vy += 140 * dt; }
    }
    sc.shake *= Math.pow(.02, dt); if (sc.pop) { sc.pop.t += dt; if (sc.pop.t > 2.4) sc.pop = null; }
  }
  function stampWreck(sc, w) { const g = sc.dg; g.save(); g.translate(w.x, w.y); g.fillStyle = 'rgba(15,12,10,.85)'; g.fillRect(-13, -6.5, 26, 13); g.fillStyle = 'rgba(40,36,32,.9)'; g.beginPath(); g.arc(0, 0, 4.5, 0, TAU); g.fill(); g.restore(); }

  /* ---------- dibujo ---------- */
  function drawSoldier(g, a, m) {
    const dirx = a.face || (a.s ? -1 : 1), run = a.st === 'run', sw = run ? Math.sin(a.t * 14 * a.sp + a.ph) * 3 : 0, up = a.kneel && !run ? 3 : 0, col = a.s ? ['#6b3b34', '#4d2622', '#f87171'] : ['#3f6a42', '#27442b', '#34d399'];
    g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(a.x + 2, a.y + 1, 4.2, 1.7, 0, 0, TAU); g.fill();
    g.strokeStyle = '#2a2a24'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(a.x - 1, a.y - 4 + up); g.lineTo(a.x - 1 + sw, a.y); g.moveTo(a.x + 1, a.y - 4 + up); g.lineTo(a.x + 1 - sw, a.y); g.stroke();
    g.fillStyle = col[0]; g.fillRect(a.x - 2.2, a.y - 9.5 + up, 4.4, 5.8); g.fillStyle = col[2]; g.fillRect(a.x - 1, a.y - 8.5 + up, 2, 1.6);
    g.fillStyle = '#d8b48a'; g.beginPath(); g.arc(a.x, a.y - 11 + up, 1.7, 0, TAU); g.fill(); g.fillStyle = col[1]; g.beginPath(); g.arc(a.x, a.y - 11.7 + up, 2, Math.PI, 0); g.fill();
    g.strokeStyle = '#17181a'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(a.x - dirx * 1.5, a.y - 6.5 + up); g.lineTo(a.x + dirx * 7.5, a.y - 8 + up); g.stroke();
  }
  function drawTank(g, k, t) {
    const dirx = k.s ? -1 : 1, bob = Math.sin(k.ph * 8) * .35, col = k.s ? ['#5e403a', '#3c2825', '#f87171'] : ['#445e3c', '#2c4027', '#34d399'];
    g.save(); g.translate(k.x, k.y + bob);
    g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(-12, -5, 27, 14);
    g.fillStyle = '#1b1e1a'; g.fillRect(-13, -8, 26, 4); g.fillRect(-13, 4, 26, 4); g.strokeStyle = '#3a3f37'; g.lineWidth = .8; for (let x = -12; x < 13; x += 3) { g.beginPath(); g.moveTo(x, -8); g.lineTo(x, -4); g.moveTo(x, 4); g.lineTo(x, 8); g.stroke(); }
    g.fillStyle = col[0]; g.fillRect(-11, -5, 23, 10); g.fillStyle = col[1]; g.fillRect(-11, -1, 23, 2);
    g.fillStyle = col[2]; g.fillRect(dirx > 0 ? 8 : -11, -2, 3, 4);
    g.rotate(k.tur); g.fillStyle = '#1a1d19'; g.fillRect(2 - k.rec * 3, -1.3, 15, 2.6); g.fillStyle = col[0]; g.beginPath(); g.ellipse(-1, 0, 6.5, 5, 0, 0, TAU); g.fill(); g.strokeStyle = col[1]; g.lineWidth = 1; g.stroke(); g.fillStyle = col[1]; g.beginPath(); g.arc(-2, 0, 1.8, 0, TAU); g.fill();
    g.restore();
  }
  function drawPlane(g, p) {
    const sh = [[16, 0], [3, -2], [-5, -12], [-9, -12], [-6, -2], [-12, -1], [-14, -5], [-16, -5], [-14, 0]], dir = p.s ? Math.PI : 0;
    const path = (ox, oy) => { g.save(); g.translate(p.x + ox, p.y + oy); g.rotate(dir); g.scale(1.15, 1.15); g.beginPath(); sh.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); for (let i = sh.length - 1; i >= 0; i--) g.lineTo(sh[i][0], -sh[i][1]); g.closePath(); };
    path(16, 26); g.fillStyle = 'rgba(0,0,0,.25)'; g.fill(); g.restore();
    path(0, 0); g.fillStyle = p.s ? '#a8a29e' : '#cbd5e1'; g.fill(); g.strokeStyle = '#475569'; g.lineWidth = .8; g.stroke(); g.fillStyle = p.s ? '#ef4444' : '#38bdf8'; g.beginPath(); g.arc(-4, -7, 1.6, 0, TAU); g.arc(-4, 7, 1.6, 0, TAU); g.fill(); g.fillStyle = 'rgba(30,60,90,.8)'; g.beginPath(); g.ellipse(5, 0, 3.5, 1.6, 0, 0, TAU); g.fill(); g.restore();
  }
  function draw(sc, m) {
    const g = sc.ctx, n = sc.n; g.setTransform(S, 0, 0, S, 0, 0);
    const sx = (R() - .5) * sc.shake, sy = (R() - .5) * sc.shake; g.save(); g.translate(sx, sy);
    g.drawImage(sc.T, 0, 0, Wd, Hd); g.drawImage(sc.D, 0, 0, Wd, Hd);
    // frente
    const pts = [[front(sc, 0), -10]]; for (let i = 0; i < n; i++) pts.push([front(sc, i), (i + .5) * Hd / n]); pts.push([front(sc, n - 1), Hd + 10]);
    const tracePath = () => { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length - 1; i++) { const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2; g.quadraticCurveTo(pts[i][0], pts[i][1], mx, my); } g.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]); };
    tracePath(); g.lineTo(0, Hd + 10); g.lineTo(0, -10); g.closePath(); g.fillStyle = 'rgba(16,185,129,.11)'; g.fill();
    tracePath(); g.lineTo(Wd, Hd + 10); g.lineTo(Wd, -10); g.closePath(); g.fillStyle = 'rgba(220,38,38,.13)'; g.fill();
    // trincheras
    g.lineJoin = 'round'; for (let s = 0; s < 2; s++) { g.strokeStyle = 'rgba(30,22,12,.55)'; g.lineWidth = 2.2; g.beginPath(); for (let i = 0; i < n; i++) { const x = front(sc, i) + (s ? 24 : -24), y = (i + .5) * Hd / n; for (let k = -3; k <= 3; k++) { const yy = y + k * Hd / n / 7, xx = x + (k % 2 ? 3 : -3); (i === 0 && k === -3) ? g.moveTo(xx, yy) : g.lineTo(xx, yy); } } g.stroke(); }
    tracePath(); g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 4.5; g.stroke();
    g.setLineDash([9, 6]); g.lineDashOffset = -sc.t * 12; tracePath(); g.strokeStyle = '#fbbf24'; g.lineWidth = 2.2; g.shadowColor = '#f59e0b'; g.shadowBlur = 8; g.stroke(); g.shadowBlur = 0; g.setLineDash([]);
    // restos y sombras de proyectiles
    sc.wr.forEach(w => { g.fillStyle = '#16130f'; g.fillRect(w.x - 13, w.y - 6.5, 26, 13); g.fillStyle = '#2b2722'; g.beginPath(); g.arc(w.x, w.y, 4.5, 0, TAU); g.fill(); });
    // unidades por profundidad
    const list = sc.ag.concat(sc.tk).sort((a, b) => a.y - b.y);
    list.forEach(u => {
      if (u.ret === undefined && u.tur !== undefined) { drawTank(g, u); return; }
      if (u.st === 'dead') { const f = clamp(u.t / (u.fly ? .9 : 1.1), 0, 1); g.save(); g.globalAlpha = 1 - f * .3; g.translate(u.x, u.y); g.rotate((u.s ? -1 : 1) * f * 1.45); g.translate(-u.x, -u.y); drawSoldier(g, Object.assign({}, u, { st: 'hold' })); g.restore(); return; }
      drawSoldier(g, u, m);
    });
    // proyectiles de artillería y bombas
    sc.sh.forEach(h => {
      const u = h.t / h.dur, x = h.sx + (h.tx - h.sx) * u, y = h.sy + (h.ty - h.sy) * u, hh = h.bomb ? (1 - u) * 26 : Math.sin(Math.PI * u) * 85;
      g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(x, y, 2.4, 1.2, 0, 0, TAU); g.fill();
      g.fillStyle = h.bomb ? '#27272a' : '#e5e7eb'; g.beginPath(); g.arc(x, y - hh, h.bomb ? 2.3 : 1.7, 0, TAU); g.fill();
      if (!h.bomb) { g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y - hh); g.lineTo(x - (h.tx - h.sx) * .02, y - hh + 3); g.stroke(); }
    });
    // partículas
    sc.pa.forEach(p => {
      const u = p.t / p.life, a = 1 - u;
      if (p.k === 'sm') { g.fillStyle = p.w ? `rgba(240,240,240,${.28 * a})` : `rgba(45,42,40,${.5 * a})`; g.beginPath(); g.arc(p.x, p.y, p.r, 0, TAU); g.fill(); }
      else if (p.k === 'dust') { g.fillStyle = `rgba(170,150,110,${.4 * a})`; g.beginPath(); g.arc(p.x, p.y, p.r + u * 4, 0, TAU); g.fill(); }
      else if (p.k === 'blood') { g.fillStyle = `rgba(150,20,20,${.55 * a})`; g.beginPath(); g.arc(p.x, p.y, 2 + u * 3, 0, TAU); g.fill(); }
      else if (p.k === 'ring') { g.strokeStyle = `rgba(255,240,200,${.45 * a})`; g.lineWidth = 1.5; g.beginPath(); g.arc(p.x, p.y, p.r * u, 0, TAU); g.stroke(); }
      else if (p.k === 'sp') { g.strokeStyle = `rgba(255,${160 + Math.round(80 * a)},60,${a})`; g.lineWidth = 1; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * .035, p.y - p.vy * .035); g.stroke(); }
      else if (p.k === 'tr') { const a0 = clamp(u * 1.8 - .4, 0, 1), a1 = clamp(u * 1.8, 0, 1); g.strokeStyle = p.col; g.globalAlpha = .9 * (1 - u * .6); g.lineWidth = 1.2; g.beginPath(); g.moveTo(p.x + (p.tx - p.x) * a0, p.y + (p.ty - p.y) * a0); g.lineTo(p.x + (p.tx - p.x) * a1, p.y + (p.ty - p.y) * a1); g.stroke(); g.globalAlpha = 1; }
    });
    g.globalCompositeOperation = 'lighter';
    sc.pa.forEach(p => {
      const u = p.t / p.life, a = 1 - u;
      if (p.k === 'fl' || p.k === 'mf') { const r = p.r * (p.k === 'fl' ? 1 + u : 1), gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, r); gr.addColorStop(0, `rgba(255,250,220,${a})`); gr.addColorStop(.5, `rgba(255,180,70,${.7 * a})`); gr.addColorStop(1, 'rgba(255,100,20,0)'); g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, r, 0, TAU); g.fill(); }
      else if (p.k === 'fb') { const r = p.r * (1 + u * .8), gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, r); gr.addColorStop(0, `rgba(255,210,100,${.9 * a})`); gr.addColorStop(1, 'rgba(220,70,10,0)'); g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, r, 0, TAU); g.fill(); }
      else if (p.k === 'fire') { g.fillStyle = `rgba(255,${120 + Math.round(100 * a)},30,${.8 * a})`; g.beginPath(); g.arc(p.x, p.y, p.r * a + .5, 0, TAU); g.fill(); }
    });
    g.globalCompositeOperation = 'source-over';
    sc.pl.forEach(p => drawPlane(g, p));
    // velo de humo y viñeta
    const hz = g.createLinearGradient(0, 0, Wd, 0), mid = (pts.reduce((a, p) => a + p[0], 0) / pts.length) / Wd; hz.addColorStop(clamp(mid - .25, 0, 1), 'rgba(90,80,70,0)'); hz.addColorStop(clamp(mid, 0, 1), 'rgba(90,80,70,.14)'); hz.addColorStop(clamp(mid + .25, 0, 1), 'rgba(90,80,70,0)'); g.fillStyle = hz; g.fillRect(0, 0, Wd, Hd);
    g.restore();
    const vg = g.createRadialGradient(Wd / 2, Hd / 2, Hd * .35, Wd / 2, Hd / 2, Wd * .62); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.5)'); g.fillStyle = vg; g.fillRect(0, 0, Wd, Hd);
    hud(sc, m, g);
  }
  function chip(g, x, y, txt, col, bg) { g.font = '700 11.5px "Chakra Petch",sans-serif'; const w = Math.max(22, g.measureText(txt).width + 10); g.fillStyle = bg; g.strokeStyle = col; g.lineWidth = 1; g.beginPath(); g.roundRect ? g.roundRect(x - w / 2, y - 7, w, 14, 3) : g.rect(x - w / 2, y - 7, w, 14); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, x, y + .5); }
  function hud(sc, m, g) {
    const n = sc.n, bh = Hd / n; g.textBaseline = 'middle';
    // separadores de sector
    g.strokeStyle = 'rgba(255,255,255,.12)'; g.setLineDash([3, 6]); g.lineWidth = 1; for (let i = 1; i < n; i++) { g.beginPath(); g.moveTo(0, i * bh); g.lineTo(Wd, i * bh); g.stroke(); } g.setLineDash([]);
    for (let i = 0; i < n; i++) {
      const fx = front(sc, i), y = (i + .5) * bh, d = m.dir[i] || 0, sel = m.sel === i;
      if (sel || sc.hov === i) { g.fillStyle = sel ? 'rgba(251,191,36,.08)' : 'rgba(255,255,255,.05)'; g.fillRect(0, i * bh, Wd, bh); }
      if (sel) { g.strokeStyle = '#fbbf24'; g.lineWidth = 2; g.strokeRect(2, i * bh + 2, Wd - 4, bh - 4); }
      chip(g, fx - 34, y - bh * .36, String(Math.round(m.my[i] || 0)), '#34d399', 'rgba(6,78,59,.8)'); chip(g, fx + 34, y - bh * .36, String(Math.round(m.en[i] || 0)), '#f87171', 'rgba(127,29,29,.8)');
      if (Math.abs(d) > .15) { const off = (sc.t * 14) % 10, c = d > 0 ? '#34d399' : '#f87171', dir = d > 0 ? 1 : -1; g.strokeStyle = c; g.lineWidth = 2.4; g.globalAlpha = .85; for (let k = 0; k < 2; k++) { const x = fx - dir * (10 + k * 9) + dir * off * .3; g.beginPath(); g.moveTo(x - dir * 4, y - 7); g.lineTo(x + dir * 3, y); g.lineTo(x - dir * 4, y + 7); g.stroke(); } g.globalAlpha = 1; }
      g.font = '700 11.5px "Chakra Petch",sans-serif'; g.textAlign = 'left'; g.fillStyle = 'rgba(0,0,0,.65)'; g.fillText((m.names && m.names[i]) || ('Sector ' + (i + 1)), 9, (i + 1) * bh - 9); g.fillStyle = '#e2e8f0'; g.fillText((m.names && m.names[i]) || ('Sector ' + (i + 1)), 8, (i + 1) * bh - 10);
    }
    g.font = '700 12px "Chakra Petch",sans-serif'; g.textAlign = 'left'; g.fillStyle = '#6ee7b7'; g.fillText('◀ ' + String(m.own || 'Tu país').toUpperCase(), 10, 14); g.textAlign = 'right'; g.fillStyle = '#fca5a5'; g.fillText(String(m.foe || 'Enemigo').toUpperCase() + ' ▶', Wd - 10, 14);
    g.font = '600 9px "Chakra Petch",sans-serif'; g.fillStyle = 'rgba(255,255,255,.75)'; g.textAlign = 'left'; g.fillText('☠ ' + sc.kills[1] + ' enemigos', 10, 28); g.fillStyle = 'rgba(255,255,255,.55)'; g.fillText('✚ ' + sc.kills[0] + ' propias', 10, 40);
    if (sc.pop) { const u = sc.pop.t / 2.4; g.globalAlpha = 1 - u; g.font = '800 34px "Chakra Petch",sans-serif'; g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = 'rgba(0,0,0,.7)'; g.strokeText(sc.pop.txt, Wd / 2, Hd / 2 - u * 50); g.fillStyle = sc.pop.col; g.fillText(sc.pop.txt, Wd / 2, Hd / 2 - u * 50); g.globalAlpha = 1; }
  }

  /* ---------- bucle ---------- */
  let last = 0;
  function loop(ts) {
    requestAnimationFrame(loop);
    if (document.hidden) { last = ts; return; }
    const dt = Math.min(.05, (ts - last) / 1000 || .016); last = ts;
    document.querySelectorAll('canvas.cp-cv').forEach(cv => {
      const id = cv.dataset.id, src = srcs[id]; if (!src) return;
      const b = cv.getBoundingClientRect(); if (b.bottom < 0 || b.top > innerHeight || !b.width) return;
      let m; try { m = src(); } catch (e) { return; } if (!m || !m.n) return;
      let sc = scenes.get(id); if (!sc || sc.n !== m.n || sc.seed !== hash(m.seed || id)) { sc = newScene(id, m); scenes.set(id, sc); }
      bind(sc, cv); m.dir = m.dir || []; m.my = m.my || []; m.en = m.en || [];
      for (let i = 0; i < m.n; i++) { const t = clamp(m.fx[i] == null ? 450 : m.fx[i], 60, 840); sc.fx[i] = sc.fx[i] == null ? t : sc.fx[i] + (t - sc.fx[i]) * Math.min(1, dt * 1.6); }
      try { sc.t += dt; manage(sc, m, dt); update(sc, m, dt); draw(sc, m); } catch (e) { console.error('[campo]', e); }
    });
  }
  requestAnimationFrame(loop);

  window.CAMPO = {
    src(id, f) { srcs[id] = f; },
    html(id) { return `<canvas class="cp-cv" data-id="${id}" width="${Wd * S}" height="${Hd * S}" style="width:100%;height:auto;display:block;border-radius:8px;background:#1d2a17;aspect-ratio:${Wd}/${Hd}" onclick="CAMPO.click(event)" onmousemove="CAMPO.move(event)" onmouseleave="CAMPO.move(event,1)"></canvas>`; },
    _sec(e) { const cv = e.currentTarget, sc = scenes.get(cv.dataset.id), r = cv.getBoundingClientRect(); return sc ? clamp(Math.floor((e.clientY - r.top) / r.height * sc.n), 0, sc.n - 1) : -1; },
    click(e) { const m = srcs[e.currentTarget.dataset.id] && srcs[e.currentTarget.dataset.id](); if (m && m.onsel) m.onsel(this._sec(e)); },
    move(e, out) { const sc = scenes.get(e.currentTarget.dataset.id); if (!sc) return; const m = srcs[sc.id] && srcs[sc.id](); sc.hov = out || !(m && m.onsel) ? -1 : this._sec(e); e.currentTarget.style.cursor = sc.hov >= 0 ? 'pointer' : 'default'; },
    burst(id, n, label, col) {
      const sc = scenes.get(id); if (!sc) return; const m = srcs[id] && srcs[id](); if (!m) return;
      for (let k = 0; k < (n || 8); k++) setTimeout(() => { const i = Math.floor(R() * sc.n), [y0, y1] = band(sc, i), x = front(sc, i) + rnd(-90, 90), y = rnd(y0, y1); boom(sc, x, y, 1.1 + R() * .5, m.fxOn !== false); hurt(sc, x, y, 26, null); }, k * 110);
      if (label) sc.pop = { t: 0, txt: label, col: col || '#fbbf24' };
    },
    reset(id) { scenes.delete(id); }
  };
})();
