/* COHERENCIA.JS — Todo lo que sale en pantalla debe cuadrar con el año y con el país.
   • Cada decisión, evento, noticia o pop-up tiene una ventana de años (por su identificador o por palabras clave):
     en el año 2000 no hay apagón nacional en España, ni IA, ni Next Generation, ni Vito Quiles.
   • Los avisos que no cuadran se descartan antes de pintarse (y el juego sigue su curso).
   • La baraja de decisiones se rehace con lo que sí existía en cada época y se le añaden las decisiones propias
     de cada año y país (periodos.js).
   • En Francia, los bancos copiados de España (Ceuta, Cataluña, etc.) se descartan: se sustituyen por contenido francés. */
(function () {
  'use strict';
  const cid = () => (window.CURRENT_COUNTRY && CURRENT_COUNTRY.id) || 'espana';
  const yr = () => (gameState.currentDate ? gameState.currentDate.getFullYear() : 2000);
  const hist = () => !!(gameState.scenario && gameState.scenario.hist);
  const S = () => gameState.coh || (gameState.coh = { used: {}, n: 0, drop: 0, last: 0 });

  /* ---------- ventanas por identificador: [desde, hasta] (año; null = sin límite) ---------- */
  const Y = {
    // España — eventos dinámicos
    CRISIS_INFLACION: [2021], GEO_ARANCELES_EEUU: [2018], SPECIAL_VITO_QUILES_UAB: [2024], CAMPUS_24OCT: [2024], GEO_TRATADO_CHINA: [2015], GEO_SHOCK_PETROLEO: [2008], GEO_DEFICIT_UE: [2009],
    CIBERATAQUE_SEPE: [2015], CRISIS_VIVIENDA_ALQUILER: [2015], CONFLICTO_GIBRALTAR_POSTBREXIT: [2020], CIERRE_CENTRAL_NUCLEAR: [2009], OTAN_GASTO_DEFENSA: [2014], CRISIS_SECTOR_AUTOMOVIL: [2008],
    SABOTAJE_CABLE_SUBMARINO: [2022], PROTESTAS_CAMPESINAS_TRACTORADA: [2018], HUELGA_MEDICOS_ATENCION_PRIMARIA: [2019], TENSION_CATALUNA_FINANCIACION: [2012], CASO_ESPIONAJE_POLITICO: [2020],
    INVASION_TEXTIL_CHINA: [2022], REFORMA_PENSIONES_EDAD: [2013], CONFLICTO_DIPLOMATICO_ARGENTINA: [2024], PLAGA_INCENDIOS_VERANO: [2012], APAGON_DIGITAL_RED_TELEFONICA: [2019],
    LEGALIZACION_CANNABIS_DEBATE: [2012], DESABASTECIMIENTO_MEDICAMENTOS: [2019], EXCESO_MORTALIDAD_CALOR: [2003], PROTESTAS_TAXISTAS_VTC: [2014], CRISIS_INDUSTRIA_AZULEJERA: [2008],
    CONFLEX_SINDICATOS_PATRONAL_SMI: [2004], ESCANDALO_APUESTAS_DEPORTIVAS: [2012], FUGA_DE_CABEZAS_CIENTIFICAS: [2009], TENSION_RELIGION_AULAS: [2004], CRISIS_VIVIENDA_TURISTICA: [2014],
    ARANCELES_CHINA_VEHICULO_ELECTRICO: [2023], PAGO_POR_USO_AUTOVIAS: [2017], CRISIS_ACEITE_DE_OLIVA: [2019], TENSION_IGLESIA_ABUSOS: [2018], CRECIMIENTO_DEUDA_AUTONOMICA: [2010],
    NUCLEARES_FRANCIA_FUSION: [2008], CASO_WHATSAPP_PRIVACIDAD: [2012], PROTESTAS_ESTUDIANTILES_EBAU: [2017], INVASION_AVISPA_ASIATICA: [2010], SABOTAJE_LINEA_TREN_MERCANCIAS: [2010],
    ESCANDALO_BOLSAS_PLASTICO: [2021], CRISIS_SECTOR_AUDIOVISUAL: [2020], REGULACION_IA_ALGORITMOS: [2022], CRISIS_TURISMO_MASIFICACION: [2015], CONFLICTO_DIPLOMATICO_ALGERIA: [2021],
    TENSION_CARRERA_MILITAR_MUJERES: [2010], CRISIS_GANADERIA_EXTENSIVA: [2019], AMPLIACION_PUERTO_VALENCIA: [2010], CRISIS_CENTROS_MENORES: [2016], CAIDA_TURISMO_REINO_UNIDO: [2016],
    REGULACION_INFLUENCERS_PUBLICIDAD: [2019], POLEMICA_SECTORES_ELECTRIFICA: [2022], CONFLICTO_DERECHOS_DE_AUTOR_AI: [2023], INCUMPLIMIENTO_LEY_PARIDAD: [2021], DESERTIZACION_ESCUELAS_RURALES: [2015],
    CRISIS_PESCA_MARRUECOS: [2016], CRISIS_CEMENTERIOS_NUCLEARES: [2004], TENSION_PAGOS_EN_EFECTIVO: [2012], CONFLICTO_TAXIS_AEROPUERTO_MADRID: [2010], PROTESTAS_PERSONAL_CABINA_AVION: [2012],
    POLEMICA_SECTOR_CARNICO: [2020], CRISIS_INSTITUTO_CERVANTES: [2010], AMPLIACION_EDAD_EDUCACION_OBLIGATORIA: [2020], COMPRA_CEMENTERAS_ESTATALES: [2008], CRISIS_ENERGIA_EOLICA_GALICIA: [2018],
    TENSION_EMBAJADA_ISRAEL: [2024], REGULACION_PATINETES_ELECTRICOS: [2018], CRISIS_CONSUMO_CARNE_VEGETAL: [2018], CAIDA_PORTALES_INMOBILIARIOS: [2022], CRISIS_PROFESORADO_SECUNDARIA: [2019],
    POLEMICA_SECTOR_PEAJE_HORMIGON: [2012], CRISIS_LITIO_EXTREMADURA: [2018], POLEMICA_TASA_BEBIDAS_AZUCARADAS: [2016], TENSION_COMPRAS_INTELIGENCIA_ARTIFICIAL_DEFENSA: [2022],
    CONFLICTO_REGADIO_DONANA: [2015], SABOTAJE_REDE_FIBRA_OPTICA_RURAL: [2015], POLEMICA_IMPUESTO_GRANDES_FORTUNAS: [2022], CRISIS_PROFESION_ENFERMERIA: [2010], TENSION_CONSTITUCIONAL_INDULTOS: [2019],
    CRISIS_LITIGIOS_SISTEMA_SOLAR: [2013], REGULACION_VAPEADORES_JUVENIL: [2015], ACCESO_A_LA_UNIVERSIDAD_GRATUITA: [2018], DESBORDAMIENTO_SISTEMA_ASILO: [2015], CRISIS_MEDIO_AMBIENTE_MAR_MENOR: [2016],
    POLEMICA_SECTOR_SIDERURGICO: [2020], POLEMICA_JORNADA_37_HORAS: [2022], CRISIS_INMIGRACION_CANARIAS: [2006], HACKEO_RED_CATASTRO_ESTATAL: [2015], AMPLIACION_PEAJES_CATALUNA: [2012],
    TENSION_PRESUPUESTOS_EJERCITO: [2010], TENSION_PRESUPUESTOS_EJPSITO: [2010], CRISIS_PESCA_MEDITERRANEO: [2019], AMPLIACION_REGIMEN_AUTONOMOS: [2019], RESTRUCTURACION_CORREOS: [2010],
    CRISIS_EXPLOTACION_PETROLEO_CANARIAS: [2010], REGULACION_CASINO_MADRID_BARCELONA: [2012], ESCANDALO_COMPRA_VOTOS_CORREO: [2015], NUEVA_PANDEMIA_ALERTA_GLOBAL: [2003],
    REGULACION_PROSTITUCION_ABOLICION: [2010], AMPLIACION_PARQUE_DONANA_COMPRA: [2015], CRISIS_ABASTECIMIENTO_ACERO: [2016], PROTESTAS_REPARTIDORES_DELIVERY: [2019], PEAJE_CONTAMINACION_CIUDADES: [2019],
    CRISIS_CENTROS_COMERCIALES: [2010], CRISIS_SISTEMA_DENTISTA_PUBLICO: [2015], PEAJE_CARBONO_FRONTERA_UE: [2021], REFORMA_CODIGO_PENAL_HURTOS: [2018], FUGA_DE_OFICINAS_GIBRALTAR: [2010],
    REGULACION_DOPAJEDIGITAL_VIDEOJUEGOS: [2018], CONFLICTO_DIPLOMATICO_MÉXICO: [2019], CRISIS_ACREDITACIONES_PRENSA: [2020], CRISIS_INSTITUTOS_FP_DUAL: [2012], TENSION_PRECIOS_FARMACIA_PESO: [2023],
    SABOTAJE_TORRES_ALTA_TENSION: [2015], REGULACION_IA_EN_LA_JUSTICIA: [2022],
    // España — decisiones del paquete «ACTUAL»
    101: [2012], 102: [2018], 103: [2019], 152: [2019], 104: [2014], 150: [2014], 105: [2022], 148: [2022], 106: [2000], 107: [2001], 202: [2001], 155: [2001], 108: [2009], 151: [2009], 109: [2000],
    110: [2011], 205: [2020], 111: [2015], 112: [2011], 113: [2006], 114: [2018], 115: [2023], 116: [2000], 117: [2018], 118: [2019], 119: [2018], 120: [2019], 121: [2007], 122: [2012], 156: [2012],
    123: [2019], 124: [2021], 125: [2023], 126: [2019], 127: [2017], 128: [2022], 214: [2022], 129: [2020], 130: [2018], 131: [2010], 132: [2007], 133: [2006], 134: [2023], 135: [2000], 136: [2019],
    137: [2022], 138: [2023], 139: [2022], 207: [2021], 140: [2009], 141: [2010], 142: [2000], 143: [2006], 153: [2006], 144: [2000], 145: [2019], 146: [2018], 147: [2010], 149: [2013], 154: [2023],
    157: [2019], 201: [2022], 203: [2006], 204: [2021], 206: [2018], 208: [2017], 209: [2000], 210: [2011], 211: [2010], 212: [2007], 213: [2018], 215: [2004],
    // España — avisos de prensa (NEWS_n)
    NEWS_7: [2019], NEWS_8: [2019], NEWS_9: [2008], NEWS_10: [2005], NEWS_12: [2010], NEWS_15: [2019], NEWS_16: [2004], NEWS_21: [2020], NEWS_25: [2012], NEWS_28: [2003], NEWS_32: [2009], NEWS_33: [2008],
    NEWS_35: [2021], NEWS_36: [2018], NEWS_40: [2018], NEWS_42: [2020], NEWS_43: [2022], NEWS_44: [2022], NEWS_46: [2020], NEWS_47: [2019], NEWS_52: [2015], NEWS_53: [2010], NEWS_54: [2020],
    NEWS_58: [2016], NEWS_59: [2019], NEWS_60: [2012], NEWS_61: [2015], NEWS_65: [2015], NEWS_66: [2019], NEWS_70: [2007], NEWS_71: [2012], NEWS_72: [2018], NEWS_73: [2013], NEWS_75: [2013],
    NEWS_78: [2019], NEWS_80: [2020], NEWS_84: [2018], NEWS_85: [2012], NEWS_86: [2023], NEWS_87: [2019], NEWS_91: [2012], NEWS_93: [2019], NEWS_100: [2013], NEWS_101: [2018], NEWS_103: [2018],
    NEWS_104: [2015], NEWS_108: [2010], NEWS_110: [2016], NEWS_111: [2017], NEWS_119: [2005],
    // vivienda
    HOUS_1: [2006], HOUS_2: [2015], HOUS_3: [2009], HOUS_4: [2013],
    // relaciones exteriores
    INTL_usb: [2013], INTL_ust: [2018], INTL_cni: [2021], INTL_deP: [2019], INTL_lan: [2006],
    // otros países — decisiones y eventos propios
    RU_DRONES: [2023], RU_MOVILIZACION: [2022], RU_SANCIONES: [2014], RU_PETROLEO: [2022], RU_CIBER: [2010],
    DE_AFDBAN: [2017], DE_FRENO: [2009], DE_AUTO: [2015], DE_BUNDESWEHR: [2014], DE_CIBER: [2010],
    US_MEDICAID: [2010], US_ENERGIA: [2008], US_IA: [2023], US_UCRANIA: [2022], US_DEUDA: [2011], US_CORTE: [2022], US_ARANCELES: [2018],
    KP_CIBER: [2014], KP_RUSIA: [2022], KP_MERCADOS: [2003],
    GEO_ADUANAS_CEUTA_MELILLA: [2018], CRISIS_CAJA_COMPENSACION: [2012], GEO_SAHARA_AUTONOMIA: [2007], SPECIAL_GIGAFACTORIA_BATERIAS: [2022], REGULACION_REFORMA_ELECTORAL: [2011],
    ESCANDALO_ENRIQUECIMIENTO_ILICITO: [2015], TENSION_MIGRACION_SUBSAHARIANA: [2005], SPECIAL_MODERNIZACION_MILITAR: [2015], SPECIAL_CANNABIS_RIF: [2021], SPECIAL_MUDAWANA: [2003], PROTESTAS_AMNISTIA_RIF: [2017]
  };

  /* ---------- ventanas por palabras clave: [expresión, desde, hasta, países] ---------- */
  const X = [
    [/covid|pandemia de|coronavirus|confinamiento|estado de alarma sanitario/i, 2020], [/podemos|indignados|15-?M\b/i, 2011], [/\bvox\b|abascal/i, 2013], [/\bsumar\b|Yolanda D[ií]az/i, 2023],
    [/Ucrania|OTAN.{0,20}flanco este|Donbás|Kiev/i, 2014], [/Next ?Generation|fondos de recuperaci/i, 2020], [/brexit/i, 2016], [/Trump/i, 2016], [/Biden/i, 2020], [/Feij[oó]o/i, 2022, null, ['espana']],
    [/Casado\b/i, 2018, null, ['espana']], [/S[aá]nchez\b/i, 2014, null, ['espana']], [/Rajoy/i, 2003, null, ['espana']], [/Macron/i, 2016, null, ['francia']], [/Hollande/i, 2011, null, ['francia']],
    [/Merkel/i, 2005, null, ['alemania']], [/Scholz/i, 2018, null, ['alemania']], [/bitcoin|criptomoneda|criptoactivo|blockchain/i, 2013], [/inteligencia artificial|ChatGPT|IA generativa/i, 2022],
    [/TikTok|Instagram|influencer|streamer/i, 2018], [/redes sociales|youtuber/i, 2008], [/teletrabajo/i, 2019], [/\b5G\b/i, 2018], [/Netflix|HBO|streaming/i, 2010], [/Estado palestino|genocidio|Gaza/i, 2008],
    [/Airbnb|pisos tur[ií]sticos|alquiler tur[ií]stico|apartamentos tur[ií]sticos/i, 2013], [/ley de dependencia|ayuda a la dependencia/i, 2006], [/matrimonio igualitario|matrimonio homosexual/i, 2004],
    [/amnist[ií]a/i, 2019, null, ['espana']], [/cambio clim[aá]tico|emergencia clim[aá]tica|descarbonizaci[oó]n/i, 2005], [/Fridays|Greta/i, 2018], [/smartphone|\bapps?\b/i, 2007], [/Procés|proc[eé]s/i, 2012, null, ['espana']],
    [/Bildu/i, 2011, null, ['espana']], [/apag[oó]n (nacional|el[eé]ctrico|general)|cero el[eé]ctrico|colapso el[eé]ctrico|cortes? (de|en) la red el[eé]ctrica/i, 2025, null, ['espana']],
    [/apag[oó]n (nacional|el[eé]ctrico|general)|colapso el[eé]ctrico/i, 2003, null, ['eeuu']], [/apag[oó]n (nacional|el[eé]ctrico|general)|colapso el[eé]ctrico/i, 2005, null, ['alemania', 'rusia']],
    [/apag[oó]n (nacional|el[eé]ctrico|general)|colapso el[eé]ctrico/i, 2006, null, ['francia']], [/crisis energ[eé]tica/i, 2005, null, ['espana', 'francia']], [/precio de la luz|factura de la luz|tarifa de la luz/i, 2008],
    [/transici[oó]n ecol[oó]gica|pacto verde|green deal/i, 2018], [/veh[ií]culos? el[eé]ctricos?|coche el[eé]ctrico/i, 2014], [/\b(Uber|Cabify|VTC|Glovo|Deliveroo|riders?)\b/i, 2014],
    [/zonas? de bajas emisiones|\bZBE\b/i, 2018], [/Agenda 2030|\bODS\b/i, 2015], [/okupa|ocupaci[oó]n de viviendas/i, 2015], [/Frontex/i, 2005], [/Estado Isl[aá]mico|Daesh|\bISIS\b/i, 2013],
    [/fake news|bulos|desinformaci[oó]n/i, 2016], [/Twitter|Facebook/i, 2008], [/WhatsApp/i, 2012], [/podcast/i, 2012], [/Starlink|metaverso/i, 2020], [/Open Arms|Aquarius/i, 2018], [/\bDANA\b/i, 2019],
    [/Ciudadanos\b|Albert Rivera/i, 2014, null, ['espana']], [/ley de bienestar animal/i, 2020], [/Pegasus/i, 2021], [/cumbre iberoamericana/i, 2000, null, ['espana']],
    [/\bETA\b|Batasuna/i, 2000, 2011, ['espana']], [/pesetas?\b/i, 2000, 2002, ['espana']], [/Felipe VI|rey Felipe/i, 2014, null, ['espana']], [/rey Juan Carlos/i, 2000, 2014, ['espana']],
    [/Mohamed VI/i, 1999], [/Tesla|SpaceX|OpenAI/i, 2012], [/Spotify/i, 2010], [/iPhone/i, 2008]
  ];

  /* ---------- Francia: lo copiado de España (Ceuta, Cataluña…) no pinta nada ---------- */
  const SPAIN = /Ceuta|Melilla|Gibraltar|Catalu|Canarias|Baleares|Andaluc|Do[ñn]ana|Mar Menor|Euskadi|\bvasco|Moncloa|AIReF|Espa[ñn]a|espa[ñn]ol|Madrid|Barcelona|Sevilla|Valencia|Galicia|Rioja|Ebro\b|Castell[oó]n|Arag[oó]n|Almer[ií]a|Extremadura|Cervantes|\bINE\b|Correos|\bSEPE\b|\bBOE\b|Medgaz|Argelia|Marruecos|Banco de Espa|peseta|Congreso de los Diputados|Guardia Civil|Mossos|Cortes Generales|Zarra|Chafarinas|Harrier|Santa B[aá]rbara|LFP|Telef[oó]nica|\bAVE\b|\bIBEX/i;
  let COPY = null;
  const copyIds = () => { if (!COPY) { COPY = new Set(); try { if (typeof DYNAMIC_EVENTS !== 'undefined') DYNAMIC_EVENTS.forEach(e => COPY.add(String(e.id))); } catch (e) { /* sin banco */ } } return COPY; };

  /* ---------- decisiones por época (periodos.js) ---------- */
  const PER = () => { const P = window.PERIODOS && PERIODOS[cid()]; return P || []; };
  const perById = id => { const P = PER(); for (let i = 0; i < P.length; i++) if (P[i].id === id) return P[i]; return null; };
  function lacOk(y) { return (y >= 2004 && y <= 2005) || (y >= 2011 && y <= 2012) || y >= 2025; }
  const text = o => [o.title, o.desc, o.cat, o.category, o.text, o.headline].concat((o.options || []).map(p => (p.text || '') + ' ' + (p.news || '') + ' ' + (p.description || ''))).filter(Boolean).join(' ');

  function ok(o, y, c) {
    if (!o || !hist()) return true; y = y || yr(); c = c || cid();
    const id = String(o.id == null ? '' : o.id);
    if (/^P_/.test(id)) { const p = perById(id); return !p || (y >= p.from && y <= p.to); }
    if (/^(H_|B_|X_|EU_|GOV_|S_|E_|UE_|CAMP_)/i.test(id) && id !== 'CAMPUS_24OCT') return true;
    const txt = text(o);
    if (c === 'francia' && (copyIds().has(id) || /^(NEWS|HOUS|LNK)_\d+$/.test(id) || /^INTL_(?!fr)/.test(id) || SPAIN.test(txt))) return false;
    if (/^(francia|alemania|eeuu|rusia|corea)/.test(c) && /Zarzuela|\bel rey\b|\bmonarqu|Madrid|espa[ñn]ol|Moncloa|Cortes Generales/i.test(txt)) return false;
    if (c === 'marruecos' && /deuda espa[ñn]ola|en Madrid\b/i.test(txt) && !/^INTL_/.test(id)) return false;
    if (c === 'espana' && id === 'INTL_lac') return lacOk(y);
    if (/^INTL_/.test(id) && Y[id]) { const w = Y[id]; if (y < w[0] || (w[1] && y > w[1])) return false; }
    const w = Y[id] || Y[id.replace(/^(GEO|REGULACION|CRISIS|SPECIAL|ESCANDALO|TENSION|POLEMICA)_/, '$1_')];
    if (w && (y < w[0] || (w[1] != null && y > w[1]))) return false;
    for (let i = 0; i < X.length; i++) { const r = X[i]; if (r[3] && r[3].indexOf(c) < 0) continue; if (r[0].test(txt) && (y < r[1] || (r[2] != null && y > r[2]))) return false; }
    if (c === 'alemania' && /^DE_ENERGIA$/.test(id) && /transici[oó]n energ/i.test(txt) && y < 2011) return false;
    return true;
  }
  window.COH = { ok, years: Y, rules: X };

  /* ---------- baraja de decisiones ---------- */
  function mkPer(p) {
    const st = s => { const m = { e: 'eco', s: 'est', m: 'emp', c: 'con', a: 'apr', l: 'mil' }, o = {}; String(s || '').trim().split(/\s+/).forEach(t => { const k = m[t[0]]; if (k && t.length > 1) o[k] = Number(t.slice(1)); }); return o; };
    return { id: p.id, category: p.cat, title: p.title, desc: p.desc, options: p.o.map(q => { const r = { text: q[0], stats: st(q[1]) }; if (q[2]) r.cost = q[2]; if (q[3]) r.news = q[3]; return r; }) };
  }
  function perDue(y) { return PER().filter(p => y >= p.from && y <= p.to && !S().used[p.id]); }
  function baseBank() {
    try { const key = (typeof bdeSid === 'function' && bdeSid() === 'TRANSICION') ? 'TRANSICION' : 'ACTUAL'; return (DECISION_BANK[key] || DECISION_BANK.ACTUAL) || []; } catch (e) { return []; }
  }
  function rebuild() {
    const y = yr(), used = gameState.usedDecisionIds || [];
    let pool = JSON.parse(JSON.stringify(baseBank())).filter(d => ok(d, y));
    const per = PER().filter(p => y >= p.from && y <= p.to).map(mkPer);
    pool = pool.concat(per).map(d => ({ d, k: (used.includes(d.id) ? 1 : 0) + Math.random() * .9 - (/^P_/.test(String(d.id)) && !used.includes(d.id) ? .6 : 0) })).sort((a, b) => a.k - b.k).map(x => x.d);
    if (!pool.length) pool = JSON.parse(JSON.stringify(baseBank()));
    gameState.decisions = pool; gameState.currentDecisionIdx = 0;
  }
  function fixDeck() {
    if (!hist() || gameState.step !== 4 || !Array.isArray(gameState.decisions)) return;
    const y = yr(), c = S(), cur = gameState.decisions[gameState.currentDecisionIdx];
    if (gameState.currentDecisionIdx >= gameState.decisions.length) { rebuild(); return; }
    const keep = gameState.decisions.filter((d, i) => i < gameState.currentDecisionIdx || d === cur || ok(d, y));
    if (keep.length !== gameState.decisions.length) { c.drop += gameState.decisions.length - keep.length; const k = keep.indexOf(cur); gameState.decisions = keep; gameState.currentDecisionIdx = k >= 0 ? k : Math.min(gameState.currentDecisionIdx, keep.length); }
    // decisiones propias del año: se cuelan justo después de la actual
    const due = perDue(y).filter(p => !gameState.decisions.some(d => d.id === p.id));
    if (due.length && (gameState.daysInOffice || 0) - (c.last || 0) >= 20) {
      const p = due[Math.floor(Math.random() * due.length)]; c.last = gameState.daysInOffice;
      gameState.decisions.splice(Math.min(gameState.decisions.length, gameState.currentDecisionIdx + 1), 0, mkPer(p)); c.used[p.id] = 1;
    }
    if (gameState.currentDecisionIdx >= gameState.decisions.length) rebuild();
  }
  window.COH.fixDeck = fixDeck; window.COH.rebuild = rebuild;

  /* ---------- avisos emergentes que no cuadran: se descartan antes de pintarse ---------- */
  function purge() {
    if (!hist() || !gameState || gameState.step !== 4) return false; let hit = false;
    const e = gameState.activeDynamicEvent, n = gameState.activeNewsPopup;
    if (e && !ok(e)) { gameState.activeDynamicEvent = null; try { if (e.id && gameState.triggeredDynamicEvents) gameState.triggeredDynamicEvents = gameState.triggeredDynamicEvents.filter(x => x !== e.id); } catch (x) { /* sin lista */ } hit = true; }
    if (n && !ok(n)) { gameState.activeNewsPopup = null; hit = true; }
    if (hit) { S().drop++; if (gameState.gameSpeed === 0) { try { setGameSpeed(gameState.prevSpeed || 1); } catch (x) { gameState.gameSpeed = 1; } } }
    return hit;
  }
  const _r = window.render;
  if (typeof _r === 'function') render = function () { try { purge(); fixDeck(); } catch (e) { console.error('[coherencia]', e); } return _r.apply(this, arguments); };
  // parche de condición: los eventos que no cuadran ni siquiera se eligen
  let patched = null;
  function patch() {
    try {
      if (typeof DYNAMIC_EVENTS === 'undefined' || patched === DYNAMIC_EVENTS) return; patched = DYNAMIC_EVENTS;
      DYNAMIC_EVENTS.forEach(ev => { if (ev.__coh) return; ev.__coh = 1; const c0 = ev.condition; ev.condition = m => ok(ev) && (typeof c0 === 'function' ? c0(m) : true); });
    } catch (e) { /* sin eventos */ }
  }
  const _gt = window.gameTick;
  gameTick = function () {
    const b = gameState.daysInOffice, r = _gt.apply(this, arguments);
    if (gameState.daysInOffice !== b && gameState.step === 4) { try { patch(); purge(); if ((gameState.daysInOffice || 0) % 7 === 0) fixDeck(); } catch (e) { console.error('[coherencia]', e); } }
    return r;
  };
  const _sg = window.startGovernance;
  if (typeof _sg === 'function') startGovernance = function () { const r = _sg.apply(this, arguments); try { patch(); gameState.coh = null; if (hist()) rebuild(); } catch (e) { console.error('[coherencia]', e); } return r; };

  /* ---------- otros pozos: expedientes ministeriales y decisiones de cartera ---------- */
  setInterval(() => {
    try {
      if (!hist() || !gameState || gameState.step !== 4) return;
      if (window.CART && CART.bank && gameState.cart && Array.isArray(gameState.cart.pend)) gameState.cart.pend = gameState.cart.pend.filter(q => { const d = CART.bank[q.m] && CART.bank[q.m].d && CART.bank[q.m].d[q.i]; return !d || ok({ id: 'CART', title: d.t, desc: d.x || '', options: (d.o || []).map(o => ({ text: o.t })) }); });
    } catch (e) { /* sin carteras */ }
  }, 3000);
})();
