// ==========================================
// FC MANAGER 27 - MODUL: WOCHENPLANUNG, SPIELVORBEREITUNG, LIVE-KONDITION & SPIELANALYSE (v1.33 – Paket 1)
// • Wochenplanung („Montag“): Zu Beginn jeder Spielwoche hält das Spiel an und zeigt Termine, Trainingsplan,
//   Belastung der Spieler und Rotationsvorschläge des Co-Trainers.
// • Spielvorbereitung: Vor jedem Pflichtspiel Gegneranalyse, eigene Lage und Co-Trainer-Empfehlung.
//   Beides lässt sich in den Einstellungen auf „immer“, „nur bei Handlungsbedarf“ oder „Co-Trainer übernimmt“ stellen.
// • Pressing (niedrig/mittel/hoch) als eigene Taktik-Einstellung – sichtbar im Spiel: Ballgewinne, Ballbesitz,
//   Torgefahr – aber hohes Pressing kostet Kraft.
// • Live-Kondition: Jeder Spieler ermüdet WÄHREND des Spiels (Pressing, Ausrichtung, Einsatz, Hitze, Kondition).
//   Müde Spieler machen die Mannschaft schwächer, der Ticker meldet, wem die Puste ausgeht. Auch der Gegner ermüdet,
//   seine Wechsel bringen frische Beine.
// • Mini-Spielfeld & Druckleiste im Ticker: zeigt, wer gerade drückt, und den Weg des Balls bei Chancen und Toren.
// • Spielanalyse nach dem Abpfiff: Chancen und Kondition je Viertelstunde, Ballgewinne, Systemduell,
//   Umstellungen des Gegners – und eine verständliche Begründung, warum der Matchplan aufging oder scheiterte.
// ==========================================

const PRESSING_LEVELS = {
    low:  { label: 'Niedrig', short: 'TIEF', icon: '🧱', drain: 0.80, ballWin: 0.05, poss: -4, desc: 'Tief stehen, Räume eng machen – spart Kraft, weniger eigene Chancen' },
    mid:  { label: 'Mittel',  short: 'MITTE', icon: '⚖️', drain: 1.00, ballWin: 0.09, poss: 0, desc: 'Ausgewogen – Standard' },
    high: { label: 'Hoch',    short: 'HOCH', icon: '⚡', drain: 1.38, ballWin: 0.17, poss: 4, desc: 'Gegner früh stören: mehr Ballgewinne und Chancen – kostet viel Kraft, ab ca. 70. Minute riskant' }
};
const MENTALITY_DRAIN = { ultra_def: 0.90, defensive: 0.95, normal: 1.0, offensive: 1.08, all_out: 1.16 };
const AGGRESSION_DRAIN = { soft: 0.92, normal: 1.0, hard: 1.08 };
const LIVE_STAM_BASE = 0.30;          // Kondition pro Spielminute (ca. 27 Punkte in 90 Minuten)

function getPressing() {
    const p = GameState.tactics && GameState.tactics.pressing;
    return PRESSING_LEVELS[p] ? p : 'mid';
}
function pressingOptionsHtml(sel) {
    return Object.keys(PRESSING_LEVELS).map(k => `<option value="${k}" ${k === sel ? 'selected' : ''}>${PRESSING_LEVELS[k].icon} Pressing ${PRESSING_LEVELS[k].label}</option>`).join('');
}
// Wirksamkeit des Pressings aus dem Pressing-Training (0,7 … 1,3)
function getPressSkill() {
    const t = getTrainingTeam();
    return clampNum(0.7 + ((t.pressing || 60) - 40) / 100, 0.7, 1.3);
}
// Abzug auf die Stärke bei relativer Kondition (100 = so frisch wie beim Anpfiff)
function liveStamPenalty(rel) {
    return rel >= 82 ? 0 : (82 - rel) * 0.013;
}

// ---------- Live-Zustand ----------
function ensureLiveMp(st = liveMatchState) {
    if (!st) return null;
    if (!st.mp) {
        st.mp = {
            fit: {}, start: {}, warned: {}, oppStam: 100, lastAiSubs: 0, mom: 0, ballY: 50,
            scene: null, coachHint: false, lastPressMsg: -9,
            ana: { buckets: [], last: null, pressLog: [], oppLog: [] }
        };
        st.stats.homeBallWins = st.stats.homeBallWins || 0;
        st.stats.awayBallWins = st.stats.awayBallWins || 0;
    }
    return st.mp;
}
// Aktuelle Kondition eines eigenen Spielers im Live-Spiel (absolut, 0–100)
function getLiveStamina(pid) {
    const st = liveMatchState;
    if (!st || !st.mp || typeof st.mp.fit[pid] !== 'number') {
        const p = GameState.players.find(x => x.id === pid);
        return p ? getFitness(p) : 100;
    }
    return st.mp.fit[pid];
}
function onPitchUserIds() {
    const st = liveMatchState;
    const out = new Set([...(st.sentOffIds || []), ...(st.injuredIds || []), ...(st.subbedOutIds || [])]);
    return (GameState.tactics.lineup || []).filter(id => id && !out.has(id));
}
// Durchschnittliche relative Kondition der eigenen Elf (100 = wie beim Anpfiff)
function getUserRelStamina() {
    const st = liveMatchState;
    const mp = st && st.mp;
    if (!mp) return 100;
    const ids = onPitchUserIds();
    if (!ids.length) return 100;
    return ids.reduce((s, id) => s + (100 - Math.max(0, (mp.start[id] ?? 100) - (mp.fit[id] ?? 100))), 0) / ids.length;
}
function getUserAbsStamina() {
    const ids = onPitchUserIds();
    if (!ids.length) return 100;
    return ids.reduce((s, id) => s + getLiveStamina(id), 0) / ids.length;
}
// Stärkeabzug der eigenen Elf durch Müdigkeit im Spiel
function liveUserStaminaPenalty() {
    const st = liveMatchState;
    if (!st || !st.mp || !st.userMatch) return 0;
    const ids = onPitchUserIds();
    if (!ids.length) return 0;
    const mp = st.mp;
    return ids.reduce((s, id) => s + liveStamPenalty(100 - Math.max(0, (mp.start[id] ?? 100) - (mp.fit[id] ?? 100))), 0) / ids.length;
}
function liveOppStaminaPenalty(clubId) {
    const st = liveMatchState;
    if (!st || !st.mp || !st.userMatch) return 0;
    const um = st.userMatch;
    const oppId = um.homeId === GameState.activeClubId ? um.awayId : um.homeId;
    return clubId === oppId ? liveStamPenalty(st.mp.oppStam) : 0;
}

