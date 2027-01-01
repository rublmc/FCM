const dayMs=86_400_000;
const date=(year,month,day)=>new Date(Date.UTC(year,month,day));
const dateLabel=new Intl.DateTimeFormat('de-DE',{day:'2-digit',month:'2-digit',year:'numeric',timeZone:'UTC'});

// The simulation stores the expiry season as a year. Use the active competition’s cutoff.
export function contractEndISO(year,annual=false){
  const limit=Number(year);
  return Number.isInteger(limit)&&limit>=1900&&limit<=9999?limit+(annual?'-12-31':'-06-30'):null;
}
export function contractTerm(year,today,annual=false){
  const limit=Number(year);
  if(!contractEndISO(year)||!/^\d{4}-\d{2}-\d{2}$/.test(today)){
    return {text:'–',end:null,days:Infinity,tone:'neutral'};
  }
  const [y,m,d]=today.split('-').map(Number);
  if(m<1||m>12||d<1||d>date(y,m,0).getUTCDate())return {text:'–',end:null,days:Infinity,tone:'neutral'};
  const start=date(y,m-1,d), end=annual?date(limit,11,31):date(limit,5,30);
  const days=(end-start)/dayMs;
  const tone=days<=90?'urgent':days<=365?'soon':'neutral';
  const base={end:dateLabel.format(end),days,tone};
  if(days<0)return {...base,text:'Abgelaufen'};
  if(days===0)return {...base,text:'Läuft heute aus'};
  let months=(limit-y)*12+(annual?12:6)-m;
  if(!annual&&d>30)months--;
  if(months===0)return {...base,text:days+(days===1?' Tag':' Tage')};
  const years=Math.floor(months/12), rest=months%12;
  const text=years?years+' J.'+(rest?' '+rest+' M.':''):rest+(rest===1?' Monat':' Monate');
  return {...base,text};
}
