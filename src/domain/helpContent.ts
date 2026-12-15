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
          de: 'Beim ersten Start führt dich ein Wizard durch die wichtigsten Einstellungen: Spieleranzahl, Buy-In, Startchips und Blindgeschwindigkeit. Du kannst den Wizard jederzeit überspringen.',
          en: 'On first launch, a wizard guides you through key settings: player count, buy-in, starting chips, and blind speed. You can skip the wizard at any time.',
        },
      },
      {
        title: { de: 'Schnellstart ohne Liga', en: 'Quick start outside a league' },
        body: {
          de: 'Tippe rechts neben der Vorlage auf „Direkt starten“, stelle die Spielerzahl ein und tippe auf „Los!“. So beginnst du eine eigene Runde mit Platzhaltern wie „Spieler 1“. Die Runde zählt für keine Liga.',
          en: 'Tap “Quick Start” to the right of a preset, choose the player count and tap “Go!”. This starts a separate game with placeholder names such as “Player 1”. It does not count towards a league.',
        },
      },
      {
        title: { de: 'Setup-Übersicht', en: 'Setup Overview' },
        body: {
          de: 'Unter „Individuell einrichten“ führt dich „Nächster Schritt“ zum ersten Punkt, der noch fehlt. Trage Namen ein und lege Buy-in, Blinds und Auszahlungen fest. Die Startübersicht zeigt dir die verfügbaren Plätze und die Beträge für die Kasse.',
          en: 'Under “Customize setup”, choose “Next step” to jump to the first issue. Enter names and set the buy-in, blinds and payouts. Review available seats and the opening cash box before starting.',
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
          de: 'Wähle unter „Schnellstart“ Turbo, Standard oder Deep Stack. Tippe links auf den Namen der Vorlage, um mit deiner Spielerliste und der gewählten Liga weiterzuplanen. Eigene Vorlagen kannst du speichern und als JSON-Datei übertragen.',
          en: 'Choose Turbo, Standard or Deep Stack under “Quick Start”. Tap the preset name on the left to keep your roster and selected league. Save custom templates and transfer them as JSON files.',
        },
      },
      {
        title: { de: 'Spielstand fortsetzen', en: 'Resume a saved game' },
        body: {
          de: 'Die App speichert das laufende Turnier in diesem Browser. Beim Fortsetzen kannst du für eine zuvor laufende Uhr auch die verstrichene Zeit einrechnen. Wenn du stattdessen ein neues Turnier startest, bestätige das Ersetzen des Spielstands erst, wenn du ihn nicht mehr brauchst.',
          en: 'The app saves your current tournament in this browser. If the clock was running, you can count elapsed time when resuming. If you start a new tournament, only confirm replacing the saved game when you no longer need it.',
        },
      },
      {
        title: { de: '7MPX-Link teilen', en: 'Share via 7MPX Link' },
        body: {
          de: 'Mit dem "7MPX-Link"-Button (im Vorlagen-Dialog, auf dem Ergebnis-Screen und in der Liga-Tabelle) kopierst du einen Link, der die Vorlage, das Ergebnis oder die Liga-Tabelle auf jedem anderen Gerät in der App öffnet. Ideal, um eine Turnierstruktur vom Handy auf den TV-Laptop zu bringen oder Ergebnisse mit den Mitspielern zu teilen.',
          en: 'The "7MPX link" button (in the templates dialog, on the results screen, and in the league table) copies a link that opens the template, result, or league standings in the app on any other device. Perfect for moving a tournament structure from your phone to the TV laptop or sharing results with your players.',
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
        title: { de: 'Blind-Generator', en: 'Blind Generator' },
        body: {
          de: 'Wähle aus 3 Geschwindigkeiten (Schnell/Normal/Langsam). Der Generator erstellt eine passende Struktur basierend auf deinen Startchips. Bei aktivierten Chips wird automatisch auf Chip-Werte gerundet. Die geschätzte Turnierdauer wird angezeigt.',
          en: 'Choose from 3 speeds (Fast/Normal/Slow). The generator creates a matching structure based on your starting chips. With chips enabled, values are auto-rounded to chip denominations. Estimated tournament duration is displayed.',
        },
      },
      {
        title: { de: 'Manuell bearbeiten', en: 'Manual Editing' },
        body: {
          de: 'In der Level-Tabelle kannst du jedes Level einzeln anpassen: Blinds, Ante, Dauer, Pausen hinzufügen/entfernen. Levels lassen sich auch hinzufügen oder löschen.',
          en: 'In the level table you can adjust each level individually: blinds, ante, duration, add/remove breaks. You can also add or delete levels.',
        },
      },
      {
        title: { de: 'Endzeit-Modus', en: 'End Time Mode' },
        body: {
          de: 'Im Tab "Nach Endzeit" gibst du eine Ziel-Turnierdauer ein. Der Generator erstellt automatisch eine Blindstruktur, die in dieser Zeit zum Heads-Up führt.',
          en: 'In the "By End Time" tab, enter a target tournament duration. The generator automatically creates a blind structure that leads to heads-up within that time.',
        },
      },
      {
        title: { de: 'Ante-Optionen', en: 'Ante Options' },
        body: {
          de: 'Aktiviere Ante im Setup. Wähle zwischen Standard-Ante (~12,5% des Big Blind) oder Big-Blind-Ante (BBA, Ante = Big Blind, wie bei WSOP/EPT).',
          en: 'Enable ante in setup. Choose between standard ante (~12.5% of big blind) or Big Blind Ante (BBA, ante = big blind, as in WSOP/EPT).',
        },
      },
      {
        title: { de: 'Druckbare Blindstruktur', en: 'Printable Blind Structure' },
        body: {
          de: 'Im Setup gibt es einen "Drucken"-Button. Er öffnet eine druckoptimierte Ansicht mit Blind-Tabelle, Chip-Werten und Auszahlung — perfekt zum Aushängen am Spieltisch.',
          en: 'In setup there is a "Print" button. It opens a print-optimized view with blind table, chip values, and payout — perfect for posting at the table.',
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
        title: { de: 'Spieler hinzufügen', en: 'Add Players' },
        body: {
          de: 'Tippe auf "+ Spieler" im Setup. Spielernamen werden automatisch gespeichert und bei zukünftigen Turnieren per Autocomplete vorgeschlagen. Du kannst auch Spieler aus der Historie importieren.',
          en: 'Tap "+ Player" in setup. Player names are saved automatically and suggested via autocomplete in future tournaments. You can also import players from history.',
        },
      },
      {
        title: { de: 'Sitzplätze & Shuffle', en: 'Seats & Shuffle' },
        body: {
          de: 'Weise Sitzplätze per Drag & Drop zu oder nutze den Shuffle-Button für zufällige Platzierung. Der Dealer-Button wird automatisch zugewiesen.',
          en: 'Assign seats via drag & drop or use the shuffle button for random placement. The dealer button is assigned automatically.',
        },
      },
      {
        title: { de: 'Dealer-Rotation', en: 'Dealer Rotation' },
        body: {
          de: 'Im Spielmodus dreht der Dealer-Button automatisch weiter. Eliminierte Spieler werden übersprungen. Du kannst auch manuell weiterdrücken.',
          en: 'In game mode the dealer button rotates automatically. Eliminated players are skipped. You can also advance manually.',
        },
      },
      {
        title: { de: 'Stack Tracking', en: 'Stack Tracking' },
        body: {
          de: 'Optional: Tracke individuelle Chipstacks pro Spieler. "Stacks initialisieren" berechnet Startchips + Rebuys + Add-Ons. Der Chip-Leader erhält ein "CL"-Badge. Stacks passen sich bei Rebuy/Add-On/Elimination automatisch an.',
          en: 'Optional: track individual chip stacks per player. "Initialize stacks" calculates starting chips + rebuys + add-ons. The chip leader gets a "CL" badge. Stacks adjust automatically on rebuy/add-on/elimination.',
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
          de: 'Aktiviere Re-Entry in den Rebuy-Einstellungen und öffne die späte Anmeldung. Wähle bei ausgeschiedenen Spielern den Wiedereinstieg. Er zählt als neuer Einstieg mit eigenem Einsatz und Zahlungsstatus. Bei mehreren Tischen muss ein Platz frei sein.',
          en: 'Enable re-entry in the rebuy settings and open late registration. Choose re-entry for an eliminated player. Each new entry has its own fee and payment status. Multi-table tournaments need a free seat.',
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
          de: 'Start/Pause mit der Leertaste oder dem Button. Der Timer nutzt Wall-Clock-Zeit (keine Drift). Per Slider kannst du die Zeit im aktuellen Level anpassen. Timer startet automatisch bei Levelwechsel. Unter den Hauptbuttons findest du kompakte Icon-Buttons für Undo/Redo, Letzte Hand, Hand-for-Hand und Call the Clock. Level zurücksetzen und Turnier-Neustart erreichst du über das ⚙️-Menü im Header.',
          en: 'Start/pause with spacebar or the button. The timer uses wall-clock time (no drift). Use the slider to adjust time within the current level. Timer auto-starts on level change. Below the main buttons you\'ll find compact icon buttons for Undo/Redo, Last Hand, Hand-for-Hand, and Call the Clock. Reset Level and Restart Tournament are in the ⚙️ settings menu in the header.',
        },
      },
      {
        title: { de: 'Pausen', en: 'Breaks' },
        body: {
          de: 'Pausen werden automatisch nach dem konfigurierten Level eingelegt. 30 Sekunden vor Pausenende wird eine Warnung angesagt. Color-Up-Events können an Pausen gekoppelt sein.',
          en: 'Breaks are inserted automatically after the configured level. A warning is announced 30 seconds before break ends. Color-up events can be tied to breaks.',
        },
      },
      {
        title: { de: 'Clean View', en: 'Clean View' },
        body: {
          de: 'Taste F blendet Sidebars (Spieler, Levelvorschau, Chips, Multi-Table) und den Rebuy-Status aus. Info-Leiste und alle Steuerungsbuttons bleiben sichtbar — ideal für fokussiertes Spiel.',
          en: 'Press F to hide sidebars (players, level preview, chips, multi-table) and the rebuy status. Info bar and all control buttons remain visible — ideal for focused play.',
        },
      },
      {
        title: { de: 'Bubble & In The Money', en: 'Bubble & In The Money' },
        body: {
          de: 'Wenn noch ein Spieler mehr als die Auszahlungsplätze übrig ist, erscheint der "BUBBLE!"-Banner. Beim Burst gibt es einen "In The Money"-Flash. Sound-Effekte und Sprachansagen begleiten beide Events.',
          en: 'When one more player than payout places remains, the "BUBBLE!" banner appears. On burst, an "In The Money" flash shows. Sound effects and voice announcements accompany both events.',
        },
      },
      {
        title: { de: 'Letzte Hand & Hand-for-Hand', en: 'Last Hand & Hand-for-Hand' },
        body: {
          de: 'Letzte Hand (✋-Button oder Taste L) sagt die letzte Hand an (unterscheidet vor Pause / Ende des Levels). Hand-for-Hand (H4H-Button oder Taste H) pausiert nach jeder Hand — ideal während der Bubble-Phase. Deaktiviert sich automatisch wenn die Bubble platzt.',
          en: 'Last Hand (✋ button or key L) announces last hand (distinguishes before break / end of level). Hand-for-Hand (H4H button or key H) pauses after each hand — ideal during bubble phase. Auto-deactivates when bubble bursts.',
        },
      },
      {
        title: { de: 'Call the Clock', en: 'Call the Clock' },
        body: {
          de: 'Taste C startet einen Shot-Clock-Countdown (Standard: 60 Sekunden, konfigurierbar 10–300s). In den letzten 10 Sekunden ertönen Spannungs-Beeps. Dauer einstellbar in den Einstellungen.',
          en: 'Press C to start a shot clock countdown (default: 60 seconds, configurable 10–300s). Tension beeps play in the last 10 seconds. Duration adjustable in settings.',
        },
      },
      {
        title: { de: 'Pausen-Steuerung', en: 'Break Controls' },
        body: {
          de: 'Während einer Pause stehen drei Buttons bereit: Pause überspringen (springt sofort zum nächsten Level), +2 Min und +5 Min (verlängert die aktuelle Pause). Jede Aktion wird im Turnier-Protokoll erfasst und per Sprachansage bestätigt.',
          en: 'During a break, three buttons are available: skip break (jumps immediately to the next level), +2 min and +5 min (extends the current break). Each action is recorded in the event log and confirmed by voice announcement.',
        },
      },
      {
        title: { de: 'Turnier-Protokoll', en: 'Tournament Event Log' },
        body: {
          de: 'Das 📋-Symbol im Spielmodus öffnet das Turnier-Protokoll — eine chronologische Liste aller Events (Eliminierungen, Rebuys, Level-Wechsel, Deals etc.). Mit Filterfunktion (Alle/Eliminierungen/Rebuys/Levels) und Text-Export. Auf dem Ergebnis-Screen als "Verlauf"-Tab verfügbar.',
          en: 'The 📋 icon in game mode opens the event log — a chronological list of all events (eliminations, rebuys, level changes, deals, etc.). With filter function (All/Eliminations/Rebuys/Levels) and text export. Available as "History" tab on the results screen.',
        },
      },
      {
        title: { de: 'Undo / Redo', en: 'Undo / Redo' },
        body: {
          de: 'Jede Turnieraktion (Elimination, Rebuy, Add-On, Dealer-Rotation, Stack-Änderung etc.) kann rückgängig gemacht werden. Cmd+Z für Undo, Cmd+Shift+Z für Redo. Die Buttons zeigen die letzte Aktion an. Bis zu 30 Schritte werden gespeichert.',
          en: 'Every tournament action (elimination, rebuy, add-on, dealer rotation, stack change, etc.) can be undone. Cmd+Z for undo, Cmd+Shift+Z for redo. Buttons show the last action. Up to 30 steps are stored.',
        },
      },
      {
        title: { de: 'ICM-Rechner', en: 'ICM Calculator' },
        body: {
          de: 'Der Independent Chip Model Rechner berechnet die Equity jedes Spielers basierend auf Chipstacks und Auszahlungsstruktur. Exakte Berechnung bis 10 Spieler, Monte-Carlo-Simulation bei mehr. Zugriff über das Spielmodus-Seitenleiste.',
          en: 'The Independent Chip Model calculator computes each player\'s equity based on chip stacks and payout structure. Exact calculation up to 10 players, Monte Carlo simulation for more. Access from game mode sidebar.',
        },
      },
      {
        title: { de: 'Deal-Making / Chop-Rechner', en: 'Deal-Making / Chop Calculator' },
        body: {
          de: 'Beim Final Table (2–6 Spieler) kannst du über den „Deal"-Button im Spielerpanel ein Deal-Modal öffnen. Drei Methoden: ICM Chop (basierend auf Equity), Chip Chop (proportional zu Stacks) und Even Split (gleiche Aufteilung). Auszahlungen sind manuell per Stepper anpassbar. Bei Bestätigung werden alle Spieler mit den vereinbarten Beträgen ausgezahlt.',
          en: 'At the final table (2–6 players), open the deal modal via the "Deal" button in the player panel. Three methods: ICM Chop (equity-based), Chip Chop (proportional to stacks), and Even Split (equal division). Payouts are manually adjustable via stepper. On confirmation, all players are paid out with the agreed amounts.',
        },
      },
      {
        title: { de: 'Side-Pot-Rechner', en: 'Side Pot Calculator' },
        body: {
          de: 'Berechnet Main-Pot und Side-Pots bei All-In-Situationen. Gib die Stacks der beteiligten Spieler ein und sieh sofort die Pot-Aufteilung. Zugriff über den PlayerPanel-Header.',
          en: 'Calculates main pot and side pots for all-in situations. Enter the stacks of involved players and see the pot split instantly. Access from the PlayerPanel header.',
        },
      },
      {
        title: { de: 'Turnier-Statistiken', en: 'Tournament Statistics' },
        body: {
          de: 'Live-Anzeige im Spielmodus: Aktive Spieler, Prizepool, durchschnittlicher Stack in Big Blinds, bisherige und geschätzte Restspielzeit.',
          en: 'Live display in game mode: active players, prize pool, average stack in big blinds, elapsed and estimated remaining time.',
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
          de: 'Aktiviere Rebuys im Setup mit optionalem Limit (maximal X Rebuys gesamt oder pro Spieler). Rebuys sind nur bis zum konfigurierten Level möglich. Der Prizepool aktualisiert sich automatisch.',
          en: 'Enable rebuys in setup with optional limits (max X rebuys total or per player). Rebuys are only possible up to the configured level. The prize pool updates automatically.',
        },
      },
      {
        title: { de: 'Add-On', en: 'Add-On' },
        body: {
          de: 'Add-On wird automatisch nach Ende der Rebuy-Phase angeboten. Ein amber Banner erscheint. Mit Pause: Banner während Pause + nächstem Level. Ohne Pause: Timer pausiert automatisch.',
          en: 'Add-on is offered automatically after the rebuy phase ends. An amber banner appears. With break: banner during break + next level. Without break: timer pauses automatically.',
        },
      },
      {
        title: { de: 'Fixed Bounty', en: 'Fixed Bounty' },
        body: {
          de: 'Jeder Spieler hat ein festes Kopfgeld. Bei Elimination geht das Kopfgeld an den Eliminator. Knockouts werden im Spielerpanel und in den Ergebnissen angezeigt.',
          en: 'Each player has a fixed bounty. On elimination, the bounty goes to the eliminator. Knockouts are shown in the player panel and results.',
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
        title: { de: 'Verbindung herstellen', en: 'Connect' },
        body: {
          de: 'Öffne im Spiel 📡 „Teilen / Anzeigen“ und tippe auf „Geräte online verbinden“. Erst dann vermittelt PeerJS die Verbindung über das Internet. Scanne den QR-Code oder öffne den Einladungslink auf dem zweiten Gerät. Vergleiche Rolle und Kurzcode und bestätige den Zugriff am Hauptgerät.',
          en: 'In the game, open 📡 “Share / Display” and choose “Connect devices online”. PeerJS then sets up the connection over the internet. Scan the QR code or open the invitation link on the second device. Check the role and short code, then approve access on the host.',
        },
      },
      {
        title: { de: 'Controller-Funktionen', en: 'Controller Functions' },
        body: {
          de: 'Vom Smartphone aus: Play/Pause, nächstes/vorheriges Level, Dealer weiterdrücken, Sound ein/aus, Call the Clock, Level zurücksetzen. Große Touch-Targets für einfache Bedienung.',
          en: 'From your smartphone: play/pause, next/previous level, advance dealer, sound on/off, call the clock, reset level. Large touch targets for easy use.',
        },
      },
      {
        title: { de: 'Spieler-Management', en: 'Player Management' },
        body: {
          de: 'Die aufklappbare Spielerliste auf der Fernbedienung zeigt alle aktiven Spieler. Du kannst Spieler eliminieren (mit Bounty-Picker bei aktivem Kopfgeld), Rebuys vergeben und Add-Ons zuweisen — alles vom Smartphone aus.',
          en: 'The collapsible player list on the remote shows all active players. You can eliminate players (with bounty picker when bounties are active), assign rebuys, and grant add-ons — all from your smartphone.',
        },
      },
      {
        title: { de: 'Turnier-Infos auf dem Controller', en: 'Tournament Info on Controller' },
        body: {
          de: 'Der Controller zeigt neben Timer und Blinds auch Prizepool, durchschnittlichen Stack in Big Blinds, bisherige Spielzeit, das nächste Level, Pausen-Anzeige und ITM-Status.',
          en: 'The controller shows prize pool, average stack in big blinds, elapsed time, next level, break indicator, and ITM status — in addition to timer and blinds.',
        },
      },
      {
        title: { de: 'Geräte und Rollen', en: 'Devices and roles' },
        body: {
          de: 'Jedes Gerät braucht eine eigene Einladung. Mit der Rolle „Steuerung“ bedienst du die Uhr und verwaltest die Spieler. Nur Geräte mit der Rolle „Kasse“ sehen und ändern offene Beträge pro Einstieg. Zuschauer und TV sehen keine Zahlungsliste. Du kannst jedes Gerät einzeln trennen.',
          en: 'Each device needs its own invitation. The Controls role can run the timer and manage players. Only paired devices with the Cashier role can see and update amounts due per entry. Viewers and TVs get no payment list. You can disconnect individual devices.',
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
          de: 'Wähle im Spiel unter 📡 „Teilen / Anzeigen“ die Option „Zweites Fenster öffnen“ oder drücke T. Ziehe das Anzeigefenster auf den angeschlossenen Monitor oder Beamer. Das funktioniert auch offline. Falls sich kein Fenster öffnet, erlaube Pop-ups für die App.',
          en: 'In the game, open 📡 “Share / Display” and choose “Open second window” or press T. Move the display window to your connected monitor or projector. This also works offline. If no window opens, allow pop-ups for the app.',
        },
      },
      {
        title: { de: 'Layout-Varianten', en: 'Layout Variants' },
        body: {
          de: '4 Layouts wählbar: Standard (55/45 Split), Kompakt (40/60, mehr Info), Timer-Only (nur Timer, keine Sekundärscreens), Ultra Large (70/30, übergroßer Timer). Einstellbar über das Zahnrad-Menü.',
          en: '4 layouts available: Standard (55/45 split), Compact (40/60, more info), Timer-Only (timer only, no secondary screens), Ultra Large (70/30, oversized timer). Configurable via settings.',
        },
      },
      {
        title: { de: 'Rotierende Screens', en: 'Rotating Screens' },
        body: {
          de: 'Obere Hälfte: Timer, Blinds, Countdown, Fortschrittsbalken — immer sichtbar. Untere Hälfte: 7 rotierende Screens (Spieler, Stats, Auszahlung, Blindstruktur, Chips, Sitzplan, Liga-Tabelle) alle 15 Sekunden.',
          en: 'Top half: timer, blinds, countdown, progress bar — always visible. Bottom half: 7 rotating screens (players, stats, payout, blind schedule, chips, seating, league table) every 15 seconds.',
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
          de: 'Pfeiltasten (← →) wechseln die Screens manuell. Escape oder T beendet den TV-Modus. Indikator-Punkte zeigen den aktuellen Screen.',
          en: 'Arrow keys (← →) switch screens manually. Escape or T exits TV mode. Indicator dots show the current screen.',
        },
      },
      {
        title: { de: 'Kabellose Verbindungen', en: 'Wireless Connections' },
        body: {
          de: 'Der Share Hub zeigt plattformspezifische Anleitungen für AirPlay (Apple), Chromecast (Google) und HDMI-Kabel. Bei Chrome/Edge ist auch die Browser Presentation API verfügbar.',
          en: 'The Share Hub shows platform-specific guides for AirPlay (Apple), Chromecast (Google), and HDMI cables. In Chrome/Edge, the browser Presentation API is also available.',
        },
      },
    ],
  },
  {
    id: 'voice-sounds',
    icon: '\uD83D\uDD0A',
    title: { de: 'Sprachansagen & Sounds', en: 'Voice & Sounds' },
    description: { de: 'Professionelle Ansagen und Sound-Effekte', en: 'Professional announcements and sound effects' },
    items: [
      {
        title: { de: 'Sprachansagen', en: 'Voice Announcements' },
        body: {
          de: 'Aktiviere Ansagen über das Mikrofon. Unter Datensicherung kannst du die aktuelle Sprache für den Offline-Betrieb herunterladen. Wiederhole den Download, um fehlende Dateien zu ergänzen.',
          en: 'Enable voice with the microphone button. Open Data backup to download the current language for offline use. Repeat the download to repair missing files.',
        },
      },
      {
        title: { de: 'Sound-Effekte', en: 'Sound Effects' },
        body: {
          de: 'Beep-Sounds beim Countdown (letzte 10 Sekunden), Spannungs-Sound bei Bubble, Fanfare bei In The Money, Victory-Sound beim Turniersieger. Lautstärke regelbar in den Einstellungen oder im Setup unter Audio.',
          en: 'Beep sounds during countdown (last 10 seconds), tension sound at bubble, fanfare at in the money, victory sound for tournament winner. Volume adjustable in settings or setup under Audio.',
        },
      },
      {
        title: { de: 'Verbaler Countdown', en: 'Verbal Countdown' },
        body: {
          de: 'In den letzten 10 Sekunden eines Spiellevels werden die Zahlen gesprochen (10, 9, 8...). Während Pausen ertönen stattdessen nur Beeps. Ein/Aus schaltbar im Setup unter Audio.',
          en: 'In the last 10 seconds of a play level, numbers are spoken (10, 9, 8...). During breaks, only beeps sound instead. Toggleable in setup under Audio.',
        },
      },
      {
        title: { de: 'Eigene Audio-Dateien', en: 'Custom Audio Files' },
        body: {
          de: 'Lade eigene MP3/WAV/OGG-Dateien hoch und weise sie bestimmten Ansagen zu (z.B. eigene Level-Wechsel-Melodie, persönlicher Turnierbeginn-Sound). Drag-&-Drop-Editor im Setup unter Audio. Max 5 MB pro Datei.',
          en: 'Upload your own MP3/WAV/OGG files and assign them to specific announcements (e.g., custom level change melody, personal tournament start sound). Drag-and-drop editor in setup under Audio. Max 5 MB per file.',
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
        title: { de: 'Turnier-Ergebnisse teilen', en: 'Share Tournament Results' },
        body: {
          de: 'Nach Turnierende stehen mehrere Optionen bereit: Text kopieren (WhatsApp-freundlich mit Emoji-Platzierungen), Screenshot als PNG, QR-Code zum Teilen mit anderen App-Nutzern, oder PDF-Export für professionelle Dokumentation.',
          en: 'After tournament end, several options are available: copy text (WhatsApp-friendly with emoji placements), screenshot as PNG, QR code for sharing with other app users, or PDF export for professional documentation.',
        },
      },
      {
        title: { de: 'CSV-Export', en: 'CSV Export' },
        body: {
          de: 'Vollständige Turnierdaten als CSV-Datei herunterladen (Platz, Name, Auszahlung, Rebuys, Add-On, Knockouts, Netto-Bilanz). Auch in der Turnier-Historie verfügbar.',
          en: 'Download complete tournament data as CSV file (place, name, payout, rebuys, add-on, knockouts, net balance). Also available in tournament history.',
        },
      },
      {
        title: { de: 'PDF-Export', en: 'PDF Export' },
        body: {
          de: 'Professionelle PDF-Dokumente mit Turniername, Datum, Standings-Tabelle und Turnierinfo. Nutzt jsPDF für lokale Erzeugung — kein Server nötig.',
          en: 'Professional PDF documents with tournament name, date, standings table, and tournament info. Uses jsPDF for local generation — no server needed.',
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
        title: { de: 'Turnier wiederholen', en: 'Repeat Tournament' },
        body: {
          de: 'In der Turnier-Historie kannst du ein vergangenes Turnier per Klick auf "Wiederholen" klonen. Die komplette Konfiguration (Blindstruktur, Buy-In, Spieler etc.) wird ins Setup übernommen — ideal für regelmäßige Home Games mit den gleichen Einstellungen.',
          en: 'In the tournament history, you can clone a past tournament by clicking "Repeat". The complete configuration (blind structure, buy-in, players, etc.) is loaded into setup — ideal for regular home games with the same settings.',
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
        title: { de: 'Liga erstellen & Punktesystem', en: 'Create League & Point System' },
        body: {
          de: 'Klicke auf "+ Neue Liga", um das Erstellungs-Modal zu öffnen. Dort legst du den Liga-Namen und das Punktesystem fest: Plätze 1–10 (oder mehr) mit individuell konfigurierbaren Punkten. Vorlagen erleichtern den Einstieg: Standard (10-7-5-4-3-2-1), Einfach (5-3-1) oder Top 10 (1–10 je 1 Punkt). Du kannst Plätze beliebig hinzufügen oder entfernen und direkt den Ranking-Algorithmus wählen. Alle Einstellungen lassen sich jederzeit über ⚙️ anpassen.',
          en: 'Click "+ New League" to open the creation modal. There you set the league name and point system: places 1–10 (or more) with individually configurable points. Presets make it easy: Standard (10-7-5-4-3-2-1), Simple (5-3-1), or Top 10 (1–10 each 1 point). You can freely add or remove places and select the ranking algorithm right away. All settings can be adjusted at any time via ⚙️.',
        },
      },
      {
        title: { de: 'Liga-Modus', en: 'League Mode' },
        body: {
          de: 'Verknüpfe Turniere mit deiner Liga — Spieltage werden automatisch bei Turnierende erstellt oder manuell über den 📝-Button angelegt. Die Tabelle zeigt Punkte, Finanzen und Statistiken. Die Sortierung (nach Punkten, Bilanz etc.) wird gespeichert.',
          en: 'Link tournaments to your league — game days are created automatically on tournament end or manually via the 📝 button. Standings show points, finances, and statistics. The sort order (by points, balance, etc.) is saved.',
        },
      },
      {
        title: { de: 'Liga-Tabelle live', en: 'Live League Table' },
        body: {
          de: 'Läuft ein Turnier, das mit einer Liga verknüpft ist, öffnet der 🏆-Button im Spielmodus die Liga-Tabelle live. Jedes Ausscheiden wird sofort eingerechnet: Ausgeschiedene Spieler zählen mit ihrem Endplatz, Spieler im Turnier mit dem Platz, der ihnen schon sicher ist (z. B. bei noch 7 Spielern Platz 7). Pfeile zeigen die Veränderung gegenüber dem Stand vor dem Turnier. Die Liga-Seite im TV-Modus aktualisiert sich ebenfalls live. Gezählt wird die aktive Saison.',
          en: 'While a tournament linked to a league is running, the 🏆 button in game mode opens the live league table. Every elimination is counted immediately: eliminated players count with their final place, players still in with the place they are already guaranteed (e.g. 7th with 7 players left). Arrows show the change compared to before the tournament. The league screen in TV mode updates live as well. The active season is counted.',
        },
      },
      {
        title: { de: 'Jahresliga mit Saisons', en: 'Yearly League with Seasons' },
        body: {
          de: 'Für eine Jahresliga mit monatlichen Turnieren: Liga anlegen, unter ⚙️ eine Saison (z. B. „2027“) erstellen und aktivieren. Jedes verknüpfte Turnier wird bei Turnierende automatisch als Spieltag dieser Saison gespeichert. Die Liga-Ansicht zeigt standardmäßig die aktive Saison, alle Saisons sind über den Filter erreichbar. Zum Jahreswechsel einfach die Saison beenden und eine neue aktivieren.',
          en: 'For a yearly league with monthly tournaments: create a league, then create and activate a season (e.g. "2027") under ⚙️. Every linked tournament is saved automatically as a game day of that season when it ends. The league view shows the active season by default; all seasons are available via the filter. At year end, simply end the season and activate a new one.',
        },
      },
      {
        title: { de: 'Ranking-Algorithmen', en: 'Ranking Algorithms' },
        body: {
          de: 'Drei Ranking-Modi: Standard-Punkte, ELO-Rating (mit konfigurierbarem K-Faktor) und gewichtete Punkte mit Decay (neuere Turniere zählen mehr). Head-to-Head-Matrix als NxN-Heatmap verfügbar.',
          en: 'Three ranking modes: standard points, ELO rating (with configurable K-factor), and weighted points with decay (recent tournaments count more). Head-to-head matrix available as NxN heatmap.',
        },
      },
      {
        title: { de: 'Spieltag-Editor', en: 'Game Day Editor' },
        body: {
          de: 'Spieltage können auch manuell angelegt werden (ohne Turnier-Timer). Spieler-Autocomplete, individuelle Buy-Ins, Gastspieler-Flag, Punkt-Korrekturen mit Begründung.',
          en: 'Game days can also be created manually (without tournament timer). Player autocomplete, individual buy-ins, guest player flag, point corrections with reason.',
        },
      },
      {
        title: { de: 'Turnier-Serien', en: 'Tournament Series' },
        body: {
          de: 'Erstelle Turnierserien mit eigener Wertung. 3 Ranking-Modi: Punkte, Best-N (nur die N besten Ergebnisse zählen), Durchschnitt. Standings-Tabelle, JSON Import/Export, Text- und CSV-Export.',
          en: 'Create tournament series with their own ranking. 3 ranking modes: points, best-N (only top N results count), average. Standings table, JSON import/export, text and CSV export.',
        },
      },
      {
        title: { de: 'Liga teilen', en: 'Share League' },
        body: {
          de: 'Liga-Tabelle per QR-Code oder als JSON-Datei teilen. Empfänger sehen die Standings direkt in der App. Liga-Tabelle auch im TV-Modus als rotierender Screen verfügbar.',
          en: 'Share league standings via QR code or as JSON file. Recipients see the standings directly in the app. League table also available in TV mode as rotating screen.',
        },
      },
      {
        title: { de: 'Spieler-Vorbelegung aus Liga', en: 'Player Pre-Fill from League' },
        body: {
          de: 'Wenn du ein Turnier aus dem Liga-Modus startest, werden die Liga-Spieler automatisch ins Setup übernommen. So sparst du dir das erneute Eingeben aller Namen.',
          en: 'When you start a tournament from league mode, the league players are automatically pre-filled in setup. This saves you from re-entering all names.',
        },
      },
      {
        title: { de: 'Sortierung merken', en: 'Sort Persistence' },
        body: {
          de: 'Die Sortierung der Liga-Tabelle (z.B. nach Punkten, Bilanz oder Name) wird gespeichert und beim nächsten Öffnen automatisch wiederhergestellt.',
          en: 'The sort order of the league standings table (e.g., by points, balance, or name) is saved and automatically restored the next time you open it.',
        },
      },
      {
        title: { de: 'Liga-Charts', en: 'League Charts' },
        body: {
          de: 'Im Charts-Tab der Liga siehst du drei Diagrammtypen: Kumulative Punkte-Entwicklung, Platzierungsverlauf und Finanzbilanz über alle Spieltage. Wähle einzelne Spieler per Toggle an/aus. Benötigt mindestens 2 Spieltage.',
          en: 'In the Charts tab of the league, you can see three chart types: cumulative points progression, placement history, and financial balance across all game days. Toggle individual players on/off. Requires at least 2 game days.',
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
        title: { de: 'Dark / Light Mode', en: 'Dark / Light Mode' },
        body: {
          de: 'Wähle im Setup zwischen System, Hell und Dunkel. „System“ übernimmt die Darstellung deines Geräts. Die App merkt sich deine Wahl.',
          en: 'In setup, choose System, Light or Dark. System follows your device appearance. The app remembers your choice.',
        },
      },
      {
        title: { de: 'Akzentfarbe', en: 'Accent Color' },
        body: {
          de: '6 wählbare Akzentfarben (Emerald, Blau, Lila, Rot, Amber, Cyan). Beeinflusst Buttons, Timer-Glow, Progress-Bars und alle interaktiven Elemente. Einstellbar über das Zahnrad-Menü.',
          en: '6 selectable accent colors (Emerald, Blue, Purple, Red, Amber, Cyan). Affects buttons, timer glow, progress bars, and all interactive elements. Configurable via settings.',
        },
      },
      {
        title: { de: 'Hintergrundmuster', en: 'Background Patterns' },
        body: {
          de: '9 CSS-Gradient-Hintergründe: Kein Muster, Filz-Grün/-Blau/-Rot, Casino, Dunkles Holz, Abstrakt, Midnight, Sunset. Vorschau-Grid in den Einstellungen.',
          en: '9 CSS gradient backgrounds: None, Felt Green/Blue/Red, Casino, Dark Wood, Abstract, Midnight, Sunset. Preview grid in settings.',
        },
      },
      {
        title: { de: 'Sprache', en: 'Language' },
        body: {
          de: 'Wähle im Setup über DE/EN die Sprache für die Oberfläche und die Ansagen. Lade das passende Sprachpaket unter „Datensicherung“, wenn du offline spielen möchtest.',
          en: 'Use DE/EN in setup to choose the language for the interface and announcements. Download the matching voice pack under “Data backup” for offline play.',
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
        title: { de: 'PWA & Offline', en: 'PWA & Offline' },
        body: {
          de: 'Öffne die App vor dem Spiel einmal online und warte, bis sie vollständig geladen ist. Teste danach den Start ohne Netz im selben Browser. Timer, Kasse und lokales TV laufen ohne Konto. Lade die Ansagen vorab unter „Datensicherung“.',
          en: 'Open the app online before the game and let it finish loading. Test an offline launch in the same browser. The timer, cash box and local TV work without an account. Download voice announcements in advance under “Data backup”.',
        },
      },
    ],
  },
];

export const faqEntries: FaqEntry[] = [
  { question: { de: "Wie nutze ich Favoriten und mobile Turnierleitung?", en: "How do I use favorites and mobile controls?" },
    answer: { de: "Markiere Vorlagen mit einem Stern. Unter Basis kannst du sie laden oder den nächsten Ligaspieltag mit der letzten Besetzung vorbereiten. Bei der Ligaauswahl kannst du Blinds, Einsätze und Auszahlung als Vorgaben speichern. Ohne Vorgaben gelten die Standardwerte. Unter Spieler wählst du Stammgäste aus. Im Spiel steuert die mobile Leiste die Uhr. Offene Beträge führen direkt zu den Zahlungen.", en: "Star a template and load it from Basics, or prepare another game with the latest league roster. Save blinds, fees and payouts next to the league selector. Without saved rules the app uses defaults. Select regulars in Players. Use the mobile bar for the clock and the outstanding balance to open payments." } },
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
      de: 'Bei Hand für Hand bleibt die pausierte Uhr gesperrt, bis alle belegten Tische bestätigt sind. Unter Turnierleitung → Regeln kannst du eine Ausnahme für die aktuelle Hand begründen. Die Uhr startest du danach selbst. Prüfe nach einem Platzwechsel erneut Button und Blinds.',
      en: 'In hand-for-hand play, the paused clock stays locked until all occupied tables confirm. Under Tournament director → Rules, record a reason for a one-hand exception. Start the clock separately. Recheck the button and blinds after a move.',
    },
  },
  {
    question: { de: 'Wo finde ich Kasse und Warteliste?', en: 'Where are the ledger and waiting list?' },
    answer: {
      de: 'Öffne im Spiel unter Spieler die Turnierleitung. Der Bezahlt-Schalter erfasst den offenen Betrag bar. In der Kasse kannst du Teilbeträge und unbare Zahlungen buchen. Nach dem Speichern kannst du einen Beleg drucken. Storno erzeugt eine Gegenbuchung. Zahlungen und bestätigte Aufnahmen beginnen eine neue Rückgängig-Historie.',
      en: 'Open Tournament director under Players. The paid button records the outstanding amount as cash. Use the ledger for partial or digital payments. Print a receipt after saving. Reversals keep the original transaction. Payments and confirmed admissions reset the undo history.',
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
      en: 'Choose Test a restore under Data safety and open the JSON file. The trial uses a separate database. The file contains private data. Store it securely and verify the import in the target profile before switching devices.',
    },
  },
  {
    question: { de: 'Was ist in der Datensicherung enthalten?', en: 'What does a backup contain?' },
    answer: {
      de: 'Die JSON-Datei sichert Turniere, Spielstand, Zahlungen, Vorlagen, Liga, Serien und Einstellungen. Eigene Audioaufnahmen bleiben auf dem Gerät. Beim Wiederherstellen siehst du die Anzahl der Einträge und fehlende Aufnahmen. Speichere die Datei vertraulich.',
      en: 'The JSON file saves tournaments, game progress, payments, templates, leagues, series and settings. Custom recordings stay on this device. The restore preview shows record counts and missing recordings. Keep the file private.',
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
      de: 'Öffne „Backup importieren“ und prüfe Datum und Umfang. Lass die Vorab-Sicherung aktiviert und wähle „Aktuelle Daten herunterladen“. Prüfe, ob die Datei vorliegt, bevor du das Ersetzen bestätigst. Ohne Vorab-Sicherung kannst du die bisherigen Daten verlieren.',
      en: 'Choose “Import backup” and check the date and contents. Keep the option to save current data enabled and choose “Download current data”. Find the file before confirming the replacement. Skipping this step risks losing the current data.',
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
      de: 'Jede Zahlung zählt für den jeweiligen Einstieg. Bei einer Korrektur bleibt die Turnier-ID gleich, der Spieltag wird aktualisiert. Ein ausdrücklich neu gestartetes Turnier beginnt ohne Zahlungen.',
      en: 'Payments belong to individual entries. A correction updates the same result and game day. Starting a new tournament clears payments.',
    },
  },
  {
    question: { de: 'Können bei der Jahresliga schwache Ergebnisse gestrichen werden?', en: 'Can weak results be dropped in a season-long league?' },
    answer: {
      de: 'Ja: Liga → ⚙️ Einstellungen → „Streichergebnisse: nur die besten N zählen“. Bei 12 Monatsturnieren und N = 10 zählen pro Spieler nur die zehn besten Spieltage; die gestrichenen Punkte stehen klein in Klammern. Unter „Qualifikationsplätze“ legst du fest, wie viele Spieler sich für ein Saisonfinale qualifizieren – sie bekommen ein „Q“, auch in der Live-Tabelle und im TV.',
      en: 'Yes: league → ⚙️ settings → "Drop results: only the best N count". With 12 monthly tournaments and N = 10 only each player\'s ten best game days count; dropped points show in brackets. "Qualification spots" sets how many players qualify for a season final – they get a "Q", also in the live table and on the TV.',
    },
  },
  {
    question: { de: 'Wie bekomme ich unser Club-Logo auf den Fernseher?', en: 'How do I get our club logo onto the TV?' },
    answer: {
      de: 'Im Spiel ⚙️ → „TV / Anzeige“ → „Club-Branding für den TV“: Clubname, Slogan (läuft im Laufband), Logo und einen Text für die Club-/Sponsorenfolie eintragen. Das Logo wird automatisch verkleinert und auch an Zweitgeräte übertragen. Der Einbrennschutz verschiebt die Anzeige alle 2 Minuten um wenige Pixel.',
      en: 'In game mode ⚙️ → "TV / display" → "Club branding for the TV": enter club name, tagline (shown in the ticker), logo and a text for the club/sponsor slide. The logo is scaled down automatically and sent to second screens too. Burn-in protection shifts the display by a few pixels every 2 minutes.',
    },
  },
  {
    question: { de: 'Kann ich die Spielerliste aus WhatsApp übernehmen?', en: 'Can I take the player list from WhatsApp?' },
    answer: {
      de: 'Ja: Setup → Spieler → „📋 Liste einfügen“. Nachricht mit den Zusagen einfügen – Nummern, Aufzählungszeichen und Häkchen werden entfernt, doppelte Namen ignoriert.',
      en: 'Yes: setup → players → "📋 Paste list". Paste the message with the sign-ups – numbers, bullets and check marks are removed, duplicates ignored.',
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
      de: 'Öffne im Spielerbereich 💶. Tippe auf den offenen Betrag, um ihn als bezahlt zu markieren. Ein Rebuy oder Add-on erhöht den offenen Betrag. Jeder Wiedereinstieg hat eine eigene Buchung. Auf einem zweiten Gerät brauchst du dafür die Rolle „Kasse“.',
      en: 'Open 💶 in the player panel. Tap an outstanding amount to mark it paid. A rebuy or add-on increases the amount due. Each re-entry is tracked separately. To record payments on a second device, use the Cashier role.',
    },
  },
  {
    question: { de: 'Kann ich eine Hausgebühr, Added Money oder einen garantierten Preispool einstellen?', en: 'Can I set a house fee, added money or a guaranteed prize pool?' },
    answer: {
      de: 'Ja: Setup → Struktur → Auszahlung → „Hausgebühr, Added Money & Garantie“. Die Gebühr (in % und/oder pro Einstieg) geht an die Kasse, Added Money und die Aufstockung auf die Garantie zahlt der Gastgeber. Preispool, Auszahlungen, TV-Anzeige und Abrechnung rechnen automatisch mit dem Netto-Pool.',
      en: 'Yes: setup → structure → payout → "House fee, added money & guarantee". The fee (in % and/or per entry) goes to the cash box; added money and any top-up to the guarantee are paid by the host. Prize pool, payouts, TV display and settle-up all use the net pool automatically.',
    },
  },
  {
    question: { de: 'Ich höre keinen Ton / keine Ansagen — was tun?', en: 'I hear no sound / no announcements — what can I do?' },
    answer: {
      de: 'Im Setup unter „Start → Audio & Ansagen" (und im Spiel unter ⚙️) gibt es den Button „🔊 Ton testen". Bleibt es still, hat der Browser den Ton blockiert: einmal irgendwo auf die Seite tippen — im Spiel erscheint dafür auch ein gelber Hinweis. Auf dem iPhone den Stummschalter prüfen. Ton und Ansagen kommen immer vom Gerät, auf dem der Timer läuft, nicht vom Fernseher.',
      en: 'In setup under "Start → Audio & announcements" (and in game under ⚙️) there is a "🔊 Test sound" button. If it stays silent the browser blocked audio: tap anywhere on the page once — a yellow notice appears in game mode for this. On iPhone, check the mute switch. Sound and announcements always come from the device running the timer, not from the TV.',
    },
  },
  {
    question: { de: 'Kann ich die Tastenkürzel abschalten?', en: 'Can I turn off the keyboard shortcuts?' },
    answer: {
      de: 'Ja: Spiel → ⚙️ Einstellungen → „Tastenkürzel aktiv". Unabhängig davon reagieren die Kürzel nicht, solange ein Dialog offen ist oder ein Eingabefeld bzw. Button den Fokus hat — die Leertaste löst dann den Button aus, nicht den Timer. ⌘Z / Strg+Z (Rückgängig) funktioniert immer.',
      en: 'Yes: game → ⚙️ settings → "Keyboard shortcuts active". Independently of that, shortcuts do not react while a dialog is open or an input or button has focus — Space then activates the button, not the timer. ⌘Z / Ctrl+Z (undo) always works.',
    },
  },
  {
    question: { de: 'Wie teile ich eine Vorlage oder ein Ergebnis mit einem anderen Gerät?', en: 'How do I share a template or result with another device?' },
    answer: {
      de: 'Nutze den "7MPX-Link"-Button (Vorlagen-Dialog, Ergebnis-Screen, Liga-Tabelle). Geteilte Vorlagen öffnen sich als Vorschau. „Als Kopie speichern“ behält deinen Entwurf. Die Vorschau schließt sich, sobald die Kopie gespeichert ist. Bei einem Fehler kannst du es erneut versuchen.',
      en: 'Use the "7MPX link" button (templates dialog, results screen, league table). Shared templates open in a preview. “Save a copy” keeps your draft. The preview closes once the copy is saved. If saving fails, you can retry.',
    },
  },
  {
    question: { de: 'Wie starte ich ein Turnier?', en: 'How do I start a tournament?' },
    answer: {
      de: 'Für eine anonyme Runde wähle im Setup „Direkt starten“, stelle die Spielerzahl ein und tippe auf „Los!“. Die Runde läuft mit Platzhaltern ohne Liga. Für eigene Namen wähle links die Vorlage und bearbeite die Spielerliste. Für einen Spieltag kannst du auch direkt aus deiner Liga starten.',
      en: 'For an anonymous game, choose “Quick Start” in setup, select the player count and tap “Go!”. This starts a separate game with placeholder names outside any league. To use your roster, choose the preset on the left and edit the player list. You can also start a league game from the league.',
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
      de: 'Ja! Nutze den Blind-Generator (3 Geschwindigkeiten) oder bearbeite jedes Level einzeln in der Tabelle. Du kannst auch eine Ziel-Endzeit eingeben und die Struktur automatisch generieren lassen.',
      en: 'Yes! Use the blind generator (3 speeds) or edit each level individually in the table. You can also enter a target end time and have the structure generated automatically.',
    },
  },
  {
    question: { de: 'Was passiert bei der Bubble?', en: 'What happens at the bubble?' },
    answer: {
      de: 'Ein roter "BUBBLE!"-Banner erscheint, begleitet von einem Spannungs-Sound. Du kannst Hand-for-Hand (Taste H) aktivieren. Wenn die Bubble platzt, gibt es einen grünen "In The Money"-Flash mit Fanfare.',
      en: 'A red "BUBBLE!" banner appears, accompanied by a tension sound. You can activate hand-for-hand (key H). When the bubble bursts, a green "In The Money" flash shows with fanfare.',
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
      de: 'Ja, über den "Vorlagen"-Button im Setup. Speichere beliebig viele Konfigurationen, exportiere sie als JSON oder importiere Vorlagen von anderen Geräten.',
      en: 'Yes, via the "Templates" button in setup. Save any number of configurations, export them as JSON, or import templates from other devices.',
    },
  },
  {
    question: { de: 'Wie funktionieren Rebuys?', en: 'How do rebuys work?' },
    answer: {
      de: 'Aktiviere Rebuys im Setup und konfiguriere Limit und Phase. Im Spielmodus können Spieler über den Rebuy-Button nachkaufen. Der Prizepool aktualisiert sich automatisch. Re-Entry ermöglicht Wiedereinstieg nach Elimination.',
      en: 'Enable rebuys in setup and configure limits and phase. In game mode, players can rebuy via the rebuy button. The prize pool updates automatically. Re-entry allows rejoining after elimination.',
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
      de: 'Nach Turnierende: "Text kopieren" für WhatsApp, "CSV" für Tabellenkalkulation, "Screenshot" für ein Bild, "PDF" für professionelle Dokumente, oder QR-Code zum Teilen mit anderen App-Nutzern.',
      en: 'After tournament: "Copy text" for WhatsApp, "CSV" for spreadsheets, "Screenshot" for an image, "PDF" for professional documents, or QR code to share results with other app users.',
    },
  },
  {
    question: { de: 'Wie funktioniert die Liga?', en: 'How does the league work?' },
    answer: {
      de: 'Klicke im Liga-Modus auf "+ Neue Liga". Im Erstellungs-Modal konfigurierst du Name, Punktesystem (Plätze 1–N frei einstellbar, Vorlagen: Standard/Einfach/Top 10) und Ranking-Algorithmus. Verknüpfe dann Turniere mit der Liga — Spieltage werden automatisch oder manuell angelegt. Die Tabelle zeigt Punkte, Finanzen, Statistiken und Head-to-Head-Vergleiche. Einstellungen (Tiebreaker, Saisons, ELO-Konfiguration) sind jederzeit über ⚙️ erreichbar.',
      en: 'Click "+ New League" in league mode. In the creation modal you configure name, point system (places 1–N fully configurable, presets: Standard/Simple/Top 10) and ranking algorithm. Then link tournaments to the league — game days are created automatically or manually. Standings show points, finances, statistics, and head-to-head comparisons. Settings (tiebreaker, seasons, ELO config) are accessible anytime via ⚙️.',
    },
  },
  {
    question: { de: 'Sehe ich die Liga-Tabelle schon während des Turniers?', en: 'Can I see the league table during the tournament?' },
    answer: {
      de: 'Ja. Ist das Turnier mit einer Liga verknüpft, öffnet der 🏆-Button im Spielmodus die Live-Tabelle der aktiven Saison. Scheidet jemand aus, steht sein Endplatz sofort mit Punkten in der Gesamttabelle; Spieler im Turnier stehen mit ihren sicheren Mindestpunkten drin. Auch der Liga-Screen im TV-Modus zeigt den Live-Stand.',
      en: 'Yes. If the tournament is linked to a league, the 🏆 button in game mode opens the live table of the active season. When someone is eliminated, their final place and points show up in the overall table immediately; players still in are listed with their guaranteed minimum points. The league screen in TV mode shows the live standings too.',
    },
  },
  {
    question: { de: 'Kann ich den Bildschirm während des Turniers anlassen?', en: 'Can I keep the screen on during the tournament?' },
    answer: {
      de: 'Ja, die App nutzt die Wake Lock API — dein Bildschirm bleibt automatisch an, solange der Timer läuft. Kein manuelles Einstellen nötig.',
      en: 'Yes, the app uses the Wake Lock API — your screen stays on automatically while the timer runs. No manual configuration needed.',
    },
  },
  {
    question: { de: 'Kann ich Spieler über die Fernbedienung eliminieren?', en: 'Can I eliminate players via the remote control?' },
    answer: {
      de: 'Ja! Öffne die Spielerliste auf dem Controller und tippe auf das ❌-Symbol neben dem Spieler. Bei aktivem Bounty erscheint ein Eliminator-Picker, in dem du auswählst, wer den Knockout gemacht hat.',
      en: 'Yes! Open the player list on the controller and tap the ❌ icon next to the player. With bounties active, an eliminator picker appears to select who made the knockout.',
    },
  },
  {
    question: { de: 'Wie funktioniert Undo/Redo?', en: 'How does undo/redo work?' },
    answer: {
      de: 'Jede Turnieraktion (Elimination, Rebuy, Dealer-Rotation etc.) kann rückgängig gemacht werden. Drücke Cmd+Z (Mac) oder Strg+Z (Windows) für Undo, Cmd+Shift+Z / Strg+Shift+Z für Redo. Die Buttons in der Steuerungsleiste zeigen die letzte Aktion an. Bis zu 30 Schritte gespeichert.',
      en: 'Every tournament action (elimination, rebuy, dealer rotation, etc.) can be undone. Press Cmd+Z (Mac) or Ctrl+Z (Windows) for undo, Cmd+Shift+Z / Ctrl+Shift+Z for redo. Buttons in the control bar show the last action. Up to 30 steps stored.',
    },
  },
  {
    question: { de: 'Was ist der ICM-Rechner?', en: 'What is the ICM calculator?' },
    answer: {
      de: 'Der ICM (Independent Chip Model) Rechner berechnet die Equity (Turnier-Dollar-Wert) jedes Spielers basierend auf Chipstacks und Auszahlungsstruktur. Nützlich für Deal-Verhandlungen am Final Table. Zugriff über die Seitenleiste im Spielmodus.',
      en: 'The ICM (Independent Chip Model) calculator computes each player\'s equity (tournament dollar value) based on chip stacks and payout structure. Useful for deal negotiations at the final table. Access from the sidebar in game mode.',
    },
  },
  {
    question: { de: 'Wie exportiere ich Ergebnisse als PDF?', en: 'How do I export results as PDF?' },
    answer: {
      de: 'Nach Turnierende wird der "PDF"-Button in den Export-Optionen angezeigt. Er generiert ein professionelles PDF-Dokument mit Turniername, Datum, Standings-Tabelle und Turnierdetails — lokal auf deinem Gerät, kein Server nötig.',
      en: 'After the tournament ends, a "PDF" button is shown in the export options. It generates a professional PDF document with tournament name, date, standings table, and tournament details — locally on your device, no server needed.',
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
    question: { de: 'Was sind Turnier-Serien?', en: 'What are tournament series?' },
    answer: {
      de: 'Turnier-Serien fassen mehrere Turniere zu einer Gesamtwertung zusammen. 3 Ranking-Modi: Punkte, Best-N (nur die besten N Ergebnisse), Durchschnitt. Erstelle Serien über "Serien" im Header, verknüpfe Turniere im Setup.',
      en: 'Tournament series combine multiple tournaments into an overall ranking. 3 ranking modes: points, best-N (only top N results), average. Create series via "Series" in header, link tournaments in setup.',
    },
  },
  {
    question: { de: 'Was ist Re-Entry?', en: 'What is re-entry?' },
    answer: {
      de: 'Re-Entry ermöglicht es eliminierten Spielern, mit einem neuen Stack wieder einzusteigen (anders als Rebuy: neuer Turniereintrag, wie eine Neuanmeldung). Aktiviere es in den Rebuy-Einstellungen und setze ein maximales Limit.',
      en: 'Re-entry allows eliminated players to rejoin with a fresh stack (unlike rebuy: new tournament entry, like a new registration). Enable it in rebuy settings and set a maximum limit.',
    },
  },
  {
    question: { de: 'Wie funktionieren Display-Layouts?', en: 'How do display layouts work?' },
    answer: {
      de: '4 Layouts für den TV-Modus: Standard (klassischer Split), Kompakt (mehr Infobereich), Timer-Only (maximaler Timer ohne Sekundärscreens), Ultra Large (übergroßer Timer). Wähle das Layout in den Einstellungen (Zahnrad-Menü).',
      en: '4 layouts for TV mode: Standard (classic split), Compact (more info area), Timer-Only (maximum timer without secondary screens), Ultra Large (oversized timer). Choose the layout in settings (gear menu).',
    },
  },
  {
    question: { de: 'Sind alle Features kostenlos verfügbar?', en: 'Are all features available for free?' },
    answer: {
      de: 'Ja! Aktuell sind alle Features (TV-Modus, Fernsteuerung, Liga, Multi-Table, Side-Pot-Rechner) vollständig und ohne Einschränkungen nutzbar. Die App enthält eine Gate-Infrastruktur für zukünftige Tier-Modelle, aber der Standard-Tier ist „Premium" — alle Features sind freigeschaltet.',
      en: 'Yes! Currently all features (TV mode, remote control, league, multi-table, side pot calculator) are fully available without restrictions. The app includes gate infrastructure for future tier models, but the default tier is "premium" — all features are unlocked.',
    },
  },
  {
    question: { de: 'Kann ich ein vergangenes Turnier wiederholen?', en: 'Can I repeat a past tournament?' },
    answer: {
      de: 'Ja! Öffne die Turnier-Historie über den "Historie"-Button im Setup-Header. Bei jedem Eintrag findest du einen "Wiederholen"-Button, der die komplette Konfiguration (Blindstruktur, Spieler, Buy-In etc.) ins Setup lädt. Perfekt für regelmäßige Home Games.',
      en: 'Yes! Open the tournament history via the "History" button in the setup header. Each entry has a "Repeat" button that loads the full configuration (blind structure, players, buy-in, etc.) into setup. Perfect for regular home games.',
    },
  },
  {
    question: { de: 'Was bedeutet das Offline-Banner?', en: 'What does the offline banner mean?' },
    answer: {
      de: 'Dein Gerät meldet, dass es offline ist. Das laufende Turnier bleibt lokal bedienbar. Neue Online-Kopplungen und fehlende Sprachdateien brauchen Internet. Sobald du wieder online bist, verschwindet der Hinweis.',
      en: 'Your device reports it is offline. You can continue running the tournament locally. Pairing new devices and downloading missing voice files need internet access. The notice disappears when you are back online.',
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
  { key: 'T', label: { de: 'TV-Modus ein/aus', en: 'TV Mode toggle' }, context: 'game' },
  { key: 'H', label: { de: 'Hand-for-Hand', en: 'Hand-for-Hand' }, context: 'game' },
  { key: 'C', label: { de: 'Call the Clock', en: 'Call the Clock' }, context: 'game' },
  { key: '\u2318Z', label: { de: 'Rückgängig (Undo)', en: 'Undo' }, context: 'game' },
  { key: '\u2318\u21E7Z', label: { de: 'Wiederherstellen (Redo)', en: 'Redo' }, context: 'game' },
  { key: 'Esc', label: { de: 'TV-Modus beenden', en: 'Exit TV Mode' }, context: 'game' },
  { key: '\u2190 \u2192', label: { de: 'TV-Screens wechseln', en: 'Switch TV screens' }, context: 'game' },
  { key: 'P', label: { de: 'TV-Wechsel anhalten / Screen anheften', en: 'Pause TV rotation / pin screen' }, context: 'game' },
];
