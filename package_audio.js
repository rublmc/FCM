const PACKAGE_AUDIO_CATEGORIES = {
    teamTalk:'Kabinenansprachen', negotiation:'Verhandlungen', ambience:'Stadionatmosphäre',
    chants:'Fangesänge', announcer:'Stadionsprecher', events:'Spielereignisse', ui:'Benutzeroberfläche'
};
const PACKAGE_AUDIO_EVENTS = {
    teamTalk: ['praise','praiseStrong','overconfidence','motivate','calm','encourage','dissatisfied','performanceCriticism','effort','wakeUp','disappointed','defenceCriticism','midfieldCriticism','finishingCriticism','noChances','slowStart','timid','goodAttack','goodMidfield','protectLead','invitePressure','fullThrottle','tactical'],
    negotiation: ['rejected','lowOffer','positive','accepted'],
    ambience: ['stadium.loop'],
    chants: ['chant','cheer','clap','drums','victory','defeat','title','leagueTitle','cupTitle','protest','poorPerformance'],
    announcer: ['goal','announcement'],
    ui: ['click','confirm','cancel'],
    events: ['goal','chance','corner','card','injury','kickoff','halftime','fulltime','clap','drums','cheer','victory','title','poorPerformance']
};
const soundToken = value=>String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const packageCategoryAliases = {
    lockerroom:'teamTalk', halftime:'teamTalk', cabinet:'teamTalk', teamtalk:'teamTalk', kabinenansprache:'teamTalk', kabinenansprachen:'teamTalk', traineransprache:'teamTalk',
    verhandlung:'negotiation', verhandlungen:'negotiation', verhandlungsreaktion:'negotiation', contract:'negotiation', stadium:'ambience', stadion:'ambience',
    atmosphere:'ambience', stadiumambience:'ambience', stadionsounds:'ambience', stadionatmosphare:'ambience', fans:'chants', fangesange:'chants',
    fangesang:'chants', chant:'chants', stadionsprecher:'announcer', spielereignisse:'events', matchevent:'events'
};
const packageEventAliases = {
    wakeup:'wakeUp', praiseplayer:'praisePlayer', halbzeit:'halftime', lob:'praise', motivation:'motivate',
    lowball:'lowOffer', toolow:'lowOffer', contractaccepted:'accepted', quit:'rejected', angry:'lowOffer',
    atmosphere:'stadium.loop', ambience:'stadium.loop', stadiumloop:'stadium.loop', cornerkick:'corner',
    homegoal:'goal', awaygoal:'goal', homechance:'chance', awaychance:'chance',
    ecke:'corner', tor:'goal', torchance:'chance', anfeuerung:'cheer', klatschen:'clap', trommeln:'drums'
};
function packageSoundRoute(sound) {
    const categoryToken=soundToken(sound.category);
    let category=Object.keys(PACKAGE_AUDIO_CATEGORIES).find(key=>soundToken(key)===categoryToken) || packageCategoryAliases[categoryToken];
    const token=soundToken(sound.event);
    if (!category) return null;
    if (category==='ambience' && ['goal','chance','corner','homegoal','awaygoal','homechance','awaychance','cornerkick','tor','ecke','torchance','clap','drums','cheer','klatschen','trommeln','anfeuerung'].includes(token)) category='events';
    const event=PACKAGE_AUDIO_EVENTS[category].find(key=>soundToken(key)===token) || packageEventAliases[token];
    if (!event || !PACKAGE_AUDIO_EVENTS[category].includes(event)) return null;
    const hint=String(sound.clubHint || '');
    const size=sound.stadiumSize || (/small|klein/.test(token)?'small':/large|gros/.test(token)?'large':/medium|mittel/.test(token)?'medium':null);
    const side=sound.side || (/^(home|heim)/.test(token)?'home':/^(away|auswart)/.test(token)?'away':null);
    return {category,event,hint,size,side};
}
function isSupportedPackageSound(sound) {
    const route=packageSoundRoute(sound);
    const filename=String(sound.file || '').split('/').pop();
    const original=String(sound.originalFile || '').split(/[\\/]/).pop();
    if (!route || (route.event==='protest' && (sound.reviewed!==true || /youllneverwalkalone|ynwa/i.test(soundToken(sound.name+' '+filename))))) return false;
    if ([filename,original].some(name=>/^(radio_eigenwerbung|werbung_lokalwerbung_hair|trixi|oma|quiz03)\.mp3$/i.test(name))) return false;
    if ([filename,original].some(name=>/^trainer\.mp3$/i.test(name)) && sound.reviewed!==true) return false;
    if ((sound.opponentClubId || sound.conditions?.opponentClubId) && sound.reviewed!==true) return false;
    return true;
}

