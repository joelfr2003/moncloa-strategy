/* POLONIA.JS — sketches de humor político al estilo de la sátira televisiva catalana (textos originales, parodia
   de episodios públicos; no son citas literales de ningún programa). Se añaden a los memes de memes.js. */
(function () {
  'use strict';
  const ES = 'espana';
  // [año, mes, país, id, emoji, título, diálogo, efectos]
  const D = [
    [2000, 4, ES, 'p_mayoria', '🎭', 'SKETCH: LA MAYORÍA ABSOLUTA', '—«Hablo catalán en la intimidad.» —«Pues habla bajito, que se oye.» —«Es que el país va bien.»', { apr: 1 }],
    [2002, 3, ES, 'p_huelga', '🎭', 'SKETCH: LA HUELGA GENERAL', '—«Seguimiento masivo.» —«Seguimiento mínimo.» —«Pues dejad de seguirme, que me estáis estresando.»', { apr: 0 }],
    [2004, 3, ES, 'p_cuatro', '🎭', 'SKETCH: LA NOCHE ELECTORAL', '—«No lo vi venir.» —«Nadie lo vio venir.» —«Ya, pero yo cobro por verlo venir.»', { apr: 0 }],
    [2006, 9, ES, 'p_estatut', '🎭', 'SKETCH: EL ESTATUT', '—«Apoyaré el texto que salga del Parlament.» —«Pero ¿cuál sale?» —«El que me digáis. Yo lo aprobaré igual.»', { apr: 0 }],
    [2007, 6, ES, 'p_ceja', '🎭', 'SKETCH: EL TALANTE', '—«Hay que dialogar.» —«¿Con quién?» —«Con quien me escuche.» —«Entonces, con nadie.»', { apr: 0 }],
    [2009, 3, ES, 'p_brotes', '🎭', 'SKETCH: LOS BROTES VERDES', '—«Veo brotes verdes.» —«Es moho.» —«Pues es un brote moho-verde. Y es mío.»', { apr: -1 }],
    [2010, 5, ES, 'p_recorte', '🎭', 'SKETCH: EL GIRO DE GUIÓN', '—«Jamás recortaré.» —«Has recortado.» —«Era un recorte en sentido figurado.»', { apr: -2 }],
    [2011, 11, ES, 'p_mayoria2', '🎭', 'SKETCH: «NO TENÍA PROGRAMA»', '—«No haremos subidas de impuestos.» —«Subes impuestos.» —«Eso es porque he descubierto la realidad.»', { apr: -1 }],
    [2012, 7, ES, 'p_rescate', '🎭', 'SKETCH: «NO ES UN RESCATE»', '—«Esto es una línea de crédito en condiciones favorables.» —«Entonces ¿por qué viene Bruselas con una lista?» —«Para que no se nos olvide la compra.»', { apr: -1 }],
    [2013, 7, ES, 'p_bar', '🎭', 'SKETCH: CONTABILIDAD CREATIVA', '—«Cuadran las cuentas.» —«¿Cuáles?» —«Las de la fiesta de después. Las otras, eh... están en otra carpeta.»', { apr: -1 }],
    [2014, 6, ES, 'p_abdica', '🎭', 'SKETCH: EL RELEVO', '—«Hay que dejar paso a las nuevas generaciones.» —«¿Y las viejas?» —«Esas se quedan hasta que alguien las apague.»', { apr: 0 }],
    [2015, 12, ES, 'p_fragmenta', '🎭', 'SKETCH: EL PARLAMENTO FRAGMENTADO', '—«Hay cuatro partidos.» —«Cinco.» —«Pues lo que haga falta, pero que alguien traiga sillas.»', { apr: 0 }],
    [2016, 6, ES, 'p_repite', '🎭', 'SKETCH: ELECCIONES REPETIDAS', '—«Vuelta a votar.» —«¿Otra vez?» —«Hasta que salga bien.» —«¿Bien para quién?» —«Para mí.»', { apr: -1 }],
    [2017, 10, ES, 'p_referendum', '🎭', 'SKETCH: LA URNA DE LA DISCORDIA', '—«No habrá referéndum.» —«Ya hay urnas.» —«Entonces, hay un simulacro.» —«Con papeletas.» —«De simulacro, pero de papeletas.»', { apr: 0 }],
    [2017, 12, ES, 'p_barna', '🎭', 'SKETCH: EL PRÓFUGO Y EL BELGA', '—«Gestiono desde Bruselas.» —«¿Y el tráfico?» —«Va por la izquierda. Y yo, por Zoom.»', { apr: 0 }],
    [2018, 6, ES, 'p_mocion', '🎭', 'SKETCH: LA MOCIÓN DE CENSURA', '—«Votaremos todos juntos.» —«¿A favor de qué?» —«De lo que haga falta para ganar. Ya lo explicaremos luego.»', { apr: 0 }],
    [2019, 4, ES, 'p_cordon', '🎭', 'SKETCH: EL CORDÓN SANITARIO', '—«No pactaremos con nadie.» —«¿Ni con ellos?» —«Con ellos, menos.» —«¿Y con los otros?» —«Con esos, jamás... salvo que cuelguen.»', { apr: 0 }],
    [2019, 11, ES, 'p_investidura', '🎭', 'SKETCH: SEMANA DE INVESTIDURA', '—«Tengo los votos.» —«¿Dónde?» —«En el bolsillo.» —«¿De quién?» —«De uno que aún no lo sabe.»', { apr: 0 }],
    [2020, 3, ES, 'p_comite', '🎭', 'SKETCH: EL COMITÉ DE EXPERTOS', '—«Somos un comité de expertos.» —«¿Dónde están los nombres?» —«En un lugar seguro. Muy seguro.»', { apr: -1 }],
    [2021, 5, ES, 'p_madrid', '🎭', 'SKETCH: LAS ELECCIONES DE MADRID', '—«Libertad o comunismo.» —«Yo solo quería una caña.» —«Pues una caña con libertad. Y sin comunismo.»', { apr: 0 }],
    [2022, 7, ES, 'p_calor', '🎭', 'SKETCH: EL AHORRO ENERGÉTICO', '—«Apagad las luces de los escaparates.» —«¿Y los ministerios?» —«Esos, no: nos vemos mejor así.»', { apr: -1 }],
    [2023, 7, ES, 'p_23j', '🎭', 'SKETCH: LA NOCHE DEL 23-J', '—«Hemos ganado.» —«Y yo.» —«Y yo también.» —«Pues habrá que hacer otro pleno para ver quién perdió.»', { apr: 0 }],
    [2023, 10, ES, 'p_amnistia', '🎭', 'SKETCH: LA AMNISTÍA', '—«Jamás.» —«Hubo un “jamás”.» —«Hubo uno antes, ahora hay otro.» —«¿Y el siguiente?» —«Ese me lo guardo.»', { apr: -1 }],
    [2024, 4, ES, 'p_reflexion', '🎭', 'SKETCH: LA CARTA A LA CIUDADANÍA', '—«Necesito reflexionar.» —«¿Cuántos días?» —«Los que tarde en ver cómo salen las encuestas.»', { apr: 0 }],
    [2025, 4, ES, 'p_apagon', '🎭', 'SKETCH: EL APAGÓN', '—«No sabemos la causa.» —«¿Cuál es la causa?» —«No lo sabemos, pero hay una.» —«¿Y cuándo vuelve la luz?» —«Cuando vuelva, lo sabremos.»', { apr: -1 }],
  ];
  const G = [
    ['🎭', 'SKETCH: LA PROMESA ELECTORAL', '—«Lo cumpliremos.» —«¿Cuándo?» —«Cuando vuelva a prometerlo.»', { apr: -1 }, 2000],
    ['🎭', 'SKETCH: EL PLENO', '—«Señoría, le pido que retire eso.» —«Lo retiro.» —«Gracias.» —«Pero lo he dicho.»', { apr: 0 }, 2000],
    ['🎭', 'SKETCH: EL ASESOR', '—«Presidente, la gente no lo entiende.» —«Explícaselo.» —«Es que no lo entendemos nosotros.»', { apr: -1 }, 2000],
    ['🎭', 'SKETCH: EL CONSEJO DE MINISTROS', '—«¿Algún ruego?» —«Que se acabe.» —«Eso es una pregunta, no un ruego.» —«Es las dos cosas.»', { apr: 0 }, 2000],
    ['🎭', 'SKETCH: EL «ESTO LO ARREGLAMOS EN DOS DÍAS»', '—«Dos días.» —«¿Y si son tres?» —«Entonces serán dos días y... uno más.»', { apr: -1 }, 2000],
    ['🎭', 'SKETCH: LA COMISIÓN DE INVESTIGACIÓN', '—«¿Qué hemos descubierto?» —«Que todos sabían todo.» —«¿Y quién lo hizo?» —«Nadie. Eso también lo sabían.»', { apr: 0 }, 2000],
    ['🎭', 'SKETCH: EL DEBATE A TRES', '—«Yo, primero.» —«Yo, segundo.» —«Yo, hablo a la vez.» —«Y yo me voy a por una caña.»', { apr: 0 }, 2000],
    ['🎭', 'SKETCH: EL DÍA DE LA REFLEXIÓN', '—«Hoy no se puede hacer campaña.» —«Solo cuento mi vida.» —«Ya, pero con música de fondo.»', { apr: 0 }, 2000],
    ['🎭', 'SKETCH: EL TUIT', '—«Yo no he escrito eso.» —«Sale en tu cuenta.» —«Mi cuenta me hackea a mí.»', { apr: -1 }, 2011],
    ['🎭', 'SKETCH: EL WHATSAPP', '—«Era un mensaje privado.» —«Lo tiene todo el país.» —«Pues que respeten mi privacidad. Y que me manden el audio.»', { apr: -1 }, 2014],
  ];
  const go = () => {
    if (!window.MEMES2) return false;
    D.forEach(x => MEMES2.D.push(x)); G.forEach(x => MEMES2.G.push(x)); return true;
  };
  go() || window.addEventListener('load', go);
})();
