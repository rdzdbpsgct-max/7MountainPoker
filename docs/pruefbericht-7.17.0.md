# 7.17.0 · Eingaben und Dialoge auf kleinen Bildschirmen

17. Dezember 2026 · [Ausgangsstand 7.16.2](https://github.com/rdzdbpsgct-max/7MountainPoker/commit/5f54302dbc0c0d347e3477347284c3bed31c327f) · [Qualitätsplan](superpowers/plans/2026-12-16-qualitaet-7-16-2-bis-7-22.md#v7170) · [Testplan](../TESTPLAN.md)

## Was sich beim Spiel ändert

Beim Drehen bleibt der Cursor im Eingabefeld. Bei geringer Höhe scrollen Kopf, Felder und Aktionen gemeinsam. Die Kasse lässt sich per Tab und Eingabetaste bedienen. Esc schließt den Dialog und bringt den Fokus zum noch vorhandenen Auslöser zurück. Ein bereits gebuchter Betrag bleibt gebucht. Breite Tabellen lassen sich innerhalb ihres Bereichs seitlich bewegen.

## Beobachtungen und Gegenproben

Alle Versuche verwenden eigene Browserprofile und erfundene Spielerdaten. Vorher und nachher wurden dieselben Ansichten als lokale Bildschirmaufnahmen gesichert. Die Bilder gehören nicht zum Download der App.

| Auslöser | Bisher | Gegenprobe in 7.17.0 |
|---|---|---|
| Letzten Namen bearbeiten und von 320 × 568 auf 568 × 180 wechseln | Chromium zeigte den Anfang der Liste. Das Feld begann bei 334 px. | Das Feld liegt im sichtbaren Bereich. Fokus, langer Name und anschließende Korrektur bleiben erhalten. |
| Tastatur verkleinert nur die sichtbare Höhe auf 240 px | Die Unterkante der Liste zum Einfügen lag bei 517,5 px. | Feld und Suchbegriff bleiben beim Wechsel der sichtbaren Höhe erreichbar. Der separate Hilfedialog passt auch bei 220 px. |
| Zahlung mit 24 Personen und drei Tischen | Unter der Leiste der Turnierleitung verschwand die Kasse bei 180 px Höhe. | Der Betrag und die Buchung sind durch Scrollen erreichbar. In der englischen Gegenprobe folgt auf den Betrag per Tab die Buchung. Die Zahlung über 1,50 wird einmal erfasst. |
| Übersicht, Struktur und Tabwechsel | Unter anderem 32 px hohe Schaltflächen, nach dem Wechsel teils kein sichtbarer aktiver Reiter. | Das neue Register erhält den Fokus am Seitenanfang. Die Links zu Impressum und Datenschutz am Ende der Übersicht haben 44 px Höhe. |
| Spieloptionen bei 568 × 320 | Kopf und feste Fußleiste verdeckten die Lautstärke. | Der Regler ist im Fenster erreichbar. Die Abschlussaktionen folgen hinter den Optionen. |
| Vorlagen, Serien, Installation und Hilfe bei 320 px Breite | In der Serienverwaltung war „Schließen“ rechts abgeschnitten. Mehrere Schaltflächen waren nur 32 px groß. | Die Aktionen brechen um. Die neuen Tests messen mindestens 44 × 44 CSS-Pixel an den geprüften Bedienelementen. Bei Kontrollkästchen zählt das anklickbare Beschriftungsfeld. |
| Ligaverwaltung, manuelle Eingabe und Korrektur | Der Kopf ragte seitlich heraus. In den Punktzeilen fehlte der Platz zum Entfernen. Die Korrektur nahm den Fokus nicht an. | Punktzeilen, Auswahl und Aktionen passen in die schmale Ansicht. Die Gastmarkierung und die Reihenfolge sind per Tastatur und Finger bedienbar. |
| Breite Live-Tabelle | Die letzten Spalten wurden abgeschnitten. WebKit bewegte den Bereich auch nach dem Fokussieren per Pfeiltaste nicht. | Pfeil rechts bewegt nur den Tabellenbereich. Eingabefelder behalten ihre Pfeiltasten. |
| Rundgang und Versionshinweise | Beim Rundgang blieb der Fokus hinter dem Hinweis. Im Querformat waren Anfang und Ende der Neuerungen verdeckt. | Begrenzte Höhe, sichtbarer Einstieg und Schließen mit Esc. |
| Ausgeblendete Felder, Rückgängig und Wischen | Versteckte Zweige konnten den Fokus abfangen. Strg+Z erreichte das Spiel hinter dem Dialog. Ein abgelehnter Schließversuch konnte das Blatt aus dem sichtbaren Bereich verschieben. | Die Tests prüfen sichtbare Tabziele, Rückgabe des Fokus, eine abgebrochene Geste und eine während des Speicherns offen bleibende Ansicht. |

## Verzeichnis der geprüften Bereiche

Die Quellprüfung umfasst die Stellen mit Dialogrollen, gemeinsamem Dialograhmen, Formularfeldern, Zahlenreglern und Schiebereglern. Für jede Gruppe sind Fokus, Tasten, erreichbare Aktionen und der Umgang mit langen oder breiten Inhalten aufgeführt. Die letzte Spalte unterscheidet den direkten Browsernachweis vom Abgleich der gemeinsamen Bausteine im Code. Nicht jede optionale Kombination wurde separat auf einem Gerät geöffnet.

| Bereich und Komponenten | Fokus und Tastatur | Aktionen, lange Texte und Platz | Nachweis |
|---|---|---|---|
| App, SetupWizard, OnboardingTour | Überschrift beim Schrittwechsel, Tab, Esc. Bestätigung startet bei Abbrechen. | Versionshinweise und Tour scrollen. Bestätigungsaktionen brechen um. | Browser für Assistent, Tour und Neuigkeiten. Bestätigung im Code. |
| SetupPage, SetupTabs, SetupTabBasis, SetupTabPlayers, PlayerManager, NumberStepper | Aktives Register, Namensfelder und Zahlen. Wechsel per Pfeiltaste oder Strg und Ziffer. | Langer Name bleibt editierbar, Liste und Zähler im Seitenfluss. | Browser |
| SetupTabStructure, AlertEditor, BlindGenerator, ConfigEditor, ChipEditor, PayoutEditor, AddOnEditor, BountyEditor, RebuyEditor | Zahlen und Schalter im Abschnitt. | Aufklappbare Bereiche im Seitenfluss, Eingaben werden bei kleinerer Höhe eingeblendet. | Browser für Struktur, Einzeloptionen im Code |
| SetupTabReview, SetupAudioSection, CustomAudioEditor, TemplateManager | Formular, Dateien und Dialogfokus. | Scrollbarer Inhalt und abschließende Aktionen, Links mit größerer Fläche. | Browser für Übersicht und Vorlagen, Audioeditor im Code |
| BottomSheet, DirectorPanel, CashDesk, BookingList, RegistrationDesk, RulesDesk | Tab, Umschalt+Tab und Esc. Eingabe von Namen und Beträgen ohne Uhrenkürzel. | Gemeinsames Scrollen bei wenig Platz. Abbruch der Wischgeste lässt den Inhalt sichtbar. | Browser und Komponententest |
| SeatingOverlay, SeatingDesk, MultiTablePanel | Suche, Tischwahl und Ausgleichsvorschau. | Sitzlisten mit langen Namen und erreichbaren Schaltflächen. | Browser für Sitzplan und Tischansicht, Vorschau im Code |
| GameSettingsModal, SettingsPanel, BrandingEditor | Regler, Schalter und Dialogauslöser. | Scrollbarer Inhalt, umbrochene Farbauswahl und nachgelagerte Abschlussaktionen. | Browser für Einstellungen, individuelle Gestaltung im Code |
| PlayerPanel, TimerDisplay, TournamentFinished, SettlementPanel | Spielersuche, Schieberegler und Ergebnisüberschrift. | Lange Listen, Abrechnung und Rückkehr zur Einrichtung. | Browser |
| CallTheClock, TournamentLog, TournamentTimeline, PayoutOverlay, IcmCalculator, SidePotCalculator, DealMaker | Dialogfokus und Eingabeschutz. | Begrenzte Höhe, Scrollen, lokale Tabellendarstellung. | Gemeinsame Bausteine im Code |
| LeagueView, LeagueCreationModal, LeagueSettings, LeagueStandingsTable, LeagueLiveTable, GameDayEditor | Korrektur, Namenseingabe, Tabellennavigation, Beschriftungen, Rückkehr zum Auslöser. | Umbruch der Aktionen, getrennte Tabellen und Platz für die Punktsteuerung. | Browser |
| LeagueManager, LeagueGameDays, LeagueFinances, HeadToHeadMatrix, Championship | Auswahl und Tabellen, Pfeiltasten bleiben bei fokussierten Feldern. | Eigener Scrollbereich für breite Tabellen. | Browser für Saisonfinale, weitere Varianten im Code |
| LeaguePlayerDetail, StatsDashboard, StatsCurrency, CareerProfile, TournamentHistory, SeriesManager | Suche, Währung, Verlauf, Sortierung und Profilwechsel. | Lange Namen und Tabellen im Dialog, Umbruch der Serienaktionen. | Browser |
| HelpCenter, PWAInstallGuide, DataBackupModal, RestorePreview | Suche, FAQ, Dateien, Prüfcode. Die Importwarnung bleibt im Sicherungsdialog. | Bestätigung nach dem Inhalt erreichbar. Während des Speicherns kann die App das Schließen verhindern. | Browser und Komponententest |
| ShareHub, RemoteControl, SharedLeagueView, SharedResultView, FeatureGateModal, LicenseActivation | Dialogfokus und Esc, Eingabe des Lizenzschlüssels. | Lange Texte, Kopplung und Auswahl im begrenzten Fenster. | Gemeinsame Bausteine im Code, echte Kopplung offen |

## Umfang und Grenzen

- Der vollständige Lauf am 17. Dezember bestand alle 1.681 Tests in 43 Dateien sowie je 97 Browserfälle in Chromium und WebKit ohne automatische Wiederholungen. Die beiden Builds für Vercel und GitHub Pages sowie die Prüfung der Handbücher und Übersetzungen waren erfolgreich.
- Im ersten Durchlauf bestätigte WebKit den Offline-Start einmal vor dem Sprachdownload nicht. Neun isolierte Läufe mit dem ursprünglichen Test bestanden. Die genaue Ursache ist offen. Der [Test](../e2e/transfer.spec.ts) prüft nun vor dem Neuladen die abgeschlossene Aktivierung des Service Workers und danach die Kontrolle der Seite. Bei einem Fehler gibt er den Teilbericht aus. Die Prüfungen auf fehlende Sprach- und App-Dateien bleiben erhalten.
- [Acht neue Browserfälle](../e2e/mobile-input.spec.ts) in Chromium und WebKit, darunter alle drei Handygrößen 320 × 568, 360 × 800 und 390 × 844 samt Querformat, Tablet 768 × 1024 und 1024 × 768, geteiltes Fenster 375 × 1024, Laptop 1280 × 720 und 1366 × 768. Für den Umbruch bei 200 % dient zusätzlich 640 × 360 als halbierte Layoutgröße des kleineren Laptops. In Chromium wurde die Sicherung außerdem bei tatsächlich emuliertem Zoomfaktor 2 mit Esc geschlossen und die Fokusrückgabe geprüft. Die App belässt das Verschieben des vergrößerten Ausschnitts beim Browser. Helle und dunkle Profile mit deutschen und englischen Inhalten. Die Größenfolge prüft die Namenseingabe. Die übrigen Szenarien nutzen gezielt enge Fenster.
- [Fokus und Wischgesten](../tests/a11y.test.tsx) sowie [Tastenkürzel](../tests/usability.test.tsx) ergänzen die Browserläufe. Das Prüfen der Elementmitte erkennt Verdeckungen auch bei einem vorhandenen Fokus. Bei der lokalen Offline-Probe unter Chromium lag das Betragsfeld im 180 px hohen Fenster zwischen Pixel 74 und 118. Die Quellprüfung allein bescheinigt keine vollständige Barrierefreiheit.
- Die Datenformate und der lokale Spielbetrieb bleiben unverändert. Der Paketcheck meldet keine Treffer bei Produktionsabhängigkeiten. Die vier moderaten Hinweise bei Entwicklungswerkzeugen aus [7.16.2](pruefbericht-7.16.2.md) bleiben bestehen.
- **Offen** bleiben echte Bildschirmtastaturen, Geräteaussparungen, Vergrößerung und Screenreader auf iPhone, iPad und Android sowie die [Geräteproben](superpowers/plans/2026-12-16-qualitaet-7-16-2-bis-7-22.md#geräteproben-mit-gesondertem-nachweis). Simulierte Höhe und Drehung bilden das Betriebssystem nur teilweise ab.
