# Abnahme 8.0.1

Ausgangspunkt war der veröffentlichte Stand 8.0.0. Alle Spielstände stammen aus isolierten Browserprofilen mit fiktiven Daten. Es gab keine Änderung an produktiven Nutzerdaten.

## Durchgespielte Abende

| Ablauf | Geprüftes Ergebnis |
| --- | --- |
| Sechs Runden mit fünf Personen auf Deutsch | Freizeit, Punkte-KO, Mystery, Heads-up mit Freilosen, Shootout und Qualifikation bis zur Bestätigung. Teilnahme, Titelverteidigung, Teams, Last Longer und Sachpreis erfasst. Mystery-Los nach Rücknahme und Neustart unverändert. Saison-CSV nach Anlegen eines neuen Abends mit der vorherigen Abendwertung identisch. |
| Zeitturniere auf Englisch | Getrennte Dauer für Einladung und Runde. Vier gleich hohe Stacks nach einem K. o., manuelle Reihenfolge, Neuladen und erneute Bestätigung. Zweiter Durchlauf mit Countdown und nachgetragener letzter Hand. Bei abgebrochener Korrektur bleiben die Eingaben bestehen. |
| Gekoppelte Geräte | Zwei Chromium-Prozesse mit WebRTC, lokaler Vermittlung, vier Portalgeräten und TV. Freigabe, Rückmeldung, Unterbrechung, erneute Verbindung, Zeitassistenz, zwei Tische, Handfreigaben, Finale und Widerruf geprüft. Die TV-Ansicht enthielt keine privaten Hausregeln. |
| Klassisches Turnier | Sechs Personen, Startgeld 0, Levelwechsel, Ausscheiden, Neuladen, separater Sofort-Timer, Rückkehr zur Klassik, Abschluss und Kontrolle des Backups. Rebuy und Add-On behalten den Preis 0 nach erneutem Aktivieren. |
| Maximalfeld und Darstellung | Alle sieben Formate mit 96 Personen rechnerisch bis zum Sieg geprüft. Startansicht, Suche, Rangliste und Uhr im Browser mit langen Testnamen bei 320, 390 und 768 Pixeln geprüft. Helle und dunkle Ansicht ohne horizontales Überlaufen der Seite. |
| Versionswechsel | Pausierte Zeitrunde mit acht Personen und einem K. o. von 8.0.0 übernommen. Nach Offline-Neustart Rücknahme auf acht aktive Plätze geprüft. Ein bereits geladener 8.0.0-Tab kann nach der ersten Aktualisierung ein manuelles Neuladen brauchen. |

## Zentrale Korrekturen

- `night.ts`, `nightCalendar.ts` und `nightGame.ts` trennen Einladungsdauer, Zeitlimit und Chipzählung. Monatsserien springen nach einem kurzen Monat wieder auf den ursprünglichen Kalendertag. Gesicherte Platzpunkte zählen vorläufig. In einer einzelnen Runde ohne Punkte gilt für die Einzelwertung der erreichte Platz.
- `NightHome`, `NightGame` und `NightCountForm` erhalten Entwürfe. Der Stichentscheid wird nach Neuladen erneut bestätigt. Änderungen des Teilnehmerfelds nach Ablauf erfordern bei vorhandenen Chipwerten eine Bestätigung.
- `nightClock.ts` und `NightSchedule` beachten Zeitgrenzen, Mitternacht und feste Pausen. `ChipCase` schützt ungültige Bestände vor dem Überschreiben.
- `nightChannel.ts`, `nightPortal.ts` und `nightDisplay.ts` prüfen aktuelle Daten und Berechtigungen. Eine Überlastung des Empfangs leert die Ansicht vor der erneuten Synchronisierung. Ältere Tischgeräte behalten das bisherige Protokoll.
- `SetupPage`, `RebuyEditor` und `AddOnEditor` unterstützen kostenlose Runden durchgängig. `main.tsx` und `App.tsx` binden das Neuladen nach Updates an die Bestätigung im jeweiligen Tab.

## Nachweise und Grenzen

Die [Testanleitung](../TESTPLAN.md) enthält die vollständigen Befehle. Die neuen Abläufe sind in [Spielabende](../e2e/night-evening.spec.ts), [Klassik](../e2e/tournament-flow.spec.ts), [Updates](../e2e/pwa.spec.ts) und [Geräte](../scripts/test-peerjs.mjs) wiederholbar.

- TypeScript mit vollständiger Neukompilierung, ESLint, Sprachabgleich für 2.494 Schlüssel und beide Build-Pfade bestanden. Beide npm-Audits meldeten keine bekannten Schwachstellen.
- 1.925 Tests in 83 Dateien bestanden. Die Browsersuite umfasst 191 Szenarien je Browser. Beim ersten Durchlauf wartete WebKit einmal vergeblich auf die Übernahme der Offline-Seite. Alle 26 gezielten Wiederholungen für Updates und Transfer bestanden. Der Test wartet jetzt vor dem Neuladen auch auf die Übernahme. Die vollständigen Freigabeläufe sind über [GitHub Actions](https://github.com/rdzdbpsgct-max/7MountainPoker/actions/workflows/deploy.yml) nachvollziehbar.
- Die alte App konnte nach dem Installieren des Updates im ersten Tab sichtbar bleiben. Beim zweiten Wechsel mit der Korrektur genügte eine ausdrückliche Bestätigung. In beiden Fällen blieben Spielstand und Offline-Rücknahme erhalten.
- Drei simulierte Stunden mit 37 Messpunkten ergaben höchstens eine Sekunde Abweichung. Nach je 20 Öffnungen von Statistik und TV blieben Anzahl der Fenster, laufenden Intervalle und Kanäle stabil.
- Drei lokale Lighthouse-Desktopläufe der Startseite erreichten jeweils 100 Punkte für Leistung, Barrierefreiheit, Best Practices und SEO. Die Größen- und Zeitbudgets wurden eingehalten. Die separate Kategorie für automatisierte Agenten erreichte 50 Punkte. Die App stellt keine speziellen Agenteninformationen über llms.txt oder ein ARD-Manifest bereit.

Die Uhrprüfung simuliert drei Stunden. Die Browserläufe verwenden Chromium und WebKit mit verschiedenen Fenstergrößen. Stromsparverhalten, gesperrte Displays, einzelne Router und reale Kalender-Apps können sich auf physischen Geräten anders verhalten. Das bestehende Datenbankschema bleibt erhalten.
