/* SIMPLE.JS — vista simple del menú: solo lo esencial. Botón «Vista simple / completa» en el menú. */
(function () {
  'use strict';
  const KEY = 'moncloa-vista';
  const KEEP = ['main', 'min', 'media', 'budget', 'intl', 'war', 'co', 'mp'];
  const on = () => { try { return localStorage.getItem(KEY) !== 'completa'; } catch (e) { return true; } };
  const css = document.createElement('style');
  css.textContent = `
  body.vsimple .nav-group-title{display:none!important}
  body.vsimple .nav-group-body{display:flex!important;flex-direction:column;gap:3px}
  body.vsimple .nav-group{border:0!important;background:none!important;padding:0!important;margin:0!important}
  body.vsimple .nav-group:not(.vs-keep){display:none!important}
  body.vsimple .nav-group-body .nav-tab-btn:not(.vs-k){display:none!important}
  body.vsimple #tab-btn-main,body.vsimple #tab-btn-min,body.vsimple #tab-btn-media,body.vsimple #tab-btn-budget,body.vsimple #tab-btn-intl{font-size:13px;padding-top:9px;padding-bottom:9px}
  .vs-btn{width:100%;margin-bottom:8px;padding:7px;border:1px dashed #475569;border-radius:8px;background:transparent;color:#94a3b8;font-size:10px;letter-spacing:.1em;text-transform:uppercase;cursor:pointer}
  .vs-btn:hover{border-color:#f59e0b;color:#fbbf24}
  `;
  document.head.appendChild(css);
  function apply() {
    document.body.classList.toggle('vsimple', on());
    KEEP.forEach(k => { const b = document.getElementById('tab-btn-' + k); if (b) { b.classList.add('vs-k'); const g = b.closest('.nav-group'); if (g) g.classList.add('vs-keep'); } });
    const box = document.querySelector('header .mt-auto'); if (!box) return;
    let b = document.getElementById('vs-btn');
    if (!b) { b = document.createElement('button'); b.id = 'vs-btn'; b.className = 'vs-btn'; b.onclick = () => { try { localStorage.setItem(KEY, on() ? 'completa' : 'simple'); } catch (e) { /* sin storage */ } apply(); }; box.insertBefore(b, box.firstChild); }
    b.textContent = on() ? 'Ver todos los apartados' : 'Volver a la vista simple';
  }
  apply(); window.addEventListener('load', apply);
  setInterval(() => { try { apply(); } catch (e) { /* ok */ } }, 1500);
  window.VISTA = { on };
})();
