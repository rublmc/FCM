## FC Manager 27 – Modulübersicht (v1.36.0)

Ladereihenfolge wie in `index.html`. `start.html` lädt nur `utils.js`, `storage.js`, `data.js`, `setup.js`.

| Datei | Inhalt | Zeilen |
|---|---|---:|
| utils.js | GEMEINSAME HILFSFUNKTIONEN (v1.24) | 78 |
| storage.js | SPEICHER (IndexedDB mit localStorage-Fallback) | 362 |
| settings.js | EINSTELLUNGEN, BILDSCHIRMSPERRE & ADMIN-ANSICHT | 302 |
| crowd.js | PUBLIKUMS-KLÄNGE (Synthese) | 508 |
| sound.js | SOUND (Web Audio, alle Klänge werden live erzeugt) | 661 |
| data.js | DATA & KONSTANTEN | 877 |
| engine.js | CORE ENGINE & NAVIGATION | 495 |
| world.js | WELT | 618 |
| negotiation.js | VERHANDLUNGEN (Spieler, Trainerstab, Sponsoren) | 387 |
| cups.js | POKAL & EUROPAPOKAL | 1217 |
| gameflow.js | SPIELABLAUF (v1.24) | 258 |
| life.js | VEREINSLEBEN | 466 |
| transfers.js | TRANSFERS (Fenster, Vorverträge, Verhandlung, Verkauf, KI-Transfermarkt) | 1424 |
| loans.js | AUSLEIHE (Leihe von anderen Vereinen & Verleihen eigener Spieler) | 795 |
| stadium.js | STADIONAUSBAU | 316 |
| stadium3d.js | STADIONANSICHT 3D (v1.21) | 433 |
| finance.js | FINANZEN (Buchung, TV-Geld, Kosten, KI-Vereinsfinanzen, Saisonbilanz) | 300 |
| staff.js | TRAINERSTAB (v1.24) | 197 |
| sponsors.js | SPONSOREN & STADIONNAME (v1.24) | 463 |
| grades.js | NOTEN, FORM & ZWISCHENZEUGNIS | 356 |
| interview.js | TRAINER-INTERVIEWS, PRÄSIDIUM & ÖFFENTLICHKEIT | 743 |
| coach.js | TRAINERVERTRAG | 261 |
| motivation.js | MOTIVATION 2.0 | 231 |
| skills.js | POSITIONEN & FÄHIGKEITEN (v1.20) | 308 |
| setpieces.js | STANDARDS, ELFMETERSCHÜTZEN & GEGNER-AUFSTELLUNG | 305 |
| training.js | TRAINING | 622 |
| trainer.js | TRAINER (Karriere, Stationen, Erfolge) & TITEL-FEIER | 380 |
| intl_data.js |  | 280 |
| intl.js | NATIONALMANNSCHAFTEN, EM & WM | 1503 |
| natlive.js | LÄNDERSPIELE LIVE (Aufstellung, Ticker, Wechsel für den Nationaltrainer) | 731 |
| calendar.js | KALENDER, SAISONVORBEREITUNG & WINTERPAUSE | 785 |
| league.js | LIGA, TABELLE & SAISONÜBERGANG | 1273 |
| liveticker_engine.js | LIVE-TICKER & MATCHDAY ENGINE | 2201 |
| liveticker_ui.js | LIVE-TICKER & KONFERENZ UI | 956 |
| texts.js | MEHR TEXTE & ABWECHSLUNG (v1.22) | 328 |
| agenda.js | TAGESKALENDER & TERMINE (v1.22) | 356 |
| squad.js | KADER, JUGEND, VERTRÄGE & SPIELERKARTE | 1145 |
| tactics.js | TAKTIK, SPIELFELD & WECHSEL | 849 |
| menu.js | HAUPTMENÜ (große Kacheln) | 62 |
| club.js | MANAGER-BÜRO (Übersicht, Postfach, Spielbericht, Finanzen) | 434 |

## Regeln für neuen Code
- Gemeinsame Hilfsfunktionen (Zufall mit Startwert, Hash, Poisson, Tabellen) stehen in `utils.js` – nicht neu schreiben.
- Reine Ansichts-Zustände (Reiter, Sortierung, aufgeklappte Karten) gehören ins Objekt `UI` in `data.js`, nicht in neue globale `let`-Variablen.
- Spieler wechseln den Verein nur über `movePlayerToClub()` (bzw. mit `clubIndexMove()`), damit der Spieler-Index aktuell bleibt.
- Farben in Inline-Styles über CSS-Variablen (`var(--ic-green)` usw., siehe Ende von `style.css`), damit das Windows-3.1-Design greift.
- Alle Module werden immer geladen: keine `typeof … === 'function'`-Abfragen für eigene Funktionen.

