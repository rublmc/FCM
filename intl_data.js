// ==========================================
// FC MANAGER 27 - DATEN: NATIONALMANNSCHAFTEN
// • NATIONS: Name, Kontinentalverband, Grundstärke (1–10, wie Spielerstärke), Trikotfarben
// • NAT_FLAGS: kleine Fahnen als SVG (funktionieren auf iPhone UND Windows – Emoji-Fahnen zeigt Windows nur als Buchstaben)
// • NAT_NAME_POOLS: Namen für Spieler aus Ligen, die nicht in der Datenbank sind
// • NAT_STAR_LIST: bekannte Spieler mit Staatsbürgerschaft (Länderpakete enthalten kein Nationalitäts-Feld)
//   Länderpakete können pro Spieler auch "nat": "FR" mitliefern – das hat immer Vorrang.
// ==========================================

// code: [Name, Verband, Grundstärke, Trikot, Hose]
const NATIONS = {
    // UEFA
    DE: ['Deutschland', 'UEFA', 8.4, '#ffffff', '#000000'], FR: ['Frankreich', 'UEFA', 8.8, '#1d3f8f', '#ffffff'],
    ES: ['Spanien', 'UEFA', 8.8, '#c8102e', '#002f6c'], EN: ['England', 'UEFA', 8.7, '#ffffff', '#1d2b5c'],
    IT: ['Italien', 'UEFA', 8.2, '#1c5fb8', '#ffffff'], PT: ['Portugal', 'UEFA', 8.5, '#a50021', '#006600'],
    NL: ['Niederlande', 'UEFA', 8.3, '#f36c21', '#000000'], BE: ['Belgien', 'UEFA', 8.0, '#c8102e', '#000000'],
    HR: ['Kroatien', 'UEFA', 7.9, '#e3001b', '#ffffff'], CH: ['Schweiz', 'UEFA', 7.7, '#d52b1e', '#ffffff'],
    AT: ['Österreich', 'UEFA', 7.6, '#e30613', '#ffffff'], DK: ['Dänemark', 'UEFA', 7.7, '#c8102e', '#ffffff'],
    TR: ['Türkei', 'UEFA', 7.5, '#e30a17', '#ffffff'], RS: ['Serbien', 'UEFA', 7.4, '#c6363c', '#0c4076'],
    PL: ['Polen', 'UEFA', 7.3, '#ffffff', '#dc143c'], UA: ['Ukraine', 'UEFA', 7.3, '#ffd700', '#0057b7'],
    SC: ['Schottland', 'UEFA', 7.0, '#1b2a5c', '#ffffff'], CZ: ['Tschechien', 'UEFA', 7.1, '#d7141a', '#ffffff'],
    NO: ['Norwegen', 'UEFA', 7.4, '#ba0c2f', '#ffffff'], SE: ['Schweden', 'UEFA', 7.2, '#fecc00', '#006aa7'],
    HU: ['Ungarn', 'UEFA', 7.1, '#ce2939', '#ffffff'], SK: ['Slowakei', 'UEFA', 6.9, '#0b4ea2', '#ffffff'],
    SI: ['Slowenien', 'UEFA', 6.8, '#ffffff', '#005da4'], RO: ['Rumänien', 'UEFA', 6.9, '#fcd116', '#002b7f'],
    GR: ['Griechenland', 'UEFA', 7.0, '#0d5eaf', '#ffffff'], WA: ['Wales', 'UEFA', 6.9, '#d30731', '#ffffff'],
    IE: ['Irland', 'UEFA', 6.8, '#169b62', '#ffffff'], NI: ['Nordirland', 'UEFA', 6.3, '#00843d', '#ffffff'],
    AL: ['Albanien', 'UEFA', 6.6, '#e41e20', '#000000'], GE: ['Georgien', 'UEFA', 6.9, '#ffffff', '#c8102e'],
    BA: ['Bosnien-Herzegowina', 'UEFA', 6.6, '#002395', '#fecb00'], IS: ['Island', 'UEFA', 6.4, '#02529c', '#ffffff'],
    ME: ['Montenegro', 'UEFA', 6.3, '#c40308', '#d3ae3b'], MK: ['Nordmazedonien', 'UEFA', 6.3, '#ce2028', '#f9d616'],
    FI: ['Finnland', 'UEFA', 6.4, '#ffffff', '#002f6c'], BG: ['Bulgarien', 'UEFA', 6.2, '#ffffff', '#00966e'],
    IL: ['Israel', 'UEFA', 6.4, '#ffffff', '#0038b8'], XK: ['Kosovo', 'UEFA', 6.3, '#244aa5', '#d0a650'],
    LU: ['Luxemburg', 'UEFA', 5.8, '#ed2939', '#00a1de'], CY: ['Zypern', 'UEFA', 5.7, '#003b7a', '#ffffff'],
    RU: ['Russland', 'UEFA', 6.9, '#ffffff', '#0039a6'],
    // CONMEBOL
    BR: ['Brasilien', 'CONMEBOL', 8.7, '#ffdf00', '#002776'], AR: ['Argentinien', 'CONMEBOL', 8.9, '#74acdf', '#ffffff'],
    UY: ['Uruguay', 'CONMEBOL', 7.9, '#5cbfeb', '#000000'], CO: ['Kolumbien', 'CONMEBOL', 7.8, '#fcd116', '#003893'],
    EC: ['Ecuador', 'CONMEBOL', 7.4, '#ffdd00', '#034ea2'], PY: ['Paraguay', 'CONMEBOL', 7.0, '#d52b1e', '#ffffff'],
    CL: ['Chile', 'CONMEBOL', 7.0, '#d52b1e', '#0039a6'], PE: ['Peru', 'CONMEBOL', 6.8, '#ffffff', '#d91023'],
    VE: ['Venezuela', 'CONMEBOL', 6.8, '#7b1e2b', '#ffffff'],
    // CONCACAF
    US: ['USA', 'CONCACAF', 7.4, '#ffffff', '#1d2b5c'], MX: ['Mexiko', 'CONCACAF', 7.4, '#006847', '#ffffff'],
    CA: ['Kanada', 'CONCACAF', 7.1, '#d52b1e', '#ffffff'], PA: ['Panama', 'CONCACAF', 6.6, '#d21034', '#005293'],
    CR: ['Costa Rica', 'CONCACAF', 6.6, '#ce1126', '#002b7f'], JM: ['Jamaika', 'CONCACAF', 6.4, '#fed100', '#009b3a'],
    // CAF
    MA: ['Marokko', 'CAF', 7.9, '#c1272d', '#006233'], SN: ['Senegal', 'CAF', 7.6, '#ffffff', '#00853f'],
    NG: ['Nigeria', 'CAF', 7.3, '#008751', '#ffffff'], CI: ['Elfenbeinküste', 'CAF', 7.3, '#f77f00', '#ffffff'],
    EG: ['Ägypten', 'CAF', 7.1, '#ce1126', '#ffffff'], GH: ['Ghana', 'CAF', 6.9, '#ffffff', '#000000'],
    CM: ['Kamerun', 'CAF', 7.0, '#007a5e', '#ce1126'], DZ: ['Algerien', 'CAF', 7.1, '#ffffff', '#006233'],
    TN: ['Tunesien', 'CAF', 6.8, '#e70013', '#ffffff'], ZA: ['Südafrika', 'CAF', 6.6, '#ffb612', '#007749'],
    ML: ['Mali', 'CAF', 7.0, '#14b53a', '#fcd116'], GN: ['Guinea', 'CAF', 6.7, '#ce1126', '#fcd116'],
    CD: ['DR Kongo', 'CAF', 6.9, '#007fff', '#ce1021'], BF: ['Burkina Faso', 'CAF', 6.7, '#009e49', '#ef2b2d'],
    CV: ['Kap Verde', 'CAF', 6.6, '#003893', '#ffffff'], GA: ['Gabun', 'CAF', 6.5, '#fcd116', '#009e60'],
    GM: ['Gambia', 'CAF', 6.3, '#ce1126', '#0c1c8c'],
    // AFC
    JP: ['Japan', 'AFC', 7.8, '#1c2f8f', '#ffffff'], KR: ['Südkorea', 'AFC', 7.4, '#cd2e3a', '#000000'],
    AU: ['Australien', 'AFC', 7.1, '#ffcd00', '#00843d'], IR: ['Iran', 'AFC', 7.2, '#ffffff', '#da0000'],
    SA: ['Saudi-Arabien', 'AFC', 6.8, '#ffffff', '#006c35'], QA: ['Katar', 'AFC', 6.6, '#8a1538', '#ffffff'],
    UZ: ['Usbekistan', 'AFC', 6.6, '#ffffff', '#0099b5'], JO: ['Jordanien', 'AFC', 6.5, '#ffffff', '#ce1126'],
    IQ: ['Irak', 'AFC', 6.5, '#ffffff', '#007a3d'],
    // OFC
    NZ: ['Neuseeland', 'OFC', 6.2, '#ffffff', '#000000']
};

