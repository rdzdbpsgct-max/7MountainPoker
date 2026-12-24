import type { Language } from '../i18n/translations';

// --- Types ---

interface LocalizedText {
  de: string;
  en: string;
}

export interface HelpItem {
  title: LocalizedText;
  body: LocalizedText;
}

export interface HelpSection {
  id: string;
  icon: string;
  title: LocalizedText;
  description: LocalizedText;
  items: HelpItem[];
}

export interface FaqEntry {
  question: LocalizedText;
  answer: LocalizedText;
}

export interface ShortcutEntry {
  key: string;
  label: LocalizedText;
  context: 'game' | 'all';
}

// --- Helper ---

export function matchesSearch(text: LocalizedText, query: string, language: Language): boolean {
  return text[language].toLowerCase().includes(query);
}

export function filterSections(sections: HelpSection[], query: string, language: Language): HelpSection[] {
  if (!query) return sections;
  const q = query.toLowerCase();
  return sections
    .map((section) => {
      // Section title/desc match → keep whole section
      if (matchesSearch(section.title, q, language) || matchesSearch(section.description, q, language)) {
        return section;
      }
      // Filter items
      const filtered = section.items.filter(
        (item) => matchesSearch(item.title, q, language) || matchesSearch(item.body, q, language),
      );
      return filtered.length > 0 ? { ...section, items: filtered } : null;
    })
    .filter((s): s is HelpSection => s !== null);
}

export function filterFaq(entries: FaqEntry[], query: string, language: Language): FaqEntry[] {
  if (!query) return entries;
  const q = query.toLowerCase();
  return entries.filter(
    (e) => matchesSearch(e.question, q, language) || matchesSearch(e.answer, q, language),
  );
}

// --- Data ---

