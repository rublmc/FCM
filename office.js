import {restOps,managerMood} from './kernel.js';
import {btn,escape as e,exactEuro,grid,link,panel,row,table} from './ui.js';

export function officeReports(){
  const o=restOps.office(), c=o.career, m=o.meeting;
  const seasons=c.stations.flatMap(station=>(station.seasons||[]).map(season=>({...season,club:station.club}))).reverse();
  const titles=Array.isArray(c.titles)?c.titles:[];
  const info=panel('Manager und Karriere',`<p><b>${e(o.manager)}</b> · ${e(o.club)} · ${e(o.season)}</p>`+
    (o.identity?`<p>${e(o.identity.label)} · Saisonerwartung Platz ${e(o.identity.rank||'–')}/${e(o.identity.size||'–')}</p>`:'')+
    (o.profile?.rep!=null?`<p>Trainerruf ${e(o.profile.rep)}/100 · Vorstandsziel Platz ${e(o.expectation||'–')}</p>`:'')+
    (o.contract?.untilYear?`<p>Vertrag bis ${e(o.contract.untilYear)}</p>`:'')+
    btn('Eigenen Trainervertrag verhandeln','club:coach:')+' '+link('Privatvermögen','wealth')+' '+link('Vereinsangebote','career-block')+' '+link('Spielauswertung','report'),{symbol:'shield'});
  const board=panel('Präsidium',(m.active?'<p>'+e(m.active.label)+'</p>':'')+
    m.history.slice(0,5).map(x=>'<p>'+e(x.season)+' · '+e(x.label)+' · '+(x.success==null?'Ohne Bewertung':x.success?'Erfüllt':'Verfehlt')+'</p>').join('')+
    o.options.map(x=>btn(e(x.label),'office:board:'+x.key,{attrs:x.blocked?'disabled':''})+
      (x.blocked?'<p>Für diese Zusage wird ein U21-Spieler im Kader benötigt.</p>':'')).join(''),{symbol:'shield'});
  const room=panel('Kabine',o.decision?'<p>'+o.decision.players.map(e).join(', ')+' möchten mehr Einsatzzeit.</p>'+
    btn('Einzelgespräche','office:team:talk')+' '+btn('Leistung einfordern','office:team:discipline'):'<p>Keine offene Mannschaftsentscheidung.</p>',{symbol:'team'});
  const archive=panel('Karrierehistorie',(c.wallet?.support?'<p>Vereinsunterstützung insgesamt '+e(exactEuro(c.wallet.support))+'</p>'+link('Private Buchungen','wealth/Kontoauszüge'):'')+(seasons.length?table(['Saison','Verein','Wettbewerb','Platz'],seasons.map(x=>
    [x.season,x.club||x.clubName,x.league||x.leagueName,[x.rank,x.promoted?'Aufstieg':x.relegated?'Abstieg':''].filter(Boolean).join(' · ')].map(e))):'<p>Keine abgeschlossene Saison.</p>')+
    (seasons.some(x=>x.cups?.length)?'<details><summary>Pokalwege</summary>'+seasons.filter(x=>x.cups?.length).map(x=>'<p>'+e([x.season,x.club||x.clubName,...x.cups].join(' · '))+'</p>').join('')+'</details>':'')+
    (titles.length?table(['Saison','Titel'],titles.map(x=>[e(x.season),e(x.name)])):''),
    {symbol:'cup'});
  return moodPanel(true)+info+`<div class="grid office-governance">${board}${room}</div>`+archive;
}

