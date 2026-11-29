// ==========================================
// FC MANAGER 27 - MODUL: MEHR TEXTE & ABWECHSLUNG (v1.22)
// • Interviews: zusätzliche Fragen, auch Ja/Nein-Fragen mit Folgen
// • Ticker: mehr Spielszenen, Torvarianten (Elfmeter, Freistoß, Kopfball …), witzige Kommentare & Fußballweisheiten
// • Geburtstage, Verletzungen und Verhandlungen mit deutlich mehr Abwechslung
// Muss NACH interview.js, negotiation.js und liveticker_engine.js geladen werden.
// ==========================================

const pickOne = (arr) => arr[Math.floor(Math.random() * arr.length)];

// ---------- INTERVIEWS ----------
INTERVIEW_STYLES.yes = { icon: '✅', label: 'Ja' };
INTERVIEW_STYLES.no = { icon: '❌', label: 'Nein' };
INTERVIEW_STYLES.dodge = { icon: '🤷', label: 'Ausweichen' };
INTERVIEW_REACTIONS.yes = ['Der Reporter hakt sofort nach: „Ein klares Ja – das wird die Schlagzeile!“', 'Kameras klicken. Ein deutliches Bekenntnis.', 'Die Journalisten schreiben eifrig mit.'];
INTERVIEW_REACTIONS.no = ['„Ein klares Nein – danke für die Offenheit.“', 'Der Reporter nickt knapp und blättert zur nächsten Frage.', 'Eine deutliche Ansage. Der Saal raunt.'];
INTERVIEW_REACTIONS.dodge = ['Der Reporter lächelt säuerlich: „Das war keine Antwort, Herr Trainer.“', 'Ausweichend – die Presse merkt sich das.', 'Ein Profi-Konter. Die Frage verpufft.'];
IV_DEFAULT_EFFECT.yes = [0, 1, 1, 0];
IV_DEFAULT_EFFECT.no = [0, 0, 1, 0];
IV_DEFAULT_EFFECT.dodge = [0, 0, -1, 0];

// Ja/Nein-Fragen: [Stil, Text, Präsidium, Fans, Öffentlichkeit, Mannschaft] – es werden alle Antworten gezeigt
function ynQ(q, yes, no, dodge) {
    return { q, yn: true, a: [['yes', yes[0], ...yes.slice(1)], ['no', no[0], ...no.slice(1)], ['dodge', dodge || 'Dazu sage ich heute nichts. Fragen Sie mich nach dem Spiel noch mal.', 0, 0, -1, 0]] };
}

