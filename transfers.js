// ==========================================
// FC MANAGER 27 - MODUL: TRANSFERS (Fenster, Vorverträge, Verhandlung, Verkauf, KI-Transfermarkt)
// Reale Fenster: Sommer 1.7.–31.8., Winter 1.1.–31.1.
// Außerhalb des Fensters kannst du verhandeln – der Wechsel erfolgt zum Fensterstart.
// Vereinslose Spieler sind jederzeit verpflichtbar.
// ==========================================

function getTransferDateISO() {
    return GameState.meta.currentDate || getCurrentGameDate();
}

function getTransferWindow(iso = getTransferDateISO()) {
    const d = fromISODate(iso);
    const m = d.getMonth() + 1;
    const y = d.getFullYear();
    if (m === 7 || m === 8) return { open: true, key: `${y}S`, label: 'Sommerfenster', closesISO: `${y}-08-31`, nextOpenISO: null };
    if (m === 1) return { open: true, key: `${y}W`, label: 'Winterfenster', closesISO: `${y}-01-31`, nextOpenISO: null };
    const nextOpenISO = (m >= 2 && m <= 6) ? `${y}-07-01` : `${y + 1}-01-01`;
    return { open: false, key: null, label: 'geschlossen', closesISO: null, nextOpenISO };
}

function isTransferWindowOpen(iso) {
    return getTransferWindow(iso).open;
}

function ensureTransferState() {
    if (!Array.isArray(GameState.pendingTransfers)) GameState.pendingTransfers = [];
}

function getPendingTransfers() {
    ensureTransferState();
    return GameState.pendingTransfers;
}

function getPendingFor(playerId) {
    return getPendingTransfers().find(pt => pt.playerId === playerId) || null;
}

// Banner für Transfermarkt & Kaderansicht
function buildTransferWindowBannerHtml(compact = false) {
    const w = getTransferWindow();
    if (w.open) {
        return `<div class="open-window-banner" style="margin-bottom:8px;"><strong>🟢 TRANSFERFENSTER OFFEN (${w.label})</strong><br><span style="font-size:0.68rem;">Wechsel sofort möglich • schließt am ${formatGameDate(w.closesISO, true)}</span></div>`;
    }
    return `<div class="locked-banner" style="margin-bottom:8px;"><strong>🔴 TRANSFERFENSTER GESCHLOSSEN</strong><br><span style="font-size:0.68rem;">Öffnet am ${formatGameDate(w.nextOpenISO, true)}.${compact ? '' : ' Du kannst jetzt schon verhandeln – der Wechsel erfolgt dann zum Fensterstart. Vereinslose Spieler sind jederzeit verpflichtbar.'}</span></div>`;
}

function buildPendingTransfersHtml() {
    const list = getPendingTransfers().filter(pt => pt.dir !== 'aiLoan');
    if (list.length === 0) return '';
    return `
        <div class="bmh-box" style="padding:6px; background:#fff9db; border-color:#b58900;">
            <h3 style="font-size:0.78rem; color:#7c5800; margin-bottom:4px;">⏳ VEREINBARTE TRANSFERS (Wechsel zum Fensterstart)</h3>
            ${list.map(pt => `
                <div class="fixture-row" style="flex-wrap:wrap; font-size:0.68rem;">
                    <span style="flex:1; min-width:0;">${pt.dir === 'loanIn' ? '🔁 Leihe' : (pt.dir === 'in' ? '📥 Zugang' : '📤 Abgang')}: <strong>${pt.name}</strong> ${(pt.dir === 'in' || pt.dir === 'loanIn') ? `von ${getAnyClubName(pt.fromId)}` : `zu ${getAnyClubName(pt.toId)}`}</span>
                    <span style="white-space:nowrap;">${pt.fee > 0 ? formatMoneyShort(pt.fee) : 'ablösefrei'} • ab ${formatGameDate(pt.executeFrom)}</span>
                </div>`).join('')}
        </div>`;
}

// ==========================================
// ZUGANG: ABSCHLUSS (sofort oder als Vorvertrag)
// ==========================================
// Beraterhonorar (8 % der Ablöse, mind. 25k) – EINE Berechnung für Anzeige, Prüfung und Buchung
function getAgentFee(fee) {
    return fee > 0 ? Math.max(25000, Math.round((fee * 0.08) / 25000) * 25000) : 0;
}
// Gesamtkosten eines Transfers für deinen Verein: Ablöse + Beraterhonorar + Handgeld
function getSigningTotalCost(fee, bonus = 0) {
    return (fee || 0) + getAgentFee(fee || 0) + (bonus || 0);
}

function executeUserSigning(p, fee, salary, years, bonus) {
    const club = GameState.clubs[GameState.activeClubId];
    const fromClubId = p.clubId;
    const oldClubName = fromClubId === 'free' ? 'vereinslos' : (GameState.clubs[fromClubId]?.name || '');
    const agentFee = getAgentFee(fee);
    bookMoney('transfersOut', -(fee + bonus));
    if (agentFee > 0) bookMoney('agents', -agentFee);
    if (fromClubId && fromClubId !== 'free' && GameState.clubs[fromClubId]) {
        GameState.clubs[fromClubId].budget += fee;
    }
    movePlayerToClub(p, GameState.activeClubId);
    p.salary = salary;
    p.contractUntil = getCurrentSeasonEndYear() + years;
    p.seasonApps = 0;
    p.seasonMinutes = 0;
    p.seasonGoals = 0;
    p.seasonCleanSheets = 0;
    p.motivation = 88;
    p.talent = computeDefaultTalent(p);
    p.pendingMove = false;
    if (fee > 0) recordTransferNews(p, fromClubId, GameState.activeClubId, fee);
    addInbox('✍️', `Neuzugang: ${p.name}`, `${p.name} (${p.pos}, ${p.rating.toFixed(1)}) kommt von ${oldClubName}. Ablöse: ${fee === 0 ? 'ablösefrei' : formatMoneyShort(fee)}${agentFee ? ` (+ ${formatMoneyShort(agentFee)} Beraterhonorar)` : ''}, Gehalt: ${formatMoneyShort(salary)}/J. bis ${p.contractUntil}.`, 'transfer');
    setStatus(`Transfer perfekt: ${p.name} wechselt zu ${club.name}!`);
    return true;
}

// Rückgabe: 'done' (sofort) oder 'pending' (Vorvertrag bis Fensterstart)
function finalizeUserSigning(p, fee, salary, years, bonus) {
    const w = getTransferWindow();
    if (p.clubId === 'free' || w.open) {
        executeUserSigning(p, fee, salary, years, bonus);
        return 'done';
    }
    ensureTransferState();
    GameState.pendingTransfers.push({
        id: `pt_${Date.now().toString(36)}_${Math.floor(Math.random() * 1e5)}`,
        dir: 'in', playerId: p.id, name: p.name, fromId: p.clubId, toId: GameState.activeClubId,
        fee, salary, years, bonus, executeFrom: w.nextOpenISO, createdISO: getTransferDateISO()
    });
    p.pendingMove = true;
    addInbox('📝', `Vorvertrag: ${p.name}`, `Ihr habt euch mit ${p.name} (${getAnyClubName(p.clubId)}) geeinigt: Ablöse ${fee === 0 ? '–' : formatMoneyShort(fee)}, Gehalt ${formatMoneyShort(salary)}/J. Weil das Transferfenster geschlossen ist, wechselt er erst am ${formatGameDate(w.nextOpenISO, true)}. Halte bis dahin das Budget bereit!`, 'transfer');
    setStatus(`📝 Vorvertrag mit ${p.name} – Wechsel am ${formatGameDate(w.nextOpenISO)}.`);
    return 'pending';
}

// ==========================================
// ABGANG: VERKAUF (sofort oder zum Fensterstart)
// ==========================================
function finalizePlayerSale(p, buyerId, fee) {
    if (!canCompletePlayerSale(p, buyerId, fee)) return 'failed';
    const w = getTransferWindow();
    const buyerName = getAnyClubName(buyerId);
    if (w.open) {
        if (!completePlayerSale(p, buyerId, fee)) return 'failed';
        addInbox('✅', `Verkauft: ${p.name}`, `${p.name} wechselt für ${formatMoneyShort(fee)} zu ${buyerName}.`, 'transfer');
        return 'done';
    }
    ensureTransferState();
    GameState.pendingTransfers.push({
        id: `pt_${Date.now().toString(36)}_${Math.floor(Math.random() * 1e5)}`,
        dir: 'out', playerId: p.id, name: p.name, fromId: GameState.activeClubId, toId: buyerId,
        fee, executeFrom: w.nextOpenISO, createdISO: getTransferDateISO()
    });
    p.pendingMove = true;
    p.transferListed = false;
    GameState.transferOffers.forEach(o => { if (o.playerId === p.id && o.status === 'open') o.status = 'closed'; });
    addInbox('📝', `Verkauf vereinbart: ${p.name}`, `${p.name} wechselt für ${formatMoneyShort(fee)} zu ${buyerName}. Weil das Transferfenster geschlossen ist, erfolgt der Wechsel erst am ${formatGameDate(w.nextOpenISO, true)}. Bis dahin steht er dir noch zur Verfügung.`, 'transfer');
    return 'pending';
}

// ==========================================
// AUSSTEHENDE TRANSFERS AUSFÜHREN (bei Fensterstart)
// ==========================================
let pendingTransfersRunning = false;
function executePendingTransfers() {
    if (pendingTransfersRunning) return;
    pendingTransfersRunning = true;
    try { return executePendingTransfersInner(); }
    finally { pendingTransfersRunning = false; }
}
function executePendingTransfersInner() {
    ensureTransferState();
    if (GameState.pendingTransfers.length === 0) return;
    const iso = getTransferDateISO();
    if (!isTransferWindowOpen(iso)) return;
    const due = GameState.pendingTransfers.filter(pt => !pt.executeFrom || iso >= pt.executeFrom);
    if (due.length === 0) return;
    const uid = GameState.activeClubId;
    const processedIds = new Set();
    due.forEach(pt => {
        if (pt.id && processedIds.has(pt.id)) return;
        if (pt.id) processedIds.add(pt.id);
        const p = GameState.players.find(x => x.id === pt.playerId);
        if (p) p.pendingMove = false;
        if (!p) return;
        if (pt.dir === 'in') {
            const club = GameState.clubs[uid];
            if (p.clubId !== pt.fromId) {
                addInbox('❌', `Transfer geplatzt: ${p.name}`, `${p.name} steht bei ${getAnyClubName(pt.fromId)} nicht mehr unter Vertrag – der vereinbarte Wechsel ist hinfällig.`, 'transfer');
            } else if (club.budget < getSigningTotalCost(pt.fee, pt.bonus)) {
                addInbox('❌', `Transfer geplatzt: ${p.name}`, `Zum Fensterstart fehlte das Geld: Benötigt ${formatMoneyShort(getSigningTotalCost(pt.fee, pt.bonus))} (inkl. Beraterhonorar), Budget ${formatMoneyShort(club.budget)}. ${getAnyClubName(pt.fromId)} hat den Deal abgesagt.`, 'transfer');
} else if (getClubPlayers().length >= MAX_SQUAD_USER) {
                addInbox('❌', `Transfer geplatzt: ${p.name}`, `Dein Kader war zum Fensterstart voll (${MAX_SQUAD_USER} Spieler) – der Wechsel konnte nicht vollzogen werden.`, 'transfer');
            } else {
                executeUserSigning(p, pt.fee, pt.salary, pt.years, pt.bonus);
            }
          } else if (pt.dir === 'loanIn') {
              const club = GameState.clubs[uid];
              if (p.clubId !== pt.fromId) addInbox('❌', `Leihe geplatzt: ${p.name}`, `${p.name} steht bei ${getAnyClubName(pt.fromId)} nicht mehr unter Vertrag – die vereinbarte Leihe ist hinfällig.`, 'transfer');
                else if (club.budget < pt.fee + (pt.bonus || 0)) addInbox('❌', `Leihe geplatzt: ${p.name}`, `Zum Fensterstart fehlte das Geld für Leihgebühr und Leihprämie (${formatMoneyShort(pt.fee + (pt.bonus || 0))}).`, 'transfer');
              else if (getClubPlayers().length >= MAX_SQUAD_USER) addInbox('❌', `Leihe geplatzt: ${p.name}`, `Dein Kader war zum Fensterstart voll (${MAX_SQUAD_USER} Spieler).`, 'transfer');
                else executeLoanIn(p, { fee: pt.fee, share: pt.share, option: pt.option, optionPrice: pt.optionPrice, raise: pt.raise || 0, bonus: pt.bonus || 0, fromId: pt.fromId });
            } else if (pt.dir === 'aiLoan') {
                if (p.clubId === pt.fromId && GameState.clubs[pt.toId] && getClubPlayers(pt.toId).length < MAX_SQUAD_SIZE) {
                    executeRivalLoan(p, { clubId: pt.toId, fee: pt.fee, share: pt.share, salary: pt.salary }, pt.fromId);
                }
            } else if (pt.dir === 'ai') {
              executeAiSigning(pt, p);
          } else if (pt.dir === 'out') {
              if (p.clubId !== uid) return;
            const buyer = GameState.clubs[pt.toId];
            if (!completePlayerSale(p, pt.toId, pt.fee)) {
                p.pendingMove = false;
                addInbox('❌', `Verkauf geplatzt: ${p.name}`, `${buyer?.name || "Der Käufer"} konnte den Wechsel zum Fensterstart nicht abschließen. ${p.name} bleibt bei dir und kann wieder auf die Transferliste.`, 'transfer');
                return;
            }
            addInbox('✅', `Wechsel vollzogen: ${p.name}`, `${p.name} ist jetzt offiziell bei ${getAnyClubName(pt.toId)}. Ablöse: ${formatMoneyShort(pt.fee)}.`, 'transfer');
        }
    });
    GameState.pendingTransfers = GameState.pendingTransfers.filter(pt => !due.includes(pt));
    ensureValidSquadAssignment();
}

