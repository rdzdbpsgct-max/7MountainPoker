# 7.19.0 · Spieleraktionen und Kasse

17. Dezember 2026 · [Ausgangsstand 7.18.0](https://github.com/rdzdbpsgct-max/7MountainPoker/commit/f099c80f9e60d0767474f5e7a4dffd7cccc5c9fd) · [Qualitätsplan](superpowers/plans/2026-12-16-qualitaet-7-16-2-bis-7-22.md#v7190) · [Testplan](../TESTPLAN.md)

## Eingaben und Bestätigungen

Für alle Proben wurden getrennte Profile und erfundene Namen verwendet. Vor der Änderung bestanden 94 gezielte Logiktests und je zehn bestehende Browserfälle. Die folgenden Gegenproben decken zusätzliche Situationen ab.

| Probe | Vor der Korrektur | Ergebnis in 7.19.0 |
|---|---|---|
| Zweimal auf den offenen Betrag tippen | Der zweite Tipp stornierte die Zahlung in beiden Browsern. | Bestanden · Die Zahlung bleibt bestehen. Erst die Bestätigung am Hauptgerät hebt alle Zahlungen des Einstiegs auf. Einzelne Stornos bleiben in der Kasse verfügbar. |
| Nach offenen Beträgen filtern | Die nächste Person rückte direkt unter den Finger. | Bestanden · Die gebuchte Zeile bleibt bis zum Schließen der Zahlungsansicht sichtbar. Bei 48 und 96 Namen blieben Suchbegriff und Einstiegskennung erhalten. |
| Wiedereinstieg zweimal vor der nächsten Anzeige bestätigen | Im Test der Spieleraktionen entstanden zwei Einträge im Turnierprotokoll. | Bestanden · Mit blockiertem Schreibzugriff und nach Neustart standen acht Aktive, neun Einstiege und ein Ereignis in der Sicherung. |
| Während der Auszahlung den Reiter wechseln | In Chromium und WebKit erschien vor Abschluss der Speicherung eine von drei Auszahlungen bereits als erledigt. | Bestanden · Während der Wartezeit blieben alle drei Auszahlungen gesperrt und acht bestätigte Belege sichtbar. Danach gab es neun Belege. Ein Storno, ein abgebrochener Schreibversuch und eine erfolgreiche Wiederholung ergaben elf Belege. Nach Neuladen waren weiterhin genau zwei Auszahlungen verfügbar. |
| Deal nach dem dritten Platz | Bei 33,50 € konnte der Deal zusätzlich zu den verdienten 6,70 € das gesamte Preisgeld verteilen. Auch ein Cent Abweichung wurde akzeptiert. | Bestanden · Der Rechner reserviert die 6,70 €. Die beiden Aktiven können zusammen genau 26,80 € vereinbaren. Bereits gespeicherte Ergebnisse bleiben unverändert. |

Die [Browserfälle](../e2e/desk.spec.ts) blockieren Schreibvorgänge mit einer zweiten IndexedDB-Transaktion bis zur Freigabe durch den Test. Ein weiterer Test bricht das Speichern ab. Belege dürfen erst nach dem erfolgreichen Versuch erscheinen. Die [Spieleransicht](../e2e/players.spec.ts) prüft den vollständigen Storno separat.

**Bestanden** · Bei 320 × 568 Pixeln blieben der Timer und die Suchfelder bedienbar. Nach Bereichswechsel und erneutem Öffnen zeigte die Anmeldung wieder dieselbe Position. Bei einer neuen Suche verschwand die angefangene Betragseingabe. Ohne passenden Einstieg blieb die Buchung gesperrt. Die Schließen-Taste war bei der ersten Sichtprüfung auf zwei Zeilen verteilt. Nach der Korrektur hat sie eine eigene Mindestbreite und der Speicherstatus steht unter der Titelzeile. Die Browserfälle für die Kasse liefen außerdem bei 844 × 390 und 1280 × 720 Pixeln.

## Journal, Belege und Sicherung

**Bestanden** · Für 10 € Einsatz wurden 6 € bar und 4 € unbar gebucht. Der Stornobeleg Nr. 3 enthielt −4 €, die Zahlungsart, die Nummer 2 und die eindeutige Kennung der zweiten Buchung. Die Browserprüfung erfasste den Drucktext. Nach Neuladen im deutschen Profil und Rückspielen der Datei im neuen englischen Profil blieben 6 € bezahlt und 4 € offen. Zwei getrennte gleich hohe Einzahlungen von je 5 € blieben im [Logiktest](../tests/desk.test.ts) zwei Buchungen. Auch beim lokalen Offline-Neustart nach abgeschlossener Installation zeigten Chromium und WebKit auf Deutsch und Englisch je drei Belege, 6 € bezahlt und 4 € offen.

**Bestanden** · Drei Einstiege zu 10 €, ein Add-on zu 5 € und drei Kopfgelder zu 2 € ergaben 41 € Einzahlungen. Nach 1 € Rückgabe in bar und 1 € unbarer Nachzahlung lagen 28 € bar und 13 € unbar vor. Die Hausgebühr betrug 1,50 €.

| Platz | Preis | Kopfgeld | Ausgezahlt | Zahlungsart |
|---|---:|---:|---:|---|
| 1 | 16,00 € | 4,00 € | 20,00 € | Bar |
| 2 | 10,80 € | 2,00 € | 12,80 € | Unbar |
| 3 | 6,70 € | 0,00 € | 6,70 € | Bar |

Im Journal blieben 1,30 € bar und 0,20 € unbar. Die Summe der Spielerbilanzen zuzüglich der Hausgebühr betrug null Cent. Nach jeder Auszahlung ergaben auch die offenen Salden einschließlich Kasse null Cent.

**Bestanden** · Beim [Deal auf Handybreite](../e2e/desk.spec.ts) blieben vom 80-€-Topf nach dem dritten Preis von 16 € noch 64 €. Die Eingabe von 32,01 € neben 32 € sperrte die Bestätigung. Nach dem Abschluss und Neuladen enthielt das Ergebnis 32 €, 32 € und 16 €. [Rundungsproben](../tests/money.test.ts) prüfen ICM, Chip Chop und Even Split bis hinunter zu einem Cent Gesamtsumme.

## Tische und Freigaben

**Bestanden** · Bei 21 Anmeldungen und einer Grenze von 20 wartete eine Person ohne Platz und ohne Zahlung. Nach einem Ausscheiden erzeugte die doppelte Aufnahme mit Barzahlung einen Einstieg und einen Beleg. Die ergänzende Probe mit drei Achtertischen prüfte Platzwechsel, Auflösung und Finaltisch. Ein gesperrter leerer Platz blieb frei und ein reservierter belegter Platz unverändert. Bei zu wenig Kapazität unterblieb die Auflösung. Nach den Wechseln hatte jede aktive Kennung genau einen Platz und die Tische mussten ihre Bereitschaft erneut bestätigen.

## Gegenproben aus der unabhängigen Prüfung

Alle sieben Fälle schlugen vor ihrer Korrektur fehl. Die Prüfung umfasst auch den Fall, dass zwei Ansichten desselben Geräts kurz nacheinander mit verschiedenen Ergebnissen arbeiten.

| Fall | Geprüfte Wirkung |
|---|---|
| Warteliste nach zurückgenommener Nachmeldung | Ein anderer Name erlaubt die Wiederholung weiterhin. Derselbe Name mit anderer Großschreibung sperrt sie. Nach Neuladen bleiben sieben Aktive und die Warteliste erhalten. |
| Zwei Turniere gleichzeitig auszahlen | Keine der beiden ausstehenden Buchungen steht in der Sicherung. Nach Abbruch von A und erfolgreichem Abschluss von B gibt es vor und nach dem Neuladen nur den Beleg für B. Die separate Probe mit Ersatzspeicher verwirft eine veraltete Wiederholung. |
| Erster Treffer einer Tischsuche wechselt | Die Betragseingabe wird verworfen. Auch beim Zurückwechseln bleibt sie leer. |
| Rückgabe und Teilstorno kombiniert | Nach 6 € Einzahlung, 2 € Rückgabe, 6 € Einzahlung, Storno der ersten 6 € und 6 € Nachzahlung hebt der Gesamtstorno alle noch wirksamen Buchungen auf. Nach Neustart ist der bezahlte Betrag null. |
| Restcent beim Deal | Bei 30,01 € unter drei gleichberechtigten Spielern stehen 10 €, 10,01 € und 10 € im Ergebnis. Alle drei belegen Platz eins. Eine bewusst abweichende Verteilung berücksichtigt die Vereinbarung. |
| Finaltisch mit freiem ersten Sitz | Ohne Neuauslosung bleibt der zweite Sitz belegt. Mit Neuauslosung zeigt der Wechsel den vorherigen Tischnamen. |
| Turnierleitung im Querformat | Bei 844 × 390 Pixeln scrollt der gesamte Dialog. WebKit setzte die Position nach dem Öffnen zunächst durch die Fokussierung der Überschrift von 90 auf 0 Pixel zurück. Die Überschrift erhält den Fokus jetzt ohne Scrollbewegung. Die Anmeldung steht erneut bei 90 Pixeln. |

## Freigabe und Grenzen

- **Bestanden** · Neuinstallation, Lint, Übersetzungsprüfung und Handbücher. 1.941 englische Schlüssel sowie je Sprache 17 Abschnitte, 54 Antworten und 14 Tastenkürzel. 1.703 Unit- und Komponententests in 43 Dateien.
- **Bestanden** · Produktionsbuild für den Stammpfad und den GitHub-Pages-Unterpfad. Je 120 Szenarien in Chromium und WebKit ohne automatische Wiederholungen. Die Prüfungen für Pull Requests umfassen jetzt beide Kassen- und Spielerdateien.
- **Bestanden** · Die Paketprüfung der Produktionsabhängigkeiten meldete keine Treffer. Die Prüfung einschließlich Entwicklungspaketen bestand die Schwelle „hoch“.
- **Offen** · Vier moderate Meldungen in der Entwicklungskette von Workbox über `glob` und `minimatch`. Die vorgeschlagene automatische Korrektur erfordert einen inkompatiblen Wechsel des PWA-Plug-ins. Die Abhängigkeiten blieben unverändert.
- **Offen** · Die [Geräteproben](superpowers/plans/2026-12-16-qualitaet-7-16-2-bis-7-22.md#geräteproben-mit-gesondertem-nachweis) mit echten Mobilgeräten, Drucker, Bargeld, mehreren physischen Tischen und mehrstündigem Betrieb stehen aus.

Speicherung und Betrieb bleiben lokal. Sicherungsformat und Austauschlinks bleiben unverändert.
