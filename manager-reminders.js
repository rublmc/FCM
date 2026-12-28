const day=86_400_000;
const dateValue=iso=>typeof iso==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(iso)?Date.parse(iso+'T00:00:00Z'):NaN;
const valid=iso=>Number.isFinite(dateValue(iso));
const dateISO=value=>new Date(value).toISOString().slice(0,10);
export const addDays=(iso,count)=>dateISO(dateValue(iso)+count*day);
const daysBetween=(a,b)=>(dateValue(b)-dateValue(a))/day;
function subtractMonths(iso,count){
  const [year,month,dayOfMonth]=iso.split('-').map(Number);
  const target=new Date(Date.UTC(year,month-1-count,1));
  const last=new Date(Date.UTC(target.getUTCFullYear(),target.getUTCMonth()+1,0)).getUTCDate();
  target.setUTCDate(Math.min(last,dayOfMonth));
  return dateISO(target);
}

export const reminderKinds={
  fan:{label:'Fan-Termin vereinbaren',setting:'Fan-Termine',interval:28,target:'match-plan-fan'},
  training:{label:'Mannschaftstrainingsplan überprüfen',setting:'Mannschaftstraining',interval:14,target:'go:training/Trainingsplan'},
  youth:{label:'Jugendbereich überprüfen',setting:'Jugend',interval:28,target:'go:academy/Jugend'},
  scouting:{label:'Scouting überprüfen',setting:'Scouting',interval:28,target:'go:academy/Scouting'},
  players:{label:'Auslaufende Spielerverträge',setting:'Spielerverträge',interval:6,target:'go:market/Verträge',contract:true},
  sponsors:{label:'Auslaufende Sponsorenverträge',setting:'Sponsorenverträge',interval:3,target:'go:sponsor/Verträge',contract:true},
  staff:{label:'Auslaufende Personalverträge',setting:'Personalverträge',interval:3,target:'go:market/Personal',contract:true},
};
export const dayIntervals=[0,7,14,28,56];
export const monthIntervals=[0,1,2,3,6,9,12];
export const snoozeOptions=[7,14,28];
export const reminderDisplays=['tasks','inbox','both'];
const entries=Object.entries(reminderKinds);
const record=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const later=(...values)=>values.filter(valid).sort().at(-1)||null;

export function reminderPreferences(model){
  const p=model?.preferences;
  return {enabled:p?.enabled!==false,display:reminderDisplays.includes(p?.display)?p.display:'both',
    intervals:Object.fromEntries(entries.map(([kind,def])=>{
      const value=p?.intervals?.[kind];
      return [kind,(def.contract?monthIntervals:dayIntervals).includes(value)?value:def.interval];
    }))};
}

export function reminderState(game,clubId,today){
  if(!record(game.managerReminders))game.managerReminders={};
  const model=game.managerReminders;
  if(!record(model.clubs))model.clubs={};
  if(!Object.hasOwn(model.clubs,clubId)||!record(model.clubs[clubId])){
    Object.defineProperty(model.clubs,clubId,{value:{started:today,items:{}},enumerable:true,writable:true,configurable:true});
  }
  const club=model.clubs[clubId];
  if(model.currentClub!==clubId||!valid(club.started))club.started=today;
  model.currentClub=clubId;
  if(!record(club.items))club.items={};
  return {model,club};
}

export const reminderIsDue=status=>status==='Fällig'||status==='Überfällig';

function historyStatus(message,status){
  message.reminder.status=status;
  if(!reminderIsDue(status))message.action=null;
}

function updateHistory(messages,item,status){
  for(const message of messages||[]){
    if(message.id===item.ref&&record(message.reminder))historyStatus(message,status);
  }
}

function contractEpisode(item,candidates,today,months){
  const due=candidates.filter(entry=>valid(entry.end)&&entry.end>=today&&subtractMonths(entry.end,months)<=today)
    .sort((a,b)=>a.end.localeCompare(b.end)||a.id.localeCompare(b.id));
  const nextDates=candidates.filter(entry=>valid(entry.end)&&entry.end>=today).map(entry=>subtractMonths(entry.end,months)).sort();
  const ids=due.map(entry=>entry.id+'@'+entry.end);
  const overlaps=Array.isArray(item.members)&&item.members.some(id=>ids.includes(id));
  return {active:!!due.length,cycle:due.length?(overlaps&&item.cycle?item.cycle:due[0].end):null,
    due:due.length?subtractMonths(due[0].end,months):nextDates[0]||null,members:ids,
    deadline:due[0]?.end||null,count:due.length};
}

function periodicEpisode(club,item,today,days,context){
  const last=later(item.lastAction,item.lastReview);
  const anchor=later(club.started,last);
  const due=addDays(anchor,days);
  return {active:today>=due&&!context?.blocked,cycle:anchor,due,last,blocked:context?.blocked||null};
}