Object.assign(INTERVIEW_BANK, {
    // ---- Ja/Nein ----
    yn_title: ynQ('Ganz ehrlich: Wollen Sie in dieser Saison einen Titel holen?',
        ['Ja. Wer nicht nach Titeln greift, ist im falschen Geschäft.', -1, 3, 1, 2],
        ['Nein. Wir sind noch nicht so weit – erst kommt die Entwicklung.', 2, -1, 2, 0]),
    yn_topclub: ynQ('Würden Sie ein Angebot eines Topclubs annehmen, wenn es käme?',
        ['Ja – ich bin ehrgeizig, das weiß hier jeder.', -4, -3, 1, -2],
        ['Nein. Ich habe hier eine Aufgabe und will sie zu Ende bringen.', 3, 3, 2, 1],
        'Ich denke nur an das nächste Spiel. Alles andere ist Spekulation.'),
    yn_ref: ynQ('Brauchen wir mehr Videobeweis im Fußball?',
        ['Ja! Gerechtigkeit geht vor Spielfluss.', 0, 1, 1, 0],
        ['Nein. Fußball lebt auch von Emotionen und Fehlern.', 0, 2, 1, 0]),
    yn_captain: ynQ('Bleibt der Kapitän auch nach den letzten Leistungen gesetzt?',
        ['Ja, ohne Diskussion. Er hat mein volles Vertrauen.', 0, 1, 1, 3],
        ['Nein, bei mir gibt es keine Erbhöfe. Jeder muss sich beweisen.', 0, 0, 1, -2]),
    yn_transfer: ynQ('Kommt in der nächsten Transferphase noch ein Neuzugang?',
        ['Ja, wir arbeiten an einer Lösung – Namen gibt es aber keine.', -1, 3, 1, -1],
        ['Nein, ich vertraue dem aktuellen Kader voll und ganz.', 2, -1, 1, 3]),
    yn_sell: ynQ('Würden Sie Ihren besten Spieler für eine Rekordablöse verkaufen?',
        ['Ja – wenn die Summe stimmt, muss man rechnen können.', 3, -4, 0, -3],
        ['Nein. Er ist unverkäuflich, Punkt.', -2, 4, 1, 3]),
    yn_tickets: ynQ('Sollten die Ticketpreise gesenkt werden?',
        ['Ja, Fußball muss für alle bezahlbar bleiben.', -3, 4, 2, 0],
        ['Nein, der Verein braucht die Einnahmen für die Mannschaft.', 3, -3, 0, 0]),
    yn_youth: ynQ('Bekommen die Talente aus dem eigenen Nachwuchs bald mehr Einsätze?',
        ['Ja. Wer gut trainiert, der spielt – egal wie alt.', 2, 3, 2, 1],
        ['Nein, aktuell zählen nur Ergebnisse. Die Jungen müssen warten.', 0, -2, -1, 0]),
    yn_pressure: ynQ('Spüren Sie den Druck nach den letzten Ergebnissen?',
        ['Ja, natürlich. Ich bin auch nur ein Mensch.', 1, 1, 3, 0],
        ['Nein. Druck haben andere – ich habe eine Aufgabe.', 0, 2, 0, 1]),
    yn_derby: ynQ('Ist das nächste Derby für Sie ein Spiel wie jedes andere?',
        ['Ja. Es gibt drei Punkte, wie immer.', 1, -3, 1, 0],
        ['Nein! Das ist das Spiel des Jahres für unsere Fans.', 0, 4, 1, 1]),
    yn_stadium: ynQ('Soll das Stadion vergrößert werden?',
        ['Ja, die Nachfrage ist riesig – wir brauchen mehr Plätze.', 0, 3, 1, 0],
        ['Nein, zuerst muss die Mannschaft stimmen, dann der Beton.', 2, -1, 1, 0]),
    yn_nationalteam: ynQ('Würden Sie irgendwann gern Nationaltrainer werden?',
        ['Ja, das ist ein Traum von mir – irgendwann.', -1, 0, 2, 0],
        ['Nein, ich brauche den Trainingsplatz jeden Tag.', 1, 1, 1, 0]),
    yn_win_next: ynQ('Gewinnen Sie das nächste Spiel?',
        ['Ja! Das verspreche ich den Fans.', -1, 4, 0, 2],
        ['Das kann niemand versprechen – aber wir geben alles.', 1, 0, 2, 0],
        'Fragen Sie mich das am Sonntagabend noch mal.'),
    yn_coach_fault: ynQ('Ist die Niederlage heute Ihre Schuld?',
        ['Ja. Ich habe falsch aufgestellt, das nehme ich auf meine Kappe.', 2, 2, 3, 2],
        ['Nein. Die Mannschaft hat den Plan nicht umgesetzt.', -1, -1, -1, -5]),
    yn_rotation_cup: ynQ('Schonen Sie im Pokal Ihre Stammspieler?',
        ['Ja, die Liga hat Vorrang.', 1, -2, 0, 1],
        ['Nein, wir spielen mit der besten Elf. Jeder Wettbewerb zählt.', 0, 2, 1, 0]),
    yn_social: ynQ('Sollten Ihre Spieler weniger Zeit in den sozialen Medien verbringen?',
        ['Ja – Konzentration gehört auf den Platz, nicht aufs Handy.', 1, 1, 1, -1],
        ['Nein, das gehört heute dazu. Die Jungs wissen, was sie tun.', 0, 1, 1, 1]),
    yn_promotion: ynQ('Ist der Aufstieg das klare Ziel?',
        ['Ja. Alles andere wäre eine Enttäuschung.', 0, 3, 0, 1],
        ['Nein, wir denken von Spiel zu Spiel.', 1, -1, 1, 0])
});

