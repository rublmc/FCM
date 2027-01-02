import {btn,escape as e} from './ui.js';
import {core} from './kernel.js';

const about=[
'Dein Verein. Deine Entscheidungen. Deine Karriere.',
'Übernimm die Verantwortung als Fußballmanager und führe deinen Verein durch die Höhen und Tiefen des professionellen Fußballs.',
'Gestalte deinen Kader, entwickle Talente, bestimme die Taktik, verhandle Verträge und Transfers und behalte die Finanzen sowie die Infrastruktur deines Vereins im Blick.',
'Erlebe eine dynamische Fußballwelt mit eigenständig handelnden Vereinen, nationalen und internationalen Wettbewerben sowie einer langfristigen Trainerkarriere.',
'Auch abseits des Spielfelds bestimmst du deinen eigenen Weg – mit Weiterbildungen, Privatvermögen, Immobilien und Investitionen.',
'Ob kleiner Traditionsverein oder internationaler Spitzenclub: Deine Entscheidungen prägen die Zukunft.',
'Fußball mit Leidenschaft, Realismus und strategischer Tiefe.',
'FC MANAGER 27 wird kontinuierlich weiterentwickelt. Der Fokus liegt auf Spielspaß, Realismus, langfristiger Motivation und einer intuitiven Bedienung.',
'Mit Leidenschaft für Fußball entwickelt.'
];
const chapters=[
['Deine erste Karriere','Start Datenbank Verein','Wähle „Neue Karriere“, dann eine Datenbank, Land und Verein. Prüfe vor dem Start, ob die gewünschte Liga enthalten ist. Willst du mit eigenen Daten spielen, importiere sie vorher. Eine laufende Karriere behält ihren bisherigen Kader.'],
['Managerzentrale und Schnellaktionen','Navigation Menü','Prüfe zuerst den nächsten Spieltermin und die dringenden Aufgaben. Das Menü führt zu allen Bereichen. Unter Einstellungen → Schnellaktionen kannst du sechs unterschiedliche Ziele speichern. Ein Schnellzugriff öffnet nur den Bereich und schließt keinen Vertrag ab.'],
['Aufgaben, Nachrichten und Erinnerungen','Büro Postfach Fristen','Im Büro findest du auch Aufgaben, die in der Zentrale keinen Platz hatten. Öffne eine Nachricht, um ihre Ursache und mögliche Antworten zu sehen. Gelesen bedeutet nicht erledigt. Passe die Intervalle unter Manager-Erinnerungen an. Die Fristen folgen der Spielzeit, Hinweise auf App-Updates dagegen nicht.'],
['Kader und Positionsstärke','Spieler Nebenposition Fitness','Öffne einen Spieler im Kader und vergleiche seine Positionen. Auf dem Feld zählt die Stärke für den zugewiesenen Platz. Verschiebe ihn probeweise und prüfe den Wert. ✓ zeigt die Hauptposition, ◇ eine Nebenposition und ! eine Fremdposition. Der Rahmen bewertet den Einsatzort. Fit. zeigt die gerundete Fitness, grün ab 90 %, gelb ab 75 %, orange ab 50 %, darunter rot.'],
['Aufstellung, Formation und Taktik','Kapitän Standards Bank','Lege in Taktik & Aufstellung zuerst die Formation fest. Besetze die elf Plätze und prüfe die zehn Plätze auf der Bank. Bank und Tribüne zeigen Position, Nummer, Name, Nebenpositionen, Stärke und Fitness. Beachte die Ausfallhinweise. Der Formationseditor erlaubt eigene Anordnungen. Prüfe danach taktische Einstellungen, Standards und Kapitän. Eine automatische Neuaufstellung kann deine Auswahl ersetzen.'],
['Spieltag und Liveticker','Konferenz Wechsel Halbzeit','Prüfe vor dem Anpfiff die Startelf und nutze bei Bedarf die Ansprache. Unter Aufstellungen siehst du die aktuelle Fitness und verfügbare Noten auch in der Halbzeit. Pausiere für einen Wechsel. Wähle im Live-Team den Spieler und seinen Ersatz bewusst, denn der Wechsel braucht keine weitere Bestätigung. Die Konferenz folgt dem Wettbewerb. Eine Livetabelle erscheint nur in passenden Phasen.'],
['Mannschaftstraining','Trainingsplan Entwicklung Belastung','Prüfe die Spielerwerte und bearbeite den Trainingsplan für die Mannschaft. Berücksichtige die Zeit bis zur nächsten Partie und plane Erholung ein. Ist der Plan noch passend, bestätige ihn bei der Erinnerung. Bloßes Öffnen genügt nicht.'],
['Jugend und Scouting','Talente NLZ Sichtung','Vergleiche im Jugendbereich Position, Entwicklungsstand und Bedarf der Profis. Prüfe vor der Förderung, ob Platz und Einsatzchancen bestehen. Scouting dient der Suche nach Spielern. Beachte laufende Aufträge und Kosten, bevor du erneut suchst.'],
['Transfers und Leihen','Kauf Verkauf Merkliste','Filtere den Transfermarkt und merke dir interessante Spieler. Vergleiche neben der Ablöse das Gehalt. Bei Leihen zählen Gebühr, Gehaltsanteil und gegebenenfalls Kaufoption. Prüfe die Registrierung beim aufnehmenden Verein, denn eine Einigung kann zunächst ein Vorvertrag sein. Es gibt zwei Modellfenster pro Jahr. Für die US-Liga gelten 2026 der 26. Januar bis 26. März und der 13. Juli bis 2. September. Bereits vereinbarte Wechsel behalten ihr Registrierungsdatum.'],
['Verträge verhandeln','Spieler Personal Trainer Sponsoren','Prüfe auslaufende Spielerverträge im Transfermarkt unter Verträge und Mitarbeiter unter Personal. Eine längere Bindung sichert Planung, verpflichtet aber auch zu künftigen Gehältern. Beachte bei Trainerangeboten die Ziele. Vergleiche bei Sponsoren feste Zahlungen und erfolgsabhängige Prämien getrennt.'],
['Vereinsfinanzen und Budgets','Kontostand Gehalt Buchungen','Der Kontostand zeigt das Vereinsgeld. Transferbudget und Gehaltsgrenze begrenzen verschiedene Entscheidungen. Prüfe unter Ausgaben und Gehälter, welche Verpflichtungen bleiben, wenn einmal eine Prämie ausfällt.'],
['Stadion und Infrastruktur','Wartung Ausbau Eintritt','Vergleiche Einnahmen und Auslastung vor dem Ausbau. Zusätzliche Plätze helfen erst bei entsprechender Nachfrage. Berücksichtige Bauzeit und laufende Kosten. Das optionale Stadionbild ändert weder Kapazität noch Ausbau.'],
['Personal und Co-Trainer','Delegation Rollen','Prüfe im Transfermarkt unter Personal, wer angestellt ist. Delegiere Aufstellung oder Rollen nur, wenn du das möchtest. Bei Abwesenheit oder Präsenztermin kann der Co-Trainer ausfallen. Kontrolliere dann selbst die Vorbereitung.'],
['Trainerkarriere und Nationalteam','Angebote Wechsel Rückkehr','Vergleiche bei Angeboten Verein, Ziel, Laufzeit und Gehalt. Ein Vereinswechsel ist zu Beginn der Vorbereitung möglich. Prüfe danach Termine und Kader. Bei einem Wechsel des Saisonrhythmus kann der erste Spielplan an die bisherige Spielzeit angepasst sein. Nach einem Abschluss im Dezember startet eine überjährige Liga erst im folgenden Sommer. Dabei kann eine längere Pause entstehen. Die bisherigen Stationen bleiben Teil deiner Karriere. Bei einer Doppelrolle prüfe vor Änderungen, ob du gerade die Nationalelf oder deinen Verein betreust.'],
['Weiterbildung und Qualifikationen','Lehrgang Sprache Kosten','Freiwillig. Unter Karriere & Bildung findest du Trainerlehrgänge und Sprachkurse. Prüfe Kosten und Termine vor der Anmeldung. Bei der Personalweiterbildung zahlt der Verein. Die Anmeldung allein bedeutet noch keinen erfolgreichen Abschluss.'],
['Kalender und Veranstaltungen','Termine Vertretung','Wechsle zwischen Monat, Woche und Terminen. Prüfe vor dem Fortschritt, ob ein Präsenztermin eine andere Aufgabe blockiert. Achte auf die angezeigte Vertretung und unterscheide einen vereinbarten von einem durchgeführten Fan-Termin.'],
['Stimmung im Verein','Fans Presse Präsidium','Beachte nach Begegnungen die Reaktionen im Büro. Eine Antwort in der Pressekonferenz kann bei Fans und Präsidium unterschiedlich ankommen. Prüfe die protokollierten Gründe, bevor du auf eine Stimmungsänderung reagierst.'],
['Persönliche Finanzen','Privatvermögen Kontoauszüge','Freiwillig. Dein persönliches Guthaben ist vom Vereinskonto getrennt. Prüfe private Ein- und Ausgänge in den Kontoauszügen. Plane nur mit verfügbarem Geld und berücksichtige bereits gebundene Beträge.'],
['Immobilien, Fahrzeuge und Luxus','Privatleben Eigentum','Freiwillig. Vergleiche im Privatvermögen Kaufpreis und angezeigte Folgekosten. Prüfe vor einem Verkauf das aktuelle Angebot. Ein hoher Kaufpreis garantiert keinen gleich hohen Erlös.'],
['Investitionen und Vereinsunterstützung','Aktien Depot Festgeld Spenden','Freiwillig. Vergleiche Kurs und Bestand im Depot. Kurse können fallen. Prüfe bei Festgeld die Bindung und bei „Verein unterstützen“ den Betrag vor der Bestätigung. Du kannst dich vollständig auf den Fußball konzentrieren.'],
['Wettbewerbe und Historie','Tabellen Pokal Statistiken Rekorde','Nutze Spielplan für kommende und Ergebnisse für gespielte Partien. Brasilien, USA und Norwegen beginnen im Kalenderjahr des zweiten Jahres der Saisonkennung. Die übrigen Standardprofile beginnen im Juli. Pausen variieren. Lange Ligen können mittwochs spielen. In den USA gibt es Meister-Playoffs. Die Welt rechnet gemeinsam ab, reale Sonderrunden und Pokale sind vereinfacht. Im Statistikzentrum kannst du Saisonarchiv und Rekorde vergleichen. Im Büro unter Berichte findest du die Entwicklung deiner Trainerstationen.'],
['Spielstände und Backups','JSON Export Import Kopie','Speichere die Karriere und wähle unter Spielstände „JSON-Backup“. Sichere die Datei außerhalb der App und bestätige erst nach dem Speichern. Importiere die JSON-Datei als eigene Kopie. Prüfe Verein und Datum, bevor du weiterspielst. Auch abgeschlossene Karrieren bleiben abgeschlossen. Sichere Medienpakete separat.'],
['Installation, Offline-Betrieb und Updates','iPhone Safari PWA','Öffne die Spieladresse online in Safari. Wähle Teilen → Zum Home-Bildschirm und starte über das Symbol. Prüfe in Einstellungen → Daten & Import → App & Offline, ob die Dateien bereit sind. Dort kannst du die Offline-Dateien erneut vorbereiten und manuell nach Updates suchen.','Bei einem Updatehinweis im Postfach kannst du später zurückkehren. Sichere zuerst ein JSON-Backup, beende laufende Partien und schließe andere Spielfenster. „Jetzt aktualisieren“ prüft die Dateien, speichert und startet bei Erfolg neu. Verschiedene TEST-Adressen haben getrennte Speicher. Verwende dort eine JSON-Kopie und installiere Pakete erneut.'],
['Vier Pakettypen importieren','Datenbank Grafik Wappen Stadion Sound','Wähle „Daten importieren“ auf dem Startbildschirm oder in den Einstellungen. Wähle den passenden Pakettyp und die ZIP-Datei. Eine Datenbank liefert die Grundlage für neue Karrieren. Grafiken, Stadionbilder und Ton ergänzen die Darstellung. Ohne passende Zuordnung bleibt die Standardansicht oder der einzelne Ton fehlt.','Sichere die alte ZIP-Datei vor dem Austausch. Importiere die neue Fassung desselben Typs und prüfe Name, Version und Warnungen. Teste mit einer Kopie. Eine andere Vereins-ID kann eine bisherige Zuordnung unbrauchbar machen.'],
['Eigene Importpakete erstellen','Musterpakete ZIP Manifest IDs','Lade unten das passende Muster herunter und entpacke es. Bearbeite die JSON-Dateien als UTF-8-Text. Markiere für das neue ZIP den Inhalt, nicht den umgebenden Ordner. manifest.json und die Einstiegsdatei müssen direkt oben liegen. Nutze Speichern oder Deflate ohne Passwort. Keine doppelten Schlüssel, Zusatzdateien oder Pfade mit .. verwenden.',
'Grenzen je ZIP: 192 MiB gepackt, 240 MiB entpackt, bis 4.000 Einträge, höchstens 40 MiB pro Datei. manifest.json bis 64 KiB, database.json bis 40 MiB, andere Einstiegsdateien bis 4 MiB.',
'Manifest: schemaVersion als Zahl 1, packageType und entryPoint wie unten, packageId als stabile ID, name mit 1–150 Zeichen, version etwa „1.0.0“ und compatibleGameVersions als Liste, im Muster ["4.9.1"], für diese Version ["4.9.2"]. Erhöhe beim Austausch die Paketversion. Trage nur geprüfte Spielversionen ein. Nutze für IDs 1–120 Zeichen aus A–Z, a–z, 0–9, Punkt, Unterstrich, Doppelpunkt und Bindestrich. Vermeide reservierte Schlüssel wie constructor.',
'Datenbank · database → database.json. Keine Medienordner. Die Objekte leagues und clubs verwenden die jeweilige id auch als Schlüssel. Gib der Liga name, country wie DE und tier ab 1. Verweise im Verein mit leagueId auf die Liga. Nutze name und ein numerisches budget. Die Liste players braucht pro Spieler eine eindeutige id, name, clubId oder den Wert free für Vereinslose, pos und rating als Zahl von 0 bis 10. Alter age, falls gesetzt, 14 bis 60. Positionen: TW, IV, LV, RV, DM, ZM, OM, LM, RM, LA, RA, ST. Behalte zunächst vollständige Kader und die Ligastruktur des Musters. Höchstens 250 Ligen, 5.000 Vereine und 90.000 Spieler. Prüfe bei einer neuen Karriere die Vereinsauswahl und den Kader.',
'Sound · sound → soundmap.json. Lege MP3 oder WAV unter audio/ ab. Pro Eintrag in sounds brauchst du id, name, file, category, event, enabled und pauseTicker. Die letzten beiden Werte sind true oder false. Beispiel für ein Heimtor: category „events“, event „goal“, side „home“. Übernimm bekannte Ereignisse aus dem Muster. Bis 2.000 Einträge. Optional volume 0–1, priority 0–100, cooldownMs 0–600000. Falls sha256 gesetzt ist, aktualisiere ihn nach jedem Dateitausch. Prüfe Warnungen zu ausgeschlossenen oder nicht unterstützten Zuordnungen und spiele ein passendes Ereignis ab.',
'Grafik · graphics → graphicsmap.json. Ordne im Objekt clubs der Vereins-ID neutral-0 den Pfad graphics/clubs/neutral.png zu. Verwende PNG, JPG, JPEG oder WebP bis 2 MiB je Datei. Die Schnittstelle kennt außerdem players unter graphics/players/ und stadiums unter graphics/stadiums/ (maximal 4096 × 4096). Ein Import garantiert keine Spielerporträts. Prüfe das Wappen bei der Vereinsauswahl. Beim Austausch können bisherige, im neuen Paket fehlende Wappen erhalten bleiben.',
'Stadion · stadiums → stadiums.json. Verwende als packageId genau fcm27-stadiums. Ordne im Objekt stadiums jeder Vereins-ID einen Eintrag mit path, width, height und sha256 zu. Nutze ausschließlich WebP unter stadiums/, bis 4096 × 4096 Pixel und 4 MiB je Bild, zusammen höchstens 128 MiB. Ermittle den SHA-256-Wert der fertigen Bilddatei, z. B. mit sha256sum, und übernimm alle 64 Hexzeichen. Prüfe Pixelmaße und Foto in der Zentrale des Vereins. Das Muster zeigt eine neutrale grüne Fläche.',
'Importiere jede ZIP einzeln über Daten importieren. Teste alle Muster mit dem ersten Verein der Musterdatenbank. Prüfe bei Fehlern Großschreibung, IDs, Dateityp, Pfade, Prüfsummen, Versionsliste und freien Speicher. Der Austausch erfolgt nach Prüfung. Sichere trotzdem die Originaldatei. Verwende ausschließlich eigene oder lizenzierte Daten und Medien. Beachte Urheber-, Marken-, Bild- und Musikrechte und veröffentliche keine privaten Inhalte.'],
['Häufige Fragen und Fehlerbehebung','FAQ Speicherplatz Netzwerk','Spielstand fehlt? Prüfe Adresse, installierte App und verwendeten Browser. TEST und LIVE teilen keine Karrieren. Lösche keine Browserdaten. Bei Speicherfehlern sichere nach Möglichkeit eine JSON-Kopie, schließe andere Fenster und prüfe freien Gerätespeicher.','Kein Ton? Prüfe Gerätestummschaltung, Lautstärke, Soundkategorie und Paketwarnungen. Bei einzelnen WAV-Dateien kann der Browser die Ersatzwiedergabe verweigern. Bei einem abgebrochenen Update stelle die Verbindung wieder her und prüfe erneut unter App & Offline.']
];
const paragraphs=parts=>parts.map(text=>'<p>'+e(text)+'</p>').join('');
const label=()=>e(core.release);
export function info(show){
 show('FC MANAGER 27','<strong>'+label()+'</strong>'+paragraphs(about));
}
export function help(show){
 let query='';
 function list(){
  show('Hilfe & Benutzerhandbuch','<small>'+label()+'</small><label class="field">Handbuch durchsuchen<input type="search" autocomplete="off"></label><div class="setup" id="chapters"></div>');
  const root=document.querySelector('#dialog-body'),search=root.querySelector('input'),out=root.querySelector('#chapters');
  function filter(){
   query=search.value;
   const words=query.toLowerCase().trim().split(/\s+/);
   out.replaceChildren();
   chapters.forEach(([title,...body],index)=>{
    const text=[title,...body].join(' ').toLowerCase();
    if(!words.every(word=>text.includes(word)))return;
    const button=document.createElement('button');
    button.type='button';button.textContent=(index+1)+'. '+title;
    button.onclick=()=>{
     show(title,btn('Zur Kapitelübersicht','manual-list')+paragraphs(body.slice(1))+(index===24?samples():''));
     document.querySelector('[data-action=manual-list]').onclick=list;
    };
    out.append(button);
   });
   if(!out.childElementCount)out.textContent='Kein Treffer. Versuche ein anderes Stichwort.';
  }
  search.value=query;search.oninput=filter;filter();
 }
 list();
}
function samples(){
 return '<strong>Musterpakete · Online-Download</strong>'+['Datenbank','Sound','Grafik','Stadion'].map(name=>
  '<a class="button sample" download href="./muster-v4901/FCM_Muster_'+name+'.zip">'+name+' herunterladen (.zip)</a>').join('');
}
