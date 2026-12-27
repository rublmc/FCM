import {entries} from './world-catalog.js';

const schema = 1;
const canonical = new Map(entries.map(([id,name,country,association,confederation,source])=>[
    id,Object.freeze({id,name,country,association,confederation,source,playable:false,simulationMode:'background',ext:true})
]));

export function clubIdentityName(name) {
    return String(name??'').toLowerCase().normalize('NFD')
        .replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
}

export function legacyClubSlug(name){
    return String(name).toLowerCase().normalize('NFD')
        .replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'_').slice(0,30);
}

function indexName(index,club,country){
    if(!country||!club.name||club.reserve||club.generatedCrest)return;
    const key=country+'|'+clubIdentityName(club.name);
    const matches=index.get(key)||new Set();
    matches.add(club.id);
    index.set(key,matches);
}

const cachedIndexes=new WeakMap();
function byName(state){
    let cached=cachedIndexes.get(state);
    if(cached?.clubs===state.clubs&&cached?.worldClubs===state.worldClubs)return cached.index;
    const index=new Map();
    for(const c of Object.values(state.clubs||{})){
        indexName(index,c,c.country||state.leagues?.[c.leagueId]?.country);
    }
    for(const c of Object.values(state.worldClubs||{}))indexName(index,c,c.country);
    cachedIndexes.set(state,{clubs:state.clubs,worldClubs:state.worldClubs,index});
    return index;
}

const nativeUefaCountries=new Set('AT BE CH CZ DE EN ES FR GR IT NL NO PT SK TR UA'.split(' '));
const catalogUefaCountries=new Set(entries.filter(row=>row[4]==='UEFA').map(row=>row[2]));

export function isUefaClubCountry(country){
    return country==='LI'||nativeUefaCountries.has(country)||catalogUefaCountries.has(country);
}

export function clubCompetitionCountry(club,leagueCountry){
    // FC Vaduz plays in the Swiss league and enters the Liechtenstein Cup.
    if(club?.id==='ch1_fcvaduz'&&clubIdentityName(club.name)==='fc vaduz'&&leagueCountry==='CH')return 'LI';
    return leagueCountry||club?.country;
}

export function assertPlayableClub(club,leagues) {
    return Boolean(club&&!club.reserve&&club.playable!==false&&club.simulationMode!=='background'&&
        !String(club.id).startsWith('NAT_')&&Object.hasOwn(leagues||{},club.leagueId));
}

const legacySpelling=new Map([
    ['celtic fc',['SC','Celtic']],['celtic glasgow',['SC','Celtic']],
    ['aberdeen',['SC','FC Aberdeen']],
    ['rot weiss erfurt',['DE','FC Rot-Weiß Erfurt']],
    ['sv atlas',['DE','SV Atlas Delmenhorst']]
]);


export function resolveClubName(state,name,country) {
    const index=byName(state);
    const label=clubIdentityName(name);
    const exact=index.get(country+'|'+label);
    if(exact)return exact.size===1?[...exact][0]:null;
    const alias=legacySpelling.get(label);
    if(!alias||alias[0]!==country)return null;
    const matches=index.get(country+'|'+clubIdentityName(alias[1]));
    return matches?.size===1?[...matches][0]:null;
}

export function migrateWorldClubs(state){
    if((state.worldClubsSchema??0)>schema)throw Error('Das Vereinsregister benötigt eine neuere Testversion.');
    const saved=state.worldClubs||{};
    for(const id of Object.keys(saved)){
        if(!canonical.has(id))throw Error('Unbekannte Vereins-ID im Spielstand: '+id);
    }
    const next={};
    for(const [id,club] of canonical){
        if(Object.hasOwn(state.clubs||{},id))throw Error('Vereins-ID ist bereits in der nativen Datenbank belegt: '+id);
        next[id]={...saved[id],...club};
    }
    state.worldClubs=next;
    state.worldClubsSchema=schema;
    cachedIndexes.delete(state);
    return state;
}


