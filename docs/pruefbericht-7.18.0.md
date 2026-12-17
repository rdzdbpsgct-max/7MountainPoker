# 7.18.0 · Schnellstart und Fortsetzen

17. Dezember 2026 · [Ausgangsstand 7.17.0](https://github.com/rdzdbpsgct-max/7MountainPoker/commit/4a50a02407ac89fc72f37745ab94a765355bb2d2) · [Qualitätsplan](superpowers/plans/2026-12-16-qualitaet-7-16-2-bis-7-22.md#v7180) · [Testplan](../TESTPLAN.md)

## Bis zur spielbereiten Uhr

**Bestanden** · Chromium und WebKit zeigten bei 390 × 844 Pixeln dieselben Ergebnisse. Gezählt wurde jede Betätigung einer Schaltfläche ab der geladenen Startansicht bis zur sichtbaren, angehaltenen Uhr mit acht aktiven Personen. Das Anlegen einer Vorlage und des letzten Ligaspieltags war vorab abgeschlossen. Alle Beispiele verwenden getrennte Profile und erfundene Namen. Die Zählung misst Bedienaktionen, keine Ladezeiten oder Nutzungshäufigkeiten.

| Ausgangspunkt | 7.17.0 | 7.18.0 | Geprüfter Weg in 7.18.0 |
|---|---:|---:|---|
| Erster Besuch, kein Spielstand | 7 | 1 | „Mit 8 Platzhaltern starten“ mit 10 € Startgeld und 20.000 Chips |
| Basis, kein Spielstand | 2 | 2 | Bei Turbo „Direkt starten“, dann „Los!“ |
| Gespeicherter Favorit, kein Spielstand | 3 | 2 | Sternvorlage wählen, in der Vorschau starten |
| Liga mit letztem Spieltag, kein Spielstand | 3 | 2 | Nächsten Spieltag wählen, Besetzung und Standardwerte prüfen, starten |
| Gespeicherte Pause | 1 | 1 | Fortsetzen im Hinweis oder in der Kopfzeile |

Beim ersten Besuch führte der bisherige Weg über viermal „Weiter“, zweimal Erhöhen von sechs auf acht und die Starttaste. Die individuelle Einrichtung bleibt erreichbar. Bei Favorit und Liga entfällt das separate Laden eines gültigen Entwurfs. Wer etwas ändern will, wählt weiterhin „Entwurf laden“. Für alle fünf Wege wurde danach die Uhr mit einer Aktion gestartet und mit einer pausiert.

## Spielstand beim Wechsel

- **Bestanden** · Bei offenem Spielstand hat die Wiederaufnahme Vorrang. Die Kopfzeile öffnet die gespeicherte Zeit mit angehaltener Uhr. Lief die Uhr beim Speichern, lässt sich im Hinweis auch die seitdem vergangene Zeit einrechnen.
- **Bestanden** · Im dunklen Laptopfenster mit 1366 × 768 Pixeln waren die beiden Abkürzungen für Favorit und Spieltag früher bei vorhandenem Spielstand ausgeblendet. Jetzt führt jede über Vorschau und Start zur ausdrücklichen Bestätigung. Das sind drei Aktionen bis zur neuen Runde. Nach Abbruch, Neuladen und Fortsetzen stimmten Restzeit und ursprüngliche acht Personen. Erst nach Bestätigung erschien die neue Besetzung.
- **Fehlgeschlagen vor der Korrektur** · Nach dem Ausscheiden einer Person und sofortigem Neuladen zeigte der Spielstand mitunter acht statt sieben Aktive. Die Spieleränderung konnte die Kasse unverändert lassen. Dadurch griff zuerst die verzögerte Speicherung. Selbst mit früherem Schreibauftrag scheiterten in einer Zwischenfassung fünf von 32 Wechsel- und Abbruchläufen in Chromium.
- **Bestanden nach der Korrektur** · Die App stößt bei geänderter Spielerliste den Schreibauftrag vor der Bildschirmaktualisierung an. Für diese einzelne Spielstandtransaktion fordert sie, sofern verfügbar, direkt den Abschluss an. Die Bestätigung wartet auf die Datenbank. Beide Abbruchfälle bestanden danach zehnmal je Browser, zusammen 40 Durchläufe. Der Test mit sieben Aktiven prüft Abschnitt zwei, den exakten angezeigten Zeitwert und die Pause über zwei Neustarts. Dies belegt die getesteten Neuladevorgänge. Ein abruptes Beenden des Betriebssystems vor dem Abschluss einer Speicherung bleibt ein Risiko.

## Weitere Gegenproben

| Status | Prüfung | Ergebnis |
|---|---|---|
| Bestanden | Ältere Vorlage | Eigene erste Blindstufe mit 17 Minuten und angepasste Aufteilung bleiben nach dem Laden erhalten. In der gespeicherten Testvorlage fehlten das Kennzeichen für manuelle Aufteilung sowie Add-on und Bounty. |
| Bestanden | Unvollständige Vorlage | Die Vorschau zeigt den fehlenden Eintrag. Direktstart fehlt. Abbrechen erhält den vorhandenen Entwurf. Laden zur Bearbeitung bleibt möglich. |
| Bestanden | Korrektur bei 320 × 568 Pixeln | Doppelter Name mit Leerzeichen und abweichender Großschreibung sowie 93 % Auszahlung führen aus der Übersicht in die passenden Eingaben. Nach der Korrektur wird der Start frei. |
| Bestanden | Englische Ansicht | Die Zahl neun bleibt beim Reiterwechsel erhalten. Die Übersicht zeigt Ante und Rebuy. Die Bearbeitung öffnet die Auszahlung und setzt den Fokus. |
| Bestanden | Offline nach Installation | Auf dem lokalen Produktionsbuild in beiden Browsern je ein frisches deutsches und englisches Profil. Erststart, Ligaspieltag, Pause, Ausscheiden, Neuladen ohne Netz und Fortsetzen mit sieben Personen. Beim Ligaspieltag wurde zusätzlich das Ersetzen abgebrochen. |

## Gegenproben aus der unabhängigen Codeprüfung

Alle folgenden Fälle schlugen am ersten Versionsentwurf fehl. Die neuen Tests prüfen die Korrekturen auch in künftigen Versionen.

| Status | Prüfung | Ergebnis nach Korrektur |
|---|---|---|
| Bestanden | Unbenannter vierter Platz in einem Favoriten | Alle acht Plätze bleiben erhalten. Die Vorschau blockiert den Start. Aus der Übersicht gelangt man zum leeren vierten Feld. |
| Bestanden | Ältere Vorlage über das Vorlagenmenü und über den Stern | Beide Wege ergänzen fehlende Einstellungen. Der Spielbeginn übernimmt die richtige Stufendauer. |
| Bestanden | Wechsel von zwölf auf sechs Minuten | Bereits die erste gespeicherte Restzeit beträgt beim Turbo-Start 360 Sekunden. |
| Bestanden | Auszahlung nur angesehen | Bei einer Erhöhung von vier auf fünf Personen passt sich die automatische Verteilung von zwei auf drei Plätze an. |
| Bestanden | Fehlende oder ungültige Auszahlungswerte | Die App lehnt beschädigte Einträge beim Laden ab. Die Prüfung bestehender Entwürfe blockiert auch nicht darstellbare Werte. |
| Bestanden | Vertauschte Reihenfolge in einer Vorlage | Die Übersicht zeigt zuerst 65 % für den ersten und dann 35 % für den zweiten Platz, auch bei umgekehrter Speicherreihenfolge. |
| Bestanden | Seitliche Touchgeste in der Vorschau | Die Vorschau bleibt offen. Der Reiter im Hintergrund wechselt nicht. Nach dem Schließen kehrt der Fokus zum Spieltag zurück. |

Die Starttaste in der Übersicht bleibt nun an einer festen Position. Der bisherige dauerhafte Größenwechsel verhinderte bei den neuen Fällen den automatisierten Klick in beiden Browsern.

Die strengere Prüfung deckte im bisherigen Integrationstest Zahlungsdaten ohne das vorgeschriebene Feld `value` auf. Der Test verwendet jetzt das tatsächliche Prozentformat. Er vergleicht zusätzlich alle Auszahlungen bei 40 € Preispool mit 24 €, 12 €, 4 € und 0 €. Ein eigener Test weist den fehlerhaften Eintrag zurück.

## Kopfzeile beim Wechsel auf Laptopbreite

- **Fehlgeschlagen im ersten GitHub-Lauf** · [WebKit](https://github.com/rdzdbpsgct-max/7MountainPoker/actions/runs/50021449853/job/154195700484) fand nach dem Wechsel von 320 auf 1280 Pixel die Sicherungstaste nicht. Der Test für kleine Dialoge konnte dadurch die Tab-Reihenfolge nicht mehr prüfen.
- **Bestanden nach der Korrektur** · Ein [Komponententest](../tests/usability.test.tsx) reproduziert denselben Ausfall durch einen Wechsel zwischen der ersten Layoutabfrage und dem Anmelden für Änderungen. React liest die Breite jetzt nach dem Anmelden erneut. Die Browserprüfung behält den unmittelbaren Wechsel und sämtliche Erwartungen bei.

## Freigabeprüfung

- **Bestanden** · Neuinstallation, Lint, Übersetzungen und Handbücher. 1.928 englische Schlüssel sowie pro Sprache 17 Abschnitte, 54 Antworten und 14 Tastenkürzel. 1.688 Unit- und Komponententests in 43 Dateien.
- **Bestanden** · Produktionsbuild für den Stammpfad und den GitHub-Pages-Unterpfad. Die vollständige lokale Browsersuite bestand ohne automatische Wiederholungen mit 113 Fällen in Chromium und 113 in WebKit. [Startfälle](../e2e/start-paths.spec.ts) und [Vorlagen](../e2e/home.spec.ts) laufen zusätzlich in der Zwei-Browser-Prüfung des Pull Requests.
- **Bestanden** · Die Paketprüfung meldete keine Treffer für die Produktionsabhängigkeiten. Die Prüfung einschließlich Entwicklungspaketen bestand die Schwelle „hoch“.
- **Offen** · Vier moderate Meldungen in der Entwicklungskette von Workbox über `glob` und `minimatch`. Die automatische erzwungene Änderung würde die Version des PWA-Plug-ins inkompatibel wechseln. Diese Version behält den bestehenden Paketstand bei.
- **Offen** · [Praktische Geräteproben](superpowers/plans/2026-12-16-qualitaet-7-16-2-bis-7-22.md#geräteproben-mit-gesondertem-nachweis) mit echter Mobilhardware, Bildschirmtastatur, assistiver Bedienung und stundenlangem Betrieb. Die Fenstergrößen wurden im Browser nachgestellt.

Der Betrieb bleibt lokal. Sicherungsformat und Austauschlinks bleiben unverändert. Bildschirmvergleiche und Testprofile sind kein Teil der ausgelieferten App.