## Liga-Regeln (v1.26, `league.js`)
Die Tabelle `LEAGUE_RULES` legt je Liga-ID fest (Datenpakete können dieselben Felder in `leagues` setzen, die Tabelle hat Vorrang):
- `promo` – Aufsteiger je Staffel (Obergrenze)
- `releg` – Absteiger aus dieser Liga (sonst gleich `promo`)
- `playoff` – Gruppensieger steigen direkt auf, die übrigen Plätze werden in Aufstiegs-Play-offs (Platz 2–5) ausgespielt
- `champPlayoff` – Meister wird in Play-offs ermittelt (Anzahl Teilnehmer je Staffel), kein Auf-/Abstieg (MLS)

Zweite Mannschaften (`club.reserve`) steigen nicht auf und spielen nicht im Landespokal.
Play-offs werden am Saisonende still berechnet; das Ergebnis steht im Postfach.

## Positionen & Aufstellung (v1.27, `skills.js`)
- `applyPositionPenalty(r, p, slotPos)` – ein Abzug für ALLE Teams (eigener Verein, KI-Vereine, Nationalteams):
  Hauptposition voll • Nebenposition −0,3 • verwandte Position ×0,90 • fremde Position ×0,75 • Feldspieler im Tor / Torwart im Feld ×0,40.
- `prepLineupSquad()` + `assignFormationXI()` + `pickBestFormation()` – Elf nach Formation (knappe Positionen zuerst).
- KI-Vereine: `getAiLineup(clubId)` in `league.js` (Formation, Elf, Bank, Stärke) – dieselbe Elf zählt für die Stärke,
  die Torschützen, die Einsätze und wird im Live-Ticker unter 👀 GEGNER angezeigt.

## Länderspiele live (v1.27, `natlive.js`)
- Spiele der eigenen Nationalmannschaft aus Länderspielpausen landen in `GameState.intl.liveQueue` und werden vor dem
  nächsten Vereinsspiel live gespielt (▶ WEITER). Turnierspiele (EM/WM) starten über 🌍 NATIONALTEAM → Turnier.
- Ergebnisse verbucht `natFinishMatch()` (intl.js) – dieselbe Funktion wie bei simulierten Länderspielen.

## v1.28
- **System gegen System** (`skills.js`: `formationMatchup()`): kleiner Vorteil/Nachteil je Formationsduell (max. ±0,08).
  Rund 70 % der Computer-Trainer (Verein & Nation, fest je Saison) wählen ihr System gezielt gegen deins (`aiCounterTarget()` in league.js).
  Das gewählte System bleibt im Spiel fest (`liveMatchState.aiFormLock`); stellst du um, ändert sich der Effekt sofort.
- **Länderspiel live**: Ansprache vor dem Spiel & Kabinenansprache, Noten mit Spieler des Spiels, eigener Länderspiel-Notenschnitt
  (`p.intlGradeSum/intlGradeCount`), Form wird angepasst.
- **Positionen lernen** auch in der Nationalmannschaft (`learnPositionsFor()`, gemeinsamer Fortschritt `p.posProg`).

## v1.29
- **Länderspiele im normalen Live-Ticker** (`natlive.js`, Modus `'intl'`): vorübergehender Nationalmannschafts-Modus
  (`GameState.natCtx`, Pseudo-Vereine `NAT_xx`, eigene Taktik `GameState.intl.tactics`). Aufstellung in der normalen TAKTIK-Ansicht.
  Gespeichert wird immer der Vereinsstand (`natSaveView()` in engine.js).
- **Superstars** (`NAT_SUPERSTARS` in intl_data.js, `ensureSuperstars()`): reale Stärke & Nationalität; fehlende Stars als Auslandsprofis.
- **13 Formationen** (data.js) – auch Computer & Nationalteams.
- **Termine** (agenda.js): Gruppen Gespräche/Mannschaft/Fans/Verein; Transfer-, Stab-, Präsidiums- & Sponsorentermine; Fan-Termine der Saison.
- **Übersicht**: Handlungsbedarf (menu.js), Menü in Gruppen, Büro kompakt, Postfach-Filter & Wochen-Bündel (world.js), Finanzen-Ansicht,
  Kalender eingeklappt, MEINE DEALS, Sponsoren kompakt, ⚙️ im Kopf, KADER in der unteren Leiste.

