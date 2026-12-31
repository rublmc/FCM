import {core,statisticsOps} from './kernel.js';
import {clubLabel,escape as e,exactEuro,moneyCell,grid,link,panel,select,table} from './ui.js';

const filters = {country:'',league:'',from:'',to:'',season:'',club:'',query:'',players:['','',''],intlCountry:'',nation:''};
const tableOf = (heads, rows, options) => rows.length ? table(heads, rows.map(row => heads.map((_,i) => row[i]?.club?clubLabel(row[i].club,row[i].crest):row[i]?.amount!=null?moneyCell(row[i].amount):e(row[i] ?? '–'))), -1, options||{layout:heads.length>=5?'records':'flow'}) :
  '<p>Für diese Auswahl sind keine Daten gespeichert.</p>';
const section = (title, heads, rows) => panel(title, tableOf(heads, rows), {symbol:'chart'});
const choice = (label,key,items,value) => select(label,key,items,value).replace('data-setting=', 'data-statistics=');
const selection = fields => panel('Auswahl', fields.join(''), {symbol:'search'});
const moneyRows = (rows, indexes) => rows.map(row => indexes.reduce((cells,index) => {
  cells[index] = Number.isFinite(cells[index])?{amount:cells[index]}:'–';
  return cells;
}, [...row]));
const leagueHead = ['#','Verein','Sp.','S','U','N','Tore','Pkt.'];
const anyCountry = [['','Alle Länder']];

function league(allTime) {
  const data = statisticsOps.leagues({...filters, allTime});
  const dates = data.seasons.map(season => [season,season]);
  const range = allTime
    ? [choice('Von','from',[['','Erste erfasste Saison'],...dates],filters.from),
        choice('Bis','to',[['','Letzte erfasste Saison'],...dates],filters.to)]
    : [choice('Saison','season',dates,data.season)];
  const controls = selection([choice('Land','country',[...anyCountry,...data.countries],filters.country),
    choice('Liga','league',data.leagues,data.selected), ...range]);
  const standings = tableOf(leagueHead,data.rows,{layout:'archive-standings'});
  if (allTime) return controls + panel('Ewige Tabelle',standings,{symbol:'chart'});
  return controls + panel('Saisonarchiv',
    (data.champion ? '<p>Meister: '+e(data.champion)+'</p>' : '')+standings,{symbol:'cup'}) +
    grid(section('Auf- und Abstieg',['Verein','Neue Liga','Wechsel'],data.moves),
      section('Pokalsieger',['Wettbewerb','Verein'],data.trophies),
      panel('Torschützen',(data.partial ? '<p>Spielerdaten ab Beginn der Erfassung innerhalb dieser Saison.</p>' : '') +
        tableOf(['Spieler','Verein','Tore','Einsätze'],data.scorers),{symbol:'chart'}),
      section('Meiste Einsätze',['Spieler','Verein','Einsätze'],data.appearances));
}

function clubs() {
  const {countries} = statisticsOps.leagues(filters);
  const data = statisticsOps.clubs(filters);
  return selection([choice('Land','country',[...anyCountry,...countries],filters.country),
    choice('Verein','club',data.clubs,data.selected)]) +
    grid(panel('Ligabestleistungen',tableOf(['Rekord','Wert'],data.records)+
      tableOf(['Transfer','Spieler','Ablöse'],moneyRows(data.recordsTransfers,[2]))+
      (data.current ? link('Büro öffnen','office') : ''),{symbol:'chart'}),
      section('Vereinsentwicklung',['Saison','Liga','Pl.','Pkt.','Ruf','Kontostand','Veränderung'],moneyRows(data.development,[5,6])),
      section('Meisterschaften und Pokalsiege',['Saison','Wettbewerb'],data.titles),
      section('Teuerste Transfers',['Saison','Spieler','Von','Zu','Ablöse'],moneyRows(data.transfers,[4])));
}

