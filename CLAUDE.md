# CLAUDE.md — 7Mountain Poker

Poker-Turnier-Timer als rein clientseitige React/TypeScript-PWA für Homegames: Blinds, Timer, Spieler, Rebuys/Bounties, Chips, Auszahlung, Abrechnung, Liga, TV-Anzeige, Handy-Fernbedienung. Kein Server; Daten in IndexedDB (Fallback localStorage).

**Version**: 8.0.1 · **Live**: [Vercel](https://7mountainpoker.vercel.app/) und [GitHub Pages](https://rdzdbpsgct-max.github.io/7MountainPoker/)

## Referenzen
- [Qualitätsplan 7.16.2 bis 7.22.0](docs/superpowers/plans/2026-12-16-qualitaet-7-16-2-bis-7-22.md) · [Prüfbericht](docs/pruefbericht-7.22.0.md)

- [Handbuch](docs/handbuch.de.md) und [User guide](docs/manual.en.md) werden aus `src/domain/helpContent.ts` erzeugt.

- [Ausbauplan und Messwerte](docs/ausbauplan-7.10.md) · [Produktvergleich](docs/produktvergleich-7.10.md)

- `docs/architecture.md` — Projektstruktur, Muster, Storage, Feature-Details, Testdateien (bei strukturellen Änderungen pflegen)
- `docs/7mpx-v1.md` — Austauschformat für Teilen-Links (`#7mpx=`); additive optionale Felder lassen `v: 1`
- `CHANGELOG.md` — alle Versionen; `docs/archive/` — alte Pläne und Entwickler-Changelog bis v7.7.0

## Tech Stack

React 19 · TypeScript ~5.9 strict (inkl. `exactOptionalPropertyTypes`) · Vite 8 (Rolldown) · Tailwind CSS 4 · Vitest 5 + Testing Library (jsdom) · Playwright · ESLint 10 (Flat Config) · React Compiler (über `@rolldown/plugin-babel`) · vite-plugin-pwa (Workbox) · PeerJS (Fernbedienung, Zweitgeräte). Kein State-Framework, kein CSS-in-JS.

## Befehle

```bash
npm run dev          # Dev-Server http://localhost:5173/
npm run build        # tsc + Vite → dist/
npm run docs:generate # Nach Änderungen an Hilfe oder Version
npm run lint         # ESLint und npm run docs:check
npm run test         # Vitest (1925 Tests, 83 Dateien)
npx playwright test  # 191 E2E-Tests gegen npm run preview (vorher bauen!)
```

CI: Job `quality` (lint → test → build) in `.github/workflows/deploy.yml`, dazu E2E-Jobs (`e2e`, `e2e-cross-pr` mit Chromium + WebKit) und Deploy auf GitHub Pages (`VITE_BASE_PATH=/7MountainPoker/`). Vercel deployt `main` automatisch mit Base `/`.

## Architektur in Kürze

- `src/App.tsx` hält Turnier-State (`config`, `settings`, Modus `setup | game | league`); Modus-Container in `src/components/modes/`.
- `src/domain/` = reine Logik ohne React, alles über das Barrel `src/domain/logic.ts` importieren.
- Wichtige Domain-Module: `tournament.ts` (Ergebnis, Preispool inkl. Hausgebühr), `settlement.ts` (Abrechnung, Kasse), `league.ts` (Standings, Live-Tabelle, Streichergebnisse), `achievements.ts`, `branding.ts`, `tables.ts`, `remote.ts`, `interchange.ts` (7MPX), `storage.ts` (Cache-First IndexedDB), `voiceCache.ts`.
- Hooks in `src/hooks/` (Timer drift-frei über Wall-Clock, Aktionen in `useTournamentActions`, Undo über Snapshots).
- Große Komponenten bekommen gruppierte Props (`state`, `ui`, `actions`), z. B. `GameModeContainer`.
- TV-Daten laufen über `DisplayStatePayload` (BroadcastChannel + PeerJS); Fernbedienung über `RemoteState`/`RemoteCommand` mit Rollenprüfung in `remoteProtocol.ts`.

## Konventionen

- Funktionale Komponenten, genau **ein benannter Export pro Datei**, Props-Typ `Props` über der Komponente, Datei heißt wie der Export.
- **Alle UI-Texte über `t()`** (`src/i18n/translations.ts`, DE + EN; DE ≠ EN, sonst schlägt `i18n.test.ts` fehl). Keys `bereich.unterbereich.name`.
- Styling nur Tailwind + `index.css` (`@utility`, CSS-Variablen `--accent-*`); jede Komponente mit `dark:`-Varianten; Touch-Ziele ≥ 44 px (`min-h-11`).
- Optionale Felder als `field?: T | undefined` (wegen `exactOptionalPropertyTypes`).
- Code und Kommentare englisch, Commits und Doku deutsch.
- localStorage-Keys kebab-case mit Präfix `poker-timer-`.

## Arbeitsablauf

1. Änderung umsetzen, neue Logik in `src/domain/` mit Tests (`tests/*.test.ts[x]`, Vitest-Globals).
2. `npm run lint`, `npm run test`, `npm run build`, danach `npx playwright test`.
3. Doku synchron halten (siehe unten), Version in `package.json` setzen, What's New in `src/domain/whatsNew.ts`, Hilfe/FAQ in `src/domain/helpContent.ts`.
4. Eigener Branch, PR gegen `main`; Merge nur bei grünem `quality`.

## Dokumentation synchron halten

Bei jeder Änderung: **CHANGELOG.md** (Eintrag), **README.md** (Badges Version/Tests, Feature-Tabelle DE+EN, Testzahl), **CLAUDE.md** (Version, Testzahl, Gotchas — kurz halten, < 100 Zeilen), **docs/architecture.md** (neue Dateien, Module, Tests, Feature-Details). 7MPX-Änderungen zusätzlich in `docs/7mpx-v1.md`.

## Gotchas
- Spielabende in night.ts getrennt von klassischen Checkpoints halten. Rundenschritte vor Anzeige speichern. Sitzplan, KO und Freigaben aus nightGroups ableiten. Nur nightView an gekoppelte Geräte senden. handNumber anzeigen, hand prüfen. minutes für Termine, timeLimit für die Runde. Liga übernimmt eigene Platzpunkte plus nightBonus.
- [Audit 7.24.1](docs/AUDIT_IMPLEMENTATION.md) · Laufzeit nur über `timerAt`. Bei künftigen Blinds bisherige Levelobjekte erhalten. Das letzte Ausscheiden erst nach Bestätigung buchen. Offline-Index und Workbox müssen dieselben Pakete auslassen. Online-Kopplung mit `npm run test:peerjs` prüfen.
- Für den ersten Ausdruck muss `usePrintView` im Ereignis `beforeprint` synchron rendern. In der Liga `sorted` und `currencySymbol` an Ausdruck und PDF geben. `npm run test:duration` prüft beschleunigt, `npm run test:duration -- --real` dauert drei Stunden.
- Bei geringer Höhe bestimmt `useVisibleViewport` den Platz über der Tastatur. Dialoge mit `useDialogA11y`, mobile Blätter über `BottomSheet`, breite Tabellen mit `TableScroller`. Nach Drehung den Fokus und die Erreichbarkeit mit `e2e/mobile-input.spec.ts` prüfen.
- Geldstatistik vor der Berechnung mit `historyByCurrency` trennen. Bei alten Sicherungen ohne Serienliste `retainedSeriesImpact` prüfen und fehlende Verknüpfungen nur mit Zustimmung lösen.

- `transfer.ts` trennt bestätigte Sicherung, Probe und Import. Im Spiel den aktuellen Snapshot exportieren. Vor dem Ersetzen die Testdatenbank prüfen. `offline.ts` prüft `offline-index.json` im Cache der laufenden Version, auch unter dem Pages-Basispfad.

- `career.ts` berechnet Profile aus lokalen Ergebnissen oder Ligaspieltagen. Serien zählen Teilnahmen. Bei gemischten Ligawährungen Geldspalten per `financeCurrency` trennen. Im Saisonvergleich beide Saisons aus allen Ligaspieltagen lesen. Für Punkte und Rang gelten die aktuellen Regeln, persönliche Rekorde zählen auch Streichergebnisse. TV-Highlights nur nach Aktivierung aus abgeschlossenen Spielen berechnen. TV-Nachrichten über `withDisplayContract` senden und Zeitsignale über `applyDisplayTick` anwenden. Für Textfreigaben ausschließlich `eveningRecap` nutzen.

- `desk.ts` führt Buchungen in Cent je Einstieg. `saveConfirmedPayout` veröffentlicht Auszahlungen erst nach dem Schreiben. `markPaid` kassiert nur offene Beträge. `clearEntryPayments` erfordert eine Bestätigung am Hauptgerät. Storno verweist auf das Original. `dealBudget` reserviert vergebene Preise. Geldaktionen und Nachrücken leeren die Spieler-Rücknahme. Turnierdaten nur im Checkpoint und im privaten Ergebnis behalten. `publicFields` für öffentliche JSON-Dateien verwenden.
- `rehearsal.ts` prüft eine eigene temporäre Datenbank. Startgrenzen über `fieldLimit` und `freeSeats`. Standard 48, optional 20 oder 96. `prepareField` erzeugt ab 21 automatisch Achtertische. Beim Laden nur aktive Plätze zählen und ältere Einstiege erhalten.
- Bei vorhandenem Spielstand die Grundlagen vor dem gespeicherten Setup-Tab öffnen. Sitzwechsel setzen Tischfreigaben, Button und Blinds zurück. Private Ausnahmen nur über `releaseHand` dokumentieren.

- Vor der Datenbank den Schreibzugriff über `directorLock.ts` sichern. TV und explizit gekoppelte Zweitgeräte laufen ohne eigene Turnierdatenbank. Externe Messung nur mit `VITE_MONITORING=true` und passender Zielkonfiguration.
- Lokale Vorlagen über `templateDraft` normalisieren und leere Namensfelder behalten. `StartPreview` und `SetupTabReview` teilen `StartRules`. Bei Änderungen der Spielerliste sofort speichern, auch wenn `desk` gleich bleibt.
- Neue Runden über `startPlan.ts` und `collectStartIssues` vorbereiten. Wiederaufnahme übernimmt stattdessen den Spielstand. Einsatz und gezogenes Mystery-Los getrennt halten. PKO aus der vollständigen KO-Kette berechnen. Profilzuordnungen nur bei der Anzeige auflösen.
- Vorab-Download und bestätigte Sicherung unterscheiden. Bei fehlgeschlagenem Abschluss muss der erneute Versuch im aktiven Ergebnisdialog bleiben.

- Logo, App-Symbole und Schriften mit der Website abgleichen. Eigene Akzentfarben ändern das Berg-Pik nicht. Base-Pfad nur über `VITE_BASE_PATH`, nie in `index.html` hart kodieren.
- Playwright nutzt `npm run preview` (= `dist/`) und einen laufenden Server weiter — vor E2E immer `npm run build`.
- Node 22.22.2+ (22.x), 24.15+ (24.x) oder 26+ nötig (jsdom 31, Vitest 5, `@rolldown/plugin-babel`).
- Dependabot bündelt Vite-/Test- und ESLint-Pakete (`vite-stack`, `eslint-stack`); TypeScript- und Babel-Hauptversionen kommen nicht automatisch — TypeScript erst, wenn `typescript-eslint` sie unterstützt (`npm view typescript-eslint peerDependencies`); Babel 8 lässt im React Compiler still Komponenten aus (Prüfung: `grep -l memo_cache_sentinel dist/assets/*.js | wc -l` darf nicht sinken).
- Für `workbox-build` ist `glob@14.0.9` festgelegt. Bei Updates Offline-Index, Workbox-Dateimuster und beide Basispfade prüfen. `npm run lighthouse` und `npm run test:memory` nach dem Standardbuild lokal ausführen.
- Vor der Demontage der App löst `directorLock.ts` die letzte Speicherung aus. Die Reihenfolge separater `pagehide`-Listener ist browserabhängig. Beim Ersatzspeicher frühere Werte rückwärts wiederherstellen und den Spielstand zuletzt ändern.
- Backup und Abschluss über `replaceStores` bzw. `finalizeTournament`. Vorlagenkopien erst nach Abschluss von `saveAtomically` bestätigen. Keine zeitgesteuerten Reloads. Finale Spielstände nie als laufendes Turnier anbieten.
- Sprach-MP3s sind **nicht** im Precache: `audio-index.json` (Vite-Plugin `audioIndexPlugin`) + `useVoiceCacheWarmup` laden nach dem ersten manuellen Download nur die aktive Sprache in `audio-cache`. Neue MP3s unter `public/audio/<lang>/` werden automatisch erfasst.
- Branch-Schutz auf `main` verlangt den Check `quality` (Jobname in `deploy.yml`) und einen aktuellen Branch.
- Ebenen: Kopfzeile `relative z-40` (ihr `backdrop-blur` bildet eine eigene Ebene, sonst überdecken Sticky-Leisten das ⋯-Menü); Sticky-Inhalte < z-40, Dialoge ab z-50.
- Single-Key-Shortcuts nur über `useKeyboardShortcuts` (Guards für Dialoge, Fokus, Key-Repeat); TV-Modus ist `role="region"`, kein Modal.
- Remote-Protokoll: neue Befehle in Typ, `VALID_COMMAND_ACTIONS` **und** Payload- und Rollenprüfung in `remoteProtocol.ts` eintragen. Kopplung v3 erfordert Hostbestätigung.
- Daten von Zweitgeräten/Links immer bereinigen (`sanitizeBranding`, `decode*7mpx`, Prototype-Pollution-Schutz).
- `buildTournamentResult`-Bilanzen enthalten Bounty-Einsatz und Hausgebühr; Summe aller Bilanzen + Kasse = 0.
- Lizenzen sind optional. Standard ist `premium`. Bei `VITE_APP_TIER=free` nutzt die App P-256-Signaturen mit `VITE_LICENSE_PUBLIC_KEY`. Private Schlüssel bleiben außerhalb des Projekts.
- Die native iOS-App ist eingestellt (v7.3.1) — keine iOS-Parität vorschlagen.