// ==========================================
// KI: TRANSFERLISTEN (laufend das ganze Jahr – nur diese Spieler landen auf dem Transfermarkt)
// Außerhalb des Fensters kannst du über sie verhandeln (Vorvertrag), der Wechsel erfolgt zum Fensterstart.
// ==========================================
function aiListingWeight(p, club, squad, core, seasonEnd) {
    let w = 0.02;
    if (!core.has(p.id)) w += 0.30;
    const age = p.age || 25;
    if (age >= 31) w += 0.20;
    if (age >= 33) w += 0.20;
    if ((p.contractUntil || seasonEnd + 1) <= seasonEnd) w += 0.30;       // Vertrag läuft aus
    else if (p.contractUntil === seasonEnd + 1) w += 0.06;
    if ((club.budget || 0) < 0) w += 0.12;                                // Geldnot
    if ((p.motivation || 78) < 55) w += 0.10;                             // unzufrieden
    if (club && aiIsSurplus(squad, p)) w += 0.45;      // v1.35: überzählig auf der Position
    return w;
}

function aiListingTarget(club, sq) {
    let t = 1 + Math.floor(Math.random() * 3);                            // 1–3
    if (sq.length >= 23) t += 1;
    if ((club.budget || 0) < 0) t += 1;
    return Math.min(5, t);
}

// big = true: große Welle (Fensterstart / Spielbeginn), sonst kleiner Nachschub pro Woche/Spiel
function updateAiTransferListings(big = false) {
    const uid = GameState.activeClubId;
    const tick = GameState.meta.tick || 0;
    const seasonEnd = getCurrentSeasonEndYear();
    const newlyListed = [];
    const byClub = new Map();
    GameState.players.forEach(p => {
        if (p.clubId === 'free' || p.clubId === uid || !GameState.clubs[p.clubId]) return;
        let arr = byClub.get(p.clubId);
        if (!arr) { arr = []; byClub.set(p.clubId, arr); }
        arr.push(p);
        // Abgelaufene Listungen entfernen (der Verein behält den Spieler)
        if (p.aiListed && tick >= (p.aiUntil || 0)) { p.aiListed = false; p.aiUntil = undefined; }
    });
    byClub.forEach((sq, cid) => {
        const club = GameState.clubs[cid];
        if (sq.length <= 16) return;
        const listed = sq.filter(p => p.aiListed).length;
        const target = aiListingTarget(club, sq);
        if (listed >= target) return;
        if (!big && Math.random() > 0.40) return;
        const sorted = [...sq].sort((a, b) => b.rating - a.rating);
        const core = new Set(sorted.slice(0, 13).map(p => p.id));
        const pool = sq.filter(p => !p.aiListed && !p.pendingMove && !p.loanFrom);
        let add = big ? target - listed : 1;
        while (add-- > 0 && pool.length > 0) {
            const p = pickWeighted(pool, x => aiListingWeight(x, club, sq, core, seasonEnd));
            pool.splice(pool.indexOf(p), 1);
            p.aiListed = true;
            p.aiUntil = tick + 6 + Math.floor(Math.random() * 6);
            newlyListed.push(p);
        }
    });
    // Hinweis im Postfach: ein interessanter Neuzugang auf der Liste (höchstens einer pro Runde)
    if (!big && newlyListed.length > 0 && Math.random() < 0.40) {
        const myAvg = getClubTop11Strength(uid);
        // v1.29: nur melden, wenn er eine Lücke schließt (Mannschaftsteil dünn besetzt oder er wäre dort Stammspieler)
        const mySq = getClubPlayers(uid);
        const fits = (p) => {
            const g = POS_GROUP_OF[p.pos] || 'MID';
            const inG = mySq.filter(x => (POS_GROUP_OF[x.pos] || 'MID') === g).sort((a, b) => b.rating - a.rating);
            const need = (GROUP_STARTERS[g] || 2);
            return inG.length < need + 1 || p.rating > ((inG[need - 1] || {}).rating || 0) + 0.1;
        };
        const hot = newlyListed.filter(p => p.rating >= myAvg - 0.3 && (p.age || 25) <= 33 && fits(p)).sort((a, b) => b.rating - a.rating)[0];
        if (hot) {
            addInbox('📋', `Transferliste: ${hot.name} zu haben`, `${getAnyClubName(hot.clubId)} bietet ${hot.name} (${hot.pos}, ${hot.rating.toFixed(1)}, ${hot.age} J.) zum Verkauf an – Ablöse ca. ${formatMoneyShort(calculateTransferFee(hot))}.${isTransferWindowOpen() ? '' : ' Das Fenster ist zu: Bei Einigung gibt es einen Vorvertrag, der Wechsel erfolgt zum Fensterstart.'} Du findest ihn unter 👥 KADER → TRANSFERMARKT.`, 'transfer');
        }
    }
    return newlyListed;
}

function ensureAiListingsSeeded() {
    if (GameState.meta.aiListSeeded === GameState.meta.season && GameState.players.some(p => p.aiListed)) return;
    GameState.meta.aiListSeeded = GameState.meta.season;
    updateAiTransferListings(true);
}

function isOnTransferMarket(p) {
    if (!p || p.pendingMove || p.loanFrom) return false;
    if (p.awayUntilSeason && p.awayUntilSeason > getCurrentSeasonEndYear()) return false;
    if (p.clubId === 'free') return true;
    return Boolean(p.aiListed);
}

// Wird bei jedem Fortschreiten der Spieluhr aufgerufen
function onTransferClockAdvance(oldISO, newISO) {
    const wOld = oldISO ? getTransferWindow(oldISO) : { open: false, key: null };
    const wNew = getTransferWindow(newISO);
    if (wNew.open && (!wOld.open || wOld.key !== wNew.key)) {
        updateAiTransferListings(true);
        const top = GameState.players.filter(p => p.aiListed && !p.pendingMove).sort((a, b) => b.rating - a.rating).slice(0, 5)
            .map(p => `${p.name} (${p.pos}, ${p.rating.toFixed(1)}) – ${getAnyClubName(p.clubId)}`);
        addInbox('🟢', `Transferfenster geöffnet (${wNew.label})`, `Bis zum ${formatGameDate(wNew.closesISO, true)} können Transfers vollzogen werden. ${GameState.players.filter(p => p.aiListed).length} Spieler anderer Vereine stehen zum Verkauf.${top.length ? '\nDie Stärksten:\n' + top.join('\n') : ''}\nVereinbarte Vorverträge werden jetzt ausgeführt.`, 'transfer');
    }
    if (!wNew.open && wOld.open) {
        addInbox('🔴', 'Transferfenster geschlossen', `Das ${wOld.label || 'Transferfenster'} ist zu. Wechsel sind erst wieder ab dem ${formatGameDate(wNew.nextOpenISO, true)} möglich. Verhandeln kannst du aber weiter: Spieler auf dem Transfermarkt oder über die Tabelle (Kader anderer Vereine) – bei Einigung gibt es einen Vorvertrag.`, 'transfer');
    }
    executePendingTransfers();
}

// ==========================================
// KADER ANDERER VEREINE (aus der Tabelle)
// ==========================================
function buildClubSquadHtml(clubId) {
    const club = GameState.clubs[clubId];
    if (!club) return '';
    const uid = GameState.activeClubId;
    const isOwn = clubId === uid;
    const lg = GameState.leagues[club.leagueId];
    const squad = [...getClubPlayers(clubId)].sort((a, b) => (POS_ORDER[a.pos] || 99) - (POS_ORDER[b.pos] || 99) || b.rating - a.rating);
    const seasonEnd = getCurrentSeasonEndYear();
    const rows = squad.map(p => {
        const pend = getPendingFor(p.id);
        const fee = calculateTransferFee(p);
        let action = '';
        if (!isOwn) {
            if (pend) action = `<span title="Wechsel vereinbart">⏳</span>`;
            else if (isTransferBlocked(p.id)) action = `<span title="Gesprächssperre">🔒</span>`;
              else if (p.loanFrom) action = `<span title="Verliehen bis ${p.loanUntil || ''}">🔁</span>`;
              else action = `<button type="button" class="mini-action-btn btn-club-bid" data-pid="${p.id}">KAUF</button><button type="button" class="mini-action-btn btn-open-loan" data-pid="${p.id}" style="margin-top:2px;">LEIHE</button>`;
        }
          const yrs = (p.contractUntil || seasonEnd) - seasonEnd;
        return `
            <tr class="club-player-row" data-pid="${p.id}" style="cursor:pointer;" title="Spielerkarte öffnen">
                <td><strong>${p.pos}</strong>${getSecondPositions(p).length ? `<br><span style="font-size:0.54rem; color:#444;">${getSecondPositions(p).join('/')}</span>` : ''}</td>
<td class="form-cell">${getFormArrow(p)}</td>
                  <td title="${escAttr(p.name)}">${natFlagHtml(p, 11)} <strong>${getAbbrevName(p.name)}</strong> ${skillIconsHtml(p)} ${p.aiListed ? '<span title="Steht auf der Transferliste">📋</span>' : ''}<br><span style="font-size:0.60rem; color:#444;">${p.age} J. • Vertrag '${String(p.contractUntil).slice(-2)}${yrs <= 0 ? ' ⚠️' : ''} • Ablöse ${fee === 0 ? 'frei' : formatMoneyShort(fee)}</span></td>
                <td><strong>${p.rating.toFixed(1)}</strong></td>
                <td style="font-size:0.66rem;">${formatMoneyShort(calculateMarketValue(p))}</td>
                <td>${action}</td>
            </tr>`;
    }).join('');
    const avg = squad.length ? (squad.slice().sort((a, b) => b.rating - a.rating).slice(0, 11).reduce((s, p) => s + p.rating, 0) / Math.min(11, squad.length)).toFixed(1) : '-';
    return `
        <div class="bmh-box" style="padding:8px;">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:6px;">
                <div style="min-width:0;">
                    <h3 style="font-size:0.88rem; color:var(--ic-green); overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">🏟️ ${club.name}</h3>
                    <span style="font-size:0.64rem; color:#444;">${lg ? lg.name : ''} • ${club.stadium && club.stadium.name ? club.stadium.name + ' • ' : ''}Top-11-Ø ${avg} • ${squad.length} Spieler</span>
                </div>
                <button id="btn-club-back" type="button" class="bmh-btn small-btn">◀ TABELLE</button>
            </div>
${isOwn ? '<p style="font-size:0.68rem; color:#555; margin-bottom:4px;">Das ist dein eigener Kader.</p>' : '<p style="font-size:0.64rem; color:#444; margin-bottom:6px;">👆 Tippe auf einen Spieler für die <strong>Spielerkarte</strong>. Mit <strong>KAUF</strong> wirbst du ihn ab: erst Vertrag mit dem Spieler, dann Ablöse mit dem Verein. Mit <strong>LEIHE</strong> holst du ihn bis Saisonende. Stammspieler sind teuer, und andere Vereine können mitbieten.</p>'}
            ${UI.viewedPlayerId && squad.some(p => p.id === UI.viewedPlayerId) ? buildOtherPlayerCardHtml(squad.find(p => p.id === UI.viewedPlayerId)) : ''}
            <table class="bmh-table">
<thead><tr><th style="width:9%;">POS</th><th style="width:8%;">FORM</th><th style="width:38%;">SPIELER</th><th style="width:11%;">STÄ</th><th style="width:17%;">WERT</th><th style="width:17%;">AKT.</th></tr></thead>
<tbody>${rows || '<tr><td colspan="6">Keine Spieler.</td></tr>'}</tbody>
            </table>
        </div>`;
}

function bindClubSquadView(viewport, rerender) {
    const back = document.getElementById('btn-club-back');
    if (back) back.addEventListener('click', () => { UI.viewedClubId = null; UI.viewedPlayerId = null; UI.leagueSubTab = 'table'; activeNegotiation = null; rerender(); });
    viewport.querySelectorAll('.club-player-row').forEach(row => {
        row.addEventListener('click', () => {
            UI.viewedPlayerId = UI.viewedPlayerId === row.dataset.pid ? null : row.dataset.pid;
            rerender();
            document.getElementById('main-viewport').scrollTop = 0;
        });
    });
    viewport.querySelectorAll('.btn-club-bid').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            startBidForPlayer(e.currentTarget.dataset.pid, rerender);
        });
    });
    bindOtherPlayerCard(viewport, rerender);
    bindLoanButtons(viewport, rerender);
}

// Verhandlung mit einem fremden Spieler starten (Tabelle → Kader, Spielerkarte, Transfermarkt)
function startBidForPlayer(pid, rerender) {
    const target = GameState.players.find(p => p.id === pid);
    if (!target) return;
if (getClubPlayers().length >= MAX_SQUAD_USER) {
        alert(`Dein Kader ist voll (${MAX_SQUAD_USER} Spieler). Verkaufe zuerst einen Spieler!`);
        return;
    }
    if (isTransferBlocked(pid)) {
        alert(`${target.name} bzw. sein Verein ist vorerst nicht gesprächsbereit.`);
        return;
    }
    if (getPendingFor(pid) || target.pendingMove) {
        alert(`${target.name} hat sich bereits für einen Wechsel entschieden.`);
        return;
    }
    if (checkTransferEmbargo(target)) return;          // v1.31: Transfersperre bei kritischer Finanzlage
    if (!confirmBoardBudgetForFee(calculateTransferFee(target), `Ablöse für ${target.name}`)) return;   // v1.35: Budgetvorgabe
    UI.viewedPlayerId = null;
    startTransferNegotiation(target);
    rerender();
    document.getElementById('main-viewport').scrollTop = 0;
}

