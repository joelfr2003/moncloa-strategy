/* MEMES.JS — más memes de política, por año y país (tarjeta flotante, no detiene el tiempo).
   Usa la misma tarjeta que sucesos.js. Humor sobre episodios públicos y muy conocidos. */
(function () {
  'use strict';
  const has = () => typeof gameState !== 'undefined' && gameState;
  const cid = () => (window.CURRENT_COUNTRY && CURRENT_COUNTRY.id) || 'espana';
  const ES = 'espana', FR = 'francia', DE = 'alemania', RU = 'rusia', US = 'eeuu', MA = 'marruecos', KP = 'coreanorte', ALL = '*';
  // [año, mes, país, id, emoji, título, pie, efectos]
  const D = [
    [2000, 3, ES, 'n_va', '🇪🇸', '«ESPAÑA VA BIEN»', 'El eslogan se repite tanto que acaba en camisetas, en chistes de sobremesa y en boca de la oposición.', { apr: 1 }],
    [2000, 11, US, 'n_chad', '🗳️', 'LAS PAPELETAS CON «CHAD» COLGANTE', 'Un recuento en Florida, lupas incluidas, mantiene al mundo pendiente de un trocito de papel.', { apr: -1 }],
    [2000, 6, KP, 'n_abrazo', '🤝', 'LA CUMBRE DEL ABRAZO', 'Las fotos de los dos líderes coreanos abrazándose dan la vuelta al mundo.', { apr: 1 }],
    [2002, 11, ES, 'n_hilillos', '🧵', '«HILILLOS DE PLASTILINA»', 'Una frase sobre el vertido del petrolero acaba convertida en meme, taza y pegatina.', { apr: -2 }],
    [2002, 4, FR, 'n_escroc', '🗳️', '«VOTA AL ESTAFADOR, NO AL FASCISTA»', 'La segunda vuelta de 2002 deja una pegatina que se hace historia del humor político.', { apr: 0 }],
    [2003, 3, ES, 'n_azores', '📸', 'LA FOTO DE LAS AZORES', 'Cuatro líderes, una mesa y mil parodias. Los carteles de «No a la guerra» llenan los balcones.', { apr: -2 }],
    [2004, 3, ES, 'n_pasalo', '📱', 'EL SMS «¡PÁSALO!»', 'Una cadena de mensajes convoca a miles de personas ante las sedes de los partidos. Nace el activismo de móvil.', { apr: 0 }],
    [2005, 6, DE, 'n_ostalgie', '📺', 'EL «¡HASTA AQUÍ!» ANTE LAS CÁMARAS', 'Un debate televisivo acaba con los dos candidatos hablando a la vez: memes por los cuatro costados.', { apr: 0 }],
    [2006, 5, ES, 'n_ceja', '🤨', 'LAS CEJAS DEL PRESIDENTE', 'Los caricaturistas no necesitan más: dos trazos y ya sabes quién es.', { apr: 0 }],
    [2008, 10, ES, 'n_desacel', '📉', '«DESACELERACIÓN ACELERADA»', 'Cuando la crisis llega, el vocabulario oficial se queda corto y las redes lo aprovechan.', { apr: -2 }],
    [2008, 2, ES, 'n_miembras', '📚', '«MIEMBROS Y MIEMBRAS»', 'Un discurso sobre lenguaje inclusivo se convierte en el chiste del año.', { apr: -1 }],
    [2008, 11, US, 'n_hope', '🎨', 'EL CARTEL «HOPE»', 'Un retrato en tres colores se copia, se parodia y acaba en todas las paredes del mundo.', { apr: 1 }],
    [2008, 9, US, 'n_palin', '🏔️', '«VEO RUSIA DESDE MI CASA»', 'Una parodia televisiva se vuelve más famosa que el mitin original.', { apr: 0 }],
    [2011, 5, ES, 'n_acampada', '⛺', 'LAS ACAMPADAS Y LAS ASAMBLEAS', 'Las plazas se llenan de tiendas y cartulinas. Los carteles ingeniosos son el nuevo género literario.', { apr: -1 }],
    [2012, 9, ES, 'n_uganda', '🌍', '«ESPAÑA NO ES UGANDA»', 'Una frase sobre el rescate convierte a un país africano en tendencia en las redes españolas.', { apr: -1 }],
    [2012, 5, FR, 'n_moi', '🗣️', '«MOI, PRÉSIDENT...»', 'Una letanía de promesas repetida en un debate se queda grabada en todos los cuñados de Francia.', { apr: 0 }],
    [2012, 9, RU, 'n_grullas', '🦢', 'EL VUELO CON LAS GRULLAS', 'El líder, en ultraligero, guiando aves migratorias. La televisión lo adora, Internet también.', { apr: 0 }],
    [2012, 10, US, 'n_binder', '📒', '«CARPETAS LLENAS DE MUJERES»', 'Una frase en un debate se convierte en plantilla de memes en cuestión de minutos.', { apr: 0 }],
    [2014, 6, ES, 'n_casta', '🏰', '«LA CASTA»', 'La palabra de moda: todos la dicen, todos la parodian, nadie sabe ya a quién señala.', { apr: 0 }],
    [2014, 5, MA, 'n_ftour', '🍲', 'LA SOPA, LOS DÁTILES Y EL PLENO DEL RAMADÁN', 'Las sesiones al atardecer se hacen largas: el hambre decide más que los argumentos.', { apr: 0 }],
    [2015, 12, ES, 'n_decente', '🎤', '«¿ES USTED UNA PERSONA DECENTE?»', 'El cara a cara más tenso de la década se convierte en GIF, taza y amenaza de sobremesa.', { apr: 0 }],
    [2015, 9, US, 'n_bird', '🐦', 'EL PÁJARO EN EL ATRIL', 'Un pájaro se posa en el micrófono en pleno mitin y roba el protagonismo al candidato.', { apr: 0 }],
    [2016, 1, ES, 'n_sonrisa', '😄', '«LA SONRISA DEL DESTINO»', 'La frase de la noche electoral se cuela en felicitaciones, bodas y reuniones de comunidad.', { apr: 0 }],
    [2016, 8, ES, 'n_gobierno', '🧱', 'DÍA 300 SIN GOBIERNO', 'Los calendarios con los días tachados se venden como churros. Y los chistes sobre «el Gobierno en funciones».', { apr: -1 }],
    [2018, 3, ES, 'n_master', '🎓', 'EL MÁSTER MISTERIOSO', 'Nadie recuerda haber ido a clase. Las preguntas sobre «tu máster» llegan a todas las sobremesas.', { apr: -2 }],
    [2018, 7, FR, 'n_benalla', '🧢', 'EL GORRA DE LA POLICÍA', 'Un colaborador del Elíseo con casco policial: cuatro días de portadas y cien memes.', { apr: -1 }],
    [2018, 6, RU, 'n_zabivaka', '🐺', 'EL LOBO DEL MUNDIAL', 'La mascota del Mundial gana más seguidores que cualquier ministro.', { apr: 1 }],
    [2018, 4, MA, 'n_boicot', '🥛', 'EL BOICOT A LA LECHE, LA GASOLINA Y EL AGUA', 'Un hashtag convierte las compras en protesta. Las marcas tiemblan, el Gobierno también.', { apr: -2 }],
    [2019, 9, ES, 'n_dormir', '😴', '«NO DORMIRÍA TRANQUILO»', 'Una frase sobre pactos de gobierno inspira cientos de montajes con almohadas.', { apr: 0 }],
    [2019, 5, DE, 'n_rezo', '🟦', 'EL VÍDEO DE UN YOUTUBER AZUL', 'Un vídeo de una hora desmonta a un partido y lo ven más alemanes que el telediario.', { apr: 0 }],
    [2019, 9, US, 'n_sharpie', '🖊️', 'EL MAPA DEL HURACÁN Y EL ROTULADOR', 'Un trazo con rotulador cambia el rumbo del tiempo. O eso parece en el meme.', { apr: -1 }],
    [2020, 2, ES, 'n_simon', '🦠', '«COMO MUCHO, ALGÚN CASO»', 'Las previsiones de los primeros días son el nuevo «y eso que dijiste».', { apr: -1 }],
    [2020, 4, ALL, 'n_pan', '🍞', 'MASA MADRE, MASCARILLAS Y PANES CASEROS', 'Medio país cuece pan, el otro medio cuece paciencia. Las redes lo agradecen.', { apr: 0 }],
    [2020, 10, US, 'n_mosca', '🪰', 'LA MOSCA EN EL PEINADO', 'Un insecto se posa en pleno debate durante dos minutos y se lleva la noche.', { apr: 0 }],
    [2021, 7, DE, 'n_risa', '😅', 'LA RISA EN LA ZONA DE LAS INUNDACIONES', 'Una carcajada fuera de lugar se convierte en el vídeo más compartido de la campaña.', { apr: -2 }],
    [2021, 5, ES, 'n_libertad', '🍻', '«¿COMUNISMO O LIBERTAD?»', 'El eslogan de campaña acaba en cañas, camisetas y montajes de todos los colores.', { apr: 0 }],
    [2022, 2, FR, 'n_mesa', '🪑', 'LA MESA LARGUÍSIMA', 'Una reunión a seis metros de distancia genera más humor que toda la diplomacia.', { apr: 0 }],
    [2022, 7, ES, 'n_corbata', '👔', 'LA CORBATA Y EL TERMOSTATO', 'Quítate la corbata, baja la calefacción: el Gobierno ahorra energía y las redes ahorran paciencia.', { apr: 0 }],
    [2022, 12, MA, 'n_mundial', '⚽', 'MARRUECOS EN SEMIFINALES', 'La selección hace historia en el Mundial. Hasta el Consejo de Ministros lo ve de pie.', { apr: 2 }],
    [2023, 4, FR, 'n_casserole', '🍳', 'EL CONCIERTO DE CAZUELAS', 'Las cazuelas suenan por las calles durante los discursos presidenciales. Un nuevo género musical.', { apr: -2 }],
    [2023, 7, ES, 'n_verano', '🏖️', 'ELECCIONES EN PLENO VERANO', 'Votar con 38 grados es ya deporte olímpico. Los chistes sobre el voto por correo, también.', { apr: 0 }],
    [2024, 4, ES, 'n_reflexion', '🤔', 'CINCO DÍAS DE REFLEXIÓN', 'Un presidente se toma unos días para pensar y el país entero opina sin haber pensado nada.', { apr: 0 }],
    [2024, 8, US, 'n_brat', '💚', 'EL VERANO «BRAT»', 'Una estética verde ácido invade las campañas. Hasta los asesores se ponen filtros.', { apr: 1 }],
    [2025, 4, ES, 'n_velas', '🕯️', 'EL APAGÓN: VELAS, RADIOS DE PILAS Y BOCADILLOS', 'Un país sin luz descubre a sus vecinos, las radios de pilas y la fortaleza del jamón. Los memes, a oscuras.', { apr: 0 }],
    [2013, 9, KP, 'n_rodman', '🏀', 'EL PARTIDO DE BALONCESTO MÁS RARO', 'Una ex estrella de la NBA, un cumpleaños y una diplomacia que nadie había previsto.', { apr: 0 }],
    [2019, 2, KP, 'n_tren', '🚂', 'EL TREN BLINDADO HACIA LA CUMBRE', 'Días de viaje en tren por el continente: los memes sobre «los trenes de Renfe» son inevitables.', { apr: 0 }],
  ];
  // Genéricos con año mínimo: [emoji, título, pie, efectos, añoMin]
  const G = [
    ['🧠', 'EL POLÍTICO QUE CAMBIÓ DE OPINIÓN', 'Dijo A en 2010, B en 2015 y C hoy. Alguien ha hecho el vídeo con los tres clips seguidos.', { apr: -1 }, 2005],
    ['📊', 'EL GRÁFICO CON EL EJE TRUNCADO', 'Un ministro presenta un gráfico donde un 2% parece una montaña. Las redes lo corrigen en minutos.', { apr: -1 }, 2000],
    ['🛑', 'EL CORTE DE CINTA QUE NO CORTA', 'La tijera no corta, la cinta no cede y el presidente sonríe cada vez menos.', { apr: 0 }, 2000],
    ['🦺', 'EL CASCO Y EL CHALECO DE OBRA', 'Cada político con casco nuevo, pero ninguno en la obra a las siete de la mañana.', { apr: 0 }, 2000],
    ['🗑️', 'EL TUIT QUE SE BORRÓ', 'Alguien lo guardó. Alguien siempre lo guarda.', { apr: -1 }, 2011],
    ['📱', 'EL GRUPO DE WHATSAPP DEL GABINETE', 'Se filtra una captura. El único mensaje legible es «jajaja». Dos ministros salen del grupo.', { apr: -1 }, 2014],
    ['🎙️', 'EL MICRÓFONO QUE SE QUEDÓ ABIERTO', 'Un comentario en voz baja se escucha en toda la sala. Y luego en toda la red.', { apr: -2 }, 2000],
    ['🤳', 'LA STORY DEL PRESIDENTE', 'Un clip de diez segundos con filtro. La oposición pide explicaciones; la juventud, tutorial.', { apr: 0 }, 2016],
    ['📚', 'EL LIBRO DEL PRESIDENTE', 'Memorias que nadie ha leído, que todos citan y que ya han costado tres dimisiones.', { apr: 0 }, 2000],
    ['🕰️', 'EL DEBATE A LAS TRES DE LA MADRUGADA', 'Los diputados leen en voz alta, vigilan el reloj y nadie escucha. Un clásico.', { apr: 0 }, 2000],
    ['🐕', 'EL SPOT CON PERRITO', 'Un anuncio electoral con un perro adorable gana más votos que tres programas.', { apr: 1 }, 2000],
    ['🧩', 'LA FOTO DE FAMILIA DE LA CUMBRE', 'Nadie sabe dónde ponerse, el más alto se pone delante y alguien acaba cortado por la mitad.', { apr: 0 }, 2000],
    ['🧾', 'LA BARRA LIBRE DE LAS DIETAS', 'Una factura de un cóctel de gambas provoca la comisión de investigación más corta de la historia.', { apr: -1 }, 2000],
    ['🪑', 'LA SILLA DEL PRESIDENTE', 'Siempre hay una silla de más o de menos en las fotos. Alguien va a pagar por ello.', { apr: 0 }, 2000],
    ['📞', 'LLAMAR AL CUÑADO QUE «ENTIENDE»', 'En cada reunión familiar hay un experto en geopolítica con cuñado en la Administración.', { apr: 0 }, 2000],
    ['🤖', 'EL VÍDEO FALSO MÁS CONVINCENTE', 'Un montaje con la voz del presidente circula una hora antes de que alguien lo desmienta.', { apr: -1 }, 2019],
    ['🧮', 'LAS CUENTAS DE LA LECHERA', 'La previsión es optimista, el Excel es entusiasta y la realidad es otra cosa.', { apr: -1 }, 2000],
    ['🗓️', 'LA PROMESA «PARA EL PRÓXIMO TRIMESTRE»', 'El próximo trimestre es un concepto flexible. Hace tres años que vence mañana.', { apr: -1 }, 2000],
    ['🎤', 'EL «NO ME CONSTA»', 'Una respuesta tan útil como un paraguas en un huracán. Y tan citada como él.', { apr: 0 }, 2000],
    ['🚆', 'EL TREN QUE LLEGA TARDE (OTRA VEZ)', 'La inauguración del siglo se retrasa. El cartel de «próximamente» ya tiene sus propios fans.', { apr: -1 }, 2000],
    ['📸', 'EL SELFIE DE LA CUMBRE', 'Nadie recuerda qué se firmó, todos recuerdan quién salía con los ojos cerrados.', { apr: 0 }, 2014],
    ['🍿', 'LA SESIÓN DE CONTROL COMO SERIE', 'La gente sigue el pleno como una serie de pago: con palomitas, apuestas y spoilers.', { apr: 1 }, 2000],
  ];
  const S = () => gameState.memes2 || (gameState.memes2 = { done: {}, next: 0, gen: [] });
  function show(e, t, c, fx) {
    const m = gameState.memes || (gameState.memes = { done: {}, next: 0, show: null, n: 0, gen: [] });
    m.n++; m.show = { e, t, c, n: m.n };
    Object.keys(fx || {}).forEach(k => { if (gameState.metrics && typeof gameState.metrics[k] === 'number') gameState.metrics[k] = Math.max(0, Math.min(100, gameState.metrics[k] + fx[k])); });
    gameState.latestNews = 'Se hace viral: ' + t;
  }
  function tick() {
    if (!has() || gameState.step !== 4 || !gameState.currentDate || !gameState.metrics || !(gameState.scenario && gameState.scenario.hist)) return;
    const s = S(), d = gameState.currentDate, c = cid(), day = gameState.daysInOffice || 0, y = d.getFullYear();
    if (day < (s.hold || 0)) return;
    for (const x of D) {
      if (s.done[x[3]]) continue;
      const t0 = new Date(x[0], x[1] - 1, 1); if (d < t0) continue;
      s.done[x[3]] = true;
      if ((x[2] !== c && x[2] !== ALL) || d - t0 > 150 * 864e5) continue;
      show(x[4], x[5], x[6], x[7]); s.hold = day + 12; return;
    }
    if (!s.next) s.next = day + 40 + Math.floor(Math.random() * 40);
    if (day >= s.next) {
      s.next = day + 90 + Math.floor(Math.random() * 70);
      const pool = G.map((g, i) => i).filter(i => G[i][4] <= y && s.gen.indexOf(i) < 0);
      if (!pool.length) { s.gen = []; return; }
      const i = pool[Math.floor(Math.random() * pool.length)]; s.gen.push(i);
      show(G[i][0], G[i][1], G[i][2], G[i][3]); s.hold = day + 12;
    }
  }
  const gt = window.gameTick;
  window.gameTick = function () { const b = has() ? gameState.daysInOffice : 0, r = gt.apply(this, arguments); try { if (has() && gameState.daysInOffice !== b) tick(); } catch (e) { /* sin memes */ } return r; };
  window.gameTick.__ritmo = gt.__ritmo;
  window.MEMES2 = { D, G };
})();