Object.assign(INTERVIEW_BANK, {
    // ---- weitere normale Fragen (je 6 Antworten) ----
    gen_weather: mkQ('Spielt das Wetter am Wochenende eine Rolle?', [
        ['serious', 'Wir haben uns auf alle Bedingungen vorbereitet.'], ['funny', 'Ich habe extra meine Regenjacke gebügelt – wir sind bereit.'],
        ['provocative', 'Bei schlechtem Wetter jammern die anderen. Wir nicht.'], ['angry', 'Das Wetter macht keine Tore. Nächste Frage!'],
        ['humble', 'Das Wetter trifft beide Teams gleich – wir passen uns an.'], ['cool', 'Sonne, Regen, Schnee – Hauptsache Fußball.']]),
    gen_tactics: mkQ('Viele rätseln über Ihr Spielsystem. Verraten Sie es uns?', [
        ['serious', 'Unser System ist flexibel und richtet sich nach dem Gegner.'], ['funny', 'Wir spielen ein 1-10-0. Oder war es 0-10-1? Ich verwechsle das ständig.'],
        ['provocative', 'Wer unser System verstehen will, muss einfach öfter zuschauen.'], ['angry', 'Ich bin nicht hier, um dem Gegner meine Taktik zu erklären!'],
        ['humble', 'Wir lernen jede Woche dazu – das System ist noch nicht fertig.'], ['cool', 'Das System ist das, was gewinnt. Mehr muss niemand wissen.']]),
    gen_injuries: mkQ('Ihr Lazarett ist voll. Ist das noch normal?', [
        ['serious', 'Wir analysieren jede Verletzung genau und passen die Belastung an.'], ['funny', 'Unser Physio hat mehr Spielminuten als mancher Stürmer.'],
        ['provocative', 'Andere Vereine haben auch Verletzte – reden aber weniger darüber.'], ['angry', 'Sollen die Jungs etwa mit Gips spielen?'],
        ['humble', 'Das ist bitter. Wir hoffen, dass alle bald zurückkommen.'], ['cool', 'Es gibt keine Ausreden. Wer da ist, spielt.']]),
    gen_referee: mkQ('Wie zufrieden sind Sie generell mit den Schiedsrichtern?', [
        ['serious', 'Die Schiedsrichter haben einen schweren Job und machen ihn meist gut.'], ['funny', 'Ich würde gern mal tauschen – aber nur bei schönem Wetter.'],
        ['provocative', 'Manche Entscheidungen gegen uns kann ich mir nur mit Fantasie erklären.'], ['angry', 'Das Thema ist für mich durch. Sonst gibt es wieder eine Strafe!'],
        ['humble', 'Wir machen Fehler, die Schiedsrichter auch. So ist der Sport.'], ['cool', 'Schiedsrichter? Ich konzentriere mich aufs Spiel.']]),
    gen_media2: mkQ('Lesen Sie eigentlich, was über Sie geschrieben wird?', [
        ['serious', 'Ich informiere mich, lasse mich davon aber nicht leiten.'], ['funny', 'Nur die Horoskope. Die sind meistens treffsicherer.'],
        ['provocative', 'Wenn ich das alles glauben würde, wäre ich schon dreimal entlassen.'], ['angry', 'Was manche hier schreiben, ist einfach unseriös!'],
        ['humble', 'Kritik gehört dazu – manchmal ist sie sogar berechtigt.'], ['cool', 'Ich lese lieber Spielanalysen als Schlagzeilen.']]),
    gen_holiday: mkQ('Wie schalten Sie nach so einer Woche ab?', [
        ['serious', 'Ein Spaziergang mit der Familie, dann geht es weiter mit der Videoanalyse.'], ['funny', 'Ich schaue mir alte Spiele von uns an – zum Einschlafen.'],
        ['provocative', 'Abschalten? Das können andere. Ich will gewinnen.'], ['angry', 'Mein Privatleben gehört mir!'],
        ['humble', 'Ehrlich gesagt kaum. Fußball ist meine Leidenschaft.'], ['cool', 'Mit einem guten Buch und ohne Handy.']]),
    gen_motto: mkQ('Haben Sie ein Motto für die kommenden Wochen?', [
        ['serious', 'Konzentration, Disziplin, Leidenschaft.'], ['funny', 'Mehr Tore schießen als der Gegner – klingt simpel, ist aber genial.'],
        ['provocative', 'Angriff ist die beste Verteidigung – und wir greifen an.'], ['angry', 'Ein Motto? Arbeiten statt reden!'],
        ['humble', 'Schritt für Schritt, ohne abzuheben.'], ['cool', 'Ruhig bleiben, wenn andere hektisch werden.']]),
    gen_superstition: mkQ('Sind Sie abergläubisch?', [
        ['serious', 'Nein, ich verlasse mich auf Training und Analyse.'], ['funny', 'Nur bei Siegen. Dann trage ich dieselben Socken, bis wir verlieren.'],
        ['provocative', 'Glück hat auf Dauer nur der Tüchtige – und das sind wir.'], ['angry', 'Was ist das für eine Frage vor so einem wichtigen Spiel?'],
        ['humble', 'Ein kleines Ritual habe ich schon – das bleibt aber geheim.'], ['cool', 'Ich glaube an meine Spieler. Das reicht.']]),
    gen_star: mkQ('Ein Star der Liga hat Sie als Lieblingstrainer bezeichnet. Ihre Reaktion?', [
        ['serious', 'Das ehrt mich. Aber meine Spieler sind mir wichtiger.'], ['funny', 'Ich habe ihm gleich ein Trikot von uns geschickt – mit Rückumschlag.'],
        ['provocative', 'Vielleicht sehen wir uns ja bald öfter …'], ['angry', 'Spieler anderer Vereine interessieren mich nicht!'],
        ['humble', 'Schöne Worte – aber ich bin nur Teil eines großen Teams.'], ['cool', 'Freut mich. Er weiß, wo er mich findet.']]),
    pre_revenge: mkQ('Gegen diesen Gegner gab es zuletzt eine Niederlage. Ist das heute ein Revanche-Spiel?', [
        ['serious', 'Das Hinspiel ist abgehakt. Wir lernen daraus und schauen nach vorn.'], ['funny', 'Ich habe ein Elefantengedächtnis – aber nur für Tore, die wir schießen.'],
        ['provocative', 'Die Jungs brennen. Heute gibt es die Quittung.'], ['angry', 'Erinnern Sie mich bitte nicht an dieses Spiel!'],
        ['humble', 'Der Gegner war damals besser. Wir wollen zeigen, dass wir dazugelernt haben.'], ['cool', 'Revanche ist ein großes Wort. Wir wollen einfach gewinnen.']]),
    win_late: mkQ('Der Siegtreffer fiel spät. Hat Ihre Mannschaft die besseren Nerven?', [
        ['serious', 'Wir haben bis zum Schluss an unseren Plan geglaubt.'], ['funny', 'Ich habe drei Jahre meiner Lebenszeit verloren – aber es hat sich gelohnt.'],
        ['provocative', 'Wir gewinnen eben auch dreckige Spiele. Das macht ein Spitzenteam aus.'], ['angry', 'Das hätten wir viel früher entscheiden müssen!'],
        ['humble', 'Heute hatten wir auch etwas Glück. Das nehmen wir dankbar mit.'], ['cool', 'Ein Spiel dauert 90 Minuten plus Nachspielzeit. Wir nutzen jede Sekunde.']]),
    loss_late: mkQ('Ein Gegentor in letzter Minute – wie bitter ist das?', [
        ['serious', 'Sehr bitter. Wir müssen lernen, solche Spiele über die Zeit zu bringen.'], ['funny', 'Ich wollte gerade den Sekt aufmachen. Jetzt bleibt er im Kühlschrank.'],
        ['provocative', 'So ein Tor fällt nur, wenn der Schiedsrichter fünf Minuten nachspielen lässt.'], ['angry', 'Unerklärlich! Das darf einer erfahrenen Mannschaft nicht passieren!'],
        ['humble', 'Das tut weh. Aber der Gegner hat bis zum Schluss daran geglaubt.'], ['cool', 'Abhaken. Fehler analysieren. Weiter.']]),
    draw_boring: mkQ('Viele Zuschauer fanden das Spiel langweilig. Ihre Meinung?', [
        ['serious', 'Es war ein taktisch geprägtes Spiel. Nicht schön, aber intensiv.'], ['funny', 'Ich fand es spannend – aber ich bin auch Trainer, ich finde Hütchen spannend.'],
        ['provocative', 'Wer Spektakel will, soll ins Kino gehen. Wir spielen auf Ergebnis.'], ['angry', 'Dann sollen die Leute das nächste Mal selbst auflaufen!'],
        ['humble', 'Die Kritik ist berechtigt – wir müssen mutiger spielen.'], ['cool', 'Ein Punkt ist ein Punkt. Schönheitspreise gibt es nicht.']])
});