function comparison() {
  const data = statisticsOps.players(filters);
  const controls = '<form data-statistics-search><label class="field">Spielersuche<input type="search" name="query" maxlength="70" value="'+
    e(filters.query)+'"></label><button type="submit">Suchen</button></form>';
  const options = [['','Spieler auswählen'],...data.options];
  return selection([controls,...filters.players.map((id,i)=>choice('Spieler '+(i+1),'player'+i,options,id))]) +
    grid(...data.cards.map(player => panel(e(player.name),'<p>'+e(player.pos)+' · '+e(player.age)+' Jahre</p>'+
      (player.rating == null ?
        (player.estimate ? '<p>Potenzial geschätzt: '+e(player.estimate.lo)+'–'+e(player.estimate.hi)+'</p>' : '')+
        '<p>Detailwerte erfordern genaueres Scouting.</p>' :
        tableOf(['Wert','Stand'],[['Stärke',player.rating],['Potenzial',player.potential],['Gehalt pro Jahr',exactEuro(player.wage)],
          ['Marktwert',exactEuro(player.value)],['Einsätze',player.apps],['Tore',player.goals],['Zu null',player.clean]])+
        tableOf(['Saison','Stärke'],player.history.map(([season,value])=>[season,(value/100).toFixed(2).replace('.',',')]))),
      {symbol:'team'})));
}

function career() {
  const data=statisticsOps.career();
  return section('Vereinsstationen',['Verein','Von','Bis','Sp.','S','U','N','Tore','Pkt./Sp.'],data.clubs)+
    section('Nationaltrainerstationen',['Land','Von','Bis','Sp.','S','U','N','Tore','Pkt./Sp.'],data.national)+
    section('Titel und Aufstiege',['Saison','Erfolg'],data.titles);
}

function international() {
  const data=statisticsOps.international(filters);
  return selection([choice('Ligen im Land','intlCountry',data.countries.map(([code,label])=>[code,label]),data.country),
    choice('Nationalteam','nation',data.nations,data.nation)])+
    grid(section('Länderreputation',['Land','Ruf','Letzte internationale Wertungen'],data.countries.map(row=>row.slice(1))),
      section('Ligareputation',['Liga','Ruf','Letzte internationale Wertungen'],data.leagues),
      section('Nationalmannschaftsrekorde',['Rekord','Wert'],data.records),
      section('Turnierarchiv',['Turnier','Sieger','Finalist'],data.trophies),
      section('Internationale Meldungen',['Saison','Rubrik','Meldung'],data.news));
}

function tactics() {
  const seasons=statisticsOps.tactics();
  return seasons.length ? seasons.map(row=>panel(e(row.season),tableOf(['Spiele','Tore','Gegentore','Ø Ballbesitz'],[row.totals])+
    tableOf(['Philosophie','Spiele','S','U','N'],row.plans)+tableOf(['Formation','Spiele','S','U','N'],row.formations),{symbol:'pitch'})).join('') :
    panel('Taktikbilanz','<p>Noch keine erfassten Pflichtspiele für diesen Verein.</p>',{symbol:'pitch'});
}

export function statisticsPage(tab) {
  if (!core.current) return panel('Statistikzentrum',link('Karriere laden','start'),{symbol:'chart'});
  switch (tab) {
    case 'Saisonarchiv': return league(false);
    case 'Vereinsrekorde': return clubs();
    case 'Spielervergleich': return comparison();
    case 'Trainerarchiv': return career();
    case 'International': return international();
    case 'Taktikbilanz': return tactics();
    default: return league(true);
  }
}

export function connectStatistics(refresh) {
  document.addEventListener('change', event => {
    const field = event.target.dataset.statistics;
    if (!field) return;
    const value = event.target.value;
    if (field.startsWith('player')) {
      const slot = Number(field.at(-1));
      filters.players = filters.players.map((id,i) => i === slot ? value : id === value ? '' : id);
    } else {
      filters[field] = value;
    }
    refresh();
    document.querySelector(`[data-statistics="${field}"]`)?.focus({preventScroll:true});
  });
  document.addEventListener('submit', event => {
    if (!event.target.matches('[data-statistics-search]')) return;
    event.preventDefault();
    filters.query = new FormData(event.target).get('query');
    refresh();
    document.querySelector('[data-statistics-search] input')?.focus({preventScroll:true});
  });
}

export {filters as statView};
