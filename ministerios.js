/* MINISTERIOS.JS — Cada ministerio tiene vida propia: gestión (0-100), actuaciones con coste y plazo de recarga,
   expedientes con fecha límite y consecuencias, e informe mensual. Los ministerios suprimidos dejan su área
   desatendida. Funciona en un jugador y en cooperativo (cada jugador lleva sus carteras). */
(function () {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clamp = v => Math.max(0, Math.min(100, v));
  const MET = { eco: 'Economía', est: 'Estabilidad', emp: 'Empleo', con: 'Confianza', apr: 'Aprobación', mil: 'Ejército' };
  const toast = (h, c) => { try { goalsToast(h, c || '#38bdf8'); } catch (e) { /* sin aviso */ } };

  // Actuaciones: [título, coste M (escala España), recarga en días, efectos, gestión que aporta]
  // Expedientes: [título, texto, [[opción, coste, efectos, gestión], ...]]
  const D = {
    economia: { n: 'Economía y Hacienda', ic: 'fa-chart-pie', m: 'eco', tabs: [['budget', 'Presupuestos'], ['bde', 'Banco central'], ['fin', 'Finanzas']],
      a: [['Plan contra el fraude fiscal', 200, 90, { eco: 2, apr: -1 }, 9], ['Líneas de crédito a pymes', 900, 60, { eco: 2, emp: 2, con: 1 }, 8], ['Hoja de ruta de reformas', 100, 45, { con: 3 }, 6]],
      d: [['Una gran empresa amenaza con irse', 'Pide rebajas fiscales para no trasladar su sede.', [['Negociar incentivos', 600, { emp: 2, apr: -2 }, 8], ['Mantener la norma', 0, { eco: -3, apr: 1 }, 2], ['Endurecer la tasa de salida', 100, { con: -2, apr: 2 }, 5]]],
        ['La inflación aprieta', 'La cesta de la compra se dispara.', [['Rebaja temporal del IVA', 1200, { apr: 4, eco: -1 }, 7], ['Pactar precios con la distribución', 200, { apr: 1, con: 1 }, 6], ['Dejar actuar al mercado', 0, { apr: -4, con: 1 }, -4]]],
        ['Aviso de las agencias de rating', 'Estudian rebajar la nota del país.', [['Plan de ajuste', 0, { con: 4, apr: -3 }, 8], ['Campaña ante inversores', 250, { con: 2 }, 5]]]] },
    interior: { n: 'Interior y Seguridad', ic: 'fa-user-shield', m: 'est', tabs: [['war', 'Mapa de operaciones']],
      a: [['Refuerzo policial en barrios', 600, 75, { est: 3, apr: 1 }, 9], ['Unidad contra el crimen organizado', 400, 90, { est: 2, eco: 1 }, 8], ['Diálogo con colectivos sociales', 50, 45, { est: 2 }, 5]],
      d: [['Convocatoria de huelga y bloqueos', 'Los transportistas cortan las principales vías.', [['Mesa de negociación con ayudas', 700, { est: 3, apr: 1 }, 8], ['Despejar las carreteras', 100, { est: 1, apr: -4 }, 3], ['Esperar a que se desgaste', 0, { est: -4, eco: -2 }, -5]]],
        ['Oleada de ciberataques', 'Varios organismos públicos están caídos.', [['Equipo de respuesta urgente', 450, { est: 2, con: 1 }, 9], ['Parchear con medios propios', 80, { est: -2 }, 1]]],
        ['Incendios forestales', 'El fuego avanza hacia zonas habitadas.', [['Despliegue total', 500, { apr: 3, est: 1 }, 9], ['Medios ordinarios', 100, { apr: -3, est: -2 }, -2]]]] },
    defensa: { n: 'Defensa', ic: 'fa-person-military-rifle', m: 'mil', tabs: [['war', 'Guerra y ejército']],
      a: [['Maniobras conjuntas', 500, 60, { mil: 3, con: 1 }, 8], ['Modernizar cuarteles y sueldos', 800, 120, { mil: 3, apr: 1, est: 1 }, 10], ['Inteligencia estratégica', 300, 75, { mil: 2, est: 1 }, 7]],
      d: [['Avería grave en la flota', 'Varias unidades quedan fuera de servicio.', [['Reparación urgente', 700, { mil: 2 }, 8], ['Canibalizar piezas', 100, { mil: -3 }, -2]]],
        ['Malestar en la tropa', 'Asociaciones militares denuncian condiciones.', [['Subida de complementos', 500, { mil: 3, est: 1 }, 8], ['Comisión de estudio', 20, { mil: -1 }, 1], ['Sanciones disciplinarias', 0, { mil: -2, est: -2, con: 1 }, -2]]],
        ['Petición de misión internacional', 'Los aliados piden un contingente.', [['Enviar tropas', 600, { mil: 2, con: 3, apr: -2 }, 8], ['Apoyo logístico', 200, { con: 1 }, 5], ['Declinar', 0, { con: -3, apr: 1 }, 0]]]] },
    vivienda: { n: 'Vivienda y Servicios Sociales', ic: 'fa-house-user', m: 'apr', tabs: [['soc', 'Sociedad']],
      a: [['Promoción de vivienda pública', 1500, 120, { apr: 3, emp: 2, est: 1 }, 11], ['Ayudas al alquiler joven', 600, 60, { apr: 3 }, 7], ['Movilizar suelo público', 150, 90, { eco: 1, apr: 1 }, 6]],
      d: [['El alquiler se dispara', 'Protestas masivas en las grandes ciudades.', [['Topar los precios', 100, { apr: 3, con: -3 }, 5], ['Bonos al inquilino', 800, { apr: 3 }, 7], ['No intervenir', 0, { apr: -4, est: -2 }, -6]]],
        ['Barrio sin servicios', 'Vecinos denuncian abandono institucional.', [['Plan de barrio', 350, { apr: 2, est: 2 }, 8], ['Visita y promesas', 10, { apr: -2 }, -2]]],
        ['Fraude en ayudas sociales', 'Se destapa una trama de cobros indebidos.', [['Auditoría completa', 150, { con: 2, est: 1 }, 8], ['Echar tierra', 0, { con: -3, apr: -2 }, -7]]]] },
    territorio: { n: 'Política Territorial', ic: 'fa-map-location-dot', m: 'est', tabs: [['proj', 'Proyectos']],
      a: [['Fondo de cohesión regional', 900, 90, { est: 3, eco: 1 }, 10], ['Cumbre de gobiernos territoriales', 60, 60, { est: 2 }, 6], ['Plan contra la despoblación', 500, 120, { apr: 2, emp: 1 }, 8]],
      d: [['Una región exige más financiación', 'Amenaza con romper la cooperación.', [['Acuerdo bilateral', 800, { est: 3, apr: -2 }, 7], ['Reforma para todas', 1400, { est: 3, apr: 2 }, 10], ['Negarse', 0, { est: -5 }, -3]]],
        ['Sequía en el campo', 'Las regiones chocan por el reparto del agua.', [['Obras de emergencia', 600, { est: 2, eco: 1 }, 8], ['Restricciones', 0, { apr: -3, eco: -1 }, 2]]],
        ['Aislamiento ferroviario', 'Una provincia se queda sin conexiones.', [['Inversión inmediata', 700, { apr: 2, eco: 1 }, 9], ['Prometer para el año que viene', 0, { apr: -3, est: -1 }, -4]]]] },
    sanidad: { n: 'Sanidad', ic: 'fa-hospital', m: 'apr', tabs: [['soc', 'Sociedad']],
      a: [['Plan contra las listas de espera', 900, 60, { apr: 4 }, 9], ['Refuerzo de atención primaria', 700, 90, { apr: 2, est: 2 }, 10], ['Campaña de prevención', 150, 45, { apr: 1, eco: 1 }, 5]],
      d: [['Brote epidémico', 'Los hospitales empiezan a saturarse.', [['Plan de choque', 900, { apr: 3, est: 2 }, 10], ['Restricciones preventivas', 150, { eco: -3, est: 1 }, 6], ['Restar importancia', 0, { apr: -6, est: -3 }, -9]]],
        ['Huelga de personal sanitario', 'Exigen mejoras salariales.', [['Aceptar las mejoras', 800, { apr: 3 }, 8], ['Acuerdo parcial', 300, { apr: 0, est: 1 }, 4], ['Servicios mínimos y firmeza', 0, { apr: -4 }, -5]]],
        ['Falta de medicamentos', 'Escasean fármacos básicos.', [['Compra centralizada urgente', 350, { apr: 1, con: 1 }, 8], ['Esperar suministro', 0, { apr: -3 }, -4]]]] },
    educacion: { n: 'Educación', ic: 'fa-graduation-cap', m: 'emp', tabs: [['soc', 'Sociedad']],
      a: [['Becas y comedores', 600, 90, { apr: 3, est: 1 }, 8], ['Formación profesional dual', 700, 120, { emp: 3, eco: 1 }, 10], ['Digitalizar las aulas', 450, 90, { eco: 1, con: 1 }, 7]],
      d: [['Informe educativo desastroso', 'El país cae en las comparativas internacionales.', [['Plan de refuerzo', 600, { con: 2, apr: 1 }, 9], ['Culpar a la ley anterior', 0, { est: -2, apr: -1 }, -4]]],
        ['Protestas estudiantiles', 'Las universidades piden bajar las tasas.', [['Bajar tasas', 500, { apr: 3 }, 6], ['Negociar becas', 200, { apr: 1, est: 1 }, 5], ['Ignorar', 0, { est: -3, apr: -2 }, -5]]],
        ['Colegios en mal estado', 'Un techo se derrumba en un instituto.', [['Revisión y obras', 550, { apr: 2 }, 9], ['Parches', 80, { apr: -3 }, -3]]]] },
    trabajo: { n: 'Trabajo y Economía Social', ic: 'fa-helmet-safety', m: 'emp', tabs: [['soc', 'Sociedad']],
      a: [['Programa de empleo joven', 700, 75, { emp: 4, apr: 1 }, 9], ['Mesa de diálogo social', 40, 60, { est: 2, con: 1 }, 6], ['Refuerzo de la inspección', 200, 90, { emp: 1, eco: 1, con: -1 }, 7]],
      d: [['Cierre de una gran fábrica', 'Miles de empleos en el aire.', [['Rescate temporal', 900, { emp: 3, apr: 2 }, 8], ['Recolocación y formación', 350, { emp: 1 }, 7], ['Es el mercado', 0, { emp: -4, apr: -3 }, -6]]],
        ['Choque por el salario mínimo', 'Sindicatos y patronal rompen la mesa.', [['Subida fuerte', 100, { apr: 3, emp: -2, con: -2 }, 5], ['Subida pactada', 200, { apr: 1, est: 2 }, 8], ['Congelarlo', 0, { apr: -4, con: 2 }, -3]]],
        ['Temporada de siniestralidad', 'Aumentan los accidentes laborales.', [['Plan de seguridad', 300, { est: 1, apr: 2 }, 8], ['Recomendaciones', 10, { apr: -2 }, -3]]]] },
    justicia: { n: 'Justicia', ic: 'fa-scale-balanced', m: 'est', tabs: [['boe', 'Decretos']],
      a: [['Plan de agilización judicial', 450, 90, { est: 2, con: 2 }, 10], ['Oficina anticorrupción', 250, 120, { apr: 3, con: 1 }, 9], ['Justicia digital', 200, 75, { con: 1, eco: 1 }, 6]],
      d: [['Escándalo en las filas del Gobierno', 'La prensa publica indicios de corrupción.', [['Cese e investigación', 50, { apr: 2, est: -2, con: 2 }, 9], ['Defender al cargo', 0, { apr: -5, con: -2 }, -8]]],
        ['Colapso en los juzgados', 'Los plazos se eternizan.', [['Jueces de refuerzo', 400, { con: 2, est: 1 }, 9], ['Reordenar sin gasto', 0, { est: -2 }, 0]]],
        ['Crisis en las prisiones', 'Funcionarios denuncian falta de seguridad.', [['Más plantilla', 350, { est: 2 }, 8], ['Traslados', 50, { est: -1 }, 1]]]] },
    exteriores: { n: 'Asuntos Exteriores', ic: 'fa-earth-europe', m: 'con', tabs: [['intl', 'Relaciones'], ['ue', 'Bloques']],
      a: [['Gira diplomática', 150, 45, { con: 3 }, 7], ['Misión comercial', 350, 75, { eco: 3, emp: 1 }, 9], ['Cooperación al desarrollo', 600, 90, { con: 3, apr: -1 }, 8]],
      d: [['Ciudadanos atrapados en el extranjero', 'Una crisis deja a miles sin salida.', [['Evacuación inmediata', 300, { apr: 4, con: 1 }, 10], ['Vuelos comerciales', 40, { apr: -3 }, -2]]],
        ['Incidente diplomático', 'Un país vecino retira a su embajador.', [['Disculpa y diálogo', 50, { con: 2, apr: -2 }, 7], ['Respuesta recíproca', 0, { con: -3, apr: 2 }, 3]]],
        ['Cumbre internacional', 'Ofrecen organizarla en tu capital.', [['Organizarla', 700, { con: 4, eco: 1, apr: 1 }, 9], ['Declinar', 0, { con: -2 }, -1]]]] },
    transicion_ecologica: { n: 'Transición Ecológica', ic: 'fa-leaf', m: 'eco', tabs: [['proj', 'Proyectos']],
      a: [['Subasta de renovables', 300, 90, { eco: 3, con: 1 }, 9], ['Rehabilitación energética', 800, 90, { emp: 2, apr: 2 }, 9], ['Plan hidrológico', 600, 120, { est: 2, eco: 1 }, 9]],
      d: [['Subida del precio de la luz', 'Familias e industria no aguantan.', [['Bono y tope temporal', 900, { apr: 4, eco: 1 }, 8], ['Negociar con eléctricas', 100, { apr: 1, con: -1 }, 5], ['Esperar', 0, { apr: -4, eco: -2 }, -6]]],
        ['Vertido contaminante', 'Un río amanece envenenado.', [['Limpieza y sanciones', 250, { apr: 2, con: -1 }, 9], ['Minimizar el daño', 0, { apr: -4 }, -7]]],
        ['Cierre de una central', 'Una comarca teme quedarse sin futuro.', [['Plan de transición justa', 600, { emp: 2, est: 2 }, 9], ['Prorrogar la actividad', 150, { emp: 1, con: -2 }, 3]]]] },
    cultura: { n: 'Cultura', ic: 'fa-masks-theater', m: 'apr', tabs: [['media', 'Prensa']],
      a: [['Bono cultural', 400, 90, { apr: 3 }, 8], ['Restaurar el patrimonio', 350, 90, { eco: 1, emp: 1, con: 1 }, 8], ['Festival internacional', 150, 60, { con: 2, apr: 1 }, 6]],
      d: [['Incendio en un monumento', 'Una joya del patrimonio queda dañada.', [['Reconstrucción', 500, { apr: 3, con: 1 }, 10], ['Pedir donativos', 60, { apr: -1 }, 2]]],
        ['Huelga en el cine y el teatro', 'El sector pide un estatuto propio.', [['Aprobarlo', 200, { apr: 2, emp: 1 }, 8], ['Aplazarlo', 0, { apr: -2 }, -3]]],
        ['Gran evento deportivo', 'El país opta a organizarlo.', [['Apostar fuerte', 900, { apr: 3, eco: 2, con: 1 }, 8], ['Renunciar', 0, { apr: -2 }, 0]]]] },
    igualdad: { n: 'Igualdad', ic: 'fa-venus-mars', m: 'apr', tabs: [['demo', 'Demografía']],
      a: [['Red de protección a víctimas', 300, 75, { est: 2, apr: 2 }, 10], ['Plan de conciliación familiar', 700, 120, { emp: 2, apr: 2 }, 9], ['Campaña contra la discriminación', 80, 45, { apr: 1, est: 1 }, 5]],
      d: [['Brecha salarial en el foco', 'Un informe sacude el debate público.', [['Auditorías obligatorias', 100, { apr: 2, con: -1 }, 7], ['Incentivos voluntarios', 300, { emp: 1 }, 5], ['Sin medidas', 0, { apr: -3 }, -5]]],
        ['Fallo en el sistema de protección', 'Un caso grave destapa carencias.', [['Reforma y refuerzo', 450, { apr: 2, est: 2 }, 10], ['Investigación interna', 20, { apr: -3 }, -4]]],
        ['Polémica por una ley', 'La aplicación provoca efectos no deseados.', [['Corregirla ya', 60, { apr: 1, est: 1 }, 7], ['Mantenerla', 0, { apr: -4, est: -1 }, -4]]]] }
  };
  // Expedientes propios de cada país: [ministerio, título, texto, opciones]
  const o = (t, c, fx, g) => [t, c, fx, g];
  const X = (m, t, d, a, b) => [m, t, d, [a, b]];
  const LOCAL = [
    [/espa|spain/, [
      X('vivienda', 'Alquiler turístico desbocado', 'Barrios enteros se llenan de pisos turísticos.', o('Limitar licencias', 100, { apr: 3, eco: -1 }, 8), o('Dejarlo a los municipios', 0, { apr: -3 }, -3)),
      X('transicion_ecologica', 'DANA en el Mediterráneo', 'Las inundaciones arrasan varias comarcas.', o('Reconstrucción y prevención', 1200, { apr: 4, est: 2 }, 11), o('Ayudas mínimas', 200, { apr: -5, est: -3 }, -7)),
      X('territorio', 'Pulso por la financiación autonómica', 'Varias comunidades rechazan el modelo.', o('Negociar un nuevo reparto', 900, { est: 3 }, 8), o('Prorrogar el actual', 0, { est: -3 }, -2))]],
    [/aleman|german|deutsch/, [
      X('economia', 'La industria del automóvil frena', 'Los grandes fabricantes anuncian recortes.', o('Plan de reconversión', 1100, { eco: 3, emp: 2 }, 9), o('Sin ayudas', 0, { emp: -4, apr: -2 }, -4)),
      X('transicion_ecologica', 'El precio de la energía', 'La industria amenaza con deslocalizarse.', o('Precio industrial subvencionado', 1000, { eco: 3, con: 1 }, 8), o('Acelerar renovables', 600, { eco: 1, apr: 1 }, 7)),
      X('economia', 'Choque por el freno de deuda', 'Tus socios discuten si relajar la regla fiscal.', o('Mantener la disciplina', 0, { con: 3, emp: -2 }, 4), o('Fondo extraordinario', 200, { eco: 2, con: -3 }, 5))]],
    [/corea|north.?korea|dprk/, [
      X('economia', 'Mala cosecha', 'Las reservas de alimentos caen peligrosamente.', o('Importaciones de urgencia', 900, { est: 3, apr: 2 }, 10), o('Racionamiento', 0, { apr: -5, est: -2 }, -4)),
      X('exteriores', 'Nueva ronda de sanciones', 'Se endurecen las restricciones internacionales.', o('Abrir canales de diálogo', 100, { con: 3, mil: -2 }, 7), o('Desafiarlas', 200, { mil: 2, eco: -3, con: -3 }, 3)),
      X('interior', 'Mercados informales en auge', 'El comercio no autorizado crece en la frontera.', o('Tolerarlos y gravarlos', 0, { eco: 2, est: -1 }, 6), o('Cerrarlos', 150, { est: 1, eco: -2, apr: -3 }, 2))]],
    [/estados.?unidos|eeuu|^usa?\b|united.?states/, [
      X('economia', 'Techo de deuda', 'El Congreso amenaza con bloquear los pagos.', o('Acuerdo con la oposición', 500, { con: 3, apr: -1 }, 9), o('Forzar el pulso', 0, { con: -4, est: -2 }, -5)),
      X('interior', 'Crisis en la frontera sur', 'Los centros de acogida están desbordados.', o('Refuerzo y más jueces', 800, { est: 3 }, 9), o('Medidas de emergencia', 200, { est: 1, apr: -2 }, 3)),
      X('sanidad', 'Precio de los medicamentos', 'La opinión pública exige actuar.', o('Negociar precios', 150, { apr: 4, con: -1 }, 8), o('No intervenir', 0, { apr: -3 }, -3))]],
    [/franc/, [
      X('trabajo', 'Huelga general por las pensiones', 'Transportes y refinerías paralizados.', o('Reabrir la negociación', 700, { est: 3, apr: 3, con: -2 }, 7), o('Mantener la reforma', 0, { est: -4, apr: -3, con: 3 }, 2)),
      X('interior', 'Disturbios en las periferias', 'Varias noches de altercados.', o('Plan social urgente', 600, { est: 3, apr: 1 }, 9), o('Toque de queda', 100, { est: 1, apr: -3 }, 3)),
      X('economia', 'Déficit bajo vigilancia', 'Bruselas pide un ajuste.', o('Presentar recortes', 0, { con: 4, apr: -4 }, 7), o('Pedir más plazo', 100, { con: -2, apr: 1 }, 3))]],
    [/marru|maroc|morocc/, [
      X('transicion_ecologica', 'Sequía prolongada', 'Los embalses están bajo mínimos.', o('Desaladoras y trasvases', 1000, { est: 3, eco: 2 }, 11), o('Restricciones', 0, { apr: -3, eco: -3 }, 1)),
      X('trabajo', 'Paro juvenil en las calles', 'Los jóvenes reclaman oportunidades.', o('Plan de primer empleo', 700, { emp: 4, est: 2 }, 9), o('Promesas', 10, { est: -4, apr: -3 }, -5)),
      X('vivienda', 'Reconstrucción de zonas de montaña', 'Aldeas aisladas siguen esperando.', o('Programa integral', 800, { apr: 4, est: 1 }, 10), o('Ayudas parciales', 200, { apr: -2 }, 1))]],
    [/rus/, [
      X('economia', 'El rublo se hunde', 'La moneda pierde valor a toda velocidad.', o('Controles de capital', 200, { est: 2, con: -3 }, 6), o('Subir tipos con fuerza', 0, { con: 2, emp: -3 }, 5)),
      X('trabajo', 'Falta de mano de obra', 'La industria no encuentra trabajadores.', o('Incentivos y formación', 700, { emp: 3, eco: 2 }, 9), o('Alargar jornadas', 0, { eco: 1, apr: -4 }, 1)),
      X('territorio', 'Colapso de la calefacción', 'Ciudades enteras sin suministro en pleno invierno.', o('Renovar la red', 900, { apr: 3, est: 3 }, 11), o('Reparar lo imprescindible', 200, { apr: -4 }, -2))]]
  ];
  (function () {
    const c = window.CURRENT_COUNTRY || {}, key = (String(c.id || '') + ' ' + String(c.name || '')).toLowerCase();
    const hit = LOCAL.find(l => l[0].test(String(c.id || '').toLowerCase()) || l[0].test(key));
    if (hit) hit[1].forEach(x => D[x[0]].d.push([x[1], x[2], x[3]]));
  })();
  const IDS = Object.keys(D);
  const LV = () => ({ facil: [0.8, 48], dificil: [1.2, 30], extremo: [1.35, 24] }[gameState.difficulty] || [1, 38]);
  const mc = () => window.MC || {};
  const name = id => (mc().names && mc().names[id]) || D[id].n;
  const visible = () => IDS.filter(id => (mc().hideMin || []).indexOf(id) < 0);
  const gone = id => !!(gameState.abolished && gameState.abolished[id]);
  const scale = () => Math.max(0.2, Math.min(6, (Number(mc().budget) || 200000) / 200000));
  const cost = base => Math.round(base * scale() * LV()[0] / 10) * 10;
  const fmt = n => Math.round(n).toLocaleString('es-ES');
  const day = () => gameState.daysInOffice || 1;

  function S() {
    let s = gameState.min;
    if (!s || typeof s !== 'object') s = gameState.min = { perf: {}, cd: {}, dos: [], seq: 0, log: [], acc: {}, nextDos: day() + 6, nextRep: day() + 30, sel: null, solved: 0, expired: 0 };
    visible().forEach(id => { if (s.perf[id] == null) s.perf[id] = 50; });
    return s;
  }
  function fx(o, mult) {
    const s = S();
    Object.keys(o || {}).forEach(k => {
      s.acc[k] = (s.acc[k] || 0) + o[k] * (mult || 1);
      const n = Math.trunc(s.acc[k]);
      if (n && gameState.metrics && gameState.metrics[k] != null) { gameState.metrics[k] = clamp(gameState.metrics[k] + n); s.acc[k] -= n; }
    });
  }
  const perf = (id, v) => { const s = S(); s.perf[id] = clamp((s.perf[id] == null ? 50 : s.perf[id]) + v); };
  function log(t) { const s = S(); s.log.unshift({ d: day(), t }); if (s.log.length > 30) s.log.length = 30; }
  function pay(amount, why, id) {
    if (!amount) return true;
    if ((Number(gameState.treasury) || 0) < amount) { toast('Fondos insuficientes: hacen falta ' + fmt(amount) + ' M€.', '#ef4444'); return false; }
    try { registerFinancialTransaction(why, -amount, id); } catch (e) { gameState.treasury -= amount; }
    return true;
  }
  const holderName = id => { const mid = gameState.ministers && gameState.ministers[id]; if (!mid) return null; try { const x = REAL_MINISTERS.find(q => q.id === mid) || getAvailableMinisters(id).find(q => q.id === mid); return x ? x.name : null; } catch (e) { return null; } };
  const fxText = o => Object.keys(o || {}).filter(k => o[k]).map(k => '<span class="' + (o[k] > 0 ? 'text-emerald-400' : 'text-rose-400') + '">' + (o[k] > 0 ? '+' : '') + o[k] + ' ' + MET[k] + '</span>').join(' · ');
  const efficiency = id => holderName(id) ? 1 : 0.6;   // sin ministro nombrado todo rinde menos

  // ---------- Órdenes ----------
  function act(id, i) {
    i = +i; const d = D[id]; if (!d || !d.a[i] || gone(id) || gameState.step !== 4) return false;
    const s = S(), a = d.a[i], key = id + ':' + i;
    if ((s.cd[key] || 0) > day()) { toast('Aún no puedes repetir esta actuación.', '#d9a726'); return false; }
    if (!pay(cost(a[1]), name(id) + ': ' + a[0], id)) return false;
    s.cd[key] = day() + a[2]; fx(a[3], efficiency(id)); perf(id, a[4] * efficiency(id));
    log(name(id) + ' aprueba «' + a[0] + '».'); gameState.latestNews = name(id) + ': ' + a[0] + '.';
    toast('<i class="fa-solid ' + d.ic + '"></i> <b>' + esc(a[0]) + '</b><br><span class="text-xs">' + fxText(a[3]) + '</span>', '#10b981');
    render(); return true;
  }
  function solve(uid, i) {
    uid = +uid; i = +i; const s = S(), x = s.dos.find(q => q.uid === uid); if (!x || gameState.step !== 4) return false;
    const d = D[x.m], c = d.d[x.k], o = c && c[2][i]; if (!o) return false;
    if (!pay(cost(o[1]), name(x.m) + ': ' + c[0], x.m)) return false;
    fx(o[2], efficiency(x.m)); perf(x.m, o[3]); s.dos = s.dos.filter(q => q.uid !== uid); s.solved++;
    log(name(x.m) + ' resuelve «' + c[0] + '»: ' + o[0] + '.'); gameState.latestNews = c[0] + ': el Gobierno opta por «' + o[0].toLowerCase() + '».';
    render(); return true;
  }
  function spawn() {
    const s = S(), free = visible().filter(id => !gone(id) && !s.dos.some(q => q.m === id));
    if (!free.length || s.dos.length >= 4) return;
    free.sort((a, b) => s.perf[a] - s.perf[b]);
    const id = free[Math.floor(Math.random() * Math.random() * free.length)];   // los peor gestionados dan más problemas
    let k = Math.floor(Math.random() * D[id].d.length);
    if (s['last_' + id] === k) k = (k + 1) % D[id].d.length;
    s['last_' + id] = k; s.dos.push({ uid: ++s.seq, m: id, k, born: day(), due: day() + LV()[1] });
    toast('<i class="fa-solid fa-folder-open text-amber-400"></i> Expediente en <b>' + esc(name(id)) + '</b>: ' + esc(D[id].d[k][0]) + ' <span class="text-xs">(' + LV()[1] + ' días)</span>', '#d9a726');
  }
  function daily() {
    const s = S(), now = day();
    s.dos.filter(q => gone(q.m)).forEach(q => { s.dos = s.dos.filter(z => z !== q); });
    s.dos.filter(q => q.due <= now).forEach(q => {
      const c = D[q.m].d[q.k]; perf(q.m, -10); const pen = { apr: -1.5, est: -1 }; pen[D[q.m].m] = (pen[D[q.m].m] || 0) - 1; fx(pen);
      s.dos = s.dos.filter(z => z.uid !== q.uid); s.expired++; log('Caduca sin respuesta «' + c[0] + '» (' + name(q.m) + ').');
      toast('<i class="fa-solid fa-hourglass-end text-rose-400"></i> Expediente caducado: <b>' + esc(c[0]) + '</b>', '#ef4444');
    });
    visible().forEach(id => { if (gone(id)) return; const p = s.perf[id], floor = holderName(id) ? 45 : 25; if (p > floor) perf(id, -0.12); else if (p < floor) perf(id, 0.05); });
    if (now >= s.nextDos) { spawn(); s.nextDos = now + 16 + Math.floor(Math.random() * 13); }
    if (now >= s.nextRep) { report(); s.nextRep = now + 30; }
  }
  function report() {
    const s = S(); let good = 0, bad = 0, off = 0;
    visible().forEach(id => {
      const k = D[id].m, o = {};
      if (gone(id)) { o[k] = -0.5; off++; } else if (s.perf[id] >= 68) { o[k] = 0.7; good++; } else if (s.perf[id] <= 32) { o[k] = -0.7; bad++; }
      fx(o);
    });
    if (good || bad || off) log('Balance mensual: ' + good + ' ministerios brillantes, ' + bad + ' en crisis, ' + off + ' áreas sin ministerio.');
  }

  // ---------- Pantalla ----------
  const bar = v => '<div class="h-1.5 bg-slate-950 rounded overflow-hidden"><div class="h-full ' + (v >= 65 ? 'bg-emerald-500' : v >= 35 ? 'bg-amber-500' : 'bg-red-500') + '" style="width:' + Math.round(v) + '%"></div></div>';
  const coopOwner = id => (window.COOP && COOP.ownerInfo ? COOP.ownerInfo(id) : null);
  function card(id) {
    const s = S(), d = D[id], n = s.dos.filter(q => q.m === id).length, w = coopOwner(id), off = gone(id), sel = s.sel === id;
    return '<button type="button" onclick="MIN.open(\'' + id + '\')" class="mn-card' + (sel ? ' sel' : '') + (off ? ' off' : '') + (w && w.mine ? ' mine' : '') + '">'
      + '<div class="flex items-center gap-2"><i class="fa-solid ' + d.ic + ' text-amber-400 w-4"></i><b class="flex-1 text-left leading-tight">' + esc(name(id)) + '</b>' + (n ? '<span class="mn-badge">' + n + '</span>' : '') + '</div>'
      + (off ? '<div class="text-[10px] text-rose-400 text-left">Suprimido · área desatendida</div>' : bar(s.perf[id]) + '<div class="flex justify-between text-[10px] text-slate-400"><span>' + esc(holderName(id) || 'Sin ministro') + '</span><span>' + Math.round(s.perf[id]) + '/100</span></div>')
      + (w ? '<div class="text-[10px] text-left" style="color:' + w.color + '"><i class="fa-solid fa-user mr-1"></i>' + esc(w.name) + (w.mine ? ' (tú)' : '') + '</div>' : '') + '</button>';
  }
  function dossier(q) {
    const c = D[q.m].d[q.k], left = Math.max(0, q.due - day());
    return '<div class="mn-dos"><div class="flex justify-between gap-2"><b class="text-amber-300">' + esc(c[0]) + '</b><span class="text-[10px] ' + (left <= 8 ? 'text-rose-400' : 'text-slate-400') + '">' + left + ' días</span></div><div class="text-[12px] text-slate-300 font-sans">' + esc(c[1]) + '</div>'
      + '<div class="grid gap-1">' + c[2].map((o, i) => '<button type="button" class="hoi-button rounded p-2 text-[11px] text-left" onclick="MIN.solve(' + q.uid + ',' + i + ')"><b>' + esc(o[0]) + '</b> <span class="text-slate-400">' + (o[1] ? '· ' + fmt(cost(o[1])) + ' M€' : '· sin coste') + '</span><br><span class="font-sans">' + fxText(o[2]) + '</span></button>').join('') + '</div></div>';
  }
  function detail(id) {
    const s = S(), d = D[id], off = gone(id);
    let h = '<div class="hoi-box p-4 rounded-xl space-y-3"><div class="flex justify-between items-center gap-2 flex-wrap"><h4 class="font-hoi-header text-2xl text-amber-400"><i class="fa-solid ' + d.ic + ' mr-2"></i>' + esc(name(id)) + '</h4>'
      + (off ? '<button type="button" class="hoi-button px-3 py-1 rounded text-[11px] text-emerald-300" onclick="restoreMinistry(\'' + id + '\')"><i class="fa-solid fa-rotate-left mr-1"></i>Restaurar</button>'
        : '<button type="button" class="hoi-button px-3 py-1 rounded text-[11px] text-rose-300" onclick="abolishMinistry(\'' + id + '\')"><i class="fa-solid fa-trash-can mr-1"></i>Suprimir</button>') + '</div>';
    if (off) return h + '<p class="text-xs text-slate-300 font-sans">Este ministerio no existe. Ahorra gasto cada mes, pero la ' + MET[d.m].toLowerCase() + ' se erosiona poco a poco.</p></div>';
    let opts = ''; try { const cur = gameState.ministers && gameState.ministers[id]; opts = getAvailableMinisters(id).map(m => '<option value="' + esc(m.id) + '"' + (cur === m.id ? ' selected' : '') + '>' + esc(m.name) + ' (' + esc(m.party) + ')</option>').join(''); } catch (e) { /* sin lista */ }
    h += '<div class="flex gap-2 items-center flex-wrap"><span class="text-[11px] text-slate-400">Titular:</span><select class="bg-slate-950 border border-slate-700 p-1.5 rounded text-xs text-slate-200" onchange="updateMinister(\'' + id + '\', this.value)"><option value="">-- Sin ministro (rinde al 60 %) --</option>' + opts + '</select>'
      + d.tabs.filter(t => document.getElementById('tab-btn-' + t[0])).map(t => '<button type="button" class="hoi-button px-2 py-1 rounded text-[11px]" onclick="switchTab(\'' + t[0] + '\')">' + t[1] + ' →</button>').join('') + '</div>';
    const ds = s.dos.filter(q => q.m === id);
    h += ds.length ? ds.map(dossier).join('') : '<div class="text-[12px] text-slate-500 font-sans">No hay expedientes abiertos.</div>';
    h += '<div class="text-[11px] text-amber-400 tracking-wider">ACTUACIONES</div><div class="grid grid-cols-1 md:grid-cols-3 gap-2">' + d.a.map((a, i) => {
      const wait = (s.cd[id + ':' + i] || 0) - day(), c = cost(a[1]), no = wait > 0 || (Number(gameState.treasury) || 0) < c;
      return '<button type="button" ' + (no ? 'disabled' : '') + ' class="hoi-button rounded p-2 text-[11px] text-left ' + (no ? 'opacity-50' : '') + '" onclick="MIN.act(\'' + id + '\',' + i + ')"><b>' + esc(a[0]) + '</b><br><span class="text-slate-400">' + fmt(c) + ' M€ · ' + (wait > 0 ? 'disponible en ' + wait + ' d' : 'recarga ' + a[2] + ' d') + '</span><br><span class="font-sans">' + fxText(a[3]) + '</span></button>';
    }).join('') + '</div></div>';
    return h;
  }
  function panel() {
    const s = S(), ids = visible();
    if (ids.indexOf(s.view || '') < 0) s.view = null;
    const mineFirst = ids.slice().sort((a, b) => ((coopOwner(b) || {}).mine ? 1 : 0) - ((coopOwner(a) || {}).mine ? 1 : 0));
    const sel = ids.indexOf(UI.sel) >= 0 ? UI.sel : (s.dos.length ? (s.dos.find(q => (coopOwner(q.m) || { mine: true }).mine) || s.dos[0]).m : mineFirst[0]);
    s.sel = sel;
    return '<div class="space-y-3 font-hoi-tech"><div class="hoi-box p-4 rounded-xl"><h3 class="font-hoi-header text-2xl text-amber-400"><i class="fa-solid fa-building-columns mr-2"></i>MINISTERIOS</h3><p class="text-[12px] text-slate-300 font-sans">Cada cartera tiene sus actuaciones y expedientes. Por encima de 68 de gestión mejora su indicador cada mes; por debajo de 32 lo hunde. Expedientes abiertos: <b class="text-amber-300">' + s.dos.length + '</b> · resueltos ' + s.solved + ' · caducados ' + s.expired + '.</p></div>'
      + '<div class="mn-grid">' + mineFirst.map(card).join('') + '</div>' + (sel ? detail(sel) : '')
      + (s.log.length ? '<div class="hoi-box p-3 rounded-xl"><div class="text-[11px] text-amber-400 tracking-wider">ACTIVIDAD DEL CONSEJO</div>' + s.log.slice(0, 10).map(l => '<div class="text-[11px] text-slate-300 font-sans">Día ' + l.d + ' · ' + esc(l.t) + '</div>').join('') + '</div>' : '') + '</div>';
  }
  const UI = { sel: null };   // la selección es de cada pantalla: no se sincroniza

  const css = document.createElement('style');
  css.textContent = '.mn-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:8px}.mn-card{display:flex;flex-direction:column;gap:5px;background:#11171b;border:1px solid #243039;border-radius:10px;padding:9px;font-size:12px;color:#e2e8f0;cursor:pointer;transition:border-color .15s,transform .15s}.mn-card:hover{border-color:#d9a726;transform:translateY(-1px)}.mn-card.mine{border-left:3px solid #10b981}.mn-card.sel{border-color:#f5cf68;box-shadow:0 0 0 1px #f5cf68 inset}.mn-card.off{opacity:.55}.mn-badge{background:#ef4444;color:#fff;border-radius:999px;font-size:10px;min-width:17px;height:17px;display:inline-flex;align-items:center;justify-content:center}.mn-dos{background:#0b1114;border:1px solid #8a6d1d;border-radius:10px;padding:10px;display:flex;flex-direction:column;gap:6px}.mn-nav-badge{margin-left:auto;background:#ef4444;color:#fff;border-radius:999px;font-size:10px;padding:0 6px}';
  document.head.appendChild(css);

  window.MIN = {
    act, solve, panel, detail, name, visible, cost: (id, i) => cost(D[id].a[i][1]), optCost: (uid, i) => { const q = S().dos.find(z => z.uid === +uid); return q ? cost(D[q.m].d[q.k][2][+i][1]) : 0; },
    dossierInfo: uid => { const q = S().dos.find(z => z.uid === +uid); return q ? { m: q.m, t: D[q.m].d[q.k][0], opts: D[q.m].d[q.k][2].map(o => o[0]) } : null; },
    actTitle: (id, i) => D[id] && D[id].a[i] ? D[id].a[i][0] : '', ids: IDS, state: S, spawn, daily, report,
    open: id => { UI.sel = id; render(); }
  };

  try {   // capítulos nuevos del Manual de mando
    MANUAL.splice(MANUAL.length - 1, 0,
      { icon: 'fa-building-columns', title: 'Ministerios', html: '<p>En <b>Ministerios</b> cada cartera tiene su nivel de <b>gestión</b> (0-100), tres <b>actuaciones</b> con coste y recarga, y <b>expedientes</b> con un plazo de entre 20 y 42 días según la dificultad. Si caducan, lo pagas.</p><p>Cada mes, una gestión de 68 o más mejora su indicador y una de 32 o menos lo hunde. Sin ministro nombrado todo rinde al 60 %.</p><p>Puedes <b>suprimir</b> ministerios: ahorras gasto, pero su área se va deteriorando. Se pueden restaurar.</p>' },
      { icon: 'fa-people-group', title: 'Cooperativo (2–4)', html: '<p>En la pantalla de inicio elige <b>Cooperativo</b>: uno crea la sala (preside y lleva el reloj) y hasta tres más entran con el código o el enlace.</p><p>Las carteras se reparten solas y el anfitrión puede cambiarlas. Cada uno solo decide en las suyas; todos ven el mismo país en su pantalla.</p><p>Las grandes crisis, las supresiones y los adelantos electorales se <b>votan</b> (desempata Presidencia). Los gastos grandes necesitan el visto bueno de <b>Hacienda</b>. Hay chat y registro de actividad en <b>Gobierno compartido</b>.</p><p>Si alguien se desconecta, sus carteras pasan temporalmente a Presidencia. El anfitrión debe mantener el juego abierto.</p>' });
  } catch (e) { /* sin manual */ }

  function addTab() {
    if (document.getElementById('tab-btn-min')) return;
    const b = document.createElement('button'); b.id = 'tab-btn-min'; b.className = 'nav-tab-btn'; b.setAttribute('onclick', "switchTab('min')");
    b.innerHTML = '<i class="fa-solid fa-building-columns text-amber-400 w-4 text-center"></i><span>Ministerios</span><span id="mn-count" class="mn-nav-badge" style="display:none"></span>';
    const cab = document.getElementById('tab-btn-cabinet');
    if (cab) { cab.parentNode.insertBefore(b, cab.nextSibling); const g = cab.closest('.nav-group'); if (g && g.dataset.ids) g.dataset.ids += ',min'; }
    else { const l = document.querySelector('.sidebar-nav-list'); if (l) l.appendChild(b); }
  }
  addTab();
  const badge = () => { const e = document.getElementById('mn-count'); if (!e) return; const s = gameState.min, n = s && gameState.step === 4 ? s.dos.filter(q => !window.COOP || !COOP.ownerInfo || (COOP.ownerInfo(q.m) || { mine: true }).mine).length : 0; e.textContent = n; e.style.display = n ? '' : 'none'; };
  const _rtc = renderTabContent;
  renderTabContent = function () { return gameState.activeTab === 'min' ? panel() : _rtc.apply(this, arguments); };
  const _r = render;
  render = function () { const r = _r.apply(this, arguments); try { badge(); } catch (e) { /* sin barra */ } return r; };
  const _t = gameTick;
  gameTick = function () { const b = gameState.daysInOffice; const r = _t.apply(this, arguments); if (gameState.step === 4 && gameState.daysInOffice !== b) { try { daily(); } catch (e) { console.error(e); } } return r; };
})();