export function legacyClubIdentity(state,club){
    if(!club?.ext||club.generatedCrest||!club.name)return null;
    const slug=legacyClubSlug(club.name);
    if(club.id!=='x_'+slug&&club.id!=='fr_'+slug)return null;
    const label=clubIdentityName(club.name);
    // Verified obsolete identifier used the manager's league as the opponent's country.
    if(club.id==='fr_fc_barcelona'&&label==='fc barcelona'&&
        clubIdentityName(state.clubs?.es1_fcbarcelona?.name)===label&&
        state.leagues?.[state.clubs.es1_fcbarcelona.leagueId]?.country==='ES'){
        return 'es1_fcbarcelona';
    }
    return resolveClubName(state,club.name,club.crestCountry||club.country);
}

export function isWorldClubId(id) {
    return canonical.has(id);
}

const isRecord=value=>Boolean(value&&typeof value==='object'&&!Array.isArray(value));

export function readLegacyWorldPlayers(rosters) {
    if(!isRecord(rosters))throw Error('Ungültige bisherige ROW-Kaderliste.');
    const players=[];
    for(const [clubId,roster] of Object.entries(rosters)){
        if(!isWorldClubId(clubId)||!Array.isArray(roster))throw Error('Ungültiger ROW-Kader: '+clubId);
        for(const player of roster){
            if(!isRecord(player)||player.clubId!==clubId)throw Error('Widersprüchliche ROW-Vereinszuordnung: '+clubId);
            players.push(player);
        }
    }
    return players;
}

export function unifyDatabasePlayers(data) {
    if(!Object.hasOwn(data,'worldRosters'))return data;
    if(!Array.isArray(data.players))throw Error('Spielerliste fehlt.');
    const {worldRosters,...rest}=data;
    return {...rest,players:data.players.concat(readLegacyWorldPlayers(worldRosters))};
}

export function validateWorldDatabase(data, positions) {
    if(data.worldClubs===undefined)return '';
    if(!isRecord(data.worldClubs)||Object.keys(data.worldClubs).length!==canonical.size)
        return 'Das Paket benötigt alle 211 ROW-Vereine.';
    for(const [id,identity] of canonical){
        const club=data.worldClubs[id];
        const fields=['id','name','country','association','confederation','playable','simulationMode'];
        if(!isRecord(club)||Object.hasOwn(data.clubs,id)||Object.hasOwn(club,'leagueId')||
            fields.some(key=>club[key]!==identity[key]))return 'Abweichende ROW-Identität: '+id;
    }
    const sizes=new Map();
    for(const p of data.players){
        const id=p?.clubId;
        if(!isWorldClubId(id))continue;
        if(!isRecord(p)||typeof p.id!=='string'||!/^rowp_[a-z0-9_-]{1,60}$/.test(p.id)||
            typeof p.name!=='string'||!p.name.trim()||p.name.length>150||/[<>]/.test(p.name)||
            !positions.has(p.pos)||!Number.isFinite(p.rating)||p.rating<0||p.rating>10||
            (p.age!==undefined&&(!Number.isInteger(p.age)||p.age<14||p.age>60))||
            !Number.isSafeInteger(p.salary)||p.salary<0||!Number.isInteger(p.contractUntil)||p.contractUntil<1900||p.contractUntil>2200||
            (p.nat!==undefined&&(typeof p.nat!=='string'||!/^[A-Z]{2}$/.test(p.nat)))){
            return 'Ungültiger oder doppelter ROW-Spieler: '+id;
        }
        if(p.pos2!==undefined&&(!Array.isArray(p.pos2)||p.pos2.length>2||new Set(p.pos2).size!==p.pos2.length||
            p.pos2.some(pos=>pos===p.pos||p.pos==='TW'||pos==='TW'||!positions.has(pos)))){
            return 'Ungültige ROW-Nebenpositionen: '+id;
        }
        if(p.research!==undefined&&!isRecord(p.research))return 'Ungültige ROW-Herkunftsdaten: '+id;
        const eligibility=p.research?.nationalTeam;
        if(eligibility!==undefined&&(!isRecord(eligibility)||typeof eligibility.code!=='string'||
            !/^[A-Z]{2}$/.test(eligibility.code)||typeof eligibility.source!=='string'||!/^https:\/\/[^\s]+$/.test(eligibility.source))){
            return 'Ungültiger Nachweis zur Nationalspielberechtigung: '+id;
        }
        sizes.set(id,(sizes.get(id)||0)+1);
    }
    for(const id of canonical.keys()){
        if(!sizes.has(id)||sizes.get(id)>25)return 'Ungültige ROW-Kadergröße: '+id;
    }
    return '';
}

