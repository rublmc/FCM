import {contractTerm} from './contracts-display.js';
import {core, matchOps, team} from './kernel.js';
import {strength,btn, crest, escape as e, flag, grid, icon, meter, moneyCell, panel, row, table} from './ui.js';

export const regions = {
  tactics:{lineup:'Spielfeld',bench:'Ersatzbank',stands:'Tribüne',approach:'Taktik',roles:'Spielerrollen',standards:'Standards',captain:'Kapitän',chemistry:'Eingespieltheit'},
  training:{upcoming:'Wochenübersicht',mode:'Trainingssteuerung',team:'Mannschaftswerte',week:'Wochenplan',report:'Trainingsbericht'},
  squad:{search:'Kadersuche',roster:'Spielerliste'}
};
export const view = {selected:null, editing:false, query:'', group:'ALL', sort:'pos', direction:1,  philosophy:null, arrows:false};
const number=(n,d=1)=>Number.isFinite(n)?Number(n.toFixed(d)).toLocaleString('de-DE'):'–';
const money=n=>new Intl.NumberFormat('de-DE',{style:'currency',currency:'EUR',maximumFractionDigits:0}).format(n||0);
const pbutton=p=>btn(flag(p.nationCode)+'<span>'+e(p.name)+'</span>','member:'+encodeURIComponent(p.id),{className:'text-button player-name'});
function select(label,action,options,value) {
  return `<label class="field">${e(label)}<select data-team="${e(action)}" title="${e(options.find(([id])=>String(id)===String(value))?.[1]||'')}">${options.map(([id,text])=>`<option value="${e(id)}" ${String(id)===String(value)?'selected':''}>${e(text)}</option>`).join('')}</select></label>`;
}
const choices=(label,action,values,value)=>select(label,action,Object.entries(values),value);
const check=(label,key,on)=>`<label class="toggle">${e(label)} <input type="checkbox" data-team="${e(key)}" ${on?'checked':''}></label>`;
const facts=items=>`<dl class="facts">${items.map(([a,b])=>`<dt>${e(a)}</dt><dd>${e(b??'–')}</dd>`).join('')}</dl>`;
const summary=items=>`<div class="summary">${items.map(([a,b,html])=>`<div${html?' class="summary-amount"':''}><span>${e(a)}</span><b>${html?b:e(b)}</b></div>`).join('')}</div>`;
const rosterSort={pos:'Position',rating:'Stärke',salary:'Gehalt',contract:'Vertragsrestlaufzeit',nation:'Nationalität'};
const rosterGroups=[['ALL','Alle'],['TW','Tor'],['DEF','Abwehr'],['MID','Mittelfeld'],['FWD','Angriff']];
export function filterRoster(root=document) {
  const count=root.querySelector('[data-roster-count]');
  const rows=[...root.querySelectorAll('[data-roster-name]')];
  let visible=0;
  for (const tr of rows) {
    tr.hidden=!tr.dataset.rosterName.toLocaleLowerCase('de').includes(view.query.trim().toLocaleLowerCase('de')) ||
      !team.positionMatches(tr.dataset.rosterPos,view.group);
    visible+=Number(!tr.hidden);
  }
  if (count) count.textContent=`${visible} von ${rows.length} Spielern`;
}
function arranged(route,blocks){
  return Object.keys(regions[route]).map(key=>blocks[key]||'').join('');
}
function squad(tab) {
  const roster=team.roster();
  const today=team.date();
  const avg=key=>roster.length?roster.reduce((sum,p)=>sum+p[key],0)/roster.length:0;
  const stats=summary([['Spieler',roster.length],['Ø Alter',number(avg('age'))],['Ø Stärke',number(avg('rating'))],['Kondition',number(avg('fitness'),0)+' %'],['Teamwert',moneyCell(roster.reduce((s,p)=>s+p.value,0)),true]]);
  const controls=`<div class="toolbar"><label class="search">${icon('search')}<input type="search" data-roster-query aria-label="Spieler suchen" value="${e(view.query)}" placeholder="Spieler suchen …"></label>${select('Position','group',rosterGroups,view.group)}${choices('Sortieren','sort',rosterSort,view.sort)}${btn(view.direction===1?'↑':'↓','sort-direction',{attrs:'aria-label="Sortierrichtung ändern"'})}</div><small data-roster-count></small>`;
  const order=(a,b)=>{
    const key=view.sort;
    let cmp;
    if (key==='pos') cmp=a.posOrder-b.posOrder;
    else if (key==='nation') cmp=a.nation.localeCompare(b.nation,'de');
    else if (key==='contract') cmp=Number(!a.contract)-Number(!b.contract)||(a.contract||0)-(b.contract||0);
    else cmp=(a[key]||0)-(b[key]||0);
    return cmp*view.direction || b.rating-a.rating || a.name.localeCompare(b.name,'de');
  };
  const labels=tab==='Verträge'?[['Rest','Vertragsrestlaufzeit'],'Gehalt','Wert']:tab==='Status'?[['Fit.','Fitness'],['Mor.','Moral'],'Status']:[['St.','Stärke'],['Fit.','Fitness'],['Kader','Nominierung']];
  const rows=roster.sort(order).map(p=>{
    const term=contractTerm(p.contract,today,team.annual());
    const remain=`<span class="contract-term ${term.tone}" ${term.end?`title="Vertragsende ${e(term.end)}"`:''}>${e(term.text)}</span>`;
    const values=tab==='Verträge'?[remain,moneyCell(p.salary),moneyCell(p.value)]:tab==='Status'?[number(p.fitness,0)+' %',p.morale+' %',p.status]:[strength(p.rating),number(p.fitness,0)+' %',p.selection+(p.captain?' · Kapitän':'')];
    return {attrs:`data-roster-name="${e(p.name)}" data-roster-pos="${e(p.pos)}"`,
      cells:[e(p.number),pbutton(p),e(p.pos),e(p.age),...(tab==='Verträge'?values:values.map(e))]};
  });
  const list=table(['Nr.','Spieler','Pos.',['Alt.','Alter'],...labels],rows,-1,{layout:tab==='Verträge'?'contracts':'roster'});
  return stats+arranged('squad',{search:panel('Kadersuche',controls,{symbol:'search'}),roster:panel(tab||'Kader',list,{symbol:'team'})});
}
export function playerDialog(id, notice='') {
  const p=team.profile(id);
  const title=p.name;
  const overview=`<div class="profile-club">${crest(p.crest)}<span>${e(p.club)} · ${flag(p.nationCode)} ${e(p.nation)} · Nr. ${e(p.number)}</span></div>`;
  const state=facts([
    ['Alter',p.age],['Geburtstag',p.birthday],...(p.generated?[['Herkunft','Generierter Nachwuchs']]:[]),['Entwicklung',p.development],['Positionen',p.positions.join(' / ')],['Stärke',strength(p.rating)],['Basis',number(p.base)],
    ['Potenzial',number(p.potential)],['Talent',p.talent],['Fitness',number(p.fitness,0)+' %'],['Form',number(p.form,2)],
    ['Moral',p.morale+' %'],['Status',[p.status,p.injuryReason,p.suspensionReason].filter(Boolean).join(' · ')],['Nominierung',p.selection+(p.captain?' · Kapitän':p.vice?' · Vize-Kapitän':'')],
    ['Vertrag bis',contractTerm(p.contract,team.date(),team.annual()).end],['Im Verein seit',p.clubSince],['Jahresgehalt',money(p.salary)],['Marktübliches Gehalt',money(p.expectedSalary)],['Marktwert',money(p.value)],['Eingewöhnung',number(p.chemistry,0)+' %']
  ]);
  const performance=facts([['Saisonspiele',p.apps],['Minuten',p.minutes],['Tore',p.goals],['Pokaltore',p.cupGoals],
    ['Länderspiele',p.caps],['Länderspieltore',p.intlGoals],['Vereinsspiele',p.clubApps],['Vereinstore',p.clubGoals],
    ['Gelbe Karten',p.yellows],['Zu-null-Spiele',p.cleanSheets],['Ø Note',p.grade]]);
  const progress=p.progress.map(([pos,current,target])=>`<p>${e(pos)} · ${e(current)} / ${e(target)} Spiele</p>`).join('');
  const talk=p.statusTalk;
  const conversation=(notice?'<p role="status">'+e(notice)+'</p>':talk.last?'<p>'+e(talk.last.text)+'</p>':'')+
    (talk.ok?p.choices.map(([key,label])=>btn(e(label),'talk-member:'+encodeURIComponent(id)+':'+key)).join(''):'<p>'+e(talk.reason)+'</p>');
  return [title,overview+state+panel('Leistung',performance,{symbol:'chart'})+
    panel('Entwicklung',facts(Object.entries(p.attributes).map(([k,v])=>[k,number(v)]))+progress+
      p.skills.map(([name,desc])=>`<p><b>${e(name)}</b> · ${e(desc)}</p>`).join('')+`<p><b>${e(p.trait[0])}</b> · ${e(p.trait[1])}</p>`,{symbol:'training'})+
    panel('Persönliches Gespräch',conversation,{symbol:'mail'})];
}
// Keep tactical coordinates untouched. Separate only intersecting shirt labels.
function shirtLayout(coords, live, players){
  const slots=[], placed=[];
  for(const {x,y,i} of coords.map((c,i)=>({...c,i})).sort((a,b)=>a.y-b.y)){
    const left=Math.max(10,Math.min(90,x));
    const player=players[i];
    const lines=Math.max(1,Math.ceil((player?.short.length||0)/5));
    const height=92+(lines-1)*12+Math.max(0,(player?.positions.length||1)-2)*11;
    let top=Math.max(height/2,46+y*4);
    for(const other of placed)if(Math.abs(other.x-left)<19.8)top=Math.max(top,other.top+(height+other.height)/2);
    slots[i]={x:left,top,height};
    placed.push(slots[i]);
  }
  // The extra live grade needs room. Scale the entire pitch instead of
  // displacing only players with neighbours in the same lane.
  const scale=live?1.23:1;
  const height=Math.max(...placed.map(s=>s.top+s.height/2))+4;
  for(const slot of slots) slot.top*=scale;
  return {slots,height:height*scale};
}
export function playerPositions(player,bench=false){
  return '<span class="player-positions"><strong>'+e(player.pos)+'</strong>'+
    (bench?'<i>':'')+player.positions.filter(pos=>pos!==player.pos).map(pos=>' <span>/ '+e(pos)+'</span>').join('')+(bench?'</i>':'')+'</span>';
}
export const reservePlayerName=p=>`<b>${e(p.number)}</b> <span>${e(p.short)}</span>`;
export function pitch(t,players,{selected=view.selected, editing=view.editing, arrows=view.arrows,
  action='pick-slot', draggable=!editing, status=new Map(), availability}={}) {
  const layout=shirtLayout(t.coords,Boolean(availability),t.lineup.map(id=>players.get(id)));
  const parts=t.coords.map(({x,y},i)=>{
    const p=players.get(t.lineup[i]);
    const kit=t.kits[i===0?1:0];
    const note=status.get(p?.id)||'';
    const fit=t.fit[i];
    const suitability=fit==='main'?'Hauptposition':fit==='second'?'Nebenposition':'Fremdposition';
    const mark=fit==='main'?'✓':fit==='second'?'◇':'!';
    const live=availability?.get(p?.id);
    const flag=live?.red?'🟥':live?.injured?'✚':live?.yellow?'🟨':p?.unavailable?'!':'';
    const label=[p?.name||'Freier Platz',p?.positions.join(' / ')||t.positions[i],p&&[t.positions[i],suitability,strength(t.effective[i],2)].join(' '),p&&'Fit. '+Math.round(live?.fitness??p.fitness)+' %',note].filter(Boolean).join(' · ');
    const sel=selected?.[0]==='pitch'&&selected[1]===String(i);
    const role=arrows?t.roles.find(r=>r.slot===i):null;
    return `<button class="shirt-player ${i===0?'keeper':''}" style="--x:${layout.slots[i].x}%;--y:${layout.slots[i].top}px;--kit:${kit.primary};--trim:${kit.trim};--number:${kit.number}" data-action="${action}:pitch:${i}" data-pitch-slot="${i}" draggable="${draggable&&Boolean(p)}" aria-label="${e(label)}" aria-pressed="${sel}" title="${e(label)}"><b>${e(p?.number??t.positions[i])}</b><span class="kit-label" data-fit="${fit}"><small class="shirt-name">${e(p?.short??t.positions[i])}</small>${p?`<small class="slot-strength"><span>${mark}${e(t.positions[i])}</span> ${strength(t.effective[i],2)}</small><small class="listed">${e(p.positions.join('/'))}</small><small>${fitness(live?.fitness??p.fitness,true)}</small>${live?.grade==null?'':'<small>Note '+number(live.grade)+'</small>'}`:''}</span>${flag?'<span class="kit-flag">'+flag+'</span>':''}${p?.armband?'<span class="armband">©</span>':''}${role?.role?`<small class="role-arrow">${role.duty==='attack'?'↑':role.duty==='hold'?'↓':role.duty==='press'?'↗':''}</small>`:''}</button>`;
  });
  return `<p class="fit-key">✓ Hauptposition · ◇ Nebenposition · ! Fremdposition<br>Einsatz und wirksame Stärke · darunter alle Positionen</p><div style="height:${layout.height}px" class="pitch team-pitch ${availability?'live-pitch':''} ${editing?'editing':''}"><div class="midline"></div><div class="circle"></div><div class="box upper"></div><div class="box lower"></div>${parts.join('')}</div>`;
}
export const benchHeader='<div class="bench-row bench-head"><span>Pos.</span><span>Nr.</span><span>Name</span><span>Neben</span><span>St.</span><span>Fit.</span></div>';
function fitness(value,label=false){
  const n=Math.round(value);
  return '<span class="condition" data-level="'+(n>=90?'high':n>=75?'medium':n>=50?'low':'critical')+'">'+(label?'Fit. ':'')+n+' %</span>';
}
export function benchCells(p,status,liveFitness){
  if(!p)return 'Freier Platz';
  return '<span class="reserve-name">'+reservePlayerName(p).replace('</span>',(p.armband?' ©':'')+'</span>')+'</span>'+playerPositions(p,true)+
    '<span class="bench-rating">'+strength(p.rating)+'</span><small>'+fitness(liveFitness??p.fitness)+'</small>'+
    (status||p.unavailable?'<span class="reserve-status">'+e(status||p.status)+'</span>':'');
}
function reserve(zone,key,p){
  const value=encodeURIComponent(key);
  const selected=view.selected?.[0]===zone&&view.selected[1]===value;
  return btn(benchCells(p),
    `pick-slot:${zone}:${value}`,{attrs:`draggable="${Boolean(p)}" aria-pressed="${selected}" aria-label="${e(p?.name||'Freier Platz')}"`,className:'reserve-player bench-row'});
}
function tactics(tab) {
  const t=team.tactics();
  const players=new Map(t.squad.map(p=>[p.id,p]));
  const selected=view.selected;
  const reserveTable=(zone,extra='')=>{
    const rows=zone==='bench'?t.bench.map((id,i)=>reserve(zone,String(i),players.get(id))):t.stands.map(p=>reserve(zone,p.id,p));
    return benchHeader+'<div class="reserves bench-table">'+rows.join('')+extra+'</div>';
  };
  let highlighted;
  if (selected) highlighted=selected[0]==='stands'?players.get(decodeURIComponent(selected[1])):players.get(t[selected[0]==='pitch'?'lineup':'bench'][Number(selected[1])]);
  const pickText=selected?`<div class="toolbar"><p>${e(highlighted?.name||'Freier Platz')} ausgewählt</p>${highlighted?pbutton(highlighted):''}${btn('Abbrechen','cancel-pick')}</div>`:'';
  const formation=select('Formation','tactic:formation',t.formations.map(f=>[f,f==='custom'?(t.customName||'Eigene Formation'):f]),t.formation);
  const mentality=choices('Mentalität','tactic:mentality',t.mentalities,t.mentality);
  const roles=t.roles.map(r=>choices(r.position+' · '+r.name,'role:'+r.slot,{'':'Standard',...r.options},r.role)+
    (r.role?choices('Anweisung','duty:'+r.slot,t.duties,r.duty):'')).join('');
  const defaults=choices('Spielphilosophie','philosophy',t.philosophies,view.philosophy||t.philosophy)+btn('Spielphilosophie anwenden','apply-philosophy');
  const approach=panel('Taktik',grid(mentality,choices('Einsatz','tactic:aggression',t.aggressionLevels,t.aggression),choices('Pressing','tactic:pressing',t.pressingLevels,t.pressing),defaults)+
    '<details><summary>Experteneinstellungen</summary>'+grid(...Object.entries(t.fields).map(([key,[label,opts,help]])=>
      '<div>'+choices(label,'field:'+key,opts,t.plan[key])+'<small>'+e(help)+'</small></div>'))+
    '</details><details><summary>Co-Trainer-Empfehlungen</summary>'+(t.advice.length?t.advice.map(n=>'<p>'+e(n)+'</p>').join(''):'<p>Kein unmittelbarer Konflikt.</p>')+'</details>',{symbol:'pitch'});
  const rolePanel=panel('Spielerrollen und Anweisungen',btn('Co-Trainer vergibt Rollen','tactic-action:autoRoles')+
    check('Rollen vor Pflichtspielen delegieren','preference:coRoles',t.delegateRoles)+check('Richtungen auf dem Spielfeld anzeigen','arrows',view.arrows)+'<div class="grid player-roles">'+roles+'</div>',{symbol:'team'});
  const name=id=>t.squad.find(p=>p.id===String(id))?.name||'–';
  const eligible=t.squad.map(p=>[p.id,p.name]);
  const standards=panel('Standards',t.standards.map(([key,label,id,auto])=>select(label,'standard:'+key,[['','Automatisch'+(auto?' · '+auto:'')],...eligible],id||'')).join(''),{symbol:'pitch'});
  const cap=panel('Kapitän',select('Kapitän','captain',eligible,t.captain.captainId)+
    select('Vize-Kapitän','vice',eligible,t.captain.viceId)+
    btn('Mannschaft wählen lassen','captain-vote')+
    (t.captain.vote?.ranking?.length?table(['Spieler','Stimmen'],t.captain.vote.ranking.slice(0,5).map(p=>[e(p.name),e(p.votes)])):'')+
    (t.captain.history?.length?table(['Ehemaliger Kapitän','Von','Bis'],t.captain.history.map(p=>[e(p.name),e(p.from||'–'),e(p.until)]),-1,{layout:'flow'}):'')+
    `<p>Kapitän ${e(name(t.captain.captainId))} · Vize ${e(name(t.captain.viceId))}</p>`,{symbol:'shield'});
  const f=matchOps.nationalFixture();
  if(f&&tab==='Aufstellung'){
    const fixture=panel('Länderspiel',`<p>${flag(f.homeCode)} ${e(f.home)} – ${e(f.away)} ${flag(f.awayCode)}</p>
      <p>${e(f.label)} · ${e(f.date)} · ${f.neutral?'Neutraler Ort':f.isHome?'Heimspiel':'Auswärtsspiel'}</p>`+
      '<div class="toolbar">'+btn('Anpfiff','match-go:normal',{primary:true})+
      btn('Nur Ergebnis','match-nat-fixture:simulate')+btn('Zurück','match-nat-fixture:back')+'</div>',{symbol:'pitch'});
    const lineup=panel('Startelf · '+t.status.onPitch+'/11',formation+
      btn('Beste Elf','tactic-action:auto')+pitch(t,players),{symbol:'pitch'});
    const bench=panel('Ersatzbank',reserveTable('bench'),{symbol:'team'});
    const stands=panel('Tribüne',reserveTable('stands'),{symbol:'team'});
    return fixture+pickText+'<div class="workspace team-workspace">'+lineup+bench+stands+'</div>';
  }
  const regionsOnPage = {
    lineup:panel('Startelf · '+t.status.onPitch+'/11',formation+
      '<div class="toolbar">'+btn('Beste Elf','tactic-action:auto')+btn('Eigene Formation','formation-edit')+'</div>'+
      check('Co-Trainer stellt vor Pflichtspielen auf','preference:coLineup',t.delegateLineup)+
      (view.editing?'<p>Feldposition mit Finger oder Maus verschieben. Der Torwart bleibt fest.</p>':'')+
      (!t.status.ok?'<p>'+e(t.status.reason||'Startelf unvollständig')+'</p>':'')+pitch(t,players),{symbol:'pitch'}),
    bench:panel('Ersatzbank · '+t.bench.filter(Boolean).length+'/'+t.bench.length,reserveTable('bench'),{symbol:'team'}),
    stands:panel('Tribüne · '+t.stands.length,reserveTable('stands',
      selected&&selected[0]!=='stands'?btn('Auf die Tribüne','pick-slot:stands:'):''),{symbol:'team'}),
    approach,roles:rolePanel,standards,captain:cap,
    chemistry:panel('Eingespieltheit',meter('Startelf',t.chemistry)+meter('Mannschaft',t.cohesion),{symbol:'team'})
  };
  const {lineup,bench,stands,chemistry}=regionsOnPage;
  const show=tab==='Standards'?{standards}:tab==='Kapitän'?{captain:cap}:tab==='Taktik'?{approach,roles:rolePanel,chemistry}:{lineup,bench,stands};
  return pickText+(tab==='Aufstellung'?'<div class="workspace team-workspace">'+arranged('tactics',show)+'</div>':arranged('tactics',show));
}
function training(tab) {
  const t=team.training();
  const units=Object.fromEntries(t.units.map(([k,label])=>[k,label]));
  const weekly=[1,2,3,4,5,6,0].map(day=>
    `<div class="training-day" ${day===t.today?'aria-current="date"':''}><b>${e(t.weekdays[day])}${day===t.today?' · Heute':''}</b>${choices('Vormittag','unit:'+day+'-am',units,t.plan[day]?.am||'frei')}${choices('Nachmittag','unit:'+day+'-pm',units,t.plan[day]?.pm||'frei')}</div>`).join('');
  if (tab==='Einheiten') return panel('Trainingseinheiten',t.units.map(([,label,desc,drain])=>`<p><b>${e(label)}</b> · ${e(desc)} · Belastung ${e(drain)}</p>`).join(''),{symbol:'training'});
  if (tab==='Spielerwerte') {
    const sorters={pos:'Position',bonus:'Stärkebonus',...Object.fromEntries(t.attributes)};
    const sort=sorters[view.trainSort]?view.trainSort:'pos';
    const players=t.players.sort((a,b)=>sort==='pos'?a.posOrder-b.posOrder:sort==='bonus'?b.bonus-a.bonus:b.values[sort]-a.values[sort]);
    return panel('Spielerwerte',choices('Sortieren','train-sort',sorters,sort)+
      table(['Spieler',...t.attributes.map(([,label,short])=>[short,label]),'Bonus'],players.map(p=>[
        `<div class="training-player">${pbutton(p)}<small>${e(p.pos)}</small></div>`,
        ...t.attributes.map(([key])=>number(p.values[key])),number(p.bonus,2)
      ]),-1,{layout:'training'})+
      '<p class="attribute-key">'+t.attributes.map(([,label,short])=>e(short)+' '+e(label)).join(' · ')+'</p>',{symbol:'team'});
  }
  const plan=panel('Wochenplan',(t.mode==='manual'?weekly+btn('Standardplan','train-action:default')+btn('Vorschlag Co-Trainer','train-action:copy'):'<p class="training-today">Heute · '+e(t.weekdays[t.today])+'</p><p>Der Co-Trainer plant abhängig vom Spielplan und der Frische.</p>'),{symbol:'calendar'});
  const upcoming=panel('Nächste Einheiten',t.upcoming.length?table(['Tag','Vormittag','Nachmittag'],t.upcoming.map(d=>[e(d.date),e(units[d.am]),e(units[d.pm])]),-1,{layout:'training-week'}):'<p>Vor der nächsten Begegnung ist kein Trainingstag angesetzt.</p>',{symbol:'calendar'});
  const mode=panel('Trainingssteuerung',choices('Planung','train:mode',{co:'Co-Trainer',manual:'Selbst planen'},t.mode),{symbol:'training'});
  const report=t.report;
  const reportPanel=panel('Trainingsbericht',report?`<p>${e(report.from)} – ${e(report.to)} · Frische ${e(report.fitBefore)} → ${e(report.fitAfter)} %</p>`+
    (report.vacation?'<p>Sommerpause</p>':facts(Object.entries(report.units||{}).map(([k,count])=>[units[k]||k,count])))+
    facts([['Taktik',report.team?.tactics?.join(' → ')],['Pressing',report.team?.pressing?.join(' → ')],['Standards',report.team?.standards?.join(' → ')]])+
    (report.skills||[]).map(x=>'<p>'+e(x)+'</p>').join(''):'<p>Für diese Karriere ist noch kein Trainingsbericht gespeichert.</p>',{symbol:'file'});
  const teamValues=panel('Mannschaftswerte','<p>Trainingswirkung '+number(t.efficiency*100,0)+' %</p>'+meter('Taktik',Math.round(t.team.tactics))+meter('Pressing',Math.round(t.team.pressing))+
    meter('Standards',Math.round(t.team.standards))+meter('Frische',Math.round(t.fitness)),{symbol:'chart'});
  if(tab==='Trainingsplan')return arranged('training',{mode,week:plan})+
    btn('Mannschaftstrainingsplan als geprüft bestätigen','reminder-review:training');
  return arranged('training',{upcoming,team:teamValues,report:reportPanel});
}
export const teamRoutes=['squad','tactics','training'];
export function teamPage(route,tab) {
  if (!core.current) return panel('Keine Karriere geöffnet',row('Neue Karriere','Verein auswählen','career','play')+row('Spielstand laden','Lokale Spielstände','load'));
  if (route==='squad') return squad(tab);
  if (route==='tactics') return tactics(tab);
  return training(tab);
}
