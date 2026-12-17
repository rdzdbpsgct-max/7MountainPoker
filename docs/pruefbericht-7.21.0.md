# 7.21.0 · TV, Ansagen und Privatsphäre

17. Dezember 2026 · [Ausgangsstand 7.20.0](https://github.com/rdzdbpsgct-max/7MountainPoker/commit/a3d94f4bcc625d1cd5c4fca97dba0dba44cb211d) · [Qualitätsplan](superpowers/plans/2026-12-16-qualitaet-7-16-2-bis-7-22.md#v7210) · [Testplan](../TESTPLAN.md)

## Ausgangslage

Auf 7.20.0 bestanden 97 gezielte Tests und acht Browserfälle je Browser. Die neuen Gegenproben zeigten vier Probleme.

- Bei 1280 × 720 belegten die Blinds von 500 Millionen und einer Milliarde zwei Zeilen. Vom Sitzplan blieb nur die Überschrift sichtbar. Lange Pausennamen standen doppelt auf dem Bildschirm.
- Beim sofortigen Wiederöffnen verwechselte die Turnierleitung ein bereits geschlossenes Fenster mit einem offenen. Nach einer verpassten ersten Anfrage wartete der TV vergeblich.
- Der öffentliche Export übernahm Spieltags- und Seriennotizen. Der TV-Empfänger akzeptierte zusätzliche private Felder in verschachtelten Daten.
- Nach dem Abbruch einer Ansage konnte eine verspätete Audioantwort die Ersatzstimme oder einen zweiten Wiedergabeversuch auslösen.

## Lesbarkeit und Sitzwechsel

**Bestanden** · [TV-Browserfälle](../e2e/display-modes.spec.ts) in Chromium und WebKit mit 24 erfundenen Personen an drei Tischen. Der Vergleich umfasst die letzten sieben Sekunden, große Blinds mit Ante, drei Saisonrekorde, eine angehaltene Pause mit Chipwechsel und die drei weiteren Layouts. Die beiden Gruppen an Nord und West tauschen während der Pause ihre Plätze. Der letzte Platz von Süd ist auf Seite zwei erreichbar.

| Auflösung | Chromium | WebKit | Blinds und Uhr |
|---|---|---|---|
| 1280 × 720 | 6 Aufnahmen | 6 Aufnahmen | vollständig und einzeilig |
| 1920 × 1080 | 6 Aufnahmen | 6 Aufnahmen | vollständig und einzeilig |
| 3840 × 2160 | 6 Aufnahmen | 6 Aufnahmen | vollständig und einzeilig |

Die Pfeile, Pfeiltasten und die automatische Rotation verwenden dieselbe Reihenfolge. Die Anzeige zeigt im Querformat bis zu 15 Personen oder zwei Tische je Seite, im Hochformat bis zu sechs Personen oder einen Tisch. Die [englische Probe](../e2e/english.spec.ts) prüft bei 320 × 568 auch die Erreichbarkeit von Navigation, Schließen, Uhr und Blinds. Bei Platzmangel kürzt die Anzeige lange Namen. Die 36 Aufnahmen bleiben lokal.

Die Bildserie lässt sich nach dem Standardbuild auf macOS und Linux im Projektverzeichnis erneut erzeugen.

```bash
TV_CAPTURE_DIR="$PWD/reports/7.21.0.local" npm run test:e2e:cross -- e2e/display-modes.spec.ts --grep "TV fits" --workers=3 --retries=0
```

## Erneutes Öffnen und Offlinebetrieb

**Bestanden** · Die Browserprobe öffnet ein zweites Fenster, schließt es, wechselt das Level und öffnet es sofort erneut. Sie vergleicht Level, Blinds und Uhr im Lauf, nach dem Pausieren, nach erneutem Schließen und Öffnen und nach dem Neuladen. Nach einer unbeantworteten Anfrage fordert die Anzeige den Stand erneut an.

Die separate lokale Probe mit frischen Profilen nutzte Level 2 und Blinds von 25 / 50. Angegeben ist die absolute Differenz in angezeigten Sekunden. Zulässig sind höchstens eine Sekunde im Lauf und null bei angehaltener Uhr.

| Browser | Sprache | Im Lauf | Angehalten | Nach Offline-Neustart |
|---|---|---:|---:|---:|
| Chromium | DE | 0 | 0 | 0 |
| Chromium | EN | 0 | 0 | 0 |
| WebKit | DE | 0 | 0 | 0 |
| WebKit | EN | 0 | 0 | 0 |

**Bestanden** · Der automatisierte axe-Test der angehaltenen TV-Ansicht meldete in diesen vier Profilen keine Verstöße gegen die geprüften WCAG-2.0- und 2.1-Regeln der Stufen A und AA.

## Ansagen und Privatsphäre

- **Bestanden** · [Sprachpaket](../e2e/pwa.spec.ts) in der aktiven Sprache installieren und eine Aufnahme nach dem Offline-Neustart beim Spielen erfolgreich abrufen. Mit absichtlich fehlenden MP3-Dateien funktionieren Levelwechsel, laufende Uhr und Pause. [Cache-Test](../tests/voice-cache.test.ts) mit einer von zwei fehlenden Dateien und gezieltem Nachladen. [Audiotests](../tests/sound-speech.test.ts) mit installierter, fehlender und ausschließlich online verfügbarer Stimme sowie Abbruch vor verspäteter Antwort.
- **Bestanden** · Die Testbuchung und die private Entscheidung sind lokal nachweisbar. Der [Dateitest](../tests/desk.test.ts) prüft den vollständigen Sicherungsweg sowie Ergebnis-JSON, CSV, Text, QR- und Vorlagendaten, Serienexport und beide Rückblicke. Der [Ligatest](../tests/logic.test.ts) prüft den Erhalt der lokalen Spieltagsnotiz. Vollständige Sicherungen enthalten private Daten und gehören ausschließlich in vertrauenswürdige Hände.
- **Bestanden** · Der [Übertragungstest](../tests/display-channel.test.ts) prüft markierte Felder bis in einzelne Sitze hinein. Die Browserprobe liest den übermittelten Stand und prüft die Anzeige. [Saisonhighlights](../e2e/career.spec.ts) benötigen eine ausdrückliche Aktivierung. Öffentliche Namen, Platzierungen und Preisgeld können sichtbar sein.
- **Bestanden** · Lokales TV-Fenster und Freigabedialoge öffnen vor der ausdrücklichen Kopplung keine externe Verbindung. [Simulierte Geräte](../tests/audit-devices.test.ts) prüfen Rollen, Freigabe, doppelte Befehle, Wiederverbindung und einzelnen Widerruf.

## Korrekturen nach der unabhängigen Prüfung

Alle sechs Gegenproben zeigten den jeweiligen Fehler zunächst und bestanden nach der Änderung.

- **Bestanden** · Auf 320 × 568 und 390 × 844 waren die letzte Person und der letzte Sitz vollständig verdeckt. Im Hochformat erhalten Uhr und Zusatzansicht jetzt 70 und 30 Prozent des flexiblen Bereichs. Person sechs und Sitz acht sind in beiden Auflösungen sichtbar.
- **Bestanden** · Bei einem unbekannten Level zeigte das gekoppelte Gerät nach einer Sekunde 01:29 anstelle von 09:59. Der [Komponententest](../tests/league-helpers-ui.test.tsx) prüft laufende und pausierte Fremdsignale sowie das anschließende Anhalten mit einer gültigen Zeit.
- **Bestanden** · Ein blockierter HTML-Audioversuch gibt nach 15 Sekunden das Element frei. Die Aufnahme kann anschließend nicht verspätet starten.
- **Bestanden** · Die Chipansicht zeigt die Testmarke und den Wert auch ohne Farbwechselplan.
- **Bestanden** · Bei einer 30-Sekunden-Entscheidungsfrist wurde die Anzeige nach zwölf Sekunden neu geladen. Die Restzeit stimmte bis auf einen angezeigten Sekundenschritt überein. Nach Ablauf blieb die Einblendung auch beim erneuten Laden geschlossen. Die Gerätefreigabe übermittelt die Restdauer unabhängig von der Systemzeit des Empfängers.
- **Bestanden** · Die kurzen Zeitnachrichten umfassen nur die vorgesehenen Felder. Markierte Zusatzfelder werden beim Senden weggelassen und beim Empfang abgewiesen.

## Gesamtprüfung und Grenzen

- **Bestanden** · Neuinstallation, Lint, beide Produktionspfade und 1.732 Tests in 43 Dateien. Die Übersetzungskontrolle prüfte 236 Quelldateien und 1.967 englische Schlüssel. Je Sprache 17 Kapitel, 55 FAQ und 14 Tastenkürzel.
- **Bestanden** · Je 133 Browserfälle in Chromium und WebKit ohne automatische Wiederholungen. Die vier geänderten oder gezielt geprüften Browsersuiten gehören bereits zur GitHub-Prüfung für Pull Requests.
- **Bestanden** · Die Produktionsabhängigkeiten hatten bei der Paketprüfung keine Treffer. Beide Paketprüfungen bestanden die Schwelle „hoch“.
- **Offen** · Vier moderate Meldungen in der Entwicklungskette von Workbox, `glob` und `minimatch`. Die automatische Korrektur würde das PWA-Plug-in inkompatibel wechseln. Die Abhängigkeiten blieben unverändert.
- **Offen** · Praktische Lesbarkeit am Fernseher und Beamer aus Sitzabstand, hörbare Ausgabe über echte Lautsprecher und Verbindungswechsel mit physischen Geräten benötigen [Geräteproben vor Ort](superpowers/plans/2026-12-16-qualitaet-7-16-2-bis-7-22.md#geräteproben-mit-gesondertem-nachweis). Der dreistündige Lauf gehört zur gesonderten Etappe 7.22.0.