// Neue Fragen in die Auswahl aufnehmen
INTERVIEW_GENERAL.push('gen_weather', 'gen_tactics', 'gen_referee', 'gen_media2', 'gen_holiday', 'gen_motto', 'gen_superstition', 'gen_star',
    'yn_title', 'yn_topclub', 'yn_ref', 'yn_captain', 'yn_transfer', 'yn_sell', 'yn_tickets', 'yn_youth', 'yn_stadium', 'yn_nationalteam', 'yn_social', 'yn_pressure');
const IV_CTX_EXTRA = {
    pre: ['yn_win_next', 'yn_derby', 'pre_revenge'],
    win: ['win_late', 'yn_win_next'],
    loss: ['loss_late', 'yn_coach_fault', 'yn_pressure'],
    draw: ['draw_boring'],
    cup: ['yn_rotation_cup'],
    lower: ['yn_promotion']
};

// Ja/Nein-Fragen zeigen immer alle Antworten in fester Reihenfolge
const _pickAnswerSubsetOrig = pickAnswerSubset;
pickAnswerSubset = function (qid) {
    const q = INTERVIEW_BANK[qid];
    if (q && q.yn) return q.a.slice();
    return _pickAnswerSubsetOrig(qid);
};

// Kontext-Fragen ergänzen
const _pickQuestionsOrig = pickQuestions;
pickQuestions = function (ctx) {
    const ids = _pickQuestionsOrig(ctx);
    const extra = [];
    if (ctx.kind === 'pre') extra.push(...IV_CTX_EXTRA.pre);
    if (ctx.result === 'win') extra.push(...IV_CTX_EXTRA.win);
    if (ctx.result === 'loss') extra.push(...IV_CTX_EXTRA.loss);
    if (ctx.result === 'draw') extra.push(...IV_CTX_EXTRA.draw);
    if (ctx.cup) extra.push(...IV_CTX_EXTRA.cup);
    const club = GameState.clubs[GameState.activeClubId];
    const lg = club && GameState.leagues[club.leagueId];
    if (lg && (lg.tier || 1) > 1) extra.push(...IV_CTX_EXTRA.lower);
    // Mit ca. 45 % Wahrscheinlichkeit eine Kontextfrage gegen eine allgemeine tauschen
    if (Math.random() < 0.45) {
        const seen = GameState.interviews.seen || [];
        const cand = extra.filter(id => INTERVIEW_BANK[id] && !ids.includes(id) && !seen.slice(-10).includes(id));
        if (cand.length && ids.length) ids[ids.length - 1] = pickOne(cand);
    }
    return ids;
};