// ==========================================
// SPIELERKARTE FÜR FREMDE SPIELER
// ==========================================
function buildOtherPlayerCardHtml(p) {
    if (!p) return '';
    const uid = GameState.activeClubId;
    const seasonEnd = getCurrentSeasonEndYear();
    const club = p.clubId === 'free' ? null : GameState.clubs[p.clubId];
    const isOwn = p.clubId === uid;
    const fee = calculateTransferFee(p);
    const yrsLeft = (p.contractUntil || seasonEnd) - seasonEnd;
    const stars = '★'.repeat(p.talent || 3) + '☆'.repeat(Math.max(0, 5 - (p.talent || 3)));
    const trait = PLAYER_TRAITS[getPlayerTrait(p)];
    const pend = getPendingFor(p.id);
    const blocked = isTransferBlocked(p.id);
    const f = p.form || 0;
    let actionHtml = '';
    if (isOwn) actionHtml = '<p style="font-size:0.68rem; color:#555;">Das ist ein Spieler deines Vereins – Details unter 👥 KADER.</p>';
    else if (pend || p.pendingMove) actionHtml = '<p style="font-size:0.70rem;">⏳ <strong>Wechsel vereinbart</strong> – der Spieler ist nicht mehr zu haben.</p>';
    else if (p.loanFrom) actionHtml = `<p style="font-size:0.70rem;">🔁 Aktuell verliehen bis ${p.loanUntil || ''} – nicht verfügbar.</p>`;
    else actionHtml = `<button id="btn-oc-bid" type="button" class="bmh-btn primary small-btn" ${blocked ? 'disabled' : ''} style="width:100%;">${blocked ? '🔒 GESPRÄCHSSPERRE' : (p.clubId === 'free' ? '✍️ VERHANDELN (ablösefrei)' : `💼 ANGEBOT ABGEBEN (Ablöse ca. ${formatMoneyShort(fee)})`)}</button>
        ${p.clubId !== 'free' ? `<button id="btn-oc-loan" type="button" class="bmh-btn small-btn" ${blocked ? 'disabled' : ''} style="width:100%; margin-top:4px;" data-pid="${p.id}">🔁 AUSLEIHEN (Gebühr ca. ${formatMoneyShort(loanBaseFee(p))})</button>` : ''}
          ${blocked ? '' : agendaQuickPickHtml('transfertalk', p.id)}`;
    return `
        <div class="player-card">
            <div class="pc-head">
                ${packagePlayerPortrait(p)}
                <div class="pc-pos">${p.pos}${getSecondPositions(p).length ? `<br><span style="font-size:0.56rem;">${getSecondPositions(p).join('/')}</span>` : ''}</div>
                <div style="flex:1; min-width:0;">
                    <div class="pc-name">${p.name} ${getFormArrow(p)} ${skillIconsHtml(p)}</div>
                    <div class="pc-sub">${natFlagHtml(p, 14)} <strong>${natName(getPlayerNat(p))}</strong> • ${p.age} Jahre • ${club ? club.name : 'vereinslos'} • Talent ${isOwn ? stars : scoutTalentStarsHtml(p)} ${scoutBadgeHtml(p)}</div>
                </div>
                <div class="pc-rating">${p.rating.toFixed(1)}</div>
                <button id="btn-oc-close" type="button" class="bmh-btn danger small-btn" style="padding:2px 7px; align-self:flex-start;">✕</button>
            </div>
            ${p.aiListed ? `<div class="pc-status"><span class="contract-pill medium">📋 Steht zum Verkauf</span></div>` : ''}
            ${isOwn || getScoutLevel(p) >= 2 ? `<div class="pc-trait"><strong>${trait.icon || '🙂'} Charakter: ${trait.label}</strong><br><span>${trait.desc}</span></div>` : ''}
            ${buildScoutCardBlockHtml(p)}
            ${buildPositionsHtml(p, false)}
            ${buildSkillsHtml(p, false)}
            <div class="pc-grid">
                <div class="pc-cell"><span>SPIELE SAISON</span><strong>${p.seasonApps || 0}</strong><em>${p.seasonMinutes || 0} Min.</em></div>
                <div class="pc-cell"><span>TORE SAISON</span><strong>${p.seasonGoals || 0}</strong><em>+ ${p.cupGoals || 0} im Pokal</em></div>
                <div class="pc-cell"><span>AKTUELLE FORM</span><strong>${f >= 0 ? '+' : ''}${f.toFixed(2)} ${getFormArrow(p)}</strong><em>Basis ${getBaseRating(p).toFixed(1)}</em></div>
                <div class="pc-cell"><span>Ø NOTE</span><strong>${p.gradeCount ? gradeAvgLabel(p.gradeSum / p.gradeCount) : '–'}</strong><em>${p.gradeCount ? p.gradeCount + ' bewertete Spiele' : 'nur für eigene Spieler'}</em></div>
                <div class="pc-cell"><span>ZU-NULL-SPIELE</span><strong>${p.seasonCleanSheets || 0}</strong><em>${['TW', 'IV', 'LV', 'RV', 'DM'].includes(p.pos) ? 'Defensive' : '–'}</em></div>
                <div class="pc-cell"><span>MARKTWERT</span><strong>${formatMoneyShort(calculateMarketValue(p))}</strong><em>${fee === 0 ? 'ablösefrei' : 'Ablöse ca. ' + formatMoneyShort(fee)}</em></div>
                <div class="pc-cell"><span>GEHALT / JAHR</span><strong>${formatMoneyShort(p.salary || 0)}</strong><em>marktüblich ${formatMoneyShort(calculateExpectedSalary(p))}</em></div>
                <div class="pc-cell"><span>VERTRAG BIS</span><strong>${p.contractUntil || '–'}</strong><em>${yrsLeft <= 0 ? '⚠️ läuft aus' : 'noch ' + (yrsLeft + 1) + ' Saison' + (yrsLeft + 1 === 1 ? '' : 's')}</em></div>
                <div class="pc-cell"><span>POTENZIAL (${SCOUT_LEVEL_LABEL[getScoutLevel(p)].toUpperCase()})</span><strong>${(() => { const pe = getPotentialEstimate(p); return pe.lo.toFixed(1) + '–' + pe.hi.toFixed(1); })()}</strong><em>${getAgePhaseLabel(p)}</em></div>
            </div>
            <div class="pc-actions">${actionHtml}</div>
        </div>`;
}

function bindOtherPlayerCard(viewport, rerender) {
    viewport.querySelectorAll('.btn-scout-shortlist').forEach(btn=>btn.addEventListener('click',()=>{
        if(!toggleScoutShortlist(btn.dataset.pid)){alert('Merkliste voll oder Spieler nicht verfügbar.');return;}
        saveGame();rerender();
    }));
    const close = document.getElementById('btn-oc-close');
    if (close) close.addEventListener('click', () => { UI.viewedPlayerId = null; rerender(); });
    const bid = document.getElementById('btn-oc-bid');
    if (bid) bid.addEventListener('click', () => startBidForPlayer(UI.viewedPlayerId, rerender));
    const ln = document.getElementById('btn-oc-loan');
    if (ln) ln.addEventListener('click', () => startLoanFor(ln.dataset.pid, rerender));
    document.querySelectorAll('.btn-scout-player').forEach(b => b.addEventListener('click', () => { if (startScoutPlayer(b.dataset.pid)) { renderHeader(); rerender(); } }));
    bindAgendaQuickPick(rerender);
}

// ==========================================
// KONKURRENZ & BIETERKAMPF
// Mehrere Vereine können in eine Verhandlung einsteigen. Entscheiden tun am Ende der Spieler
// (Gehalt, Prestige, Einsatzchancen) und sein Verein (Ablöse) – nicht allein das höchste Gebot.
// ==========================================
function roundFee(v) {
    return v >= 1000000 ? Math.round(v / 100000) * 100000 : Math.round(v / 25000) * 25000;
}

// v1.49: persistente Wechselprioritäten aus vorhandenen Eigenschaften.
function getTransferPriority(p) {
    const trait=getPlayerTrait(p), age=Number(p.age)||25;
    if(trait==='diva')return {key:'salary',label:'Gehalt',salary:0.70,prestige:0.18,playtime:0.12};
    if(trait==='loyal')return {key:'loyal',label:'Vereinsbindung',salary:0.38,prestige:0.25,playtime:0.37};
    if(age<=22||trait==='pro')return {key:'playtime',label:'Einsatzzeiten',salary:0.35,prestige:0.20,playtime:0.45};
    if(trait==='leader'||trait==='clutch')return {key:'ambition',label:'Sportliche Perspektive',salary:0.38,prestige:0.42,playtime:0.20};
    return {key:'balanced',label:'Ausgewogen',salary:0.55,prestige:0.25,playtime:0.20};
}
// Sportliche Beweggründe für ein konkretes Ziel; begrenzter Einfluss auf Gehaltsforderung.
function getTransferOutlook(p,clubId=GameState.activeClubId) {
    const club=GameState.clubs[clubId],from=GameState.clubs[p.clubId];
    if(!club)return {playtime:0,progress:0,loyalty:0,adjustment:0};
    const group=POS_GROUP_OF[p.pos]||'MID',need=GROUP_STARTERS[group]||2;
    const better=getClubPlayers(clubId).filter(x=>x.id!==p.id&&(POS_GROUP_OF[x.pos]||'MID')===group&&x.rating>=p.rating).length;
    const playtime=better<need?1:better>need?-1:0;
    const tier=GameState.leagues[club.leagueId]?.tier||1;
    const oldTier=from?(GameState.leagues[from.leagueId]?.tier||1):tier;
    const progress=from?Math.max(-1,Math.min(1,(getClubTop11Strength(clubId)-getClubTop11Strength(from.id))*0.6+(oldTier-tier)*0.45+(getClubReputation(clubId)-getClubReputation(p.clubId))*0.006)):0;
    const loyalty=getPlayerTrait(p)==='loyal'&&from&&from.id!==clubId&&!p.aiListed?0.07:0;
    const priority=getTransferPriority(p);
    const adjustment=Math.max(-0.09,Math.min(0.13,loyalty-playtime*priority.playtime*0.16-progress*priority.prestige*0.16));
    return {playtime,progress,loyalty,adjustment};
}
function aiRivalFeeCap(club,asking) {
    const cap=Math.min(Math.max(0,Number(club?.budget)||0)*0.90,Math.max(0,Number(asking)||0)*1.7,
        club ? getAiTransferLiquidity(club).available : 0);
    return Math.floor(cap/25000)*25000;
}
function isEligibleTransferRival(target,bid,asking) {
    const club=GameState.clubs[bid.clubId];
    if(!club||club.id===GameState.activeClubId||club.id===target.clubId)return false;
    const squad=getClubPlayers(club.id);
    if(squad.length>=MAX_SQUAD_SIZE||!aiPositionAllows(squad,target,getClubTop11Strength(club.id)))return false;
    if(!Number.isFinite(bid.fee)||bid.fee<0||!Number.isFinite(bid.salary)||bid.salary<0)return false;
    if(target.clubId==='free')return bid.fee===0&&(club.budget||0)>=bid.salary*1.2;
    return bid.fee>0&&bid.fee<=aiRivalFeeCap(club,asking);
}
function getEligibleTransferRivals(target,rivals,asking) {
    return (rivals||[]).filter(r=>isEligibleTransferRival(target,r,asking));
}
function rollTransferRivals(target, asking) {
    const uid = GameState.activeClubId;
    const isFree = target.clubId === 'free';
    let p = 0.10 + Math.max(0, target.rating - 6.5) * 0.12;
    if ((target.age || 25) <= 24) p += 0.10;
    if (target.aiListed) p += 0.06;
    if (isFree) p += 0.08;
    p = Math.max(0.08, Math.min(0.75, p));
    if (Math.random() > p) return [];
    const marketSal = calculateExpectedSalary(target);
    const cands = Object.values(GameState.clubs).filter(c => {
        if (c.id === uid || c.id === target.clubId) return false;
        const sq=getClubPlayers(c.id);
        if (sq.length >= MAX_SQUAD_SIZE) return false;
        const avg = getClubTop11Strength(c.id);
        if(!aiPositionAllows(sq,target,avg))return false;
        if (avg > target.rating + 0.7 || avg < target.rating - 1.4) return false;
        return isFree ? (c.budget||0)>=marketSal*1.2 : aiRivalFeeCap(c,asking)>=roundFee(asking*0.92);
    });
    if (cands.length === 0) return [];
    let n = Math.random() < 0.30 ? 2 : 1;
    if (target.rating >= 8.5 && Math.random() < 0.30) n = 3;
    const rivals = [];
    for (let i = 0; i < n && cands.length > 0; i++) {
        const c = pickWeighted(cands, x => Math.max(0.2, 1 - Math.abs(getClubTop11Strength(x.id) - target.rating) * 0.5));
        cands.splice(cands.indexOf(c), 1);
        rivals.push({
            clubId: c.id, name: c.name, leagueId: c.leagueId,
            fee: isFree ? 0 : Math.min(aiRivalFeeCap(c,asking),roundFee(asking * (0.92 + Math.random() * 0.28))),
            salary: Math.round((marketSal * (0.95 + Math.random() * 0.25)) / 10000) * 10000,
            years: 3, bonus: 0
        });
    }
    return getEligibleTransferRivals(target,rivals,asking);
}

// Die Konkurrenz legt nach, sobald du nachlegst (bleibt aber im Rahmen ihrer Möglichkeiten)
function escalateRivals(rivals, asking, chance = 0.55) {
    (rivals || []).forEach(r => {
        if (Math.random() > chance) return;
        const club = GameState.clubs[r.clubId];
        const up = 1.02 + Math.random() * 0.05;
        if (r.fee > 0) {
            const cap=aiRivalFeeCap(club,asking);
            // Sinkendes Budget kann ein bestehendes Gebot ungültig machen.
            // Nicht stillschweigend die vereinbarte Ablöse kürzen.
            if(r.fee<=cap)r.fee=Math.min(cap,Math.max(r.fee,roundFee(r.fee*up)));
        }
        r.salary = Math.round((r.salary * (1 + (up - 1) * 0.8)) / 10000) * 10000;
    });
}

