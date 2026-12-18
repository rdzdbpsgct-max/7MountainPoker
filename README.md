<div align="center">

<img src="https://img.shields.io/badge/%F0%9F%83%8F%207Mountain%20Poker-1a1a2e?style=for-the-badge&labelColor=065f46&color=1a1a2e" alt="7Mountain Poker" height="40" />

# 7Mountain Poker

**Der Poker-Turnier-Timer für deinen Spieleabend**

[![Version](https://img.shields.io/badge/Version-7.22.0-blue?style=flat-square)](#)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-34d399?style=flat-square&logo=github)](https://rdzdbpsgct-max.github.io/7MountainPoker/)
[![Vercel](https://img.shields.io/badge/Live%20Demo-Vercel-000000?style=flat-square&logo=vercel)](https://7mountainpoker.vercel.app/)
[![Tests](https://img.shields.io/badge/Tests-1738%20passed-brightgreen?style=flat-square)](#)
[![Build](https://img.shields.io/badge/Build-passing-brightgreen?style=flat-square)](#)
[![PWA](https://img.shields.io/badge/PWA-installierbar-7c3aed?style=flat-square)](#)

**[Handbuch auf Deutsch](docs/handbuch.de.md) · [English user guide](docs/manual.en.md)**

</div>

---

## Deutsch

Eine vollständig clientseitige Web-App zur Verwaltung von Poker-Heimturnieren. Kein Server, kein Account, kein Schnickschnack — einfach öffnen und losspielen. Installierbar als PWA auf Mobile und Desktop.

- **DE / EN** — Deutsch/Englisch umschaltbar im Setup
- **Timer & Blindstruktur** mit Generator (3 Geschwindigkeiten) oder eigener Konfiguration
- **Spielerverwaltung** mit Drag & Drop Sitzordnung, Eliminierungen, Rebuys, Add-Ons und Bounties
- **Chip-Management** mit Color-Up Plan und Chip-Blind-Kompatibilitätsprüfung
- **Turnier-Vorlagen** speichern/laden (Browser + Datei-Export/Import)
- **Live-Statistiken** mit Bubble-Anzeige und In-The-Money-Erkennung
- **Dark/Light Mode** — 3-Wege-Umschalter (System/Hell/Dunkel)
- **Mobilfreundlich** und offline nutzbar (PWA, kein Backend nötig)

### Verwendung

1. **Blindstruktur generieren** (schnell/normal/langsam) oder eigene erstellen
2. **Spieler hinzufügen** (2–48, optional bis 96), Buy-In und Startchips festlegen
3. **Optional**: Chips, Rebuys, Add-Ons, Bounties, Auszahlung konfigurieren
4. **Turnier starten** und mit „Los“ die Uhr starten. Die Einstellungen bestimmen den automatischen Levelwechsel.
5. **Spieler eliminieren** — Platzierung, Killer und Bounties werden erfasst
6. **Ergebnis** — Auszahlungen, Bounties und Platzierungen als Screenshot teilen

### Tastenkürzel

[Alle 14 Tastenkürzel](docs/handbuch.de.md#keys) · Unter Windows ersetzt Strg die Befehlstaste.

| Taste | Aktion |
|-------|--------|
| `Space` | Start / Pause |
| `N` | Nächstes Level |
| `V` | Vorheriges Level |
| `R` | Level zurücksetzen |
| `F` | Clean View ein/aus |
| `Cmd+Z` | Rückgängig (Undo) |
| `Cmd+Shift+Z` | Wiederherstellen (Redo) |

### Features

| Feature | Beschreibung |
|---------|-------------|
| Lokale Turnierleitung | Kein Login oder Backend. Zweites Fenster für TV am selben Gerät. Online-Kopplung erst auf Wunsch. Browser mit Web Locks schützen das Hauptfenster vor konkurrierenden Änderungen. |
| Schnellstart und Kontrolle | Starte beim ersten Besuch mit acht Platzhaltern oder wähle unter Basis einen Favoriten oder Ligaspieltag. Prüfe Auszahlung, Sonderregeln, Plätze und Startkasse. Ein Tipp auf eine Warnung führt zum Namen oder zur Auszahlung. |
| Mobil und Laptop | Kompaktmenü, Uhr neben den Blinds im Querformat, Sprungnavigation zu Spielern und Turnierinfos, Zeitregler per Touch und Tastatur. |
| Korrekturen | Mystery-Lose einzeln zurückgeben, Nachmeldungen und Re-Entry mit Sitzprüfung, Ergebnis nach einem Schreibfehler erneut speichern. |
| Sprache | DE/EN-Umschalter im Setup, alle Texte zweisprachig |
| Timer | Drift-freier Countdown mit Fortschrittsbalken und Countdown-Warnung (letzte 10 Sek.) |
| Blindstruktur | Generator mit 3 Geschwindigkeiten + vollständig anpassbare Levels und Pausen |
| Ante | Standard (~12,5 % BB) oder Big Blind Ante (BBA) — umschaltbar im Setup |
| Chip-Management | Chip-Farben/-Werte verwalten, editierbarer Color-Up Plan, Chip-Blind-Kompatibilitätsprüfung |
| Spielerverwaltung | Drag & Drop Sitzordnung, Shuffle, Dealer-Button, Eliminierung mit Killer-Auswahl |
| Rebuys & Add-Ons | Konfigurierbares Limit (nach Levels oder Zeit), Add-On einmalig pro Spieler |
| Bounty | Optionales Kopfgeld pro Knockout mit Gesamtauswertung |
| Auszahlung | Prozentual oder fest, automatischer Vorschlag je nach Spielerzahl |
| Vorlagen | Turnierkonfigurationen speichern/laden (Browser + JSON-Datei-Export/Import) |
| Turnier-Protokoll | 📋 Chronologisches Event-Log mit Filter (Alle/Eliminations/Rebuys/Levels), Text-Export, „Verlauf"-Tab auf Ergebnis-Screen |
| Pausen-Steuerung | Pause überspringen, +2 Min / +5 Min verlängern — mit Sprachansagen und Event-Logging |
| Turnier-Statistiken | Live: Spieleranzahl, Preisgeld, Ø Stack in BB, Spielzeit, geschätzte Restzeit |
| Bubble / ITM | Rot pulsierender BUBBLE!-Banner, grüner In-The-Money-Flash mit Sound |
| Hand-for-Hand | Manueller Bubble-Modus (Taste: H) — Timer pausiert nach jeder Hand, „Nächste Hand"-Button |
| Stack Tracking | Optionales Chip-Tracking pro Spieler, Chip-Leader-Badge, Auto-Anpassung bei Rebuy/Add-On |
| Clean View | Reduzierte Ansicht im Spielmodus — nur Timer, Blinds und Bubble (Taste: F) |
| Screenshot/Teilen | Turnier-Ergebnisse als PNG — Web Share API auf Mobile, Download auf Desktop |
| QR-Codes | App-URL + Turnierergebnis als QR-Code — scannen und Ergebnis in der App sehen |
| 7MPX-Links | Vorlagen, Ergebnisse & Liga-Tabellen als kompakten „7MPX"-Link teilen (`#7mpx=`, komprimiert, QR-tauglich) — öffnet direkt in der App auf jedem Gerät |
| Sound | Countdown-Beeps, Level-Ende, Bubble-Spannung, ITM-Fanfare, Sieges-Melodie (Web Audio API) |
| Sprachansagen | Professionelle ElevenLabs-MP3-Stimmen (Deutsch + Englisch) für Level-Wechsel, Pausen (1–30 Min), 5-Min-Warnung, Letzte Hand, Bubble, dynamische Spieleranzahl (basierend auf Auszahlungsplätzen), Heads-Up, ITM, Eliminierungen, Rebuys, Sieger, Turnierstart, Color-Up, Tischwechsel, Timer-Status. Dreistufiger Fallback: Web Audio API → HTMLAudioElement → Web Speech API. 590 Audio-Dateien (295 pro Sprache). Lade die aktive Sprache vor dem Spiel unter Datensicherung herunter. |
| [Saisonvergleich](docs/handbuch.de.md#career) | Öffne in der Ligatabelle einen Namen und vergleiche zwei Saisons. Neben Rang, Punkten, Teilnahmen, Siegen und Siegquote stehen die Spieltage für den besten Platz, die längste Siegesserie und die meisten K. o. |
| [Spielerprofile und Rekorde](docs/handbuch.de.md#career) | Karriereverlauf und direkte Duelle mit oder ohne Liga. Vergleiche Siege, Serien, K. o., Feldgrößen und Teilnahmen nach Saison oder über die gesamte Liga. |
| Rückblick | Vorschau mit Podium und K. o. im Ergebnis und in der Historie. Text kopieren oder über das System z. B. per WhatsApp teilen. Zahlungen und Notizen bleiben privat. |
| TV-Modus | Vier Layouts mit Uhr, großen Blinds und bis zu zehn Zusatzansichten. Spieler und Tische seitenweise anzeigen, Saisonhighlights gezielt einschalten und das Fenster auch offline erneut öffnen. |
| Cross-Device Display | Turnieranzeige auf separatem Gerät (TV, Tablet, Laptop) via PeerJS — TV-Code scannen und am Hauptgerät bestätigen |
| Share Hub | Zentrales „Teilen/Anzeigen"-Modal — Display-Link, Remote-Link, QR-Codes, Vollbild, plattformspezifische Wireless-Anleitungen (AirPlay, Chromecast, HDMI) |
| PWA | Installierbar auf Mobile/Desktop, nach Erstinstallation offline nutzbar. Vorab-Cache rund 3 MiB ohne Sprachpakete |
| Barrierefreiheit | Automatische WCAG-2.1-AA-Prüfung (axe) für Setup, Spiel, Einstellungen, Liga und Handy-Layout; alle Eingabefelder beschriftet |
| Wake Lock | Fordert bei laufender Uhr auf unterstützten Geräten einen aktiven Bildschirm an |
| Persistenz | Cache-First IndexedDB-Speicher (12 IndexedDB-Stores) mit automatischem localStorage-Fallback |
| Liga-Extras & TV-Branding | Streichergebnisse (beste N zählen), Qualifikationsplätze „Q“, Abzeichen & Angstgegner, Club-Logo/Slogan/Sponsorenfolie im TV, Einbrennschutz, Spielerliste einfügen, Startstack-Aufteilung, Neuverlosung am Finaltisch |
| Große Turniere | 48 Startplätze, optional 96. Ab 21 Personen automatisch Achtertische oder eigener Sitzplan. Suche, Tischfilter und Tastaturnavigation. |
| Saisonfinale und Meisterhistorie | Öffne in der Liga unter Tabelle das Saisonfinale. Wähle eine Saison und mindestens zwei Qualifikationsplätze in den Ligaeinstellungen. Der Bonus gilt je Platz vor dem letzten Finalisten. Der Beitrag pro Teilnahme errechnet einen optionalen Zuschuss, auch über alle Saisons. Prüfe bereits verwendete Beiträge vor der Übernahme. Das Finale startet als separater Entwurf ohne Ligapunkte. |
| Favoriten und mobile Turnierleitung | Markiere Vorlagen mit einem Stern. Unter „Basis“ findest du sie zusammen mit dem nächsten Ligaspieltag. Starte aus der Vorschau oder lade den Entwurf zum Bearbeiten. Bei der Ligaauswahl kannst du Blinds, Einsätze und Auszahlung als Vorgaben speichern. Ohne Vorgaben gelten die Standardwerte. Unter Spieler wählst du Stammgäste aus. Im Spiel steuert die mobile Leiste die Uhr. Offene Beträge führen direkt zu den Zahlungen. |
| Turnierleitung | Suche und Uhr in der Kasse. Teilzahlungen, Stornobelege mit Originalverweis und gesicherte Auszahlungen. Warteliste, Sitzkarten, Tischvorschau, Handfreigaben und private Entscheidungen. |
| [Gewinnverlauf](docs/handbuch.de.md#career) | Statistik nach Währung filtern, Bilanz und ROI mit allen Einstiegen prüfen und mehrere Spieler je Turnier vergleichen. |
| [Gerätewechsel](docs/handbuch.de.md#device-transfer) | Während des Spiels mit aktuellem Timer exportieren. Getrennte Anzeigen für bestätigte Sicherung, Probe und Import. Automatische Dateiprobe, optionaler Codevergleich und Gegenüberstellung von Gerät und Datei vor dem Ersetzen. |
| [Offline-Prüfung](docs/handbuch.de.md#offline-check) | App-Dateien und lokalen Speicher prüfen. Für vollständige Bereitschaft auch das aktive Sprachpaket und den lokalen TV-Kanal testen. |
| Abrechnung & Kasse | Zahlungen, Kosten und Bountys je Einstieg. Kasse und Ligaspieltag verwenden dasselbe Ergebnis. |
| Eingaben unterwegs | Beim Drehen bleibt die Eingabe aktiv. Im Querformat scrollst du durch den Dialog bis zur letzten Aktion. Breite Tabellen verschiebst du per Wischgeste oder Pfeiltasten. Die Serienwertung sortierst du über die Spaltenüberschriften. |
| Bedienung & Barrierefreiheit | Assistent mit „Jetzt starten“, Ton-Test + Hinweis bei blockiertem Ton, ±1 Minute ohne Pause, ⋯-Menü, 44-px-Tippflächen, abschaltbare Tastenkürzel, TV-Wechsel anhalten (P), WCAG-AA-Kontraste |
| Datensicherung | Geprüfter JSON-Import bis 32 MiB in einer IndexedDB-Transaktion, Vorab-Export, getrennte Ersatzdaten und optionaler Offline-Sprachdownload. Eigene Audiodateien bleiben lokal. |
| Turnier-Checkpoint | Automatische Sicherung auch bei pausierter Zeitkorrektur. Vor dem Schließen des Turnierfensters stößt die App eine letzte Speicherung an. |
| Barrierefreiheit | ARIA-Labels, Dialog-Rollen, Auto-Fokus, Escape-zum-Schließen |
| Kompatibilität | Safe Area Insets, dynamische Viewport-Höhe, optimierte Touch-Targets, numerische Tastatur, Tablet-Layout |
| Usability | Aufklappbare Sektionen mit Summary-Badges, ausklappbare Blindstruktur, kompakte Kopfzeile auf dem Handy |
| Dark/Light Mode | 3-Wege-Umschalter (System/Hell/Dunkel), folgt Systemeinstellung, merkt sich Auswahl |
| Turnier-Presets | 3 vordefinierte Profile (Schnelles Cashgame, Standard, Deep Stack) für sofortigen Start |
| Side-Pot-Rechner | Berechnung von Haupt- und Nebenpötten bei All-In-Situationen |
| Auszahlungs-Simulator | Live-Vorschau der Auszahlungen per Slider — „Was bekommt Platz X bei Y verbleibenden Spielern?" |
| Akzentfarbe | 6 wählbare Farbthemen (Emerald, Blue, Purple, Red, Amber, Cyan) |
| Hintergrundbilder | 9 CSS-Gradient-Backgrounds (Filz-Grün, Filz-Blau, Filz-Rot, Casino, Holz, Abstrakt, Midnight, Sunset) |
| Blinds nach Endzeit | Blindstruktur automatisch generieren basierend auf gewünschter Turnierdauer |
| Re-Entry | Spieler können sich nach Elimination neu einkaufen (neuer Stack, separate Statistik) |
| Seat-Locking | Bestimmte Sitzplätze an Tischen sperren (Multi-Table) |
| Liga-Erstellung | Neues Liga-Erstellungs-Modal: Name, flexibles Punktesystem (Plätze 1–N, Punkte frei konfigurierbar), Vorlagen (Standard, Einfach, Top 10), Ranking-Algorithmus direkt bei Erstellung wählbar |
| Ligawährungen | Die Geldspalten und der Finanzbericht folgen der gewählten Währung. Die sportliche Wertung bleibt unverändert. |
| Liga-Modus | Homegame-Liga mit Spieltagen, Punktesystem, Tiebreaker, Saisons, Finanzen, Gastspieler, Spieler-Detailansicht, QR-Teilen, TV-Display, Druckansicht |
| Liga-Tabelle live | 🏆-Button im Spielmodus + TV-Liga-Screen: Jedes Ausscheiden wird sofort in die Gesamttabelle der aktiven Saison eingerechnet (Endplatz bzw. gesicherter Mindestplatz), mit Auf-/Abstiegspfeilen |
| Hilfe-Center | [Handbuch](docs/handbuch.de.md) mit 17 Kapiteln, 55 FAQ und 14 Tastenkürzeln. Die App bietet eine Suche über das Fragezeichen oder das Menü. |
| Sprache und Ausgabe | Standardfarben, Beträge, Kalenderdaten und PDF folgen der App-Sprache. Die gewählte Währung bleibt erhalten. Ergebnis-CSV mit Dezimalpunkt. |
| Fernsteuerung | Einmalige Einladung für Steuerung, Kasse oder Zuschauer. Kurzcode am Hauptgerät bestätigen und Geräte einzeln trennen. |
| Turnier-Serien | Serien-Management mit 3 Ranking-Modi (Punkte, Best-N, Durchschnitt), Standings, JSON Import/Export |
| Erweitertes Liga-System | 3 Ranking-Algorithmen (Punkte, ELO, Gewichtete Punkte), Head-to-Head-Matrix, Minimum-Teilnahme |
| Eigene Ansagen | Eigene Audio-Dateien (MP3/WAV/OGG, max 5 MB) hochladen und beliebigen der 36 Sprachansagen zuordnen — ersetzt die Standard-Stimme für einzelne Events |
| Druck und PDF | Blindplan, Turnierergebnis oder Ligatabelle drucken. Nummerierte Ergebnis- und Liga-PDFs lokal speichern. Ligawertung, Sortierung und Währung bleiben erhalten. Ergebnisse unterscheiden Personen und Einstiege. |
| Turnierdauer-Prognose | Geschätzte Turnierdauer basierend auf Spieleranzahl und Blindstruktur |
| Undo/Redo | Alle Turnieraktionen rückgängig machen (Cmd+Z / Cmd+Shift+Z) — Elimination, Rebuy, Add-On, Reinstate, Dealer, Late Reg, Re-Entry, Stack-Änderungen |
| ICM-Rechner | Independent Chip Model Equity-Berechnung — exakt (≤10 Spieler) oder Monte Carlo (>10 Spieler). Modal im Spielmodus |
| Deal-Making | Zwei bis sechs Aktive teilen das restliche Preisgeld über ICM, Chip Chop oder Even Split. Vergebene Preise bleiben reserviert. Manuelle Beträge werden centgenau geprüft. |
| Liga-Charts | SVG-Diagramme im Liga-Modus — kumulative Punkte, Platzierungsverlauf und Finanzbilanz über alle Spieltage |
| Cloud Export | Einheitlicher Export (JSON/CSV/Text) über Web Share API, File System Access API oder Download |
| Multi-Controller | Mehrere Smartphones gleichzeitig als Fernsteuerung verbinden |
| Premium UI | Glassmorphism, Gradient-Buttons, Timer-Glow, benutzerdefinierte Animationen, taktile Interaktionen |
| Design-System | Einheitliche Abrundungen, Border-Opacities, Focus-Glow, Custom Number-Stepper, SVG-Chevrons |
| Validierung | Eingabeprüfung vor Turnierstart mit klaren Fehlermeldungen |
| Offline-Banner | Amber-Warnhinweis im Header bei fehlender Internetverbindung |
| Turnier-Klon | Turnier-Konfiguration aus der Historie wiederholen — gleiche Blinds, Buy-In, Spieler |
| Liga-Spielerübernahme | Beim Start aus dem Liga-Modus werden Spieler der letzten 5 Spieltage automatisch übernommen |
| Setup-Wizard | Direkt zur pausierten Uhr oder in fünf Schritten Spielerzahl, Buy-in, Chips, Währung und Blindgeschwindigkeit festlegen. |
| Call the Clock | C startet eine Entscheidungsfrist von 30 Sekunden, einstellbar von 10 bis 300 Sekunden. Die TV-Anzeige übernimmt beim Wiederverbinden die Restzeit. |

### Mitwirken

Beiträge sind willkommen!

1. Fork erstellen
2. Feature-Branch anlegen (`git checkout -b feature/mein-feature`)
3. Änderungen committen (`git commit -m 'Feature hinzugefügt'`)
4. Branch pushen (`git push origin feature/mein-feature`)
5. Pull Request öffnen

Bitte stelle sicher, dass `npm run lint` und `npm run test` fehlerfrei durchlaufen.

---

## English

A fully client-side web app for managing home poker tournaments. No server, no account, no fuss — just open and play. Installable as a PWA on mobile and desktop.

- **DE / EN** — Switch between German and English in setup
- **Timer & blind structure** with generator (3 speeds) or custom configuration
- **Player management** with drag & drop seating, eliminations, rebuys, add-ons and bounties
- **Chip management** with color-up schedule and blind-chip compatibility check
- **Tournament templates** save/load (browser + file export/import)
- **Live statistics** with bubble indicator and in-the-money detection
- **Dark/Light mode** — 3-way toggle (System/Light/Dark)
- **Mobile-friendly** and works offline (PWA, no backend needed)

### Usage

1. **Generate blind structure** (fast/normal/slow) or create your own
2. **Add players** (2–48, optionally up to 96), set buy-in and starting chips
3. **Optional**: Configure chips, rebuys, add-ons, bounties, payout
4. **Start the tournament** and press the play button to run the clock. Settings control automatic level changes.
5. **Eliminate players** — placement, killer and bounties are tracked
6. **Results** — share payouts, bounties and placements as screenshot

### Keyboard shortcuts

[All 14 shortcuts](docs/manual.en.md#keys) · Use Ctrl in place of Cmd on Windows.

| Key | Action |
|-----|--------|
| `Space` | Start / Pause |
| `N` | Next level |
| `V` | Previous level |
| `R` | Reset level |
| `F` | Clean view toggle |
| `Cmd+Z` | Undo |
| `Cmd+Shift+Z` | Redo |

### Features

| Feature | Description |
|---------|-------------|
| Local tournament management | No login or backend. Use a second window on the same device for TV. Online pairing is opt-in. Web Locks protect the main window where supported. |
| Quick start and review | Start with eight placeholders on your first visit, or pick a favorite or league game under Basics. Review payouts, active rules, seats and opening cash. Select a warning to correct a name or payout. |
| Mobile and laptop | Compact menu, clock next to blinds in landscape, shortcuts to players and event details, touch and keyboard time adjustments. |
| Corrections | Return individual mystery prizes, require seats for late entries and re-entries and retry saving after a failed result transaction. |
| Language | DE/EN toggle in setup, all texts bilingual |
| Timer | Drift-free countdown with progress bar and countdown warning (last 10 sec.) |
| Blind structure | Generator with 3 speeds + fully customizable levels and breaks |
| Ante | Standard (~12.5% BB) or Big Blind Ante (BBA) — switchable in setup |
| Chip management | Manage chip colors/values, editable color-up schedule, blind-chip compatibility check |
| Player management | Drag & drop seating, shuffle, dealer button, elimination with killer selection |
| Rebuys & add-ons | Configurable limit (by levels or time), add-on once per player |
| Bounty | Optional bounty per knockout with total overview |
| Payout | Percentage or fixed, automatic suggestion based on player count |
| Templates | Save/load tournament configurations (browser + JSON file export/import) |
| Tournament stats | Live: player count, prize pool, avg stack in BB, elapsed time, estimated remaining |
| Bubble / ITM | Red pulsing BUBBLE! banner, green In The Money flash with sound |
| Hand-for-Hand | Manual bubble mode (key: H) — timer pauses after each hand, "Next Hand" button |
| Stack Tracking | Optional per-player chip tracking, chip leader badge, auto-adjust on rebuy/add-on |
| Clean view | Reduced game mode — only timer, blinds and bubble visible (key: F) |
| season finals and champions | Select a season and at least two qualifying places, then open the final in the league standings. Set a chip bonus per rank and an optional contribution per attendance across one or all seasons. Check prior spending before creating a standalone draft without league points. |
| Mobile input | Keep editing when you rotate the screen. Scroll through a short dialog to reach the last action. Swipe or use the arrow keys to move across wide tables. Use the column headings to sort series standings. |
| Favorites and mobile controls | Star a template to find it alongside the next league game in Basics. Start from the preview or load the draft to make changes. Save blinds, fees and payouts next to the league selector. Without saved rules the app uses defaults. Select regulars in Players. Use the mobile bar for the clock and the outstanding balance to open payments. |
| Screenshot/share | Tournament results as PNG — Web Share API on mobile, download on desktop |
| QR Codes | App URL + tournament result as QR code — scan and view results in the app |
| 7MPX links | Share templates, results & league standings as a compact "7MPX" link (`#7mpx=`, compressed, QR-ready) — opens directly in the app on any device |
| Sound | Countdown beeps, level end, bubble tension, ITM fanfare, victory melody (Web Audio API) |
| Voice announcements | Professional ElevenLabs MP3 voices (German + English) for level changes, breaks (1–30 min), 5-min warning, last hand, bubble, dynamic player count milestones (based on paid places), heads-up, ITM, eliminations, rebuys, winner, tournament start, color-up, table moves, timer status. Triple fallback: Web Audio API → HTMLAudioElement → Web Speech API. 590 audio files (295 per language). Download the active language under Data backup before playing offline. |
| Clock display | Real-time clock in game mode header — never lose track of time at the table |
| Last Hand | Toggle button + keyboard shortcut (L) + amber banner + voice announcement (before break / end of level) |
| Dealer rotation | One-click dealer button advance, skips eliminated players |
| Error boundary | Catches React crashes with user-friendly reload page |
| [Compare seasons](docs/manual.en.md#career) | Open a player in league standings and select two seasons. Compare rank, points, appearances, wins and win rate. See when the player achieved their best finish, longest winning streak and most KOs in a game. |
| [Player profiles and records](docs/manual.en.md#career) | Career history and head-to-head results with or without a league. Compare wins, streaks, KOs, field sizes and appearances across one season or all league games. |
| Game recap | Preview the podium and KO leaders in results and history. Copy the text or share via the system menu, including WhatsApp when available. Payments and notes stay private. |
| TV Display Mode | Four layouts with a clock, large blinds and up to ten extra screens. Browse players and tables by page, enable season highlights and reopen the window offline. |
| Cross-Device Display | Show tournament on a separate device (TV, tablet, laptop) via PeerJS — scan the TV code and approve it on the host |
| Share Hub | Central "Share/Display" modal — display link, remote link, QR codes, fullscreen, platform-specific wireless guides (AirPlay, Chromecast, HDMI) |
| Fullscreen | Large timer mode for TV or projector display |
| PWA | Installable on mobile/desktop, works offline after initial installation. About 3 MiB precached without voice packs |
| Accessibility | Automated WCAG 2.1 AA checks (axe) for setup, game, settings, league and phone layout; all inputs labelled |
| Wake Lock | Requests a wake lock on supported devices while the timer runs |
| Persistence | Cache-first IndexedDB storage (12 IndexedDB stores) with automatic localStorage fallback |
| League extras & TV branding | Drop results (best N count), qualification spots "Q", badges & nemesis, club logo/tagline/sponsor slide on TV, burn-in protection, paste player list, starting-stack split, final-table redraw |
| Large fields | 48 starting seats, optionally 96. Automatic tables of eight for 21 or more players or a custom layout. Search, table filters and keyboard navigation. |
| Tournament director | Search and timer controls in the ledger. Partial payments, traceable reversals and payout protection. Waiting list, seat cards, move previews, hand confirmations and private rulings. |
| [Profit chart](docs/manual.en.md#career) | Filter statistics by currency, review balances and ROI including every entry and compare players by tournament. |
| [Moving devices](docs/manual.en.md#device-transfer) | Export the current timer during play. Separate indicators for confirmed backup, trial and import. Automatic restore trial, optional code comparison and side-by-side review before replacing data. |
| [Offline check](docs/manual.en.md#offline-check) | Verify app files and local storage. Full readiness also checks the active voice pack and local TV channel. |
| Settle-up & cash box | Payments, costs and bounties per entry. The cash box and league use the same result. Transfers account for amounts already paid. |
| Usability & accessibility | Wizard with "Start now", sound test + notice when audio is blocked, ±1 minute without pausing, ⋯ menu, 44 px touch targets, optional keyboard shortcuts, pause TV rotation (P), WCAG AA contrast |
| Data safety | Validated JSON restore up to 32 MiB in one IndexedDB transaction, optional pre-export, separate fallback data and offline voice download. Custom recordings stay local. |
| Tournament checkpoint | Saves time corrections while paused and requests a final save before the tournament window closes. |
| Tournament history | Persistent results across sessions, expandable standings, player statistics, WhatsApp text copy, CSV download |
| Accessibility | ARIA labels, dialog roles, auto-focus, escape-to-close |
| Compatibility | Safe area insets, dynamic viewport height, optimized touch targets, numeric keyboard, tablet layout |
| Usability | Collapsible sections with summary badges, collapsible blind structure, compact mobile header |
| Dark/Light mode | 3-way toggle (System/Light/Dark), follows system preference, remembers selection |
| Tournament Presets | 3 built-in profiles (Quick Cash Game, Standard, Deep Stack) for instant start |
| Side-Pot Calculator | Calculate main and side pots for all-in situations |
| Payout Simulator | Live payout preview via slider — "What does place X get with Y players remaining?" |
| Accent Color | 6 selectable color themes (Emerald, Blue, Purple, Red, Amber, Cyan) |
| Backgrounds | 9 CSS gradient backgrounds (felt-green, felt-blue, felt-red, casino, wood, abstract, midnight, sunset) |
| Blinds by End Time | Auto-generate blind structure based on target tournament duration |
| Re-Entry | Players can re-enter after elimination (fresh stack, separate stats) |
| Seat Locking | Lock specific seats at tables (multi-table) |
| League Creation | New league creation modal: name, flexible point system (places 1–N, fully configurable), presets (Standard, Simple, Top 10), ranking algorithm selectable at creation |
| League currencies | Financial columns and the finance report follow the selected currency. The sporting results stay the same. |
| League Mode | Home game league with game days, point system, tiebreaker, seasons, finances, guest players, player detail modal, QR sharing, TV display, print view |
| Live League Table | 🏆 button in game mode + TV league screen: every elimination is counted immediately in the active season's overall table (final place or guaranteed minimum place), with rank movement arrows |
| Help Center | [User guide](docs/manual.en.md) with 17 chapters, 55 FAQ entries and 14 shortcuts. Open the question mark or the menu to search in the app. |
| Language and exports | Stock colours, amounts, dates and PDF output follow the app language. The selected currency stays the same. Results CSV uses a decimal point. |
| Remote Control | Single-use invitations for controller, cashier or viewer. Compare the short code on the host and revoke each device individually. |
| Tournament Series | Series management with 3 ranking modes (points, best-N, average), standings, JSON import/export |
| Extended League System | 3 ranking algorithms (points, ELO, weighted points), head-to-head matrix, minimum participation |
| Custom Announcements | Upload custom audio files (MP3/WAV/OGG, max 5 MB) and assign them to any of the 36 voice announcements — replaces the default voice for individual events |
| Print and PDF | Print the blind schedule, results or league standings. Save numbered results and league PDFs locally. Standings retain the ranking method, sort order and currency. Results distinguish players from entries. |
| Duration Estimate | Estimated tournament duration based on player count and blind structure |
| Undo/Redo | Undo any tournament action (Cmd+Z / Cmd+Shift+Z) — elimination, rebuy, add-on, reinstate, dealer, late reg, re-entry, stack changes |
| ICM Calculator | Independent Chip Model equity calculation — exact (≤10 players) or Monte Carlo (>10 players). Modal in game mode |
| Deal-Making | Two to six players split the remaining prizes by ICM, chip count or even split. Earned prizes stay reserved. Manual splits must match to the cent. |
| League Charts | SVG charts in league mode — cumulative points, placement history, and financial balance across all game days |
| Cloud Export | Unified export (JSON/CSV/text) via Web Share API, File System Access API, or download |
| Multi-Controller | Connect multiple smartphones as remote controllers simultaneously |
| Premium UI | Glassmorphism, gradient buttons, timer glow, custom animations, tactile interactions |
| Design system | Unified rounding, border opacities, focus glow, custom number stepper, SVG chevrons |
| Validation | Input validation before tournament start with clear error messages |
| Offline Banner | Amber warning in header when internet connection is lost |
| Tournament Log | 📋 Chronological event log with filter (All/Eliminations/Rebuys/Levels), text export, "History" tab on results screen |
| Break Controls | Skip break, +2 min / +5 min extension — with voice announcements and event logging |
| Setup Wizard | Open the paused clock immediately or use the five-step wizard to choose a player count, buy-in, chips, currency and blind speed. |
| Call the Clock | Press C to start a 30-second decision timer, adjustable from 10 to 300 seconds. A reconnected display shows the remaining time. |
| Tournament Clone | Repeat a past tournament from history — same blind structure, buy-in, and players |
| League Player Import | When starting a tournament from league mode, players from the last 5 game days are pre-filled |

### Contributing

Contributions are welcome!

1. Create a fork
2. Create a feature branch (`git checkout -b feature/my-feature`)
3. Commit your changes (`git commit -m 'Add feature'`)
4. Push the branch (`git push origin feature/my-feature`)
5. Open a pull request

Please make sure `npm run lint` and `npm run test` pass without errors.

---

## Technologien / Tech Stack

![React](https://img.shields.io/badge/React-19-61dafb?style=flat-square&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178c6?style=flat-square&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646cff?style=flat-square&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06b6d4?style=flat-square&logo=tailwindcss&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-1738_Tests-6e9f18?style=flat-square&logo=vitest&logoColor=white)

- **React 19** — Funktionale Komponenten und Hooks / Functional components and hooks
- **TypeScript 5.9** — Strikte Typisierung / Strict typing
- **Vite 8** — Build-Tool (Rolldown) / Build tool
- **Tailwind CSS 4** — Styling mit / with index.css
- **Vitest 5** — 1738 Tests / Unit tests
- **GitHub Actions** — CI/CD mit Deploy auf GitHub Pages / with deploy to GitHub Pages
- **Vercel** — Automatisches Deploy / Auto-deploy on push
- **PWA** — vite-plugin-pwa, offline-fähig / offline-capable

---

## Quickstart

### Voraussetzungen / Prerequisites

- Node.js 22.22.2+ (22.x), 24.15+ (24.x) oder / or 26+
- npm

### Installation

```bash
git clone https://github.com/rdzdbpsgct-max/7MountainPoker.git
cd 7MountainPoker
npm install
```

### Entwicklung / Development

```bash
npm run dev
```

App: `http://localhost:5173/`

### Build & Test

```bash
npm run docs:generate  # Nach Hilfeänderungen / after editing help
npm run docs:check     # Handbücher und Übersetzungen / manuals and translations
npm run lint        # ESLint + docs:check
npm run test        # 1738 Tests
npm run build       # Production-Build → ./dist
npm run test:e2e:cross -- --workers=3 --retries=0   # 145 × Chromium + 145 × WebKit
npm run test:duration            # Beschleunigter Offline-Test / accelerated offline test
npm run test:duration -- --real  # Drei echte Stunden / three hours of wall-clock time
```

---

## Projektstruktur / Project Structure

```
src/
  domain/
    desk.ts              # Journal, Warteliste und Tischvorschau / ledger, queue and seating
    transfer.ts          # Sicherungsbeleg und Vergleichscode / backup receipt and file code
    offline.ts           # App-Dateien und Offline-Status / app files and offline readiness
    rehearsal.ts         # Lokale Betriebsprobe / local readiness and restore rehearsal
    startPlan.ts         # Sitze, Kasse und Neustart / seats, cash box and new rounds
    directorLock.ts      # Hauptfenster / single writer
    types.ts            # TypeScript-Typen / Types
    logic.ts            # Barrel-Export / Barrel re-export (15 fokussierte Module)
    sounds.ts           # Web Audio API Sounds (Beeps, Melodien)
    speech.ts           # Sprachansagen (ElevenLabs MP3 + Web Speech API Fallback)
    audioPlayer.ts      # MP3-Playback-Engine
    series.ts           # Turnier-Serien-Logik / Tournament series logic
    undoStack.ts        # Undo/Redo Stack (immutable, max 30 Tiefe) / Undo/Redo stack
    icm.ts              # ICM-Rechner (Malmuth-Harville) / ICM Calculator
    cloudExport.ts      # Cloud Export (JSON/CSV/Text) / Cloud export
    audioService.ts     # Audio-Facade (Volume/Sprache) / Audio facade
    displayLayouts.ts   # Display-Layout-Varianten / Display layout variants
    platform.ts         # Plattform-Erkennung / Platform detection
    presentationApi.ts  # Presentation API (Second Screen) / Presentation API support
    customAudio.ts      # Custom Audio Management / Custom audio management
    pdfExport.ts        # PDF-Export / PDF export
  hooks/
    useTimer.ts              # Timer-Hook (drift-free, shared AudioContext)
    useVoiceAnnouncements.ts # Voice-Announcement-Effects (extrahiert aus App.tsx)
    useGameEvents.ts         # Game-Event-Effects: Victory, Bubble, ITM
  theme/
    ThemeContext.tsx     # Dark/Light Mode Provider
    useTheme.ts         # useTheme() Hook
    themeContextValue.ts # Context + Types
    index.ts            # Barrel-Export
  i18n/
    translations.ts     # DE/EN Übersetzungen / Translations (~700+ Keys)
    LanguageContext.tsx  # React Context Provider
    useTranslation.ts   # useTranslation() Hook
    index.ts            # Barrel-Export
  components/
    TimerDisplay.tsx     # Timer-Anzeige / Timer display
    ConfigEditor.tsx     # Blindstruktur-Editor / Blind structure editor
    DisplayMode.tsx      # TV-Display mit bis zu zehn Zusatzansichten / TV display with up to ten secondary screens
    CrossDeviceDisplay.tsx # PeerJS Display-Client / PeerJS display client
    ShareHub.tsx          # Zentrales Teilen-Modal / Central sharing modal
    TournamentHistory.tsx # Turnier-Historie mit Statistiken & Export / Tournament history with stats & export
    ErrorBoundary.tsx    # React-Error-Boundary mit Reload / Error boundary with reload
    BlindGenerator.tsx   # Blindstruktur-Generator / Blind structure generator
    PlayerManager.tsx    # Spielerverwaltung / Player management (Drag & Drop)
    PlayerPanel.tsx      # Spieler-Panel / Player panel (during tournament)
    PayoutEditor.tsx     # Auszahlungsstruktur / Payout structure
    RebuyEditor.tsx      # Rebuy-Konfiguration / Rebuy configuration
    AddOnEditor.tsx      # Add-On-Konfiguration / Add-on configuration
    BountyEditor.tsx     # Bounty-Konfiguration / Bounty configuration
    ChipEditor.tsx       # Chip-Werte & Color-Up / Chip values & color-up
    ChipSidebar.tsx      # Chip-Info im Spiel / Chip info during game
    CollapsibleSubSection.tsx # Leichteres Collapsible für Verschachtelung / Lighter collapsible for nesting
    TemplateManager.tsx  # Vorlagen + JSON Import/Export / Templates + JSON import/export
    TournamentStats.tsx  # Live-Statistiken / Live statistics
    BubbleIndicator.tsx  # Bubble / In The Money Banner
    TournamentFinished.tsx # Ergebnisse, Screenshot & QR-Codes / Results, screenshot & QR codes
    SharedResultView.tsx   # Geteilte Ergebnisse (QR) / Shared results modal (QR)
    SettingsPanel.tsx    # Einstellungen / Settings (custom checkboxes)
    Controls.tsx         # Start/Pause/Next/Prev/Reset
    ChevronIcon.tsx      # SVG-Chevron mit Animation / SVG chevron with animation
    NumberStepper.tsx     # Custom +/- Stepper mit Long-Press / Custom +/- stepper with long-press
    ThemeSwitcher.tsx     # Dark/Light Mode Toggle
    VoiceSwitcher.tsx     # Sound/Voice Toggle im Header / Sound/voice toggle in header
    LanguageSwitcher.tsx  # DE/EN-Umschalter / Language toggle
    SeriesManager.tsx     # Turnier-Serien-Verwaltung / Tournament series manager
    HeadToHeadMatrix.tsx  # Head-to-Head-Matrix / Head-to-head matrix
    CustomAudioEditor.tsx # Custom Audio Editor / Custom audio editor
    LevelPreview.tsx      # Level-Vorschau / Level preview
    RebuyStatus.tsx      # Rebuy-Anzeige / Rebuy indicator
    LeagueCreationModal.tsx  # Liga-Erstellungs-Modal mit Punktesystem & Vorlagen / League creation modal with point system & presets
    SeasonComparison.tsx # Zwei Saisons einer Person / two seasons for one player
    LeagueLiveTable.tsx  # Liga-Tabelle live im Spielmodus / live league table in game mode
public/
  audio/de/             # 295 ElevenLabs MP3 Audiodateien (Deutsch, Stimme: Ava) — nicht im Precache, siehe voiceCache.ts
  audio/en/             # 295 ElevenLabs MP3 Audiodateien (Englisch)
tests/
  quality.test.ts       # Bilanz und Importprüfung / balances and import validation
  transfer.test.ts      # Gerätewechsel und Offline-Betrieb / device handover and offline checks
  career.test.ts        # Profile, Rekorde und Teilen / profiles, records and sharing
  logic.test.ts         # Domain-Logik / domain logic
  league-advanced.test.ts # Saisonwahl und Wertung / season selection and scoring
  league-live.test.ts   # Liga live / live league table
  acceptance.test.ts    # 8, 20, 48, 96 Plätze bis zur Auszahlung / full games through payout
  localization.test.ts # DE/EN, PDF, CSV, Hilfe / guide
  voice-cache.test.ts   # Offline-Sprachdateien / voice offline cache
  directorLock.test.ts  # Fensterwechsel / window lifecycle
  start-plan.test.ts    # Startprüfung / start checks
  table-safety.test.ts  # Verteilung und Auflösung / seating and table breaks
  audit-storage.test.ts # Import, Abbruch, Speicherersatz / restore, rollback and fallback
  desk.test.ts          # Kasse und 48er-Probe / ledger and 48-player rehearsal
  audit-lifecycle.test.ts # Kasse, Liga, Serie / payments, leagues and series
  audit-devices.test.ts # Gerätefreigabe / device pairing
                        # gesamt / total: 1738 Tests (44 Testdateien / test files)
e2e/
  output.spec.ts        # Druck, PDF und Tastatur / printing, PDF and keyboard
  quality.spec.ts       # Diagramm und Serienübernahme / chart and retained series
  transfer.spec.ts      # Profilwechsel und Wiederherstellung / switching profiles and restoring data
  career.spec.ts        # Saisonvergleich, TV und Teilen / season comparison, TV and sharing
  local-director.spec.ts # Mobil, Laptop, Abschluss und Wiederaufnahme / responsive layouts and recovery
  a11y.spec.ts          # axe-Prüfung WCAG 2.1 AA + Handy-Layout / accessibility + phone layout
```

## Änderungen in 7.22.0 / Changes in 7.22.0

Drucke die Blindstruktur im letzten Einrichtungsschritt. Nach der Runde liefert „Ergebnis drucken“ die Platzierungen und Beträge. In der Ligatabelle kannst du zuerst die Saison, die Währung und die gewünschte Reihenfolge wählen und dann drucken oder ein PDF herunterladen.

Print the blind schedule from the final setup step. After play, choose “Print Results” for places and amounts. In standings, choose the season, currency and sort order before printing or downloading a PDF.

[Prüfbericht / Test results](docs/pruefbericht-7.22.0.md) · [Arbeitsplan / Development plan](docs/superpowers/plans/2026-12-16-qualitaet-7-16-2-bis-7-22.md#v7220)

## Änderungen in 7.21.0 / Changes in 7.21.0

Öffne das TV-Fenster nach einer Unterbrechung erneut. Es übernimmt die aktuelle Uhr, den Pausenstatus und die Blinds. Bei großen Runden blätterst du durch Spieler und Tische. Eine fehlende Ansage hält die Runde nicht auf. Öffentliche Dateien lassen auch Spieltags- und Seriennotizen weg. Die vollständige Datensicherung bleibt privat.

Reopen the TV window after an interruption to sync the current clock, pause status and blinds. Browse players and tables by page in larger tournaments. Play continues if a recording is missing. Shared files also exclude game day and series notes. Keep your full backup private.

[Prüfbericht / Test results](docs/pruefbericht-7.21.0.md) · [Arbeitsplan / Development plan](docs/superpowers/plans/2026-12-16-qualitaet-7-16-2-bis-7-22.md#v7210)

## Änderungen in 7.20.0 / Changes in 7.20.0

Öffne **Ligen → Tabelle → Name → Saisonvergleich**. Ab zwei Saisons kannst du dieselbe Person über zwei Zeiträume vergleichen. Wenn ein Name fehlt, wähle zuvor **Alle Saisons**. Die Auswahl im Profil ändert weder die aktive Saison noch die gespeicherten Spieltage. Die aktuellen Ligaregeln bestimmen den Rang. Bei Änderungen siehst du die erfassten und die neu gewerteten Punkte getrennt. Persönliche Rekorde zählen auch Gastspiele und Streichergebnisse. Bei mehreren Währungen kannst du die Geldbeträge in Tabelle, Finanzen und Diagrammen getrennt ansehen.

Go to **Leagues → Standings → player name → Compare seasons**. Once a league has two seasons, select any two to compare a player's results. If a name is missing, choose **All Seasons** first. The comparison leaves the active season and saved games unchanged. Current league rules determine rank. When scoring changes, you can see both recorded and recalculated points. Personal records include guest appearances and dropped scores. For leagues with multiple currencies, view amounts separately in Standings, Finances and Charts.

[Prüfbericht / Test results](docs/pruefbericht-7.20.0.md) · [Arbeitsplan / Development plan](docs/superpowers/plans/2026-12-16-qualitaet-7-16-2-bis-7-22.md)

## Änderungen in 7.19.0 / Changes in 7.19.0

Prüfe vor dem Nachrücken oder Wiedereinstieg Namen, Platz und Betrag. Suche und Scrollposition bleiben in der Turnierleitung je Bereich erhalten. Ein zweiter Tipp hebt eine Zahlung nicht auf. Storniere einzelne Buchungen in der Kasse oder bestätige einen Gesamtstorno am Hauptgerät. Die gekoppelte Kasse kann offene Beträge bar buchen. Beim Deal bleibt der Gewinn für bereits ausgeschiedene Spieler reserviert. Ein Restcent ändert beim gleichmäßigen Teilen den gemeinsamen ersten Platz nicht.

Review the player, seat and amount before confirming admission or re-entry. The director remembers each section’s search and scroll position. A second tap keeps a payment intact. Reverse one payment in the ledger or confirm a full reversal on the host. A paired cashier can collect outstanding cash. Deals reserve prizes earned by eliminated players. A spare cent in an even split keeps first place shared.

[Prüfbericht / Test results](docs/pruefbericht-7.19.0.md) · [Arbeitsplan / Development plan](docs/superpowers/plans/2026-12-16-qualitaet-7-16-2-bis-7-22.md)

## Änderungen in 7.18.0 / Changes in 7.18.0

Acht Personen sind beim ersten Besuch mit einem Tipp startklar. Favorit und Ligaspieltag brauchen je zwei Aktionen. „Fortsetzen“ oben öffnet den gespeicherten Stand mit angehaltener Uhr. Auf der Übersichtsseite führen Warnungen zum betroffenen Feld.

Start a first game for eight in one tap. A favorite or a league game takes two actions. “Resume” in the header opens your saved game with the clock paused. Warnings on the overview take you to the relevant field.

[Prüfbericht / Test results](docs/pruefbericht-7.18.0.md) · [Arbeitsplan / Development plan](docs/superpowers/plans/2026-12-16-qualitaet-7-16-2-bis-7-22.md)

## Änderungen in 7.17.0 / Changes in 7.17.0

Namen und Beträge bleiben beim Drehen im Fokus. In kleinen Fenstern lassen sich auch die letzten Aktionen erreichen. Auch die Level-Tabelle und beide Ansichten des Side-Pot-Rechners passen auf schmale Handys. Geteilte Ligatabellen öffnen sich vor Versionshinweisen und Einrichtungsassistent.

Names and amounts keep focus when you rotate the screen. Scroll to the last action even in a short window. Level controls and both side pot modes fit narrow screens. Shared standings open before release notes and the setup wizard.

[Prüfbericht / Test results](docs/pruefbericht-7.17.0.md) · [Arbeitsplan / Development plan](docs/superpowers/plans/2026-12-16-qualitaet-7-16-2-bis-7-22.md)

## Änderungen in 7.16.2 / Changes in 7.16.2

Auch bei pausierter Uhr speichert die App die korrigierte Restzeit. Vor dem Schließen des Turnierfensters löst sie die letzte Speicherung aus. Scheitert ein Schreibvorgang im Ersatzspeicher, versucht sie den vorherigen Stand wiederherzustellen. Bleibt ein Speicherfehler sichtbar, halte das Fenster offen und sichere deine Daten.

Time corrections are saved while paused. The app requests a final save before the tournament window closes. If a write to fallback storage fails, it attempts to restore the previous values. If a storage warning persists, keep the window open and export your data.

[Prüfbericht / Test results](docs/pruefbericht-7.16.2.md) · [Arbeitsplan / Development plan](docs/superpowers/plans/2026-12-16-qualitaet-7-16-2-bis-7-22.md)

## Änderungen in 7.16.1 / Changes in 7.16.1

Unter **Statistiken** kannst du die Währung wählen und die Tabelle per Tastatur sortieren. Im Diagramm steht jeder Punkt beim zugehörigen Turnier. Die Wiederherstellung prüft Zahlungen, Sitzplätze und Anzeigeeinstellungen. Bei älteren Sicherungen ohne Serienliste entscheidest du, ob Verknüpfungen zu fehlenden Turnieren entfernt werden dürfen.

In **Statistics**, choose the currency and sort the table with the keyboard. Chart points line up by tournament. Restoring a backup checks payments, seats and display settings. If an older file omits series, you decide whether to unlink missing tournaments.

## Änderungen in 7.16.0 / Changes in 7.16.0

Öffne **Datensicherung → Gerät wechseln**. Pausiere vor dem Export die Uhr. Übertrage die JSON-Datei privat, prüfe sie am Ziel und sichere die bisherigen Daten vor dem Ersetzen. Unter **Lokalen Betrieb prüfen** siehst du, was für die Offline-Runde bereit ist.

Open **Data backup → Move to another device**. Pause the timer before exporting. Transfer the JSON file privately, review it on the new device and back up existing data before replacement. Select **Check local services** to check offline readiness.

## Änderungen in 7.15.0 / Changes in 7.15.0

Öffne unter **Statistiken → Profile** den [Karriereverlauf](docs/handbuch.de.md#career) oder wähle einen Namen in der Liga. Aktiviere bei Bedarf **Saisonhighlights** in den TV-Einstellungen. Nach dem Spiel kannst du den Rückblick prüfen und teilen.

Open **Statistics → Profiles** for [career history](docs/manual.en.md#career) or select a name in the league standings. Enable **Season highlights** in TV settings if desired. After the game, review and share the recap.

## Änderungen in 7.14.1 / Changes in 7.14.1

Die [Heimrunde](docs/handbuch.de.md#home-night), [Turnierleitung](docs/handbuch.de.md#director-guide), [Monatsliga mit Finale](docs/handbuch.de.md#monthly-league) und [Offline-Probe](docs/handbuch.de.md#offline-check) führen Schritt für Schritt durch den Spielabend. Beträge in Liga, Ergebnis und Druck behalten ihre Centbeträge. Die Fernbedienung übernimmt die Währung des Hauptgeräts.

Follow the [home game](docs/manual.en.md#home-night), [director](docs/manual.en.md#director-guide), [monthly league and final](docs/manual.en.md#monthly-league) and [offline rehearsal](docs/manual.en.md#offline-check) walkthroughs. League, results and print views preserve cents. The remote uses the host currency.

## Änderungen in 7.14.0 / Changes in 7.14.0

Markiere Vorlagen mit einem Stern. Unter „Basis“ findest du sie zusammen mit dem nächsten Ligaspieltag. Starte aus der Vorschau oder lade den Entwurf zum Bearbeiten. Bei der Ligaauswahl kannst du Blinds, Einsätze und Auszahlung als Vorgaben speichern. Ohne Vorgaben gelten die Standardwerte. Unter Spieler wählst du Stammgäste aus. Im Spiel steuert die mobile Leiste die Uhr. Offene Beträge führen direkt zu den Zahlungen.

Star a template to find it alongside the next league game in Basics. Start from the preview or load the draft to make changes. Save blinds, fees and payouts next to the league selector. Without saved rules the app uses defaults. Select regulars in Players. Use the mobile bar for the clock and the outstanding balance to open payments.

Die Stammspielerauswahl sortiert nach letzter Teilnahme. „Hinzufügen“ behält die aktuelle Liste bei. „Spielerliste ersetzen“ übernimmt nur die Auswahl. Der nächste Ligaspieltag verwendet die Besetzung der aktiven Saison, zum Saisonstart die letzte verfügbare Besetzung. Für einen fortsetzbaren Spielstand hat die Wiederaufnahme Vorrang. Im Spielerbereich zeigt die Leitung den offenen Betrag pro Einstieg einschließlich Nachkäufen und Bountys. Die mobile Uhr wartet wie die Hauptuhr auf alle Tischfreigaben.

Regulars appear in order of most recent attendance. Add to the existing list or replace it with a selection. The next game uses the active season's most recent roster, falling back to the previous roster for a season opener. Recovery takes priority over shortcuts. The director and approved cashiers see unpaid amounts including rebuys and bounties. Both clock controls wait for all required table confirmations.

## Änderungen in 7.13.0 / Changes in 7.13.0

Öffne in der Liga unter Tabelle das Saisonfinale. Wähle eine Saison und mindestens zwei Qualifikationsplätze in den Ligaeinstellungen. Der Bonus gilt je Platz vor dem letzten Finalisten. Der Beitrag pro Teilnahme errechnet einen optionalen Zuschuss, auch über alle Saisons. Prüfe bereits verwendete Beiträge vor der Übernahme. Das Finale startet als separater Entwurf ohne Ligapunkte.

Select a season and at least two qualifying places, then open the final in the league standings. Set a chip bonus per rank and an optional contribution per attendance across one or all seasons. Check prior spending before creating a standalone draft without league points.

## Änderungen in 7.12 / Changes in 7.12

**Spieler → Startplätze bis** bietet 20, 48 und 96 an. Schnellstart und Assistent gehen bis 48. Wähle die Grenze vor der Listenübernahme. Bei Überhang kannst du weitere Personen auf die Warteliste setzen. Für eine Nachmeldung braucht es einen freien Platz und eine offene Nachmeldephase. Ohne Tischplan gibt es bis zu 20 Plätze. Bei mehr als 20 Teilnehmenden erzeugt die App zum Start bis zu zwölf Achtertische. Eigene Pläne haben Vorrang.

Im Spiel mit den Pfeiltasten durch die Suchtreffer gehen. Tab führt zu den Aktionen und Escape zurück zur Suche. Bei Hand für Hand kann die Leitung unter **Regeln** eine begründete Ausnahme für die aktuelle Hand erfassen. Der Timer startet danach erst auf ausdrückliche Freigabe. Beim Neuladen öffnet ein fortsetzbarer Spielstand die Grundlagen. Die Betriebsprüfung testet das Schreiben und Lesen in einer eigenen temporären Datenbank.

**Players → Starting seats up to** offers 20, 48 or 96. Quick start and the wizard support up to 48. Select the limit before importing names. Extra names can join the waiting list. Late entries require a free seat and an open registration period. For more than 20 players the app creates up to twelve tables of eight unless you provide a layout.

Use the arrow keys to navigate search results, Tab for actions and Escape to return to search. Under **Rules**, record the reason for a one-hand exception and start the clock separately. Reloading a recoverable game opens the recovery tab. The local readiness check writes and reads a temporary database.

## Änderungen in 7.11 / Changes in 7.11

**Spieler → Turnierleitung** öffnet die Kasse. „Bezahlt“ verbucht den Restbetrag bar. Für unbare Zahlungen die Geldart in der Kasse wählen. Ein Storno behält den ursprünglichen Beleg. Buchungen und bestätigtes Nachrücken setzen die Rückgängig-Liste zurück. Die vollständige Sicherung enthält private Daten im Klartext und gehört an einen geschützten Ort.

In 7.11 war die Einrichtung auf 20 Startplätze begrenzt. Bei mehr Namen lässt sich der Rest für die Nachmeldung vormerken. Unter **Datensicherung** gibt es eine getrennte Wiederherstellungsprobe. [Abnahme und offene Schritte](docs/ausbauplan-7.10.md)

**Players → Tournament director** opens the ledger. “Paid” records the outstanding amount as cash. Select the payment method for digital payments. A reversal keeps the original receipt. Recording payments and confirming admissions reset undo history. Full backups contain private data in plain text. Store them securely.

Version 7.11 supported 20 starting seats. Extra names can join a waiting list for late registration. Use **Data safety** for a separate restore rehearsal.

## Änderungen in 7.10 / Changes in 7.10

Das erste Laden und Aktualisierungen erfolgen über den statischen Host. Danach läuft ein kompletter Spielabend lokal. Lade für Ansagen im Flugmodus vorab das Sprachpaket. Für den zweiten Monitor genügt das TV-Fenster. Geräteübergreifende Steuerung benötigt eine ausdrücklich gestartete PeerJS-Verbindung mit Internetzugang. Externes Monitoring ist standardmäßig deaktiviert.

Vor dem Ersetzen mit Vorab-Export bestätigst du das Speichern der geprüften Datei. Ältere Downloads zählen als unbestätigt. Bei früheren Mystery-Spielständen kann eine bereits verlorene Zuordnung von Prämien nicht rekonstruiert werden. Vor der Übernahme Restlose und Kasse vergleichen.

The initial load and updates use a static host. Once cached, a complete event runs locally. Download the voice pack before using airplane mode. A second monitor can use the local TV window. Pairing another device uses the internet and requires an explicit action. External monitoring is off by default.

When restoring with a safety export, confirm that you saved the validated file before replacement. Older downloads count as unconfirmed. Previously lost mystery prize assignments cannot be reconstructed. Check remaining prizes and the cash box before resuming older games.

[Prüfergebnisse und Ausbauplan](docs/ausbauplan-7.10.md) · [Produktvergleich und Primärquellen](docs/produktvergleich-7.10.md)

## Änderungen in 7.9 / Changes in 7.9

Ein neuer QR-Code gilt für ein Gerät und höchstens zehn Minuten. Alte Freigaben müssen neu erstellt werden. Nur die Kasse erhält offene Beträge. Beim Kopieren einer geteilten Vorlage bleibt der Entwurf erhalten. Bei einem Speicherfehler bleibt die Vorschau zum erneuten Versuch geöffnet. Beim Fortsetzen bleiben Zahlungen, Zeitstand und Turnier-ID erhalten. Offline-Ansagen sind unter **Datensicherung** verfügbar.

Each new QR code works for one device for up to ten minutes. Create fresh invitations for older links. Only cashiers receive outstanding amounts. Saving a shared template as a copy preserves your draft. If saving fails, the preview stays open so you can retry. Resuming preserves payments, time and tournament ID. Offline voice downloads are available under **Data backup**.

[Prüfstand, Betriebsgrenzen und Rückfall / Verification and operational notes](docs/audit-7.9.md)

## Architektur / Architecture

- **Timer ohne Drift / Drift-free timer** — `startTimestamp` + `Date.now()` statt inkrementeller `setInterval`-Zählung / instead of incremental `setInterval` counting
- **Domain/UI-Trennung / Separation** — `domain/` enthält reine, testbare Funktionen / contains pure, testable functions
- **Eigenes i18n-System / Custom i18n** — Leichtgewichtiger React Context (~700+ Keys), kein react-i18next / Lightweight React Context, no react-i18next
- **Shared AudioContext** — Alle Sounds teilen einen AudioContext, initialisiert aus User-Geste (Safari-kompatibel) / All sounds share one AudioContext, initialized from user gesture (Safari-compatible)
- **Dark/Light Mode** — `ThemeProvider` + `useTheme()` Hook, 3-Wege-Toggle (System/Hell/Dunkel), `prefers-color-scheme` Listener, Tailwind `dark:`-Varianten / `ThemeProvider` + `useTheme()` hook, 3-way toggle (System/Light/Dark), `prefers-color-scheme` listener, Tailwind `dark:` variants
- **Keine externen State-Libraries / No external state libraries** — React Hooks + Props + Context (i18n + Theme) / Only React hooks + props + Context (i18n + theme)
- **Sound via Web Audio API** — Beep-Sounds als Oszillatoren (keine externen Dateien) / Beep sounds as oscillators (no external files)
- **Sprachausgabe / Voice** — ElevenLabs MP3 (Deutsch + Englisch, je 295 Dateien in `public/audio/de/` + `public/audio/en/`), Web Speech API Fallback, Pausenansagen minutengenau 1–30 Min / ElevenLabs MP3 (German + English, 295 files each in `public/audio/de/` + `public/audio/en/`), Web Speech API fallback, break announcements for every minute 1–30
- **PWA** — Offline-fähig, installierbar / Offline-capable, installable
- **Backward-Kompatibilität / Backward compatibility** — Alte localStorage-Daten werden mit Defaults ergänzt / Old localStorage data is augmented with defaults

---

<div align="center">

> **Live-Demo / Live Demo:** [7mountainpoker.vercel.app](https://7mountainpoker.vercel.app/) · [rdzdbpsgct-max.github.io/7MountainPoker](https://rdzdbpsgct-max.github.io/7MountainPoker/)

**[Vercel](https://7mountainpoker.vercel.app/)** · **[GitHub Pages](https://rdzdbpsgct-max.github.io/7MountainPoker/)** · **[Issues](https://github.com/rdzdbpsgct-max/7MountainPoker/issues)**

Gebaut mit React, TypeScript und viel Liebe zum Pokern.
Built with React, TypeScript and a love for poker.

</div>