// Zähler für neue Stile (sonst NaN in der Auswertung)
const _startInterviewOrig = startInterview;
startInterview = function (ctx, afterFn) {
    _startInterviewOrig(ctx, afterFn);
    if (interviewState && interviewState.counts) ['yes', 'no', 'dodge'].forEach(k => { if (typeof interviewState.counts[k] !== 'number') interviewState.counts[k] = 0; });
};

// ---------- TICKER: zusätzliche Szenen ----------
ACTION_LIB.push(
    [2, 'free', false, c => `${c.a} läuft an, stoppt, läuft wieder an – und zirkelt den Freistoß knapp über die Latte.`],
    [2, 'free', true,  c => `Freistoß ${c.a}! Der Ball senkt sich gefährlich – ${c.gk} kratzt ihn mit den Fingerspitzen raus!`],
    [1, 'free', false, c => `Die Mauer steht nur sechs Meter entfernt – der Schiedsrichter schreitet nach. ${c.a} schießt trotzdem in die Mauer.`],
    [2, 'cornerL', false, c => `${c.a} bringt die Ecke von links mit viel Effet – ${c.d} köpft knapp vor ${c.b} weg.`],
    [2, 'cornerR', true, c => `Ecke von rechts, ${c.a} serviert perfekt auf ${c.b} – Kopfball an die Latte!`],
    [1, 'cornerL', false, c => `${c.a} täuscht die Ecke an und spielt kurz – das Publikum stöhnt, der Ball ist weg.`],
    [2, 'shot', true,  c => `Fallrückzieher von ${c.a}! Spektakulär – aber zwei Meter am Tor vorbei.`],
    [2, 'shot', false, c => `${c.a} versucht es mit einem Lupfer – ${c.gk} ist aufmerksam und fängt den Ball.`],
    [2, 'shot', true,  c => `${c.a} tanzt zwei Gegenspieler aus, schießt – ${c.gk} wirft sich in den Schuss!`],
    [1, 'shot', true,  c => `Riesenchance! ${c.a} steht frei vor dem Tor – und schiebt den Ball neben den Pfosten. Unfassbar!`],
    [2, 'shot', false, c => `Weitschuss ${c.a} – der Ball landet eher bei den Fans in Reihe 12 als im Tor.`],
    [2, 'play', false, c => `${c.a} mit einem Traumpass in die Tiefe, ${c.b} ist einen Schritt zu spät.`],
    [2, 'play', false, c => `Ballstafette über 14 Stationen – am Ende verliert ${c.a} das Leder an ${c.d}.`],
    [1, 'play', false, c => `${c.a} fordert lautstark den Ball – ${c.b} spielt ihn lieber quer. Kleines Wortgefecht.`],
    [2, 'play', false, c => `${c.d} klärt mit der Brust, ${c.a} setzt nach – Einwurf.`],
    [1, 'play', false, c => `Der Ball fliegt ins Publikum – ein Fan köpft ihn gekonnt zurück. Applaus!`],
    [1, 'play', false, c => `${c.a} versucht den Übersteiger und stolpert über den eigenen Fuß. Das Publikum lacht.`],
    [2, 'play', false, c => `Gelungener Doppelpass zwischen ${c.a} und ${c.b} – ${c.d} grätscht in höchster Not.`],
    [1, 'play', false, c => `Der Schiedsrichter muss kurz unterbrechen: Ein Hund rennt auf den Platz! ${c.gk} lockt ihn freundlich heraus.`],
    [1, 'play', false, c => `${c.a} beschwert sich beim Linienrichter – das Fähnchen bleibt unten. Weiter geht's.`]
);