function buildRivalsInfoHtml(rivals) {
    if (!rivals || rivals.length === 0) return '';
    return `<p style="font-size:0.66rem; color:var(--ic-yellow); margin-top:3px;">⚔️ <strong>Konkurrenz:</strong> ${rivals.map(r => `${r.name} (Ablöse ${r.fee > 0 ? formatMoneyShort(r.fee) : '–'}, Gehalt ${formatMoneyShort(r.salary)}/J.)`).join(' • ')}<br><span style="color:var(--ic-mint);">Am Ende entscheiden der Spieler und sein Verein – das höchste Gebot allein reicht nicht.</span></p>`;
}

function computeBidTotal(bid, target, ctx) {
    const club = GameState.clubs[bid.clubId];
    const isFree = target.clubId === 'free';
    const avg = getClubTop11Strength(bid.clubId);
    const sellerClub = ctx.sellerId ? GameState.clubs[ctx.sellerId] : null;
    const feeScore = isFree ? 1 : (bid.fee / Math.max(1, ctx.asking));
    const sameLeague = !isFree && club && sellerClub && club.leagueId === sellerClub.leagueId;
    const sellerScore = feeScore - (sameLeague ? 0.05 : 0);
    const salaryScore = (bid.salary + (bid.bonus || 0) / Math.max(1, bid.years || 3)) / Math.max(1, ctx.marketSalary);
    const prestige = 1 + Math.max(-0.30, Math.min(0.30, (avg - target.rating) * 0.20)) + (getClubReputation(bid.clubId)-50)*0.002;
    const tier = (GameState.leagues[club && club.leagueId] && GameState.leagues[club.leagueId].tier) || 1;
    const tierBonus = tier === 1 ? 0.03 : (tier === 2 ? -0.02 : -0.05);
    const grp = POS_GROUP_OF[target.pos] || 'MID';
    const better = getClubPlayers(bid.clubId).filter(p => POS_GROUP_OF[p.pos] === grp && p.rating >= target.rating).length;
    const need = GROUP_STARTERS[grp] || 2;
    const playtime = better < need ? 0.13 : (better > need ? -0.16 : -0.03);
    let extra = 0;
    if (bid.isUser) { ensureBoardPress(); extra = (GameState.press.mood - 60) * 0.0006; }
    const priority=getTransferPriority(target);
    const playerScore=priority.salary*salaryScore+priority.prestige*(prestige+tierBonus)+priority.playtime*(1+playtime)+extra;
    const total = isFree ? playerScore : (0.40 * sellerScore + 0.60 * playerScore);
    const pw=isFree?1:0.60;
    return {total,parts:{seller:sellerScore,salary:salaryScore,prestige:prestige+tierBonus,playtime},
        weights:{seller:isFree?0:0.40,salary:pw*priority.salary,prestige:pw*priority.prestige,playtime:pw*priority.playtime}};
}

function explainBid(win, lose) {
    const d = [
        { k: 'seller', v: (win.parts.seller - lose.parts.seller) * (win.weights?.seller??0.40), t: 'die höhere Ablöse für den Verein' },
        { k: 'salary', v: (win.parts.salary - lose.parts.salary) * (win.weights?.salary??0.33), t: 'das bessere Gehalt' },
        { k: 'prestige', v: (win.parts.prestige - lose.parts.prestige) * (win.weights?.prestige??0.27), t: 'mehr sportliches Prestige (stärkerer Kader / höhere Liga)' },
        { k: 'playtime', v: (win.parts.playtime - lose.parts.playtime) * (win.weights?.playtime??0.27), t: 'bessere Aussichten auf Einsatzzeiten' }
    ].filter(x => x.v > 0.008).sort((a, b) => b.v - a.v).slice(0, 2);
    return d.map(x => x.t);
}

function startTransferBid(target, deal) {
    activeNegotiation = {
        kind: 'transferBid', voice: 'player', key: 'bid:' + target.id, targetId: target.id, name: target.name,
        reservation: 1, maxReservation: null, round: 0, maxRounds: 3, log: [], status: 'open', lastMood: null, sel: {},
        extra: {
            asking: deal.asking, sellerId: target.clubId === 'free' ? null : target.clubId,
            marketSalary: calculateExpectedSalary(target),
            fee: deal.fee, salary: deal.salary, years: deal.years, bonus: deal.bonus,
            rivals: deal.rivals, raises: 0, result: null
        }
    };
}

function getBidStanding(x, target) {
    const ctx = { asking: x.asking, sellerId: x.sellerId, marketSalary: x.marketSalary };
    const user = computeBidTotal({ clubId: GameState.activeClubId, fee: x.fee, salary: x.salary, years: x.years, bonus: x.bonus, isUser: true }, target, ctx);
    const rivals = getEligibleTransferRivals(target,x.rivals,x.asking).map(r => ({ r, c: computeBidTotal({ ...r, isUser: false }, target, ctx) }));
    const best = rivals.slice().sort((a, b) => b.c.total - a.c.total)[0];
    return { user, rivals, best, margin: user.total - (best ? best.c.total : 0), ctx };
}

function buildTransferBidHtml() {
    const n = activeNegotiation;
    const x = n.extra;
    const target = GameState.players.find(p => p.id === n.targetId);
    const club = GameState.clubs[GameState.activeClubId];
    if (!target || !club) return '';
    const st = getBidStanding(x, target);
    const money = (b) => `Ablöse ${b.fee > 0 ? formatMoneyShort(b.fee) + ` (${Math.round(b.fee / Math.max(1, x.asking) * 100)}%)` : '–'} • Gehalt ${formatMoneyShort(b.salary)}/J. (${Math.round(b.salary / Math.max(1, x.marketSalary) * 100)}%)`;
    let lead;
    if (!st.best) lead = '✅ Kein gültiges Konkurrenzangebot mehr.';
    else if (st.margin >= 0.05) lead = '✅ Du bist klarer Favorit.';
    else if (st.margin >= 0.015) lead = '🙂 Du liegst leicht vorn.';
    else if (st.margin > -0.015) lead = '⚖️ Kopf-an-Kopf – die Entscheidung ist offen.';
    else if (st.margin > -0.05) lead = `😟 ${st.best.r.name} liegt leicht vorn.`;
    else lead = `🚨 Spieler und Verein tendieren klar zu ${st.best.r.name}.`;
    const res = x.result;
    let footer;
    if (res) {
        footer = res.won
            ? `<div class="nego-result success">🏆 ${res.state === 'done' ? `${target.name} wechselt zu ${club.name}!` : `Vorvertrag unterschrieben – ${target.name} wechselt am ${formatGameDate(getTransferWindow().nextOpenISO, true)}.`}${res.reasons.length ? `<br><span style="font-weight:normal; font-size:0.68rem;">Den Ausschlag gaben ${res.reasons.join(' und ')}.</span>` : ''}</div>`
            : `<div class="nego-result fail">💔 Überboten! ${target.name} und ${res.winnerFrom} haben sich für ${res.winner.name} entschieden.${res.reasons.length ? `<br><span style="font-weight:normal; font-size:0.68rem;">Den Ausschlag gaben ${res.reasons.join(' und ')}.</span>` : ''}</div>`;
        footer += '<button id="btn-bid-close" type="button" class="bmh-btn gold-btn" style="width:100%; margin-top:6px;">SCHLIESSEN</button>';
    } else {
        const canRaise = x.raises < 2;
        const raiseFee = x.asking > 0 ? roundFee(x.asking * 0.10) : 0;
        const raiseSal = Math.round((x.marketSalary * 0.10) / 10000) * 10000;
        footer = `
            <p style="font-size:0.66rem; margin:6px 0;">${lead}</p>
            <div style="display:flex; flex-direction:column; gap:5px;">
                <button id="btn-bid-raise" type="button" class="bmh-btn primary" ${canRaise ? '' : 'disabled'}>📈 NACHBESSERN (${raiseFee > 0 ? '+' + formatMoneyShort(raiseFee) + ' Ablöse, ' : ''}+${formatMoneyShort(raiseSal)} Gehalt) – noch ${2 - x.raises}×</button>
                <button id="btn-bid-wait" type="button" class="bmh-btn gold-btn">⚖️ ENTSCHEIDUNG ABWARTEN</button>
                <button id="btn-bid-withdraw" type="button" class="bmh-btn danger">✕ ZURÜCKZIEHEN</button>
            </div>`;
    }
    return `
        <div class="negotiation-box">
            <h3>⚔️ BIETERKAMPF: ${target.name}</h3>
            <p style="font-size:0.70rem; margin:4px 0;">Spieler und Verein sind mit dir grundsätzlich einig – aber andere Vereine bieten mit:</p>
            <div class="nego-log-entry" style="border-left-color:var(--ibd-gold);"><div class="nego-log-head"><span>🟢 DEIN ANGEBOT (${club.name})</span></div><div style="font-size:0.70rem;">${money({ fee: x.fee, salary: x.salary })}${x.bonus > 0 ? ` • Handgeld ${formatMoneyShort(x.bonus)}` : ''} • ${x.years} Jahre</div></div>
            ${x.rivals.map(r => `<div class="nego-log-entry" style="border-left-color:#c92a2a;"><div class="nego-log-head"><span>🔴 ${r.name} (${GameState.leagues[r.leagueId] ? GameState.leagues[r.leagueId].name : ''})</span></div><div style="font-size:0.70rem;">${money(r)}</div></div>`).join('')}
            <p style="font-size:0.62rem; color:var(--ic-mint); margin-top:4px;">Der Verein will vor allem die Ablöse, der Spieler Gehalt, Prestige und Einsatzzeiten. Ein bisschen Zufall bleibt immer.</p>
            ${footer}
        </div>`;
}

function bindTransferBid(rerender) {
    const n = activeNegotiation;
    if (!n || n.kind !== 'transferBid') return;
    const x = n.extra;
    const target = GameState.players.find(p => p.id === n.targetId);
    const club = GameState.clubs[GameState.activeClubId];
    const closeBtn = document.getElementById('btn-bid-close');
    if (closeBtn) closeBtn.addEventListener('click', () => { activeNegotiation = null; rerender(); });
    const wd = document.getElementById('btn-bid-withdraw');
    if (wd) wd.addEventListener('click', () => {
        blockNego('club:' + n.targetId, 3);
        activeNegotiation = null;
        setStatus(`Du hast dich aus dem Bieterkampf um ${n.name} zurückgezogen.`);
        rerender();
    });
    const raise = document.getElementById('btn-bid-raise');
    if (raise) raise.addEventListener('click', () => {
        const raiseFee = x.asking > 0 ? roundFee(x.asking * 0.10) : 0;
        const raiseSal = Math.round((x.marketSalary * 0.10) / 10000) * 10000;
        if (club.budget < getSigningTotalCost(x.fee + raiseFee, x.bonus)) {
            alert(`Nicht genügend Budget zum Nachbessern! Benötigt: ${formatMoneyShort(getSigningTotalCost(x.fee + raiseFee, x.bonus))} (inkl. Beraterhonorar).`);
            return;
        }
        x.fee += raiseFee;
        x.salary += raiseSal;
        if (x.asking <= 0) x.bonus += raiseSal;
        x.raises++;
        escalateRivals(x.rivals, x.asking, 0.50);
        rerender();
    });
    const wait = document.getElementById('btn-bid-wait');
    if (wait) wait.addEventListener('click', () => {
        if (!target || !club) return;
        if (club.budget < getSigningTotalCost(x.fee, x.bonus)) {
            alert(`Dein Budget reicht nicht mehr (${formatMoneyShort(getSigningTotalCost(x.fee, x.bonus))} nötig, inkl. Beraterhonorar).`);
            return;
        }
        resolveTransferBid(target);
        saveGame();
        renderHeader();
        rerender();
    });
}

function resolveTransferBid(target) {
    const n = activeNegotiation;
    const x = n.extra;
    const ctx = { asking: x.asking, sellerId: x.sellerId, marketSalary: x.marketSalary };
    const user = { clubId: GameState.activeClubId, fee: x.fee, salary: x.salary, years: x.years, bonus: x.bonus, isUser: true };
    const eligible=getEligibleTransferRivals(target,x.rivals,x.asking);
    const all = [user, ...eligible.map(r => ({ ...r, isUser: false }))].map(b => {
        const c = computeBidTotal(b, target, ctx);
        return { b, c, total: c.total + (Math.random() * 0.07 - 0.035) };
    }).sort((a, b) => b.total - a.total);
    const win = all[0];
    const userEntry = all.find(a => a.b.isUser);
    const fromName = target.clubId === 'free' ? 'der Spieler' : getAnyClubName(target.clubId);
    if (win.b.isUser) {
        const best = all.find(a => !a.b.isUser);
        const state = finalizeUserSigning(target, x.fee, x.salary, x.years, x.bonus);
        const reasons = best ? explainBid(win.c, best.c) : [];
        x.result = { won: true, state, reasons };
        addInbox('🏆', `Bieterkampf gewonnen: ${target.name}`, `${eligible.length?'Du hast dich gegen '+eligible.map(r=>r.name).join(' und ')+' durchgesetzt.':'Es liegt kein gültiges Konkurrenzangebot mehr vor.'}${reasons.length ? ' Den Ausschlag gaben ' + reasons.join(' und ') + '.' : ''}`, 'transfer');
    } else {
        const reasons = explainBid(win.c, userEntry.c);
        const rivalState = applyRivalSigning(target, win.b);
        x.result = { won: false, winner: win.b, winnerFrom: fromName, reasons, rivalState };
        blockNego('club:' + target.id, 3);
        addInbox('💔', `Überboten: ${target.name}`, `${target.name} ${rivalState === 'done' ? 'wechselt' : (rivalState === 'failed' ? 'hatte sich für' : 'wechselt zum Fensterstart')} ${rivalState === 'failed' ? `${win.b.name} entschieden – der Verein konnte die Ablöse aber nicht aufbringen, er bleibt vorerst bei ${fromName}` : `zu ${win.b.name}`}. Dein Angebot: Ablöse ${x.fee > 0 ? formatMoneyShort(x.fee) : '–'}, Gehalt ${formatMoneyShort(x.salary)}/J.${reasons.length ? ' Den Ausschlag gaben ' + reasons.join(' und ') + '.' : ''}`, 'transfer');
    }
}

