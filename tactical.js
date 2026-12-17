/* Instructions and roles attach to the tactic, not to the underlying player. */
const TACTICAL_FIELDS = {
    passing: ['Passspiel', {short:'Kurz',mixed:'Gemischt',long:'Lang'}, 'Kurzpassspiel bindet den Gegner und braucht Technik. Lange Pässe überspielen Druck, sind aber schwieriger zu sichern.'],
    tempo: ['Spieltempo', {slow:'Langsam',normal:'Normal',fast:'Schnell'}, 'Hohes Tempo eröffnet Räume, erhöht aber Ballverluste und Ermüdung. Ruhiger Aufbau erleichtert sichere Pässe.'],
    width: ['Angriffsbreite', {narrow:'Eng',normal:'Normal',wide:'Breit'}, 'Breite Angriffe strecken die Abwehr, brauchen geeignete Außenspieler und öffnen Räume beim Ballverlust.'],
    direction: ['Angriffsrichtung', {left:'Links',middle:'Zentrum',right:'Rechts',balanced:'Ausgewogen'}, 'Konzentrierte Angriffe eignen sich für eine gut besetzte Seite. Der Gegner kann einseitige Angriffe leichter verteidigen.'],
    line: ['Defensivlinie', {deep:'Tief',normal:'Normal',high:'Hoch'}, 'Eine tiefe Linie schützt den Strafraum. Eine hohe Linie verkürzt die Wege zum Ball und braucht schnelle Verteidiger.'],
    transition: ['Umschaltspiel', {controlled:'Kontrolliert',fast:'Schnell'}, 'Schnelle Gegenangriffe nutzen offene Räume. Kontrolliertes Umschalten hält die Mannschaft kompakter.'],
    offside: ['Abseitsfalle', {off:'Aus',on:'Ein'}, 'Eine eingespielte hohe Abwehr kann Angriffe abfangen. Fehlende Abstimmung öffnet gefährliche Räume.']
};
const TACTICAL_DEFAULT = {passing:'mixed',tempo:'normal',width:'normal',direction:'balanced',line:'normal',transition:'controlled',offside:'off'};
const TACTICAL_PHILOSOPHIES = {
    balanced: ['Ausgewogen',{},'normal','mid'],
    possession: ['Ballbesitzfußball',{passing:'short',tempo:'slow',width:'narrow'},'normal','mid'],
    counter: ['Konterfußball',{passing:'long',transition:'fast',line:'deep'},'defensive','low'],
    gegenpress: ['Gegenpressing',{passing:'short',tempo:'fast',line:'high',transition:'fast'},'offensive','high'],
    defence: ['Defensivfußball',{tempo:'slow',width:'narrow',line:'deep'},'defensive','low'],
    wings: ['Flügelspiel',{width:'wide',tempo:'fast'},'normal','mid']
};
const TACTICAL_ROLES = {
    keeper:['Klassischer Torwart','gk'], sweeper:['Mitspielender Torwart','iq','tech'],
    centreback:['Innenverteidiger','duel','iq'], builder:['Spielaufbau','tech','iq'], stopper:['Abräumer','duel'],
    fullback:['Defensiver Außenverteidiger','duel','iq'], overlap:['Offensiver Außenverteidiger','speed','cond'],
    anchor:['Abräumer','duel','iq'], regista:['Tiefer Spielmacher','tech','iq'],
    runner:['Box-to-Box','cond','speed'], creator:['Spielmacher','tech','iq'], winner:['Ballgewinner','duel','cond'],
    director:['Regisseur','tech','iq'], shadow:['Schattenstürmer','speed','shoot'],
    winger:['Flügelspieler','speed','tech'], inverted:['Inverser Flügelspieler','tech','shoot'],
    finisher:['Knipser','shoot','iq'], target:['Zielspieler','duel','shoot'],
    false9:['Falsche Neun','tech','iq'], hunter:['Pressingstürmer','cond','speed']
};
const TACTICAL_ROLE_POSITIONS = {
    TW:['keeper','sweeper'], IV:['centreback','builder','stopper'],
    LV:['fullback','overlap'], RV:['fullback','overlap'], DM:['anchor','regista'],
    ZM:['runner','creator','winner'], OM:['director','shadow'],
    LM:['winger','inverted'], RM:['winger','inverted'], LA:['winger','inverted'], RA:['winger','inverted'],
    ST:['finisher','target','false9','hunter']
};
const TACTICAL_DUTIES = {balanced:'Ausgewogen',attack:'Häufiger angreifen',hold:'Defensiver bleiben',press:'Mehr pressen'};
const TACTIC_PRESET_NAMES = ['Standardtaktik','Gegen stärkere Gegner','Gegen schwächere Gegner','Führung verteidigen','Rückstand aufholen'];

