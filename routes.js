export const routes = {
  interview:['Pressekonferenz','mail'], 'career-block':['Trainervertrag','shield'],
  manager:['Karriere & Bildung','shield',{"category": "Persönliche Karriere", "tabs": ["Trainerlehrgänge", "Sprachkurse", "Karriereerfolge"]}], wealth:['Privatvermögen','coins',{"category": "Privatvermögen", "tabs": ["Immobilien", "Fahrzeuge", "Luxusgegenstände", "Kontoauszüge", "Verein unterstützen", "Festgeld", "Aktienmarkt", "Mein Depot", "Persönliche Sponsoren", "Spenden"]}], home:['Managerzentrale','home',{"category": "Verein", "label": "Zentrale"}], squad:['Kaderübersicht','team',{"category": "Mannschaft", "label": "Kader", "tabs": ["Verträge", "Status"]}], tactics:['Taktik & Aufstellung','pitch',{"category": "Mannschaft", "label": "Taktik", "tabs": ["Taktik", "Standards", "Kapitän"]}],
  training:['Training','training',{"category": "Mannschaft", "label": "Training", "tabs": ["Trainingsplan", "Spielerwerte", "Einheiten"]}], market:['Transfermarkt','arrows',{"category": "Transfers und Verträge", "label": "Transfers", "tabs": ["Beobachtung", "Verhandlungen", "Verträge", "Leihen", "Personal"]}], prep:['Spielvorbereitung','calendar',{"category": "Spielbetrieb", "label": "Spieltag"}],
  live:['Live-Spiel','play'], report:['Spielauswertung','chart'], league:['Wettbewerbe & Tabellen','cup',{"category": "Spielbetrieb", "label": "Wettbewerbe", "tabs": ["Tabelle", "Spielplan", "Ergebnisse", "Nationalteams"]}], statistics:['Statistikzentrum','chart',{"category": "Spielbetrieb", "label": "Statistik", "tabs": ["Saisonarchiv", "Vereinsrekorde", "Spielervergleich", "Trainerarchiv", "International", "Taktikbilanz"]}],
  office:['Büro & Nachrichten','mail',{"category": "Verein", "label": "Büro", "tabs": ["Aufgaben", "Termine", "Berichte", "Presse", "Chronik"]}], finance:['Finanzen','coins',{"category": "Verein", "label": "Finanzen", "tabs": ["Einnahmen", "Ausgaben", "Gehälter", "Transfers"]}], sponsor:['Sponsoren','hand',{"category": "Transfers und Verträge", "label": "Sponsoren", "tabs": ["Angebote", "Verhandlungen"]}],
  stadium:['Stadion & Infrastruktur','stadium',{"category": "Verein", "label": "Stadion", "tabs": ["Ausbau", "Einnahmen", "Wartung"]}], academy:['Jugend & Scouting','search',{"category": "Mannschaft", "label": "Jugend", "tabs": ["Jugend", "Scouting", "Talente"]}], calendar:['Kalender','calendar',{"category": "Spielbetrieb", "label": "Kalender", "tabs": ["Monat", "Woche", "Termine"]}],
  settings:['Einstellungen','gear',{"category": "Verein", "label": "Einstellungen"}], start:['Startbildschirm','power']
};
export const direct = [['home','Zentrale'],['squad','Kader'],['tactics','Taktik'],['prep','Spieltag'],['market','Transfers'],['club','Verein']];
export const groups = [
  ['Mannschaft',['home','squad','tactics','training','academy']],
  ['Spielbetrieb',['prep','live','report','league','statistics','calendar']],
  ['Verein',['market','office','finance','manager','wealth','sponsor','stadium','settings','start']]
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
  manager:['Trainerprofil','Trainerlehrgänge','Sprachkurse','Karriereerfolge'],
  wealth:['Übersicht','Immobilien','Fahrzeuge','Luxusgegenstände','Kontoauszüge','Verein unterstützen','Festgeld','Aktienmarkt','Mein Depot','Persönliche Sponsoren','Spenden'],
  finance:['Übersicht','Einnahmen','Ausgaben','Gehälter','Transfers'],
  sponsor:['Verträge','Angebote','Verhandlungen'],
  stadium:['Übersicht','Ausbau','Einnahmen','Wartung'],
  academy:['Übersicht','Jugend','Scouting','Talente'],
  calendar:['Monat','Woche','Termine']
};

// Explicit opt-in. Registered modules never change the user's six selected slots.
export function quickRegistry(source=routes){
 const result={};
 for(const [id,[name,icon,quick]] of Object.entries(source)){
  if(!quick||quick.available?.()===false)continue;
  const add=(target,label)=>result[target]={label,icon,category:quick.category,target};
  add(id,id==='manager'?'Trainerprofil':quick.label||name);
  for(const tab of tabs[id]||[]){
   if(!quick.tabs?.includes(tab))continue;
   add(id+'/'+tab,tab==='Chronik'?'Karrierehistorie':tab==='Trainerlehrgänge'?'Weiterbildung':tab==='Termine'&&id==='calendar'?'Kalenderliste':tab);
  }
 }
 return result;
}
