# Architektur-Referenz — 7Mountain Poker

> Ausführliche technische Referenz (ausgelagert aus CLAUDE.md, damit diese unter 100 Zeilen bleibt).
> Bei strukturellen Änderungen hier nachziehen: neue Dateien, Hooks, Domain-Module, Testdateien, Feature-Details.

## Stand 8.0.1

- `main.tsx` überlässt das Neuladen nach Updates `App.tsx`. Nur der bestätigende Tab und nur eine weiterhin sichtbare Updateleiste dürfen nach dem Wechsel des Service Workers neu laden. `e2e/pwa.spec.ts` prüft beide Fälle.

- In `night.ts` und `nightCalendar.ts` bleiben Termindauer, optionales Rundenlimit und ursprünglicher Monatstag getrennt. Bei Daten aus 8.0.0 übernimmt `NightHome` die bisherige Dauer als Limit. `nightGame.ts` validiert den optionalen Zählentwurf gegen das aktive Feld. `NightCountForm` hält Eingaben und Reihenfolge im lokalen Spielstand. Abschluss, Rücknahme und Ausscheiden entfernen den Entwurf. Keine Änderung des Datenbankschemas.
- `NightRound` und `NightGame` trennen Countdown, laufende Runde, letzte Hand und Chipzählung. `nightStandings` verwendet für aktive Spieler den kleinsten noch möglichen Platzbonus. `NightScores` vereinheitlicht Teamnamen wie die Abendwertung.
- `nightClock.ts` begrenzt Zeitturniere vor dem nächsten Levelwechsel. `NightClock` und `NightSchedule` verwenden für feste Pausen die optionale `mealId`. `chipCase.ts` und `ChipCase` prüfen den Bestand vor einer Änderung.
- `NightHome`, `NightGuest`, `nightChannel.ts` und `nightPortal.ts` unterscheiden die angezeigte Handnummer und die fortlaufende Kennung zur Prüfung von Tischmeldungen. Alte Geräte erhalten das bisherige Nachrichtenformat. Nach Überlastung wird die Ansicht vor der Synchronisierung geleert. `nightDisplay.ts` prüft die an `NightTV` gesendeten Daten.
- `e2e/night-evening.spec.ts` spielt alle sieben Formate durch. `e2e/tournament-flow.spec.ts` prüft zusätzlich `SetupPage`, `RebuyEditor` und `AddOnEditor` mit null Startgeld sowie den Wechsel zwischen den Modi. `scripts/test-peerjs.mjs` prüft vier Geräte und den TV.

## Stand 8.0.0

- `vite.config.ts` fasst Sprache, Design, Markenlogo und Symbole im gemeinsamen Paket `shared-ui` zusammen. TV, Gastgerät und Hauptgerät nutzen es bereits beim Start. Die eigentlichen Spielansichten bleiben getrennt nachladbar.
- `App.tsx` öffnet über `hooks/nightLaunch.ts` und `NightLaunchButtons.tsx` die nachgeladene `NightHome.tsx`. Der klassische Spielstand bleibt getrennt. Das Sitzungsmerkmal öffnet bei einem Reload denselben Bereich. `NightRoster.tsx` verwaltet Gäste, Termine und Rückmeldungen. `nightCalendar.ts` erzeugt lokale Kalenderzeiten, Wiederholungen und die Erinnerung. `NightShare.tsx` teilt nur den angezeigten Text.
- `night.ts` bündelt Spielabend, Warteliste, Runde, Freigaben, Archiv und Ligaspieltag. `nightGame.ts` liefert Regeln, Tische, K.-o.-Folge, Mystery-Lose, Zeitwertung und Wiederholung. `NightRound`, `NightRulesEditor`, `NightGame`, `NightBracket`, `NightCountForm` und `NightScores` verwenden dieselbe Logik. `NightResults` und `NightReplay` unterscheiden bestätigte und vorläufige Ergebnisse. Der Spieltag hat die stabile ID `night-<Runden-ID>`. `league.ts` erhält die Zusatzpunkte beim Neuberechnen mit geänderten Platzpunkten.
- `nightClock.ts` verwendet `timerAt`. `NightClock` bleibt auch beim Wechsel der Ansicht aktiv. `NightSchedule` prüft einen Entwurf vor der Übernahme gegen die laufende Uhr. `chipCase.ts` und `ChipCase.tsx` planen Bestände unabhängig von den klassischen Chipfarben.
- `main.tsx` trennt TV und Gäste vor dem Datenbankstart. `NightTV` erhält über `nightDisplay.ts` den lokalen Anzeigestand. `NightPortal` und `NightGuest` verwenden `nightChannel.ts` für Kopplung, Wiederverbindung und Widerruf. `nightPortal.ts` beschränkt Befehle und Daten nach Rolle. Das Fragment `#club=` ist eine kurzlebige Kopplung, kein 7MPX-Export. Verbindungen enden mit dem Hauptgerät.
- `storage.ts` ergänzt zwei Einzelwerte in Schema 5. `importValidation.ts` prüft beide auch in älteren Sicherungen, falls vorhanden. `saveAtomically` bestätigt Änderungen der aktiven Runde vor der Anzeige. Die aktive Uhr wird anhand des gespeicherten Zeitankers fortgeschrieben. Lokale Komplettsicherungen enthalten private Einladungs- und Turnierdaten.
- Tests in `tests/night-host.test.ts`, `nightGame.test.tsx`, `nightClock.test.ts`, `nightTools.test.tsx`, `chipCase.test.ts` und `night-portal.test.ts`. Browserprüfungen in `e2e/night.spec.ts`, `night-tools.spec.ts`, `a11y.spec.ts` und `scripts/test-peerjs.mjs`.

## Stand 7.25.0

- `loadConfig` ergänzt fehlende Regelblöcke älterer lokaler Entwürfe beim Lesen. `tests/persistence.test.ts` prüft dabei insbesondere unbesetzte Plätze und vorhandene individuelle Regeln. Die gespeicherten Spielstände und das Austauschformat bleiben unverändert.
- `BrandLogo.tsx` lädt das Berg-Pik aus `public/brand-mark.svg`. Form, Farbe und Wortmarke entsprechen `Brand.tsx` der Website. Auf hellen Flächen wird der Schriftzug dunkler. Die Markenfarbe bleibt unabhängig von den sechs Akzentfarben aus `ThemeContext.tsx`. `AppIcon.tsx` liefert die Symbole der Navigation und Spielansicht. Unter 375 px zeigt die Starttaste nur ihre Beschriftung, damit die Wortmarke auch mit einer Scrollleiste Platz hat. Die TV-Kopfzeile gibt Clubdaten und Turniernamen Vorrang.
- `index.css` definiert die Farben, die Hauptaktionen und die drei lokalen variablen Schriften aus `public/fonts` mit [Lizenzen](../public/fonts). Instrument Sans ist die Textschrift, Bricolage Grotesque die Titelschrift und JetBrains Mono die Ziffernschrift der Uhren. `SetupWizard.tsx` und `SetupTabBasis.tsx` teilen sich `table-night.webp`. `TimerDisplay.tsx` gruppiert Restzeit, Fortschritt und Blinds. `Controls.tsx` behält die Beschriftung auch für reine Symboltasten bei.
- `index.html` berücksichtigt Sprache und Farbmodus bereits beim Start. Bei Änderungen des Startskripts den CSP-Hash dort und in `vercel.json` synchron halten. `vite.config.ts` nimmt auch WOFF2, ICO und WebP in den Workbox-Cache auf. `e2e/brand.spec.ts` prüft das Layout und die geladenen Schriften, `e2e/audit.spec.ts` den Cache und das Manifest. Browserprüfungen greifen über `header-start` und `game-time` auf die Bedienelemente zu.

## Stand 7.24.1

- `settings.ts` bündelt Vorgaben, Wertegrenzen und TV-Auswahl. `configPersistence.ts` rettet gültige lokale Felder. `importValidation.ts` prüft Einstellungen und Spielstand vor dem Import. `useCheckpointManager.ts` schreibt den aktuellen Stand beim Schließen der Spieleinstellungen. `SettingsSwitch.tsx` verwendet eine einzige Schaltfläche pro Zeile. `NumberStepper.tsx` berücksichtigt beim Gedrückthalten den jeweils letzten Wert.
- `DisplayMode.tsx` nutzt den Blindplan, falls eine explizite Auswahl keine Daten liefert. Die Entscheidungsuhr in `displayChannel.ts` sendet die bisherigen Tonfelder deaktiviert. Das Hauptgerät spielt den Ton gemäß den lokalen Einstellungen. Das Format der TV-Nachrichten bleibt unverändert.
- `translations.ts` und `LanguageContext.tsx` verwenden dieselbe einmalige Ersetzung der Platzhalter. `main.tsx` setzt bereits vor der Speicherprüfung die Sprache. `scripts/check-translations.mjs` prüft auch statische Verzweigungen und Parameter. `shortcutKeyLabel.ts` versorgt Hilfe, Einstellungen und generierte Handbücher. `ShareHub.tsx` und `PWAInstallGuide.tsx` wählen Schritte anhand der Plattform.
- `tests/language-provider.test.tsx`, `tests/settings-audit.test.tsx`, `e2e/guide-audit.spec.ts`, `e2e/onboarding.spec.ts` und `e2e/settings-audit.spec.ts` ergänzen die bestehenden Sprach-, Ton-, TV- und Speicherprüfungen. Der gezielte Workbox-Override für `glob` und die Offline-Prüfungen sind im [Auditprotokoll](AUDIT_IMPLEMENTATION.md) beschrieben.

## Stand 7.24.0

- `useTournamentDevices.ts` verbindet Fernbedienung, lokales TV und die gemeinsame Entscheidungsfrist. Die geschützten Timeraktionen gelten auch am Zweitgerät. `DeviceDialogs.tsx` hält die beiden Kopplungsdialoge zusammen. `SharedContent.tsx` zeigt eingehende Vorlagen, Ergebnisse und Ligatabellen. Erst im Spiel erzeugt `useGameComputedState.ts` ein Ergebnis.
- `playerIdentities.ts` speichert lokale Zuordnungen atomar als optionales `RegisteredPlayer.profileName`. `usePlayerProfiles.ts`, `PlayerIdentities.tsx`, Statistik, Spielerlisten und Liga verwenden eine gemeinsame Ansicht. Gemeinsame Auftritte unterschiedlicher Personen sperren die Zusammenführung. Die Kasse, einzelne Originalergebnisse und das Austauschformat behalten die ursprünglichen Namen. Vollsicherungen enthalten die Zuordnungen.
- `progressiveBounty.ts` berechnet Gewinn und Kopfgeld je Einstieg von den ersten K. o. bis zu den letzten aktiven Spielern. Kein zusätzlicher Buchungsspeicher. Geldbeträge in Cent. Das Ergebnis enthält auch verbleibende Kopfgelder, die Live-Tabelle nur gesicherte Gewinne. `GameDayEditor.tsx` behält erfasste Einzelkosten und Prämien bei späteren Änderungen.
- `SpectatorAccess.tsx` gibt einen widerrufbaren Gruppenlink für acht Geräte frei. `main.tsx` entfernt `#watch=` aus der Adresse. `SpectatorView.tsx` verbindet erst nach Beitritt. `remoteProtocol.ts` wählt ausschließlich Anzeigefelder aus und sperrt Befehle. `remote.ts` trennt diese Kanäle von Einzelgeräten. `monitoring/policy.ts` schließt solche Aufrufe von externen Messdiensten aus.
- `vite.config.ts` nimmt nur den dynamischen PeerJS-Baustein zusätzlich aus dem Offline-Index und dem Precache. Der erste Service Worker übernimmt das aktuelle Fenster nach Aktivierung. Spätere Aktualisierungen warten weiterhin. `scripts/test-peerjs.mjs` vermittelt lokal zwischen Chromium-Prozessen, ohne öffentliche Server zu nutzen.
- Die 652 übrigen Fälle aus `logic.test.ts` stehen in 21 fachlichen `domain-*.test.ts` mit `domain-fixtures.ts`. Dazu kommen `playerIdentities.test.tsx`, `progressiveBounty.test.tsx`, `game-day-editor.test.tsx`, erweiterte Geräte-, Speicher- und Hooktests sowie `identities.spec.ts`, `pko.spec.ts`, `spectators.spec.ts` und `pwa.spec.ts`.

## Stand 7.23.0

- `timer.ts` ermittelt in `timerAt` die Restzeit und die kumulierte Laufzeit gemeinsam. `useTimer`, `useCheckpointManager` und `useTournamentModeTransitions` verwenden dieselbe Logik und die Add-on-Grenze aus `rebuyBoundary`. Fehlt `timer.elapsedSeconds`, dient die Levelposition einmalig als Schätzung. Der gespeicherte Laufzeitstand `levelStartSeconds` bei Eintritt in das Level begrenzt das zeitbasierte Add-on auch nach einer Wiederaufnahme. Die Prognose im Spiel verwendet die aktiven Spieler und den Durchschnittsstack.
- `GameDialogs.tsx` gruppiert die nachgeladenen Dialoge. `WhatsNewDialog.tsx` kapselt die Versionshinweise. `FutureBlinds.tsx` prüft beim Speichern die aktuelle Zeit. `futureBlinds.ts` ersetzt nur das gewählte spätere Level und prüft Blindfolge und verfügbare Chips nach Color-up. Der Checkpoint speichert die Änderung sofort.
- `useEliminationLock.ts` schützt beide Spielerlisten vor Doppeltipps. `useTournamentActions` hält das letzte Ausscheiden vorläufig. `FinalEliminationDialog.tsx` bestätigt es am Hauptgerät. Eine Konfigurationsänderung verwirft den Vorschlag. `toggleAudio` in `audioService.ts` sichert die Tonwahl in `mutedOutput`. Jede Gerätefreigabe in `remote.ts` hat ein eigenes Befehlslimit.
- `configValidation.ts` bündelt die Eingabeprüfungen für Vorlage, Sicherung und Wiederaufnahme. `dealMaking.ts` meldet fehlende Chipstände, `icm.ts` reserviert sichere Plätze, `tournament.ts` trennt nicht mitgegangene Einsätze. `format.ts` trennt örtliche Kalendertage von Zeitstempeln.
- `DisplayMode.tsx` und `index.css` vergrößern Uhr und Blinds auf der TV-Spielerseite bei bis zu neun Einträgen im Standardlayout. Die Breitenbegrenzung für lange Zahlen bleibt erhalten.
- `main.tsx` startet im Frame keine App. `vite.config.ts` filtert optionale dynamische Pakete für Workbox und Offline-Index mit derselben Liste. Bei aktivierter Messung bleiben ihre Bibliotheken enthalten.
- Neue Tests unter `tests/` sind `tournament-clock.test.ts`, `future-blinds.test.ts`, `remote-audio.test.ts`, `template-import.test.ts` und `deal-side-pots.test.tsx`. Aus `logic.test.ts` stammen `timer.test.ts`, `deal-making.test.ts` und `side-pots.test.ts`. Die Browserfälle in `e2e/audit.spec.ts` und `e2e/display-modes.spec.ts` ergänzen die Abnahme. `e2e/peer-transport.js` ersetzt nur den Transport zwischen den beiden Browserkontexten. [Ergebnis](AUDIT_IMPLEMENTATION.md)