function tacticalPlan(tactic = GameState.tactics) {
    return tactic.instructions || TACTICAL_DEFAULT;
}

function setTacticalField(field, value) {
    if (!Object.hasOwn(TACTICAL_FIELDS[field]?.[1] || {},value)) return;
    GameState.tactics.instructions = {...tacticalPlan(), [field]:value};
    saveGame();
}

function applyTacticalPhilosophy(id) {
    const philosophy = TACTICAL_PHILOSOPHIES[id];
    if (!philosophy) return false;
    const [,instructions,mentality,pressing] = philosophy;
    Object.assign(GameState.tactics,{philosophy:id,instructions:{...TACTICAL_DEFAULT,...instructions},mentality,pressing});
    saveGame();
    return true;
}

function tacticalRole(tactic,slot,position) {
    const role = tactic.roles?.[slot];
    const allowed = TACTICAL_ROLE_POSITIONS[position] || [];
    return role?.position === position && allowed.includes(role.id) ? role : null;
}

function roleSuitability(player,position,id) {
    if (!player || !TACTICAL_ROLE_POSITIONS[position]?.includes(id)) return null;
    const [, ...attributes] = TACTICAL_ROLES[id];
    const strength = attributes.reduce((sum,key) => sum + (getPlayerAttr(player,key) ?? 1),0) / attributes.length;
    return Math.max(10, Math.min(100, Math.round(strength*10 - (playsPosition(player,position) ? 0 : 17))));
}

function assignTacticalRoles() {
    const squad = new Map(getClubPlayers().map(player => [player.id,player]));
    GameState.tactics.roles = Object.fromEntries(getFormationSlots().flatMap((position,slot) => {
        const player = squad.get(GameState.tactics.lineup[slot]);
        const choices = TACTICAL_ROLE_POSITIONS[position];
        if (!player || !choices) return [];
        const id = choices.reduce((best,value) => roleSuitability(player,position,value) > roleSuitability(player,position,best) ? value : best);
        return [[slot,{id,position,duty:'balanced'}]];
    }));
    saveGame();
}

function tacticalLineup(tactic = GameState.tactics) {
    const squad = new Map(getClubPlayers().map(player => [player.id,player]));
    return getFormationSlots().flatMap((position,slot) => {
        const player = squad.get(tactic.lineup[slot]);
        return player ? [{player,position,slot,role:tacticalRole(tactic,slot,position)}] : [];
    });
}

function tacticalAttributes(xi) {
    const avg = (entries,key) => entries.length ? entries.reduce((sum,{player}) => sum + getPlayerAttr(player,key),0) / entries.length : 5;
    const backs = xi.filter(x=>['IV','LV','RV'].includes(x.position));
    const front = xi.filter(x=>['ST','LA','RA','OM','LM','RM'].includes(x.position));
    const wide = xi.filter(x=>['LA','RA','LM','RM','LV','RV'].includes(x.position) && playsPosition(x.player,x.position));
    const flank = marker => wide.filter(x => x.position.includes(marker)).length;
    return {tech:avg(xi,'tech'),backSpeed:avg(backs,'speed'),iq:avg(backs,'iq'),frontSpeed:avg(front,'speed'),
        width:wide.length,left:flank('L'),right:flank('R'),holding:xi.some(x=>x.position==='DM'||x.role?.duty==='hold')};
}

