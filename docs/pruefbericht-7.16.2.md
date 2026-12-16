# 7.16.2 · Prüfung von Spielstand und Wiederanlauf

16. Dezember 2026 · [Ausgangsstand 7.16.1](https://github.com/rdzdbpsgct-max/7MountainPoker/commit/be9e3b4f0f8a6b22786fc84b1b5fbee1299c293a) · [Testplan](../TESTPLAN.md) · [Qualitätsplan](superpowers/plans/2026-12-16-qualitaet-7-16-2-bis-7-22.md#v7162)

## Reproduzierte Fehler und Gegenproben

| Ausgangslage | Korrektur und Nachweis |
|---|---|
| Bei pausierter Uhr blieben nach einer Korrektur auf 95 Sekunden noch 300 Sekunden gespeichert. | Änderungen der Restzeit bei stehender Uhr lösen eine Speicherung nach 500 ms aus. Im [Hook-Test](../tests/hardening.test.tsx) steht danach 95. Laufende Sekunden werden weiterhin im Fünf-Sekunden-Takt gespeichert. |
| Die Kasse schrieb denselben Zustand sofort und nach einer halben Sekunde erneut. | Die verzögerte Speicherung entfällt für den bereits unmittelbar gesicherten Stand. Neue Änderungen werden weiter berücksichtigt. |
| Ohne IndexedDB zeigte Chromium nach sofortigem Neuladen acht aktive Spieler, obwohl einer der acht gerade ausgeschieden war. Der Abbau des Fensters entfernte den zweiten Listener vor dessen Aufruf. | Die Turnierleitung fordert vor dem Abbau synchron die letzte Speicherung an. Der [Browserfall](../e2e/transfer.spec.ts) hat in vier zusätzlichen Läufen je Browser sieben aktive Spieler wiederhergestellt. |
| Bei gesperrter Datenbank und Schreibfehler im Ersatzspeicher war ein Ergebnis nach dem Neuladen bereits sichtbar, obwohl der Abschluss gescheitert war. | Frühere Werte geänderter Schlüssel werden beim Fehler in umgekehrter Reihenfolge zurückgeschrieben. Der Spielstand wird zuletzt geändert. [Drei Fehlertests](../tests/audit-lifecycle.test.ts) unterbrechen Spieltag, Zeitmarke und Entfernen des Spielstands. Danach stimmen die früheren Werte und der erneute Versuch erzeugt genau einen neuen Eintrag. |

Im [Ligatest](../e2e/league-live.spec.ts) wird eine Zahlung von 1 € gebucht und die Datenbanktransaktion beim Spieltag abgebrochen. Während des Fehlers bleibt das zweite Hauptfenster gesperrt. Nach erneutem Versuch und zwei Neustarts enthält die Sicherung ein Ergebnis, einen damit verknüpften Spieltag und eine Buchung über 100 Cent. Der Spielstand ist gelöscht. Eine unvollständige Sicherung kann die laufende Runde nicht ersetzen. Der [Gerätewechsel](../e2e/transfer.spec.ts) prüft den pausierten Export und die Wiederaufnahme in einem leeren englischen Browserprofil.

**Grenze des Ersatzspeichers** · Bei Prozessabbruch oder vollständig gesperrtem Speicher kann auch die Rücknahme scheitern. Bei einer Warnung das Fenster offen lassen und die verfügbaren Daten exportieren. Eine laufende Runde bleibt auf dem Hauptgerät. Die Datenformate sind unverändert.

## Entwicklungswerkzeuge

Der Paketcheck nach Neuinstallation meldete keine Treffer bei Produktionsabhängigkeiten. Die Bindung an minimatch 10 gilt jetzt nur für die Dateisuche von Workbox. ESLint und TypeScript-ESLint verwenden minimatch 11.0.13, filelist verwendet 5.1.9. Von den ursprünglich 13 moderaten Hinweisen bleiben vier im Entwicklungszweig.

| Paket | Grund für die verbleibende Meldung |
|---|---|
| minimatch 10.2.6 | Die Prüfung meldet Probleme bei der Verarbeitung von Dateimustern. Der von glob 11 verwendete 10er-Zweig enthält derzeit keine passende korrigierte Ausgabe. |
| glob 11.1.0 | Der Prüflauf nennt Abbruch und Ausschluss von Dateipfaden. Die von Workbox angeforderte 11er-Reihe ist betroffen. |
| workbox-build 7.4.1 | Die Meldung ergibt sich aus der Abhängigkeit von glob. Die eingesetzte Version verlangt glob 11. |
| vite-plugin-pwa 2.0.0 | Die Meldung wird über workbox-build weitergegeben. Der automatische Korrekturvorschlag würde auf 1.1.0 zurückgehen und den vorgesehenen Versionsbereich verlassen. |

Nächster Prüfpunkt ist eine kompatible Aktualisierung von Workbox. Beide Builds enthalten je 106 Einträge im Vorab-Cache. Der Offline-Index umfasst wie zuvor 94 JavaScript-Dateien und eine CSS-Datei. In der lokalen Vorschau unter `/` und `/7MountainPoker/` funktionierten der Offline-Start und die Wiederaufnahme mit der korrigierten Zeit. Die lokale TV-Anzeige bleibt unabhängig von der optionalen Online-Kopplung.

## Ladezeiten und Datenmenge

Lokale Produktionsvorschau, Node 22.24.0, Lighthouse 13.8.0, Desktopprofil, je drei Läufe. Der Ausgangsbuild wurde mit dem nachinstallierten Werkzeug gemessen. Die Werte hängen vom Rechner und der Auslastung ab. Der einzelne langsame erste Durchlauf des Ausgangsstands ist in der Tabelle enthalten. Aus drei Läufen lässt sich keine allgemeine Beschleunigung ableiten.

| Stand und Lauf | Erster Inhalt | Größter Inhalt | Blockierzeit | Übertragen | Davon Skripte |
|---|---:|---:|---:|---:|---:|
| 7.16.1 · 1 | 400 ms | 765 ms | 1.162 ms | 335.819 B | 303.623 B |
| 7.16.1 · 2 | 428 ms | 791 ms | 0 ms | 335.819 B | 303.623 B |
| 7.16.1 · 3 | 248 ms | 781 ms | 0 ms | 335.819 B | 303.623 B |
| 7.16.2 · 1 | 248 ms | 779 ms | 0 ms | 337.495 B | 305.300 B |
| 7.16.2 · 2 | 247 ms | 748 ms | 0 ms | 337.495 B | 305.300 B |
| 7.16.2 · 3 | 244 ms | 742 ms | 0 ms | 337.495 B | 305.300 B |

7.16.2 erreichte in allen drei Läufen je 100 von 100 Punkten in den vier konfigurierten Kategorien Leistung, Barrierefreiheit, Best Practices und Suchmaschinenoptimierung. Die gemessene Layoutverschiebung betrug jeweils 0. Die getrennte Prüfung gegen [budget.json](../budget.json) war erfolgreich. Die Werte gelten für den Startbildschirm. Die vollständige Offline-Installation lädt weitere Dateien.

## Wiederholtes Öffnen und Schließen

Das [Messskript](../scripts/check-memory.mjs) öffnet jede Ansicht einmal zum Vorladen und misst anschließend in fünf Schritten den JavaScript-Speicher des Hauptfensters nach der Speicherbereinigung in Chromium. Bei der Statistik wird auch das Diagramm geöffnet. Beim TV-Test wird jeweils ein echtes Browserfenster mit lokaler Verbindung geöffnet und wieder geschlossen.

| Ansicht | Start | 5 Zyklen | 10 Zyklen | 15 Zyklen | 20 Zyklen |
|---|---:|---:|---:|---:|---:|
| Statistik | 4.250 KiB | 5.254 KiB | 5.358 KiB | 5.399 KiB | 5.431 KiB |
| TV | 6.117 KiB | 6.387 KiB | 6.432 KiB | 6.439 KiB | 6.446 KiB |

Nach jedem Messblock blieb genau ein Fenster offen. Die Anzahl offener Broadcast-Kanäle betrug null. Die Statistik hatte kein laufendes Intervall, im Spiel blieb das eine bereits vor dem Test aktive Intervall erhalten. Der Speicher stieg in den letzten fünf Zyklen noch um 32 KiB bzw. 7 KiB. Der Test erfasst den JavaScript-Speicher des Hauptfensters und keine vollständige Prozessbilanz. Eine Aussage über einen ganzen Spielabend erfordert den geplanten Langzeittest.

## Wiederholen

Mit installiertem Chrome und den Playwright-Browsern im Projektverzeichnis nacheinander ausführen. Die Lighthouse-Berichte liegen lokal in `.lighthouseci/reports/`. Die Speicherprüfung gibt die Messpunkte im Terminal aus.

```bash
npm ci
npm run build
npm run lighthouse
npm run test:memory
```

Die [Geräteproben](ausbauplan-7.10.md#manuelle-checkliste-vor-einem-wichtigen-turnier) bleiben gesondert offen. Die Browserläufe verwenden isolierte Testprofile und künstliche Turnierdaten.
