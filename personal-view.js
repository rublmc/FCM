import {stages,speech,boost} from './development.js';
import {terms,banks,partners,sponsorship,study,courses,topics,languages,levels,charities,firms,risks,portfolio,day} from './personal.js';
import {escape as e,exactEuro as euro,compactEuro as short,btn,panel,select,link,row} from './ui.js';
import {clubOps,core} from './kernel.js';
const action=(text,id,primary=false)=>btn(text,'personal:'+id,{primary});
const facts=pairs=>'<dl class="facts">'+pairs.map(([k,v])=>'<dt>'+e(k)+'</dt><dd>'+e(v)+'</dd>').join('')+'</dl>';
const block=(title,body)=>panel(e(title),body,{symbol:'coins',classes:'personal'});
const group=(label,content)=>'<details><summary>'+e(label)+'</summary>'+content+'</details>';
const percent=n=>n.toLocaleString('de-DE',{maximumFractionDigits:2})+' %';
const input=(title,initial='')=>'<label class="field">'+title+'<input id="personal-count" type="text" inputmode="numeric" maxlength="15" value="'+initial+'"></label>';
const earnings=w=>facts([['Gehalt bisher',euro(w.salary)],['Zinsen',euro(w.p.interest)],['Dividenden',euro(w.p.dividends)],['Persönliche Werbung',euro(w.p.paid)],['Einnahmen',euro(w.income)],['Ausgaben',euro(w.p.expenses)],['Vereine unterstützt',euro(w.support)],['Gespendet',euro(w.p.donations)]]);
export function investments(w){
 const b=portfolio(w.p);
 return [['Festgeld',short(b.fixed)],['Depot',short(b.depot)],['Ausgaben',short(w.p.expenses)],['Spenden',short(w.p.donations)]];
}
function chart(s,n=156){
 const data=[...s.history.slice(-n),s.price];
 if(data.length<2)return '<p>Noch kein Wochenverlauf.</p>';
 const low=Math.min(...data),high=Math.max(...data);
 const pts=data.map((v,i)=>[3+294*i/(data.length-1),66-60*(v-low)/(high-low||1)].join(',')).join(' ');
 return '<svg viewBox="0 0 300 72" width="100%" role="img" aria-label="Kursverlauf"><polyline fill="none" stroke="currentColor" stroke-width="2" points="'+pts+'"/></svg><small>'+s.history.slice(-n).length+' Wochen · Tief '+euro(low)+' · Hoch '+euro(high)+'</small>';
}
const field=(label,key,items,val)=>select(label,'personal-'+key,items,val);
const periods=[[4,'1 Monat'],[13,'3 Monate'],[52,'1 Jahr'],[156,'Gesamter Verlauf']];
let sector='Alle',risk='Alle',sort='Name';
function exchange(p){
 const list=firms.map((f,i)=>({...f,i,s:p.stocks[i]})).filter(f=>(sector==='Alle'||f.sector===sector)&&(risk==='Alle'||risks[f.risk]===risk));
 list.sort((a,b)=>sort==='Kurs'?a.s.price-b.s.price:a.name.localeCompare(b.name));
 return block('Aktienmarkt · '+p.week,field('Branche','sector',['Alle',...new Set(firms.map(f=>f.sector))],sector)+field('Risiko','risk',['Alle',...risks],risk)+field('Sortierung','sort',['Name','Kurs'],sort)+
 (p.news.length?group('Wirtschaftsmeldungen',p.news.map(a=>'<p>'+e(a.date+' · '+firms[a.index].name+' · '+a.text)+'</p>').join('')):'')+
 (list.map(({name,i,code,s,sector,risk})=>row(name+' · '+code,e(sector+' · '+risks[risk]+(s.history.length?' · '+percent((s.price/s.history.at(-1)-1)*100):'')),'personal:stock:'+i,'chart',euro(s.price))).join('')||'<p>Keine passenden Unternehmen.</p>'));
}
function depot(w,end=false){
 const p=w.p,b=portfolio(p);
 return block('Depot · '+b.count+' Unternehmen',facts([['Wert',euro(b.depot)],['Anschaffung inkl. Gebühren',euro(b.cost)],['Nicht realisiert',euro(b.depot-b.cost)],['Realisiert',euro(p.realized)],['Dividenden',euro(p.dividends)],['Handelsgebühren',euro(p.fees)]])+
 p.divs.map(a=>'<p>'+e(firms[a.index].code+' · Bestand '+a.record+' · '+a.qty+' × '+euro(a.each)+' am '+a.due)+'</p>').join('')+
 p.stocks.map((s,i)=>s.qty?group(firms[i].name+' · '+s.qty+' Stück',facts([['Ø inkl. Gebühren',(s.cost/s.qty).toLocaleString('de-DE',{maximumFractionDigits:2})+' €'],['Kurs',euro(s.price)],['Wert',euro(s.qty*s.price)],['Ergebnis',euro(s.qty*s.price-s.cost)+' · '+percent((s.qty*s.price/s.cost-1)*100)]])+(end?'':action('Handeln','stock:'+i))):'').join('')+
 group('Anlageergebnis pro Saison',w.history.map(h=>'<p>'+e(h.season)+' · '+euro(h.investment||0)+'</p>').join(''))+
 group('Letzte Geschäfte',p.trades.map(a=>'<p>'+e(a.date+' · '+a.text)+'</p>').join('')));
}
function deposits(p,end=false){
 const info=a=>facts([['Anbieter',a.bank],['Laufzeit',a.months+' Monate'],['Zeitraum',a.start+' – '+a.due],['Kapital',euro(a.amount)],['Jahreszins',percent(a.rate)],['Zinsen',euro(a.interest)],['Auszahlung',euro(a.amount+a.interest)]]);
 return block('Festgeld · gebunden',p.deposits.map(info).join('')||'<p>Keine offenen Anlagen.</p>')+
 (end?'':block('Neue Anlage',terms.map(([m,r],i)=>row(banks[i%3],m+' Monate · '+percent(r)+' p. a.','personal:deposit:'+i,'coins')).join('')))+
 (p.closed.length?block('Abgeschlossene Anlagen',p.closed.map(a=>group(a.due+' · '+a.bank,info(a))).join('')):'');
}
function ads(w,end=false){
 const p=w.p;
 return block('Persönliche Sponsoren · '+p.sponsors.length+'/3',p.sponsors.map(s=>facts([['Partner',partners[s.index].name],['Branche',partners[s.index].sector],['Vertrag',s.start+' – '+(s.renewal?.end||s.end)],['Monatlich',euro(s.amount)],['Nächste Zahlung',s.next],...(s.renewal?[['Anschluss ab '+s.end,euro(s.renewal.amount)+'/Monat']]:[])])+
 (s.renewal||end?'':action('Verlängern','partner:'+s.index))).join('')||'<p>Keine laufenden Verträge.</p>')+
 (end||p.sponsors.length>=3?'':block('Angebote',partners.map((a,i)=>{
 const offer=sponsorship(w,i,w.profile);return offer&&!offer.renew?row(a.name,a.sector+' · '+euro(offer.amount)+'/Monat','personal:partner:'+i,'hand'):'';
 }).join('')||'<p>Keine weiteren Angebote für diesen Monat.</p>'));
}
function qualifications(w){
 const l=w.license,p=w.p;
 return facts([['Lizenz',l.name],...(p.license?[['Verliehen',p.license.date]]:[]),...(l.next?[[l.next+' · fehlt',l.missing.join(' · ')]]:[]),
 ...courses.map((c,i)=>[c,stages[l.lv[i]]+' · +'+2*l.lv[i]+' %']),
 ...w.effects,...languages.flatMap((c,i)=>p.levels[i]?[[c,levels[p.levels[i]]+' · '+w.reach[i]+' im Kader · +'+speech[p.levels[i]]+' %']]:[]),
 ...p.courses.map(c=>[c.label,'bis '+c.due])]);
}
function lessons(w,lang){
 const p=w.p,op=lang?'language':'course',active=p.courses.find(a=>a.op===op);
 const course=(label,i)=>{
  const a=study(p,op,i,w.cursor),count=w.reach[i];
  const title=label+' · '+(lang?levels[p.levels[i]||0]+' · '+count+' im Kader':stages[w.license.lv[i]]);
  if(!a)return group(title,'<p>Abgeschlossen</p>');
  return group(title,'<p>'+e(lang?'Kommunikation bei positiven Gesprächen und Ansprachen · bis +'+speech[a.level+1]+' %':topics[i]+' · bis +'+2*(a.level+1)+' %')+'</p>'+
    facts([['Nächste Stufe',a.label],['Dauer',a.days+' Tage'],['Privatkosten',euro(a.cost)],['Bei Beginn heute',a.due]])+
    (!active?action('Teilnehmen',op+':'+i):''));
 };
 return block(lang?'Sprachkurse':'Weiterbildung',(!lang?qualifications(w)+link('Sprachkurse','manager/Sprachkurse'):'<p>Individuelle Angaben zuerst, sonst Näherung nach Fußballnation. Nur der höchste passende Sprachbonus zählt.</p>')+
 (active?'<p>'+e(active.label+' · läuft bis '+active.due+(active.visit?' · Präsenz '+active.visit.iso+(active.visit.slot==='am'?' VM':' NM'):''))+'</p>':'')+'<p>Berufsbegleitend im Selbststudium. Nur die jeweils höchste Stufe wirkt.</p>'+
 (lang?languages.map((l,i)=>w.reach[i]?course(l,i):'').join('')+(w.reach.some(n=>!n)?group('Weitere Sprachen',languages.map((l,i)=>!w.reach[i]?course(l,i):'').join('')):''):courses.map(course).join('')));
}
function achievements(w){
 return block('Karriereerfolge',w.badges.map(([key,title,value,goal=1])=>'<p><b>'+e((w.p.badges[key]?'✓ ':'○ ')+title)+'</b><br>'+e(w.p.badges[key]||(goal>1?(key.startsWith('million')?short(value):value)+' / '+(key.startsWith('million')?short(goal):goal):'Noch offen'))+'</p>').join(''));
}
function profile(w){
 const p=w.p,c=w.profile,end=p.retired,st=w.stations,all=st.flatMap(x=>x.seasons||[]);
 const info=block(end?'Abschlussbilanz · '+end:'Trainerprofil',facts([['Manager',w.manager],['Verein',w.clubName],['Vertrag bis',w.coach?.untilYear||'–'],['Jahresgehalt',euro(w.annual)],['Karriere seit',st[0]?.from||'–'],['Saisons abgeschlossen',c.seasons],['Trainerruf',c.rep+'/100'],['Vereinsspiele',c.games],['S / U / N',[c.wins,c.draws,c.games-c.wins-c.draws].join(' / ')],['Auf- / Abstiege',all.filter(a=>a.promoted).length+' / '+all.filter(a=>a.relegated).length],['Persönliche Sponsoren',p.sponsors.length],['Gesamtvermögen',euro(w.net)]])+
 group('Stationen und Titel',st.map(a=>'<p>'+e(a.club+' · '+a.from+' – '+(a.to||end||'heute'))+'</p>').join('')+
 w.titles.filter(t=>t.type!=='promo').map(t=>'<p>'+e(t.season+' · '+t.name)+'</p>').join('')+
 (w.nation?'<p>Nationalteam · '+e(w.nation)+'</p>':'')+w.international.map(t=>'<p>'+e(t)+'</p>').join(''))+
 qualifications(w)+group('Qualifikationen und Sprachen',p.completed.map(a=>'<p>'+e(a.due+' · '+a.label)+'</p>').join('')+facts(languages.map((l,i)=>[l,levels[p.levels[i]||0]]))+
 p.courses.map(a=>'<p>'+e(a.label+' · begonnen '+a.start)+'</p>').join(''))+earnings(w)+btn('JSON-Backup','backup-current'));
 return end?info+block('Besitz',facts([['Privatkonto',euro(w.cash)],['Offene Kosten',euro(w.debt)],...w.assets.map(a=>[a.title,euro(a.value)])]))+deposits(p,true)+depot(w,true)+ads(w,true)+achievements(w)+link('Zum Startbildschirm','start'):
 info+block('Karriereabschluss',action('In den Ruhestand gehen','retire'));
}
export function personalPage(tab){
 const w=clubOps.personal();w.cursor=w.date;w.personal=w.p;
 const p=w.p;
 if(p.retired)return profile(w);
 const views={'Trainerprofil':()=>profile(w),'Karriereerfolge':()=>achievements(w),'Festgeld':()=>deposits(p),'Aktienmarkt':()=>exchange(p),'Mein Depot':()=>depot(w),
 'Persönliche Sponsoren':()=>ads(w),'Trainerlehrgänge':()=>lessons(w,false),'Sprachkurse':()=>lessons(w,true),
 'Spenden':()=>block('Gemeinnützige Spenden',facts([['Verfügbar',euro(w.cash)],['Bisher gespendet',euro(p.donations)]])+
 charities.map((a,i)=>row(a,'Freiwillig · nur Spielgeld','personal:donate:'+i,'hand')).join('')+
 group('Spendenhistorie',p.gifts.map(a=>'<p>'+e(a.date+' · '+a.label)+' · '+euro(a.amount)+'</p>').join('')))};
 return views[tab]();
}