## v1.30
- **Testspiele live** (`calendar.js`, Modus `'friendly'` in liveticker_engine.js): normaler Ticker, bis zu 11 Wechsel (`FRIENDLY_MAX_SUBS`),
  Heim/Auswärts/Trainingslager, wahlweise „nur Ergebnis“. Keine Tabelle, keine Sperren, kein Notenschnitt; Verletzungen & Müdigkeit zählen.
- **Mehrtägige Trainingslager** (`calendar.js`: `bookCamp()`, `GameState.preseason.camps` / `winterBreak.camps`): 3–21 Tage, Schwerpunkt
  (`CAMP_FOCUS`) & Intensität (`CAMP_INTENSITY`), Programm ersetzt taggenau das Training (training.js), Abschlussbericht. Alte Wochen-Buchungen werden übernommen.
- **Transfermarkt**: Namenssuche (ohne Akzente/Umlaute), Einzelpositionen, Alter, Stärke, Ablöse, Vertrag, Status, Liga, Land, Suche in allen Spielern.
- **Sponsoren ganzjährig**: anteilige Antrittsprämie, Formfaktor, ablaufende Angebote, Verlängerung, Kündigung mit Vertragsstrafe, Erfolgsprämien.
- **Trainerstab**: freie Stellen haben immer Bewerber; nach Entlassung/Vertragsende sofort neue Kandidaten; Abfindung nach Restlaufzeit.
- **Fehler**: Elfmeterschießen (Sudden Death), Doppel-Auswertung eines Spiels, Wiedereinwechslung, Überschreiben bezahlter Buchungen,
  fehlender Trainingstag pro Pausenwoche, feste „5 Wechsel“-Texte.

## v1.31
- **KI-Trainer** (league.js, liveticker_engine.js): Jeder Computer-Verein hat eine Spielphilosophie (`AI_COACH_STYLES`: Offensiv, Defensiv,
  Ballbesitz, Konter) mit Lieblingssystemen. Im Live-Spiel reagiert der Gegner (`liveAiCoachTick`): bei Rückstand offensiv, bei Führung defensiv,
  geplante und verletzungsbedingte Wechsel, frische Beine. Anzeige in Spielvorschau und Gegner-Aufstellung.
- **KI-Rotation**: KI-Spieler ermüden nach Spielen und erholen sich täglich (`applyAiMatchFatigue`, `recoverAiFitness`); müde Spieler werden zurückgestellt.
- **KI-Transfers**: Notverkäufe bei Schulden, keine Käufe verschuldeter Vereine, Talente-Einkäufe, Ersatz für alternde Stammspieler,
  Budget nach Tabellenlage, dünne Kader werden aufgefüllt.
- **Finanzlage** (finance.js): Stufen Solide / Im Minus / Angespannt / Kritisch. Bei „Kritisch“ Transfersperre (nur ablösefreie Spieler),
  Meldungen und Präsidiumsunruhe. `auditFinanceLedger()` prüft Kontostand gegen Buchhaltung.
- **Lagebericht** im Hauptmenü (menu.js): Tabelle + Form, Fitness/Ausfälle, Finanzen, Verhandlungen, nächste Termine, Nachrichten.
- **Monatskalender** (agenda.js): Umschalter 14 Tage / Monat, Blättern, Farben je Termintyp, Ergebnisse vergangener Spiele.

## v1.32
- **Kapitän** (neu: `captain.js`): Kapitän & Vize selbst bestimmen oder die Mannschaft abstimmen lassen (eine Wahl je Saisonhälfte,
  Stimmen je Spieler nach Charakter, Alter, Vereinstreue, Stammplatz). Binde „C“ auf dem Spielfeld, kleiner Stärkebonus
  (👑 Führungsspieler doppelt), Stimmungsfolgen bei Alleingang gegen das Votum oder beim Absetzen, Vize rückt bei Abgang nach,
  Unmut bei Kapitän auf der Bank, echter Kapitän stemmt den Pokal. `GameState.captain`.
- **Mega-Arena** (stadium3d.js): ab 100.000 Plätzen geschlossenes Oval mit drei Steilrängen, VIP-Glasband, Fassade in Vereinsfarben,
  umlaufendem Dach (falls ausgebaut) und Flutlichtkranz.
- **Interviews mit Nachfragen & Gedächtnis** (texts.js): Anschlussfragen auf bestimmte Antworten (max. 2 je Interview); die Presse merkt sich
  Siegankündigungen, Titel-/Aufstiegsansagen, Flirts mit anderen Vereinen, Schiri-Kritik (mögliche Geldstrafe) und Kapitänsentscheidungen
  gegen die Mannschaft und fragt später mit echten Zahlen nach. Gebrochene Versprechen kosten extra.
