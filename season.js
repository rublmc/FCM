// Preparation start (MM-DD), mid-season rest weeks, two registration periods.
// Recurring game rules, not a calendar of statutory deadlines.
export const profiles={
 DE:['07-06',3,'01-01/01-31','07-01/08-31'],
 AT:['07-01',4,'01-01/02-06','07-01/09-05'],
 CH:['07-01',4,'01-15/02-15','07-01/09-08'],
 NL:['07-04',2,'01-01/02-03','07-01/09-02'],
 FR:['07-09',2,'01-01/02-02','07-01/09-01'],
 IT:['07-12',1,'01-02/02-02','07-01/09-01'],
 ES:['07-10',1,'01-02/02-02','07-01/08-31'],
 PT:['07-04',1,'01-01/02-03','07-01/09-02'],
 BE:['07-01',2,'01-01/02-03','07-01/09-06'],
 TR:['07-05',2,'01-10/02-10','07-01/09-12'],
 GR:['07-11',2,'01-01/01-31','07-01/09-10'],
 EN:['07-08',0,'01-01/02-01','06-15/09-01'],
 SC:['07-01',1,'01-01/02-01','06-15/09-01'],
 NO:['01-28',0,'01-15/03-31','07-15/08-31'],
 CZ:['07-01',4,'01-01/02-20','07-01/09-08'],
 SK:['07-01',4,'01-01/02-20','07-01/09-05'],
 UA:['07-02',4,'01-25/03-01','07-01/09-05'],
 RU:['07-01',4,'01-20/02-20','07-01/09-05'],
 BR:['01-02',0,'01-02/03-03','07-10/09-02'],
 US:['01-15',0,'01-25/04-20','07-15/08-20'],
 SA:['07-15',3,'01-01/01-31','07-01/09-10']
};
export const calendarYear=c=>profiles[c]?.[0]?.startsWith('01')||false;
// Dated exceptions never recur in another year. Existing signed moves
// retain their stored executeFrom, even when the rules change.
const datedWindows={US:{2026:['01-26/03-26','07-13/09-02']}};
export function registration(c,iso){
 const year=+iso.slice(0,4),windows=(profiles[c]||profiles.DE).slice(2);
 for(const y of [year,year+1])for(const [i,range] of (datedWindows[c]?.[y]||windows).entries()){
  const [a,b]=range.split('/').map(x=>y+'-'+x);
  if(iso<a)return {open:false,key:null,label:'geschlossen',nextOpenISO:a,closesISO:null};
  if(iso<=b)return {open:true,key:y+(i?'S':'W'),label:(calendarYear(c)?!i:i)?'Hauptfenster':'Zwischenfenster',nextOpenISO:null,closesISO:b};
 }
}

// Keep six weekends after the last league match for the existing cup finals.
// Each Wednesday/Saturday pair saves one week. Leave the international gaps
// after rounds 4, 8 and 12 and the middle break intact.
export function midweekRounds(total,half,excessDays){
 const rounds=new Set();
 let needed=Math.ceil(excessDays/7);
 for(let md=14;needed>0&&md<total;md+=4){
  if(md===half||md===half+1)continue;
  rounds.add(md);
  needed--;
 }
 if(needed>0&&total>=46)rounds.add(44);
 return rounds;
}
