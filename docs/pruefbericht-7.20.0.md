# 7.20.0 · Zwei Saisons im Ligaprofil vergleichen

17. Dezember 2026 · [Ausgangsstand 7.19.0](https://github.com/rdzdbpsgct-max/7MountainPoker/commit/7158e01bcf783894705a638ee582645decad540c) · [Qualitätsplan](superpowers/plans/2026-12-16-qualitaet-7-16-2-bis-7-22.md#v7200) · [Testplan](../TESTPLAN.md)

## Vorher und nachher

**Bestanden** · Auf 7.19.0 liefen 57 gezielte Tests und je sechs Browserfälle für Profile und Datenqualität. Die neuen Gegenproben zeigten die fehlenden Rekorddaten, die fehlende Berechnung und die fehlende Auswahl im Profil. In 7.20.0 bestehen 75 gezielte Tests und je zwölf Browserfälle. Alle Beispiele verwenden erfundene Daten in getrennten Profilen.

## Handrechnung für eine Person

**Bestanden** · In den [Browserproben](../e2e/career.spec.ts) hat die Person in Saison A einmal gewonnen und einmal den zweiten Platz belegt. In Saison B zählt die Reihenfolge Sieg, Pause, Sieg, zweiter Platz, zweiter Platz. Die Pause unterbricht die Serie nicht. Für die Tabelle zählen die beiden besten Ergebnisse. Die aktuelle Punkteskala vergibt 10 und 7 Punkte.

| Kennzahl | Saison A | Saison B |
|---|---:|---:|
| Teilnahmen | 2 | 4 |
| Siege | 1 | 2 |
| Siegquote | 50 % | 50 % |
| Erfasste Punkte | 17 | 36 |
| Heutige Skala | 17 | 34 |
| Gestrichene Punkte | 0 | 14 |
| Gewertete Punkte | 17 | 20 |
| Längste Siegesserie | 1 | 2 |

Am ersten Spieltag von B standen früher 12 Punkte für den Sieg. Heute gelten 10. Die Differenz B minus A beträgt nach Streichungen +3 Punkte, nach dem Spaltentausch −3. Die Bestmarke von zwei Siegen gehört zum Spieltag am 5. Januar 2026. Rang und Punkte folgen den heutigen Ligaregeln. Die Liga speichert keine vollständige Regelhistorie pro Saison.

## Gegenproben

- **Bestanden** · [Wertung](../tests/league-advanced.test.ts) mit Gästen, geteilter erster Platzierung, Gleichstand mit letztem Ergebnis als Entscheidung, ELO, gewichteten Punkten, Streichungen und Korrekturen. Die Tabelle wendet manuelle Korrekturen ligaweit auf jede Saison mit Teilnahme an.
- **Bestanden** · Eine Person nur in A erhält in B weder Rang noch Punktedifferenz. Eine leere Saison verhält sich ebenso. Laufende und unvollständig platzierte Runden, andere Ligen und alte Ergebnisse ohne Saisonkennung zählen in keiner der beiden Spalten. Die Gesamtansicht der Liga bleibt verfügbar.
- **Bestanden** · Fehlt bei früheren Daten ein Startdatum, zählt die gespeicherte Reihenfolge. Eine fehlende historische Punktzahl und eine nicht erfasste K.-o.-Zahl bleiben von einem gemessenen Nullwert unterscheidbar. Ein fehlender Wert außerhalb der aktuellen Punkteskala führte zunächst zu einem ungültigen Rechenergebnis. Jetzt zählt der Platz wie beim Anlegen eines Spieltags mit null Punkten.
- **Bestanden** · [Persönliche Bestleistungen](../tests/career.test.ts) zeigen bei Gleichstand den ersten passenden Spieltag und bei einer Serie deren letzten Sieg. Gastspiele und Streichergebnisse zählen als Teilnahmen. [Verschiedene Währungen](../tests/quality.test.ts) erzeugen im Vergleich keine Geldsumme.
- **Bestanden** · Deutscher Dialog bei 320 × 568 und 390 × 844 Pixeln, Wechsel auf 844 × 390 sowie englische Laptopansicht bei 1280 × 720. Nach einem Wechsel war der Name bei zuvor gescrolltem Profil verdeckt und ein Teilnahmehinweis brach in drei Zeilen um. Die neue Ansicht beginnt oben und der Hinweis steht direkt unter der Auswahl. Die Tastaturprobe prüft die Fokusrückgabe. Nach dem Neuladen bleibt die aktive Saison erhalten.
- **Bestanden** · Ergänzende Sichtprüfung bei 768 × 1024, dunklem und hellem Farbschema. Die automatisierte Prüfung des Vergleichsdialogs mit axe nach WCAG 2.1 A/AA ergab in diesen Testprofilen keine Treffer. Offline-Neustart nach abgeschlossener Installation in Chromium und WebKit mit deutscher und englischer Oberfläche. Beide Spalten zeigten erneut 50 %.

## Korrekturen nach der unabhängigen Prüfung

Alle folgenden Gegenproben schlugen vor ihrer Korrektur fehl und bestanden anschließend.

| Fall | Geprüftes Ergebnis |
|---|---|
| Wechsel von Standard auf Einfach | Bei vier Personen und gleicher Platzierung ergeben Platz vier und die verkürzte Skala in beiden Saisons null Punkte und Rang vier. Der frühere Wert vier steht weiterhin in der Historie. Der Test läuft für Punkte und gewichtete Punkte. |
| Doppelte Zeile in älteren Importen | Im selben Spieltag zählt nach Bereinigung von Großschreibung und Randabständen die erste Zeile. Platz zwei ergibt drei Punkte, eine Teilnahme und keinen Sieg. Beide gespeicherten Zeilen bleiben erhalten. |
| Fehlende Punkte im Profil | Ein Strich ersetzt den fehlenden Wert und die unvollständige Summe. Spätere bekannte Einzelergebnisse bleiben lesbar. |
| Gleichnamige Saisons | Auch mit identischem Startdatum unterscheiden sich die Einträge in der Auswahl und den Spaltenüberschriften. |
| Undatierter Spieltag | Der Name des Rekordspieltags bleibt erhalten. Die Oberfläche zeigt „Ohne Datum“. |
| Mehrere Währungen in der Liga | Für dieselbe Person erscheinen +10 € oder −10 $. Die Differenz von +3 Punkten gilt in beiden Ansichten. Der Finanzbericht zeigt nur die Spieltage der gewählten Währung. |
| Spieltag unter „Alle Saisons“ erneut speichern | Der ältere Spieltag bleibt in A, der Dollar-Spieltag bleibt in Dollar. Durch erneutes Speichern ohne Änderungen bleiben 36 erfasste Punkte bestehen. |

## Umfang und Grenzen

- **Bestanden** · Neuinstallation, Lint, Übersetzungskontrolle von 236 Quelldateien und 1.962 englischen Schlüsseln. Je Sprache 17 Kapitel, 55 FAQ und 14 Tastenkürzel. 1.721 Unit- und Komponententests in 43 Dateien. Die Testumgebung jsdom meldet weiterhin den fehlenden Canvas-Kontext.
- **Bestanden** · Beide Produktionsbuilds und je 126 Fälle in Chromium und WebKit ohne automatische Wiederholungen. Die Prüfungen für Pull Requests enthalten die beiden erweiterten Testsuiten bereits.
- **Bestanden** · Die Produktionsabhängigkeiten hatten bei der Paketprüfung keine Treffer. Beide Prüfungen bestanden die Schwelle „hoch“.
- **Offen** · Vier moderate Meldungen in der Entwicklungskette von Workbox über `glob` und `minimatch`. Die vorgeschlagene automatische Korrektur würde das PWA-Plug-in inkompatibel wechseln. Die Abhängigkeiten blieben unverändert.
- **Offen** · Die [Geräteproben](superpowers/plans/2026-12-16-qualitaet-7-16-2-bis-7-22.md#geräteproben-mit-gesondertem-nachweis) mit echten Mobilgeräten und Screenreadern sowie mehrstündigem Betrieb vor Ort erfordern einen getrennten Nachweis.

Die Saisonwahl im Dialog ist lokal und flüchtig. Gespeicherte Resultate, Sicherungsformat und Austauschlinks bleiben unverändert.