// Konkurrent bekommt den Zuschlag
function applyRivalSigning(target, rival) {
    const fromId = target.clubId;
    const w = getTransferWindow();
    if (fromId === 'free' || w.open) {
        return executeAiDeal(target, rival, fromId) ? 'done' : 'failed';
    }
    ensureTransferState();
    GameState.pendingTransfers.push({
        id: `pt_${Date.now().toString(36)}_${Math.floor(Math.random() * 1e5)}`,
        dir: 'ai', playerId: target.id, name: target.name, fromId, toId: rival.clubId,
        fee: rival.fee, salary: rival.salary, years: rival.years || 3, executeFrom: w.nextOpenISO, createdISO: getTransferDateISO()
    });
    target.pendingMove = true;
    target.aiListed = false;
    return 'pending';
}

// Rückgabe: true = Wechsel vollzogen, false = abgesagt (Käufer kann die vereinbarte Ablöse nicht zahlen)
function executeAiDeal(p, rival, fromId) {
    const buyer = GameState.clubs[rival.clubId];
    if (!buyer || !p || p.clubId!==fromId || fromId===rival.clubId || rival.clubId===GameState.activeClubId) return false;
    if(getClubPlayers(rival.clubId).length>=MAX_SQUAD_SIZE || p.loanFrom) return false;
    const fee = Number(rival.fee??0);
    if(!Number.isSafeInteger(fee)||fee<0||!Number.isFinite(rival.salary)||rival.salary<0) return false;
    if(fromId==='free' && fee!==0) return false;
    if(fromId!=='free'&&(!GameState.clubs[fromId]||fromId===GameState.activeClubId))return false;
    if(fromId!=='free' && p.pos==='TW' && getClubPlayers(fromId).filter(x=>x.pos==='TW').length<=1)return false;
    const seasonEnd = getCurrentSeasonEndYear();
    const paysFee = fromId !== 'free' && Boolean(GameState.clubs[fromId]);
    if (paysFee && fee > 0 && getAiTransferLiquidity(buyer).available < fee) return false;   // keine stille Ablöse-Kürzung mehr
    if (paysFee) {
        buyer.budget = (buyer.budget || 0) - fee;
        GameState.clubs[fromId].budget = (GameState.clubs[fromId].budget || 0) + fee;
    }
    movePlayerToClub(p, rival.clubId);
    p.contractUntil = seasonEnd + (rival.years || 3);
    p.salary = rival.salary;
    p.lastMoveSeason = GameState.meta.season + 'bid';
    recordTransferNews(p, fromId, rival.clubId, fee);
    return true;
}

function executeAiSigning(pt, p) {
    if (p.clubId !== pt.fromId) return;
    const buyer = GameState.clubs[pt.toId];
    if (!buyer || getClubPlayers(pt.toId).length >= MAX_SQUAD_SIZE) return;
    const ok = executeAiDeal(p, { clubId: pt.toId, fee: pt.fee, salary: pt.salary, years: pt.years }, pt.fromId);
    const myLeague = GameState.clubs[GameState.activeClubId] && GameState.clubs[GameState.activeClubId].leagueId;
    const relevant = buyer.leagueId === myLeague || (GameState.clubs[pt.fromId] && GameState.clubs[pt.fromId].leagueId === myLeague);
    if (!ok) {
        if (relevant) addInbox('📰', `Wechsel geplatzt: ${p.name}`, `${buyer.name} konnte die vereinbarte Ablöse für ${p.name} (${formatMoneyShort(pt.fee)}) zum Fensterstart nicht aufbringen – ${p.name} bleibt bei ${getAnyClubName(pt.fromId)}.`, 'transfer');
        return;
    }
    if (relevant) {
        addInbox('📰', `Wechsel vollzogen: ${p.name}`, `${p.name} (${p.pos}, ${p.rating.toFixed(1)}) ist jetzt offiziell bei ${buyer.name} (Ablöse ${pt.fee > 0 ? formatMoneyShort(pt.fee) : 'ablösefrei'}).`, 'transfer');
    }
}

// ==========================================
// TRANSFERLISTE: ANGEBOTE ANDERER VEREINE
// ==========================================
const SALE_DEMAND_STEPS = [
    { value: 1.00, label: "Angebot annehmen (100%)" },
    { value: 1.05, label: "+5% fordern" },
    { value: 1.10, label: "+10% fordern" },
    { value: 1.15, label: "+15% fordern" },
    { value: 1.20, label: "+20% fordern" },
    { value: 1.30, label: "+30% fordern" },
    { value: 1.40, label: "+40% fordern" }
];

function getQuickSalePrice(player) {
    // Notverkauf: deutlich unter Marktwert
    return Math.max(50000, Math.round((calculateMarketValue(player) * 0.55) / 50000) * 50000);
}

function getOpenOffersForPlayer(pid) {
    return (GameState.transferOffers || []).filter(o => o.playerId === pid && o.status === 'open');
}

// Wird nach jedem Spiel / jeder Pausenwoche aufgerufen
function processTransferListOffers() {
    if (!Array.isArray(GameState.transferOffers)) GameState.transferOffers = [];
    const tick = GameState.meta.tick || 0;
    // Abgelaufene Angebote entfernen
    GameState.transferOffers.forEach(o => {
        if (o.status === 'open' && tick > o.expiresTick) {
            o.status = 'expired';
            const p = GameState.players.find(x => x.id === o.playerId);
            addInbox('⌛', `Angebot zurückgezogen: ${p ? p.name : 'Spieler'}`, `${getAnyClubName(o.clubId)} hat sein Angebot (${formatMoneyShort(o.fee)}) zurückgezogen, weil wir nicht reagiert haben.`, 'transfer');
        }
    });
    GameState.transferOffers = GameState.transferOffers.filter(o => o.status === 'open' || (tick - (o.createdTick || 0)) < 6);

    maybeUnsolicitedOffer();
    const listed = getClubPlayers().filter(p => p.transferListed && !p.loanFrom);
    listed.forEach(p => {
        if (getOpenOffersForPlayer(p.id).length >= 2) return;
        const value = calculateMarketValue(p);
        const ask = p.askingMult || 1;
        const chance = Math.max(0.08, Math.min(0.6, 0.55 - (ask - 1) * 0.9));
        if (Math.random() > chance) return;
        const buyers = Object.values(GameState.clubs).filter(c => {
            if (c.id === GameState.activeClubId) return false;
            if (getClubPlayers(c.id).length >= MAX_SQUAD_SIZE) return false;
            const avg = getClubAverageRating(c.id);
            return p.rating >= avg - 0.6 && p.rating <= avg + 1.4 && getAiTransferLiquidity(c).available >= Math.max(50000, value * 0.6);
        });
        if (buyers.length === 0) return;
        const buyer = buyers[Math.floor(Math.random() * buyers.length)];
        const cap = Math.floor(getAiTransferLiquidity(buyer).available / 50000) * 50000;       // v1.22: nie mehr bieten, als der Käufer hat
        const fee = Math.min(cap, Math.round((value * (0.70 + Math.random() * 0.30) * Math.min(1.15, ask)) / 50000) * 50000);
        const maxFee = Math.min(cap, Math.round((fee * (1.0 + Math.random() * 0.30)) / 50000) * 50000);
        const offer = {
            id: `off_${Date.now().toString(36)}_${Math.floor(Math.random() * 1e5)}`,
            playerId: p.id,
            clubId: buyer.id,
            fee: Math.max(50000, fee),
            maxFee: Math.max(fee, maxFee),
            createdTick: tick,
            expiresTick: tick + 3,
            status: 'open'
        };
        GameState.transferOffers.push(offer);
        addInbox('💰', `Angebot für ${p.name}: ${formatMoneyShort(offer.fee)}`, `${buyer.name} (${GameState.leagues[buyer.leagueId]?.name || ''}) bietet ${formatMoneyShort(offer.fee)} Ablöse für ${p.name} (${p.pos}, ${p.rating.toFixed(1)}, Marktwert ${formatMoneyShort(value)}).\nDas Angebot gilt für 3 Spiele/Wochen.`, 'transfer', null, { type: 'transferOffer', offerId: offer.id });
    });
}

// Verkauf an einen anderen Verein abschließen
function canCompletePlayerSale(player, buyerId, fee) {
    const buyer = GameState.clubs[buyerId];
    if (!buyer || buyerId === GameState.activeClubId || player?.clubId !== GameState.activeClubId ||
        player.loanFrom || !Number.isSafeInteger(fee) || fee <= 0) return false;
    const squad = getClubPlayers(buyerId);
    return squad.length < MAX_SQUAD_SIZE && getAiTransferLiquidity(buyer, squad).available >= fee;
}

function completePlayerSale(player, buyerId, fee) {
    if (!canCompletePlayerSale(player, buyerId, fee) || !bookMoney('transfersIn', fee)) return false;
    GameState.clubs[buyerId].budget -= fee;
    GameState.tactics.lineup = GameState.tactics.lineup.map(id => (id === player.id ? null : id));
    GameState.tactics.bench = GameState.tactics.bench.map(id => (id === player.id ? null : id));
    const seasonEnd = getCurrentSeasonEndYear();
    const fromId = player.clubId;
    movePlayerToClub(player, buyerId);
    player.contractUntil = Math.max(player.contractUntil || seasonEnd, seasonEnd + 2);
    player.salary = calculateExpectedSalary(player);
    if (fee > 0) recordTransferNews(player, fromId, buyerId, fee);
    GameState.transferOffers.forEach(o => {
        if (o.playerId === player.id && o.status === 'open') o.status = 'closed';
    });
    return true;
}

// ==========================================
// KI-TRANSFERMARKT (Sommer- & Winterfenster)
// ==========================================
const POS_GROUP_OF = { TW: 'TW', IV: 'DEF', LV: 'DEF', RV: 'DEF', DM: 'MID', ZM: 'MID', OM: 'MID', LM: 'MID', RM: 'MID', LA: 'FWD', RA: 'FWD', ST: 'FWD' };
const GROUP_STARTERS = { TW: 1, DEF: 4, MID: 4, FWD: 2 };

function recordTransferNews(p, fromId, toId, fee) {
    if (!Array.isArray(GameState.transferNews)) GameState.transferNews = [];
    const entry = {
        name: p.name, pos: p.pos, rating: p.rating, age: p.age,
        from: fromId === 'free' ? 'vereinslos' : getAnyClubName(fromId),
        fromId, to: getAnyClubName(toId), toId, fee,
        date: GameState.meta.currentDate || getCurrentGameDate(),
        season: GameState.meta.season
    };
    GameState.transferNews.unshift(entry);
    if (GameState.transferNews.length > 80) GameState.transferNews.length = 80;
    updateStatisticsTransfer(entry);
    recordInternationalTransfer(entry,p.id);
    checkNewspaperTransfer(entry);
    chronicleTransfer(entry);                                      // v1.34: Rekordeinkauf/-verkauf
}