function tacticalAdvice(xi) {
    const plan = tacticalPlan(), attrs = tacticalAttributes(xi), notes = [];
    if (plan.line==='high' && attrs.backSpeed<6) notes.push(`Tempo der Abwehr Ø ${attrs.backSpeed.toFixed(1)}/10. Eine tiefere Linie lässt weniger Raum für Pässe in den Rücken.`);
    if (getPressing()==='high' && getTeamFreshness()<77) notes.push('Mit niedriger Fitness verliert hohes Pressing im Spiel an Wirkung. Mittleres Pressing oder frische Spieler einplanen.');
    if (plan.width==='wide' && attrs.width<3) notes.push('Nur wenige Außenspieler stehen auf vertrauten Positionen. Die Angriffsbreite reduzieren oder die Außen besetzen.');
    if (plan.passing==='short' && attrs.tech<6) notes.push(`Technik der Startelf Ø ${attrs.tech.toFixed(1)}/10. Gemischte Pässe bieten einen Ausweg unter Druck.`);
    if (plan.offside==='on' && (plan.line!=='high' || attrs.iq<6 || getChemistryBonus()<0)) notes.push('Die Abseitsfalle braucht eine abgestimmte hohe Abwehr. Linie und Abstimmung prüfen.');
    if (!attrs.holding && xi.some(x=>x.role?.id==='overlap')) notes.push('Offensive Außenverteidiger rücken auf. Ein defensiver Mittelfeldspieler kann den Rückraum sichern.');
    const event = !GameState.natCtx && getNextUserEvent();
    const opponent = event && getEventOpponent(event);
    const style = opponent && getAiCoachStyleInfo(opponent);
    if (style?.key==='konter' && plan.line==='high') notes.push('Der nächste Gegner bevorzugt Konter. Eine hohe Abwehrlinie lässt ihm Raum für Tiefenpässe.');
    if (style?.key==='ballbesitz' && getPressing()==='low') notes.push('Der nächste Gegner bevorzugt Ballbesitz. Bei tiefem Pressing längere gegnerische Ballbesitzphasen einplanen.');
    return notes;
}

function saveTacticPreset(slot) {
    const tactic = GameState.tactics;
    tactic.presets ||= {};
    tactic.presets[slot] = {
        instructions:{...tacticalPlan()}, philosophy:tactic.philosophy || 'balanced',
        mentality:tactic.mentality, pressing:getPressing(), aggression:tactic.aggression,
        formation:tactic.formation, coords:tactic.customCoords ? structuredClone(tactic.customCoords) : null,
        roles:structuredClone(tactic.roles || {})
    };
    saveGame();
}

function loadTacticPreset(slot,live = false) {
    const tactic = GameState.tactics;
    const copy = tactic.presets?.[slot];
    if (!copy) return false;
    const {instructions,philosophy,mentality,pressing,aggression,formation,coords,roles} = structuredClone(copy);
    Object.assign(tactic,{instructions,philosophy,mentality,pressing,aggression,roles});
    if (!live && (FORMATIONS[formation] || (formation==='custom' && Array.isArray(coords)))) {
        tactic.formation = formation;
        if (formation==='custom') tactic.customCoords = coords;
    }
    saveGame();
    return true;
}

function tacticSelect(options,value) {
    return Object.entries(options).map(([id,label]) => `<option value="${id}" ${value===id?'selected':''}>${label}</option>`).join('');
}