function monthDay(date) {
    if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date))return undefined;
    const parsed=new Date(date+'T00:00:00Z');
    return Number.isFinite(parsed.getTime())&&parsed.toISOString().slice(0,10)===date ? date.slice(5) : undefined;
}

// FIFA/association codes in the roster sources, for display only.
const flagCodes = new Map(`
ALB:AL ALG:DZ AND:AD ANG:AO ARG:AR ARM:AM AUS:AU AUT:AT AZE:AZ BEL:BE BEN:BJ BFA:BF BIH:BA BLR:BY BOL:BO BRA:BR BUL:BG
CAN:CA CGO:CG CHI:CL CHN:CN CIV:CI CMR:CM COD:CD COL:CO COM:KM CPV:CV CRC:CR CRO:HR CTA:CF CUB:CU CUW:CW CYP:CY CZE:CZ
DEN:DK DOM:DO ECU:EC EGY:EG ENG:EN ERI:ER ESP:ES EST:EE FIJ:FJ FIN:FI FRA:FR FRO:FO GAB:GA GAM:GM GEO:GE GER:DE GHA:GH
GIB:GI GLP:GP GNB:GW GRE:GR GRN:GD GUF:GF GUI:GN HAI:HT HON:HN HUN:HU IRL:IE IRN:IR IRQ:IQ ISL:IS ISR:IL ITA:IT JAM:JM
JOR:JO JPN:JP KAZ:KZ KEN:KE KGZ:KG KOR:KR KOS:XK LBN:LB LBR:LR LBY:LY LTU:LT LUX:LU LVA:LV MAD:MG MAR:MA MAS:MY MDA:MD
MEX:MX MKD:MK MLI:ML MLT:MT MNE:ME MOZ:MZ MTN:MR MTQ:MQ MWI:MW NCA:NIC NED:NL NGA:NG NIG:NE NIR:NI NOR:NO NZL:NZ PAK:PK
PAN:PA PAR:PY PER:PE PHI:PH PLE:PS POL:PL POR:PT ROU:RO RSA:ZA RUS:RU RWA:RW SCO:SC SEN:SN SKN:KN SLE:SL SMR:SM SOM:SO
SRB:RS SUI:CH SUR:SR SVK:SK SVN:SI SWE:SE SYR:SY TAN:TZ TJK:TJ TOG:TG TUN:TN TUR:TR UAE:AE UGA:UG UKR:UA URU:UY USA:US
UZB:UZ VEN:VE WAL:WA ZAM:ZM ZIM:ZW
`.trim().split(/\s+/).map(item => item.split(':')));

// NI is reserved for Northern Ireland in the existing game namespace.
const rosterFlagCodes = new Set(flagCodes.values());
export const hasRosterFlagCode = code => rosterFlagCodes.has(code);
export function playerFlagCode(player) {
    return player.nat || (player.rowOrigin ? flagCodes.get(player.research?.sportNationality?.association) : undefined);
}

export function initializeWorldPlayer(p) {
    const birthday=monthDay(p.research?.birthDate);
    const nationality=p.research?.nationality;
    const sourcedNat=typeof nationality==='string' && /^[A-Z]{2}$/.test(nationality) ? nationality : undefined;
    return {
        ...p,pos2:p.pos2||[],nat:p.nat??sourcedNat,birthday:p.birthday??birthday,
        rowAgeEstimated:p.rowAgeEstimated??(p.age===undefined||undefined),
        rowBirthdayEstimated:p.rowBirthdayEstimated??(!(p.birthday??birthday)||undefined),
        rowOrigin:true,rowNationalTeam:p.rowNationalTeam??p.research?.nationalTeam?.code
    };
}
