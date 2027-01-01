const lines=[
'Mein Fahrrad hat einen Platten. Ich arbeite am Plan B für die Anreise.',
'Der Schlüsseldienst kommt gleich. Meine Taktikmappe liegt leider auch noch drinnen.',
'Elternsprechtag. Heute bekomme ich die Noten.',
'Der Installateur sucht ein Leck. Ich helfe bei der Raumdeckung.',
'Mein Hund hat die Leine versteckt. Er hält das wohl für ein Auswärtsspiel.',
'Ich sitze beim Zahnarzt. Die Mauer hält hoffentlich.',
'Ich warte auf einen Handwerker. Anpfiff irgendwann zwischen sieben und achtzehn Uhr.',
'Die Kita ist geschlossen. Ich leite heute die U3.',
'Mein Auto streikt. Die Batterie braucht eine längere Regenerationsphase.',
'Ich habe mich ausgesperrt. Die Tür steht defensiv hervorragend.',
'Der Bus hat die Haltestelle ausgelassen. Ich stand eindeutig frei.',
'Die Waschmaschine flutet die Küche. Ich muss erst den Platz trockenlegen.',
'Mein Rücken hat beim Schuheanziehen abgepfiffen.',
'Mein Kater sitzt beim Tierarzt. Er verweigert die Auswechslung aus der Transportbox.',
'Das Garagentor klemmt. Mein Auto steht im Abseits.',
'Die Brille ist beim Putzen zerbrochen. Ohne sie erkenne ich gerade nur die Grundordnung.',
'Ich begleite meine Tochter zur Fahrprüfung. Bitte heute keine Diskussion über rote Karten.',
'Ein Wasserrohr ist geplatzt. Heute spiele ich zu Hause auf nassem Rasen.',
'Der Fahrradschlüssel ist abgebrochen. Die Manndeckung am Radständer ist perfekt.',
'Der Schornsteinfeger braucht Zugang zum Dach. Für die Standards bin ich heute zu hoch positioniert.',
'Der Strom ist weg. Ich warte auf den Elektriker und eine zündende Idee.',
'Ich habe mir beim Niesen den Nacken verrenkt. Schulterblick fällt aus.',
'Der Zug steht auf freier Strecke. Laut Durchsage spielen wir auf Zeit.',
'Mein Sohn braucht eine Begleitung zum Schulausflug. Der Kader hat 28 Köpfe.',
'Meine Kontaktlinse ist verschwunden. Ich beginne mit der Bodenanalyse.',
'Ich stecke im Aufzug fest. Die Viererkette hier drin steht ziemlich eng.',
'Die neue Küche wird geliefert. Ich muss die Aufstellung vor Ort klären.',
'Ich warte beim Bürgeramt. Nummer 94, aktuell läuft die 17.',
'Mein Hund hat sich in einer Hecke festgespielt. Ich muss ihn herauscoachen.',
'Die Heizung ist ausgefallen. Heute geht es daheim ums Aufwärmen.',
'Meine Tochter hat ihren ersten Schultag. Ich bin für die große Tüte zuständig.',
'Beim Umzug meiner Mutter fehlt ein Mann. Ich bin kurzfristig für den Schrank nominiert.',
'Meine Stimme ist weg. Der Arzt hat mir sogar das Flüstern von Anweisungen verboten.',
'Ein Ast liegt quer vor der Einfahrt. Ich brauche einen robusten Abräumer.',
'Ich bin mit dem falschen Zug gefahren. Die Rückfahrt ist schon organisiert.',
'Meine Krone ist raus. Der Zahnarzt spricht von einem schwierigen Wiederaufbau.',
'Der Herd lässt sich nicht mehr abschalten. Ich bleibe bis der Techniker da ist.',
'Mein Kaninchen ist ausgebüxt. Die Nachbarn helfen beim Pressing.',
'Die Werkstatt hat den falschen Reifen bestellt. Auf drei Rädern wird mir der Weg zu riskant.',
'Ein Wespennest blockiert die Haustür. Gegen so viele Gegenspieler warte ich auf Verstärkung.'
];
export function absence(g,iso,hash){
 const co=g.staff?.co;
 if(!co)return null;
 const n=hash(['co',g.activeClubId,co.id||co.name,iso].join('/'))>>>0;
 if(n%1000>=10)return null;
 const i=(n>>>12)%lines.length;
 return {iso,id:co.id||co.name,i,text:lines[i]};
}
export const reason=i=>lines[i%lines.length];
