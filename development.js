// Qualifications are derived from the paid course records, including legacy courses.
export const tracks=['Taktik & Spielanalyse','Training & Nachwuchs','Mannschaftsführung','Management & Medien'];
export const stages=['Nicht begonnen','Grundkurs','Aufbaukurs','Expertenkurs'];
export const fees=[2500,7500,20000];
export const roles={co:'Taktiktraining',fitness:'Regeneration',gk:'Torwarttraining',physio:'Rehabilitation',scout:'Beobachtungsdauer',youth:'Nachwuchsentwicklung',psych:'Spielergespräche',fanrep:'Fanveranstaltungen'};
const legacy=[1,0,0,2,1,3,2,0,3];
export function grades(p,date='9999-12-31'){
 const levels=[0,0,0,0];
 for(const c of p?.completed||[]){
  if(c.op!=='course'||c.due>date)continue;
  const i=c.track??legacy[c.index];
  if(tracks[i])levels[i]=Math.max(levels[i],c.track==null?1:Math.min(3,c.level+1));
 }
 return levels;
}
export function license(c){
 const p=c?.wallet?.personal,lv=grades(p),games=(c?.stations||[]).reduce((n,s)=>n+(s.games||0),0);
 const req=[[25,2,0,0],[100,3,2,0],[250,4,4,2]],names=['Ohne Lizenz','B-Lizenz','A-Lizenz','Pro-Lizenz'];
 const actual=[games,...[1,2,3].map(n=>lv.filter(x=>x>=n).length)];
 const index=req.filter(row=>row.every((v,i)=>actual[i]>=v)).length;
 const missing=req[index]?.flatMap((n,i)=>n>actual[i]?[['Pflichtspiele','ab Grundkurs','ab Aufbaukurs','Expertenkurse'][i]+' '+actual[i]+'/'+n]:[])||[];
 return {lv,index,name:names[index],games,next:names[index+1],missing};
}
export function certify(g,notify){
 const p=g.career?.wallet?.personal;
 if(!p||p.retired)return;
 const l=license(g.career);
 if(l.index>(p.license?.index||0)){
  p.license={index:l.index,date:p.cursor||g.career.wallet.cursor,name:l.name};
  notify('Trainerlizenz',l.name+' erreicht',p.license.date);
 }
}
export const boost=(level,staff=0)=>1+Math.min(.10,.02*(Math.min(3,level||0)+Math.min(3,staff||0)));
export const speech=[0,1,3,5];
const regions=['DE AT CH DEU AUT CHE','GB EN SC WA NI ENG GB-ENG US USA AU IE GBR IRL CAN CA GB-SCT GB-WLS','ES ESP AR ARG UR URU UY URY CO COL MX MEX PE PER CL CHI EC ECU PY PAR BO VE CR','FR FRA BE BEL CH CHE CA CAN','IT ITA CH CHE','PT POR PRT BR BRA AO','NL NED NLD BE BEL'];
export function speaks(player,i){
 const known=player.languages??player.language;
 if(known==null)return regions[i].split(' ').includes(String(player.nat||'').toUpperCase());
 const values=Array.isArray(known)?known:typeof known==='string'?[known]:Object.keys(known).filter(k=>known[k]);
 return values.some(k=>['de deutsch german','en englisch english','es spanisch spanish','fr französisch french','it italienisch italian','pt portugiesisch portuguese','nl niederländisch dutch'][i].split(' ').includes(String(k).toLowerCase()));
}
export function languageBonus(p,player){
 let best=0;
 for(const [i,n] of Object.entries(p?.levels||{}))if(regions[i]&&speaks(player,i))best=Math.max(best,speech[n]||0);
 return best;
}
export function offer(c,nat){
 const l=license(c),s=languageBonus(c?.wallet?.personal,{nat});
 return 1+Math.min(.1,(l.index+Math.min(2,l.games/125)+l.lv.reduce((a,b)=>a+b,0)/4+s*.6)/100);
}
export function slotCheck({game,camp,training,occupied=[],people,cover=[],away=false}){
 const team=people.includes('team'),boss=people.includes('boss');
 if(game&&(team||boss))return 'Betreutes Spiel hat Vorrang.';
 if(camp&&(team||boss))return 'Mannschaft ist im Trainingslager oder auf einem Vereinstermin.';
 if(occupied.some(r=>people.includes(r)))return 'Teilnehmer bereits gebucht.';
 if(away&&people.includes('co'))return 'Co-Trainer abwesend.';
 if(training&&team)return 'Mannschaft trainiert.';
 if(training&&(boss||occupied.includes('boss'))&&!cover.some(r=>!people.includes(r)&&!occupied.includes(r)&&!(away&&r==='co')))return 'Keine Trainingsvertretung. Anderes Zeitfenster wählen.';
 return '';
}
export function rotate(t,chosen,pool){
 const start=t.lineup.slice(),bench=t.bench.slice(),ids=new Set(chosen.map(r=>r.inId));
 if(!chosen.length||ids.size!==chosen.length||new Set(chosen.map(r=>r.slot)).size!==chosen.length)return null;
 for(const r of chosen){
  if(start[r.slot]!==r.outId||!pool.has(r.inId))return null;
  start[r.slot]=r.inId;
 }
 const exits=chosen.filter(r=>!ids.has(r.outId)).map(r=>r.outId);
 for(const r of chosen){
  if(t.lineup.includes(r.inId))continue;
  const ix=bench.indexOf(r.inId),free=ix>=0?ix:bench.indexOf(null),out=exits.shift();
  if(free>=0)bench[free]=out;
 }
 const all=[...start,...bench].filter(Boolean);
 return new Set(all).size===all.length?{lineup:start,bench}:null;
}

// Half-open intervals. Keep saved am/pm keys and the two training units.
export const periods=[
 ['am','Vormittags',8,12],['pm','Nachmittags',12,18],['ev','Abends',18,22]
];
export const slots=periods.map(([id])=>id);
export const periodName=id=>periods.find(p=>p[0]===id)?.[1]||'';
export const slotOrder=id=>[id,...slots.filter(x=>x!==id)];
export const byPeriod=(a,b)=>(a.iso||'').localeCompare(b.iso||'')||slots.indexOf(a.slot)-slots.indexOf(b.slot);
export const overlaps=(event,id)=>!id||id==='all'||(event.slots?event.slots.includes(id):!event.slot||event.slot==='all'||event.slot===id);
export function gameTime(time,minutes=120){
 const parts=/^([01]?\d|2[0-3]):([0-5]\d)(?: Uhr)?$/.exec(time);
 if(!parts)return {slots,when:'Anstoß offen'};
 const from=Number(parts[1])*60+Number(parts[2]);
 const occupied=periods.filter(([,,a,b])=>from<b*60&&from+minutes>a*60).map(([id])=>id);
 return {slots:occupied,when:parts[1]+':'+parts[2]+' Uhr'};
}