// Nationen, die nicht an Turnieren teilnehmen (Sperre)
const NAT_BANNED = ['RU'];

// Turniere: Gastgeber (bekommen Heimvorteil; guaranteed = Startplatz sicher)
const NAT_TOURNAMENT_HOSTS = {
    'EM2028': { hosts: ['EN', 'SC', 'WA', 'IE', 'NI'], guaranteed: [] },
    'WM2030': { hosts: ['ES', 'PT', 'MA'], guaranteed: ['ES', 'PT', 'MA'] },
    'EM2032': { hosts: ['IT', 'TR'], guaranteed: ['IT', 'TR'] },
    'WM2034': { hosts: ['SA'], guaranteed: ['SA'] }
};

// WM-Startplätze außerhalb Europas (16 Plätze für Europa über die Qualifikation)
const WM_QUOTAS = { CONMEBOL: 6, CONCACAF: 6, CAF: 9, AFC: 8, OFC: 1 };   // + 2 Plätze über interkontinentale Play-offs = 32

// ---------- Fahnen (30 × 20) ----------
// h = waagrechte Streifen, v = senkrechte Streifen, n = skandinavisches Kreuz, x = Zusatzformen
// Formen: ['r',x,y,w,h,farbe] Rechteck • ['c',x,y,r,farbe] Kreis • ['p','punkte',farbe] Fläche • ['l',x1,y1,x2,y2,farbe,breite] Linie
const UK_CANTON = [['r', 0, 0, 15, 10, '#012169'], ['l', 0, 0, 15, 10, '#fff', 2], ['l', 0, 10, 15, 0, '#fff', 2], ['l', 0, 0, 15, 10, '#c8102e', 0.8], ['l', 0, 10, 15, 0, '#c8102e', 0.8], ['r', 6, 0, 3, 10, '#fff'], ['r', 0, 3.5, 15, 3, '#fff'], ['r', 6.8, 0, 1.4, 10, '#c8102e'], ['r', 0, 4.3, 15, 1.4, '#c8102e']];
const NAT_FLAGS = {
    DE: { h: ['#000000', '#dd0000', '#ffce00'] }, FR: { v: ['#002395', '#ffffff', '#ed2939'] },
    ES: { x: [['r', 0, 0, 30, 20, '#aa151b'], ['r', 0, 5, 30, 10, '#f1bf00']] },
    EN: { x: [['r', 0, 0, 30, 20, '#ffffff'], ['r', 12.5, 0, 5, 20, '#ce1124'], ['r', 0, 7.5, 30, 5, '#ce1124']] },
    IT: { v: ['#009246', '#ffffff', '#ce2b37'] },
    PT: { x: [['r', 0, 0, 12, 20, '#006600'], ['r', 12, 0, 18, 20, '#ff0000'], ['c', 12, 10, 4, '#ffcc00'], ['c', 12, 10, 2.4, '#ff0000']] },
    NL: { h: ['#ae1c28', '#ffffff', '#21468b'] }, BE: { v: ['#000000', '#fdda24', '#ef3340'] },
    HR: { h: ['#ff0000', '#ffffff', '#171796'], x: [['r', 12, 4.5, 6, 8, '#ffffff'], ['r', 12, 4.5, 2, 2, '#ff0000'], ['r', 16, 4.5, 2, 2, '#ff0000'], ['r', 14, 6.5, 2, 2, '#ff0000'], ['r', 12, 8.5, 2, 2, '#ff0000'], ['r', 16, 8.5, 2, 2, '#ff0000'], ['r', 14, 10.5, 2, 2, '#ff0000']] },
    CH: { x: [['r', 0, 0, 30, 20, '#da291c'], ['r', 13, 4, 4, 12, '#ffffff'], ['r', 9, 8, 12, 4, '#ffffff']] },
    AT: { h: ['#ed2939', '#ffffff', '#ed2939'] }, DK: { n: ['#c60c30', '#ffffff'] },
    TR: { x: [['r', 0, 0, 30, 20, '#e30a17'], ['c', 11.5, 10, 5, '#ffffff'], ['c', 12.8, 10, 4, '#e30a17'], ['p', '17,10 20.5,8.8 18.3,11.8 18.3,8.2 20.5,11.2', '#ffffff']] },
    RS: { h: ['#c6363c', '#0c4076', '#ffffff'], x: [['r', 7, 4, 5, 8, '#c6363c'], ['r', 8, 5, 3, 5, '#ffffff']] },
    PL: { h: ['#ffffff', '#dc143c'] }, UA: { h: ['#0057b7', '#ffd700'] },
    SC: { x: [['r', 0, 0, 30, 20, '#005eb8'], ['l', 0, 0, 30, 20, '#ffffff', 3.5], ['l', 0, 20, 30, 0, '#ffffff', 3.5]] },
    CZ: { h: ['#ffffff', '#d7141a'], x: [['p', '0,0 15,10 0,20', '#11457e']] },
    NO: { n: ['#ba0c2f', '#ffffff', '#00205b'] }, SE: { n: ['#006aa7', '#fecc00'] }, FI: { n: ['#ffffff', '#002f6c'] },
    IS: { n: ['#02529c', '#ffffff', '#dc1e35'] },
    HU: { h: ['#ce2939', '#ffffff', '#477050'] },
    SK: { h: ['#ffffff', '#0b4ea2', '#ee1c25'], x: [['r', 7, 4.5, 7, 9, '#ffffff'], ['r', 7.6, 5, 5.8, 8, '#ee1c25'], ['r', 10, 6, 1, 5, '#ffffff'], ['r', 8.8, 7, 3.4, 1, '#ffffff']] },
    SI: { h: ['#ffffff', '#005da4', '#ed1c24'], x: [['r', 6, 3, 6, 7, '#ed1c24'], ['r', 6.6, 3.5, 4.8, 6, '#005da4']] },
    RO: { v: ['#002b7f', '#fcd116', '#ce1126'] },
    GR: { h: ['#0d5eaf', '#ffffff', '#0d5eaf', '#ffffff', '#0d5eaf', '#ffffff', '#0d5eaf', '#ffffff', '#0d5eaf'], x: [['r', 0, 0, 11.1, 11.1, '#0d5eaf'], ['r', 4.4, 0, 2.2, 11.1, '#ffffff'], ['r', 0, 4.4, 11.1, 2.2, '#ffffff']] },
    WA: { h: ['#ffffff', '#00b140'], x: [['p', '8,13 11,7 15,6 19,7 22,6 21,9 18,10 20,14 16,12 12,14', '#d30731']] },
    IE: { v: ['#169b62', '#ffffff', '#ff883e'] },
    NI: { x: [['r', 0, 0, 30, 20, '#ffffff'], ['r', 12.5, 0, 5, 20, '#cf142b'], ['r', 0, 7.5, 30, 5, '#cf142b'], ['c', 15, 10, 2.6, '#ffffff'], ['c', 15, 10, 1.5, '#cf142b']] },
    AL: { x: [['r', 0, 0, 30, 20, '#e41e20'], ['p', '15,5 18,8 21,6 19,11 16,15 15,13 14,15 11,11 9,6 12,8', '#000000']] },
    GE: { x: [['r', 0, 0, 30, 20, '#ffffff'], ['r', 13, 0, 4, 20, '#ff0000'], ['r', 0, 8, 30, 4, '#ff0000'], ['r', 5.5, 2.5, 2, 3, '#ff0000'], ['r', 22.5, 2.5, 2, 3, '#ff0000'], ['r', 5.5, 14.5, 2, 3, '#ff0000'], ['r', 22.5, 14.5, 2, 3, '#ff0000']] },
    BA: { x: [['r', 0, 0, 30, 20, '#002395'], ['p', '8,0 22,0 22,14', '#fecb00'], ['c', 7, 2, 0.8, '#fff'], ['c', 9.5, 5, 0.8, '#fff'], ['c', 12, 8, 0.8, '#fff'], ['c', 14.5, 11, 0.8, '#fff'], ['c', 17, 14, 0.8, '#fff'], ['c', 19.5, 17, 0.8, '#fff']] },
    ME: { x: [['r', 0, 0, 30, 20, '#d3ae3b'], ['r', 1, 1, 28, 18, '#c40308'], ['c', 15, 10, 3.5, '#d3ae3b']] },
    MK: { x: [['r', 0, 0, 30, 20, '#ce2028'], ['l', 15, 10, 0, 0, '#f9d616', 2.5], ['l', 15, 10, 30, 0, '#f9d616', 2.5], ['l', 15, 10, 0, 20, '#f9d616', 2.5], ['l', 15, 10, 30, 20, '#f9d616', 2.5], ['r', 0, 8.5, 30, 3, '#f9d616'], ['r', 13.5, 0, 3, 20, '#f9d616'], ['c', 15, 10, 3.5, '#ce2028'], ['c', 15, 10, 2.8, '#f9d616']] },
    BG: { h: ['#ffffff', '#00966e', '#d62612'] },
    IL: { x: [['r', 0, 0, 30, 20, '#ffffff'], ['r', 0, 2, 30, 2.5, '#0038b8'], ['r', 0, 15.5, 30, 2.5, '#0038b8'], ['po', '15,6 18.5,12 11.5,12', '#0038b8'], ['po', '15,14 18.5,8 11.5,8', '#0038b8']] },
    XK: { x: [['r', 0, 0, 30, 20, '#244aa5'], ['p', '10,8 14,6 18,7 21,10 19,14 15,15 11,13', '#d0a650'], ['c', 9, 4, 0.8, '#fff'], ['c', 12, 3.3, 0.8, '#fff'], ['c', 15, 3, 0.8, '#fff'], ['c', 18, 3.3, 0.8, '#fff'], ['c', 21, 4, 0.8, '#fff']] },
    LU: { h: ['#ed2939', '#ffffff', '#00a1de'] },
    CY: { x: [['r', 0, 0, 30, 20, '#ffffff'], ['p', '8,9 12,6 18,6 22,8 20,11 15,11 11,12', '#d57800'], ['l', 11, 15, 19, 15, '#4e5b31', 1.2]] },
    RU: { h: ['#ffffff', '#0039a6', '#d52b1e'] },
    BR: { x: [['r', 0, 0, 30, 20, '#009c3b'], ['p', '15,2 28,10 15,18 2,10', '#ffdf00'], ['c', 15, 10, 4.6, '#002776'], ['l', 10.6, 9, 19.4, 11, '#ffffff', 0.9]] },
    AR: { h: ['#74acdf', '#ffffff', '#74acdf'], x: [['c', 15, 10, 2, '#f6b40e']] },
    UY: { h: ['#ffffff', '#0038a8', '#ffffff', '#0038a8', '#ffffff', '#0038a8', '#ffffff', '#0038a8', '#ffffff'], x: [['r', 0, 0, 11, 11, '#ffffff'], ['c', 5.5, 5.5, 3, '#fcd116']] },
    CO: { x: [['r', 0, 0, 30, 10, '#fcd116'], ['r', 0, 10, 30, 5, '#003893'], ['r', 0, 15, 30, 5, '#ce1126']] },
    EC: { x: [['r', 0, 0, 30, 10, '#ffdd00'], ['r', 0, 10, 30, 5, '#034ea2'], ['r', 0, 15, 30, 5, '#ed1c24'], ['c', 15, 10, 2.8, '#6b4c22']] },
    PY: { h: ['#d52b1e', '#ffffff', '#0038a8'], x: [['c', 15, 10, 1.8, '#ffffff'], ['c', 15, 10, 1.4, '#ffd700']] },
    CL: { x: [['r', 0, 0, 30, 10, '#ffffff'], ['r', 0, 10, 30, 10, '#d52b1e'], ['r', 0, 0, 10, 10, '#0039a6'], ['p', '5,2.3 5.9,4.6 8.3,4.6 6.4,6.1 7.1,8.4 5,7 2.9,8.4 3.6,6.1 1.7,4.6 4.1,4.6', '#ffffff']] },
    PE: { v: ['#d91023', '#ffffff', '#d91023'] },
    VE: { h: ['#ffcc00', '#00247d', '#cf142b'], x: [['c', 11, 9, 0.6, '#fff'], ['c', 13, 8, 0.6, '#fff'], ['c', 15, 7.7, 0.6, '#fff'], ['c', 17, 8, 0.6, '#fff'], ['c', 19, 9, 0.6, '#fff']] },
    US: { h: ['#b22234', '#ffffff', '#b22234', '#ffffff', '#b22234', '#ffffff', '#b22234', '#ffffff', '#b22234', '#ffffff', '#b22234', '#ffffff', '#b22234'], x: [['r', 0, 0, 12, 10.8, '#3c3b6e'], ['c', 2, 2, 0.5, '#fff'], ['c', 5, 2, 0.5, '#fff'], ['c', 8, 2, 0.5, '#fff'], ['c', 3.5, 4.5, 0.5, '#fff'], ['c', 6.5, 4.5, 0.5, '#fff'], ['c', 9.5, 4.5, 0.5, '#fff'], ['c', 2, 7, 0.5, '#fff'], ['c', 5, 7, 0.5, '#fff'], ['c', 8, 7, 0.5, '#fff'], ['c', 3.5, 9.3, 0.5, '#fff'], ['c', 6.5, 9.3, 0.5, '#fff']] },
    MX: { v: ['#006847', '#ffffff', '#ce1126'], x: [['c', 15, 10, 2.3, '#8c5a2b'], ['c', 15, 10, 1.2, '#006847']] },
    CA: { x: [['r', 0, 0, 30, 20, '#ffffff'], ['r', 0, 0, 7.5, 20, '#d52b1e'], ['r', 22.5, 0, 7.5, 20, '#d52b1e'], ['p', '15,4 16,6.5 18.5,5.5 17.5,9 19.5,9.5 15.5,13 15.5,16 14.5,16 14.5,13 10.5,9.5 12.5,9 11.5,5.5 14,6.5', '#d52b1e']] },
    PA: { x: [['r', 0, 0, 30, 20, '#ffffff'], ['r', 15, 0, 15, 10, '#d21034'], ['r', 0, 10, 15, 10, '#005293'], ['c', 7.5, 5, 2, '#005293'], ['c', 22.5, 15, 2, '#d21034']] },
    CR: { x: [['r', 0, 0, 30, 20, '#002b7f'], ['r', 0, 3.3, 30, 13.4, '#ffffff'], ['r', 0, 6.7, 30, 6.6, '#ce1126']] },
    JM: { x: [['r', 0, 0, 30, 20, '#009b3a'], ['p', '0,0 13,10 0,20', '#000000'], ['p', '30,0 17,10 30,20', '#000000'], ['l', 0, 0, 30, 20, '#fed100', 3], ['l', 0, 20, 30, 0, '#fed100', 3]] },
    MA: { x: [['r', 0, 0, 30, 20, '#c1272d'], ['po', '15,5 16.8,10.6 12.1,7.2 17.9,7.2 13.2,10.6', '#006233']] },
    SN: { v: ['#00853f', '#fdef42', '#e31b23'], x: [['p', '15,7.5 15.8,9.4 17.8,9.4 16.2,10.6 16.8,12.5 15,11.3 13.2,12.5 13.8,10.6 12.2,9.4 14.2,9.4', '#00853f']] },
    NG: { v: ['#008751', '#ffffff', '#008751'] }, CI: { v: ['#f77f00', '#ffffff', '#009e60'] },
    EG: { h: ['#ce1126', '#ffffff', '#000000'], x: [['c', 15, 10, 1.8, '#c09300']] },
    GH: { h: ['#ce1126', '#fcd116', '#006b3f'], x: [['p', '15,7.5 15.8,9.4 17.8,9.4 16.2,10.6 16.8,12.5 15,11.3 13.2,12.5 13.8,10.6 12.2,9.4 14.2,9.4', '#000000']] },
    CM: { v: ['#007a5e', '#ce1126', '#fcd116'], x: [['p', '15,7.5 15.8,9.4 17.8,9.4 16.2,10.6 16.8,12.5 15,11.3 13.2,12.5 13.8,10.6 12.2,9.4 14.2,9.4', '#fcd116']] },
    DZ: { x: [['r', 0, 0, 15, 20, '#006233'], ['r', 15, 0, 15, 20, '#ffffff'], ['c', 15, 10, 5, '#d21034'], ['c', 16.3, 10, 4, '#ffffff'], ['r', 11.3, 6, 3.7, 8, '#006233'], ['c', 15, 10, 5, 'none']] },
    TN: { x: [['r', 0, 0, 30, 20, '#e70013'], ['c', 15, 10, 5.5, '#ffffff'], ['c', 15, 10, 3.8, '#e70013'], ['c', 16.2, 10, 3.2, '#ffffff']] },
    ZA: { x: [['r', 0, 0, 30, 10, '#e03c31'], ['r', 0, 10, 30, 10, '#001489'], ['r', 0, 7.5, 30, 5, '#ffffff'], ['r', 0, 8.5, 30, 3, '#007749'], ['p', '0,0 13,10 0,20', '#ffb612'], ['p', '0,1.5 11,10 0,18.5', '#007749'], ['p', '0,4 8,10 0,16', '#000000']] },
    ML: { v: ['#14b53a', '#fcd116', '#ce1126'] }, GN: { v: ['#ce1126', '#fcd116', '#009460'] },
    CD: { x: [['r', 0, 0, 30, 20, '#007fff'], ['l', 0, 20, 30, 0, '#f7d618', 6], ['l', 0, 20, 30, 0, '#ce1021', 4], ['p', '4,1.5 4.8,3.6 7,3.6 5.2,4.9 5.9,7 4,5.7 2.1,7 2.8,4.9 1,3.6 3.2,3.6', '#f7d618']] },
    BF: { h: ['#ef2b2d', '#009e49'], x: [['p', '15,7.5 15.8,9.4 17.8,9.4 16.2,10.6 16.8,12.5 15,11.3 13.2,12.5 13.8,10.6 12.2,9.4 14.2,9.4', '#fcd116']] },
    CV: { x: [['r', 0, 0, 30, 20, '#003893'], ['r', 0, 10, 30, 1.3, '#ffffff'], ['r', 0, 11.3, 30, 1.3, '#cf2027'], ['r', 0, 12.6, 30, 1.3, '#ffffff'], ['c', 11, 11.6, 4, 'none']] },
    GA: { h: ['#009e60', '#fcd116', '#3a75c4'] },
    GM: { x: [['r', 0, 0, 30, 6.5, '#ce1126'], ['r', 0, 6.5, 30, 7, '#ffffff'], ['r', 0, 7.5, 30, 5, '#0c1c8c'], ['r', 0, 13.5, 30, 6.5, '#3a7728']] },
    JP: { x: [['r', 0, 0, 30, 20, '#ffffff'], ['c', 15, 10, 6, '#bc002d']] },
    KR: { x: [['r', 0, 0, 30, 20, '#ffffff'], ['c', 15, 10, 5, '#0047a0'], ['p', '10,10 20,10 19.3,7.5 17.5,5.7 15,5 12.5,5.7 10.7,7.5', '#cd2e3a'], ['c', 12.5, 10, 2.5, '#cd2e3a'], ['c', 17.5, 10, 2.5, '#0047a0'], ['l', 4, 3, 7, 6, '#000', 1.2], ['l', 23, 6, 26, 3, '#000', 1.2], ['l', 4, 17, 7, 14, '#000', 1.2], ['l', 23, 14, 26, 17, '#000', 1.2]] },
    AU: { x: [['r', 0, 0, 30, 20, '#012169'], ...UK_CANTON, ['c', 7.5, 15, 2, '#ffffff'], ['c', 22.5, 4, 1, '#ffffff'], ['c', 20, 9, 1, '#ffffff'], ['c', 25.5, 8, 1, '#ffffff'], ['c', 22.5, 16, 1, '#ffffff']] },
    NZ: { x: [['r', 0, 0, 30, 20, '#012169'], ...UK_CANTON, ['c', 22.5, 4, 1.1, '#cc142b'], ['c', 20, 9, 1.1, '#cc142b'], ['c', 25.5, 8, 1.1, '#cc142b'], ['c', 22.5, 16, 1.1, '#cc142b']] },
    IR: { h: ['#239f40', '#ffffff', '#da0000'], x: [['c', 15, 10, 1.8, '#da0000']] },
    SA: { x: [['r', 0, 0, 30, 20, '#006c35'], ['r', 7, 6, 16, 1.6, '#ffffff'], ['r', 9, 8.5, 12, 1.2, '#ffffff'], ['r', 7, 13, 16, 1, '#ffffff']] },
    QA: { x: [['r', 0, 0, 30, 20, '#8a1538'], ['p', '0,0 9,0 11,1.1 9,2.2 11,3.3 9,4.4 11,5.5 9,6.6 11,7.7 9,8.8 11,10 9,11.1 11,12.2 9,13.3 11,14.4 9,15.5 11,16.6 9,17.7 11,18.8 9,20 0,20', '#ffffff']] },
    UZ: { h: ['#0099b5', '#ffffff', '#1eb53a'], x: [['r', 0, 6.4, 30, 0.6, '#ce1126'], ['r', 0, 13, 30, 0.6, '#ce1126'], ['c', 4.5, 3.3, 2, '#ffffff'], ['c', 5.3, 3.3, 1.7, '#0099b5']] },
    JO: { h: ['#000000', '#ffffff', '#007a3d'], x: [['p', '0,0 14,10 0,20', '#ce1126'], ['c', 4.5, 10, 1, '#ffffff']] },
    IQ: { h: ['#ce1126', '#ffffff', '#000000'], x: [['r', 10, 9, 10, 2, '#007a3d']] }
};