// Witzige Kommentare & Fußballweisheiten (sinngemäß, für ruhige Spielphasen)
const TICKER_QUIPS = [
    'Wie sagt man so schön: Der Ball ist rund – und ein Spiel dauert 90 Minuten.',
    'Alte Fußballweisheit: Nach dem Spiel ist vor dem Spiel. Aber erst einmal läuft dieses hier noch.',
    'Eine Legende hat einmal sinngemäß gesagt: Das nächste Spiel ist immer das schwerste.',
    'Fußball ist ein einfaches Spiel: 22 Leute jagen einem Ball nach – und am Ende diskutieren alle über den Schiedsrichter.',
    'Der Stadionsprecher sucht den Besitzer eines silbernen Kombis – das Licht ist noch an.',
    'Auf der Tribüne wird gerade eine Laola-Welle gestartet. Sie schafft es fast einmal ganz herum.',
    'Ein Zuschauer hält ein Schild hoch: „Mama, ich bin im Fernsehen!“',
    'Die Bratwurststände melden Rekordumsatz – auch das gehört zum Fußball.',
    'Der Co-Trainer gestikuliert wild – vermutlich erklärt er gerade die halbe Taktiktafel neu.',
    'Kleiner Fußball-Grundsatz: Wer die Tore nicht macht, bekommt sie. Beide Teams scheinen das zu wissen.',
    'Sinngemäß nach einem großen Trainer: Elf Freunde müsst ihr sein. Heute wirken sie zumindest wie gute Bekannte.',
    'Das Spiel plätschert dahin – man hört förmlich das Rascheln der Stadionzeitungen.',
    'Taktik-Fazit für Laien: Vorne hilft ein Tor, hinten hilft keins zu kassieren.',
    'Der Platzwart schaut besorgt auf den Rasen – der hat heute schon einiges mitgemacht.',
    'Die Ersatzspieler wärmen sich auf. Einer davon erkennbar motivierter als die anderen.',
    'Fußballweisheit: Mal verliert man, mal gewinnen die anderen.',
    'In der Fankurve wird gerade ein riesiges Banner entrollt. Sieht nach drei Wochen Bastelarbeit aus.',
    'Ein Experte hat einmal sinngemäß gesagt: Erst hatten wir kein Glück, und dann kam auch noch Pech dazu.',
    'Kurze Durchsage: Das Wetter hält. Die Nerven der Trainer weniger.',
    'Die Spieler trinken einen Schluck an der Seitenlinie – die Fans tun es ihnen gleich.'
];