## Stand 7.22.0

- `usePrintView.ts` zeigt die Druckansicht bei `beforeprint` synchron per `flushSync` und reagiert auf das Druckmedium. `afterprint` gibt sie wieder frei. Es gibt keinen zeitgesteuerten Vorab-Download und keine Wartezeit auf ein nachgeladenes Druckmodul.
- `App.tsx` wählt in Einrichtung und Spiel die passende `PrintView.tsx`. Die Ligatabelle übergibt die sortierten Daten der gewählten Saison und die Währung an `LeaguePrintView.tsx`. Das Portal legt die Tabelle direkt unter `#root` ab. Der Druckstil blendet alle anderen Ansichten aus.
- `pdfExport.ts` lädt jsPDF erst beim Export. AutoTable reserviert unten 20 mm. Nach dem Tabellenaufbau setzt `addFooters` die Seitennummern. Die Liga verwendet dieselbe Sortierung für Ausdruck und PDF. Die Wertungsspalte folgt in allen drei Ansichten über `leagueScoreColumn` und `formatLeagueScore` der Ligaeinstellung. In der Druckansicht bleiben Dialoge außerhalb von `#root` verborgen.
- `formatResultPlayers` zählt Ergebniszeilen als Personen und benennt die höhere Zahl der Einstiege gesondert. Druck, PDF, Text, Verlauf und geteilte Ergebnisansicht nutzen dieselbe Regel. Der gespeicherte Wert `playerCount` bleibt unverändert.
- `tests/acceptance.test.ts` verbindet die Startprüfung, den Aktions-Hook, den Spielstand, das Journal und den erneuten Datenbankzugriff. `tests/localization.test.ts` prüft mehrseitige Ergebnisse. `e2e/output.spec.ts` prüft beide Sprachen im Druckmedium und liest die Downloads. `e2e/pwa.spec.ts` prüft einen zurückgestellten Update-Hinweis. Alle Browserfälle zum Druck und zur Barrierefreiheit laufen auch in der Prüfung für Pull Requests.
- `scripts/test-duration.mjs` verwendet die lokale Standardvorschau und ein isoliertes Chromium-Profil. Beschleunigung und reale Messung haben getrennte Zeitquellen und Protokolle. [Prüfbericht](pruefbericht-7.22.0.md)

## Stand 7.21.0

- `useDisplayBridge.ts` stellt die Anzeige mit ausgewählten Spieler-, Tisch- und Ligadaten zusammen. `withDisplayContract` in `displayChannel.ts` entfernt vor BroadcastChannel und PeerJS auch verschachtelte private Felder. `isDisplayMessage` lehnt private Zustände ab. Saisonhighlights benötigen die aktive Einstellung sowohl beim Versand als auch beim Empfang.
- `useTVDisplay.ts` prüft das Fenster beim Öffnen direkt und sendet Änderungen der Uhr sofort. `TVDisplayWindow.tsx` fragt bis zum ersten vollständigen Stand jede Sekunde und beim Zurückkehren erneut an. `applyDisplayTick` aktualisiert Zeit, Status und Level zusammen. `CrossDeviceDisplay.tsx` zählt zwischen Nachrichten lokal weiter. Ein neuer Stand hat Vorrang, auch bei einer Verlängerung.
- `DisplayMode.tsx` berechnet die Schrift aus Höhe, Breite, Layout und Stellenzahl. `getBlindsText` in `format.ts` gruppiert mit optionaler Sprache die Ziffern. `PlayersScreen.tsx` und `SeatingScreen.tsx` bekommen je einen Ausschnitt der gemeinsamen Seitenfolge. Die Pfeile und die automatische Rotation verwenden dieselbe Reihenfolge.
- `useModalManager.ts` merkt sich den Öffnungszeitpunkt. `App.tsx` berechnet daraus die Frist für `CallTheClock.tsx`. `useTVDisplay.ts` und `useDisplaySession.ts` senden bei der Anmeldung die Restdauer. `receiveDisplayClock` bildet daraus das örtliche Ende unabhängig von der Uhrzeit des Zweitgeräts. Ohne Restdauer bleibt die ursprüngliche Dauer kompatibel. Ein abgelaufener Countdown wird geschlossen.
- `speech.ts` und `audioPlayer.ts` unterscheiden Aufträge vor und nach einem Abbruch. Eine verspätete Antwort darf weder die Warteschlange weiterschalten noch die Ersatzstimme starten. `publicFields` in `desk.ts` entfernt auch `notes` aus öffentlichen JSON-Dateien. Der vollständige lokale Export bleibt davon unberührt.
- Die [Abnahme](pruefbericht-7.21.0.md) verbindet `tests/league-helpers-ui.test.tsx`, `tests/hooks-phase1.test.tsx`, `tests/display-channel.test.ts`, `tests/audit-devices.test.ts`, `tests/sound-speech.test.ts`, `tests/voice-cache.test.ts`, `tests/logic.test.ts` und `tests/desk.test.ts` mit `e2e/display-modes.spec.ts`, `e2e/english.spec.ts`, `e2e/career.spec.ts` und `e2e/pwa.spec.ts`.

## Stand 7.20.0

- `LeagueStandingsTable.tsx` gibt die Liga und den vollständigen Spieltagsbestand an `LeaguePlayerDetail.tsx` weiter. Dieser Dialog hält die beiden Saisonkennungen nur bis zum Schließen. `SeasonComparison.tsx` ruft je Spalte `playerSeasonSummary` auf. Ein Spaltentausch lässt den Tabellenfilter und `activeSeasonId` unverändert.
- `league.ts` bestimmt mit `defaultSeasonPair` die aktive Saison und ihren Vorgänger nach Startdatum. Bei gleichem oder fehlendem Datum zählt die gespeicherte Reihenfolge. `getGameDaysInSeason` beschränkt den Vergleich auf zugeordnete Spieltage derselben Liga. `gd_live`, leere und unvollständig platzierte Runden bleiben außen vor. `computeExtendedStandings` verwendet die heutigen Ligaregeln und überspringt mit `omitFinances` die Geldsummen. `pointsForPlace` wertet Plätze außerhalb der aktuellen Skala auch bei gewichteten Punkten mit null. Je normalisiertem Namen zählt die erste Zeile eines Spieltags. Die Originaldaten bleiben erhalten.
- `career.ts` hält beim ersten Erreichen einer Bestleistung die Kennung, das Datum und die Bezeichnung des Spieltags fest. Die Siegesserie zählt eigene Teilnahmen. `helpers.ts` enthält die gemeinsame Namensnormalisierung. Der bisherige Export aus `league.ts` bleibt erhalten. Weder Spielstände noch Sicherungen oder 7MPX benötigen neue Felder.
- `seasonLabel` nummeriert gleiche Saisonnamen anhand der gespeicherten Reihenfolge. `gameDayDate` in `format.ts` kennzeichnet fehlende Daten für `CareerProfile.tsx` und beide Profilansichten. Bei einer fehlenden historischen Punktzahl bleibt die kumulierte Summe ab dieser Runde unbekannt. Die Trendlinie in `LeagueStandingsTable.tsx` endet dort.
- `LeagueView.tsx` verwendet `StatsCurrency.tsx` für gemischte Währungen. `financeCurrency` begrenzt nur die Geldspalten in `computeExtendedStandings`. `LeagueFinances.tsx` erhält die Spieltage der gewählten Währung, `LeagueCharts.tsx` berücksichtigt sie für die Bilanz. `LeagueGameDays.tsx` verwendet pro Runde das eigene Symbol. `GameDayEditor.tsx` erhält Währung und Saison beim Bearbeiten. Wenn die Teilnehmerzeilen unverändert geblieben sind, aktualisiert der Editor nur die Angaben zum Spieltag.
- `tests/league-advanced.test.ts`, `tests/career.test.ts` und `tests/quality.test.ts` prüfen Regeln, Rekorddaten und Währungstrennung. `e2e/career.spec.ts` enthält den deutschen und englischen Vergleich, die Ansicht ohne Teilnahme und die Rückkehr zur Tabelle. Die Datei gehört zum bestehenden Prüfablauf für Pull Requests. [Prüfbericht](pruefbericht-7.20.0.md)

## Stand 7.19.0

- `DirectorPanel.tsx` hält Suchbegriffe, ausgewählten Einstieg und Scrollpositionen pro Bereich im Arbeitsspeicher. Geldbeträge und Bestätigungen werden beim Bereichswechsel verworfen. Im Querformat speichert der Bereich die Position des äußeren Dialogs. Die Überschrift fordert über `useDialogA11y.ts` Fokus ohne nachträgliches Scrollen an. Die Timersteuerung beachtet `readyForNextHand`. `PlayerPanel.tsx` zeigt die Position für den Wiedereinstieg mit derselben Platzsuche wie die Aufnahme an.
- `useTournamentActions.ts` nimmt eine Vorschau pro angezeigter Konfiguration einmal an, bevor Protokoll und Rücknahme geändert werden. `changeDesk` verwirft veraltete Änderungen. `desk.ts` trennt `markPaid` für offene Beträge und `clearEntryPayments` für bestätigte Korrekturen. Der bestehende Befehl `togglePaid` der Kassenrolle ruft ausschließlich `markPaid` auf. `planTables` prüft freie und bereits belegte gesperrte Sitze. `tables.ts` behält ohne Neuauslosung die Positionen am Zieltisch. `UndoStack.withoutWaiting` schneidet bei einer neuen Anmeldung den Verlauf am ersten unvereinbaren Eintrag ab.
- `CashDesk.tsx` löscht die Eingabe bei einer neuen Suche oder einem anderen Einstieg. `BookingList.tsx` druckt bei Storno die ursprüngliche Buchungskennung. `SettlementPanel.tsx` hält während `saveConfirmedPayout` das bestätigte Ergebnis je Turnier in einer Map. `storage.ts` wartet für den einzelnen Datensatz auf den Abschluss des IndexedDB-Schreibvorgangs. Erst danach wird diese Version im Cache und in Sicherungen sichtbar. Der Ersatzspeicher schreibt synchron mit Rücknahme bei Fehlern. `useSyncExternalStore` meldet Beginn und Abschluss auch nach einem Wechsel in die Ergebnisliste und zurück. Nur das lokale Journal enthält Belege.
- `dealMaking.ts` ermittelt über `computePayouts` die noch verfügbaren Plätze und die bereits vergebenen Preise. Die Differenzen gerundeter Zwischensummen ergeben genau den verfügbaren Betrag. `DealMaker.tsx` und `acceptDeal` prüfen die Summe unabhängig voneinander in Cent. Bei gleichmäßiger Verteilung bleibt der gemeinsame erste Platz trotz Restcent erhalten. Eine Bestätigung setzt das Ergebnis fest. Ausgezahlte Beträge werden separat im Journal erfasst.
- `tests/desk.test.ts` verbindet Tischwechsel, Freigaben, Rückgabe und Auszahlungen. `tests/table-safety.test.ts` prüft den Finaltisch mit und ohne Neuauslosung. `tests/money.test.ts`, `tests/money-ui.test.tsx` und `tests/tournamentActions.test.tsx` prüfen Rundung, Bestätigungen und doppelte Eingaben. `e2e/desk.spec.ts` und `e2e/players.spec.ts` laufen auch in der Zwei-Browser-Prüfung für Pull Requests. [Prüfbericht](pruefbericht-7.19.0.md)

## Stand 7.18.0

- `AppHeader.tsx` liest die Breitenabfrage über `useSyncExternalStore`. Die erneute Prüfung nach dem Anmelden des Listeners erfasst auch einen Wechsel von schmal zu breit während des Ladens. `tests/usability.test.tsx` simuliert diesen Wechsel ohne weiteres Ereignis. `e2e/mobile-input.spec.ts` prüft die Sicherungstaste und die Fokusrückgabe beim nächsten Wechsel.
- `SetupWizard.tsx` verwendet für die acht Platzhalter und den geführten Weg denselben Start. `SetupPage.tsx` hält Spielerzahl, Schnellstartauswahl und Liga während eines Reiterwechsels. Bei vorhandenem Spielstand ruft `AppHeader.tsx` die pausierte Wiederaufnahme auf. Im Hinweis auf der Basisseite bleibt die Zeitkorrektur verfügbar.
- `SetupTabBasis.tsx` normalisiert gespeicherte Favoriten wie `TemplateManager.tsx` über `templateDraft` in `templatePersistence.ts` und bereitet mit `freshTournament` eine neue Runde vor. `StartPreview.tsx` zeigt die Besetzung und die Startkasse. Nur ein gültiger Entwurf darf direkt zu `switchToGame`. Die Bestätigung zum Ersetzen bleibt in `useTournamentModeTransitions.ts`. Der Bearbeitungsweg steht auch bei unvollständigen Vorlagen offen.
- `StartRules.tsx` zeigt in Vorschau und `SetupTabReview.tsx` dieselbe Aufteilung und aktive Sonderregeln. `collectStartIssues` in `startValidation.ts` liefert den Listenindex oder das Ziel für Anzahl und Werte der bezahlten Plätze. `PlayerManager.tsx` und `PayoutEditor.tsx` verbinden Hinweise über `aria-describedby` mit den Feldern. `NumberStepper.tsx` reicht dazu IDs an die Eingabe weiter. `SetupPage.tsx` öffnet bei Bedarf den Abschnitt und fokussiert das Ziel.
- `parseConfigObject` behält leere Namensfelder in lokalen Vorlagen ausdrücklich bei. `isPayoutEntry` in `validation.ts` prüft die Zahlen vor der Anzeige. `StartRules.tsx` sortiert eine Kopie nach Platz. Fokussieren und Verlassen eines unveränderten `NumberStepper` lösen keine Änderung aus. `SetupPage.tsx` ignoriert Wischgesten aus Portalen.
- `useTournamentModeTransitions.ts` übergibt die neuen Levels an `useTimer.ts` vor dem ersten Speichern, auch bei vorgeschalteter Tischanzeige.
- `useCheckpointManager.ts` aktualisiert die Referenz und beauftragt das Speichern von Spieleränderungen im Layout-Effekt. Die Speicherbestätigung gehört zur aktuellen Spielerliste und Kasse. `storage.ts` stößt den Commit einer einzelnen Spielstandänderung unmittelbar nach dem letzten Schreibauftrag an, wenn der Browser das unterstützt. Die Bestätigung wartet weiter auf `tx.done`. Mehrere Speicherbereiche, Import und Prüfung der Datensätze bleiben unverändert.
- `tests/startValidation.test.ts` deckt die Zuordnung zu den Feldern ab, `tests/hardening.test.tsx` das Ausscheiden ohne Kassenänderung. `e2e/start-paths.spec.ts` prüft zwölf Abläufe. Der Browserlauf für Pull Requests enthält auch `e2e/home.spec.ts` und `e2e/templates.spec.ts`. [Prüfbericht](pruefbericht-7.18.0.md)