- **Fehler**: Stab-Kandidaten zeigten im Kalender den internen Kürzel („co“) statt der Rolle; Startbildschirm zeigte „v1.29.0“.

## v1.32.1 – Neue Stadionsounds
- **crowd.js komplett überarbeitet**: Stimmen mit Stimmlippen-Puls statt Sägezahn (weniger „Summen“), Zittern/Hauch, gleitende Vokale,
  **Stereo** mit Sitzplatz (links/rechts, nah/fern – ferne Stimmen dumpfer), großer Stereo-Stadionhall mit Echo der Gegentribüne,
  Klatschen mit eigenem Takt und Klang je Person, Fan-Trommel mit Oberton (Handy-Lautsprecher), Fanpfiffe, ferner Fanblock im Stimmungs-Bett.
  Neu: **Pfeifkonzert** (`jeers`) bei Roten Karten. Berechnung in kleinen Zeitscheiben (keine Ruckler).
- **sound.js**: Stereo-Puffer, Hall-Bus für Live-Klänge, neuer **Schiri-Pfiff** (Erbsen-Flattern, Atem, Anblas-Gleiter), Finger-Pfiffe mit Panorama,
  nach Toren stimmt die Kurve oft ein Lied an. Einstellungen: zusätzliche Hörproben „Pfeifkonzert“ und „Schiri“.

## v1.33 – Paket 1 (neu: `matchplan.js`)
- **Wochenplanung („Montag“)**: Vor der ersten Partie einer Woche (Mo–So) hält das Spiel an: Termine, Trainingsplan (Co/eigener),
  Belastung der Startelf, Warnungen (müde Spieler, Englische Woche, hohes Pressing bei wenig Kraft) und Rotationsvorschläge.
  Einstellung `weekPlan`: immer / nur bei Handlungsbedarf / Co-Trainer übernimmt (schont müde Spieler selbst).
- **Spielvorbereitung** vor jedem Pflichtspiel: Stärkevergleich, Gegneranalyse (Platz, Form, Trainertyp, erwartetes System,
  Schlüsselspieler, Tipp), eigene Lage, Pressing-Wahl, Rotation, „Co-Trainer stellt auf“. Einstellung `matchPrep`, `coLineup`.
  Ablauf: Wochenplanung → (Interview) → Spielvorbereitung → Ansprache → Anpfiff; kein doppeltes Interview.
- **Pressing** (`GameState.tactics.pressing`: low/mid/high) in TAKTIK, Spielvorbereitung und Live-Taktik.
- **Live-Kondition** (`liveTacticTick`): Ermüdung je Minute (Pressing, Ausrichtung, Einsatz, Hitze, Kondition, Dauerläufer),
  Stärkeabzug für beide Teams (`liveUserStaminaPenalty`, `liveOppStaminaPenalty`), KI-Wechsel bringen frische Beine,
  Ticker-Hinweise (😮‍💨/🥵, Co-Trainer-Tipp), Kondition auf dem Live-Spielfeld.
- **Sichtbare Taktik**: Ballgewinne (Statistik + Ticker), Ballbesitz-Verschiebung, mehr Chancen bei hohem Pressing –
  Lücken, wenn die Kraft fehlt.
- **Mini-Spielfeld & Druckleiste** im Live-Ticker (`buildLiveMiniPitchHtml`, `liveSceneRecord`): Ballweg bei Chancen/Toren.
- **Spielanalyse** (`buildMatchAnalysis`) beim Abpfiff und im Spielbericht: Torschüsse/Tore/Kondition je Viertelstunde,
  Ballgewinne, Systemduell, Umstellungen des Gegners, Begründungen und Fazit.

## v1.34 – Paket 2 (neu: `chronicle.js`)
- **Vereinschronik** (📜 CHRONIK im Menü, `GameState.chronicles[clubId]`): Saisonarchiv (Liga, Platz, Punkte, Tore, Auf-/Abstieg,
  Titel, Pokale, Torschützenkönig, Bester Spieler, Kapitän), ewige Bestenlisten (Rekordtorschützen, Rekordspieler – auch ehemalige),
  Vereinsrekorde (höchster Sieg/Niederlage, torreichstes Spiel, Zuschauerrekord, Serien, Rekordeinkauf/-verkauf), Vereinslegenden.
- **Geschichten** (automatisch erkannt): Joker-/Derbyheld (junger Einwechselspieler mit entscheidendem Tor), Last-Minute-Sieg,
  Hattrick, Comeback nach 0:2, Derbysieg, Siegesserien/Ungeschlagen-Serien, Debüt von Eigengewächsen, erstes Tor junger Spieler,
  Jubiläen (50./100./… Spiel, 25./50./… Tor), Star ohne Einsatzzeit spaltet die Kabine (Mitspieler −2 % Motivation), Titel/Auf-/Abstieg.
  Derby = gleiche Stadt im Vereinsnamen (gleiches Land, Farb-/Allerweltswörter ausgenommen).