const entities={'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&#39;':"'",'&#039;':"'"};
const pressText=value=>e(String(value??'').replace(/&(amp|lt|gt|quot|#0?39);/g,match=>entities[match]));
export function pressArticle(article,date){
  return `<article class="press-article"><header><b>${pressText(article.paper)}</b>
    <small>${e(date)} · ${pressText(article.price)}</small></header>
    <small>${pressText(article.kicker)}</small><h3>${pressText(article.headline)}</h3>
    <p class="letter">${pressText(article.body)}</p>
    ${article.quote?`<blockquote>${pressText(article.quote)}</blockquote>`:''}</article>`;
}
export function pressReports(){
  const p=restOps.press();
  return panel('Sportpresse',`<p>Medienstimmung · <strong>${e(p.mood)}</strong> (${e(p.moodValue)}/100)</p>`+
    (p.entries.map(n=>row((n.read?'':'<span class="new-dot">● </span>')+e(n.title),e(n.date)+' · '+pressText(n.kicker),'message:'+n.index,'file')).join('')||
      '<p>Noch keine Zeitungsberichte.</p>'),{symbol:'file'});
}
export function clubArchive(){
  const a=restOps.archive();
  const t=a.totals,r=a.records;
  const stats=(head,rows)=>rows.length?table(head,rows.map(values=>values.map(e))):'<p>Keine Einträge vorhanden.</p>';
  const result=r=>r?`${r.gf}:${r.ga} · ${r.opp} · ${r.date}`:'–';
  const transfer=r=>r?`${r.name} · ${exactEuro(r.fee)} · ${r.season}`:'–';
  const seasons=panel('Saisonarchiv',`<p>${t.seasons} Saisons · ${t.titles} Titel · ${t.promotions} Aufstiege ·
    ${t.relegations} Abstiege · ${t.points} Punkte · ${t.goalsFor}:${t.goalsAgainst} Tore</p>`+
    stats(['Saison','Liga','Pl.','Pkt.','Tore','Erfolge'],[...a.seasons].reverse().map(s=>[
      s.season,s.league,s.rank,s.pts,`${s.gf}:${s.ga}`,[...(s.titles||[]),...(s.cups||[])].join(' · ')
    ])),{symbol:'cup'});
  const records=panel('Rekorde seit '+e(a.since),stats(['Rekord','Wert'],[
    ['Höchster Sieg',result(r.win)],['Höchste Niederlage',result(r.loss)],['Torreichstes Spiel',result(r.goals)],
    ['Zuschauerrekord',r.crowd?`${r.crowd.n.toLocaleString('de-DE')} · ${r.crowd.opp} · ${r.crowd.date}`:'–'],
    ['Längste Siegesserie',a.best.w],['Längste Serie ohne Niederlage',a.best.u],
    ['Rekordeinkauf',transfer(r.buy)],['Rekordverkauf',transfer(r.sell)],['Pflichtspiele',a.matches]
  ]),{symbol:'chart'});
  const players=panel('Spielerrekorde','<h3>Torschützen</h3>'+stats(['Spieler','Tore'],a.scorers.map(p=>[p.n,p.g]))+
    '<h3>Meiste Einsätze</h3>'+stats(['Spieler','Spiele'],a.appearances.map(p=>[p.n,p.a]))+
    '<h3>Vereinslegenden</h3>'+stats(['Spieler','Spiele','Tore'],a.legends.map(p=>[p.n,p.a,p.g])),{symbol:'team'});
  const stories=panel('Geschichten',(a.stories.length?[
    ['Alle',a.stories],['Große Momente',a.stories.filter(s=>s.big)],
    ['Diese Saison',a.stories.filter(s=>s.season===a.season)]
  ].map(([label,entries])=>`<details><summary>${label} (${entries.length})</summary>${entries.map(s=>
    `<article><h3>${e(s.title)}</h3><small>${e(s.date||s.season)}</small><p class="letter">${e(s.text)}</p></article>`
  ).join('')}</details>`).join(''):'<p>Noch keine Geschichten vorhanden.</p>'),{symbol:'file'});
  return seasons+grid(records,players)+stories;
}

export function moodPanel(detail=false){
  const groups=managerMood();
  if(!groups.length)return '';
  const signed=x=>(x>0?'+':'')+x.toLocaleString('de-DE');
  const body=groups.map(({key,label,value,text,log})=>{
    const last=log[0];
    const hint=last&&Number.isFinite(last.d)?'<small title="'+e(last.reason)+'">Impuls '+signed(last.d)+'</small>':'';
    const history=!detail?'':key==='squad'?'<p>Durchschnittliche Motivation des aktuellen Kaders.</p>':
      log.length?'<ul>'+log.map(l=>'<li>'+e(l.date?l.date.split('-').reverse().join('.')+' · ':'')+e(l.reason)+' <b>'+e(Number.isFinite(l.d)?signed(l.d):'')+'</b></li>').join('')+'</ul>':'<p>Noch keine Einträge.</p>';
    return '<div class="mood-item" data-mood="'+key+'"><div><b>'+label+'</b><strong>'+value.toLocaleString('de-DE')+' %</strong></div>'+
      '<div class="mood-track"><i style="background:'+(['Ultimatum','Fan-Proteste!','Verrissen'].includes(text)?'#ff856b':value<60?'#ffd267':'#88e636')+';width:'+value+'%"></i></div><div>'+e(text)+hint+'</div>'+(detail?history:last?.reason?'<small>'+e(last.reason)+'</small>':'')+'</div>';
  }).join('');
  return panel(detail?'Managerbewertung':'Stimmung','<div class="mood-grid">'+body+'</div>'+
    (detail?'<p>Impulse zeigen die protokollierten Einflüsse in Punkten. Grenzwerte und wöchentliche Anpassungen können die tatsächliche Änderung beeinflussen.</p>':''),
    {symbol:'chart',side:detail?'':link('Berichte ›','office/Berichte')});
}