## Stand 7.17.0

- `useVisibleViewport.ts` bündelt Fokus- und Größenänderungen per Animationsframe. CSS verwendet sichtbare Höhe und oberen Versatz für Dialoge. Unter 520 CSS-Pixeln Höhe scrollen Kopf, Inhalt und Aktionen gemeinsam. Vergrößerung per Geste bleibt dem Browser überlassen.
- `useDialogA11y.ts` überspringt ausgeblendete Zweige, führt Tab und Umschalt+Tab durch die aktiven Ziele und stellt den vorigen Fokus wieder her. `useKeyboardShortcuts.ts` schützt auch vor Rückgängig hinter einem Dialog. `BottomSheet.tsx` setzt den Ziehweg vor dem Schließversuch zurück.
- `App.tsx` staffelt geteilte Inhalte, Versionshinweise und Assistent. Verschwindet der Auslöser beim Wechsel zur schmalen Kopfzeile, übernimmt das Menü den Fokus. `LeagueSettings.tsx` behandelt Esc im Saisonentwurf vor dem Dialog. `PlayerPanel.tsx` gibt den Fokus an das dauerhaft sichtbare Spielermenü zurück.
- `ConfigEditor.tsx` bricht Zeitsteuerung und Levelaktionen um. `SidePotCalculator.tsx` wechselt je nach Platz von einer Zeile zum Raster. `SeriesManager.tsx` verwendet Schaltflächen und `aria-sort` für die Sortierung. `e2e/quality.spec.ts` prüft beide Richtungen mit der Tastatur.
- `TableScroller.tsx` nimmt breite Tabellen bei Überlauf in die Tabreihenfolge auf. Links und rechts verschieben den Bereich nur, wenn er selbst den Fokus hat. Der Größenbeobachter endet beim Schließen.
- `tests/a11y.test.tsx`, `tests/usability.test.tsx` und `e2e/mobile-input.spec.ts` prüfen Fokus, Gesten, Drehung, Tastaturhöhe und die Erreichbarkeit von Aktionen. Die neuen Browserfälle laufen auch im Zwei-Browser-Test des Pull Requests. [Prüfbericht](pruefbericht-7.17.0.md)

## Stand 7.16.2

- `directorLock.ts` sendet beim Verlassen des Hauptfensters synchron `BEFORE_DIRECTOR_RETIRE`. `useCheckpointManager` stößt die letzte Speicherung an, bevor die App ihre Listener entfernt. `closeStorageForNavigation` wartet weiter auf die bestehende Schreibwarteschlange. Die Sichtbarkeitsprüfung bleibt für Wechsel zwischen Apps erhalten.
- `useCheckpointManager` unterscheidet laufende Sekunden und manuelle Korrekturen. Nur laufende Sekunden verwenden das Fünf-Sekunden-Intervall. Eine bereits unmittelbar gespeicherte Kassenänderung löst für denselben Renderdurchlauf keine weitere verzögerte Speicherung aus.
- `storage.ts` merkt sich im Ersatzbetrieb die ursprünglichen Zeichenfolgen veränderter Schlüssel einschließlich Zeitmarke und schreibt den Spielstand zuletzt. Bei einem Fehler versucht es die vorigen Werte in umgekehrter Reihenfolge wiederherzustellen. Bei Prozessabbruch oder komplett gesperrtem Speicher ist dies keine Transaktionsgarantie. Das Datenformat und die IndexedDB-Transaktionen bleiben unverändert.
- `tests/hardening.test.tsx`, `tests/directorLock.test.ts` und `tests/audit-lifecycle.test.ts` prüfen Uhr, Übergabe und Speicherausfälle. `e2e/league-live.spec.ts` und `e2e/transfer.spec.ts` prüfen Wiederholung, Zweitfenster und Import. `scripts/check-memory.mjs` misst mit Playwright und Chromium die Heap-Größe des Hauptfensters sowie aktive Intervalle, Fenster und Broadcast-Kanäle. [Prüfbericht](pruefbericht-7.16.2.md)

## Stand 7.16.1

- `StatsDashboard` und `TournamentHistory` verwenden `StatsCurrency` und gruppieren Ergebnisse mit `historyByCurrency` in `tournament.ts`. Ohne Währungsfeld gilt EUR. Die Profile umfassen alle Teilnahmen im Zeitraum. Für den ROI gelten die gespeicherten Kosten oder bei älteren Ergebnissen die Differenz aus Einnahmen und Bilanz. Die gemeinsame Zeitachse verwendet Turnier-IDs. Ein `ResizeObserver` passt die Breite und die Zahl der Datumsangaben an.
- `importValidation.ts` prüft Centbeträge je Einstieg und Gesamtsummen, Spielstand und Anzeigeeinstellungen. Bei v1-Dateien ohne Serienliste berechnet `retainedSeriesImpact` in `cloudExport.ts` die betroffenen Verweise. `DataBackupModal` und `RestorePreview` zeigen den Umfang. Erst nach Freigabe schreibt `replaceStores` die gekürzten Verweislisten und die Historie gemeinsam.
- `tests/quality.test.ts` deckt Beträge und alte Sicherungen ab. `e2e/quality.spec.ts` prüft Währungswechsel, Tastatur, die Zuordnung von Diagrammpunkten und den erneuten Export nach dem Einspielen.

## Stand 7.16.0

- `AppHeader` öffnet `DataBackupModal` auch während des Spiels. `useCheckpointManager` stellt den aktuellen Snapshot für `exportFullBackup` bereit, unabhängig vom verzögerten Speichervorgang. Die v1-Datei und das 7MPX-Format bleiben unverändert. Nur außerhalb des Spiels ist das Ersetzen verfügbar.
- `transfer.ts` bildet aus dem JSON-Text lokal die ersten zwölf Hex-Zeichen des SHA-256-Werts. Der optionale Vergleich hilft bei Dateiverwechslungen. Keine Verschlüsselung oder Authentisierung. Der Beleg enthält nur Zeit, Anzahlen, Spielstandkennzeichen und Code. `dataSafety.ts` berücksichtigt eine spätere Wiederherstellung bei der Erinnerung. Die Vorab-Sicherung gilt für den Zustand vor dem Ersetzen.
- `rehearsal.ts` schreibt und liest ausgewählte Dateien vor dem Import in einer temporären Datenbank. `RestorePreview` stellt die betroffenen Bereiche gegenüber. `restoreFullBackup` validiert vor `replaceStores` erneut und vermerkt den Import erst nach der Transaktion. Fehlende Bereiche älterer Dateien bleiben erhalten. Eigene Audiodaten verbleiben auf dem jeweiligen Gerät.
- Das Vite-Plugin `offline-index` erzeugt `offline-index.json` aus dem finalen JS- und CSS-Bundle. `offline.ts` prüft den aktiven Service Worker, den Basispfad, den aktuellen Einstiegspunkt sowie HTML, beide Verzeichnisse und alle JS- und CSS-Dateien im Workbox-Cache. `OfflineCheck` kombiniert diese Momentaufnahme mit einer Speicherprobe, dem lokalen TV-Kanal und der Sprache. `OfflineVoiceButton` löst nach einem Download eine erneute Prüfung aus.
- `tests/transfer.test.ts` deckt Dateivergleich, Metadaten, Backup-Erinnerung, Momentaufnahme und Cache-Abdeckung ab. `e2e/transfer.spec.ts` prüft den Wechsel zwischen zwei Browserprofilen, eine fehlgeschlagene Probe und das Entfernen einzelner Cache-Einträge in isolierten Testprofilen.

## Stand 7.15.0

- `career.ts` nutzt gemeinsame Ergebnisfelder von `TournamentResult` und `GameDay`. `careerDays` adaptiert die Historie. `careerProfile` sortiert eine Kopie chronologisch und vergleicht Platzierungen sowie dokumentierte Eliminierungen je Gegner. `careerRecords` berechnet sechs Bestwerte mit allen Gleichständen. Namen folgen `normalizePlayerName`. Spieltage mit identischem Datum bleiben in Eingabereihenfolge. Für Serien zählen eigene Teilnahmen einschließlich Gastspielen und Streichergebnissen.
- `StatsDashboard` und `LeaguePlayerDetail` nutzen `CareerProfile`. `RecordBook` berechnet Rekorde beim Aufklappen. Die Ligaauswahl in `LeagueView` liefert über `LeagueStandingsTable` auch alle Spieltage für den optionalen Gesamtvergleich. `EveningRecap` übergibt aus `TournamentFinished` und `TournamentHistory` ausschließlich den Vorschautext von `eveningRecap` an Web Share oder Zwischenablage. Keine neuen Speicherfelder für Ergebnisse oder Änderungen am 7MPX-Format.
- `SettingsPanel` ergänzt die standardmäßig deaktivierte TV-Ansicht auch bei älteren Einstellungen. `useDisplayBridge` leitet nur nach Aktivierung bis zu drei sportliche Bestwerte aus abgeschlossenen Spieltagen der aktiven Saison ab, ohne Saison aus der ganzen Liga. `displayChannel` prüft die optionale Liste mit `validHighlights`. `TVDisplayWindow` und `CrossDeviceDisplay` reichen sie an `DisplayMode` und `SeasonHighlights` weiter. Die Rotation läuft auch bei wiederholten Zustandsmeldungen weiter.
- `tests/career.test.ts` deckt Serien, Duelle, Gleichstände, Freigaben und beide Sprachen ab. `tests/persistence.test.ts` prüft die Voreinstellung. `e2e/career.spec.ts` prüft Ligazeiträume, TV, Teilen mit simuliertem Empfänger und Profile ohne Liga in Chromium und WebKit.

## Stand 7.14.1

- `src/domain/helpContent.ts` ist die gemeinsame Quelle von App-Hilfe, [Handbuch](handbuch.de.md) und [English user guide](manual.en.md). `npm run docs:generate` erzeugt beide Dateien mit `scripts/manuals.mjs`. `npm run lint` führt auch `npm run docs:check` aus. Die Prüfung vergleicht die Dateien, Versionshinweise und statisch erkennbare Übersetzungsschlüssel. `scripts/check-translations.mjs` sucht zusätzlich nach deutschen Texten in JSX und Beschriftungen.
- `format.ts` bündelt Centdarstellung, Standardpausen und lokale Kalendertage. `chipLabel` in `chips.ts` übersetzt die Kombination aus Standardfarbe und Standardname erst bei der Ausgabe. Eigene Bezeichnungen bleiben erhalten. Die App-Sprache steuert Datums- und Zahlenformate. CSV und 7MPX behalten ihre maschinenlesbaren Zahlen. Liga-Links ohne Währung zeigen die Bilanz ohne Währungssymbol.
- `RemoteState.data.currency` ist ein optionaler, geprüfter Währungscode. Der Host reicht ihn an alle Rollen weiter. Einzelzahlungen bleiben der Kassenrolle vorbehalten. Alte Hosts ohne Code liefern Beträge ohne Währungssymbol.
- `tests/localization.test.ts` prüft Platzhalter, Hilfe, Suche, Farben, Kalendertage, PDF und CSV. `tests/audit-devices.test.ts` prüft die Währungsübertragung. `e2e/english.spec.ts` testet die englische Oberfläche bei deutscher Browsersprache in Setup, Hilfe, Mehrtischbetrieb, Kasse, TV und Saisonfinale.

## Stand 7.14.0

`homeGame.ts` leitet den nächsten Ligaentwurf aus Ligavorgaben und dem letzten Spieltag ab. `templatePersistence` speichert den Stern lokal. `SetupTabBasis`, `PlayerManager`, `GameModeContainer` und `PlayerPanel` zeigen die Aktionen. Tests in `home.test.ts` und `home.spec.ts` decken Listenwechsel, Favoriten und die mobile Bedienung ab.

Beim Laden und Speichern von Ligavorgaben bleiben Besetzung, Zahlungen und Warteliste getrennt. Das Speichern nutzt `saveAtomically`. Die Vorlagenansicht meldet Änderungen nach erfolgreichem Schreiben über `poker-timer-templates`. Für den nächsten Spieltag gilt bei gleichem Datum der letzte Eintrag in der geladenen Liste. `e2e/data-safety.spec.ts` prüft die Handfreigabe auch über die mobile Uhr.

## Stand 7.13.0

`championship.ts` berechnet die Meister abgeschlossener Saisons nach aktuellen Ligaregeln, das Sieg-Szenario und den Finaltopf in Cent. `Championship.tsx` übergibt einen unabhängigen Entwurf. `rankBonus` zählt je Ersteintritt in `startPlan`, `players` und `configPersistence`. `tests/home.test.ts` und `e2e/home.spec.ts` prüfen die neuen Abläufe.