export const helpSections: HelpSection[] = [
  {
    id: 'getting-started',
    icon: '\uD83D\uDE80',
    title: { de: 'Erste Schritte', en: 'Getting Started' },
    description: { de: 'Turnier einrichten und starten', en: 'Set up and start a tournament' },
    items: [
      {
        title: { de: 'Setup-Wizard', en: 'Setup Wizard' },
        body: {
          de: 'Wähle „Sofort-Timer“ für die Uhr allein oder „Spielabend“ für Runden ohne Geld. Für ein klassisches Turnier wähle beim ersten Besuch „Mit 8 Platzhaltern starten“ für eine Runde mit 10 € Startgeld und 20.000 Chips pro Person. Die Uhr wartet auf dein Startsignal. Mit „Weiter zum Einrichten“ kannst du Spielerzahl, Startgeld, Währung, Chips und Blindgeschwindigkeit selbst wählen. Du kannst den Assistenten auch überspringen.',
          en: 'Choose “Instant clock” for the timer alone or “Game night” for rounds without money. For a classic tournament, choose “Start with 8 placeholder players” on your first visit for a €10 buy-in and 20,000 chips per player. The clock waits for you to start it. Choose “Next, customize” to set the player count, buy-in, currency, chips and blind speed. You can also skip the wizard.',
        },
      },
      {
        title: { de: 'Schnellstart ohne Liga', en: 'Quick start outside a league' },
        body: {
          de: 'Tippe bei der gewünschten Vorlage auf „Direkt starten“, stelle die Spielerzahl ein und tippe auf „Los!“. So beginnst du eine eigene Runde mit Platzhaltern wie „Spieler 1“. Die Runde zählt für keine Liga. Beim Wechsel der Setup-Reiter bleibt die gewählte Spielerzahl erhalten.',
          en: 'Tap “Quick Start” for the preset you want, choose the player count and tap “Go!”. This starts a separate game with placeholder names such as “Player 1”. It does not count towards a league. Switching setup tabs keeps your selected player count.',
        },
      },
      {
        title: { de: 'Turnier einrichten', en: 'Customize the tournament' },
        body: {
          de: 'Unter „Individuell einrichten“ führt dich „Nächster Schritt“ zum ersten Punkt, der noch fehlt. Trage Namen ein und lege Startgeld, Blinds und Auszahlungen fest. Prüfe in der Übersicht freie Plätze, Kassenbetrag, Auszahlung und aktive Sonderregeln. Tippe auf die Meldung zu einem doppelten Namen oder einer ungültigen Auszahlung. Die App öffnet das passende Eingabefeld. Druck, Blindstruktur als CSV und QR-Code für die Installation findest du unten in der Übersicht.',
          en: 'Under “Customize setup”, choose “Next step” to jump to the first issue. Enter names and set the buy-in, blinds and payouts. Review available seats, the opening cash box, payouts and active rules. Select a duplicate name or payout warning to jump to the input. Expand the tools at the bottom of the overview to print, export blinds as CSV or show the installation QR code.',
        },
      },
      {
        title: { de: 'Eingaben auf dem Handy und am Laptop', en: 'Entering data on phones and laptops' },
        body: {
          de: 'Du kannst das Gerät beim Bearbeiten eines Namens oder Betrags drehen. Bei wenig Höhe scrollst du im offenen Dialog bis zu den Aktionen. Mit Tab und Umschalt+Tab wechselst du zwischen Feldern und Schaltflächen. Drücke Esc, um den Dialog zu schließen. Bereits bestätigte Buchungen bleiben bestehen.',
          en: 'You can rotate your device while editing a name or amount. If space is tight, scroll inside the dialog to reach its actions. Use Tab and Shift+Tab to move between controls. Press Esc to close the dialog. Confirmed payments stay recorded.',
        },
      },
      {
        title: { de: 'Turnier starten', en: 'Start Tournament' },
        body: {
          de: 'Für den Start brauchst du mindestens zwei Spieler mit unterschiedlichen Namen. Unter „Kasse zum Start“ siehst du, wie viel du inklusive Bountys einsammeln musst. Hausgebühr und Zuschüsse fließen in den angezeigten Preispool ein. Tippe auf „Turnier starten“.',
          en: 'You need at least two players with distinct names. Check “Opening cash box” for the total to collect including bounty fees. The prize pool reflects house fees and contributions. Tap “Start tournament”.',
        },
      },
      {
        title: { de: 'Vorlagen & Presets', en: 'Templates & Presets' },
        body: {
          de: 'Wähle unter „Schnellstart“ Turbo, Standard oder Deep Stack. Tippe auf den Namen der Vorlage, um mit deiner Spielerliste und der gewählten Liga weiterzuplanen. Eigene Vorlagen kannst du speichern und als JSON-Datei übertragen.',
          en: 'Choose Turbo, Standard or Deep Stack under “Quick Start”. Tap the preset name to keep your roster and selected league. Save custom templates and transfer them as JSON files.',
        },
      },
      {
        title: { de: 'Spielstand fortsetzen', en: 'Resume a saved game' },
        body: {
          de: 'Öffne dieselbe Adresse im selben Browserprofil. Unter „Basis“ siehst du den gespeicherten Abschnitt, die Restzeit und die Zahl der noch aktiven Spieler. „Fortsetzen“ oben öffnet die Runde mit angehaltener Uhr. Lief die Uhr zuletzt, kannst du im Hinweis auch die verstrichene Zeit einrechnen. Du kannst daneben eine neue Runde vorbereiten. Brich das Ersetzen des Spielstands ab, um das bisherige Turnier zu behalten.',
          en: 'Open the same address in the same browser profile. Basics shows the saved stage, time left and active player count. “Resume” in the header opens the game with the clock paused. If it was running, the recovery notice also lets you count elapsed time. You can prepare a new game alongside it. Cancel the replacement prompt to keep the saved tournament.',
        },
      },
      {
        title: { de: '7MPX-Link teilen', en: 'Share a 7MPX link' },
        body: {
          de: 'Wähle bei einer Vorlage, im Ergebnis oder in der Ligatabelle „7MPX-Link“. Füge den kopierten Link in eine Nachricht an die gewünschten Empfänger ein. Der Link enthält die geteilten Daten. Auch wer einen weitergeleiteten Link öffnet, kann sie lesen. Für die Übertragung eines laufenden Turniers brauchst du die Datensicherung.',
          en: 'Choose “7MPX link” on a template, in the results or in the league standings. Paste the copied link into a message to the intended recipients. The link contains the shared data. Anyone who receives a forwarded copy can also read it. To transfer a game in progress, use a backup.',
        },
      },
      {
        title: { de: 'Einführung wiederholen', en: 'Revisit the introduction' },
        body: {
          de: 'Öffne in der Einrichtung „Weitere Funktionen“ und wähle „Einführungstour starten“. Auf dem Handy führt die Tour auch zum Menü für weitere Funktionen. Ohne laufenden Spielstand kannst du über „Setup-Wizard starten“ den Assistenten erneut aufrufen. Sichere einen Entwurf vorab als Vorlage, wenn du ihn behalten möchtest.',
          en: 'In setup, open “More” and choose “Start guided tour”. On a phone, the tour also points to the menu for more options. When there is no saved game to resume, choose “Start setup wizard” to run the wizard again. Save any draft you want to keep as a template first.',
        },
      },
    ],
  },
  {
    id: 'game-night',
    icon: '♠️',
    title: { de: "Spielabend ohne Geld", en: "Game night without money" },
    description: { de: "Gäste einladen, Plätze vergeben und mehrere Runden am selben Abend spielen", en: "Invite guests, assign seats and play several rounds in one night" },
    items: [
      {
        title: { de: "Einstieg und Bedienung", en: "Getting around" },
        body: {
          de: "Wähle im Assistenten oder unter „Basis“ den „Spielabend“. Zum Ausprobieren öffnest du „Runde“ → „Demo ansehen“. Unter „Kurz erklärt“ findest du die Reihenfolge der Pokerhände. In „Bedienung“ kannst du Sprache und Darstellung ändern. „Einfach“ zeigt vier Reiter und bündelt Chipkoffer, TV und Geräte unter „Mehr Funktionen“. „Erweitert“ zeigt alle Reiter direkt. Die Ansicht „Turnierleitung“ hält Tischfreigaben und Rundeninfos offen.",
          en: "Choose “Game night” in the wizard or under “Basics”. To try it out, open “Round” → “Watch demo”. See “Quick guide” for poker hand rankings. Under “Controls”, change the language and appearance. “Simple” shows four tabs and groups the chip case, TV and devices under “More tools”. “Advanced” shows all tabs directly. “Director” keeps table confirmations and round details open.",
        },
      },
      {
        title: { de: "Termin und Einladung", en: "Date and invitation" },
        body: {
          de: "Trage unter „Planen“ Titel, Termin, Ort, Dauer und Hausregeln ein. Prüfe „Vorschau der Einladung“, bevor du „Einladung teilen“ wählst. Mit einem Termin kannst du über „Kalenderdatei laden“ eine ICS-Datei für deinen Kalender herunterladen. Für monatliche Treffen am 29., 30. oder 31. gilt in kürzeren Monaten der letzte Tag. Danach gilt wieder der gewählte Tag. Wöchentliche und monatliche Wiederholungen und die Erinnerung zwei Stunden vorher hängen von der Kalender-App ab.",
          en: "Under “Plan”, enter the title, date, location, duration and house rules. Check “Invitation preview” before choosing “Share invitation”. Set a date to use “Download calendar file” and import the ICS file into your calendar. Monthly events on the 29th, 30th or 31st fall on the last day of shorter months, then return to the original day. Weekly and monthly repeats and the two-hour reminder depend on the calendar app.",
        },
      },
      {
        title: { de: "Gästeliste und Teams", en: "Guest list and teams" },
        body: {
          de: "Trenne Namen mit Komma oder Zeilenumbruch und wähle „Als Zusagen eintragen“. Du kannst auch „Namen aus der Einrichtung“ oder „Stammgäste auswählen“ nutzen. Die Liste fasst 192 Gäste mit eindeutigen Namen bis 40 Zeichen. Vergib für eine gemeinsame Teamwertung denselben Teamnamen. Nutze über mehrere Abende dieselben Namen, damit die Wertung zusammenpasst.",
          en: "Separate names with commas or line breaks and choose “Add as attending”. You can also use “Names from setup” or “Choose regulars”. The list holds 192 guests with unique names up to 40 characters. Give teammates the same team name. Use consistent names across nights so the standings combine correctly.",
        },
      },
      {
        title: { de: "Check-in und Warteliste", en: "Check-in and waiting list" },
        body: {
          de: "Stelle „Verfügbare Plätze“ auf 2 bis 96. „Zugesagt“ und „Anwesend“ zählen in Listenreihenfolge. Weitere Zusagen warten, bis ein Platz frei wird. Wer nach einer Absage oder „Vielleicht“ zusagt, kommt ans Ende. Mit „Nur Anwesende setzen“ zählen ausschließlich als „Anwesend“ markierte Personen. Änderungen während einer Runde gelten für die nächste Runde.",
          en: "Set “Available seats” to 2–96. “Going” and “Checked in” count in list order. Extra players wait for a seat to open. Anyone changing from “Declined” or “Maybe” to attending joins the end of the list. With “Seat checked-in players only”, only “Checked in” counts. Changes during play apply to the next round.",
        },
      },
      {
        title: { de: "Eine Runde starten", en: "Starting a round" },
        body: {
          de: "Wähle mit mindestens zwei gesetzten Personen „Runde vorbereiten“. Bei leerer Gästeliste kannst du unter „Runde“ mit Platzhaltern spielen. Prüfe Format und Startchips. Wähle bei Bedarf „Sitzreihenfolge auslosen“, „Zeitplan & Blinds“ oder „Chipkoffer prüfen“. „Runde starten“ setzt die Uhr auf Level 1 und berücksichtigt einen noch ausstehenden Starttermin der Uhr.",
          en: "With at least two seated players, select “Set up round”. If the guest list is empty, use placeholders under “Round”. Check the format and starting stack. Optionally select “Shuffle seats”, “Schedule & blinds” or “Check chip case”. “Start round” resets the clock to level 1 and respects a pending automatic clock start.",
        },
      },
      {
        title: { de: "Spielstand und nächster Termin", en: "Saving and planning the next night" },
        body: {
          de: "Der Spielabend bleibt in diesem Browser auf diesem Gerät gespeichert. Bei einem Fehler wähle „Speichern wiederholen“. „Zur Einrichtung“ pausiert die Uhr und trennt Geräte. Über „Spielabend öffnen“ kehrst du zur laufenden Runde zurück. Nach dem Abschluss stellt „Planen“ → „Neuen Abend planen“ die Antworten auf „Vielleicht“, setzt die Uhr zurück und rückt bei Wiederholung den Termin vor. Das Rundenarchiv bleibt erhalten.",
          en: "Game night is saved in this browser on this device. If a save fails, select “Retry save”. “Back to setup” pauses the clock and disconnects devices. Use “Open game night” to return to a round in progress. After finishing, select “Plan” → “Plan a new night” to reset replies to “Maybe”, reset the clock and advance a recurring date. The round archive stays intact.",
        },
      },
    ],
  },
  {
    id: 'night-clock',
    icon: '⏱️',
    title: { de: "Sofort-Timer und Zeitplan", en: "Instant clock and schedule" },
    description: { de: "Mit einem Klick starten oder Blinds, Pausen und Zielzeit selbst planen", en: "Start in one tap or plan your own blinds, breaks and finish time" },
    items: [
      {
        title: { de: "Ohne Einrichtung starten", en: "Start without setup" },
        body: {
          de: "„Sofort-Timer“ im Assistenten oder unter „Basis“ startet die zuletzt verwendete Spielabend-Uhr oder setzt sie fort. Du brauchst keine Namen. Bei aktiver Runde oder laufender Uhr öffnet „Uhr öffnen“ den vorhandenen Stand. Wechsle im Spielabend zu „Uhr“, um die verbleibende Zeit, die nächsten Blinds und die nächste Pause abzulesen.",
          en: "“Instant clock” in the wizard or under “Basics” starts or resumes the last game night clock. No names are required. If a round or clock is active, “Open clock” shows its current state. In game night, select “Clock” to see the time left, next blinds and next break.",
        },
      },
      {
        title: { de: "Uhr bedienen", en: "Clock controls" },
        body: {
          de: "Mit „Anhalten“ und „Los“ pausierst du die Uhr und setzt sie fort. „Zurück“ und „Weiter“ springen zum Anfang der benachbarten Stufe. −1′ und +1′ korrigieren nur die aktuelle Restzeit. Wähle Vollbild oder unter „Ton beim Levelwechsel“ zwischen „Ohne Ton“, „Signalton“ und „Sprachansagen“. Lass die App für hörbare Hinweise im Vordergrund.",
          en: "Select “Pause” or “Start” to pause or resume. “Back” and “Next” jump to the beginning of the adjacent stage. −1′ and +1′ adjust only the current time left. Use fullscreen or set “Level change sound” to “Muted”, “Alert tone” or “Voice Announcements”. Keep the app in the foreground to hear alerts.",
        },
      },
      {
        title: { de: "Struktur vor dem Start", en: "Structure before starting" },
        body: {
          de: "Öffne „Uhr“ → „Zeitplan & Blinds“. Wähle „Schnell“, „Normal“ oder „Langsam“. Unter „Level und Pausen bearbeiten“ kannst du Blinds, Ante und Dauer in Sekunden ändern oder Stufen hinzufügen und entfernen. Plane höchstens 60 Abschnitte und beginne und ende mit einem Spiellevel. „Uhr zurücksetzen“ bringt dich bei Bedarf wieder zum ersten Level und füllt die Zeitbanken auf. Im laufenden Zeitturnier ist diese Funktion gesperrt.",
          en: "Open “Clock” → “Schedule & blinds”. Select “Fast”, “Normal” or “Slow”. Under “Edit levels and breaks”, change blinds, ante and length in seconds, or add and remove stages. Use up to 60 stages, starting and ending with a playing level. If needed, “Reset clock” returns to level 1 and refills time banks. Resetting is unavailable during a timed tournament.",
        },
      },
      {
        title: { de: "Start-Countdown und Essenspause", en: "Start countdown and meal break" },
        body: {
          de: "Lege vor dem Start eine Dauer oder „Zieluhrzeit“ fest. „Feste Pause um“ ersetzt dann alle anderen Pausen. Gib ihre Länge in Minuten an. „Automatischer Start um“ startet nach dem Countdown, unabhängig vom Einladungstermin. Alle Uhrzeiten beziehen sich auf die nächste passende Uhrzeit vor Ort, auch nach Mitternacht. Prüfe „Vorschau“ und wähle „Zeitplan übernehmen“. Mit „Start absagen“ stoppst du den Countdown.",
          en: "Before starting, enter a duration or “Target finish time”. “Fixed break at” then replaces all other breaks. Enter its length in minutes. “Automatic start at” starts play after a countdown, independently of the invitation date. Times use the next applicable local time, including after midnight. Check “Preview” and select “Apply schedule”. Use “Cancel start” to stop the countdown.",
        },
      },
      {
        title: { de: "Verspätung aufholen", en: "Getting back on schedule" },
        body: {
          de: "Nach dem Start zeigt die Uhr das voraussichtliche Planende an. Öffne „Zeitplan & Blinds“ und trage eine neue Zieluhrzeit ein oder wähle „Kommende Level wieder auf die Zielzeit abstimmen“. Prüfe die Vorschau und bestätige. Nur kommende Level werden neu berechnet. Pausendauern bleiben erhalten. Für die Anpassung braucht jeder Abschnitt mindestens 30 Sekunden. Bei einem Levelwechsel prüfst du die Vorschau erneut.",
          en: "Once play starts, the clock shows the projected finish. Open “Schedule & blinds” and set a new finish time or choose “Realign future levels with the target”. Review the preview and confirm. Only future levels are recalculated. Break lengths stay the same. Allow at least 30 seconds per stage. If the level changes, review the preview again.",
        },
      },
      {
        title: { de: "Entscheidungsuhr und Zeitbank", en: "Shot clock and time bank" },
        body: {
          de: "Öffne „Uhr“ → „Entscheidungsuhr & Zeitbank“. Wähle eine Person und „30 Sekunden starten“. Während die Frist läuft, gibt „+15 s“ Zeit aus dem persönlichen Vorrat von 60 Sekunden pro Runde hinzu. Ohne Namen gibt es eine gemeinsame Zeitbank. „Frist aufheben“ beendet die Entscheidungsuhr. Auch nach Ablauf entscheidet ihr am Tisch, wie die Hand weitergeht.",
          en: "Open “Clock” → “Shot clock & time bank”. Choose a player and select “Start 30 seconds”. While it runs, tap “+15 s” to spend time from that player’s 60-second allowance per round. Without names, the table shares one bank. “Cancel shot clock” ends the countdown. If time runs out, the table decides how play continues.",
        },
      },
    ],
  },
  {
    id: 'chip-cases',
    icon: '🧮',
    title: { de: "Chipkoffer und Reserven", en: "Chip cases and reserves" },
    description: { de: "Mit dem tatsächlichen Bestand gleich große Stacks vorbereiten", en: "Build identical stacks from the chips you own" },
    items: [
      {
        title: { de: "Koffer einrichten und speichern", en: "Set up and save a case" },
        body: {
          de: "Wähle im Spielabend „Mehr Funktionen“ → „Chipkoffer“ oder im klassischen Turnier „Struktur“ → „Chip-Werte“ → „Chipkoffer“. Starte mit „Muster laden“ oder gib einen eigenen Namen ein. Erfasse bis zu zehn Farben mit unterschiedlichen ganzzahligen Werten und bis zu 9.999 Chips je Wert. „Koffer speichern“ legt bis zu 20 Koffer lokal ab. Wähle einen gespeicherten Koffer zum Aktualisieren oder Löschen.",
          en: "In game night, choose “More tools” → “Chip case”. In a classic tournament, go to “Structure” → “Chip Values” → “Chip case”. Use “Load sample” or enter your own name. Add up to ten colours with distinct whole-number values and up to 9,999 chips per value. “Save case” stores up to 20 cases locally. Select a saved case to update or delete it.",
        },
      },
      {
        title: { de: "Startstacks packen", en: "Prepare stacks" },
        body: {
          de: "Gib 2 bis 96 Personen, 0 bis 96 Extra-Einstiege und einen Startstack von 1 bis 250.000 ein. Die App sucht für jede Person und jeden reservierten Einstieg dieselbe exakte Stückelung. Ist das unmöglich, prüfe einen angebotenen kleineren Stack oder reduziere die Anzahl der Personen oder Reserven. Reserven sind eine Planungshilfe und melden niemanden an.",
          en: "Enter 2–96 players, 0–96 extra entries and a starting stack of 1–250,000. The app looks for the same exact chip mix for every player and reserved entry. If that is impossible, review any smaller stack offered or reduce the player count or reserves. Planning extra stacks does not register anyone.",
        },
      },
      {
        title: { de: "Chipwechsel, Übernahme und Ausdruck", en: "Colour-up, applying and printing" },
        body: {
          de: "Prüfe für den ersten Chipwechsel, ob die übrigen Chips des nächsten Werts reichen. Die Rechnung umfasst die Reserve und rundet den Gesamtbedarf auf. Bei passender Teilnehmerzahl kannst du die Anzahl der Startchips übernehmen. Die Blindstruktur bleibt unverändert. Im laufenden Spielabend gilt der Stack für die nächste Runde. „Verteilung drucken“ öffnet ein Druckfenster.",
          en: "For the first colour-up, check the remaining stock of the next denomination. The estimate includes reserves and rounds up the total required. Match the player count to apply the starting stack. The blind structure stays unchanged. During an active game night round, the stack applies to the next round. “Print allocation” opens a print window.",
        },
      },
    ],
  },
  {
    id: 'night-rounds',
    icon: '🃏',
    title: { de: "Spielabend mit sieben Formaten", en: "Seven game night formats" },
    description: { de: "Unter „Runde“ → „Turnierformat“ legst du vor dem Start die Regeln fest", en: "Before starting, set your rules under “Round” → “Tournament format”" },
    items: [
      {
        title: { de: "Freizeit nach Platzierung", en: "Casual play by finish order" },
        body: {
          de: "Wähle „Freizeit · Platzierung“ und spielt bis zur letzten Person. Für ein Spiel ganz ohne Punkte wählst du bei der Formatwahl „Nur Platzierung“. Mit „Standardpunkte“ setzt du die Punkte für die ersten sieben Plätze auf 10, 7, 5, 4, 3, 2 und 1. Prüfe nach einem Formatwechsel auch die übrigen Bonusfelder.",
          en: "Choose “Casual · Finish order” and play down to the last player. To play without points, select “Places only” by the format selector. “Standard scoring” resets points for the top seven places to 10, 7, 5, 4, 3, 2 and 1. Check other bonus settings after switching formats.",
        },
      },
      {
        title: { de: "Punkte-KO und Mystery-Punkte", en: "Knockout points and mystery points" },
        body: {
          de: "Im „Punkte-KO“ vergibst du mindestens einen Punkt für jeden K. o. Bei „Mystery-Punkte“ passt du unter „Lose mit Punkten“ den verdeckten Vorrat an. Pro K. o. zieht die App ein Los, bis der Vorrat leer ist. Dann mischt sie neu. Wer einen K. o. korrigiert, behält die Ziehung an dieser Stelle.",
          en: "For “Knockout points”, set at least one point per knockout. For “Mystery points”, customise the hidden pool under “Point tickets”. Each knockout draws one ticket. Once the pool runs out it is reshuffled. Correcting a knockout keeps the draw for that step.",
        },
      },
      {
        title: { de: "Heads-up-Baum und Shootout mit Finale", en: "Heads-up bracket and shootout with final" },
        body: {
          de: "Im „Heads-up-Baum“ spielen Paare in Listen- oder Losreihenfolge. Freilose sind in der ersten Runde möglich. Tippe beim Sieger auf „Gewonnen“. Beim „Shootout mit Finale“ wähle 2 bis 10 Plätze pro Tisch. Die App verteilt die Personen möglichst gleichmäßig. Die Tischsieger kommen weiter, sobald alle Tische der Stufe fertig sind. Die Platzierung folgt der Reihenfolge des Ausscheidens.",
          en: "In “Heads-up bracket”, pairs play in list or shuffled order. First-round byes are possible. Tap “Winner” next to the player who won. For “Shootout with final”, set 2–10 seats per table. Players are spread as evenly as possible. Table winners advance once all tables in the stage finish. Places follow elimination order.",
        },
      },
      {
        title: { de: "Qualifikation", en: "Qualifier" },
        body: {
          de: "Stelle „Gewonnene Startplätze“ auf mindestens einen Platz und weniger als die Teilnehmerzahl. Sobald nur noch entsprechend viele Personen übrig sind, haben sie ihren Startplatz sicher. Spielt bis zum Sieg weiter und prüft das Ergebnis. Die App markiert die Qualifizierten in der Wertung.",
          en: "Set “Qualifying seats” to at least one and fewer than the number of players. Once the remaining field fits those seats, everyone left has qualified. Play on to the winner and review the result. The scores identify qualifying players.",
        },
      },
      {
        title: { de: "Zeitturnier und Chipzählung", en: "Timed tournament and chip count" },
        body: {
          de: "Setze „Zeitlimit in Minuten“ auf 1 bis 1.440. Die Dauer der Kalendereinladung bleibt gleich. Geplante Pausen zählen mit, manuelle Unterbrechungen halten das Limit an. Endet der Blindplan früher, bleiben die letzten Blinds bestehen. Spielt die letzte Hand zu Ende. Mit „Letzte Hand nachtragen“ kannst du noch ein Ausscheiden erfassen oder korrigieren. Wähle anschließend „Zur Chipzählung“. Bei einer Änderung musst du die Chips neu zählen. Trage unter „Runde“ für alle Verbliebenen ganze Chipstände ein, auch null. „Rest eintragen“ füllt das letzte offene Feld aus. Die Summe muss allen ausgegebenen Chips entsprechen. Löse Gleichstände mit den Pfeilen und markiere „Stichentscheid bestätigt“. Wähle „Ergebnis prüfen“. Nach dem Neuladen bleiben Chipstände und Reihenfolge erhalten. Bestätige den Stichentscheid erneut.",
          en: "Set “Time limit in minutes” to 1–1,440. The calendar invitation keeps its own duration. Scheduled breaks count, manual pauses suspend the limit. If the blind schedule ends first, the last blinds stay in effect. Finish the last hand when time expires. Choose “Record final hand” to add or correct an elimination, then “Back to chip count”. Changes require a fresh count. Under “Round”, enter whole chip counts for all remaining players, including zero stacks. “Use remainder” fills the last empty field. The sum must equal all chips issued. Use the arrows to resolve ties, select “Tie-break confirmed”, then “Review result”. Reloading keeps the counts and their order. Confirm any tie-break again.",
        },
      },
      {
        title: { de: "Sachpreise, Titelverteidigung und Last Longer", en: "Prizes, defending champion and Last Longer" },
        body: {
          de: "Unter „Punkte, Sachpreise und Bonus“ kannst du je Platz Punkte und einen Sachpreis eintragen. Mit „Platz ergänzen“ legst du weitere Ränge an. Vergib bei Bedarf Punkte für Teilnahme und K. o. sowie einen Bonus für das Ausschalten des Titelverteidigers. Spielt der letzte Sieger wieder mit, steht „Titelverteidiger übernehmen“ bereit. Unter „Last Longer · Nebenwertung“ wählst du mindestens zwei Personen aus. Wer davon am weitesten kommt, gewinnt die Nebenwertung.",
          en: "Under “Points, prizes and bonuses”, assign points and a prize to each position. Use “Add place” for more ranks. Optionally award points for participation and knockouts, plus a bonus for eliminating the defending champion. If the last winner plays again, select “Use previous winner”. Under “Last Longer · Side contest”, choose at least two players. The one who finishes highest wins the side contest.",
        },
      },
      {
        title: { de: "Ausscheiden festhalten und korrigieren", en: "Recording and correcting eliminations" },
        body: {
          de: "Tippe unter „Runde“ bei der ausgeschiedenen Person auf „Raus“, prüfe „K. o. durch“ und tippe auf „K. o. bestätigen“. Kontrolliere „Punktedetails“ und „Verlauf der Runde“. Bis zum Abschluss kannst du „Letzten K. o. zurücknehmen“. Prüfe auch den vorläufigen Sieg und wähle „Ergebnis bestätigen und Runde beenden“. „Runde verwerfen“ beendet nur die laufende Runde ohne Eintrag im Archiv.",
          en: "Under “Round”, tap “Out” beside the eliminated player, check “Knocked out by” and choose “Confirm knockout”. Check “Point breakdown” and “Round history”. Use “Undo last knockout” before confirming the result. Review the provisional winner, then select “Confirm result and finish round”. “Discard round” ends only the current round without archiving it.",
        },
      },
      {
        title: { de: "Hand für Hand im Spielabend", en: "Hand for hand in game night" },
        body: {
          de: "Öffne bei mehreren Tischen „Runde“ → „Hand für Hand“. Markiere jeden fertigen Tisch oder lass ihn am gekoppelten Gerät bestätigen. Tische mit nur einer Person sind ausgenommen. Prüfe alle Meldungen und tippe auf „Nächste Hand freigeben“. Nach Änderungen am Spielfeld prüfst du die Tische neu. Die Uhr bedienst du im Spielabend separat.",
          en: "With multiple tables, open “Round” → “Hand for hand”. Mark each finished table or have it confirm from a paired device. Skip tables with only one player. Check all reports and select “Release next hand”. Recheck tables after changes to the field. Game night clock controls are independent of these confirmations.",
        },
      },
    ],
  },
  {
    id: 'night-results',
    icon: '🏆',
    title: { de: "Wertung, Archiv und Liga", en: "Standings, archive and league" },
    description: { de: "Einen Spielabend auswerten, Ergebnisse teilen und Runden nachspielen", en: "Review a game night, share results and replay rounds" },
    items: [
      {
        title: { de: "Runden und Teams vergleichen", en: "Comparing rounds and teams" },
        body: {
          de: "Öffne „Wertung“. „Dieser Abend“ zeigt eine laufende Runde zusätzlich als vorläufige Wertung. Wer noch spielt, erhält darin die bereits sicheren Platzpunkte. Bei einer einzelnen Runde mit „Nur Platzierung“ gilt die Reihenfolge im Ergebnis. Für bestätigte Runden kannst du auch „Diesen Monat“, „Diese Saison“ oder „Alle Abende“ wählen. Für die Saison trägst du unter „Planen“ → „Saison oder Gruppe“ denselben Namen ein. Sonst entscheiden Punkte, Siege, K. o. und die beste Platzierung in dieser Reihenfolge. Bei Gleichstand teilen sich die Beteiligten den Rang. Teammitglieder sammeln gemeinsam Punkte.",
          en: "Open “Scores”. “This night” also shows provisional scores during a round, including guaranteed place points for remaining players. A single “Places only” round uses finish order. For confirmed rounds, choose “This month”, “Current season” or “All nights”. To group a season, use the same name under “Plan” → “Season or group”. Other rankings use points, wins, knockouts and best finish, in that order. Tied players share a rank. Team members pool their points.",
        },
      },
      {
        title: { de: "Pokale und Export", en: "Trophies and exports" },
        body: {
          de: "Die „Pokalsammlung“ zeigt Rundensiege und bei passenden Ergebnissen die meisten K. o. und Siegesserien. Mit „Wertung teilen“ gibst du die bestätigte Einzelwertung als Text weiter. „Ergebnisbild laden“ zeigt bis zu zehn Namen. „Tabelle als CSV“ exportiert die gesamte Einzelwertung des gewählten Zeitraums. Prüfe vor dem Teilen, welche Namen und Ergebnisse sichtbar sind.",
          en: "The “Trophy cabinet” shows round victories and, where applicable, the most knockouts and winning streaks. “Share standings” shares confirmed individual scores as text. “Download results image” includes up to ten names. “Standings as CSV” exports the full individual standings for the selected period. Review names and scores before sharing.",
        },
      },
      {
        title: { de: "Runde nachspielen oder weiterspielen", en: "Replay or keep playing" },
        body: {
          de: "Wähle unter „Wertung“ → „Rundenarchiv“ die gewünschte Runde. Mit „Wiedergabe starten“ oder dem Schieberegler verfolgst du Start, einzelne K. o. und bestätigtes Ergebnis. Der Spielstand bleibt unverändert. „Nächste Runde“ bereitet eine weitere Runde für denselben Abend vor.",
          en: "Under “Scores” → “Round archive”, select a round. Use “Start playback” or the slider to follow the start, each elimination and the confirmed result. Playback leaves the saved result unchanged. “Next round” sets up another round for the same night.",
        },
      },
      {
        title: { de: "Als Ligaspieltag übernehmen", en: "Recording a league game" },
        body: {
          de: "Wenn bereits eine Liga angelegt ist, wähle unter dem Rundenarchiv „Liga auswählen“ und „In eine Liga übernehmen“. Prüfe die Ziel-Liga vor der Bestätigung. Jede Runde lässt sich einmal als Spieltag ohne Geldbeträge in die aktive Saison übernehmen. Für die Platzierung gelten die Ligapunkte. Teilnahme-, K.-o.- und Titelboni der Runde kommen dazu.",
          en: "If you already have a league, use “Choose league” below the archive and select “Record in a league”. Check the league before confirming. Each round can be recorded once as a game without money in the active season. League points apply to finishing positions. Participation, knockout and champion bonuses from the round are added.",
        },
      },
    ],
  },
  {
    id: 'night-devices',
    icon: '📺',
    title: { de: "Spielabend auf TV und Handy", en: "Game night on TV and phones" },
    description: { de: "Einen gemeinsamen Bildschirm nutzen oder bis zu 16 Geräte einzeln freigeben", en: "Use a shared screen or approve up to 16 individual devices" },
    items: [
      {
        title: { de: "TV-Anzeige auf dem eigenen Gerät", en: "TV display on your device" },
        body: {
          de: "Öffne „Mehr Funktionen“ → „TV-Anzeige“. Wähle „Auf diesem Gerät zeigen“ oder „TV-Fenster öffnen“ und verschiebe das Fenster auf den angeschlossenen Bildschirm. Erlaube bei Bedarf Pop-ups. Wähle dort „Willkommen“, „Uhr & Wertung“, „Nur die Uhr“, „Tischplan“ oder „Siegerehrung“. Ein „Hinweis auf dem TV“ erscheint ebenfalls im Bild. Mit „TV-Übertragung beenden“ stoppst du die Fensterübertragung.",
          en: "Open “More tools” → “TV display”. Choose “Show on this device” or select “Open TV window” and move it to the connected screen. Allow pop-ups if needed. Select “Welcome”, “Clock and scores”, “Clock only”, “Table layout” or “Awards”. A “Message on TV” is visible on the screen as well. Choose “Stop TV broadcast” to stop sending to the separate window.",
        },
      },
      {
        title: { de: "Spielerportal online verbinden", en: "Connect the player portal online" },
        body: {
          de: "Wähle im Spielabend „Mehr Funktionen“ → „Geräte“ → „Portal online öffnen“. Lass die App offen. Teile den QR-Code oder nutze „Einladungslink kopieren“. Am Handy wählst du „Mit Spielabend verbinden“. Vergleiche beide Codes am Hauptgerät, wähle die Rolle und tippe nur bei Übereinstimmung auf „Freigeben“. PeerJS vermittelt die Verbindung über das Internet. WebRTC kann deine IP-Adresse an die Gegenseite übermitteln.",
          en: "In game night, choose “More tools” → “Devices” → “Open portal online”. Keep the app open. Share the QR code or choose “Copy invitation link”. On the phone, tap “Join game night”. Compare the codes on both devices, assign a role and select “Approve” only if they match. PeerJS sets up the connection over the internet. WebRTC may share your IP address with the other device.",
        },
      },
      {
        title: { de: "Gast und persönlicher Platz", en: "Guest and personal seat" },
        body: {
          de: "„Gast“ sieht Uhr, Blinds und Spielerzahl und kann mit einem Namen zu- oder absagen oder „Vielleicht“ wählen. Ordne „Mein Platz“ nur der zugehörigen Person zu. Sie sieht zusätzlich den eigenen Platz und ihre verfügbare Wertung. Antworten prüfst du unter „Geräte“ und wählst „Übernehmen“ oder lehnst sie ab. Achte auf gleiche Namen, damit du keine fremde Antwort änderst.",
          en: "A “Guest” sees the clock, blinds and player count and can enter a name to accept, decline or reply “Maybe”. Assign “My seat” only to the matching player. It also shows their personal seat and score when available. Under “Devices”, check each reply and choose “Accept” or decline it. Check matching names to avoid changing someone else’s reply.",
        },
      },
      {
        title: { de: "Tisch und Zeitassistenz", en: "Table and timekeeper" },
        body: {
          de: "„Tisch“ meldet die aktuelle Hand für den zugeordneten Tisch als beendet. Die Freigabe der nächsten Hand bleibt am Hauptgerät unter „Runde“. „Zeitassistenz“ darf die Uhr starten und pausieren. Während eines Start-Countdowns und nach Ablauf ist diese Bedienung gesperrt. Nutze auf dem Handy die Ansicht „Spielabend“ für die Bedienelemente.",
          en: "“Table” reports the current hand as finished for its assigned table. The host releases the next hand under “Round”. “Timekeeper” can start and pause the clock. These controls are unavailable during a scheduled countdown and after time expires. Use the “Game night” view on the phone to access the controls.",
        },
      },
      {
        title: { de: "Freigaben begrenzen und beenden", en: "Limit or end access" },
        body: {
          de: "„Titel und Termin teilen“ und „Tageswertung mit Namen teilen“ sind anfangs ausgeschaltet. Aktiviere sie nur, wenn alle freigegebenen Geräte diese Daten sehen dürfen. Bei geteilter Wertung steht zusätzlich „Tageswertung“ am Handy bereit. „Widerrufen“ trennt ein Gerät. Mit „Portal schließen und alle trennen“ beendest du die Sitzung. Öffne das Portal erneut für einen neuen Einladungslink.",
          en: "“Share title and date” and “Share named standings” are off by default. Turn them on only if all approved devices may see this information. Sharing scores also adds a “Standings” view on the phone. “Revoke” disconnects one device. Choose “Close portal and disconnect all” to end the session. Reopen the portal to get a new invitation link.",
        },
      },
    ],
  },
  {
    id: 'home-night',
    icon: '🏠',
    title: { de: "Heimrunde mit acht Personen", en: "Home game for eight" },
    description: { de: "Vom ersten Entwurf bis zur Abrechnung am Handy.", en: "From your first draft to settling up on a phone." },
    items: [
      {
        title: { de: "1. Die Runde vorbereiten", en: "1. Prepare the game" },
        body: {
          de: 'Wähle unter „Basis“ den Namen der Standardvorlage und lass die Liga leer. Stelle 10 € Startgeld ein. Wähle unter „Spieler“ acht Stammgäste oder füge acht verschiedene Namen ein. Prüfe vor dem Ersetzen der Liste, ob Gäste fehlen. Für einen Probelauf kannst du den Schnellstart mit Platzhaltern verwenden.',
          en: 'Under “Basics”, tap the Standard preset name and leave the league empty. Set the buy-in to €10. Under “Players”, select eight regulars or paste eight distinct names. Check for missing guests before replacing the list. Use Quick Start with placeholder names for a practice run.',
        },
      },
      {
        title: { de: "2. Die Beträge prüfen", en: "2. Check the amounts" },
        body: {
          de: "Wähle unter Struktur drei Auszahlungen mit 50, 30 und 20 Prozent. Ohne Gebühren, Zuschüsse, Bountys oder Nachkäufe ergeben acht Einsätze 80 € für die Kasse und den Preispool. Prüfe die Beträge von 40 €, 24 € und 16 € vor dem Start.",
          en: "Under Structure, set three payouts of 50, 30 and 20 percent. With no fees, added money, bounties or rebuys, eight entries bring in €80 and fund an €80 prize pool. Check the three payouts of €40, €24 and €16 before starting.",
        },
      },
      {
        title: { de: '3. Die Vorlage merken', en: '3. Save a favorite' },
        body: {
          de: 'Öffne vor dem Start „Vorlagen“, auf kleinen Bildschirmen unter „Weitere Funktionen“. Speichere die Einstellungen als „Freitagsrunde“ und tippe auf den Stern. Wähle die Vorlage unter „Basis“ im Bereich „Wieder spielen“. Prüfe Namen, Einsätze und Regeln. „Turnier starten“ öffnet die Uhr. Um leere Namen zu ergänzen oder die Aufteilung zu ändern, wähle „Entwurf laden“. Die Vorschau zeigt die Auszahlungen nach Platz.',
          en: 'Before starting, open “Templates”, under “More” on small screens. Save the settings as “Friday game” and tap the star. Next time, open the favorite under “Play again” in “Basics”. Check names, fees and rules. “Start Tournament” opens the clock. Choose “Load draft” to fill in missing names or change the split. The preview shows payouts in place order.',
        },
      },
      {
        title: { de: "4. Am Handy spielen", en: "4. Run the game on a phone" },
        body: {
          de: 'Starte oder pausiere die Uhr in der mobilen Leiste. Tippe auf die offenen Beträge und markiere vollständig bar bezahlte Einstiege. Bei einer Teilzahlung öffne die Kasse. Beim letzten „Raus“ prüfst du am Hauptgerät die beiden Plätze. „Ausscheiden zurücknehmen“ lässt beide im Spiel. Erst „Turnier abschließen“ speichert das Ergebnis und gegebenenfalls den Ligaspieltag. Prüfe bei einer Fehlermeldung die Speicherung, bevor du den Dialog schließt.',
          en: 'Start or pause the timer from the mobile bar. Tap the outstanding amount and mark entries paid in full in cash. Use the ledger for partial payments. After the last “Out”, check both places on the host. Choose “Undo elimination” to keep both players in the game. “Finish tournament” records the result and any league game day. If an error appears, verify that the result was saved before closing the dialog.',
        },
      },
      {
        title: { de: "5. Den Abend abschließen", en: "5. Settle up" },
        body: {
          de: "Prüfe am Ende die Zahlungen. Bei vollständiger Einzahlung zahlt die Kasse die drei Gewinne aus. Ohne vorherige Zahlungen kannst du die direkten Überweisungen verwenden. Bestätige nur tatsächlich gezahlte Gewinne. Teile das Ergebnis und sichere die Daten.",
          en: "Review payments at the end. If everyone has paid in full, pay the three prizes from the cash box. If nobody has paid, you can use direct transfers. Confirm prizes only after payment. Share the result and back up your data.",
        },
      },
    ],
  },
  {
    id: 'director-guide',
    icon: '🧾',
    title: { de: "Turnierleitung am Spielabend", en: "Running a tournament" },
    description: { de: "Unter „Spieler“ → „Turnierleitung“ findest du Kasse, Anmeldung, Tischwechsel und Ausnahmen für Hand für Hand.", en: "Open “Players” → “Tournament director” for the ledger, registration, seating and hand-for-hand exceptions." },
    items: [
      {
        title: { de: "1. Plätze und Warteliste", en: "1. Seats and waiting list" },
        body: {
          de: 'Wähle vor dem Start unter „Spieler“ 20, 48 oder 96 Plätze. 48 ist der Standard. Bei 24 Personen ohne Sitzplan entstehen drei Achtertische. Aktiviere unter „Struktur“ die Nachmeldung. Öffne im Spiel die Turnierleitung und übernimm unter „Anmeldung“ Namen aus der ersten CSV-Spalte oder aus einer Liste. Wer wartet, hat noch keinen Sitz und keinen fälligen Einsatz. Wähle „Platz prüfen“. Kontrolliere Namen, Tisch, Platz, Stack und Betrag. Setze das Häkchen für Barzahlung nur bei Geldeingang. Bestätige dann die Aufnahme.',
          en: 'Before starting, choose 20, 48 or 96 seats under “Players”. The default is 48. With 24 players and no seating plan, the app creates three tables of eight. Enable late registration under “Structure”. During play, open the tournament director and select “Registration”. Import names from the first CSV column or paste a list. Players on the waiting list have no seat or fee due. Preview the seat and check the name, table, seat, stack and amount. Tick the cash box only if you received the money. Confirm admission.',
        },
      },
      {
        title: { de: "2. Zahlungen buchen", en: "2. Record payments" },
        body: {
          de: "Suche in der Kasse nach Name, Tisch oder Platz und prüfe den Einstieg. Beim Wechsel der Person wird ein angefangener Betrag gelöscht. Bei 10 € Einsatz buchst du zum Beispiel zuerst 6 € bar, dann 4 € unbar. Vergleiche den Bargeldbestand mit den Scheinen und Münzen. Drucke den Beleg nach dem Speichern. Beim Wechsel zwischen Kasse, Anmeldung und Tischen bleiben Suche und Scrollposition pro Bereich erhalten. Über die Taste neben der Überschrift kannst du die Uhr anhalten oder fortsetzen.",
          en: "Search the ledger by name, table or seat and check the entry. Switching players clears an unfinished amount. For a €10 entry, try recording €6 in cash followed by €4 digitally. Compare expected cash with the physical cash. Print the receipt after saving. Ledger, Registration and Tables each remember your search and scroll position. Use the button next to the heading to pause or resume the timer.",
        },
      },
      {
        title: { de: "3. Fehler korrigieren", en: "3. Fix a mistake" },
        body: {
          de: "Wähle „Storno“ an der falschen Buchung. Prüfe Nummer, Name, Betrag und Zahlungsart. Stornierst du nur die 4 €, bleiben 6 € bezahlt und 4 € offen. Der Stornobeleg verweist auf das Original. Geld, das du tatsächlich zurückzahlst, buchst du als Rückgabe. Um alle Zahlungen eines vollständig bezahlten Einstiegs aufzuheben, tippe am Hauptgerät in der Spielerliste auf den bezahlten Betrag und bestätige den Gesamtstorno. Geldbuchungen und bestätigte Aufnahmen leeren die Rückgängig-Liste.",
          en: "Choose Reversal on the incorrect payment. Check the number, name, amount and method. Reversing just the €4 leaves €6 paid and €4 due. The reversal receipt references the original. Record money actually returned as a refund. To clear all payments for a fully paid entry, tap its paid amount in the player list on the host and confirm the full reversal. Payments and confirmed admissions reset undo history.",
        },
      },
      {
        title: { de: "4. Plätze wechseln", en: "4. Move players" },
        body: {
          de: "Pausiere die Uhr. Prüfe unter Tische vor einer Auflösung oder dem Finaltisch die Wege der Spieler. Drucke bei Bedarf Sitzkarten. Kontrolliere nach jedem Wechsel Button, Blinds und offene Handbestätigungen erneut.",
          en: "Pause the timer. Under Tables, review player moves before breaking a table or forming the final table. Print seat cards as needed. Recheck the button, blinds and pending hand confirmations after each move.",
        },
      },
      {
        title: { de: "5. Hand für Hand", en: "5. Hand for hand" },
        body: {
          de: "Aktiviere bei mehreren belegten Tischen Hand für Hand. Bestätige direkt bei der Uhr jeden Tisch, der die Hand beendet hat. Warte bei einer offenen Hand. Unter „Turnierleitung“ → „Regeln“ kannst du eine Ausnahme begründen. Sie gilt nur für diese Hand und bleibt im privaten Protokoll. Starte die Uhr anschließend selbst.",
          en: "With several occupied tables, enable hand-for-hand play. At the clock, confirm each table as it completes the hand. Wait if one is still playing. Under “Tournament director” → “Rules”, record a reason for an exception. It applies to this hand only and stays in the private log. Restart the timer yourself.",
        },
      },
    ],
  },
  {
    id: 'monthly-league',
    icon: '📅',
    title: { de: "Monatsliga und Saisonfinale", en: "Monthly league and season final" },
    description: { de: "Ein Beispiel mit zwölf Spieltagen, zwei Streichergebnissen und zwei Finalplätzen.", en: "An example with twelve game days, two dropped results and two finalists." },
    items: [
      {
        title: { de: "1. Die Saison festlegen", en: "1. Set up the season" },
        body: {
          de: 'Lege eine Liga und unter „Liga-Einstellungen“ eine Saison an. Tippe auf den Saisonnamen, um die Saison auszuwählen. Mit Esc im Feld für eine neue Saison verwirfst du nur diesen Entwurf. Wähle die Punkte je Platz, die Mindestteilnahme und zwei Qualifikationsplätze. Sollen nur die zehn besten Ergebnisse zählen, trage 10 ein. Prüfe die Reihenfolge der Kriterien bei Gleichstand und wähle „Einstellungen speichern“.',
          en: 'Create a league and add a season under “League Settings”. Tap the season name to select it. Press Esc in the new season field to discard just that draft. Set points per place, minimum participation and two qualifying spots. To count the best ten results, enter 10. Review the order of the tie-breakers, then choose “Save Settings”.',
        },
      },
      {
        title: { de: "2. Den nächsten Spieltag starten", en: "2. Start the next game day" },
        body: {
          de: "Wähle im Setup die Liga, richte Blinds, Einsätze und Auszahlung ein und speichere die Einstellungen für diese Liga. Schließe das erste Turnier ab. Wähle danach unter Basis „Nächster Spieltag“. Prüfe die letzte Besetzung und die Regeln. Fehlen Ligavorgaben, weist die Vorschau auf Standardwerte hin. Starte direkt oder lade den Entwurf, um Gäste zu ergänzen. Der neue Entwurf startet ohne alte Zahlungen und Sitzplätze.",
          en: "Select the league in setup, choose blinds, stakes and payouts, then save settings for this league. Finish the first tournament. Next time, select “Next game day” under Basics. Check the previous roster and rules. The preview tells you when it uses standard values because the league has no saved settings. Start directly or load the draft to add guests. The new draft starts without old payments or seat assignments.",
        },
      },
      {
        title: { de: "3. Die Qualifikation prüfen", en: "3. Check qualification" },
        body: {
          de: "Wähle in der Ligatabelle die Saison. Prüfe die mit Q markierten Personen. Das Sieg-Szenario zeigt einen zusätzlichen Sieg einer Person, während alle anderen aussetzen. Die gespeicherten Spieltage bleiben unverändert.",
          en: "Select the season in the league standings. Check the players marked Q. The win scenario simulates an extra win for one player while everyone else sits out. Saved game days stay unchanged.",
        },
      },
      {
        title: { de: "4. Den Finaltopf berechnen", en: "4. Calculate the fund" },
        body: {
          de: "Öffne das Saisonfinale unter Tabelle. Drei Teilnahmen einschließlich Gästen zu je 0,35 € ergeben 1,05 € Zuschuss. Prüfe bei mehreren Saisons den Zeitraum und bereits ausgezahlte Beiträge. Alle gewählten Spieltage müssen dieselbe Währung haben. Setze den Beitrag bei Bedarf auf null.",
          en: "Open Season final under Standings. Three appearances including guests at €0.35 each give €1.05 in added money. Check the period and any money already spent before including all seasons. Selected game days must use one currency. Set the contribution to zero if needed.",
        },
      },
      {
        title: { de: "5. Das Finale vorbereiten", en: "5. Prepare the final" },
        body: {
          de: 'Bei zwei Qualifizierten und 500 Chips Bonus je Rang startet Platz eins mit 20.500 und Platz zwei mit 20.000 Chips, wenn der Grundstack 20.000 beträgt. Übernimm den separaten Entwurf und prüfe unter „Spieler“ die Stacks. Prüfe dann Startgeld und Auszahlung vor dem Start. Das Finale vergibt keine Ligapunkte.',
          en: 'With two qualifiers, a 500-chip bonus per rank and a starting stack of 20,000, first place gets 20,500 chips and second place gets 20,000. Create the separate draft. Check stacks under “Players”, then check the buy-in and payouts. The final awards no league points.',
        },
      },
      {
        title: { de: "6. Den Rückblick öffnen", en: "6. Review past seasons" },
        body: {
          de: "Wähle im Rückblick das Jahr für Siege und Knockouts. Die Meisterhistorie berücksichtigt abgeschlossene Saisons und die Mindestteilnahme. Prüfe bei einem fehlenden Meister zuerst das Saisonende.",
          en: "Select a year to review wins and knockouts. The champions list uses completed seasons and minimum participation. If a champion is missing, check the season end date first.",
        },
      },
    ],
  },
  {
    id: 'career',
    icon: '🏅',
    title: { de: "Spielerprofile, Rekorde und Rückblick", en: "Player profiles, records and recaps" },
    description: { de: "Vergleiche Spieler oder zwei Saisons, zeige Saisonhighlights auf dem TV und teile den Abend per WhatsApp.", en: "Compare players or two seasons, show season highlights on TV and share a recap via WhatsApp." },
    items: [
      {
        title: { de: "1. Ein Profil öffnen", en: "1. Open a profile" },
        body: {
          de: "Öffne im Menü Statistiken und wähle Profile oder tippe in der Tabelle auf einen Namen. Der Zeitraum gilt für die lokal gespeicherten Turniere, auch ohne Liga. Bei mehreren Währungen kannst du in der Tabelle, im Diagramm und in der Historienstatistik eine Währung wählen. Die App rechnet Beträge nicht um. Profile zählen alle Teilnahmen im Zeitraum. In der Ligatabelle öffnet ein Name das Profil der gewählten Saison. Aktiviere dort Gesamte Liga für alle Spieltage. Verwende eindeutige Namen. Großschreibung und Leerzeichen am Rand spielen beim Vergleich keine Rolle.",
          en: "Open Statistics in the menu and choose Profiles or tap a name in the table. The selected period covers locally saved tournaments, including games outside a league. If you play in multiple currencies, choose one in the table, chart or history statistics. No conversion takes place. Profiles include all appearances in the period. In league standings, tap a name to open the selected season. Enable All league games to include every game day. Use distinct names. Comparisons ignore letter case and surrounding spaces.",
        },
      },
      {
        title: { de: 'Namen korrigieren', en: 'Correct names' },
        body: {
          de: 'Öffne unter „Statistiken“ den Bereich „Spieler umbenennen oder zusammenführen“. Wähle den bisherigen Namen, gib die neue Schreibweise oder ein vorhandenes Profil an und tippe auf „Änderung prüfen“. Prüfe Turniere, Ligaspieltage und Punktekorrekturen. Führe nur Namen derselben Person zusammen. Kommen beide Namen im selben Turnier, Spielstand oder Spieltag vor, ist die Zuordnung gesperrt. Mit „Zuordnung lösen“ machst du sie rückgängig. Originalergebnisse, Abrechnungen und Spielstände bleiben erhalten.',
          en: 'In “Statistics”, open “Rename or merge players”. Select the current name, enter the new spelling or an existing profile and choose “Review change”. Check the tournaments, league game days and points adjustments. Only merge names belonging to the same person. A link is blocked if both names occur together in a tournament, saved game or game day. Choose “Unlink” to undo a link. Original results, settlements and saved games stay unchanged.',
        },
      },
      {
        title: { de: "2. Verlauf und Duelle lesen", en: "2. Review results and duels" },
        body: {
          de: "Die letzten zehn Plätze beginnen mit dem neuesten. Klappe den Karriereverlauf auf, um Datum, Feldgröße und K. o. zu sehen. Wähle im direkten Duell einen Gegner. Spielen Lea und Tom dreimal gemeinsam und landet Lea zweimal vor Tom und einmal hinter ihm, steht es aus Leas Sicht 2 zu 1. Gleiche Plätze und erfasste direkte K. o. siehst du getrennt.",
          en: "The last ten finishes start with the most recent. Expand career history for dates, field sizes and KOs. Select an opponent in the duel. If Lea plays Tom three times and finishes ahead twice and behind once, Lea leads 2 to 1. Ties and recorded direct eliminations appear separately.",
        },
      },
      {
        title: { de: "3. Zwei Saisons vergleichen", en: "3. Compare two seasons" },
        body: {
          de: "Öffne Ligen → Tabelle, tippe auf einen Namen und wähle Saisonvergleich. Dafür braucht die Liga mindestens zwei Saisons. Fehlt der Name in der aktuellen Tabelle, wähle zuerst Alle Saisons. Links steht in der Regel die vorherige Saison, rechts die aktive. Ohne aktive Saison siehst du die beiden jüngsten. Wählst du auf einer Seite die Saison der anderen, tauschen die Spalten. Bei gleichem Namen unterscheidet eine Nummer die Saisons. Die aktive Saison und der Tabellenfilter bleiben unverändert.",
          en: "Open Leagues → Standings, tap a name and choose Compare seasons. The league needs at least two seasons. If a player is missing, choose All Seasons first. The previous season usually appears on the left and the active one on the right. With no active season, the two most recent ones appear. Choosing the opposite season swaps the columns. Numbers distinguish seasons with the same name. Your active season and standings filter stay the same.",
        },
      },
      {
        title: { de: "4. Punkte und Bestleistungen lesen", en: "4. Read scores and personal records" },
        body: {
          de: "Für Rang und Punkte gelten die aktuellen Ligaregeln. Die Differenz ist Saison B minus Saison A. Erfasste Punkte zeigen die ursprüngliche Summe der Spieltage. Bei einer geänderten Skala können aus 36 erfassten Punkten zunächst 34 werden. Nach 14 gestrichenen Punkten bleiben 20. Plätze außerhalb der heutigen Skala zählen mit null Punkten. Korrekturen der Liga gelten für jede Saison mit Teilnahme. Für die Siegquote zählt jede Teilnahme, auch als Gast oder mit Streichergebnis. Unter Bestleistungen stehen Spieltag und Datum. Bei Gleichstand zählt das erste Erreichen, bei einer Serie der letzte Sieg im Lauf. Ausgelassene Runden unterbrechen die Serie nicht. Ein Strich bei K. o. bedeutet, dass Angaben fehlen.",
          en: "Current league rules determine rank and points. The difference is season B minus season A. Recorded points show the original total from game days. A change in the scoring scale can turn 36 recorded points into 34. Dropping 14 points then leaves 20. Finishes outside the current scale earn zero points. League adjustments apply to each season you played in. Win rate includes every appearance, even guest appearances and dropped scores. A personal record shows the game and date you first achieved it. A streak shows the last win in the run. Skipping a game does not break the streak. A dash for KOs means counts are unavailable.",
        },
      },
      {
        title: { de: "5. Rekorde vergleichen und auf dem TV zeigen", en: "5. Compare records and show them on TV" },
        body: {
          de: "Öffne Rekorde in der Ligatabelle und wechsle zwischen gewählter Saison und gesamter Liga. Bei Gleichstand siehst du alle Namen. Starte ein Ligaturnier. Aktiviere unter Einstellungen → TV / Display die Saisonhighlights und öffne die TV-Anzeige mit Zusatzansichten. Sie zeigt bis zu drei Rekorde abgeschlossener Spieltage der aktiven Saison. Ohne aktive Saison zählt die gesamte Liga. Bei Gleichstand erscheint ein Name mit der Anzahl weiterer Rekordhalter.",
          en: "Open Records in league standings and switch between the selected season and all league games. Ties list every holder. Start a league game. Enable Season highlights under Settings → TV / Display and open a TV layout with secondary screens. It shows up to three records from completed games in the active season. Without an active season it uses all league games. Ties show one name and the number of other holders.",
        },
      },
      {
        title: { de: "6. Den Abend teilen", en: "6. Share a recap" },
        body: {
          de: "Öffne nach dem Speichern im Ergebnis oder in der Turnier-Historie den Rückblick zum Teilen. Prüfe Turniername, Datum, Teilnehmerzahl, Dauer, Podium und gegebenenfalls K. o. und Deal. Wähle im Teilen-Menü WhatsApp und den Chat. Fehlt das Menü, kopiere den Text und füge ihn selbst ein. Beträge, Notizen und Kassenbuch bleiben aus dem Text heraus.",
          en: "Once the result is saved, open Share a game recap in the results or Tournament History. Check the tournament name, date, player count, duration, podium and any KO leaders or deal. Choose WhatsApp and a chat from the share menu. If the menu is unavailable, copy and paste the text. Amounts, notes and the ledger stay out of the recap.",
        },
      },
    ],
  },
  {
    id: 'device-transfer',
    icon: '📁',
    title: { de: "Gerätewechsel und Sicherungsstand", en: "Moving devices and backup status" },
    description: { de: "Eine laufende Runde vom Handy auf einen Laptop übernehmen. Du brauchst weder ein Konto noch einen Server.", en: "Move a running game from a phone to a laptop without an account or server." },
    items: [
      {
        title: { de: "1. Den aktuellen Stand mitnehmen", en: "1. Take a current snapshot" },
        body: {
          de: "Pausiere die Uhr. Die App speichert auch Korrekturen der Restzeit bei pausierter Uhr nach einer halben Sekunde. Öffne Datensicherung auf dem Handy über das Menü oder auf dem Laptop in der Kopfzeile. Wähle Backup exportieren. Der Export während des Spiels erfasst auch den aktuellen Timer. Prüfe, ob die JSON-Datei im Downloadordner liegt, und bestätige das Speichern. Lass das alte Gerät pausiert. Falls beim Abschluss ein Speicherfehler auftritt, lass das Ergebnisfenster offen, sichere die Daten, schaffe Platz und wähle Erneut versuchen. Prüfe danach Ergebnis und Ligaspieltag.",
          en: "Pause the clock. The app saves changes to the remaining time after half a second even while paused. Open Data backup from the phone menu or laptop header. Select Export backup. Exporting during play includes the current timer. Check that the JSON file is in Downloads, then confirm that you saved it. Leave the old device paused. If saving the final result fails, keep the results window open, back up your data, free up space and retry. Then check the result and league game day.",
        },
      },
      {
        title: { de: "2. Die Anzeigen unterscheiden", en: "2. Read the status" },
        body: {
          de: "Backup bestätigt zeigt die Erstellungszeit der zuletzt als gespeichert bestätigten Datei. Ab Version 7.16 siehst du dazu Turniere, Ligen, Spieltage, das Vorhandensein eines Spielstands und nach Möglichkeit den Dateicode. Die letzte erfolgreiche Probe und das letzte Einspielen haben eigene Zeitangaben. Eine Probe kann sich auf eine andere Datei beziehen. Bestätigst du vor dem Ersetzen eine Vorab-Sicherung, gehört sie zum vorherigen Stand.",
          en: "The confirmed backup shows when the last file you confirmed saving was created. From version 7.16 the summary includes tournament, league and game day counts, whether a game snapshot is present and the file code when available. The last successful trial and last restore have separate timestamps. A trial may refer to a different file. A safety copy confirmed before restoring covers the previous data.",
        },
      },
      {
        title: { de: "3. Datei am Ziel prüfen", en: "3. Check the file on the destination" },
        body: {
          de: 'Übertrage die JSON-Datei privat. Sie enthält Namen und Zahlungen im Klartext. Eigene Tonaufnahmen bleiben auf dem alten Gerät. Öffne am Ziel im gewünschten Browserprofil in der Einrichtung „Datensicherung“ und dann „Backup importieren“. Die App testet die Datei zuerst in einer getrennten Datenbank. Vergleiche Datum, Version und die Spalten „Hier“ und „Datei“. Gib bei Bedarf den zwölfstelligen Dateicode vom alten Gerät ein. Bei einer Abweichung brich ab und prüfe, ob du die richtige Datei hast.',
          en: 'Transfer the JSON file privately. It contains names and payments in plain text. Custom recordings stay on the old device. In the intended browser profile on the destination device, open “Data backup” in setup and choose “Import backup”. The app tests the file in a separate database first. Check the date, version and the “Here” and “File” columns. Optionally enter the twelve-character file code from the old device. If it differs, cancel and check that you have the right file.',
        },
      },
      {
        title: { de: "4. Sichern, ersetzen und kontrollieren", en: "4. Back up, replace and verify" },
        body: {
          de: "Lass die Vorab-Sicherung aktiviert und lade die bisherigen Daten des Zielgeräts herunter. Prüfe den Download. Fehlen in einer älteren Datei die Serien, bleiben deine lokalen Serien erhalten. Die App zeigt an, wie viele Verknüpfungen zu Turnieren in der neuen Historie fehlen würden. Nur mit deiner Zustimmung löst sie diese Verknüpfungen. Brich bei Unklarheiten ab. Erst die letzte Bestätigung ersetzt die Daten. Kontrolliere nach dem Neuladen die eingespielte Datei, die Liga und die Uhr. Lade das Sprachpaket am Ziel und prüfe den lokalen Betrieb. Setze das Turnier nur auf dem Zielgerät fort. Die Geräte synchronisieren sich nicht.",
          en: "Keep the safety copy enabled and download the existing data on the destination device. Check the download. If an older file omits series, your local series stay in place. The app counts links to tournaments missing from the new history and asks before removing those links. Cancel if unsure. Only the final confirmation replaces data. After reload, check the restored file, league and timer. Download the voice pack on the new device and check local services. Resume the tournament only on the destination device. Devices do not sync.",
        },
      },
    ],
  },
  {
    id: 'offline-check',
    icon: '💾',
    title: { de: "Offline-Probe und Wiederanlauf", en: "Offline rehearsal and recovery" },
    description: { de: "Bereite genau den Browser und die Adresse vor, die du am Tisch nutzt.", en: "Prepare the same browser and site address you will use at the table." },
    items: [
      {
        title: { de: "1. Vor dem Abend", en: "1. Before the game" },
        body: {
          de: "Lade die App online vollständig. Wähle DE oder EN und lade unter Datensicherung die Ansagen für diese Sprache. Wähle „Lokalen Betrieb prüfen“. „Turnier offline bereit“ bestätigt App-Dateien und einen erfolgreichen Speichertest. „Vollständig offline bereit“ erfordert zusätzlich das Sprachpaket und den lokalen TV-Kanal. Falls die Installation noch läuft, lade das Setup nach Abschluss neu und prüfe erneut. Teste anschließend den Start ohne Netz. Öffne für einen angeschlossenen Monitor ein zweites Anzeigefenster. Ein weiteres Hauptfenster kann wegen der Schreibsperre blockiert sein.",
          en: "Let the app finish loading online. Select DE or EN and download that voice pack under Data backup. Select “Check local services”. “Ready for offline play” confirms the app files and a successful storage test. “Fully ready offline” also requires the voice pack and local TV channel. If installation is still in progress, reload setup after it finishes and check again. Then test an offline launch. Open a second display window for a connected monitor. A second host window may be blocked by the write lock.",
        },
      },
      {
        title: { de: "2. Die Sicherung prüfen", en: "2. Verify a backup" },
        body: {
          de: "Lade eine JSON-Sicherung herunter. Suche die Datei im Downloadordner und bestätige erst danach das Speichern. Wähle „Wiederherstellung testen“ und öffne die Datei. Die Probe schreibt und liest eine getrennte Testdatenbank. Die laufende Runde bleibt erhalten.",
          en: "Download a JSON backup. Find it in Downloads before confirming that you saved it. Choose “Test a restore” and open the file. The trial writes and reads a separate test database. Your current game stays intact.",
        },
      },
      {
        title: { de: "3. Nach einer Unterbrechung", en: "3. After an interruption" },
        body: {
          de: 'Öffne dieselbe Adresse im selben Browserprofil und setze den gespeicherten Stand fort. Entscheide bei zuvor laufender Uhr, ob die verstrichene Zeit mitzählt. Bei einem Speicherfehler versuche das Speichern erneut oder exportiere den Spielstand. Scheitert der Turnierabschluss, lass den Ergebnisdialog geöffnet und versuche es dort erneut.',
          en: 'Return to the same address and browser profile and resume the saved game. If the clock was running, decide whether to count elapsed time. If saving fails, retry or export the game. If the tournament fails to finish, keep the results dialog open and retry there.',
        },
      },
      {
        title: { de: "4. Auf ein anderes Gerät wechseln", en: "4. Move to another device" },
        body: {
          de: "Vercel und GitHub Pages haben getrennte lokale Speicher. Übertrage die geprüfte Sicherung und sichere vor dem Import die bisherigen Daten des Zielgeräts. Bestätige das Ersetzen erst nach Prüfung der Vorschau. Ein 7MPX-Link teilt ausgewählte Inhalte und ersetzt keine Sicherung.",
          en: "Vercel and GitHub Pages have separate local storage. Transfer the verified backup and save the destination’s current data before importing. Confirm replacement only after checking the preview. A 7MPX link shares selected content. Keep a separate backup.",
        },
      },
    ],
  },
  {
    id: 'blind-structure',
    icon: '\uD83D\uDCCA',
    title: { de: 'Blind-Struktur', en: 'Blind Structure' },
    description: { de: 'Blinds generieren und anpassen', en: 'Generate and customize blinds' },
    items: [
      {
        title: { de: 'Blinds generieren', en: 'Generate blinds' },
        body: {
          de: 'Öffne unter „Struktur“ den Blind-Generator. Wähle unter „Nach Geschwindigkeit“ zwischen „Schnell“, „Normal“ und „Langsam“. Die Vorschau berücksichtigt die Startchips und bei aktivierter Chipverwaltung die Stückelung. Prüfe Dauer, Level und Pausen. Tippe auf „Blindstruktur übernehmen“.',
          en: 'Under “Structure”, open the blind generator. Choose “By Speed” and select “Fast”, “Normal” or “Slow”. The preview uses the starting stack and, if chip management is enabled, the chip denominations. Check the duration, levels and breaks. Tap “Apply Blind Structure”.',
        },
      },
      {
        title: { de: 'Manuell bearbeiten', en: 'Manual Editing' },
        body: {
          de: "Im Setup kannst du Level und Pausen hinzufügen oder löschen und deren Dauer festlegen. Im Spiel öffnest du über das Zahnrad „Kommende Blinds ändern“. Wähle ein späteres Level, ändere die Blinds und gegebenenfalls das Ante und tippe auf „Blinds übernehmen“. Beim Big-Blind-Ante folgt das Ante dem Big Blind. Die App prüft die Blindfolge und geplante Chipwechsel. Uhr, Zahlungen und Rückgängig-Verlauf bleiben erhalten.",
          en: "Add or remove levels and breaks and set their duration in setup. During play open Settings and choose “Edit upcoming blinds”. Pick a later level, enter blinds and any ante, then choose “Apply blinds”. A big blind ante follows the big blind. The app checks blind progression and scheduled chip removals. The clock, payments and undo history stay intact.",
        },
      },
      {
        title: { de: 'Nach Dauer planen', en: 'Plan by duration' },
        body: {
          de: 'Wähle „Nach Endzeit“ und stelle die „Ziel-Dauer“ auf 60 bis 480 Minuten. Für drei Stunden gibst du 180 Minuten ein. Vergleiche die geschätzte Dauer mit deinem Plan und wähle „Blindstruktur übernehmen“. Das tatsächliche Ende hängt vom Spielverlauf ab.',
          en: 'Select “By End Time” and set “Target Duration” to between 60 and 480 minutes. For three hours, enter 180 minutes. Check the estimate against your plan, then choose “Apply Blind Structure”. The actual finish time depends on play.',
        },
      },
      {
        title: { de: 'Ante wählen', en: 'Choose an ante' },
        body: {
          de: 'Aktiviere das Ante unter „Struktur“. Beim Standard-Ante schlägt die App etwa ein Achtel des Big Blinds vor und rundet den Wert. Beim Big-Blind-Ante (BBA) entspricht das Ante dem Big Blind. Prüfe die Werte in der Leveltabelle.',
          en: 'Enable the ante under “Structure”. The standard ante defaults to about one eighth of the big blind, rounded. The big blind ante (BBA) equals the big blind. Check the amounts in the level table.',
        },
      },
      {
        title: { de: 'Blindstruktur drucken oder exportieren', en: 'Print or export blinds' },
        body: {
          de: 'Öffne im letzten Einrichtungsschritt „Drucken, Blindstruktur und QR-Code“. Wähle „Blindstruktur drucken“ für Level, Pausen, geplante Auszahlung und gegebenenfalls Chipwerte. „Blindstruktur exportieren“ lädt die Level als CSV-Datei herunter. Der QR-Code führt zur App.',
          en: 'In the last setup step, open “Print, blind schedule and QR code”. Choose “Print Blind Structure” for levels, breaks, planned payouts and chip values if enabled. “Export blind structure” downloads the levels as a CSV file. The QR code opens the app.',
        },
      },
    ],
  },
  {
    id: 'player-management',
    icon: '\uD83D\uDC65',
    title: { de: 'Spielerverwaltung', en: 'Player Management' },
    description: { de: 'Spieler, Sitzplätze, Stacks und Dealer', en: 'Players, seats, stacks, and dealer' },
    items: [
      {
        title: { de: 'Spielerliste anlegen', en: 'Create a player list' },
        body: {
          de: 'Öffne in der Einrichtung „Spieler“, stelle unter „Anzahl Spieler“ die Größe der Runde ein und trage eindeutige Namen ein. Mit „Stammgäste auswählen“ kannst du bekannte Namen ergänzen oder die Liste ersetzen. Alternativ wähle „Liste einfügen“, prüfe Namen und doppelte Einträge und bestätige erst dann die Übernahme.',
          en: 'Open “Players” in setup, set “Number of Players” and enter distinct names. Use “Choose regulars” to add familiar names or replace the roster. Alternatively, choose “Paste list”, check the names and duplicates, then confirm the new list.',
        },
      },
      {
        title: { de: 'Sitzplätze und Dealer bestimmen', en: 'Choose seats and dealer' },
        body: {
          de: 'Verschiebe die Namen mit den Pfeilen oder ziehe sie am Griff. Tippe neben dem gewünschten Namen auf D, um den ersten Dealer festzulegen. Für eine zufällige Reihenfolge wähle „Plätze & Dealer mischen“ und bestätige mit „Jetzt mischen“. Dabei geht die bisherige Reihenfolge verloren.',
          en: 'Move names with the arrows or drag them by the handle. Tap D next to a name to select the first dealer. For random seating, choose “Shuffle Seats & Dealer”, then “Shuffle now”. This replaces the previous order.',
        },
      },
      {
        title: { de: 'Dealer weitergeben', en: 'Move the dealer button' },
        body: {
          de: 'Blende in der Spielerliste mit D die Dealer-Markierung ein. Gib den Button nach jeder Hand mit D → weiter. Die App überspringt ausgeschiedene Spieler. Prüfe nach einem Tischwechsel die Positionen.',
          en: 'In the player list, press D on screen to show the dealer marker. Choose D → after each hand to move the button. The app skips eliminated players. Check positions after a table move.',
        },
      },
      {
        title: { de: 'Chipstände erfassen', en: 'Track chip stacks' },
        body: {
          de: 'Wähle in der Spielerliste „Stacks initialisieren“. Für aktive Spieler addiert die App Startchips, Rangbonus, Rebuys und Add-ons. Trage anschließend die tatsächlichen Chipstände ein und aktualisiere sie nach gespielten Händen. Prüfe vor einem Deal oder einer ICM-Berechnung alle aktiven Stacks.',
          en: 'Choose “Initialize stacks” in the player list. For active players, the app adds starting chips, rank bonuses, rebuys and add-ons. Enter the actual chip counts and keep them up to date after hands. Check all active stacks before a deal or ICM calculation.',
        },
      },
      {
        title: { de: 'Multi-Table', en: 'Multi-Table' },
        body: {
          de: 'Lege im Setup Tische und Plätze fest. Ein vollständiger Sitzplan bleibt beim Start erhalten. Freie gesperrte Plätze zählen nicht zur Kapazität. Fehlen Plätze, vergrößere die Tische oder entsperre Sitze. Den Tischausgleich kannst du automatisch ausführen lassen oder vor dem Anwenden prüfen.',
          en: 'Set table sizes and seats in setup. A complete seating plan is preserved at the start. Locked empty seats do not count towards capacity. Increase table size or unlock seats if needed. You can balance tables automatically or preview the moves before applying them.',
        },
      },
      {
        title: { de: 'Re-Entry', en: 'Re-Entry' },
        body: {
          de: "Aktiviere Re-Entry in den Rebuy-Einstellungen und öffne die Nachmeldung. Wähle bei der ausgeschiedenen Person „Wiedereinstieg“. Prüfe Name, Einstiegsnummer, Platz und Einsatz mit möglichem Kopfgeld. Erst die Bestätigung legt den neuen Einstieg mit eigener Zahlung an. Dafür muss ein Platz frei sein.",
          en: "Enable re-entry in the rebuy settings and open late registration. Choose Re-Entry for the eliminated player. Review the name, entry number, seat and fee including any bounty. Confirm to create a new entry with its own payment status. A seat must be available.",
        },
      },
      {
        title: { de: 'Nachmeldungen', en: 'Late Registration' },
        body: {
          de: 'Aktiviere unter „Struktur“ die Late Registration und wähle das letzte erlaubte Level. Tippe im Spiel auf „+ Spieler“, gib einen eindeutigen Namen ein und wähle „Anmelden“. Bei mehreren Tischen sucht die App einen freien Platz am kleinsten verfügbaren Tisch.',
          en: 'Enable Late Registration under “Structure” and choose the final eligible level. In the game, tap “+ Player”, enter a unique name and choose “Register”. For multiple tables, the app finds a seat at the smallest table with space.',
        },
      },
    ],
  },
  {
    id: 'during-tournament',
    icon: '\u23F1\uFE0F',
    title: { de: 'Während des Turniers', en: 'During the Tournament' },
    description: { de: 'Timer, Tools und besondere Situationen', en: 'Timer, tools, and special situations' },
    items: [
      {
        title: { de: 'Timer-Steuerung', en: 'Timer Controls' },
        body: {
          de: "Starte oder pausiere die Uhr per Leertaste oder Taste am Bildschirm. Bei pausierter Uhr kannst du mit „Weiter“ und „Zurück“ das Level wechseln, ohne die Uhr zu starten. Nur die laufende Uhr zählt für Spielzeit und zeitbasierte Rebuys. Überspringen, Verlängern und der Zeitregler ändern die bisherige Spielzeit nicht. Über das Zahnrad setzt du ein Level zurück oder startest das Turnier neu. Ein Neustart löscht auch das Zahlungsjournal.",
          en: "Start or pause with the space bar or the on-screen button. Next and Previous keep a paused clock paused. Only time on the running clock counts toward tournament duration and timed rebuys. Skips, extensions and slider adjustments leave elapsed time intact. Use Settings to reset a level or restart the tournament. Restarting also clears the ledger.",
        },
      },
      {
        title: { de: 'Pausen und Chipwechsel', en: 'Breaks and colour-ups' },
        body: {
          de: 'Plane die Pausen in der Blindstruktur. Ist die automatische Weiterschaltung aktiv, beginnt eine Pause am Ende des vorigen Levels. Bei aktiven Ansagen hörst du 30 Sekunden vor Pausenende einen Hinweis. Prüfe bei einem geplanten Chipwechsel, welche Werte du aus dem Spiel nehmen musst.',
          en: 'Schedule breaks in the blind structure. With auto-advance enabled, a break starts when the previous level ends. If announcements are on, you hear a reminder 30 seconds before the end of the break. For a scheduled colour-up, check which denominations to remove.',
        },
      },
      {
        title: { de: 'Details ausblenden', en: 'Hide details' },
        body: {
          de: 'Drücke F oder wähle „Details ausblenden“, um der Uhr mehr Platz zu geben. Mit F oder „Details einblenden“ kommst du zur Spielerliste und den weiteren Informationen zurück.',
          en: 'Press F or choose “Hide details” to give the clock more room. Press F again or choose “Show details” to restore the player list and other information.',
        },
      },
      {
        title: { de: 'Bubble und Geldränge', en: 'Bubble and paid places' },
        body: {
          de: 'Sobald noch eine Person mehr im Turnier ist, als es bezahlte Plätze gibt, erscheint die Bubble-Anzeige. Erreichen alle Verbliebenen die Geldränge, erscheint „In The Money“. Töne und Ansagen hängen von den Audioeinstellungen ab.',
          en: 'The bubble indicator appears when one more player remains than there are paid places. Once all remaining players have made the money, “In The Money” appears. Sounds and announcements depend on your audio settings.',
        },
      },
      {
        title: { de: 'Letzte Hand & Hand-for-Hand', en: 'Last Hand & Hand-for-Hand' },
        body: {
          de: "L kündigt die letzte Hand an. Für Hand für Hand drücke H. Prüfe die Tischbestätigungen bei der Uhr und starte die Uhr nach der Freigabe wieder. Ausnahmen findest du unter „Turnierleitung“ → „Regeln“.",
          en: "Press L to announce the last hand or H for hand-for-hand play. Check table confirmations at the clock, then restart it after releasing the hand. Find exceptions under “Tournament director” → “Rules”.",
        },
      },
      {
        title: { de: 'Call the Clock', en: 'Call the Clock' },
        body: {
          de: 'Drücke C oder wähle „Uhr ansagen“. Die Entscheidungsfrist beträgt standardmäßig 30 Sekunden. In den Einstellungen kannst du 10 bis 300 Sekunden wählen. In den letzten zehn Sekunden hörst du je nach Einstellung Ansagen oder Signaltöne. Nach dem Wiederverbinden zeigt der TV die verbleibende Zeit. Nur das Hauptgerät spielt den Ton ab.',
          en: 'Press C or select “Call the Clock”. The decision timer defaults to 30 seconds. Choose a duration from 10 to 300 seconds in settings. During the final ten seconds you hear a countdown or beeps depending on your settings. A reconnected display shows the time left. Only the host plays audio.',
        },
      },
      {
        title: { de: 'Pause steuern', en: 'Control a break' },
        body: {
          de: 'Wähle während der Pause „+2 Min“ oder „+5 Min“, um sie zu verlängern. „Pause überspringen“ wechselt direkt zum nächsten Level. Im Turnier-Log kannst du die Änderungen nachlesen.',
          en: 'During a break, choose “+2 min” or “+5 min” to extend it. “Skip Break” advances directly to the next level. Check the tournament log to review these changes.',
        },
      },
      {
        title: { de: 'Turnier-Log', en: 'Tournament log' },
        body: {
          de: 'Öffne im Spiel „Turnier-Log“, auf kleinen Bildschirmen unter „Weitere Funktionen“. Filtere die Ereignisse nach Eliminierungen, Rebuys oder Leveln. Mit „Log kopieren“ übernimmst du den Text in die Zwischenablage. Nach Spielende findest du das Protokoll im Reiter „Verlauf“.',
          en: 'Open “Tournament Log” during play. On small screens, look under “More”. Filter by eliminations, rebuys or levels. Choose “Copy Log” to copy the text to the clipboard. After the tournament, open the “Log” tab in the results.',
        },
      },
      {
        title: { de: 'Undo / Redo', en: 'Undo / Redo' },
        body: {
          de: "Mit Strg+Z oder ⌘Z nimmst du während des Spiels etwa ein Ausscheiden oder einen Rebuy zurück. Das letzte Ausscheiden kannst du vor der Bestätigung am Hauptgerät zurücknehmen. Halte zusätzlich die Umschalttaste zum Wiederholen. Zahlungen und bestätigte Aufnahmen leeren die Liste. Nimmst du eine Nachmeldung zurück und setzt die Person später auf die Warteliste, entfällt die widersprüchliche Wiederholung. Nutze bei falschen Buchungen die Stornofunktion.",
          en: "During play, press Ctrl+Z or ⌘Z to undo an elimination or rebuy. Undo the final elimination before confirming it on the host. Hold Shift as well to redo. Payments and confirmed admissions clear the list. If you undo a late entry and later put that player on the waiting list, you cannot redo the conflicting entry. Use a reversal for incorrect bookings.",
        },
      },
      {
        title: { de: 'ICM-Rechner', en: 'ICM calculator' },
        body: {
          de: 'Öffne im Spiel über das Zahnrad den „ICM-Rechner“. Das Independent Chip Model schätzt aus den Chipständen und den Auszahlungen den Geldwert jedes Stacks. Die App rechnet bei bis zu zehn Personen exakt und verwendet bei größeren Gruppen eine Monte-Carlo-Simulation.',
          en: 'During play, open the gear menu and select “ICM Calculator”. The Independent Chip Model estimates the monetary value of each stack using chip counts and payouts. The app calculates exact values for up to ten players and runs a Monte Carlo simulation for larger groups.',
        },
      },
      {
        title: { de: 'Deal-Making / Chop-Rechner', en: 'Deal-Making / Chop Calculator' },
        body: {
          de: "Öffne bei zwei bis sechs Aktiven unter „Weitere Aktionen“ den Deal. Gewinne bereits ausgeschiedener Spieler bleiben reserviert. Bei 80 € Preisgeld und 16 € für den dritten Platz können die beiden Finalisten 64 € teilen. Für ICM und Chip Chop braucht jede aktive Person einen positiven Chipstand. Fehlende Werte kannst du in der Spielerliste ergänzen. Gleichmäßig teilen kannst du auch ohne Chipstände. Passe Beträge bei Bedarf an. Die Summe muss centgenau stimmen. Bei gleicher Aufteilung bleibt Platz eins auch mit einem Restcent geteilt. Der Deal beendet die Runde. Buche ausgezahltes Geld anschließend separat unter Abrechnung.",
          en: "With two to six players left, open Deal under More Actions. Players already out keep their prizes. With an €80 pool and €16 reserved for third place, the two finalists can split €64. ICM and Chip Chop require a positive chip count for each remaining player. Enter missing stacks in the player list. An even split works without chip counts. Adjust the amounts if needed. The total must match to the cent. A spare cent in an even split keeps first place shared. Confirming the deal ends the game. Record actual payouts separately in settlement.",
        },
      },
      {
        title: { de: 'Side-Pot-Rechner', en: 'Side pot calculator' },
        body: {
          de: 'Öffne in der Spielerliste „Weitere Aktionen“ und „Side-Pot-Rechner“. Im Schnellmodus wählst du die Beteiligten und markierst die All-ins. Prüfe jeden Einsatz. Ein gespeicherter positiver Chipstand zählt hier als voller Einsatz. Wähle bei abweichenden Beträgen oder gefoldeten Spielern „Erweitert“ und trage die tatsächlichen Einsätze und den Status ein. Der Rechner weist nicht mitgegangene Beträge als Rückgabe aus.',
          en: 'In the player list, open “More Actions” and choose “Side Pot Calculator”. In quick mode, select the players in the hand and mark all-ins. Check each amount. A positive recorded stack counts as the full amount invested. For different amounts or folded players, choose “Advanced” and enter the actual contributions and statuses. The calculator shows uncalled amounts as returns.',
        },
      },
      {
        title: { de: 'Turnierstatistik', en: 'Tournament statistics' },
        body: {
          de: 'Prüfe in der Spielansicht die Zahl der Aktiven, das Preisgeld, den durchschnittlichen Stack in Big Blinds und die bisherige Spielzeit. Die Restdauer ist eine Schätzung.',
          en: 'In the game view, check how many players remain, the prize pool, the average stack in big blinds and the elapsed playing time. The remaining duration is an estimate.',
        },
      },
    ],
  },
  {
    id: 'rebuy-addon-bounty',
    icon: '\uD83D\uDD04',
    title: { de: 'Rebuy / Add-On / Bounty', en: 'Rebuy / Add-On / Bounty' },
    description: { de: 'Nachkauf, Zusatzchips und Kopfgeld', en: 'Rebuys, add-ons, and bounties' },
    items: [
      {
        title: { de: 'Rebuy', en: 'Rebuy' },
        body: {
          de: 'Lege unter „Struktur“ Preis, Chips und die Level- oder Zeitgrenze für Rebuys fest. Du kannst die Zahl der Rebuys pro Person begrenzen. Erfasse jeden Nachkauf in der Spielerliste. Bei „Separater Topf“ zählt das Rebuy-Geld getrennt vom Preisgeld.',
          en: 'Under “Structure”, set the price, chips and level or time limit for rebuys. You can cap the number of rebuys per player. Record each rebuy in the player list. “Separate Pot” keeps rebuy money separate from the prize pool.',
        },
      },
      {
        title: { de: 'Add-on', en: 'Add-on' },
        body: {
          de: 'Aktiviere Rebuys und Add-on und lege den Preis und die Zusatzchips fest. Pro aktivem Einstieg ist ein Add-on möglich. Bei einer Levelgrenze nutzt du die anschließende Pause. Folgt direkt ein Spiellevel, hält die Uhr zu dessen Beginn an. Bei einer Zeitgrenze achte auf den Hinweis, sobald die Rebuy-Zeit endet. Erfasse die Add-ons, solange das Fenster geöffnet ist.',
          en: 'Enable rebuys and add-ons, then set the price and extra chips. Each active entry can take one add-on. With a level limit, use the break that follows. If a playing level follows immediately, the clock pauses at its start. With a time limit, watch for the notice when rebuy time expires. Record add-ons while the window is open.',
        },
      },
      {
        title: { de: 'Festes Kopfgeld', en: 'Fixed bounty' },
        body: {
          de: 'Lege das Kopfgeld pro Einstieg fest. Wer eine Person aus dem Turnier wirft, erhält deren Kopfgeld. Der Sieger behält sein eigenes Kopfgeld zusätzlich zum Preisgeld. Bei einem Deal behalten alle verbliebenen Spieler ihr eigenes Kopfgeld.',
          en: 'Set a fixed bounty per entry. A player who makes a knockout earns the eliminated player’s bounty. The winner also keeps their own bounty on top of the prize money. After a deal, each remaining player keeps their own bounty.',
        },
      },
      {
        title: { de: 'Progressive Knockouts (PKO)', en: 'Progressive knockouts (PKO)' },
        body: {
          de: 'Jeder Einstieg startet mit dem eingestellten Kopfgeld, auch beim Wiedereinstieg. Erfasse bei jedem Ausscheiden, wer den Knockout erzielt hat. Diese Person bekommt die Hälfte des aktuellen Kopfgelds sofort gutgeschrieben. Der Rest erhöht ihr eigenes Kopfgeld. Bei 5,01 € sind das 2,51 € sofort und 2,50 € zusätzliches Kopfgeld. Der Sieger behält sein Kopfgeld zusätzlich zum Preisgeld. Bei einem Deal gilt das für alle Verbliebenen. Eine Korrektur berechnet auch spätere Knockouts neu.',
          en: 'Each entry, including a re-entry, starts with the selected bounty. Record who made each knockout. That player immediately earns half the current bounty, including any odd cent. The rest increases their own bounty. For €5.01, the player earns €2.51 and adds €2.50 to their own bounty. The champion keeps their own bounty on top of the prize. In a deal, every remaining player does so. Corrections also recalculate later knockouts.',
        },
      },
      {
        title: { de: 'Mystery Bounty', en: 'Mystery Bounty' },
        body: {
          de: 'Lege den Bounty-Einsatz je Einstieg fest und füge mindestens ein Los mit positivem Wert hinzu. Beim Ausscheiden wählst du aus, wer den Knockout erzielt hat. Solange Lose übrig sind, zieht die App eine Prämie. Eine Korrektur gibt das zugehörige Los wieder frei.',
          en: 'Set the bounty fee per entry and add at least one prize with a positive value. Select who made the knockout when recording an elimination. The app draws one prize while prizes remain. Reinstating a player returns that prize to the pool.',
        },
      },
    ],
  },
  {
    id: 'remote-control',
    icon: '\uD83D\uDCF1',
    title: { de: 'Fernbedienung', en: 'Remote Control' },
    description: { de: 'Smartphone als Fernsteuerung nutzen', en: 'Use your smartphone as remote' },
    items: [
      {
        title: { de: 'Geräte einzeln koppeln', en: 'Pair individual devices' },
        body: {
          de: 'Öffne im Spiel „Teilen / Anzeigen“ und tippe auf „Geräte online verbinden“. PeerJS vermittelt die Verbindung über das Internet. Die Geräte können dabei IP-Adressen austauschen. Öffne auf dem gewünschten Gerät den passenden Einladungslink oder scanne den QR-Code. Vergleiche Rolle und Kurzcode auf beiden Geräten. Bestätige den Zugriff am Hauptgerät nur bei Übereinstimmung.',
          en: 'During play, open “Share / Display” and choose “Connect devices online”. PeerJS sets up the connection over the internet. The devices may exchange IP addresses. Open the appropriate invitation link on the intended device or scan the QR code. Check the role and short code on both devices. Approve access on the host only if they match.',
        },
      },
      {
        title: { de: 'Uhr vom Handy aus steuern', en: 'Control the clock from a phone' },
        body: {
          de: 'Verwende die Einladung unter „Mit Smartphone steuern“. Mit der Rolle „Steuerung“ kannst du die Uhr starten, anhalten, das Level wechseln oder zurücksetzen, den Dealer weitergeben, den Ton umschalten und die Entscheidungsfrist starten.',
          en: 'Use the invitation under “Control with smartphone”. With the “Controls” role, you can start and pause the clock, change or reset the level, move the dealer button, toggle sound and start the decision timer.',
        },
      },
      {
        title: { de: 'Spielerliste auf dem Handy', en: 'Player list on the phone' },
        body: {
          de: 'Klappe mit der Rolle „Steuerung“ die Spielerliste auf. Du kannst im zulässigen Zeitraum Rebuys und Add-ons erfassen. Tippe bei einer ausgeschiedenen Person auf „Aus“. Bei aktivem Kopfgeld wählst du zusätzlich aus, wer den Knockout erzielt hat. Bestätige den Abschluss am Hauptgerät.',
          en: 'With the “Controls” role, expand the player list. You can record rebuys and add-ons while eligible. Tap “Out” next to an eliminated player. If bounties are enabled, also select who made the knockout. Confirm the result on the host.',
        },
      },
      {
        title: { de: 'Turnier-Infos auf dem Controller', en: 'Tournament Info on Controller' },
        body: {
          de: "Die Fernbedienung zeigt Preisgeld, durchschnittlichen Stack in Big Blinds, Spielzeit, nächstes Level, Pausen und ITM-Status. „Sound“ schaltet Töne und Ansagen gemeinsam stumm. Erneutes Tippen stellt die vorige Auswahl wieder her. Ohne vorherige Auswahl aktiviert es nur Töne.",
          en: "The remote shows the prize pool, average stack in big blinds, elapsed time, next level, breaks and ITM status. Sound mutes effects and announcements together. Tap again to restore the previous selection. With no previous selection it enables effects only.",
        },
      },
      {
        title: { de: 'Geräte und Rollen', en: 'Devices and roles' },
        body: {
          de: 'Bei der Einzelkopplung braucht jedes Gerät eine eigene Einladung. Mit „Steuerung“ bedienst du die Uhr und verwaltest die Spieler. „Kasse“ zeigt offene Beträge pro Einstieg und kann sie vollständig als Barzahlung buchen. Teilzahlungen und Korrekturen erfasst du am Hauptgerät. „Zuschauer“ und TV erhalten keine Zahlungsliste. Du kannst einzelne Geräte trennen.',
          en: 'Individual pairing requires one invitation per device. “Controls” runs the timer and manages players. “Cashier” shows amounts due per entry and can record them as paid in full in cash. Record partial payments and corrections on the host. Viewers and TVs receive no payment list. You can disconnect individual devices.',
        },
      },
      {
        title: { de: 'Gemeinsamer Zuschauerlink', en: 'Shared spectator link' },
        body: {
          de: 'Wähle nach dem Start der Online-Kopplung „Zuschauerlink freigeben“. Teile den Link oder QR-Code. Gäste öffnen ihn und tippen auf „Live zusehen“. Bis zu acht Geräte sehen gleichzeitig Uhr, Blinds, Ante, Pausen und Spielerzahl. Namen, Beträge und Steuerung bleiben privat. Auch mit einem weitergeleiteten Link ist keine Einzelbestätigung nötig. Wähle zum Beenden „Zuschauerlink abschalten und alle Zuschauer trennen“. Bei erneuter Freigabe gilt ein neuer Link.',
          en: 'After starting online pairing, choose “Enable spectator link”. Share the link or QR code. Guests open it and tap “Watch live”. Up to eight devices at a time can see the clock, blinds, ante, breaks and player count. Names, amounts and controls stay private. Even a forwarded link works without individual approval. To end access, choose “Disable link and disconnect all spectators”. Enabling access again creates a new link.',
        },
      },
      {
        title: { de: 'Verbindungsstatus', en: 'Connection Status' },
        body: {
          de: 'Beim Schließen des Dialogs bleiben Geräte verbunden. „Online-Kopplung beenden“ trennt alle Geräte und macht offene Einladungen ungültig. Nach einem Neustart oder Neuladen des Hauptgeräts brauchst du neue Einladungen.',
          en: 'Closing the dialog keeps devices connected. “Stop online pairing” disconnects all devices and cancels outstanding invitations. Create new invitations after restarting or reloading the host.',
        },
      },
    ],
  },
  {
    id: 'tv-display',
    icon: '\uD83D\uDCFA',
    title: { de: 'TV-Modus & Anzeige', en: 'TV Display Mode' },
    description: { de: 'Fullscreen-Anzeige für TV, Beamer oder andere Geräte', en: 'Fullscreen display for TV, projector, or other devices' },
    items: [
      {
        title: { de: 'Aktivieren', en: 'Activate' },
        body: {
          de: 'Wähle im Spiel unter 📡 „Teilen / Anzeigen“ die Option „Zweites Fenster öffnen“ oder drücke T. Ziehe das Anzeigefenster auf den angeschlossenen Monitor oder Beamer. Das funktioniert auch offline. Falls sich kein Fenster öffnet, erlaube Pop-ups für die App. Nach dem Schließen öffnest du es am Hauptgerät erneut. Level, Blinds und Uhr werden abgeglichen. Die Anzeige fordert die Daten bei Bedarf nochmals an.',
          en: 'In the game, open 📡 “Share / Display” and choose “Open second window” or press T. Move the display window to your connected monitor or projector. This also works offline. If no window opens, allow pop-ups for the app. Reopen the window from the host to sync the level, blinds and clock. The display requests the data again if needed.',
        },
      },
      {
        title: { de: 'TV-Layout wählen', en: 'Choose a TV layout' },
        body: {
          de: 'Öffne im Spiel über das Zahnrad „TV / Display“. „Standard“ teilt den Platz zwischen Uhr und Zusatzinformationen. „Kompakt“ bietet mehr Platz für Informationen, „Ultra Large“ vergrößert die Uhr. „Nur Timer“ lässt die wechselnden Ansichten weg.',
          en: 'During play, open “TV / Display” via the gear icon. “Standard” splits the space between the clock and extra information. “Compact” makes more room for information. “Ultra Large” enlarges the clock. “Timer Only” hides the rotating screens.',
        },
      },
      {
        title: { de: 'Wechselnde Ansichten', en: 'Rotating screens' },
        body: {
          de: 'Wähle unter „TV / Display“ die Ansichten für Spieler, Statistik, Auszahlung, Blinds, Chips, Sitzplan, Liga und Saisonhighlights. Mindestens eine Auswahl bleibt aktiv. Für eine Anzeige ohne Zusatzansichten wähle das Layout „Nur Timer“. Fehlen für alle ausgewählten Ansichten die Daten, erscheint der Blindplan. Eine Sponsorenfolie und Side-Pots können automatisch hinzukommen.',
          en: 'In “TV / Display”, select screens for players, statistics, payouts, blinds, chips, seating, league and season highlights. At least one screen stays selected. Choose the “Timer Only” layout to hide all extra screens. If none of the selected screens have data, the blind schedule appears. A sponsor slide and side pots can appear automatically.',
        },
      },
      {
        title: { de: 'Was sehen die Gäste?', en: 'What can guests see?' },
        body: {
          de: 'Die Anzeige zeigt Uhr und Blinds sowie je nach Auswahl Namen, Sitzplätze und Preisgeld. Lange Namen können gekürzt erscheinen. Saisonhighlights schaltest du unter TV / Display ein. Buchungen, Warteliste und private Entscheidungen bleiben am Hauptgerät. Eine Kassenfreigabe erteilst du gesondert.',
          en: 'Guests see the clock and blinds. Depending on your settings they can also see names, seats and prize money. Long names may be shortened. Enable season highlights in TV / Display. The ledger, waiting list and private rulings stay on the host. Cashier access requires separate approval.',
        },
      },
      {
        title: { de: 'Anzeige auf einem anderen Gerät', en: 'Display on another device' },
        body: {
          de: 'Für ein eigenständiges Tablet, einen Laptop oder einen Smart-TV brauchst du zur Kopplung Internet. Wähle „Geräte online verbinden“ und nutze die Einladung unter „Auf anderem Gerät anzeigen“. Prüfe den Kurzcode am Hauptgerät und gib die Anzeige frei.',
          en: 'Pairing a separate tablet, laptop or smart TV needs internet access. Choose “Connect devices online” and use the invitation under “Display on another device”. Check the short code on the host and approve the display.',
        },
      },
      {
        title: { de: 'Navigation', en: 'Navigation' },
        body: {
          de: 'Die Pfeiltasten wechseln Ansicht und Seite. Im Querformat zeigt eine Seite bis zu 15 Personen oder zwei Tische, im Hochformat bis zu sechs Personen oder einen Tisch. Auf dem Touchscreen nutzt du die Pfeile oben. Mit P hältst du den Wechsel an oder setzt ihn fort. Ein Punkt heftet die gewählte Ansicht an. Escape oder T schließt das Fenster.',
          en: 'Use the arrow keys to move between screens and pages. Landscape pages show up to 15 players or two tables. Portrait pages show up to six players or one table. On a touchscreen use the arrows at the top. Press P to pause or resume rotation. Select a dot to pin a screen. Escape or T closes the window.',
        },
      },
      {
        title: { de: 'Bildschirm übertragen', en: 'Connect an external screen' },
        body: {
          de: 'Unter „Teilen / Anzeigen“ findest du je nach Gerät Anleitungen für AirPlay, Chromecast und HDMI. Wenn dein Browser die Funktion unterstützt, kannst du nach dem Start der Online-Kopplung auch „Auf externem Display öffnen (Browser)“ wählen.',
          en: 'Open “Share / Display” for instructions on AirPlay, Chromecast and HDMI, depending on your device. If your browser supports it, you can also choose “Open on External Display (Browser)” after starting online pairing.',
        },
      },
    ],
  },
  {
    id: 'voice-sounds',
    icon: '\uD83D\uDD0A',
    title: { de: 'Sprachansagen und Töne', en: 'Voice announcements and sounds' },
    description: { de: 'Ton prüfen, Countdown wählen und eigene Ansagen einrichten', en: 'Test audio, set the countdown and add custom announcements' },
    items: [
      {
        title: { de: 'Ansagen einschalten', en: 'Enable announcements' },
        body: {
          de: 'Wähle in der Kopfzeile das Mikrofon für Sprachansagen oder die Note für reine Tonsignale. Auf kleinen Bildschirmen findest du die Symbole unter „Weitere Funktionen“. Für das Offline-Spiel lädst du unter „Datensicherung“ die aktuelle Sprache herunter. Ein erneuter Download ergänzt fehlende Dateien. Fehlt eine Aufnahme, kann eine passende Gerätestimme einspringen.',
          en: 'Select the microphone in the header for voice announcements or the musical note for tones only. On small screens look under “More”. For offline play, download the current language under “Data backup”. Download again to fill gaps. If a recording is missing, a compatible device voice may be able to read it aloud.',
        },
      },
      {
        title: { de: 'Lautstärke und Ton prüfen', en: 'Check volume and sound' },
        body: {
          de: 'Öffne im letzten Einrichtungsschritt oder im Spiel über das Zahnrad „Audio & Ansagen“. „Sound“ schaltet die aktuelle Tonausgabe stumm und stellt sie wieder her. Schalte den Ton ein, stelle die Lautstärke ein und teste ihn. Prüfe im Spiel auch die einzelnen Schalter für Sprachansagen, Sound-Effekte, Countdown und Hinweise.',
          en: 'Open “Audio & Announcements” in the last setup step or via the settings icon during play. “Sound” mutes and restores the current output. Turn it on, adjust the volume and test playback. During play, also check the individual switches for voice announcements, sound effects, countdown and alerts.',
        },
      },
      {
        title: { de: 'Countdown', en: 'Countdown' },
        body: {
          de: '„Level-Countdown (letzte 10 s)“ im letzten Einrichtungsschritt steuert die Hervorhebung und den Ton am Ende von Spiellevels und Pausen. Bei aktiver Sprachausgabe hörst du in Spiellevels die Zahlen, in Pausen bei eingeschalteten Tönen Signale. „Countdown-Töne und -Ansagen“ in den Spieleinstellungen schaltet den Countdown-Ton auch für „Call the Clock“ um. Die Anzeige bleibt dabei unverändert.',
          en: 'In the final setup step, “Level countdown (last 10 s)” controls highlighting and audio at the end of levels and breaks. With voice enabled, you hear the numbers during playing levels. During breaks you hear beeps if tones are on. “Countdown sounds and voice” in game settings toggles countdown audio, including “Call the Clock”, without changing the display.',
        },
      },
      {
        title: { de: 'Eigene Audio-Dateien', en: 'Custom audio files' },
        body: {
          de: 'Wähle im letzten Einrichtungsschritt „Audio & Ansagen“ und „Eigene Audio-Dateien“. Öffne eine MP3-, WAV-, OGG- oder M4A-Datei oder ziehe sie in das Feld. Du kannst bis zu 20 Dateien mit je maximal 5 MB hinterlegen. Höre die Datei an. Wähle unter „Zuordnungen“ für eine Ansage zuerst die Sprache, dann die Datei. DE oder EN hat Vorrang vor „Alle“. „Keine“ entfernt die Zuordnung für diese Sprache. Dann kann wieder „Alle“ greifen.',
          en: 'In the final setup step, open “Audio & Announcements”, then “Custom Audio Files”. Select an MP3, WAV, OGG or M4A file or drag it into the box. You can store up to 20 files of up to 5 MB each. Preview a file. Under “Mappings”, find the announcement and select the language first, then the file. DE or EN takes priority over “All”. “None” clears the mapping for that language so “All” can apply again.',
        },
      },
      {
        title: { de: 'Eigene Hinweise planen', en: 'Schedule custom announcements' },
        body: {
          de: 'Öffne im letzten Einrichtungsschritt „Audio & Ansagen“, dann „Benutzerdefinierte Ansagen“ und „Ansage hinzufügen“. Wähle als Auslöser einen Levelstart, die Restzeit, den Pausenbeginn oder eine Spielerzahl. Zähle für die Levelnummer nur Spiellevels. Gib den Text ein, wähle Sprachausgabe und Signalton und prüfe, ob die Ansage aktiviert ist.',
          en: 'In the last setup step, open “Audio & Announcements”, then “Custom Announcements” and “Add Announcement”. Choose a trigger based on the start of a level, time remaining, start of a break or player count. Count only playing levels when entering a level number. Enter the text, choose voice and sound options, then check that the announcement is enabled.',
        },
      },
    ],
  },
  {
    id: 'export-sharing',
    icon: '\uD83D\uDCE4',
    title: { de: 'Export & Teilen', en: 'Export & Sharing' },
    description: { de: 'Ergebnisse teilen, exportieren und archivieren', en: 'Share, export, and archive results' },
    items: [
      {
        title: { de: 'Turnierergebnisse teilen', en: 'Share tournament results' },
        body: {
          de: 'Wähle nach dem Turnier „Text kopieren“ oder „Ergebnis teilen / Screenshot“ für ein PNG-Bild. Mit „7MPX-Link“ kopierst du einen Link zum Ergebnis. Der QR-Code „App installieren“ öffnet die App. Prüfe vor dem Teilen, wer Namen und Geldbeträge sehen darf.',
          en: 'After the tournament, choose “Copy Text” or use “Share Results / Screenshot” for a PNG image. “7MPX link” copies a link to the result. The “Install App” QR code opens the app. Before sharing, consider who should see player names and amounts.',
        },
      },
      {
        title: { de: 'Ergebnisse als CSV', en: 'Results as CSV' },
        body: {
          de: 'Wähle im Ergebnis oder in der Historie „CSV herunterladen“. Jede Zeile enthält Platz, Name, Auszahlung, Rebuys, Add-on, Knockouts und Bilanz. Die Datei verwendet Kommas als Spaltentrenner und einen Dezimalpunkt. Für die Übertragung aller Turnierdaten nutze die Datensicherung.',
          en: 'Choose “Download CSV” in the results or history. Each row lists place, name, payout, rebuys, add-on, knockouts and net balance. The file uses commas between fields and a decimal point. Use a backup to transfer all tournament data.',
        },
      },
      {
        title: { de: 'PDF-Export', en: 'PDF Export' },
        body: {
          de: 'Mit „Ergebnis drucken“ erhältst du nach dem Turnier die Platzierungen, Auszahlungen und Bilanzen. Wähle „PDF herunterladen“, um das Ergebnis als Datei zu speichern. Bei Wiedereinstiegen siehst du die Zahl der Personen und der Einstiege getrennt. In der Liga übernehmen der Ausdruck und das PDF Saison, Wertung, Sortierung und Währung. Auch mehrseitige Tabellen entstehen direkt auf deinem Gerät.',
          en: 'After a tournament, choose “Print Results” for places, payouts and balances. Use “Download PDF” to save a file. Results list players and entries separately if anyone re-entered. League printouts and PDFs use the selected season, ranking method, sort order and currency. Your device creates every page locally.',
        },
      },
      {
        title: { de: 'Turnier-Historie', en: 'Tournament History' },
        body: {
          de: 'Unter „Historie“ findest du die gespeicherten Ergebnisse, Spielerstatistiken sowie Text- und CSV-Export. Für die jüngsten 100 Turniere kann die App zusätzlich die Ereignisprotokolle aufbewahren. Ältere Ergebnisse bleiben erhalten.',
          en: 'Open “History” for saved results, player statistics and text or CSV exports. The app can also keep event logs for the latest 100 tournaments. Older results stay available.',
        },
      },
      {
        title: { de: 'Turnier wiederholen', en: 'Repeat a tournament' },
        body: {
          de: 'Öffne in der Einrichtung „Weitere Funktionen“ und „Historie“. Klappe ein Ergebnis mit gespeicherten Einstellungen auf und wähle „Wiederholen“. Prüfe die übernommenen Namen, Blinds und Einsätze. Die neue Runde beginnt ohne Ergebnisse und Zahlungen. Wähle bei Bedarf Liga oder Serie erneut aus.',
          en: 'In setup, open “More”, then “History”. Expand a result with saved settings and choose “Repeat”. Check the names, blinds and fees carried over. The new game starts without previous results or payments. Select a league or series again if needed.',
        },
      },
    ],
  },
  {
    id: 'league-series',
    icon: '\uD83C\uDFC6',
    title: { de: 'Liga & Serien', en: 'League & Series' },
    description: { de: 'Langfristige Ligen und Turnierserien verwalten', en: 'Manage long-term leagues and tournament series' },
    items: [
      {
        title: { de: 'Liga und Punktesystem anlegen', en: 'Create a league and scoring system' },
        body: {
          de: 'Öffne „Ligen“ und „Neue Liga“. Gib einen Namen ein und wähle eine Vorlage. „Standard“ vergibt 10, 7, 5, 4, 3, 2 und 1 Punkt, „Einfach“ vergibt 5, 3 und 1 Punkt. Bei „Top 10“ erhält der erste Platz zehn Punkte, der zweite neun und so weiter bis zu einem Punkt für Platz zehn. Passe bei Bedarf Plätze und Punkte an und wähle die Wertung.',
          en: 'Open “Leagues” and choose “New League”. Enter a name and choose a preset. “Standard” awards 10, 7, 5, 4, 3, 2 and 1 point. “Simple” awards 5, 3 and 1 point. “Top 10” awards ten points for first place, nine for second and so on down to one point for tenth. Adjust places and points as needed and choose the ranking method.',
        },
      },
      {
        title: { de: 'Spieltag erfassen', en: 'Record a game day' },
        body: {
          de: 'Wähle in der Einrichtung die Liga oder öffne in der Liga „Neuen Spieltag starten“. Prüfe vor dem Start die Zuordnung und die aktive Saison. Wenn du das Ergebnis bestätigst, trägt die App den Spieltag ein. Eine bereits gespielte Runde kannst du unter „Spieltage“ mit „Manuell eintragen“ nachtragen.',
          en: 'Select a league in setup or choose “Start New Game Day” in the league. Check the league and active season before starting. Confirming the result records the game day. To add a game you already played, open “Game Days” and select “Manual Entry”.',
        },
      },
      {
        title: { de: 'Liga-Tabelle live', en: 'Live league standings' },
        body: {
          de: 'Öffne bei einem Ligaturnier „Liga-Tabelle live anzeigen“, auf kleinen Bildschirmen unter „Weitere Funktionen“. Die Vorschau der aktiven Saison berücksichtigt die Endplätze ausgeschiedener Spieler. Für Aktive zählt vorläufig der bereits sichere Platz, etwa Platz sieben bei sieben Verbliebenen. Pfeile zeigen die Veränderung gegenüber dem bisherigen Stand. Auch die TV-Ansicht aktualisiert sich.',
          en: 'During a league tournament, select “Show live league table”, under “More” on small screens. The active season preview includes the finishing positions of eliminated players. Active players provisionally receive the place they have secured, such as seventh with seven remaining. Arrows show changes from the previous standings. The TV screen updates too.',
        },
      },
      {
        title: { de: 'Saisons verwalten', en: 'Manage seasons' },
        body: {
          de: 'Lege in den Liga-Einstellungen unter „Saisons“ eine Saison an, tippe auf ihren Namen und speichere die Einstellungen. Prüfe vor dem ersten Spieltag die aktive Saison. Wähle in der Tabelle „Alle Saisons“, um auch ältere Spieltage zu sehen. Zum Jahreswechsel kannst du die Saison beenden und eine neue aktivieren.',
          en: 'Under “Seasons” in league settings, create a season, tap its name and save the settings. Check the active season before the first game day. Select “All Seasons” in the standings to include older games. At the end of the year you can close the season and activate a new one.',
        },
      },
      {
        title: { de: 'Wertung auswählen', en: 'Choose a ranking method' },
        body: {
          de: 'Bei „Punkte“ zählt die Punkteskala der Liga. Beim „ELO-Rating“ legt der K-Faktor fest, wie stark sich Ergebnisse auswirken. Bei „Gewichtete Punkte“ gibst du mit einem Abklingfaktor unter 1 neueren Spieltagen mehr Gewicht. Im Reiter „H2H“ vergleichst du direkte Begegnungen.',
          en: '“Points” uses the league’s scoring scale. For “ELO Rating”, the K-factor controls how much results affect ratings. With “Weighted Points”, a decay factor below 1 gives recent games more weight. Open the “H2H” tab to compare players head to head.',
        },
      },
      {
        title: { de: 'Geldbeträge je Währung prüfen', en: 'Check amounts by currency' },
        body: {
          de: 'Bei mehreren Währungen wählst du für Tabelle, Finanzen und Diagramme die Währung der Auswertung. Nur Geldbeträge wechseln. Rang, Siege und Teilnahmen beziehen sich weiterhin auf alle ausgewählten Spieltage. Alte Spieltage ohne Währungsangabe zählen als Euro. Unter Spieltage steht jede Runde in ihrer eigenen Währung. Wenn du nur Datum, Bezeichnung, Ort oder Notizen änderst, bleiben die erfassten Ergebnisse erhalten.',
          en: 'For a league with multiple currencies, select a currency in Standings, Finances or Charts. The choice affects monetary values only. Rank, wins and appearances still cover all selected games. Older games without a currency use euros. Game Days shows each game in its own currency. Changing just the date, label, venue or notes preserves the recorded results.',
        },
      },
      {
        title: { de: 'Spieltag und Punkte korrigieren', en: 'Edit a game day or adjust points' },
        body: {
          de: 'Unter „Spieltage“ kannst du Teilnehmer, Startgelder und Gaststatus für einen manuellen Spieltag erfassen. Für einen Bonus oder Abzug öffne in der Tabelle „Korrektur“. Wähle die Person, trage positive oder negative Punkte und den Grund ein. Prüfe die Auswirkung auch in anderen Saisons, in denen die Person mitgespielt hat.',
          en: 'Under “Game Days”, enter participants, buy-ins and guest status for a manual game day. To award a bonus or apply a penalty, select “Correction” in the standings. Choose the player, enter positive or negative points and give a reason. Check the effect in other seasons the player participated in as well.',
        },
      },
      {
        title: { de: 'Turnierserie anlegen', en: 'Create a tournament series' },
        body: {
          de: 'Öffne in der Einrichtung „Weitere Funktionen“, „Serien“ und „Serie erstellen“. Gib Name und Zeitraum ein. Wähle als Wertung Punkte, Bilanz oder durchschnittliche Platzierung und bei Bedarf eine Mindestzahl an Turnieren. Tippe vor dem Start der Runde auf „Turnier verknüpfen“. Später öffnest du die Serie und änderst die Wertung unter „Punktesystem“. Du kannst die Tabelle als Text oder CSV und die Serie als JSON-Datei exportieren.',
          en: 'In setup, choose “More”, “Series” and “Create Series”. Enter a name and date range. Rank by points, net balance or average place and optionally require a minimum number of tournaments. Choose “Link Tournament” before starting the game. To change the ranking later, expand the series and choose “Point System”. Export the standings as text or CSV and the series as a JSON file.',
        },
      },
      {
        title: { de: 'Liga teilen', en: 'Share a league' },
        body: {
          de: 'Öffne die Ligatabelle und wähle „QR“ oder „7MPX-Link“, um einen Stand zur Ansicht zu teilen. Für den Austausch von Ligadaten nutze „JSON exportieren“ und auf dem Zielgerät „Liga importieren“. Prüfe vor der Weitergabe Namen und Beträge. Verwende für einen vollständigen Gerätewechsel die Datensicherung.',
          en: 'In the league standings, choose “QR” or “7MPX link” to share a snapshot for viewing. To transfer league data, choose “Export JSON”, then “Import League” on the destination device. Check names and amounts before sharing. Use a backup for a full device transfer.',
        },
      },
      {
        title: { de: 'Spielerliste aus der Liga', en: 'Roster from league games' },
        body: {
          de: 'Startest du einen neuen Spieltag aus der Liga, übernimmt die App bekannte Namen aus den letzten fünf Spieltagen dieser Liga. „Nächster Spieltag“ unter „Basis“ beginnt dagegen mit der letzten Besetzung. Prüfe die Liste vor dem Start. Entferne abwesende Personen und ergänze neue Gäste.',
          en: 'Starting a new game day from the league uses names from that league’s last five game days. “Next game day” under “Basics” starts with the most recent roster. Check the list before starting. Remove anyone who is absent and add new guests.',
        },
      },
      {
        title: { de: 'Tabelle sortieren', en: 'Sort the standings' },
        body: {
          de: 'Tippe auf eine Spaltenüberschrift, etwa Punkte, Bilanz oder Name. Ein zweiter Tipp kehrt die Reihenfolge um. Die App merkt sich die Sortierung für das nächste Öffnen.',
          en: 'Select a column heading such as points, balance or name. Select it again to reverse the order. The app remembers the sort order next time you open the table.',
        },
      },
      {
        title: { de: 'Ligadiagramme lesen', en: 'Read league charts' },
        body: {
          de: 'Öffne nach mindestens zwei Spieltagen den Reiter „Charts“. Wähle Punkte-Verlauf, Platzierungen oder Bilanz. Blende einzelne Personen ein oder aus. Bei mehreren Währungen prüfe die für die Bilanz ausgewählte Währung.',
          en: 'After at least two game days, open “Charts”. Choose “Points Trend”, “Placements” or “Balance”. Show or hide individual players. With multiple currencies, check which currency is selected for balances.',
        },
      },
    ],
  },
  {
    id: 'settings-customization',
    icon: '\u2699\uFE0F',
    title: { de: 'Einstellungen & Anpassung', en: 'Settings & Customization' },
    description: { de: 'App personalisieren und konfigurieren', en: 'Personalize and configure the app' },
    items: [
      {
        title: { de: 'Hell, dunkel oder automatisch', en: 'Light, dark or automatic' },
        body: {
          de: 'Wähle in der Kopfzeile der Einrichtung „System“, „Hell“ oder „Dunkel“. Auf kleinen Bildschirmen öffnest du dafür „Weitere Funktionen“. „System“ folgt der Darstellung deines Geräts. Die App merkt sich deine Wahl.',
          en: 'In the setup header, choose “System”, “Light” or “Dark”. On small screens, open “More” first. “System” follows your device’s appearance. The app remembers your choice.',
        },
      },
      {
        title: { de: 'Akzentfarbe', en: 'Accent colour' },
        body: {
          de: 'Öffne im Spiel über das Zahnrad „Einstellungen“ und dann „Darstellung“. Wähle unter „Akzentfarbe“ eine der sechs Farben für Schaltflächen und Hervorhebungen.',
          en: 'During play, use the gear icon to open “Settings”, then “Appearance”. Under “Accent Color”, choose one of six colours for buttons and highlights.',
        },
      },
      {
        title: { de: 'Hintergrundbild', en: 'Background' },
        body: {
          de: 'Wähle im Spiel unter „Darstellung“ eine der acht Vorschauen für den Hintergrund. „Keins“ entfernt das Muster.',
          en: 'During play, choose one of eight background previews under “Appearance”. Choose “None” to remove the pattern.',
        },
      },
      {
        title: { de: 'Sprache wechseln', en: 'Switch language' },
        body: {
          de: 'Wähle in der Einrichtung oder Liga DE oder EN, auf kleinen Bildschirmen unter „Weitere Funktionen“. Das ändert die Sprache von Oberfläche und Ansagen. Eigene Texte bleiben erhalten. Lade für den Offline-Betrieb das passende Sprachpaket unter „Datensicherung“.',
          en: 'Choose DE or EN in setup or league mode, under “More” on small screens. This changes the interface and announcement language. Your own text stays as entered. For offline use, download the corresponding language pack under “Data backup”.',
        },
      },
      {
        title: { de: 'Datensicherung und Backup', en: 'Data backup and restore' },
        body: {
          de: 'Wähle „Backup exportieren“ und suche die angezeigte JSON-Datei in deinen Downloads. Bestätige erst dann, dass du sie gespeichert hast. Beim Import kannst du vor dem Ersetzen eine Sicherung der aktuellen Daten herunterladen. Prüfe auch diese Datei vor der Bestätigung.',
          en: 'Choose “Export backup” and locate the named JSON file in your downloads before confirming that you saved it. During import you can download a backup of your current data before replacing it. Check for this file before confirming too.',
        },
      },
      {
        title: { de: 'App installieren und offline testen', en: 'Install and test the app offline' },
        body: {
          de: 'Wähle in der Einrichtung „Weitere Funktionen“ und „App installieren“. Folge der Anleitung für dein Gerät. Öffne die App vor dem Spiel einmal online, lade bei Bedarf die Ansagen und prüfe unter „Datensicherung“ die Offline-Bereitschaft. Teste den Start ohne Netz genau dort, wo du spielen möchtest.',
          en: 'In setup, select “More”, then “Install App”. Follow the instructions for your device. Before the game, open the app online, download any announcements you need and check offline readiness under “Data backup”. Test opening the app without a network connection in the browser or installed app you plan to use.',
        },
      },
      {
        title: { de: 'Automatischer Levelwechsel und Anzeige', en: 'Automatic level changes and display' },
        body: {
          de: 'Öffne im Spiel über das Zahnrad „Timer & Spielfluss“. „Automatisch weiter“ lässt die Uhr ins nächste Level oder in die Pause wechseln. Ist die Option aus, bleibt die Uhr bei null stehen. Wechsle dann manuell zum nächsten Level und starte die Uhr. „Große Anzeige“ vergrößert Uhr und Blinds. „Vollbild“ nutzt bei Unterstützung durch den Browser den ganzen Bildschirm.',
          en: 'During play, open “Timer & Game Flow” via the gear icon. “Auto-advance” moves the clock into the next level or break. With it turned off, the clock stops at zero. Advance manually and start the clock again. “Large display” enlarges the clock and blinds. “Fullscreen” uses the entire screen if your browser supports it.',
        },
      },
      {
        title: { de: 'Entscheidungszeit einstellen', en: 'Set the decision time' },
        body: {
          de: 'Stelle unter „Timer & Spielfluss“ die Dauer für „Call the Clock“ auf 10 bis 300 Sekunden. Die Vorgabe beträgt 30 Sekunden. Starte die Entscheidungsfrist im Spiel mit C oder über die entsprechende Aktion.',
          en: 'Under “Timer & Game Flow”, set “Call the Clock” to between 10 and 300 seconds. The default is 30 seconds. During play, press C or select the corresponding action to start the decision timer.',
        },
      },
      {
        title: { de: 'Einzeltasten und Rückgängig', en: 'Single keys and undo' },
        body: {
          de: 'Öffne im Spiel „Einstellungen“ und dann „Tastenkürzel“. Schalte die Einzeltasten aus, um versehentliche Aktionen zu vermeiden. Bei geöffneten Dialogen oder wenn ein Eingabefeld oder eine Schaltfläche den Fokus hat, greifen die Einzeltasten ohnehin nicht. Strg+Z und Strg+Umschalt+Z bleiben bei ausgeschalteten Einzeltasten verfügbar. Auf dem Mac verwendest du ⌘ statt Strg.',
          en: 'During play, open “Settings” and find “Keyboard Shortcuts”. Turn off single keys to prevent accidental actions. They already pause while a dialog is open or a field or button has focus. Ctrl+Z and Ctrl+Shift+Z still work when single keys are turned off. On a Mac, use ⌘ instead of Ctrl.',
        },
      },
      {
        title: { de: 'TV-Anzeige vorbereiten', en: 'Set up the TV display' },
        body: {
          de: 'Öffne im Spiel unter „Einstellungen“ den Bereich „TV / Display“. Wähle Layout und Ansichten aus und stelle das Wechselintervall auf 5 bis 60 Sekunden. Die Vorgabe beträgt 15 Sekunden. Hinterlege bei Bedarf Clubname, Logo, Slogan und Sponsorentext. Der Einbrennschutz verschiebt das Bild alle zwei Minuten um wenige Pixel.',
          en: 'During play, open “TV / Display” under “Settings”. Choose the layout and screens, then set the rotation interval to 5–60 seconds. The default is 15 seconds. Optionally add your club name, logo, tagline and sponsor text. Burn-in protection shifts the picture by a few pixels every two minutes.',
        },
      },
    ],
  },
];

