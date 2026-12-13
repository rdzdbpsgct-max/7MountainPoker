# Umsetzung des Audits für 7Mountain Poker 7.9.0

Stand 13. Dezember 2026. Grundlage war Version 7.8.3 bei `9e7c56d7`. Die Änderungen sind in [Pull Request #71](https://github.com/rdzdbpsgct-max/7MountainPoker/pull/71) zusammengefasst. Die Prüfung verwendet lokale Testprofile und künstliche Turniere.

## Was sich am Spielabend ändert

Vor dem ersten Spiel empfiehlt sich der Export der bisherigen Daten. Die Sicherung enthält personenbezogene Angaben und Zahlungen. Sie gehört an einen privaten Speicherort. Eigene Audioaufnahmen bleiben auf dem jeweiligen Gerät. Beim Import prüft die App die enthaltenen Bereiche und weist auf fehlende Audioaufnahmen hin.

Ein neues Spiel erhält eine neue ID. Beim Fortsetzen bleibt die ID erhalten. Wer ein Ergebnis nach einer Korrektur neu abschließt, aktualisiert den zugehörigen Spieltag. Die neu berechnete Abrechnung unterscheidet Turnierbilanz, tatsächliche Zahlungen und noch offene Beträge. Bei Altständen ohne Angaben zur Zahlung ist eine Auswahl zur Abrechnung nötig.

Unter **Teilen** erhält jedes Gerät eine eigene Einladung. Prüfe den sechsstelligen Vergleichscode am Hauptgerät. Der Gastgeber kann eine einzelne Verbindung widerrufen. Nur die Kasse erhält die offenen Beträge der Einstiege. Nach einem Neustart des Turniers oder dem Neuladen des Hauptgeräts ist eine neue Kopplung nötig.

## Zuordnung der Befunde

| Nr. | Umsetzung | Nachweis oder Grenze |
|---|---|---|
| 01 | Backup v1, Vorprüfung bis 32 MiB, eine Ersetzungstransaktion, Mengenprüfung und Cache-Aktualisierung nach dem Commit | `audit-storage.test.ts`, `data-safety.spec.ts` mit 1, 15 und 220 Ergebnissen, jeweils mit und ohne Vorab-Export |
| 02 | Zielstruktur beim Fortsetzen an die Uhr übergeben. Zahlungen, Deals, Ereignisse und Serien-ID wiederherstellen | `tournament-flow.spec.ts` mit laufender und pausierter Uhr, `recovery.test.ts` |
| 03 | Gemeinsames Turnierende für Timer, Eventlog und Sicherung. Ergebnis, Liga, Serie und Checkpoint in einer Transaktion | `league-live.spec.ts` und `audit-lifecycle.test.ts` einschließlich Abbruch und Korrektur |
| 04 | Kopplung v3 mit Bestätigung und getrennten Rollen. Einladungen verfallen nach zehn Minuten oder nach erster Verwendung | `audit-devices.test.ts` mit lokalem Transport |
| 05 | Centbeträge pro Einstieg, Kassenkonto, Re-Entries und Bountys im gemeinsamen Ergebnis. Neustart entfernt Altbuchungen | `audit-lifecycle.test.ts`, `money-ui.test.tsx` |
| 06 | Bash mit pipefail, echte Abschluss- und Wiederherstellungstests, erweiterte WebKit-Prüfungen im Pull Request | Lokale Läufe bestanden. [Läufe auf GitHub](https://github.com/rdzdbpsgct-max/7MountainPoker/pull/71/checks) |
| 07 | Start wartet auf Speicherdaten. Fehlerhinweis und Exportzugang. Eigener Export für Ersatzdaten bei Rückkehr von IndexedDB | `audit-storage.test.ts`. localStorage kann keine gemeinsame Transaktion garantieren |
| 08 | Vorlagenvorschau und Kopie mit erneutem Versuch nach Transaktionsabbruch. Liga und Serie werden mit neuen, zusammengehörigen IDs übernommen | `data-safety.spec.ts` und 220 verknüpfte Spieltage im Domänentest |
| 09 | TV-Ligatabelle ohne Bilanz und Zahlungsfelder. Eigene Zahlungsansicht für die Kasse. Einzelner Widerruf | `remoteProtocol.ts`, `useDisplayBridge.ts` und `audit-devices.test.ts` |
| 10 | Versionierte Nachrichten, signierte Befehlsfolge, Prüfung von Rolle, Spielphase und Eingabewerten. Erstzustand auch bei Pause | `audit-devices.test.ts`, `display-channel.test.ts` |
| 11 | Eingabe- und Ausgabelimits bei 7MPX, Prüfung von Importdaten und einheitliche CSV-Maskierung | `interchange.ts`, `importValidation.ts`, `tournament.ts` |
| 12 | Spieluhr und Transportsteuerung bleiben auf kleinen Bildschirmen zugänglich | Playwright bei 390 × 844 und 820 × 1180 |
| 13 | Lokalisierter Sprunglink, Dialogfokus, inaktiver Hintergrund, Escape und Fokus auf dem Ergebnis | `a11y.spec.ts`, `useDialogA11y.ts` |
| 14 | Kontraste, sichtbare Tabtexte, Status als Beschreibung und benannter Ergebnis-QR-Code | axe für WCAG 2.1 A/AA ohne Filter nach Schweregrad |
| 15 | Vercel-Messskripte nur in Vercel-Builds. Frame-Schutz im Vercel-HTTP-Header | Pages hat weiter keinen projektspezifischen HTTP-Frame-Schutz |
| 16 | In-App-Hinweise zu Speicher, Löschung und aktiven Diensten. Fehlerberichte mit zugelassenen technischen Feldern und Buildkennung | Öffentliche Datenschutzseite und Konsole der Anbieter liegen außerhalb dieses Projekts |
| 17 | Schreibrechte nur im Deploy-Job. Separate Paketprüfung der Entwicklungswerkzeuge. Entfall des alten zusätzlichen React-Compiler-ESLint-Plugins | Details zu Restmeldungen siehe unten |
| 18 | Gezielte Historienänderungen, die Audiodatenbank lädt anfangs nur Schlüssel. Inhaltsbasierter Index und optionaler Download mit Fortschritt und Reparatur | `voice-cache.test.ts`, `pwa.spec.ts`, `audit-lifecycle.test.ts` |
| 19 | Gemeinsame Startprüfung mit Feldbezug, reguläre Eingabegrenze 20 und einheitliche Kürzel | Größere vorhandene Teilnehmerlisten bleiben erhalten |
| 20 | Größere Bedienelemente, scrollbarer Startdialog, Offline-Neuladen und helles sowie dunkles Farbschema | Automatisierte Browserprüfungen, keine Zertifizierung der Barrierefreiheit |
| 21 | Getrennte Funktionen für Rundenbeginn, Wiederaufnahme und Abschluss. Ereignisse außerhalb erneut ausführbarer Zustandsberechnungen | `freshTournament`, `isTournamentFinished`, `finalizeTournament`, sieben Ausscheidungen im Acht-Personen-Test |
| 22 | Optionale Offline-Lizenzen mit ECDSA P-256. Der Browser erhält nur den öffentlichen Schlüssel | Test mit flüchtigem Schlüsselpaar. Die private Standardstufe bleibt Premium |

## Betrieb und Grenzen

- **Speicher** Pro Browserprofil und Herkunft liegt eine eigene Datenbank vor. Für eine Ersetzung andere Turnierfenster schließen. Die Schreibwarteschlange koordiniert das aktuelle Fenster. Aufnahmen und heruntergeladene Sicherungsdateien sind separat zu verwalten. Bereits in älteren Versionen verlorene Daten und doppelte Ergebnisse werden nicht automatisch rekonstruiert oder gelöscht.
- **Geräte** Die Transporttests verwenden ein lokales PeerJS-Testdoppel. Vor dem ersten Live-Einsatz einen Host, ein Telefon und einen TV mit Testnamen koppeln, eine Pause und WLAN-Unterbrechung prüfen und den Zugriff widerrufen.
- **Hosting** Die Vercel-Variante ist für den interaktiven Betrieb mit Frame-Schutz vorgesehen. Die in `vercel.json` definierten Header gelten ausschließlich dort. Beim Ausrollen sind die tatsächlich gelieferten Header und die Datenschutzhinweise der separaten Informationsseite zu prüfen. Die Hinweise müssen zu PeerJS/WebRTC, Vercel Analytics, Speed Insights und dem tatsächlichen Einsatz von Sentry passen.
- **Diagnose** Vercel setzt die Build-Umgebung, GitHub Pages verwendet `pages`. Sentry bleibt ohne `VITE_SENTRY_DSN` aus. Die Verarbeitung vor dem Versand beschränkt einen Fehler auf Build-, Zeit- und Positionsdaten. Angekoppelte Geräte und TV-Fenster starten kein Monitoring.
- **Entwicklungswerkzeuge** Die npm-Prüfung meldete 13 moderate Einträge in den Abhängigkeitsketten von glob und minimatch. Hohe und kritische Meldungen lassen beide CI-Prüfungen fehlschlagen. Für die erneute Prüfung der moderaten Meldungen wird der 13. Januar 2027 empfohlen. Vor Aufhebung der minimatch-10-Vorgabe sind die Workbox-Dateimuster, die Anzahl der vorab gespeicherten Dateien und der Offline-Neustart erneut zu prüfen. Die Laufzeitprüfung war ohne Befund.
- **Lizenzen** Ohne optionalen Schlüssel bleibt die Build-Vorgabe maßgeblich. Für signierte Lizenzen erwartet die Web-App `VITE_LICENSE_PUBLIC_KEY` als Base64-kodierten öffentlichen SPKI-Schlüssel. Das lokale Signierskript liest den privaten PEM-Schlüssel aus dem externen Dateipfad in `LICENSE_PRIVATE_KEY_FILE`. Alte HMAC-Lizenzen lassen sich nicht weiter aktivieren. Vor einem kostenpflichtigen Einsatz sind neue Schlüssel und eine eigene Autorisierung für geschützte Serverleistungen erforderlich.
- **Rückfall** Vor einem Wechsel der App-Version das aktuelle Backup und die bisherige Version aufbewahren. Bei einem Fehler den Rollout anhalten, die letzte funktionierende Version über den jeweiligen Hostingdienst wieder bereitstellen und alle beteiligten Geräte neu koppeln. Der Datenbank-Schemastand bleibt v4. Ältere Builds kennen die neuen Zahlungsfelder und Abschlussregeln nicht. Vor einem Rückwechsel laufende Turniere sichern und die Wiederherstellung in einem frischen Testprofil prüfen.

## Lokale Prüfung

Mit Node 22.24.0 bestanden der Lint-Lauf und alle 1.542 Vitest-Tests in 34 Dateien. Beide Builds für `/` und `/7MountainPoker/` enthalten je 93 Einträge im Offline-Cache und 38 JavaScript-Dateien mit React-Compiler-Markierung. Die 44 Playwright-Fälle bestanden in Chromium und WebKit, insgesamt 88 Durchläufe ohne Wiederholung. Die Canvas-Warnungen der simulierten DOM-Umgebung betreffen die Vitest-Prüfung. Die Browserläufe verwenden die jeweilige native Implementierung.

```bash
npm run lint
npm run test
VITE_BASE_PATH=/7MountainPoker/ VITE_DEPLOY_ENV=pages npm run build
npm run build
npm run test:e2e:cross -- --workers=3 --retries=0
npm audit --omit=dev
npm audit --include=dev --audit-level=high
git diff --check
```
