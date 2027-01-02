import {slots as visitSlots,periodName} from './development.js';
import {stages} from './development.js';
import {personalPage,investments} from './personal-view.js';
import {kinds,artwork} from './wealth.js';
import {contractTerm} from './contracts-display.js';
import {showStadiumViewer} from './stadium-viewer.js';
import {core,clubOps} from './kernel.js';
import {compactEuro,strength,btn,crest,escape as e,flag,grid,link,moneyCell,panel,row,select,stadiumGraphic,table} from './ui.js';

export const clubRoutes=['manager','wealth','market','finance','sponsor','stadium','academy'];
const currency=new Intl.NumberFormat('de-DE',{style:'currency',currency:'EUR',maximumFractionDigits:0});
const money=n=>typeof n==='number'?currency.format(n):'–';
const num=n=>typeof n==='number'?n.toLocaleString('de-DE',{maximumFractionDigits:1}):'–';
const action=(label,key,id='',options={})=>btn(e(label),'club:'+key+':'+encodeURIComponent(id),options);
const choose=(label,key,items,val)=>select(label,'club-'+key,items,val);
const actionPlayer=p=>btn(flag(p.nat)+'<span>'+e(p.name)+'</span>','club:player:'+encodeURIComponent(p.id),{className:'text-button player-name'});
const cellRows=(columns,rows)=>rows.length?table(columns,rows.map(r=>r.map(e))):'<p>Keine Einträge vorhanden.</p>';
const items=(values)=>'<dl class="facts">'+values.map(([k,v])=>'<dt>'+e(k)+'</dt><dd>'+e(v)+'</dd>').join('')+'</dl>';
const values=(key)=>Object.fromEntries([...document.querySelectorAll(`[data-club-form="${key}"] select`)].map(el=>[el.dataset.setting.slice(5),el.value]));
const form=(name,body)=>`<div data-club-form="${name}">${body}</div>`;
const clubBadge=p=>p.free?'<span class="free-club">Vereinslos</span>':crest(p.crest,p.club);
function playerRows(players,{own=false,loan=false,today}={}){
  if(!players.length)return '<p>Keine passenden Spieler.</p>';
  const columns=['Pos.', 'Spieler', ...(!own?[loan?'Leihverein':'Verein']:[]), ['Alt.','Alter'], 'St.',
    own?'Gehalt':'Marktwert',loan?'Leihe bis':today?['Rest','Vertragsrestlaufzeit']:['Vertr.','Vertrag bis']];
  const rows=players.map(p=>{
    const term=today?contractTerm(p.until,today,clubOps.annual()):null;
    const end=term?.end?'<small>'+e(term.end)+'</small>':'';
    const expiry=term?`<span class="contract-term ${term.tone}">${e(term.text)}${end}</span>`:e((loan?p.loanUntil:p.until)||'–');
    return [e(p.pos),actionPlayer(p)+(loan?`<small class="loan-direction">${e(p.direction)}</small>`:''),...(!own?[clubBadge(loan?p.loanClub:p)]:[]),
      e(p.age),e(strength(p.rating)),moneyCell(own?p.salary:p.value),expiry];
  });
  return table(columns,rows,-1,{layout:today?'contract-list':loan?'records':'flow',playerList:true});
}
const state={query:'',pos:'ALL',sort:'rating',scope:'market',maxAge:'',minAge:'',minRating:'',maxFee:'',contract:'',status:'ALL',league:'ALL',nation:'ALL',pages:{},scout:{pos:'ALL',age:21,fee:0,region:'ALL'}};