// Wird in jeder Spielminute des eigenen Spiels aufgerufen (tickLiveMatchday).
// Rückgabe: Faktoren auf die Torwahrscheinlichkeit { home, away }
function liveTacticTick(minLabel, userHome) {
    const st = liveMatchState;
    const mp = ensureLiveMp(st);
    const um = st.userMatch;
    const min = st.minute || 0;
    const squad = getClubPlayers();
    const byId = new Map(squad.map(p => [p.id, p]));
    const press = getPressing();
    const PL = PRESSING_LEVELS[press];
    const wx = getWeather(um.weather);
    const heat = (um.weather === 'heat' ? 1.15 : 1) * (wx && wx.key === 'heat' ? 1 : 1);
    const et = min > 90 ? 1.2 : 1;
    recordAnalysisMinute(st, mp);
    liveDramaTick(minLabel, st, mp);                    // v1.36: Spieltags-Inszenierung
    // 1. Kondition der eigenen Spieler
    const ids = onPitchUserIds();
    ids.forEach(id => {
        const p = byId.get(id);
        if (!p) return;
        if (typeof mp.fit[id] !== 'number') { mp.fit[id] = getFitness(p); mp.start[id] = mp.fit[id]; }
        const drain = LIVE_STAM_BASE * PL.drain * (MENTALITY_DRAIN[GameState.tactics.mentality] || 1) * (AGGRESSION_DRAIN[GameState.tactics.aggression] || 1)
            * getConditionDrainFactor(p) * getSkillFatigueFactor(p) * (p.pos === 'TW' ? 0.35 : 1) * heat * et * (0.85 + Math.random() * 0.3);
        mp.fit[id] = Math.max(15, parseFloat((mp.fit[id] - drain).toFixed(2)));
        // Hinweise im Ticker: wem geht die Puste aus?
        const w = mp.warned[id] || 0;
        if (min >= 50 && p.pos !== 'TW') {
            if (w < 1 && mp.fit[id] < 60) {
                mp.warned[id] = 1;
                addLiveTickerEntry(minLabel, 'system', 'fatigue', `😮‍💨 ${getTickerShortName(p.name)} geht die Puste aus (Kondition ${Math.round(mp.fit[id])} %) – ein Wechsel könnte helfen.`);
            } else if (w < 2 && mp.fit[id] < 45) {
                mp.warned[id] = 2;
                addLiveTickerEntry(minLabel, 'system', 'fatigue', `🥵 ${getTickerShortName(p.name)} ist am Ende (${Math.round(mp.fit[id])} %) – Fehler und Verletzungen werden wahrscheinlicher.`);
            }
        }
    });
    // 2. Kondition des Gegners (Philosophie, Umstellung; Wechsel bringen frische Beine)
    const oppId = userHome ? um.awayId : um.homeId;
    const style = getAiCoachStyleInfo(oppId);
    const t = st.aiTac || {};
    const styleDrain = style ? ({ offensiv: 1.08, defensiv: 0.9, ballbesitz: 0.95, konter: 0.97 }[style.key] || 1) : 1;
    mp.oppStam = Math.max(25, mp.oppStam - LIVE_STAM_BASE * styleDrain * (t.mood > 0 ? 1.15 : (t.mood < 0 ? 0.92 : 1)) * heat * et * (0.85 + Math.random() * 0.3));
    const aiSubs = t.subs || 0;
    while (mp.lastAiSubs < aiSubs) { mp.oppStam += (100 - mp.oppStam) / 10; mp.lastAiSubs++; }
    // v1.48: Hinweise erklären die Situation, ohne automatisch umzustellen.
    liveContextCoachTick(minLabel,st,mp,userHome);
    // 3. Pressing: Wirkung hängt von Kraft und Pressing-Training ab
    const rel = getUserRelStamina();
    const eff = clampNum((rel - 55) / 30, 0, 1);
    const skill = getPressSkill();
    let own = 1, opp = 1;
    if (press === 'high') {
        own *= 1 + 0.12 * eff * skill;
        opp *= 1 - 0.07 * eff * skill;
        if (rel < 66) opp *= 1 + (66 - rel) * 0.013;                 // Lücken im Pressing, wenn die Kraft fehlt
        if (!mp.coachHint && rel < 64 && min >= 55) {
            mp.coachHint = true;
            addLiveTickerEntry(minLabel, 'system', 'coach', `🧑‍🏫 Co-Trainer: „Das hohe Pressing kostet zu viel Kraft (Ø Kondition ${Math.round(getUserAbsStamina())} %). Umstellen auf mittleres Pressing oder frische Beine bringen?“`);
        }
    } else if (press === 'low') {
        own *= 0.93;
        opp *= 0.94;
    }
    // Müder Gegner lässt Räume
    if (mp.oppStam < 62) own *= 1 + (62 - mp.oppStam) * 0.006;
    const sg = liveSurgeMult(st, mp);                   // v1.36: Druckphasen
    own *= sg.own; opp *= sg.opp;
    // 4. Ballgewinne (Statistik + Ticker)
    const myKey = userHome ? 'homeBallWins' : 'awayBallWins';
    const oppKey = userHome ? 'awayBallWins' : 'homeBallWins';
    const pWin = PL.ballWin * (press === 'high' ? (0.5 + 0.5 * eff) * skill : 1);
    if (Math.random() < pWin) {
        st.stats[myKey]++;
        if (press === 'high' && min - mp.lastPressMsg >= 6 && Math.random() < 0.35) {
            mp.lastPressMsg = min;
            const mine = getLiveSideXI(GameState.activeClubId).outfield;
            const theirs = getLiveSideXI(oppId).outfield;
            if (mine.length && theirs.length) {
                const a = mine[Math.floor(Math.random() * mine.length)], d = theirs[Math.floor(Math.random() * theirs.length)];
                addLiveTickerEntry(minLabel, userHome ? 'home' : 'away', 'press', `⚡ Ballgewinn im Mittelfeld! <strong>${getTickerShortName(a.name)}</strong> attackiert ${getTickerShortName(d.name)} früh und erobert den Ball – das Pressing greift.`);
                mp.mom = Math.min(100, mp.mom + 12);
            }
        }
    }
    const pOpp = 0.09 * (style ? ({ konter: 1.3, offensiv: 1.15, ballbesitz: 0.9, defensiv: 0.85 }[style.key] || 1) : 1) * (mp.oppStam / 100);
    if (Math.random() < pOpp) st.stats[oppKey]++;
    // 5. Ballbesitz etwas nachziehen
    const shift = PL.poss * (press === 'high' ? eff : 1);
    if (shift) {
        const s = st.stats.homePossession + (userHome ? shift : -shift) * 0.2;
        st.stats.homePossession = Math.round(clampNum(s, 28, 72));
    }
    // 6. Druckleiste: Ballbesitz, Torgefahr und Szenen
    const possMine = userHome ? st.stats.homePossession : 100 - st.stats.homePossession;
    const target = (possMine - 50) * 1.4 + (own / Math.max(0.5, opp) - 1) * 60;
    mp.mom = clampNum(mp.mom * 0.82 + target * 0.18 + (Math.random() * 16 - 8), -100, 100);
    mp.ballY = clampNum(mp.ballY + (Math.random() * 30 - 15), 12, 88);
    return userHome ? { home: own, away: opp } : { home: opp, away: own };
}

// v1.48: Kontextbezogene Hinweise mit Abstand, höchstens drei pro Partie.
function chooseLiveContextHint(ctx) {
    const {remaining,lead,mentality,opponentMood,subsLeft,stamina,benchReady,pressing}=ctx;
    const high = mentality==='offensive'||mentality==='all_out';
    const low = mentality==='defensive'||mentality==='ultra_def';
    if(remaining<=25 && lead>0 && high) return {key:'protect',text:'Wir führen – mit dieser offensiven Ausrichtung öffnen wir unnötige Räume. Eine defensivere Mentalität könnte den Vorsprung sichern.'};
    if(remaining<=20 && lead<0 && low) return {key:'chase',text:'Wir brauchen ein Tor. Aus der tiefen Grundordnung kommen wir seltener zu Abschlüssen – offensiver spielen, wenn du mehr Risiko eingehen willst.'};
    if(remaining<=35 && stamina<62 && benchReady && subsLeft>0 && pressing!=='high') return {key:'fresh',text:'Die Kondition sinkt. Ein frischer Feldspieler könnte die Mannschaft in der Schlussphase entlasten.'};
    if(opponentMood>0 && lead>=0 && remaining<=30 && !high) return {key:'counter',text:'Der Gegner schiebt nach vorne. Kompakt bleiben – die freien Räume bieten Möglichkeiten zum Umschalten.'};
    if(remaining<=20 && lead===0 && mentality==='all_out') return {key:'risk',text:'Alles nach vorne erhöht unsere Chancen, aber auch die Gefahr eines Gegentors. Entscheide, ob du den Punkt riskieren willst.'};
    return null;
}
function liveContextCoachTick(minLabel,st,mp,userHome) {
    if(st.phase!=='SECOND_HALF'||st.penState||!st.userMatch)return;
    const min=st.minute||0;
    if(min<55)return;
    const seen=mp.contextHints||(mp.contextHints=[]);
    if(seen.length>=3 || min-(mp.lastContextHint??-99)<12)return;
    const um=st.userMatch;
    let lead=userHome?um.homeGoals-um.awayGoals:um.awayGoals-um.homeGoals;
    const cup=st.cupCtx;
    if(cup&&!cup.decided){
        const comp=!cup.intl&&GameState.cups&&GameState.cups.comps[cup.compId];
        const round=comp&&comp.rounds[cup.roundIdx];
        if(cup.intl||(round&&isDecisiveRound(round))){
            const agg=liveKoAggregate();lead=userHome?agg.hg-agg.ag:agg.ag-agg.hg;
        }
    }
    const benchReady=GameState.tactics.bench.some(id=>id&&getClubPlayers().some(p=>p.id===id&&p.pos!=='TW'&&!isPlayerUnavailable(p)&&!(st.subbedOutIds||[]).includes(id)));
    const hint=chooseLiveContextHint({remaining:(st.etStage?120:90)-min,lead,mentality:GameState.tactics.mentality,
        opponentMood:st.aiTac?.mood||0,subsLeft:(st.maxSubs||5)-(st.subsUsed||0),stamina:getUserAbsStamina(),benchReady,pressing:getPressing()});
    if(!hint||seen.includes(hint.key))return;
    seen.push(hint.key);mp.lastContextHint=min;
    addLiveTickerEntry(minLabel,'system','coach',`🧑‍🏫 Co-Trainer: „${hint.text}“`);
}

// Szene für das Mini-Spielfeld merken (Chance oder Tor). side = 'home' | 'away'
function liveSceneRecord(kind, side) {
    const st = liveMatchState;
    if (!st || !st.userMatch) return;
    const mp = ensureLiveMp(st);
    const userSide = st.userMatch.homeId === GameState.activeClubId ? 'home' : 'away';
    const mine = side === userSide;
    // Eigenes Team spielt immer nach rechts
    const y0 = 15 + Math.random() * 70;
    const pts = [];
    let x = mine ? 30 + Math.random() * 20 : 70 - Math.random() * 20, y = y0;
    pts.push([x, y]);
    const steps = 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < steps; i++) {
        x += (mine ? 1 : -1) * (12 + Math.random() * 12);
        y = clampNum(y + (Math.random() * 40 - 20), 10, 90);
        pts.push([clampNum(x, 6, 94), y]);
    }
    const goalX = mine ? 99 : 1;
    const endY = kind === 'goal' ? 44 + Math.random() * 12 : (Math.random() < 0.5 ? 34 + Math.random() * 8 : 58 + Math.random() * 8);
    pts.push([goalX, endY]);
    mp.scene = { kind, mine, pts, minute: st.minute };
    mp.mom = clampNum(mp.mom + (mine ? 1 : -1) * (kind === 'goal' ? 35 : 18), -100, 100);
}