export function reconcileReminders(game,input){
  const {clubId,today,activity={},contracts={}}=input;
  const {model,club}=reminderState(game,clubId,today);
  const p=reminderPreferences(model);
  const result=[];
  const seen=new Set();
  game.inbox=(Array.isArray(game.inbox)?game.inbox:[]).filter(message=>{
    if(!message?.reminder)return true;
    if(seen.has(message.id))return false;
    seen.add(message.id);
    return true;
  });
  const messages=game.inbox;
  for(const message of messages){
    if(message.reminder?.clubId&&message.reminder.clubId!==clubId)historyStatus(message,'Vereinswechsel');
  }
  for(const [kind,def] of entries){
    if(!record(club.items[kind]))club.items[kind]={};
    const item=club.items[kind];
    const interval=p.intervals[kind];
    item.interval=interval;
    item.lastAction=later(item.lastAction,activity[kind]?.last);
    const enabled=p.enabled&&interval>0;
    if(interval>0)item.lastInterval=interval;
    const period=item.lastInterval||def.interval;
    const episode=def.contract?contractEpisode(item,contracts[kind]||[],today,period)
      :periodicEpisode(club,item,today,period,activity[kind]);
    const cycle=episode.cycle||null;
    const ref=cycle?'reminder:'+encodeURIComponent(clubId)+':'+kind+':'+cycle:null;
    const oldRef=item.ref;
    if(oldRef&&oldRef!==ref){
      updateHistory(messages,item,'Erledigt');
      item.snoozedUntil=null;
      item.notified=false;
    }
    const waiting=valid(item.snoozedUntil)&&today<item.snoozedUntil&&(!episode.deadline||today<episode.deadline);
    const due=enabled&&episode.active&&!waiting;
    const status=!enabled?'Deaktiviert':waiting&&episode.active?'Verschoben':episode.blocked||(!due?'Erledigt':today>episode.due?'Überfällig':'Fällig');
    const changed=item.activeSignature&&item.activeSignature!==(episode.members||[]).join('|');
    if(def.contract&&changed)item.lastObservedChange=today;
    Object.assign(item,{ref,cycle,due:episode.due||null,status,members:episode.members||[],
      activeSignature:(episode.members||[]).join('|'),deadline:episode.deadline||null});
    if(!due){
      updateHistory(messages,item,status);
      continue;
    }
    const reason=def.contract
      ?episode.count+' '+(episode.count===1?'Vertrag endet':'Verträge enden')+' · frühestens '+episode.deadline
      :episode.last?'Letzte '+(kind==='fan'?'Durchführung':'Aktion oder Prüfung')+' vor '+daysBetween(episode.last,today)+' Tagen.'
        :'Seit Beginn der Erfassung ist das Intervall abgelaufen.';
    const view={kind,ref,label:def.label,target:def.target,reason,due:episode.due,deadline:episode.deadline||null,
      status,snooze:!episode.deadline||today<episode.deadline};
    const inMail=p.display!=='tasks';
    const old=messages.find(message=>message.id===ref);
    if(old&&record(old.reminder)){
      historyStatus(old,inMail?status:'Nur Aufgaben');
      old.text=reason;
      if(inMail)old.action={type:'managerReminder',kind,ref};
      item.notified=true;
    }else if(inMail&&!item.notified){
      messages.unshift({id:ref,date:today,icon:'📋',title:def.label,text:reason,cat:'info',read:false,
        reminder:{kind,clubId,status},action:{type:'managerReminder',kind,ref}});
      item.notified=true;
    }
    result.push(view);
  }
  return p.display==='inbox'?[]:result;
}

export function reminderCommand(game,clubId,today,command,key,value){
  const {model,club}=reminderState(game,clubId,today);
  if(command==='preference'){
    const p=reminderPreferences(model);
    if(key==='enabled')p.enabled=value===true;
    else if(key==='display'&&reminderDisplays.includes(value))p.display=value;
    else if(Object.hasOwn(reminderKinds,key)
      &&(reminderKinds[key].contract?monthIntervals:dayIntervals).includes(Number(value)))p.intervals[key]=Number(value);
    else return false;
    model.preferences=p;
    return true;
  }
  if(!Object.hasOwn(reminderKinds,key))return false;
  if(!record(club.items[key]))club.items[key]={};
  const item=club.items[key];
  if(command==='review'&&['training','youth','scouting'].includes(key)){
    item.lastReview=today;
    return true;
  }
  if(command==='action'){
    const at=valid(value)&&value<=today?value:today;
    item.lastAction=later(item.lastAction,at);
    return true;
  }
  if(command!=='snooze'||!reminderIsDue(item.status)||!snoozeOptions.includes(Number(value)))return false;
  const desired=addDays(today,Number(value));
  const until=item.deadline&&item.deadline<desired?item.deadline:desired;
  if(until<=today)return false;
  item.snoozedUntil=until;
  return true;
}