export const faqEntries: FaqEntry[] = [
  {
    question: { de: "Wie starte ich eine Runde ganz ohne Startgeld?", en: "How do I play without a buy-in?" },
    answer: {
      de: "Wähle „Spielabend“ → „Runde“. Zum Testen kannst du mit acht Platzhaltern spielen. Bei „Freizeit · Platzierung“ kannst du über „Nur Platzierung“ auch die Punkte abschalten. Wenn du allein Blinds und Pausen brauchst, wähle „Sofort-Timer“. Im klassischen Turnier kannst du Startgeld, Rebuy und Add-On jeweils auf 0 setzen. Lass für eine Runde ohne Geld auch Bountys und Zuschüsse ausgeschaltet.",
      en: "Choose “Game night” → “Round”. Try it with eight placeholders. In “Casual · Finish order”, choose “Places only” to disable points too. If you only need blinds and breaks, choose “Instant clock”. In a classic tournament, set the buy-in, rebuy and add-on costs to 0. Keep bounties and contributions off to play without money.",
    },
  },
  {
    question: { de: "Warum startet der Timer nicht zur Einladungszeit?", en: "Why does the clock not start at the invitation time?" },
    answer: {
      de: "„Planen“ legt den Termin für Gäste und Kalender fest. Für einen Countdown wähle vor dem Start unter „Uhr“ → „Zeitplan & Blinds“ die automatische Startzeit und bestätige die Vorschau. Die Uhr verwendet die nächste passende Uhrzeit vor Ort.",
      en: "“Plan” sets the date for guests and calendars. For a countdown, select the automatic start time before play under “Clock” → “Schedule & blinds” and confirm the preview. The clock uses the next occurrence in local time.",
    },
  },
  {
    question: { de: "Wann endet ein Zeitturnier?", en: "When does a timed tournament end?" },
    answer: {
      de: "Das Zeitlimit gilt für alle Level zusammen und enthält geplante Pausen. Manuelles Anhalten unterbricht die Gesamtzeit. Eine Änderung am Blindplan verändert das Limit nicht. Nach Ablauf beendest du die Hand, trägst die restlichen Chipstände ein und bestätigst das Ergebnis.",
      en: "The limit covers all levels and scheduled breaks. Pausing manually suspends the overall clock. Editing the blind schedule leaves the limit unchanged. When time runs out, finish the hand, enter the remaining stacks and confirm the result.",
    },
  },
  {
    question: { de: "Warum reicht der Chipwert im Koffer und trotzdem fehlen Chips?", en: "Why can a case have enough value but too few chips?" },
    answer: {
      de: "Für jeden Startstack und jeden Extra-Einstieg braucht die App dieselbe Anzahl Chips je Wert. Versuche den vorgeschlagenen kleineren Stack, weniger Reserven oder andere Stückelungen. Prüfe anschließend, ob der erste Chipwechsel mit dem Restbestand klappt.",
      en: "Every starting stack and extra entry needs the same count of each denomination. Try a suggested smaller stack, fewer reserves or a different chip mix. Then check whether the remaining stock covers the first colour-up.",
    },
  },
  {
    question: { de: "Wie kommen Rückmeldungen in die Gästeliste?", en: "How do RSVPs reach the guest list?" },
    answer: {
      de: "Nachrichten zu einer geteilten Einladung trägst du selbst unter „Planen“ ein. Im Spielerportal prüfst du jede Rückmeldung unter „Geräte“ und wählst „Übernehmen“. Sind alle Plätze belegt, landet eine weitere Zusage auf der Warteliste. Für eine laufende Runde bleibt die Besetzung bestehen.",
      en: "Enter replies to a shared invitation yourself under “Plan”. In the player portal, review each RSVP under “Devices” and select “Accept”. If all seats are taken, the next acceptance joins the waiting list. An active round keeps its existing field.",
    },
  },
  {
    question: { de: "Welche Daten sehen Gäste auf dem Handy?", en: "What can guests see on a phone?" },
    answer: {
      de: "Freigegebene Geräte sehen Uhr, Blinds und Spielerzahl. Für einen persönlichen Platz musst du das Gerät einer Person zuordnen. Titel und Termin sowie die Tageswertung mit Namen haben eigene Freigaben. Der gemeinsame TV-Bildschirm kann je nach Profil Namen zeigen, auch wenn sie im Spielerportal verborgen sind.",
      en: "Approved devices see the clock, blinds and player count. To show a personal seat, assign the device to a player. Sharing the title and date is separate from sharing named standings. Depending on the profile, the shared TV can show names even when they are hidden in the player portal.",
    },
  },
  {
    question: { de: "Warum weichen Ligapunkte und Spielabendpunkte voneinander ab?", en: "Why do league points differ from game night scores?" },
    answer: {
      de: "Bei „In eine Liga übernehmen“ zählt die Punktetabelle der gewählten Liga für die Platzierung. Die App übernimmt außerdem die Teilnahme-, K.-o.- und Titelboni der Runde. Die im Rundenarchiv gespeicherte Spielabendwertung bleibt unverändert.",
      en: "“Record in a league” uses the selected league’s points for finishing positions. It also carries across participation, knockout and champion bonuses from that round. The game night scores in the round archive stay unchanged.",
    },
  },
  {
    question: { de: 'Wie lese ich Gewinnverlauf und ROI?', en: 'How do I read the profit chart and ROI?' },
    answer: {
      de: 'Wähle unter Statistiken einen Zeitraum und bei Bedarf die Währung. Der Gewinnverlauf addiert die gespeicherten Bilanzen. Jeder Punkt steht für ein gespieltes Turnier. Wer aussetzt, hat dort keinen Punkt. Der ROI zeigt die Bilanz eines Turniers im Verhältnis zum gesamten Einsatz einschließlich Wiedereinstiegen, Rebuys, Add-ons und Kopfgeld. Bei 20 € Einsatz und 25 € Einnahmen sind das 5 € Gewinn und 25 % ROI.',
      en: 'In Statistics, choose a period and a currency if needed. The profit chart adds up recorded balances. Each point marks a tournament played. There is no point for a missed game. ROI compares the balance for one tournament with the full cost, including re-entries, rebuys, add-ons and bounties. Spending €20 and receiving €25 gives a €5 profit and 25% ROI.',
    },
  },
  {
    question: { de: 'Was sagt der Dateicode aus?', en: 'What does the file code mean?' },
    answer: {
      de: 'Der Kurzcode wird lokal aus dem Dateiinhalt berechnet. Er hilft beim Vergleich der Geräte. Auch eine neu erzeugte Sicherung kann einen anderen Code haben. Der Code schützt die Datei weder vor Einsicht noch vor Manipulation. Öffne nur eigene Sicherungen. Fehlt der Code, prüfe Datum, Version und Umfang.',
      en: 'The short code is calculated locally from the file contents to help compare files on two devices. A fresh export can have a different code. The code provides no encryption or proof of authenticity. Only open your own backups. If no code is available, check the date, version and contents.',
    },
  },
  {
    question: { de: 'Wie lange gilt die Offline-Prüfung?', en: 'How long is the offline check valid?' },
    answer: {
      de: 'Die Anzeige gilt zum Prüfzeitpunkt für diese Webadresse, dieses Browserprofil und die gewählte Sprache. Prüfe nach einem Update, nach dem Löschen von Browserdaten und vor dem Spiel erneut. Teste Ton und TV am echten Gerät. Die Kopplung weiterer Geräte benötigt Internet.',
      en: 'The result applies at the time of the check to this site, browser profile and selected language. Check again after updates, after clearing browser data and before play. Test sound and TV on your actual devices. Pairing additional devices requires internet access.',
    },
  },
  {
    question: { de: 'Was zählt bei Serien und Rekorden?', en: 'What counts towards streaks and records?' },
    answer: {
      de: 'Serien zählen aufeinanderfolgende eigene Teilnahmen im gewählten Zeitraum. Wer gewinnt, einmal aussetzt und wieder gewinnt, hat zwei Siege in Folge. Für eine Serie im Geld zählt eine Platzprämie. Für Rekorde zählen auch Gäste und Streichergebnisse. Die Ligapunkte bleiben unverändert.',
      en: 'Streaks count consecutive appearances in the selected period. Win, skip a game and win again for a two-game winning streak. A cash streak requires a placement payout. Records include guests and dropped results. League points stay unchanged.',
    },
  },
  {
    question: { de: 'Warum ändert sich die Anzeige beim Sprachwechsel?', en: 'What changes when I switch language?' },
    answer: {
      de: 'DE und EN ändern die Anzeige von Datum, Beträgen und Standardfarben. Eigene Namen, individuelle Pausen und die gewählte Währung bleiben erhalten. Die Ergebnis-CSV verwendet feste Spalten und einen Dezimalpunkt. Die Sprache rechnet kein Geld um.',
      en: 'DE and EN change how dates, amounts and standard colours appear. Your names, custom breaks and selected currency stay the same. Results CSV files use fixed columns and a decimal point. Changing language does not convert currency.',
    },
  },
  { question: { de: "Wie nutze ich Favoriten und mobile Turnierleitung?", en: "How do I use favorites and mobile controls?" },
    answer: { de: "Markiere Vorlagen mit einem Stern. Unter „Basis“ findest du sie zusammen mit dem nächsten Ligaspieltag. Starte aus der Vorschau oder lade den Entwurf zum Bearbeiten. Bei der Ligaauswahl kannst du Blinds, Einsätze und Auszahlung als Vorgaben speichern. Ohne Vorgaben gelten die Standardwerte. Unter Spieler wählst du Stammgäste aus. Im Spiel steuert die mobile Leiste die Uhr. Offene Beträge führen direkt zu den Zahlungen.", en: "Star a template to find it alongside the next league game in Basics. Start from the preview or load the draft to make changes. Save blinds, fees and payouts next to the league selector. Without saved rules the app uses defaults. Select regulars in Players. Use the mobile bar for the clock and the outstanding balance to open payments." } },
  { question: { de: "Wie nutze ich Saisonfinale und Meisterhistorie?", en: "How do I use season finals and champions?" },
    answer: { de: "Öffne in der Liga unter Tabelle das Saisonfinale. Wähle eine Saison und mindestens zwei Qualifikationsplätze in den Ligaeinstellungen. Der Bonus gilt je Platz vor dem letzten Finalisten. Der Beitrag pro Teilnahme errechnet einen optionalen Zuschuss, auch über alle Saisons. Prüfe bereits verwendete Beiträge vor der Übernahme. Das Finale startet als separater Entwurf ohne Ligapunkte.", en: "Select a season and at least two qualifying places, then open the final in the league standings. Set a chip bonus per rank and an optional contribution per attendance across one or all seasons. Check prior spending before creating a standalone draft without league points." } },
  {
    question: { de: 'Wie richte ich ein großes Turnier ein?', en: 'How do I set up a large tournament?' },
    answer: {
      de: 'Schnellstart und Assistent unterstützen bis zu 48 Personen. Unter Spieler kannst du 96 freischalten. Ohne eigenen Sitzplan entstehen ab 21 Personen automatisch Tische mit acht Plätzen. Suche im Sitzplan nach Namen oder Tisch. Im Spiel wechseln die Pfeiltasten zwischen Treffern. Tab führt zu den Aktionen, Escape zur Suche.',
      en: 'Quick start and the wizard support up to 48 people. Choose 96 under Players for larger fields. With 21 or more players and no custom plan, the app creates tables of eight. Search seats by name or table. In play, use the arrows to navigate results, Tab for actions and Escape to return to search.',
    },
  },
  {
    question: { de: 'Was passiert, wenn ein Tisch noch nicht fertig ist?', en: 'What if a table has not finished yet?' },
    answer: {
      de: 'Im klassischen Turnier bleibt bei Hand für Hand die pausierte Uhr gesperrt, bis du alle belegten Tische direkt bei der Uhr bestätigt hast. Unter Turnierleitung → Regeln kannst du eine Ausnahme für die aktuelle Hand begründen. Die Uhr startest du danach selbst. Prüfe nach einem Platzwechsel erneut Button und Blinds.',
      en: 'During hand-for-hand play in a classic tournament, the paused clock stays locked until you confirm all occupied tables at the clock. Under Tournament director → Rules, record a reason for a one-hand exception. Start the clock separately. Recheck the button and blinds after a move.',
    },
  },
  {
    question: { de: 'Wo finde ich Kasse und Warteliste?', en: 'Where are the ledger and waiting list?' },
    answer: {
      de: "Öffne im Spiel unter Spieler die Turnierleitung. Die Kasse unterstützt Teilbeträge und unbare Zahlungen. Bei der Anmeldung siehst du die Warteliste. Suche und Scrollposition bleiben während der Runde für jeden Bereich erhalten. Die Uhr lässt sich direkt in der Turnierleitung bedienen.",
      en: "Open Tournament director under Players. Use Ledger for partial and digital payments. Find the waiting list under Registration. Each section remembers its search and scroll position during the game. You can operate the timer from here.",
    },
  },
  {
    question: { de: 'Wie rückt jemand nach?', en: 'How do I seat someone from the waiting list?' },
    answer: {
      de: 'Wähle unter Spieler eine Grenze von 20, 48 oder 96 Startplätzen. Bei längeren Listen kannst du den Rest auf die Warteliste setzen. Unter Anmeldung kannst du weitere Namen einfügen oder eine einfache CSV mit Namen in der ersten Spalte einlesen. Nur während der Nachmeldung mit freiem Platz lassen sich anwesende oder wartende Personen setzen. Prüfe Stack und Zahlung vor der Bestätigung.',
      en: 'Under Players, choose a limit of 20, 48 or 96 starting seats. You can put extra names on the waiting list. In Registration, paste names or load a simple CSV with names in the first column. Seat present or waiting players during late registration if a seat is free. Check the stack and payment before confirming.',
    },
  },
  {
    question: { de: 'Wie prüfe ich die Sicherung vor dem Spiel?', en: 'How do I test a backup before playing?' },
    answer: {
      de: 'Wähle unter Datensicherung „Wiederherstellung testen“ und öffne deine JSON-Datei. Die Probe prüft eine getrennte Datenbank. Die Datei enthält private Angaben. Bewahre sie geschützt auf und prüfe vor einem Gerätewechsel die Übernahme im Zielprofil.',
      en: 'Choose Test a restore under Data backup and open the JSON file. The trial uses a separate database. The file contains private data. Store it securely and verify the import in the target profile before switching devices.',
    },
  },
  {
    question: { de: 'Was ist in der Datensicherung enthalten?', en: 'What does a backup contain?' },
    answer: {
      de: 'Die JSON-Datei sichert Turniere, Spielstand, Zahlungen, Vorlagen, Ligen, Serien und Spieleinstellungen. Sprache, heller oder dunkler Modus, Akzentfarbe und Hintergrund bleiben im Browserprofil. Eigene Audioaufnahmen bleiben auf dem Gerät. Beim Wiederherstellen siehst du die Anzahl der Einträge und fehlende Aufnahmen. Bewahre die Datei vertraulich auf.',
      en: 'The JSON file saves tournaments, game progress, payments, templates, leagues, series and game settings. Language, light or dark mode, accent color and background stay in your browser profile. Custom recordings stay on this device. The restore preview shows record counts and missing recordings. Keep the file private.',
    },
  },
  {
    question: { de: 'Warum steht bei „Backup bestätigt“ „noch nie“?', en: 'Why does “Confirmed backup” say “never”?' },
    answer: {
      de: 'Die App kann den Download anfordern und die Daten prüfen. Ob die Datei gespeichert wurde, weiß nur dein Browser. Suche die angezeigte JSON-Datei in deinen Downloads. Tippe erst dann auf „Ich habe die Datei gespeichert“. Downloads aus früheren Versionen zählen als unbestätigt.',
      en: 'The app checks the data and requests a download. Only your browser knows if it was saved. Find the named JSON file in your downloads before tapping “I saved the file”. Earlier downloads are untouched and count as unconfirmed.',
    },
  },
  {
    question: { de: 'Wie spiele ich ein Backup sicher ein?', en: 'How do I restore a backup safely?' },
    answer: {
      de: 'Öffne „Backup importieren“ im Setup und prüfe nach der automatischen Probe Datum, Umfang und Dateicode. Lass die Vorab-Sicherung aktiviert und wähle „Aktuelle Daten herunterladen“. Prüfe, ob die Datei vorliegt, bevor du das Ersetzen bestätigst. Ohne Vorab-Sicherung kannst du die bisherigen Daten verlieren.',
      en: 'Choose “Import backup” in setup and check the date, contents and file code after the automatic trial. Keep the option to save current data enabled and choose “Download current data”. Find the file before confirming the replacement. Skipping this step risks losing the current data.',
    },
  },
  {
    question: { de: 'Was bedeutet der Hinweis auf Rohdaten?', en: 'What does the raw data warning mean?' },
    answer: {
      de: 'Die App prüft die erzeugte Datei nach denselben Regeln wie beim Import. Bei ungültigen Daten oder mehr als 32 MB kannst du die Rohdaten zur Prüfung herunterladen. Die App kann diese Datei so nicht wiederherstellen. Bewahre deine letzte funktionierende Sicherung auf.',
      en: 'The app checks the generated file using the same rules as for imports. If the contents are invalid or the file exceeds 32 MB, you can still download the raw data for review. The app cannot restore that file as it stands. Keep your last working backup.',
    },
  },
  {
    question: { de: 'Wo liegen meine Daten?', en: 'Where is my data stored?' },
    answer: {
      de: 'Turniere und Ligen liegen im Browserprofil unter der verwendeten Webadresse. Andere Browser und andere Websites haben jeweils einen eigenen Datenbestand. Sichere deine Daten vor einem Gerätewechsel oder dem Löschen von Websitedaten. Bei eingeschränktem Speicher ist die Wiederherstellung gesperrt. Exportiere deine Daten vor dem Schließen.',
      en: 'Tournaments and leagues are stored in the browser profile for the web address you use. Other browsers and addresses have separate data. Export a backup before switching devices or clearing site data. In limited storage mode, export before closing the app. Restoring is disabled in this mode.',
    },
  },
  {
    question: { de: 'Warum ist das zweite Fenster gesperrt?', en: 'Why is a second window blocked?' },
    answer: {
      de: 'Nutze nur ein Hauptfenster zur Turnierleitung. Unterstützt dein Browser die Sperre, verhindert er gleichzeitige Änderungen. Für einen Wechsel schließe das bisherige Hauptfenster und wähle im neuen „Erneut versuchen“. Für die TV-Anzeige öffne das zweite Fenster über „Teilen / Anzeigen“.',
      en: 'Use one main window to manage the tournament. Supported browsers prevent simultaneous edits. To switch windows, close the previous main window and choose “Try again” in the new one. For TV, open a second window through “Share / Display”.',
    },
  },
  {
    question: { de: 'Wie zählt die Kasse bei einer Korrektur?', en: 'How does settlement handle a correction?' },
    answer: {
      de: "Jede Zahlung zählt für den jeweiligen Einstieg. Bei einer Korrektur bleibt die Turnier-ID gleich, der Spieltag wird aktualisiert. Ein ausdrücklich neu gestartetes Turnier beginnt ohne Zahlungen. Prüfe bei der Auszahlung in der Abrechnung Platz, Namen, Betrag und Zahlungsart. Warte auf die lokale Speicherung. Bei einem Fehler prüfe das Journal und wiederhole die Buchung. Bezahlte Preise bleiben in der Liste gesperrt, bis du sie gezielt stornierst.",
      en: "Payments belong to individual entries. A correction updates the same result and game day. Starting a new tournament clears payments. Before paying out, check the place, name, amount and payment method in settlement. Wait for the local save. If it fails, check the ledger and retry. A paid prize stays locked until you reverse it.",
    },
  },
  {
    question: { de: 'Können bei der Jahresliga schwache Ergebnisse gestrichen werden?', en: 'Can weak results be dropped in a season-long league?' },
    answer: {
      de: 'Wähle in den Liga-Einstellungen bei Streichergebnissen die Zahl der besten Spieltage. Bei zwölf Turnieren und dem Wert 10 zählen die zehn besten Ergebnisse jeder Person für die Punktewertung. Unter „Qualifikationsplätze“ legst du fest, wie viele Personen das Finale erreichen können. Achte auf die Mindestteilnahme und die Markierung Q in der Tabelle.',
      en: 'In league settings, set how many of the best results to count. With twelve tournaments and a value of 10, each player’s ten best results count towards the points total. Use “Qualification spots” to set how many players can reach the final. Check minimum participation and look for the Q marker in the standings.',
    },
  },
  {
    question: { de: 'Wie bekomme ich unser Club-Logo auf den Fernseher?', en: 'How do I get our club logo onto the TV?' },
    answer: {
      de: 'Öffne im Spiel über das Zahnrad „TV / Display“ und „Club-Branding für den TV“. Lade das Logo hoch und ergänze bei Bedarf Clubname, Slogan und Sponsorentext. Das Logo erscheint auch auf gekoppelten TV-Anzeigen. Prüfe die Vorschau, bevor du den Bildschirm zeigst.',
      en: 'During play, use the gear icon to open “TV / Display”, then “Club branding for the TV”. Upload your logo and optionally add your club name, tagline and sponsor text. The logo also appears on paired TV displays. Check the preview before showing the screen.',
    },
  },
  {
    question: { de: 'Kann ich die Spielerliste aus WhatsApp übernehmen?', en: 'Can I take the player list from WhatsApp?' },
    answer: {
      de: 'Ja. Öffne in der Einrichtung „Spieler“ und „Liste einfügen“. Füge einen Namen pro Zeile ein oder trenne die Namen mit Kommas. Die App entfernt Nummerierungen und Aufzählungszeichen. Prüfe in der Vorschau, welche Namen nur einmal übernommen werden, und bestätige die neue Liste.',
      en: 'Yes. In setup, open “Players” and choose “Paste list”. Enter one name per line or separate names with commas. The app removes numbering and bullets. Check which names appear only once in the preview, then confirm the new roster.',
    },
  },
  {
    question: { de: 'Wie rechne ich nach dem Turnier ab („Wer zahlt wem“)?', en: 'How do I settle up after the tournament ("who pays whom")?' },
    answer: {
      de: 'Öffne nach dem Turnier „Abrechnung“. Erfasste Zahlungen werden einmal angerechnet. Falls du keine Zahlungen erfasst hast, wähle, ob ihr alles hinterher verrechnet oder die Einsätze schon in der Kasse liegen. „Abrechnung kopieren“ legt die Liste in die Zwischenablage.',
      en: 'Open “Settle up” after the tournament. Recorded payments are credited once. If no payments were recorded, choose whether to settle everything afterwards or assume all entry fees are already in the cash box. Copy the list to your clipboard to share it.',
    },
  },
  {
    question: { de: 'Wie behalte ich den Überblick, wer schon bezahlt hat?', en: 'How do I keep track of who has paid?' },
    answer: {
      de: "Öffne im Spielerbereich 💶. Tippe auf den offenen Betrag, um ihn bar zu buchen. Rebuy und Add-on erhöhen den Betrag. Jeder Wiedereinstieg zählt separat. Ein zweiter Tipp hebt die Zahlung erst nach ausdrücklicher Bestätigung auf. Auf einem gekoppelten Gerät kannst du mit der Rolle „Kasse“ offene Beträge bar buchen. Korrekturen nimmst du am Hauptgerät vor.",
      en: "Open 💶 in the player panel. Tap an outstanding amount to record cash. Rebuys and add-ons increase the amount due. Each re-entry counts separately. A second tap asks for confirmation before reversing payments. The Cashier role on a paired device can record outstanding amounts as cash. Make corrections on the host.",
    },
  },
  {
    question: { de: 'Kann ich eine Hausgebühr, Added Money oder einen garantierten Preispool einstellen?', en: 'Can I set a house fee, added money or a guaranteed prize pool?' },
    answer: {
      de: 'Öffne in der Einrichtung „Struktur“, „Auszahlung“ und „Hausgebühr, Added Money & Garantie“. Die Gebühr als Prozentsatz oder Betrag pro Einstieg geht an die Kasse. Der Gastgeber zahlt den Zuschuss und eine mögliche Aufstockung auf den garantierten Betrag. Prüfe vor dem Start das angezeigte Preisgeld und die Auszahlungen.',
      en: 'In setup, open “Structure”, then “Payout” and “House fee, added money & guarantee”. The fee, as a percentage or amount per entry, goes to the cash box. The host pays the added money and any top-up to the guaranteed amount. Review the prize pool and payouts before starting.',
    },
  },
  {
    question: { de: 'Warum höre ich keinen Ton oder keine Ansagen?', en: 'Why can’t I hear sounds or announcements?' },
    answer: {
      de: 'Öffne am Hauptgerät „Audio & Ansagen“. Schalte „Sound“ ein und prüfe Lautstärke und Tonausgabe mit „Ton testen“. Wähle für Ansagen das Mikrofon und prüfe in den Spieleinstellungen die Audio-Schalter. Tippe auf die Seite, falls der Browser die Wiedergabe blockiert. Fehlen einzelne Ansagen, lade unter „Datensicherung“ das aktive Sprachpaket erneut. Ton und Ansagen kommen vom Hauptgerät.',
      en: 'Open “Audio & Announcements” on the host. Enable “Sound” and check volume and output with “Test sound”. For announcements, select the microphone and check the audio switches in game settings. Tap the page if your browser blocks playback. For missing announcements, download the active language pack again under “Data backup”. Sounds and announcements come from the host.',
    },
  },
  {
    question: { de: 'Kann ich die Tastenkürzel abschalten?', en: 'Can I turn off the keyboard shortcuts?' },
    answer: {
      de: 'Ja. Schalte im Spiel unter Einstellungen „Einzeltasten-Kürzel aktiv“ aus. Während du tippst oder ein Dialog offen ist, bleiben die Spielkürzel gesperrt. Außerhalb der Eingabe kannst du mit Strg+Z oder ⌘Z weiter Spieleraktionen rückgängig machen.',
      en: 'Yes. Turn off “Single-key shortcuts enabled” in game settings. Game shortcuts stay inactive while you type or have a dialog open. Outside these controls you can still undo player actions with Ctrl+Z or ⌘Z.',
    },
  },
  {
    question: { de: 'Wie sehe ich die letzten Spalten einer breiten Tabelle?', en: 'How do I reach the last columns of a wide table?' },
    answer: {
      de: 'Wische in der Tabelle nach links. Mit der Tastatur wählst du den Tabellenbereich mit Tab aus und bewegst ihn mit den Pfeiltasten nach links oder rechts. In einem Eingabefeld bleiben die Pfeiltasten für die Eingabe verfügbar.',
      en: 'Swipe left inside the table. With a keyboard, use Tab to focus the scrollable area, then press the left or right arrow key. When an input has focus, the arrow keys still work inside that input.',
    },
  },
  {
    question: { de: 'Wie teile ich eine Vorlage oder ein Ergebnis mit einem anderen Gerät?', en: 'How do I share a template or result with another device?' },
    answer: {
      de: 'Wähle bei der Vorlage oder im Ergebnis „7MPX-Link“. Teile den kopierten Link nur mit den gewünschten Empfängern. Die App prüft geteilte Vorlagen vor der Vorschau und lehnt ungültige Blinds oder Chipwerte ab. „Als Kopie speichern“ behält deinen Entwurf. Die Vorschau schließt sich, sobald die Kopie gespeichert ist. Bei einem Fehler kannst du es erneut versuchen.',
      en: 'Choose “7MPX link” on a template or in the results. Only send the copied link to the intended recipients. The app checks shared templates before preview and rejects invalid blinds or chip values. “Save a copy” keeps your draft. The preview closes once the copy is saved. If saving fails, you can retry.',
    },
  },
  {
    question: { de: 'Wie starte ich ein Turnier?', en: 'How do I start a tournament?' },
    answer: {
      de: 'Beim ersten Besuch bringt dich „Mit 8 Platzhaltern starten“ direkt zur Uhr. Für eine anonyme Runde mit anderer Spielerzahl wähle im Setup „Direkt starten“, stelle die Spielerzahl ein und tippe auf „Los!“. Die Runde läuft mit Platzhaltern ohne Liga. Für eigene Namen wähle den Namen der Vorlage und bearbeite die Spielerliste. Für einen Spieltag kannst du auch direkt aus deiner Liga starten.',
      en: 'On your first visit, choose “Start with 8 placeholder players” to go straight to the clock. For a different player count, choose “Quick Start” in setup, select the player count and tap “Go!”. This starts a separate game with placeholder names outside any league. To use your roster, choose the preset name and edit the player list. You can also start a league game from the league.',
    },
  },
  {
    question: { de: 'Wie nutze ich die Fernbedienung?', en: 'How do I use the remote control?' },
    answer: {
      de: 'Öffne im Spiel 📡 „Teilen / Anzeigen“ und wähle „Geräte online verbinden“. Scanne mit dem Handy den QR-Code unter „Mit Smartphone steuern“. Vergleiche den Kurzcode auf beiden Geräten und bestätige am Hauptgerät die Rolle „Steuerung“. Für Zahlungen nutze die separate Einladung als „Kasse“.',
      en: 'Open 📡 “Share / Display” in the game and select “Connect devices online”. Scan the QR code under “Control with smartphone”. Compare the short code on both devices and approve the Controls role on the host. For payments, use the separate Cashier invitation.',
    },
  },
  {
    question: { de: 'Kann ich die Blindstruktur anpassen?', en: 'Can I customize the blind structure?' },
    answer: {
      de: 'Ja. Unter „Struktur“ kannst du einzelne Level bearbeiten oder die Blinds generieren. Wähle eine Geschwindigkeit oder gib unter „Nach Endzeit“ die gewünschte Dauer in Minuten ein. Übernimm die Struktur erst nach der Vorschau.',
      en: 'Yes. In “Structure”, edit individual levels or generate blinds. Choose a speed or use “By End Time” to enter the duration in minutes. Check the preview before applying the structure.',
    },
  },
  {
    question: { de: 'Was passiert bei der Bubble?', en: 'What happens at the bubble?' },
    answer: {
      de: 'Die Bubble beginnt, wenn eine Person mehr übrig ist, als es bezahlte Plätze gibt. Mit H kannst du „Hand-für-Hand“ aktivieren. Sobald alle Verbliebenen einen Geldrang erreicht haben, zeigt die App „In The Money“. Töne und Ansagen hängen von deinen Einstellungen ab.',
      en: 'The bubble starts when one more player remains than there are paid places. Press H to enable “Hand for Hand”. Once all remaining players have made the money, the app shows “In The Money”. Sounds and announcements depend on your settings.',
    },
  },
  {
    question: { de: 'Wie funktioniert der TV-Modus?', en: 'How does TV mode work?' },
    answer: {
      de: 'Für einen angeschlossenen Fernseher wähle unter 📡 „Teilen / Anzeigen“ die Option „Zweites Fenster öffnen“. Ziehe dieses Fenster auf den Fernseher. Die lokale Anzeige braucht keine Online-Kopplung. Ton und Ansagen kommen weiter vom Hauptgerät.',
      en: 'For a connected TV, choose “Open second window” under 📡 “Share / Display”. Move that window to the TV. The local display needs no online pairing. Audio and announcements still play on the host.',
    },
  },
  {
    question: { de: 'Kann ich Turniervorlagen speichern?', en: 'Can I save tournament templates?' },
    answer: {
      de: 'Ja. Öffne in der Einrichtung „Vorlagen“, auf kleinen Bildschirmen unter „Weitere Funktionen“. Wähle „Aktuelle Konfiguration speichern“, vergib einen Namen und speichere die Vorlage. Mit „Als Datei speichern“ und „Aus Datei laden“ kannst du Vorlagen als JSON übertragen.',
      en: 'Yes. In setup, open “Templates”, under “More” on small screens. Choose “Save current configuration”, enter a name and save the template. Use “Save as File” and “Load from File” to transfer templates as JSON.',
    },
  },
  {
    question: { de: 'Wie funktionieren Rebuys?', en: 'How do rebuys work?' },
    answer: {
      de: 'Aktiviere unter „Struktur“ die Rebuys und wähle Preis, Chips, Zeit- oder Levelgrenze und gegebenenfalls ein Limit pro Person. Erfasse den Nachkauf in der Spielerliste. Das Geld erhöht das Preisgeld, sofern du „Separater Topf“ ausgeschaltet lässt.',
      en: 'Under “Structure”, enable rebuys and choose the price, chip count, time or level limit and optional cap per player. Record the rebuy in the player list. Rebuy money increases the prize pool unless you enable “Separate Pot”.',
    },
  },
  {
    question: { de: 'Was ist Mystery Bounty?', en: 'What is Mystery Bounty?' },
    answer: {
      de: 'Jeder Einstieg zahlt denselben Bounty-Einsatz. Für jeden zugeordneten Knockout wird ein Los gezogen, solange Lose übrig sind. Die Kasse trägt die Differenz. Bei zehn Einstiegen zu je 2 € und 18 € an gezogenen Prämien bleiben 2 € in der Kasse.',
      en: 'Every entry pays the same bounty fee. Each credited knockout draws a prize while prizes remain. The cash box covers the difference. With ten entries at €2 each and €18 in prizes drawn, €2 stays in the cash box.',
    },
  },
  {
    question: { de: 'Funktioniert die App offline?', en: 'Does the app work offline?' },
    answer: {
      de: 'Ja. Lade die App vorab einmal vollständig. Turnier, Liga, Kasse und ein lokales TV-Fenster laufen dann ohne Internet und ohne Anmeldung. Installiere bei Bedarf die Web-App auf dem Startbildschirm. Zusätzliche Geräte koppelst du ausdrücklich online. Offline-Ansagen lädst du vorab unter „Datensicherung“.',
      en: 'Yes. Load the app fully once before the game. Tournaments, leagues, the cash box and a local TV window then work without internet or sign-in. You can install the web app on your home screen. Pairing additional devices is an explicit online step. Download offline voices in advance under “Data backup”.',
    },
  },
  {
    question: { de: 'Wie ändere ich die Sprache?', en: 'How do I change the language?' },
    answer: {
      de: 'Wähle im Setup über DE/EN die Sprache für Texte und Ansagen. Wenn du die Sprache wechselst, lade bei Bedarf auch das zweite Sprachpaket für den Offline-Betrieb.',
      en: 'Select DE/EN in setup to change the language for text and announcements. If you switch languages, download the other voice pack for offline use as needed.',
    },
  },
  {
    question: { de: 'Wie teile ich Turnierergebnisse?', en: 'How do I share tournament results?' },
    answer: {
      de: 'Wähle im Ergebnis den Rückblick, den Text, das Bild, CSV, PDF oder den „7MPX-Link“. Der QR-Code „App installieren“ öffnet nur die App. Öffentliche Dateien lassen Buchungen und private Notizen weg. Namen und Beträge können sichtbar sein. Verwende für den eigenen Gerätewechsel eine vollständige Datensicherung und behandle sie vertraulich.',
      en: 'In the results, share the recap, text, image, CSV, PDF or “7MPX link”. The “Install App” QR code opens only the app. Public files omit payment records and private notes. Names and amounts may be visible. Use a full backup to move your own data to another device and keep that file private.',
    },
  },
  {
    question: { de: 'Wie funktioniert die Liga?', en: 'How does the league work?' },
    answer: {
      de: 'Wähle unter „Ligen“ die Option „Neue Liga“. Lege Name, Punkte je Platz und Wertungsart fest. Starte aus der Liga einen Spieltag oder wähle die Liga in der Turniereinrichtung. Die Bestätigung des Ergebnisses legt den Spieltag an. Vergangene Runden kannst du unter „Spieltage“ mit „Manuell eintragen“ ergänzen.',
      en: 'Under “Leagues”, choose “New League”. Set a name, points per place and ranking method. Start a game day from the league or select the league in tournament setup. Confirming the result records the game day. To add earlier games, open “Game Days” and choose “Manual Entry”.',
    },
  },
  {
    question: { de: 'Warum fehlt im Saisonvergleich eine Punktedifferenz?', en: 'Why is the points difference missing when I compare seasons?' },
    answer: {
      de: 'Die App vergleicht nur abgeschlossene Spieltage, die einer ausgewählten Saison zugeordnet sind. Ohne Teilnahme steht dort „Nicht teilgenommen“. Rang und Differenz entfallen. Spieltage ohne Saisonkennung findest du weiterhin unter Alle Saisons. Ein Sieg bei zwei Teilnahmen und zwei Siege bei vier Teilnahmen ergeben jeweils 50 % Siegquote.',
      en: 'Only completed games assigned to a selected season count. If you did not play, the column says “Did not play” and there is no rank or difference. Games without a season still appear under All Seasons. One win in two games and two wins in four games both give a 50% win rate.',
    },
  },
  {
    question: { de: 'Sehe ich die Liga-Tabelle schon während des Turniers?', en: 'Can I see the league table during the tournament?' },
    answer: {
      de: 'Ja. Öffne in einem Ligaturnier „Liga-Tabelle live anzeigen“, auf kleinen Bildschirmen unter „Weitere Funktionen“. Ausgeschiedene zählen mit ihrem Endplatz, Aktive vorläufig mit dem bereits sicheren Platz. Die TV-Ansicht zeigt den Live-Stand ebenfalls.',
      en: 'Yes. During a league game, select “Show live league table”, under “More” on small screens. Eliminated players count with their finishing place. Active players provisionally count with the place they have secured. The TV view shows the live standings too.',
    },
  },
  {
    question: { de: 'Kann ich den Bildschirm während des Turniers anlassen?', en: 'Can I keep the screen on during the tournament?' },
    answer: {
      de: 'Im Spiel und in der TV-Ansicht fordert die App bei unterstützten Geräten an, den Bildschirm wach zu halten. Das gilt auch bei pausierter Uhr. Prüfe vor dem Spiel den Energiesparmodus und die automatische Sperre deines Geräts.',
      en: 'During a game and in TV mode, the app requests that supported devices keep the screen awake, even when the clock is paused. Check your device’s power saving and automatic lock settings before the game.',
    },
  },
  {
    question: { de: 'Kann ich Spieler über die Fernbedienung eliminieren?', en: 'Can I eliminate players via the remote control?' },
    answer: {
      de: 'Ja. Öffne mit der Rolle „Steuerung“ die Spielerliste und tippe auf „Aus“. Wähle bei aktivem Kopfgeld zusätzlich aus, wer den Knockout erzielt hat. Den Abschluss bestätigst du am Hauptgerät.',
      en: 'Yes. With the “Controls” role, open the player list and tap “Out”. If bounties are enabled, select who made the knockout. Confirm the result on the host.',
    },
  },
  {
    question: { de: 'Wie funktioniert Undo/Redo?', en: 'How does undo/redo work?' },
    answer: {
      de: "Mit Strg+Z oder ⌘Z nimmst du während des Spiels etwa ein Ausscheiden oder einen Rebuy zurück. Das letzte Ausscheiden kannst du vor der Bestätigung am Hauptgerät zurücknehmen. Halte zusätzlich die Umschalttaste zum Wiederholen. Zahlungen und bestätigte Aufnahmen leeren die Liste. Nimmst du eine Nachmeldung zurück und setzt die Person später auf die Warteliste, entfällt die widersprüchliche Wiederholung. Nutze bei falschen Buchungen die Stornofunktion.",
      en: "During play, press Ctrl+Z or ⌘Z to undo an elimination or rebuy. Undo the final elimination before confirming it on the host. Hold Shift as well to redo. Payments and confirmed admissions clear the list. If you undo a late entry and later put that player on the waiting list, you cannot redo the conflicting entry. Use a reversal for incorrect bookings.",
    },
  },
  {
    question: { de: 'Was ist der ICM-Rechner?', en: 'What is the ICM calculator?' },
    answer: {
      de: 'Das Independent Chip Model schätzt aus den Chipständen und den Auszahlungen den Geldwert der verbleibenden Stacks. Öffne im Spiel über das Zahnrad den „ICM-Rechner“, um die Werte vor einem Deal zu vergleichen.',
      en: 'The Independent Chip Model estimates the value of the remaining stacks using chip counts and payouts. During play, use the gear icon to open “ICM Calculator” and compare values before a deal.',
    },
  },
  {
    question: { de: 'Wie exportiere ich Ergebnisse als PDF?', en: 'How do I export results as PDF?' },
    answer: {
      de: 'Wähle nach dem Turnier „PDF herunterladen“. Für die Ligatabelle öffnest du die gewünschte Liga, prüfst Saison und Währung und tippst über der Tabelle auf „PDF“. Über die Spaltenüberschriften änderst du vorab die Reihenfolge. Auf jeder Seite steht rechts unten die Seitenzahl.',
      en: 'Select “Download PDF” after the tournament. To export standings, open the league, check the season and currency, then tap “PDF” above the table. Use the column headings to change the order before exporting. Page numbers appear at the bottom right.',
    },
  },
  {
    question: { de: 'Wie zeige ich das Turnier auf einem anderen Gerät?', en: 'How do I display the tournament on another device?' },
    answer: {
      de: 'Wähle unter 📡 „Teilen / Anzeigen“ zuerst „Geräte online verbinden“. Öffne auf jedem weiteren Gerät eine eigene Einladung unter „Auf anderem Gerät anzeigen“. Vergleiche den Kurzcode und bestätige die Freigabe am Hauptgerät. „Online-Kopplung beenden“ trennt alle Geräte.',
      en: 'Under 📡 “Share / Display”, choose “Connect devices online”. Use a separate invitation under “Display on another device” for each additional device. Compare the short code and approve access on the host. “Stop online pairing” disconnects all paired devices.',
    },
  },
  {
    question: { de: 'Was sind Turnierserien?', en: 'What are tournament series?' },
    answer: {
      de: 'Eine Serie fasst mehrere Turniere zusammen. Du kannst nach Punkten, Bilanz oder durchschnittlicher Platzierung werten. Öffne in der Einrichtung „Weitere Funktionen“, dann „Serien“. Wähle oder erstelle eine Serie und tippe vor dem Spiel auf „Turnier verknüpfen“.',
      en: 'A series combines several tournaments. Rank by points, net balance or average place. In setup, open “More”, then “Series”. Select or create a series and choose “Link Tournament” before starting the game.',
    },
  },
  {
    question: { de: 'Was ist Re-Entry?', en: 'What is re-entry?' },
    answer: {
      de: 'Beim Wiedereinstieg erhält eine ausgeschiedene Person einen neuen Stack und einen eigenen Zahlungseintrag. Aktiviere „Re-Entry“ bei den Rebuys und die Nachmeldung unter „Struktur“. Prüfe das Wiedereinstiegslimit. Solange die Nachmeldung offen und ein Platz frei ist, wählst du bei der ausgeschiedenen Person „Wiedereinstieg“ und bestätigst die Angaben.',
      en: 'A re-entry gives an eliminated player a fresh stack and a separate payment record. Enable “Re-Entry” in the rebuy settings and late registration under “Structure”. Check the re-entry limit. While registration is open and a seat is available, choose “Re-Entry” next to the eliminated player and confirm the details.',
    },
  },
  {
    question: { de: 'Wie funktionieren Display-Layouts?', en: 'How do display layouts work?' },
    answer: {
      de: 'Öffne im Spiel über das Zahnrad „TV / Display“. „Kompakt“ zeigt mehr Informationen, „Ultra Large“ eine größere Uhr. Mit „Standard“ teilst du die Fläche annähernd gleich auf. „Nur Timer“ blendet die wechselnden Ansichten aus.',
      en: 'During play, open “TV / Display” via the gear icon. “Compact” shows more information, while “Ultra Large” enlarges the clock. “Standard” splits the screen roughly evenly. “Timer Only” hides the rotating screens.',
    },
  },
  {
    question: { de: 'Sind alle Features kostenlos verfügbar?', en: 'Are all features available for free?' },
    answer: {
      de: "Die Standardversion enthält alle Funktionen. Für Timer, Liga und lokale Anzeige benötigst du kein Konto. Die Kopplung weiterer Geräte benötigt Internet.",
      en: "The standard version includes all features. You can run the timer, a league and the local display without an account. Pairing additional devices requires internet access.",
    },
  },
  {
    question: { de: 'Kann ich ein vergangenes Turnier wiederholen?', en: 'Can I repeat a past tournament?' },
    answer: {
      de: 'Ja, wenn die Einstellungen mit dem Ergebnis gespeichert wurden. Öffne in der Einrichtung „Weitere Funktionen“, dann „Historie“. Klappe das Turnier auf und wähle „Wiederholen“. Prüfe die Spielerliste und wähle bei Bedarf Liga oder Serie erneut aus.',
      en: 'Yes, if the settings were saved with the result. In setup, open “More”, then “History”. Expand the tournament and choose “Repeat”. Check the roster and select a league or series again if needed.',
    },
  },
  {
    question: { de: 'Was bedeutet das Offline-Banner?', en: 'What does the offline banner mean?' },
    answer: {
      de: 'Dein Gerät meldet, dass es offline ist. Das laufende Turnier bleibt lokal bedienbar. Neue Online-Kopplungen und fehlende Sprachdateien brauchen Internet. Sobald du wieder online bist, verschwindet der Hinweis.',
      en: 'Your device reports it is offline. You can continue running the tournament locally. Pairing new devices and downloading missing voice files need internet access. The notice disappears when you are back online.',
    },
  },
  {
    question: { de: 'Wer kann mit dem Zuschauerlink zusehen?', en: 'Who can use the spectator link?' },
    answer: {
      de: 'Alle mit dem Link können „Live zusehen“ wählen, auch nach einer Weiterleitung. Bis zu acht Geräte sehen gleichzeitig Uhr, Blinds, Ante, Pausen und Spielerzahl. Für die Kopplung wird eine Internetverbindung benötigt. Unter „Teilen / Anzeigen“ beendest du die Freigabe mit „Zuschauerlink abschalten und alle Zuschauer trennen“. Für eine persönliche Freigabe nutze die Einzelkopplung.',
      en: 'Anyone with the link can choose “Watch live”, even if it was forwarded. Up to eight devices can see the clock, blinds, ante, breaks and player count at a time. Pairing requires internet access. Under “Share / Display”, select “Disable link and disconnect all spectators” to end access. Use individual pairing if you want to approve each device.',
    },
  },
  {
    question: { de: 'Warum kann ich zwei Namen nicht zusammenführen?', en: 'Why can’t I merge two names?' },
    answer: {
      de: 'Prüfe, ob beide Namen im selben Turnier, Spielstand oder Ligaspieltag vorkommen oder der Zielname bereits zugeordnet ist. Öffne unter „Statistiken“ den Bereich „Spieler umbenennen oder zusammenführen“. Prüfe die gespeicherten Zuordnungen. Eine falsche Zuordnung kannst du mit „Zuordnung lösen“ rückgängig machen.',
      en: 'Check whether both names occur together in a tournament, saved game or league game day, or whether the target name is already linked. In “Statistics”, open “Rename or merge players” and review the saved links. Choose “Unlink” to undo an incorrect link.',
    },
  },
];