function buildLiveMiniPitchHtml(st) {
    if (!st || !st.userMatch || st.phase === 'PREMATCH') return '';
    const mp = ensureLiveMp(st);
    const um = st.userMatch;
    const userHome = um.homeId === GameState.activeClubId;
    const myName = userHome ? um.homeName : um.awayName, oppName = userHome ? um.awayName : um.homeName;
    const fresh = mp.scene && (st.minute - mp.scene.minute) <= 2;
    const bx = fresh ? mp.scene.pts[mp.scene.pts.length - 1][0] : clampNum(50 + mp.mom * 0.42, 8, 92);
    const by = fresh ? mp.scene.pts[mp.scene.pts.length - 1][1] : mp.ballY;
    const path = fresh ? `<polyline points="${mp.scene.pts.map(p => p.map(v => v.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="${mp.scene.mine ? '#ffe066' : '#ff8787'}" stroke-width="1.2" stroke-dasharray="2.5,1.5" marker-end="url(#mpArrow)"/>` : '';
    const label = fresh ? `<text x="${mp.scene.mine ? 72 : 28}" y="9" text-anchor="middle" font-size="6.5" font-weight="bold" fill="${mp.scene.mine ? '#ffe066' : '#ff8787'}">${mp.scene.kind === 'goal' ? 'TOR!' : 'CHANCE'}</text>` : '';
    const momPct = Math.round(50 + mp.mom / 2);
    const rel = getUserAbsStamina();
    const press = PRESSING_LEVELS[getPressing()];
    return `
        <div class="mini-pitch-wrap">
            ${buildGoalFlashHtml(st)}
            <svg class="mini-pitch" viewBox="0 0 100 60" preserveAspectRatio="none" aria-label="Mini-Spielfeld">
                <defs><marker id="mpArrow" markerWidth="5" markerHeight="5" refX="3" refY="2.5" orient="auto"><path d="M0,0 L5,2.5 L0,5 z" fill="${fresh && !mp.scene.mine ? '#ff8787' : '#ffe066'}"/></marker></defs>
                <rect x="0" y="0" width="100" height="60" fill="#2f7d3c"/>
                ${[0, 1, 2, 3, 4].map(i => `<rect x="${i * 20}" y="0" width="10" height="60" fill="#348a42"/>`).join('')}
                <rect x="1" y="1" width="98" height="58" fill="none" stroke="#e9f5ea" stroke-width="0.6"/>
                <line x1="50" y1="1" x2="50" y2="59" stroke="#e9f5ea" stroke-width="0.6"/>
                <circle cx="50" cy="30" r="7" fill="none" stroke="#e9f5ea" stroke-width="0.6"/>
                <rect x="1" y="18" width="13" height="24" fill="none" stroke="#e9f5ea" stroke-width="0.6"/>
                <rect x="86" y="18" width="13" height="24" fill="none" stroke="#e9f5ea" stroke-width="0.6"/>
                <rect x="0" y="26" width="1.5" height="8" fill="#fff"/><rect x="98.5" y="26" width="1.5" height="8" fill="#fff"/>
                ${path}${label}
                <circle cx="${bx.toFixed(1)}" cy="${(by * 0.6).toFixed(1)}" r="1.9" fill="#fff" stroke="#111" stroke-width="0.4"/>
            </svg>
            <div class="mini-pitch-names"><span>${escHtml(getTickerShortName(myName))} ➜</span><span>⬅ ${escHtml(getTickerShortName(oppName))}</span></div>
            <div class="mom-bar" title="Wer drückt gerade?"><i style="width:${momPct}%;"></i></div>
            <div class="mini-pitch-info"><span>DRUCK ${momPct >= 58 ? '➡️ ' + escHtml(getTickerShortName(myName)) : (momPct <= 42 ? '⬅️ ' + escHtml(getTickerShortName(oppName)) : '⚖️ offen')}</span><span>${press.icon} ${press.short} • 🔋 Ø ${Math.round(rel)} %</span></div>
        </div>`;
}

// ---------- Spielanalyse ----------
function analysisBucketIdx(minute) {
    return Math.min(6, Math.floor(Math.max(0, minute - 1) / 15));
}
function recordAnalysisMinute(st, mp) {
    const um = st.userMatch;
    const userHome = um.homeId === GameState.activeClubId;
    const cur = { sh: st.stats.homeShots, sa: st.stats.awayShots, gh: um.homeGoals, ga: um.awayGoals, min: st.minute };
    const prev = mp.ana.last;
    mp.ana.last = cur;
    if (!prev) return;
    const b = analysisBucketIdx(prev.min || 1);
    const bk = mp.ana.buckets[b] || (mp.ana.buckets[b] = { sf: 0, sa: 0, gf: 0, ga: 0, stam: 0, opp: 0, n: 0 });
    const dsf = userHome ? cur.sh - prev.sh : cur.sa - prev.sa;
    const dsa = userHome ? cur.sa - prev.sa : cur.sh - prev.sh;
    const dgf = userHome ? cur.gh - prev.gh : cur.ga - prev.ga;
    const dga = userHome ? cur.ga - prev.ga : cur.gh - prev.gh;
    bk.sf += Math.max(0, dsf); bk.sa += Math.max(0, dsa); bk.gf += Math.max(0, dgf); bk.ga += Math.max(0, dga);
    bk.stam += getUserAbsStamina(); bk.opp += mp.oppStam; bk.n++;
    const press = getPressing();
    const last = mp.ana.pressLog[mp.ana.pressLog.length - 1];
    if (!last || last.p !== press) mp.ana.pressLog.push({ min: prev.min || 1, p: press });
}

