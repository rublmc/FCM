const FICTIONAL_LEAGUES = [["at1","AT",1,12],["at2","AT",2,16],["be1","BE",1,18],["br1","BR",1,20],["br2","BR",2,20],["ch1","CH",1,12],["cz1","CZ",1,16],["bl1","DE",1,18],["bl2","DE",2,18],["de3","DE",3,20],["en1","EN",1,20],["en2","EN",2,24],["en3","EN",3,24],["es1","ES",1,20],["es2","ES",2,22],["es3a","ES",3,20],["es3b","ES",3,20],["fr1","FR",1,18],["fr2","FR",2,18],["gr1","GR",1,14],["it1","IT",1,20],["it2","IT",2,20],["it3a","IT",3,20],["it3b","IT",3,20],["it3c","IT",3,20],["nl1","NL",1,18],["nl2","NL",2,20],["no1","NO",1,16],["pt1","PT",1,18],["pt2","PT",2,18],["ru1","RU",1,16],["sa1","SA",1,18],["sk1","SK",1,12],["tr1","TR",1,18],["ua1","UA",1,16],["us1e","US",1,15],["us1w","US",1,15]];
const FICTIONAL_DB_ID = 'fcm-fictional-2026-27';
function buildFictionalDatabase() {
    const leagues={},clubs={},players=[];
    const starts=['Aver','Belor','Cevan','Daren','Elvar','Firun','Garen','Hovar','Ivel','Joran','Kael','Luvan','Meran','Nivar','Orlan','Pavel','Quiran','Ravel','Sorun','Tivar','Uvar','Valen','Wiran','Xeran','Yorin','Zavel'];
    const ends=['fels','hain','tal','ried','mark','heim','grund','furt','brück','au','stedt','moor','berg','wald','burg','quell','bach','steg','wacht','bühl'];
    const positions=['TW','TW','TW','LV','LV','RV','RV','IV','IV','IV','IV','DM','DM','ZM','ZM','OM','LM','RM','LA','RA','ST','ST','ST'];
    for (const [lid,country,tier,count] of FICTIONAL_LEAGUES) {
        leagues[lid]={id:lid,name:`${tier}. Liga ${COUNTRY_LABELS[country] || country}`,country,tier};
        for (let i=0;i<count;i++) {
            const id=`fiction-${lid}-${i+1}`;
            const town=starts[(i+tier*3)%starts.length]+ends[(i*3+tier)%ends.length];
            const name=`SV ${town} ${country}`;
            const strength=8.1-(tier-1)*.65-i*.068;
            const capacity=9500+Math.round(Math.max(0,strength-5)*10000);
            clubs[id]={id,name,leagueId:lid,budget:Math.round((strength-4)*4800000),stadium:{name:`Arena ${town}`,capacity}};
            positions.forEach((pos,j)=>{
                const index=players.length;
                const first=starts[(index*7+j)%starts.length]+['io','en','as','in'][index%4];
                const last=starts[(i+j*3)%starts.length]+ends[(index*7)%ends.length];
                const rating=Math.round((strength-(j%5)*.24)*10)/10;
                players.push({id:`${id}-${j+1}`,clubId:id,name:`${first} ${last}`,pos,nat:country,
                    age:18+(index*7)%17,rating,potential:Math.min(10,rating+.4+(j%4)*.2),
                    salary:Math.round((rating-3)*134000),contractUntil:2027+(j%4)});
            });
        }
    }
    return {leagues,clubs,players,updates:[],referenceData:{}};
}
