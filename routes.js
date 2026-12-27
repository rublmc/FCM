export const routes = {
  interview:['Pressekonferenz','mail'], 'career-block':['Trainervertrag','shield'],
  home:['Managerzentrale','home'], squad:['Kaderübersicht','team'], tactics:['Taktik & Aufstellung','pitch'],
  training:['Training','training'], market:['Transfermarkt','arrows'], prep:['Spielvorbereitung','calendar'],
  live:['Live-Spiel','play'], report:['Spielauswertung','chart'], league:['Wettbewerbe & Tabellen','cup'], statistics:['Statistikzentrum','chart'],
  office:['Büro & Nachrichten','mail'], finance:['Finanzen','coins'], sponsor:['Sponsoren','hand'],
  stadium:['Stadion & Infrastruktur','stadium'], academy:['Jugend & Scouting','search'], calendar:['Kalender','calendar'],
  settings:['Einstellungen','gear'], start:['Startbildschirm','power']
};
export const direct = [['home','Zentrale'],['squad','Kader'],['tactics','Taktik'],['prep','Spieltag'],['market','Transfers'],['club','Verein']];
export const groups = [
  ['Mannschaft',['home','squad','tactics','training','academy']],
  ['Spielbetrieb',['prep','live','report','league','statistics','calendar']],
  ['Verein',['market','office','finance','sponsor','stadium','settings','start']]
];
export const tabs = {
  squad:['Kader','Verträge','Status'],
  tactics:['Aufstellung','Taktik','Standards','Kapitän'],
  training:['Übersicht','Trainingsplan','Spielerwerte','Einheiten'],
  market:['Spielersuche','Beobachtung','Verhandlungen','Verträge','Leihen','Personal'],
  live:['Live-Ticker','Aufstellungen','Statistik','Spielverlauf'],
  report:['Spielanalyse','Spielverlauf','Spielerbewertungen'],
  league:['Wettbewerbe','Tabelle','Spielplan','Ergebnisse','Nationalteams'],
  statistics:['Ewige Tabellen','Saisonarchiv','Vereinsrekorde','Spielervergleich','Trainerarchiv','International','Taktikbilanz'],
  office:['Nachrichten','Aufgaben','Termine','Berichte','Presse','Chronik'],
  finance:['Übersicht','Einnahmen','Ausgaben','Gehälter','Transfers'],
  sponsor:['Verträge','Angebote','Verhandlungen'],
  stadium:['Übersicht','Ausbau','Einnahmen','Wartung'],
  academy:['Übersicht','Jugend','Scouting','Talente'],
  calendar:['Übersicht','Monat','Woche','Termine']
};