function negotiation(){
  const n=clubOps.negotiation();
  if(!n)return '';
  const negotiationLabel={transfer:'Transfer',transferFee:'Ablöse',sale:'Verkauf',contract:'Vertrag',loan:'Leihvertrag',
    loanPlayer:'Leihe',youth:'Profivertrag',staff:'Personalvertrag',coach:'Trainervertrag',sponsor:'Sponsorenvertrag',transferBid:'Bieterverfahren',loanBid:'Bieterverfahren'}[n.kind];
  const content=(n.details.length?'<p>'+n.details.map(e).join(' · ')+'</p>':'')+
    (n.quote?'<p>'+e(n.quote)+'</p>':'')+
    n.log.map(l=>'<p><b>'+e(l.offer)+'</b><br>'+e(l.quote)+(l.hint?'<br><small>'+e(l.hint)+'</small>':'')+'</p>').join('')+
    (n.result?'<p role="status">'+e(n.result)+'</p>':'')+
    (n.status==='open'?(n.bid?'<div class="toolbar">'+
      ['raise','wait','withdraw'].map((k,i)=>action(['Angebot erhöhen','Entscheidung abwarten','Zurückziehen'][i],k)).join('')+'</div>':
      n.form.length?form('negotiation',n.form.map(f=>choose(f.label,f.key,f.options,f.initial)).join('')+
      action('Angebot abgeben','submit','',{primary:true})):'<p>Die Verhandlung kann derzeit nicht fortgesetzt werden.</p>'):
      '<p>'+e(n.status==='accepted'?'Angebot angenommen':n.status==='aborted'?'Verhandlung beendet':'Ergebnis liegt vor')+'</p>')+
    action(n.status==='open'?'Abbrechen':'Schließen','cancel');
  return panel(e(negotiationLabel)+' · '+e(n.name),content,{symbol:'arrows'});
}
function market(tab){
  const m=clubOps.market({...state,page:state.pages[tab],mode:tab,watch:tab==='Beobachtung'});
  state.pages[tab]=m.page;
  const w=m.window;
  const banner=panel('Transferfenster',items([['Status',w.label],['Termin',w.closesISO||w.nextOpenISO]]),{symbol:'calendar'});
  if(tab==='Personal')return staff();
  if(tab==='Verträge')return banner+panel('Spielerverträge',playerRows(m.own,{own:true,today:m.today}),{symbol:'file'});
  if(tab==='Leihen')return banner+panel('Laufende Leihen',playerRows(m.loans,{loan:true}),{symbol:'arrows'})+
    panel('Eigene Spieler verleihen',playerRows(m.own.filter(p=>!p.loanFrom),{own:true}),{symbol:'team'});
  const transfers=()=>panel('Vereinbarte Wechsel',cellRows(['Spieler','Termin','Ablöse'],
    m.pending.map(p=>[p.name,p.executeFrom||'–',money(p.fee)])),{symbol:'arrows'});
  if(tab==='Verhandlungen'){
    const offers=m.offers.map(o=>'<div class="list-row"><span><b>'+e(o.player)+'</b><small>'+e(o.buyer)+' · '+e(money(o.fee))+'</small></span>'+
      '<div class="toolbar">'+action('Verhandeln','sale',o.id)+action('Ablehnen','reject',o.id)+'</div></div>').join('');
    return banner+panel('Eingehende Angebote',offers||'<p>Keine offenen Transferangebote.</p>',{symbol:'mail'})+transfers()+
      panel('Eigene Transferliste',playerRows(m.own.filter(p=>p.listed),{own:true}),{symbol:'team'});
  }
  const filters=tab==='Beobachtung'?'':`<label class="field">Spieler finden<input type="search" value="${e(state.query)}" data-club-query></label>`+
    '<details'+(state.filtersOpen?' open':'')+' data-market-filter><summary>Suchfilter</summary>'+
    choose('Position','filter-pos',[['ALL','Alle'],...m.filters.positions],state.pos)+
    choose('Suchbereich','filter-scope',[['market','Transfermarkt'],['all','Alle Spieler']],state.scope)+
    [['minAge','Alter von','1'],['maxAge','Alter bis','1'],['minRating','Stärke ab','0.1'],['maxFee','Ablöse bis (Mio. €)','0.5']]
      .map(([key,title,step])=>`<label class="field">${title}<input type="number" step="${step}" min="0" data-setting="club-filter-${key}" value="${e(state[key])}"></label>`).join('')+
    choose('Vertrag bis','filter-contract',[['','Alle'],...m.filters.years.map(y=>[y,y])],state.contract)+
    choose('Status','filter-status',[['ALL','Alle'],['listed','Gelistet'],['free','Vereinslos'],['expiring','Vertrag läuft aus'],['unlisted','Nicht gelistet']],state.status)+
    choose('Liga','filter-league',[['ALL','Alle'],['free','Vereinslos'],...m.filters.leagues],state.league)+
    choose('Nationalität','filter-nation',[['ALL','Alle'],...m.filters.nations],state.nation)+'</details>'+
    choose('Sortierung','filter-sort',[['rating','Stärke'],['age','Alter'],['name','Name'],['fee','Ablöse']],state.sort);
  const pager=m.total>40?'<div class="toolbar">'+action('Zurück','page',-1,{attrs:m.page===0?'disabled':''})+
    '<span>'+e(m.page+1)+' / '+e(Math.ceil(m.total/40))+'</span>'+
    action('Weiter','page',1,{attrs:(m.page+1)*40>=m.total?'disabled':''})+'</div>':'';
  return banner+panel(tab==='Beobachtung'?'Merkliste':'Spielersuche',filters+playerRows(m.players)+pager,{symbol:'search'});
}
const creditDrafts=new Map();
function finances(tab){
  const f=clubOps.finance(),a=f.credit.active;
  const draft=creditDrafts.get(core.current);
  const credits=a?items([['Kredit',money(a.amount)],['Restschuld',money(a.remaining)],['Monatsrate',money(a.inst)],
      ['Offene Raten',a.months-a.paidMonths],['Zinsen bezahlt',money(a.interestPaid)]])+action('Vorzeitig tilgen','repay'):
    form('credit',items([['Kreditrahmen',money(f.limit)],['Zins pro Jahr',num(f.rate*100)+' %']])+
       choose('Betrag','amount',[0.1,0.2,0.3,0.5,0.75,1].map(r=>Math.round(f.limit*r/100000)*100000)
         .filter((v,i,all)=>v>0&&all.indexOf(v)===i).map(v=>[v,money(v)]),draft?.amount)+
       choose('Laufzeit','years',[[1,'1 Jahr'],[2,'2 Jahre'],[3,'3 Jahre'],[4,'4 Jahre']],draft?.years??2)+
       action('Kredit aufnehmen','credit','',{primary:true,attrs:f.embargo?'disabled':''}));
  const ledger=(data)=>cellRows(['Buchung','Betrag'],Object.entries(data).map(([k,v])=>[f.labels[k]||k,money(v)]));
  const sum=entries=>Object.values(entries).reduce((a,b)=>a+b,0);
  const incoming=sum(f.ledger.incomeItems),outgoing=sum(f.ledger.expenseItems);
  const balance=panel('Finanzen · '+e(f.ledger.season),items([['Kontostand',money(f.budget)],['Einnahmen',money(incoming)],['Ausgaben',money(outgoing)],
      ['Saisonbilanz',money(incoming+outgoing)],...(f.ledger.grossHistoryIncomplete?[['Hinweis','Ältere Buchungen teilweise saldiert']]:[]),['Saisonbeginn',money(f.ledger.openingBalance)],
      ['Finanzlage',f.status.label],...(f.prior?[['Vorsaison',f.prior.season]]:[])]),{symbol:'coins'});
  if(tab==='Einnahmen')return balance+panel('Einnahmen',ledger(f.ledger.incomeItems),{symbol:'coins'});
  if(tab==='Ausgaben')return balance+panel('Ausgaben',ledger(f.ledger.expenseItems),{symbol:'coins'});
  if(tab==='Gehälter')return balance+panel('Jährliche Kosten',items([['Spielergehälter',money(f.payroll)],['Stab',money(f.staff)],['Betrieb',money(f.costs)]]),{symbol:'team'});
  if(tab==='Transfers')return balance+panel('Transferbuchungen',ledger(Object.fromEntries(Object.entries(f.ledger.items).filter(([k])=>['transfersIn','transfersOut','agents'].includes(k)))),{symbol:'arrows'});
  const budget=f.boardBudget;
  const budgetPanel=budget?panel('Vorgaben des Präsidiums',items([
    ['Transferbudget der Saison',money(budget.transfer)],
    ['Verbleibendes Transferbudget',money(budget.left)],
    ['Gehaltsobergrenze pro Jahr',money(budget.payrollCap)],
    ['Laufende Kadergehälter pro Jahr',money(budget.payroll)]
  ]),{symbol:'coins'}):'';
  return balance+budgetPanel+grid(panel('Saisonbilanz',ledger(f.ledger.items),{symbol:'chart'}),panel('Bankkredit',credits,{symbol:'coins'}))+
    panel('Finanzplanung',f.plan.map((scenario,i)=>'<h3>'+['Basis','Vorsichtig'][i]+'</h3>'+
      scenario.map(y=>'<details><summary>'+e(y.end)+' · Saldo '+moneyCell(y.net)+' · Kontostand '+moneyCell(y.cash)+'</summary>'+
        items([['Ligaspiele',y.games],['Heimspiele',y.home],['Angenommener Tabellenplatz',y.seasonRank],
          ['Spieltagserlöse',money(y.tickets)],['Sponsoren',money(y.sponsors)],['TV und Merchandising',money(y.tvAndMerch)],
          ['Fixkosten',money(y.fixed)],['Spieltagskosten',money(y.matchCosts)],['Kreditraten und Sollzinsen',money(y.debtService)],
          ['Saldo (gerundet)',money(y.net)],['Voraussichtlicher Kontostand',money(y.cash)]])+'</details>').join('')).join(''),{symbol:'chart'});
}
function stadium(tab){
  const s=clubOps.stadium(),f=s.facilities;
  const photo=tab==='Übersicht'||!tab?core.stadiumPhoto():'';
  const visual=photo?`<figure class="stadium-art individual-stadium"><img src="${e(photo)}" alt="${e(s.stadium.name)}" decoding="async"></figure>`:s.stadium.image?`<img class="venue club-venue" src="${e(s.stadium.image)}" alt="${e(s.stadium.name)}">`:
    stadiumGraphic({...s.stadium,name:e(s.stadium.name)},false);
  const overview=panel(e(s.stadium.name),visual+action('Stadion von allen Seiten ansehen','stadium-view')+items([['Kapazität',num(f.capacity)],['Stehplätze',num(f.standing)],['Sitzplätze',num(f.seated)],
    ['Größenlimit',num(s.limit)],['Überdachung',f.roof?'Vorhanden':'–'],['Rasenheizung',f.heating?'Vorhanden':'–'],['VIP-Stufe',num(f.vipLevel||0)]]),{symbol:'stadium'});
  const project=s.project?panel('Laufender Ausbau',items([['Projekt',s.project.title],['Beginn',s.project.startISO],
    ['Fertigstellung',s.project.etaISO],['Restzeit',s.project.remainingDays+' Tage']])+
    `<progress value="${+s.project.pct}" max="100" aria-label="Baufortschritt"></progress>`,{symbol:'stadium'}):'';
  const tickets=panel('Einnahmen',items([['Ticketpreis',money(f.ticketPrice||24)],['Besucher erwartet',num(s.forecast.totalVisitors)],
    ['Auslastung',num(s.forecast.occupancyPct)+' %'],['Erlös je Heimspiel',money(s.forecast.totalMatchRevenue)]])+
    '<div class="toolbar">'+action('Preis senken','ticket',Math.max(10,(f.ticketPrice||24)-2))+
    action('Preis erhöhen','ticket',Math.min(70,(f.ticketPrice||24)+2))+'</div>',{symbol:'coins'});
  if(tab==='Einnahmen')return tickets;
  if(tab==='Wartung')return panel('Stadionbetrieb',items([['Unterhalt',money(s.upkeep)]])+link('Nachwuchsleistungszentrum','academy/Übersicht'),{symbol:'stadium'});
  if(tab==='Ausbau')return project+panel('Ausbauoptionen',s.offers.map(o=>'<div class="list-row"><span><b>'+e(o.title)+'</b><small>'+
    e([money(o.cost),o.days+' Tage',o.blocked||o.desc].join(' · '))+'</small></span>'+
    action('Beauftragen','stadium-build',o.id,{attrs:s.project||o.blocked||s.budget<o.cost?'disabled':''})+'</div>').join(''),{symbol:'stadium'});
  return overview+project+link('Ticketpreise und Einnahmen','stadium/Einnahmen');
}
function sponsor(tab){
  const s=clubOps.sponsors();
  const deal=(slot,d)=>d?items([['Sponsor',d.name],['Vertrag bis',d.renewal?.untilYear??d.untilYear],['Zahlung je Spiel',money(d.perMatch)],
      ['Siegprämie',money(d.winBonus)],['Erfolgsprämie',money(d.successBonus)],...(d.share!=null?[['Fanartikel',num(d.share*100)+' %']]:[]),
      ...(d.renewal?[['Neue Konditionen ab','Sommer '+d.untilYear]]:[])])+
      '<div class="toolbar sponsor-actions">'+(d.renewal?'':action('Verlängern','sponsor-renew',slot))+action('Kündigen','sponsor-end',slot)+'</div>':'<p>Werbeplatz frei.</p>';
  if(tab==='Verhandlungen'){
    const n=clubOps.negotiation();
    return n?.kind==='sponsor'?'':panel('Verhandlungen','<p>Keine aktive Sponsorenverhandlung.</p>'+
      link('Zu den Angeboten','sponsor/Angebote'),{symbol:'hand'});
  }
  const offerList=slot=>slot.offers.filter(o=>!o.renewalOf&&!slot.deal).map(o=>
    '<div class="list-row"><span><b>'+e(o.name)+'</b><small>'+e(money(o.perMatch))+' je Spiel · '+
    e(money(o.signOnBonus))+' Antritt</small></span>'+btn('Verhandeln','club:sponsor:'+encodeURIComponent(slot.id)+':'+encodeURIComponent(o.id))+'</div>').join('');
  const content=s.slots.map(slot=>panel(e(slot.label),tab==='Angebote'?
    offerList(slot)||'<p>Keine freien Angebote.</p>':deal(slot.id,slot.deal),{symbol:'hand'}));
  return '<div class="grid sponsor-grid">'+content.join('')+'</div>'+(tab==='Angebote'?panel('Sponsorenmarkt',
    action('Angebote einholen · 100.000 €','sponsor-refresh')+' '+link('Termin planen','calendar/Monat'),{symbol:'calendar'}):
    panel('Sponsorenübersicht','<p>'+s.slots.filter(slot=>slot.deal).length+' von '+s.slots.length+' Plätzen belegt.</p>',
      {symbol:'chart'}));
}
const enrollment=new Map(),visitDates=new Map();
function employeeCourse(r){
 const q=r.course;
 if(!q)return '';
 enrollment.set(r.id,q.token);
 const next=q.level+1;
 return '<details><summary>Weiterbildung · '+stages[q.level]+'</summary>'+
 items([['Fachgebiet',q.topic],['Aktiv','+'+q.level*2+' %']])+
 (q.active?items([['Läuft seit',q.active.start],['Abschluss',q.active.due],['Fortschritt',Math.floor(100*(Date.parse(q.start)-Date.parse(q.active.start))/(Date.parse(q.active.due)-Date.parse(q.active.start)))+' %']]):
 next<=3?items([['Nächste Stufe',stages[next]],['Wirkung','bis +'+next*2+' %'],['Dauer',next*30+' Tage'],['Vereinskosten',money(q.cost)],['Abschluss',q.due]])+action('Kurs prüfen','educate',r.id):'')+'</details>';
}
function staff(){
  const roles=clubOps.staff();
  return '<div class="staff-list">'+grid(...roles.map(r=>{
    const cur=r.employee;
    const body='<p>'+e(r.description)+'</p>'+(cur?items([['Mitarbeiter',cur.name],['Qualität',cur.quality],
      ['Vertrag bis',cur.untilYear],['Gehalt pro Jahr',money(cur.salary)]])+'<div class="toolbar sponsor-actions">'+action('Verlängern','staff-renew',r.id)+action('Entlassen','staff-fire',r.id)+'</div>'+employeeCourse(r):
      r.offers.map(o=>'<div class="list-row"><span><b>'+e(o.name)+'</b><small>'+e(money(o.salary))+' / Jahr</small></span>'+
        action('Verhandeln','staff',o.id,{attrs:o.blocked?'disabled':''})+'</div>').join('')||'<p>Keine Bewerber vorhanden.</p>');
    return panel(e(r.label),body,{symbol:'team'});
  }))+'</div>';
}
function scouting(){
  const s=clubOps.scouts();
  const search=form('search',items([['Chefscout',num(s.quality)],['Laufende Aufträge',s.jobs.length+' / '+s.max]])+
    choose('Position','pos',[['ALL','Alle'],...s.positions.map(v=>[v,v])],state.scout.pos)+
    choose('Alter bis','age',[19,21,23,26,30,40].map(v=>[v,v===40?'Alle':v]),state.scout.age)+
    choose('Ablöse bis','fee',[0,500000,1000000,3000000,8000000,20000000].map(v=>[v,v?money(v):'Keine Grenze']),state.scout.fee)+
    choose('Region','region',[['ALL','Weltweit'],...s.countries],state.scout.region)+action('Suchauftrag starten','search','',{primary:true}));
  return panel('Scouting',search+btn('Scouting als geprüft bestätigen','reminder-review:scouting'),{symbol:'search'})+panel('Laufende Aufträge',cellRows(['Auftrag','Fällig','Kosten'],
    s.jobs.map(j=>[j.label,j.doneISO,money(j.cost)])),{symbol:'clock'})+
    panel('Merkliste',items([['Beobachtete Spieler',s.shortlistCount]])+link('Zur Beobachtungsliste','market/Beobachtung'),{symbol:'team'})+
    s.results.map(r=>panel(e(r.label)+' · '+e(r.date),playerRows(r.players),{symbol:'search'})).join('')+
    s.reports.map(r=>panel(e(r.name),'<p>'+e(r.date)+'</p>'+r.lines.map(l=>'<p>'+e(l)+'</p>').join('')+
      '<p><b>'+e(r.rec)+'</b></p>'+action('Spieler öffnen','player',r.id),{symbol:'file'})).join('');
}
function academy(tab){
  if(tab==='Scouting')return scouting();
  const a=clubOps.academy(),f=a.facility;
  const youthTable=a.players.length?table(['Pos.','Name','Alter','St.','Potenzial','Sp.','Min.',''],
      a.players.map(y=>[e(y.pos),btn(flag(y.nat)+'<span>'+e(y.name)+'</span>','club:youth-profile:'+encodeURIComponent(y.id),{className:'text-button player-name'}),e(y.age),e(strength(y.rating)),
        e(y.potential),e(y.apps??0),e(y.minutes??0),y.blocked?e(y.blocked):action('Vertrag','youth',y.id)]),-1,{layout:'youth'}):'<p>Keine Nachwuchsspieler vorhanden.</p>';
  const reason=f.build?'Ein weiterer Ausbau ist erst nach der Fertigstellung möglich.':f.blocked;
  const facility=panel('Nachwuchsleistungszentrum',items([['Aktuelle Stufe',f.level],['Anlage',f.label],['Kosten pro Monat',money(f.monthly)],
    ...(f.build?[['Zielstufe',f.build.to],['Fertigstellung',f.build.doneISO],['Baukosten',money(f.build.cost)],
      ...(f.build.fanFunding?[['Fan-Förderung',money(f.build.fanFunding)]]:[]),
      ['Monatlich nach Ausbau',money(f.build.monthly)]]:f.next?[['Nächster Ausbau',money(f.next.cost-f.contribution)],...(f.contribution?[['Fan-Förderung',money(f.contribution)]]:[]),['Bauzeit',f.next.days+' Tage']]:[])])+
    (reason?'<p>'+e(reason)+'</p>':'')+
    (f.next&&!f.build?action('Ausbau prüfen','nlz','',{attrs:reason?'disabled':''}):'')+' '+link('Personalverwaltung','market/Personal'),{symbol:'stadium'});
  if(tab==='Talente')return panel('Talentsichtung',items([['Jugendkader',a.players.length+' / '+a.limit]])+
    (a.scoutBlocked?'<p>'+e(a.scoutBlocked)+'</p>':'')+
    action('Talentsichtung · 250.000 €','youth-scout','',{attrs:a.scoutBlocked?'disabled':''}),{symbol:'search'});
  if(tab==='Jugend')return panel('Jugendspieler',youthTable+btn('Jugendbereich als geprüft bestätigen','reminder-review:youth'),{symbol:'team'});
  const standings=panel('U19-Liga',cellRows(['#','Verein','Sp.','Tore','Pkt.'],a.league.map((r,i)=>[i+1,r.name,r.played,r.gf+':'+r.ga,r.points])),{symbol:'cup'});
  return facility+panel('Jugendübersicht',items([['Jugendspieler',a.players.length+' / '+a.limit]])+
    link('Zum Jugendkader','academy/Jugend')+' '+link('Zur Talentsichtung','academy/Talente'),{symbol:'team'})+standings;
}
function profile(p){
  const info=items([['Verein',p.club],...(p.generated?[['Herkunft','Generierter Nachwuchs']]:[]),['Position',p.pos],['Alter',p.age],['Stärke',strength(p.rating)],['Marktwert',money(p.value)],
    ['Ablöse',money(p.fee)],['Vertrag bis',p.until||'–'],...(p.own?[['Gehalt pro Jahr',money(p.salary)]]:[]),
    ['Potenzial',num(p.potential.lo)+' – '+num(p.potential.hi)],...(p.loanFrom?[['Leihe bis',p.loanUntil]]:[])]);
  let actions='';
  if(p.own){
    if(p.loanFrom){if(p.loanOption)actions+=action('Kaufoption ziehen · '+money(p.loanOption),'option',p.id);}
    else actions+=form('own-actions',action('Vertragsgespräch','contract',p.id,{attrs:p.blocked?'disabled':''})+
      (p.blocked?'<p>'+e(p.blocked)+'</p>':'')+
      choose('Preisvorstellung','asking',[0.8,0.9,1,1.1,1.2,1.3].map(v=>[v,Math.round(v*100)+' % des Marktwerts']),p.asking)+
      action(p.listed?'Von Transferliste entfernen':'Auf Transferliste setzen','list',p.id)+
      action('Notverkauf prüfen','quick-sell',p.id)+
      choose('Gehalt übernimmt Leihverein','share',[[0.5,'50 %'],[0.75,'75 %'],[1,'100 %']],1)+action('Spieler verleihen','lend',p.id));
  }else{
    actions=action(p.watch?'Von Merkliste entfernen':'Auf Merkliste setzen','watch',p.id)+
      (p.canScout?action('Beobachten · '+money(p.scoutCost),'scout',p.id):'')+
      (p.canTransfer&&!p.transferBlocked?action('Transfer verhandeln','buy',p.id,{primary:true}):'')+
      (!p.loanFrom&&!p.free?action('Leihe verhandeln','loan',p.id):'');
  }
  return `<div class="profile-club">${p.free?'':crest(p.crest,p.club)} ${flag(p.nat)} <b>${e(p.club)}</b></div>`+info+
    (p.report?p.report.lines.map(l=>'<p>'+e(l)+'</p>').join(''):'')+actions;
}
export function negotiationLocation(kind){
  if(kind==='coach')return ['career-block',''];
  if(kind==='sponsor')return ['sponsor','Verhandlungen'];
  if(kind==='youth')return ['academy','Jugend'];
  if(kind==='staff')return ['market','Personal'];
  if(kind==='contract')return ['market','Verträge'];
  return ['market','Verhandlungen'];
}
export function negotiationAt(route,tab){
  const n=clubOps.negotiation();
  if(!n)return '';
  const [owner,section]=negotiationLocation(n.kind);
  return route===owner&&section===tab?negotiation():'';
}
const filters={};
const journalTypes=['Alle','Festgeld','Zinsen','Aktien','Gebühr','Dividende','Werbung','Bildung','Spende','Gehalt','Immobilien','Fahrzeuge','Luxusgegenstände','Unterhalt','Miete','Verein'];
const compact=v=>Math.abs(v)>=1e6?compactEuro(v).replace(/^(\d+)(,\d)? /,(_,n,d)=>n+(d?d+'0':',00')+' '):compactEuro(v);
function preview(a,large=false){
  const key=artwork(a);
  if(!key||a.imageId!=null&&a.imageId!==''&&a.imageId!==key)return '';
  return '<img class="object-preview'+(large?' large':'')+'" loading="lazy" decoding="async" alt="" src="./assets/privatleben/'+key+'.webp">';
}
function propertyRow(a,owned){
  const image=preview(a, false);
  return row(e(a.title),e(a.kindName+(owned&&a.group===0?' · '+a.use:'')),
    'club:asset:'+encodeURIComponent(a.id),'coins',e(compact(owned?a.value:a.price))).replace('<span>',image+'<span>');
}
function wealthPage(tab){
  if(['Festgeld','Aktienmarkt','Mein Depot','Persönliche Sponsoren','Spenden'].includes(tab))return personalPage(tab);
  const group=kinds.indexOf(tab),w=clubOps.wealth(group>=0);
  const state=filters[tab]??={};
  if(tab==='Verein unterstützen'){
    return panel('Freie finanzielle Unterstützung',items([['Verein',w.clubName],['Privatkonto',money(w.cash)],['Vereinskonto',money(w.budget)],['Bisher für diesen Verein',money(w.clubSupport)]])+
      (w.allowed?'<p>Einmalige Zahlung ohne Rückforderung oder Gegenleistung. Die Budgetregeln bleiben bestehen.</p>'+
      '<label class="field">Betrag in ganzen Euro<input inputmode="numeric" maxlength="15" id="aid-amount"></label><div id="aid-preview" aria-live="polite"></div>'+
      action('Zahlung prüfen','aid'):'<p>Kein aktiver Trainervertrag für eine Unterstützung.</p>'),{symbol:'hand'});
  }
  if(tab==='Kontoauszüge'){
    const rows=w.journal.filter(r=>!state.type||state.type==='Alle'||r.type===state.type);
    return panel('Letzte 240 Buchungen',choose('Buchungsart','private-type',journalTypes,state.type)+
      (rows.map(r=>'<div class="list-row"><span><b>'+e(r.type+' · '+r.date)+'</b><small>'+e(r.text)+'</small></span><span>'+
        e((r.delta>0?'+':'')+money(r.delta))+'<small>Saldo '+e(money(r.balance))+'</small></span></div>').join('')||'<p>Keine passenden Buchungen.</p>'),{symbol:'coins'});
  }
  if(group>=0){
    const owned=w.assets.filter(a=>a.group===group);
    const all=w.offers.filter(a=>a.group===group);
    const list=all.filter(a=>(!Number(state.limit)||a.price<=Number(state.limit))&&(!state.category||state.category==='Alle'||a.kindName===state.category));
    list.sort((a,b)=>state.order==='Name'?a.title.localeCompare(b.title,'de'):(a.price-b.price)*(state.order==='Teuer zuerst'?-1:1));
    return panel('Mein Besitz',owned.map(a=>propertyRow(a,true)).join('')||'<p>Noch kein Besitz dieser Art.</p>',{symbol:'shield'})+
      panel('Markt · '+e(money(w.cash))+' verfügbar',
        choose('Art','private-category',['Alle',...new Set([...all,...owned].map(a=>a.kindName))],state.category)+
        choose('Höchstpreis','private-limit',[0,5000,25000,100000,500000,1000000].map(v=>[v,v?compact(v):'Kein Limit']),state.limit)+
        choose('Sortierung','private-order',['Günstig zuerst','Teuer zuerst','Name'],state.order)+
        (list.map(a=>propertyRow(a,false)).join('')||'<p>Keine passenden Angebote.</p>')+'<p>Neue Angebote zum Monatswechsel.</p>',{symbol:'coins'});
  }
  return panel('Mein Vermögen',items([['Privatkonto',money(w.cash)],...investments(w),...kinds.map((k,i)=>[k,compact(w.values[i])]),['Offene Kosten',money(w.debt)],['Gesamtvermögen',money(w.net)]])+
    '<p>Offene Kosten werden aus den nächsten Einnahmen beglichen.</p>',{symbol:'coins'})+
    panel('Persönliche Finanzen',items([['Jahresgehalt',money(w.annual)],['Monatsgehalt',money(Math.round(w.annual/12))],['Miete pro Monat',money(w.rent)],['Unterhalt pro Monat',money(w.monthly)],
      ['Gehälter bisher',money(w.salary)],['Einnahmen inkl. Verkäufe',money(w.income)],['Vereine unterstützt',money(w.support)]])+
      '<p>Abrechnung zum Monatswechsel, anteilig ab Beginn der Erfassung. Keine persönlichen Prämien vereinbart.</p>')+
    panel('Vermögensverlauf',w.history.slice().reverse().map(h=>'<details><summary>'+e(h.season)+'</summary>'+items([['Beginn',money(h.start)],['Einnahmen',money(h.receipts)],['Ausgaben',money(h.spending)],['Ende',money(h.end)]])+'</details>').join(''));
}
function assetDialog(a,owned){
  const fields=[['Art',a.kindName],['Kaufpreis',money(a.price)],['Unterhalt / Monat',money(a.cost)]];
  if(a.area)fields.push(['Wohnfläche',a.area+' m²'],...(a.land?[['Grundstück',a.land+' m²']]:[]),['Miete / Monat',money(a.rent)]);
  if(a.year)fields.push(['Baujahr',a.year]);
  if(owned)fields.push(['Erworben',a.date],['Aktueller Wert',money(a.value)]);
  return preview(a,true)+items(fields)+(owned?
    (a.group===0?choose('Nutzung','private-use',['Selbst genutzt','Vermietet','Leer'],a.use)+action('Nutzung speichern','use'):'')+
    action('Verkaufen für '+money(a.value),'sell'):
    choose('Kaufangebot','private-bid',[90,95,100].map(v=>[v,money(Math.round(a.price*v/100))]),100)+
    '<p>Bei Annahme wird der Kauf sofort gebucht. Startwert 92 % des Kaufpreises.</p><div id="bid-result" role="status"></div>'+action('Verbindlich bieten','buy'));
}
function supportPreview(w,amount){
  if(!Number.isSafeInteger(amount)||amount<=0||amount>w.cash||w.debt||!Number.isSafeInteger(w.budget+amount))throw Error('Bitte einen positiven Betrag innerhalb des verfügbaren Guthabens eingeben.');
  return items([['Unterstützung',money(amount)],['Privat danach',money(w.cash-amount)],['Verein danach',money(w.budget+amount)]]);
}