function buildTacticalPanel() {
    const tactic = GameState.tactics, plan = tacticalPlan(), xi = tacticalLineup();
    const expert = Boolean(UI.tacticsExpert), notes = tacticalAdvice(xi);
    return `<section class="fcm-layout-section" data-layout-section="philosophy" data-layout-label="Spielphilosophie und Empfehlungen"><div class="bmh-box tactical-panel">
        <div class="tactical-toolbar">
            <h3>Mannschaftstaktik</h3>
            <button type="button" class="bmh-btn" id="tactical-mode" aria-pressed="${expert}">${expert?'Einfacher Modus':'Expertenmodus'}</button>
        </div>
        <div class="tactical-grid">
            <label>Spielphilosophie<select class="bmh-select" id="tactical-philosophy">${tacticSelect(Object.fromEntries(Object.entries(TACTICAL_PHILOSOPHIES).map(([key,[label]])=>[key,label])),tactic.philosophy || 'balanced')}</select></label>
            <button type="button" class="bmh-btn" id="apply-tactical-philosophy">Voreinstellung übernehmen</button>
            ${expert ? Object.entries(TACTICAL_FIELDS).map(([field,[label,values,help]])=>`<label>${label}<select class="bmh-select" data-tactical-field="${field}">${tacticSelect(values,plan[field] || TACTICAL_DEFAULT[field])}</select><small>${help}</small></label>`).join('') : ''}
        </div>
        <details ${expert?'open':''}><summary>Co-Trainer-Empfehlungen${notes.length ? ' ('+notes.length+')' : ''}</summary>
            ${notes.length ? '<ul>'+notes.map(note=>`<li>${escHtml(note)}</li>`).join('')+'</ul>' : '<p>Für die gewählten Einstellungen erkennt der Co-Trainer keinen unmittelbaren Konflikt.</p>'}
        </details>
        </div></section>
        ${expert ? `<section class="fcm-layout-section" data-layout-section="roles" data-layout-label="Spieleranweisungen">
          <div class="bmh-box tactical-panel"><details id="tactical-role-panel"><summary>Spielerrollen und Anweisungen</summary>
            <button type="button" class="bmh-btn" id="tactical-auto-roles">Rollen vom Co-Trainer vergeben lassen</button>
            <label class="tactical-delegate"><input type="checkbox" id="tactical-delegate-roles" ${getSetting('coRoles')?'checked':''}> Co-Trainer vergibt Rollen vor Pflichtspielen</label>
            <div class="tactical-grid">${xi.map(({player,position,slot,role})=>{
                const choices = TACTICAL_ROLE_POSITIONS[position] || [];
                const opts = Object.fromEntries([['','Standard'],...choices.map(id=>[id,`${TACTICAL_ROLES[id][0]} (${roleSuitability(player,position,id)} %)`])]);
                return `<div class="tactical-role"><label>${position} · ${escHtml(player.name)}
                    <select class="bmh-select" data-tactical-role="${slot}">${tacticSelect(opts,role?.id || '')}</select></label>
                    ${role ? `<label>Anweisung<select class="bmh-select" data-tactical-duty="${slot}">${tacticSelect(TACTICAL_DUTIES,role.duty)}</select></label>` : ''}</div>`;
            }).join('')}</div>
        </details></div></section>` : ''}
        <section class="fcm-layout-section" data-layout-section="presets" data-layout-label="Taktikvorlagen" data-layout-half>
          <div class="bmh-box tactical-panel"><details id="tactical-preset-panel"><summary>Taktikvorlagen</summary><div class="tactical-grid">
            <label>Vorlage<select class="bmh-select" id="tactical-preset-slot">${tacticSelect(Object.assign({},TACTIC_PRESET_NAMES),String(UI.tacticPresetSlot || 0))}</select></label>
            <div class="tactical-toolbar"><button type="button" class="bmh-btn" id="tactical-save">Speichern</button>
            <button type="button" class="bmh-btn" id="tactical-load">Laden</button></div>
        </div></details>
    </div></section>`;
}

