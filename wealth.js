import {calendarYear} from './season.js';
import * as personal from './personal.js';
// One calendar and one journal per manager, independent of the match RNG.
export const kinds=['Immobilien','Fahrzeuge','Luxusgegenstände'];
const catalogue=[
 ['Kleine Wohnung','Eigentumswohnung','Penthouse','Einfamilienhaus','Doppelhaushälfte','Villa','Luxusvilla','Ferienwohnung','Ferienhaus','Mehrfamilienhaus'],
 ['Kleinwagen','Kompaktwagen','Mittelklasse','Oberklasse','SUV','Elektrofahrzeug','Sportwagen','Luxuslimousine','Supersportwagen','Sammlerfahrzeug'],
 ['Luxusuhr','Schmuck','Kunstwerk','Sammlerstück','Boot','Yacht']
];
const prices=[
 [58000,160000,850000,410000,320000,1250000,4200000,125000,295000,1150000],
 [5200,12500,23000,52000,44000,38000,99000,195000,580000,355000],
 [3400,1850,26000,480,42000,2300000]
];
const cities=['München','Berlin','Köln','Bremen','Hamburg','Dortmund','Stuttgart','Leipzig'];
const models=['Vela','Arden','Solano','Varen','Mistral','Elios','Riva','Monarch','Alto','Aureo'];
const positive=v=>Number.isSafeInteger(v)&&v>0;
const valid=v=>Number.isSafeInteger(v)&&v>=0;
const sum=(list,field)=>list.reduce((a,b)=>a+b[field],0);
const period=iso=>Number(iso.slice(0,4))*12+Number(iso.slice(5,7))-1;
const isoDate=d=>new Date(d).toISOString().slice(0,10);
const net=w=>w.cash+sum(w.assets,'value')+personal.capital(w.personal)-w.debt;
export function validWallet(w){
 if(w===undefined)return true;
 return w&&personal.validate(w.personal,w.cursor)&&[w.cash,w.debt,w.income,w.support,w.seq,w.salary].every(valid)&&
  typeof w.cursor==='string'&&/^\d{4}-\d\d-\d\d$/.test(w.cursor)&&Number.isFinite(Date.parse(w.cursor))&&
  Number.isFinite(w.pay)&&w.pay>=-.5&&['maintenance','rent'].every(k=>Number.isFinite(w[k])&&w[k]>=0)&&
  ['assets','sold','journal','history'].every(k=>Array.isArray(w[k]))&&
  w.sold.every(id=>typeof id==='string')&&
  w.assets.every(a=>a&&Number.isInteger(a.group)&&catalogue[a.group]?.[a.index]===a.kindName&&a.kind===kinds[a.group]&&typeof a.title==='string'&&valid(a.boughtMonth)&&[a.cost,a.rent,a.value,a.price].every(valid)&&typeof a.id==='string')&&
  new Set(w.assets.map(a=>a.id)).size===w.assets.length&&w.journal.every(r=>r&&Number.isSafeInteger(r.delta)&&valid(r.balance))&&
  w.history.length>0&&w.byClub&&typeof w.byClub==='object'&&!Array.isArray(w.byClub)&&Object.values(w.byClub).every(valid)&&w.history.every(h=>h&&valid(h.receipts)&&valid(h.spending));
}
function init(date){
 return {cursor:date,cash:0,debt:0,seq:0,pay:0,rent:0,maintenance:0,income:0,salary:0,support:0,
   assets:[],sold:[],journal:[],history:[],byClub:{}};
}
function entry(w,date,type,text,delta,move=false){
 if(!delta)return;
 if(!valid(w.cash+delta)||!Number.isSafeInteger(delta))throw Error('Ungültiger Privatbetrag.');
 w.cash+=delta;
 if(delta>0&&!move)w.income+=delta;
 if(delta<0&&!move&&w.personal)w.personal.expenses-=delta;
 w.booking=(w.booking||0)+1;
 if(type==='Gehalt')w.salary+=delta;
 const h=w.history.at(-1);
 if(!move){if(delta>0)h.receipts+=delta;else h.spending-=delta;}
 w.journal.unshift({id:w.booking,date,type,text,delta,balance:w.cash});
 w.journal.length=Math.min(240,w.journal.length);
}
function settleDebt(w,date){
 const amount=Math.min(w.cash,w.debt);
 entry(w,date,'Unterhalt','Besitzkosten',-amount);
 w.debt-=amount;
}
function month(w,date){
 for(const [key,type,title] of [['pay','Gehalt','Trainervertrag'],['rent','Miete','Vermietung'],['maintenance','Unterhalt','Besitzkosten']]){
  const amount=Math.round(w[key]);
  w[key]=key==='pay'?w[key]-amount:0;
  if(key==='maintenance')w.debt+=amount;
  else entry(w,date,type,title,amount);
 }
 settleDebt(w,date);
 for(const a of w.assets){
  const rate=a.group===1&&a.index!==9?-8:((period(date)*7+a.index*13+a.boughtMonth)%13-6);
  a.value=Math.max(1,Math.round(a.value*(1000+rate)/1000));
 }
 w.sold=[];
}
export function annual(g){
 const s=g.coach?.salary;
 return g.activeClubId&&g.coach&&g.coach.untilYear+(calendarYear(g.meta.profile)?'-12-31':'-06-30')>=g.meta.currentDate&&positive(s)?s:0;
}
// Cursor is the first unpaid day. Split at month boundaries, including short months.
export function accrue(g,to,announce=()=>{}){
 const w=g.career.wallet??=init(g.meta.currentDate||to);
 if(w.personal?.retired)return;
 for(const a of w.assets)if(a.imageId==null||a.imageId==='')a.imageId=artwork(a);
 const legacy=!w.personal&&!!w.history.length;
 personal.initialize(w);
 if(!w.history.length)startSeason(w,g.meta.season);
 if(legacy)personal.mark(g,net(w),true);
 while(w.cursor<to){
  const start=Date.parse(w.cursor),m=period(w.cursor);
  const next=Date.UTC(Math.floor(m/12),m%12+1,1);
  const last=Math.min(next,Date.parse(to));
  const part=(last-start)/(next-Date.UTC(Math.floor(m/12),m%12,1));
  if(!Number.isFinite(part)||part<=0)throw Error('Ungültiger Abrechnungszeitraum.');
  if(g.activeClubId&&positive(g.coach?.salary)&&w.cursor<=g.coach.untilYear+(calendarYear(g.meta.profile)?'-12-31':'-06-30'))w.pay+=g.coach.salary*part/12;
  w.maintenance+=sum(w.assets,'cost')*part;
  w.rent+=sum(w.assets.filter(a=>a.use==='Vermietet'),'rent')*part;
  if(last===next){
   const end=isoDate(next-86400000);
   personal.advance(w,end,entry,announce);
   w.cursor=end;
   month(w,end);
  }
  personal.advance(w,isoDate(last),entry,announce);
  w.cursor=isoDate(last);
  if(w.debt)settleDebt(w,w.cursor);
 }
 if(w.history.at(-1).season!==g.meta.season)startSeason(w,g.meta.season);
 personal.mark(g,net(w));
}
function startSeason(w,season){
 const start=net(w);
 if(w.history.length)w.history.at(-1).end=start;
 w.history.push({season,start,receipts:0,spending:0});
 if(w.history.length>40)w.history.shift();
}
// The first component of the immutable offer ID is the original calendar month.
export function artwork({id,index,group}){
 const month=Number(String(id).split('-')[0]);
 if(!Number.isSafeInteger(month)||month<0||!catalogue[group]?.[index])return '';
 if(group===0)return 'immobilien/'+(4*index+month%4+1);
 if(group===1){
  // Contiguous blocks in catalogue order. Append only to preserve existing IDs.
  const ranges=[[1,3],[4,5],[9,6],[15,5],[20,5],[25,4],[29,4],[33,2],[35,4],[39,2]];
  const [first,count]=ranges[index];
  return 'fahrzeuge/'+(first+month%count);
 }
 if(group!==2)return '';
 if(index===0)return 'uhren/'+(1+month%10);
 const [dir,start,count]=[null,['schmuck',1,10],['kunst',1,10],['sammlerstuecke',1,15],['boote',1,8],['boote',9,7]][index];
 return dir+'/'+(start+month%count);
}
export function offers(w){
 const m=period(w.cursor);
 return catalogue.flatMap((list,group)=>list.map((kindName,index)=>{
  const id=[m,group,index].join('-'),k=m+index*17;
  const price=Math.round(prices[group][index]*(90+(k*11)%21)/100);
  const land=[3,4,5,6,8,9].includes(index);
  const title=group===0?kindName+' · '+cities[k%cities.length]:group===1?models[index]+' '+(k%90+10):kindName+' № '+(k%900+100);
  return {id,index,group,imageId:artwork({id,index,group}),kind:kinds[group],title,kindName,price,
   cost:Math.round(price*(group===0?.0015:group===1?.003:index>=4?.005:0)),
   rent:group===0?Math.round(price*.004):0,
   ...(group===0?{area:[32,70,153,140,110,260,480,57,100,490][index]+k%10,land:land?300+k%700:0}:{}),
   ...(group===1?{year:Math.floor(m/12)-(index===9?30:k%6)}:{})};
 })).filter(a=>!w.assets.some(b=>b.id===a.id)&&!w.sold.includes(a.id));
}
export function summary(g){
 const w=g.career.wallet;
 return {cash:w.cash,annual:annual(g),debt:w.debt,income:w.income,salary:w.salary,support:w.support,
   net:net(w),monthly:sum(w.assets,'cost'),rent:sum(w.assets.filter(a=>a.use==='Vermietet'),'rent'),
   values:kinds.map(k=>sum(w.assets.filter(a=>a.kind===k),'value')),history:w.history,
   journal:w.journal,assets:w.assets,seq:w.seq,clubId:g.activeClubId,clubSupport:w.byClub[g.activeClubId]||0};
}
export function transact(g,request,credit,profile){
 const w=g.career.wallet,date=g.meta.currentDate;
 const {op,id,amount,seq,clubId}=request;
 if(w.personal?.retired||seq!==w.seq||date!==w.cursor||clubId!==g.activeClubId)throw Error('Ansicht veraltet. Bitte erneut öffnen.');
 const item=w.assets.find(a=>a.id===id);
 if(request.token){
  const msg=personal.deal(w,request,entry,profile);
  if(!msg)return false;
  if(w.debt)settleDebt(w,date);
  personal.mark(g,net(w));
  w.seq++;return msg;
 }
 let message;
 if(op==='use'&&item?.group===0&&['Selbst genutzt','Vermietet','Leer'].includes(request.use)){
  item.use=request.use;
 }else if(op==='sell'&&item&&amount===item.value){
  entry(w,date,item.kind,'Verkauf · '+item.title,amount);
  settleDebt(w,date);
  w.assets.splice(w.assets.indexOf(item),1);
  if(item.boughtMonth===period(date))w.sold.push(id);
  message=item.title+' verkauft';
 }else{
  if(!positive(amount)||amount>w.cash||w.debt)throw Error('Bitte einen verfügbaren positiven Betrag wählen.');
  if(op==='buy'){
   const a=offers(w).find(a=>a.id===id);
   if(!a||![90,95,100].some(v=>Math.round(a.price*v/100)===amount))throw Error('Angebot ungültig.');
   if(amount<Math.round(a.price*(a.index%2?.95:1)))return false;
   entry(w,date,a.kind,'Kauf · '+a.title,-amount);
   w.assets.push({...a,price:amount,value:Math.floor(amount*.92),date,boughtMonth:period(date),use:'Leer'});
   message=a.title+' gekauft';
  }else if(op==='support'){
   const club=g.clubs[clubId];
   if(!club||!annual(g)||g.career.dismissal?.clubId===clubId||club.budget!==request.budget||
     !valid(w.support+amount)||!credit(amount))throw Error('Vereinsunterstützung derzeit nicht möglich.');
   entry(w,date,'Verein',club.name,-amount);
   w.support+=amount;
   w.byClub[clubId]=(w.byClub[clubId]||0)+amount;
   message='Freie Unterstützung · '+club.name;
  }else throw Error('Gegenstand nicht verfügbar.');
 }
 personal.mark(g,net(w));
 w.seq++;
 return message||true;
}
