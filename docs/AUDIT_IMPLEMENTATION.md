# Umsetzung des Audits für 7Mountain Poker 7.23.0

22. Dezember 2026 · Ausgangspunkt 7.22.0, Commit `2e9b656` · lokaler Arbeitsstand auf `codex/audit-7-23`

Alle drei als hoch eingestuften Fehler aus `docs/AUDIT_REPORT.md` sind behoben. Von 20 Befunden sind 17 umgesetzt und drei teilweise umgesetzt. Der Bericht nannte keinen kritischen Befund. Es gab weder ein Deployment noch einen Eingriff in produktive Turnierdaten.

## Priorisierung und Abhängigkeiten

1. **Turnier schützen.** Ausscheiden und Abschluss trennen, Tonwahl erhalten und die tatsächliche Spielzeit zur gemeinsamen Grundlage für Rebuys, Speicherung und Historie machen.
2. **Folgefehler vermeiden.** Eingaben vor der Vorschau prüfen, Preise und Rückgaben richtig zuordnen, Wiederaufnahme und Prognose aus derselben Uhr ableiten.
3. **Bedienung und Offlinebetrieb prüfen.** Helles Design tatsächlich aktivieren, Datenflüsse erklären und Cache sowie Offline-Prüfliste gemeinsam ändern.
4. **Gezielt erweitern.** Auf der korrigierten Uhr aufbauend spätere Blinds editierbar machen. Dialoge und Tests nach Verantwortlichkeit aufteilen. Korrekturen und Erweiterung liegen im selben Arbeitsstand. Es wurde keine Version ausgeliefert.

## Abgleich der Befunde

Dateien sind jeweils in Auswahl genannt. Komponenten liegen in `src/components/`, Hooks in `src/hooks/`, Fachlogik in `src/domain/`. Die zweisprachigen Texte stehen in `src/i18n/translations.ts`.

