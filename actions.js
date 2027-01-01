import {reminderKinds,snoozeOptions} from './manager-reminders.js';
import {deferUpdate,inspectApp,checkAppUpdate,prepareOffline,installAppUpdate} from './app-update.js';
import {selectInbox} from './career.js';
import {core,clubOps} from './kernel.js';
import {pressArticle} from './office.js';
import {btn,row,crest,escape as e} from './ui.js';

export function connect({show,go,render}){
  let draft,manager='',allowed,country,choices,busy=false;
  const pick=(title,type)=>`<label class="field">${title}<input type="file" data-import="${type}" accept="${['save','league'].includes(type)?'.json':'.zip'}"></label>`;
  const metaDate=value=>value?new Date(value).toLocaleString('de-DE'):'–';
  function confirmBackup(name){
    return new Promise(resolve=>{
      show('JSON-Backup bestätigen','<p>Speichere <b>'+e(name)+'</b> und bestätige erst, wenn die Datei am gewünschten Ort liegt.</p>'+
        '<div class="toolbar"><button type="button" class="primary" data-backup-saved>Gespeichert</button><button type="button" data-backup-cancel>Abbrechen</button></div>');
      const dialog=document.querySelector('#dialog');
      const finished=()=>resolve(false);
      dialog.addEventListener('close',finished,{once:true});
      dialog.querySelector('[data-backup-saved]').onclick=()=>{
        dialog.removeEventListener('close',finished);
        dialog.querySelector('[data-backup-saved]').disabled=true;
        dialog.querySelector('[data-backup-cancel]').disabled=true;
        resolve(true);
      };
      dialog.querySelector('[data-backup-cancel]').onclick=()=>dialog.close();
    });
  }
  async function backup(id, fromList){
    const saved=await core.export(id,confirmBackup);
    render();
    if(fromList)slots(saved?'<p role="status">JSON-Backup bestätigt.</p>':'<p role="status">Sicherung nicht bestätigt.</p>');
    else {
      const dialog=document.querySelector('#dialog');
      if(dialog.open)dialog.close();
      if(saved)document.querySelector('#game-status').textContent='JSON-Backup bestätigt.';
    }
  }
  function slots(note=''){
    const list=core.slots();
    show('Spielstände',note+(core.current?btn('Aktuelle Karriere speichern','save',{primary:true}):'')+
      (list.map(s=>`<section class="setup">${row(e(s.club),[s.origin==='copy'?'Importierte Kopie':s.origin==='local'?'Lokal erstellt':'Herkunft nicht erfasst',s.manager,s.season,s.gameDate].map(e).join(' · '),'open:'+e(s.id),'play','Laden')}
      <p>Letzter JSON-Export · ${e(metaDate(s.lastBackup))}</p><div class="toolbar">${btn('JSON-Backup','backup:'+e(s.id))}${btn('Löschen','delete:'+e(s.id))}</div></section>`).join('')||'<p>Noch keine Spielstände.</p>')+
      pick('JSON-Backup als Kopie importieren','save')+(list.length>1?btn('Alle außer dem letzten löschen','prune'):''));
  }
  function packages(note=''){
    const a=core.administration();
    const installed=core.packages();
    const packageKB=Math.ceil(installed.reduce((size,p)=>size+(Number(p.size)||0),0)/1024);
    const persisted=a.persisted===true?'Ja':a.persisted===false?'Nein':'Unbekannt';
    const stats='<p>'+e(a.storage)+' · Spieldaten '+e(a.used)+' KB'+
      '<br>Installierte Paketarchive · '+e(packageKB)+' KB'+
      '<br>Dauerhafter Browserspeicher bestätigt · '+persisted+
      '<br>Karriere: '+e(a.leagues)+' Ligen · '+e(a.clubs)+' Vereine · '+e(a.players)+' Spieler'+
      '<br>Lokale Länderpaket-Datenbank: '+e(a.legacy)+' Spieler'+
      '<br>Letzter Autosave: '+e(metaDate(a.lastSave))+' · Letztes Backup: '+e(metaDate(a.backup))+'</p>';
    show('Datenverwaltung',note+pick('Datenbank · ZIP','database')+pick('Grafikpaket · ZIP','graphics')+pick('Soundpaket · ZIP','sound')+pick(installed.some(p=>p.key==='stadiums')?'Stadionpaket aktualisieren · ZIP':'Stadionpaket · ZIP','stadiums')+pick('Spielstand als Kopie · JSON','save')+
      '<details><summary>Lokale Datenbank und Administration</summary>'+stats+
      pick('Älteres Länderpaket mit Spielern und Vereinen · JSON','league')+'</details>'+
      installed.map((p,i)=>`<b>${e(p.name)} · ${e(p.version)}</b>${p.key==='stadiums'?'<p>'+e(p.images)+' Stadionbilder · '+e(p.count)+' Zuordnungen · '+e(Math.ceil(p.size/1024))+' KiB</p>':''}${p.warnings.length?'<details><summary>'+e(p.warnings.length)+' nicht automatisch verwendete Zuordnungen</summary><ul>'+p.warnings.map(w=>'<li>'+e(w)+'</li>').join('')+'</ul></details>':''}<div class="toolbar">${btn('Export','zip:'+i)}${btn('Entfernen','remove:'+i)}</div>`).join('')+btn('Neue Karriere','career'));
  }
  function world(){
    show('Manager & Spielwelt',`<label class="field">Managername<input id="manager" maxlength="24" autocomplete="off" value="${e(manager)}"></label>
      <label class="field">Spielbare Länder<select id="world"><option value="all">Alle Länder</option><option value="top">Top 5</option><option value="custom">Eigene Auswahl</option></select></label>
      <div id="custom" hidden>${draft.countries.map((c,i)=>`<label class="toggle">${e(c.label)}<input type="checkbox" value="${i}" ${c.top?'checked':''}></label>`).join('')}</div>
      <small>Alle übrigen Länder werden im Hintergrund simuliert.</small><p role="alert" id="hint"></p>`+btn('Weiter zum Land','countries',{primary:true})+btn('Zurück','career'));
    document.querySelector('#world').onchange=ev=>{document.querySelector('#custom').hidden=ev.target.value!=='custom'};
  }
  function countries(){
    show('Land auswählen',allowed.map((c,i)=>{
      const leagues=draft.leagues(c.id);
      return row(e(c.label),leagues.length+' Ligen · '+leagues.flatMap(l=>l.clubs).length+' Vereine','country:'+i,'shield');
    }).join('')+btn('Zurück','world'));
  }
  async function run(fn){
    if(busy)return;
    busy=true;
    try{await fn()}catch(err){console.error(err);show('Vorgang abgebrochen','<p>'+e(err.message)+'</p>')}
    finally{busy=false}
  }
  document.addEventListener('change',ev=>{
    const f=ev.target,kind=f.dataset.import,option=f.dataset.option;
    if(kind&&f.files[0])run(async()=>{
      if(kind==='save'){
        const id=await core.import(f.files[0]);
        render();slots(id?'<p>Kopie importiert. Zum Öffnen „Laden“ wählen.</p>':'<p>Import abgebrochen.</p>');
      }else if(kind==='league'){
        const count=await core.importLeague(f.files[0]);
        packages('<p>'+e(count)+' Spieler in der lokalen Datenbank. Die Datenbank ist für neue Karrieren auswählbar.</p>');
      }else{
        const p=await core.install(f.files[0],kind);
        render();packages('<p>'+e(p.manifest.name)+' installiert.</p>');
      }
    });
    if(option)run(async()=>{
      const [key,channel]=option.split(':');
      const value=f.type==='checkbox'?f.checked:f.type==='range'?Number(f.value)/100:f.value;
      if(key==='reminder'){
        core.reminderAction('preference',channel,value);
        const details=f.closest('details')?.open;
        const id=f.dataset.option;
        render();
        const restored=document.querySelector('[data-option="'+id+'"]');
        if(details&&restored?.closest('details'))restored.closest('details').open=true;
        restored?.focus();
      }else if(channel){
        const groups=core.profile().packageAudio||{};
        groups[channel]={...core.audio(channel),[key]:value};await core.preference('packageAudio',groups);
      }else if(key==='compact'){await core.preference('dashboard',{...core.profile().dashboard,compact:value});render();}
      else await core.preference(key,value);
    });
  });
  function appPanel(notice,state,working=false){
    const attrs=working?'disabled':'';
    const status=state?.ready?'Offline verfügbar.':'Offline-Status noch nicht bestätigt.';
    show('App & Offline','<p id="app-offline-status">'+status+'</p><p role="status" id="app-update-status">'+e(notice)+'</p>'+
      '<div class="toolbar">'+btn('Nach Updates suchen','app-check',{attrs})+
      (state?.waiting?btn('Update installieren und neu starten','app-install',{attrs,primary:true}):'')+
      btn('Offline-Dateien vorbereiten','app-offline',{attrs})+'</div>');
  }

  async function showAppPanel(notice=''){
    let state;
    try{state=await inspectApp();}
    catch(error){notice=notice||error.message;}
    if(!state?.supported&&!notice)notice='Updates sind in diesem Browser nicht verfügbar.';
    appPanel(notice,state);
  }

  async function appAction(action,installing=false){
    appPanel(installing?'Update wird geprüft und Spielstand gesichert. Danach startet die App neu …':'App-Speicher wird geprüft …',null,true);
    const dialog=document.querySelector('#dialog');
    const close=dialog.querySelector('form button');
    const preventCancel=event=>event.preventDefault();
    close.disabled=installing;
    if(installing)dialog.addEventListener('cancel',preventCancel);
    try{await showAppPanel(await action());}
    catch(error){await showAppPanel(error.message);}
    finally{
      close.disabled=false;
      dialog.removeEventListener('cancel',preventCancel);
    }
  }

  const setReminderStatus=message=>{document.querySelector('#game-status').textContent=message;};
  const snooze=kind=>snoozeOptions.map(days=>btn(days+' Tage','reminder-snooze:'+kind+':'+days)).join('');
  const commands={
    career(){draft=null;show('Neue Karriere',core.databases().map((name,i)=>row(e(name),'Datenbank auswählen','database:'+i,'shield')).join('')+btn('Eigene Datenbank importieren','import'))},
    database(i){draft=core.prepare(+i);world()},world,
    countries(){
      manager=document.querySelector('#manager').value.replace(/[<>"'`&]/g,'').trim();
      const mode=document.querySelector('#world').value;
      allowed=draft.countries.filter((c,i)=>mode==='all'||(mode==='top'?c.top:document.querySelectorAll('#custom input')[i].checked));
      if(!manager||!allowed.length){document.querySelector('#hint').textContent='Bitte Namen und mindestens ein Land angeben.';return}
      countries();
    },
    backCountries:countries,
    country(i){
      country=allowed[i].id;choices=[];
      show('Verein auswählen',draft.leagues(country).map(l=>'<h3>'+e(l.name)+'</h3>'+l.clubs.map(c=>
        btn(crest(c.crest)+`<span class="club-choice-copy"><b>${e(c.name)}</b><small>Ø ${e(c.rating)} · ${e(c.budget)}</small></span><i aria-hidden="true">›</i>`,
          'create:'+(choices.push(c.id)-1),{className:'list-row club-choice-row'})).join('')).join('')+btn('Zurück','backCountries'));
    },
    async create(i){
      const id=choices[i];show('Karriere erstellen','<p role="status">Spielwelt wird vorbereitet …</p>');
      await draft.create(manager,allowed.map(c=>c.id),country,id);draft=null;go('home');
    },
    load:()=>slots(),import:()=>packages(),
    'open-important'(){selectInbox('important');go('office/Nachrichten')},
    'open-staff'(){go('market',5)},
    async continue(){if(!core.current)await core.open(core.last());go('home')},
    async open(id){if(id!==core.current)await core.open(id);go('home')},
    async save(){await core.save();slots('<p>Gespeichert.</p>')},
    backup:id=>backup(id,true),
    'backup-current':()=>backup(core.current,false),
    async delete(id){if(confirm('Diesen Spielstand endgültig löschen?')){await core.remove(id);render();slots()}},
    async prune(){
      const keep=core.current||core.last()||core.slots()[0].id;
      if(confirm('Alle anderen Spielstände endgültig löschen?')){
        for(const s of core.slots())if(s.id!==keep)await core.remove(s.id);
        render();slots();
      }
    },
    zip:i=>core.download(core.packages()[i].key),
    async remove(i){if(confirm('Paket entfernen? Karrieren bleiben erhalten.')){await core.removePackage(core.packages()[i].key);render();packages()}},
    'reminder-review'(kind){core.reminderAction('review',kind);render();setReminderStatus('Überprüfung bestätigt.');},
    'reminder-details'(kind){
      const task=core.snapshot()?.tasks.find(t=>t.reminder?.kind===kind)?.reminder;
      if(task?.snooze)show(task.label,'<p>'+e(task.reason)+'</p><p>Verschieben'+
        (task.deadline?' · höchstens bis '+e(task.deadline):'')+'</p><div class="toolbar">'+snooze(kind)+'</div>');
    },
    'reminder-snooze'(value){
      const [kind,days]=value.split(':');
      core.reminderAction('snooze',kind,days);document.querySelector('#dialog').close();render();
      setReminderStatus('Erinnerung verschoben.');
    },
    message(i){
      const m=core.snapshot()?.messages[i];if(!m)return;
      core.read(+i);render();
      const a=clubOps.inboxAction(+i);
      const button=(label,key,id)=>btn(label,'club:'+key+':'+encodeURIComponent(id));
      let contact='';
      if(!m.action){
        const destinations={training:'training/Übersicht',injury:'squad/Status',discipline:'squad/Status',youth:'academy/Jugend',
          contract:'market/Verträge',sponsor:'sponsor/Verträge',stadium:'stadium/Übersicht',finance:'finance/Übersicht',
          board:'office/Berichte',fans:'office/Berichte',mood:'office/Berichte',press:'office/Presse',interview:'office/Presse',
          staff:'market/Personal',loan:'market/Leihen',transfer:'market/Spielersuche'};
        if(Object.hasOwn(destinations,m.category))contact=btn('Zum Spielbereich','go:'+destinations[m.category]);
      }
      if(a?.type==='newspaper'){show(m.title,pressArticle(a,m.date));return;}

      if(a?.type==='fanFunding')contact=button('Annehmen','fan-funding-accept',a.id)+button('Ablehnen','fan-funding-decline',a.id);
      if(a?.type==='transferOffer')contact=button('Verhandeln','sale',a.offerId)+button('Ablehnen','reject',a.offerId);
      if(a?.type==='intlOffer')contact=button('Nationaltrainer werden','intl-accept',a.nat)+button('Ablehnen','intl-decline',a.nat);
      if(a?.type==='agendaGo'){
        if(a.kind==='bid'&&a.pid)contact=button('Verhandeln','buy',a.pid);
        if(a.kind==='staff')contact=btn('Zum Trainerstab','open-staff');
        if(a.kind==='coach')contact=btn('Trainervertrag','club:coach:');
        if(a.kind==='sponsors')contact=btn('Zu den Sponsoren','go:sponsor/Angebote');
      }
      if(a?.type==='player')contact=button('Spieler öffnen','player',a.pid);
      if(a?.type==='managerReminder'&&Object.hasOwn(reminderKinds,a.kind)){
        contact=btn('Zum Spielbereich',reminderKinds[a.kind].target)+
          (core.reminderCanSnooze(a.kind,a.ref)?snooze(a.kind):'');
      }
      show(m.title,'<small>'+(m.reminder?'Vereinsgeschäftsstelle · '+e(m.reminder.status)+' · ':'')+
        e(m.date)+'</small><p class="letter">'+e(m.text)+'</p>'+
        (contact?'<div class="toolbar">'+contact+'</div>':m.action?'<p>Zu dieser Nachricht ist keine Aktion mehr verfügbar.</p>':''));
    },
    'mail-filter'(group){selectInbox(group);render()},
    'clear-read'(){if(confirm('Alle gelesenen Nachrichten aus allen Kategorien löschen?')){core.clearRead();render()}},
    'mark-read'(){core.read(-1);render()},
    async about(){(await import('./manual.js')).info(show)},
    async manual(){(await import('./manual.js')).help(show)},
    offline:()=>showAppPanel(),
    'app-check':()=>appAction(async()=>await checkAppUpdate()?'Ein Update steht zur Installation bereit.':'Die installierte Version ist aktuell.'),
    'app-offline':()=>appAction(async()=>{await prepareOffline();return 'Die App ist offline verfügbar.'}),
    'app-later':deferUpdate,
    'app-install':()=>appAction(async()=>{
      await installAppUpdate(()=>core.saveBeforeAppUpdate());
      return 'Update aktiviert. Die App startet neu.';
    },true)
  };
  return (key,value)=>{
    if(!Object.hasOwn(commands,key))return false;
    run(()=>commands[key](value));return true;
  };
}