// Eine Runde KI-Transfers. intensity = Anteil der KI-Vereine, die einen Transfer versuchen
// v1.49: The shortlist is based on the entire eligible market, not its storage order.
function aiTransferCandidateScore(p, context) {
    const age = Number(p.age)||25;
    const potential = Number.isFinite(p.pot) ? p.pot : p.rating+Math.max(0,22-age)*0.24;
    const quality = p.rating + (context.youthMode ? Math.max(0,potential-p.rating)*0.5 : 0);
    const affordability = context.maxFee>0 ? Math.min(1,Math.max(0,context.fee/context.maxFee)) : 0;
    return quality + (context.network || 0) - affordability*0.24 + (context.sameCountry?0.12:0) + (p.aiListed?0.08:0)
        + (context.youthMode?Math.max(0,22-age)*0.035:0);
}
function rankAiTransferCandidates(entries,limit=5) {
    return entries.slice().sort((a,b)=>b.score-a.score || String(a.p.id).localeCompare(String(b.p.id))).slice(0,limit);
}
function runAiTransferRound(windowKey, intensity = 0.08) {
    if (!isTransferWindowOpen()) return [];
    const uid = GameState.activeClubId;
    const seasonEnd = getCurrentSeasonEndYear();
    const aiClubs = Object.values(GameState.clubs).filter(c => c.id !== uid);
    if (aiClubs.length === 0) return [];

    // Lokaler Index Verein -> Spieler (wird bei Wechseln mitgepflegt)
    const byClub = new Map();
    GameState.players.forEach(p => {
        if (!byClub.has(p.clubId)) byClub.set(p.clubId, []);
        byClub.get(p.clubId).push(p);
    });
    const squadOf = (cid) => byClub.get(cid) || [];
    const averages = new Map();
    const avgOf = cid => {
        if (!averages.has(cid)) {
            const top = [...squadOf(cid)].sort((a, b) => b.rating - a.rating).slice(0, 11);
            averages.set(cid, top.length ? top.reduce((sum, p) => sum + p.rating, 0) / top.length : 6.0);
        }
        return averages.get(cid);
    };
    const movePlayer = (p, toId) => {
        const fromId = p.clubId;
        const from = squadOf(fromId);
        const i = from.indexOf(p);
        if (i >= 0) from.splice(i, 1);
        movePlayerToClub(p, toId);
        if (!byClub.has(toId)) byClub.set(toId, []);
        byClub.get(toId).push(p);
        averages.delete(fromId);
        averages.delete(toId);
    };

    // Positionen ändern sich während einer Transferrunde nicht. Listen behalten die
    // ursprüngliche Reihenfolge und spielen weiterhin dieselben Zulassungsregeln durch.
    const moveMarker = GameState.meta.season + windowKey;
    const marketByGroup = new Map();
    for (const p of GameState.players) {
        if (p.clubId === uid || p.pendingMove || p.loanFrom ||
            (p.clubId !== 'free' && !GameState.clubs[p.clubId]) || p.lastMoveSeason === moveMarker) continue;
        const group = POS_GROUP_OF[p.pos];
        if (!marketByGroup.has(group)) marketByGroup.set(group, []);
        marketByGroup.get(group).push(p);
    }
    const done = [];
    const attempts = Math.max(1, Math.round(aiClubs.length * intensity * 1.5));

    // v1.31: Tabellenlage je Liga (einmal je Runde) – erfolgreiche Vereine investieren mehr, Krisenklubs sparen
    const rankCache = new Map();
    const rankShare = (c) => {
        if (!rankCache.has(c.leagueId)) {
            let order = [];
            try {
                order = (GameState.meta.phase === 'season' && (GameState.meta.matchday || 1) > 6)
                    ? computeLeagueStandings(c.leagueId).map(r => r.clubId)
                    : ((GameState.prevStandings && GameState.prevStandings[c.leagueId]) || []);
            } catch (e) { order = []; }
            rankCache.set(c.leagueId, new Map(order.map((id, i) => [id, order.length > 1 ? i / (order.length - 1) : 0.5])));
        }
        const v = rankCache.get(c.leagueId).get(c.id);
        return typeof v === 'number' ? v : 0.5;          // 0 = Spitze, 1 = Tabellenende
    };

    // v1.31: Notverkäufe – Vereine mit hohen Schulden müssen einen wertvollen Spieler abgeben
    aiClubs.forEach(seller => {
        const tier = GameState.leagues[seller.leagueId]?.tier || 1;
        const limit = tier === 1 ? -8000000 : (tier === 2 ? -2000000 : -600000);
        if ((seller.budget || 0) >= limit || Math.random() > 0.35) return;
        const sq = squadOf(seller.id);
        if (sq.length <= 18) return;
        const p = [...sq].filter(x => !x.pendingMove && !x.loanFrom && x.lastMoveSeason !== GameState.meta.season + windowKey && (x.pos !== 'TW' || sq.filter(q => q.pos === 'TW').length > 1))
            .sort((x, y) => calculateMarketValue(y) - calculateMarketValue(x))[0];
        if (!p) return;
        const fee = Math.round(calculateTransferFee(p) * (0.8 + Math.random() * 0.15) / 50000) * 50000;
        const buyers = aiClubs.filter(c => c.id !== seller.id && (c.budget || 0) >= fee * 1.3 && avgOf(c.id) >= p.rating - 0.6 && squadOf(c.id).length < MAX_SQUAD_SIZE && aiPositionAllows(squadOf(c.id),p,avgOf(c.id)) && getAiTransferLiquidity(c,squadOf(c.id)).available>=fee && getInternationalTransferProfile(c,seller,p,false));
        if (!buyers.length || fee <= 0) return;
        const buyer = buyers[Math.floor(Math.random() * buyers.length)];
        const liquidity=getAiTransferLiquidity(buyer,squadOf(buyer.id));
        buyer.budget = (buyer.budget || 0) - fee;
        seller.budget = (seller.budget || 0) + fee;
        movePlayer(p, buyer.id);
        p.lastMoveSeason = GameState.meta.season + windowKey;
        p.contractUntil = seasonEnd + 2 + Math.floor(Math.random() * 3);
        p.salary = calculateExpectedSalary(p);
        recordTransferNews(p, seller.id, buyer.id, fee);
        done.push({ p, fromId: seller.id, toId: buyer.id, fee, distress: true, liquidityCap:liquidity.available, reserve:liquidity.reserve, cashAfter:buyer.budget });
    });

    for (let a = 0; a < attempts; a++) {
        const buyer = aiClubs[Math.floor(Math.random() * aiClubs.length)];
        const bSquad = squadOf(buyer.id);
        if (bSquad.length >= MAX_SQUAD_SIZE) continue;
        const teamAvg = avgOf(buyer.id);
        const budget = buyer.budget || 0;
        const thin = bSquad.length < 18;                  // v1.31: zu kleiner Kader → dringend auffüllen
        if (budget < 0 && !thin) continue;                // v1.31: verschuldete Vereine kaufen nicht (nur ablösefreie Notlösungen)
        const youthMode = !thin && Math.random() < (budget < 5000000 ? 0.35 : 0.22);   // v1.31: Talente statt Fertiger

        // Schwächsten Mannschaftsteil bestimmen
        let need = null;
        let needGap = -99;
        Object.keys(GROUP_STARTERS).forEach(g => {
            const inG = bSquad.filter(p => POS_GROUP_OF[p.pos] === g).sort((x, y) => y.rating - x.rating).slice(0, GROUP_STARTERS[g]);
            const gAvg = inG.length ? inG.reduce((s, p) => s + p.rating, 0) / inG.length : teamAvg - 1.5;
            const missing = GROUP_STARTERS[g] - inG.length;
            const aging = inG.filter(p => (p.age || 25) >= 32).length;        // v1.31: alternde Stammspieler ersetzen
            const depth = bSquad.filter(p => POS_GROUP_OF[p.pos] === g).length - GROUP_STARTERS[g];
            const gap = (teamAvg - gAvg) + missing * 0.8 + aging * 0.3 + (depth <= 0 ? 0.4 : 0) + Math.random() * 0.25;
            if (gap > needGap) { needGap = gap; need = { g, gAvg }; }
        });
        if (!need) continue;
        const rs = rankShare(buyer);
        const minR = youthMode ? need.gAvg - 0.8 : (thin ? teamAvg - 1.2 : Math.max(need.gAvg + 0.15, teamAvg - 0.4));
        const maxR = teamAvg + 0.9;
        const liquidity=getAiTransferLiquidity(buyer,bSquad);
        const maxFee = Math.min(liquidity.available,Math.max(0, budget) * (rs <= 0.25 ? 0.75 : (rs >= 0.75 ? 0.45 : 0.6)) * (youthMode ? 0.5 : 1));

        const cands = [];
        for (const p of marketByGroup.get(need.g) || []) {
            if (p.lastMoveSeason === moveMarker || p.pendingMove || p.loanFrom) continue;
            if (p.rating < minR || p.rating > maxR) continue;
            if (p.clubId === buyer.id || (p.age || 25) > 31) continue;
            if (youthMode && (p.age || 25) > 21) continue;
            if (budget < 0 && p.clubId !== 'free') continue;
            if (!aiPositionAllows(bSquad, p, teamAvg)) continue;   // v1.35: Obergrenzen je Position (kein Horten)
            let fee=0,sameCountry=false,network=0;
            if (p.clubId !== 'free') {
                if (squadOf(p.clubId).length <= 17 || (p.pos === 'TW' && squadOf(p.clubId).filter(q => q.pos === 'TW').length <= 1)) continue;
                fee = calculateTransferFee(p);
                if (!Number.isFinite(fee) || fee<0 || fee > maxFee) continue;
                const route=getInternationalTransferProfile(buyer,GameState.clubs[p.clubId],p,youthMode);
                if(!route) continue;
                sameCountry=route.domestic;
                network=route.weight;
            }
            const score=aiTransferCandidateScore(p,{youthMode,maxFee,fee,sameCountry,network});
            if(Number.isFinite(score))cands.push({p,score});
        }
        if (cands.length === 0) continue;
        const shortlist=rankAiTransferCandidates(cands);
        const target = shortlist[Math.floor(Math.random()*shortlist.length)].p;
        const fromId = target.clubId;
        let fee = 0;
        if (fromId !== 'free') {
            const seller = GameState.clubs[fromId];
            const sSquad = [...squadOf(fromId)].sort((x, y) => y.rating - x.rating);
            const rank = sSquad.indexOf(target) + 1;
            const acceptChance = target.aiListed ? 0.95 : (rank <= 3 ? 0.4 : (rank <= 6 ? 0.6 : 0.85));
            if (Math.random() > acceptChance) continue;
            fee = Math.round(calculateTransferFee(target) * (0.95 + Math.random() * 0.3) / 50000) * 50000;
            if (!Number.isFinite(fee) || fee < 0 || fee > maxFee || fee > budget) continue;
            buyer.budget = budget - fee;
            seller.budget = (seller.budget || 0) + fee;
        }
        movePlayer(target, buyer.id);
        target.lastMoveSeason = GameState.meta.season + windowKey;
        target.contractUntil = seasonEnd + 1 + Math.floor(Math.random() * 3);
        target.salary = calculateExpectedSalary(target);
        recordTransferNews(target, fromId, buyer.id, fee);
        done.push({ p: target, fromId, toId: buyer.id, fee, liquidityCap:liquidity.available,reserve:liquidity.reserve,cashAfter:buyer.budget });

        // Kader zu groß -> schwächsten älteren Spieler abgeben
        const after = squadOf(buyer.id);
        if (after.length > MAX_SQUAD_SIZE) {
            // v1.31: abgegeben wird zuerst der schwache, ältere Spieler (Talente bleiben)
            const out = [...after].filter(p => p !== target && !((p.age || 25) <= 21 && p.rating >= teamAvg - 1.0))
                .sort((x, y) => (x.rating - (x.age || 25) * 0.02) - (y.rating - (y.age || 25) * 0.02))[0];
            if (out) {
                movePlayer(out, 'free');
                out.contractUntil = seasonEnd;
            }
        }
    }

    // Transfer-Ticker fürs Postfach: eigene Liga & große Transfers
    const userLeague = GameState.clubs[uid]?.leagueId;
    const userCountry = getLeagueCountry(userLeague);
    const relevant = done.filter(t => {
        const toLeague = GameState.clubs[t.toId]?.leagueId;
        const fromLeague = GameState.clubs[t.fromId]?.leagueId;
        return toLeague === userLeague || fromLeague === userLeague || t.fee >= 15000000 || getLeagueCountry(toLeague) === userCountry && t.fee >= 3000000;
    }).sort((x, y) => y.fee - x.fee);
    if (relevant.length > 0) {
        const lines = relevant.slice(0, 8).map(t => `${t.p.name} (${t.p.pos}, ${t.p.rating.toFixed(1)}): ${t.fromId === 'free' ? 'vereinslos' : getAnyClubName(t.fromId)} → ${getAnyClubName(t.toId)} • ${t.fee > 0 ? formatMoneyShort(t.fee) : 'ablösefrei'}`);
        const total = done.reduce((s, t) => s + t.fee, 0);
        addInbox('📰', `Transfer-Ticker (${windowKey === 'winter' ? 'Winterfenster' : 'Sommerfenster'})`, `${done.length} Wechsel diese Woche (Ablösen gesamt ${formatMoneyShort(total)}). Die wichtigsten:\n${lines.join('\n')}${relevant.length > 8 ? `\n… und ${relevant.length - 8} weitere (👥 KADER → TRANSFERMARKT → Letzte Transfers).` : ''}`, 'transfer');
    }
    return done;
}

// Anfragen anderer Vereine für eigene Spieler (auch ohne Transferliste) – nur im Transferfenster
function maybeUnsolicitedOffer() {
    if (!isTransferWindowOpen() || Math.random() > 0.3) return;
    const uid = GameState.activeClubId;
    const squad = getClubPlayers(uid).filter(p => !p.transferListed && !p.loanFrom && getOpenOffersForPlayer(p.id).length === 0);
    if (squad.length < MIN_SQUAD_SIZE + 2) return;
    const teamAvg = getClubAverageRating(uid);
    const good = squad.filter(p => p.rating >= teamAvg - 0.3 && (p.age || 25) <= 31);
    if (good.length === 0) return;
    const p = good[Math.floor(Math.random() * good.length)];
    const value = calculateMarketValue(p);
    const buyers = Object.values(GameState.clubs).filter(c => c.id !== uid && getClubAverageRating(c.id) >= p.rating - 0.4 && getAiTransferLiquidity(c).available >= Math.max(50000, value * 1.2) && getClubPlayers(c.id).length < MAX_SQUAD_SIZE);
    if (buyers.length === 0) return;
    const buyer = buyers[Math.floor(Math.random() * buyers.length)];
    const cap = Math.floor(getAiTransferLiquidity(buyer).available / 50000) * 50000;
    const fee = Math.min(cap, Math.round(value * (1.0 + Math.random() * 0.35) / 50000) * 50000);
    const tick = GameState.meta.tick || 0;
    const offer = {
        id: `off_${Date.now().toString(36)}_${Math.floor(Math.random() * 1e5)}`,
        playerId: p.id, clubId: buyer.id, fee,
        maxFee: Math.min(cap, Math.round(fee * (1.05 + Math.random() * 0.25) / 50000) * 50000),
        createdTick: tick, expiresTick: tick + 2, status: 'open', unsolicited: true
    };
    GameState.transferOffers.push(offer);
    addInbox('📨', `Anfrage für ${p.name}: ${formatMoneyShort(fee)}`, `${buyer.name} (${GameState.leagues[buyer.leagueId]?.name || ''}) möchte ${p.name} (${p.pos}, ${p.rating.toFixed(1)}, Marktwert ${formatMoneyShort(value)}) verpflichten und bietet ${formatMoneyShort(fee)} Ablöse – obwohl er nicht auf der Transferliste steht.\nDu kannst verhandeln oder ablehnen. Das Angebot gilt für 2 Wochen/Spiele.`, 'transfer', null, { type: 'transferOffer', offerId: offer.id });
}

// ==========================================
// MODUL: TRANSFERLISTE, ANGEBOTE & VERKAUFSVERHANDLUNG
// ==========================================
const SALE_SCORE = (demand) => 1 / demand;

function startSaleNegotiation(offerId) {
    const off = (GameState.transferOffers || []).find(o => o.id === offerId && o.status === 'open');
    if (!off) {
        alert("Dieses Angebot ist nicht mehr aktiv.");
        return false;
    }
    const p = GameState.players.find(x => x.id === off.playerId);
    if (!p || p.clubId !== GameState.activeClubId) return false;
    // Gegenseite akzeptiert maximal off.maxFee -> Anforderung = fee / maxFee (<= 1: Basisangebot ist immer annehmbar)
    negoStart({
        kind: 'sale', voice: 'club', key: 'sale:' + off.id, targetId: off.id, name: getAnyClubName(off.clubId),
        reservation: off.fee / off.maxFee, maxReservation: 1.0, extra: { offerId: off.id },
        // v1.22: Mehr als sein Budget kann der Käufer auch beim Nachgeben nicht zahlen
        minReservation: off.fee / Math.max(off.fee, Math.min(off.maxFee * 1.1, (GameState.clubs[off.clubId] || {}).budget || off.maxFee))
    });
    return true;
}

