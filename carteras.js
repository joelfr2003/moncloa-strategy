/* CARTERAS.JS — Cada cartera tiene su apartado en el menú: indicadores propios, decisiones de despacho y leyes/programas.
   En cooperativo cada jugador solo ve (y decide) los apartados de las carteras que lleva. */
(function () {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clamp = v => Math.max(0, Math.min(100, v));
  const MET = { eco: 'Economía', est: 'Estabilidad', emp: 'Empleo', con: 'Confianza', apr: 'Aprobación', mil: 'Ejército' };
  const toast = (h, c) => { try { goalsToast(h, c || '#38bdf8'); } catch (e) { /* sin aviso */ } };

  // k: indicadores. d: "Título|Contexto|Opción;coste;i1,i2,i3;efectos|..."  p: "Ley o programa;coste;días;i1,i2,i3;efectos"
  const B = {
  economia: { k: ['Cuentas públicas', 'Tejido empresarial', 'Justicia fiscal'], d: [
    'Reforma del impuesto de sociedades|La patronal y los sindicatos presentan propuestas opuestas.|Bajarlo a las pymes;700;-6,10,-2;eco2,emp1|Subirlo a las grandes;0;7,-6,8;apr2,eco-1|Dejarlo como está;0;0,0,-3;',
    'Fraude en el IVA|Una trama de facturas falsas vacía la recaudación.|Reforzar la inspección;250;8,-2,8;con1|Amnistía a cambio de cobrar ya;0;10,0,-12;apr-3',
    'Rescate de una aerolínea|La compañía de bandera no puede pagar las nóminas.|Rescatarla;1100;-10,8,-3;emp2|Préstamo con condiciones;450;-3,5,2;emp1|Dejarla caer;0;4,-9,0;emp-3,apr-1',
    'Digitalización de autónomos|Piden ayudas para adaptarse a la factura electrónica.|Kit digital;350;-3,9,1;eco1|Prorrogar la obligación;0;-2,3,-1;',
    'Impuesto a la banca|Los beneficios del sector baten récords.|Gravamen extraordinario;0;8,-4,8;apr2,con-2|Pacto de aportación voluntaria;0;3,1,1;con1|Descartarlo;0;-2,3,-5;apr-1',
    'Revisión del gasto|Una auditoría detecta partidas duplicadas.|Recortar duplicidades;0;10,0,2;apr-1,con2|Reinvertirlas;100;1,5,3;eco1'],
    p: ['Ley de segunda oportunidad;500;70;2,12,6;emp2,eco1', 'Agencia tributaria moderna;900;110;14,0,12;con2', 'Estrategia de reindustrialización;1800;150;-4,20,2;eco4,emp3'] },
  interior: { k: ['Seguridad ciudadana', 'Emergencias', 'Fronteras'], d: [
    'Plantillas policiales|Faltan agentes en las comisarías de las grandes ciudades.|Oposiciones extraordinarias;600;12,2,3;est2|Horas extra;200;5,0,0;|Reorganizar destinos;0;3,-2,-2;est-1',
    'Presión en la frontera|Aumentan de golpe las llegadas irregulares.|Refuerzo humanitario y acogida;450;0,4,6;apr1|Blindar el perímetro;300;1,0,12;apr-1,est1|Pedir ayuda a los aliados;50;0,0,5;con1',
    'Manifestación masiva|Dos convocatorias rivales coinciden el sábado.|Dispositivo amplio;150;7,2,0;est2|Prohibir una de ellas;0;-3,0,0;est-2,apr-2|Mediar horarios;20;3,0,0;est1',
    'Protección civil|Los equipos de rescate trabajan con material caducado.|Renovar equipos;500;1,14,0;apr1|Convenios con voluntarios;80;0,5,0;|Aplazar;0;0,-8,0;',
    'Cámaras con reconocimiento facial|Varias ciudades piden permiso para instalarlas.|Autorizarlas con control judicial;150;9,0,3;apr-1,est1|Rechazarlas;0;-3,0,0;apr1',
    'Tráfico y siniestralidad|Sube la mortalidad en carretera.|Arreglar puntos negros;350;6,5,0;apr1|Más radares y multas;50;5,0,0;apr-2'],
    p: ['Plan de ciberpolicía;700;90;14,6,0;est3', 'Unidad nacional de catástrofes;1100;120;0,22,0;apr3,est2', 'Sistema integrado de fronteras;900;100;3,2,20;est2,con1'] },
  defensa: { k: ['Operatividad', 'Moral de la tropa', 'Industria militar'], d: [
    'Contrato de blindados|Dos ofertas: una nacional y otra extranjera más barata.|Fabricante nacional;900;7,2,14;emp2,mil1|Compra exterior;600;9,0,-5;mil2,con1|Aplazar el programa;0;-7,-2,-5;mil-1',
    'Reclutamiento en mínimos|Las plazas de soldado quedan sin cubrir.|Subir sueldos;500;5,12,0;mil2|Campaña publicitaria;120;3,2,0;|Rebajar requisitos;0;-3,-4,0;',
    'Base militar discutida|Un municipio protesta por el ruido de los cazas.|Compensar al municipio;250;1,1,0;apr2|Mantener los vuelos;0;4,2,0;apr-2|Reducir entrenamientos;0;-8,-2,0;apr1',
    'Vivienda para militares|Los destinados no pueden pagar el alquiler.|Residencias nuevas;450;2,12,0;mil1|Complemento de destino;200;0,7,0;',
    'Exportación de armas polémica|Un país en tensión quiere comprar material.|Autorizar;0;0,0,12;eco2,con-2,apr-2|Denegar;0;0,0,-6;con2,apr1',
    'Misión de rescate|Compatriotas atrapados en una zona de conflicto.|Operación militar;350;6,7,0;apr3,mil1|Vía diplomática;50;0,-2,0;con1'],
    p: ['Escudo antimisiles;2200;150;22,2,10;mil6,con1', 'Carrera militar digna;900;90;4,22,0;mil3,apr1', 'Polo de drones;1100;120;8,0,22;eco2,emp2,mil2'] },
  vivienda: { k: ['Parque público', 'Alquiler asequible', 'Servicios sociales'], d: [
    'Pisos turísticos|Los barrios céntricos se quedan sin vecinos.|Limitar licencias;0;0,10,0;apr2,eco-1|Impuesto específico;0;3,5,2;apr1|No regular;0;0,-8,0;eco1,apr-2',
    'Suelo militar sin uso|Defensa puede cederlo para construir.|Vivienda pública;700;14,5,0;emp1,apr1|Venderlo;0;-6,-2,6;eco1',
    'Desahucios|Varias familias con menores van a ser desalojadas.|Moratoria y compensación;350;0,3,9;apr2,con-1|Realojo urgente;200;-2,0,8;apr1|Cumplir la ley sin más;0;0,0,-9;apr-3',
    'Dependencia|La lista de espera para ayuda a domicilio crece.|Más financiación;800;0,0,14;apr3,emp1|Colaboración con entidades;250;0,0,6;|Esperar;0;0,0,-8;apr-2',
    'Rehabilitación energética|Edificios antiguos con facturas disparadas.|Subvencionarla;600;8,3,2;eco1,emp2|Créditos blandos;200;3,1,0;eco1',
    'Casas vacías|Miles de pisos de grandes tenedores sin habitar.|Recargo fiscal;0;3,9,0;apr1,con-1|Incentivos al alquiler;400;0,8,0;apr1|Expropiar uso temporal;600;12,6,0;apr1,con-3'],
    p: ['100.000 viviendas públicas;2600;180;28,15,0;apr5,emp4', 'Ley de alquiler estable;300;70;0,20,2;apr3', 'Red de centros de mayores;1000;110;0,0,24;apr3,emp2'] },
  territorio: { k: ['Cohesión', 'Medio rural', 'Entendimiento autonómico'], d: [
    'Reparto de fondos|Las regiones discuten el criterio de distribución.|Por población;0;3,-8,2;eco1|Por necesidad;300;9,7,-2;est1|Negociar caso a caso;200;-3,2,6;',
    'Cierre de la última sucursal|Pueblos enteros sin banco ni cajero.|Oficinas móviles;150;4,9,0;apr1|Obligar a los bancos;0;2,7,0;con-1,apr1|No intervenir;0;-4,-8,0;apr-1',
    'Traslado de una sede estatal|Una ciudad media pide acoger un organismo.|Trasladarlo;350;10,4,3;emp1|Rechazarlo;0;-4,0,-3;',
    'Conflicto de competencias|Un gobierno regional recurre una ley estatal.|Comisión bilateral;40;0,0,10;est2|Ir a los tribunales;0;2,0,-9;est-1,con1',
    'Internet rural|Comarcas sin cobertura reclaman fibra.|Desplegar fibra;550;7,13,0;eco1,emp1|Satélite subvencionado;220;3,7,0;',
    'Transporte entre comarcas|Se suprimen líneas de autobús deficitarias.|Mantenerlas;250;7,8,0;apr1|Transporte a demanda;120;3,5,0;|Suprimirlas;0;-7,-10,0;apr-2'],
    p: ['Pacto contra la despoblación;1100;120;8,24,0;emp2,apr2', 'Nueva financiación territorial;1500;150;12,0,24;est6', 'Corredor ferroviario regional;1900;160;22,10,2;eco3,emp3'] },
  sanidad: { k: ['Listas de espera', 'Personal sanitario', 'Salud pública'], d: [
    'Fuga de médicos|Los residentes se marchan al extranjero.|Mejorar contratos;700;4,15,0;apr1|Contratar fuera;300;3,6,0;|Obligar a quedarse;0;2,-12,0;apr-1',
    'Brote infeccioso|Crecen los ingresos en varias provincias.|Vacunación masiva;450;3,-2,14;apr2|Campaña informativa;80;0,0,5;|Restricciones;0;2,0,8;eco-2,apr-2',
    'Quirófanos por la tarde|Se propone doblar turnos para reducir esperas.|Pagar peonadas;500;14,-3,0;apr2|Derivar a la privada;650;12,0,0;apr-1|Mantener horarios;0;-7,2,0;apr-2',
    'Salud mental|Consultas saturadas, sobre todo entre jóvenes.|Más psicólogos;350;4,6,9;apr2|Línea telefónica;60;0,0,4;',
    'Precio de un fármaco nuevo|Cura una enfermedad rara y cuesta una fortuna.|Financiarlo;550;0,0,8;apr2|Negociar pago por resultados;250;0,0,6;con1|Excluirlo;0;0,0,-9;apr-3',
    'Impuesto al azúcar|Los pediatras alertan de obesidad infantil.|Aprobarlo;0;0,0,10;apr-1,eco-1|Etiquetado y acuerdos;50;0,0,4;'],
    p: ['Historia clínica única;600;80;10,6,4;eco1', 'Blindaje de la atención primaria;1600;140;18,18,8;apr5,est2', 'Instituto de vigilancia epidémica;800;100;0,4,24;apr2,est2'] },
  educacion: { k: ['Rendimiento escolar', 'Profesorado', 'Universidad y ciencia'], d: [
    'Móviles en clase|Familias y profesores piden una norma.|Prohibirlos;0;8,4,0;apr1|Que decida cada centro;0;1,-2,0;',
    'Ratios por aula|Los sindicatos piden grupos más pequeños.|Reducirlos;800;11,10,0;emp1,apr1|Solo en zonas vulnerables;300;7,4,0;|Rechazarlo;0;-3,-9,0;apr-1',
    'Becas universitarias|Sube el abandono por motivos económicos.|Ampliar becas;550;0,0,13;apr2,emp1|Becas por nota;250;2,0,7;|Congelar;0;0,0,-9;apr-2',
    'Formación profesional|Las empresas no encuentran técnicos.|Plazas con prácticas;400;6,2,4;emp3|Cheque formativo;250;2,0,2;emp1',
    'Fuga de cerebros|Un laboratorio puntero va a cerrar por falta de fondos.|Rescatarlo;350;0,0,14;con1|Buscar mecenas;30;0,0,4;|Dejarlo cerrar;0;0,0,-12;eco-1',
    'Resultados internacionales|El informe sitúa al país por debajo de la media.|Refuerzo en matemáticas y lectura;450;14,2,0;con1|Cambiar el currículo;80;3,-8,0;|Cuestionar el informe;0;-5,0,-2;apr-1'],
    p: ['Pacto educativo de Estado;900;120;20,14,4;est3,apr2', 'Comedor y guardería gratuitos;1700;130;12,4,0;apr5,emp3', 'Plan nacional de ciencia;1400;150;2,2,28;eco4,con2'] },
  trabajo: { k: ['Calidad del empleo', 'Paz social', 'Formación'], d: [
    'Salario mínimo|Toca fijar la cifra del año.|Subida fuerte;0;11,5,0;apr3,emp-2|Pactada con patronal;0;5,9,0;apr1,est1|Congelarlo;0;-6,-10,0;apr-3,emp1',
    'Jornada más corta|Los sindicatos exigen reducir horas sin bajar sueldo.|Aprobarla;200;13,4,0;apr3,eco-2|Pilotos voluntarios;150;5,3,2;|Aparcarla;0;-2,-8,0;apr-2',
    'Falsos autónomos|Repartidores denuncian su situación.|Inspección y multas;100;10,2,0;apr1,eco-1|Figura intermedia;0;1,3,0;eco1',
    'Cierre de una fábrica|Mil empleos en el aire.|Ayudas para que se quede;800;0,8,0;emp3|Reconversión de la plantilla;400;0,4,12;emp1|Solo subsidios;150;-4,-5,0;emp-3',
    'Accidentes laborales|Repunte de siniestros en la construcción.|Más inspectores;300;11,2,3;apr1|Campaña de prevención;70;3,0,3;',
    'Huelga en los puertos|Las mercancías se acumulan.|Arbitraje;80;0,9,0;est2|Servicios mínimos estrictos;0;-2,-6,0;eco1,est-1|Ceder a las demandas;450;5,11,0;est1'],
    p: ['Mochila de formación;1100;120;4,2,26;emp5', 'Gran acuerdo social;700;100;10,24,0;est4,emp2', 'Plan de empleo juvenil;1300;110;12,4,16;emp6,apr2'] },
  justicia: { k: ['Agilidad judicial', 'Independencia', 'Derechos y prisiones'], d: [
    'Juzgados colapsados|Hay juicios señalados para dentro de cuatro años.|Crear juzgados;550;14,2,0;con1|Jueces de refuerzo;220;7,0,0;|Subir tasas;0;5,0,-8;apr-2',
    'Renovación de la cúpula judicial|El órgano lleva meses caducado.|Pactar con la oposición;0;4,11,0;est2,con2|Cambiar las mayorías;0;5,-16,0;est-2,con-3|Esperar;0;-5,-4,0;con-1',
    'Petición de indulto|Un caso divide a la opinión pública.|Concederlo;0;0,-7,6;apr-2,est1|Denegarlo;0;0,5,-3;apr1',
    'Hacinamiento en prisiones|Funcionarios denuncian agresiones.|Ampliar plazas;600;0,0,13;est1|Medidas alternativas;180;3,0,9;apr-1|Nada;0;0,0,-10;est-2',
    'Corrupción en un ayuntamiento|La fiscalía pide medios para investigar.|Dotarla;250;4,10,0;con2,apr1|Medios ordinarios;0;-3,-6,0;apr-2',
    'Víctimas sin asistencia|Las oficinas de atención no dan abasto.|Reforzarlas;220;2,0,12;apr2|Convenio con abogados;90;1,0,6;'],
    p: ['Justicia digital;800;100;24,0,2;eco1,con2', 'Estatuto de la fiscalía;200;80;4,24,0;con4,est1', 'Reforma penitenciaria;900;120;0,2,26;est3'] },
  exteriores: { k: ['Peso internacional', 'Comercio exterior', 'Cooperación y consulados'], d: [
    'Veto en una cumbre|Podéis bloquear un acuerdo para lograr concesiones.|Vetar;0;8,-3,0;con-2,apr2|Abstención negociada;0;3,4,0;con1|Apoyar sin condiciones;0;-4,6,0;con2,apr-1',
    'Arancel sorpresa|Un socio castiga vuestras exportaciones.|Responder con aranceles;0;6,-10,0;eco-2,apr1|Negociar;100;1,7,0;con1|Ayudas a exportadores;450;0,8,0;emp1',
    'Colas en los consulados|Miles de nacionales sin pasaporte a tiempo.|Más personal;180;0,0,13;apr1|Cita digital;60;0,0,6;|Nada;0;0,0,-8;apr-1',
    'Catástrofe en un país amigo|Piden ayuda tras un terremoto.|Envío masivo;350;9,0,11;con2|Ayuda simbólica;60;1,0,3;|No participar;0;-8,0,-6;con-2',
    'Feria comercial|Las empresas piden una gran delegación.|Visita de Estado;220;5,11,0;eco2|Misión técnica;70;1,5,0;eco1',
    'Diplomático expulsado|Un país acusa a vuestro embajador de injerencia.|Expulsar al suyo;0;5,-6,-3;apr2,con-2|Disculpa discreta;0;-6,3,2;apr-2'],
    p: ['Red de embajadas comerciales;900;110;8,24,4;eco4,con2', 'Candidatura al Consejo de Seguridad;700;130;28,2,2;con6,apr2', 'Agencia de cooperación;800;100;10,0,24;con4'] },
  transicion_ecologica: { k: ['Energía limpia', 'Agua', 'Naturaleza'], d: [
    'Cierre de una central|Toca decidir sobre una planta envejecida.|Cerrarla;300;6,0,7;eco-1,emp-1|Prorrogar su vida;100;-6,0,-3;eco2,apr-1',
    'Parque eólico contestado|Vecinos y ecologistas se oponen.|Aprobarlo;100;13,0,-7;eco2|Reubicarlo;250;7,0,3;eco1|Cancelarlo;0;-8,0,5;con-1',
    'Fugas en la red de agua|Se pierde una cuarta parte por tuberías viejas.|Renovar la red;650;0,16,2;apr1|Sensores y parches;180;0,7,0;|Subir el recibo;0;0,5,0;apr-3',
    'Regadíos ilegales|Pozos sin permiso secan un humedal.|Cerrarlos;80;0,9,12;apr1,eco-1|Legalizarlos;0;0,-11,-12;eco1,emp1',
    'Zonas de bajas emisiones|Las ciudades piden apoyo para implantarlas.|Financiar transporte;500;9,0,5;apr1|Imponerlas sin ayudas;0;7,0,3;apr-3',
    'Vertido industrial|Un río amanece cubierto de peces muertos.|Limpiar y sancionar;300;0,8,10;apr2|Acuerdo con la empresa;0;0,-6,-8;apr-3,emp1'],
    p: ['Autonomía energética;2200;170;28,0,2;eco5,con2', 'Plan hidrológico nacional;1700;150;2,28,0;est3,eco2', 'Gran reforestación;800;120;0,6,24;emp2,apr2'] },
  cultura: { k: ['Patrimonio', 'Industria cultural', 'Deporte'], d: [
    'Catedral con grietas|Un monumento emblemático corre peligro.|Restauración integral;600;16,2,0;apr2,eco1|Apuntalar;120;4,0,0;|Pedir donaciones;20;6,0,0;apr-1',
    'Cuota de cine nacional|Las plataformas no quieren invertir en producción propia.|Exigir inversión;0;0,13,0;emp1,con-1|Incentivos fiscales;350;0,10,0;eco1|No intervenir;0;0,-8,0;con1',
    'Cultura para estudiantes|Debate sobre un cheque para libros, cine y música.|Aprobarlo;400;2,11,0;apr2|Entradas rebajadas;150;1,5,0;apr1|Descartarlo;0;0,-4,0;',
    'Candidatura a un gran evento deportivo|Podéis optar a organizar un campeonato mundial.|Presentarla;900;0,4,18;eco2,emp2,apr2|Candidatura conjunta;400;0,2,10;eco1,con1|Renunciar;0;0,0,-6;apr-1',
    'Pieza reclamada|Otro país pide devolver una obra de vuestros museos.|Devolverla;0;-8,0,0;con3,apr-1|Cesión compartida;80;-2,3,0;con1|Negarse;0;5,0,0;con-2,apr1',
    'Deporte base|Faltan pabellones en los barrios.|Construirlos;450;0,0,14;apr2,emp1|Abrir colegios por las tardes;120;0,0,7;apr1',
    'Librerías y teatros al límite|El sector pide un rescate.|Plan de apoyo;300;3,12,0;emp1|Rebaja del IVA cultural;500;0,14,0;apr1|Que decida el mercado;0;-3,-10,0;apr-1',
    'Polémica por una exposición|Un sector exige retirarla.|Defender la libertad artística;0;0,5,0;est-1,con1|Retirarla;0;0,-9,0;apr-1,est1'],
    p: ['Ley de mecenazgo;250;70;10,18,0;eco1', 'Plan nacional de patrimonio;1100;130;28,4,0;eco3,apr2', 'Programa olímpico;900;140;0,2,28;apr4,con1'] },
  igualdad: { k: ['Protección', 'Brecha salarial', 'Inclusión'], d: [
    'Protección de víctimas de violencia de género|Los dispositivos de alerta fallan.|Renovar el sistema;300;15,0,0;apr2,est1|Reparar fallos;80;4,0,0;|Esperar;0;-11,0,0;apr-3',
    'Transparencia salarial|Propuesta para publicar sueldos por categorías.|Obligatoria;50;0,12,3;apr1,con-1|Voluntaria;0;0,3,0;',
    'Conciliación|Familias piden permisos más largos.|Ampliarlos;650;0,9,5;apr3,emp-1|Horario flexible;60;0,5,2;apr1',
    'Accesibilidad|Edificios públicos sin rampas ni señalización.|Obras;400;0,0,15;apr1,emp1|Plan a diez años;100;0,0,5;|Aplazar;0;0,0,-8;apr-1',
    'Delitos de odio|Aumentan las denuncias.|Fiscalía y formación;180;7,0,8;est1|Campaña;70;1,0,5;',
    'Mujeres en ciencia y empresa|Pocas llegan a puestos de dirección.|Becas y mentorías;200;0,8,4;eco1|Cuotas en consejos;0;0,12,0;con-1'],
    p: ['Red de centros de crisis;700;90;26,0,4;apr3,est1', 'Ley de igualdad salarial;300;100;0,26,2;apr2,emp2', 'País accesible;1200;140;0,0,30;apr3,emp2'] }
  };
  const num = s => s.split(',').map(Number);
  const eff = s => { const o = {}; (s || '').split(',').filter(Boolean).forEach(t => { const m = t.match(/^([a-z]+)(-?\d+)$/); if (m) o[m[1]] = +m[2]; }); return o; };
  Object.values(B).forEach(c => {
    c.d = c.d.map(s => { const p = s.split('|'); return { t: p[0], x: p[1], o: p.slice(2).map(q => { const f = q.split(';'); return { t: f[0], c: +f[1], k: num(f[2]), e: eff(f[3]) }; }) }; });
    c.p = c.p.map(s => { const f = s.split(';'); return { t: f[0], c: +f[1], days: +f[2], k: num(f[3]), e: eff(f[4]) }; });
  });
  const GROUPS = [['Carteras de Estado', 'fa-shield-halved', ['interior', 'defensa', 'justicia', 'exteriores', 'territorio']], ['Carteras económicas', 'fa-briefcase', ['economia', 'trabajo', 'vivienda', 'transicion_ecologica']], ['Carteras sociales', 'fa-heart-pulse', ['sanidad', 'educacion', 'cultura', 'igualdad']]];
  const ICON = { economia: 'fa-chart-pie', interior: 'fa-user-shield', defensa: 'fa-person-military-rifle', vivienda: 'fa-house-user', territorio: 'fa-map-location-dot', sanidad: 'fa-hospital', educacion: 'fa-graduation-cap', trabajo: 'fa-helmet-safety', justicia: 'fa-scale-balanced', exteriores: 'fa-earth-europe', transicion_ecologica: 'fa-leaf', cultura: 'fa-masks-theater', igualdad: 'fa-venus-mars' };
  const METRIC = { economia: 'eco', interior: 'est', defensa: 'mil', vivienda: 'apr', territorio: 'est', sanidad: 'apr', educacion: 'emp', trabajo: 'emp', justicia: 'est', exteriores: 'con', transicion_ecologica: 'eco', cultura: 'apr', igualdad: 'apr' };

  const day = () => gameState.daysInOffice || 1;
  const ids = () => MIN.visible().filter(id => B[id]);
  const gone = id => !!(gameState.abolished && gameState.abolished[id]);
  const cost = c => Math.round(c * Math.max(0.2, Math.min(6, (Number((window.MC || {}).budget) || 200000) / 200000)) * ({ facil: 0.8, dificil: 1.2, extremo: 1.35 }[gameState.difficulty] || 1) / 10) * 10;
  const fmt = n => Math.round(n).toLocaleString('es-ES');
  const guest = () => !!(window.COOP && COOP.info().on && COOP.info().role === 'guest');

  function S() {
    let s = gameState.cart;
    if (!s || day() < s.last - 2) s = gameState.cart = { k: {}, pend: [], nx: {}, used: {}, run: {}, done: {}, last: day(), rep: day() + 30 };
    ids().forEach(id => {
      if (s.k[id]) return;
      s.k[id] = [50, 50, 50]; s.used[id] = []; add(s, id); s.nx[id] = day() + 6 + Math.floor(Math.random() * 14);
    });
    return s;
  }
  function add(s, id) {
    if (gone(id) || s.pend.filter(q => q.m === id).length >= 2 || s.pend.length >= 8) return false;
    const n = B[id].d.length, busy = s.pend.filter(q => q.m === id).map(q => q.i);
    let free = [...Array(n).keys()].filter(i => s.used[id].indexOf(i) < 0 && busy.indexOf(i) < 0);
    if (!free.length) { s.used[id] = []; free = [...Array(n).keys()].filter(i => busy.indexOf(i) < 0); }
    const i = free[Math.floor(Math.random() * free.length)];
    s.used[id].push(i); s.pend.push({ m: id, i, due: day() + 45 }); return true;
  }
  function apply(id, k, e) {
    const s = S(); s.k[id] = s.k[id].map((v, j) => clamp(v + (k[j] || 0)));
    Object.keys(e || {}).forEach(m => { if (gameState.metrics[m] != null) gameState.metrics[m] = clamp(gameState.metrics[m] + e[m]); });
    const p = MIN.state().perf; if (p[id] != null) p[id] = clamp(p[id] + (k[0] + k[1] + k[2]) / 3);
  }
  function pay(c, why, id) {
    if (!c) return true;
    if ((Number(gameState.treasury) || 0) < c) { toast('Fondos insuficientes: hacen falta ' + fmt(c) + ' M€.', '#ef4444'); return false; }
    try { registerFinancialTransaction(why, -c, id); } catch (e) { gameState.treasury -= c; }
    return true;
  }
  const news = (id, t) => { gameState.latestNews = MIN.name(id) + ': ' + t + '.'; const l = MIN.state().log; l.unshift({ d: day(), t: MIN.name(id) + ' · ' + t }); if (l.length > 30) l.length = 30; };
  function decide(id, i, o) {
    i = +i; o = +o; if (!B[id] || gameState.step !== 4 || gone(id)) return false;
    const s = S(), q = s.pend.find(x => x.m === id && x.i === i), d = B[id].d[i], op = d && d.o[o]; if (!q || !op) return false;
    if (!pay(cost(op.c), MIN.name(id) + ': ' + op.t, id)) return false;
    s.pend = s.pend.filter(x => x !== q); apply(id, op.k, op.e); news(id, d.t + ' → ' + op.t);
    if (window.govAct) window.govAct('d');
    render(); return true;
  }
  function law(id, i) {
    i = +i; if (!B[id] || gameState.step !== 4 || gone(id)) return false;
    const s = S(), p = B[id].p[i]; if (!p || s.run[id] || (s.done[id] || []).indexOf(i) >= 0) return false;
    if (!pay(cost(p.c), MIN.name(id) + ': ' + p.t, id)) return false;
    s.run[id] = { i, start: day(), end: day() + p.days }; news(id, 'pone en marcha «' + p.t + '»');
    render(); return true;
  }
  function drift(m, v) {   // efectos pequeños: se acumulan hasta sumar un punto entero
    const s = S(); if (!s.acc) s.acc = {}; s.acc[m] = (s.acc[m] || 0) + v; const n = Math.trunc(s.acc[m]);
    if (n && gameState.metrics[m] != null) { gameState.metrics[m] = clamp(gameState.metrics[m] + n); s.acc[m] -= n; }
  }
  function daily() {
    const s = S(), now = day(); s.last = now;
    s.pend.filter(q => q.due <= now || gone(q.m)).forEach(q => {
      s.pend = s.pend.filter(x => x !== q); if (gone(q.m)) return;
      apply(q.m, [-2, -2, -2]); drift(METRIC[q.m], -0.1); news(q.m, 'deja sin decidir «' + B[q.m].d[q.i].t + '»');
    });
    ids().forEach(id => {
      if (gone(id)) return;
      if (now >= (s.nx[id] || 0)) { add(s, id); s.nx[id] = now + 30 + Math.floor(Math.random() * 25); }
      const r = s.run[id];
      if (r && now >= r.end) {
        const p = B[id].p[r.i]; delete s.run[id]; (s.done[id] || (s.done[id] = [])).push(r.i); apply(id, p.k, p.e); news(id, 'completa «' + p.t + '»');
        toast('<i class="fa-solid fa-circle-check text-emerald-400"></i> Completado: <b>' + esc(p.t) + '</b>', '#10b981');
      }
    });
    if (now >= s.rep) {
      s.rep = now + 30;
      ids().forEach(id => {
        if (gone(id)) return; const a = (s.k[id][0] + s.k[id][1] + s.k[id][2]) / 3, m = METRIC[id];
        if (a >= 64) drift(m, 0.4); else if (a <= 36) drift(m, -0.3);
        s.k[id] = s.k[id].map(v => clamp(v - 1));
      });
    }
  }

  const bar = v => '<div class="ct-bar"><i style="width:' + Math.round(v) + '%;background:' + (v >= 64 ? '#10b981' : v > 36 ? '#f59e0b' : '#ef4444') + '"></i></div>';
  const chips = (id, k, e) => B[id].k.map((n, j) => k[j] ? '<span class="' + (k[j] > 0 ? 'text-emerald-400' : 'text-rose-400') + '">' + (k[j] > 0 ? '+' : '') + k[j] + ' ' + n + '</span>' : '').concat(Object.keys(e || {}).map(m => '<span class="' + (e[m] > 0 ? 'text-sky-300' : 'text-rose-300') + '">' + (e[m] > 0 ? '+' : '') + e[m] + ' ' + MET[m] + '</span>')).filter(Boolean).join(' · ');
  function view(id) {
    if (ids().indexOf(id) < 0) return '<div class="hoi-box p-4 rounded">Esta cartera no existe en este país.</div>';
    if (!gameState.cart || !gameState.cart.k[id]) { if (guest()) return '<div class="hoi-box p-4 rounded">Sincronizando…</div>'; }
    const s = S(), c = B[id], head = '<div class="hoi-box p-4 rounded-xl space-y-2"><h3 class="font-hoi-header text-2xl text-amber-400"><i class="fa-solid ' + ICON[id] + ' mr-2"></i>' + esc(MIN.name(id)) + '</h3><div class="ct-kpis">' + c.k.map((n, j) => '<div><div class="flex justify-between text-[11px]"><span>' + n + '</span><b>' + Math.round(s.k[id][j]) + '</b></div>' + bar(s.k[id][j]) + '</div>').join('') + '</div><p class="text-[11px] text-slate-400 font-sans">Cada mes, una media de 64 o más mejora ' + MET[METRIC[id]] + '; de 36 o menos la empeora.</p></div>';
    if (gone(id)) return '<div class="space-y-3 font-hoi-tech">' + head + MIN.detail(id) + '</div>';
    const pend = s.pend.filter(q => q.m === id);
    const dec = '<div class="text-[12px] text-amber-400 tracking-wider">DECISIONES PENDIENTES (' + pend.length + ')</div>' + (pend.length ? pend.map(q => { const d = c.d[q.i];
      return '<div class="hoi-box p-3 rounded-xl space-y-2"><div class="flex justify-between gap-2"><b class="text-slate-100">' + esc(d.t) + '</b><span class="text-[10px] text-slate-400">' + Math.max(0, q.due - day()) + ' días</span></div><p class="text-[12px] text-slate-300 font-sans">' + esc(d.x) + '</p><div class="grid gap-1">'
        + d.o.map((o, n) => '<button type="button" class="hoi-button rounded p-2 text-[11px] text-left" onclick="CART.decide(\'' + id + '\',' + q.i + ',' + n + ')"><b>' + esc(o.t) + '</b> <span class="text-slate-400">· ' + (o.c ? fmt(cost(o.c)) + ' M€' : 'sin coste') + '</span><br>' + chips(id, o.k, o.e) + '</button>').join('') + '</div></div>'; }).join('') : '<div class="text-[12px] text-slate-500">Despacho al día. Llegarán nuevos asuntos en unos días.</div>');
    const r = s.run[id];
    const laws = '<div class="text-[12px] text-amber-400 tracking-wider">LEYES Y PROGRAMAS</div><div class="grid grid-cols-1 md:grid-cols-3 gap-2">' + c.p.map((p, i) => {
      const done = (s.done[id] || []).indexOf(i) >= 0, on = r && r.i === i, no = done || !!r || (Number(gameState.treasury) || 0) < cost(p.c);
      return '<button type="button" ' + (no ? 'disabled' : '') + ' class="hoi-button rounded p-2 text-[11px] text-left ' + (no && !on ? 'opacity-50' : '') + '" onclick="CART.law(\'' + id + '\',' + i + ')"><b>' + esc(p.t) + '</b><br><span class="text-slate-400">' + (done ? '✔ Completado' : on ? 'En marcha: ' + Math.max(0, r.end - day()) + ' días' : fmt(cost(p.c)) + ' M€ · ' + p.days + ' días') + '</span><br>' + chips(id, p.k, p.e) + (on ? bar((day() - r.start) / p.days * 100) : '') + '</button>'; }).join('') + '</div>';
    return '<div class="space-y-3 font-hoi-tech">' + head + dec + laws + MIN.detail(id) + '</div>';
  }

  // ---------- Menú: un apartado por cartera, y en cooperativo solo lo tuyo ----------
  // Apartados generales del juego → carteras que los usan
  const TABS = { cabinet: ['presidencia'], goals: ['presidencia'], focus: ['presidencia'], opposition: ['presidencia'], media: ['presidencia', 'cultura'], budget: ['economia'], fin: ['economia'], bde: ['economia'], boe: ['justicia'], intl: ['exteriores'], ue: ['exteriores'], war: ['defensa', 'interior'], proj: ['territorio', 'transicion_ecologica'], soc: ['trabajo', 'vivienda', 'sanidad', 'educacion'], demo: ['igualdad'] };
  const coopOn = () => !!(window.COOP && COOP.info().on && COOP.info().started);
  const mine = a => !coopOn() || COOP.has(COOP.me(), a);
  const wraps = [];
  function buildNav() {
    const list = document.querySelector('.sidebar-nav-list'); if (!list || wraps.length) return;
    const ref = list.querySelector('.nav-group');
    GROUPS.slice().reverse().forEach(([title, icon, g]) => {
      const w = document.createElement('div'); w.className = 'nav-group ct-group';
      const h = document.createElement('button'); h.type = 'button'; h.className = 'nav-group-title';
      h.innerHTML = '<span><i class="fa-solid ' + icon + '"></i>' + title + '</span><i class="fa-solid fa-chevron-down nav-chev"></i>'; h.onclick = () => w.classList.toggle('open');
      const body = document.createElement('div'); body.className = 'nav-group-body';
      g.filter(id => MIN.visible().indexOf(id) >= 0).forEach(id => {
        const b = document.createElement('button'); b.type = 'button'; b.id = 'tab-btn-k_' + id; b.className = 'nav-tab-btn'; b.dataset.m = id; b.setAttribute('onclick', "switchTab('k_" + id + "')");
        b.innerHTML = '<i class="fa-solid ' + ICON[id] + ' text-amber-400 w-4 text-center"></i><span>' + esc(MIN.name(id)) + '</span><span class="mn-nav-badge" style="display:none"></span>'; body.appendChild(b);
      });
      w.append(h, body); w.ids = g; list.insertBefore(w, ref ? ref.nextSibling : list.firstChild); wraps.push(w);
    });
  }
  let lastTab = null;
  function sync() {
    if (!wraps.length) buildNav();
    const tab = gameState.activeTab, co = coopOn(), s = gameState.cart;
    wraps.forEach(w => {
      let any = false;
      w.querySelectorAll('.nav-tab-btn').forEach(b => {
        const id = b.dataset.m, show = mine(id); b.style.display = show ? '' : 'none'; any = any || show; b.classList.toggle('active', tab === 'k_' + id);
        const n = s && gameState.step === 4 ? s.pend.filter(q => q.m === id).length : 0, e = b.querySelector('.mn-nav-badge'); e.textContent = n; e.style.display = n ? '' : 'none';
      });
      const has = w.ids.some(i => tab === 'k_' + i);
      w.classList.toggle('empty', !any); w.classList.toggle('has-active', has);
      if ((has && lastTab !== tab) || (co && !w.opened && any)) { w.classList.add('open'); w.opened = true; }
    });
    lastTab = tab;
    Object.keys(TABS).forEach(t => {
      const b = document.getElementById('tab-btn-' + t); if (!b) return;
      const vis = MIN.visible(); let need = TABS[t].filter(a => a === 'presidencia' || vis.indexOf(a) >= 0); if (!need.length) need = ['presidencia'];
      const show = !co || need.some(mine) || (t === 'war' && !!(gameState.wr && gameState.wr.war));
      if (!show) { b.style.display = 'none'; b.dataset.ct = '1'; } else if (b.dataset.ct) { b.style.display = ''; delete b.dataset.ct; }
    });
    document.querySelectorAll('.sidebar-nav-list .nav-group:not(.ct-group)').forEach(w => { const bs = [...w.querySelectorAll('.nav-tab-btn')]; if (bs.length) w.classList.toggle('empty', !bs.some(b => b.style.display !== 'none')); });
    // si el apartado abierto deja de ser tuyo, se vuelve a la vista general
    const lost = co && ((tab && tab.indexOf('k_') === 0 && !mine(tab.slice(2))) || (document.getElementById('tab-btn-' + tab) || { dataset: {} }).dataset.ct);
    if (lost) { gameState.activeTab = 'min'; setTimeout(() => render(), 0); }
  }

  const css = document.createElement('style');
  css.textContent = '.ct-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px}.ct-bar{height:7px;background:#0a1218;border-radius:4px;overflow:hidden;margin-top:3px}.ct-bar i{display:block;height:100%}';
  document.head.appendChild(css);

  window.CART = { bank: B, price: c => cost(c), decide, law, view, state: S, ids,
    cost: (fn, a) => fn === 'CART.law' ? cost((B[a[0]].p[+a[1]] || { c: 0 }).c) : cost(((B[a[0]].d[+a[1]] || { o: [] }).o[+a[2]] || { c: 0 }).c),
    title: (fn, a) => fn === 'CART.law' ? (B[a[0]].p[+a[1]] || {}).t : (B[a[0]].d[+a[1]] || {}).t };

  const _rtc = renderTabContent;
  renderTabContent = function () { const t = gameState.activeTab; return t && t.indexOf('k_') === 0 ? view(t.slice(2)) : _rtc.apply(this, arguments); };
  const _r = render;
  render = function () { if (gameState.step === 4 && !guest()) { try { S(); } catch (e) { console.error(e); } } const r = _r.apply(this, arguments); try { sync(); } catch (e) { console.error(e); } return r; };
  const _t = gameTick;
  gameTick = function () { const b = gameState.daysInOffice; const r = _t.apply(this, arguments); if (gameState.step === 4 && gameState.daysInOffice !== b) { try { daily(); } catch (e) { console.error(e); } } return r; };
  setInterval(() => { try { if (gameState.step === 4) sync(); } catch (e) { /* aún cargando */ } }, 1000);
  try { MANUAL.splice(MANUAL.length - 1, 0, { icon: 'fa-briefcase', title: 'Carteras', html: '<p>Cada cartera tiene su apartado en el menú con <b>tres indicadores</b>, <b>decisiones pendientes</b> (35 días de plazo), <b>leyes y programas</b>, actuaciones y expedientes.</p><p>En cooperativo solo ves los apartados de las carteras que llevas.</p>' }); } catch (e) { /* sin manual */ }
})();
