/* CALIBRA.JS — equilibrio general: efectos de decisiones en una misma escala, regresión suave de métricas al extremo
   y economía menos generosa con una economía ya sana. Los datos se ajustan una sola vez por banco. */
(function () {
  'use strict';
  const MET = ['eco', 'est', 'emp', 'con', 'apr', 'mil'];
  function scaleBank(bank, f, cap) {
    if (!bank || typeof bank !== 'object' || bank.__cal5) return;
    try { Object.defineProperty(bank, '__cal5', { value: true, enumerable: false }); } catch (e) { return; }
    const walk = x => {
      if (!x || typeof x !== 'object') return;
      if (x.stats && typeof x.stats === 'object') MET.forEach(k => { const v = x.stats[k]; if (typeof v === 'number' && v) { let n = Math.round(v * f); if (!n) n = v > 0 ? 1 : -1; x.stats[k] = Math.max(-cap, Math.min(cap, n)); } });
      Object.keys(x).forEach(k => { if (k !== 'stats') walk(x[k]); });
    };
    walk(bank);
  }
  function calibrate() {
    try { if (typeof DECISION_BANK !== 'undefined') scaleBank(DECISION_BANK, 0.6, 12); } catch (e) { /* sin banco */ }
    try { if (typeof DYNAMIC_EVENTS !== 'undefined') scaleBank(DYNAMIC_EVENTS, 0.8, 14); } catch (e) { /* sin banco */ }
  }
  const _sg = window.startGovernance;
  if (typeof _sg === 'function') startGovernance = function () { calibrate(); return _sg.apply(this, arguments); };
  // Regresión: lo que está muy alto cuesta mantenerlo; lo que toca fondo se recupera un poco
  const _gt = window.gameTick;
  gameTick = function () {
    const b = gameState.daysInOffice, r = _gt.apply(this, arguments);
    try {
      const m = gameState.metrics;
      if (m && gameState.step === 4 && gameState.daysInOffice !== b) MET.forEach(k => {
        const v = m[k]; if (typeof v !== 'number') return;
        const hi = k === 'apr' ? 75 : 70;
        if (v > hi) m[k] = Math.max(hi, v - (v - hi) * 0.02);
        else if (v < 12) m[k] = Math.min(12, v + (12 - v) * 0.004);
      });
    } catch (e) { /* sin métricas */ }
    return r;
  };
  window.CALIBRA = { calibrate };
})();
