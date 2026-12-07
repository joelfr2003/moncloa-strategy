/* GABINETES.JS — ministros históricos por año y partido, y ceses/nombramientos con aviso.
   • Añade a REAL_MINISTERS gabinetes reales (con fechas de inicio y fin) de España, Francia, Alemania, EE. UU., Rusia y Marruecos.
   • Solo se ofrecen los ministros que estaban en el cargo en la fecha de la partida (en 2000 no sale Feijóo).
   • Cuando un ministro de tu gabinete llega a su fecha de cese: aviso «X cesa» y entra su sucesor si lo hay.
   Las fechas están redondeadas al mes; algunos cargos fusionados se simplifican en las carteras del juego. */
(function () {
  'use strict';
  if (typeof REAL_MINISTERS === 'undefined' || !Array.isArray(REAL_MINISTERS)) return;
  const cid = () => (window.CURRENT_COUNTRY && CURRENT_COUNTRY.id) || 'espana';
  // país|partido|cartera|nombre|desde(aaaa.mm)|hasta(aaaa.mm o -)
  const D = `
espana|PP|economia|Rodrigo Rato|1996.05|2004.04
espana|PP|economia|Cristóbal Montoro|1996.05|2004.04
espana|PP|exteriores|Josep Piqué|1996.05|2002.07
espana|PP|exteriores|Ana Palacio|2002.07|2004.04
espana|PP|interior|Jaime Mayor Oreja|1996.05|2001.04
espana|PP|interior|Mariano Rajoy|2001.04|2002.07
espana|PP|interior|Ángel Acebes|2002.07|2004.04
espana|PP|defensa|Federico Trillo|1996.05|2004.04
espana|PP|justicia|Ángel Acebes|1996.05|2002.07
espana|PP|justicia|José María Michavila|2002.07|2004.04
espana|PP|educacion|Pilar del Castillo|1996.05|2004.04
espana|PP|cultura|Pilar del Castillo|1996.05|2004.04
espana|PP|sanidad|José Manuel Romay Beccaría|1996.05|2002.07
espana|PP|sanidad|Ana Pastor|2002.07|2004.04
espana|PP|trabajo|Eduardo Zaplana|1996.05|2002.07
espana|PP|trabajo|Juan Carlos Aparicio|2002.07|2004.04
espana|PP|territorio|Francisco Álvarez-Cascos|1996.05|2004.04
espana|PP|territorio|Jesús Posada|1996.05|2004.04
espana|PP|transicion_ecologica|Jaume Matas|1996.05|2003.01
espana|PP|transicion_ecologica|Elvira Rodríguez|2003.01|2004.04
espana|PSOE|economia|Pedro Solbes|2004.04|2009.04
espana|PSOE|economia|Elena Salgado|2009.04|2011.12
espana|PSOE|exteriores|Miguel Ángel Moratinos|2004.04|2010.10
espana|PSOE|exteriores|Trinidad Jiménez|2010.10|2011.12
espana|PSOE|interior|José Antonio Alonso|2004.04|2006.04
espana|PSOE|interior|Alfredo Pérez Rubalcaba|2006.04|2011.12
espana|PSOE|defensa|José Bono|2004.04|2006.04
espana|PSOE|defensa|José Antonio Alonso|2006.04|2008.04
espana|PSOE|defensa|Carme Chacón|2008.04|2011.12
espana|PSOE|justicia|Juan Fernando López Aguilar|2004.04|2007.02
espana|PSOE|justicia|Mariano Fernández Bermejo|2007.02|2009.02
espana|PSOE|justicia|Francisco Caamaño|2009.02|2011.12
espana|PSOE|educacion|María Jesús San Segundo|2004.04|2006.04
espana|PSOE|educacion|Mercedes Cabrera|2006.04|2009.04
espana|PSOE|educacion|Ángel Gabilondo|2009.04|2011.12
espana|PSOE|sanidad|Elena Salgado|2004.04|2007.07
espana|PSOE|sanidad|Bernat Soria|2007.07|2009.04
espana|PSOE|sanidad|Trinidad Jiménez|2009.04|2010.10
espana|PSOE|sanidad|Leire Pajín|2010.10|2011.12
espana|PSOE|trabajo|Jesús Caldera|2004.04|2008.04
espana|PSOE|trabajo|Celestino Corbacho|2008.04|2010.10
espana|PSOE|trabajo|Valeriano Gómez|2010.10|2011.12
espana|PSOE|territorio|Magdalena Álvarez|2004.04|2009.04
espana|PSOE|territorio|José Blanco|2009.04|2011.12
espana|PSOE|territorio|Jordi Sevilla|2004.04|2007.07
espana|PSOE|transicion_ecologica|Cristina Narbona|2004.04|2008.04
espana|PSOE|transicion_ecologica|Elena Espinosa|2008.04|2011.12
espana|PSOE|vivienda|María Antonia Trujillo|2004.04|2006.04
espana|PSOE|vivienda|Carme Chacón|2006.04|2008.04
espana|PSOE|vivienda|Beatriz Corredor|2008.04|2010.10
espana|PSOE|igualdad|Bibiana Aído|2008.04|2010.10
espana|PSOE|cultura|Carmen Calvo|2004.04|2007.07
espana|PSOE|cultura|César Antonio Molina|2007.07|2009.04
espana|PSOE|cultura|Ángeles González-Sinde|2009.04|2011.12
espana|PP|economia|Luis de Guindos|2011.12|2018.06
espana|PP|economia|Cristóbal Montoro|2011.12|2018.06
espana|PP|exteriores|José Manuel García-Margallo|2011.12|2016.11
espana|PP|exteriores|Alfonso Dastis|2016.11|2018.06
espana|PP|interior|Jorge Fernández Díaz|2011.12|2016.11
espana|PP|interior|Juan Ignacio Zoido|2016.11|2018.06
espana|PP|defensa|Pedro Morenés|2011.12|2016.11
espana|PP|defensa|María Dolores de Cospedal|2016.11|2018.06
espana|PP|justicia|Alberto Ruiz-Gallardón|2011.12|2014.09
espana|PP|justicia|Rafael Catalá|2014.09|2018.06
espana|PP|educacion|José Ignacio Wert|2011.12|2015.06
espana|PP|educacion|Íñigo Méndez de Vigo|2015.06|2018.06
espana|PP|cultura|José Ignacio Wert|2011.12|2015.06
espana|PP|cultura|Íñigo Méndez de Vigo|2015.06|2018.06
espana|PP|sanidad|Ana Mato|2011.12|2014.11
espana|PP|sanidad|Alfonso Alonso|2014.11|2016.11
espana|PP|sanidad|Dolors Montserrat|2016.11|2018.06
espana|PP|igualdad|Ana Mato|2011.12|2014.11
espana|PP|igualdad|Dolors Montserrat|2016.11|2018.06
espana|PP|trabajo|Fátima Báñez|2011.12|2018.06
espana|PP|territorio|Ana Pastor|2011.12|2016.11
espana|PP|territorio|Íñigo de la Serna|2016.11|2018.06
espana|PP|territorio|Soraya Sáenz de Santamaría|2011.12|2018.06
espana|PP|transicion_ecologica|Miguel Arias Cañete|2011.12|2014.11
espana|PP|transicion_ecologica|Isabel García Tejerina|2014.11|2018.06
espana|PP|vivienda|Ana Pastor|2011.12|2016.11
espana|PSOE|economia|María Jesús Montero|2018.06|2023.12
espana|PSOE|economia|Nadia Calviño|2018.06|2023.12
espana|PSOE|exteriores|Josep Borrell|2018.06|2019.11
espana|PSOE|exteriores|Arancha González Laya|2020.01|2021.07
espana|PSOE|justicia|Dolores Delgado|2018.06|2020.01
espana|PSOE|justicia|Juan Carlos Campo|2020.01|2021.07
espana|PSOE|justicia|Pilar Llop|2021.07|2023.12
espana|PSOE|educacion|Isabel Celaá|2018.06|2021.07
espana|PSOE|sanidad|María Luisa Carcedo|2018.06|2020.01
espana|PSOE|sanidad|Salvador Illa|2020.01|2021.01
espana|PSOE|trabajo|Magdalena Valerio|2018.06|2020.01
espana|PSOE|territorio|José Luis Ábalos|2018.06|2021.07
espana|PSOE|territorio|Raquel Sánchez|2021.07|2023.12
espana|PSOE|territorio|Óscar Puente|2023.12|-
espana|PSOE|transicion_ecologica|Sara Aagesen|2024.11|-
espana|PSOE|cultura|José Guirao|2018.06|2020.01
espana|PSOE|cultura|José Manuel Rodríguez Uribes|2020.01|2021.07
espana|PSOE|igualdad|Ana Redondo|2023.12|-
espana|PSOE|vivienda|José Luis Ábalos|2018.06|2021.07
espana|PODEMOS|igualdad|Irene Montero|2020.01|2023.12
espana|PODEMOS|vivienda|Pablo Iglesias|2020.01|2021.03
espana|SUMAR|trabajo|Yolanda Díaz|2020.01|-
espana|SUMAR|economia|Alberto Garzón|2020.01|2023.12
espana|PSOE|sanidad|Carolina Darias|2021.01|2023.12
espana|PSOE|economia|Carlos Cuerpo|2023.12|-
espana|PSOE|educacion|Pilar Alegría|2021.07|2025.12
francia|LR|economia|Francis Mer|2002.05|2004.03
francia|LR|economia|Nicolas Sarkozy|2004.03|2004.11
francia|LR|economia|Thierry Breton|2005.02|2007.05
francia|LR|economia|Christine Lagarde|2007.06|2011.06
francia|LR|economia|François Baroin|2011.06|2012.05
francia|PS|economia|Laurent Fabius|2000.03|2002.05
francia|PS|economia|Pierre Moscovici|2012.05|2014.04
francia|PS|economia|Michel Sapin|2014.04|2017.05
francia|ENS|economia|Bruno Le Maire|2017.05|2024.09
francia|ENS|economia|Antoine Armand|2024.09|2024.12
francia|ENS|economia|Éric Lombard|2024.12|2025.10
francia|PS|exteriores|Hubert Védrine|2000.01|2002.05
francia|LR|exteriores|Dominique de Villepin|2002.05|2004.03
francia|LR|exteriores|Michel Barnier|2004.03|2005.06
francia|LR|exteriores|Philippe Douste-Blazy|2005.06|2007.05
francia|LR|exteriores|Bernard Kouchner|2007.05|2010.11
francia|LR|exteriores|Alain Juppé|2011.02|2012.05
francia|PS|exteriores|Laurent Fabius|2012.05|2016.02
francia|PS|exteriores|Jean-Marc Ayrault|2016.02|2017.05
francia|ENS|exteriores|Jean-Yves Le Drian|2017.05|2022.05
francia|ENS|exteriores|Catherine Colonna|2022.05|2024.01
francia|ENS|exteriores|Stéphane Séjourné|2024.01|2024.09
francia|ENS|exteriores|Jean-Noël Barrot|2024.09|-
francia|PS|defensa|Alain Richard|2000.01|2002.05
francia|LR|defensa|Michèle Alliot-Marie|2002.05|2007.05
francia|LR|defensa|Gérard Longuet|2011.02|2012.05
francia|PS|defensa|Jean-Yves Le Drian|2012.05|2017.05
francia|ENS|defensa|Florence Parly|2017.06|2022.05
francia|ENS|defensa|Sébastien Lecornu|2022.05|2025.10
francia|PS|interior|Daniel Vaillant|2000.08|2002.05
francia|LR|interior|Nicolas Sarkozy|2002.05|2004.03
francia|LR|interior|Dominique de Villepin|2004.03|2005.06
francia|LR|interior|Nicolas Sarkozy|2005.06|2007.03
francia|LR|interior|Michèle Alliot-Marie|2007.05|2009.06
francia|LR|interior|Brice Hortefeux|2009.06|2011.02
francia|LR|interior|Claude Guéant|2011.02|2012.05
francia|PS|interior|Manuel Valls|2012.05|2014.03
francia|PS|interior|Bernard Cazeneuve|2014.04|2016.12
francia|ENS|interior|Gérard Collomb|2017.05|2018.10
francia|ENS|interior|Christophe Castaner|2018.10|2020.07
francia|ENS|interior|Gérald Darmanin|2020.07|2024.09
francia|LR|interior|Bruno Retailleau|2024.09|2025.10
francia|PS|justicia|Élisabeth Guigou|2000.01|2002.05
francia|LR|justicia|Dominique Perben|2002.05|2005.06
francia|LR|justicia|Pascal Clément|2005.06|2007.05
francia|LR|justicia|Rachida Dati|2007.05|2009.06
francia|PS|justicia|Christiane Taubira|2012.05|2016.01
francia|PS|justicia|Jean-Jacques Urvoas|2016.01|2017.05
francia|ENS|justicia|Nicole Belloubet|2017.06|2020.07
francia|ENS|justicia|Éric Dupond-Moretti|2020.07|2024.01
alemania|SPD|exteriores|Frank-Walter Steinmeier|2005.11|2009.10
alemania|SPD|exteriores|Sigmar Gabriel|2017.01|2018.03
alemania|SPD|exteriores|Heiko Maas|2018.03|2021.12
alemania|GRU|exteriores|Joschka Fischer|2000.01|2005.11
alemania|SPD|economia|Hans Eichel|2000.01|2005.11
alemania|SPD|economia|Peer Steinbrück|2005.11|2009.10
alemania|CDU|economia|Wolfgang Schäuble|2009.10|2017.10
alemania|SPD|economia|Olaf Scholz|2018.03|2021.12
alemania|SPD|economia|Wolfgang Clement|2002.10|2005.11
alemania|CDU|economia|Michael Glos|2005.11|2009.02
alemania|CDU|economia|Peter Altmaier|2018.03|2021.12
alemania|SPD|economia|Sigmar Gabriel|2013.12|2017.01
alemania|SPD|defensa|Rudolf Scharping|2000.01|2002.07
alemania|SPD|defensa|Peter Struck|2002.07|2005.11
alemania|CDU|defensa|Franz Josef Jung|2005.11|2009.10
alemania|CDU|defensa|Karl-Theodor zu Guttenberg|2009.10|2011.03
alemania|CDU|defensa|Thomas de Maizière|2011.03|2013.12
alemania|CDU|defensa|Ursula von der Leyen|2013.12|2019.07
alemania|CDU|defensa|Annegret Kramp-Karrenbauer|2019.07|2021.12
alemania|SPD|defensa|Christine Lambrecht|2021.12|2023.01
alemania|SPD|interior|Otto Schily|2000.01|2005.11
alemania|CDU|interior|Wolfgang Schäuble|2005.11|2009.10
alemania|CDU|interior|Thomas de Maizière|2009.10|2011.03
alemania|CDU|interior|Hans-Peter Friedrich|2011.03|2013.12
alemania|CDU|interior|Thomas de Maizière|2013.12|2018.03
alemania|CDU|interior|Horst Seehofer|2018.03|2021.12
alemania|SPD|sanidad|Ulla Schmidt|2001.01|2009.10
alemania|CDU|sanidad|Jens Spahn|2018.03|2021.12
alemania|SPD|justicia|Brigitte Zypries|2002.10|2009.10
alemania|SPD|justicia|Heiko Maas|2013.12|2018.03
alemania|SPD|justicia|Katarina Barley|2018.03|2019.06
alemania|SPD|justicia|Christine Lambrecht|2019.06|2021.12
alemania|SPD|educacion|Edelgard Bulmahn|2000.01|2005.11
alemania|CDU|educacion|Annette Schavan|2005.11|2013.02
alemania|CDU|educacion|Johanna Wanka|2013.02|2018.03
alemania|CDU|educacion|Anja Karliczek|2018.03|2021.12
alemania|SPD|trabajo|Walter Riester|2000.01|2002.10
alemania|SPD|trabajo|Franz Müntefering|2005.11|2007.11
alemania|SPD|trabajo|Olaf Scholz|2007.11|2009.10
alemania|CDU|trabajo|Ursula von der Leyen|2009.10|2013.12
alemania|SPD|trabajo|Andrea Nahles|2013.12|2017.10
alemania|SPD|trabajo|Hubertus Heil|2018.03|2025.05
alemania|GRU|transicion_ecologica|Jürgen Trittin|2000.01|2005.11
alemania|SPD|transicion_ecologica|Sigmar Gabriel|2005.11|2009.10
alemania|CDU|transicion_ecologica|Norbert Röttgen|2009.10|2012.05
alemania|CDU|transicion_ecologica|Peter Altmaier|2012.05|2013.12
alemania|SPD|transicion_ecologica|Barbara Hendricks|2013.12|2018.03
alemania|SPD|transicion_ecologica|Svenja Schulze|2018.03|2021.12
eeuu|DEMM|exteriores|Madeleine Albright|2000.01|2001.01
eeuu|GOPT|exteriores|Colin Powell|2001.01|2005.01
eeuu|GOPT|exteriores|Condoleezza Rice|2005.01|2009.01
eeuu|DEMM|exteriores|Hillary Clinton|2009.01|2013.02
eeuu|DEMM|exteriores|John Kerry|2013.02|2017.01
eeuu|GOPT|exteriores|Rex Tillerson|2017.02|2018.03
eeuu|GOPT|exteriores|Mike Pompeo|2018.04|2021.01
eeuu|DEMM|economia|Lawrence Summers|2000.01|2001.01
eeuu|GOPT|economia|Paul O'Neill|2001.01|2002.12
eeuu|GOPT|economia|John W. Snow|2003.02|2006.06
eeuu|GOPT|economia|Henry Paulson|2006.07|2009.01
eeuu|DEMM|economia|Timothy Geithner|2009.01|2013.01
eeuu|DEMM|economia|Jacob Lew|2013.02|2017.01
eeuu|GOPT|economia|Steven Mnuchin|2017.02|2021.01
eeuu|GOPT|defensa|William Cohen|2000.01|2001.01
eeuu|GOPT|defensa|Donald Rumsfeld|2001.01|2006.12
eeuu|GOPT|defensa|Robert Gates|2006.12|2011.07
eeuu|DEMM|defensa|Leon Panetta|2011.07|2013.02
eeuu|DEMM|defensa|Chuck Hagel|2013.02|2015.02
eeuu|DEMM|defensa|Ash Carter|2015.02|2017.01
eeuu|GOPT|defensa|James Mattis|2017.01|2019.01
eeuu|GOPT|defensa|Mark Esper|2019.07|2020.11
eeuu|DEMM|justicia|Janet Reno|2000.01|2001.01
eeuu|GOPT|justicia|John Ashcroft|2001.02|2005.02
eeuu|GOPT|justicia|Alberto Gonzales|2005.02|2007.09
eeuu|DEMM|justicia|Eric Holder|2009.02|2015.04
eeuu|DEMM|justicia|Loretta Lynch|2015.04|2017.01
eeuu|GOPT|justicia|Jeff Sessions|2017.02|2018.11
eeuu|GOPT|justicia|William Barr|2019.02|2020.12
eeuu|GOPT|interior|Tom Ridge|2003.01|2005.02
eeuu|GOPT|interior|Michael Chertoff|2005.02|2009.01
eeuu|DEMM|interior|Janet Napolitano|2009.01|2013.09
eeuu|DEMM|interior|Jeh Johnson|2013.12|2017.01
eeuu|GOPT|interior|John Kelly|2017.01|2017.07
eeuu|GOPT|sanidad|Tommy Thompson|2001.01|2005.01
eeuu|GOPT|sanidad|Michael Leavitt|2005.01|2009.01
eeuu|DEMM|sanidad|Kathleen Sebelius|2009.04|2014.06
eeuu|DEMM|sanidad|Sylvia Burwell|2014.06|2017.01
eeuu|GOPT|sanidad|Alex Azar|2018.01|2021.01
eeuu|GOPT|educacion|Rod Paige|2001.01|2005.01
eeuu|GOPT|educacion|Margaret Spellings|2005.01|2009.01
eeuu|DEMM|educacion|Arne Duncan|2009.01|2015.12
eeuu|GOPT|educacion|Betsy DeVos|2017.02|2021.01
eeuu|DEMM|trabajo|Hilda Solis|2009.02|2013.01
eeuu|GOPT|trabajo|Elaine Chao|2001.01|2009.01
eeuu|GOPT|trabajo|Eugene Scalia|2019.09|2021.01
eeuu|GOPT|transicion_ecologica|Spencer Abraham|2001.01|2005.01
eeuu|GOPT|transicion_ecologica|Samuel Bodman|2005.02|2009.01
eeuu|DEMM|transicion_ecologica|Steven Chu|2009.01|2013.04
eeuu|DEMM|transicion_ecologica|Ernest Moniz|2013.05|2017.01
eeuu|GOPT|transicion_ecologica|Rick Perry|2017.03|2019.12
rusia|ER|economia|Mijaíl Kasiánov|2000.05|2004.02
rusia|ER|economia|Mijaíl Fradkov|2004.03|2007.09
rusia|ER|economia|Víktor Zúbkov|2007.09|2008.05
rusia|ER|economia|Vladímir Putin|2008.05|2012.05
rusia|ER|economia|Dmitri Medvédev|2012.05|2020.01
rusia|ER|economia|Mijaíl Mishustin|2020.01|-
rusia|ER|economia|Guerman Gref|2000.05|2007.09
rusia|ER|economia|Elvira Nabiúllina|2007.09|2012.05
rusia|ER|exteriores|Ígor Ivánov|2000.01|2004.03
rusia|ER|defensa|Serguéi Ivánov|2001.03|2007.02
rusia|ER|defensa|Anatoli Serdiukov|2007.02|2012.11
rusia|ER|defensa|Serguéi Shoigú|2012.11|2024.05
rusia|ER|interior|Borís Grizlov|2001.03|2003.12
rusia|ER|interior|Rashid Nurgáliyev|2004.03|2012.05
marruecos|USFP|economia|Abderramán Yusufi|2000.01|2002.10
marruecos|PI|economia|Abás El Fasi|2007.10|2011.11
marruecos|PJD|economia|Abdelilah Benkirán|2011.11|2017.03
marruecos|PJD|economia|Saadeddine El Othmani|2017.03|2021.10
marruecos|RNI|economia|Aziz Ajanuch|2021.10|-
marruecos|OTR|exteriores|Mohamed Benaissa|2000.01|2007.10
marruecos|PJD|exteriores|Saadeddine El Othmani|2012.01|2013.10
marruecos|RNI|exteriores|Salaheddine Mezouar|2013.10|2017.04
`;
  // Los ministros del archivo de país sin fechas se consideran de la etapa moderna
  const MODERN = { espana: [2018, 6], francia: [2999, 1], alemania: [2021, 12], eeuu: [2025, 1], rusia: [2018, 5], marruecos: [2021, 10], coreanorte: [1900, 1] };
  const MOD_FIX = {   // salidas y entradas conocidas de la etapa moderna: nombre → [desde, hasta]
    espana: { 'Nadia Calviño': [[2018, 6], [2023, 12]], 'Carlos Cuerpo': [[2023, 12]], 'José Luis Escrivá': [[2020, 1], [2023, 12]], 'Carolina Darias': [[2021, 1], [2023, 12]], 'Teresa Ribera': [[2018, 6], [2024, 11]], 'Miquel Iceta': [[2021, 7], [2023, 12]], 'Carmen Calvo': [[2018, 6], [2021, 7]], 'Irene Montero': [[2020, 1], [2023, 12]], 'Ione Belarra': [[2021, 3], [2023, 12]], 'Ernest Urtasun': [[2023, 12]], 'Mónica García': [[2023, 12]], 'Pilar Alegría': [[2021, 7]], 'José Manuel Albares': [[2021, 7]], 'Félix Bolaños': [[2021, 7]], 'Isabel Rodríguez': [[2021, 7]], 'Ángel Víctor Torres': [[2023, 12]] },
    alemania: { 'Nancy Faeser': [[2021, 12], [2025, 5]], 'Karl Lauterbach': [[2021, 12], [2025, 5]], 'Annalena Baerbock': [[2021, 12], [2025, 5]], 'Robert Habeck': [[2021, 12], [2025, 5]], 'Boris Pistorius': [[2023, 1]], 'Bärbel Bas': [[2025, 5]], 'Lars Klingbeil': [[2025, 5]], 'Katherina Reiche': [[2025, 5]], 'Alexander Dobrindt': [[2025, 5]], 'Johann Wadephul': [[2025, 5]], 'Nina Warken': [[2025, 5]], 'Karin Prien': [[2025, 5]], 'Stefanie Hubig': [[2025, 5]], 'Patrick Schnieder': [[2025, 5]], 'Carsten Schneider': [[2025, 5]], 'Verena Hubertz': [[2025, 5]], 'Wolfram Weimer': [[2025, 5]], 'Alois Rainer': [[2025, 5]] },
    eeuu: { 'Janet Yellen': [[2021, 1], [2025, 1]], 'Antony Blinken': [[2021, 1], [2025, 1]], 'Lloyd Austin': [[2021, 1], [2025, 1]], 'Merrick Garland': [[2021, 3], [2025, 1]], 'Alejandro Mayorkas': [[2021, 2], [2025, 1]], 'Xavier Becerra': [[2021, 3], [2025, 1]], 'Miguel Cardona': [[2021, 3], [2025, 1]], 'Julie Su': [[2023, 3], [2025, 1]], 'Marcia Fudge': [[2021, 3], [2024, 3]], 'Pete Buttigieg': [[2021, 2], [2025, 1]], 'Tom Vilsack': [[2021, 2], [2025, 1]], 'Jennifer Granholm': [[2021, 2], [2025, 1]], 'Jessica Rosenworcel': [[2021, 1], [2025, 1]], 'Kristen Clarke': [[2021, 4], [2025, 1]] }
  };
  const cls = { economia: { eco: 1.2, apr: -0.3 }, interior: { est: 1.2, apr: -0.3 }, defensa: { mil: 1.2, apr: -0.3 }, exteriores: { con: 1.2, apr: -0.3 }, justicia: { est: 1, apr: -0.2 }, sanidad: { apr: 1, est: 0.3 }, educacion: { apr: 0.8, emp: 0.4 }, trabajo: { emp: 1.2, apr: -0.3 }, territorio: { est: 0.8, eco: 0.4 }, transicion_ecologica: { eco: 0.5, apr: 0.6 }, cultura: { apr: 1, con: 0.3 }, igualdad: { apr: 0.8, est: 0.3 }, vivienda: { apr: 0.8, eco: 0.4 } };
  const slug = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_');
  const ym = s => s === '-' || !s ? null : s.split('.').map(Number);
  const toD = a => a ? new Date(a[0], a[1] - 1, 1) : null;
  const MYC = cid();
  const label = f => { const t = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']; return t[f[1] - 1] + ' ' + f[0]; };
  D.trim().split('\n').forEach(l => {
    const [c, p, port, name, f, t] = l.split('|'); if (c !== MYC) return;
    const from = ym(f), to = ym(t), fx = cls[port] || { apr: 0.5 };
    const pro = Object.keys(fx).filter(k => fx[k] > 0).map(k => '+' + fx[k] + ' ' + k).join(', '), con = Object.keys(fx).filter(k => fx[k] < 0).map(k => fx[k] + ' ' + k).join(', ');
    REAL_MINISTERS.push({ id: 'h_' + slug(name) + '_' + port + '_' + from[0], name, party: p, portfolio: port, desc: 'En el cargo ' + label(from) + (to ? ' – ' + label(to) : ' – hoy'), pros: pro || '+0.5 apr', cons: con || '-0.0', effects: fx, hist: true, from, to });
  });
  // Fechas de la etapa moderna
  REAL_MINISTERS.forEach(m => {
    if (m.hist || m.from) return;
    const f = ((MOD_FIX[MYC] || {})[m.name]) || null;
    if (f) { m.from = f[0]; m.to = f[1] || null; } else if (MODERN[MYC] && MODERN[MYC][0] > 1900) m.from = MODERN[MYC];
    if (MYC === 'eeuu' && !f && /^DEM/.test(m.party)) { m.from = [2021, 1]; m.to = [2025, 1]; }
  });
  const dateNow = () => gameState.currentDate || new Date(2000, 0, 1);
  const inDate = (m, d) => (!m.from || d >= toD(m.from)) && (!m.to || d < toD(m.to));
  window.ministerInDate = inDate;
  // Solo los ministros de la fecha de la partida
  const _gam = window.getAvailableMinisters;
  if (typeof _gam === 'function') getAvailableMinisters = function (area) {
    const all = _gam.apply(this, arguments), d = dateNow(), ok = all.filter(m => m.hist || m.from || m.to ? inDate(m, d) : true);
    return ok.length ? ok : all.filter(m => String(m.id).indexOf('shadow_') === 0);
  };

  // ---- Ceses y nombramientos con aviso (cada cliente pinta el aviso; el anfitrión decide)
  const C = () => gameState.cabinet || (gameState.cabinet = { n: 0, show: null, hold: {} });
  const nameKey = m => m.name + '|' + m.party + '|' + m.portfolio;
  function successor(prev, d) {
    const L = REAL_MINISTERS.filter(m => m.hist && m.party === prev.party && m.portfolio === prev.portfolio && m.id !== prev.id && inDate(m, d));
    return L[0] || null;
  }
  function tick() {
    if (gameState.step !== 4 || !gameState.ministers || !gameState.currentDate) return;
    const d = dateNow(), c = C(), ms = gameState.ministers, lot = [];
    Object.keys(ms).forEach(area => {
      const id = ms[area]; if (!id) return;
      const m = REAL_MINISTERS.find(x => x.id === id); if (!m || !m.to) return;
      if (d < toD(m.to)) return;
      const next = successor(m, d);
      if (next) ms[area] = next.id; else delete ms[area];
      lot.push({ who: m.name, party: m.party, area, next: next ? next.name : null });
      gameState.latestNews = m.name + ' cesa como ministro; ' + (next ? 'le sustituye ' + next.name : 'el puesto queda vacante') + '.';
      try { if (typeof applyMinistryBonuses === 'function') applyMinistryBonuses(); } catch (e) { /* sin bonos */ }
    });
    if (lot.length) { c.n++; c.show = Object.assign({ n: c.n, lot }, lot[0]); }
  }
  const _gt = window.gameTick;
  gameTick = function () { const b = gameState.daysInOffice, r = _gt.apply(this, arguments); if (gameState.daysInOffice !== b) { try { tick(); } catch (e) { console.error('gabinetes', e); } } return r; };
  // Para el modo por partidos: nombra un ministro real de ese partido y cartera
  window.GAB = {
    fill(area, partyId) {
      try { const l = getAvailableMinisters(area).filter(m => String(m.party) === String(partyId) || (typeof normalizePartyName === 'function' && normalizePartyName(m.party) === normalizePartyName(partyId))); if (l.length) { gameState.ministers = gameState.ministers || {}; gameState.ministers[area] = l[0].id; return l[0]; } } catch (e) { /* sin lista */ }
      return null;
    }, tick
  };

  // ---- Sucesos extraordinarios adicionales (se gestionan con decisiones)
  (function () {
    const TL = window.HIST_TL; if (!Array.isArray(TL)) return;
    const i = TL.findIndex(e => e[2] === 'h_proces'); if (i >= 0) TL.splice(i, 1);
    const add = (...a) => { if (!TL.some(e => e[2] === a[2])) TL.push(a); };
    add(2017, 10, 'h_1o', '*', '1-O: REFERÉNDUM DE AUTODETERMINACIÓN EN CATALUÑA', 'El 1 de octubre de 2017 el Govern celebra un referéndum declarado ilegal por el Tribunal Constitucional. Hay cargas policiales y una imagen internacional muy dañada. Debes decidir cómo gestionarlo.', { est: -5, eco: -1 }, { ERC: 6, JUNTS: 6, PSOE: -2, PP: -3 }, [['Mano firme: aplicar la ley y la Fiscalía', { est: 2, apr: -3, mil: 2 }, 0], ['Ofrecer diálogo y una mesa política', { apr: 2, est: 2, eco: -1 }, 0], ['Discurso del Rey y petición de unidad', { est: 3, apr: -1 }, 0]], 'espana');
    add(2017, 10, 'h_dui', '*', 'DECLARACIÓN DE INDEPENDENCIA Y ARTÍCULO 155', 'El Parlament proclama la independencia y el Senado autoriza el artículo 155: se cesa al Govern y se convocan elecciones autonómicas.', { est: -4, eco: -2 }, { ERC: 3, JUNTS: 3, PP: 2, PSOE: -1 }, [['Aplicar el 155 y convocar elecciones', { est: 3, apr: -2 }, 0], ['Aplicarlo con intervención mínima', { est: 1, apr: 1 }, 0]], 'espana');
    add(2018, 6, 'h_mocion', '*', 'MOCIÓN DE CENSURA POR LA GÜRTEL', 'La sentencia de la Gürtel abre una crisis institucional y el Congreso debate una moción de censura contra el Gobierno.', { est: -3, apr: -2 }, { PSOE: 5, PP: -6 }, [['Resistir en el cargo', { est: -2, apr: -1 }, 0], ['Convocar elecciones anticipadas', { est: 2, apr: 1 }, 0]], 'espana');
    add(2011, 5, 'h_15m', '*', 'MOVIMIENTO 15-M: ACAMPADAS EN LAS PLAZAS', 'Miles de personas ocupan las plazas contra los recortes y la clase política.', { apr: -4, est: -2 }, { PSOE: -4, PP: 2 }, [['Dialogar con los indignados', { apr: 2, est: 1 }, 0], ['Desalojar las plazas', { est: 2, apr: -3 }, 0]], 'espana');
    add(2004, 3, 'h_11m', '*', '11-M: ATENTADOS EN MADRID', 'Los atentados en los trenes de Cercanías sacuden al país tres días antes de las elecciones. La información del Gobierno se cuestiona.', { est: -6, apr: -2 }, { PSOE: 8, PP: -8 }, [['Informar con transparencia', { apr: 2, est: 1 }, 0], ['Reforzar la seguridad y el aparato antiterrorista', { est: 3, mil: 1 }, 0]], 'espana');
    add(2008, 9, 'h_lehman', '*', 'QUIEBRA DE LEHMAN BROTHERS: CRISIS FINANCIERA', 'El colapso financiero global golpea a bancos, empleo y confianza.', { eco: -7, apr: -2 }, {}, [['Rescatar a la banca', { eco: 2, apr: -3 }, 0], ['Estímulo fiscal al empleo', { eco: 1, apr: 2 }, 0]], 'espana|francia|alemania|eeuu');
    add(2020, 3, 'h_covid', '*', 'PANDEMIA DE COVID-19', 'Se declara la emergencia sanitaria mundial: confinamientos, hospitales saturados y economía parada.', { eco: -8, est: -3 }, {}, [['Confinamiento estricto', { est: 2, eco: -3, apr: -1 }, 0], ['Medidas selectivas y refuerzo sanitario', { est: 1, eco: -1, apr: 1 }, 0]], 'espana|francia|alemania|eeuu|marruecos|rusia');
    add(2022, 2, 'h_ucrania', '*', 'INVASIÓN RUSA DE UCRANIA', 'Rusia invade Ucrania: sanciones, crisis energética y presión sobre los precios.', { eco: -4, est: -2 }, {}, [['Sanciones y apoyo a Ucrania', { est: 1, eco: -2, con: 1 }, 0], ['Priorizar la energía y los precios', { eco: 1, apr: 1, con: -1 }, 0]], 'espana|francia|alemania|eeuu|rusia');
    add(2005, 5, 'h_ue_no', '*', 'REFERÉNDUM SOBRE LA CONSTITUCIÓN EUROPEA', 'Francia rechaza en referéndum el tratado constitucional europeo y el Gobierno queda tocado.', { apr: -4, est: -2 }, { PS: 2, RN: 2, LR: -3 }, [['Reconocer el resultado y relanzar Europa', { apr: 1, est: 1 }, 0], ['Remodelar el Gobierno', { est: 2, apr: -1 }, 0]], 'francia');
    add(2005, 10, 'h_banlieues', '*', 'DISTURBIOS EN LAS BANLIEUES', 'Semanas de disturbios en las periferias urbanas y estado de emergencia.', { est: -4, apr: -2 }, { RN: 2, LR: 1 }, [['Estado de emergencia y mano dura', { est: 2, apr: -2 }, 0], ['Plan de inversión social en los barrios', { apr: 2, eco: -1 }, 0]], 'francia');
    add(2018, 11, 'h_chalecos', '*', 'CHALECOS AMARILLOS', 'Las protestas contra el precio del combustible se extienden cada sábado por todo el país.', { est: -4, apr: -3 }, { RN: 3, ENS: -3 }, [['Retirar la subida del combustible', { apr: 3, eco: -2 }, 0], ['Gran debate nacional', { apr: 1, est: 1 }, 0]], 'francia');
    add(2015, 9, 'h_refugiados', '*', 'CRISIS DE LOS REFUGIADOS', 'Cientos de miles de refugiados llegan a Europa y el país debe decidir su postura.', { est: -3, apr: -1 }, { AFD: 4, CDU: -2 }, [['Abrir las fronteras y acoger', { apr: 1, est: -2 }, 0], ['Cuotas y control de fronteras', { est: 2, apr: -1 }, 0]], 'alemania');
    add(2011, 3, 'h_fukushima', '*', 'FUKUSHIMA Y SALIDA NUCLEAR', 'El accidente nuclear de Fukushima reabre el debate: ¿se apaga la energía nuclear?', { eco: -2, apr: 2 }, { GRU: 4, CDU: -2 }, [['Cerrar las centrales nucleares', { apr: 2, eco: -2 }, 0], ['Mantener la transición gradual', { eco: 1, est: 1 }, 0]], 'alemania');
    add(2001, 9, 'h_911', '*', 'ATENTADOS DEL 11-S', 'Los ataques a las Torres Gemelas y al Pentágono cambian la política de seguridad mundial.', { est: -5, mil: 3 }, {}, [['Guerra contra el terror', { mil: 3, est: 2, apr: -2 }, 0], ['Respuesta policial y diplomática', { apr: 1, est: 1, con: 2 }, 0]], 'espana|francia|alemania|eeuu|marruecos|rusia');
    add(2021, 1, 'h_capitolio', '*', 'ASALTO AL CAPITOLIO', 'Seguidores de Trump asaltan el Capitolio durante la certificación electoral.', { est: -5, apr: -2 }, {}, [['Condena y refuerzo de la seguridad', { est: 2, apr: 1 }, 0], ['Evitar la escalada y mirar adelante', { est: -1, apr: 1 }, 0]], 'eeuu');
    add(2003, 3, 'h_irak', '*', 'GUERRA DE IRAK', 'EE. UU. invade Irak sin autorización clara de la ONU; los aliados deben posicionarse.', { apr: -3, est: -1 }, {}, [['Apoyar la coalición', { mil: 2, apr: -3 }, 0], ['Rechazar la guerra', { apr: 3, mil: -1, con: 1 }, 0]], 'espana|francia|alemania|eeuu');
    add(2011, 2, 'h_marruecos20f', '*', 'MOVIMIENTO 20 DE FEBRERO', 'Manifestaciones por la reforma política en Marruecos: el rey promete una nueva Constitución.', { est: -3, apr: -2 }, { PJD: 6 }, [['Aprobar una reforma constitucional', { apr: 2, est: 1 }, 0], ['Contener las protestas', { est: 2, apr: -2 }, 0]], 'marruecos');
    add(2014, 3, 'h_crimea', '*', 'ANEXIÓN DE CRIMEA', 'Rusia anexiona Crimea tras un referéndum no reconocido; llegan las sanciones occidentales.', { eco: -3, est: 1, mil: 2 }, {}, [['Consolidar la anexión', { mil: 2, apr: 2, eco: -2 }, 0], ['Negociar con Occidente', { eco: 1, apr: -2, con: 1 }, 0]], 'rusia');
  })();

  let last = -1;
  setInterval(() => {
    try {
      const c = gameState && gameState.cabinet; if (!c || !c.show || c.show.n === last) return;
      if (last === -1 && performance.now() < 4000) { last = c.show.n; return; }
      last = c.show.n; const s = c.show;
      const old = document.getElementById('cab-card'); if (old) old.remove();
      const el = document.createElement('div'); el.id = 'cab-card';
      el.style.cssText = 'position:fixed;left:14px;bottom:70px;z-index:99950;width:min(360px,calc(100vw - 28px));background:#101722f5;border:2px solid #38bdf8;border-radius:14px;padding:12px 14px;box-shadow:0 10px 40px #000a;font-family:"Chakra Petch",sans-serif;color:#e5e7eb';
      const esc = x => String(x).replace(/</g, '&lt;');
      el.innerHTML = '<div style="display:flex;gap:10px;align-items:flex-start"><div style="font-size:30px">🗂️</div><div style="flex:1"><div style="font-size:10px;letter-spacing:.15em;color:#38bdf8">CAMBIO EN EL GOBIERNO</div><div style="font-weight:700;font-size:14px"><b>' + esc(s.who) + '</b> (' + esc(s.party) + ') cesa como ministro</div><div style="font-size:12px;color:#cbd5e1;font-family:sans-serif;margin-top:3px">' + (s.next ? 'Le sustituye <b>' + esc(s.next) + '</b>.' : 'El puesto queda vacante: nómbrale un sustituto en Gobierno → Ministerios.') + '</div></div><button type="button" onclick="this.parentNode.parentNode.remove()" style="background:none;border:0;color:#94a3b8;font-size:16px;cursor:pointer">✕</button></div>';
      document.body.appendChild(el); setTimeout(() => { const x = document.getElementById('cab-card'); if (x) x.remove(); }, 20000);
    } catch (e) { console.error('cab-card', e); }
  }, 900);
})();