function buildSaleNegotiationHtml() {
    const n = activeNegotiation;
    if (!n || n.kind !== 'sale') return '';
    const off = (GameState.transferOffers || []).find(o => o.id === n.extra.offerId);
    const p = off ? GameState.players.find(x => x.id === off.playerId) : null;
    if (!off || !p) return '';
    return buildNegotiationPanelHtml({
        title: `💰 VERKAUF: ${p.name} → ${getAnyClubName(off.clubId)}`,
        infoHtml: `<p>${p.pos} • ${p.age} J. • Stärke ${p.rating.toFixed(1)} • Marktwert <strong>${formatMoneyShort(calculateMarketValue(p))}</strong></p>
                   <p>Angebot von ${getAnyClubName(off.clubId)}: <strong style="color:var(--ic-lime);">${formatMoneyShort(off.fee)}</strong> • Notverkauf wäre nur ${formatMoneyShort(getQuickSalePrice(p))}</p>
                   <p style="font-size:0.64rem; color:var(--ic-mint);">Das aktuelle Angebot (100%) nimmt der Verein immer an. Höhere Forderungen können ihn verärgern.</p>`,
        optionsHtml: negoSelectHtml('nego-sale-demand', 'DEINE FORDERUNG', SALE_DEMAND_STEPS.map(s => ({ value: s.value, label: `${formatMoneyShort(Math.round(off.fee * s.value / 50000) * 50000)} (${s.label})` })), n.sel.demand ?? 1.0),
        submitLabel: 'FORDERUNG STELLEN',
        successText: n.extra.resultTxt || `${p.name} ist verkauft!`,
        abortText: `${getAnyClubName(off.clubId)} hat das Angebot zurückgezogen.`
    });
}

function bindSaleNegotiation(rerender) {
    bindNegotiationPanel({
        onClose: rerender,
        onSubmit: () => {
            const n = activeNegotiation;
            const off = (GameState.transferOffers || []).find(o => o.id === n.extra.offerId);
            const p = off ? GameState.players.find(x => x.id === off.playerId) : null;
            if (!off || !p || off.status !== 'open') { activeNegotiation = null; rerender(); return; }
            const demand = parseFloat(document.getElementById('nego-sale-demand').value) || 1.0;
            n.sel = { demand };
            const fee = Math.round(off.fee * demand / 50000) * 50000;
            const res = negoSubmit(SALE_SCORE(demand), `${formatMoneyShort(fee)}`, (r, mood) => {
                if (mood === 'angry') return '';
                const step = findMaxAcceptableStep(SALE_DEMAND_STEPS, v => SALE_SCORE(v), r);
                return step ? `Der Sportdirektor deutet an: Bis ${formatMoneyShort(Math.round(off.fee * step.value / 50000) * 50000)} würden wir mitgehen.` : '';
            });
            const buyerClub = GameState.clubs[off.clubId];
            if (res.status === 'accepted' && !canCompletePlayerSale(p, off.clubId, fee)) {
                // Käufer kann die Summe nicht (mehr) aufbringen
                res.status = 'aborted';
                res.log[res.log.length - 1].hint = `${buyerClub?.name || "Der Käufer"} kann den Wechsel zu diesen Konditionen nicht abschließen.`;
            }
            if (res.status === 'accepted') {
                const buyerName = getAnyClubName(off.clubId);
                const state = finalizePlayerSale(p, off.clubId, fee);
                if (state === 'failed') {
                    off.status = 'withdrawn';
                    activeNegotiation = null;
                    setStatus('Der Transfer konnte nicht gebucht werden.');
                    rerender();
                    return;
                }
                off.status = 'accepted';
                res.extra.resultTxt = state === 'done' ? `${p.name} ist verkauft!` : `${p.name} wechselt zum Fensterstart (${formatGameDate(getTransferWindow().nextOpenISO)}).`;
                setStatus(state === 'done' ? `💰 ${p.name} für ${formatMoneyShort(fee)} an ${buyerName} verkauft!` : `📝 Verkauf von ${p.name} vereinbart – Wechsel zum Fensterstart.`);
            } else if (res.status === 'aborted') {
                off.status = 'withdrawn';
            }
            saveGame();
            renderHeader();
            rerender();
        }
    });
}

function rejectTransferOffer(offerId) {
    const off = (GameState.transferOffers || []).find(o => o.id === offerId);
    if (!off) return;
    off.status = 'rejected';
    const p = GameState.players.find(x => x.id === off.playerId);
    setStatus(`Angebot von ${getAnyClubName(off.clubId)} für ${p ? p.name : 'Spieler'} abgelehnt.`);
    saveGame();
}

function bindTransferOfferButtons(viewport, rerender) {
    viewport.querySelectorAll('.btn-offer-negotiate').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (startSaleNegotiation(e.currentTarget.dataset.oid)) {
                rerender();
                document.getElementById('main-viewport').scrollTop = 0;
            }
        });
    });
    viewport.querySelectorAll('.btn-offer-reject').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            rejectTransferOffer(e.currentTarget.dataset.oid);
            rerender();
        });
    });
}

function setTransferListed(p, listed, askingMult = 1) {
    p.transferListed = listed;
    p.askingMult = askingMult;
    if (listed) {
        adjustPlayerMotivation(p, -4);
        addInbox('📋', `${p.name} auf der Transferliste`, `${p.name} steht ab sofort zum Verkauf (Preisvorstellung ${formatMoneyShort(Math.round(calculateMarketValue(p) * askingMult / 50000) * 50000)}). Angebote anderer Vereine landen hier im Postfach. Der Spieler ist darüber nicht begeistert (-4% Motivation).`, 'transfer');
    } else {
        GameState.transferOffers.forEach(o => { if (o.playerId === p.id && o.status === 'open') o.status = 'rejected'; });
    }
}

function quickSellPlayer(p) {
    const price = getQuickSalePrice(p);
    const w = getTransferWindow();
    const avgOk = Object.values(GameState.clubs).filter(c => c.id !== GameState.activeClubId && getClubPlayers(c.id).length < MAX_SQUAD_SIZE && getAiTransferLiquidity(c).available >= price);
    const fitting = avgOk.filter(c => Math.abs(getClubAverageRating(c.id) - p.rating) < 1.0);
    const pool = fitting.length ? fitting : avgOk;
    if (pool.length > 0) {
        const buyer = pool[Math.floor(Math.random() * pool.length)];
        const state = finalizePlayerSale(p, buyer.id, price);
        return state === 'failed' ? null : { name: buyer.name, state };
    }
    if (!w.open) return null;
    bookMoney('transfersIn', price);
    GameState.tactics.lineup = GameState.tactics.lineup.map(id => (id === p.id ? null : id));
    GameState.tactics.bench = GameState.tactics.bench.map(id => (id === p.id ? null : id));
    movePlayerToClub(p, 'free');
    // v1.29: Er ist ins Ausland gewechselt – kein ablösefreies Zurückholen
    p.awayUntilSeason = getCurrentSeasonEndYear() + 1;
    p.contractUntil = getCurrentSeasonEndYear() + 1;
    blockNego('player:' + p.id, 60);
    return { name: 'einen ausländischen Verein', state: 'done' };
}

// ==========================================
// TRANSFER SCHRITT 1: ABLÖSE-VERHANDLUNG MIT DEM ABGEBENDEN VEREIN
// ==========================================
// Angebotsstufen relativ zur Ablöseforderung (= Marktwert-basierte Ablöse)
const FEE_STEPS = [0.60, 0.70, 0.80, 0.90, 1.00, 1.10, 1.20, 1.35, 1.50, 1.75, 2.00].map(v => ({
    value: v,
    label: v === 1 ? 'Forderung' : `${v > 1 ? '+' : '-'}${Math.round(Math.abs(v - 1) * 100)}%`
}));

function feeForStep(askingFee, step) {
    const v = askingFee * step;
    return v >= 1000000 ? Math.round(v / 100000) * 100000 : Math.round(v / 25000) * 25000;
}

function isTransferBlocked(pid) {
    return isNegoBlocked('player:' + pid) || isNegoBlocked('club:' + pid);
}

// Wie viel (als Vielfaches der Ablöseforderung) will der Verein mindestens?
function computeSellerReservation(target) {
    // Steht auf der Transferliste: Der Verein will seinen Preis – kaum Spielraum
    if (target.aiListed) return negoRandomReservation(0.97, 1.04);
    const seller = GameState.clubs[target.clubId];
    let r = negoRandomReservation(0.92, 1.12) + getDifficulty().nego;
    const sq = [...getClubPlayers(target.clubId)].sort((a, b) => b.rating - a.rating);
    const rank = sq.findIndex(p => p.id === target.id) + 1;
    if (rank > 0 && rank <= 3) r += 0.25;          // Leistungsträger
    else if (rank > 0 && rank <= 6) r += 0.12;
    if (sq.length <= 18) r += 0.15;                 // dünner Kader
    const fee = calculateTransferFee(target);
    if (seller && (seller.budget || 0) < 0) r -= 0.15;              // Verein braucht Geld
    else if (seller && (seller.budget || 0) > fee * 4) r += 0.05;   // reicher Verein muss nicht verkaufen
    const seasonEnd = getCurrentSeasonEndYear();
    if (target.contractUntil === seasonEnd + 1) r -= 0.05;         // Vertrag läuft bald aus
    const userLeague = GameState.clubs[GameState.activeClubId]?.leagueId;
    if (seller && seller.leagueId === userLeague) r += 0.05;       // ungern an direkte Konkurrenz
    r += 0.10;                                                     // steht nicht zum Verkauf -> Aufschlag
    return Math.max(0.6, r);
}

// ==========================================
// SPIELER-ZUSAGE: Reihenfolge wie im echten Fußball – zuerst der Spieler (Gehalt), dann der Verein (Ablöse).
// Lehnt der Verein ab, bleibt die Zusage des Spielers ca. 2 Spieltage/Wochen bestehen.
// ==========================================
const PLAYER_COMMIT_TICKS = 2;

function getPlayerCommit(pid, kind) {
    const all = GameState.playerCommits;
    const c = all && all[pid];
    if (!c) return null;
    if ((GameState.meta.tick || 0) >= c.untilTick) { delete all[pid]; return null; }
    if (kind && c.kind !== kind) return null;
    // Spieler inzwischen bei einem anderen Verein? Dann ist die Zusage hinfällig
    const pl = GameState.players.find(x => x.id === pid);
    if (!pl || (c.sellerId && pl.clubId !== c.sellerId)) { delete all[pid]; return null; }
    return c;
}
function setPlayerCommit(pid, kind, terms) {
    if (!GameState.playerCommits || typeof GameState.playerCommits !== 'object') GameState.playerCommits = {};
    const pl = GameState.players.find(x => x.id === pid);
    GameState.playerCommits[pid] = { kind, ...terms, sellerId: pl ? pl.clubId : null, untilTick: (GameState.meta.tick || 0) + PLAYER_COMMIT_TICKS };
}
function clearPlayerCommit(pid) {
    if (GameState.playerCommits) delete GameState.playerCommits[pid];
}
function playerCommitLeftText(c) {
    const left = Math.max(1, (c.untilTick || 0) - (GameState.meta.tick || 0));
    return left === 1 ? 'noch 1 Spieltag/Woche' : `noch ${left} Spieltage/Wochen`;
}

function startTransferNegotiation(target) {
    const asking = calculateTransferFee(target);
    const commit = asking > 0 ? getPlayerCommit(target.id, 'transfer') : null;
    // Liegt schon eine Spielerzusage vor, bleibt die Konkurrenz von damals bestehen
    const rivals = commit ? getEligibleTransferRivals(target,commit.rivals,asking) : rollTransferRivals(target, asking);
    if (!commit && rivals.length > 0) {
        addInbox('⚔️', `Konkurrenz um ${target.name}`, `Bei den Gesprächen um ${target.name} haben auch ${rivals.map(r => r.name).join(' und ')} Interesse angemeldet. Am Ende entscheiden der Spieler und sein Verein.`, 'transfer');
    }
    if (asking <= 0) {
        // Vereinslos / Vertrag ausgelaufen: direkt mit dem Spieler verhandeln
        negoStart({ kind: 'transfer', voice: 'player', key: 'player:' + target.id, targetId: target.id, name: target.name, reservation: computePlayerReservation(target, 'transfer'), extra: { agreedFee: 0, rivals, asking: 0 } });
        return;
    }
    if (commit) {
        // Spieler hat bereits zugesagt -> direkt zur Ablöse-Verhandlung mit dem Verein
        startTransferFeeStep(target, asking, rivals, { salary: commit.salary, years: commit.years, bonus: commit.bonus });
        return;
    }
    // Schritt 1/2: Verhandlung mit dem Spieler
    negoStart({
        kind: 'transfer', voice: 'player', key: 'player:' + target.id, targetId: target.id, name: target.name,
        reservation: computePlayerReservation(target, 'transfer'),
        extra: { agreedFee: null, playerFirst: true, rivals, asking, sellerId: target.clubId }
    });
}

// Schritt 2/2: Verhandlung mit dem Verein über die Ablöse (Spielerbedingungen stehen fest)
function startTransferFeeStep(target, asking, rivals, playerTerms) {
    negoStart({
        kind: 'transferFee', voice: 'seller', key: 'club:' + target.id, targetId: target.id,
        name: GameState.clubs[target.clubId]?.name || 'Verein',
        reservation: computeSellerReservation(target),
        sel: { fee: 1.0 },
        extra: { askingFee: asking, sellerId: target.clubId, rivals, playerTerms }
    });
}

