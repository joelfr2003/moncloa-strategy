/* RITMO.JS — menos ruido, más claridad.
   · Ritmo de avisos: Tranquilo (por defecto) / Normal / Intenso. Limita los pop-ups secundarios
     (noticias, shocks, informes, eventos internacionales...) y deja pasar siempre los importantes
     (hechos históricos, gabinete, elecciones, guerra, golpes).
   · Máximo de expedientes ministeriales pendientes según el ritmo.
   · Pulido visual: tarjetas y modales más limpios.  · Etiqueta de versión en el menú. */
(function () {
  'use strict';
  const BUILD = '11';
  window.MS_BUILD = BUILD;
  const KEY = 'moncloa-ritmo';
  const MODES = { tranquilo: { n: 'Tranquilo', gap: 30, pend: 3, news: false }, normal: { n: 'Normal', gap: 18, pend: 5, news: true }, intenso: { n: 'Intenso', gap: 0, pend: 8, news: true } };
  const mode = () => { let k = 'tranquilo'; try { k = localStorage.getItem(KEY) || 'tranquilo'; } catch (e) { /* sin storage */ } return MODES[k] ? k : 'tranquilo'; };
  const cfg = () => MODES[mode()];
  const has = () => typeof gameState !== 'undefined' && gameState;
  const day = () => (has() && gameState.daysInOffice) || 0;
  /* Siempre pasan: historia, gabinete, UE, campaña, golpes, guerra, elecciones */
  const VIP = /^(H_|B_|X_|EU_|GOV_|S_|E_|UE_|CAMP_|CAMPUS_|WAR|GUERRA|COUP|GOLPE|ELEC|MOCION|CENSURA|COOP|PARTY|PT_|P_)/i;
  const vip = o => { const id = String(o && o.id || ''); return VIP.test(id) || /guerra|golpe de estado|moci[oó]n de censura|elecciones anticipadas|dimisi[oó]n/i.test(String(o && (o.title || '')) ); };

  function st() { const g = gameState; return g.ritmo || (g.ritmo = { last: -999, seen: {} }); }

  function guard() {
    if (!has() || !gameState.step || gameState.step < 4) return false;
    const g = gameState, s = st(), c = cfg();
    let cut = false;
    [['activeDynamicEvent', 1], ['activeNewsPopup', 0]].forEach(([k, isEv]) => {
      const o = g[k]; if (!o) return;
      const key = k + ':' + (o.id || o.title || '');
      if (s.seen[key] === day() || s.seen[key] === 'ok') return;
      if (vip(o)) { s.seen[key] = 'ok'; s.last = Math.max(s.last, day() - Math.floor(c.gap / 2)); return; }
      const ready = day() - s.last >= c.gap;
      if (ready && (isEv || c.news)) { s.seen[key] = 'ok'; s.last = day(); return; }
      g[k] = null; cut = true;
    });
    return cut;
  }

  function trimCart() {
    try { const s = gameState.cart; if (s && s.pend && s.pend.length > cfg().pend) s.pend.length = cfg().pend; } catch (e) { /* sin cartera */ }
  }

  function wrap(name) {
    const f = window[name]; if (typeof f !== 'function' || f.__ritmo) return;
    const w = function () {
      const sp = has() ? gameState.gameSpeed : 0; if (sp > 0) window.__rsp = sp;
      const r = f.apply(this, arguments);
      try {
        if (name === 'gameTick' && guard()) { if (sp > 0 && gameState.gameSpeed === 0 && typeof setGameSpeed === 'function') setGameSpeed(sp); }
        if (name === 'gameTick') trimCart();
      } catch (e) { /* no romper el juego */ }
      return r;
    };
    w.__ritmo = true; window[name] = w;
  }

  function ui() {
    const box = document.querySelector('header .mt-auto'); if (!box) return;
    let el = document.getElementById('ritmo-box');
    if (!el) {
      el = document.createElement('div'); el.id = 'ritmo-box'; el.className = 'rt-box';
      box.insertBefore(el, box.firstChild);
    }
    const m = mode();
    el.innerHTML = '<span class="rt-l">Ritmo de avisos</span>' + Object.keys(MODES).map(k => '<button class="rt-b' + (k === m ? ' on' : '') + '" data-r="' + k + '">' + MODES[k].n + '</button>').join('');
    el.querySelectorAll('button').forEach(b => b.onclick = () => { try { localStorage.setItem(KEY, b.dataset.r); } catch (e) { /* sin storage */ } ui(); });
    const f = box.querySelector('.text-center'); if (f && !/·\s*v/.test(f.textContent)) f.textContent = f.textContent.trim() + ' · v' + BUILD;
  }

  const css = document.createElement('style');
  css.textContent = `
  .rt-box{display:flex;align-items:center;gap:4px;flex-wrap:wrap;margin-bottom:8px;font-size:10px}
  .rt-l{width:100%;color:#94a3b8;letter-spacing:.12em;text-transform:uppercase;font-size:9px}
  .rt-b{flex:1;padding:5px 4px;border:1px solid #334155;border-radius:6px;background:#0f172a;color:#cbd5e1;cursor:pointer;font-size:10px}
  .rt-b.on{background:#f59e0b;color:#111827;border-color:#f59e0b;font-weight:700}
  .rt-b:hover:not(.on){border-color:#f59e0b}
  #xm-modal>div,#dl-ov>div,#cab-card{box-shadow:0 18px 50px rgba(0,0,0,.55);border-radius:14px}
  .hoi-box{border-radius:12px}
  .nav-tab-btn{transition:background .15s,transform .15s}.nav-tab-btn:hover{transform:translateX(2px)}
  #app{max-width:1180px}
  #app p{line-height:1.55}
  `;
  document.head.appendChild(css);

  function init() { wrap('gameTick'); wrap('render'); wrap('startGovernance'); ui(); }
  init(); window.addEventListener('load', init);
  setInterval(() => { try { if (has() && guard()) { if (gameState.gameSpeed === 0 && window.__rsp && typeof setGameSpeed === 'function') setGameSpeed(window.__rsp); if (typeof render === 'function') render(); } ui(); } catch (e) { /* ok */ } }, 2500);
  window.RITMO = { mode, guard };
})();
