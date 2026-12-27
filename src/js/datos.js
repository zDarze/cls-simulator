/* Datos: países, nombres, plantillas de ligas, árbitros, temas y generadores */
(function (C) {
  'use strict';
  const S = s => s.split(',');
  /* ---------- Países ---------- */
  C.COUNTRIES = {
    AR: 'Argentina', UY: 'Uruguay', PY: 'Paraguay', CL: 'Chile', PE: 'Perú', EC: 'Ecuador', VE: 'Venezuela', BO: 'Bolivia', CO: 'Colombia', BR: 'Brasil', MX: 'México', CR: 'Costa Rica', HN: 'Honduras', US: 'Estados Unidos', CA: 'Canadá',
    ES: 'España', PT: 'Portugal', FR: 'Francia', BE: 'Bélgica', NL: 'Países Bajos', DE: 'Alemania', AT: 'Austria', CH: 'Suiza', IT: 'Italia', GB: 'Reino Unido', IE: 'Irlanda', HR: 'Croacia', RS: 'Serbia', PL: 'Polonia', CZ: 'Chequia', GR: 'Grecia', TR: 'Turquía', RU: 'Rusia', UA: 'Ucrania',
    SE: 'Suecia', NO: 'Noruega', DK: 'Dinamarca', FI: 'Finlandia', IS: 'Islandia', EE: 'Estonia',
    JP: 'Japón', CN: 'China', KR: 'Corea del Sur', TH: 'Tailandia', AU: 'Australia', NZ: 'Nueva Zelanda', IR: 'Irán',
    NG: 'Nigeria', GH: 'Ghana', SN: 'Senegal', CI: 'Costa de Marfil', CM: 'Camerún', ML: 'Malí', ZA: 'Sudáfrica', DZ: 'Argelia', MA: 'Marruecos', EG: 'Egipto',
    SA: 'Arabia Saudita', AE: 'Emiratos Árabes', QA: 'Catar', IQ: 'Irak', XX: 'Alienígena'
  };
  C.flag = c => C.CUSTOM_NATS[c] ? C.CUSTOM_NATS[c][1] : c === 'XX' ? '👽' : String.fromCodePoint(...[...c].map(ch => 127397 + ch.charCodeAt(0)));
  /** Banderas en imagen (assets/flags); las demás nacionalidades siguen con su emoji */
  const FLAGS = { EOE: 'eschara', EES: 'eschara', HXH: 'hale', ORI: 'orientales', REA: 'reales', WNG: 'wingers', LCH: 'leche' };
  /** Bandera para mostrar en pantalla: imagen si la hay y está activado, si no el emoji. En las listas desplegables va C.flag: no admiten imágenes */
  C.flagH = c => FLAGS[c] && C.db.set.flagImg !== false ? `<img class="flag" src="assets/flags/${FLAGS[c]}.webp" alt="${C.flag(c)}">` : C.flag(c);
  let regiones; C.natName = c => { if (C.COUNTRIES[c]) return C.COUNTRIES[c]; try { regiones = regiones || new Intl.DisplayNames(['es'], { type: 'region' }); return regiones.of(c); } catch (e) { return c; } };

  /* ---------- Estilos de nombres ---------- */
  C.NAME_STYLES = {
    rio: { n: 'Rioplatense', nats: S('AR,UY,PY') },
    pt: { n: 'Portugués', nats: ['PT'] },
    br: { n: 'Brasileño', nats: ['BR'] },
    en: { n: 'Inglés', nats: S('GB,IE') },
    fr: { n: 'Francés', nats: S('FR,BE') },
    de: { n: 'Alemán', nats: S('DE,AT,CH') },
    es: { n: 'Español', nats: ['ES'] },
    it: { n: 'Italiano', nats: ['IT'] },
    us: { n: 'Norteamericano', nats: S('US,CA') },
    co: { n: 'Colombiano', nats: ['CO'] },
    mx: { n: 'Mexicano', nats: ['MX'] },
    jp: { n: 'Japonés', nats: ['JP'] },
    cn: { n: 'Chino', nats: ['CN'] },
    th: { n: 'Tailandés', nats: ['TH'] },
    af: { n: 'Africano', nats: S('NG,GH,SN,CI,CM,ML,ZA') },
    ar: { n: 'Árabe', nats: S('SA,EG,MA,AE,QA,DZ,IQ') },
    no: { n: 'Nórdico y báltico', nats: S('SE,NO,DK,FI,IS,EE') },
    nl: { n: 'Neerlandés', nats: ['NL'] },
    lat: { n: 'Latinoamericano', nats: S('CL,PE,EC,VE,BO,CR,HN') },
    kr: { n: 'Coreano', nats: ['KR'] },
    med: { n: 'Griego, turco y persa', nats: S('GR,TR,IR') },
    oce: { n: 'Oceánico', nats: S('AU,NZ') },
    chu: { n: 'Chuunibyou', nats: ['CHU'] },
    alien: { n: 'Alienígena (exótico)', nats: ['XX'], alien: 1 }
  };


  /* ---------- Generación de plantel ---------- */
  C.newPlayer = (o) => Object.assign({ id: C.uid(), name: 'Jugador', age: 25, nat: 'AR', pos: 'MED', ovr: 50 }, o);
  /** Estéticas de las que puede salir un técnico al azar */
  C.COACH_STYLES = () => Object.keys(C.NAME_STYLES).filter(x => x !== 'alien' && x !== 'chu');
  C.newStadium = name => ({ name: name ? 'Estadio ' + name : 'Estadio', loc: '', cap: 20000, quality: 3, mystique: 4, env: 'templado' });
  C.newClub = function (o) {
    const c = Object.assign({
      id: C.uid(), catId: null, tagId: null, name: 'Nuevo Club', nick: '', abbr: 'NCL', crest: null, colors: ['#c1121f', '#ffffff'],
      players: [], captain: null, starters: [], formation: '4-3-3', attitude: 'posesion', autoSubs: true,
      stadium: null, rivals: [], members: 20000, coach: null, trophies: []
    }, o);
    if (!c.stadium) c.stadium = C.newStadium(c.name);
    return c;
  };
  /* ---------- Colores ---------- */
  const COL = { r: '#d62828', w: '#ffffff', b: '#0a4fb3', lb: '#6cb4ee', y: '#ffd400', k: '#111111', g: '#1b8a3a', o: '#ff7a00', n: '#7a1230', p: '#6a2c91', gd: '#d4af37', db: '#0b1f4d', br: '#7b4a22' };
  /* ---------- Plantillas de ligas ---------- */
  // Nombre|Apodo|SIG|colores|Estadio|Ciudad|Capacidad|Media|[entorno s/t/r/c/p]
  const LEAGUES = [
    {
      id: 'arg', name: 'Liga Argentina', icon: '🇦🇷', tag: 'Primera División', env: 'templado', pais: 'AR', loc: 95, styles: [{ id: 'rio', nats: ['AR', 'AR', 'AR', 'AR', 'UY', 'PY'] }, { id: 'co' }, { id: 'br' }],
      rivals: 'RIV-BOC-5,RAC-IND-5,SLO-HUR-4,EST-GLP-5,NOB-ROS-5,COL-UNI-5,TAL-BEL-5,LAN-BAN-4,BOC-SLO-4,BOC-IND-3,RIV-IND-3,BOC-RAC-3,RIV-RAC-3,RIV-SLO-3,VEL-ARG-2,HUR-ARG-3',
      clubs: `River Plate|Millonario|RIV|w,r|Estadio Más Monumental|Buenos Aires|85018|84
Boca Juniors|Xeneize|BOC|b,gd|La Bombonera|Buenos Aires|54000|84
Racing Club|La Academia|RAC|lb,w|Presidente Perón|Avellaneda|51389|78
Independiente|El Rojo|IND|r,w|Libertadores de América|Avellaneda|52364|76
San Lorenzo|El Ciclón|SLO|b,r|Pedro Bidegain|Buenos Aires|47964|75
Estudiantes (LP)|El Pincha|EST|r,w|Jorge Luis Hirschi|La Plata|30000|77
Gimnasia (LP)|El Lobo|GLP|b,w|Juan Carmelo Zerillo|La Plata|21000|70
Vélez Sarsfield|El Fortín|VEL|w,b|José Amalfitani|Buenos Aires|49747|77
Lanús|El Granate|LAN|n,w|Néstor Díaz Pérez|Lanús|47027|74
Banfield|El Taladro|BAN|g,w|Florencio Sola|Banfield|33351|71
Talleres|La T|TAL|b,w|Mario Alberto Kempes|Córdoba|57000|75
Belgrano|El Pirata|BEL|lb,w|Julio César Villagra|Córdoba|28000|72
Newell's Old Boys|La Lepra|NOB|r,k|Marcelo Bielsa|Rosario|42000|72
Rosario Central|El Canalla|ROS|b,gd|Gigante de Arroyito|Rosario|41000|73
Colón|El Sabalero|COL|r,k|Brigadier López|Santa Fe|40000|67
Unión|El Tatengue|UNI|r,w|15 de Abril|Santa Fe|28000|67
Argentinos Juniors|El Bicho|ARG|r,w|Diego Armando Maradona|Buenos Aires|26000|70
Huracán|El Globo|HUR|w,r|Tomás A. Ducó|Buenos Aires|48314|70
Defensa y Justicia|El Halcón|DYJ|y,g|Norberto Tomaghello|Florencio Varela|18000|68
Tigre|El Matador|TIG|b,r|José Dellagiovanna|Victoria|26000|66
Platense|El Calamar|PLA|br,w|Ciudad de Vicente López|Vicente López|28000|66
Godoy Cruz|El Tomba|GCR|b,w|Malvinas Argentinas|Mendoza|42000|69|s
Atlético Tucumán|El Decano|ATU|lb,w|Monumental José Fierro|Tucumán|35000|66
Central Córdoba (SdE)|El Ferroviario|CCO|k,w|Alfredo Terrera|Santiago del Estero|28000|64|s
Instituto|La Gloria|INS|r,w|Juan Domingo Perón|Córdoba|26000|66
Sarmiento (Junín)|El Verde|SAR|g,w|Eva Perón|Junín|22000|63
Barracas Central|El Guapo|BAR|r,w|Claudio Tapia|Buenos Aires|4000|62
Independiente Rivadavia|La Lepra Mendocina|IRI|b,w|Bautista Gargantini|Mendoza|24000|66|s`
    },
    {
      id: 'bra', name: 'Brasileirao', icon: '🇧🇷', tag: 'Série A', env: 'tropical', pais: 'BR', loc: 93, styles: [{ id: 'br' }, { id: 'br' }, { id: 'rio' }, { id: 'pt' }],
      rivals: 'FLA-FLU-5,COR-PAL-5,SAO-COR-4,SAO-PAL-4,SAN-COR-4,VAS-FLA-4,GRE-INT-5,CAM-CRU-5,BAH-VIT-5,FLA-BOT-4,FLU-BOT-3,FOR-SPO-2',
      clubs: `Flamengo|Mengão|FLA|r,k|Maracanã|Río de Janeiro|78838|87
Palmeiras|Verdão|PAL|g,w|Allianz Parque|São Paulo|43713|87
Corinthians|Timão|COR|w,k|Neo Química Arena|São Paulo|49205|78
São Paulo|Tricolor|SAO|r,w|Morumbi|São Paulo|66795|79
Santos|Peixe|SAN|w,k|Vila Belmiro|Santos|16068|74
Fluminense|Tricolor das Laranjeiras|FLU|g,n|Maracanã|Río de Janeiro|78838|79
Vasco da Gama|Gigante da Colina|VAS|w,k|São Januário|Río de Janeiro|21880|72
Botafogo|Glorioso|BOT|k,w|Nilton Santos|Río de Janeiro|44661|80
Grêmio|Imortal|GRE|lb,k|Arena do Grêmio|Porto Alegre|55662|76
Internacional|Colorado|INT|r,w|Beira-Rio|Porto Alegre|50128|77
Atlético Mineiro|Galo|CAM|k,w|Arena MRV|Belo Horizonte|46000|80
Cruzeiro|Raposa|CRU|b,w|Mineirão|Belo Horizonte|61846|76
Bahia|Esquadrão de Aço|BAH|b,r|Arena Fonte Nova|Salvador|47907|72
Fortaleza|Leão do Pici|FOR|b,r|Castelão|Fortaleza|63903|73
Athletico Paranaense|Furacão|CAP|r,k|Ligga Arena|Curitiba|42372|73
Vitória|Leão da Barra|VIT|r,k|Barradão|Salvador|30618|66
Red Bull Bragantino|Massa Bruta|RBB|w,r|Nabi Abi Chedid|Bragança Paulista|17000|69
Juventude|Ju|JUV|g,w|Alfredo Jaconi|Caxias do Sul|19924|63
Mirassol|Leão|MIR|y,g|Maião|Mirassol|15000|62
Sport Recife|Leão da Ilha|SPO|r,k|Ilha do Retiro|Recife|32000|63`
    },
    {
      id: 'eng', name: 'Premier League', icon: '🏴', tag: 'Premier League', env: 'templado', pais: 'GB', loc: 38, styles: [{ id: 'en', nats: ['GB', 'GB', 'GB', 'IE'] }, { id: 'fr' }, { id: 'es' }, { id: 'rio' }, { id: 'br' }, { id: 'pt' }, { id: 'de' }, { id: 'af' }, { id: 'no' }],
      rivals: 'MUN-LIV-5,ARS-TOT-5,MCI-MUN-4,LIV-EVE-5,CHE-TOT-4,NEW-SUN-5,WHU-TOT-4,CRY-BHA-4,ARS-CHE-3,LIV-MCI-3,LEE-MUN-4',
      clubs: `Manchester City|Citizens|MCI|lb,w|Etihad Stadium|Mánchester|53400|92
Arsenal|Gunners|ARS|r,w|Emirates Stadium|Londres|60704|89
Liverpool|Reds|LIV|r,w|Anfield|Liverpool|61276|89
Chelsea|Blues|CHE|b,w|Stamford Bridge|Londres|40173|83
Manchester United|Red Devils|MUN|r,k|Old Trafford|Mánchester|74310|82
Tottenham Hotspur|Spurs|TOT|w,db|Tottenham Hotspur Stadium|Londres|62850|80
Newcastle United|Magpies|NEW|k,w|St James' Park|Newcastle|52305|80
Aston Villa|Villans|AVL|n,lb|Villa Park|Birmingham|42682|79
Brighton|Seagulls|BHA|b,w|Amex Stadium|Brighton|31800|74
West Ham United|Hammers|WHU|n,lb|London Stadium|Londres|62500|74
Crystal Palace|Eagles|CRY|b,r|Selhurst Park|Londres|25486|73
Brentford|Bees|BRE|r,w|Gtech Community Stadium|Londres|17250|72
Fulham|Cottagers|FUL|w,k|Craven Cottage|Londres|29589|71
Everton|Toffees|EVE|b,w|Goodison Park|Liverpool|39414|72
Wolverhampton|Wolves|WOL|o,k|Molineux|Wolverhampton|31750|71
Bournemouth|Cherries|BOU|r,k|Vitality Stadium|Bournemouth|11307|71
Nottingham Forest|Tricky Trees|NFO|r,w|City Ground|Nottingham|30445|71
Leeds United|Whites|LEE|w,y|Elland Road|Leeds|37645|68
Burnley|Clarets|BUR|n,lb|Turf Moor|Burnley|21944|66
Sunderland|Black Cats|SUN|r,w|Stadium of Light|Sunderland|49000|66`
    },
    {
      id: 'esp', name: 'LaLiga', icon: '🇪🇸', tag: 'Primera División', env: 'templado', pais: 'ES', loc: 62, styles: [{ id: 'es' }, { id: 'es' }, { id: 'es' }, { id: 'rio' }, { id: 'fr' }, { id: 'pt' }, { id: 'br' }, { id: 'co' }],
      rivals: 'RMA-BAR-5,ATM-RMA-4,BET-SEV-5,ATH-RSO-4,VAL-LEV-4,ESP-BAR-4,RAY-GET-3,ATM-BAR-3,VIL-VAL-3',
      clubs: `Real Madrid|Los Blancos|RMA|w,gd|Santiago Bernabéu|Madrid|83186|93|c
Barcelona|Culés|BAR|n,b|Spotify Camp Nou|Barcelona|99354|91
Atlético de Madrid|Colchoneros|ATM|r,w|Riyadh Air Metropolitano|Madrid|70460|85|c
Athletic Club|Leones|ATH|r,w|San Mamés|Bilbao|53289|80
Real Sociedad|La Real|RSO|b,w|Reale Arena|San Sebastián|39500|78
Villarreal|Submarino Amarillo|VIL|y,b|Estadio de la Cerámica|Villarreal|23500|77|s
Real Betis|Verdiblancos|BET|g,w|Benito Villamarín|Sevilla|60721|77|s
Sevilla|Nervionenses|SEV|w,r|Ramón Sánchez-Pizjuán|Sevilla|43883|76|s
Valencia|Che|VAL|w,k|Mestalla|Valencia|48600|74|s
Girona|Gironins|GIR|r,w|Montilivi|Girona|14624|73
Osasuna|Rojillos|OSA|r,b|El Sadar|Pamplona|23576|72
Celta de Vigo|Celestes|CEL|lb,w|Balaídos|Vigo|24791|72
Getafe|Azulones|GET|b,w|Coliseum|Getafe|16500|70|c
Rayo Vallecano|Franjirrojos|RAY|w,r|Vallecas|Madrid|14708|69|c
Mallorca|Bermellones|MLL|r,k|Son Moix|Palma|26020|70|s
Alavés|Babazorros|ALA|b,w|Mendizorrotza|Vitoria|19840|68
Espanyol|Periquitos|ESP|b,w|RCDE Stadium|Cornellà|40000|68
Las Palmas|Pío Pío|LPA|y,b|Gran Canaria|Las Palmas|32400|67|s
Elche|Franjiverdes|ELC|w,g|Martínez Valero|Elche|31388|65|s
Levante|Granotas|LEV|r,b|Ciutat de València|Valencia|26354|65|s`
    },
    {
      id: 'ita', name: 'Serie A', icon: '🇮🇹', tag: 'Serie A', env: 'templado', pais: 'IT', loc: 42, styles: [{ id: 'it' }, { id: 'it' }, { id: 'it' }, { id: 'rio' }, { id: 'fr' }, { id: 'af' }, { id: 'no' }, { id: 'br' }],
      rivals: 'INT-MIL-5,JUV-TOR-4,JUV-INT-4,ROM-LAZ-5,NAP-JUV-3,FIO-JUV-4,BOL-FIO-3',
      clubs: `Inter|Nerazzurri|INT|b,k|San Siro|Milán|75923|86
Milan|Rossoneri|MIL|r,k|San Siro|Milán|75923|83
Juventus|La Vecchia Signora|JUV|w,k|Allianz Stadium|Turín|41507|83
Napoli|Partenopei|NAP|lb,w|Diego Armando Maradona|Nápoles|54726|83
Atalanta|La Dea|ATA|b,k|Gewiss Stadium|Bérgamo|25000|80
Roma|Giallorossi|ROM|n,y|Stadio Olimpico|Roma|70634|78
Lazio|Biancocelesti|LAZ|lb,w|Stadio Olimpico|Roma|70634|77
Fiorentina|Viola|FIO|p,w|Artemio Franchi|Florencia|43147|75
Bologna|Rossoblù|BOL|r,b|Renato Dall'Ara|Bolonia|36462|74
Torino|Granata|TOR|n,w|Olimpico Grande Torino|Turín|28177|70
Genoa|Grifone|GEN|r,b|Luigi Ferraris|Génova|36599|68
Udinese|Friulani|UDI|w,k|Bluenergy Stadium|Údine|25144|68
Cagliari|Isolani|CAG|r,b|Unipol Domus|Cagliari|16233|66
Parma|Crociati|PAR|y,b|Ennio Tardini|Parma|27906|67
Como|Lariani|COM|b,w|Giuseppe Sinigaglia|Como|13602|67
Lecce|Salentini|LEC|y,r|Via del Mare|Lecce|31533|65
Hellas Verona|Gialloblù|VER|y,b|Marcantonio Bentegodi|Verona|38402|66
Sassuolo|Neroverdi|SAS|g,k|Mapei Stadium|Reggio Emilia|21525|66
Cremonese|Grigiorossi|CRE|r,k|Giovanni Zini|Cremona|16003|62
Pisa|Nerazzurri|PIS|b,k|Arena Garibaldi|Pisa|14000|62`
    },
    {
      id: 'ger', name: 'Bundesliga', icon: '🇩🇪', tag: 'Bundesliga', env: 'continental', pais: 'DE', loc: 52, styles: [{ id: 'de' }, { id: 'de' }, { id: 'de' }, { id: 'fr' }, { id: 'jp' }, { id: 'af' }, { id: 'us' }, { id: 'no' }],
      rivals: 'BMG-KOE-5,HSV-STP-5,BVB-FCB-4,SVW-HSV-4,B04-KOE-3,VFB-FCB-3',
      clubs: `Bayern München|Die Roten|FCB|r,w|Allianz Arena|Múnich|75024|91
Bayer Leverkusen|Die Werkself|B04|r,k|BayArena|Leverkusen|30210|86
Borussia Dortmund|Die Schwarzgelben|BVB|y,k|Signal Iduna Park|Dortmund|81365|84
RB Leipzig|Die Roten Bullen|RBL|w,r|Red Bull Arena|Leipzig|47069|80
VfB Stuttgart|Die Schwaben|VFB|w,r|MHPArena|Stuttgart|60449|77
Eintracht Frankfurt|Die Adler|SGE|r,k|Deutsche Bank Park|Fráncfort|58000|77
SC Freiburg|Breisgau-Brasilianer|SCF|r,k|Europa-Park Stadion|Friburgo|34700|72
Hoffenheim|Die Kraichgauer|TSG|b,w|PreZero Arena|Sinsheim|30150|71
Wolfsburg|Die Wölfe|WOB|g,w|Volkswagen Arena|Wolfsburgo|30000|70
Borussia Mönchengladbach|Die Fohlen|BMG|g,k|Borussia-Park|Mönchengladbach|54057|71
Werder Bremen|Die Werderaner|SVW|g,w|Weserstadion|Bremen|42100|70
Mainz 05|Die Nullfünfer|M05|r,w|Mewa Arena|Maguncia|33305|68
Augsburg|Fuggerstädter|FCA|r,g|WWK Arena|Augsburgo|30660|67
Union Berlin|Die Eisernen|FCU|r,w|An der Alten Försterei|Berlín|22012|68
St. Pauli|Die Boys in Brown|STP|br,w|Millerntor-Stadion|Hamburgo|29546|66
Heidenheim|Die Schnösel|FCH|r,b|Voith-Arena|Heidenheim|15000|65
1. FC Köln|Die Geißböcke|KOE|r,w|RheinEnergieStadion|Colonia|50000|66
Hamburger SV|Die Rothosen|HSV|b,w|Volksparkstadion|Hamburgo|57000|67`
    },
    {
      id: 'fra', name: 'Ligue 1', icon: '🇫🇷', tag: 'Ligue 1', env: 'templado', pais: 'FR', loc: 52, styles: [{ id: 'fr' }, { id: 'fr' }, { id: 'fr' }, { id: 'af' }, { id: 'pt' }, { id: 'br' }, { id: 'ar' }],
      rivals: 'PSG-OM-5,OL-ASSE-5,LIL-RCL-5,NIC-ASM-4,FCN-SRFC-4,OL-OM-4,PSG-OL-3',
      clubs: `Paris Saint-Germain|Les Parisiens|PSG|db,r|Parc des Princes|París|47929|88
Olympique de Marsella|Les Phocéens|OM|lb,w|Vélodrome|Marsella|67394|78
AS Monaco|Les Monégasques|ASM|r,w|Stade Louis II|Mónaco|18523|77
Lille|Les Dogues|LIL|r,w|Pierre-Mauroy|Lille|50186|76
Olympique Lyonnais|Les Gones|OL|w,b|Groupama Stadium|Lyon|59186|76
Nice|Les Aiglons|NIC|r,k|Allianz Riviera|Niza|35624|73
Lens|Les Sang et Or|RCL|r,y|Bollaert-Delelis|Lens|38058|73
Rennes|Les Rouge et Noir|SRFC|r,k|Roazhon Park|Rennes|29778|72
Strasbourg|Le Racing|RCSA|b,w|La Meinau|Estrasburgo|26109|68
Brest|Les Pirates|SB29|r,w|Francis-Le Blé|Brest|15931|68
Toulouse|Les Violets|TFC|p,w|Stadium de Toulouse|Toulouse|33150|66
Nantes|Les Canaris|FCN|y,g|La Beaujoire|Nantes|37473|66
Reims|Les Rouges et Blancs|SDR|r,w|Auguste-Delaune|Reims|21029|65
Montpellier|La Paillade|MHSC|b,o|Stade de la Mosson|Montpellier|32900|64
Auxerre|L'AJA|AJA|w,b|Abbé-Deschamps|Auxerre|18541|62
Angers|Les Scoistes|SCO|k,w|Raymond-Kopa|Angers|17048|62
Le Havre|Les Ciel et Marine|HAC|lb,db|Stade Océane|Le Havre|25178|61
Saint-Étienne|Les Verts|ASSE|g,w|Geoffroy-Guichard|Saint-Étienne|41965|64`
    },
    {
      id: 'uru', name: 'Campeonato Uruguayo', icon: '🇺🇾', tag: 'Primera División', env: 'templado', pais: 'UY', loc: 92, styles: [{ id: 'rio', nats: ['UY', 'UY', 'UY', 'UY', 'AR', 'PY'] }, { id: 'co' }, { id: 'br' }],
      rivals: 'PEN-NAC-5,DEF-DAN-3,PEN-DEF-3,NAC-DEF-3,MVW-CER-2,NAC-DAN-3,PEN-DAN-3',
      clubs: `Peñarol|Carboneros|PEN|y,k|Campeón del Siglo|Montevideo|40000|76
Nacional|Bolsilludos|NAC|w,b|Gran Parque Central|Montevideo|34000|76
Defensor Sporting|Violeta|DEF|p,w|Luis Franzini|Montevideo|18000|66
Danubio|Franjeados|DAN|w,k|Jardines del Hipódromo|Montevideo|17000|65
Liverpool (UY)|Negriazul|LIV|b,k|Belvedere|Montevideo|10000|63
Montevideo Wanderers|Bohemios|MVW|w,k|Alfredo Víctor Viera|Montevideo|7000|61
Cerro|Villero|CER|lb,r|Luis Tróccoli|Montevideo|25000|58
Montevideo City Torque|Ciudadanos|MCT|lb,w|Parque Charrúa|Montevideo|12000|64
Racing (UY)|Escuela|RAC|k,w|Osvaldo Roberto|Montevideo|8000|57
Fénix|Albivioleta|FEN|p,w|Parque Capurro|Montevideo|10000|57
Cerro Largo|Arachanes|CLA|b,w|Antonio Ubilla Melo|Melo|9000|58
Boston River|Bostonianos|BOS|g,w|Parque Artigas|Florida|8000|57
Progreso|Gaucho|PRO|y,r|Abraham Paladino|Montevideo|6000|55
Plaza Colonia|Albiverde|PLZ|g,w|Parque Municipal|Colonia|7000|55
Albion|Albion|ALB|b,w|Parque Rodó|Montevideo|7000|54
Juventud|Pedrenses|JUV|b,w|Parque Artigas|Las Piedras|8000|55`
    }
  ];
  C.LEAGUES = LEAGUES;
  /* ---------- De qué países salen los canteranos ---------- */
  /** Porcentajes propuestos según el país de la liga. Los países que no están acá arrancan con todos los canteranos propios */
  const CANTERAS = {
    AR: { AR: 94, PY: 2, UY: 2, CO: 1, BO: 1 }, UY: { UY: 94, AR: 5, PY: 1 }, PY: { PY: 94, AR: 5, UY: 1 }, CL: { CL: 94, AR: 3, VE: 2, CO: 1 }, BR: { BR: 98, PY: 1, CO: 1 }, CO: { CO: 97, VE: 3 }, MX: { MX: 96, US: 3, CO: 1 }, US: { US: 88, MX: 6, CA: 6 },
    ES: { ES: 88, MA: 4, AR: 3, CO: 3, SN: 2 }, PT: { PT: 88, BR: 8, SN: 4 }, FR: { FR: 88, SN: 3, CI: 3, ML: 3, MA: 3 }, GB: { GB: 88, IE: 6, NG: 3, FR: 3 }, IT: { IT: 88, SN: 4, NG: 4, AR: 4 }, DE: { DE: 88, TR: 5, AT: 4, CH: 3 }, NL: { NL: 88, BE: 6, MA: 6 }, BE: { BE: 88, FR: 6, MA: 6 }
  };
  C.canteraDe = pais => Object.assign({}, CANTERAS[pais] || { [pais]: 100 });
  /** Porcentajes como lista de nacionalidades repetidas, que es lo que entiende el generador de planteles */
  C.natsDe = w => { const t = Object.values(w).reduce((a, b) => a + b, 0) || 1; return Object.entries(w).flatMap(([k, v]) => Array(Math.round(v / t * 400)).fill(k)); };
  /* Plantillas: `loc` es el porcentaje de jugadores formados en el país (sale de su cantera). El resto llega de las estéticas de la liga */
  LEAGUES.forEach(L => {
    const w = {}, mas = (o, k) => { const t = Object.values(o).reduce((a, b) => a + b, 0); Object.entries(o).forEach(([n, v]) => { w[n] = (w[n] || 0) + v / t * k; }); }, af = {};
    L.styles.forEach(s => { const N = (s.nats || C.NAME_STYLES[s.id].nats).filter(n => n !== L.pais); N.forEach(n => { af[n] = (af[n] || 0) + 1 / N.length; }); }); mas(C.canteraDe(L.pais), L.loc); mas(af, 100 - L.loc); L.styles = [{ nats: C.natsDe(w) }];
  });
  const parseClubs = L => L.clubs.split('\n').map(l => { const f = l.split('|'); return { name: f[0], nick: f[1], abbr: f[2], colors: f[3].split(',').map(k => COL[k] || '#888'), stadium: f[4], city: f[5], cap: +f[6], media: +f[7], env: ({ s: 'seco', t: 'templado', r: 'tropical', c: 'continental', p: 'polar' })[f[8]] || L.env }; });
  C.leagueClubs = L => L._p || (L._p = parseClubs(L));
  /** Todos los estadios de las plantillas (para elegir en partidos aunque no estén importadas) */
  C.templateStadiums = function () {
    const out = []; LEAGUES.forEach(L => C.leagueClubs(L).forEach(c => {
      out.push({ key: 'tpl:' + L.id + ':' + c.abbr, name: c.stadium, loc: c.city + ' · ' + L.name, cap: c.cap, quality: c.cap > 60000 ? 1 : c.cap > 40000 ? 2 : c.cap > 20000 ? 3 : c.cap > 8000 ? 4 : 5, mystique: C.clamp(Math.round(2 + c.cap / 15000 + (c.media - 60) / 12), 3, 9), env: c.env, tpl: true, club: c.name });
    })); return out;
  };

  /** Crea una categoría (con etiqueta) y sus clubes a partir de una plantilla */
  C.importLeague = function (id) {
    const L = LEAGUES.find(l => l.id === id); const R = C.R();
    let cat = C.db.cats.find(c => c.name === L.name);
    if (!cat) { cat = { id: C.uid(), name: L.name, icon: L.icon, iconImg: null, tags: [], tags2: [] }; C.db.cats.push(cat); }
    let tag = cat.tags.find(t => t.name === L.tag);
    if (!tag) { tag = { id: C.uid(), name: L.tag, icon: '🥇', iconImg: null }; cat.tags.push(tag); }
    const made = []; const byAbbr = {};
    C.leagueClubs(L).forEach(d => {
      if (C.db.clubs.some(c => c.catId === cat.id && c.name === d.name)) return;
      const players = C.genSquad(d.media, L.styles, R);
      const c = C.newClub({
        catId: cat.id, tagId: tag.id, name: d.name, nick: d.nick, abbr: d.abbr, colors: d.colors.slice(), players,
        members: Math.round(d.cap * (0.7 + R.r() * 0.9 + (d.media - 65) * 0.03) / 1000) * 1000,
        stadium: { name: d.stadium, loc: d.city, cap: d.cap, quality: d.cap > 60000 ? 1 : d.cap > 40000 ? 2 : d.cap > 20000 ? 3 : d.cap > 8000 ? 4 : 5, mystique: C.clamp(Math.round(2 + d.cap / 15000 + (d.media - 60) / 12), 3, 9), env: d.env },
        coach: C.genCoach(d.media, L.styles, R), formation: R.pick(['4-3-3', '4-4-2', '4-2-3-1']), attitude: R.pick(['posesion', 'contra', 'superp', 'zonal'])
      });
      const cap = players[R.int(1, 10)]; c.captain = cap.id; C.ensureLineup(c);
      c.crest = { t: 'emoji', v: C.defaultEmoji(c.name) };
      C.db.clubs.push(c); made.push(c); byAbbr[d.abbr] = c;
    });
    // rivalidades
    (L.rivals || '').split(',').forEach(s => {
      const p = s.split('-'); if (p.length < 3) return; const a = byAbbr[p[0]], b = byAbbr[p[1]], lv = +p[2]; if (!a || !b || !(lv > 0)) return;
      a.rivals.push({ id: b.id, lv }); b.rivals.push({ id: a.id, lv });
    });
    C.save(); return made.length;
  };

  /** Ícono de un trofeo: la imagen que cargó el usuario o, si no hay, su emoji */
  C.trophyIcon = (t, size) => t && t.img ? `<img class="tro" src="${C.esc(t.img)}" width="${size || 22}" height="${size || 22}" alt="">` : `<span class="tro" style="font-size:${Math.round((size || 22) * 0.85)}px">${C.esc((t && t.emoji) || '🏆')}</span>`;
  /* ---------- Escudos por defecto (emojis) ---------- */
  C.EMOJIS = S('🦁,🐯,🐻,🐺,🦅,🦉,🐍,🐉,🦈,🐬,🐘,🦏,🐎,🦄,🐂,🐗,🦊,🐆,🦍,🐊,🦂,🕷️,🦇,🐙,🦀,🐝,🦋,🐓,🦆,🦜,🐧,🐢,🦬,🐃,🐕,🐈,⚓,⚔️,🛡️,👑,⭐,🌟,🔥,⚡,🌙,☀️,🌊,🌋,🏔️,🚀,✈️,🚂,🚢,⚙️,🔨,🛠️,🎯,🧭,🔱,🍀,🌹,🌵,🌴,🍁,💎,🏰,🗡️,🪖,🧿,🎩,🥁,🎺,🪁,🧊,☄️,🪐');
  C.defaultEmoji = name => C.EMOJIS[C.hash(name) % C.EMOJIS.length];
  C.TROPHY_TEMPLATES = [
    { name: 'Liga', emoji: '🏆' }, { name: 'Copa Nacional', emoji: '🥇' }, { name: 'Supercopa', emoji: '🏅' }, { name: 'Copa Internacional', emoji: '🌍' }, { name: 'Torneo Apertura', emoji: '🥈' }, { name: 'Torneo Clausura', emoji: '🥉' }
  ];

  /* ---------- Árbitros ---------- */
  // sev: tendencia a sacar tarjetas (0.3–1.2), per: persuasibilidad, err: tasa de errores, stop: tiempo añadido, bias: favorece a un equipo
  C.REFS = [
    { id: 'r1', name: 'Martín Aguirre-Lemos', rate: 5, sev: 0.9, per: 0.03, err: 0.01, stop: 1, d: 'Impecable e imparcial. Impone respeto sin ser exagerado.' },
    { id: 'r2', name: 'Heinrich Vogel', rate: 5, sev: 1.05, per: 0.02, err: 0.01, stop: 1, d: 'Metódico y disciplinado. Aplica el reglamento al pie de la letra.' },
    { id: 'r3', name: 'Luca Benedetti', rate: 4, sev: 0.65, per: 0.1, err: 0.03, stop: 1, d: 'Deja jugar. Poco amigo de las tarjetas, partidos fluidos.' },
    { id: 'r4', name: 'Carlos "Cacho" Rivarola', rate: 3, sev: 0.9, per: 0.6, err: 0.06, stop: 1, d: 'Se deja influenciar por el ambiente y los reclamos de los jugadores.' },
    { id: 'r5', name: 'Thierry Delacroix', rate: 4, sev: 0.95, per: 0.08, err: 0.02, stop: 1.1, d: 'Moderno, firme en las áreas y fanático de revisar cada jugada.' },
    { id: 'r6', name: 'Joaquim Albuquerque', rate: 3, sev: 1.25, per: 0.1, err: 0.05, stop: 1, d: 'No le tiembla el pulso para expulsar. Mano dura.' },
    { id: 'r7', name: 'Sven Lindqvist', rate: 4, sev: 0.55, per: 0.2, err: 0.03, stop: 0.9, d: 'Calmo y dialogador: soluciona casi todo con charla.' },
    { id: 'r8', name: 'Kenji Watanabe', rate: 4, sev: 0.85, per: 0.05, err: 0.02, stop: 1.25, d: 'Preciso con los offsides y con el tiempo añadido.' },
    { id: 'r9', name: 'Rubén "El Tuerto" Salcedo', rate: 2, sev: 1.0, per: 0.35, err: 0.16, stop: 1, d: 'Errático: se le escapan faltas y a veces cobra cosas rarísimas.' },
    { id: 'r10', name: 'Pepe de la Mata', rate: 1, sev: 1.0, per: 0.5, err: 0.1, stop: 1, bias: 1, d: 'Se rumorea que tiene sus "preferencias". Siempre termina inclinando la cancha para un lado...' }
  ];

})(globalThis.CLS);