export function connectPersonal({show,refresh,render,dialog}){
 let pending,order,stock;
 document.addEventListener('change',({target:t})=>{
  switch(t.dataset.setting){
   case 'personal-sector':sector=t.value;break;
   case 'personal-risk':risk=t.value;break;
   case 'personal-sort':sort=t.value;break;
   case 'personal-period':dialog.querySelector('#series').innerHTML=chart(stock,+t.value);return;
   default:return;
  }
  refresh();
 });
 const value=k=>Number(dialog.querySelector('[data-setting="personal-'+k+'"]')?.value);
 function review(op){
  const text=dialog.querySelector('#personal-count')?.value||'';
  const q={...pending,op,amount:/^\d+$/.test(text)?Number(text):0,years:value('years'),demand:value('demand')};
  const a=clubOps.quote(q),cash=clubOps.wealth().cash;
  let rows=[],delta=0;
  if(op==='deposit'){
   delta=-a.amount;
   rows=[['Anbieter',a.bank],['Fest gebunden ab',a.start],['Keine Kündigung vor',a.due],['Jahreszins',percent(a.rate)],['Zinsen',euro(a.interest)],['Auszahlung',euro(a.amount+a.interest)]];
  }else if(op==='purchase'||op==='sale'){
   delta=a.delta;
   rows=[[op==='sale'?'Verkauf':'Kauf',a.amount+' × '+a.code],['Kurs',euro(a.price)],['Kurswert',euro(a.gross)],['Gebühr',euro(a.fee)]];
   if(op==='sale')rows.push(['Realisiert',euro(a.profit)]);
  }else if(op==='partner'||op==='decline'){
   rows=[[op==='decline'?'Angebot ablehnen':'Werbepartner',partners[q.index].name],['Monatlich',euro(a.amount)],['Laufzeit',a.start+' – '+a.end]];
  }else{
   delta=-(a.cost||a.amount);rows=[['Zweck',a.label],...(a.days?[['Dauer',a.days+' Tage']]:[]),a.due?['Abschluss',a.due]:['Spende','Unwiderruflich']];
  }
  if(a.days){
    q.half=value('half')===1?'pm':'am';
    const v=clubOps.visit('boss',q.half);q.visitDate=v.iso;
    rows.push(['Pflichttermin',v.iso+' · '+(v.slot==='am'?'Vormittag':'Nachmittag')],['Training',v.sub||'Kein Vertretungsbedarf']);
  }
  if(delta)rows.push(['Buchung',euro(delta)],['Verbleibend',euro(cash+delta)]);
  order={...q,token:JSON.stringify(a)};
  show('Verbindlich prüfen',facts(rows)+action(op==='partner'?'Angebot abgeben':'Bestätigen','confirm',true));
 }
 return function command(id){
  const [scope,op,key]=id.split(':'),i=Number(key);
  if(scope!=='personal')return false;
  try{
   if(op==='confirm'){
    const q=order;order=null;if(!q)return true;
    if(!clubOps.privateDeal(q)){show('Gegenangebot abgelehnt','<p>Die Forderung war zu hoch.</p>'+action('Nachverhandeln','partner:'+q.index));return true}
    dialog.close();refresh();return true;
   }
   if(op==='review'){review(key);return true}
   if(op==='last'&&pending?.op==='retire'){
    pending.op='final';
    show('Endgültiger Abschluss','<p>Der Spielstand bleibt als Bilanz erhalten. Die Karriere lässt sich danach nicht weiterspielen.</p>'+action('Karriere endgültig beenden','final'));return true;
   }
   if(op==='final'){
    if(pending?.op!=='final')return true;
    const q=pending;pending=null;
    clubOps.retire(q.slot,q.seq).then(()=>{dialog.close();render(true)}).catch(err=>show('Abschluss fehlgeschlagen',e(err.message)));return true;
   }
   const w=clubOps.personal(),p=w.p;
   pending={slot:w.slot,seq:w.seq,clubId:w.clubId,date:w.date,op,index:i};order=null;
   const check=(label='Prüfen',type=op)=>action(label,'review:'+type,true);
   const cash=facts([['Verfügbar',euro(w.cash)]]);
   if(op==='stock'){
    const f=firms[i],s=stock=p.stocks[i];
    show(f.name+' · '+f.code,'<p>'+e(f.description+' · '+f.sector+' · Risiko '+risks[f.risk])+'</p>'+
      facts([['Kurs',euro(s.price)],['Bestand',s.qty],['Letzte Dividende',s.last?euro(s.last.each)+' · Stichtag '+s.last.record+' · Zahlung '+s.last.due:'–']])+
      field('Zeitraum','period',periods,156)+'<div id="series">'+chart(s)+'</div>'+cash+input('Stückzahl',1)+check('Kaufen','purchase')+(s.qty?check('Verkaufen','sale'):''));
   }else if(op==='partner'){
    const a=sponsorship({personal:p,cursor:w.date},i,w.profile);
    show(partners[i].name,'<p>'+e(partners[i].sector)+' · '+euro(a.amount)+' monatlich</p>'+field('Vergütung','demand',w.profile.steps.map(s=>[s.value,s.label]),1)+field('Jahre','years',[1,2,3],1)+check()+(a.renew?'':check('Ablehnen','decline')));
   }else if(op==='deposit'||op==='donate'){
    show(op==='deposit'?banks[i%3]+' · '+terms[i][0]+' Monate':charities[i],cash+input('Ganze Euro')+check());
   }else if(op==='retire'){
    show('Karriere beenden','<p>Die Simulation stoppt dauerhaft. Besitz bleibt erhalten. Künftige Zahlungen entfallen.</p>'+
     facts([['Trainervertrag',w.coach?.untilYear||'–'],['Werbeverträge',p.sponsors.length],['Offenes Festgeld',p.deposits.length],['Aktienpositionen',portfolio(p).count],['Kurse',p.courses.length],['Offene Erfolge',w.badges.filter(([k])=>!p.badges[k]).length]])+btn('JSON-Backup','backup-current')+action('Weiter zum Abschluss','last'));
    }else if(op==='course'||op==='language'){
    show('Ein Präsenztermin','<p>Sonst flexibles Selbststudium. Bei Spielverlegung wird der Termin kostenlos verschoben.</p>'+field('Zeitfenster','half',[[0,'Vormittag'],[1,'Nachmittag']],0)+check());
   }else review(op);
  }catch(err){show('Bitte prüfen',e(err.message))}
  return true;
 };
}
