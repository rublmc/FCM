// Private calendar. All money amounts are whole euros, including the quoted price.
export const terms=[[3,1.5],[6,2],[12,3],[24,3.25],[36,3.5]];
export const banks=['Talbogen Sparhaus','Nordquell Kontor','Uferstern Kasse'];
const sectors=['Technologie','Fahrzeuge','Energie','Bau','Immobilien','Handel','Telekommunikation','Pharma','Finanzen','Sportartikel','Unterhaltung','Logistik'];
const products=['Sensoren','Stadtbusse','Windparks','Brücken','Wohnquartiere','Haushaltswaren','Glasfasernetze','Labortechnik','Zahlungssoftware','Trainingsgeräte','Filmstudios','Frachtterminals','Prozessoren','Elektromotoren','Solarparks','Fertigbau','Bürogebäude','Textilien','Funknetze','Medizintechnik','Versicherungen','Sportschuhe','Musiktheater','Güterzüge'];
export const firms='Velunor Orvanta Luminquell Nivabau Quaderhain Taldora Zirafon Medavenn Lyrkonto Sprintara Voxhain Frachtivo Kyberlinde Turvello Sonnenkai Bogenwerk Hofmosaik Marktavia Netzaro Pharmalvo Geldfink Torspur Bühnenrot Routenfels'.split(' ').map((name,i)=>({
 name,code:'FMX'+(101+i),sector:sectors[i%12],risk:(i+Math.floor(i/12))%3,description:name+' · Schwerpunkt '+products[i]
}));
export const risks=['Niedrig','Mittel','Hoch'];
export const day=d=>Date.parse(d)/86400000;
export const iso=n=>new Date(n*86400000).toISOString().slice(0,10);
export function plus(d,m){
 const t=new Date(d),y=t.getUTCFullYear(),month=t.getUTCMonth()+m;
 return new Date(Date.UTC(y,month,Math.min(t.getUTCDate(),new Date(Date.UTC(y,month+1,0)).getUTCDate()))).toISOString().slice(0,10);
}
const valid=v=>Number.isSafeInteger(v)&&v>=0;
const positive=v=>valid(v)&&v>0;
const date=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(day(d))&&iso(day(d))===d;
const bounded=(a,n)=>Array.isArray(a)&&a.length<=n;
function requireValue(test,msg='Ungültige Eingabe oder veraltetes Angebot.'){
 if(!test)throw Error(msg);
}
function retain(a,item,max=120){a.unshift(item);if(a.length>max)a.length=max}
export function portfolio(p){
 let depot=0,cost=0,count=0;
 for(const s of p.stocks)if(s.qty){depot+=s.qty*s.price;cost+=s.cost;count++}
 return {fixed:p.deposits.reduce((n,a)=>n+a.amount,0),depot,cost,count};
}
export function capital(p){
 if(!p)return 0;
 const {fixed,depot}=portfolio(p);return fixed+depot;
}
export function initialize(w){
 if(w.personal)return;
 w.personal={seed:(day(w.cursor)*2654435761+4700)>>>0||1,week:w.cursor,started:w.cursor,
 stocks:firms.map((_,i)=>({price:60+(i*47)%180,qty:0,cost:0,history:[],yearOpen:60+(i*47)%180})),
 deposits:[],divs:[],news:[],trades:[],closed:[],interest:0,dividends:0,fees:0,realized:0,
 expenses:w.history.reduce((a,h)=>a+h.spending,0),donations:0,gifts:[],sponsors:[],declined:{},paid:0,
 courses:[],completed:[],levels:{},badges:{},retired:null};
}
export function validate(p,cursor){
 if(p===undefined)return true;
 return !!p&&date(cursor)&&p.started<=p.week&&p.week<=cursor&&day(cursor)-day(p.week)<7&&date(p.week)&&date(p.started)&&valid(p.seed)&&p.seed<=4294967295&&(p.retired===null||p.retired===cursor)&&
 [p.interest,p.dividends,p.fees,p.expenses,p.donations,p.paid].every(valid)&&Number.isSafeInteger(p.realized)&&
 bounded(p.stocks,firms.length)&&p.stocks.length===firms.length&&p.stocks.every(s=>s&&positive(s.price)&&positive(s.yearOpen)&&valid(s.qty)&&valid(s.cost)&&!!s.qty===!!s.cost&&valid(s.qty*s.price)&&bounded(s.history,156)&&s.history.every(positive))&&
 Array.isArray(p.deposits)&&p.deposits.every(a=>a&&valid(a.id)&&positive(a.amount)&&date(a.start)&&a.start<=cursor&&date(a.due)&&a.due>cursor&&terms.some(([m,r])=>a.months===m&&a.rate===r)&&a.due===plus(a.start,a.months)&&a.interest===interest(a.amount,a.months,a.rate))&&
 new Set(p.deposits.map(a=>a.id)).size===p.deposits.length&&
 bounded(p.divs,24)&&p.divs.every(a=>a&&date(a.due)&&a.due>cursor&&date(a.record)&&day(a.due)-day(a.record)===8&&positive(a.qty)&&positive(a.each)&&firms[a.index]&&positive(a.qty*a.each))&&
 new Set(p.divs.map(a=>a.index)).size===p.divs.length&&
 bounded(p.trades,120)&&bounded(p.closed,60)&&bounded(p.news,8)&&p.news.every(n=>n&&valid(n.index)&&firms[n.index])&&bounded(p.gifts,80)&&
 valid(capital(p))&&valid(portfolio(p).cost)&&validCareer(p,cursor);
}
function market(p,date){
 const draw=()=>{p.seed=(Math.imul(1664525,p.seed)+1013904223)>>>0;return p.seed/4294967296};
 const shock=()=>draw()*2-1;
 const economy=shock()*.009,sector=sectors.map(()=>shock()*.013);
 p.stocks.forEach((s,i)=>{
  const event=draw()<.009?Math.sign(shock()):0;
  const move=economy+sector[i%12]+shock()*[.016,.031,.052][firms[i].risk]+event*.04;
  const raw=s.price*(1+move);
  s.history.push(s.price);if(s.history.length>156)s.history.shift();
  s.price=Math.max(1,Math.floor(raw+draw()));
  if(event&&Math.sign(s.price-s.history.at(-1))===event)
   retain(p.news,{date,index:i,text:event>0?'Starke Nachfrage':'Steigende Kosten'},8);
 });
 p.week=date;
}
function result(w,delta){
 const h=w.history.at(-1);h.investment=(h.investment||0)+delta;
}
function investmentDay(w,d,book,announce){
 const p=w.personal;
 if(day(d)-day(p.week)>=7)market(p,d);
 for(const a of p.deposits.filter(a=>a.due===d)){
  book('Festgeld','Rückzahlung · '+a.bank,a.amount,true);
  book('Zinsen',a.bank,a.interest);
  result(w,a.interest);p.interest+=a.interest;
  retain(p.closed,a,60);
  announce('Festgeld fällig',a.bank+' · '+(a.amount+a.interest).toLocaleString('de-DE')+' €',d);
 }
 p.deposits=p.deposits.filter(a=>a.due!==d);
 // Record date is the closing balance on 31 March. Quote goes ex on 1 April.
 if(d.endsWith('-04-01'))p.stocks.forEach((s,i)=>{
  const each=i%3===0?0:Math.min(Math.floor(s.price*.035),Math.floor((s.price-s.yearOpen)*.22));
  if(each>0){
   s.price-=each;
   s.last={record:iso(day(d)-1),due:iso(day(d)+7),each};
   if(s.qty)p.divs.push({...s.last,index:i,qty:s.qty});
  }
  s.yearOpen=s.price;
 });
 for(const a of p.divs.filter(a=>a.due===d)){
  const amount=a.qty*a.each,code=firms[a.index].code;
  book('Dividende',code+' · '+a.qty+' × '+a.each+' €',amount);
  p.dividends+=amount;result(w,amount);
  retain(p.trades,{date:d,text:code+' · Dividende '+amount+' € · Stichtag '+a.record});
 }
 p.divs=p.divs.filter(a=>a.due!==d);
}
export function advance(w,until,entry,announce){
 const p=w.personal;
 for(let t=day(w.cursor)+1,end=day(until);t<=end;t++){
  const d=iso(t),book=(type,text,delta,move)=>entry(w,d,type,text,delta,move);
  investmentDay(w,d,book,announce);
  careerDay(p,d,book,announce);
 }
}
const interest=(amount,m,r)=>Math.round(amount*m*r/1200);
export function quote(w,q,profile){
 const p=w.personal,{op,index:i,amount}=q,d=w.cursor;
 requireValue(valid(i));
 const spend=v=>requireValue(positive(v)&&v<=w.cash&&!w.debt,'Nicht genügend frei verfügbares Guthaben.');
 if(op==='deposit'){
  const option=terms[i];requireValue(option&&positive(amount));spend(amount);
  const [months,rate]=option,bank=banks[i%3],gain=interest(amount,months,rate);
  requireValue(valid(amount+gain));
  return {bank,months,rate,amount,start:d,due:plus(d,months),interest:gain,id:w.seq};
 }
 if(op==='purchase'||op==='sale'){
  const s=p.stocks[i];requireValue(s&&positive(amount));
  const price=s.price,gross=price*amount,fee=Math.ceil(gross/400),buy=op==='purchase';
  requireValue(positive(gross)&&valid(gross+fee));
  if(buy)spend(gross+fee);
  else requireValue(amount<=s.qty,'Bestand reicht nicht aus.');
  const delta=(buy?-gross:gross)-fee,basis=buy?0:Math.round(s.cost*(amount/s.qty));
  requireValue(valid(w.cash+delta));
  return {price,gross,fee,basis,delta,profit:buy?0:delta-basis,amount,code:firms[i].code};
 }
 return careerQuote(w,q,profile,spend);
}
export function deal(w,q,entry,profile){
 const p=w.personal,d=w.cursor,a=quote(w,q,profile);
 requireValue(q.date===d&&q.token===JSON.stringify(a),'Konditionen geändert. Bitte erneut prüfen.');
 const book=(type,text,delta,move)=>entry(w,d,type,text,delta,move);
 if(q.op==='deposit'){
  book('Festgeld',a.bank,-a.amount,true);p.deposits.push(a);return 'Festgeld gebunden bis '+a.due;
 }
 if(q.op==='purchase'||q.op==='sale'){
  const s=p.stocks[q.index],buy=q.op==='purchase',text=(buy?'Kauf ':'Verkauf ')+a.amount+' × '+a.code+' zu '+a.price+' €';
  book('Aktien',text,buy?-a.gross:a.gross,true);
  book('Gebühr',a.code,-a.fee);
  s.qty+=buy?a.amount:-a.amount;
  s.cost+=buy?-a.delta:-a.basis;
  p.fees+=a.fee;p.realized+=a.profit;result(w,a.profit);
  retain(p.trades,{date:d,text:text+' · Gebühr '+a.fee+' €'+(buy?'':' · Ergebnis '+a.profit+' €')});
  return text;
 }
 return careerDeal(p,q,a,book);
}
export const charities=['Kinder- und Jugendförderung','Soziale Einrichtungen','Bildung','Gesundheitsförderung','Umweltschutz','Tierschutz','Gemeinnütziger Sport'].map((purpose,i)=>purpose+' · '+['Spielinseln','Brückenhof','Buchlicht','Gesundpfad','Waldmorgen','Pfotenhafen','Teamwiese'][i]+' (fiktiv)');
export const courses=['Trainingssteuerung','Taktik','Spielanalyse','Mannschaftsführung','Nachwuchsförderung','Medienkompetenz','Sportpsychologie','Internationale Fortbildung','Vereinsmanagement'];
export const topics=['Belastung planen','Spielsysteme vergleichen','Partien auswerten','Konflikte moderieren','Talente begleiten','Interviews üben','Druck bewältigen','Trainerpraxis im Ausland','Vereinsabläufe verstehen'];
export const languages=['Deutsch','Englisch','Spanisch','Französisch','Italienisch','Portugiesisch','Niederländisch'];
export const levels=['Keine Kenntnisse','Grundkenntnisse','Fortgeschritten','Fließend'];
export const partners=['Sportbekleidung','Fahrzeuge','Luxusuhren','Versicherungen','Technologie','Freizeit','Fitness','Fruchtsäfte','Tourismus'].map((sector,i)=>({sector,name:['Flankengarn','Kurvenwind','Taktgold','Polarisbogen','Linsenfunke','Wegfest','Kraftquellum','Fruchtkurve','Reisefeld'][i]}));
const unique=(rows,key)=>new Set(rows.map(a=>a[key])).size===rows.length;
function validCareer(p,cursor){
 return bounded(p.sponsors,3)&&p.sponsors.every(s=>s&&valid(s.index)&&s.start<=cursor&&s.next>cursor&&valid(s.months)&&partners[s.index]&&positive(s.amount)&&date(s.start)&&date(s.next)&&date(s.end)&&s.next<=s.end&&(!s.renewal||s.renewal.index===s.index&&s.renewal.start===s.end&&positive(s.renewal.amount)&&date(s.renewal.end)&&s.renewal.end>s.end))&&unique(p.sponsors,'index')&&
 bounded(p.courses,2)&&p.courses.every(a=>a&&a.start<=cursor&&a.due>cursor)&&bounded(p.completed,30)&&[...p.courses,...p.completed].every(c=>c&&positive(c.cost)&&date(c.due)&&date(c.start)&&['language','course'].includes(c.op)&&typeof c.label==='string')&&unique(p.courses,'op')&&
 p.levels&&Object.values(p.levels).every(v=>valid(v)&&v<=3)&&p.declined&&p.badges&&
 [p.declined,p.badges,p.levels].every(m=>typeof m==='object'&&!Array.isArray(m))&&
 [...p.gifts,...p.closed,...p.news,...p.trades].every(r=>r&&typeof r==='object')&&
 (!p.retired||p.retired===p.retiredAt);
}
export function study(p,op,index,d){
 const lang=op==='language',level=lang?(p.levels[index]||0):0;
 const name=(lang?languages:courses)[index];
 if(!name||level>=3||p.completed.some(c=>c.op===op&&c.index===index&&c.level===level))return null;
 const days=lang?[42,84,126][level]:28+index*7;
 const cost=lang?[450,900,1650][level]:600+index*350;
 const required=!lang&&index===7&&!p.completed.some(c=>c.op==='course'&&c.index===0);
 return {op,index,level,label:name+(lang?' · '+levels[level+1]:''),days,cost,start:d,due:iso(day(d)+days),required};
}
export function sponsorship(w,i,profile,years=1,demand=1){
 const p=w.personal,current=p.sponsors.find(s=>s.index===i),partner=partners[i];
 if(!partner||current?.renewal||(!current&&p.sponsors.length>=3)||p.declined[i]===w.cursor.slice(0,7))return null;
 const start=current?.end||w.cursor,end=plus(start,years*12);
 const base=Math.round((120+profile.rep**2*.45)*(1+i*.025)/10)*10;
 return {index:i,start,end,amount:Math.round(base*demand),years,demand,renew:!!current,
  accepted:profile.score(demand,years)>=1/(1+(profile.rep+i*11)%16/100)};
}
function careerQuote(w,q,profile,spend){
 const {op,index:i,amount}=q,p=w.personal;
 requireValue(valid(i));
 if(op==='donate'){
  requireValue(charities[i]);spend(amount);return {amount,label:charities[i]};
 }
 if(op==='course'||op==='language'){
  const c=study(p,op,i,w.cursor);
  requireValue(c&&!c.required&&!p.courses.some(a=>a.op===op),'Kurs nicht verfügbar.');
  spend(c.cost);return c;
 }
 requireValue(['partner','decline'].includes(op)&&[1,2,3].includes(q.years)&&profile.steps.some(s=>s.value===q.demand));
 const a=sponsorship(w,i,profile,q.years,q.demand);
 requireValue(a);return a;
}
function careerDeal(p,q,a,book){
 if(q.op==='donate'){
  book('Spende',a.label,-a.amount);p.donations+=a.amount;
  retain(p.gifts,{...a,date:q.date},80);return 'Gespendet · '+a.label;
 }
 if(q.op==='course'||q.op==='language'){
  book('Bildung',a.label,-a.cost);p.courses.push(a);return 'Gebucht · '+a.label;
 }
 if(q.op==='decline'){p.declined[a.index]=q.date.slice(0,7);return true}
 if(!a.accepted)return false;
 if(a.renew)p.sponsors.find(s=>s.index===a.index).renewal=a;
 else p.sponsors.push({...a,next:plus(a.start,1),months:0});
 return partners[a.index].name+' · Vertrag bis '+a.end;
}
function careerDay(p,d,book,announce){
 for(const a of p.courses.filter(c=>c.due===d)){
  p.completed.push(a);if(a.op==='language')p.levels[a.index]=a.level+1;
  announce('Abschluss',a.label,d);
 }
 p.courses=p.courses.filter(c=>c.due!==d);
 for(const a of p.sponsors){
  const name=partners[a.index].name;
  if(!a.renewal&&day(a.end)-day(d)===30)announce('Persönlicher Sponsor',name+' · noch 30 Tage',d);
  if(a.next!==d)continue;
  book('Werbung',name,a.amount);p.paid+=a.amount;
  a.next=plus(a.start,++a.months+1);
  if(d===a.end&&a.renewal){
   const next=a.renewal;delete a.renewal;
   Object.assign(a,next,{next:plus(d,1),months:0});
  }
 }
 p.sponsors=p.sponsors.filter(s=>s.end>d);
}
export function milestones(g,total){
 const c=g.career,w=c.wallet,p=w.personal,stations=c.stations||[],titles=c.titles||[];
 const count=k=>stations.reduce((sum,s)=>sum+(s[k]||0),0);
 const title=types=>titles.some(t=>types.includes(t.type));
 return [['contract','Erster Trainervertrag',!!g.coach],['win','Erster Sieg',count('w')],
 ...[100,250,500,1000].map(n=>['games'+n,n+' Vereinsspiele',count('games'),n]),
 ['promo','Erster Aufstieg',title(['promo'])||stations.some(s=>s.seasons?.some(r=>r.promoted))],
 ['league','Erste Meisterschaft',title(['league'])],['cup','Erster Pokalsieg',title(['national'])],
 ['uefa','Internationaler Titel',title(['cl','el','ecl','ucl','uel','uecl','em','wm'])],
 ['nation','EM oder WM gewonnen',title(['em','wm'])],
 ['study','Erster Lehrgang',p.completed.some(a=>a.op==='course')],['lang','Erste Sprachstufe',Object.keys(p.levels).length],
 ...[0,1].map(i=>['asset'+i,i?'Erstes Fahrzeug':'Erste Immobilie',w.assets.some(a=>a.group===i)||w.journal.some(r=>r.type===(i?'Fahrzeuge':'Immobilien')&&r.delta<0)]),
 ['bank','Erstes Festgeld',p.deposits.length+p.closed.length],['shares','Erste Aktie',p.stocks.some(s=>s.qty)||p.trades.length],
 ['ad','Erster Werbevertrag',p.sponsors.length||p.paid],['help','Erste Vereinshilfe',w.support],['gift','Erste Spende',p.donations],
 ...[1,10,100].map(n=>['million'+n,n+' Mio. € Vermögen',total,n*1000000])];
}
export function mark(g,total,historical=false){
 const w=g.career.wallet,p=w.personal;
 for(const [key,,value,goal=1] of milestones(g,total))if(Number(value)>=goal&&!p.badges[key])p.badges[key]=historical?'Bestand · Datum unbekannt':w.cursor;
}
