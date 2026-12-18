# 7.22.0 · Abschlussprüfung und Langzeittest

18. Dezember 2026 · [Ausgangsstand 7.21.0](https://github.com/rdzdbpsgct-max/7MountainPoker/commit/3d9274868cccdcd819e3f791306ede0d5e74a88a) · [Testplan](../TESTPLAN.md) · [Qualitätsplan](superpowers/plans/2026-12-16-qualitaet-7-16-2-bis-7-22.md#v7220)

## Vier Spielabende mit fester Sollrechnung

**Bestanden** · Die [vier Proberunden](../tests/acceptance.test.ts) verwenden erfundene Teilnehmer. Die Sollbeträge stehen vor dem Start in Cent fest. Die Tests verbinden die Startprüfung, den Aktions-Hook der Turnierleitung, den Spielstand und die Testdatenbank. Nach zweimaligem Abschluss, Auszahlung und erneutem Öffnen bleiben je Runde genau ein Ergebnis, alle Personen und alle Buchungen erhalten. Der Spielstand ist gelöscht. Offene Forderungen, Restbestand und Zahl der ausstehenden Überweisungen sind jeweils null.

| Startplätze | Personen im Ergebnis | Zahlungseingänge | Topf | Auszahlungen nach Rang |
|---:|---:|---:|---:|---|
| 8 | 8 | 10 | 95 € | 38 € und 38 € auf dem geteilten ersten Platz, 19 € auf Platz drei |
| 20 | 21 | 21 | 210 € | 105 €, 63 €, 42 € |
| 48 | 48 | 48 | 480 € | 240 €, 144 €, 96 € |
| 96 | 96 | 96 | 960 € | 480 €, 288 €, 192 € |

- **Liga** · Achtmal 10 € Startgeld, ein Rebuy für 5 € und ein Wiedereinstieg für 10 €. In der ersten Testvorgabe fehlte der bereits vergebene dritte Preis. Die App wies den zu hohen Deal korrekt ab. Geteilt werden die verbleibenden 76 €. Genau ein verknüpfter Spieltag enthält acht Namen und zwei erste Plätze mit je zehn Punkten.
- **Warteliste** · Beim vollen Feld kann P21 noch nicht starten. Nach dem Ausscheiden von P20 rückt P21 nach. P20 belegt Platz 21 und P21 Platz 20. Beide Einsätze bleiben im Journal.
- **Mehrere Tische** · Aus sechs beziehungsweise zwölf Achtertischen wird durch Auflösung und Ausgleich ein Finaltisch mit acht Personen. Nach jedem Ausscheiden stimmt die Liste aller besetzten Plätze mit den aktiven Einstiegen überein.
- **Pause und Chipwechsel** · Der pausierte Spielstand hat 300 Sekunden Restzeit. Bei 25/50 sind die 25er noch erforderlich. Vor 100/200 weist der Wechselplan nur die 25er zum Entfernen aus.

## Uhr und Unterbrechungen

Der [Dauerlauf](../scripts/test-duration.mjs) startet mit einem frischen Chromium-Profil (160.0.8195.19) und der Deep-Stack-Vorlage. Nach der Installation wird der Browser offline geschaltet. Die Referenz besteht aus zweimal vier Leveln à 20 Minuten mit je zehn Minuten Pause. Alle fünf Minuten werden Abschnitt und Restzeit verglichen. Das Ablesen erfolgt kurz nach der Minutengrenze. Eine Anzeigesekunde Toleranz berücksichtigt den Startklick und die Aktualisierung der Sekundenanzeige. [Alle 74 Messpunkte als CSV](messwerte-7.22.0.csv)

| Test | Messpunkte | Pause nach 80 min | Level 5 nach 90 min | Pause nach 170 min | Level 9 nach 180 min | Pausiert und neu geladen |
|---|---:|---|---|---|---|---|
| Echtzeit | 37 | 09:57 | 19:57 | 09:57 | 19:57 | 19:56 |
| Beschleunigt | 37 | 09:51 | 19:51 | 09:46 | 19:45 | 19:45 |

- **Bestanden, Echtzeit** · 08:57:46 bis 11:57:51 MEZ. Letzte Messung bei 10.803,212 Sekunden auf der monotonen Uhr des Testprozesses. Der Browser lief ohne Zeitsprünge. Bei allen 37 Messungen zeigte er eine Sekunde mehr als die abgerundete Referenz. Die Differenz wuchs über drei Stunden nicht. Getestet wurde der isolierte 7.22.0-Build vor den Korrekturen an Druck, Beschriftungen und Prüffällen. Die Zeitlogik blieb unverändert.
- **Bestanden, beschleunigt** · Im Standardbuild nach den Korrekturen bewegte Playwright die Browseruhr in Fünfminutenschritten vorwärts. Die Referenz schließt die zusätzliche Zeit zum Aktualisieren der Anzeige ein. Letzter Messpunkt bei 10.814,252 simulierten Sekunden, maximale Abweichung eine Sekunde.
- **Bestanden, Wiederaufnahme** · Beide Läufe erreichten ohne selbsttätigen Seitenwechsel Level 9. Nach dem Pausieren und bewusstem Neuladen ohne Netz stimmten Level, Pausenstatus und angezeigte Restzeit jeweils exakt mit dem Zustand vor dem Neuladen überein.

**Bestanden** · In zwei weiteren leeren Profilen lief ein Wechsel vom lokalen Standardbuild 7.21.0 auf 7.22.0. Der neue Service Worker wartete während der laufenden Uhr. Vor der Bestätigung gab es in beiden Browsern null automatische Navigationen. Nach dem Abschluss und dem bestätigten Update enthielt die Sicherung ein Ergebnis mit genau einer Buchung über 1,25 € und keinen laufenden Spielstand. Die vor dem Abschluss exportierte Sicherung aus 7.21.0 ließ sich anschließend samt sieben aktiven Personen und einem Beleg wiederherstellen. Die jeweilige Pausenzeit stimmte auf die Sekunde, im abschließenden Lauf jeweils 05:58.

**Bestanden** · Der [wiederkehrende Update-Test](../e2e/pwa.spec.ts) sendet das Ereignis der Update-Anzeige nach zwei Offline-Neustarts. Beim Spielen und in der Pause bleibt es zurückgestellt. Nach dem Abschluss kann die Turnierleitung „Später“ wählen. [Ältere Sicherungen](../e2e/quality.spec.ts) und [Gerätewechsel mit Testprofilen](../e2e/transfer.spec.ts) werden gesondert geprüft. Beim [Verlust des lokalen TV-Fensters](../e2e/display-modes.spec.ts) stimmen nach der Wiederanmeldung Level und Uhr auch nach einem verpassten ersten Signal. Die Kasse bleibt im Hauptfenster.

## Druck, PDF und Zugänglichkeit

**Bestanden** · Vor der ersten Korrektur scheiterten die damals zwölf [Druckfälle](../e2e/output.spec.ts) in Deutsch und Englisch über beide Browser. Beim ersten Druckereignis war die Ansicht noch leer. In der Liga erschien später die Blindstruktur. Der Browser erhält jetzt synchron den Blindplan, das Ergebnis oder die aktuelle Ligatabelle. Der Test prüft den Inhalt beim ersten Ereignis und im Druckmedium. In der Ergebnisansicht enthält der Ausdruck bei acht Personen genau acht Ergebniszeilen.

**Bestanden** · Der PDF-Export sortierte die Liga zuvor nach Platz, selbst wenn die Tabelle nach Namen sortiert war. Die Tastaturprobe sortiert die Namen absteigend und prüft Fokus, Sortierzustand, Ausdruck und Dateireihenfolge. Die Geldspalten behalten die gewählte Währung. Die Beschriftung des Preisgeldes folgt der App-Sprache. Im PDF waren unter anderem „Spieltage“, „Teilnahme“, „Attendance“ und „Rebuys“ mitten im Wort getrennt. Breitere Spalten und ein reservierter Seitenfuß halten die Überschriften zusammen und nummerieren die Seiten.

**Bestanden** · Je Sprache wurden lokal fünf Ausgaben mit Testdaten erzeugt und kontrolliert. Auf A4 brauchten Blindplan und Ergebnis mit acht Plätzen je eine Seite. Die 96er-Liga reichte im Browserdruck bis Seite drei, im PDF-Download bis Seite sechs. Die letzte Platzierung war jeweils enthalten. Der [mehrseitige PDF-Test](../tests/localization.test.ts) prüft zusätzlich ein Ergebnis mit 96 Personen.

**Bestanden** · Die [axe-Prüfungen](../e2e/a11y.spec.ts) für WCAG 2.1 A/AA umfassen Einrichtung, Spiel, Einstellungen, Liga und Abschluss. Die [mobilen Fälle](../e2e/mobile-input.spec.ts) ergänzen Tastatur, Fokus und Drehung. Die automatische Prüfung deckt nur die geprüften Ansichten und maschinell erkennbaren Befunde ab.

### Korrekturen aus der unabhängigen Prüfung

**Bestanden** · Bei offener Turnierleitung erschien der private Dialog auch im Druckmedium. Der Druckstil blendet die außerhalb der App eingefügten Dialoge und Hinweise aus. Die [Browserprobe](../e2e/output.spec.ts) prüft eine private Testnotiz vor, während und nach der Vorschau. Zusätzlich enthielt das von Chromium direkt erzeugte PDF in diesem Fall den Blindplan und keine Testnotiz.

**Bestanden** · Bei Elo und gewichteten Punkten erschienen zuvor in beiden Ausgaben die normalen Punkte. Jetzt stimmen Spaltenname und Wert in Bildschirmtabelle, Druck und PDF überein. Die Prüfungen vergleichen unter anderem 1.216 Elo-Punkte und 17,5 gewichtete Punkte sowie die Teilnahmequote. Der Test schließt einen früheren Euro-Spieltag aus und prüft die exakten Dollarbeträge der aktuellen Saison. Der A4-Test mit 186 mm nutzbarer Breite erkennt unterbrochene Überschriften, Rangzahlen und Beträge.

**Bestanden** · Der frühere Ergebnisdruck und das PDF meldeten bei einer Runde mit acht Personen und einem Wiedereinstieg neun Spieler. Die Anzeige trennt die Zahl der Ergebniszeilen von der Zahl der Einstiege. Dies gilt auch für den geteilten Text, den Verlauf und die geteilte Ergebnisansicht. Die gespeicherten Werte und das Austauschformat bleiben unverändert.

**Bestanden** · Die erste Turnierprobe prüfte nur den berechneten Chipwechselvorschlag. Die vier Tests übernehmen den Vorschlag nun vor Turnierbeginn in den tatsächlichen Plan. Nach dem Wiederherstellen der Pause muss dieser gespeicherte Plan genau die rote 25er-Marke entfernen.

## Vergleich mit 7.16.2

**Bestanden** · Lokaler Standardbuild auf demselben Rechner, Node 22.24.0, Lighthouse 13.8.0, Desktopprofil. Drei Messungen je Stand. Die [Vergleichswerte](pruefbericht-7.16.2.md) stimmen mit den damaligen lokalen Berichten überein. Die abschließenden Messungen erfolgten nach dem Echtzeitlauf. Die Zahlen beschreiben den Startbildschirm, die Offline-Installation lädt weitere Dateien.

| Stand und Lauf | Erster Inhalt | Größter Inhalt | Blockierzeit | Leistung | Barrierefreiheit | Layoutverschiebung |
|---|---:|---:|---:|---:|---:|---:|
| 7.16.2 · 1 | 248 ms | 779 ms | 0 ms | 100 | 100 | 0 |
| 7.16.2 · 2 | 247 ms | 748 ms | 0 ms | 100 | 100 | 0 |
| 7.16.2 · 3 | 244 ms | 742 ms | 0 ms | 100 | 100 | 0 |
| 7.22.0 · 1 | 250 ms | 764 ms | 0 ms | 100 | 100 | 0 |
| 7.22.0 · 2 | 247 ms | 751 ms | 0 ms | 100 | 100 | 0 |
| 7.22.0 · 3 | 247 ms | 751 ms | 0 ms | 100 | 100 | 0 |

Der Median für den größten sichtbaren Inhalt stieg von 748 auf 751 ms. In einem früheren Zwischenstand während des Dauerlaufs lag er bei 829 ms. Alle Läufe bleiben unter 3.000 ms und 0,1 Layoutverschiebung. Die Barrierefreiheit erreicht in allen Läufen 100 von 100 bei mindestens 90 geforderten Punkten. Best Practices und SEO erreichten jeweils 100. Alle [Projektbudgets](../budget.json) wurden eingehalten.

Die übertragene Datenmenge stieg von 337.495 auf 352.625 Byte (+4,5 %), davon Skripte von 305.300 auf 319.151 Byte. Im Vergleich der Netzwerkanfragen ist das Einstiegsskript 6.136 Byte größer. Die Übersetzungen wuchsen um 2.746 Byte, das Stylesheet um 1.246 Byte und der Konfigurationsbaustein um 256 Byte. Welche Anteile davon den Zeitunterschied verursachen, lässt sich aus drei Läufen nicht zuverlässig ableiten.

### Speicher im Hauptfenster

**Bestanden** · Je 20 Öffnungen und Schließungen der Statistik und des lokalen TV-Fensters. Das [Messskript](../scripts/check-memory.mjs) erfasst den JavaScript-Speicher in KiB nach der Bereinigung.

| Ansicht und Stand | Start | 5 | 10 | 15 | 20 |
|---|---:|---:|---:|---:|---:|
| Statistik 7.16.2 | 4.250 | 5.254 | 5.358 | 5.399 | 5.431 |
| Statistik 7.22.0 | 4.273 | 5.319 | 5.426 | 5.470 | 5.501 |
| TV 7.16.2 | 6.117 | 6.387 | 6.432 | 6.439 | 6.446 |
| TV 7.22.0 | 6.178 | 6.354 | 6.395 | 6.389 | 6.405 |

Nach 20 Zyklen lag die Statistik 70 KiB über dem früheren Endwert und das TV-Fenster 41 KiB darunter. An allen Messpunkten blieben ein Hauptfenster, null offene Übertragungskanäle und die ursprüngliche Zahl an Intervallen. Der Test erfasst keine Speicherbelegung anderer Programme oder Geräte.

## Gesamtprüfung und Grenzen

- **Bestanden** · Vor den Änderungen 69 gezielte Tests und 40 Browserfälle. Danach 74 gezielte Tests und 64 Browserfälle einschließlich der neuen Prüfungen. Nach der unabhängigen Prüfung bestanden 211 gezielte Fälle und 22 Druck- und Exportprüfungen. Die abschließende Neuinstallation mit Lint, Übersetzungsprüfung, beiden Produktionspfaden und den vollständigen Tests war erfolgreich.
- **Bestanden** · 1.738 Tests in 44 Dateien, je 145 Browserfälle in Chromium und WebKit mit drei parallelen Prozessen und null Wiederholungen. Die jsdom-Umgebung meldet weiterhin fehlende Canvas-Unterstützung. Die Browserprüfungen liefen in den echten Browser-Engines.
- **Bestanden** · Die Sprachprüfung erfasste 237 Quelldateien und 1.968 englische Schlüssel. Die generierten Handbücher umfassen je 17 Kapitel, 55 FAQ und 14 Tastenkürzel. Beide Builds enthalten je 105 Einträge im Vorab-Cache.
- **Bestanden** · Die Produktionsabhängigkeiten hatten beim Paketaudit keine Treffer. Beide Prüfungen bestanden die Schwelle „hoch“.
- **Offen** · Vier moderate Meldungen in der Entwicklungskette von Workbox, glob und minimatch. Der automatische Vorschlag würde vite-plugin-pwa auf 1.1.0 zurücksetzen. Die Paketversionen bleiben unverändert.
- **Ausgelassen** · Die [Geräteproben vor Ort](superpowers/plans/2026-12-16-qualitaet-7-16-2-bis-7-22.md#geräteproben-mit-gesondertem-nachweis) waren vom Auftrag ausgenommen. Dazu gehören Stromspar- und Sperrverhalten echter Mobilgeräte, Screenreader, Ersatzgerät, externe Anzeigen, Lautsprecher, Fernkopplung mit separater Hardware, Papierausdruck, Bargeld und reale Großrunden.
- **Zurückgestellt** · Mehrere Starttage, Konten, zentrale Server, automatische Synchronisation und native Apps bleiben außerhalb des Qualitätsplans. Die Tests verwenden ausschließlich lokale Testdaten.