function buildMatchAnalysis(st) {
    if (!st || !st.userMatch || !st.mp) return null;
    const mp = st.mp;
    const um = st.userMatch;
    const userHome = um.homeId === GameState.activeClubId;
    const gf = userHome ? um.homeGoals : um.awayGoals, ga = userHome ? um.awayGoals : um.homeGoals;
    const sf = userHome ? st.stats.homeShots : st.stats.awayShots, sa = userHome ? st.stats.awayShots : st.stats.homeShots;
    const bw = [userHome ? st.stats.homeBallWins || 0 : st.stats.awayBallWins || 0, userHome ? st.stats.awayBallWins || 0 : st.stats.homeBallWins || 0];
    const poss = userHome ? st.stats.homePossession : 100 - st.stats.homePossession;
    const labels = ['1–15', '16–30', '31–45', '46–60', '61–75', '76–90', 'VL'];
    const buckets = labels.map((l, i) => {
        const b = mp.ana.buckets[i];
        if (!b) return null;
        return { l, sf: b.sf, sa: b.sa, gf: b.gf, ga: b.ga, stam: b.n ? Math.round(b.stam / b.n) : null, opp: b.n ? Math.round(b.opp / b.n) : null };
    }).filter(Boolean);
    const reasons = [];
    const early = buckets.filter((b, i) => i < 4), late = buckets.filter(b => b.l === '61–75' || b.l === '76–90' || b.l === 'VL');
    const avg = (arr, k) => arr.length ? arr.reduce((s, b) => s + (b[k] || 0), 0) / arr.length : 0;
    const lateStam = avg(late, 'stam'), lateOpp = avg(late, 'opp');
    const saEarly = avg(early, 'sa'), saLate = avg(late, 'sa');
    const sfEarly = avg(early, 'sf'), sfLate = avg(late, 'sf');
    const lateConceded = late.reduce((s, b) => s + b.sa, 0);
    if (late.length && lateStam && lateStam < 64 && saLate > saEarly * 1.35 && lateConceded >= 2) {
        reasons.push({ ic: '🥵', t: `Ab der 60. Minute ${lateConceded} Gegenchancen${late.reduce((s, b) => s + b.ga, 0) ? ` und ${late.reduce((s, b) => s + b.ga, 0)} Gegentor(e)` : ''} – Ursache Kondition (Ø ${Math.round(lateStam)} %).`, neg: true });
    }
    if (late.length && lateOpp && lateOpp < 62 && sfLate > sfEarly * 1.25) {
        reasons.push({ ic: '💨', t: `Der Gegner war hinten raus platt (Ø ${Math.round(lateOpp)} %) – deine Elf kam zu mehr Chancen.`, neg: false });
    }
    const pressHigh = mp.ana.pressLog.some(x => x.p === 'high');
    if (pressHigh || bw[0] >= 10) {
        reasons.push({ ic: '⚡', t: `Pressing: ${bw[0]} Ballgewinne gegenüber ${bw[1]} beim Gegner${bw[0] > bw[1] + 3 ? ' – das frühe Stören hat gewirkt.' : (bw[0] < bw[1] ? ' – der Gegner war gieriger.' : '.')}`, neg: bw[0] < bw[1] });
    }
    if (mp.ana.pressLog.length > 1) {
        reasons.push({ ic: '🔁', t: `Pressing umgestellt: ${mp.ana.pressLog.map(x => `${x.min}' ${PRESSING_LEVELS[x.p].label}`).join(' → ')}.`, neg: false });
    }
    // Systemduell
    const oppId = userHome ? um.awayId : um.homeId;
    const oppForm = st.oppFormation && st.oppFormation[oppId];
    if (oppForm && FORMATIONS[oppForm]) {
        const d = formationMatchup(getFormationSlots(), FORMATIONS[oppForm]) - formationMatchup(FORMATIONS[oppForm], getFormationSlots());
        if (Math.abs(d) >= 0.02) reasons.push({ ic: d > 0 ? '🧩' : '⚠️', t: `Systemduell ${GameState.tactics.formation === 'custom' ? describeCustomFormation() : GameState.tactics.formation} gegen ${oppForm}: ${d > 0 ? 'Vorteil' : 'Nachteil'} (${formationMatchupText(getFormationSlots(), FORMATIONS[oppForm]) || 'Raumaufteilung'}).`, neg: d < 0 });
    }
    // Umstellungen des Gegners
    const oppTac = (st.tickerLog || []).filter(e => e.type === 'opp-tactic').reverse();
    if (oppTac.length) reasons.push({ ic: '🧠', t: `Der Gegner reagierte: ${oppTac.map(e => `${e.minLabel} ${/erhöht das Risiko|nach vorne|sucht den Anschluss|Offensive/i.test(e.text) ? 'Offensive' : (/verteidigt|Abwehr|kurze Abstände/i.test(e.text) ? 'Abwehr' : 'Grundordnung')}`).join(', ')}.`, neg: false });
    // Chancenverwertung
    if (sf >= 6 && gf <= 1 && sf > sa) reasons.push({ ic: '🎯', t: `${sf} Torschüsse, nur ${gf} Tor${gf === 1 ? '' : 'e'} – die Chancenverwertung war das Problem.`, neg: true });
    if (sa >= sf + 5) reasons.push({ ic: '🛡️', t: `Der Gegner kam auf ${sa} Torschüsse (du ${sf}) – die Defensive stand zu oft offen.`, neg: true });
    if (poss >= 60) reasons.push({ ic: '⚽', t: `${poss} % Ballbesitz – dein Team hat das Spiel kontrolliert.`, neg: false });
    else if (poss <= 40) reasons.push({ ic: '⚽', t: `Nur ${poss} % Ballbesitz – der Gegner hatte mehr vom Spiel.`, neg: poss <= 36 });
    // Wechsel trotz müder Beine?
    const reds = (st.sentOffIds || []).length;
    if (reds) reasons.push({ ic: '🟥', t: `${reds} Platzverweis${reds > 1 ? 'e' : ''} – in Unterzahl gerät jeder Plan ins Wanken.`, neg: true });
    if ((st.subsUsed || 0) === 0 && lateStam && lateStam < 62) reasons.push({ ic: '🔄', t: `Keine Wechsel, obwohl die Kondition auf Ø ${Math.round(lateStam)} % fiel – frische Beine hätten geholfen.`, neg: true });
    let verdict;
    const won = gf > ga || (um.pens && ((um.winnerId || '') === GameState.activeClubId));
    if (won) verdict = { ic: '✅', t: 'Matchplan aufgegangen' };
    else if (gf === ga) verdict = { ic: '➖', t: sf > sa + 2 ? 'Mehr vom Spiel, aber nur ein Remis' : 'Ausgeglichenes Spiel' };
    else verdict = sf > sa + 2 ? { ic: '🍀', t: 'Pech – die besseren Chancen, aber verloren' } : { ic: '❌', t: 'Matchplan gescheitert' };
    return { headline: buildMatchHeadline(st), buckets, bw, poss, sf, sa, gf, ga, lateStam: lateStam ? Math.round(lateStam) : null, reasons: reasons.slice(0, 6), verdict, press: getPressing() };
}

function buildMatchAnalysisHtml(an, dark = true) {
    if (!an) return '';
    const maxS = Math.max(1, ...an.buckets.map(b => Math.max(b.sf, b.sa)));
    const bar = (v, col) => `<i style="height:${Math.round((v / maxS) * 26) + (v ? 2 : 0)}px; background:${col};"></i>`;
    return `
        <div class="ana-box ${dark ? '' : 'light'}">
            ${an.headline ? `<div class="ana-headline">${an.headline.ic} ${escHtml(an.headline.t)}</div>` : ''}
            <strong class="ana-title">📊 SPIELANALYSE • ${an.verdict.ic} ${an.verdict.t}</strong>
            <div class="ana-grid">
                ${an.buckets.map(b => `
                    <div class="ana-col" title="${b.l}: Torschüsse ${b.sf}:${b.sa}, Tore ${b.gf}:${b.ga}, Kondition Ø ${b.stam ?? '–'} %">
                        <div class="ana-bars">${bar(b.sf, '#69db7c')}${bar(b.sa, '#ff8787')}</div>
                        <span class="ana-goals">${b.gf || b.ga ? `${b.gf}:${b.ga}` : '&nbsp;'}</span>
                        <span class="ana-stam ${b.stam !== null && b.stam < 62 ? 'low' : ''}">🔋${b.stam ?? '–'}</span>
                        <span class="ana-lbl">${b.l}</span>
                    </div>`).join('')}
            </div>
            <p class="ana-legend"><i style="background:#69db7c;"></i> eigene Torschüsse <i style="background:#ff8787;"></i> Gegner • 🔋 Ø Kondition deiner Elf • Ballgewinne ${an.bw[0]}:${an.bw[1]} • Ballbesitz ${an.poss} %</p>
            ${an.reasons.length ? `<ul class="ana-reasons">${an.reasons.map(r => `<li class="${r.neg ? 'neg' : 'pos'}">${r.ic} ${r.t}</li>`).join('')}</ul>` : ''}
        </div>`;
}

// ==========================================
// CO-TRAINER: AUFSTELLUNG MIT ROTATION & ROTATIONSVORSCHLÄGE
// ==========================================
// Englische Woche? (zwei eigene Spiele innerhalb von 8 Tagen ab dem nächsten Spiel)
function isEnglishWeekAhead() {
    const ev = getNextUserEvent();
    if (!ev) return false;
    const end = toISODate(addDaysDate(fromISODate(ev.date), 5));       // zwei Spiele innerhalb von 6 Tagen
    const dates = Object.keys(getUserMatchDates(ev.date, end));
    return dates.length >= 2;
}

// Rotationsvorschläge: müde Startelf-Spieler durch ausgeruhte Alternativen ersetzen
function getRotationSuggestions() {
    ensureValidSquadAssignment();
    const squad = getClubPlayers();
    const slots = getFormationSlots();
    const lineup = GameState.tactics.lineup;
    const english = isEnglishWeekAhead();
    const limit = english ? 80 : 74;
    const used = new Set(lineup.filter(Boolean));
    const pool = squad.filter(p => !used.has(p.id) && !isPlayerUnavailable(p) && getFitness(p) >= 82);
    const out = [];
    lineup.forEach((pid, i) => {
        const cur = pid ? squad.find(p => p.id === pid) : null;
        if (!cur || getFitness(cur) >= limit || cur.pos === 'TW' && getFitness(cur) >= 60) return;
        const slot = slots[i];
        const curEff = calculateSlotEffectiveRating(cur, slot);
        let best = null, bestEff = -1;
        pool.forEach(c => {
            if (out.some(o => o.inId === c.id)) return;
            const e = calculateSlotEffectiveRating(c, slot);
            if (e > bestEff) { bestEff = e; best = c; }
        });
        if (best && bestEff >= curEff - 0.45) {
            out.push({ slot: i, pos: slot, outId: cur.id, outName: cur.name, outFit: Math.round(getFitness(cur)), outEff: curEff, inId: best.id, inName: best.name, inFit: Math.round(getFitness(best)), inEff: bestEff });
        }
    });
    return out;
}
function applyRotationSuggestions(list) {
    const lineup = GameState.tactics.lineup, bench = GameState.tactics.bench;
    list.forEach(r => {
        if (lineup[r.slot] !== r.outId) return;
        const bi = bench.indexOf(r.inId);
        lineup[r.slot] = r.inId;
        if (bi >= 0) bench[bi] = r.outId;
        else { const free = bench.indexOf(null); if (free >= 0) bench[free] = r.outId; }
    });
    ensureValidSquadAssignment();
    saveGame();
    return list.length;
}

// Woche & Spielvorbereitung: Handlungsbedarf erkennen
function getPrepWarnings() {
    const w = [];
    const ls = getLineupStatus();
    if (!ls.ok) w.push({ sev: 3, t: `Startelf unvollständig (${ls.onPitch}/${ls.required})` });
    const squad = getClubPlayers();
    const xi = GameState.tactics.lineup.map(id => squad.find(p => p.id === id)).filter(Boolean);
    const tired = xi.filter(p => getFitness(p) < 72 && p.pos !== 'TW');
    if (tired.length) w.push({ sev: 2, t: `${tired.length} müde Spieler in der Startelf: ${tired.slice(0, 3).map(p => `${getShortName(p.name)} (${Math.round(getFitness(p))} %)`).join(', ')}` });
    if (isEnglishWeekAhead()) {
        const avg = xi.length ? xi.reduce((s, p) => s + getFitness(p), 0) / xi.length : 100;
        if (avg < 88) w.push({ sev: 2, t: `Englische Woche – Ø Kondition der Startelf ${Math.round(avg)} %` });
    }
    if (getPressing() === 'high') {
        const avg = xi.length ? xi.reduce((s, p) => s + getFitness(p), 0) / xi.length : 100;
        if (avg < 85) w.push({ sev: 1, t: `Hohes Pressing bei Ø ${Math.round(avg)} % Kondition – ab der 60. Minute riskant` });
    }
    const newbies = xi.filter(p => getPlayerChem(p) < 55);
    if (newbies.length >= 2) w.push({ sev: 1, t: `${newbies.length} kaum eingewöhnte Neuzugänge in der Startelf (Eingespieltheit ${Math.round(ensureChemistry().cohesion)} %)` });
    const unhappy = squad.filter(p => p.wantsOut).length;
    if (unhappy) w.push({ sev: 1, t: `${unhappy} Spieler mit Wechselwunsch` });
    return w;
}

// ==========================================
// WOCHENPLANUNG (Montag)
// ==========================================
// Die Woche (Mo–So), in der das nächste eigene Spiel liegt
function weekPlanBaseDate() {
    const ev = getNextUserEvent();
    return fromISODate(ev ? ev.date : (GameState.meta.currentDate || getCurrentGameDate()));
}
function getWeekPlanKey() {
    const d = weekPlanBaseDate();
    return `${d.getFullYear()}-${getIsoWeek(d)}`;
}
function weekRange() {
    const base = weekPlanBaseDate();
    let mon = new Date(base.getTime());
    while (mon.getDay() !== 1) mon = addDaysDate(mon, -1);
    return { from: toISODate(mon), to: toISODate(addDaysDate(mon, 6)) };
}
// Rückgabe true = Wochenplanung wird gezeigt (Ablauf stoppt)
function maybeShowWeekPlan() {
    if (GameState.meta.phase !== 'season' || liveMatchState || GameState.natCtx) return false;
    if (!getNextUserEvent()) return false;
    const key = getWeekPlanKey();
    if (GameState.meta.weekPlanKey === key) return false;
    GameState.meta.weekPlanKey = key;
    const mode = getSetting('weekPlan') || 'needed';
    if (mode === 'co') {
        const r = getRotationSuggestions();
        if (r.length) { applyRotationSuggestions(r); setStatus(`🧑‍🏫 Co-Trainer hat die Woche geplant und ${r.length} müde Spieler geschont.`); }
        return false;
    }
    if (mode === 'needed' && !getPrepWarnings().some(x => x.sev >= 2) && !isEnglishWeekAhead()) return false;
    switchToView('weekplan');
    return true;
}

function renderWeekPlanView(viewport) {
    const { from, to } = weekRange();
    const t = ensureTrainingInitialized();
    const matches = getUserMatchDates(from, to);
    const today = GameState.meta.currentDate || getCurrentGameDate();
    const agenda = ensureAgenda().filter(a => !a.done && a.iso >= from && a.iso <= to);
    const english = isEnglishWeekAhead();
    const warnings = getPrepWarnings();
    const rot = getRotationSuggestions();
    const squad = getClubPlayers();
    const xi = GameState.tactics.lineup.map(id => squad.find(p => p.id === id)).filter(Boolean);
    const days = [];
    for (let i = 0; i < 7; i++) {
        const iso = toISODate(addDaysDate(fromISODate(from), i));
        const items = [];
        if (matches[iso]) items.push(`${matches[iso].icon} <strong>${escHtml(matches[iso].text)}</strong>`);
        agenda.filter(a => a.iso === iso).forEach(a => items.push(`${(AGENDA_TYPES[a.type] || {}).icon || '📅'} ${escHtml(a.title)}`));
        if (getIntlWindowOn(iso)) items.push('🌍 Länderspielpause');
        if (getBirthdaysOn(iso).length) items.push(`🎂 ${getBirthdaysOn(iso).map(p => escHtml(getShortName(p.name))).join(', ')}`);
        days.push({ iso, items, past: iso <= today });
    }
    const upcoming = getUpcomingTrainingDays(7);
    const mode = getSetting('weekPlan') || 'needed';
    viewport.innerHTML = `
        <h2 class="section-title">📅 WOCHENPLANUNG • KW ${getIsoWeek(fromISODate(from))} (${formatGameDate(from)} – ${formatGameDate(to)})</h2>
        <div class="bmh-box weekplan-box" style="padding:8px;">
            ${english ? '<div class="locked-banner" style="margin-bottom:6px;"><strong>⚠️ ENGLISCHE WOCHE</strong><p style="font-size:0.68rem; margin-top:2px;">Zwei Spiele in kurzer Zeit – Rotation und Regeneration einplanen.</p></div>' : ''}
            <h3 class="wp-h">🗓️ TERMINE DER WOCHE</h3>
            <div class="wp-days">${days.map(d => `<div class="wp-day ${d.past ? 'past' : ''} ${matches[d.iso] ? 'match' : ''}"><span class="wp-dl">${formatGameDate(d.iso)}</span>${d.items.length ? d.items.join('<br>') : '<span style="opacity:0.55;">Training</span>'}</div>`).join('')}</div>
            <button type="button" class="sort-btn" data-wpgo="calendar" style="margin-top:4px;">📅 TERMIN PLANEN</button>
        </div>
        <div class="bmh-box" style="padding:8px;">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                <h3 class="wp-h" style="margin:0;">🏋️ TRAINING (${t.mode === 'co' ? 'Co-Trainer plant' : 'eigener Plan'})</h3>
                <span style="display:flex; gap:3px;">
                    <button type="button" class="sort-btn ${t.mode === 'co' ? 'active' : ''}" data-wptm="co">🧑‍🏫 CO</button>
                    <button type="button" class="sort-btn ${t.mode === 'manual' ? 'active' : ''}" data-wptm="manual">✍️ SELBST</button>
                </span>
            </div>
            ${upcoming.length ? `<table class="bmh-table train-table" style="margin-top:4px;"><thead><tr><th style="width:30%;">TAG</th><th>VORMITTAG</th><th>NACHMITTAG</th></tr></thead><tbody>${upcoming.map(d => `<tr><td>${formatGameDate(d.iso)}${d.daysTo === 1 ? ' <span class="train-tag">Vortag</span>' : ''}</td><td>${unitChip(d.am)}</td><td>${unitChip(d.pm)}</td></tr>`).join('')}</tbody></table>` : '<p style="font-size:0.68rem;">Bis zum nächsten Spiel ist kein Trainingstag mehr.</p>'}
            <button type="button" class="sort-btn" data-wpgo="training" style="margin-top:4px;">🏋️ TRAININGSPLAN ÖFFNEN</button>
        </div>
        <div class="bmh-box" style="padding:8px;">
            <h3 class="wp-h">🔋 BELASTUNG DER STARTELF</h3>
            <div class="wp-load">${xi.map(p => { const f = Math.round(getFitness(p)); return `<span class="wp-pl ${f < 72 ? 'bad' : (f < 85 ? 'mid' : '')}" title="${escAttr(p.name)}">${p.pos} ${escHtml(getShortName(p.name))} <b>${f}%</b></span>`; }).join('')}</div>
            ${warnings.length ? `<ul class="wp-warn">${warnings.map(w => `<li class="sev${w.sev}">${w.sev >= 2 ? '⚠️' : 'ℹ️'} ${escHtml(w.t)}</li>`).join('')}</ul>` : '<p style="font-size:0.68rem; color:var(--ic-green); margin-top:4px;">✅ Keine Auffälligkeiten.</p>'}
        </div>
        <div class="bmh-box" style="padding:8px;">
            <h3 class="wp-h">🧑‍🏫 ROTATIONSVORSCHLAG DES CO-TRAINERS</h3>
            ${rot.length ? `${rot.map(r => `<div class="wp-rot">${r.pos}: <span style="color:#a82424;">${escHtml(getShortName(r.outName))} (🔋${r.outFit}%, ${r.outEff.toFixed(1)})</span> → <strong>${escHtml(getShortName(r.inName))}</strong> (🔋${r.inFit}%, ${r.inEff.toFixed(1)})</div>`).join('')}
                <button type="button" id="btn-wp-rotate" class="bmh-btn primary small-btn" style="width:100%; margin-top:5px;">✅ VORSCHLÄGE ÜBERNEHMEN (${rot.length})</button>` : '<p style="font-size:0.68rem;">Keine Rotation nötig – die Startelf ist frisch genug.</p>'}
        </div>
        <div class="bmh-box" style="padding:8px;">
            <div style="display:flex; gap:6px;">
                <button type="button" class="bmh-btn small-btn" data-wpgo="tactics" style="flex:1;">📋 TAKTIK</button>
                <button type="button" id="btn-wp-start" class="bmh-btn gold-btn" style="flex:2;">▶ WOCHE STARTEN</button>
            </div>
            <label style="display:block; font-size:0.62rem; margin-top:6px;">Wochenplanung künftig:
                <select id="wp-mode" class="bmh-select" style="margin:2px 0 0 0; font-size:0.68rem; padding:3px;">
                    <option value="always" ${mode === 'always' ? 'selected' : ''}>jeden Montag zeigen</option>
                    <option value="needed" ${mode === 'needed' ? 'selected' : ''}>nur bei Handlungsbedarf (müde Spieler, Englische Woche)</option>
                    <option value="co" ${mode === 'co' ? 'selected' : ''}>Co-Trainer übernimmt (schont müde Spieler selbst)</option>
                </select>
            </label>
        </div>`;
    const rerender = () => renderWeekPlanView(viewport);
    viewport.querySelectorAll('[data-wpgo]').forEach(b => b.addEventListener('click', (e) => switchToView(e.currentTarget.dataset.wpgo)));
    viewport.querySelectorAll('[data-wptm]').forEach(b => b.addEventListener('click', (e) => { t.mode = e.currentTarget.dataset.wptm; saveGame(); rerender(); }));
    const rb = document.getElementById('btn-wp-rotate');
    if (rb) rb.addEventListener('click', () => { const n = applyRotationSuggestions(getRotationSuggestions()); setStatus(`🔄 ${n} Spieler rotiert.`); rerender(); });
    document.getElementById('btn-wp-start').addEventListener('click', () => startLiveMatchday());
    document.getElementById('wp-mode').addEventListener('change', (e) => { setSetting('weekPlan', e.currentTarget.value); setStatus('Einstellung gespeichert.'); });
    renderHeader();
}

// ==========================================
// SPIELVORBEREITUNG (Halt vor jedem Pflichtspiel)
// ==========================================
function getEventKey(ev) {
    return ev ? `${ev.type}:${ev.date}:${ev.slot || ''}` : '';
}
function getEventOpponent(ev) {
    try { return getEventOpponentId(ev); } catch (e) { return null; }
}
function getRecentResultsOf(clubId, n = 5) {
    const out = [];
    const club = GameState.clubs[clubId];
    if (!club) return out;
    const sched = GameState.schedule[club.leagueId];
    if (!sched) return out;
    sched.matchdays.forEach(md => md.matches.forEach(m => {
        if ((m.homeId === clubId || m.awayId === clubId) && typeof m.homeGoals === 'number' && m.homeGoals !== null) {
            const home = m.homeId === clubId;
            const a = home ? m.homeGoals : m.awayGoals, b = home ? m.awayGoals : m.homeGoals;
            out.push({ md: md.matchday, res: a > b ? 'S' : (a < b ? 'N' : 'U'), txt: `${a}:${b}` });
        }
    }));
    return out.sort((x, y) => x.md - y.md).slice(-n);
}
// Rückgabe true = Spielvorbereitung wird gezeigt
function maybeShowMatchPrep(ev) {
    if (!ev || liveMatchState || GameState.natCtx) return false;
    const d = describeUserEvent(ev);
    if (!d || !d.opp) return false;                    // spielfrei
    const key = getEventKey(ev);
    if (GameState.meta.prepKey === key) return false;
    GameState.meta.prepKey = key;
    if (getSetting('coLineup')) {
        coTrainerLineup();
        setStatus('🧑‍🏫 Der Co-Trainer hat aufgestellt (mit Rotation).');
    }
    const mode = getSetting('matchPrep') || 'always';
    if (mode === 'co') return false;
    if (mode === 'needed' && !getPrepWarnings().length) return false;
    UI.prepEv = ev;
    switchToView('matchprep');
    return true;
}
function isPrepPendingFor(ev) {
    return Boolean(ev) && GameState.meta.prepKey === getEventKey(ev);
}

// Co-Trainer stellt auf: beste Elf, müde Spieler werden stärker zurückgestellt (Rotation)
function coTrainerLineup() {
    const english = isEnglishWeekAhead();
    const w = english ? 2.6 : 1.8;
    const squad = getClubPlayers().filter(p => !isPlayerUnavailable(p));
    const prep = prepLineupSquad(squad, p => p.rating - fitnessPenalty(p) * w + getTrainingAttrBonus(p));
    const xi = assignFormationXI(prep, getFormationSlots());
    const used = new Set();
    GameState.tactics.lineup = xi.map(x => { if (x.p) { used.add(x.p.id); return x.p.id; } return null; });
    const rest = squad.filter(p => !used.has(p.id)).sort((a, b) => (b.rating - fitnessPenalty(b)) - (a.rating - fitnessPenalty(a)));
    const bench = new Array(MAX_BENCH_SIZE).fill(null);
    let bi = 0;
    const gk = rest.find(p => p.pos === 'TW');
    if (gk) bench[bi++] = gk.id;
    rest.forEach(p => { if (bi < MAX_BENCH_SIZE && p !== gk) bench[bi++] = p.id; });
    GameState.tactics.bench = bench;
    ensureValidSquadAssignment();
    saveGame();
}

function renderMatchPrepView(viewport) {
    const ev = UI.prepEv || getNextUserEvent();
    const desc = describeUserEvent(ev);
    const uid = GameState.activeClubId;
    const oppId = getEventOpponent(ev);
    const ext = oppId ? isExtClub(oppId) : true;
    const isHome = desc ? desc.isHome : true;
    const myStr = parseFloat(calculateTeamStrength()) + getUserTeamStrengthMods(getClubPlayers());
    const oppStr = oppId ? calculateClubMatchStrength(oppId, false) : null;
    const lu = oppId && !ext ? getAiLineup(oppId) : null;
    const style = oppId && !ext ? getAiCoachStyleInfo(oppId) : null;
    const club = GameState.clubs[uid];
    let oppRank = null;
    if (oppId && !ext && GameState.clubs[oppId] && GameState.clubs[oppId].leagueId === club.leagueId) {
        const tb = computeLeagueStandings(club.leagueId);
        oppRank = tb.findIndex(r => r.clubId === oppId) + 1;
    }
    const oppForm = oppId && !ext ? getRecentResultsOf(oppId) : [];
    const keyPlayers = lu ? lu.xi.filter(x => x.p).map(x => x.p).sort((a, b) => b.rating - a.rating).slice(0, 3) : [];
    const warnings = getPrepWarnings();
    const rot = getRotationSuggestions();
    const press = getPressing();
    const mode = getSetting('matchPrep') || 'always';
    const diff = oppStr !== null ? myStr - oppStr : 0;
    viewport.innerHTML = `
        <h2 class="section-title">⚽ SPIELVORBEREITUNG${desc ? ` • ${escHtml(desc.title)}` : ''}</h2>
        <div class="bmh-box" style="padding:8px;">
            <div class="prep-head"><strong>${escHtml(club.name)}</strong><span>${isHome ? '🏟️ Heim' : '🚌 Auswärts'}</span><strong>${escHtml(desc && desc.opp ? desc.opp : 'Gegner')}</strong></div>
            <p style="font-size:0.66rem; text-align:center; margin:2px 0 4px 0;">📅 ${ev ? formatGameDate(ev.date, true) : ''}</p>
            ${oppStr !== null ? `<div class="prep-strength"><span>Ø ${myStr.toFixed(2)}</span><div class="mom-bar light"><i style="width:${Math.round(clampNum(50 + diff * 30, 8, 92))}%;"></i></div><span>Ø ${oppStr.toFixed(2)}</span></div>
            <p style="font-size:0.64rem; text-align:center;">${diff > 0.25 ? '🦁 Du bist Favorit' : (diff < -0.25 ? '🐺 Du bist Außenseiter' : '⚖️ Offenes Duell')}</p>` : ''}
        </div>
        ${oppId && !ext ? `
        <div class="bmh-box" style="padding:8px;">
            <h3 class="wp-h">🔎 GEGNERANALYSE</h3>
            <p style="font-size:0.68rem; line-height:1.45;">
                ${oppRank ? `📊 Tabellenplatz <strong>${oppRank}</strong> • ` : ''}Form: ${oppForm.length ? oppForm.map(f => `<span class="dash-form ${f.res}" title="${f.txt}">${f.res}</span>`).join('') : '–'}<br>
                ${style ? `${style.icon} Trainer: <strong>${style.label}</strong> – ${style.desc}<br>` : ''}
                ${lu ? `📋 Erwartetes System: <strong>${lu.formation}</strong> • ${formationMatchupBadge(getFormationSlots(), FORMATIONS[lu.formation] || FORMATIONS['4-4-2'])}<br>` : ''}
                ${keyPlayers.length ? `⭐ Schlüsselspieler: ${keyPlayers.map(p => `${escHtml(getShortName(p.name))} (${p.pos}, ${p.rating.toFixed(1)})`).join(', ')}` : ''}
            </p>
            ${style ? `<p style="font-size:0.62rem; color:#444; margin-top:3px;">💡 ${style.key === 'konter' ? 'Gegen Konterteams: hohes Pressing birgt Risiko – Ballverluste werden bestraft.' : (style.key === 'defensiv' ? 'Gegen tief stehende Gegner: Geduld, viel Ballbesitz, Standards nutzen.' : (style.key === 'offensiv' ? 'Offensive Gegner lassen hinten Räume – schnelles Umschalten lohnt sich.' : 'Ballbesitzteams mögen keinen Druck – hohes Pressing kann sie aus dem Rhythmus bringen.'))}</p>` : ''}
        </div>` : ''}
        <div class="bmh-box" style="padding:8px;">
            <h3 class="wp-h">📋 DEINE LAGE</h3>
            <p style="font-size:0.68rem;">System <strong>${GameState.tactics.formation === 'custom' ? describeCustomFormation() : GameState.tactics.formation}</strong> • ${escHtml(({ ultra_def: 'Riegel', defensive: 'Defensiv', normal: 'Normal', offensive: 'Offensiv', all_out: 'Brechstange' })[GameState.tactics.mentality] || 'Normal')} • Einsatz ${escHtml(({ soft: 'Schonen', normal: 'Normal', hard: 'Hart' })[GameState.tactics.aggression] || 'Normal')}</p>
            <label style="display:block; font-size:0.64rem; margin-top:4px;">PRESSING
                <select id="prep-pressing" class="bmh-select" style="margin:2px 0 0 0; font-size:0.70rem; padding:4px;">${pressingOptionsHtml(press)}</select>
            </label>
            <p style="font-size:0.6rem; color:#444; margin-top:2px;">${PRESSING_LEVELS[press].desc} • Pressing-Training ${Math.round(getTrainingTeam().pressing)} %</p>
            ${warnings.length ? `<ul class="wp-warn">${warnings.map(w => `<li class="sev${w.sev}">${w.sev >= 2 ? '⚠️' : 'ℹ️'} ${escHtml(w.t)}</li>`).join('')}</ul>` : '<p style="font-size:0.68rem; color:var(--ic-green); margin-top:4px;">✅ Startelf vollständig und fit.</p>'}
            ${rot.length ? `<div style="margin-top:4px;">${rot.map(r => `<div class="wp-rot">🔄 ${r.pos}: ${escHtml(getShortName(r.outName))} (🔋${r.outFit}%) → <strong>${escHtml(getShortName(r.inName))}</strong> (🔋${r.inFit}%)</div>`).join('')}<button type="button" id="btn-prep-rotate" class="bmh-btn small-btn" style="width:100%; margin-top:4px;">🔄 ROTATION ÜBERNEHMEN</button></div>` : ''}
        </div>
        <div class="bmh-box" style="padding:8px;">
            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:6px;">
                <button type="button" class="bmh-btn small-btn" id="btn-prep-tactics" style="white-space:normal;">📋 AUFSTELLUNG & TAKTIK</button>
                <button type="button" class="bmh-btn small-btn" id="btn-prep-co" style="white-space:normal;">🧑‍🏫 CO-TRAINER STELLT AUF</button>
            </div>
            <button type="button" id="btn-prep-go" class="bmh-btn gold-btn" style="width:100%; padding:10px; margin-top:6px;">▶ ZUM ANPFIFF</button>
            <label style="display:block; font-size:0.62rem; margin-top:6px;">Spielvorbereitung künftig:
                <select id="prep-mode" class="bmh-select" style="margin:2px 0 0 0; font-size:0.68rem; padding:3px;">
                    <option value="always" ${mode === 'always' ? 'selected' : ''}>vor jedem Spiel zeigen</option>
                    <option value="needed" ${mode === 'needed' ? 'selected' : ''}>nur bei Handlungsbedarf</option>
                    <option value="co" ${mode === 'co' ? 'selected' : ''}>überspringen (direkt zum Anpfiff)</option>
                </select>
            </label>
        </div>`;
    const rerender = () => renderMatchPrepView(viewport);
    document.getElementById('prep-pressing').addEventListener('change', (e) => { GameState.tactics.pressing = e.currentTarget.value; saveGame(); rerender(); });
    document.getElementById('btn-prep-tactics').addEventListener('click', () => switchToView('tactics'));
    document.getElementById('btn-prep-co').addEventListener('click', () => { coTrainerLineup(); setStatus('🧑‍🏫 Der Co-Trainer hat aufgestellt (mit Rotation).'); rerender(); });
    const rb = document.getElementById('btn-prep-rotate');
    if (rb) rb.addEventListener('click', () => { applyRotationSuggestions(getRotationSuggestions()); rerender(); });
    document.getElementById('btn-prep-go').addEventListener('click', () => startLiveMatchday(true));
    document.getElementById('prep-mode').addEventListener('change', (e) => { setSetting('matchPrep', e.currentTarget.value); setStatus('Einstellung gespeichert.'); });
    renderHeader();
}

// ==========================================
// v1.36 – PAKET 4: SPIELTAGS-INSZENIERUNG
// • Atmosphäre vor dem Anpfiff: Derby, Spitzenspiel, Abstiegskampf, Pokal-K.-o., Finale – mit Choreo & Stimmung
// • Nachspielzeit-Anzeige, Schlussphase (80.), Druckphasen (wer drückt, bekommt kurz mehr Chancen)
// • Tor-Inszenierung: Einblendung auf dem Mini-Spielfeld, Last-Minute-Tore, Ausgleich, Führungswechsel, Comeback, VAR-Check
// • Schlussphase in Zeitlupe (Einstellung): bei knappem Spielstand läuft der Ticker ab der 85. Minute langsamer
// • Schlagzeile nach dem Abpfiff (Last-Minute-Sieg, Comeback, Zittersieg, Kantersieg …)
// ==========================================
function liveScoreFor(st) {
    const um = st.userMatch;
    const home = um.homeId === GameState.activeClubId;
    return { my: home ? um.homeGoals : um.awayGoals, opp: home ? um.awayGoals : um.homeGoals, home };
}
function liveIsLate(st) {
    if (!st) return false;
    if (st.etStage) return st.minute >= 115;
    return st.phase === 'SECOND_HALF' && st.minute >= 85;
}
function liveMinuteText(st) {
    if (st.phase === 'SECOND_HALF' && !st.etStage && st.minute >= 90 && st.stoppageElapsed) return `90.+${st.stoppageElapsed}`;
    if (st.phase === 'FIRST_HALF' && st.minute >= 45 && st.stoppageElapsed) return `45.+${st.stoppageElapsed}`;
    return `${st.minute}.`;
}

// Bedeutung des Spiels (für Atmosphäre und Lautstärke)
function liveMatchStakes(st) {
    const um = st.userMatch;
    const uid = GameState.activeClubId;
    const oppId = um.homeId === uid ? um.awayId : um.homeId;
    const out = { derby: false, top: false, title: false, relegation: false, cupKo: false, final: false, label: [] };
    try { out.derby = typeof isDerby === 'function' && isDerby(uid, oppId); } catch (e) { /* ignorieren */ }
    if (st.mode === 'league' && GameState.clubs[oppId]) {
        const lid = GameState.clubs[uid].leagueId;
        const tb = computeLeagueStandings(lid);
        const n = tb.length, me = tb.findIndex(r => r.clubId === uid) + 1, op = tb.findIndex(r => r.clubId === oppId) + 1;
        const total = getLeagueTotalMatchdays(lid), md = st.matchday || GameState.meta.matchday;
        if (md >= 5 && me && op && me <= 4 && op <= 4) out.top = true;
        if (md >= total - 5) {
            if (me <= 2) out.title = true;
            if (me >= n - 3) out.relegation = true;
        }
    }
    if (st.cupCtx) {
        out.cupKo = true;
        if (st.cupCtx.final || (st.cupCtx.compId && GameState.cups && GameState.cups.comps[st.cupCtx.compId] && GameState.cups.comps[st.cupCtx.compId].rounds[st.cupCtx.roundIdx].stage === 'final')) out.final = true;
    }
    return out;
}

function liveKickoffAtmosphere(st) {
    if (!st || !st.userMatch || st.mode === 'friendly') return;
    const mp = ensureLiveMp(st);
    const um = st.userMatch;
    const home = um.homeId === GameState.activeClubId;
    const myName = home ? um.homeName : um.awayName, oppName = home ? um.awayName : um.homeName;
    const s = liveMatchStakes(st);
    mp.stakes = s;
    const lines = [];
    if (s.final) lines.push(`🏆 FINALE! Das Stadion bebt – beide Kurven zeigen riesige Choreografien. Nur einer darf heute den Pokal in die Höhe stemmen.`);
    else if (s.derby) lines.push(`🔥 DERBY! ${home ? `Die Heimkurve hüllt das Stadion in die Farben von ${myName}` : `Der Gästeblock ist ausverkauft – ${myName} wird lautstark unterstützt`}. Es geht um die Vorherrschaft in der Stadt!`);
    else if (s.top) lines.push(`⭐ SPITZENSPIEL! ${myName} gegen ${oppName} – das Topspiel des Spieltags. Ausverkauftes Haus, die Kameras sind live dabei.`);
    else if (s.cupKo) lines.push(`🏆 K.-o.-Spiel: Heute gibt es kein Morgen – wer verliert, ist raus.`);
    if (s.title) lines.push(`👑 Im Titelkampf zählt jetzt jeder Punkt – die Fans spüren es.`);
    if (s.relegation) lines.push(`😬 Abstiegskampf! Die Nervosität ist auf den Rängen zu spüren – jeder Ballverlust wird mit einem Raunen quittiert.`);
    if (!lines.length && home && Math.random() < 0.5) lines.push(pickOne([`🎶 Die Kurve stimmt die Vereinshymne an – Gänsehaut beim Einlaufen.`, `🏟️ Gute Stimmung im Stadion, die Fans empfangen ${myName} mit lautem Applaus.`, `🎉 Wechselgesänge zwischen den Tribünen – das Publikum ist bereit.`]));
    lines.forEach(t => addLiveTickerEntry("1'", 'system', 'drama', t));
    if (lines.length && typeof SoundFX !== 'undefined' && SoundFX.bump) SoundFX.bump(s.final || s.derby || s.top ? 0.8 : 0.4);
}

// Jede Minute (aus liveTacticTick): Nachspielzeit, Schlussphase, Druckphasen, Zeitlupe
function liveDramaTick(minLabel, st, mp) {
    const sc = liveScoreFor(st);
    const diff = sc.my - sc.opp;
    const um = st.userMatch;
    const home = sc.home;
    const myName = home ? um.homeName : um.awayName, oppName = home ? um.awayName : um.homeName;
    // Nachspielzeit
    if (st.phase === 'FIRST_HALF' && st.minute === 45 && !mp.ann1) {
        mp.ann1 = true;
        addLiveTickerEntry("45'", 'system', 'drama', `⏱️ Der vierte Offizielle hebt die Tafel: +${st.stoppage1} Minute${st.stoppage1 === 1 ? '' : 'n'} Nachspielzeit.`);
    }
    if (st.phase === 'SECOND_HALF' && !st.etStage && st.minute === 90 && !mp.ann2) {
        mp.ann2 = true;
        const extra = Math.abs(diff) <= 1 ? (diff === 0 ? ' Reicht es noch für den Lucky Punch?' : (diff > 0 ? ` ${myName} muss noch ${st.stoppage2} Minuten zittern!` : ` Für ${myName} bleiben noch ${st.stoppage2} Minuten!`)) : '';
        addLiveTickerEntry("90'", 'system', 'drama', `⏱️ +${st.stoppage2} Minuten Nachspielzeit!${extra}`);
        if (Math.abs(diff) <= 1 && SoundFX.bump) SoundFX.bump(0.6);
    }
    // Schlussphase
    if (st.phase === 'SECOND_HALF' && !st.etStage && st.minute === 80 && !mp.ann80 && Math.abs(diff) <= 1) {
        mp.ann80 = true;
        addLiveTickerEntry("80'", 'system', 'drama', diff === 0 ? `🔥 Schlussphase! Noch zehn Minuten beim Stand von ${um.homeGoals}:${um.awayGoals} – wer setzt den entscheidenden Stich?`
            : (diff > 0 ? `🔥 Schlussphase! ${myName} führt knapp – jetzt die Nerven behalten.` : `🔥 Schlussphase! ${myName} liegt zurück – alles nach vorne!`));
    }
    // Druckphasen
    const min = st.minute || 0;
    if (mp.mom > 52) { mp.runMe = (mp.runMe || 0) + 1; mp.runOpp = 0; }
    else if (mp.mom < -52) { mp.runOpp = (mp.runOpp || 0) + 1; mp.runMe = 0; }
    else { mp.runMe = 0; mp.runOpp = 0; }
    if (min - (mp.lastSurge || -20) >= 12 && st.phase !== 'HALFTIME') {
        if (mp.runMe >= 4) {
            mp.lastSurge = min; mp.surge = { mine: true, until: min + 5 };
            addLiveTickerEntry(minLabel, 'system', 'drama', pickOne([`📣 Druckphase! ${myName} schnürt den Gegner ein – die Fans peitschen ihre Mannschaft nach vorne.`, `📣 Jetzt brennt es lichterloh vor dem Tor von ${oppName}! Ecke um Ecke, Angriff um Angriff.`, `📣 ${myName} drückt – das Stadion steht, es liegt etwas in der Luft!`]));
            if (SoundFX.bump) SoundFX.bump(0.7);
        } else if (mp.runOpp >= 4) {
            mp.lastSurge = min; mp.surge = { mine: false, until: min + 5 };
            addLiveTickerEntry(minLabel, 'system', 'drama', pickOne([`😰 ${oppName} drückt gewaltig – ${myName} kommt kaum noch aus der eigenen Hälfte.`, `😰 Dauerdruck von ${oppName}! Jetzt heißt es dagegenhalten – oder umstellen?`]));
        }
    }
    // Zeitlupe in der Schlussphase
    const drama = getSetting('dramaSlow') !== false && ((st.phase === 'SECOND_HALF' && !st.etStage && st.minute >= 85 && Math.abs(diff) <= 1) || (st.etStage && st.minute >= 115));
    if (drama && !mp.slowOn && (st.speed || 1) > 1) {
        mp.slowOn = true;
        if (liveTickerTimer) startLiveTickerTimer();
        addLiveTickerEntry(minLabel, 'system', 'drama', '🐢 Knappe Schlussphase – der Ticker läuft jetzt langsamer. (Einstellungen → Co-Trainer & Tempo)');
    } else if (!drama && mp.slowOn) {
        mp.slowOn = false;
        if (liveTickerTimer) startLiveTickerTimer();
    }
    // Spielverlauf merken (für die Schlagzeile)
    mp.maxDef = Math.max(mp.maxDef || 0, -diff);
    mp.maxLead = Math.max(mp.maxLead || 0, diff);
}
function liveSurgeMult(st, mp) {
    if (!mp.surge || (st.minute || 0) > mp.surge.until) return { own: 1, opp: 1 };
    return mp.surge.mine ? { own: 1.08, opp: 1 } : { own: 1, opp: 1.08 };
}

// Nach jedem Tor im eigenen Spiel (side = 'home' | 'away')
function liveGoalDrama(minLabel, side) {
    const st = liveMatchState;
    if (!st || !st.userMatch) return;
    const mp = ensureLiveMp(st);
    const um = st.userMatch;
    const userSide = um.homeId === GameState.activeClubId ? 'home' : 'away';
    const mine = side === userSide;
    const sc = liveScoreFor(st);
    const diff = sc.my - sc.opp;
    const prevDiff = diff + (mine ? -1 : 1);
    const ev = [...(um.events || [])].reverse().find(e => e.type === 'goal' && e.side === side);
    const scorer = ev ? ev.playerName : '';
    const late = liveIsLate(st);
    const myName = userSide === 'home' ? um.homeName : um.awayName, oppName = userSide === 'home' ? um.awayName : um.homeName;
    let headline = mine ? 'TOOOR!' : 'GEGENTOR';
    const lines = [];
    // VAR-Check (reine Spannung: das Tor zählt)
    if (Math.random() < 0.08) lines.push(`📺 VAR-Check … der Schiedsrichter hält den Finger ans Ohr … ${pickOne(['Abseits? Nein – das Tor zählt!', 'Handspiel? Nichts zu sehen – Tor!', 'Foul im Vorfeld? Weiterspielen – das Tor zählt!'])}`);
    if (mine) {
        if (late && prevDiff === 0) { headline = 'LAST-MINUTE-SIEGTREFFER?!'; lines.push(`🤯 ${liveMinuteText(st)} Minute! ${scorer || myName} trifft – das Stadion explodiert!`); mp.lateFor = (mp.lateFor || 0) + 1; }
        else if (late && prevDiff === -1) { headline = 'AUSGLEICH IN LETZTER MINUTE!'; lines.push(`😱 Der Ausgleich in der ${liveMinuteText(st)} Minute! ${myName} gibt niemals auf!`); mp.lateFor = (mp.lateFor || 0) + 1; }
        else if (prevDiff === 0 && (mp.maxDef || 0) >= 1) { headline = 'FÜHRUNG! DAS SPIEL GEDREHT!'; lines.push(`🔄 Wende! ${myName} hat das Spiel gedreht – erst hinten, jetzt vorne!`); }
        else if (prevDiff < 0 && diff === 0) { headline = 'AUSGLEICH!'; }
        else if (diff >= 3) { headline = 'TOR – DAS IST DIE VORENTSCHEIDUNG!'; }
    } else {
        if (late && prevDiff === 0) { headline = 'GEGENTOR IN LETZTER MINUTE'; lines.push(`💔 Bitter! ${oppName} trifft in der ${liveMinuteText(st)} Minute – Totenstille auf den eigenen Rängen.`); mp.lateAgainst = (mp.lateAgainst || 0) + 1; }
        else if (late && prevDiff === 1) { headline = 'AUSGLEICH IN LETZTER MINUTE'; lines.push(`💔 ${oppName} gleicht in der ${liveMinuteText(st)} Minute aus – der sicher geglaubte Sieg ist weg!`); mp.lateAgainst = (mp.lateAgainst || 0) + 1; }
        else if (prevDiff === 0 && (mp.maxLead || 0) >= 1) { headline = 'GEGENTOR – SPIEL GEDREHT'; lines.push(`🔄 ${oppName} dreht das Spiel – jetzt ist ${myName} gefordert!`); }
    }
    lines.forEach(t => addLiveTickerEntry(minLabel, 'system', 'drama', t));
    mp.flash = { mine, headline, text: `${liveMinuteText(st)} ${scorer} • ${um.homeGoals}:${um.awayGoals}`, minute: st.minute, phase: st.phase };
    mp.maxDef = Math.max(mp.maxDef || 0, -diff);
    mp.maxLead = Math.max(mp.maxLead || 0, diff);
}

function buildGoalFlashHtml(st) {
    const mp = st && st.mp;
    if (!mp || !mp.flash || mp.flash.phase !== st.phase || (st.minute - mp.flash.minute) > 1) return '';
    const f = mp.flash;
    return `<div class="goal-flash ${f.mine ? 'mine' : 'opp'}"><strong>${f.mine ? '⚽ ' : ''}${escHtml(f.headline)}</strong><span>${escHtml(f.text)}</span></div>`;
}

// Schlagzeile nach dem Abpfiff
function buildMatchHeadline(st) {
    if (!st || !st.userMatch) return null;
    const mp = st.mp || {};
    const um = st.userMatch;
    const sc = liveScoreFor(st);
    const d = sc.my - sc.opp;
    const won = d > 0 || (um.pens && um.winnerId === GameState.activeClubId) || (st.cupCtx && um.winnerId === GameState.activeClubId && d === 0);
    const lost = d < 0 || (um.pens && um.winnerId && um.winnerId !== GameState.activeClubId);
    if (um.pens) return won ? { ic: '🎯', t: 'Nervenstark vom Punkt!' } : { ic: '💔', t: 'Drama im Elfmeterschießen – ausgeschieden' };
    if (won && (mp.maxDef || 0) >= 2) return { ic: '🔄', t: `Comeback-Sieg nach ${mp.maxDef}-Tore-Rückstand!` };
    if (won && mp.lateFor) return { ic: '🤯', t: 'Last-Minute-Sieg!' };
    if (won && (mp.maxDef || 0) >= 1) return { ic: '🔄', t: 'Spiel gedreht – Sieg!' };
    if (won && d >= 4) return { ic: '💥', t: 'Kantersieg!' };
    if (won && d === 1 && sc.opp > 0) return { ic: '😅', t: 'Zittersieg' };
    if (won && sc.opp === 0) return { ic: '🧱', t: 'Sieg zu null' };
    if (won) return { ic: '✅', t: 'Verdienter Sieg' };
    if (d === 0 && mp.lateFor) return { ic: '😱', t: 'Last-Minute-Ausgleich!' };
    if (d === 0 && mp.lateAgainst) return { ic: '💔', t: 'Sieg in letzter Minute verschenkt' };
    if (d === 0) return { ic: '➖', t: sc.my === 0 ? 'Torloses Remis' : 'Punkteteilung' };
    if (lost && mp.lateAgainst) return { ic: '💔', t: 'Bittere Last-Minute-Niederlage' };
    if (lost && (mp.maxLead || 0) >= 1) return { ic: '🔄', t: 'Führung verspielt – Niederlage' };
    if (lost && d <= -3) return { ic: '🌧️', t: 'Herbe Klatsche' };
    return { ic: '❌', t: 'Niederlage' };
}