export const shortcutEntries: ShortcutEntry[] = [
  { key: 'Space', label: { de: 'Start / Pause', en: 'Start / Pause' }, context: 'game' },
  { key: 'N', label: { de: 'Nächstes Level', en: 'Next Level' }, context: 'game' },
  { key: 'V', label: { de: 'Vorheriges Level', en: 'Previous Level' }, context: 'game' },
  { key: 'R', label: { de: 'Level zurücksetzen', en: 'Reset Level' }, context: 'game' },
  { key: 'F', label: { de: 'Clean View ein/aus', en: 'Clean View toggle' }, context: 'game' },
  { key: 'L', label: { de: 'Letzte Hand', en: 'Last Hand' }, context: 'game' },
  { key: 'T', label: { de: 'TV-Fenster öffnen oder schließen', en: 'Open or close the TV window' }, context: 'game' },
  { key: 'H', label: { de: 'Hand-for-Hand', en: 'Hand-for-Hand' }, context: 'game' },
  { key: 'C', label: { de: 'Call the Clock', en: 'Call the Clock' }, context: 'game' },
  { key: '\u2318Z', label: { de: 'Rückgängig', en: 'Undo' }, context: 'game' },
  { key: '\u2318\u21E7Z', label: { de: 'Wiederholen', en: 'Redo' }, context: 'game' },
  { key: 'Esc', label: { de: 'TV-Anzeige verlassen', en: 'Exit the TV display' }, context: 'game' },
  { key: '\u2190 \u2192', label: { de: 'TV-Ansicht oder Seite wechseln', en: 'Switch TV screens or pages' }, context: 'game' },
  { key: 'P', label: { de: 'TV-Wechsel anhalten oder fortsetzen', en: 'Pause or resume TV rotation' }, context: 'game' },
];