## Stand 7.12.0

- `players.ts` definiert die Stufen 20, 48 und 96 für `TournamentConfig.fieldLimit`. Schnellstart und Assistent erlauben 48, die Spielerliste optional 96. `startValidation.ts` prüft die neuen Startplätze. Im Spiel begrenzt `freeSeats` die Nachmeldung anhand aktiver Plätze und freier, ungesperrter Sitze. `configPersistence.ts` erhält historische Einstiege auch bei mehr als 96 Datensätzen.
- `prepareField` in `startPlan.ts` ergänzt fehlende Tischpläne vor dem Start. Für 21 bis 96 Personen entstehen drei bis zwölf Achtertische. Die Vorschau und der Start verwenden dieselbe Anzahl. Vorhandene Tische behalten die bisherige Platzprüfung.
- `SeatingOverlay` sucht Namen, Tisch oder Platz. `PlayerPanel` unterstützt Pfeiltasten, Tab und Escape. `SetupPage` bevorzugt beim Laden mit Spielstand die Wiederaufnahme vor der gespeicherten Registerkarte.
- `resetSeatChecks` verwirft nach Änderungen der Sitzordnung die Handfreigaben und Positionsprüfungen. Chipwechsel bleiben abgehakt. `releaseHand` protokolliert die betroffenen Tische, Handnummer und Begründung privat. Die Freigabe startet keine Uhr. `rehearsal.ts` verwendet eine separate Schreibtransaktion mit anschließendem Lesen und Löschen der Testdatenbank.
- `tests/desk.test.ts` prüft die Grenzwerte, Austausch, Wiederaufnahme und Ausnahmen. `e2e/desk.spec.ts` misst Start und Suche bei 48 und 96 Personen und prüft Tastatur und Wiederanlauf. Die Zeiten stehen nur in den Playwright-Anmerkungen.

## Stand 7.11.0

- `domain/desk.ts` verbindet die Turnier-ID mit der Person des ersten Einstiegs, der jeweiligen Einstiegs-ID und der Buchungs-ID. Eine Gegenbuchung erhält die Geldart. `EntryPaymentCents.entryId` und `PlayerResult.ledgerId` erlauben die Gegenprüfung im gespeicherten Ergebnis. `recordPrize` begrenzt Auszahlungen auf den offenen positiven Saldo. Die wirtschaftliche Bilanz bleibt erhalten.
- `useCheckpointManager.ts` speichert Änderungen der Leitung sofort über `saveAtomically`. Die Belege erscheinen erst nach Bestätigung. Beim Speicherfehler erstellt der Export einen aktuellen Spielstand aus dem Arbeitsspeicher. `useTournamentFinish.ts` verwaltet Abschluss, Fehlversuch und Wiederholung. Die Abrechnung aktualisiert danach gezielt den vorhandenen Verlaufseintrag.
- `DirectorPanel.tsx` lädt bei Bedarf `CashDesk`, `BookingList`, `RegistrationDesk`, `SeatingDesk` und `RulesDesk`. `printTicket.ts` schreibt nur die benötigten Textzeilen in ein Druckfenster. `waitingNames` gehört zum Entwurf. Beim Start entstehen lokale IDs für die Warteliste. Ein Neustart entfernt den alten Leitungsstand. Die Wiederaufnahme übernimmt ihn nach Prüfung.
- Tischvorschauen gelten für die zugrunde liegende Konfiguration und prüfen die Menge aktiver IDs vor und nach dem Wechsel. Die Bestätigung übernimmt die gezeigte Verteilung. Spieler-Rücknahme speichert keine Kassendaten. Neue Zahlungen und Aufnahmen über die Warteliste bilden deshalb eine Grenze für die Rücknahme.
- `rehearsal.ts` prüft Nachrichten zwischen zwei lokalen BroadcastChannel-Instanzen und vergleicht den Sprachcache mit dem vorab geladenen Audioindex. Für die Dateiprobe schreibt die App die geprüften Bereiche in eine temporäre IndexedDB, liest sie zurück, vergleicht die Inhalte und löscht die Testdatenbank. Nur der letzte erfolgreiche Prüfzeitpunkt wird separat gespeichert.
- `tests/desk.test.ts` prüft unter anderem die Referenzen, 1.000 Verteilungen und den Ablauf mit 48 Personen. `e2e/desk.spec.ts` prüft Nachrücken, Speicherung, Schreibabbruch und Auszahlungen. `e2e/data-safety.spec.ts` prüft Testdatenbank und Handfreigabe nach dem Rückspiel eines Felds mit sechs Tischen.

## Stand 7.10.0

[Prüfergebnisse, Bildschirmmessungen und Ausbauplan](ausbauplan-7.10.md) · [Produktvergleich mit fünf Referenzen](produktvergleich-7.10.md)

- **Ein Hauptfenster.** `main.tsx` sichert vor `initStorage` mit `directorLock.ts` eine exklusive Web-Sperre je Herkunft. Bei belegter Sperre lädt kein zweiter Schreibcache. Fehlt die API, erscheint ein Hinweis. Das Hauptfenster stößt bei `pagehide` zuerst den letzten Checkpoint an. Beim Wiederaufruf aus dem Seitencache werden Fenster und Daten neu initialisiert. Lokales TV und Einladungsfenster starten ohne Turnierdatenbank.
- **Start und Kasse.** `startPlan.ts` bereinigt Sitze, bestimmt Brutto, Gebühr, Zuschuss, Garantiedifferenz, Nettopool und Kopfgelder aus den ersten Einstiegen. `startValidation.ts` prüft Namen, Plätze, Mystery-Lose und feste Auszahlungen in Cent. `freshTournament` trennt neue Runden vom Fortsetzen. Vorhandene gültige Sitzpläne bleiben erhalten. `payout.manualSplit` schützt eine bewusst gewählte Verteilung. Ältere Standardaufteilungen werden anhand von Platz und Wert erkannt.
- **Spielbetrieb.** `players.ts` zeigt Namensdubletten vor Übernahme, grenzt Einstiege derselben Person ab und prüft das Limit. `tables.ts` unterscheidet nutzbare und aktuell freie Plätze. `useTournamentActions.ts` verbucht bei Mystery Bounty das gezogene Los auf der ausgeschiedenen Teilnahme und den Gewinn beim Gegner. Der Einsatz bleibt unverändert. `tournament.ts` rekonstruiert verfügbare Lose mit Mehrfachwerten. Nachmeldung und Wiedereinstieg übernehmen bei laufender Stack-Erfassung die Startchips.
- **Abschluss und Backup.** Der Ergebnisdialog in `TournamentFinished.tsx` hält die Wiederholung im Fokusbereich. Verlassen und angebotene Updates warten auf die Transaktion. `cloudExport.ts` prüft den erzeugten Inhalt mit dem Importleser. `dataSafety.ts` zählt erst die aktive Bestätigung des Dateidownloads. Die Sicherungskopie vor dem Ersetzen ist ein zweistufiger Ablauf in `DataBackupModal.tsx`.
- **Bedienung.** `AppHeader.tsx` fasst Nebenaktionen bis 68 rem zusammen. Das Menü reagiert auf Pfeile, Pos1, Ende, Escape und auf einen Fokuswechsel nach außerhalb. `GameModeContainer.tsx` bietet unterhalb der dreispaltigen Ansicht Sprungtasten mit Restzeit. `TimerDisplay.tsx` und `index.css` begrenzen Schriften nach Breite und Höhe. Bei mindestens 540 CSS-Pixeln Breite und höchstens 500 CSS-Pixeln Höhe stehen Blinds und Uhr nebeneinander. Eine pausierte Uhr bleibt nach der Zeitkorrektur angehalten.
- **Lokaler Standard.** `OnlinePairing.tsx` startet erst auf ausdrückliche Auswahl die PeerJS-Verbindung. `useRemoteControl.ts` schließt sie beim Ende oder Wechsel der Runde. `monitoring/policy.ts` aktiviert externe Messungen ausschließlich im Produktionsbuild mit `VITE_MONITORING=true` und konfiguriertem Ziel. Die App verwendet nur lokale Systemstimmen. `voiceCache.ts` ersetzt bei Aktualisierungen jede bisherige Datei erst nach erfolgreichem Abruf. Bei Teilfehlern bleibt die Aktualisierung offen.

## Stand 7.9.0

Die Zuordnung aller 22 Befunde, Einschränkungen und Betriebsprüfungen steht in [audit-7.9.md](audit-7.9.md).

- `src/domain/importValidation.ts` prüft Version, Umfang, Beträge, IDs und Beziehungen. `cloudExport.ts` liefert JSON ohne eigene Binärdateien. `storage.ts` wartet auf die Schreibwarteschlange und prüft Zählwerte vor dem Commit. Bei einem Abbruch bleibt die bisherige Ansicht erhalten.
- `App.tsx` wartet beim Kopieren einer geteilten Vorlage auf `saveAtomically`. `e2e/data-safety.spec.ts` bricht einen Schreibvorgang in IndexedDB ab und prüft nach erneutem Speichern und Neuladen den Entwurf und die Kopie.
- `src/domain/finalizeTournament.ts` bündelt Ergebnis, Spielerdatenbank, Spieltag, Serienlink und Löschen des Checkpoints. `players.ts` bestimmt das Turnierende. `useTournamentModeTransitions.ts` trennt frische Runden und Fortsetzen.
- `src/domain/remoteProtocol.ts` definiert Einladungen, Rollen, Nachrichten und Signaturen. `remote.ts` verwaltet Verbindungen. `RemoteAccessPanel.tsx` bestätigt und widerruft Geräte. `OfflineVoiceButton.tsx` zeigt den Fortschritt des Sprachdownloads.
- `tests/audit-storage.test.ts`, `tests/audit-devices.test.ts` und `tests/audit-lifecycle.test.ts` prüfen Fehlerpfade, Kopplung und Turnierabläufe. Playwright prüft zusätzlich komplette Wiederherstellungen, Neuladungen, Tastatur, beide Farbschemata und Offline-Nutzung.

## Project Structure