- **Eingespieltheit** (`GameState.chemistry`, `p.chem`): Neuzugänge starten bei 30–45 % Eingewöhnung (Landsmann, Profi, Routinier
  schneller), steigen durch Einsätze, Testspiele (×1,3) und Training (Trainingslager ×2). Eingespielte Elf (Stabilität der Startelf)
  sinkt bei starker Rotation. Stärke: Eingewöhnung nur als Abzug, Eingespieltheit −0,09…+0,06; gesamt −0,25…+0,06.
  KI: Neuzugänge der letzten ~8 Wochen in der Startelf kosten je −0,02 (max. −0,12). Anzeige unter TAKTIK, Warnung in der Spielvorbereitung.

## v1.35 – Paket 3 (neu: `academy.js`)
- **Scouting**: Wissensstand je Spieler (unbekannt / beobachtet / gescoutet / genau). Unbekannte Spieler: Talent ❔, Charakter verdeckt,
  Potenzial-Spanne ±0,8 (Liga-Konkurrenz ±0,45, Scout-Bericht ±0,18, eigene/ehemalige Spieler exakt).
  Einzelauftrag „Beobachten lassen“ (Spielerkarte) und Suchaufträge (Position, Alter, Ablöse, Region) unter KADER → 🔭 SCOUT.
  Neuer Stab: 🔭 **Chefscout** (schneller, genauer, mehr Aufträge parallel). Bericht: Potenzial, Charakter, Rolle, Wechselbereitschaft, Gehalt, Empfehlung.
- **NLZ** Stufe 1–5 (`GameState.nlz`): Ausbau mit Bauzeit, monatliche Kosten, Jahrgangsgröße 4–8, Talentqualität und Potenzial,
  Entwicklungsbonus für Eigengewächse bis 21 J. Neuer Jahrgang zum Saisonwechsel (2 Talente unter 19 bleiben). Talente haben ein Potenzial (`pot`).
- **Weg zur Vereinslegende** auf der Spielerkarte (Spiele/Tore, Stufen bis 👑). Neue Legenden werden gefeiert (Chronik, Fans, Motivation).
- **KI-Kaderplanung**: Obergrenzen je Position (`AI_POS_CAP`) und für Topspieler je Mannschaftsteil, überzählige Spieler kommen eher auf die Transferliste.
- **Bankkredit** (`GameState.credit`): Rahmen nach Liga & Stadion, Zins nach Finanzlage, 1–4 Jahre, monatliche Annuität, vorzeitige Tilgung (+1 %).
- **Budgetvorgabe des Präsidiums** (`GameState.boardBudget`): Transferbudget netto + Gehaltsobergrenze je Saison, Warnungen,
  Hinweis vor teuren Angeboten, Abrechnung am Saisonende (Präsidiumsstimmung).

## v1.36 – Paket 4: Spieltags-Inszenierung & Nationalmannschaft
- **Inszenierung** (matchplan.js): Atmosphäre vor dem Anpfiff (Derby, Spitzenspiel, Titel-/Abstiegskampf, K.-o., Finale),
  Nachspielzeit-Anzeige, Schlussphase (80.), Druckphasen (kurz +8 % Torgefahr für das drückende Team), Tor-Einblendung
  auf dem Mini-Spielfeld, Last-Minute-Tore, Ausgleich, Spiel gedreht, VAR-Check (reine Spannung), Schlagzeile nach dem Abpfiff.
  Einstellung `dramaSlow`: knappe Schlussphase ab der 85. Minute langsamer (bei 2x/4x).
- **Nationalmannschaft – Detailprüfung**: 30 simulierte Turniere (15 EM, 15 WM) ohne Regelverstoß (Teilnehmerzahl, Gruppen,
  je 3 Gruppenspiele, beste Dritte, K.-o.-Baum, keine Gruppengegner im ersten K.-o.-Spiel, Sieger in jedem Spiel),
  Spielstand speichern/laden mitten im Turnier geprüft.
  Korrekturen: Gruppentabellen nach echten Regeln (UEFA/EM & Qualifikation: direkter Vergleich vor Tordifferenz; WM: Tordifferenz zuerst),
  Elfmeterschießen mit realistischem Ergebnis (statt immer 5:4 bzw. ohne Ergebnis), „n.V.“ und „i.E. 4:3“ in allen Ergebnislisten.