function bindTacticalPanel(viewport, rerender) {
    const refresh = () => {
        const details = [...viewport.querySelectorAll('.tactical-panel details[open][id]')].map(element=>element.id);
        rerender();
        details.forEach(id=>{ const element = document.getElementById(id); if (element) element.open = true; });
    };
    const bind = (id,callback) => viewport.querySelector('#'+id)?.addEventListener('click',callback);
    bind('tactical-mode',()=>{ UI.tacticsExpert = !UI.tacticsExpert; refresh(); });
    bind('apply-tactical-philosophy',()=>{ applyTacticalPhilosophy(viewport.querySelector('#tactical-philosophy').value); refresh(); });
    bind('tactical-auto-roles',()=>{ assignTacticalRoles(); refresh(); });
    viewport.querySelector('#tactical-delegate-roles')?.addEventListener('change',event=>setSetting('coRoles',event.target.checked));
    bind('tactical-save',()=>{
        const slot = Number(viewport.querySelector('#tactical-preset-slot').value);
        if (GameState.tactics.presets?.[slot] && !confirm('Diese Taktikvorlage überschreiben?')) return;
        UI.tacticPresetSlot = slot;
        saveTacticPreset(slot);
        setStatus('Taktikvorlage gespeichert.');
    });
    bind('tactical-load',()=>{
        UI.tacticPresetSlot = Number(viewport.querySelector('#tactical-preset-slot').value);
        if (loadTacticPreset(UI.tacticPresetSlot)) refresh();
        else setStatus('Dieser Platz enthält noch keine Taktikvorlage.');
    });
    viewport.querySelectorAll('[data-tactical-field]').forEach(control=>control.addEventListener('change',()=>{
        setTacticalField(control.dataset.tacticalField,control.value); refresh();
    }));
    viewport.querySelectorAll('[data-tactical-role],[data-tactical-duty]').forEach(control=>control.addEventListener('change',()=>{
        const slot = Number(control.dataset.tacticalRole ?? control.dataset.tacticalDuty);
        const position = getFormationSlots()[slot], tactic = GameState.tactics;
        const roles = {...tactic.roles};
        if (control.hasAttribute('data-tactical-role')) {
            if (TACTICAL_ROLE_POSITIONS[position]?.includes(control.value)) roles[slot] = {id:control.value,position,duty:'balanced'};
            else delete roles[slot];
        } else if (roles[slot] && Object.hasOwn(TACTICAL_DUTIES,control.value)) roles[slot] = {...roles[slot],duty:control.value};
        tactic.roles = roles;
        saveGame(); refresh();
    }));
}

const AI_TACTICAL_PLANS = {
    ballbesitz: {...TACTICAL_DEFAULT,passing:'short',tempo:'slow'},
    konter: {...TACTICAL_DEFAULT,passing:'long',transition:'fast',line:'deep'},
    defensiv: {...TACTICAL_DEFAULT,line:'deep',width:'narrow'},
    offensiv: {...TACTICAL_DEFAULT,line:'high',tempo:'fast'}
};

function isAdvancedTactic(tactic) {
    return Boolean(tactic.instructions || (tactic.roles && Object.keys(tactic.roles).length));
}

function tacticalStrengthProfile(tactic,live) {
    if (!isAdvancedTactic(tactic)) return {plan:TACTICAL_DEFAULT};
    if (live) {
        const cache = live.tacticalProfiles;
        const lineup = tactic.lineup.join();
        const key = tactic.formation + (tactic.formation==='custom' ? JSON.stringify(tactic.customCoords) : '') + lineup;
        if (cache?.key===key && cache.roles===tactic.roles && cache.plan===tactic.instructions) return cache.value;
        const value = buildTacticalStrengthProfile(tactic);
        live.tacticalProfiles = {key,roles:tactic.roles,plan:tactic.instructions,value};
        return value;
    }
    return buildTacticalStrengthProfile(tactic);
}

function buildTacticalStrengthProfile(tactic,xi = tacticalLineup(tactic)) {
    const attrs = tacticalAttributes(xi);
    const roles = {build:0,run:0,cover:0,wide:0,central:0,aggressive:0};
    for (const {player,position,role} of xi) {
        if (!role) continue;
        const suitability = roleSuitability(player,position,role.id) / 100;
        if (['sweeper','builder','regista','creator','director','false9'].includes(role.id)) roles.build += suitability;
        if (['runner','shadow','hunter'].includes(role.id)) roles.run += suitability;
        if (['centreback','fullback','anchor','stopper'].includes(role.id) || role.duty==='hold') roles.cover += suitability;
        if (['overlap','winger'].includes(role.id)) roles.wide += suitability;
        if (['inverted','finisher','target'].includes(role.id)) roles.central += suitability;
        if (role.duty==='attack') roles.run += suitability * .5;
        if (role.duty==='press') roles.aggressive += suitability;
    }
    return {plan:tacticalPlan(tactic),attrs,roles};
}

