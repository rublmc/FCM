import {reminderKinds,dayIntervals,monthIntervals} from './manager-reminders.js';
import {moodPanel,officeReports,pressReports,clubArchive} from './office.js';
import {matchOps} from './kernel.js';
import {updateNotice} from './app-update.js';
import {core} from './kernel.js';
import {btn,link,grid,panel,tile,table,row,icon,crest,stadiumGraphic,moneyCell,escape as e} from './ui.js';

export function notification(count){
  const update=updateNotice();if(update&&!update.later)count++;
  return `<a class="icon-button notification" href="#office/Nachrichten" aria-label="${count} ungelesene Nachrichten">${icon('mail')}${count?`<sup aria-hidden="true">${count>99?'99+':count}</sup>`:''}</a>`;
}

export function clubbar(g){
  return g?`<section class="clubbar"><div>${crest(g.crest)}<span><b>${e(g.name)}</b><small>${e(g.league)}</small><small class="game-date">${e(g.date)}</small></span></div><div>${icon('calendar')}<span><small>Saison</small><b>${e(g.season)}</b></span></div><div>${icon('pitch')}<span><small>Spieltag</small><b>${e(g.day)} / ${e(g.total)}</b></span></div></section>`:'';
}
function stadium(s){
  const photo=core.stadiumPhoto();
  if(photo)return `<figure class="stadium-art individual-stadium"><img src="${e(photo)}" alt="${e(s.name)}" decoding="async"></figure>`;
  const art=stadiumGraphic({...s,name:e(s.name)},true);
  return s.image?art.replace('<svg ',`<img class="venue" src="${e(s.image)}" alt=""><svg `):art;
}
function next(g){
  const f=g.next;
  if(!f)return '<p>Keine Begegnung angesetzt.</p>';
  const team=(src,name)=>{
    const initials=String(name).trim().split(/\s+/).slice(0,3).map(word=>Array.from(word)[0]||'').join('').toUpperCase();
    return `<div>${crest(src,name)}${src?'':`<small class="fixture-initials" aria-hidden="true">${e(initials)}</small>`}</div>`;
  };
  const pair=[team(g.crest,g.name),team(f.crest,f.opp)];
  if(f.isHome===false)pair.reverse();
  return `<div class="match"><small>${e(f.label)}</small><div class="duel">${pair.join('<strong>VS</strong>')}</div>
    <div class="match-meta">${icon('calendar')} ${e(f.date)} ${f.time?icon('clock')+e(f.time):''}</div></div>`+link('Spielvorbereitung ›','prep',{primary:true});
}
let group='all';
export function selectInbox(value){group=value}
function systemMail(){
  const m=updateNotice();
  if(!m)return '';
  return '<section class="setup" id="update-mail"><small>System · '+e(m.date)+'</small><h3>Neues Spielupdate verfügbar</h3>'+
    '<p>Eine neue Version des FC MANAGER 27 steht zum Download bereit.</p>'+
    '<p>Installiert: '+e(core.release)+'<br>Verfügbar: '+e(m.version)+' · Build '+e(m.build)+'</p>'+
    '<ul>'+m.changes.map(text=>'<li>'+e(text)+'</li>').join('')+'</ul>'+
    '<p>Spielstände und Pakete bleiben erhalten. Erstelle zur Sicherheit ein JSON-Backup. Nach dem Speichern startet das Spiel neu.</p>'+
    btn('Jetzt aktualisieren','app-install',{primary:true})+(m.later?'<small>Auf später verschoben</small>':btn('Später aktualisieren','app-later'))+'</section>';
}
function mailbox(g){
  const counts=new Map(),important=[],others=[];
  for(const m of g.messages){
    if(!m.read)counts.set(m.group,(counts.get(m.group)||0)+1);
    if(group==='all'||group===m.group){
      const pinned=!m.read&&m.action&&m.action!=='newspaper';
      (pinned?important:others).push(m);
    }
  }
  const sorted=important.concat(others);
  const filters=Object.entries({all:{label:'Alle'},...g.groups}).map(([id,{label}])=>{
    const unread=id==='all'?g.unread:counts.get(id)||0;
    return btn(e(label)+(unread?' ('+unread+')':''),'mail-filter:'+id,{attrs:'aria-pressed="'+(group===id)+'"'});
  });
  return '<div class="toolbar mail-groups">'+filters.join('')+'</div><div class="toolbar">'+
    (g.unread?btn('Alle als gelesen','mark-read',{icon:'check'}):'')+
    btn('Gelesene löschen','clear-read',{attrs:g.unread===g.messages.length?'disabled':''})+
    '</div>'+messages({messages:sorted},Infinity);
}
function messages(g,n){
  const priority=m=>!m.read&&m.group==='important'&&!m.reminder;
  const list=n===3?g.messages.filter(priority).slice(0,3):[];
  if(n===3&&list.length<3)for(const m of g.messages){if(!priority(m))list.push(m);if(list.length===3)break}
  return (n===3?list:g.messages).map((m,i)=>row((m.read?'':'<strong class="new-dot">● </strong>')+e(m.title),(m.reminder?'Vereinsgeschäftsstelle · '+e(m.reminder.status)+' · ':'')+e(String(m.text||'').slice(0,n===3?36:68))+(m.text?.length>(n===3?36:68)?'…':''),'message:'+(m.index??i),'mail',n===3?'›':e(m.date)).replace('class="', 'class="message-row ')).join('')||'<p>Keine Nachrichten.</p>';
}
function tasks(g){
  const targets={inbox:'go:office/Nachrichten',contracts:'go:market/Verträge',sponsors:'go:sponsor/Angebote',
    tactics:'go:tactics/Aufstellung',squadmarket:'go:market/Spielersuche',calendar:'go:calendar/Termine',
    agenda:'go:calendar/Monat',intl:'go:league/Nationalteams',natlive:'match-go:normal',backup:'backup-current',finishseason:'match-go:normal'};
  return g.tasks.map(t=>{
    const r=t.reminder;
    if(r)return '<div class="reminder-row">'+row(e(r.label),e(r.status+' · Fällig seit '+r.due+' · '+r.reason),r.target,'check')+
      (r.snooze?btn('Verschieben','reminder-details:'+r.kind,{className:'text-button'}):'')+'</div>';
    return row(e(t.text),'',t.sub==='staff'?'go:market/Personal':
      t.filter==='important'?'open-important':targets[t.target]||'go:office/Aufgaben','check');
  }).join('')||'<p>Keine offenen Aufgaben.</p>';
}
function options(key,label,list,selected){
  return `<label class="field">${label}<select data-option="${key}">${list.map(([id,text])=>`<option value="${id}" ${selected===id?'selected':''}>${text}</option>`).join('')}</select></label>`;
}
const toggle=(label,key,on)=>`<label class="toggle">${label}<input type="checkbox" data-option="${key}" ${on?'checked':''}></label>`;
function settings(){
  const parts=settingsPanels();
  const el=document.createElement('template');el.innerHTML=parts;
  const opened=core.profile().settingsOpen||[];
  return '<div class="toolbar">'+btn('Alle öffnen','settings-open')+btn('Alle schließen','settings-close')+'</div>'+
  [...el.content.querySelectorAll('.panel')].map(section=>{
    const title=section.querySelector('h2').textContent;
    return '<details class="panel prefs" data-pref="'+title+'" '+(opened.includes(title)?'open':'')+'><summary class="panel-heading">'+title+'</summary>'+section.querySelector('.panel-body').outerHTML+'</details>';
  }).join('');
}
function settingsPanels(){
  const s=core.profile(), p=core.reminderPreferences(),assistant=core.assistant();
  const manager=p?panel('Manager-Erinnerungen',toggle('Erinnerungen aktiviert','reminder:enabled',p.enabled)+
    options('reminder:display','Anzeige',[['tasks','Nur Aufgaben'],['inbox','Nur Posteingang'],['both','Aufgaben und Posteingang']],p.display)+
    '<details><summary>Intervalle und Vertragsfristen</summary>'+Object.entries(reminderKinds).map(([kind,def])=>
      options('reminder:'+kind,def.setting,(def.contract?monthIntervals:dayIntervals).map(n=>[n,n?
        n+(def.contract?n===1?' Monat':' Monate':' Tage'):'Aus']),p.intervals[kind])).join('')+'</details>',{symbol:'check'}):'';
  return grid(panel('Spiel',toggle('Kompakte Ansicht','compact',s.dashboard?.compact===true)+
    options('difficulty','Schwierigkeit',[['easy','Leicht'],['normal','Normal'],['hard','Schwer']],s.difficulty)+
    toggle('Interviews','interviews',s.interviews)+toggle('Vorbesprechung','preTalk',s.preTalk)+toggle('Transfernachrichten','transferNews',s.transferNews)+
    toggle('Bildschirm eingeschaltet lassen','wakeLock',s.wakeLock)+toggle('Schlussphase langsamer','dramaSlow',s.dramaSlow)+
    toggle('Co-Trainer stellt auf','coLineup',s.coLineup)+
    toggle('Rollen vor Pflichtspielen delegieren','coRoles',s.coRoles)+
    (assistant===null?'':'<p>'+ (assistant?'Co-Trainer · '+e(assistant):'Kein Co-Trainer verfügbar. Elf und Rollen bleiben manuell. '+link('Personal ›','market/Personal'))+'</p>')+
    options('weekPlan','Wochenplanung',[['always','Immer'],['needed','Bei Bedarf'],['co','Co-Trainer']],s.weekPlan)+
    options('matchPrep','Spielvorbereitung',[['always','Immer'],['needed','Bei Bedarf'],['co','Co-Trainer']],s.matchPrep),{symbol:'gear'}),
    panel('Sound',toggle('Sound','sound',s.sound)+Object.entries(core.categories).map(([k,label])=>{
      const a=core.audio(k);
      return toggle(label,'enabled:'+k,a.enabled)+`<label class="field">Lautstärke · ${label}<input type="range" min="0" max="100" data-option="volume:${k}" value="${Math.round(100*a.volume)}"></label>`;
    }).join('')+options('stadiumCrossfade','Stadion-Crossfade',
      [[0,'Nach Paketangabe'],[220,'220 ms'],[400,'400 ms']],Number(s.stadiumCrossfade)||0)+
      '<p>Lautstärke und Soundart können getrennt eingestellt werden.</p>',{symbol:'play'}),
    panel('Daten & Import',row('Daten importieren','Datenbank-, Grafik-, Sound- und Stadionpakete','import','arrows')+row('Spielstände','Laden, speichern und JSON-Backup','load','file')+row('App & Offline','Spielupdates und Offline-Status','offline','power'),{symbol:'file'}),
    manager,panel('Hilfe & Benutzerhandbuch',row('Handbuch öffnen',core.release,'manual','file')),panel('Schnellaktionen',btn('Bearbeiten','shortcuts')),panel('Über FC Manager 27',row(core.release,'Über das Spiel','about','shield'),{symbol:'shield'}));
}
export function careerPage(route,tab,g){
  if(route==='settings')return settings();
  if(route==='start'){
    const last=core.slots().find(s=>s.id===(core.current||core.last()));
    return `<section class="start-hero"><div class="start-brand">FC MANAGER <em>27</em><small>4.9.3 · 4903</small></div>${crest()}<div class="start-actions">
      ${last?row('Spielstand fortsetzen',e(last.club)+' · '+e(last.manager),'continue','play'):''}
      ${row('Neue Karriere','Datenbank und Verein auswählen','career','play')}${row('Spielstand laden','Spielstände und JSON-Backups','load','file')}${row('Daten importieren','Datenbank, Grafik, Sound und Stadien','import','arrows')}${row('Einstellungen','Spiel, Anzeige und Daten','go:settings','gear')}${row('Über das Spiel',core.release,'about','shield')}
    </div></section>`;
  }
  if(!g)return panel('Keine Karriere geöffnet',row('Neue Karriere','Verein auswählen','career','play')+row('Spielstand laden','Lokale Spielstände','load'));
  if(route==='office'){
    if(tab==='Aufgaben')return panel(tab,tasks(g),{symbol:'check'});
    if(tab==='Termine')return panel(tab,g.events.map(v=>row(e(v.text),e(v.date),'match-day:'+e(v.iso),'calendar')).join('')||'<p>Keine Termine in den nächsten 21 Tagen.</p>');
    if(tab==='Berichte')return officeReports();
    if(tab==='Presse')return pressReports();
    if(tab==='Chronik')return clubArchive();
    return panel('Nachrichten',systemMail()+mailbox(g),{symbol:'mail'});
  }
  const s=g.stadium;
  const urgent=g.tasks.some(t=>t.severity>=2);
  const recent=g.lastResult;
  const recap=recent?`<p class="live-recap"><a href="#report">Letztes Spiel · ${e(recent.homeName)} ${e(recent.homeGoals)}:${e(recent.awayGoals)} ${e(recent.awayName)}</a></p>`:'';
  const blocks={
    next:panel('Nächstes Spiel',next(g)+recap+btn(e(matchOps.advanceLabel()),'match-go:normal',{icon:'play',primary:true,className:'wide'}),{symbol:'calendar'}),
    table:panel('Ligatabelle',table(['#','Verein','Sp.','Pkt.'],g.table.map(([pos,name,played,,points,source])=>[e(pos),`<span class="standings-crest">${crest(source,name)}</span>`,e(played),e(points)]),g.rank,{compact:true}),{symbol:'cup',side:link('›','league/Tabelle'),classes:'standings'}),
    news:panel('Aktuelle Nachrichten',messages(g,3),{symbol:'mail',classes:'latest-news'}),
    tasks:panel('Aufgaben ('+g.tasks.length+')',tasks({...g,tasks:g.tasks.slice(0,3)}),{symbol:'check',side:g.tasks.length>3?link('Alle ›','office/Aufgaben'):''})
  };
  const metrics=tile('Kader',g.count+' Spieler','team','squad')+tile('Finanzen',moneyCell(g.budgetValue),'coins','finance')+tile('Stadion',s.capacity.toLocaleString('de-DE')+' Plätze','stadium','stadium')+tile('Spielzeit',e(g.date),'calendar','calendar');
  return `<section class="club-hero">${stadium(s)}<small class="venue-name">${e(s.name)} · ${e(g.manager)}</small><div class="shortcuts metrics">${metrics}</div></section>`+
    grid(...(urgent?[blocks.next,blocks.tasks,blocks.table,blocks.news]:Object.values(blocks)))+moodPanel();
}

export {group as inboxGroup};