const PackageAudio = (() => {
    const cooldowns=new Map(), previous=new Map();
    const active=new Map();
    const bags=new Map();
    let chantTimer=null;
    let ambienceKey='';
    let audition=null;
    const normalize=soundToken;
    const randomBytes=new Uint32Array(1);
    function random() { return crypto.getRandomValues(randomBytes)[0] / 4294967296; }

    function settings(category) {
        const profile=typeof getSetting==='function' ? getSetting('packageAudio')?.[category] : null;
        return {enabled:profile?.enabled!==false,volume:Number.isFinite(profile?.volume)?profile.volume:0.80};
    }
    function enabled(category) {
        return typeof getSetting==='function' && getSetting('sound') && settings(category).enabled;
    }

    function context(side, extra={}) {
        const st=typeof liveMatchState!=='undefined' ? liveMatchState : null;
        const match=st?.userMatch;
        const own=typeof GameState!=='undefined' ? GameState.activeClubId : null;
        const team=side==='away'?match?.awayId:side==='home'?match?.homeId:own;
        const opponent=team===match?.homeId?match?.awayId:match?.homeId;
        const club=GameState.clubs[team];
        const host=GameState.clubs[match?.homeId];
        const capacity=host?.stadium?.capacity;
        const delta=match?match.homeGoals-match.awayGoals:0;
        const lead=team===match?.awayId?-delta:delta;
        const ownSide=team===match?.awayId?'away':team===match?.homeId?'home':null;
        const gameShots=ownSide==='away'?st?.stats?.awayShots:st?.stats?.homeShots;
        const oppositionShots=ownSide==='away'?st?.stats?.homeShots:st?.stats?.awayShots;
        const homePossession=st?.stats?.homePossession;
        const possession=Number.isFinite(homePossession)?(ownSide==='away'?100-homePossession:homePossession):null;
        return {clubId:team,clubName:club?.name,opponentClubId:opponent,side:side || ownSide,
            stadiumSize:Number.isFinite(capacity)?(capacity<20000?'small':capacity<45000?'medium':'large'):null,
            score:lead>0?'leading':lead<0?'trailing':'level', goalDifference:lead,
            minute:st?.minute||0, phase:st?.phase, ownShots:gameShots, oppositionShots,possession, ...extra};
    }

    function hasClub(sound, route, ctx) {
        if (sound.clubId) return sound.clubId===ctx.clubId;
        const alternatives=[sound.clubName,route.hint,...(Array.isArray(sound.clubAliases)?sound.clubAliases:[])].filter(Boolean).map(normalize);
        if (!alternatives.length) return true;
        const matches=Object.values(GameState.clubs).filter(club=>alternatives.includes(normalize(club.name)));
        return matches.length===1 && matches[0].id===ctx.clubId;
    }

    function matchesConditions(sound, ctx) {
        const conditions=sound.conditions;
        if (conditions === undefined) return true;
        if (!conditions || Array.isArray(conditions) || typeof conditions!=='object') return false;
        const predicates = {
            score: v=>ctx.score===v, phase:v=>ctx.phase===v, side:v=>ctx.side===v,
            minMinute:v=>Number.isFinite(v)&&ctx.minute>=v, maxMinute:v=>Number.isFinite(v)&&ctx.minute<=v,
            minGoalDifference:v=>Number.isFinite(v)&&ctx.goalDifference>=v,
            maxGoalDifference:v=>Number.isFinite(v)&&ctx.goalDifference<=v,
            maxOwnShots:v=>Number.isFinite(v)&&Number.isFinite(ctx.ownShots)&&ctx.ownShots<=v,
            minOwnShots:v=>Number.isFinite(v)&&Number.isFinite(ctx.ownShots)&&ctx.ownShots>=v,
            opponentClubId:v=>ctx.opponentClubId===v, playerId:v=>ctx.playerId===v
        };
        return Object.entries(conditions).every(([key,v])=>Object.hasOwn(predicates,key)&&predicates[key](v));
    }

    function installed() {
        const pack=PackageStore.get('sound');
        return Array.isArray(pack?.data)?pack.data:pack?.data?.sounds || [];
    }

    function sound242(sound) {
        const isNumber = value => /^0*242$/.test(String(value ?? ''));
        const stem = value => String(value || '').split(/[\\/]/).pop().replace(/\.[^.]*$/, '');
        const fileMatches = value => /(?:^|[^a-z0-9])(?:s(?:ound)?[-_ ]*)?0*242(?:$|[^0-9])/i.test(stem(value));
        return isNumber(sound.soundNumber) || isNumber(sound.number) ||
            /^(?:(?:fcm[-_])?sound[-_ ]*|s)?0*242$/i.test(sound.id) || fileMatches(sound.file) || fileMatches(sound.originalFile);
    }

    function ambienceChoices() {
        return installed().filter(sound=>sound.enabled && isSupportedPackageSound(sound) && packageSoundRoute(sound).category==='ambience');
    }

    function select(category,events,ctx) {
        if (!enabled(category)) return null;
        const now=Date.now();
        const matches=installed().flatMap(sound=>{
            if (!sound.enabled || !isSupportedPackageSound(sound)) return [];
            const route=packageSoundRoute(sound);
            if (route.category!==category || !events.includes(route.event) || (route.size && route.size!==ctx.stadiumSize) ||
                (route.side && route.side!==ctx.side) || (sound.opponentClubId && sound.opponentClubId!==ctx.opponentClubId) ||
                !hasClub(sound,route,ctx) || !matchesConditions(sound,ctx) ||
                (category!=='ambience' && cooldowns.has(sound.id) && now-cooldowns.get(sound.id)<(sound.cooldownMs??2500))) return [];
            const specificity=(sound.clubId||sound.clubName||route.hint?5:1)*(route.side?2:1)*(route.size?2:1);
            return [{sound,priority:(sound.priority??0)*specificity,weight:specificity*(1+(sound.priority??0)/24)}];
        });
        if (!matches.length) return null;
        const key=[category,events.join(','),ctx.clubId,ctx.side,ctx.stadiumSize].join('|');
        if (category==='ambience') {
            const option=getSetting('stadiumSound242');
            const chosen=matches.find(x=>x.sound.id===option) || matches.find(x=>sound242(x.sound));
            if (chosen) return {...chosen,key,restart:false};
        }
        let bag=bags.get(key);
        let pool=matches.filter(x=>!bag?.has(x.sound.id));
        const restart=!pool.length;
        if (restart) pool=matches;
        if (pool.length>1) pool=pool.filter(x=>x.sound.id!==previous.get(key));
        let draw=random()*pool.reduce((sum,x)=>sum+x.weight,0);
        const choice=pool.find(x=>(draw-=x.weight)<0) || pool.at(-1);
        return {...choice,key,restart};
    }

    function remember(choice) {
        if (!bags.has(choice.key) && bags.size>=256) {
            const first=bags.keys().next().value;
            bags.delete(first);
            previous.delete(first);
        }
        if (choice.restart || !bags.has(choice.key)) bags.set(choice.key,new Set());
        bags.get(choice.key).add(choice.sound.id);
        previous.set(choice.key,choice.sound.id);
        cooldowns.set(choice.sound.id,Date.now());
        if (cooldowns.size>2500) cooldowns.delete(cooldowns.keys().next().value);
    }
    function duck() {
        const bed=active.get('ambience');
        if (bed) bed.setLevel(bed.volume * (['events','chants','announcer','teamTalk'].some(channel=>active.has(channel)) ? 0.32 : 1));
    }
    function stopAll(resumeTalk=false) {
        clearTimeout(chantTimer);
        chantTimer=null;
        for (const [channel,current] of [...active]) current.finish(channel==='teamTalk'&&resumeTalk?'skip':'cancel');
        ambienceKey='';
        audition=null;
    }
    function resetPackage() {
        stopAll(true);
        bags.clear(); previous.clear(); cooldowns.clear();
    }
    function play(category,events,ctx,options={}) {
        const choice=select(category,events,ctx);
        if (!choice) return false;
        const channel=category;
        const current=active.get(channel);
        if (current && !options.wait && current.priority>=choice.priority) return false;
        if (current) current.finish('cancel');
        const source=PackageStore.url('sound',choice.sound.file);
        if (!source) return false;
        let audio;
        try { audio=new Audio(source); } catch (_) { return false; }
        const volume=Math.min(1,settings(category).volume*(choice.sound.volume??1));
        let front=audio, incoming=null, fadeTimer=null, monitor=null, gain=volume;
        let fraction=0, fading=false;
        const localFade=Number(getSetting('stadiumCrossfade'));
        const fadeMs=options.loop?Math.min(800,Math.max(0,Number.isFinite(localFade)&&localFade>0?localFade:(choice.sound.loopCrossfadeMs||0))):0;
        function setMediaGain(media,value) {
            if (!media) return;
            media.volume=Math.min(1,Math.max(0,value));
        }
        function setLevel(value) {
            gain=value;
            setMediaGain(front,gain*(1-fraction));
            setMediaGain(incoming,gain*fraction);
        }
        setLevel(volume);
        audio.loop=Boolean(options.loop && !fadeMs);
        let timer, done=false;
        function finish(reason) {
            if (done) return;
            done=true;
            clearTimeout(timer);
            active.delete(channel);
            clearInterval(monitor);
            clearInterval(fadeTimer);
            front.pause();
            incoming?.pause();
            if (channel==='ambience' && reason==='error') audition=ambienceKey;
            duck();
            options.onDone?.(reason);
        }
        active.set(channel,{volume,priority:choice.priority,finish,setLevel});
        remember(choice);
        if (!options.loop) {
            const updateTimeout=()=>{
                const seconds=Number.isFinite(audio.duration)&&audio.duration>0?audio.duration:60;
                clearTimeout(timer);
                timer=setTimeout(()=>finish('error'),Math.min(seconds+6,186)*1000);
            };
            timer=setTimeout(()=>finish('error'),8000);
            audio.addEventListener('loadedmetadata',updateTimeout,{once:true});
            audio.addEventListener('ended',()=>finish('ended'),{once:true});
        }
        audio.addEventListener('error',()=>finish('error'),{once:true});
        if (options.loop && fadeMs) {
            const recycle=element=>element.addEventListener('ended',()=>{
                if (done || fading || front!==element) return;
                element.currentTime=0;
                Promise.resolve(element.play()).catch(()=>finish('error'));
            });
            recycle(audio);
            monitor=setInterval(()=>{
                if (done || fading || front.paused || !Number.isFinite(front.duration) || front.duration<fadeMs/500 ||
                    (front.duration-front.currentTime)*1000>fadeMs+45) return;
                fading=true;
                try { incoming=new Audio(source); } catch (_) { fading=false; return; }
                const newAudio=incoming;
                setMediaGain(newAudio,0);
                Promise.resolve(newAudio.play()).then(()=>{
                    if (done) { newAudio.pause(); return; }
                    const started=performance.now();
                    fadeTimer=setInterval(()=>{
                        fraction=Math.min(1,(performance.now()-started)/fadeMs);
                        setLevel(gain);
                        if (fraction<1) return;
                        clearInterval(fadeTimer);
                        front.pause();
                        front=newAudio;
                        incoming=null;
                        fraction=0;
                        fading=false;
                        recycle(front);
                        setLevel(gain);
                    },30);
                }).catch(()=>{ incoming=null; fading=false; fraction=0; setLevel(gain); });
            },45);
        }
        duck();
        const start=()=>{
            try { Promise.resolve(audio.play()).catch(()=>finish('error')); }
            catch (_) { finish('error'); }
        };
        // Financial voice clips are only played when their real duration is known.
        if (category==='negotiation') {
            audio.addEventListener('loadedmetadata',()=>{
                if (done) return;
                const limit=choice.sound.reviewed===true?30:8;
                if (!Number.isFinite(audio.duration) || audio.duration>limit) finish('error');
                else start();
            },{once:true});
            audio.preload='metadata';
            audio.load();
        } else start();
        return true;
    }

    function half(talkId,done) {
        const ctx=context(null);
        const specialized={
            praise:['praise',...(ctx.goalDifference>=2?['praiseStrong']:[]),
                ...(ctx.ownShots>=8&&ctx.score!=='trailing'?['goodAttack']:[]),...(ctx.possession>=58?['goodMidfield']:[])],
            calm:['calm',...(ctx.score==='leading'?['overconfidence','protectLead']:['encourage'])],
            tactical:['tactical',...(ctx.score==='leading'?['protectLead','invitePressure']:[])],
            wake_up:['wakeUp','effort',...(ctx.score==='trailing'?['dissatisfied','performanceCriticism','disappointed']:[]),
                ...(ctx.goalDifference<=-2&&ctx.oppositionShots>=7?['defenceCriticism']:[]),
                ...(ctx.possession!==null&&ctx.possession<=40?['midfieldCriticism']:[]),
                ...(ctx.ownShots>=7&&ctx.score==='trailing'?['finishingCriticism']:[]),
                ...(ctx.ownShots===0?['noChances','slowStart']:[]),
                ...(ctx.ownShots<=2&&GameState.tactics.mentality==='defensive'?['timid']:[])]
        };
        return Boolean(specialized[talkId] && play('teamTalk',specialized[talkId],ctx,{wait:true,onDone:done}));
    }
    function prematch(talkId) {
        const events={motivate:['motivate','fullThrottle','encourage'],calm:['calm'],tactics:['tactical'],fire:['wakeUp','effort','fullThrottle']};
        return events[talkId] && play('teamTalk',events[talkId],context(null));
    }
    function syncAmbience(st,shouldRun) {
        if (!shouldRun || !enabled('ambience')) {
            clearTimeout(chantTimer); chantTimer=null;
            active.get('ambience')?.finish('cancel');
            ambienceKey='';
            audition=null;
            return false;
        }
        const key=st.userMatch.homeId+'|'+st.userMatch.awayId;
        ambienceKey=key;
        if (audition===key) return false;
        const playing=active.has('ambience') || play('ambience',['stadium.loop'],context('home'),{loop:true});
        if (playing && !chantTimer && enabled('chants')) {
            chantTimer=setTimeout(()=>{
                chantTimer=null;
                if (liveMatchState!==st || st.isPaused || !active.has('ambience')) return;
                play('chants',['chant','clap','drums','cheer'],context(random()<.72?'home':'away'));
                syncAmbience(st,true);
            },18000+random()*26000);
        }
        return playing;
    }
    function ticker(type,side,text,explicitEvent) {
        if (typeof SoundFX!=='undefined' && SoundFX.eventsMuted) return false;
        const event=explicitEvent || (['goal','opp-goal'].includes(type)?'goal':type.startsWith('card-')?'card':type==='injury'?'injury':
            type==='info' && /pfosten|latte|knapp|gefährlich|rettet|pariert/i.test(text)?'chance':null);
        if (!event || !['home','away'].includes(side)) return false;
        const ctx=context(side);
        if (event==='goal') {
            const spoken=play('announcer',['goal'],ctx);
            const crowd=play('chants',['cheer','chant'],ctx);
            const fallback=spoken||crowd ? undefined : reason=>{ if(reason==='error') SoundFX.playTickerEvent(type,text); };
            return play('events',[event],ctx,{onDone:fallback}) || spoken || crowd;
        }
        return play('events',[event],ctx,{onDone:reason=>{if(reason==='error') SoundFX.playTickerEvent(type,text);}});
    }
    return {settings,enabled,context,select,play,half,prematch,ticker,syncAmbience,stopAll,resetPackage,ambienceChoices,sound242,
        skipHalf:()=>active.get('teamTalk')?.finish('skip') };
})();