| Befund | Bewertung und Maßnahme | Dateien | Status |
|---|---|---|---|
| F1 · Hoch · Doppeltipp und sofortiger Abschluss | Bestätigt. Beide Spielerlisten sperren „Raus“ für 600 ms. Die Turnierleitung bestätigt Platz 1 und 2 am Hauptgerät oder nimmt den Vorschlag zurück. Auch die Bestätigung ist anfangs gesperrt. Erst danach folgen Losziehung, Ergebnis und Ligaspieltag. Damit entfällt eine fehleranfällige Rückabwicklung bereits verbuchter Daten. | `PlayerPanel.tsx`, `RemoteControl.tsx`, `useEliminationLock.ts`, `useTournamentActions.ts`, `FinalEliminationDialog.tsx` | umgesetzt |
| F2 · Hoch · Fernbedienung vertauscht Ton und Sprache | Drei von vier Ausgangslagen scheiterten im neuen Test. Stummschalten merkt sich die Kombination und stoppt die Ansage. Ohne frühere Auswahl aktiviert der erste Tastendruck nur den Ton. Der Hinweis auf das Erreichen der Geldränge verschwindet auch nach einem Tonwechsel. | `audioService.ts`, `useRemoteHostBridge.ts`, `useVoiceAnnouncements.ts`, `useGameEvents.ts`, `types.ts` | umgesetzt |
| F3 · Hoch · Übersprungene Level zählen als Spielzeit | Bestätigt. Laufende Sekunden einschließlich laufender Turnierpausen werden mit der Restzeit im selben Moment erfasst. Angehaltene Zeit, Sprünge und manuelle Korrekturen verändern den Zähler nicht. Für alte Spielstände dient die frühere Schätzung einmalig als Startwert. | `timer.ts`, `useTimer.ts`, `useCheckpointManager.ts`, `useGameComputedState.ts`, `configPersistence.ts` | umgesetzt |
| F4 · Mittel · Deal trotz fehlender Stacks | Bestätigt. ICM und Chip Chop nennen fehlende oder ungültige Stacks und bleiben gesperrt. Gleichteilung benötigt keine Chipzahlen. Vergebene Preise bleiben reserviert. Der Rechentest mit 0, 5.000 und 1.000 Chips ergibt 16,00 / 37,33 / 26,67 Euro. Gleichzeitige Nullstände teilen die verbleibenden Plätze. | `DealMaker.tsx`, `IcmCalculator.tsx`, `icm.ts`, `dealMaking.ts` | umgesetzt |
| F5 · Mittel · Fehlerhafte Vorlagen bringen Ansichten zum Absturz | Bestätigt. Gemeinsame Typ- und Werteprüfungen für Level, Chips, Auszahlungen, Rebuy, Add-on und Tische. Ungültige Links und Dateien scheitern vor der Vorschau. Alte Sitzpläne, leere Namensfelder und Dezimalminuten bleiben lesbar. Die Grenze von 200 Abschnitten gilt für externe Vorlagen. Lokale Spielstände bleiben vollständig. 7MPX bleibt bei v1. | `configValidation.ts`, `configPersistence.ts`, `importValidation.ts`, `interchange.ts`, `templatePersistence.ts`, `TemplateManager.tsx`, `ConfigEditor.tsx`, `RebuyEditor.tsx` | umgesetzt |
| F6 · Mittel · „Einstellungen“ beendet die Runde | Bestätigt. „← Zum Setup“ bzw. „← To setup“ führt zur Rückfrage. Das Zahnrad öffnet die Einstellungen. | `AppHeader.tsx`, `translations.ts` | umgesetzt |
| F7 · Mittel · Helle Kontraste und irreführender Test | Fehler im tatsächlich hellen Setup mit axe reproduziert. Texte in Übersicht und Audiobereich abgedunkelt. Tests setzen die App-Präferenz und prüfen die HTML-Klasse sowie die Auswahl nach Neuladen. Dunkel bleibt die Vorgabe. „System“ bleibt wählbar. | `SetupTabReview.tsx`, `SetupAudioSection.tsx`, `e2e/a11y.spec.ts`, `e2e/display-modes.spec.ts` | umgesetzt |
| F8 · Mittel · Abweichende Restzeiten | Unterschiedliche Modelle bestätigt. Setup, Spiel und TV verwenden dieselbe Blindschwelle. Im Spiel zählen aktive Personen und Durchschnittsstack einschließlich umverteilter und hinzugekaufter Chips. Historische Vergleiche sind gesondert bezeichnet. Ohne zwei Teilnehmer entfällt die Schätzung in der Startübersicht. | `blinds.ts`, `SetupTabBasis.tsx`, `SetupTabReview.tsx`, `TournamentStats.tsx`, `display/StatsScreen.tsx`, `modes/GameModeContainer.tsx` | umgesetzt |
| F9 · Mittel · Datenschutzhinweise widersprechen sich | Die [externe Erklärung](https://7mountain-poker.vercel.app/datenschutz) nennt Analytics und unterschiedliche Stände. Das Setup erklärt nun Hosting, lokale Daten, Links, Rollen, Verbindung und die im jeweiligen Build aktivierte Messung. Die externe Seite liegt außerhalb dieses Projekts. Ihre redaktionelle Korrektur und rechtliche Prüfung bleiben offen. | `SetupTabReview.tsx`, `translations.ts`, `src/monitoring/policy.ts` (geprüft) | teilweise umgesetzt |
| F10 · Mittel · Unnötige Offline-Dateien | Bestätigt. Der Build ermittelt anhand der Module getrennt ladbare PDF-Hilfspakete und deaktivierte Messdienste. Statische Abhängigkeiten bleiben erhalten. Workbox und Offline-Index verwenden dieselbe Auswahl. PDF-Export ohne Netz geprüft. | `vite.config.ts`, `e2e/audit.spec.ts`, `e2e/pwa.spec.ts` | umgesetzt |
| F11 · Mittel · Zu viel Verantwortung in App.tsx | Bestätigt. Sieben Dialoge und die Versionshinweise ausgelagert und das Add-on-Fenster aus dem Timer abgeleitet. `App.tsx` sank von 1.442 auf 1.298 Zeilen. Die vorhandenen TV- und Fernbedienungshooks bleiben angebunden. Weitere Entkopplung bei Änderungen der jeweiligen Schnittstelle. | `App.tsx`, `GameDialogs.tsx`, `WhatsNewDialog.tsx`, `useGameUiState.ts` | teilweise umgesetzt |
| F12 · Mittel · Wiederaufnahme übergeht Add-on | Bestätigt. Laufende und wiederhergestellte Uhr beachten dieselbe Levelgrenze, planmäßige Pausen und die Einstellung für automatischen Wechsel. Bei Zeitlimits verhindert der gespeicherte Spielzeitstand zu Levelbeginn, dass sich das Fenster in einem späteren Level erneut öffnet. | `timer.ts`, `useTournamentModeTransitions.ts`, `useGameComputedState.ts`, `useCheckpointManager.ts` | umgesetzt |
| F13 · Niedrig · Navigation startet pausierte Uhr | Bestätigt. Vor und zurück erhalten die Pause. „Weiter“ aus dem anfänglichen Stopp startet weiterhin die Uhr. | `useTimer.ts` | umgesetzt |
| F14 · Niedrig · Doppelte Side Pots und Überhang | Bestätigt. Gleiche Gewinnberechtigungen werden zusammengefasst. Ein nicht mitgegangener Einsatz geht automatisch zurück und erscheint auch auf TV und Zwischenablage. | `tournament.ts`, `SidePotCalculator.tsx`, `display/SidePotScreen.tsx` | umgesetzt |
| F15 · Niedrig · Neustart löscht Zahlungen | Bestätigt. Dialog nennt Anzahl der Buchungen einschließlich Stornos und Nettosaldo. Ändert sich das Journal während der Rückfrage, wird der Neustart abgebrochen. | `useTournamentModeTransitions.ts`, `translations.ts` | umgesetzt |
| F16 · Niedrig · Pages lässt Einbettung zu | Im eingebetteten Fenster startet weder Spiel noch Kopplung oder Service Worker. Die lokale Prüfung erhält beide Hostingziele. Auf Vercel bleibt der stärkere HTTP-Schutz bestehen. Der Skriptschutz setzt erst nach dem Laden ein. | `src/main.tsx`, `vercel.json` (geprüft), `e2e/audit.spec.ts` | umgesetzt |
| F17 · Niedrig · Tonwahl nur farblich erkennbar | Bestätigt. `aria-pressed` zeigt die tatsächliche Auswahl. Bei Stummschaltung sind beide Ausgaben aus. | `VoiceSwitcher.tsx`, `RemoteControl.tsx` | umgesetzt |
| F18 · Niedrig · Datumswechsel nach UTC | Bestätigt. Lokale Kalendertage für Spieltage und Saisonvorgaben. Absolute Zeitstempel bleiben in UTC. | `format.ts`, `league.ts`, `GameDayEditor.tsx`, `LeagueSettings.tsx`, `LeagueView.tsx`, `SeriesManager.tsx` | umgesetzt |
| F19 · Niedrig · 36 Exporte ohne direkten App-Aufruf | Davon sind 27 in Tests verwendet. Drei ungenutzte interne Funktionen entfernt, Side-Pot-Berechnung vereinheitlicht. Testzugänge, dokumentierte Schnittstellen und die optionale Lizenzvariante bleiben erhalten. Eine pauschale Löschung gefährdet unterstützte Builds. | `storage.ts`, `tables.ts`, `tournament.ts` | teilweise umgesetzt |
| F20 · Niedrig · Mehrfach gepflegte Dokumentation | Überschneidungen bestätigt. Alte Versionshinweise und der frühere Testplan sind archiviert. README und Testplan verweisen auf die aktuelle Abnahme. Bestehende Prüfberichte bleiben unter ihren verlinkten Pfaden erreichbar. | `README.md`, `TESTPLAN.md`, `docs/archive/release-notes-7.9-7.22.md`, `docs/archive/testplan-6.9.2.md` | umgesetzt |

## Vermutungen und Produktentscheidungen

- **TURN fehlt – verworfen.** Die App verwendet `new Peer()` mit den Standardwerten von PeerJS 1.5.5. Die installierte Bibliothek enthält Google STUN und TURN für EU und USA. Die Erreichbarkeit aus einzelnen Netzen bleibt ungemessen. Technische Referenzen sind die [PeerJS-Dokumentation](https://peerjs.com/client/getting-started), die [Hinweise von GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages#data-collection) und [MDN zu frame-ancestors](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/frame-ancestors).
- **Gemeinsames Befehlslimit – umgesetzt.** Ein Gerät konnte das gesamte Kontingent ausschöpfen. `remote.ts` verwaltet zehn Befehle pro Sekunde je Gerätefreigabe, auch nach Wiederverbindung. `tests/audit-devices.test.ts` prüft gleichzeitige Helfer.
- **Kommende Blinds – umgesetzt.** Unter Einstellungen lässt sich je ein späteres Spiellevel mit Small Blind, Big Blind und gegebenenfalls Ante ändern. Big-Blind-Ante folgt dem Big Blind. `FutureBlinds.tsx` und `futureBlinds.ts` prüfen beim Speichern den aktuellen Zeitstand, die Blindfolge und die Chips nach geplanten Farbwechseln. Das laufende Level, Zahlungen und Spielerrücknahme bleiben erhalten. Die Änderung wird sofort gesichert.
- **Mobile Liste, Laptop, TV und Begriffe – umgesetzt.** `PlayerPanel.tsx` scrollt mobil mit der Seite. Acht Standardzeilen passen bei 390 × 844 in die sichtbare Liste. `AppHeader.tsx` zeigt ab 1.280 Pixeln Beschriftungen. `display/DisplayMode.tsx` und `src/index.css` vergrößern bei höchstens neun Einträgen die Ziffern auf der Spielerseite im Standardquerformat ab 600 Pixel Höhe. Die deutsche Oberfläche verwendet Startgeld, Preisgeld und „Turnier neu starten“.
- **Zusammenführen von Namen – zurückgestellt.** Gleiche Namen sind kein Identitätsnachweis. Ein dauerhafter Eingriff in Liga und frühere Ergebnisse braucht Vorschau, Konfliktregeln und Rücknahme. **Progressive KO – zurückgestellt.** Aufteilung und Rundung verändern Bounty-Buchungen und Abrechnung. Dafür fehlen bestätigte Spielregeln. **Sammellink für Zuschauer – zurückgestellt.** Eine allgemeine Freigabe würde die bisherige Einzelbestätigung umgehen. Netzwerk- und Weitergaberisiken bleiben offen. **Backend, Konten und Online-Zahlung – verworfen.** Für die lokalen Abläufe reichen Sicherung und bestätigte Kopplung.

## Prüfprotokoll

Die Befehle stehen im [Testplan](../TESTPLAN.md). Geprüft wurde lokal mit Node 22.24.0 und getrennten Browserprofilen.

Im ersten [PR-Testlauf](https://github.com/rdzdbpsgct-max/7MountainPoker/actions/runs/51097620811) fehlte unter WebKit bei 1.280 Pixeln die erste TV-Anzeige. Die Wartemeldung kann schon sichtbar sein, bevor das TV-Fenster den Empfangskanal eingerichtet hat. Der Test in `e2e/display-modes.spec.ts` wartet deshalb wie das Hauptgerät auf die Zustandsanfrage des TV-Fensters. Die Prüfung der Anzeige und die Zeitlimits bleiben erhalten. Alle vier betroffenen Fälle liefen danach in Chromium und WebKit lokal je viermal fehlerfrei durch.

| Prüfung | Ergebnis |
|---|---|
| ESLint, Sprachkatalog, Handbuch, `npx tsc -b --force` und Build | Bestanden. 17 Hilfeabschnitte, 55 FAQ, 14 Tastenkürzel pro Sprache. |
| Vitest | 1.794 von 1.794 in 52 Dateien, zuvor 1.738 in 44. Neue Fälle u. a. in `remote-audio.test.ts`, `tournament-clock.test.ts`, `template-import.test.ts`, `deal-side-pots.test.tsx` und `future-blinds.test.ts`. |
| Chromium und WebKit | 310 von 310 bestanden, je 155 ohne Wiederholungen in 4,9 Minuten insgesamt. Nach dem ersten Lauf wurde der Importtest korrigiert, weil seine Hilfsseite `about:blank` keinen Zugriff auf den Browser-Speicher hat. |
| Sichtprüfung und Bedienung | 320, 390, 820 und 1.366 Pixel Breite sowie TV bei 1.280 × 720. Schnellstart, Einstellungen, Blindänderung, Spielerliste und Abschluss geprüft. Kein horizontaler Überlauf in den Stichproben. axe lief im echten hellen und dunklen Design. |
| PWA | Standardbuild mit 98 Einträgen und 2.438,04 KiB gegenüber 105 und 3.251 KiB im Audit. Rund 25 % weniger. Separater Pages-Build mit 2.438,60 KiB. Der Hauptbaustein liegt mit 433.563 Byte unter der CI-Grenze von 670.000 Byte. |
| Update und Wiederaufnahme | Unter `/7MountainPoker/` im lokalen Chromium 7.22.0 mit Spielstand durch 7.23.0 ersetzt. Der Service Worker wartete bis zum Schließen. Offline blieben 05:58, sieben aktive Spieler und die Zahlung erhalten. Cache und Index stimmten bei allen 87 JS- und CSS-Dateien überein. |
| Zeit und Speicher | Drei Stunden offline beschleunigt, 37 Stichproben, höchstens eine Sekunde Anzeigeabweichung. Nach je 20 Öffnungen von Statistik und TV keine zusätzlichen offenen Fenster, Intervalle oder Kanäle. Der JS-Speicher stieg nach Bereinigung von 4.292 auf 5.548 KiB bzw. von 6.159 auf 6.405 KiB. |
| Lighthouse | Desktop dreimal 100 Punkte für Leistung, Barrierefreiheit, Best Practices und SEO. Alle Projektbudgets eingehalten. Mobil zunächst 90 / 90 / 91 Leistungspunkte. Im direkten Wechsel erreichten beide Versionen jeweils dreimal 91, gegenüber 92 im Audit. Median der größten sichtbaren Inhaltsdarstellung (LCP) 3,535 s vorher und 3,534 s nachher, blockierte Zeit (TBT) jeweils 25 ms. |
| Abhängigkeiten | `npm audit --omit=dev --audit-level=high` ohne Meldung. Mit Entwicklungswerkzeugen vier mittlere Meldungen in der Build-Kette über `workbox-build` und `glob`. Der erzwungene Wechsel auf eine ältere Hauptversion des PWA-Plug-ins würde das Offline-Verhalten gefährden. Keine neuen Abhängigkeiten. |

### Testlücken und Grenzen

`.github/workflows/deploy.yml` erhöht die Untergrenze von 1.300 auf 1.794 Tests und prüft `e2e/audit.spec.ts` bei Pull Requests. Aus `tests/logic.test.ts` wurden Timer, Deals und Side Pots in drei Dateien ausgegliedert. Der Rest umfasst 8.064 Zeilen. Der Kopplungstest in `e2e/display-modes.spec.ts` prüft Freigabe, Befehle und Widerruf in zwei getrennten Browserkontexten. `e2e/peer-transport.js` simuliert die Übertragung. Öffentliche Vermittlung, physische Geräte, VoiceOver und ein dreistündiger Echtzeitlauf bleiben ungeprüft. Für ältere Spielstände sind früher ausgelassene Sekunden im Nachhinein nicht rekonstruierbar.

## Qualitätsbewertung

Die Vorher-Werte stammen aus dem Audit. Die Nachher-Werte sind meine fachliche Einschätzung anhand derselben Kategorien. Jede Kategorie zählt gleich. Der Gesamtwert ist der gerundete Mittelwert.

| Kategorie | Vorher | Nachher | Ausschlaggebend |
|---|---:|---:|---|
| Architektur und Codequalität | 68 | 75 | Weniger Zustandslogik in der Hauptkomponente, gemeinsame Prüfungen, weiterhin große Dateien |
| Sicherheit und Datenschutz | 84 | 89 | Importgrenzen und isolierte Gerätefreigaben, externe Erklärung offen |
| Funktionalität | 74 | 90 | Bestätigter Abschluss, richtige Laufzeit, verlässliche Tonwahl und Preisverteilung |
| UX/UI | 79 | 87 | Kompakte Listen, Kontrast, verständlichere Navigation und Rückfragen |
| Performance | 86 | 90 | Kleineres Offline-Paket, unveränderte mobile Leistung im direkten Vergleich |
| Produktqualität | 82 | 86 | Blinds während des Spiels anpassbar, Identitätskorrektur weiter offen |
| Qualitätssicherung | 78 | 90 | Mehr negative Testfälle, echte Themenwechsel und geprüftes Versionsupdate, reale Kopplung offen |
| **Gesamt** | **79** | **87** | **+8 Punkte** |