```
src/
├── App.tsx                      # Root component: game mode, central state, timer, keyboard shortcuts
├── main.tsx                     # React entry point, wraps app in ThemeProvider + LanguageProvider
├── index.css                    # Tailwind base imports, @keyframes animations, @utility classes, CSS custom properties, body gradient
├── components/                  # UI components (one export per file)
│   ├── AddOnEditor.tsx          # Add-On config (requires Rebuy, auto-disable)
│   ├── BlindGenerator.tsx       # Blind structure generator (3 speeds, chip-aware)
│   ├── BountyEditor.tsx         # Bounty config: fixed amount or mystery bounty pool
│   ├── ChevronIcon.tsx          # Reusable SVG chevron with rotation animation
│   ├── ChipEditor.tsx           # Chip denomination management, editable color-up schedule
│   ├── ChipSidebar.tsx          # Game-mode chip info, next color-up display
│   ├── CollapsibleSection.tsx   # Reusable collapsible card for setup sections
│   ├── CollapsibleSubSection.tsx # Lighter collapsible for nesting inside cards
│   ├── CallTheClock.tsx          # Call-the-Clock shot clock modal
│   ├── ConfigEditor.tsx         # Blind level table editor
│   ├── Controls.tsx             # Play/Pause/Next/Prev + icon buttons (Undo, Redo, Last Hand, H4H, Call the Clock) + details toggle
│   ├── display/                 # TV/Projector display subfolder
│   │   ├── DisplayMode.tsx      # Main orchestrator — timer + rotating screens
│   │   ├── PlayersScreen.tsx    # Active players grid
│   │   ├── StatsScreen.tsx      # Tournament statistics
│   │   ├── PayoutScreen.tsx     # Payout places display
│   │   ├── ScheduleScreen.tsx   # Blind schedule table
│   │   ├── ChipsScreen.tsx      # Chip denominations display
│   │   ├── SeatingScreen.tsx    # SVG oval poker table seating diagram
│   │   ├── LeagueScreen.tsx      # League standings display for TV mode
│   │   ├── CrossDeviceDisplay.tsx  # PeerJS-based cross-device display client
│   │   ├── SidePotScreen.tsx    # Side pot split on the TV (pots, eligible players, payouts once resolved)
│   │   ├── SeasonHighlights.tsx # Season highlights slide on the TV (only after activation, from finished games)
│   │   └── index.ts             # Barrel export
│   ├── AppHeader.tsx            # App header: mode toggle, clock, theme/language/voice switchers, feature gates
│   ├── FeatureGateModal.tsx     # Modal for locked features (freemium paywall)
│   ├── ErrorBoundary.tsx        # React error boundary with reload fallback
│   ├── LanguageSwitcher.tsx     # DE/EN toggle
│   ├── LoadingFallback.tsx      # Suspense fallback with animated pulse dots
│   ├── MultiTablePanel.tsx      # Game-mode multi-table panel with balancing and moves
│   ├── PrintView.tsx            # Blindplan oder Ergebnis
│   ├── LeaguePrintView.tsx      # Sortierte Ligatabelle mit Währung
│   ├── LeagueManager.tsx        # League CRUD, leaderboard, export
│   ├── LeagueView.tsx           # Dedicated league mode — standings, game days, finances, corrections
│   ├── LeagueStandingsTable.tsx  # Sortable league standings with financial data, QR sharing
│   ├── LeagueGameDays.tsx        # League game day list with expandable details
│   ├── LeagueFinances.tsx        # League financial overview — per game day and cumulative
│   ├── DealMaker.tsx             # Deal-Making / Chop Calculator modal (ICM, Chip, Even)
│   ├── GameDayEditor.tsx         # Manual game day entry modal with player management
│   ├── GameInfoBar.tsx           # Compact info bar above timer (players, prizepool, avg BB, time)
│   ├── GameSettingsModal.tsx     # Modal wrapper for SettingsPanel in game mode, includes Reset Level and Restart Tournament
│   ├── LeagueCharts.tsx           # SVG line charts for league trends (points, placement, balance)
│   ├── LeagueCreationModal.tsx   # League creation modal — name, point system presets, ranking algorithm
│   ├── LeagueLiveTable.tsx       # Live league table modal in game mode (🏆) — running tournament counted provisionally
│   ├── RankChangeBadge.tsx       # ▲/▼/–/New rank movement badge (live table + TV league screen)
│   ├── LeagueSettings.tsx        # League settings — tiebreaker config, seasons, point system (with presets)
│   ├── LeaguePlayerDetail.tsx    # League player detail stats modal
│   ├── HeadToHeadMatrix.tsx      # NxN heatmap table for league player win-loss records
│   ├── SeriesManager.tsx         # Tournament series CRUD modal with standings and export
│   ├── CustomAudioEditor.tsx     # Drag & drop audio upload + announcement mapping editor
│   ├── DataBackupModal.tsx       # Data safety dialog: backup export, confirmed restore (with pre-backup), persistent storage status
│   ├── RestorePreview.tsx       # Shows the scope of a backup before it replaces local data
│   ├── OfflineCheck.tsx         # Offline readiness: cached version, storage probe, local TV channel, voice pack
│   ├── IcmCalculator.tsx        # ICM Calculator modal (Malmuth-Harville equity, lazy-loaded)
│   ├── LevelPreview.tsx         # Next-level sidebar
│   ├── NumberStepper.tsx        # Custom +/- stepper with long-press support
│   ├── PayoutEditor.tsx         # Prize distribution config
│   ├── PlayerManager.tsx        # Add/edit/delete/seat players with drag & drop + autocomplete
│   ├── PlayerPanel.tsx          # Active players, elimination, bounty tracking
│   ├── RebuyEditor.tsx          # Rebuy limit config
│   ├── AlertEditor.tsx          # Custom level/time alerts in setup (add, edit, remove)
│   ├── PayoutOverlay.tsx        # Payout overlay in game mode: places, amounts, bubble marker
│   ├── RebuyStatus.tsx          # Rebuy active indicator
│   ├── BubbleIndicator.tsx      # Bubble / In The Money visual banner
│   ├── SetupPage.tsx            # Setup mode UI — collapsible sections, config editors, audio settings, start button
│   ├── SetupTabs.tsx            # Sticky setup tab bar with completion status and progress bar
│   ├── SetupTabPlayers.tsx      # Setup tab "Players": player list, multi-table seating, summaries
│   ├── SetupTabStructure.tsx    # Setup tab "Structure": blinds, chips, rebuy/add-on/bounty, payouts
│   ├── SetupQRCode.tsx          # QR code linking to the app (for guests' phones)
│   ├── OnboardingTour.tsx       # Spotlight tour over the setup start screen; skips steps without a visible target
│   ├── SetupWizard.tsx          # Guided first-time setup wizard (5 steps, currency, "Start now")
│   ├── SetupAudioSection.tsx    # "Audio & announcements" section in the Start tab (incl. sound test)
│   ├── SoundTestButton.tsx      # Plays chime + voice sample, explains blocked/muted audio
│   ├── SettlementPanel.tsx      # "Who pays whom": minimal transfers or cash-box payouts, copy as text
│   ├── BrandingEditor.tsx       # TV club branding: name, tagline, logo upload (canvas-scaled), sponsor text, burn-in toggle
│   ├── StackSplitPreview.tsx    # Starting stack split per player + total chips needed
│   ├── HelpCenter.tsx           # In-app help center — bilingual guide, FAQ, keyboard shortcuts
│   ├── RemoteControl.tsx        # PeerJS remote control — host QR modal + smartphone controller UI
│   ├── OnlinePairing.tsx         # Internetkopplung starten oder beenden
│   ├── ShareHub.tsx              # Central share/display/connect modal with QR codes
│   ├── SettingsPanel.tsx        # Quick-access sound/volume, auto-advance, fullscreen, call-the-clock, accent color, background, TV screen config
│   ├── SidePotCalculator.tsx    # Side pot calculator modal for all-in situations
│   ├── TemplateManager.tsx      # Save/load/delete tournament templates, JSON import/export
│   ├── ThemeSwitcher.tsx        # System/Light/Dark 3-way toggle
│   ├── VoiceSwitcher.tsx        # Sound/Voice segmented toggle in header
│   ├── TimerDisplay.tsx         # Main timer, blinds display, progress bar
│   ├── TournamentLog.tsx        # Tournament event log modal — filter, copy, i18n formatted events
│   ├── TournamentFinished.tsx   # Results & payout display with screenshot/share/text-copy/CSV/QR + event log tab
│   ├── SharedLeagueView.tsx      # Shared league standings from QR code
│   ├── SharedResultView.tsx     # Read-only modal for QR-shared tournament results
│   ├── TournamentHistory.tsx    # Tournament history modal with standings, player stats, export
│   ├── StatsDashboard.tsx       # Statistics dashboard: player trends and charts, money split per currency
│   ├── RecordBook.tsx           # Record book, computed when expanded
│   ├── EveningRecap.tsx         # Shares only the eveningRecap text via Web Share or clipboard
│   ├── SeatingOverlay.tsx       # Seating search by name, table or seat
│   ├── RegistrationDesk.tsx     # Director panel: registration and entries (lazy-loaded)
│   ├── SeatingDesk.tsx          # Director panel: seating and table moves (lazy-loaded)
│   ├── RulesDesk.tsx            # Director panel: rules and hand releases (lazy-loaded)
│   ├── LicenseActivation.tsx    # Optional license entry (P-256 signature, only with VITE_APP_TIER=free)
│   ├── NightClock.tsx           # Game night: clock with fixed breaks (mealId)
│   ├── NightSchedule.tsx        # Game night: schedule; host or timekeeper starts the clock or changes it
│   ├── NightRound.tsx           # Game night: countdown and running round
│   ├── NightGame.tsx            # Game night: running game, last hand and chip count
│   ├── NightRulesEditor.tsx     # Game night: round rules (format, time limit, scoring)
│   ├── NightBracket.tsx         # Game night: read-only bracket in knockout seat order
│   ├── NightCountForm.tsx       # Game night: chip count entry, keeps input and tie order in the local state
│   ├── NightScores.tsx          # Game night: team/round scores with normalized team names
│   ├── NightResults.tsx         # Game night: confirmed vs. provisional results
│   ├── NightReplay.tsx          # Game night: replay of finished rounds
│   ├── NightTV.tsx              # Game night on the TV (data checked by nightDisplay.ts)
│   ├── NightPortal.tsx          # Game night host side of the player portal (pairing, reconnect, revoke via nightChannel.ts)
│   ├── NightGuest.tsx           # Game night guest/player view; public displays never fall back to personal controls
│   ├── Toast.tsx                # Lightweight toast notification system (portal-based, auto-dismiss)
│   ├── TournamentStats.tsx      # Live stats bar (players, prizepool, avg BB, time)
│   ├── TournamentSidebar.tsx    # Game-mode sidebar: rebuys/add-ons and payout places
│   ├── TournamentTimeline.tsx   # Timeline modal of the tournament events (start, levels, eliminations, finish)
│   ├── Sparkline.tsx            # Tiny SVG trend line (league/statistics tables)
│   └── modes/                   # Mode container components (extracted from App.tsx)
│       ├── GameModeContainer.tsx         # Game mode orchestrator
│       ├── LeagueModeContainer.tsx       # League mode container
│       ├── SetupModeContainer.tsx        # Setup mode container
│       └── TournamentFinishedContainer.tsx # Tournament finished container
├── domain/                      # Business logic (no React imports)
│   ├── types.ts                 # All TypeScript interfaces and type aliases
│   ├── logic.ts                 # Barrel re-exports from all domain modules
│   ├── helpers.ts               # ID generators, snapSpinnerValue
│   ├── format.ts                # formatTime, formatElapsedTime, getLevelLabel, getBlindsText
│   ├── timer.ts                 # computeRemaining, advanceLevel, previousLevel, resetCurrentLevel
│   ├── blinds.ts                # Blind structure generation, ante calculation, duration estimates
│   ├── players.ts               # Player management, stacks, bubble detection
│   ├── chips.ts                 # Chip denominations, color-up, compatibility checks
│   ├── validation.ts            # Config validation, rebuy/late-reg checks
│   ├── tournament.ts            # Results, payouts, stats, CSV/text export, league standings, mystery bounty; prize pool breakdown (house fee, added money, guarantee)
│   ├── payoutTemplates.ts       # Predefined payout distributions (e.g. Standard 50/30/20, Top-Heavy)
│   ├── settlement.ts            # Settle-up (minimizeTransfers, computeSettlement), payment tracking (due/open/paid)
│   ├── branding.ts              # sanitizeBranding (logo data-URL whitelist), hasSponsorSlide, computeBurnInOffset
│   ├── achievements.ts          # League badges (computePlayerBadges) + nemesis/favourite victim (computeRivalries)
│   ├── directorLock.ts           # Hauptfenster und Seitenlebenszyklus
│   ├── startPlan.ts              # Sitzprüfung, Einzug und Preisplan
│   ├── storage.ts               # Cache-First IndexedDB storage layer, migration, in-memory cache
│   ├── persistence.ts           # Barrel re-export from 5 focused sub-modules (config, templates, history, players, leagues)
│   ├── configPersistence.ts     # Default configs, config parsing, presets, config/settings/checkpoint persistence, wizard
│   ├── templatePersistence.ts   # Tournament template CRUD, JSON file export/import
│   ├── historyPersistence.ts    # Tournament history CRUD, player import from history
│   ├── playerDatabase.ts        # Persistent player name database CRUD, sync from tournaments
│   ├── leaguePersistence.ts     # League CRUD, league config extraction, league JSON export/import
│   ├── league.ts                 # League domain logic — game days, standings, finances, tiebreaker, QR
│   ├── tables.ts                # Multi-table management: seat-level CRUD, distribution, balancing, dissolution, final table merge, per-table dealer
│   ├── series.ts                # Tournament series management: CRUD, 3 ranking modes, standings, text/CSV/JSON export
│   ├── customAudio.ts           # Custom audio file management: upload, mapping to announcements, playback integration
│   ├── pdfExport.ts             # PDF export for tournament results (jsPDF + jspdf-autotable)
│   ├── tournamentEvents.ts       # Tournament event creation, filtering, i18n-aware text formatting
│   ├── toast.ts                  # Toast notification context and hook (useToast)
│   ├── helpContent.ts            # Bilingual help content data — sections, FAQ, keyboard shortcuts
│   ├── whatsNew.ts              # "What's new" entries per version + numeric compareVersions
│   ├── voiceCache.ts            # Voice MP3 offline cache for the active language (audio-index.json, Cache API)
│   ├── displayChannel.ts         # BroadcastChannel communication for TV display window
│   ├── displayLayouts.ts         # Display layout variants (Standard, Compact, Timer-Only, Ultra Large)
│   ├── platform.ts               # Platform detection utility (detectPlatform, detectDesktopOS)
│   ├── presentationApi.ts        # Presentation API progressive enhancement for second-screen
│   ├── remote.ts                # PeerJS-based remote control (host + controller, signaling via PeerJS Cloud)
│   ├── sounds.ts                # Web Audio API sound effects (beeps, victory, bubble, ITM)
│   ├── audioContext.ts          # Shared AudioContext singleton; iOS playback session so the silent switch does not mute announcements
│   ├── audioCategories.ts       # Per-category audio toggles (kept separate to avoid circular imports)
│   ├── speech.ts                # Voice announcements — ElevenLabs MP3 (German) + Web Speech API fallback
│   ├── audioPlayer.ts           # MP3 playback engine — sequential file playback with timeout fallbacks
│   ├── audioService.ts          # AudioService facade — centralized volume/language sync across sound modules
│   ├── undoStack.ts             # Immutable undo/redo stack (UndoStack class, max 30 depth, createUndoSnapshot)
│   ├── icm.ts                   # ICM Calculator — Malmuth-Harville equity (exact ≤10, Monte Carlo >10)
│   ├── interchange.ts           # 7MPX share-link format — encode/decode template/result/league, #7mpx= hash (fflate)
│   ├── cloudExport.ts           # Cloud Export — JSON/CSV/text, Web Share API, File System Access API
│   ├── dataSafety.ts            # Backup bookkeeping + reminder logic, navigator.storage.persist()/estimate()
│   ├── entitlements.ts          # Feature gate / freemium entitlement checks, feature discovery
│   ├── license.ts               # Optional offline P-256 licenses (public key only in the browser build)
│   ├── alertEngine.ts           # User-defined alerts: defaults, text interpolation, when to fire
│   ├── monetizationTelemetry.ts # Telemetry for feature access and trial usage
│   ├── recovery.ts              # Error recovery and fallback strategies
│   └── startValidation.ts       # Pre-tournament start validation
├── hooks/
│   ├── useTimer.ts              # Drift-free timer hook (wall-clock based, 100ms tick)
│   ├── useVoiceAnnouncements.ts # Voice announcement effects (extracted from App.tsx)
│   ├── useGameEvents.ts         # Game event effects: victory, bubble, ITM sounds
│   ├── useKeyboardShortcuts.ts  # Keyboard shortcut handler (extracted from App.tsx)
│   ├── useTournamentActions.ts  # Tournament action callbacks (extracted from App.tsx)
│   ├── useRemoteControl.ts     # Remote control state management hook (PeerJS)
│   ├── useFeatureGate.ts       # Feature gate hook (entitlement checks)
│   ├── usePrintView.ts         # Druckansicht vor dem ersten Seitenabbild
│   ├── useRemoteHostBridge.ts  # Remote host bridge communication
│   ├── useSharedPayloads.ts    # Shared payload management across modes
│   ├── useDisplaySession.ts      # Host-side PeerJS display broadcast to connected peers
│   ├── useTournamentModeTransitions.ts # Tournament mode transition logic
│   ├── useGameComputedState.ts  # Extracted computed game state from App.tsx
│   ├── useModalManager.ts       # Centralized modal state management for game mode
│   ├── useTournamentEventLog.ts # Tournament event log state + effects
│   ├── useCheckpointManager.ts  # Checkpoint auto-save management
│   ├── useDisplayBridge.ts      # Display bridge (BroadcastChannel + PeerJS)
│   ├── useWakeLock.ts           # Wake Lock API wrapper
│   ├── useAudioBlocked.ts       # Detects a suspended/interrupted AudioContext (game-mode notice)
│   ├── useConfirmDialog.ts      # Confirm dialog state management
│   ├── useEntitlements.ts        # Entitlements state + 11 canUse* feature-gate flags
│   ├── useGameUiState.ts         # Game-mode UI state (lastHand, handForHand, dealerBadges, sidePot, tableMoves, addOnEndLevel)
│   ├── useUndoManager.ts         # Undo/Redo stack management (push, undo, redo callbacks)
│   ├── useVoiceCacheWarmup.ts   # Aktualisiert bereits heruntergeladene Sprachpakete der aktiven Sprache
│   ├── useOnlineStatus.ts       # Online/offline detection
│   ├── useAppHeaderCallbacks.ts # Bundles all AppHeader callbacks from App.tsx (incl. validated start)
│   ├── useRefSync.ts            # Ref that always holds the latest value (no stale closures in effects)
│   └── useInstallPrompt.ts      # PWA install prompt
├── theme/                       # Dark/Light mode system
│   ├── index.ts                 # Public re-exports
│   ├── ThemeContext.tsx          # React Context provider, system preference listener, localStorage persistence
│   ├── themeContextValue.ts     # Context value type + ThemeMode type
│   └── useTheme.ts              # Hook: mode, setMode, resolved
├── monitoring/                  # Error tracking
│   ├── policy.ts                # Zentrale Freigabe externer Messungen
│   └── initSentry.ts           # Sentry initialization (idle-loaded in production)
└── i18n/                        # Lightweight custom i18n (no react-i18next)
    ├── index.ts                 # Public re-exports
    ├── LanguageContext.tsx       # React Context provider, localStorage persistence
    ├── languageContextValue.ts  # Context value type
    ├── translations.ts          # DE/EN translation strings (~700 keys per language)
    └── useTranslation.ts        # Hook: t(key, params) + language state

tests/
├── start-plan.test.ts           # Start, Kapazität, Namen, manuelle Preispläne
├── table-safety.test.ts         # Verteilung, Sperren, Auflösung und Finaltisch
├── directorLock.test.ts         # Schreibzugriff und Wiederaufnahme aus dem Browsercache
├── audit-devices.test.ts       # Freigabe, Rollen und Wiederverbindung
├── audit-lifecycle.test.ts     # Turnierabschluss, Liga und Kasse
├── audit-storage.test.ts       # Datenimport und Speicherfehler
├── interchange.test.ts         # Tests zum Austauschformat 7MPX
├── hardening.test.tsx          # reliability/data-safety tests (timer overrun, resume clock, backup reminder, history compaction, checkpoint flush, header start)
├── usability.test.tsx          # usability/a11y tests (shortcut guards, ±1 min, setup tabs, sound test, header ⋯ menu)
├── money.test.ts               # prize pool breakdown, bounty fee in balances, settle-up, payment tracking
├── money-ui.test.tsx           # UI tests: SettlementPanel, PlayerPanel cash box, PayoutEditor house fee
├── league-helpers.test.ts      # drop results, qualification, badges/rivals, eliminatedBy, branding, name list, stack split, final-table redraw
├── league-helpers-ui.test.tsx  # UI tests: TV branding/sponsor slide, paste list, Q badge
├── voice-cache.test.ts         # audio index validation, per-language warm-up, refresh on change, first visit, offline
├── league-live.test.ts          # live league table tests (buildLiveGameDay, computeLiveLeagueStandings, season scope)
├── league-live-ui.test.tsx      # LeagueLiveTable / RankChangeBadge / TV LeagueScreen live tests
├── domain-*.test.ts             # unit tests for domain logic + PeerJS remote control + undo/redo + ICM + cloud export + series + prizepool + side-pots + license + payout rounding
├── acceptance.test.ts          # Turnierproben bis zur gespeicherten Auszahlung
├── components.test.tsx          # UI component tests (NumberStepper, CollapsibleSection, PrintView, CallTheClock, BubbleIndicator, RebuyStatus, ChevronIcon, CollapsibleSubSection, LanguageSwitcher, ThemeSwitcher, ErrorBoundary, useTimer, useConfirmDialog, LoadingFallback, ConfigEditor, SettingsPanel, PlayerPanel, TournamentLog)
├── edge-cases.test.ts           # edge case tests (timer, blinds, players, multi-table, format, tournament, validation, helpers)
├── events.test.ts               # tournament event creation, filtering, i18n formatting tests
├── integration.test.ts          # cross-module integration tests (checkpoint, timer, config compat, tournament flow, league, audio)
├── tournamentActions.test.tsx   # useTournamentActions hook tests
├── sound-speech.test.ts         # sound effects + speech announcement + AudioBuffer cache tests
├── league-advanced.test.ts      # league advanced tests (tiebreaker, ELO, weighted points, H2H, extended standings)
├── controls.test.tsx            # Controls component tests (buttons, icon buttons, ARIA, details toggle, break controls)
├── hooks.test.tsx               # useKeyboardShortcuts + useGameEvents tests
├── persistence.test.ts          # config/settings/checkpoint save/load round-trips
├── i18n.test.ts                 # i18n key parity, parameters, placeholder consistency, quality
├── display-channel.test.ts      # BroadcastChannel serialization + communication tests
├── hooks-phase1.test.tsx        # useVoiceAnnouncements + phase transition hook tests
├── alertEngine.test.ts          # alert engine tests (createDefaultAlert, interpolateAlertText, shouldFireAlert)
├── entitlements.test.ts         # feature gate / entitlement tests
├── startValidation.test.ts      # pre-tournament start validation tests (collectStartErrors)
├── a11y.test.tsx                # automated WCAG accessibility tests (axe-core)
├── toast.test.ts                # toast notification system tests
├── monetizationTelemetry.test.ts # monetization telemetry tests
├── recovery.test.ts             # error recovery tests
└── setup.ts                     # Test setup: jest-dom matchers, matchMedia mock, fake-indexeddb

public/
├── brand-mark.svg               # Website mark used by BrandLogo
├── favicon.svg, favicon.ico, icon.png, apple-touch-icon.png
├── fonts/                       # Local WOFF2 families
├── table-night.webp             # Shared mountain panorama
├── pwa-192x192.png              # PWA icon 192×192
├── pwa-512x512.png              # PWA icon 512×512
└── pwa-512x512-maskable.png     # Extra padding for OS masks
```

