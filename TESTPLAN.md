# Testplan — 7Mountain Poker Timer

## Abnahme 8.0.1

Die Befehle im Projektverzeichnis prüfen Handbücher und Sprachkatalog, Unit- und Komponententests, Produktionsbuild sowie die gesamte Browsersuite.

```bash
npm audit --omit=dev --audit-level=low
npm audit --include=dev --audit-level=low
npm run lint
npm run test
npx tsc -b --force
npm run build
npm run test:peerjs
npm run test:e2e:cross -- --workers=3 --retries=0
```

[Audit und Abnahme 7.24.1](docs/AUDIT_IMPLEMENTATION.md) · [Abschlussbericht 7.22.0](docs/pruefbericht-7.22.0.md) · [Messbasis 7.16.2](docs/pruefbericht-7.16.2.md)

Nach dem Standardbuild die beiden Zeitläufe getrennt ausführen. Für den Echtzeitlauf das Gerät drei Stunden wach halten. Nur der letzte Eintrag mit `passed: true` bestätigt den vollständigen Durchlauf einschließlich Offline-Neustart. Die Leistung separat bei geringer Systemlast messen.

```bash
npm run test:duration
npm run test:duration -- --real
npm run lighthouse
npm run test:memory
```

- [Vollständige Spielabende](e2e/night-evening.spec.ts) in beiden Browsern ausführen. Nach sechs Runden Saison-CSV mit der Abendwertung vergleichen. Zeitturniere mit Gleichstand, Neuladen und nachträglicher letzter Hand bestätigen. [Prüfbericht](docs/pruefbericht-8.0.1.md)
- [Spielabend](e2e/night.spec.ts) in DE und EN mit Gästeliste, Kalenderexport, Warteliste, sofortigem Reload, Freilos, Tischfreigabe, Rücknahme, Zeitlimit, Chipzählung, Ligaspieltag und zweitem TV-Fenster prüfen. Die Anzeige darf keine Hausregeln oder Kontaktdaten verraten.
- [Werkzeuge](e2e/night-tools.spec.ts) direkt aus dem Assistenten und der Basis öffnen. Bei Zeitplanänderungen über Mitternacht die laufende Stufe erhalten. Zeitbanken einzeln verbrauchen und aus dem gespeicherten Chipbestand mit Reserve planen.
- Mit `npm run test:peerjs` zwei Browser über die lokale Vermittlung koppeln, Anzeige und Zeitassistenz trennen, Rückmeldung übernehmen, Freigabe zurückziehen, Wiederverbindung prüfen und Gerät entfernen.
- [Profile](e2e/identities.spec.ts) auf dem Handy zusammenführen, Statistik und Liga nach Neuladen prüfen und die Zuordnung lösen. Keine doppelten Teilnahmen zulassen. [Progressive KO](e2e/pko.spec.ts) mit 5,01 je Einstieg, Rücknahme, Neuladen und bestätigtem Abschluss prüfen. [Ligaspieltag](tests/game-day-editor.test.tsx) bearbeiten und Bilanzen, Kopfgelder und Gegner vergleichen.
- [Zuschauerlink](e2e/spectators.spec.ts) mit 320 Pixeln Breite und im Querformat prüfen. Der [WebRTC-Test](scripts/test-peerjs.mjs) nutzt zwei Chromium-Prozesse und lokale Vermittlung ohne fremde ICE-Server. Er öffnet zwei Datenkanäle, widerruft den Link und pausiert danach per bestätigtem Handy.
- [Auditfälle](e2e/audit.spec.ts) prüfen Änderungen kommender Blinds, Uhr und Zahlungen nach Rücknahme und Neustart, Vorlagenfehler, Datenschutz, Einbettung und Offline-Dateiliste. [Spieler](e2e/players.spec.ts) prüft Doppeltipp und Finalbestätigung. [Anzeige](e2e/display-modes.spec.ts) verbindet zwei Browserkontexte über einen simulierten PeerJS-Transport.
- [Vier Proberunden](tests/acceptance.test.ts) bis zum gespeicherten Ergebnis prüfen. Bei 8, 20, 48 und 96 Startplätzen sind 95, 210, 480 und 960 Euro vollständig auszuzahlen. Nach dem Öffnen muss die Kasse jeweils null ergeben. Die Liga hat einen Spieltag.
- [Druck und PDF](e2e/output.spec.ts) in beiden Sprachen direkt nach dem Öffnen prüfen. Blindplan, Ergebnis und Ligatabelle getrennt ausgeben. Die Tabelle nach Namen absteigend sortieren. Fokus, Reihenfolge, Punkte, Elo, gewichtete Punkte, Teilnahmequote und Geldbeträge der Saison vergleichen. Eine geöffnete private Notiz muss im Druckmedium verschwinden und danach im Dialog erhalten bleiben. [PDF-Test](tests/localization.test.ts) mit 96 Personen und fortlaufenden Seitenzahlen.
- [Unterbrechungen](e2e/pwa.spec.ts) mit zwei Offline-Neustarts prüfen. Das Update erst nach dem Abschluss anzeigen. [Ältere Sicherung](e2e/quality.spec.ts) mit der Freigabe zur Trennung fehlender Verknüpfungen einspielen.
- [Einstellungsprüfung](e2e/settings-audit.spec.ts) in DE und EN mit getrennten Audiodateien, Warnungen, Design, Computertastatur, TV-Seiten, Spielstand und sofortigem Neuladen. Bei fehlenden TV-Daten muss die Namensliste ausgeblendet bleiben.
- [Einführung und Installation](e2e/onboarding.spec.ts) sowie [Hilfe und TV](e2e/guide-audit.spec.ts) decken die angezeigten Schritte ab. Prüfe am Gerät zusätzlich die tatsächliche Installation, Audioausgabe und Bildübertragung, bevor du diese im Spiel verwendest.
- 1.925 Tests in 83 Dateien. [Sprachtests](tests/localization.test.ts) prüfen u. a. PDF-Inhalte, CSV, Kalendertage und alle Platzhalter.
- 191 Szenarien je Browser. [Markenauftritt](e2e/brand.spec.ts) prüft Wortmarke, geladene Schriften, Akzentfarbe, Navigation und Bildschirmdrehung. [Offline-Test](e2e/audit.spec.ts) prüft auch die Symbole und das Bergmotiv. [Englische Abläufe](e2e/english.spec.ts) mit deutschem Browser umfassen die vier Setup-Schritte, Sprachwechsel, Suche, FAQ, Shortcuts, drei Tische mit 24 Personen, Kasse, Fehlermeldung, TV-Fenster und Saisonfinale.
- [TV und Wiederanmeldung](docs/pruefbericht-7.21.0.md) bei 1280 × 720, 1920 × 1080 und 3840 × 2160 prüfen. Sofort wieder öffnen, während die Uhr läuft und nachdem sie angehalten wurde. Im Stillstand müssen die Sekunden identisch sein, im Lauf ist nach Abgleich ein angezeigter Sekundenschritt erlaubt.
- Bei 24 Personen auf drei Tischen bis zum letzten Platz blättern. Nach dem Wechsel von Nord zu West die neue Belegung und die nächsten Blinds prüfen. Eine private Buchung und Entscheidung dürfen weder im übertragenen Stand noch in öffentlichen Dateien auftauchen. Ohne Sprachpaket muss die Uhr weiterlaufen. Den gespeicherten Clip ohne Netz abrufen. Bei 320 × 568 und 390 × 844 die letzte Person pro Seite und Platz acht im Sitzplan prüfen. Bei laufender Entscheidungsfrist nach zwölf Sekunden neu laden. Die Anzeige übernimmt die Restzeit und schließt bei Ablauf.
- [Saisonvergleich](e2e/career.spec.ts) in der Ligatabelle über einen Namen öffnen. Bei einem Sieg aus zwei Teilnahmen und zwei Siegen aus vier müssen beide Spalten 50 % zeigen. Bei Saison B ergeben 36 erfasste Punkte nach aktueller Skala 34, nach Streichung 20 und gegenüber Saison A mit 17 Punkten eine Differenz von +3. Spalten tauschen und −3 prüfen. Eine leere Saison und ein ehemaliger Spieler dürfen keine Differenz erzeugen. Danach Filter, Fokus und aktive Saison kontrollieren. [Prüfbericht](docs/pruefbericht-7.20.0.md)
- Beim Wechsel von sieben auf drei Punkteplätze zählen beide vierten Plätze mit null. Unter „Erfasste Punkte“ bleibt die frühere Vier sichtbar. Gleiche Saisonnamen müssen unterscheidbar bleiben. Bei einem Wechsel von Euro zu Dollar nur die Geldbeträge ändern. Einen früheren Spieltag aus „Alle Saisons“ öffnen und unverändert speichern. Saison, Währung und Punkte müssen erhalten bleiben.
- [Kassenabläufe](e2e/desk.spec.ts) und [Spieleraktionen](e2e/players.spec.ts) prüfen Doppeltipps, blockierte Schreibvorgänge, Belege, Wiederherstellung, den Deal bei 320 Pixeln und die Rückkehr zur Anmeldung im Querformat. Wenn eine zurückgenommene Nachmeldung später auf die Warteliste kommt, darf „Wiederherstellen“ keine doppelte Person erzeugen. Bei 10 € Einsatz erst 6 € bar und 4 € unbar buchen. Nur die 4 € stornieren. Nach Neuladen und Wiederherstellung müssen 6 € bezahlt und 4 € offen sein. [Prüfbericht](docs/pruefbericht-7.19.0.md)
- [Startwege](e2e/start-paths.spec.ts) prüfen Erststart, ältere Vorlage, Ligaspieltag, Namen und Auszahlung auf schmalen Geräten, Sonderregeln auf Englisch und den Abbruch zweier neuer Runden. Nach dem Neuladen müssen Level, Restzeit und Spielerliste stimmen. [Messwerte und Ablauf](docs/pruefbericht-7.18.0.md)
- [Mobile Eingabe](e2e/mobile-input.spec.ts) prüft Namen, Drehung, schmale Fenster, Bildschirmtastatur, Kasse, manuelle Spieltage, breite Tabellen, die Tour, die Reihenfolge der Startdialoge, Saisonwahl, Level-Tabelle und beide Ansichten des Side-Pot-Rechners. [Serienwertung](e2e/quality.spec.ts) prüft das Sortieren mit Enter und Leertaste. [Inventar und Gegenproben](docs/pruefbericht-7.17.0.md) unterscheiden Browserläufe und Hardwaretests.
- [Wiederanlauf](docs/pruefbericht-7.16.2.md) umfasst den Abbruch eines Ligaabschlusses bei geöffnetem Zweitfenster, zwei Neustarts, die Rücknahme unvollständiger Schreibvorgänge im Ersatzspeicher und die letzte Spieleraktion vor dem Neuladen.
- [Statistik und Import](tests/quality.test.ts) prüfen Centbeträge, Wiedereinstiege, Sitzplätze und alte Sicherungen. [Browserprüfung](e2e/quality.spec.ts) vergleicht EUR und USD bei 390 Pixel Breite, sortiert per Tastatur und prüft nach dem Neuladen die erhaltenen Serienverknüpfungen.
- [Profiltests](tests/career.test.ts) prüfen u. a. Pausen, geteilte Rekorde, direkte K. o., private Felder und die TV-Auswahl. [Browserabläufe](e2e/career.spec.ts) vergleichen Saison und Liga bei 390 Pixel Breite, zeigen die TV-Ansicht und vergleichen die Vorschau mit der simulierten Systemfreigabe. Danach öffnen sie das englische Profil ohne Liga.
- Auf dem eigenen Handy bei Bedarf den Rückblick öffnen, die Namen prüfen, das Teilen-Menü aufrufen und abbrechen. Bei fehlender Freigabe die Kopierfunktion prüfen.
- [Übergabe und Offline-Status](tests/transfer.test.ts) prüfen u. a. gespeicherte Anzahlen, getrennte Zeitstempel, App-Dateien, Basispfad und alte Sicherungen. [Browserprüfung](e2e/transfer.spec.ts) exportiert aus einer pausierten Handyrunde, prüft falschen und richtigen Code und setzt in einem eigenen englischen Browserprofil fort. Weitere Tests simulieren eine fehlgeschlagene Probe und fehlende Sprach- und CSS-Dateien.
- Für die Geräteprobe mit Testdaten den Timer pausieren, die Sicherung auf ein zweites Gerät übertragen und vor dem Ersetzen den bisherigen Stand sichern. Danach Uhr, Spieler, Zahlungen und Ligatabelle vergleichen. Das alte Gerät bis zur Kontrolle unverändert lassen.
- Vor Ort offen bleiben reale Geräte, Druckausgabe, Ton und externe Kopplung. [Checkliste](docs/ausbauplan-7.10.md#manuelle-checkliste-vor-einem-wichtigen-turnier).

[Historischer Testplan 6.9.2](docs/archive/testplan-6.9.2.md)