// ---------- TORE: Varianten ----------
// Rückgabe: { scorer, text, how }
function buildGoalVariant(clubId, isOwnSide, um, minLabel) {
    const r = Math.random();
    let how = 'play', scorer = null, assist = null;
    if (r < 0.09) {
        how = 'pen';
        scorer = pickSetPieceTakerFor(clubId, 'pen');
    } else if (r < 0.14) {
        how = 'fk';
        scorer = pickSetPieceTakerFor(clubId, 'fk');
    } else if (r < 0.26) {
        how = 'corner';
        assist = pickSetPieceTakerFor(clubId, Math.random() < 0.5 ? 'cl' : 'cr');
    }
    if (!scorer) scorer = pickLiveScorer(clubId);
    if (assist && scorer && assist.name === scorer.name) assist = null;
    const s = `<strong>${scorer ? scorer.name : 'Stürmer'}</strong>`;
    const a = assist ? `<strong>${assist.name}</strong>` : null;
    const T = {
        pen: [`Elfmeter! ${s} läuft an – und verwandelt eiskalt.`, `Strafstoß! ${s} schickt den Torwart in die falsche Ecke.`, `${s} tritt zum Elfmeter an … und trifft hoch ins Eck!`],
        fk: [`Freistoß-Hammer! ${s} zirkelt den Ball über die Mauer in den Winkel!`, `Was für ein Freistoß von ${s} – unhaltbar ins Eck!`, `${s} schlenzt den Freistoß an der Mauer vorbei – drin!`],
        corner: a ? [`Ecke ${a}, Kopfball ${s} – drin!`, `${a} bringt die Ecke, ${s} steigt am höchsten und nickt ein!`, `Nach einer Ecke von ${a} staubt ${s} im Gewühl ab!`]
                  : [`Nach einer Ecke staubt ${s} aus kurzer Distanz ab!`, `Ecke, Kopfball, Tor! ${s} trifft per Kopf.`],
        play: [`${s} trifft!`, `${s} schiebt flach ins lange Eck!`, `${s} vollendet einen herrlichen Spielzug!`, `${s} zieht ab – und der Ball schlägt im Winkel ein!`,
               `${s} umkurvt den Torwart und schiebt ein!`, `Konter! ${s} bleibt eiskalt.`, `${s} mit einem Schuss wie ein Strich!`, `${s} spitzelt den Ball über die Linie!`,
               `Traumtor von ${s} – das wird in den Rückblicken laufen!`, `${s} köpft nach einer Flanke wuchtig ein!`]
    };
    return { scorer, how, text: pickOne(T[how]) };
}

// ---------- GEBURTSTAGE ----------
const BIRTHDAY_TEXTS = [
    (p, d) => `${p.name} (${p.pos}) hat am ${d} seinen ${p.age}. Geburtstag gefeiert. Die Mannschaft hat in der Kabine gratuliert – Kuchen inklusive.`,
    (p, d) => `Happy Birthday! ${p.name} wurde am ${d} ${p.age}. Die Kollegen haben ihm ein Ständchen gesungen – schief, aber herzlich.`,
    (p, d) => `${p.name} ist seit dem ${d} ${p.age} Jahre alt. Er hat für die ganze Mannschaft Brezen und Kaffee mitgebracht.`,
    (p, d) => `Am ${d} feierte ${p.name} seinen ${p.age}. Geburtstag. Der Zeugwart hat ihm ein Trikot mit der Nummer ${p.age} überreicht.`,
    (p, d) => `${p.name} hat Geburtstag (${p.age})! Traditionsgemäß musste er im Training den Ballsack tragen – mit einem Grinsen.`,
    (p, d) => `${p.age} Kerzen für ${p.name}: Die Torte war größer als der Strafraum. Die Ernährungsberaterin schaute weg.`,
    (p, d) => `Glückwunsch an ${p.name} zum ${p.age}.! Seine Familie hat ihn am ${d} mit einem Plakat am Trainingsgelände überrascht.`,
    (p, d) => `${p.name} wurde am ${d} ${p.age}. Er wünscht sich laut eigener Aussage nur eines: ein Tor im nächsten Spiel.`
];
function buildBirthdayText(p, dateLabel) {
    let t = pickOne(BIRTHDAY_TEXTS)(p, dateLabel);
    if (p.age === 18) t += ' Endlich volljährig – der Führerschein ist schon beantragt.';
    else if (p.age === 30) t += ' Die 30 ist erreicht – die Kollegen haben ihm eine Gehhilfe geschenkt. Als Scherz, versteht sich.';
    else if (p.age >= 35) t += ' Er ist damit einer der Routiniers der Liga.';
    return t + ' (+3% Motivation)';
}

