/* BANDEJA.JS — una sola bandeja con todo lo pendiente del Gobierno (expedientes de ministerios, asuntos de cartera,
   iniciativa semanal, elecciones). Ordenada por urgencia; en cooperativo solo muestra lo de tus carteras. */
(function () {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const day = () => gameState.daysInOffice || 0;
  const mine = a => { try { return !(window.COOP && COOP.defers && COOP.defers(a)); } catch (e) { return true; } };
  const ownerOf = a => { try { const o = COOP.ownerInfo(a); return o && !o.mine ? o.name : ''; } catch (e) { return ''; } };
  function items() {
    const L = [];
    try { MIN.state().dos.forEach(q => { const i = MIN.dossierInfo(q.uid); if (i) L.push({ k: 'Expediente', m: q.m, t: i.t, left: q.due - day(), go: "MIN.open('" + q.m + "');switchTab('min')", ic: 'fa-folder-open' }); }); } catch (e) { /* sin ministerios */ }
    try { CART.state().pend.forEach(q => { const d = CART.bank[q.m] && CART.bank[q.m].d[q.i]; if (d) L.push({ k: 'Cartera', m: q.m, t: d.t, left: q.due - day(), go: "switchTab('k_" + q.m + "')", ic: 'fa-briefcase' }); }); } catch (e) { /* sin carteras */ }
    try { const e = PARTY.pe(COOP.me()); if (e && COOP.partyMode()) L.push({ k: 'Partido', m: 'presidencia', t: e.t, left: e.due - (PARTY.state().clk || 0), go: "switchTab('co')", ic: 'fa-people-group' }); } catch (x) { /* sin partidos */ }
    return L.sort((a, b) => a.left - b.left);
  }
  const nameOf = m => { try { return MIN.name(m); } catch (e) { return m; } };
  function view() {
    const all = items(), my = all.filter(x => mine(x.m)), I = gameState.ini || { d: 0, b: 0, p: 0 }, left = Math.max(0, 1460 - day());
    const row = x => '<div class="flex items-center gap-2 bg-slate-900/60 rounded px-3 py-2 border ' + (x.left <= 7 ? 'border-rose-500/60' : x.left <= 15 ? 'border-amber-500/50' : 'border-slate-700') + '"><i class="fa-solid ' + x.ic + ' text-amber-400 w-4"></i><div class="flex-1"><div class="text-sm font-bold">' + esc(x.t) + '</div><div class="text-[11px] text-slate-400">' + x.k + ' · ' + esc(nameOf(x.m)) + (ownerOf(x.m) ? ' · ' + esc(ownerOf(x.m)) : '') + '</div></div><div class="text-[11px] ' + (x.left <= 7 ? 'text-rose-400' : 'text-slate-300') + '">' + Math.max(0, x.left) + ' d</div>' + (mine(x.m) ? '<button type="button" class="hoi-button px-2 py-1 rounded text-[11px]" onclick="' + x.go + '">Atender</button>' : '') + '</div>';
    return '<div class="space-y-3 font-hoi-tech"><div class="hoi-box p-4 rounded-xl space-y-2"><h3 class="font-hoi-header text-2xl text-amber-400"><i class="fa-solid fa-inbox mr-2"></i>BANDEJA DE ASUNTOS</h3><p class="text-[12px] text-slate-300 font-sans">Todo lo que espera una decisión, de lo más urgente a lo menos. Lo que caduca sin respuesta resta aprobación y estabilidad; no hace falta atenderlo todo: prioriza.</p>'
      + '<div class="flex gap-3 flex-wrap text-[12px]"><span class="px-2 py-1 rounded bg-slate-900">Pendientes: <b>' + my.length + '</b></span><span class="px-2 py-1 rounded bg-slate-900">Urgentes (≤7 d): <b class="text-rose-400">' + my.filter(x => x.left <= 7).length + '</b></span><span class="px-2 py-1 rounded bg-slate-900">Semana: decisiones ' + (I.d || 0) + ' · decretos ' + (I.b || 0) + ' · prensa ' + (I.p || 0) + '</span><span class="px-2 py-1 rounded bg-slate-900">Elecciones en ' + left + ' d</span></div></div>'
      + '<div class="space-y-2">' + (all.length ? all.map(row).join('') : '<div class="hoi-box p-4 rounded text-sm text-slate-300">Nada pendiente. Buen momento para un decreto o una acción de ministerio.</div>') + '</div></div>';
  }
  const _rtc = renderTabContent;
  renderTabContent = function () { return gameState.activeTab === 'inbox' ? view() : _rtc.apply(this, arguments); };
  function add() {
    if (document.getElementById('tab-btn-inbox')) return;
    const m = document.getElementById('tab-btn-main'); if (!m) return;
    const b = document.createElement('button'); b.id = 'tab-btn-inbox'; b.className = 'nav-tab-btn'; b.setAttribute('onclick', "switchTab('inbox')");
    b.innerHTML = '<i class="fa-solid fa-inbox text-rose-400 w-4 text-center"></i><span>Bandeja <b id="inbox-n" style="color:#f87171"></b></span>';
    m.parentNode.insertBefore(b, m.nextSibling);
    window.__inboxBtn = b;
  }
  setInterval(() => { try { add(); const n = document.getElementById('inbox-n'); if (n && gameState && gameState.step === 4) { const c = items().filter(x => mine(x.m) && x.left <= 10).length; n.textContent = c ? '(' + c + ')' : ''; } } catch (e) { /* sin interfaz */ } }, 1500);
  window.BANDEJA = { items, view };
})();
