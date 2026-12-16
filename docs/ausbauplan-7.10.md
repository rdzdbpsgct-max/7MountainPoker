# 7Mountain Poker · Prüfung und Ausbauplan

**Stand 16. Dezember 2026 · 7.16.2** · Ausgangspunkt [7.9.0 bei eac07d9](https://github.com/rdzdbpsgct-max/7MountainPoker/tree/eac07d91f4efeeffddb5efcaa9a9fe9e13dd2b99) · ursprünglicher Prüfstand 7.10.0

## Umsetzungsstand 7.16.2 · 16. Dezember 2026

| Version | Geliefert | Zum Nachlesen |
| --- | --- | --- |
| 7.13.0 | Saisonfinale mit Qualifikation, Rangbonus, Zuschuss, Sieg-Szenario und Meisterhistorie | [Monatsliga](handbuch.de.md#monthly-league) |
| 7.14.0 | Favoriten, Stammgäste, Ligavorgaben, nächster Spieltag, mobile Uhr und Zahlungen | [Heimrunde](handbuch.de.md#home-night) |
| 7.14.1 | Gemeinsame Quelle für Hilfe und zwei Handbücher, lokalisierte Ausgaben und automatische Sprachprüfungen | [Handbuch](handbuch.de.md) · [English guide](manual.en.md) |
| 7.15.0 | Spielerprofile, direkte Duelle, Saison- und Ligarekorde, Rückblick zum Teilen und optionale TV-Highlights | [Spielerprofile](handbuch.de.md#career) |
| 7.16.0 | Gerätewechsel mit aktuellem Spielstand, Sicherungsübersicht, geführtes Einspielen und vier Offline-Prüfungen | [Gerätewechsel](handbuch.de.md#device-transfer) · [Offline-Probe](handbuch.de.md#offline-check) |
| 7.16.1 | Getrennte Währungen, Gewinnverlauf nach Turnier und zusätzliche Kontrollen für Sicherungen | [Statistik](handbuch.de.md#career) · [Import](handbuch.de.md#device-transfer) |
| 7.16.2 | Pausierte Uhr, letzte Speicherung vor dem Schließen und Wiederanlauf nach Schreibfehlern | [Prüfbericht](pruefbericht-7.16.2.md) · [Qualitätsplan](superpowers/plans/2026-12-16-qualitaet-7-16-2-bis-7-22.md) |

Die vier Ausbauprioritäten für Heimrunden sind umgesetzt. P3 mit mehreren Starttagen bleibt optional. Die Übergabe zwischen getrennten Browserprofilen ist automatisiert geprüft. Eine echte Geräteübergabe und ein längerer Test im Flugmodus bleiben Teil der Vor-Ort-Probe.

Die folgenden Messungen und Schätzungen bleiben dem damaligen Versionsstand zugeordnet. Reale Geräte, Drucker, Lautsprecher und die Kopplung über zwei getrennte Geräte erfordern weiterhin einen Praxistest. [Aktueller Prüfablauf](../TESTPLAN.md).

## Umsetzungsstand 7.12.0 · 15. Dezember 2026

Der Ausgangsbefund und die Aufwandsschätzung unten beziehen sich auf 7.10. P2 ist in 7.12 umgesetzt. Für Schnellstart und Assistent gilt die Grenze 48. Unter Spieler stehen 20, 48 und 96 zur Wahl. Die Freigabe auf den konkreten Geräten des Gastgebers bleibt eine praktische Prüfung.

| Bereich | Umgesetzt und automatisiert geprüft | Verbleibende Abnahme |
|---|---|---|
| P0 · Lokaler Betrieb | Wiederaufnahme, Offline-Runde, lokale TV-Verbindung, fehlgeschlagene Schreibvorgänge und Dateiprobe | Mehrstündiger Flugmodus auf echten Geräten, Sperren und Stromsparmodus, zweiter Bildschirm, Ausdrucke, Wechsel auf Ersatzgerät und Test mit fünf Gastgebern |
| P1 · Kasse | Beträge in Cent, Geldart, Anfangsbestand, Zuschuss, Rückgabe, verknüpftes Storno, Beleg, Auszahlung und Bargeldvergleich. Nach 6 € plus 4 € und Storno der 4 € bleiben bei 10 € Einsatz auch nach dem Laden 4 € offen. | Belegdruck und Bargeldabgleich am Spielabend. Die Zählung ist ein temporärer Vergleich. |
| P1 · Anmeldung | Aufteilung von 21 Namen auf 20 Startplätze und einen Warteplatz. Bestätigtes Nachrücken mit genau einer Buchung. Namenslisten und einfache CSV-Dateien mit Namen in der ersten Spalte | Ablauf an der realen Anmeldung erproben und Rückmeldung zu Spaltenformaten einholen |
| P1 · Tische | Platzsuche, Sitzkartendruck, manuelle oder automatische Verwaltung, Vorschau von Auflösung und Finaltisch, Übernahme in die Rücknahmehistorie. 1.000 reproduzierbare Verteilungen im Test | Ausdrucke und Laufwege im Raum prüfen. Vor einer weiteren Buchung zurücknehmen. |
| P2 · Regeln | Haus- und Vereinsprofil, Prüfliste, private Entscheidungen mit Rücknahme, Handbestätigung je belegtem Tisch. Nach dem Wiederladen blockiert der noch offene Tisch die Freigabe. Ausnahmen verlangen eine Begründung und gelten für die aktuelle Hand. | Gastgeber müssen die Profile und den Umgang mit Ausnahmen abnehmen |
| P2 · Wiederanlauf | Schreib- und Leseprobe, Test des Sprachpakets und des lokalen TV-Kanals. Beim Laden hat die Wiederaufnahme Vorrang vor der zuletzt geöffneten Registerkarte. Getrennte Datenbank für eine geprüfte Testkopie. Rettungsdatei aus dem Arbeitsspeicher bei Schreibfehlern. | Ersatzgerät, Offline-Ansagen und echte Lautsprecher prüfen |
| P2 · 48 und 96 Personen | Test mit sechs Tischen zu acht Personen, einem Nachrücker, vier Wiedereinstiegen, zwei Wiederaufnahmen, Finaltisch und 530 € bei 53 Einsätzen. Browserprobe mit eingespielter Sicherung, Suche, Tischfilter und Handfreigabe. Listenstart und Wiederaufnahme mit 48 und 96 Personen | Feldtest mit 6 bzw. 12 Tischen und dem vorgesehenen Geräteaufbau |
| P3 · Mehrere Starttage | Weiterhin abhängig von stabiler P2 und Bedarf aus realen Spielabenden | Regel für Mehrfachqualifikationen festlegen, Reststacks und Prüfsumme implementieren, doppelte Dateiübergabe und Auslosung prüfen |

**Messung zur Einordnung.** Lokaler Produktionsbuild 7.12.0, je ein erfolgreicher Chromium-Lauf parallel zur übrigen Testsuite. Der Start misst die Zeit vom Klick bis zum letzten Namen im Sitzplan, die Suche vom Füllen des Suchfeldes bis zu einem Treffer. Die Zeiten enthalten die Testautomation. Sie sagen wenig über die Leistung eines konkreten Mobilgeräts aus.

| Feld | Fenster in CSS-Pixeln | Start | Suche |
|---|---|---:|---:|
| 48 Personen an 6 Tischen | 1280 × 720 | 164 ms | 95 ms |
| 96 Personen an 12 Tischen | 390 × 844 | 71 ms | 30 ms |

Der vollständige Lauf bestand 1.611 Vitest-Tests und je 68 Browserfälle in Chromium und WebKit, darunter die Wiederaufnahme nach einem Start aus der Übersicht. Die Messwerte stehen als Playwright-Anmerkungen zur Verfügung. Die App sendet keine Messdaten.

**Nächster Schritt am Spielabend.** Die [Abnahmeliste](#abnahme) mit eigenen Testdaten in einem getrennten Browserprofil durchführen. Je Gerät Betriebssystem, Browser, Fenstergröße, Stromsparmodus, Startzeit, Suchzeit und Abweichungen notieren. Bei einer Abweichung zuerst die vollständige Sicherung und den letzten Beleg prüfen.

## Entscheidung für den nächsten Spielabend

Für eine Runde mit bis zu 20 Personen sind die größten Risiken ein verlorener Spielstand, eine falsche Sitzzuordnung und eine unklare Abrechnung. Die erste Ausbaustufe behebt konkrete Fehler in diesen Abläufen und verkürzt den Weg zur Uhr. 7.11 ergänzt das lokale Zahlungsjournal mit Teilzahlungen und Storno. Der vorhandene Bezahlt-Schalter bleibt der schnelle Weg für ein Homegame.

Für den Verein gibt es eine Anmeldung mit Warteliste und automatische Achtertische ab 21 Personen. Bei eigener Verteilung vor dem Start freie und gesperrte Plätze vergleichen. Mehrere Starttage bleiben als P3 geplant.

Ein Gerät führt das Turnier. Darauf stehen alle für den Spielabend nötigen Daten zur Verfügung. Beim ersten Laden werden die statischen Dateien abgerufen. Nach erfolgreicher Zwischenspeicherung braucht der Spielbetrieb weder Backend noch Anmeldung. Für einen zweiten Bildschirm reicht ein weiteres Fenster am selben Gerät. Eine Fernbedienung auf einem anderen Gerät braucht weiterhin die ausdrücklich aktivierte Online-Kopplung.

**Lesepfade** · [Befunde](#befunde) · [Messwerte](#messwerte) · [Ausbau](#ausbau) · [Abnahme](#abnahme) · [Recherche mit fünf Produkten und Regelvergleich](produktvergleich-7.10.md) · [Architektur](architecture.md) · [Vorheriges Audit](audit-7.9.md)

## Befunde

Geprüft wurden Code, lokale Produktionsbuilds und ausgewählte Abläufe mit künstlichen Turnieren. Die Berichte beziehen sich auf den Entwicklungsstand. Eine Nutzungsstudie und die Abnahme auf physischen Geräten stehen aus.

| Risiko und Ausgangslage in 7.9 | Änderung im Arbeitsstand 7.10 | Was bleibt zu prüfen oder auszubauen |
|---|---|---|
| Hoch · Ein zweites Hauptfenster konnte mit einem älteren Stand schreiben. | [Fenstersperre](../src/domain/directorLock.ts) vor dem Laden des Speichers, eigener Weg für TV und gekoppelte Geräte. Nach dem Schließen des ersten Fensters ist eine Übernahme möglich. | Ohne Web Locks erscheint eine Warnung. Keine Koordination zwischen Browserprofilen, Geräten oder unterschiedlichen Webadressen. |
| Hoch · Beim Fehlschlag des Turnierabschlusses lag „Erneut versuchen“ außerhalb des aktiven Dialogs. | [Ergebnisdialog](../src/components/TournamentFinished.tsx) zeigt den Fehler und blockiert die Rückkehr bis zum erfolgreichen Schreiben. Der Browserfall bricht eine echte IndexedDB-Transaktion ab. | Bei dauerhaft vollem Speicher Fenster offen lassen, Ergebnis separat sichern, Speicherplatz schaffen und erneut versuchen. Mobile Betriebssysteme können Seiten ohne vorherige Warnung beenden. |
| Hoch · Nach verteilter Sitzliste konnte der Start nochmals auslosen. Bei Auflösung und Finaltisch konnten Spieler ohne Platz bleiben. | [Startplanung](../src/domain/startPlan.ts) erhält einen gültigen vollständigen Plan. [Tischlogik](../src/domain/tables.ts) berücksichtigt Sperren und Kapazität. Die [Testfälle](../tests/table-safety.test.ts) enthalten unterschiedlich große Tische. | Während einer unvollständigen Neuverteilung können ungesperrte Personen wechseln. Die Bestätigung jeder einzelnen Umsetzung ist ein Folgeprojekt. |
| Hoch · Ein erneuter Einstieg über dieselbe alte ID konnte eine zweite aktive Teilnahme erzeugen. Nachmeldung, Suche und Stack-Korrektur waren inkonsistent. | Ein aktiver Einstieg je Person, Platzprüfung, Namensfeld, vollständige Gegnerliste auch bei Suche, Startstack für Nachrücker und Rückgabe des zuletzt erfassten Stacks bei Korrektur. [Aktionen und Tests](../tests/tournamentActions.test.tsx) | Gleichnamige Personen brauchen heute verschiedene Anzeigenamen. Anmelde-ID und Warteliste folgen. |
| Hoch · Mystery-Gewinn und Einsatz konnten einander überschreiben. Eine Korrektur konnte das falsche Los betreffen. | [Turnierberechnung](../src/domain/tournament.ts) und [Spielaktionen](../src/hooks/useTournamentActions.ts) trennen Einsatz, Los und Gewinn. Lose gleichen Werts werden einzeln gezählt. Ein gesponserter Pool mit Einstiegspreis null ist möglich. | In älteren Spielständen bereits verlorene Zuordnungen oder überschriebenes Startgeld lassen sich nicht verlässlich rekonstruieren. Vor Übernahme Kasse und Restlose vergleichen. |
| Hoch · Listenänderungen konnten Auszahlungen ersetzen. Die Vorschau zeigte Köpfe × Startgeld als Preispool. | Manuell gewählte Aufteilung bleibt bestehen. [Startübersicht](../src/components/SetupTabReview.tsx) trennt Einzug, Bountys, Hausgebühr, Zuschuss, Garantieausgleich und Nettopool. Feste Beträge werden in Cent geprüft. | Altdaten ohne Kennzeichen werden bei exakter Übereinstimmung mit der damaligen Standardverteilung als automatisch behandelt. Teilzahlungen und Auszahlungsquittungen fehlen. |
| Hoch · Ein Downloadversuch galt als Sicherung. Ein blockierter Download konnte vor dem Ersetzen unbemerkt bleiben. | [Sicherungsdialog](../src/components/DataBackupModal.tsx) prüft den erzeugten Inhalt und verlangt beim gewählten Vorab-Export die Speicherbestätigung. Der Zeitstempel folgt dieser Bestätigung. Frühere Zeitstempel gelten als unbestätigt. | Der Browser kann keine abgelegte Datei garantieren. Ein Rohdatenexport ist keine einspielbare Sicherung. Eigene Audiodateien separat sichern. |
| Hoch · Vorlagen-Schnellstart konnte Daten aus einer anderen Runde übernehmen und einen Spielstand verwerfen. | Eigene Runde mit Platzhaltern, Übernahme der Währung und zentrale Prüfung aller Startwege. Wiederherstellbaren Spielstand vor Ersetzen bestätigen. Bei mehr als 20 Namen blockiert die Liste mit Hinweis, Dubletten sind vorab sichtbar. | Der Direktstart ersetzt die laufende Konfiguration. Für individuelle Einstellungen zuerst eine Vorlage speichern. |
| Mittel · Drei Kopfzeilen auf kleinen Geräten und vertikal gestapelte Uhr im Querformat. Der erste Klick auf „Spieler“ konnte das gesuchte Feld ausblenden. | [Kompaktes Menü](../src/components/AppHeader.tsx), kurze Startseite, höhenabhängige Uhr und [Sprungnavigation](../src/components/modes/GameModeContainer.tsx). Der Regler ist per Tastatur bedienbar und respektiert eine pausierte Uhr. | Lange Namen, Bildschirmtastatur, 200 % Textzoom, große Blinds, Pausen und Drehung während einer Eingabe mit echten Geräten abnehmen. |
| Mittel · Eine externe Kopplung konnte schon beim Öffnen der Funktion anlaufen. Synthetische Sprache und Betriebsstatistiken konnten Dienste nutzen. | [Geräte verbinden](../src/components/OnlinePairing.tsx) erst auf ausdrückliche Aktion. Lokale Systemstimmen, vorhandene Sprachdateien bei fehlgeschlagenem Update behalten. [Externe Messung](../src/monitoring/policy.ts) erfordert bewusstes Aktivieren beim Build. | Fehlt eine passende lokale Stimme, kann die Ersatzansage ausbleiben. Sprachpaket vorher laden und testen. Optionale echte Fernverbindung mit zwei Geräten steht als Feldtest aus. |
| Mittel · Wiederverwendung des Anwendungszustands und große Komponenten erschweren Änderungen. | Startplanung und Sperre liegen außerhalb von React. Neue fachliche Tests prüfen Invarianten über konkrete Fehlerfälle. | App.tsx umfasst weiter rund 1.400 Zeilen. Abschluss, Start und Geräteanbindung einzeln auslagern, jeweils mit Verhaltensprüfung. |

### Vorher und nachher

| Bereich | 7.9.0 | 7.10.0 |
|---|---|---|
| Schnellstart bei 390 × 844 | [Bisherige Startseite](bilder-7.10/vor-setup-390.png) | [Vorlagen direkt erreichbar](bilder-7.10/nach-setup-390.png) |
| Timer bei 390 × 844 | [Bisherige Kopfzeile](bilder-7.10/vor-game-390.png) | [Uhr mit Sprungnavigation](bilder-7.10/nach-game-390.png) |
| Querformat bei 844 × 390 | [Uhr außerhalb des Bildschirms](bilder-7.10/vor-game-844.png) | [Uhr und Starttaste sichtbar](bilder-7.10/nach-game-844.png) |
| Laptop bei 1280 × 720 | [Bisherige Ansicht](bilder-7.10/vor-game-1280.png) | [Kompaktere Höhe](bilder-7.10/nach-game-1280.png) |

### Kontrollrechnung für einen Turnierstart

Vier Personen zahlen je 10 € Startgeld und 2,25 € Kopfgeld. **49 € müssen eingesammelt werden.** Davon sind 9 € Kopfgelder. Aus 40 € Startgeldern gehen 4 € Hausgebühr ab. Mit 1 € zugesagtem Zuschuss bleiben 37 €. Eine Garantie von 42 € erfordert weitere 5 €. Der Preisplan kann also 42 € verteilen. Die 6 € Zuschuss kommen vom Veranstalter. [Automatisierter Rechenfall](../tests/start-plan.test.ts)

## Messwerte

Gemessen wurde die Oberkante der ersten Aktion „Direkt starten“ bei Turbo und der Start/Pause-Taste im Spiel in CSS-Pixeln ab dem oberen Bildschirmrand. **Je Spalte steht Chromium links und WebKit rechts.** Kleinere Werte bedeuten hier einen kürzeren Weg zur Aktion. Der Spielknopf ist 52 Pixel hoch. Auf einem Bildschirm mit 390 Pixel Höhe muss seine Oberkante daher spätestens bei 338 liegen.

| Breite × Höhe | Schnellstart vorher | Schnellstart jetzt | Spiel vorher | Spiel jetzt |
|---|---:|---:|---:|---:|
| 320 × 568 | 753 / 753 | 160 / 160 | 498 / 498 | 400 / 400 |
| 375 × 667 | 689 / 689 | 160 / 160 | 519 / 519 | 421 / 421 |
| 390 × 844 | 689 / 689 | 160 / 160 | 524 / 524 | 426 / 426 |
| 844 × 390 | 566 / 566 | 191 / 191 | 662 / 713 | 239 / 239 |
| 768 × 1024 | 566 / 566 | 191 / 191 | 685 / 685 | 631 / 631 |
| 820 × 1180 | 566 / 566 | 191 / 191 | 705 / 704 | 651 / 650 |
| 1024 × 768 | 514 / 566 | 191 / 191 | 683 / 683 | 513 / 512 |
| 1280 × 720 | 514 / 514 | 193 / 193 | 609 / 683 | 502 / 502 |
| 1366 × 768 | 514 / 514 | 193 / 193 | 641 / 639 | 515 / 514 |
| 1440 × 900 | 514 / 514 | 193 / 193 | 666 / 665 | 666 / 665 |

Profil je Lauf frisch, Deutsch, dunkles Schema, Assistent und Tour als erledigt markiert, acht Platzhalter, ohne Erinnerungsbanner. Unter 1024 Pixel Breite war die mobile Touch-Emulation aktiv. Gemessen wurden der sichtbare Bereich, die tatsächliche Trefferfläche in der Mitte der Schaltfläche und die Dokumentbreite. In allen 20 Kombinationen waren beide Aktionen vollständig im Bild. Kein Dokument hatte horizontalen Überlauf. Sichtbare Buttons und Eingabefelder der gemessenen Start- und Spielansichten erreichten 44 × 44 Pixel. Die Messung gilt für diese Ansichten. Ein Wiederaufnahmehinweis erhält bewusst Vorrang.

Das Projekt setzt 44 × 44 CSS-Pixel als Ziel für primäre Aktionen. WCAG 2.2 AA nennt 24 × 24 mit Ausnahmen für [Zielgrößen](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html). Für die Abnahme gelten außerdem [Umbruch bei 320 CSS-Pixeln](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html) und [sichtbarer Tastaturfokus](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html). Die automatisierte axe-Prüfung deckt ausgewählte Ansichten nach WCAG 2.1 A/AA ab. Eine vollständige Konformitätsprüfung einschließlich Screenreadern ist offen.

## Ausbau

### Ein Bedienmodell für drei Arten von Spielabenden

| Aufgabe | Handy | Laptop | Erweiterte Optionen |
|---|---|---|---|
| Kleine Runde | Turbo, Standard oder Deep Stack, Zahl wählen, „Los!“ | Gleicher Weg oder vorhandene Vorlage | Namen, Struktur und Hausregeln bleiben aufklappbar. |
| Verein | Person suchen, Einstieg und Sitz in einer Ansicht bestätigen | Anmeldung, freie Plätze, offene Beträge gleichzeitig sehen | Serien, Gäste und Liga nach Bedarf einblenden. |
| Mehrtischturnier | Tisch wählen, Person antippen, Aktion bestätigen | Uhr in der Mitte, Tischbelegung und vorgemerkte Wechsel daneben | Warteliste, Hand für Hand, Belege und Sanktionen nur bei aktiver Funktion. |
| Abschluss | Offene Beträge zuerst, anschließend Ergebnis und Backup | Kassenabgleich, Vorschau für Druck und Ligaübernahme | Interne Kassenliste und öffentliche Ergebnisliste getrennt erzeugen. |

Die Tabelle beschreibt das Zielbild. Ein Spielabend startet mit den bestehenden Voreinstellungen. Weitere Funktionen erscheinen beim jeweiligen Arbeitsschritt. Die Uhr und der Weg zurück bleiben beim Wechsel zwischen Bereichen erkennbar. Häufige Aktionen wie Pause brauchen einen Tipp. Beim Ersetzen von Daten, einem Auszahlungsstorno oder einer Tischauflösung zeigt die App vorab die Auswirkungen.

### Reihenfolge und Abnahme

Grobe Schätzung in Personentagen für eine mit dem Projekt vertraute Person, inklusive Tests und Dokumentation. Gerätebeschaffung, Wartezeiten auf Testabende und offene Regelentscheidungen sind nicht enthalten. Die Spannen sind Planungshilfen. Nach jeder Etappe entscheidet das Ergebnis über den nächsten Schritt.

| Priorität | Lieferumfang | Voraussetzung | Abnahme | Aufwand |
|---|---|---|---|---:|
| P0 · Freigabe des lokalen Stands | Realgeräte, Stromsparmodus, Sperren, Backup-Rückspiel, zwei Bildschirme, Druck, Abbruch beim Speichern | Produktionsbuild und getrenntes Testprofil | Eine komplette Runde im Flugmodus. Nach Aktualisierung gleiche Ergebnisse und keine doppelte Buchung. | 1–2 |
| P1 · Kassenjournal | Pro Einstieg einzelne Zahlungen, Geldart, Rückgabe und Storno mit Verweis auf Original, Ausgangskasse, Auszahlungsbestätigung, nummerierter Beleg | Eindeutige Einstiegs-ID und Kassenabgleich in Cent | Bei 10 € Soll, 6 € und 4 € Zahlung sowie Storno der letzten Zahlung bleiben 4 € offen. Wiederholen und Wiederherstellen ändern die Summe nicht. TV und Ergebnislink enthalten keine Zahlungsdetails. | 4–7 |
| P1 · Anmeldung | Lokale Teilnehmer-ID, Status angemeldet, anwesend, wartend, gesetzt oder ausgeschieden. Vorschau für CSV und Zwischenablage. Bestätigung für Stack, Zahlung und Platz. | Kassenjournal und stabile Personenreferenz | Bei 21 Anmeldungen und 20 freien Plätzen hat genau eine Person keinen Stack und keinen Einsatz. Nachrücken erzeugt genau eine Buchung. | 4–6 |
| P1 · Tischleitung | Tisch- und Platzsuche, Vorschau für Auflösung und Finaltisch, Weg von Platz zu Platz, Druck einzelner Sitzkarten, Rücknahme in einem Schritt | Anmeldung und Plätze | In 1.000 reproduzierbaren, zufällig erzeugten Verteilungen bleibt jede aktive ID genau einmal gesetzt oder die Aktion wird vor jeder Änderung abgebrochen. | 4–6 |
| P2 · Turnierregeln | Wählbare Hausregeln, Bestätigung von Button und Blinds, Chipwechsel-Checkliste, Hand-für-Hand-Status je Tisch, private Entscheidungen mit Korrektur | Tischleitung und Regelabnahme durch Gastgeber | Bei zwei fertigen von drei Tischen bleibt die nächste Hand gesperrt. Wiederaufnahme erhält den offenen Tisch. Die Leitung entscheidet über Ausnahmen. | 3–5 |
| P2 · Größere Felder | Erst 48, dann optional 96 Personen mit Suche, Tastaturnavigation, Filtern und Leistungsprofil. Alle Importgrenzen und Fehlermeldungen gemeinsam anpassen. | P1, Probelauf und Lastmessung | Sechs Tische mit acht Personen, Nachrücker, vier Wiedereinstiege, zwei Neustarts, Finaltisch, Abgleich und Sicherungsrückspiel ohne Verlust. | 3–5 |
| P2 · Wiederanlauf und Wartung | Lokaler Bereitschaftstest für Speicher, Sprache und TV. Letzte erfolgreiche Sicherung und Wiederherstellungsprobe unterscheiden. Fehler beim Speichern mit Exportweg. | Vor größerem Einsatz parallel zur Kasse beginnen | Ein Ersatzgerät übernimmt per geprüfter Datei. Neue Version kann Altstand laden. Beschädigte Datei verändert nichts. | 2–4 |
| P3 · Mehrere Starttage | Reststacks pro Starttag abschließen. Dateiübergabe mit Prüfsumme, Dublettenabgleich, definierter Auswahlregel und gemeinsamer Auslosung | Erst nach Bedarf aus realen Spielabenden und stabiler P2 | Ein doppelt eingelesener Starttag zählt einmal. Chip- und Geldsumme stimmen vor dem Neustart mit allen ausgewählten Starttagen überein. | 5–9 |

**Empfohlenes erstes Paket nach der Freigabe** umfasst die drei P1-Zeilen mit zusammen 12–19 Personentagen. Schon das Journal allein lässt sich am Spielabend nutzen. Bei einem reinen Homegame kann die Entwicklung danach pausieren.

### Technische Entscheidungen für die Umsetzung

1. **Eine maßgebliche Datenbank.** Den lokalen Turnierstand über die vorhandene Schreibwarteschlange ändern. Jede neue Aktion bekommt eine ID. Eine doppelte Bestätigung mit derselben ID hat keine zweite Wirkung. Erst speichern, dann im Journal als abgeschlossen zeigen. Die [Web Locks API](https://developer.mozilla.org/en-US/docs/Web/API/LockManager/request) koordiniert Fenster derselben Herkunft. Sie ersetzt keine Sicherung.
2. **Kassenjournal als Erstes.** Im Domänenmodell Turnier-ID, Personen-ID, Einstiegs-ID und Buchungs-ID trennen. Beträge in ganzzahligen Cent erfassen. Gegenbuchungen referenzieren das Original. „Bezahlt“ erzeugt die noch offene Summe. Eine alte, belegte Zahlung kann als Anfangsstand übernommen werden. Ohne Nachweis bleibt der Zahlungsstatus unbekannt. Die Kassenprobe lautet Anfangsbestand plus Eingänge und Zuschüsse abzüglich Rückgaben und Auszahlungen gleich gezählter Endbestand. Differenz vor Abschluss zeigen.
3. **Vorschau vor Übernahme.** Für Tischwechsel zuerst aus dem unveränderten Stand den Plan berechnen. Vor Bestätigung erneut gegen die Ausgangsversion prüfen. Bei Änderungen neu berechnen. Den vollständigen Plan in einem Schritt anwenden oder verwerfen. Ein Test vergleicht aktive Personen, Sitzmenge und Chipgesamtstand vor und nach jedem Wechsel.
4. **Lokale Übergabe.** Versionierte Sicherung mit Zeit, App-Version, Umfang und optionaler Prüfsumme. Eine Prüfsumme erkennt versehentliche Änderungen. Sie belegt keine Herkunft. Neue Journalfelder brauchen gültige Fremdschlüssel, Migrations- und Rückspieltests. Private Felder über eine Positivliste aus TV, Zwischenablage, QR, 7MPX und öffentlichen Druckansichten fernhalten. Keine neue zentrale Datenbank, kein Konto und kein Synchronisationsdienst.
5. **Ausfallsicherheit.** Ein vorab geladenes Sprachpaket verwenden. Browserstimmen nach [localService](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesisVoice/localService) filtern. Bei jeder Pause lokal den letzten erfolgreichen Schreibzeitpunkt sichtbar machen. Der Timer arbeitet mit Zeitstempeln. Nach Rückkehr aus dem Hintergrund erhalten tatsächliche Restzeit und eine bewusste Entscheidung über Weiterlaufen Vorrang. Seitenereignisse sind bei Prozessabbruch keine Speichergarantie.
6. **Kleine getrennte Änderungen.** Zuerst eine Funktion für die Abschlusszustände offen, schreibt, gespeichert und fehlgeschlagen aus App.tsx herauslösen. Danach die Zustandsübergänge für Anmeldung und Kasse isolieren. Fachlogik bleibt unter src/domain, Komponenten zeigen Ergebnisse und lösen Aktionen aus. PDF und Screenshots weiter bei Bedarf laden. Den Start ohne PeerJS-Verbindung testen.
7. **Regelprofile.** Die [Poker TDA](https://www.pokertda.com/view-poker-tda-rules/) liefert Orientierung unter anderem für Platzwechsel, Chipwechsel und Bedenkzeit. Regelnummern und konkrete Abweichungen stehen im [Produktvergleich](produktvergleich-7.10.md). Die Entscheidung bleibt bei der Turnierleitung. Aus diesem Vergleich folgt keine Zertifizierung.

### Datenschutz und Betriebsgrenzen

- Die installierte App und der Browser müssen Zugriff auf dieselben Daten haben. Verschiedene Geräte, Profile, die beiden veröffentlichten Webadressen oder private Browserfenster können getrennte Datenbestände besitzen. Auf einem neuen Gerät eine geprüfte Sicherung im vorgesehenen Zielprofil einspielen. Das alte Gerät bis zur Kontrolle unverändert lassen.
- IndexedDB und Cache Storage unterliegen [Speichergrenzen und möglicher Löschung durch den Browser](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria). Die App fordert dauerhaften Speicher an, eine Zusage ist browserabhängig. JSON-Dateien enthalten Namen und Zahlungen im Klartext. Geschützten lokalen Speicher verwenden. Das Backup enthält keine selbst aufgenommenen Audiodateien.
- Für TV am selben Laptop genügt ein zweites Fenster über [BroadcastChannel](https://developer.mozilla.org/en-US/docs/Web/API/Broadcast_Channel_API) in derselben Speicherpartition. Für ein Handy als Fernbedienung vermittelt [PeerJS](https://peerjs.com/client/getting-started) die Verbindung. Wer vollständig offline bleiben möchte, lässt die Kopplung aus. Ein geteiltes Ergebnis oder eine Einladung verlässt bewusst das Gerät.
- Beim normalen Build ist das externe Monitoring aus. Lokale Zähler bleiben im Browser. Statische Dateien und Aktualisierungen können bei bestehendem Netz vom jeweiligen Host abgerufen werden. Der Offline-Test beginnt erst nach abgeschlossener Erstinstallation.
- Eine eigene Authentifizierung ist für das vertraute Hauptgerät nicht vorgesehen. Bildschirm sperren, Sicherungen privat halten, öffentliche Anzeige auf notwendige Angaben begrenzen. Ein Gerätewechsel mit gleichzeitig aktiven Ständen bleibt eine manuelle Übergabe.

## Abnahme

### Automatisierte Nachweise

| Prüfung | Lokaler Befund |
|---|---|
| Lint, TypeScript und Vitest | ESLint und beide Produktionsbuilds erfolgreich. 1.592 Tests in 37 Dateien. jsdom meldet im Testprotokoll fehlende Canvas-Unterstützung. Bildausgabe separat am Gerät prüfen. |
| Playwright | 58 Fälle je Browser, alle 116 Durchläufe in Chromium und WebKit ohne Wiederholungen bestanden. Das zuvor fehlschlagende WebKit-Menü wurde durch Fokuswechsel außerhalb des Menüs anstelle des Fokusverlusts eines einzelnen Elements korrigiert. |
| Speichern | Fehler beim Ergebnis-Commit, Wiederholen, Blockierung des zweiten Hauptfensters, Freigabe und TV-Ausnahme. Import mit 1, 15 und 220 Ergebnissen, jeweils mit und ohne Vorab-Download und nach zwei Neustarts. |
| PWA | Installation, Offline-Neuladen, Start und Pause, sieben Eliminierungen, Abschluss und erneuter Aufruf der Historie ohne Netz. Getrennte Prüfung der Sprache im Laufzeitcache. |
| Build-Größe | Standardbuild mit 95 Einträgen und 3.022,03 KiB Vorab-Cache. Das Einstiegsskript belegt komprimiert 117,05 kB. 38 JavaScript-Dateien enthalten das Markierungsmerkmal des React Compilers. Größen des Vorab-Caches sind unkomprimierte Buildangaben. Sprachdateien werden getrennt geladen. |
| Paketprüfung | npm meldete am Prüftag keine bekannten Schwachstellen für die Produktionsabhängigkeiten. Beim Einbeziehen der Entwicklungswerkzeuge meldete npm 13 moderate Einträge. Darunter sind transitive Abhängigkeiten über minimatch. Kein erzwungenes Hauptversionsupdate. |

**Wartung aus 7.10, in [7.16.2](pruefbericht-7.16.2.md) neu bewertet.** Die Abhängigkeiten von ESLint und Workbox in einem eigenen Branch einzeln aktualisieren. Die aktuelle minimatch-Vorgabe der 10er-Reihe erhalten, solange die Workbox-Dateimuster sie benötigen. Danach Dateiliste, Offline-Start und beide Basispfade vergleichen. Die Paketprüfung ist eine Momentaufnahme. Sie ersetzt keine Überprüfung des gesamten Programms.

**Messziele für den nächsten Testabend.** Mindestens fünf Gastgeber führen jeweils zwei Aufgaben ohne Hilfe aus. Vier von fünf sollen eine Standardrunde in unter 30 Sekunden einrichten und eine Person in unter zehn Sekunden finden. Keine unbemerkten Doppelbuchungen und keine verlorenen Sitzzuordnungen. Bei zwei wiederholten Missverständnissen den entsprechenden Text oder Ablauf überarbeiten. Zeiten und Fehler auf einem lokalen Testbogen erfassen. Keine Übermittlung von Nutzungsdaten.

Für die erste Ansicht auf dem Referenztelefon die [Core Web Vitals](https://web.dev/articles/vitals) als Zielwerte verwenden. LCP höchstens 2,5 Sekunden, INP höchstens 200 Millisekunden und CLS höchstens 0,1 am 75. Perzentil. Ein lokaler Einzeltest belegt diese Feldwerte nicht. Beim nächsten Build mehr als 10 % Zuwachs des Einstiegspakets oder Vorab-Caches begründen. Für die Spiellogik zusätzlich Uhrabweichung über zwei Stunden und nach zehn Minuten Hintergrundbetrieb prüfen.

### Manuelle Checkliste vor einem wichtigen Turnier

| Umgebung | Durchlauf | Bestehenskriterium |
|---|---|---|
| Laptop 1280 × 720, Tastatur und externer TV | Sechs Namen einfügen, Plätze zuweisen, Fenster verschieben, Hauptanzeige auf 200 % zoomen, TV entfernen und erneut anschließen | Alle Aktionen erreichbar. Auf dem TV erscheinen keine privaten Buchungen. Kein Verlust des Spiels. |
| iPhone in Safari und als installierte App | Sprachpaket laden, Flugmodus, Pause, Bildschirm sperren, drehen, wieder aufnehmen, einen Namen mit Tastatur korrigieren | Uhr mit Referenz vergleichen. Beim Eingeben bleiben Feld und Bestätigung erreichbar. Die App erklärt jede fehlende Ansage. |
| Android mit Chrome, 360 Pixel Breite | Zweimal schnell auf Wiedereinstieg tippen, zurücknehmen, fremden Spieler über Suche als Gegner wählen | Ein Einstieg, ein Sitz, korrekte Summe. Rücknahme korrigiert Person, Stack und Los. |
| iPad im geteilten Fenster | Wechsel zwischen Spielern und Infos, Hardwaretastatur, lange Namen, Bildschirmtastatur und Wechsel ins Querformat | Fokus bleibt sichtbar. Keine abgeschnittenen Aktionen. Bedienung funktioniert ohne Ziehen. |
| VoiceOver oder TalkBack | Erststart, Schnellstart, Zeitregler, Pause, Nachmeldung und Schließen der Dialoge | Aussagekräftige Namen, verständliche Reihenfolge und Fokus zurück zum Auslöser. Keine dauernden Sekundenansagen. |
| Separates Testprofil | Vorab-Export abbrechen, ungültige Datei auswählen, anschließend gültige Sicherung einspielen. Bei 7.9-Altstand Mystery-Einsatz gegen schriftliche Notizen prüfen. | Abbruch ändert keine Daten. Nach korrektem Rückspiel stimmen Stichproben bei Spielerzahl, Liga, Preispool, Zahlungen und Uhr. |
| Mehrstündiger Probelauf | Verbindungsabbruch, Stromsparmodus, Chipwechsel, Gleichstand, Deal und Ausdruck. Nach Wiederverbindung eine angebotene App-Aktualisierung erst nach Abschluss anwenden. | Eine Ergebnis-ID, ein Ligaspieltag, vollständiger Kassenabgleich. Druck von A4 und Sitzkarten auf Lesbarkeit prüfen, sobald die Karten vorhanden sind. |

### Reproduzierbare lokale Prüfung

Mit installierten Projektabhängigkeiten, Node 22.22 oder neuer und installierten Playwright-Browsern im Projektverzeichnis ausführen. Der zweite Build stellt die Standardadresse für die Browserprüfung wieder her. Playwright verwendet dafür lokal eine statische Vorschau.

```bash
npm run lint
npm run test
VITE_BASE_PATH=/7MountainPoker/ npm run build
npm run build
grep -l memo_cache_sentinel dist/assets/*.js | wc -l
npm run test:e2e:cross -- --workers=3 --retries=0
npm audit --omit=dev
npm audit --include=dev --audit-level=high
git diff --check
```

**Freigabe und Rückkehr.** Vor dem Wechsel eine Sicherung erstellen und in einem isolierten Profil prüfen. Änderungen über einen eigenen Branch mit grüner Qualitätsprüfung integrieren. Bei einer Abweichung im Testabend neue Eingaben stoppen, den aktuellen Zustand separat sichern und die vorherige App-Version mit dem dazugehörigen Backup in einem eigenen Profil erproben. Neuere Daten nie unbesehen mit alten überschreiben.