// ---------- VERLETZUNGEN ----------
INJURY_REASONS.push(
    { label: "Umgeknickt beim Torjubel", min: 1, max: 2 },
    { label: "Bänderdehnung im Sprunggelenk", min: 2, max: 3 },
    { label: "Prellung nach Zusammenprall", min: 1, max: 1 },
    { label: "Leistenprobleme", min: 2, max: 4 },
    { label: "Wadenverhärtung", min: 1, max: 2 },
    { label: "Platzwunde am Kopf (genäht)", min: 1, max: 1 },
    { label: "Rippenprellung", min: 1, max: 3 },
    { label: "Muskelverhärtung im hinteren Oberschenkel", min: 1, max: 2 },
    { label: "Sehnenreizung", min: 2, max: 3 },
    { label: "Ausgekugelte Schulter", min: 3, max: 5 }
);
const INJURY_TICKER_TEXTS = [
    (n, r) => `🚑 ${n} bleibt nach einem Zweikampf liegen – ${r}. Er muss raus.`,
    (n, r) => `🚑 Bittere Szene: ${n} greift sich an die Wade und signalisiert sofort den Wechsel (${r}).`,
    (n, r) => `🚑 Die Sanitäter sind auf dem Platz – ${n} kann nicht weitermachen (${r}).`,
    (n, r) => `🚑 ${n} humpelt vom Feld. Diagnose am Spielfeldrand: ${r}.`,
    (n, r) => `🚑 Schock für ${n}: ${r}. Das Publikum applaudiert, als er vom Platz begleitet wird.`
];

// ---------- VERHANDLUNGEN: zusätzliche Sprüche ----------
(function extendNegoQuotes() {
    const add = (voice, key, list) => { if (NEGO_QUOTES[voice] && NEGO_QUOTES[voice][key]) NEGO_QUOTES[voice][key].push(...list); };
    add('player', 'happy', ['Meine Frau hat schon die Umzugskartons gepackt – ich bin dabei!', 'Ich spüre, dass Sie mich wirklich wollen. Das ist mir wichtig. Deal!', 'Wenn ich zusage, dann richtig: Ich unterschreibe!']);
    add('player', 'concede', ['Mein Berater ist nicht begeistert, aber ich will zu diesem Verein. Abgemacht!', 'Ich gebe nach – das Projekt überzeugt mich.', 'Na schön – über ein paar Euro streite ich mich nicht.']);
    add('player', 'positive', ['Ich sehe uns schon zusammen – fehlt nur noch ein kleiner Schritt.', 'Mein Berater zückt schon den Kugelschreiber … aber noch nicht ganz.', 'Wir sind auf einem guten Weg, Trainer.']);
    add('player', 'skeptical', ['Ich hatte mir ehrlich gesagt mehr erhofft.', 'Mein Berater macht sich Notizen – kein gutes Zeichen.', 'Das muss ich erst mit meiner Familie besprechen. So eher nicht.']);
    add('player', 'angry', ['Dafür ziehe ich nicht mal die Schuhe an!', 'Mein Berater lacht – und zwar nicht aus Freude.']);
    add('player', 'quit', ['Ich glaube, wir passen nicht zusammen. Alles Gute.', 'Mein Berater hat schon den nächsten Termin. Tschüss.']);
    add('staff', 'happy', ['Ich bringe meine Pfeife schon morgen mit. Abgemacht!', 'Das passt perfekt – ich freue mich auf die Kabine.']);
    add('staff', 'concede', ['Okay, für das Projekt verzichte ich auf ein paar Euro.', 'Sie verhandeln hart – aber fair. Einverstanden.']);
    add('staff', 'positive', ['Wir sind fast da. Ein kleines Stück noch?', 'Die Aufgabe reizt mich – das Gehalt fast schon.']);
    add('staff', 'skeptical', ['Für das Geld bekommen Sie einen Praktikanten, keinen Experten.', 'Hm. Andere Vereine zahlen besser.']);
    add('sponsor', 'happy', ['Wir freuen uns auf eine erfolgreiche Partnerschaft!', 'Unsere Marketingabteilung jubelt – Deal!']);
    add('sponsor', 'concede', ['Gut, wir legen noch etwas drauf – Ihre Reichweite ist es wert.', 'Unser Vorstand hat zugestimmt. Sie sind ein harter Verhandler!']);
    add('sponsor', 'positive', ['Interessant. Wenn wir uns bei den Details einigen, sind wir dabei.', 'Unser Budget ist fast ausgereizt – fast.']);
    add('sponsor', 'skeptical', ['Unsere Marktforschung sieht das anders.', 'Für diese Summe bekommen wir woanders mehr Sichtbarkeit.']);
    add('seller', 'positive', ['Unser Präsident ist noch nicht ganz überzeugt. Ein bisschen mehr?', 'Wir verstehen Ihr Interesse – aber er ist uns etwas mehr wert.']);
    add('seller', 'skeptical', ['Für diesen Betrag geben wir nicht einmal den Zeugwart ab.', 'Der Sportdirektor hat gerade herzhaft gelacht.']);
})();