## Architecture & Patterns

### State Management
- **App.tsx** owns all tournament state (config, settings, mode) via `useState`
- **useTimer** hook manages timer state with drift-free wall-clock computation
- **Props drilling** for passing state and callbacks to child components; large components use **grouped prop objects** (e.g., `GameModeContainer` receives `state: GameModeState`, `ui: GameModeUiState`, `actions: GameModeActions` instead of 51 flat props)
- **React Context** for i18n (language selection) and theme (dark/light mode)
- **Storage**: Cache-First IndexedDB architecture (see Storage Architecture below). Simple values remain in localStorage: `poker-timer-theme`, `poker-timer-language`, `poker-timer-accent`, `poker-timer-bg`, `poker-timer-wizard-completed`, `poker-timer-migrated`

### Component Conventions
- Functional components with hooks only (no class components)
- Props interface defined as `Props` type above each component
- Destructured props in function signature: `export function Foo({ bar, baz }: Props)`
- Single named export per file (no default exports)
- `useCallback` for stable handler references, `useMemo` for derived values

### Domain Logic Separation
- `src/domain/` contains pure business logic with no React dependencies
- `src/domain/types.ts` — all shared types (`Level`, `TournamentConfig`, `Player`, `Settings`, `TimerState`, `League`, `PointSystem`, `LeagueStanding`, etc.)
- `src/domain/logic.ts` — barrel re-export file; Auswahl der fachlichen Module
  - `storage.ts` (IndexedDB cache layer, migration), `helpers.ts` (ID generators, spinner rounding), `format.ts` (time/level formatting), `timer.ts` (level navigation, elapsed time), `blinds.ts` (blind generation, ante calculation), `players.ts` (player management, stacks, bubble), `chips.ts` (chip denominations, color-up), `validation.ts` (config validation, rebuy/late-reg checks), `tournament.ts` (results, payouts, stats, export, league standings, mystery bounty), `persistence.ts` (config parsing, templates, player database, league management, wizard), `tables.ts` (multi-table management, balancing, final table merge), `undoStack.ts` (undo/redo snapshots), `icm.ts` (ICM equity calculation), `cloudExport.ts` (unified export), `audioService.ts` (audio facade)
- Importe der Fachlogik laufen bevorzugt über `domain/logic.ts`. Die Speicher- und Protokollmodule haben auch direkte Nutzer.

### Speicherarchitektur (8.0.0)
- **Cache-First**: In-memory cache populated from IndexedDB on app start (~50ms)
- **Reads**: Synchronous from cache — `getCached('history')`, `getCached('config')`, etc.
- **Writes** Eine gemeinsame Warteschlange serialisiert normale Schreibvorgänge und Transaktionen. Änderungen an Sammlungen werden bei einem Abschluss anhand stabiler IDs geschrieben.
- **Init** React startet erst nach dem Einlesen. Eigene Audiodateien werden beim Start über Schlüssel erfasst, die Daten bei Benutzung nachgeladen.
- **Migration** Dreizehn JSON-Bereiche können aus localStorage übernommen werden. Die Markierung folgt dem Commit. Fehler bleiben sichtbar.
- **Fallback** Bei fehlender IndexedDB lokaler JSON-Ersatz ohne Audio-Binärdateien. Wiederherstellung ist gesperrt. Spätere Ersatzdaten werden separat angeboten.
- **IndexedDB schema** (`poker-timer-db`, v5) — 5 singleton stores (config, settings, checkpoint, night, chipCases) + 9 collection stores (templates, history, players, leagues, gameDays, events, series, customAudio, audioMappings — keyPath: `id`)
- **localStorage retains**: `poker-timer-theme`, `poker-timer-language`, `poker-timer-accent`, `poker-timer-bg`, `poker-timer-wizard-completed`, `poker-timer-migrated`

### i18n
- Two languages: German (DE, default) and English (EN)
- `useTranslation()` hook returns `{ t, language, setLanguage }`
- `t('key')` or `t('key', { n: 5 })` for parameterized strings (template vars: `{n}`, `{place}`, etc.)
- All user-facing strings must go through `t()` — no hardcoded UI text

### Feature Gating & Entitlements (v6.9.8)
- **3-Tier Model**: `free` → `premium` → `pro` (defined in `entitlements.ts`)
- **Default tier** Standard ist `premium`. Der UI-Start verwendet die Build-Vorgabe und prüft eine gespeicherte Lizenz kryptografisch.
- **12 Premium features**: `tvDisplay`, `remoteControl`, `league`, `multiTable`, `sidePot`, `customAccent`, `customBackground`, `customLayout`, `customAudio`, `pdfExport`, `series`, `icmCalculator` — all gated via `isFeatureAvailable(feature, entitlements)`
- **Gate checks in App.tsx**: `canUseTVDisplay`, `canUseRemoteControl`, `canUseLeagueMode`, `canUseMultiTable`, `canUseSidePot`, `canUseCustomAccent`, `canUseCustomBackground`, `canUseCustomLayout`, `canUseCustomAudio`, `canUseSeries`, `canUseIcm` — `useMemo` based on entitlements
- **Gate UI flow**: Button click → `canUse*` check → if false: `openFeatureGate(feature)` shows `FeatureGateModal` → "Upgrade" opens `LicenseActivation` modal → if true: normal action
- **Gate prop threading**: App.tsx → SetupModeContainer → SetupPage (multiTable); App.tsx → GameModeContainer → PlayerPanel (sidePot); App.tsx → GameModeContainer → SettingsPanel (customAccent/Background/Layout); GameModeContainer safety-guards MultiTablePanel render
- **License Key System** Optionale ECDSA-P-256-Signaturen. Die Web-App erhält ausschließlich den öffentlichen Schlüssel. Die lokale Produktstufe ist keine serverseitige Autorisierung.
- **Free tier defaults**: Emerald accent only, none/felt-green backgrounds, standard display layout. All 5 core features (TV, Remote, Liga, Multi-Table, Side-Pot) gated. Custom Audio, Series, ICM gated
- **Usage Telemetry**: `trackFeatureUsed(feature, context)` called at premium feature usage points
- **Session Telemetry**: `trackSessionStarted()` called once per page load in `main.tsx`
- **Pro tier** (future): cloud backup, team roles, multi-event — would require a backend (the unused `proBlueprint.ts` type sketch was removed in v7.8.0)

### Styling
- Tailwind utility classes + custom `@keyframes` and `@utility` in `index.css` — no CSS modules, no CSS-in-JS
- **Dark/Light mode**: `@custom-variant dark (&:is(.dark *))` in `index.css`; class-based via `.dark` on `<html>`; every component uses `dark:` variants (e.g., `bg-gray-100/80 dark:bg-gray-800/40`)
- Light theme: `#f9fafb` body, `#111827` text. Dark theme: `#0a0a0f` body with subtle emerald radial-gradient, `#e5e7eb` text
- CSS custom properties: `--timer-glow-color` / `--timer-glow-color-strong` for theme-aware animation colors
- Color palette: accent color (active/success, user-selectable), amber (breaks/warnings), red (danger/elimination)
- Glassmorphism: `backdrop-blur-sm`, soft shadows (`shadow-lg shadow-gray-300/30 dark:shadow-black/20`), semi-transparent backgrounds
- Buttons: `bg-gradient-to-b` for tactile feel, `active:scale-[0.97]` feedback, `shadow-lg` depth
- Animations: `animate-fade-in` (content), `animate-timer-glow` (running timer), `animate-countdown-pulse`, `animate-scale-in` (modals), `animate-bubble-pulse`/`animate-itm-flash`/`animate-addon-pulse`
- Design system hierarchy: Rounding (`rounded-2xl` > `rounded-xl` > `rounded-lg` > `rounded-md`), borders (`border-gray-200 dark:border-gray-700/40` standard), focus (`ring-2 ring-emerald-500/25`)
- Inputs: Global pattern — `bg-white dark:bg-gray-800/80`, `border-gray-300 dark:border-gray-700/60`, `focus:ring-2 focus:ring-emerald-500/25`, `rounded-lg`
- NumberStepper: Custom `+`/`-` buttons with long-press support (400ms delay, 100ms repeat), replaces native number input spinners
- Scrub slider: Custom `ScrubSlider` component in `TimerDisplay.tsx` — mirrors progress bar styling (emerald/amber gradient, glow thumb, pointer events for drag)
- Responsive: mobile-first, `sm:` and `lg:` breakpoints, flex layouts
- No component library (fully custom UI)

