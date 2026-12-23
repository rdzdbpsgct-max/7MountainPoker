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
          de: 'Wähle beim ersten Besuch „Mit 8 Platzhaltern starten“ für eine Runde mit 10 € Startgeld und 20.000 Chips pro Person. Die Uhr wartet auf dein Startsignal. Mit „Weiter zum Einrichten“ kannst du Spielerzahl, Startgeld, Währung, Chips und Blindgeschwindigkeit selbst wählen. Du kannst den Assistenten auch überspringen.',
          en: 'On your first visit, choose “Start with 8 placeholder players” for a €10 buy-in and 20,000 chips per player. The clock waits for you to start it. Choose “Next, customize” to set the player count, buy-in, currency, chips and blind speed. You can also skip the wizard.',
        },
      },
      {
        title: { de: 'Schnellstart ohne Liga', en: 'Quick start outside a league' },
        body: {
          de: 'Tippe rechts neben der Vorlage auf „Direkt starten“, stelle die Spielerzahl ein und tippe auf „Los!“. So beginnst du eine eigene Runde mit Platzhaltern wie „Spieler 1“. Die Runde zählt für keine Liga. Beim Wechsel der Setup-Reiter bleibt die gewählte Spielerzahl erhalten.',
          en: 'Tap “Quick Start” to the right of a preset, choose the player count and tap “Go!”. This starts a separate game with placeholder names such as “Player 1”. It does not count towards a league. Switching setup tabs keeps your selected player count.',
        },
      },
      {
        title: { de: 'Setup-Übersicht', en: 'Setup Overview' },
        body: {
          de: 'Unter „Individuell einrichten“ führt dich „Nächster Schritt“ zum ersten Punkt, der noch fehlt. Trage Namen ein und lege Buy-in, Blinds und Auszahlungen fest. Die Startübersicht zeigt dir die verfügbaren Plätze, die Beträge für die Kasse, die Auszahlung und aktive Sonderregeln. Tippe auf die Meldung zu einem doppelten Namen oder einer ungültigen Auszahlung. Die App öffnet das passende Eingabefeld. Druck, Blindstruktur als CSV und QR-Code findest du unten in der Übersicht.',
          en: 'Under “Customize setup”, choose “Next step” to jump to the first issue. Enter names and set the buy-in, blinds and payouts. Review available seats, the opening cash box, payouts and active rules. Select a duplicate name or payout warning to jump to the input. Expand the tools at the bottom of the overview to print, export blinds as CSV or show a QR code.',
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
          de: 'Wähle unter „Schnellstart“ Turbo, Standard oder Deep Stack. Tippe links auf den Namen der Vorlage, um mit deiner Spielerliste und der gewählten Liga weiterzuplanen. Eigene Vorlagen kannst du speichern und als JSON-Datei übertragen.',
          en: 'Choose Turbo, Standard or Deep Stack under “Quick Start”. Tap the preset name on the left to keep your roster and selected league. Save custom templates and transfer them as JSON files.',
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
        title: { de: '7MPX-Link teilen', en: 'Share via 7MPX Link' },
        body: {
          de: 'Mit dem "7MPX-Link"-Button (im Vorlagen-Dialog, auf dem Ergebnis-Screen und in der Liga-Tabelle) kopierst du einen Link, der die Vorlage, das Ergebnis oder die Liga-Tabelle auf jedem anderen Gerät in der App öffnet. Ideal, um eine Turnierstruktur vom Handy auf den TV-Laptop zu bringen oder Ergebnisse mit den Mitspielern zu teilen.',
          en: 'The "7MPX link" button (in the templates dialog, on the results screen, and in the league table) copies a link that opens the template, result, or league standings in the app on any other device. Perfect for moving a tournament structure from your phone to the TV laptop or sharing results with your players.',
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
          de: "Wähle unter Basis den Namen der Standardvorlage und lass die Liga leer. Stelle 10 € Buy-in ein. Wähle unter Spieler acht Stammgäste oder füge acht verschiedene Namen ein. Prüfe vor dem Ersetzen der Liste, ob Gäste fehlen. Der Schnellstart mit Platzhaltern eignet sich für einen Probelauf.",
          en: "Under Basics, tap the Standard preset name and leave the league empty. Set the buy-in to €10. Under Players, select eight regulars or paste eight distinct names. Check for missing guests before replacing the list. Use Quick Start with placeholder names for a practice run.",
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
        title: { de: "3. Die Vorlage merken", en: "3. Save a favourite" },
        body: {
          de: "Öffne vor dem Start über das Menü die Vorlagen, speichere die Einstellungen als „Freitagsrunde“ und tippe auf den Stern. Wähle die Vorlage unter „Basis“ im Bereich „Wieder spielen“. Prüfe Namen, Einsätze und Regeln. Mit „Turnier starten“ geht es zur Uhr. Zum Ändern wähle „Entwurf laden“. Leere Namensfelder bleiben erhalten. Lade den Entwurf und ergänze die fehlenden Namen vor dem Start. Die Auszahlung erscheint in Platzreihenfolge. Öffnen und Schließen der Auszahlung ändert die Einstellung für die automatische Aufteilung nicht.",
          en: "Open Templates from the menu before starting. Save the settings as “Friday game” and tap the star. Next time, open the favorite under “Play again” in Basics. Check names, fees and rules. Choose “Start Tournament” to go to the clock or “Load draft” to make changes. Empty seats stay in the list. Load the draft and fill in the missing names before starting. Payouts appear in place order. Viewing the split leaves automatic payouts enabled if they were active.",
        },
      },
      {
        title: { de: "4. Am Handy spielen", en: "4. Run the game on a phone" },
        body: {
          de: "Starte oder pausiere die Uhr in der mobilen Leiste. Tippe auf die offenen Beträge und markiere vollständig bar bezahlte Einstiege. Bei einer Teilzahlung öffne die Kasse. Beim letzten „Raus“ prüfst du am Hauptgerät die beiden Plätze. „Ausscheiden zurücknehmen“ lässt beide im Spiel. Erst „Turnier abschließen“ speichert das Ergebnis und gegebenenfalls den Ligaspieltag endgültig.",
          en: "Start or pause the timer from the mobile bar. Tap the outstanding amount and mark entries paid in full in cash. Use the ledger for partial payments. After the last “Out”, check both places on the host. Choose “Undo elimination” to keep both players in the game. “Finish tournament” permanently records the result and any league game day.",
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
    description: { de: "Kasse, Anmeldung, Tischwechsel und Hand für Hand findest du unter Spieler → Turnierleitung.", en: "Open Players → Tournament director for the ledger, registration, seating and hand-for-hand play." },
    items: [
      {
        title: { de: "1. Plätze und Warteliste", en: "1. Seats and waiting list" },
        body: {
          de: "Wähle vor dem Start 20, 48 oder 96 Plätze. 48 ist der Standard. Bei 24 Personen ohne Sitzplan entstehen drei Achtertische. Aktiviere die Nachmeldung. Übernimm unter Anmeldung Namen aus der ersten CSV-Spalte oder aus einer Liste. Wer wartet, hat noch keinen Sitz und keinen fälligen Einsatz. Wähle „Platz prüfen“. Kontrolliere Namen, Tisch, Platz, Stack und Betrag. Setze das Häkchen für Barzahlung nur bei Geldeingang. Bestätige dann die Aufnahme.",
          en: "Choose 20, 48 or 96 seats before starting. The default is 48. With 24 players and no seating plan, the app creates three tables of eight. Enable late registration. Under Registration, import names from the first CSV column or paste a list. Players on the waiting list have no seat or fee due. Preview the seat and check the name, table, seat, stack and amount. Tick the cash box only if you received the money. Confirm admission.",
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
          de: "Aktiviere bei mehreren belegten Tischen Hand für Hand. Bestätige unter Regeln die beendete Hand für jeden Tisch. Warte bei einer offenen Hand. Eine begründete Ausnahme gilt nur für diese Hand und bleibt im privaten Protokoll. Starte die Uhr anschließend selbst.",
          en: "With several occupied tables, enable hand-for-hand play. Under Rules, confirm the completed hand at each table. Wait if one is still playing. A documented exception applies to this hand only and stays in the private log. Restart the timer yourself.",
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
          de: "Lege eine Liga und eine Saison an. Tippe auf den Saisonnamen, um die Saison auszuwählen. Mit Esc im Feld für eine neue Saison verwirfst du nur diesen Entwurf. Wähle in den Ligaeinstellungen die Punkte je Platz, die Mindestteilnahme und zwei Qualifikationsplätze. Sollen nur die zehn besten Ergebnisse zählen, trage 10 ein. Prüfe bei Gleichstand die Reihenfolge der Entscheidungskriterien.",
          en: "Create a league and a season. Tap the season name to select it. Press Esc in the new season field to discard just that draft. Set points per place, minimum participation and two qualifying spots in league settings. To count the best ten results, enter 10. Review the order of the tie-breakers.",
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
          de: "Bei zwei Qualifizierten und 500 Chips Bonus je Rang startet Platz eins mit 20.500 und Platz zwei mit 20.000 Chips, wenn der Grundstack 20.000 beträgt. Übernimm den separaten Entwurf und prüfe unter Spieler die Stacks sowie Buy-in und Auszahlung vor dem Start. Das Finale vergibt keine Ligapunkte.",
          en: "With two qualifiers, a 500-chip bonus per rank and a starting stack of 20,000, first place gets 20,500 chips and second place gets 20,000. Create the separate draft. Check stacks under Players, then check the buy-in and payouts. The final awards no league points.",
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
        title: { de: "Namen korrigieren", en: "Correct names" },
        body: {
          de: "Öffne unter Statistiken „Spieler umbenennen oder zusammenführen“. Wähle den bisherigen Namen und gib die gewünschte Schreibweise oder ein vorhandenes Profil an. Prüfe in der Vorschau die betroffenen Turniere und Ligaspieltage. Wer am selben Abend getrennt gewertet wurde, lässt sich nicht zusammenführen. Bestätige erst nach der Prüfung. Die Zuordnung gilt lokal und lässt sich einzeln lösen. Originalergebnisse und Abrechnungen bleiben erhalten.",
          en: "In Statistics, open Rename or merge players. Select the old name and enter the corrected spelling or an existing profile. Review the affected tournaments and league game days. Players recorded separately in the same event cannot be merged. Confirm after checking the preview. Each local link can be undone. Original results and settlements are preserved.",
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
          de: "Übertrage die JSON-Datei privat. Sie enthält Namen und Zahlungen im Klartext. Eigene Tonaufnahmen bleiben auf dem alten Gerät. Öffne im gewünschten Browserprofil unter Datensicherung den Import im Setup. Die App prüft die Datei zuerst in einer getrennten Datenbank. Vergleiche Datum, Version und die Spalten Hier und Datei. Gib bei Bedarf den zwölfstelligen Code vom alten Gerät ein. Wenn er abweicht, prüfe die Datei vor dem Ersetzen.",
          en: "Transfer the JSON file privately. It contains names and payments in plain text. Custom recordings stay on the old device. Open Data backup in setup in the intended browser profile and import the file. The app tests it in a separate database first. Check the date, version and the Here and File columns. Optionally enter the twelve-character code from the old device. If it differs, check the file before replacing data.",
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
          de: "Öffne dieselbe Adresse im selben Browserprofil und setze den gespeicherten Stand fort. Entscheide bei zuvor laufender Uhr, ob die verstrichene Zeit mitzählt. Bei einem Speicherfehler versuche das Speichern erneut oder exportiere den Spielstand. Lass einen fehlgeschlagenen Abschluss zur Wiederholung geöffnet.",
          en: "Return to the same address and browser profile and resume the saved game. If the clock was running, decide whether to count elapsed time. If saving fails, retry or export the game. Keep the results dialog open to retry a failed finish.",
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
        title: { de: 'Blind-Generator', en: 'Blind Generator' },
        body: {
          de: 'Wähle aus 3 Geschwindigkeiten (Schnell/Normal/Langsam). Der Generator erstellt eine passende Struktur basierend auf deinen Startchips. Bei aktivierten Chips wird automatisch auf Chip-Werte gerundet. Die geschätzte Turnierdauer wird angezeigt.',
          en: 'Choose from 3 speeds (Fast/Normal/Slow). The generator creates a matching structure based on your starting chips. With chips enabled, values are auto-rounded to chip denominations. Estimated tournament duration is displayed.',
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
        title: { de: 'Endzeit-Modus', en: 'End Time Mode' },
        body: {
          de: "Gib unter „Nach Endzeit“ die gewünschte Dauer ein. Der Generator schlägt passende Blinds vor. Das tatsächliche Ende hängt vom Spielverlauf ab.",
          en: "Enter your target duration under “By End Time”. The generator suggests blinds for that duration. Actual finishing time depends on play.",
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
          de: 'Öffne im letzten Einrichtungsschritt „Drucken, Blindstruktur und QR-Code“ und wähle „Blindstruktur drucken“. Das Blatt zeigt die Level, die Pausen und die geplante Auszahlung. Sind Chips aktiviert, siehst du auch die Chipwerte.',
          en: 'In the last setup step, open “Print, blind schedule and QR code” and choose “Print Blind Structure”. The sheet includes levels, breaks and planned payouts. It also shows chip values when chips are enabled.',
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
          de: "Gib den Dealer-Button nach jeder Hand weiter. Die App überspringt ausgeschiedene Spieler. Prüfe nach einem Tischwechsel die Positionen.",
          en: "Advance the dealer button after each hand. The app skips eliminated players. Check positions after a table move.",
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
          de: "L kündigt die letzte Hand an. Für Hand für Hand drücke H. Prüfe bei mehreren Tischen unter Turnierleitung → Regeln die Bestätigungen vor der Freigabe und starte die Uhr danach wieder.",
          en: "Press L to announce the last hand or H for hand-for-hand play. With multiple tables, review confirmations under Tournament director → Rules before releasing the hand. Restart the clock afterwards.",
        },
      },
      {
        title: { de: 'Call the Clock', en: 'Call the Clock' },
        body: {
          de: 'Drücke C oder wähle „Uhr ansagen“. Die Entscheidungsfrist beträgt standardmäßig 30 Sekunden. In den Einstellungen kannst du 10 bis 300 Sekunden wählen. In den letzten zehn Sekunden hörst du je nach Einstellung Ansagen oder Signaltöne. Nach dem Wiederverbinden zeigt der TV die verbleibende Zeit.',
          en: 'Press C or select “Call the Clock”. The decision timer defaults to 30 seconds. Choose a duration from 10 to 300 seconds in settings. During the final ten seconds you hear a countdown or beeps depending on your settings. A reconnected display shows the time left.',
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
          de: "Mit Strg+Z oder ⌘Z nimmst du während des Spiels etwa ein Ausscheiden oder einen Rebuy zurück. Das letzte Ausscheiden kannst du vor der Bestätigung am Hauptgerät zurücknehmen. Halte zusätzlich die Umschalttaste zum Wiederholen. Zahlungen und bestätigte Aufnahmen leeren die Liste. Nimmst du eine Nachmeldung zurück und setzt die Person später auf die Warteliste, entfällt die widersprüchliche Wiederholung. Nutze bei falschen Buchungen die Stornofunktion.",
          en: "During play, press Ctrl+Z or ⌘Z to undo an elimination or rebuy. Undo the final elimination before confirming it on the host. Hold Shift as well to redo. Payments and confirmed admissions clear the list. If you undo a late entry and later put that player on the waiting list, you cannot redo the conflicting entry. Use a reversal for incorrect bookings.",
        },
      },
      {
        title: { de: 'ICM-Rechner', en: 'ICM Calculator' },
        body: {
          de: 'Der Independent Chip Model Rechner berechnet die Equity jedes Spielers basierend auf Chipstacks und Auszahlungsstruktur. Exakte Berechnung bis 10 Spieler, Monte-Carlo-Simulation bei mehr. Öffne den Rechner in den Spieleinstellungen.',
          en: 'The Independent Chip Model calculator computes each player\'s equity based on chip stacks and payout structure. Exact calculation up to 10 players, Monte Carlo simulation for more. Access from game mode sidebar.',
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
        title: { de: 'Side-Pot-Rechner', en: 'Side Pot Calculator' },
        body: {
          de: "Gib im Side-Pot-Rechner die Einsätze und den Status aller Beteiligten ein. Die App fasst Beträge mit denselben Gewinnberechtigten zusammen und gibt den nicht mitgegangenen Einsatz automatisch zurück.",
          en: "Enter each contribution and player status in the side pot calculator. The app groups layers with the same eligible players and automatically returns uncalled chips.",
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
          de: "Lege im Setup eine Levelgrenze oder ein Zeitlimit für Rebuys fest. Du kannst zusätzlich die Anzahl pro Person begrenzen. Die App berechnet das Preisgeld nach jedem Nachkauf neu.",
          en: "In setup, select a level or time limit for rebuys. You can also limit rebuys per player. Each rebuy updates the prize pool.",
        },
      },
      {
        title: { de: 'Add-On', en: 'Add-On' },
        body: {
          de: "Enden die Rebuys nach einem festgelegten Level, kannst du in der anschließenden Pause Add-ons erfassen. Folgt direkt ein Spiellevel, hält die Uhr zu Beginn dieses Levels an. Das gilt auch beim Fortsetzen mit nachgeholter Zeit.",
          en: "When rebuys close after a set level, record add-ons during the following break. If play continues immediately, the timer pauses at the start of that level, including when you resume and count time away.",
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
        title: { de: 'Progressive KO', en: 'Progressive KO' },
        body: {
          de: 'Jeder Einstieg startet mit dem eingestellten Kopfgeld, auch beim Re-Entry. Wähle bei jedem Ausscheiden den Gewinner des K. o. Die Hälfte des aktuellen Kopfgelds wird ihm gutgeschrieben, der Rest erhöht sein eigenes Kopfgeld. Von 5,01 erhält er sofort 2,51 und sein Kopfgeld steigt um 2,50. Der Sieger behält sein Kopfgeld zusätzlich zum Preisgeld. Bei einem Deal gilt das für alle verbliebenen Spieler. Eine Korrektur berechnet auch spätere K. o. neu.',
          en: 'Every entry, including a re-entry, starts with the selected bounty. Record who made each knockout. Half the current bounty is secured immediately, with any odd cent, and the rest increases the winner’s bounty. For 5.01, the player earns 2.51 and adds 2.50 to their own bounty. The champion keeps their own bounty on top of the prize. In a deal, every remaining player does so. Corrections also recalculate later knockouts.',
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
          de: "Die Fernbedienung zeigt Preisgeld, durchschnittlichen Stack in Big Blinds, Spielzeit, nächstes Level, Pausen und ITM-Status. „Sound“ schaltet Töne und Ansagen gemeinsam stumm. Erneutes Tippen stellt die vorige Auswahl wieder her. Ohne vorherige Auswahl aktiviert es nur Töne.",
          en: "The remote shows the prize pool, average stack in big blinds, elapsed time, next level, breaks and ITM status. Sound mutes effects and announcements together. Tap again to restore the previous selection. With no previous selection it enables effects only.",
        },
      },
      {
        title: { de: 'Geräte und Rollen', en: 'Devices and roles' },
        body: {
          de: 'Bei der Einzelkopplung braucht jedes Gerät eine eigene Einladung. Mit der Rolle „Steuerung“ bedienst du die Uhr und verwaltest die Spieler. Nur Geräte mit der Rolle „Kasse“ sehen und ändern offene Beträge pro Einstieg. Zuschauer und TV sehen keine Zahlungsliste. Du kannst jedes Gerät einzeln trennen.',
          en: 'Individual pairing requires one invitation per device. The Controls role can run the timer and manage players. Only paired devices with the Cashier role can see and update amounts due per entry. Viewers and TVs get no payment list. You can disconnect individual devices.',
        },
      },
      {
        title: { de: 'Gemeinsamer Zuschauerlink', en: 'Shared spectator link' },
        body: {
          de: 'Starte im Spiel die Online-Kopplung und wähle „Zuschauerlink freigeben“. Teile den Link oder QR-Code mit höchstens acht Zuschauern gleichzeitig. Jeder mit dem Link kann ohne Einzelbestätigung beitreten und sieht Uhr, Blinds, Ante, Pausen und Spielerzahlen. Namen, Beträge und Steuerung bleiben privat. Die Freigabe endet beim Abschalten, beim Turnierende oder beim Verlassen des Hauptgeräts. Für erneuten Zugriff ist ein neuer Link nötig.',
          en: 'Start online pairing during the game and choose Enable spectator link. Share the link or QR code with up to eight simultaneous spectators. Anyone with the link can join without individual approval to see the timer, blinds, ante, breaks and player counts. Names, amounts and controls stay private. Access ends when disabled, when the tournament ends or when the host leaves. A new link is required to rejoin.',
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
        title: { de: 'Layout-Varianten', en: 'Layout Variants' },
        body: {
          de: '4 Layouts wählbar: Standard (55/45 Split), Kompakt (40/60, mehr Info), Timer-Only (nur Timer, keine Sekundärscreens), Ultra Large (70/30, übergroßer Timer). Einstellbar über das Zahnrad-Menü.',
          en: '4 layouts available: Standard (55/45 split), Compact (40/60, more info), Timer-Only (timer only, no secondary screens), Ultra Large (70/30, oversized timer). Configurable via settings.',
        },
      },
      {
        title: { de: 'Rotierende Screens', en: 'Rotating Screens' },
        body: {
          de: "Je nach Layout und Daten wechseln bis zu zehn Ansichten für Spieler, Statistik, Auszahlung, Blinds, Chips, Sitzplan, Liga, optionale Saisonhighlights, Sponsoren und Side-Pots. Lege das Intervall in den TV-Einstellungen fest. Im reinen Timer-Layout entfallen die Zusatzansichten.",
          en: "Depending on layout and available data, up to ten screens rotate through players, stats, payouts, blinds, chips, seating, league, optional season highlights, sponsors and side pots. Set the interval in TV settings. Timer-only mode hides the extra screens.",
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
          de: 'Aktiviere Ansagen über das Mikrofon. Unter Datensicherung kannst du die aktuelle Sprache für den Offline-Betrieb herunterladen. Wiederhole den Download, um fehlende Dateien zu ergänzen. Bei fehlenden Aufnahmen kann eine passende installierte Stimme einspringen. Ist keine verfügbar, läuft das Spiel ohne diese Ansage weiter.',
          en: 'Enable voice with the microphone button. Open Data backup to download the current language for offline use. Repeat the download to repair missing files. If a recording is missing, a matching voice installed on the device can take over. If none is available, play continues without that announcement.',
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
        title: { de: 'Geldbeträge je Währung prüfen', en: 'Check amounts by currency' },
        body: {
          de: 'Bei mehreren Währungen wählst du für Tabelle, Finanzen und Diagramme die Währung der Auswertung. Nur Geldbeträge wechseln. Rang, Siege und Teilnahmen beziehen sich weiterhin auf alle ausgewählten Spieltage. Alte Spieltage ohne Währungsangabe zählen als Euro. Unter Spieltage steht jede Runde in ihrer eigenen Währung. Wenn du nur Datum, Bezeichnung, Ort oder Notizen änderst, bleiben die erfassten Ergebnisse erhalten.',
          en: 'For a league with multiple currencies, select a currency in Standings, Finances or Charts. The choice affects monetary values only. Rank, wins and appearances still cover all selected games. Older games without a currency use euros. Game Days shows each game in its own currency. Changing just the date, label, venue or notes preserves the recorded results.',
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
      de: 'Bei Hand für Hand bleibt die pausierte Uhr gesperrt, bis alle belegten Tische bestätigt sind. Unter Turnierleitung → Regeln kannst du eine Ausnahme für die aktuelle Hand begründen. Die Uhr startest du danach selbst. Prüfe nach einem Platzwechsel erneut Button und Blinds.',
      en: 'In hand-for-hand play, the paused clock stays locked until all occupied tables confirm. Under Tournament director → Rules, record a reason for a one-hand exception. Start the clock separately. Recheck the button and blinds after a move.',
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
      de: "Öffne im Spielerbereich 💶. Tippe auf den offenen Betrag, um ihn bar zu buchen. Rebuy und Add-on erhöhen den Betrag. Jeder Wiedereinstieg zählt separat. Ein zweiter Tipp hebt die Zahlung erst nach ausdrücklicher Bestätigung auf. Auf einem gekoppelten Gerät kannst du mit der Rolle „Kasse“ offene Beträge bar buchen. Korrekturen nimmst du am Hauptgerät vor.",
      en: "Open 💶 in the player panel. Tap an outstanding amount to record cash. Rebuys and add-ons increase the amount due. Each re-entry counts separately. A second tap asks for confirmation before reversing payments. The Cashier role on a paired device can record outstanding amounts as cash. Make corrections on the host.",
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
      de: 'Wähle am Hauptgerät „Ton testen“ unter Audio & Ansagen und prüfe Lautstärke, Stummschalter und Mikrofon-Schaltfläche. Tippe auf die Seite, falls der Browser die Wiedergabe blockiert. Fehlen einzelne Ansagen, lade unter Datensicherung das Sprachpaket für die aktive Sprache erneut. Uhr und Levelwechsel funktionieren auch ohne Ton.',
      en: 'On the host, choose “Test sound” under Audio & announcements and check the volume, mute switch and microphone button. Tap the page if your browser blocks playback. For missing announcements, download the active language pack again under Data backup. The clock and level changes work without sound.',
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
      de: 'Nutze den "7MPX-Link"-Button (Vorlagen-Dialog, Ergebnis-Screen, Liga-Tabelle). Die App prüft geteilte Vorlagen vor der Vorschau. Ungültige Blinds oder Chipwerte werden abgelehnt. „Als Kopie speichern“ behält deinen Entwurf. Die Vorschau schließt sich, sobald die Kopie gespeichert ist. Bei einem Fehler kannst du es erneut versuchen.',
      en: 'Use the "7MPX link" button (templates dialog, results screen, league table). The app checks shared templates before preview and rejects invalid blinds or chip values. “Save a copy” keeps your draft. The preview closes once the copy is saved. If saving fails, you can retry.',
    },
  },
  {
    question: { de: 'Wie starte ich ein Turnier?', en: 'How do I start a tournament?' },
    answer: {
      de: 'Beim ersten Besuch bringt dich „Mit 8 Platzhaltern starten“ direkt zur Uhr. Für eine anonyme Runde mit anderer Spielerzahl wähle im Setup „Direkt starten“, stelle die Spielerzahl ein und tippe auf „Los!“. Die Runde läuft mit Platzhaltern ohne Liga. Für eigene Namen wähle links die Vorlage und bearbeite die Spielerliste. Für einen Spieltag kannst du auch direkt aus deiner Liga starten.',
      en: 'On your first visit, choose “Start with 8 placeholder players” to go straight to the clock. For a different player count, choose “Quick Start” in setup, select the player count and tap “Go!”. This starts a separate game with placeholder names outside any league. To use your roster, choose the preset on the left and edit the player list. You can also start a league game from the league.',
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
      de: 'Aktiviere Rebuys im Setup und konfiguriere Limit und Phase. Im Spielmodus können Spieler über den Rebuy-Button nachkaufen. Das Preisgeld aktualisiert sich automatisch. Re-Entry ermöglicht Wiedereinstieg nach Elimination.',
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
      de: 'Im Ergebnis kannst du den Rückblick teilen, den Text kopieren oder CSV, PDF und QR-Code nutzen. Öffentliche Dateien lassen Buchungen und private Notizen weg. Auch Spieltags- und Seriennotizen bleiben beim Teilen auf deinem Gerät. Verwende für den eigenen Gerätewechsel eine vollständige Datensicherung und behandle sie vertraulich.',
      en: 'Share the recap, copy the text or use CSV, PDF or a QR code from the results. Public files omit payment records and private notes. Game day and series notes stay on your device when you share files. To move your own data to another device, use a full backup and keep it private.',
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
    question: { de: 'Warum fehlt im Saisonvergleich eine Punktedifferenz?', en: 'Why is the points difference missing when I compare seasons?' },
    answer: {
      de: 'Die App vergleicht nur abgeschlossene Spieltage, die einer ausgewählten Saison zugeordnet sind. Ohne Teilnahme steht dort „Nicht teilgenommen“. Rang und Differenz entfallen. Spieltage ohne Saisonkennung findest du weiterhin unter Alle Saisons. Ein Sieg bei zwei Teilnahmen und zwei Siege bei vier Teilnahmen ergeben jeweils 50 % Siegquote.',
      en: 'Only completed games assigned to a selected season count. If you did not play, the column says “Did not play” and there is no rank or difference. Games without a season still appear under All Seasons. One win in two games and two wins in four games both give a 50% win rate.',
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
      de: "Bei unterstützten Geräten fordert die App während der laufenden Uhr eine Bildschirmsperre gegen das Einschlafen an. Prüfe vor dem Spiel den Energiesparmodus und die automatische Sperre.",
      en: "On supported devices the app requests a screen wake lock while the timer runs. Check power-saving and auto-lock settings before play.",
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
      de: "Mit Strg+Z oder ⌘Z nimmst du während des Spiels etwa ein Ausscheiden oder einen Rebuy zurück. Das letzte Ausscheiden kannst du vor der Bestätigung am Hauptgerät zurücknehmen. Halte zusätzlich die Umschalttaste zum Wiederholen. Zahlungen und bestätigte Aufnahmen leeren die Liste. Nimmst du eine Nachmeldung zurück und setzt die Person später auf die Warteliste, entfällt die widersprüchliche Wiederholung. Nutze bei falschen Buchungen die Stornofunktion.",
      en: "During play, press Ctrl+Z or ⌘Z to undo an elimination or rebuy. Undo the final elimination before confirming it on the host. Hold Shift as well to redo. Payments and confirmed admissions clear the list. If you undo a late entry and later put that player on the waiting list, you cannot redo the conflicting entry. Use a reversal for incorrect bookings.",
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
      de: "Die Standardversion enthält alle Funktionen. Für Timer, Liga und lokale Anzeige benötigst du kein Konto. Die Kopplung weiterer Geräte benötigt Internet.",
      en: "The standard version includes all features. You can run the timer, a league and the local display without an account. Pairing additional devices requires internet access.",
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