// ---------- Namen für Spieler außerhalb der Datenbank ----------
const NAT_NAME_POOLS = {
    BR: [['Lucas', 'Gabriel', 'Matheus', 'Pedro', 'João', 'Rafael', 'Thiago', 'Felipe', 'Bruno', 'Vitor'], ['Silva', 'Santos', 'Oliveira', 'Souza', 'Pereira', 'Costa', 'Rodrigues', 'Almeida', 'Nascimento', 'Ferreira']],
    LAT: [['Juan', 'Santiago', 'Matías', 'Nicolás', 'Sebastián', 'Diego', 'Facundo', 'Luis', 'Carlos', 'Andrés'], ['González', 'Rodríguez', 'Gómez', 'Fernández', 'López', 'Martínez', 'Pérez', 'Sánchez', 'Romero', 'Díaz']],
    YU: [['Luka', 'Marko', 'Ivan', 'Nikola', 'Stefan', 'Filip', 'Josip', 'Mateo', 'Amar', 'Dario'], ['Horvat', 'Kovačević', 'Petrović', 'Jovanović', 'Babić', 'Marić', 'Nikolić', 'Hodžić', 'Popović', 'Perić']],
    PL: [['Jakub', 'Kacper', 'Szymon', 'Mateusz', 'Bartosz', 'Kamil', 'Piotr', 'Michał', 'Krzysztof', 'Paweł'], ['Nowak', 'Kowalski', 'Wiśniewski', 'Wójcik', 'Kamiński', 'Lewandowski', 'Zieliński', 'Szymański', 'Woźniak', 'Dąbrowski']],
    HU: [['Bence', 'Máté', 'Dániel', 'Ádám', 'Levente', 'Dominik', 'Balázs', 'Zsolt', 'Tamás', 'Gergő'], ['Nagy', 'Kovács', 'Tóth', 'Szabó', 'Horváth', 'Varga', 'Kiss', 'Molnár', 'Németh', 'Farkas']],
    RO: [['Andrei', 'Alexandru', 'Ionuț', 'Mihai', 'Răzvan', 'Florin', 'Darius', 'Denis', 'Cristian', 'Vlad'], ['Popescu', 'Ionescu', 'Popa', 'Stan', 'Dumitrescu', 'Constantin', 'Marin', 'Munteanu', 'Rusu', 'Moldovan']],
    NORD: [['Oliver', 'William', 'Lucas', 'Emil', 'Oscar', 'Viktor', 'Gustav', 'Mikkel', 'Elias', 'Anton'], ['Jensen', 'Nielsen', 'Hansen', 'Andersson', 'Johansson', 'Larsson', 'Pedersen', 'Karlsson', 'Lindqvist', 'Christensen']],
    IS: [['Jón', 'Sigurður', 'Gunnar', 'Ólafur', 'Einar', 'Kristján', 'Arnar', 'Birkir', 'Hörður', 'Aron'], ['Jónsson', 'Sigurðsson', 'Guðmundsson', 'Gunnarsson', 'Ólafsson', 'Magnússon', 'Einarsson', 'Kristjánsson', 'Stefánsson', 'Pálsson']],
    FI: [['Juho', 'Eetu', 'Aleksi', 'Onni', 'Lauri', 'Niko', 'Joonas', 'Teemu', 'Valtteri', 'Santeri'], ['Korhonen', 'Virtanen', 'Mäkinen', 'Nieminen', 'Hämäläinen', 'Laine', 'Heikkinen', 'Koskinen', 'Järvinen', 'Lehtonen']],
    BG: [['Georgi', 'Ivan', 'Dimitar', 'Nikolay', 'Petar', 'Kiril', 'Martin', 'Todor', 'Stanislav', 'Viktor'], ['Ivanov', 'Georgiev', 'Dimitrov', 'Petrov', 'Nikolov', 'Hristov', 'Stoyanov', 'Todorov', 'Kolev', 'Iliev']],
    AL: [['Arbër', 'Ermir', 'Klodian', 'Besart', 'Endrit', 'Florent', 'Granit', 'Valon', 'Dardan', 'Blerim'], ['Hoxha', 'Berisha', 'Krasniqi', 'Shala', 'Gashi', 'Kelmendi', 'Morina', 'Bytyqi', 'Rama', 'Leka']],
    GE: [['Giorgi', 'Luka', 'Levan', 'Nika', 'Davit', 'Saba', 'Irakli', 'Otar', 'Zurab', 'Lasha'], ['Beridze', 'Kapanadze', 'Gelashvili', 'Maisuradze', 'Lomidze', 'Tsiklauri', 'Kvaratskhelia', 'Chikhladze', 'Mikadze', 'Abuladze']],
    IL: [['Omer', 'Itay', 'Yonatan', 'Noam', 'Ariel', 'Daniel', 'Eden', 'Idan', 'Liel', 'Roy'], ['Cohen', 'Levi', 'Mizrahi', 'Peretz', 'Biton', 'Dahan', 'Avraham', 'Friedman', 'Azulay', 'Malka']],
    ANG: [['Jack', 'James', 'Harry', 'Liam', 'Connor', 'Ryan', 'Callum', 'Dylan', 'Ethan', 'Tyler'], ['Smith', 'Brown', 'Wilson', 'Taylor', 'Walker', 'Murphy', 'Kelly', 'Evans', 'Thomas', 'Robinson']],
    CELT: [['Liam', 'Sean', 'Conor', 'Callum', 'Ryan', 'Kieran', 'Darragh', 'Rhys', 'Owen', 'Aaron'], ['McCarthy', 'O\'Brien', 'Murphy', 'McGregor', 'Campbell', 'Jones', 'Davies', 'McLean', 'Doyle', 'O\'Neill']],
    ARAB: [['Mohamed', 'Ahmed', 'Youssef', 'Omar', 'Ali', 'Hamza', 'Karim', 'Mahmoud', 'Abdullah', 'Bilal'], ['Hassan', 'Ibrahim', 'Mansour', 'Khalil', 'Haddad', 'Saleh', 'Nasser', 'Amrani', 'Benali', 'Al-Qahtani']],
    FRAF: [['Moussa', 'Ibrahima', 'Mamadou', 'Cheikh', 'Seydou', 'Abdoulaye', 'Ousmane', 'Yves', 'Serge', 'Christian'], ['Diallo', 'Traoré', 'Koné', 'Diop', 'Ndiaye', 'Sow', 'Camara', 'Touré', 'Kouassi', 'Mbappé']],
    ANAF: [['Samuel', 'Emmanuel', 'Kelechi', 'Kwame', 'Kofi', 'Chinedu', 'Thabo', 'Sipho', 'Victor', 'Daniel'], ['Okafor', 'Mensah', 'Adeyemi', 'Owusu', 'Boateng', 'Nwankwo', 'Asante', 'Dlamini', 'Ndlovu', 'Eze']],
    JP: [['Takumi', 'Yuto', 'Kaito', 'Ren', 'Sota', 'Haruto', 'Daiki', 'Ryo', 'Kenta', 'Shota'], ['Sato', 'Suzuki', 'Takahashi', 'Tanaka', 'Watanabe', 'Ito', 'Yamamoto', 'Nakamura', 'Kobayashi', 'Kato']],
    KR: [['Min-jun', 'Seo-jun', 'Ji-ho', 'Hyun-woo', 'Do-yun', 'Jae-sung', 'Sung-min', 'Woo-jin', 'Tae-hwan', 'Jun-young'], ['Kim', 'Lee', 'Park', 'Choi', 'Jung', 'Kang', 'Cho', 'Yoon', 'Jang', 'Lim']],
    IR: [['Ali', 'Mehdi', 'Reza', 'Amir', 'Hossein', 'Saeid', 'Milad', 'Omid', 'Majid', 'Sardar'], ['Rezaei', 'Hosseini', 'Karimi', 'Mohammadi', 'Ahmadi', 'Jafari', 'Ghasemi', 'Rahimi', 'Moradi', 'Taheri']],
    UZ: [['Jasur', 'Otabek', 'Eldor', 'Sherzod', 'Abbos', 'Rustam', 'Jaloliddin', 'Azizbek', 'Umar', 'Farrukh'], ['Karimov', 'Rakhimov', 'Yusupov', 'Tursunov', 'Alimov', 'Nazarov', 'Saidov', 'Ergashev', 'Khamraev', 'Akhmedov']],
    CZSK: [['Jakub', 'Tomáš', 'Lukáš', 'Martin', 'Adam', 'David', 'Matěj', 'Ondřej', 'Patrik', 'Michal'], ['Novák', 'Svoboda', 'Dvořák', 'Černý', 'Procházka', 'Kučera', 'Veselý', 'Horák', 'Němec', 'Král']]
};
// Welche Namensliste je Nation (eigene Länderlisten aus data.js haben Vorrang)
const NAT_NAME_POOL_OF = {
    BR: 'BR', AR: 'LAT', UY: 'LAT', CO: 'LAT', EC: 'LAT', PY: 'LAT', CL: 'LAT', PE: 'LAT', VE: 'LAT', MX: 'LAT', CR: 'LAT', PA: 'LAT',
    HR: 'YU', RS: 'YU', BA: 'YU', ME: 'YU', MK: 'YU', SI: 'YU', PL: 'PL', HU: 'HU', RO: 'RO', DK: 'NORD', SE: 'NORD', IS: 'IS', FI: 'FI', BG: 'BG',
    AL: 'AL', XK: 'AL', GE: 'GE', IL: 'IL', US: 'ANG', CA: 'ANG', AU: 'ANG', NZ: 'ANG', JM: 'ANAF', IE: 'CELT', SC: 'CELT', WA: 'CELT', NI: 'CELT',
    MA: 'ARAB', DZ: 'ARAB', TN: 'ARAB', EG: 'ARAB', SA: 'ARAB', QA: 'ARAB', JO: 'ARAB', IQ: 'ARAB',
    SN: 'FRAF', CI: 'FRAF', CM: 'FRAF', ML: 'FRAF', GN: 'FRAF', CD: 'FRAF', BF: 'FRAF', GA: 'FRAF', CV: 'BR', GM: 'ANAF',
    NG: 'ANAF', GH: 'ANAF', ZA: 'ANAF', JP: 'JP', KR: 'KR', IR: 'IR', UZ: 'UZ', LU: 'FR', CY: 'GR'
};

// ---------- Bekannte Spieler (Staatsbürgerschaft) ----------


// ==========================================
// v1.29: SUPERSTARS – reale Stärke (Skala 1–10), Nationalität, Position, Alter (Saison 2026/27), Verein
// • Steht der Spieler in einem geladenen Länderpaket, wird seine Stärke einmalig mindestens auf diesen Wert
//   angehoben und seine Nationalität korrigiert (Haaland spielt für Norwegen – egal, wo er unter Vertrag ist).
// • Ist sein Verein nicht geladen, steht er trotzdem im Kader seiner Nationalmannschaft (als „Auslandsprofi“).
// Format: 'Name|Alias;…' : [Nation, Position, Stärke, Alter, Verein]
// ==========================================