## Naming Conventions

| Category | Convention | Example |
|----------|-----------|---------|
| Components | PascalCase | `TimerDisplay`, `PlayerPanel` |
| Functions | camelCase | `computeRemaining`, `validateConfig` |
| Types/Interfaces | PascalCase | `TournamentConfig`, `TimerState` |
| Files | Match export name | `TimerDisplay.tsx`, `logic.ts` |
| Translation keys | dot.separated | `setup.players.title`, `game.timer.paused` |
| localStorage keys | kebab-case | `poker-timer-config` |

## Key Implementation Details

- **Drift-free timer**: Uses `Date.now()` wall-clock timestamps, not interval counters
- **Sound**: Web Audio API oscillators — no external audio files. Sound functions return Promises for precise voice coordination (victory: 1700ms, bubble: 1450ms, ITM: 700ms)
- **Voice announcements**: Triple-fallback system — ElevenLabs pre-recorded MP3s (German: Ava, English: voice `xctasy8XvGp2cVO9HL9k`), HTMLAudioElement fallback, Web Speech API (`speechSynthesis`) as last resort. 295 MP3 files per language in `public/audio/de/` and `public/audio/en/` (590 total). Not precached: `audio-index.json` (emitted by the `audioIndexPlugin` in `vite.config.ts`) lists them, and `voiceCache.ts` / `useVoiceCacheWarmup` refresh the active language after the first manual download in the runtime cache `audio-cache` when idle (version = content hash, refreshed only when files change). `audioPlayer.ts` handles gapless sequential MP3 playback via Web Audio API with trailing-silence trimming, falls back to HTMLAudioElement for maximum browser compatibility; `speech.ts` unified queue supports both `audio` and `speech` items. Manifest-based file lookup (110 blind pairs, 20 ante values, 25 levels, 30 break durations 1–30 min) determines MP3 availability; falls back to Web Speech API for missing files or dynamic content (player names, mystery bounty amounts). `VoiceSwitcher` header toggle (sound-only / voice). Announces: tournament start ("Shuffle up and deal!"), level changes, breaks (start + 30s warning + break over), 5-minute warning, last hand (before break / end of level), bubble, dynamic player count milestones (based on paid places — announces from paidPlaces down to 3 + heads-up), ITM, eliminations, rebuy taken, tournament winner (personalized with name), add-on, rebuy end, color-up (+ next-break warning), timer paused/resumed, mystery bounty draw, call the clock (start + expired), late registration closed, table moves (MP3 intro + speech details), table dissolution (MP3 intro + speech details), final table. Verbal countdown for last 10 seconds (play levels only, beeps during breaks). Sound effects finish before voice starts (delay-based coordination).
- **Keyboard shortcuts** (in App.tsx): Space (play/pause), N (next level), V (previous), R (reset), F (clean view toggle), L (last hand toggle), T (TV display mode toggle), H (hand-for-hand toggle), C (call the clock), Cmd+Z (undo), Cmd+Shift+Z (redo); P in TV mode pauses rotation. Single-key shortcuts can be switched off (`settings.keyboardShortcutsEnabled`) and are ignored while a modal (`aria-modal`) is open, when an interactive element has focus (`isInteractiveTarget`) or on key repeat
- **TV Display Mode**: Dedicated fullscreen overlay (`DisplayMode.tsx`) optimized for projectors/TVs at 3+ meter distance. Split-layout: **Timer always visible** (top ~55% — level label, blinds, countdown, progress bar, next level preview, banners) + **up to ten secondary screens** (bottom ~45% — Players → Stats → Payout → Blind Schedule → Chips → Seating → League → Season highlights → Sponsor → Side-Pots, configurable interval). Player pages list active players first, followed by eliminated players in placement order. Stats screen: prizepool, active players, avg BB, elapsed/remaining, rebuys, add-ons, bounty pool. Payout screen: places with amounts, medal emojis top 3, bubble indicator. Dark background and responsive clock. Use arrows or the keyboard to move between pages. Indicator dots for secondary screens. Exit via T/Escape. Lazy-loaded. 📺 button in header during game mode.
- **Ante calculation**: Two modes — Standard (~12.5% of big blind, rounded to "nice" values) or Big Blind Ante (BBA, ante = big blind). Toggle in setup when ante is enabled. `AnteMode` type in `types.ts`
- **Blind structure generator**: 3 speeds (fast/normal/slow) with distinct BB progressions scaled from 20k reference; chip-aware rounding via `roundToChipMultiple()` when denominations are active
- **Chip management**: Editable color-up schedule with auto-suggestion; color-up events coupled with next break; duplicate color warnings; auto-sort by value
- **Chip-blind compatibility**: `checkBlindChipCompatibility()` detects blind values not expressible with current chip denominations
- **Duration estimates**: Factor in player count to estimate realistic tournament length
- **Import/export**: Full config as JSON with backward compatibility for old formats (integrated into TemplateManager)
- **Tournament templates**: Save/load/delete named configs via localStorage or local JSON files (File System Access API with download fallback)
- **Clean View**: Toggle to hide sidebars (PlayerPanel, LevelPreview, ChipSidebar, MultiTablePanel) and RebuyStatus during game (keyboard: F). GameInfoBar and all Controls remain visible
- **Auto-start on level jump**: Timer automatically starts when pressing Next/Previous level
- **Bubble detection**: `isBubble()` and `isInTheMoney()` based on active players vs paid places; `BubbleIndicator` also shows Add-On announcement banner (amber, center-screen) when rebuy phase ends — with break: shown during break + next level (timer runs); without break: timer pauses automatically for add-on
- **Hand-for-Hand mode**: Manual toggle (keyboard: H) during bubble phase. Activates pause/resume cycle — timer pauses, user clicks "Next Hand" to resume, manually pauses after each hand. Red banner in BubbleIndicator and DisplayMode. Voice announcement on activation. Auto-deactivates when bubble bursts.
- **Stack Tracking**: Optional per-player `chips` field in Player interface. "Initialize stacks" button in PlayerPanel computes starting chips + rebuys + add-ons. Inline number input for editing stacks. Chip Leader badge ("C" amber circle). Auto-adjusts on rebuy/add-on/elimination. `initializePlayerStacks()`, `findChipLeader()`, `computeAverageStackFromPlayers()` in logic.ts.
- **Tournament stats**: Live display of players, prizepool, avg stack in BB, elapsed/remaining time
- **Dark/Light mode**: 3-way toggle (System/Light/Dark) in header; `ThemeProvider` manages mode + system preference listener + `dark` class on `<html>`; `useTheme()` hook; `poker-timer-theme` in localStorage; PWA `theme-color` meta tag updated dynamically
- **Code splitting**: Game-mode components lazy-loaded via `React.lazy()` + `Suspense`; `html-to-image` dynamically imported only when capturing screenshots; main entry ~392 kB before compression plus separate vendor and game chunks
- **SVG Chevrons**: `ChevronIcon` component with CSS rotation animation replaces Unicode triangles for collapsible sections
- **NumberStepper**: Custom `+`/`-` stepper component replaces native number input spinners; long-press support via pointer events (400ms delay, 100ms repeat); optional `snap` function; used across all numeric inputs in setup
- **Screenshot/share**: `html-to-image` (dynamic import) capture → Web Share API (mobile) or PNG download (desktop); theme-aware background color
- **QR-Code und Ergebnislink** Die Ergebnisseite zeigt einen beschrifteten QR-Code zur App auf dem aktuellen Host und Basispfad. Die Kopierfunktion erstellt einen `#7mpx=`-Link ohne die Zahlungsliste. Alte `#r=`-Links lassen sich weiterhin öffnen.
- **PWA**: `vite-plugin-pwa` with auto-update service worker, installable on mobile/desktop
- **Wake Lock**: Screen stays on during active tournament (Wake Lock API, re-acquired on tab focus)
- **Cross-device compatibility**: Safe area insets (notch/gesture-bar), `100dvh` viewport height, `inputmode="numeric"` on all number inputs, webkit fullscreen prefix, localStorage try-catch for private browsing, tablet breakpoint (`md:` at 768px), touch targets ≥32px
- **Progressive disclosure in setup**: `CollapsibleSection` card component wraps each setup section; essential sections (Tournament Basics, Players, Blinds) open by default, optional sections (Chips, Payout, Rebuy/Add-On/Bounty) collapsed with summary text; `CollapsibleSubSection` for nested collapsibles inside cards (BlindGenerator, Level Table); Tournament Name + Buy-In merged into "Turnier-Grundlagen" card; Rebuy/Add-On/Bounty grouped into one card; Summary badges visible as subtitles even on open sections
- **Tournament checkpoint** `TournamentCheckpoint.tournamentId` bleibt beim Fortsetzen stabil. Alle automatischen Schreibpfade stoppen bei Sieg und Deal. Die Zeit läuft nur auf explizite Wahl weiter.
- **Accessibility**: ARIA roles/labels on timer, controls, modals, collapsible sections; `aria-label` on all icon-only buttons (✕, ✓, ▲, ▼, emoji buttons); auto-focus and Escape-to-close on dialogs; `useDialogA11y` hook for consistent dialog behavior; `prefers-reduced-motion` respected
- **Premium UI**: Glassmorphism (`backdrop-blur-sm`, soft shadows), gradient buttons (`bg-gradient-to-b`), custom animations (9 `@keyframes` in `index.css`), tactile feedback (`active:scale-[0.97]`), timer glow (`animate-timer-glow`), dual body gradient, focus glow on all inputs, custom scrub slider matching progress bar, card hover glow, table row hover states
- **Clock display**: Real-time clock in game mode header, updated every 30 seconds via `setInterval`
- **Last Hand**: Toggle button (L key) + amber banner via `BubbleIndicator`, voice announcement via `announceLastHand()` (distinguishes before-break vs end-of-level), auto-reset on level change
- **Dealer auto-rotation**: `advanceDealer()` in logic.ts skips eliminated players with wrap-around; button in PlayerPanel header
- **ErrorBoundary**: React class component in `main.tsx` wrapping entire app; catches lazy-load failures and render errors; hardcoded English fallback UI with reload button
- **Tournament history** IndexedDB speichert Ergebnisse unabhängig von der Anzahl. Ereignisprotokolle der neuesten 100 Ergebnisse bleiben erhalten.
- **Player database**: Persistent player name storage in `poker-timer-players` (localStorage). Auto-save on tournament finish via `syncPlayersToDatabase()`. Autocomplete via native `<datalist>` in PlayerManager. `importPlayersFromHistory()` for one-time migration. Case-insensitive deduplication.
- **Call the Clock**: Shot-clock countdown modal (`CallTheClock.tsx`, lazy-loaded ~2.3 KB). Configurable duration (10–300s, default 30s) via `callTheClockSeconds` in Settings. Wall-clock-based countdown, progress bar, tension beeps in last 10s, auto-close at 0. Keyboard shortcut `C` to toggle. `NumberStepper` config in SettingsPanel. Voice announcements: `announceCallTheClock()` on start, `announceCallTheClockExpired()` on timeout.
- **League Creation Modal**: `LeagueCreationModal.tsx` — opened when clicking "+ New League" in LeagueView. Provides: league name field, flexible point system editor (places 1–N, each with NumberStepper, add/remove), 3 quick presets (Standard: 10-7-5-4-3-2-1, Simple: 5-3-1, Top 10: 10-9-8-7-6-5-4-3-2-1), ranking algorithm toggle (points/ELO/weighted). Full configuration in one place at creation time.
- **League Management**: Multi-league support with point system. `League` type with customizable `PointSystem` (default: 1st→10, 2nd→7, 3rd→5, ..., 7th→1). CRUD in `poker-timer-leagues` (IndexedDB). `LeagueManager.tsx` modal with create/edit/delete, inline point editing, embedded sortable leaderboard. `computeLeagueStandings()` aggregates by normalized player name across league-tagged tournaments. Text export (WhatsApp-friendly) + CSV download. Tournament-to-league assignment via `leagueId` dropdown in Setup. `LeagueSettings.tsx` ⚙️ button also has full point system editor with presets.
- **League Mode (Homegame Liga)**: Third app mode (`'league'`). `GameDay` entity links tournaments to leagues with per-player financials. `league.ts` domain module with pure functions: GameDay CRUD, `computeExtendedStandings()` (aggregates points, costs, payout, netBalance, participationRate, tiebreaker), `applyTiebreaker()` (configurable criteria chain), `computeLeagueFinances()`, `computeLeaguePlayerStats()`. Season support, guest players, point corrections. QR-sharing via `encodeLeagueStandingsForQR()`. LeagueExport v2 includes GameDays. TV display integration via `LeagueScreen` secondary screen.
- **Live League Table** (v7.3.0): While a league-linked tournament runs, `computeLiveLeagueStandings()` (league.ts) adds a provisional game day built by `buildLiveGameDay()` from `config.players`: eliminated players count with their final place, players still in with their guaranteed minimum place (= players left) incl. guaranteed payout; fixed self-bounty only once one player is left; re-entries aggregated like `buildTournamentResult`. `rankChange` compares with the table before the tournament. Scope = active season (`loadLeagueScopeGameDays()`). Once the finished result's game day is saved (`tournamentResultId === finishedResult.id`) the provisional day is dropped — no double counting. Live fields (`liveStatus`, `livePlace`, `livePoints`, `rankChange`) are optional on `ExtendedLeagueStanding`, so they travel through `DisplayStatePayload` to TV window and cross-device displays. UI: 🏆 header button → `LeagueLiveTable` modal (lazy), `LeagueScreen` switches to live columns when live fields are present. `createGameDayFromResult()` now delegates participant mapping to the pure `buildGameDayParticipants()`. LeagueView defaults its season filter to the active season.
- **Player Detail Modal**: Click on player name in LeagueStandingsTable → lazy-loaded `LeaguePlayerDetail.tsx` modal showing per-player stats (points history, place distribution, streaks, form, head-to-head). Uses `computeLeaguePlayerStats()` from league.ts.
- **QR Sharing for League Standings**: `encodeLeagueStandingsForQR()` creates compact `#ls=` hash URL. `decodeLeagueStandingsFromQR()` parses it back. App.tsx handles `#ls=` on startup and shows `SharedLeagueView.tsx` modal (similar to `#r=` for tournament results).
- **Registered Player ID**: `GameDayParticipant.registeredPlayerId` links game day participants to the persistent `RegisteredPlayer` database for stable identity across name changes. Populated in `createGameDayFromResult()` (from App.tsx) and `GameDayEditor.tsx` save handler.
- **Mystery Bounty**: Alternative to fixed bounty — `BountyConfig.type: 'fixed' | 'mystery'`. Configurable pool of random bounty amounts (`mysteryPool: number[]`). `drawMysteryBounty()` randomly draws from pool on elimination. Voice announcement `announceMysteryBounty()` reveals drawn amount. Segmented toggle in BountyEditor with pool editor + presets. Backward-compatible via `parseConfigObject`.
- **Printable blind structure**: `PrintView.tsx` renders print-optimized blind table, chip values, payout, and tournament info. "Print" button in SetupPage triggers `window.print()`. `@media print` CSS hides all UI except print content. Clean black-on-white design.
- **Setup Wizard**: Guided 6-step first-time setup (`SetupWizard.tsx`, ~280 lines). Steps: Welcome → Players → Buy-In → Blind Speed → Tips (Remote, TV, Voice) → Review. Shows only on first visit (`poker-timer-wizard-completed` in localStorage). Generates full config with `defaultConfig`, `generateBlindStructure`, `defaultPlayers`. Skippable. `isWizardCompleted()` / `markWizardCompleted()` in persistence.ts.
- **Help Center** — The lazy-loaded HelpCenter uses 17 searchable guide sections, 55 FAQ entries and 14 shortcuts in each language. Open it from the header or the compact menu.
- **Seating Diagram**: SVG oval poker table in TV Display Mode (`SeatingScreen.tsx`, ~155 lines). Players arranged elliptically around green felt table. Shows active/eliminated status, dealer button (D), chip leader badge (CL). 6th rotating screen in DisplayMode. `viewBox="0 0 1000 600"`, responsive.
- **Multi-Table Support**: `Table` and `TableMove` types in types.ts. `tables.ts` module with pure functions: `createTable()`, `distributePlayersToTables()`, `getActivePlayersPerTable()`, `removePlayerFromTable()`, `findPlayerTable()`, `balanceTables()` (iterative, max ±1 diff), `shouldMergeToFinalTable()`, `mergeToFinalTable()`. `MultiTablePanel.tsx` (lazy-loaded) shows table list, balance button, move announcements. Setup: CollapsibleSection with table count/seats config, distribute button. Auto-detect final table on elimination. Voice: `announceTableMove()` and `announceFinalTable()` via Web Speech API. `parseConfigObject()` handles backward-compat (undefined if missing).
- **Tournament Presets**: 3 built-in tournament profiles ("Quick Cash Game", "Standard Home Game", "Deep Stack Tournament") for instant start. `getBuiltInPresets()` in persistence.ts. Preset buttons on SetupPage.
- **Side-Pot Calculator**: `computeSidePots()` in tournament.ts calculates main/side pots from all-in stacks. `SidePotCalculator.tsx` modal with player stack input and result table. Accessible from PlayerPanel header.
- **Ticker Banner**: Scrolling info bar at bottom of TV Display Mode. Shows rotating tournament info (next level, avg stack, player count, prizepool). Pure CSS animation (`animate-ticker-scroll`).
- **Custom Accent Color**: 6 selectable accent colors (emerald, blue, purple, red, amber, cyan). CSS custom properties (`--accent-500/600/400/700/900/ring/glow/glow-strong`). Picker in SettingsPanel. `AccentColor` type in types.ts. All components fully migrated from hardcoded `emerald-*` classes to `var(--accent-*)` — via inline styles, `color-mix()` for semi-transparent variants, 3 CSS `@utility` classes (`btn-accent-gradient`, `bg-accent-700`, `bg-accent-800`) for common button patterns, and Tailwind arbitrary values (`hover:border-[var(--accent-600)]`) for hover states.
- **Background Patterns**: 9 selectable CSS gradient backgrounds (none, felt-green, felt-blue, felt-red, casino, dark-wood, abstract, midnight, sunset). `--bg-pattern` CSS custom property. Picker in SettingsPanel. `BackgroundImage` type in types.ts.
- **Display Layout Variants**: 4 TV display layouts — Standard (55/45 split), Compact (40/60, more info), Timer-Only (100/0, no secondary), Ultra Large (70/30, oversized timer). `displayLayouts.ts` with `LayoutConfig` interface, `getLayoutConfig()`, `DISPLAY_LAYOUTS`. DisplayMode.tsx parameterized with dynamic flex, clamp-based font scales, visibility flags. Layout picker in SettingsPanel.
- **Platform Detection**: `platform.ts` with `detectPlatform()` (android/ios/desktop) and `detectDesktopOS()` (macos/windows/chromeos/linux). Extracted from PWAInstallGuide, shared with ShareHub for platform-aware wireless guides.
- **Presentation API**: `presentationApi.ts` — progressive enhancement for browser second-screen API. `isPresentationApiAvailable()` capability check. Button in ShareHub only visible in Chrome/Edge. Opens display URL on external screen.
- **Blinds by End Time**: `generateBlindsByEndTime()` in blinds.ts generates blind structure targeting a specific tournament duration. Tab in BlindGenerator with time picker + live preview.
- **Re-Entry Mode**: Players can re-enter after elimination (new ID, same person). `reEnterPlayer()` in players.ts. `reEntryEnabled/maxReEntries` in RebuyConfig. Re-entry button on eliminated players. Auto-seat at smallest table.
- **Seat Locking**: Lock individual seats at multi-table setup. `Seat.locked` property. `toggleSeatLock()` in tables.ts. Locked seats skipped during distribution and balancing.
- **Druckbare Ergebnisse**: Tournament results printable from TournamentFinished screen via PrintView.
- **Remote Control (PeerJS)** WebRTC-Datenkanal mit geprüfter Einmal-Einladung für Steuerung, Zuschauer, Kasse oder TV. Der Host bestätigt vor dem ersten Zustand und prüft jede Aktion.
- **Ablauf** `useKeyboardShortcuts` prüft Tastenkombinationen und Fokus. `useTournamentActions` verarbeitet Spielaktionen und übergibt Ereignisse an das Protokoll.
- **Komponententests** Die Datei `tests/components.test.tsx` prüft die Bedienung und Darstellung mit Testing Library. Die aktuellen Fallzahlen stehen im Projektbaum.
- **Offline-Betrieb** Timer und Turnierverwaltung stehen nach erfolgreichem Caching offline zur Verfügung. PeerJS braucht für die Kopplung externer Geräte einen Signalisierungsdienst. Sprachpakete lassen sich unter Datensicherung herunterladen und reparieren.
- **Tournament Series**: `TournamentSeries` type with `SeriesRankingMode` (`'points' | 'bestN' | 'average'`). `series.ts` module (~283 lines): CRUD, `computeSeriesStandings()`, text/CSV/JSON export. `SeriesManager.tsx` modal (~590 lines, lazy-loaded) for create/edit/delete, standings table, ranking mode selection. Linked to tournaments via `seriesId`. Accessible via "Serien" button in AppHeader.
- **Extended League Rankings**: 3 algorithms in `league.ts`: Standard points, ELO rating (`computeEloRatings()` with configurable `EloConfig`), weighted points with decay (`computeWeightedPoints()` with `WeightedPointsConfig`). `RankingAlgorithm` type. `computeHeadToHeadMatrix()` for NxN win-loss records. `HeadToHeadMatrix.tsx` heatmap component (~149 lines). Minimum participation threshold with dimming in standings. `LeagueSettings.tsx` extended with ranking config UI.
- **Custom Audio**: `customAudio.ts` (~150 lines): Upload audio files (MP3/WAV/OGG/AAC, max 5 MB) as `CustomAudioFile` (ArrayBuffer in IndexedDB). Map files to 36 `AnnouncementKey`s via `CustomAudioMapping`. `CustomAudioEditor.tsx` (~390 lines, lazy-loaded) with drag-and-drop upload, file list, announcement mapping. 3 new IndexedDB stores: `series`, `customAudio`, `audioMappings`.
- **PDF Export**: `pdfExport.ts` (~166 lines): `exportTournamentResultAsPdf()` generates professional PDF with header, standings table, tournament info. Dependencies: `jspdf` + `jspdf-autotable`.
- **Duration Prognosis**: `estimateTournamentDuration()` in blinds.ts estimates total tournament duration based on player count, blind structure, rebuy/addon probabilities. Displayed in TournamentStats and TV StatsScreen.
- **Sitzungsdauer** Die Freigaben gelten für die laufende Sitzung. Nach dem Neuladen des Hauptgeräts oder dem Start eines neuen Turniers ist eine neue Einladung nötig. Bei einer kurzen Unterbrechung kann sich ein bereits bestätigtes Gerät erneut verbinden.
- **Cross-Device Display** TV verwendet den authentifizierten Client. Die TV-Tabelle enthält keine individuellen Bilanzen. Ein eigener BroadcastChannel bedient das lokale Fenster.
- **Teilen** Die Ansicht `ShareHub.tsx` bietet lokale Anzeigefenster, Vollbild und die Freigabe externer Geräte. Der QR-Code gilt für ein Gerät und höchstens zehn Minuten.
- **Undo/Redo System**: Full snapshot-based undo/redo for all tournament actions (eliminate, rebuy, add-on, reinstate, dealer, late reg, re-entry, stacks). `UndoStack` class in `undoStack.ts` (immutable, max 30 depth). `createUndoSnapshot()` captures players + tables + config state. Keyboard: Cmd+Z (undo) / Cmd+Shift+Z (redo). Buttons in Controls component with action labels. 20 translation keys.
- **ICM Calculator**: Independent Chip Model equity calculation. `icm.ts` implements Malmuth-Harville algorithm — exact recursive permutation for ≤10 players, Monte Carlo simulation (10K iterations) for >10. `IcmCalculator.tsx` modal accessible from game mode sidebar. Lazy-loaded.
- **Deal-Making / Chop Calculator**: 3 methods in `dealMaking.ts`: `computeEvenChop()` (equal split), `computeChipChop()` (stack-proportional), `computeIcmChop()` (ICM equity via Malmuth-Harville). `DealMaker.tsx` lazy-loaded modal in PlayerPanel (2–6 active players). NumberStepper for manual payout adjustment with sum validation. `acceptDeal` action stores agreed payouts as `Player.dealPayout`, eliminates all deal players with shared placements (equal payouts → same place, e.g. all place 1), creates `deal_accepted` tournament event. `dealApplied` flag in TournamentResult auto-detected from events. `buildTournamentResult` uses `dealPayout` instead of computed payouts when present. TournamentFinished shows deal banner (🤝) with method subtitle instead of winner celebration, deal participants with amounts in badges, and full standings with deal players at top followed by previously eliminated players.
- **Liga Trend-Charts**: `LeagueCharts.tsx` — lightweight SVG line charts (no external charting library). 3 chart types: cumulative points, placement progression (inverted Y), cumulative financial balance. Per-player data via `computeLeaguePlayerStats()`. 10-color palette, player toggle buttons (default: top 5), responsive `viewBox`. Lazy-loaded as 5th tab in LeagueView. Requires ≥2 game days.
- **Point-System-Validierung**: `validatePointSystem()` in `league.ts` — sanitizes PointSystem input: filters invalid entries (negative places, NaN/Infinity points, negative points), deduplicates by place, sorts ascending, falls back to default 7-place system if empty/null/undefined.
- **Cloud Export**: Unified export module `cloudExport.ts` — JSON/CSV/text formats, Web Share API for mobile, File System Access API for desktop save dialogs, Blob download fallback.
- **Gerätefreigabe** Der Host bestätigt jedes Gerät in der Freigabeansicht. Die Zahl der Steuergeräte ist auf vier und die Zahl der Displays auf acht begrenzt.
- **AudioService Facade**: Centralized `audioService.ts` syncs master volume and language across `sounds.ts`, `audioPlayer.ts`, `speech.ts`. Single point for audio configuration changes.
- **App.tsx State Extraction**: 8 new hooks extracted from App.tsx reducing complexity: `useGameComputedState`, `useTournamentEventLog`, `useCheckpointManager`, `useDisplayBridge`, `useWakeLock`, `useConfirmDialog`, `useOnlineStatus`, `useInstallPrompt`.
- **Checkpoint Schema Versioning**: Version field in checkpoint for forward compatibility.
- **Conversion Telemetry** Lokale Zähler und nur auf Vercel optionale Messereignisse. Fehlerberichte übertragen nur technische Positions- und Builddaten.

