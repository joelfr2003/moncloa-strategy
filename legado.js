/* LEGADO.JS — Mapa de estabilidad compartido, crónica de la legislatura (con imagen para compartir),
   y retoques visuales y de móvil. */
(function () {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = (h, c) => { try { goalsToast(h, c || '#38bdf8'); } catch (e) { /* sin aviso */ } };
  const coop = () => (window.COOP && COOP.info().on ? COOP.info() : null);
  const K = [['eco', 'Economía', '#38bdf8'], ['est', 'Estabilidad', '#34d399'], ['emp', 'Empleo', '#c084fc'], ['apr', 'Aprobación', '#f5cf68'], ['mil', 'Ejército', '#f87171']];

  // ---------- Mapa de estabilidad: el mismo que ve Presidencia, en las pantallas de todos ----------
  function mapHtml() {
    try {
      const t = document.createElement('template'), tab = gameState.activeTab;
      try { gameState.activeTab = 'main'; t.innerHTML = _rtc(); } finally { gameState.activeTab = tab; }
      const svg = t.content.querySelector('svg[viewBox="0 0 500 400"]'); if (!svg) return '';
      const box = svg.closest('.hoi-box'); box.className = 'hoi-box p-3 rounded-xl space-y-2 lg-map';
      const alerts = Object.keys(gameState.provincesStatus || {}).filter(k => gameState.provincesStatus[k].crisis).length;
      return '<div class="lg-mapwrap">' + box.outerHTML + '<div class="hoi-box p-3 rounded-xl font-hoi-tech text-xs space-y-2 lg-map"><div class="text-[11px] text-amber-400 tracking-wider">ESTADO DEL PAÍS</div>'
        + K.map(k => { const v = Math.round(gameState.metrics[k[0]]); return '<div><div class="flex justify-between"><span>' + k[1] + '</span><b>' + v + '%</b></div><div class="lg-bar"><i style="width:' + v + '%;background:' + k[2] + '"></i></div></div>'; }).join('')
        + '<div class="' + (alerts ? 'text-rose-400' : 'text-emerald-400') + '">' + (alerts ? alerts + ' territorio(s) con disturbios: pulsa en rojo.' : 'Sin disturbios activos.') + '</div></div></div>';
    } catch (e) { console.error(e); return ''; }
  }
  // En cooperativo la crisis territorial se abre como ventana propia: así no la borra la siguiente actualización
  const _pv = window.showProvinceCrisisModal;
  if (typeof _pv === 'function') window.showProvinceCrisisModal = function (prov) {
    if (!coop()) return _pv.apply(this, arguments);
    closePv();
    const can = !window.COOP || COOP.has(COOP.me(), 'interior');
    const b = (a, t) => '<button type="button" class="hoi-button w-full p-2 rounded" onclick="resolveProvinceCrisis(\'' + esc(prov.id) + '\',\'' + a + '\');LEG.closePv()">' + t + '</button>';
    document.body.insertAdjacentHTML('beforeend', '<div id="lg-pv" class="lg-over"><div class="hoi-box border-2 border-red-500 p-5 rounded-xl space-y-2 font-hoi-tech text-xs text-center" style="max-width:440px"><h3 class="font-hoi-header text-2xl text-red-400">DISTURBIOS EN ' + esc(String(prov.name).toUpperCase()) + '</h3>'
      + (can ? b('uip', 'Desplegar policía') + b('ejército', 'Desplegar al Ejército') + b('fondos', 'Inversión social (2.000 M€)') : '<p>Lo decide Interior (' + esc(COOP.nameOf(COOP.ownerId('interior'))) + ').</p>')
      + '<button type="button" class="hoi-button px-4 py-1 rounded" onclick="LEG.closePv()">Cerrar</button></div></div>');
  };
  function closePv() { const e = document.getElementById('lg-pv'); if (e) e.remove(); }

  // ---------- Crónica ----------
  function C() { return gameState.cron || (gameState.cron = { pts: [], hitos: [], next: 0 }); }
  const sample = () => { const c = C(), d = gameState.daysInOffice || 0; const p = { d }; K.forEach(k => p[k[0]] = Math.round(gameState.metrics[k[0]])); c.pts.push(p); if (c.pts.length > 120) c.pts = c.pts.filter((_, i) => i % 2 === 0); };
  function record(prevEvent) {
    if (gameState.step !== 4 || !gameState.metrics) return;
    const c = C(), d = gameState.daysInOffice || 0;
    if (d >= c.next) { sample(); c.next = d + 30; }
    const ev = gameState.activeDynamicEvent;
    if (ev && ev.title && !c.hitos.some(h => h.t === ev.title)) { c.hitos.push({ d, t: String(ev.title) }); if (c.hitos.length > 40) c.hitos.shift(); }
  }
  function summary() {
    const m = gameState.metrics || {}, c = C(), s = gameState.min || {};
    const score = Math.round(K.reduce((a, k) => a + (m[k[0]] || 0), 0) / K.length);
    const grade = score >= 72 ? ['A', 'Gobierno que pasará a la historia'] : score >= 60 ? ['B', 'Legislatura sólida'] : score >= 48 ? ['C', 'Luces y sombras'] : score >= 35 ? ['D', 'Gobierno desgastado'] : ['E', 'Legislatura para olvidar'];
    const p = (gameState.parties || []).find(x => x.id === gameState.leaderPartyId) || {};
    return { score, grade, party: p, days: gameState.daysInOffice || 0, m, c, solved: s.solved || 0, expired: s.expired || 0, gone: Object.keys(gameState.abolished || {}).filter(k => gameState.abolished[k]).map(k => { try { return MIN.name(k); } catch (e) { return k; } }), team: gameState.coopScore && coop() ? gameState.coopScore.slice().sort((a, b) => b.pts - a.pts) : [] };
  }
  const nation = () => (window.CURRENT_COUNTRY && CURRENT_COUNTRY.name) || 'España';
  function chart(c) {
    if (c.pts.length < 2) return '<p class="text-xs text-slate-400">La gráfica aparece a partir del segundo mes.</p>';
    const x0 = c.pts[0].d, x1 = c.pts[c.pts.length - 1].d || 1;
    return '<svg viewBox="0 0 600 200" class="w-full h-auto" style="background:#0a1218;border-radius:8px">' + [25, 50, 75].map(v => '<line x1="0" x2="600" y1="' + (200 - v * 2) + '" y2="' + (200 - v * 2) + '" stroke="#243039"/>').join('')
      + K.map(k => '<polyline fill="none" stroke="' + k[2] + '" stroke-width="2.5" points="' + c.pts.map(p => ((p.d - x0) / Math.max(1, x1 - x0) * 600).toFixed(1) + ',' + (200 - p[k[0]] * 2)).join(' ') + '"/>').join('') + '</svg>'
      + '<div class="flex gap-3 flex-wrap text-[11px]">' + K.map(k => '<span style="color:' + k[2] + '">● ' + k[1] + '</span>').join('') + '</div>';
  }
  function text() {
    const s = summary();
    return 'MONCLOA STRATEGY — ' + nation() + '\n' + (s.party.leader || '') + ' (' + (s.party.name || '') + ') · ' + s.days + ' días\nNota ' + s.grade[0] + ' (' + s.score + '/100): ' + s.grade[1] + '\n'
      + K.map(k => k[1] + ' ' + Math.round(s.m[k[0]] || 0)).join(' · ') + '\nExpedientes resueltos ' + s.solved + ', caducados ' + s.expired + (s.team.length ? '\nGabinete: ' + s.team.map(t => t.name + ' ' + t.pts + ' pts').join(', ') : '');
  }
  function panel() {
    if (!gameState.metrics) return '';
    const s = summary();
    return '<div class="space-y-3 font-hoi-tech"><div class="hoi-box p-5 rounded-xl lg-hero"><div id="lg-face"></div><div class="flex-1"><div class="text-[11px] text-slate-400 tracking-widest">CRÓNICA DE ' + esc(nation().toUpperCase()) + '</div><h3 class="font-hoi-header text-3xl text-amber-400">' + esc(s.party.leader || s.party.name || 'El Gobierno') + '</h3><div class="text-xs text-slate-300">' + esc(s.party.name || '') + ' · ' + s.days + ' días</div><div class="text-sm text-slate-100">' + s.grade[1] + '</div></div><div class="lg-grade">' + s.grade[0] + '<small>' + s.score + '/100</small></div></div>'
      + '<div class="flex gap-2 flex-wrap"><button type="button" class="hoi-button-gold px-4 py-2 rounded text-xs" onclick="LEG.image()"><i class="fa-solid fa-image mr-1"></i>Descargar imagen</button><button type="button" class="hoi-button px-4 py-2 rounded text-xs" onclick="LEG.copy()"><i class="fa-solid fa-copy mr-1"></i>Copiar resumen</button><button type="button" class="hoi-button px-4 py-2 rounded text-xs" onclick="LEG.anthem()"><i class="fa-solid fa-flag mr-1"></i>Escuchar himno</button></div>'
      + '<div class="hoi-box p-4 rounded-xl space-y-2">' + chart(s.c) + '</div>'
      + '<div class="hoi-box p-4 rounded-xl text-xs space-y-1"><div>Expedientes resueltos <b>' + s.solved + '</b> · caducados <b>' + s.expired + '</b></div>' + (s.gone.length ? '<div>Ministerios suprimidos: ' + esc(s.gone.join(', ')) + '</div>' : '') + (s.team.length ? '<div class="text-amber-400 pt-1">PUNTUACIÓN DEL GABINETE</div>' + s.team.map((t, i) => '<div>' + (i + 1) + '. ' + esc(t.name) + ' — <b>' + t.pts + ' pts</b> · ' + t.n + ' órdenes · ' + t.solved + ' expedientes</div>').join('') : '') + '</div>'
      + (s.c.hitos.length ? '<div class="hoi-box p-4 rounded-xl space-y-1"><div class="text-[11px] text-amber-400 tracking-wider">MOMENTOS CLAVE</div>' + s.c.hitos.slice(-12).reverse().map(h => '<div class="text-[11px] font-sans text-slate-300">Día ' + h.d + ' · ' + esc(h.t) + '</div>').join('') + '</div>' : '') + '</div>';
  }
  function face() {   // reutiliza el retrato de la barra superior
    const e = document.getElementById('lg-face'); if (!e) return;
    const img = [...document.querySelectorAll('img')].find(i => !e.contains(i) && /portrait|data:image\/jpeg/i.test(i.getAttribute('src') || '') && i.naturalWidth);
    if (img && !e.firstChild) { const c = img.cloneNode(); c.removeAttribute('onerror'); c.removeAttribute('onload'); c.className = 'lg-face'; c.removeAttribute('style'); e.appendChild(c); }
  }
  function image() {
    const s = summary(), W = 1080, H = 1080, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#1b2a38'); gr.addColorStop(1, '#070b0e'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#d9a726'; g.lineWidth = 6; g.strokeRect(24, 24, W - 48, H - 48);
    const t = (txt, x, y, size, color, max) => { g.fillStyle = color; g.font = 'bold ' + size + 'px sans-serif'; g.fillText(String(txt), x, y, max || W - 140); };
    t('MONCLOA STRATEGY', 70, 110, 40, '#d9a726'); t(nation(), 70, 200, 72, '#fff'); t((s.party.leader || '') + ' · ' + (s.party.name || ''), 70, 265, 34, '#cbd5e1'); t(s.days + ' días de gobierno', 70, 312, 28, '#94a3b8');
    t(s.grade[0], 70, 530, 220, '#f5cf68'); t(s.score + '/100', 290, 450, 54, '#fff'); t(s.grade[1], 290, 515, 36, '#cbd5e1', 720);
    K.forEach((k, i) => { const y = 620 + i * 72, v = Math.round(s.m[k[0]] || 0); t(k[1], 70, y + 24, 30, '#e2e8f0'); g.fillStyle = '#243039'; g.fillRect(320, y, 580, 28); g.fillStyle = k[2]; g.fillRect(320, y, 5.8 * v, 28); t(v + '%', 925, y + 25, 30, '#fff'); });
    const face = document.querySelector('#lg-face img'); if (face) { try { g.drawImage(face, 810, 80, 200, 200); } catch (e) { /* sin foto */ } }
    t(s.team.length ? 'Gabinete: ' + s.team.map(x => x.name + ' ' + x.pts).join(' · ') : 'Expedientes resueltos: ' + s.solved, 70, 1020, 28, '#94a3b8');
    try { const a = document.createElement('a'); a.href = cv.toDataURL('image/png'); a.download = 'cronica-moncloa.png'; document.body.appendChild(a); a.click(); a.remove(); }
    catch (e) { toast('Este navegador no permite generar la imagen.', '#ef4444'); }
  }

  const css = document.createElement('style');
  css.textContent = '.lg-mapwrap{display:grid;grid-template-columns:minmax(0,3fr) minmax(0,2fr);gap:10px;margin-bottom:12px}.lg-mapwrap svg{max-height:340px}.lg-bar{height:6px;background:#0a1218;border-radius:4px;overflow:hidden}.lg-bar i{display:block;height:100%}.lg-over{position:fixed;inset:0;z-index:99995;background:#000d;display:flex;align-items:center;justify-content:center;padding:16px;color:#e2e8f0}.lg-hero{display:flex;gap:16px;align-items:center;background:linear-gradient(120deg,#1b2a38,#0b1114)!important;border:1px solid #d9a726!important}.lg-face{width:110px;height:110px;object-fit:cover;border-radius:14px;border:2px solid #d9a726}.lg-grade{font-size:64px;line-height:1;font-weight:800;color:#f5cf68;text-align:center}.lg-grade small{display:block;font-size:12px;color:#94a3b8}'
    + '.hoi-box{border-radius:12px}.hoi-button,.hoi-button-gold{transition:transform .12s,filter .12s}.hoi-button:not(:disabled):hover,.hoi-button-gold:not(:disabled):hover{transform:translateY(-1px);filter:brightness(1.12)}button:focus-visible,select:focus-visible,input:focus-visible{outline:2px solid #f5cf68;outline-offset:2px}'
    + '@media (max-width:760px){.lg-mapwrap{grid-template-columns:1fr}.lg-hero{flex-wrap:wrap}.mn-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important}.hoi-button,.hoi-button-gold{min-height:40px}#co-dock{left:6px;bottom:64px;max-height:48vh}select,input{font-size:16px!important}}@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}';
  document.head.appendChild(css);

  window.LEG = {
    mapHtml, closePv, panel, text, summary,
    image, copy: () => { const t = text(); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast('Resumen copiado.', '#10b981')).catch(() => prompt('Copia el resumen:', t)); },
    anthem: () => { const s = summary(); if (window.playAnthem && s.party.id) playAnthem(s.party.id, s.party.name); }
  };

  const _rtc = renderTabContent;
  renderTabContent = function () {
    const t = gameState.activeTab;
    if (t === 'cron') return panel();
    const h = _rtc.apply(this, arguments);
    return coop() && (t === 'min' || t === 'co') ? mapHtml() + h : h;
  };
  const _r = render;
  render = function () {
    const r = _r.apply(this, arguments);
    try {
      if (gameState.activeTab === 'cron') face();
      // noche electoral: acceso directo a la crónica
      if (gameState.step === 6 && !document.getElementById('lg-btn6')) {
        const n = document.querySelector('button[onclick="continueNextLegislature()"]');
        if (n) n.insertAdjacentHTML('afterend', '<button type="button" id="lg-btn6" class="hoi-button px-4 py-2 rounded text-xs ml-2" onclick="LEG.show()">Ver crónica</button>');
      }
    } catch (e) { console.error(e); }
    return r;
  };
  window.LEG.show = () => { closePv(); document.body.insertAdjacentHTML('beforeend', '<div id="lg-pv" class="lg-over" style="align-items:flex-start;overflow:auto"><div style="max-width:760px;width:100%">' + panel() + '<button type="button" class="hoi-button-gold px-5 py-2 rounded text-xs mt-2" onclick="LEG.closePv()">Volver</button></div></div>'); face(); LEG.anthem(); };
  const _t = gameTick;
  gameTick = function () { const b = gameState.daysInOffice; const r = _t.apply(this, arguments); if (gameState.daysInOffice !== b) { try { record(); } catch (e) { console.error(e); } } return r; };

  (function addTab() {
    const b = document.createElement('button'); b.id = 'tab-btn-cron'; b.className = 'nav-tab-btn'; b.setAttribute('onclick', "switchTab('cron')");
    b.innerHTML = '<i class="fa-solid fa-book-open text-amber-400 w-4 text-center"></i><span>Crónica</span>';
    const a = document.getElementById('tab-btn-stats');
    if (a) { a.parentNode.insertBefore(b, a); const g = a.closest('.nav-group'); if (g && g.dataset.ids) g.dataset.ids += ',cron'; }
    else { const l = document.querySelector('.sidebar-nav-list'); if (l) l.appendChild(b); }
  })();
  try {
    MANUAL.splice(MANUAL.length - 1, 0, { icon: 'fa-book-open', title: 'Crónica e intrigas', html: '<p><b>Crónica</b> resume tu legislatura con nota, gráfica y momentos clave, y permite descargarla como imagen.</p><p>En cooperativo cada jugador tiene una <b>agenda secreta</b> trimestral, puede <b>filtrar</b> a la prensa contra un compañero o <b>dimitir</b> de una cartera.</p><p>Con dos países hay cumbres, tratados con condiciones, mercado común y espionaje.</p>' });
  } catch (e) { /* sin manual */ }
})();