export function clubPage(route,tab){
  if(!core.current)return panel('Keine Karriere geöffnet',row('Neue Karriere','Verein auswählen','career','play')+
    row('Spielstand laden','Lokale Spielstände','load'));
  const views={manager:personalPage,wealth:wealthPage,market,finance:finances,sponsor,stadium,academy};
  return negotiationAt(route,tab)+views[route](tab);
}
export function connectClub({show,go,refresh,currentView}){
  let pending,debounce,lastSubmit=-Infinity,lastYouthScout=-Infinity;
  document.addEventListener('input',event=>{
    const input=event.target;
    if(input.id==='aid-amount'){
      const preview=document.getElementById('aid-preview');
      try{preview.innerHTML=supportPreview(clubOps.wealth(),/^\d+$/.test(input.value)?Number(input.value):0)}
      catch(error){preview.textContent=error.message}
      return;
    }
    if(!input.matches('[data-club-query]'))return;
    state.query=input.value;
    state.pages.Spielersuche=0;
    clearTimeout(debounce);
    debounce=setTimeout(()=>{
      if(!input.isConnected)return;
      const cursor=input.selectionStart;
      refresh();
      const next=document.querySelector('[data-club-query]');
      next?.focus({preventScroll:true});
      next?.setSelectionRange(cursor,cursor);
    },180);
  });
  document.addEventListener('change',event=>{
    const key=event.target.dataset.setting;
    if(['club-amount','club-years'].includes(key)&&event.target.closest('[data-club-form="credit"]')){
      creditDrafts.set(core.current,values('credit'));
      return;
    }
    if(/^club-private-(type|category|limit|order)$/.test(key)){
      filters[currentView()[1]][key.slice(13)]=event.target.value;
      refresh();return;
    }
    if(key?.startsWith('club-nego-')){
      clubOps.draft(key.slice(5),event.target.value);
      return;
    }
    if(!key?.startsWith('club-filter-'))return;
    const value=event.target.value;
    state[key.slice('club-filter-'.length)]=value;
    state.filtersOpen=Boolean(document.querySelector('[data-market-filter]')?.open);
    state.pages.Spielersuche=0;refresh();
  });
  const commands=['coach','contract','buy','loan','sale','youth','staff','staff-renew','staff-fire','intl-accept','intl-decline','sponsor','sponsor-renew','sponsor-end','sponsor-refresh','cancel','raise','wait','withdraw'];
  const modal=()=>document.querySelector('#dialog');
  const player=id=>{const p=clubOps.player(id);if(p)show(p.name,profile(p));};
  return command=>{
    if(!command.startsWith('club:'))return false;
    const [,key,encoded='',value='']=command.split(':');
    const id=decodeURIComponent(encoded);
    try{
      if(key==='educate'){
        const q=clubOps.staff().find(a=>a.id===id)?.course;
        if(!q||q.active||q.token!==enrollment.get(id))throw Error('Personalansicht bitte neu öffnen.');
        const time=visitSlots.includes(value)?value:'am';
        const v=clubOps.visit(id,time);visitDates.set(id,v);
        const picker=visitSlots.map(k=>btn(periodName(k),'club:educate:'+encodeURIComponent(id)+':'+k,{primary:k===time})).join('');
        show('Weiterbildung · '+e(q.topic),'<div class="toolbar">'+picker+'</div><p>Pflichttermin '+e(v.iso)+' · '+periodName(time)+'</p>'+'<p>'+money(q.cost)+' vom Verein · '+(q.level+1)*30+' Tage bis '+q.due+'. Berufsbegleitend. Keine Erstattung bei Abgang.</p>'+action('Verbindlich buchen','enroll',id));return true;
      }
      if(key==='enroll'){
        const v=visitDates.get(id);clubOps.staffEnroll(id,enrollment.get(id),v.iso,v.slot);modal().close();refresh();return true;
      }
      if(currentView()[0]==='wealth'){
        if(key==='asset'||key==='aid'){
          const w=clubOps.wealth(key==='asset');
          pending={slot:w.slot,seq:w.seq,clubId:w.clubId,budget:w.budget,id};
          if(key==='aid'){
            const raw=document.querySelector('#aid-amount').value;
            pending.amount=/^\d+$/.test(raw)?Number(raw):0;
            show('Freie Unterstützung · '+w.clubName,supportPreview(w,pending.amount)+'<p>Die Zahlung ist endgültig.</p>'+action('Jetzt unterstützen','support'));
          }else{
            const owned=w.assets.find(a=>a.id===id),a=owned||w.offers.find(a=>a.id===id);
            if(!a)throw Error('Angebot nicht mehr verfügbar.');
            pending.amount=owned?a.value:a.price;pending.title=a.title;pending.picture=preview(a,true);
            show(a.title,assetDialog(a,owned));
          }
          return true;
        }
        if(['sell','buy','use','support'].includes(key)){
          if(!pending||!modal().open)return true;
          const request={...pending,op:key};
          if(key==='sell'&&!pending.confirmed){
            pending.confirmed=true;
            show('Verkauf bestätigen',pending.picture+'<p>'+e(pending.title)+' · Verkaufserlös '+e(money(request.amount))+'</p>'+action('Verkauf abschließen','sell'));
            return true;
          }
          if(key==='use')request.use=document.querySelector('[data-setting=club-private-use]').value;
          if(key==='buy')request.amount=Math.round(request.amount*Number(document.querySelector('[data-setting=club-private-bid]').value)/100);
          if(!clubOps.privateDeal(request)){
            document.querySelector('#bid-result').textContent='Zu wenig. Bitte das Angebot erhöhen oder abbrechen.';
            return true;
          }
          pending=null;modal().close();refresh();return true;
        }
      }
      if(key==='stadium-view'){showStadiumViewer(show);return true;}
      if(key==='player'){player(id);return true;}
      if(key==='youth-profile'){
        const y=clubOps.academy().players.find(y=>y.id===id);
        if(y)show(y.name,flag(y.nat)+items([['Pos.',y.pos],['Alter',y.age],['Stärke',strength(y.rating)],['Potenzial',y.potential],['Spiele',y.apps],
          ['Minuten',y.minutes],['Ausbildungsgebühr',money(y.fee)]])+
          form('youth-plan',choose('Förderplan','plan',y.plans,y.plan)+action('Förderplan speichern','youth-plan',y.id))+
          (y.history?.length?cellRows(['Saison','Stärke','Spiele','Minuten'],y.history.map(h=>[h.season,num(h.rating),h.apps,h.minutes])):'')+
          (y.blocked?'<p>'+e(y.blocked)+'</p>':action('Profivertrag','youth',id)));
        return true;
      }
      if(key==='page'){const tab=currentView()[1];state.pages[tab]=Math.max(0,(state.pages[tab]||0)+Number(id));refresh();return true;}
      if(key==='submit'){
        if(!negotiationAt(...currentView())||performance.now()-lastSubmit<400)return true;
        lastSubmit=performance.now();
        clubOps.submit(values('negotiation'));refresh();return true;
      }
      if(commands.includes(key)){
        const before=clubOps.negotiation();
        const starts=['coach','contract','buy','loan','sale','youth','staff','staff-renew','sponsor','sponsor-renew'].includes(key);
        if(starts&&before?.status==='open'){
          const [route,tab]=negotiationLocation(before.kind);
          go(route+(tab?'/'+encodeURIComponent(tab):''));
          return true;
        }
        clubOps.decide(key,id,decodeURIComponent(value));
        const active=clubOps.negotiation();
        if(starts&&active?.status==='open'){
          const [route,tab]=negotiationLocation(active.kind);
          go(route+(tab?'/'+encodeURIComponent(tab):''));
          return true;
        }
        if(modal().open)modal().close();
      }else{
        if(key==='youth-scout'){
          if(performance.now()-lastYouthScout<400)return true;
          lastYouthScout=performance.now();
        }
        const data=values(key==='list'||key==='lend'?'own-actions':key);
        if(key==='search')state.scout=data;
        const completed=clubOps.action(key,id,data);
        if(key==='credit'&&completed)creditDrafts.delete(core.current);
        if((key==='reject'||key.startsWith('fan-funding-'))&&modal().open)modal().close();
        if(['watch','scout','list','option','lend','quick-sell'].includes(key)&&modal().open)player(id);
      }
      refresh();
    }catch(error){show('Vereinsmanagement','<p>'+e(error.message)+'</p>');}
    return true;
  };
}
export {state as marketView};
