import {periods,overlaps,periodName} from './development.js';
import {core, team, matchOps, restOps} from './kernel.js';
import {pitch,benchHeader,benchCells} from './team.js';
import {strength,btn, clubLabel, crest, escape as e, exactEuro, flag, grid, icon, link, panel, row, table} from './ui.js';

export const matchRoutes=['prep','live','report','league','calendar','interview','career-block'];
const ui={competition:'',days:new Map(),month:null,report:0,pick:null,nation:'',nationalGroup:'',agendaType:''};
const choice=(label,key,items,value,attrs='')=>`<label class="field">${e(label)}<select data-match-change="${key}" ${attrs}>${items.map(([id,text])=>`<option value="${e(id)}" ${String(id)===String(value)?'selected':''}>${e(text)}</option>`).join('')}</select></label>`;
const options=(label,key,items,value,attrs)=>choice(label,key,Object.entries(items),value,attrs);
const advance=(label,kind='normal')=>btn(e(label),'match-go:'+kind,{primary:true,className:'wide',icon:'play'});
function result(m,status=''){
  if(!m)return status?'<p>'+e(status)+'</p>':'';
  const a=m.aggregate;
  const winner=m.winnerId===m.homeId?m.homeName:m.winnerId===m.awayId?m.awayName:null;
  const team=(name,image)=>`<div>${crest(image)}<b>${e(name)}</b></div>`;
  return `<div class="match"><div class="duel">${team(m.homeName,m.homeCrest)}<strong>${m.homeGoals==null?'VS':e(m.homeGoals)+' : '+e(m.awayGoals)}</strong>${team(m.awayName,m.awayCrest)}</div>
    ${a?`<p class="match-meta">Hinspiel ${a.firstHome}:${a.firstAway} · Rückspiel ${m.homeGoals}:${m.awayGoals} · Gesamt ${a.hg}:${a.ag}${winner?'<br>Weiter: '+e(winner):''}</p>`:''}
    ${status?'<p class="match-meta">'+e(status)+'</p>':''}</div>`;
}
let visibleRotation;
function prep(){
  const p=matchOps.prep(),club=core.snapshot(),t=team.tactics();
  visibleRotation=p.rotationToken;
  const next=p.fixture;
  let fixture=next?{homeName:club.name,awayName:next.opp,homeCrest:club.crest,awayCrest:next.crest}:null;
  if(fixture&&next.isHome===false) fixture={homeName:next.opp,awayName:club.name,homeCrest:next.crest,awayCrest:club.crest};
  const form=items=>items.map(r=>e(r.res)+' '+e(r.txt)).join(' · ')||'–';
  return panel(p.week?'Wochenplanung':'Nächstes Spiel',result(fixture,next?[next.label,next.date,next.time].filter(Boolean).join(' · '):'Kein Gegner angesetzt'),{symbol:'calendar'})+
    grid(panel('Taktische Hinweise',(p.warnings.length?p.warnings.map(w=>'<p>'+e(w)+'</p>').join(''):'<p>Keine Hinweise zur Aufstellung.</p>')+
      '<p>Formation '+e(t.formation)+' · Stärke '+strength(t.strength,2)+' · '+t.status.onPitch+'/'+t.status.required+'</p>'+
      link('Aufstellung und Taktik','tactics/Aufstellung',{icon:'pitch'}),{symbol:'pitch'}),
      panel('Formvergleich',`<p>${e(club.name)} · Platz ${e(p.rank||'–')}<br>${form(p.form)}</p>`+
      (p.opponent?`<p>${e(p.opponent.name)} · Platz ${e(p.opponent.rank||'–')}<br>${form(p.opponent.form)}</p><p>${e(p.opponent.style||'')} · ${e(next?.isHome?p.venue:p.opponent.stadium)}</p>`:''),{symbol:'chart'}))+
    (p.prediction?panel('Erwartete Aufstellung',`<p>${e(p.prediction.formation)} · Ø Stärke ${strength(p.prediction.strength,2)}</p>`+
      table(['Position','Spieler'],p.prediction.players.map(x=>[e(x.pos),e(x.name)])),{symbol:'team'}):'')+
    (p.rotations.length?panel('Rotation',p.rotations.map((r,i)=>'<label class="toggle"><span><b>'+e(r.pos)+' · '+e(r.outName)+' → '+e(r.inName)+'</b><br>Frische '+r.outFit+' % → '+r.inFit+' % · Belastung senken</span><input type="checkbox" data-rotation="'+i+'"></label>').join('')+
      '<div class="toolbar">'+btn('Alle auswählen','match-all')+btn('Keine auswählen','match-none')+'</div>'+btn('Auswahl übernehmen','match-rotation',{primary:true,attrs:'disabled'}),{symbol:'team'}):'')+
    (p.phase==='season'?panel('Vorbereitung',btn('Co-Trainer stellt auf','match-coach')+
      options('Pressing','prep-pressing',t.pressingLevels,t.pressing)+
      options('Vorbereitung künftig','prep-mode',{always:'Vor jedem Spiel',needed:'Bei Bedarf',co:'Co-Trainer'},p.prepMode),{symbol:'pitch'}):'')+
    advance(p.nextAction,p.confirmPrep?'prep':'normal');
}
function eventList(events,ownPerspective=true){
  return `<ol class="timeline real-ticker">${events.map(l=>{
    const goal=l.type==='goal'||l.type==='opp-goal';
    const kind=goal?(ownPerspective?(l.type==='goal'?'own':'against'):'neutral'):'';
    const text=String(l.text||'').replace(/<\/?strong>|<span class="tk-other">|<\/span>/g,'');
    if(!goal)return `<li><time>${e(l.minLabel||l.minute)}</time><span>${icon(l.type==='sub'?'arrows':'file')}</span><span>${l.club?'<small>'+e(l.club)+'</small>':''}${e(text)}</span></li>`;
    // The existing ticker text contains the real scorer and event-time score.
    // Keep the commentary, including assists, and distinguish shootout scores.
    const clean=text.replace(/^⚽\s*/u,'');
    const score=clean.match(/\s+(\(\d+\s*:\s*\d+\)|\d+\s*:\s*\d+)[.!]?\s*$/u);
    const description=score?clean.slice(0,score.index):clean;
    const label=kind==='own'?'Tor':kind==='against'?'Gegentor':'Tor';
    const club=l.club&&!description.toLocaleLowerCase('de-DE').includes(String(l.club).toLocaleLowerCase('de-DE'))?l.club:'';
    return `<li class="ticker-goal ticker-goal--${kind}"><time>${e(l.minLabel||l.minute)}</time><span class="ticker-ball" aria-hidden="true">⚽</span><span class="ticker-goal-content"><span class="ticker-goal-heading"><strong>${label}</strong>${score?`<strong class="ticker-goal-score">${e(score[1])}</strong>`:''}</span>${club?'<small>'+e(club)+'</small>':''}<span>${e(description)}</span></span></li>`;
  }).join('')}</ol>`;
}
function talks(live){
  if(!live.talk.length)return '';
  const key=live.phase==='HALFTIME'?'half':live.phase==='PREMATCH'?'pre':'ex';
  return panel(key==='half'?'Kabinenansprache':key==='pre'?'Ansprache vor dem Spiel':'Verlängerung',
    live.talk.map(t=>btn(`<span><b>${e(t.icon+' '+t.title)}</b><small>${e(t.desc)}</small></span>`,'match-control:'+key+':'+t.id,
        {className:'list-row',attrs:`aria-pressed="${live.selected===t.id}" ${(live.halfWaiting||key!=='ex'&&live.selected)?'disabled':''}`})).join('')+
    (live.halfWaiting?btn('Wiedergabe beenden','match-control:stop-audio'):''),
    {symbol:'mail'});
}
function tacticsLive(live){
  if(!live.match||live.phase==='FULLTIME')return '';
  const t=team.tactics();
  const name=id=>t.squad.find(p=>p.id===id)?.name||'Freier Platz';
  const sel=ui.pick?.fixture===live.fixtureKey?ui.pick:null;
  const availability=new Map(live.playerStatus);
  const players=new Map(t.squad.map(p=>[p.id,p]));
  const status=new Map(live.playerStatus.map(([id,p])=>[id,[
    p.yellow?'Gelb':'',p.red?'Platzverweis':'',
    p.injured?'Verletzt':'',p.subbed?'Ausgewechselt':'',p.unavailable?'Nicht verfügbar':'',
    p.grade==null?'':'Note '+p.grade.toLocaleString('de-DE',{minimumFractionDigits:1})
  ].filter(Boolean).join(' · ')]));
  const details=id=>[Math.round(availability.get(id)?.fitness??players.get(id)?.fitness)+' %',status.get(id)].filter(Boolean).join(' · ');
  const locked=live.phase!=='PREMATCH'&&live.subUsed>=live.maxSubs;
  const reserves=t.bench.map((id,i)=>{
    const p=players.get(id), state=availability.get(id);
    if(!p)return '<div class="reserve-empty">Freier Platz</div>';
    return btn(benchCells(p,status.get(id),state?.fitness),
      'match-pick:bench:'+i,{className:'reserve-player bench-row',attrs:`aria-label="Einwechseln: ${e(p?.name||'Freier Platz')} ${e(details(id))}" aria-pressed="${sel?.zone==='bench'&&sel.slot===String(i)}" ${!p||locked||state?.unavailable||state?.injured||state?.red||state?.subbed?'disabled':''}`});
  });
  const departed=live.playerStatus.filter(([,state])=>state.subbed||state.red).map(([id])=>
    `<li>${e(name(id))} · ${e(details(id))}</li>`).join('');
  return '<div class="live-team">'+panel('Spielfeld',pitch(t,players,{selected:sel?[sel.zone,sel.slot]:null,editing:false,arrows:false,
    action:'match-pick',draggable:false,status,availability})+
    (sel?`<div class="toolbar"><p>${e(name(sel.id))} ausgewählt</p>${btn('Abbrechen','match-cancel-pick')}</div>`:''),
    {symbol:'pitch'})+
    panel('Ersatzbank',`<p>${e(live.subUsed)} / ${e(live.maxSubs)} Wechsel</p>`+
     benchHeader+'<div class="live-reserves bench-table">'+reserves.join('')+'</div>'+
     (departed?'<ul>'+departed+'</ul>':''),
     {symbol:'arrows'})+
    panel('Live-Taktik',
    options('Formation','tactic:formation',Object.fromEntries(t.formations.map(f=>[f,f])),t.formation)+
    options('Mentalität','tactic:mentality',t.mentalities,t.mentality)+
    options('Pressing','tactic:pressing',t.pressingLevels,t.pressing)+
    options('Einsatz','tactic:aggression',t.aggressionLevels,t.aggression)+
    options('Spieltempo','tactic:tempo',t.fields.tempo[1],t.plan.tempo),
    {symbol:'pitch'})+'</div>';
}
function liveSection(title,id,open,content){
  const arrow=open?'▾':'▸';
  return '<section class="panel live-section"><h2>'+btn(
    '<span>'+e(title)+'</span><span aria-hidden="true">'+arrow+'</span>',
    'match-section:'+id,{attrs:'aria-expanded="'+open+'"'})+'</h2>'+
    (open?'<div class="live-section-content">'+content+'</div>':'')+'</section>';
}
function fixtureCells(m,score){
  const name=n=>'<td title="'+e(n)+'">'+e(n)+'</td>';
  const badge=src=>'<td>'+crest(src)+'</td>';
  const pens=m.pens;
  const shootout=typeof pens==='string'&&/^\d+:\d+$/.test(pens)?pens:
    Number.isFinite(pens?.h)&&Number.isFinite(pens?.a)?pens.h+':'+pens.a:'';
  const note=pens?'i. E. '+shootout:m.et?'n. V.':'';
  return '<tr>'+name(m.homeName)+badge(m.homeCrest)+'<td><span class="cell-value">'+score+'</span>'+
    (note?'<small>'+e(note)+'</small>':'')+'</td>'+badge(m.awayCrest)+name(m.awayName)+'</tr>';
}
function fixtureTable(rows,title='Ergebnis'){
  return '<div class="data-table fixtures"><table><colgroup><col><col class="badge-col"><col class="score-col"><col class="badge-col"><col></colgroup>'+
    '<thead><tr><th colspan="2">Heim</th><th>'+title+'</th><th colspan="2">Gast</th></tr></thead><tbody>'+rows.join('')+'</tbody></table></div>';
}
function liveCompetitionPanels(live){
  const conf=liveSection('Konferenz','conference',live.conferenceOpen,
    live.conference.length?fixtureTable(live.conference.map(m=>fixtureCells(m,e(m.homeGoals+':'+m.awayGoals)))):
      '<p>Keine weiteren Begegnungen.</p>');
  if(!live.liveTable?.length)return conf;
  const rows=live.liveTable;
  const tableContent=live.tableOpen?table(['#','Verein','Sp.','Diff.','Pkt.','Δ'],rows.map(r=>[
    e(r.rank),r.flag?'<span role="img" aria-label="'+e(r.name)+'" title="'+e(r.name)+'">'+flag(r.flag)+'</span>':crest(r.crest,r.name),e(r.played),e(r.gd),e(r.points),
    r.move?'<span class="'+(r.move>0?'live-rank-up':'live-rank-down')+'" aria-label="'+
      (r.move>0?'Aufstieg um ':'Abstieg um ')+Math.abs(r.move)+' Plätze">'+(r.move>0?'↑':'↓')+Math.abs(r.move)+'</span>':'–'
  ]),rows.findIndex(r=>r.own),{compact:true}):'';
  return conf+liveSection('Livetabelle','table',live.tableOpen,tableContent);
}
export function liveScore(live){
  if(!live)return '';
  return panel(live.label||'Live',`<div data-live-score>${result(live.match,live.minute)}${live.scorers}${live.decision}</div>`,{symbol:'pitch',classes:'scoreboard'});
}
function livePage(tab){
  const live=matchOps.live(tab);
  if(!live)return panel('Kein Spiel aktiv',link('Zur Spielvorbereitung','prep',{icon:'calendar'})+link('Spielauswertung','report',{icon:'chart'}),{symbol:'pitch'});
  const extraLabels={start:'Verlängerung starten',half:'Verlängerung fortsetzen',pens:'Elfmeterschießen starten'};
  const label=live.phase==='FULLTIME'?'Ergebnis übernehmen':live.phase==='HALFTIME'?'Zweite Halbzeit starten':live.phase==='PREMATCH'?'Anpfiff':
    extraLabels[live.extraBreak]||(live.pause?'Fortsetzen':'Pause');
  const skipLabel=live.phase==='FIRST_HALF'?'Bis zur Halbzeit':live.penalties?'Elfmeterschießen vorspulen':
    live.extraTime?(live.extraHalfDone?'Bis zum Ende der Verlängerung':'Bis zur Verlängerungspause'):'Bis zum Ende der regulären Spielzeit';
  const disabled=live.halfWaiting||live.phase==='HALFTIME'&&!live.kickHeading;
  const running=['FIRST_HALF','SECOND_HALF'].includes(live.phase);
  const editing=tab==='Aufstellungen';
  const control=editing&&live.phase!=='FULLTIME'
    ?panel('Spielsteuerung',btn('Zum Liveticker','tab:0',{primary:true,icon:'play'}),{symbol:'play'})
    :panel('Spielsteuerung',`<div class="toolbar">${btn(label,'match-control:toggle',{primary:true,attrs:disabled?'disabled':''})}${running&&!live.extraBreak?btn(skipLabel,'match-control:skip'):''}</div>`+
    (running?`<div class="toolbar">${[1,2,4].map(n=>btn(n+'×','match-control:speed:'+n,{attrs:`aria-pressed="${live.speed===n}"`})).join('')}${btn('Auto-Pause','match-control:auto-pause',{attrs:`aria-pressed="${live.autoPause}"`})}</div>`:''),
    {symbol:'play'});
  const score=liveScore(live);
  const kickoff=live.penalty?panel('Elfmeterschützen',[0,1,2,3,4].map(i=>choice((i+1)+'. Schütze','penalty:'+i,
    [['','Co-Trainer'],...live.penalty.map(p=>[p.id,p.name])],live.penaltyPick[i]||'')).join(''),{symbol:'pitch'}):'';
  const pauseInfo=live.pause&&live.reason?'<p>'+e(live.reason)+'</p>':'';
  const warning=live.alert?panel(e(live.alert.title),
    '<div role="alert"><small>'+e(live.alert.minute)+'</small><p><strong>'+e(live.alert.headline)+'</strong></p><p>'+e(live.alert.detail)+'</p></div>'+
    btn('Hinweis schließen','match-control:alert'),{symbol:'shield'}):'';
  const stats=panel('Spielstatistiken',live.stats||'<p>Vor dem Anpfiff liegen keine Spielwerte vor.</p>',{symbol:'chart'});
  let body;
  if(tab==='Aufstellungen'){
    body=tacticsLive(live)+(live.opponent.length?panel('Gegnerische Aufstellung',
      table(['Pos','Gegner'],live.opponent.map(r=>r.map(e))),{symbol:'team'}):'')+liveCompetitionPanels(live);
  }else if(tab==='Statistik')body=stats;
  else if(tab==='Spielverlauf')body=panel('Spielverlauf',eventList(live.events),{symbol:'mail'});
  else body=panel('Letzte Ereignisse',eventList(live.events.slice(0,8))+btn('Zum vollständigen Spielverlauf','tab:3'),{symbol:'mail'})+liveCompetitionPanels(live);
  return score+warning+control+pauseInfo+talks(live)+kickoff+body;
}
function reports(tab){
  const all=matchOps.reports();
  if(!all.length)return panel('Spielberichte','<p>Für diese Karriere ist noch kein Spielbericht gespeichert.</p>',{symbol:'file'});
  const selected=all[ui.report]||all[0];
  const selection=choice('Spielbericht','report',all.map((r,i)=>[i,[r.date,r.match?.homeName,r.match?.awayName].filter(Boolean).join(' · ')||r.label]),ui.report);
  const score=panel(selected.label,result(selected.match,selected.date)+selected.scorers+selected.decision+(selected.cancelled?'<p>'+e(selected.cancelled)+'</p>':''),{symbol:'pitch',classes:'scoreboard'});
  const data=tab==='Spielverlauf'?panel('Ereignisse',eventList(selected.events),{symbol:'mail'}):
    tab==='Spielerbewertungen'?panel(tab,table(['Spieler','Minuten','Note'],selected.grades.map(p=>[e(p.name),e(p.mins),e(p.label)])),{symbol:'chart'}):
    panel('Spielstatistiken',selected.stats||'<p>Keine Spielwerte erfasst.</p>',{symbol:'chart'});
  return selection+score+data;
}
function nationalSquad(){
  const n=restOps.national(ui.nation,ui.nationRosterGroup||'ALL');
  if(!n)return '';
  const pick=['ALL','SEL','TW','DEF','MID','FWD'].map((k,i)=>[k,['Alle','Nominiert','Tor','Abwehr','Mittelfeld','Angriff'][i]]);
  const controls=n.user?choice('Kaderfilter','nationRosterGroup',pick,ui.nationRosterGroup||'ALL')+
    choice('Taktik','national-tactic',[['off','Offensiv'],['bal','Ausgewogen'],['def','Defensiv']],n.tactic)+
    '<div class="toolbar">'+btn('Co-Trainer-Vorschlag','match-national:auto')+btn('Kader leeren','match-national:clear')+
    btn('Rücktritt','match-national:resign')+'</div>':'';
  const players=n.players.map(p=>[e(p.pos),flag(p.nat)+e(p.name),e(p.club),strength(p.rating),e(p.caps??'–'),
    e([p.eleven?'Startelf':'',p.injured?'Verletzt':''].filter(Boolean).join(' · ')),
    ...(n.user?[btn(p.selected?'Abwählen':'Nominieren','match-national:pick:'+encodeURIComponent(p.id),
       {attrs:!p.selected&&p.injured?'disabled':''})]:[])]);
  const offers=n.offers.map(o=>'<div class="list-row"><span>'+flag(o.nat)+e(o.name)+' · '+e(o.until)+'</span>'+
    btn('Annehmen','club:intl-accept:'+encodeURIComponent(o.nat))+btn('Ablehnen','club:intl-decline:'+encodeURIComponent(o.nat))+'</div>').join('');
  return panel('Nationalkader · '+e(n.name),'<p>'+e(n.manager||'Trainerstelle vakant')+
    (n.user?' · Vertrag bis '+e(n.user.untilYear)+' · '+n.selected+'/'+n.limit+' Spieler':'')+
    (n.formation?' · '+e(n.formation):'')+'</p>'+controls+
    (players.length?table(['Pos.','Spieler','Verein','St.','Ländersp.','Status',...(n.user?['Nominierung']:[])],players,-1,{layout:'records'}):'<p>Kein Kader berufen.</p>'),
    {symbol:'team'})+(offers?panel('Nationaltrainerangebote',offers,{symbol:'mail'}):'');
}
function national(){
  const n=matchOps.nationalCompetitions(ui.nation,ui.nationalGroup);
  if(!n)return panel('Nationalteams','<p>Für diese Karriere liegen noch keine Nationalmannschaftsdaten vor.</p>',{symbol:'cup'});
  const dataTable=(labels,rows)=>rows.length?table(labels,rows.map(r=>r.map(e)),-1,{layout:'flow'}):'<p>Keine Einträge vorhanden.</p>';
  const groupHeaders=['#','Nation','Sp.','Tore','Pkt.'];
  const q=n.qualifying;
  const qualification=q?panel(e(q.name),
    choice('Gruppe','nationalGroup',q.choices.map(g=>[g,'Gruppe '+g]),n.group)+dataTable(groupHeaders,q.table)+
    (q.fixtures.length?dataTable(['Heim','Gast'],q.fixtures):''),{symbol:'cup'}):'';
  const t=n.tour;
  const tournament=t?panel(e(t.name),'<p>Gastgeber: '+t.hosts.map(e).join(', ')+'</p>'+
      (t.winner?'<p>Turniersieger: '+e(t.winner)+'</p>':'')+
      (t.canPlay?'<div class="toolbar">'+
        (t.canPlayOwn?btn(e(t.nextStage)+' spielen','match-tournament:play',{primary:true}):'')+
        btn(t.canPlayOwn?'Rest simulieren':'Turnier simulieren','match-tournament:simulate')+'</div>':'')+
      t.groups.map(([group,rows])=>'<h3>Gruppe '+e(group)+'</h3>'+dataTable(groupHeaders,rows)).join('')+
      t.rounds.map(([round,day,rows])=>'<h3>'+e(round)+' · '+e(day)+'</h3>'+dataTable(['Heim','Ergebnis','Gast'],rows)).join('')+
      (t.scorers.length?'<h3>Torschützen</h3>'+dataTable(['Spieler','Nation','Tore'],t.scorers):''),{symbol:'cup'}):
    panel('Nächstes Turnier','<p>'+e(n.nextYear)+'</p>',{symbol:'cup'});
  return advance(matchOps.advanceLabel(),'normal')+panel('Länderspiele',choice('Nationalmannschaft','nation',n.choices,n.code)+
    '<h3>Abgeschlossen</h3>'+dataTable(['Datum','Heim','Ergebnis','Gast'],n.results.filter(r=>r[2]!=='–'))+
    '<h3>Bevorstehend</h3>'+dataTable(['Datum','Heim','Anstoß','Gast'],n.results.filter(r=>r[2]==='–')),{symbol:'calendar'})+
    nationalSquad()+grid(qualification,tournament,panel('Turnierhistorie',dataTable(['Turnier','Sieger','Zweiter'],n.history),{symbol:'cup'}),
      panel('Weltrangliste',dataTable(['#','Nation','Verband','Pkt.'],n.rankings),{symbol:'chart'}));
}
function league(tab){
  if(tab==='Nationalteams')return national();
  const c=matchOps.competitions(ui.competition,tab==='Wettbewerbe',tab);
  if(!c)return '';
  if(tab==='Wettbewerbe'){
    return panel('Eigene Wettbewerbe',c.summary.map(x=>`<div class="list-row"><span><b>${e(x.label)}</b><small>
      ${x.played} abgeschlossen · ${x.done?'Ausgeschieden':x.remaining+' angesetzt'}</small></span></div>`).join('')||
      '<p>Keine Teilnahme gespeichert.</p>',{symbol:'cup'});
  }
  const menu=panel('Wettbewerb',choice('Wettbewerb','competition',c.choices,c.id),{symbol:'cup'});
  if(tab==='Tabelle'){
    const standings=c.table.length?table(['#','Verein','Sp','Tore','Pkt'],c.table.map((v,i)=>[
      i+1,btn(clubLabel(v.name,v.crest),'match-club:'+encodeURIComponent(v.clubId),{className:'text-button'}),
      e(v.played),e(v.gf+':'+v.ga),e(v.points)]),-1,{layout:'flow'}):'<p>Dieser Wettbewerb wird ohne Tabelle gespielt.</p>';
    const scorers=c.scorers.length?table(['Spieler','Verein','Tore'],c.scorers.map(r=>r.map(e)),-1,{layout:'flow'}):
      '<p>Noch keine Torschützen erfasst.</p>';
    return menu+panel('Tabelle',standings,{symbol:'cup',classes:'standings'})+panel('Torschützen',scorers,{symbol:'pitch'});
  }
  const past=tab==='Ergebnisse', storageKey=JSON.stringify([tab,c.id]);
  const selected=c.days.find(d=>d.key===ui.days.get(storageKey))||(past?c.days.at(-1):c.days[0]);
  const rows=selected?.matches.map(m=>fixtureCells(m,
    past?btn(e(m.homeGoals+':'+m.awayGoals),'match-result:'+encodeURIComponent(c.id)+':'+encodeURIComponent(m.key),
      {className:'text-button',attrs:`aria-label="Spielbericht ${e(m.homeName)} – ${e(m.awayName)} ${e(m.homeGoals+':'+m.awayGoals)}"`}):
      e(m.kickoffTime||'–')));
  const body=selected?choice('Spieltag oder Runde','day',c.days.map(d=>[d.key,[d.label,d.date].filter(Boolean).join(' · ')]),selected.key,
    `data-day-view="${e(storageKey)}"`)+fixtureTable(rows,past?'Ergebnis':'Anstoß'):
    `<p>${past?'Keine abgeschlossenen Begegnungen.':'Keine bevorstehenden Begegnungen angesetzt.'}</p>`;
  return menu+panel(tab,body,{symbol:'calendar'});
}
function breakPlanner(){
  const p=matchOps.breakCalendar();
  if(!p)return '';
  const c=p.weeks.map(w=>'<div class="list-row"><span><b>'+e(w.label)+'</b><small>'+e(w.booking?.title||w.summary||'')+'</small></span>'+
    (w.completed?'':w.booking?btn('Stornieren','match-break:cancel:'+w.week):
      btn('Buchen','match-booking:'+w.week))+'</div>').join('');
  const camps=p.camps.map(c=>'<div class="list-row"><span><b>'+e(c.title)+'</b><small>'+e(c.startISO)+' – '+e(c.endISO)+'</small></span>'+
    (c.status==='booked'?btn('Stornieren','match-break:cancel-camp:'+encodeURIComponent(c.id)):'')+'</div>').join('');
  return panel(p.winter?'Winterpause planen':'Saisonvorbereitung planen',c+camps+
    btn('Trainingslager buchen','match-booking:camp')+btn('Automatisch planen','match-break:auto'),{symbol:'calendar'});
}
function bookingDialog(week,category){
  const b=matchOps.breakCalendar();
  if(!b)return '';
  const slot=b.weeks.find(w=>w.week===+week);
  const items=b.options[category];
  const field=(label,key,opts,initial)=>choice(label,'booking-'+key,opts,initial);
  const cost=n=>Number(n||0).toLocaleString('de-DE',{style:'currency',currency:'EUR',maximumFractionDigits:0});
  return field('Kategorie','category',week==='camp'?[['camp','Trainingslager']]:[['friendly','Testspiel'],['event','Vereinsveranstaltung']],category)+
    field('Angebot','template',items.map((v,i)=>[i,v.title+' · '+cost(v.cost)+(category==='camp'?' / 7 Tage':'')]),0)+
    (category==='camp'?
      field('Start','start',b.starts.map(d=>[d,d]),b.starts[0])+field('Dauer','duration',b.durations.map(d=>[d,d+' Tage']),7)+
      field('Schwerpunkt','focus',Object.entries(b.focus).map(([k,v])=>[k,v.label]),'kondition')+
      field('Intensität','intensity',Object.entries(b.intensity).map(([k,v])=>[k,v.label]),'normal'):
      field('Tag','dow',slot.dates,slot.dates[0]?.[0])+
      (category==='friendly'?field('Spielort','venue',[['home','Heimspiel'],['away','Auswärtsspiel']],'home')+
        field('Ablauf','live',[['1','Live spielen'],['0','Simulieren']],'1'):''))+
    btn('Verbindlich buchen','match-book-confirm:'+week,{primary:true,attrs:(!items.length||(category==='camp'?!b.starts.length:!slot.dates.length))?'disabled':''});
}
function seasonalFanCalendar(){
  const fans=matchOps.seasonFanEvents();
  if(!fans)return '';
  return panel('Fanveranstaltungen der Saison','<p>Fan-Stimmung · '+e(fans.mood)+' %</p>'+
    fans.events.map(event=>'<div class="list-row"><span><b>'+e(event.title)+'</b><small>'+e(event.desc)+'</small>'+
      '<small>Kosten '+exactEuro(event.cost)+(event.revenue?' · Erlöse '+exactEuro(event.revenue):'')+'</small>'+
      (event.reason?'<small>'+e(event.reason)+'</small>':'')+(event.done?'<small>'+event.done+' × durchgeführt</small>':'')+'</span>'+
      btn(event.booked?'Stornieren':'Buchen','match-fan:'+event.id+':'+(event.booked?'cancel':'book'),
        {attrs:event.reason?'disabled':''})+'</div>').join(''),{symbol:'calendar'});
}
const labels=['Spielbetrieb','Training','Verein','Persönlich','Bildung','Fristen & Finanzen'];
const slots=periods.map(([id,label,a,b])=>[id,label+' · '+String(a).padStart(2,'0')+'–'+b+' Uhr']);
const timeLabel=a=>a.slots?a.slots.map(periodName).join(' + '):periodName(a.slot);
let selectedDay,weekOffset=0,slot='pm';
function calendar(tab){
 const m=matchOps.calendar(ui.month?.year,ui.month?.month),today=m.today;
 const hidden=core.profile().hiddenDates||[];
 const visible=d=>d.list.filter(a=>!hidden.includes(a.group));
 const entries=d=>visible(d).map(a=>'<p class="appointment c'+a.group+'">'+(timeLabel(a)?timeLabel(a)+' · ':'')+e(a.text)+'</p>').join('');
 const filters='<details class="panel"><summary class="panel-heading">Kategorien einblenden</summary>'+labels.map((n,i)=>'<label class="toggle appointment c'+i+'">'+n+'<input type="checkbox" data-match-change="filter:'+i+'" '+(hidden.includes(i)?'':'checked')+'></label>').join('')+'</details>';
 const common='<div class="toolbar">'+btn('Heute','match-today')+btn('Veranstaltung vereinbaren','match-day:'+shift(today,1),{primary:true})+'</div>'+filters;
 const dateTitle=new Intl.DateTimeFormat('de-DE',{month:'long',year:'numeric'}).format(new Date(m.year,m.month,1));
 const controls=key=>btn('‹',key+':-1',{attrs:'aria-label="Zurückblättern"'})+btn('›',key+':1',{attrs:'aria-label="Weiterblättern"'});
 const planner=breakPlanner()+seasonalFanCalendar();
 const run=m.lastRun;
 const last=run?panel('Letzter Tagesablauf',run.days.map(d=>'<h3>'+e(d.iso)+'</h3><ul>'+d.items.map(i=>'<li>'+e(i.text)+'</li>').join('')+'</ul>').join(''),{symbol:'clock'}):'';
 if(tab==='Woche'){
  const first=shift(today,weekOffset*7),months=new Map();
  const body=Array.from({length:7},(_,i)=>{
   const date=shift(first,i),key=date.slice(0,7);
   if(!months.has(key))months.set(key,matchOps.calendar(+key.slice(0,4),+key.slice(5)-1));
   const d=months.get(key).days[+date.slice(8)-1];
   return '<div class="week-row"><b>'+date+'</b>'+entries(d)+'<div class="halves">'+periods.map(([k,label])=>{
    const busy=d.list.some(a=>overlaps(a,k));
    return btn(label+'<br><small>'+(busy?'Belegt · prüfen':date<=today?'Ansehen':'Planen')+'</small>','match-day:'+date+':'+k);
   }).join('')+'</div></div>';
  }).join('');
  return common+panel('Sieben Tage',body,{side:controls('match-week')})+last;
 }
 if(tab==='Termine'){
  const days=m.days.concat(matchOps.calendar(m.year,m.month+1).days).filter(d=>d.date>=today&&visible(d).length);
  return common+panel('Liste ab '+dateTitle,days.map(d=>'<div class="week-row">'+btn(d.date,'match-day:'+d.date)+entries(d)+'</div>').join('')||'<p>Keine Termine im gewählten und folgenden Monat.</p>',{side:controls('match-month')})+planner;
 }
 const current=m.days.find(d=>d.date===selectedDay)||m.days.find(d=>d.today)||m.days[0];
 const days=['Mo','Di','Mi','Do','Fr','Sa','So'].map(day=>'<small>'+day+'</small>').join('')+
  '<span></span>'.repeat(m.offset)+m.days.map(d=>btn(d.day+'<span class="dots">'+[...new Set(visible(d).map(a=>a.group))].map(i=>'<i class="c'+i+'"></i>').join('')+'</span>','match-day:'+d.date,{attrs:d.today?'aria-current="date"':''})).join('');
 return common+grid(panel(dateTitle,'<div class="month-grid">'+days+'</div>',{side:controls('match-month')}),
  panel(current.date,(entries(current)||'<p>Keine eingeblendeten Termine.</p>')+btn('Tag öffnen','match-day:'+current.date)))+
  advance(matchOps.advanceLabel())+planner+last;
}
function shift(day,n){return new Date(Date.parse(day)+n*86400000).toISOString().slice(0,10)}
function interview(){
  const i=matchOps.interview();
  if(!i)return '';
  const body=i.done?btn('Interview abschließen','match-interview'):
    i.picked!==null?'<p>'+e(i.reaction)+'</p>'+btn('Weiter','match-interview'):
      (i.choices||[]).map((text,n)=>row(e(text),'','match-interview:'+n,'mail')).join('');
  return panel('Pressekonferenz','<p>'+e(i.reporter)+'</p><h3>'+e(i.question)+'</h3>'+body,{symbol:'mail'});
}
export function matchPage(route,tab){
  if(!core.current)return panel('Keine Karriere geöffnet',row('Neue Karriere','Verein auswählen','career','play')+row('Spielstand laden','Lokale Spielstände','load'));
  if(route==='prep')return prep();
  if(route==='live')return livePage(tab);
  if(route==='report')return reports(tab);
  if(route==='league')return league(tab);
  if(route==='calendar')return calendar(tab);
  if(route==='interview')return interview();
  const career=matchOps.careerOffers();
  return panel('Trainervertrag',(career.block?'<p>'+e(career.block)+'</p>':'')+
    career.offers.map(o=>`<div class="list-row"><span><b>${e(o.name)}</b><small>${e(o.league)} · ${e(o.years)} Jahr(e) · ${e(o.salary)} · ${e(o.goal)}</small><small>${e(o.reason||"")}</small></span>${btn('Annehmen','match-offer:'+encodeURIComponent(o.id),{attrs:career.block?'disabled':''})}</div>`).join('')||'<p>Keine Angebote verfügbar.</p>',{symbol:'shield'});
}
export function connectMatch({show,refresh}){
  let agendaDate, bookingWeek;
  function showDay(iso) {
    const [year,month]=iso.split('-').map(Number);
    const day=matchOps.calendar(year,month-1).days.find(d=>d.date===iso);
    if(!day)return;
    selectedDay=iso;
    const agenda=matchOps.calendarAgenda(iso,slot,ui.agendaType);
    const selected=agenda.types.find(t=>t.key===ui.agendaType);
    const typePicker=choice('Terminart','agendaType',[['','Auswählen'],...agenda.types.map(t=>[t.key,t.label])],ui.agendaType);
    const actions=agenda.blocked?'<p>'+e(agenda.blocked)+'</p>':choice('Zeitfenster','slot',slots,slot)+typePicker+(selected?
      '<p>'+e(selected.desc)+'</p><p>'+e(selected.participants)+(selected.sub?' · Vertretung im Training durch '+e(selected.sub):'')+'</p>'+
      '<p>Bei Durchführung · '+exactEuro(selected.cost)+' · Absage vorher kostenlos</p>'+
      (selected.blocked?'<p>'+e(selected.blocked)+'</p>'+btn('Alternativtermin suchen','match-suggest'):
        (selected.targets?choice('Person','agenda-target',[['','Auswählen'],...selected.targets],''):'')+
        btn('Termin bestätigen','match-agenda-add:'+iso,{primary:true,attrs:selected.targets&&!selected.targets.length?'disabled':''})):'');
    show('Termine · '+iso,day.list.map(a=>'<p class="appointment c'+a.group+'">'+e((timeLabel(a)||labels[a.group])+' · '+a.text)+'</p>').join('')+
      agenda.editable.map(([id,label,time])=>'<p>'+e(label)+'</p>'+btn('Verschieben','match-move:'+encodeURIComponent(id)+':'+time)+btn('Absagen','match-agenda-remove:'+encodeURIComponent(id))).join('')+actions+
      '<div class="toolbar">'+link('Weiterbildung','manager/Trainerlehrgänge')+link('Personal','market/Personal')+'</div>');
  }
  document.addEventListener('change',ev=>{
    const ctrl=ev.target;
    if(ctrl.hasAttribute('data-rotation')){
      document.querySelector('[data-action=match-rotation]').disabled=!document.querySelector('[data-rotation]:checked');return;
    }
    if(!ctrl.dataset.matchChange)return;
    const [key,field]=ctrl.dataset.matchChange.split(':');
    switch(key){
      case 'filter':{
        const hidden=new Set(core.profile().hiddenDates||[]);
        if(ctrl.checked)hidden.delete(+field);else hidden.add(+field);
        core.preference('hiddenDates',[...hidden]).then(()=>{refresh();document.querySelector('#content details').open=true}).catch(err=>show('Filter',e(err.message)));return;
      }
      case 'slot':slot=ctrl.value;showDay(agendaDate);return;
      case 'agenda-target':return;
      case 'booking-category':show('Termin buchen',bookingDialog(bookingWeek,ctrl.value));return;
      case 'agendaType':ui.agendaType=ctrl.value;showDay(agendaDate);return;
      case 'nation':ui.nation=ctrl.value;ui.nationalGroup='';restOps.nationalAction('follow',ctrl.value);break;
      case 'nationRosterGroup':ui.nationRosterGroup=ctrl.value;break;
      case 'national-tactic':restOps.nationalAction('tactic',ctrl.value);break;
      case 'nationalGroup':ui.nationalGroup=ctrl.value;break;
      case 'prep-pressing':team.tactic('pressing',ctrl.value);break;
      case 'prep-mode':core.preference('matchPrep',ctrl.value).then(refresh);return;
      case 'tactic':matchOps.tactic(field,ctrl.value);return;
      case 'penalty':matchOps.pickPenalty(field,ctrl.value);return;
      case 'competition':ui.competition=ctrl.value;break;
      case 'day':ui.days.set(ctrl.dataset.dayView,ctrl.value);break;
      case 'report':ui.report=ctrl.value;break;
    }
    refresh();
  });
  return action=>{
    const [key,arg,val]=action.split(':');
    if(!key.startsWith('match-'))return false;
    try {
      switch(key){
        case 'match-club': {
          const club=matchOps.competitionClub(decodeURIComponent(arg));
          if(club)show(club.name,crest(club.crest,club.name)+(club.league?'<p>'+e(club.league)+'</p>':'')+
            (club.players.length?table(['Pos.','Spieler','Alter'],club.players.map(p=>[e(p.pos),flag(p.nation)+e(p.name),e(p.age)]),-1,{layout:'flow'}):
              '<p>Für diesen Verein ist kein Kader gespeichert.</p>'));
          break;
        }
        case 'match-result': {
          const report=matchOps.competitionResult(decodeURIComponent(arg),decodeURIComponent(val));
          if(report)show('Spielbericht',result(report.match)+report.decision+eventList(report.events,report.archived)+
            (report.archived?'':'<p>Diese Ansicht zeigt die gespeicherten Spielereignisse.</p>')+
            (report.events.length?'':'<p>Keine Einzelereignisse gespeichert.</p>'));
          break;
        }
        case 'match-nat-fixture':matchOps.nationalFixtureAction(arg);break;
        case 'match-go':matchOps.advance(arg).catch(err=>show('Spielbetrieb','<p>'+e(err.message)+'</p>'));break;
        case 'match-coach':matchOps.coachLineup();break;
        case 'match-offer':
          if(confirm('Den Trainervertrag annehmen?'))matchOps.acceptOffer(decodeURIComponent(arg)).catch(err=>show('Trainervertrag','<p>'+e(err.message)+'</p>'));
          break;
        case 'match-all':case 'match-none':
          document.querySelectorAll('[data-rotation]').forEach(x=>x.checked=key==='match-all');
          document.querySelector('[data-action=match-rotation]').disabled=key!=='match-all';break;
        case 'match-rotation':matchOps.rotation(visibleRotation,Array.from(document.querySelectorAll('[data-rotation]:checked'),x=>+x.dataset.rotation));refresh();break;
        case 'match-national':
          if(!['resign','clear'].includes(arg)||confirm(arg==='resign'?'Als Nationaltrainer zurücktreten?':'Nationalkader leeren?')){
            restOps.nationalAction(arg,decodeURIComponent(val||''));refresh();
          }
          break;
        case 'match-tournament':matchOps.tournament(arg);break;
        case 'match-control':matchOps.control(arg,val);break;
        case 'match-section':{
          const key=arg==='conference'?'liveConferenceOpen':arg==='table'?'liveTableOpen':null;
          if(key)core.preference(key,core.profile()[key]===false).then(refresh).catch(error=>show('Anzeige', '<p>'+e(error.message)+'</p>'));
          break;
        }
        case 'match-cancel-pick':ui.pick=null;refresh();break;
        case 'match-pick': {
          const live=matchOps.live('Aufstellungen');
          if(!live?.match||live.phase==='FULLTIME'||!['bench','pitch'].includes(arg)||!/^\d+$/.test(val))break;
          const t=team.tactics();
          const slots=zone=>zone==='pitch'?t.lineup:t.bench;
          if(Number(val)>=slots(arg).length)break;
          const state=new Map(live.playerStatus);
          const id=slots(arg)[Number(val)];
          const available=id=>id&&!['injured','red','subbed','unavailable'].some(flag=>state.get(id)?.[flag]);
          if(arg==='bench'&&(!available(id)||live.phase!=='PREMATCH'&&live.subUsed>=live.maxSubs))break;
          const first=ui.pick;
          const next={fixture:live.fixtureKey,zone:arg,slot:val,id};
          ui.pick=null;
          if(!first||first.fixture!==live.fixtureKey||first.id!==slots(first.zone)[Number(first.slot)])ui.pick=next;
          else if(first.zone!==arg){
            const pitch=arg==='pitch'?next:first;
            const bench=arg==='bench'?next:first;
            if(available(bench.id))matchOps.sub(pitch.slot,bench.slot);
          }else if(first.slot!==val){
            if(arg==='pitch')matchOps.swapLiveSlots(Number(first.slot),Number(val));
            else ui.pick=next;
          }
          refresh();break;
        }
        case 'match-interview':matchOps.interviewAction(arg);break;
        case 'match-month': {
          const m=matchOps.calendar(ui.month?.year,ui.month?.month),d=new Date(m.year,m.month+Number(arg),1);
          ui.month={year:d.getFullYear(),month:d.getMonth()};refresh();break;
        }
        case 'match-plan-fan':{
          const day=matchOps.planFanDay();
          slot=day.slot;agendaDate=day.iso;ui.agendaType=day.type;showDay(day.iso);break;
        }
        case 'match-today':ui.month=null;selectedDay=null;weekOffset=0;refresh();break;
        case 'match-week':weekOffset+=Number(arg);refresh();break;
        case 'match-day':
          agendaDate=arg;slot=val||'pm';ui.agendaType='';showDay(arg);break;
        case 'match-suggest':{
          const next=matchOps.suggest(ui.agendaType,slot);
          if(!next)throw Error('Kein geeigneter Termin in den nächsten sechs Wochen.');
          [agendaDate,slot]=next;showDay(agendaDate);break;
        }
        case 'match-move':
          show('Verschieben','<label class="field">Datum<input type="date" id="new-day" value="'+agendaDate+'"></label>'+choice('Zeitfenster','agenda-target',slots,val)+btn('Verschiebung bestätigen','match-moved:'+arg));break;
        case 'match-moved':{
          const date=document.querySelector('#new-day').value;
          slot=document.querySelector('[data-match-change=agenda-target]').value;
          matchOps.reschedule(decodeURIComponent(arg),date,slot);
          agendaDate=date;showDay(date);refresh();break;
        }
        case 'match-booking':
          bookingWeek=arg;
          if(arg!=='camp')matchOps.openFriendlyCalendarOffers();
          show('Termin buchen',bookingDialog(arg,arg==='camp'?'camp':'friendly'));break;
        case 'match-book-confirm': {
          const values=Object.fromEntries([...document.querySelectorAll('#dialog [data-match-change^="booking-"]')]
            .map(el=>[el.dataset.matchChange.slice(8),el.value]));
          if(matchOps.bookCalendarActivity({...values,week:arg})){document.querySelector('#dialog').close();refresh();}
          break;
        }
        case 'match-break':
          if(arg==='auto'||confirm('Buchung stornieren?')){matchOps.breakAction(arg,decodeURIComponent(val||''));refresh();}
          break;
        case 'match-agenda-add': {
          const target=document.querySelector('[data-match-change=agenda-target]')?.value;
          if(target===''){show('Termin','<p>Bitte zuerst eine Person auswählen.</p>');break;}
          if(matchOps.addAgenda(arg,ui.agendaType,target,slot)){ui.agendaType='';refresh();showDay(arg);}
          break;
        }
        case 'match-fan':
          if(val!=='cancel'||confirm('Fanveranstaltung stornieren?')){matchOps.seasonFanAction(val,arg);refresh();}
          break;
        case 'match-agenda-remove':
          if(confirm('Termin absagen?')){matchOps.removeAgenda(decodeURIComponent(arg));refresh();showDay(agendaDate);}
          break;
        case 'match-celebrate':matchOps.dismissCelebration();break;
      }
    } catch(err){show('Spielbetrieb','<p>'+e(err.message)+'</p>')}
    return true;
  };
}

export {ui as matchView};