function tacticalDuel(homeId,awayId,live = null) {
    const user = GameState.activeClubId, tactic = GameState.tactics;
    const userHome = user===homeId, userAway = user===awayId;
    if (!userHome && !userAway) return null;
    if (!isAdvancedTactic(tactic)) return null;
    const opposition = userHome ? awayId : homeId;
    const style = getAiCoachStyleInfo(opposition)?.key;
    const original = AI_TACTICAL_PLANS[style] || TACTICAL_DEFAULT;
    const overrides = {wide:{width:'wide'},compact:{width:'narrow'},direct:{passing:'long',transition:'fast'},deep:{line:'deep'}};
    const response = live?.aiTac?.shapeResponse;
    const opponent = response ? {...original,...overrides[response]} : original;
    const profile = tacticalStrengthProfile(tactic,live);
    const opponentMood = live?.aiTac?.mood || 0;
    const oppLine = response==='deep' || opponentMood<0 ? 'deep' : opponentMood>0 ? 'high' : opponent.line;
    return evaluateTacticalDuel(profile,opponent,{userHome,pressing:getPressing(),opponentMood,
        oppLine,response,stamina:live?.mp?getUserRelStamina():93});
}

function evaluateTacticalDuel(profile,opponent,{userHome,pressing,opponentMood=0,oppLine=opponent.line,response,stamina=93}) {
    const {plan:own,attrs,roles} = profile;
    const pressStyle = opponent.tempo==='fast' || opponentMood>0;
    let attack = 0, risk = 0, possession = 0;
    if (own.passing==='short') {
        attack += (attrs.tech-6)*.021 + Math.min(.035,roles.build*.012) - (pressStyle && attrs.tech<6.2 ? .03 : 0);
        possession += 3+(attrs.tech-6);
    }
    if (own.passing==='long') { attack += pressStyle ? .035 : -.01; possession -= 3; }
    if (own.tempo==='fast') {
        attack += .04 - Math.max(0,68-stamina)*.002;
        risk += .018 + Math.max(0,6.4-attrs.tech)*.018;
    } else if (own.tempo==='slow') { attack -= .02; risk -= .018; }
    if (own.width==='wide') {
        attack += (attrs.width-3)*.016 + roles.wide*.018 - (response==='wide' ? .035 : 0);
        risk += attrs.holding ? .008 : .027;
    } else if (own.width==='narrow' && opponent.width==='narrow') attack -= .023;
    if (own.direction==='left' || own.direction==='right') attack += (attrs[own.direction]-1.5)*.020;
    if (own.direction==='middle') attack += roles.central*.012 - (opponent.width==='narrow' ? .027 : .009);
    if (own.line==='high') {
        risk += (6.1-attrs.backSpeed)*.022 + (opponent.transition==='fast' ? .045 : .003);
        possession += 1.6;
    } else if (own.line==='deep') { risk -= .028; attack -= .024; possession -= 2; }
    if (own.transition==='fast') attack += (attrs.frontSpeed-6)*.022 + (oppLine==='high' ? .047 : -.025);
    if (own.offside==='on') {
        risk += own.line==='high' && attrs.iq>6.1 ? -.024 : .032;
    }
    if (pressing==='high' && opponent.passing==='short' && stamina>70) attack += .018;
    if (response==='direct' && own.line==='high') risk += .021;
    attack += roles.run*.010 + roles.central*.008;
    risk += roles.wide*.012 + roles.aggressive*.007 - roles.cover*.012;
    return {
        home:1+clampNum(userHome ? attack : risk,-.16,.16),
        away:1+clampNum(userHome ? risk : attack,-.16,.16),
        possession:clampNum((userHome?1:-1)*possession,-7,7),
        homePlan:userHome?own:opponent,awayPlan:userHome?opponent:own
    };
}

function tacticalTempoDrain() {
    const tempo = tacticalPlan().tempo;
    return tempo==='fast' ? 1.10 : tempo==='slow' ? .94 : 1;
}