## Testing

- `e2e/local-director.spec.ts` prüft Schnellstart und Bedienung bei sieben Bildschirmgrößen sowie Fokus, Namensvorschau, manuelle Zeitkorrektur, getrennte Fenster, Schutz eines Spielstands und Wiederholen nach Schreibabbruch. `e2e/pwa.spec.ts` umfasst den vollständigen Spielabend ohne Netz bis zur Historie. `e2e/display-modes.spec.ts` prüft lokales TV und den ausdrücklichen Start der Online-Kopplung mit simuliertem Signalisierungsdienst. `e2e/data-safety.spec.ts` prüft auch blockierte Downloads.

- **1896 tests** across 83 test files + 1 setup file (+ 185 Playwright E2E tests in `e2e/`, incl. `navigation.spec.ts`: header ⋯ menu not covered by sticky content; `a11y.spec.ts`: axe WCAG 2.1 AA for setup, game, settings, league and the 390 px phone layout)
- Die Testdateien mit ihren Fallzahlen stehen oben im Projektbaum.
- Use Vitest with globals mode (`describe`, `it`, `expect` available without imports)
- Run `npm run test` before committing — CI will fail on test failures
- When modifying `logic.ts`, add or update corresponding tests
- All domain module functions (225+) have test coverage
- Integration tests cover cross-module flows: checkpoint round-trip, timer lifecycle, config backward compat, tournament flow
- No snapshot tests. Playwright E2E specs live in `e2e/` (Chromium locally; Chromium + WebKit via `e2e-cross` in CI)