function buildTransferFeeNegotiationHtml() {
    const n = activeNegotiation;
    const target = GameState.players.find(p => p.id === n.targetId);
    const club = GameState.clubs[GameState.activeClubId];
    if (!target || !club) return '';
    const asking = n.extra.askingFee;
    const seller = GameState.clubs[n.extra.sellerId];
    const opts = FEE_STEPS.map(s => ({ value: s.value, label: `${formatMoneyShort(feeForStep(asking, s.value))} (${s.label})` }));
    return buildNegotiationPanelHtml({
        title: `💼 ABLÖSE: ${target.name} (${seller ? seller.name : ''})`,
        infoHtml: `<p>Pos: <strong>${target.pos}</strong> | Stärke: <strong>${target.rating.toFixed(1)}</strong> | Alter: <strong>${target.age}</strong> | Vertrag bis <strong>${target.contractUntil}</strong></p>
                   <p>Wechselpriorität: <strong>${getTransferPriority(target).label}</strong></p>
                   <p>Marktwert: <strong>${formatMoneyShort(calculateMarketValue(target))}</strong> • Ablöseforderung: <strong>${formatMoneyShort(asking)}</strong> • Dein Budget: <strong>${formatMoneyShort(club.budget)}</strong></p>
                     ${n.extra.playerTerms ? `<p>✅ ${target.name} hat zugesagt: <strong>${formatMoneyShort(n.extra.playerTerms.salary)}/J.</strong>, ${n.extra.playerTerms.years} J.${n.extra.playerTerms.bonus ? `, ${formatMoneyShort(n.extra.playerTerms.bonus)} Handgeld` : ''}</p>` : ''}
                     <p style="font-size:0.64rem; color:var(--ic-mint);">Schritt 2/2: Einigung mit ${seller ? seller.name : 'dem Verein'} über die Ablöse. Dazu kommen 8 % Beraterhonorar auf die Ablöse. Scheitert die Verhandlung, gilt die Zusage des Spielers ${(() => { const c = getPlayerCommit(target.id, 'transfer'); return c ? playerCommitLeftText(c) : 'noch ca. 2 Spieltage'; })()} – in dieser Zeit kannst du es erneut beim Verein versuchen.</p>
                     ${buildRivalsInfoHtml(n.extra.rivals)}`,
        optionsHtml: negoSelectHtml('nego-fee', 'DEIN ABLÖSE-ANGEBOT', opts, n.sel.fee ?? 1.0),
        submitLabel: 'ABLÖSE ANBIETEN',
        successText: n.extra.resultTxt || 'Ablöse vereinbart!',
        abortText: n.extra.commitKept
            ? `${seller ? seller.name : 'Der Verein'} hat die Gespräche abgebrochen. Die Zusage von ${target.name} gilt ${n.extra.commitKept} – ab dem nächsten Spieltag/der nächsten Woche kannst du erneut mit dem Verein verhandeln.`
            : `${seller ? seller.name : 'Der Verein'} hat die Gespräche abgebrochen. Ein neuer Versuch ist frühestens in 3 Wochen/Spielen möglich.`
    });
}

function bindTransferFeeNegotiation(rerender) {
    // Eigener Weiter-Button nach Einigung: in Schritt 2 wechseln
    bindNegotiationPanel({
        onClose: () => {
            rerender();
        },
        onSubmit: () => {
            const n = activeNegotiation;
            const target = GameState.players.find(p => p.id === n.targetId);
            const club = GameState.clubs[GameState.activeClubId];
            if (!target || !club) return;
            const step = parseFloat(document.getElementById('nego-fee').value) || 1.0;
            n.sel = { fee: step };
            const fee = feeForStep(n.extra.askingFee, step);
            const terms = n.extra.playerTerms || { salary: 0, years: 3, bonus: 0 };
            const need = getSigningTotalCost(fee, terms.bonus);
            if (club.budget < need) {
                alert(`Nicht genügend Budget! Benötigt: ${formatMoneyShort(need)} (Ablöse ${formatMoneyShort(fee)} + Beraterhonorar ${formatMoneyShort(getAgentFee(fee))}${terms.bonus ? ' + Handgeld ' + formatMoneyShort(terms.bonus) : ''}). (kein Versuch verbraucht)`);
                return;
            }
            const res = negoSubmit(step, formatMoneyShort(fee), (r, mood) => {
                const ok = FEE_STEPS.find(s => s.value >= r - 1e-9);
                if (mood === 'angry') return ok ? '' : 'Der Verein betrachtet den Spieler als praktisch unverkäuflich.';
                if (!ok) return 'Sportdirektor: „Für keine Summe, die Sie bieten können – er ist unverkäuflich.“';
                return `Sportdirektor: „Für ${formatMoneyShort(feeForStep(n.extra.askingFee, ok.value))} wären wir dabei.“`;
            });
            if (res.status !== 'accepted') escalateRivals(n.extra.rivals, n.extra.askingFee, 0.45);
            if (res.status === 'accepted') {
                clearPlayerCommit(target.id);
                const rivals = n.extra.rivals || [];
                if (!n.extra.playerTerms) {
                    // Sicherheitsnetz (alter Verhandlungsstand): Spielerverhandlung nachholen
                    negoStart({
                        kind: 'transfer', voice: 'player', key: 'player:' + target.id, targetId: target.id, name: target.name,
                        reservation: computePlayerReservation(target, 'transfer'),
                        extra: { agreedFee: fee, rivals, asking: n.extra.askingFee }
                    });
                } else if (rivals.length > 0) {
                    startTransferBid(target, { asking: n.extra.askingFee, fee, salary: terms.salary, years: terms.years, bonus: terms.bonus, rivals });
                } else {
                    const state = finalizeUserSigning(target, fee, terms.salary, terms.years, terms.bonus);
                    res.extra.resultTxt = state === 'done'
                        ? `Transfer perfekt! ${target.name} wechselt zu ${club.name}.`
                        : `Vorvertrag unterschrieben! ${target.name} wechselt am ${formatGameDate(getTransferWindow().nextOpenISO, true)}.`;
                }
                setStatus(`💼 Ablöse ${formatMoneyShort(fee)} mit ${getAnyClubName(n.extra.sellerId)} vereinbart.`);
            } else if (res.status === 'aborted') {
                const c = getPlayerCommit(target.id, 'transfer');
                if (c) {
                    blockNego('club:' + target.id, 1);      // Zusage des Spielers läuft noch: erneuter Versuch ab nächster Woche
                    res.extra.commitKept = playerCommitLeftText(c);
                }
            }
            saveGame();
            rerender();
        }
    });
}

// ==========================================
// GEMEINSAMES VERHANDLUNGS-PANEL FÜR TRANSFERS (Transfermarkt & Kaderansicht)
// ==========================================
function buildTransferNegotiationPanelHtml() {
    const n = activeNegotiation;
    if (!n) return '';
    if (n.kind === 'transferFee') return buildTransferFeeNegotiationHtml();
    if (n.kind === 'transferBid') return buildTransferBidHtml();
    if (n.kind === 'loan') return buildLoanNegotiationHtml();
    if (n.kind === 'loanPlayer') return buildLoanPlayerNegotiationHtml();
    if (n.kind === 'loanBid') return buildLoanBidHtml();
    if (n.kind !== 'transfer') return '';
    const club = GameState.clubs[GameState.activeClubId];
    const target = GameState.players.find(p => p.id === n.targetId);
    if (!target || !club) return '';
    const fee = n.extra.agreedFee || 0;
    const playerFirst = Boolean(n.extra.playerFirst);
    const sellerName = target.clubId === 'free' ? 'Vereinslos (Ablösefrei)' : (GameState.clubs[target.clubId]?.name || 'Unbekannt');
    const canAfford = club.budget >= getSigningTotalCost(fee, 0);
    const w = getTransferWindow();
    const delayed = target.clubId !== 'free' && !w.open;
    return buildNegotiationPanelHtml({
        title: `✍️ TRANSFER: ${target.name}`,
        infoHtml: `<p>Pos: <strong>${target.pos}</strong> | Stärke: <strong>${target.rating.toFixed(1)}</strong> | Alter: <strong>${target.age}</strong> | Verein: <strong>${sellerName}</strong></p>
                   ${playerFirst
                       ? `<p>Ablöseforderung von ${sellerName}: <strong>${formatMoneyShort(n.extra.asking || 0)}</strong> (+8 % Beraterhonorar) • Budget: ${formatMoneyShort(club.budget)}</p>
                   <p style="font-size:0.64rem; color:var(--ic-mint);">Schritt 1/2: Zuerst verhandelst du mit dem Spieler über seinen Vertrag. Sagt er zu, verhandelst du danach mit ${sellerName} über die Ablöse. Seine Zusage gilt ca. 2 Spieltage/Wochen.</p>`
                       : `<p>${fee === 0 ? '✅ Ablösefrei' : `✅ Ablöse mit ${sellerName} vereinbart: <strong style="color:${canAfford ? 'var(--ic-lime)' : '#ff8787'};">${formatMoneyShort(fee)}</strong>`} • Budget: ${formatMoneyShort(club.budget)}</p>
                   <p style="font-size:0.64rem; color:var(--ic-mint);">${fee === 0 ? 'Schritt 1/1' : 'Schritt 2/2'}: Jetzt verhandelst du mit dem Spieler über seinen Vertrag.${fee > 0 ? ' Dazu kommen 8% Beraterhonorar auf die Ablöse.' : ''}</p>`}
                   ${delayed ? `<p style="font-size:0.66rem; color:var(--ic-yellow);">⚠️ Transferfenster geschlossen – der Wechsel erfolgt erst am ${formatGameDate(w.nextOpenISO, true)} (Vorvertrag).</p>` : ''}
                   ${buildRivalsInfoHtml(n.extra.rivals)}
                   <p>Aktuelles Gehalt: ${formatMoneyShort(target.salary || 0)}/J. • Marktüblich: <strong>${formatMoneyShort(calculateExpectedSalary(target))}/J.</strong> •Kader: ${getClubPlayers().length}/${MAX_SQUAD_USER}</p>`,
        optionsHtml: buildPlayerNegoOptions(target, 'transfer'),
        successText: n.extra.resultTxt || (playerFirst ? `${target.name} sagt zu – jetzt mit ${sellerName} über die Ablöse verhandeln!` : `Transfer perfekt! ${target.name} wechselt zu ${club.name}.`),
        abortText: `${target.name} hat abgesagt – der Transfer ist geplatzt (keine Ablöse gezahlt). Ein neuer Versuch ist frühestens in 3 Wochen/Spielen möglich.`
    });
}

function bindTransferNegotiationPanel(rerender) {
    const n = activeNegotiation;
    if (!n) return;
    if (n.kind === 'transferFee') {
        bindTransferFeeNegotiation(rerender);
        return;
    }
    if (n.kind === 'transferBid') {
        bindTransferBid(rerender);
        return;
    }
    if (n.kind === 'loan') {
        bindLoanNegotiation(rerender);
        return;
    }
    if (n.kind === 'loanPlayer') {
        bindLoanPlayerNegotiation(rerender);
        return;
    }
    if (n.kind === 'loanBid') {
        bindLoanBid(rerender);
        return;
    }
    if (n.kind !== 'transfer') return;
    bindNegotiationPanel({
        onClose: rerender,
        onSubmit: () => {
            const club = GameState.clubs[GameState.activeClubId];
            const target = GameState.players.find(p => p.id === activeNegotiation.targetId);
            if (!club || !target) return;
if (getClubPlayers().length >= MAX_SQUAD_USER) {
                alert(`Dein Kader ist voll (${MAX_SQUAD_USER} Spieler).`);
                return;
            }
            const sel = readPlayerNegoSelection();
            activeNegotiation.sel = sel;
            const fee = activeNegotiation.extra.agreedFee || 0;
            const need = getSigningTotalCost(fee, sel.bonus);
            if (club.budget < need) {
                alert(`Nicht genügend Budget! Benötigt: ${formatMoneyShort(need)} (Ablöse${fee > 0 ? ' + Beraterhonorar' : ''} + Handgeld). (kein Versuch verbraucht)`);
                return;
            }
            const salary = salaryForStep(target, sel.salary);
            const offerLabel = `${formatMoneyShort(salary)}/J., ${sel.years} J.${sel.bonus > 0 ? ', ' + formatMoneyShort(sel.bonus) + ' HG' : ''}`;
            const rivals = activeNegotiation.extra.rivals || [];
            const res = negoSubmit(playerOfferScore(target, sel.salary, sel.years, sel.bonus), offerLabel, playerHintBuilder(target, sel));
            if (res.status !== 'accepted') escalateRivals(rivals, activeNegotiation.extra.asking || fee, 0.40);
            if (res.status === 'accepted' && activeNegotiation.extra.playerFirst) {
                // Spieler sagt zu -> Zusage merken, weiter zur Ablöse-Verhandlung mit dem Verein
                const terms = { salary, years: sel.years, bonus: sel.bonus };
                setPlayerCommit(target.id, 'transfer', { ...terms, rivals });
                startTransferFeeStep(target, activeNegotiation.extra.asking || calculateTransferFee(target), rivals, terms);
                setStatus(`✍️ ${target.name} sagt zu – jetzt mit ${getAnyClubName(target.clubId)} über die Ablöse verhandeln.`);
            } else if (res.status === 'accepted') {
                if (rivals.length > 0) {
                    // Konkurrenz im Spiel: Bieterkampf – Spieler und Verein entscheiden
                    startTransferBid(target, { asking: activeNegotiation.extra.asking || fee, fee, salary, years: sel.years, bonus: sel.bonus, rivals });
                } else {
                    const state = finalizeUserSigning(target, fee, salary, sel.years, sel.bonus);
                    res.extra.resultTxt = state === 'done'
                        ? `Transfer perfekt! ${target.name} wechselt zu ${club.name}.`
                        : `Vorvertrag unterschrieben! ${target.name} wechselt am ${formatGameDate(getTransferWindow().nextOpenISO, true)}.`;
                }
            }
            saveGame();
            renderHeader();
            rerender();
        }
    });
}

