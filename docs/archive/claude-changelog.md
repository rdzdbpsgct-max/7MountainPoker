# Entwickler-Changelog (Archiv)

> Technische Versionsnotizen bis v7.7.0, früher Teil von CLAUDE.md. Neue Einträge gehören nur noch in `CHANGELOG.md`.


### v7.7.0 — Liga-Extras, TV-Branding & Kleinhelfer

- `League.countBestResults` (Streichergebnisse, `ExtendedLeagueStanding.droppedPoints`) und `League.qualificationSpots` (`qualified`, respektiert Mindestteilnahme); UI in `LeagueSettings`, „Q“ in Tabelle/Live/TV.
- `achievements.ts`: Abzeichen + Angstgegner/Lieblingsgegner. `PlayerResult.eliminatedBy` / `GameDayParticipant.eliminatedBy` (Name) aus `buildTournamentResult`.
- `Settings.displayBranding` → `DisplayStatePayload.branding` (Clients rufen `sanitizeBranding`); `DisplayMode`: Logo/Clubname, Slogan im Ticker, Screen `sponsor`, Burn-in-Shift.
- `parsePlayerNameList`/`applyPlayerNameList` (PlayerManager „Liste einfügen“), `computeStartingStackSplit` (`StackSplitPreview`), `mergeToFinalTable(..., { redraw })` + `MultiTableConfig.finalTableRedraw`, Unbalance-Hinweis im MultiTablePanel.
- 16 neue Tests — **1518 Unit grün**.

### v7.6.0 — Abrechnung, Kasse & Hausgebühr

- `settlement.ts`: `minimizeTransfers` (greedy, centgenau, ≤ n−1 Überweisungen), `computeSettlement(result, 'direct' | 'cashBox')` mit Kasse (`BANK_ID`) für Rake/Added Money, `computePlayerDue/Open`, `computePaymentSummary`, `togglePlayerPaid`. `Player.paidAmount`.
- `PayoutConfig.rakePercent/rakePerEntry/addedMoney/guarantee`; `computePrizePoolBreakdown()` + `computePrizePool(..., adjust)` — alle 11 Aufrufer reichen `payout` durch. `TournamentResult.rake/addedMoney/guaranteeTopUp`.
- Bilanz-Fix: `buildTournamentResult` und `buildGameDayParticipants` ziehen den Bounty-Einsatz pro Einstieg ab.
- UI: `SettlementPanel` (Ergebnis-Tab + Historie), 💶-Kasse im PlayerPanel, Remote-Befehl `togglePaid` + `RemotePlayerInfo.o`, Rake-Bereich im PayoutEditor.
- 20 neue Tests — **1502 Unit grün**.

### v7.5.0 — Bedienung & Barrierefreiheit

- Assistent 5 Schritte + Währung + „Jetzt starten“ (`onComplete(config, startNow)`); Setup-Tabs mit Kurzlabels/Status-ARIA; Wischen nur bei Finger-Geste außerhalb interaktiver Elemente.
- `SoundTestButton`, `SetupAudioSection` (Audio jetzt im Tab „Start“), `useAudioBlocked` + Hinweisbanner im Spiel; ShareHub-Hinweis zur Tonquelle.
- `useTimer.adjustTime` (±60 s ohne Pause) + Buttons in Controls; Kopfbereich-⋯-Menü (`HeaderMenu`), alle Header-/Controls-Ziele ≥44 px.
- Tastenkürzel abschaltbar + Guards (Dialog, Fokus, Repeat); TV-Rotation pausier-/anheftbar (P); Screenreader-Timer nur Levelwechsel + 5/1-Minuten-Marke.
- Kontraste WCAG AA (`--accent-800`, Buttons 700→800, Grautöne); Dialog-Rollen ergänzt; TV-Spaltenköpfe/„Pts“/„Close“ übersetzt. Tour filtert fehlende Ziele.
- 11 neue Unit-Tests + 1 E2E — **1482 Unit + 24 E2E grün**.

### v7.4.0 — Zuverlässigkeit & Datensicherheit

- **Datensicherung**: `DataBackupModal` (💾 im Header, aus Vorlagen + Erinnerung erreichbar) — Export, Wiederherstellen nur nach Bestätigung mit Inhaltsübersicht + automatischem Vorab-Backup, Status „dauerhafter Speicher" (`navigator.storage.persist()`, beim Turnierende + als installierte PWA angefordert). Erinnerung ehrlich: „Später" ≠ Backup (`dataSafety.ts`).
- **Historie wird nie mehr gelöscht**: ab 100 Turnieren werden nur noch die Ereignis-Logs alter Turniere kompaktiert.
- **Header-Start** läuft über die validierte Startroutine (vorher Sprung ins Spiel ohne Prüfung/Reset). E2E-Helfer nutzen jetzt den Schnellstart.
- **Timer**: Überzeit beim Auto-Level-Wechsel wird übertragen (`advanceCarryingOverflow`), Resync bei Tab-Rückkehr; „Vorheriges Level" stellt versehentlich übersprungene Restzeit wieder her.
- **Checkpoint**: Sofort-Speichern bei `pagehide`/Hintergrund, `wasRunning`-Flag + „Mit weitergelaufener Uhr fortsetzen" (`computeResumedPosition`).
- **Wake Lock** im ganzen Spielmodus (auch Pausen) sowie auf TV-Fenster und Zweitgerät; Display/Fernbedienung verbinden sich unbegrenzt neu (Backoff bis 30 s, sofort bei `online`).
- **Audio**: iOS-`audioSession` = `playback`, `interrupted`-Zustand, Resume bei Interaktion/Rückkehr; CSP erlaubt `blob:` für eigene Ansagen, Blob-URLs werden wiederverwendet.
- Update-Banner erscheint nicht während eines laufenden Turniers; Header-Uhr springt minutengenau. What's New mit numerischem Versionsvergleich.
- 25 neue Unit-Tests + 1 E2E — **1471 Unit + 23 E2E grün**.

### v7.3.1 — iOS-Anbindung entfernt

- Native iOS-App eingestellt: alle iOS-Bezüge aus Web-Projekt entfernt (Spec `docs/7mpx-v1.md` web-only, Hilfe-Center/FAQ, UI-Texte, Code-Kommentare, README, CLAUDE.md-Abschnitt). 7MPX bleibt als Web-Teilen-per-Link-Funktion erhalten; Schema unverändert, bestehende Links funktionieren weiter.

### v7.3.0 — Liga-Tabelle live

- **Live-Gesamttabelle während des Turniers**: 🏆-Button im Spielmodus (`LeagueLiveTable`) + Live-Variante des TV-Liga-Screens. Ausgeschiedene zählen mit Endplatz, Spieler im Turnier mit gesichertem Mindestplatz; ▲/▼-Pfeile ggü. Stand vor dem Turnier. Basis: aktive Saison.
- Domain: `buildLiveGameDay()`, `computeLiveLeagueStandings()`, `loadLeagueScopeGameDays()`, `buildGameDayParticipants()` (aus `createGameDayFromResult` extrahiert). Keine Doppelzählung nach dem Speichern des Spieltags.
- Fix: TV-Liga-Screen ignorierte die aktive Saison und blieb beim ersten Spieltag einer Liga leer. LeagueView zeigt standardmäßig die aktive Saison.
- Hilfe-Center: 2 neue Guide-Einträge (Liga live, Jahresliga mit Saisons) + FAQ. 14 neue Translation-Keys pro Sprache.
- 23 neue Unit-/UI-Tests + 1 E2E — **1446 Unit + 22 E2E grün**.

### v7.2.1 — Wartung: Abhängigkeiten, Sicherheit & CI

- `dompurify`-Lücke geschlossen (`npm audit --omit=dev`: 0), `npm update` innerhalb semver, Actions auf aktuelle Majors + Node 22, Deploy-Workflow reaktiviert.
- **Gotcha**: `minimatch`-Override muss auf `^10` bleiben — minimatch 11 bricht Workbox-Brace-Globs (Precache fällt auf 4 Einträge).
- `NumberStepper`: Render-Phase-Sync statt setState-in-Effect (react-hooks 7.1). 1423 Unit + 21 E2E grün.

### v7.2.0 — 7MPX-Kompression + QR-Codes (iOS)

- **Raw-DEFLATE-Kompression** des 7MPX-Hash-Payloads: `fflate` (`deflateSync`/`inflateSync`) auf Web, `Compression`-Framework (`COMPRESSION_ZLIB`) auf iOS — byte-kompatibel (geteiltes Fixture verifiziert). `z.`-Präfix markiert komprimierte Payloads; unkomprimierte Links bleiben rückwärtskompatibel. 25-Level-Template: ~3,6 kB → ~0,5 kB Link.
- **iOS QR-Codes**: `Services/QRCode.swift` (`CIFilter.qrCodeGenerator`) + `Components/QRCodeShareSheet.swift`, im TemplatesSheet (Menü + Swipe). Komprimierte Links passen jetzt in QR-Codes.
- Neue Dependency Web: `fflate`. Spec `docs/7mpx-v1.md` (beide Repos) um Kompression erweitert. 1423 Unit + 21 E2E + iOS-Tests grün.

### v7.1.2 — 7MPX vollständig bidirektional + In-App-Hilfe

- 7MPX-Link-Export auf Ergebnis-Screen (TournamentFinished) und Liga-Tabelle (LeagueStandingsTable) ergänzt (vorher nur Vorlagen). Alle 3 Payload-Typen sende- + empfangsseitig.
- iOS TemplatesSheet teilt aktuelle Konfiguration + einzelne Vorlagen als universellen 7MPX-Web-Link (Menü + Swipe, Share-Sheet) via `ShareContent.templateShareItems`.
- `sevenmtn://`-URL-Scheme auf Simulator verifiziert (OS routet Deep-Link an App). In-App-Hilfe + FAQ zum 7MPX-Teilen.

### v7.1.1 — Bugfix: Listen-Re-Render nach Speichern + E2E-Suite repariert

- `setCachedItem`/`deleteCachedItem` erzeugen neue Array-Referenz (immutable) → Vorlagen-/Liga-/Serien-/Historien-Listen aktualisieren nach Speichern/Löschen sofort.
- E2E-Suite repariert (Wizard/Setup-Tab-`data-testid`s, neue Texte), alle 21 E2E grün, CI-Deploy wieder grün.

### v7.1.0 — 7MPX: plattformübergreifendes Austauschformat mit der iOS-App

- **7MPX Interchange v1** (`docs/7mpx-v1.md`, identisch in Web + iOS-Repo): versioniertes JSON für `template`/`result`/`league`, Transport via Datei/Clipboard/QR (`#7mpx=` Base64URL).
- **`interchange.ts`**: Encoder/Decoder/Validierung + Hash-Helfer. Template-Import generiert fehlende geräte-lokale IDs. Prototype-Pollution-Schutz, Versions-Reject, Größenlimit.
- **Empfang**: `useSharedPayloads` erkennt `#7mpx=` (template→Setup, result→SharedResultView, league→SharedLeagueView). **Export**: 7MPX-Link-Button im TemplateManager.
- **Fixtures** unter `test-fixtures/7mpx/` (geteilt mit iOS). **21 neue Tests** → **1420 gesamt**.
- iOS-Gegenstück: `Services/InterchangeFormat.swift` (Codable + Adapter), `ContentView.onOpenURL`, `InterchangeTests`.

### v7.0.1 — Qualitäts-Audit: React-Compiler-Freischaltung, Duplikat-Fix & Fehler-Feedback

- **React Compiler freigeschaltet**: Alle `eslint-disable`-Blocker entfernt — App.tsx, ConfigEditor, SidePotCalculator, StatsDashboard, CrossDeviceDisplay werden jetzt auto-memoisiert. Effekt-basierte State-Syncs durch Render-Phase-Adjustments ersetzt, zirkuläre Callback-Abhängigkeit in CrossDeviceDisplay per Ref aufgelöst.
- **Rules-of-React-Fix**: `remoteHostRef.current`-Reads im Render entfernt — `hostPeerId`/`hostSecret` als State in `useRemoteControl` gespiegelt.
- **Duplikat-Fix**: Reinstate → Re-Elimination ersetzt jetzt das zuvor gespeicherte Ergebnis/Spieltag/Serien-Link statt zu duplizieren (`savedArtifactsRef` in App.tsx). Turnier-Neustart startet eine frische Save-Session.
- **Fehler-Feedback**: Clipboard-Fehler-Toast in 9 Komponenten, PDF-Export-Fehler-Toast, Vollbild-Fehler-Toast.
- **Währung**: PayoutOverlay nutzt `CURRENCY_SYMBOLS` statt hartkodiertem `€`.
- **A11y**: aria-label auf RemoteControl-Close + PayoutEditor-Select, `role="alert"` auf Validierungsfehlern, 32px-Touch-Targets im GameDayEditor.
- **Lint**: 20 Warnungen → 4 (0 Errors).
- **6 neue Translation-Keys** (3 DE + 3 EN): `clipboard.copyFailed`, `finished.pdfFailed`, `app.fullscreenFailed`
- **1399 Tests gesamt** (21 Testdateien)

### v6.12.1 — Controls Redesign: Icon Buttons & Details Toggle

- **Controls Icon Buttons**: ··· Popover entfernt — Last Hand, H4H, Call the Clock, Undo/Redo als kompakte Icon-Buttons direkt sichtbar (Row 3). Kein verstecktes Menü mehr.
- **Details Toggle entkoppelt**: `cleanView` blendet nur noch Sidebars (PlayerPanel, LevelPreview, ChipSidebar, MultiTablePanel) + RebuyStatus aus. GameInfoBar und Controls bleiben immer sichtbar.
- **Reset/Restart → Settings Modal**: Level-Reset und Turnier-Neustart aus Controls-Popover in GameSettingsModal verschoben (Footer-Bereich).
- **Sidebar-Toggle bei Details**: Desktop-Pfeile und Mobile-Pill-Buttons nur sichtbar wenn Details eingeblendet. Zentrale ☰-Taste bei ausgeblendeten Details.
- **4 neue Translation-Keys** (2 DE + 2 EN): `controls.detailsShow`, `controls.detailsHide`
- **1380 Tests gesamt** (21 Testdateien)

### v6.12.0 — Game Mode UX Redesign

- **GameInfoBar**: Neue kompakte Info-Leiste über dem Timer zeigt Spieler, Prizepool, Avg BB, Spielzeit und nächsten Level — ersetzt redundante TournamentStats-Anzeige im Spielmodus.
- **GameSettingsModal**: SettingsPanel aus Sidebar in eigenständiges Modal extrahiert, zugänglich über ⚙️-Button im Header. Cleaner Game-Mode ohne permanentes Settings-Panel.
- **PlayerPanel verschlankt**: Stats-Sektion entfernt (→ GameInfoBar), Aktions-Buttons auf eine Zeile reduziert, kompaktere Spieler-Rows.
- **Controls Restructure**: 2-Zeilen-Layout (Timer-Controls oben, Undo/Redo unten) + ··· Popover für Clean View, Call the Clock, Hand-for-Hand, Last Hand.
- **BubbleIndicator Priority**: Fragment mit 5 gleichzeitigen Bannern → Priority-Chain (ITM > Bubble > H4H > LastHand > AddOn), nur ein Banner sichtbar.
- **LevelPreview gefiltert**: Zeigt nur aktuelles + nächste 3 Levels statt gesamter Struktur mit Scroll.
- **AppHeader Game-Mode**: Theme/Language-Switcher im Spielmodus ausgeblendet — reduziert visuelles Rauschen.
- **ChipSidebar Smart-Collapse**: Auto-Collapse wenn kein Color-Up in den nächsten 3 Levels ansteht, auto-expand bei nahendem Color-Up.
- **Neue Dateien**: `GameInfoBar.tsx`, `GameSettingsModal.tsx`
- **11 neue Translation-Keys** (DE + EN): `game.info.*`, `game.settings.*`
- **1370 Tests gesamt** (21 Testdateien)

### v6.11.1 — Abschluss-Audit, Deal-Finished & Stale-Connection-Eviction

- **Deal-Finished Screen**: Turnier endet jetzt korrekt nach Deal-Abschluss. Neues `Player.dealPayout` Feld speichert vereinbarte Beträge. `tournamentFinished` erkennt Deal-Fall (active===0 + dealPayout). TournamentFinished zeigt Deal-Banner (🤝) mit Methode statt Sieger-Feier, Deal-Teilnehmer mit Beträgen in Badges. `buildTournamentResult` nutzt `dealPayout` statt berechneter Payouts. Geteilte Platzierung bei gleichem Payout (Even Chop → alle Platz 1).
- **i18n-Bereinigung**: Hardkodierte `€`-Symbole und Spaltenheader durch `t()`/`CURRENCY_SYMBOLS`-Lookup ersetzt. 14 neue Translation-Keys (7 DE + 7 EN).
- **Toast-Feedback**: `showToast()` bei Template speichern/löschen, Liga löschen, Serie löschen, Backup wiederherstellen. 16 neue Toast-Translation-Keys (8 DE + 8 EN).
- **Aria-Labels**: Move-Buttons in PlayerManager mit `aria-label` ergänzt.
- **startValidation-Tests**: 11 neue Tests für `collectStartErrors()` — alle Preflight-Checks abgedeckt.
- **PeerJS Stale-Connection-Eviction**: `lastPongTime`-Map pro Peer, 10 Min Max-Age, automatisches Eviction in Keepalive-Intervall.
- **alertEngine-Tests**: 18 neue Tests für alle 3 exportierten Funktionen.
- **Payout-Rundungs-Tests**: 4 Präzisionstests für `computePayouts`.
- **Neue Testdateien**: `tests/startValidation.test.ts`, `tests/alertEngine.test.ts`
- **6 neue Deal-Translation-Keys** (3 DE + 3 EN): `finished.dealMade`, `finished.dealMethod`, `finished.dealParticipants`
- **1360 Tests gesamt** (21 Testdateien)

### v6.11.2 — UI-Modernisierung: Game-Mode Sidebars

- **Glassmorphism-Sidebars**: `backdrop-blur-md`, halbtransparente Hintergründe, weichere Borders auf beiden Seitenleisten.
- **Dezentere Toggle-Buttons**: Schlanker, Frosted-Glass, Hover-Expand. Mobile als Pill-Buttons.
- **LevelPreview**: Linker Akzent-Border statt Vollflächenfarbe, Hover-Effekte.
- **ChipSidebar**: Größere Chip-Kreise mit Glow-Border, Color-Up in Amber-Karte.
- **PlayerPanel**: Einheitliche Headers, größere Prizepool-Summe, Top-3 Gold-Akzent, Spieler-Rows mit `rounded-xl` und Hover-Shadow.
- **SettingsPanel**: Cleaner Kbd-Styling, Bottom-Buttons mit Trennlinie.
- **1370 Tests gesamt** (21 Testdateien)

### v6.11.0 — Audit-Pakete C/D/E: Deal-Making, Liga-Charts, QA-Härtung

- **Deal-Making / Chop Calculator** (Paket C): `dealMaking.ts` Domain-Modul mit 3 Chop-Methoden (ICM, Chip-Proportional, Even Split). `DealMaker.tsx` lazy-loaded Modal im PlayerPanel (2–6 Spieler). NumberStepper für manuelle Anpassung, Summen-Validierung. `deal_accepted` Event + `dealApplied` in TournamentResult. Integration über useTournamentActions → App.tsx → GameModeContainer → PlayerPanel. 15 neue i18n-Keys pro Sprache.
- **Liga Trend-Charts** (Paket D): `LeagueCharts.tsx` SVG-Chart-Komponente mit 3 Diagrammtypen (kumulative Punkte, Platzierungsverlauf, Finanzbilanz). Lazy-loaded als 5. Tab in LeagueView. 10-Farben-Palette, Spieler-Toggles, responsive SVG. 8 neue i18n-Keys pro Sprache.
- **Point-System-Validierung** (Paket E): `validatePointSystem()` in league.ts — filtert ungültige Einträge (negative Plätze, NaN/Infinity Punkte), dedupliziert, sortiert, Fallback auf Standard-System.
- **a11y-Testing** (Paket E): `vitest-axe` + `axe-core` als DevDependencies. 6 automatisierte WCAG-Tests für NumberStepper, CollapsibleSection, BubbleIndicator, RebuyStatus, ChevronIcon, LoadingFallback. NumberStepper `aria-label`-Prop für Input-Feld.
- **Test-Count-Validierung in CI** (Paket E): GitHub Actions prüft Minimum 1300 Tests — Pipeline bricht ab wenn Schwelle unterschritten.
- **Neue Dateien**: `dealMaking.ts`, `DealMaker.tsx`, `LeagueCharts.tsx`, `a11y.test.tsx`
- **Neue DevDependencies**: `vitest-axe`, `axe-core`
- **1328 Tests gesamt** (19 Testdateien) → aktualisiert in v6.11.1 auf 1360 Tests (21 Testdateien)

### v6.10.1 — Liga-Erstellungs-Modal mit flexiblem Punktesystem

- **Liga-Erstellungs-Modal**: `+ Neue Liga` öffnet jetzt vollständiges Modal (Name, Punktesystem, Ranking-Algorithmus) statt Inline-Namensfeld.
- **Flexibles Punktesystem**: Plätze 1–N frei konfigurierbar — NumberStepper pro Platz, Add/Remove-Buttons.
- **Punkt-Vorlagen**: Standard (10-7-5-4-3-2-1), Einfach (5-3-1), Top 10 (10-9-8-7-6-5-4-3-2-1).
- **LeagueSettings verbessert**: Punktesystem-Editor auch in ⚙️-Einstellungen mit Vorlagen und Add/Remove.
- **Neue Datei**: `src/components/LeagueCreationModal.tsx`
- **Docs**: README, CLAUDE.md, CHANGELOG.md, helpContent.ts aktualisiert (League-Hilfetext + FAQ).
- **10 neue Translation-Keys** (5 DE + 5 EN)
- **1305 Tests gesamt**

### v6.10.0 — Audit-Pakete: UX, Stability & Architecture

- **Offline-Banner**: Amber-Warnhinweis im Header bei fehlender Internetverbindung.
- **Liga-Sort-Persistenz**: Sortier-Spalte/-Richtung in Liga-Tabelle wird in localStorage gespeichert.
- **Turnier-Klon aus Historie**: „Wiederholen"-Button übernimmt komplette Konfiguration als neues Setup. `configSnapshot` in TournamentResult, `cloneConfigFromResult()` in tournament.ts.
- **Liga→Turnier Spieler-Übernahme**: `getLeaguePlayerNames()` extrahiert Namen der letzten 5 Spieltage. LeagueView reicht Spielernamen an `onStartTournament` weiter.
- **Quick-Start-Fallback**: Liga-Quick-Start bei Fehler → Fallback zu Setup statt Toast-Only.
- **Storage-Init-Timeout**: 5s Sicherheits-Timeout in main.tsx für IndexedDB-Init. `renderAppOnce()` Guard gegen Doppel-Render.
- **PDF-Helper-Export**: `sanitizeFilename()` und `formatDuration()` aus pdfExport.ts exportiert.
- **App.tsx State-Extraktion**: 3 neue Hooks: `useEntitlements` (11 Feature-Flags + Lizenz-State), `useGameUiState` (6 Game-UI-States + Auto-Dismiss), `useUndoManager` (Undo/Redo-Stack + Callbacks). App.tsx 1236 → 1187 Zeilen.
- **23 neue Tests** — **1305 Tests gesamt** (18 Testdateien)
- **6 neue Translation-Keys** (3 DE + 3 EN)

### v6.9.9 — Holistic Hardening, UX Quick Wins & Test-Coverage

- **UX Quick Wins**: Duplikat-Spielernamen-Warnung (amber Border + Tooltip im PlayerManager), Spielersuche ab 10 Spielern (Filterfeld im PlayerPanel), Stack-to-Blind-Warnung ≤15 BB (amber + ⚠ in TournamentStats).
- **Validierungs-Härtung** (4 neue Preflight-Checks): `startingChips > 0`, `bounty.amount > 0` (Fixed), Blind-Monotonie (BB aufsteigend), Payout-Plätze lückenlos (1,2,3,…).
- **Fachliche Vollständigkeit**: Serien Auto-Link bei Turnierende (analog Liga-GameDay); Sieger erhält eigenes Bounty-Chip; Bounty Heads-Up auto-selektiert einzigen Killer.
- **A11y**: TournamentFinished `role="dialog"` + `aria-modal` + `aria-labelledby`; AppHeader aria-labels auf Remote/TV Buttons; ErrorBoundary + SectionErrorBoundary zweisprachig (DE/EN aus localStorage).
- **Robustheit**: `sanitizeRecoveredConfig` validiert stale `seriesId`; `dissolveTable` warnt bei unbekannter tableId; `computeExtendedStandings` Fallback bei leerem PointSystem; Heads-Up-Ansage-Guard gegen Doppelansage nach Re-Entry; Elimination-Voice sauber umstrukturiert; `paidPlaces` memoized.
- **Legal**: Impressum + Datenschutz Footer-Links auf Setup-Seite (→ Marketing-Website).
- **25 neue Tests** (cloudExport 4, audioService 2, isValidAudioFile 5, tables 2, blinds 1, license 11) — **1282 Tests gesamt** (18 Testdateien)
- **~20 neue Translation-Keys** (10 DE + 10 EN)

### v6.9.8 — Lizenzschlüssel-System & Personalisierungs-Gates

- **HMAC-Lizenzschlüssel**: Selbst-signierende Lizenzschlüssel (`7MP-TIER-EXPIRY-SIGNATURE`) mit Web Crypto API HMAC-SHA256 Verifikation. Offline-verifizierbar, kein Backend. `license.ts` Domain-Modul, `LicenseActivation.tsx` Modal, `scripts/generate-license.mjs` CLI-Generator. Reaktive Entitlements in App.tsx (`useState` statt `useMemo`).
- **7 neue Personalisierungs-Gates**: `customAccent` (Free: nur Emerald), `customBackground` (Free: none + felt-green), `customLayout` (Free: nur Standard), `customAudio`, `pdfExport`, `series`, `icmCalculator` — alle als Premium-Features definiert.
- **SettingsPanel Lock-UI**: Gesperrte Optionen mit 🔒-Icon + reduzierter Opacity, Klick öffnet FeatureGateModal.
- **FeatureGateModal → LicenseActivation**: "Upgrade"-Button öffnet jetzt Lizenz-Eingabe statt Toast.
- **Neue Dateien**: `license.ts`, `LicenseActivation.tsx`, `scripts/generate-license.mjs`
- **26 neue Translation-Keys** (13 DE + 13 EN): `license.*` (12) + `paywall.feature.*` (7 neue Features)
- **Default-Tier bleibt `'premium'`** — alle Features für alle Nutzer freigeschaltet. Gating aktivierbar via `VITE_APP_TIER=free`.
- **1257 Tests gesamt** (18 Testdateien)

### v6.9.7 — Business Logic, Performance & Robustness Hardening

- **Business-Logik gehärtet** (8 Fixes): Tiebreaker-Sort, Payout-Rundung normalisiert, League-Cascade-Delete, Season-Validierung, Knockouts-Propagation, Series-Import-Validierung, deterministische Platzierung, GameDay-Nummerierung.
- **Performance** (4 Fixes): `React.memo` GameModeContainer + `useMemo` Props (4→1x/Sek Re-Renders), IndexedDB single-item `put` statt clear+rewrite, Timer-Tick nur bei `floor(s)` Änderung, Lazy-load LeagueModeContainer + TournamentFinishedContainer.
- **Robustness** (8 Fixes): GameDayEditor negative-Werte-Guard, Import-Validierung, Empty-PointSystem-Fallback, NaN-Guard Finanzen, Level-Cap 200, GameDay-Label i18n, db-null-Guard, Float-Normalisierung.
- **TV-Display**: Request-State-Handshake — sofortige Anzeige beim Öffnen des TV-Modus (auch bei pausiertem Timer).
- **2 neue Translation-Keys** (league.editor.gameDayLabel DE + EN)
- **1257 Tests gesamt** (18 Testdateien)

### v6.9.6 — Test-Audit: Lückenanalyse & Coverage-Boost

- **Neue Testdatei `league-advanced.test.ts`**: 22 Tests für `applyTiebreaker` (6), `computeEloRatings` (2), `computeWeightedPoints` (3), `computeHeadToHeadMatrix` (3), `computeExtendedStandings` (8) — erstmals alle Liga-Ranking-Algorithmen vollständig getestet.
- **Series-Tests**: 12 Tests für `computeSeriesStandings` (3 Ranking-Modi: points/bestN/average), `exportSeriesToJSON`/`parseSeriesFile` Round-Trip, Edge-Cases (leere Serien, ungültige JSON).
- **Prizepool-Tests**: 7 Tests für komplexe Prizepool-Berechnungen (Rebuy+AddOn+Bounty, Mystery-Bounty, prozentuale/feste Auszahlung, Edge-Cases).
- **Side-Pot-Formatierung**: 5 Tests für `formatSidePotsAsText` (Einzel-Pot, Multi-Pot, leere Pots, fehlende Spieler, Währungssymbol).
- **Integration-Tests erweitert**: 11 neue Tests — Liga GameDay→Standings Flow (3), Liga JSON v2 Export/Import (2), Custom Audio Mapping Persistence (3), Checkpoint Full Rehydration (3).
- **68 neue Tests, 40 Duplikate bereinigt** — **1257 Tests gesamt** (18 Testdateien)

### v6.9.5 — Audit Findings Closed (#34, #35, #36)

- **IDB Schema Versioning**: Monolithischer `upgrade`-Block durch versionierte Migrations-Registry ersetzt. Jede DB-Version (1–4) hat eine eigene Migrationsfunktion. `oldVersion`-basierte Inkrement-Logik für sichere Schema-Upgrades.
- **Undo/Redo Table Moves verifiziert**: 3 Tests beweisen Snapshot-Capture, Dissolution-Undo und Deep-Clone-Isolation für Multi-Table-State.
- **AudioBuffer Decode Cache**: `Map<string, AudioBuffer>` Cache vermeidet redundantes Fetch+Decode bei wiederholten MP3s (z.B. Countdown 1–10). `clearAudioBufferCache()` für Tests/Memory.
- **8 neue Tests** — **1229 Tests gesamt**

### v6.9.4 — Type Safety & Voice Test Coverage

- **exactOptionalPropertyTypes aktiviert**: TypeScript-Compiler-Flag aktiviert — 71 Type-Errors in 33 Dateien behoben. Verhindert `undefined`-Zuweisung an optionale Properties, fängt subtile Bugs zur Compile-Zeit ab. Fix-Strategie: konsistente Typweiterung (`field?: T` → `field?: T | undefined`).
- **useVoiceAnnouncements vollständig getestet**: 11 neue Tests für Color-Up-Ansagen, Rebuy/Add-On-Übergänge, Timer-Pause-Edge-Cases, Spieleranzahl-Meilensteine und Break-Over.
- **11 neue Tests** — **1221 Tests gesamt**

### v6.9.3 — Re-Audit: 58 Findings behoben (Stabilität, Sicherheit, Performance)

- **Input-Validierung**: maxLength/max auf allen Text-/Zahlenfeldern, QR-Decode-Limits, Audio-Dateiname-Truncation
- **ESLint**: `no-console` → error, `no-floating-promises` aktiviert, 32 Violations behoben
- **HMAC gehärtet**: Payload-Signatur, Fail-Closed-Guard, Hex-Validierung, Schema-Validierung
- **CSP**: `unsafe-inline` → SHA-256-Hashes, HSTS-Header
- **Kritisch**: Turnierergebnis nur einmal gebaut, Platzierung Concurrent-Mode-sicher
- **Speicher**: Persist-Failure-Warnung, Migration-Flag-Timing, Fallback-Stores
- **Performance**: `useMemo` GameModeContainer-Actions, `React.memo` AppHeader, Checkpoint-Debounce-Fix
- **Security**: Prototype-Pollution-Schutz, CSV-Injection-Escaping, Audio-Magic-Byte-Validierung
- **Remote**: Display-Peer-Flag, Ref-basierte Deps, Remote-State-Guard
- **Voice**: Stale-Closure-Fix via Refs in 3 Effects
- **Timer**: `tick`-Dependency entfernt, Ref-Mutationen in Updater
- **CI**: Actions SHA-gepinnt, E2E an Quality gekoppelt, Sentry-Env-Vars
- **TypeScript**: Target ES2020 (Safari 14 Alignment)
- **PWA**: MP3-Precaching (653 Einträge), idb/screenshot Chunk-Split
- **Mystery Bounty**: Per-Spieler bountyEarned
- **SectionErrorBoundary**: Max 3 Retries
- **11 neue Tests** — **1210 Tests gesamt**

### v6.9.2 — Premium-Readiness: Gate-Infrastruktur vervollständigt

- **Gate-Checks für multiTable und sidePot**: `canUseMultiTable` und `canUseSidePot` in App.tsx, durchgereicht an SetupPage und PlayerPanel/GameModeContainer. Safety-Guard für MultiTablePanel.
- **Feature-Discovery verdrahtet**: `markFeatureDiscovered()` an allen 5 Premium-Feature-Einstiegspunkten (TV, Remote, Liga, Multi-Table, Side-Pot).
- **Telemetrie aktiviert**: `trackFeatureUsed()` bei Nutzung aller 5 Premium-Features, `trackSessionStarted()` beim App-Start.
- **Keine sichtbare Änderung**: Default-Tier bleibt `'premium'`, alle Features weiterhin für alle Nutzer verfügbar.
- **4 neue Tests** — **1199 Tests gesamt**

### v6.9.1 — Currency Propagation, PeerJS Hardening & CSP

- **SharedResultView Currency**: 4 hardkodierte `t('unit.eur')` durch `result.currency ?? 'EUR'` mit `CURRENCY_SYMBOLS`-Lookup ersetzt. Geteilte Turnierergebnisse zeigen jetzt die korrekte Währung.
- **Currency in GameDay + Liga-Finanzen**: `currency?: Currency` zu `GameDay`-Interface hinzugefügt. Automatische Propagation über `createGameDayFromResult()`. Alle Liga-Finanz-Komponenten (`LeagueFinances`, `LeagueGameDays`, `LeagueStandingsTable`, `GameDayEditor`) nutzen `currencySymbol`-Prop statt hardkodiertem `€`. Fallback `'EUR'` für alte Daten.
- **PeerJS Hardening**: `PEER_ID_LENGTH` von 5 → 8 (32⁸ = 1,1 Billionen Kombinationen). Verbindungslimits: `MAX_CONTROLLERS = 4`, `MAX_DISPLAYS = 8` — überzählige Verbindungen werden mit Close + Console.warn abgewiesen. `parseRemoteHash`/`parseDisplayHash` Regex aktualisiert. Alte 5-Zeichen-URLs funktionieren weiterhin.
- **CSP für GitHub Pages**: CSP-Meta-Tag in `index.html` mit `vercel.json` synchronisiert — `worker-src 'self'` und `frame-ancestors 'none'` hinzugefügt.
- **ElevenLabs MP3s für Break-Controls**: 4 neue MP3-Dateien (2 DE + 2 EN): `break-skipped.mp3`, `break-extended.mp3`. `announceBreakSkipped`/`announceBreakExtended` nutzen jetzt MP3s statt reinem Web Speech API. `CUSTOMIZABLE_ANNOUNCEMENTS` um 2 Keys erweitert (28 gesamt). 590 Audio-Dateien gesamt (295 pro Sprache).
- **4 neue Tests** — **1195 Tests gesamt** (17 Testdateien)

### v6.9.0 — Tournament Event Log & Break Controls Polish

- **Turnier-Protokoll (Event Log)**: 📋 Modal im Spielmodus zeigt chronologisches Turnier-Protokoll. Drei Filter (Alle/Eliminations/Rebuys/Levels), Text-Export. Bestehende `TournamentLog.tsx` mit i18n-formatiertem Event-Text aufgewertet. Events als "Verlauf"-Tab auf Ergebnis-Screen.
- **Break Skip/Extend**: Pausen-Buttons in Controls (+2 Min / +5 Min Verlängerung, Überspringen). Sprachansagen (`announceBreakSkipped`, `announceBreakExtended`). Events: `break_skipped`, `break_extended`.
- **Event-Formatierung i18n**: Alle 22 Event-Typen bilingual (DE/EN) via optionalem `t`-Parameter in `formatEventAsText()` — rückwärtskompatibel mit hardkodiertem Deutsch.
- **~48 neue Translation-Keys** (24 DE + 24 EN): `event.*` (22 Keys), `controls.skipBreak/extendBreak2/extendBreak5`, `voice.breakSkipped/breakExtended`, `finished.tabStandings/tabLog`, `log.*` (filter/title/close/empty/copyText/copied)
- **35 neue Tests** — **1191 Tests gesamt** (17 Testdateien)

### v6.8.0 — Phase 1: Stability, Undo/Redo & App.tsx Extraction

- **Undo/Redo System**: Snapshot-basiertes Undo/Redo für alle Turnieraktionen (Elimination, Rebuy, Add-On, Reinstate, Dealer, Late Reg, Re-Entry, Stacks). `UndoStack` Klasse in `undoStack.ts` (immutable, max 30 Tiefe). `createUndoSnapshot()` erfasst Players + Tables + Config. Tastenkürzel: Cmd+Z / Cmd+Shift+Z. Buttons in Controls mit Aktionslabels. 20 Translation-Keys.
- **ICM Calculator**: Independent Chip Model Equity-Berechnung. `icm.ts` implementiert Malmuth-Harville — exakt rekursiv für ≤10 Spieler, Monte Carlo (10K Sims) für >10. `IcmCalculator.tsx` Modal im Spielmodus. Lazy-loaded.
- **Cloud Export**: Einheitliches Export-Modul `cloudExport.ts` — JSON/CSV/Text-Formate, Web Share API, File System Access API, Blob-Download-Fallback.
- **Multi-Controller Remote**: RemoteHost unterstützt N gleichzeitige Controller (`Map<string, DataConnection>`). Controller-Anzahl im ShareHub angezeigt.
- **AudioService Facade**: Zentrales `audioService.ts` synchronisiert Master-Volume und Sprache über sounds.ts, audioPlayer.ts, speech.ts.
- **App.tsx State Extraction**: 8 neue Hooks aus App.tsx extrahiert: `useGameComputedState`, `useTournamentEventLog`, `useCheckpointManager`, `useDisplayBridge`, `useWakeLock`, `useConfirmDialog`, `useOnlineStatus`, `useInstallPrompt`.
- **GameModeContainer Props-Konsolidierung**: 51 flache Props → 6 typisierte Objekte (config, settings, timer, state, ui, actions + undo). 3 exportierte Interfaces.
- **Checkpoint Schema Versioning**: Version-Feld im Checkpoint für Vorwärtskompatibilität.
- **Feature Discovery**: `isFeatureDiscovered()`, `markFeatureDiscovered()`, `getUndiscoveredFeatures()` in entitlements.ts.
- **Conversion Telemetry**: monetizationTelemetry.ts trackt Feature-Zugriffsmuster.
- **Storage Retention Policies**: Dokumentiert in storage.ts.
- **Neue Dateien**: `undoStack.ts`, `icm.ts`, `cloudExport.ts`, `audioService.ts`, `IcmCalculator.tsx`, `useGameComputedState.ts`, `useTournamentEventLog.ts`, `useCheckpointManager.ts`, `useDisplayBridge.ts`, `useWakeLock.ts`, `useConfirmDialog.ts`, `useOnlineStatus.ts`, `useInstallPrompt.ts`
- **38 neue Tests** — **1156 Tests gesamt** (17 Testdateien)

### v6.7.1 — Phase B: Tech Debt

- **GameModeContainer Props-Konsolidierung**: 51 flache Props → 6 typisierte Objekte (`config`, `settings`, `timer`, `state`, `ui`, `actions`). 3 exportierte Interfaces: `GameModeState` (13 Felder), `GameModeUiState` (4 Felder), `GameModeActions` (29 Callbacks). Call-Site in App.tsx baut Objekte inline. React-Compiler-kompatibel durch Destructuring vor `useCallback`.
- **Audio Queue Timeout-Fallback**: Web Audio API Pfad: Safety-Timeout (`totalDuration + 2s`) nach letztem Buffer-`onended`. HTMLAudioElement Pfad: 15s Safety-Timeout pro Datei mit `done`-Flag gegen doppelte Resolves. Verhindert hängende Promises bei Browser-Audio-Bugs.
- **Keine neuen Tests, keine neuen Dateien** — rein internes Refactoring. **1118 Tests gesamt**.

### v6.7.0 — Phase 2: Display-Layouts, Plattform-Guides & Presentation API

- **4 Display-Layout-Varianten**: Standard (55/45), Kompakt (40/60), Timer-Only (100/0), Ultra Large (70/30). `displayLayouts.ts` (~80 Zeilen). DisplayMode.tsx parameterized. Layout-Picker im SettingsPanel.
- **Plattform-spezifische Guides**: `platform.ts` — `detectPlatform()` + `detectDesktopOS()`. ShareHub erkennt Plattform, zeigt relevante Anleitung zuerst mit Schritt-für-Schritt-Instruktionen.
- **Presentation API**: `presentationApi.ts` — Browser Second-Screen-Support. Button in ShareHub nur bei Chrome/Edge.
- **Neue Dateien**: `displayLayouts.ts`, `platform.ts`, `presentationApi.ts`
- **~48 neue Translation-Keys**, **8 neue Tests** — **1118 Tests gesamt**

### v6.6.0 — Share Hub & Cross-Device Display

- **Cross-Device Display**: Turnieranzeige auf separatem Gerät via PeerJS. `CrossDeviceDisplay.tsx` (~360 Zeilen), `#display=PKR-XXXXX` Hash-Routing, Timer-Interpolation, Auto-Reconnect.
- **Share Hub**: Zentrales Modal `ShareHub.tsx` (~350 Zeilen) mit Display-Link, Remote-Link, QR-Codes, Vollbild, AirPlay/Chromecast/HDMI-Anleitungen. 📡 Button im Header.
- **Multi-Role Sessions**: Hello-Handshake-Protokoll in RemoteHost, N Display-Peers gleichzeitig, Session-ID teilen.
- **useDisplaySession Hook**: Host-seitige PeerJS Display-Broadcast-Logik (~100 Zeilen).
- **~64 neue Translation-Keys** (32 DE + 32 EN)
- **Neue Dateien**: `CrossDeviceDisplay.tsx`, `ShareHub.tsx`, `useDisplaySession.ts`, `session.ts` (via remote.ts)
- **13 neue Tests** — **1103 Tests gesamt**

### v6.5.1 — Audio-Setup & Sidebar-Lesbarkeit

- **Audio-Einstellungen auf Setup-Seite**: Neue CollapsibleSection „Audio & Ansagen" auf der Setup-Seite — Sound an/aus, Lautstärke, Countdown-Toggle, AlertEditor (benutzerdefinierte Hinweise), Custom-Audio-Button. Konfigurierbar VOR Turnierstart.
- **SettingsPanel verschlankt**: Audio-Sektion im Spielmodus nur noch Quick-Access (Sound-Toggle + Lautstärke-Slider). Countdown-Toggle, AlertEditor und Custom-Audio-Button entfernt (nur noch im Setup).
- **NumberStepper vertikales Layout**: Call-the-Clock und TV-Wechselintervall — Label auf eigener Zeile, Stepper darunter. Input-Breite `w-14` → `w-16`. +/- Buttons nie mehr abgeschnitten.
- **Sidebar-Dimensionen erweitert**: Desktop `w-60` → `w-64`, Mobile `max-h-[40vh]` → `max-h-[60vh]`, SM `max-h-[50vh]` → `max-h-[70vh]`.
- **E2E-Tests stabilisiert**: Alle 14 Playwright-Tests bestehen — Wizard-Skip, OnboardingTour-Unterdrückung, robustere Selektoren, höhere Timeouts für CI.
- **4 neue Translation-Keys** (2 DE + 2 EN): `setup.audioSummary.on`, `setup.audioSummary.off`
- **1090 Tests gesamt** (1090 Unit + 14 E2E)

### v6.5.0 — Phase 2+3: Turnier-Serien, Erweitertes Liga-System, Custom Audio, PDF-Export

- **Turnier-Serien**: `series.ts` (~283 Zeilen) — Serien-Management mit 3 Ranking-Modi (Punkte, Best-N, Durchschnitt). `SeriesManager.tsx` (~590 Zeilen, lazy-loaded) — CRUD-Modal mit Standings, JSON Import/Export, Text/CSV-Export.
- **Erweitertes Liga-System**: 3 Ranking-Algorithmen (Punkte, ELO, Gewichtete Punkte mit Decay). `HeadToHeadMatrix.tsx` (~149 Zeilen) — NxN Heatmap als 4. Tab in LeagueView. LeagueSettings + LeagueStandingsTable erweitert.
- **Custom Audio**: `customAudio.ts` (~150 Zeilen) — Audio-Upload + Announcement-Mapping. `CustomAudioEditor.tsx` (~390 Zeilen) — Drag-&-Drop-Editor. 3 neue IndexedDB-Stores.
- **PDF-Export**: `pdfExport.ts` (~166 Zeilen) — Turnier-Ergebnisse als PDF (jsPDF + jspdf-autotable).
- **Turnierdauer-Prognose**: `estimateTournamentDuration()` in blinds.ts. Anzeige in TournamentStats + TV StatsScreen.
- **Remote Session-Persistenz**: Peer-ID in sessionStorage — Verbindung überlebt Browser-Refresh.
- **Tisch-Resize**: `resizeTable()` in tables.ts + Remote-Command-Support.
- **IndexedDB v4**: 12 Stores (3 Singleton + 9 Collection). 3 neue: `series`, `customAudio`, `audioMappings`.
- **Neue Dependencies**: `jspdf`, `jspdf-autotable`
- **~75 neue Translation-Keys** (DE + EN)
- **124 neue Tests** — **1090 Tests gesamt** (16 Testdateien)

### v6.4.0 — Dokumentation, Help-Center & Sound-Vervollständigung

- **3 neue MP3-Paare** (6 Dateien): `rebuy-taken.mp3`, `table-move.mp3`, `table-dissolved.mp3` — ElevenLabs TTS, je DE + EN. 468 Audio-Dateien gesamt (234 pro Sprache).
- **Neue Ansage `announceRebuyTaken()`**: MP3-basierte Ansage bei Rebuy-Kauf (über Remote oder PlayerPanel). Automatisch getriggert durch Rebuy-Count-Tracking in `useVoiceAnnouncements.ts`.
- **MP3-Intros für Tischwechsel**: `announceTableMove()` und `announceTableDissolution()` nutzen jetzt MP3-Intro + Speech-Details statt reinem Web Speech API.
- **Help-Center erweitert**: 2 neue Items in Remote-Control-Sektion (Spieler-Management, Turnier-Infos auf Controller). 1 neuer FAQ-Eintrag (Spieler per Fernbedienung eliminieren). 15 FAQ-Einträge gesamt.
- **README.md aktualisiert**: Version 6.0.0 → 6.4.0, neue Features (Hilfe-Center, Remote-Turnier-Infos), Audio-Counts (468), Test-Count (966), IndexedDB-Persistenz.
- **6 neue Translation-Keys** (3 DE + 3 EN): `voice.rebuyTaken`, `voice.tableMoveIntro`, `voice.tableDissolutionIntro`
- **3 neue Tests** — **966 Tests gesamt**

### v6.3.1 — Remote Control: Timer-Fix & Turnier-Infos

- **Timer-Interpolation repariert**: Ref-basierte Countdown-Berechnung — permanenter 100ms-Interval liest aus Refs statt `useEffect([state])`-Teardown/Recreate bei jedem Host-Update. `Math.floor` statt `Math.ceil` (konsistent mit Host). Behebt Timer-Blinken und Verzögerungen.
- **Turnier-Infos auf Fernbedienung**: Stats-Zeile (💰 Prizepool, Ø Avg BB, ⏱ Spielzeit), nächstes Level, Break-Anzeige (☕), ITM-Badge.
- **RemoteState erweitert**: 6 neue optionale Felder (`prizePool`, `avgStackBB`, `elapsedSeconds`, `nextLevelLabel`, `isBreak`, `isItm`).
- **useRemoteHostBridge**: 3 neue Props (`averageStack`, `tournamentElapsed`, `isItm`), `buildNextLevelLabel()` Helper, `computePrizePool()`/`computeAverageStackInBB()` Berechnung.
- **6 neue Translation-Keys** (3 DE + 3 EN)
- **RemoteControl.tsx**: 15.11KB Chunk
- **963 Tests gesamt**

### v6.3.0 — Remote Control: Spieler-Management

- **Spieler-Sektion auf Fernbedienung**: Aufklappbare Spielerliste in Controller-UI. Zeigt aktive Spieler mit Name, Rebuy-Count, Add-On-Status.
- **Spieler eliminieren**: ❌-Button pro Spieler. Ohne Bounty: sofortige Elimination. Mit Bounty: Touch-Eliminator-Picker mit anderen aktiven Spielern.
- **Rebuy/Add-On per Remote**: Kontextuelle Buttons pro Spieler (nur sichtbar wenn Phase aktiv).
- **RemoteState v2**: `RemotePlayerInfo[]`, `bountyEnabled`, `rebuyActive`, `addOnWindowOpen`. Kompakte Feldnamen (~35 Bytes/Spieler).
- **3 neue Commands**: `eliminatePlayer`, `rebuyPlayer`, `addOnPlayer` mit Payload + HMAC.
- **14 neue Translation-Keys** (7 DE + 7 EN)
- **RemoteControl.tsx**: ~14KB Chunk (+5KB für Player-Management)
- **963 Tests gesamt**

### v6.2.0 — In-App Help Center

- **Help Center**: Vollständiges, durchsuchbares, bilinguales Hilfesystem als BottomSheet-Modal. 3 Tabs: Anleitung (8 Sektionen mit allen Features), FAQ (14 Einträge), Tastenkürzel (11 Einträge). Live-Suche filtert Sektionen und FAQ. Erreichbar über **?**-Button im Header.
- **Neue Dateien**: `src/domain/helpContent.ts` (~350 Zeilen — typisierte Datenstruktur mit DE/EN Texten), `src/components/HelpCenter.tsx` (~300 Zeilen — UI mit BottomSheet, Tabs, Accordions, Suche)
- **18 neue Translation-Keys** (9 DE + 9 EN): `help.title`, `help.close`, `help.search`, `help.guideTab`, `help.faqTab`, `help.shortcutsTab`, `help.noResults`, `help.shortcutKey`, `help.shortcutAction`
- **AppHeader.tsx**: Neuer `onShowHelp` Prop, **?**-Icon-Button mit SVG
- **App.tsx**: `showHelp` State, lazy-loaded HelpCenter (~27KB Chunk)
- **963 Tests gesamt**

### v6.1.0 — Audit-Hardening, Feature-Gates & Wizard-Erweiterung

- **Mode-Container Refactoring**: App.tsx aufgeteilt in `GameModeContainer`, `SetupModeContainer`, `LeagueModeContainer`, `TournamentFinishedContainer`. Neuer `AppHeader.tsx`.
- **Feature-Gate System**: `entitlements.ts`, `FeatureGateModal.tsx`, `useFeatureGate.ts` — Freemium-Vorbereitung mit Feature-Verfügbarkeitsprüfung.
- **Monitoring**: Sentry-Integration (`initSentry.ts`), Monetization-Telemetrie, Recovery-Modul, Start-Validierung.
- **5 neue Hooks**: `useFeatureGate`, `usePrintViewWarmup`, `useRemoteHostBridge`, `useSharedPayloads`, `useTournamentModeTransitions`.
- **Setup-Wizard 6 Schritte**: Neuer „Gut zu wissen"-Schritt mit Feature-Tipps (Fernbedienung, TV-Modus, Sprachansagen). 16 neue Translation-Keys.
- **Lint-Fix**: Lazy-imports in `renderApp()` verschoben (`react-refresh/only-export-components`).
- **Dependencies**: GH Actions v6, @vitejs/plugin-react 5.2.0, eslint-plugin-react-refresh 0.5.2, @types/node 25, globals 17.
- **963 Tests gesamt** (15 Dateien, +20 neue Tests)

### v6.0.0 — IndexedDB-Migration: Cache-First Storage-Architektur

- **IndexedDB als primärer Speicher**: Alle persistenten Daten (config, settings, checkpoint, templates, history, players, leagues, gameDays) von localStorage nach IndexedDB migriert. Speicher-Limit von ~5MB auf ~50MB+ erhöht.
- **Cache-First Pattern**: In-Memory-Cache mit synchronen Reads, async IndexedDB-Writes. Kein API-Change für 56+ Consumer-Stellen. Einziger Async-Punkt: `initStorage()` vor React-Mount.
- **Automatische Migration**: Einmalige Migration von localStorage → IndexedDB beim ersten App-Start. Items ohne gültige String-`id` werden gefiltert. Migrierte Keys werden aus localStorage gelöscht.
- **Graceful Fallback**: Bei fehlendem IndexedDB → automatischer Fallback auf localStorage. App funktioniert identisch.
- **Neues Modul**: `src/domain/storage.ts` (~300 Zeilen) — IndexedDB-Wrapper, In-Memory-Cache, Migration, Exports: `initStorage()`, `resetStorage()`, `isStorageReady()`, `getCached()`, `setCached()`, `setCachedItem()`, `deleteCachedItem()`
- **6 Persistence-Module refactored**: configPersistence.ts, templatePersistence.ts, historyPersistence.ts, playerDatabase.ts, leaguePersistence.ts, league.ts — alle localStorage-Aufrufe durch Cache-API ersetzt
- **main.tsx**: Async `initStorage()` vor React-Mount mit Fallback
- **Neue Dependency**: `idb` (~2KB gzip), **Neue Dev-Dependency**: `fake-indexeddb`
- **14 neue Tests**, **598 Tests gesamt** (503 Logic + 95 Component)

### Test-Suite Erweiterung — 943 Tests

- **345 neue Tests** in 9 neuen Dateien, alle Domain-Module 100% abgedeckt
- **edge-cases.test.ts** (88 Tests): Timer, Blinds, Player, Multi-Table, Format, Tournament, Validation, Helpers
- **sound-speech.test.ts** (54 Tests): Sound-Effekte, alle 35 announce*-Funktionen, Graceful Degradation
- **hooks.test.tsx** (41 Tests): useKeyboardShortcuts, useGameEvents, useVoiceAnnouncements
- **integration.test.ts** (35 Tests): Cross-Module-Flows (Checkpoint Round-Trip, Timer-Lifecycle, Config-Backward-Compat, Full Tournament Flow, Language Switching)
- **tournamentActions.test.tsx** (34 Tests): useTournamentActions Hook (10 Callbacks inkl. eliminatePlayer Chain)
- **i18n.test.ts** (24 Tests): Key-Paritaet, Placeholder-Konsistenz, Value-Qualitaet, t()-Edge-Cases
- **persistence.test.ts** (24 Tests): Config/Settings/Checkpoint Round-Trips, parseConfigObject Backward-Compat
- **toast.test.ts** (18 Tests): Toast-System Module-Level State
- **controls.test.tsx** (15 Tests): Controls-Komponente, ARIA, Last Hand, Hand-for-Hand, Clean View
- **display-channel.test.ts** (12 Tests): BroadcastChannel Serialization, Communication
- **943 Tests gesamt** (12 Dateien)

### v5.3.0 — Code-Qualität, Performance & Web Vitals

- **React.memo auf TimerDisplay**: `TimerDisplay` (re-rendert 4×/Sek via useTimer) mit `memo()` gewrappt — verhindert unnötige Re-Renders bei unrelated State-Änderungen. 9 Game-Mode-Komponenten nutzen jetzt React.memo.
- **Suspense LoadingFallback**: Neue `LoadingFallback.tsx` Komponente mit animierten Pulse-Dots. 13 `<Suspense fallback={null}>` in 4 Dateien durch `<Suspense fallback={<LoadingFallback />}>` ersetzt — sichtbares Ladefeedback statt leerer Fläche.
- **computeSidePots Validierung**: Guard-Clause `filter(s => s > 0)` gegen negative/null Stack-Werte. 3 neue Tests.
- **Komponenten-Tests erweitert**: 17 neue Tests für ConfigEditor (6×), SettingsPanel (5×), PlayerPanel (4×), LoadingFallback (2×). Test-Abdeckung von 13 auf 17 Komponenten erhöht.
- **Dependency-Updates**: Tailwind 4.2.0→4.2.1, @tailwindcss/vite 4.2.0→4.2.1, typescript-eslint 8.56.0→8.56.1, ESLint 9.39.3→9.39.4, @eslint/js 9.39.3→9.39.4.
- **Web Vitals Tracking**: `@vercel/speed-insights` installiert und in main.tsx eingebunden. LCP/INP/CLS-Metriken im Vercel Dashboard verfügbar.
- **Neue Datei**: `LoadingFallback.tsx`
- **Neue Dependency**: `@vercel/speed-insights`
- **534 Tests gesamt** (451 Logic + 83 Component)

### v5.2.1 — Emerald-zu-Accent Migration, Aria-Labels, i18n-Fixes & Cleanup

- **Akzentfarbe vollständig migriert**: Alle 69 verbliebenen hardkodierten `emerald-*` Tailwind-Klassen in 20 Setup/Liga/Utility-Komponenten durch CSS Custom Properties (`var(--accent-*)`) ersetzt. 3 neue CSS `@utility` Klassen (`btn-accent-gradient`, `bg-accent-700`, `bg-accent-800`) für häufige Button-Patterns mit Hover-States.
- **Aria-Labels auf Icon-Buttons**: 25+ Icon-only Buttons (✕, ✓, ▲, ▼, ⧉, 📝, ⚙️, ✏️, 🗑️) mit `aria-label` Attributen versehen. `aria-label` auf LanguageSwitcher DE/EN-Buttons. `aria-sort` + `aria-label` auf sortierbare Spaltenköpfe in LeagueStandingsTable.
- **Hardkodierte Strings i18n**: `"Pts"` → `t('league.settings.pointsAbbr')`, `'Rebuy ✓'` → `t('display.rebuyActive')`, `placeholder="+2 or -1"` → `t('league.correction.pointsPlaceholder')`.
- **i18n-Cleanup**: 28 unbenutzte Translation-Keys aus DE + EN entfernt (Altlasten aus Refactorings). 6 neue Keys hinzugefügt (language.selectDE/EN, league.correction.pointsPlaceholder). README.md Test-Badge korrigiert.
- **534 Tests gesamt** (451 Logic + 83 Component)

### v5.2.0 — Remote Control Rebuild mit PeerJS

- **PeerJS-basierte Fernsteuerung**: Kompletter Neuaufbau der Remote-Control-Funktion. Alte WebRTC-SDP-basierte Signalisierung (2 QR-Scans) ersetzt durch PeerJS Cloud Signaling (1 QR-Scan). QR-Code enthält jetzt kurze App-URL mit `#remote=PKR-XXXXX` Hash — Phone-Kamera erkennt URL, öffnet App, verbindet automatisch.
- **Touch-optimierter Controller**: Fullscreen-Smartphone-UI mit großen Touch-Targets (min 48px). Buttons: Play/Pause, Nächster/Vorheriger Level, Dealer weiterrücken, Sound An/Aus, Call the Clock, Level zurücksetzen. Timer-Anzeige mit Blinds, Spieleranzahl, Bubble-Badge. Dark-Mode forced, Safe-Area-Insets, Wake Lock.
- **Auto-Reconnect**: Exponentieller Backoff (2s/4s/8s, max 3 Versuche). Status-Banner: Verbinden → Verbunden → Verbindung verloren → Erneut versuchen.
- **Host-Modal vereinfacht**: Nur QR-Code + lesbare Raum-ID. Kein manueller Antwort-Code mehr nötig.
- **Neuer Hook**: `useRemoteControl.ts` extrahiert Remote-State-Management aus App.tsx.
- **Neue Dependency**: `peerjs` (~45KB gzip) für WebRTC-Signaling via PeerJS Cloud Server.
- **Entfernt**: `compressSDP()`, `decompressSDP()`, SDP-Kompressionslogik, `#rc=` Hash-Support.
- **Neue Dateien**: `useRemoteControl.ts`
- **3 geänderte Dateien**: `remote.ts` (komplett neu), `RemoteControl.tsx` (komplett neu), `App.tsx`
- **~4 Translation-Keys netto** (7 entfernt, 11 hinzugefügt pro Sprache), **432 Tests gesamt** (+2 netto)

### v5.1.1 — Liga-Detail & QR-Sharing

- **Spieler-Detail-Modal**: Klick auf Spielername in LeagueStandingsTable öffnet lazy-loaded `LeaguePlayerDetail.tsx` — Punkteverlauf, Platzverteilung, Streaks, Form, Head-to-Head-Statistiken. Nutzt `computeLeaguePlayerStats()` aus league.ts.
- **QR-Sharing für Liga-Tabelle**: `encodeLeagueStandingsForQR()` erzeugt kompakte `#ls=` Hash-URL. `decodeLeagueStandingsFromQR()` parst zurück. `SharedLeagueView.tsx` Modal für geteilte Liga-Standings (analog zu `#r=` für Turnierergebnisse). App.tsx erkennt `#ls=` beim Start.
- **Registered Player ID**: `GameDayParticipant.registeredPlayerId` verknüpft Spieltag-Teilnehmer mit persistenter `RegisteredPlayer`-Datenbank für stabile Identität bei Namensänderungen. Befüllt in `createGameDayFromResult()` (App.tsx) und `GameDayEditor.tsx`.
- **Neue Dateien**: `LeaguePlayerDetail.tsx`, `SharedLeagueView.tsx`
- **~44 Translation-Keys** (22 DE + 22 EN: playerDetail + shared.leagueTitle), **5 neue Tests** — **408 Tests gesamt**

### v5.1.0 — Homegame-Ligamodus: Vollausbau in 3 Phasen

**Phase 1 — MVP „Digitaler Ligabogen":**
- **Liga als dritter App-Modus**: `type Mode = 'setup' | 'game' | 'league'`. Dedizierter Liga-View statt Modal.
- **GameDay-Entität**: Explizite Spieltag-Zuordnung zu Liga mit Teilnehmern, Punkten, Finanzen. localStorage: `poker-timer-gamedays`.
- **Auto-GameDay**: Automatische Erstellung bei Turnierende wenn Liga verknüpft.
- **Erweiterte Standings**: `ExtendedLeagueStanding` mit totalCost, totalPayout, netBalance, participationRate, knockouts, corrections, rank.
- **Domain-Modul**: `league.ts` (~525 Zeilen) — GameDay CRUD, standings, finances, tiebreaker, QR-Encoding, player stats.
- **5 neue UI-Komponenten**: `LeagueView.tsx`, `LeagueStandingsTable.tsx`, `LeagueGameDays.tsx`, `LeagueFinances.tsx`.

**Phase 2 — Comfort & Sonderfälle:**
- **GameDayEditor**: Manuelles Erstellen/Bearbeiten von Spieltagen ohne Timer. Spieler-Autocomplete, individuelle Buy-Ins.
- **LeagueSettings**: Tiebreaker-Konfiguration (avgPlace, wins, cashes, headToHead, lastResult), Saison-Verwaltung.
- **Gastspieler**: `isGuest`-Flag mit optionalem Ausschluss aus Gesamttabelle.
- **Punkt-Korrekturen**: Bonus/Abzug pro Spieler mit Grund. Badge in Standings.
- **Saison-Konzept**: Erstellen, aktivieren, beenden. Filter in LeagueView.

**Phase 3 — Statistics & Export:**
- **Spieler-Statistiken**: `computeLeaguePlayerStats()` — Punkteverlauf, Platzverteilung, Streaks, Form, Head-to-Head.
- **TV-Display Liga-Screen**: `LeagueScreen.tsx` — Top-10-Tabelle im TV-Modus als rotierende Sekundäranzeige.
- **Druckbare Liga-Tabelle**: PrintView erweitert um Liga-Standings-Sektion.
- **QR-Code Sharing**: Liga-Tabelle als QR-Code teilbar. `encodeLeagueStandingsForQR()` / `decodeLeagueStandingsFromQR()`.
- **LeagueExport v2**: JSON Export/Import inkludiert GameDays. Rückwärtskompatibel mit v1.
- **Erweiterte CSV-Exports**: Standings + Finanzen als CSV.

- **8 neue Dateien**: `league.ts`, `LeagueView.tsx`, `LeagueStandingsTable.tsx`, `LeagueGameDays.tsx`, `LeagueFinances.tsx`, `GameDayEditor.tsx`, `LeagueSettings.tsx`, `LeagueScreen.tsx`
- **10 geänderte Dateien**: `types.ts`, `logic.ts`, `persistence.ts`, `App.tsx`, `translations.ts`, `DisplayMode.tsx`, `displayChannel.ts`, `TVDisplayWindow.tsx`, `PrintView.tsx`, `display/index.ts`
- **~110 Translation-Keys**, **60 neue Tests** — **403 Tests gesamt**

### v5.0.1 — QA-Fixes: Akzentfarbe, Hintergründe, Remote-Kompression, TV-Modus & Tooltips

- **Akzentfarbe vollständig migriert**: ~40 hardkodierte `emerald-*` Tailwind-Klassen in Game-Mode-Komponenten durch `var(--accent-*)` CSS Custom Properties ersetzt. Betroffene: `PlayerPanel.tsx`, `RebuyStatus.tsx`, `LevelPreview.tsx`, `RemoteControl.tsx`, `ThemeSwitcher.tsx`, `LanguageSwitcher.tsx`, `VoiceSwitcher.tsx`, `PlayersScreen.tsx`. Pattern: `color-mix(in srgb, var(--accent-500) 10%, transparent)`.
- **3 neue Hintergrund-Optionen**: `felt-red`, `midnight`, `sunset` — 9 Hintergrundmuster gesamt. 6 neue Translation-Keys.
- **Header-Tooltips**: `title`-Attribute auf allen Header-Buttons (Vorlagen, Ligen, Historie, Modus-Toggle, Theme/Language/Voice-Switcher).
- **Remote DEFLATE-Kompression** (veraltet, ersetzt durch PeerJS in v5.2.0): `compressSDP()` / `decompressSDP()` entfernt.
- **TV-Spieleranzeige kompakter**: `PlayersScreen.tsx` — adaptives Grid (5/4/3 Spalten nach Spielerzahl), reduziertes Spacing.
- **Dealerbutton TV-bedingt**: `showDealerBadges` durch `DisplayStatePayload` → `DisplayMode` → `SeatingScreen` durchgereicht.
- **6 Translation-Keys**, **343 Tests gesamt**

### v5.0.0 — Feature-Komplett: Remote-Steuerung, Presets, Akzentfarben, Re-Entry & Refactoring

**Phase 1 — Quick Wins:**
- **Turnier-Presets**: 3 vordefinierte Turnierprofile (Schnelles Cashgame, Standard Home Game, Deep Stack). `getBuiltInPresets()` in persistence.ts. Preset-Buttons auf SetupPage.
- **Side-Pot-Rechner**: `computeSidePots()` in tournament.ts. `SidePotCalculator.tsx` Modal mit Spieler-Stack-Eingabe. Aufrufbar aus PlayerPanel.
- **Ticker-Banner**: Scrollende Info-Zeile im TV-Display (nächster Level, Avg Stack, Spielerzahl, Prizepool). Reine CSS-Animation.
- **Custom-Akzentfarbe**: 6 wählbare Farben (emerald/blue/purple/red/amber/cyan). CSS Custom Properties `--accent-*`. Farbkreis-Picker im SettingsPanel.

**Phase 2 — Differenzierung:**
- **Hintergrundbilder**: 6 CSS-Gradient-Backgrounds (none/felt-green/felt-blue/casino/dark-wood/abstract). `--bg-pattern` Custom Property. Vorschau-Grid im SettingsPanel.
- **Blindstruktur nach Ziel-Endzeit**: `generateBlindsByEndTime()` in blinds.ts. Tab im BlindGenerator mit Zeitpicker + Live-Preview.
- **Re-Entry-Modus**: `reEnterPlayer()` in players.ts. Neuer Spieler-Eintrag mit frischem Stack, `originalPlayerId`-Verknüpfung, `reEntryCount`. Button bei eliminierten Spielern. Auto-Platzierung am kleinsten Tisch.
- **Seat-Locking**: `Seat.locked` Property. `toggleSeatLock()` in tables.ts. Gesperrte Sitze werden bei Verteilung und Balancing übersprungen. Toggle im Setup.
- **Druckbare Ergebnisse**: Tournament-Ergebnisse über PrintView druckbar.

**Phase 3 — Innovation:**
- **Remote-Steuerung (WebRTC)**: Smartphone-Fernsteuerung via WebRTC Data Channel (ab v5.2.0 mit PeerJS Cloud Signaling). `RemoteHost` + `RemoteController` Klassen in `remote.ts`. `RemoteControl.tsx` mit Host-QR-Modal + Controller-UI. Lazy-loaded ~9KB Chunk.
- **App.tsx Refactoring**: `useKeyboardShortcuts` (72 Zeilen) und `useTournamentActions` (317 Zeilen) extrahiert. App.tsx von ~1543 auf ~1300 Zeilen reduziert.
- **UI-Integrationstests**: 14 Komponententests via `@testing-library/react` (NumberStepper, CollapsibleSection, PrintView). Test-Setup mit jest-dom + matchMedia Mock.
- **Neue Dateien**: `remote.ts`, `RemoteControl.tsx`, `SidePotCalculator.tsx`, `useKeyboardShortcuts.ts`, `useTournamentActions.ts`, `tests/components.test.tsx`, `tests/setup.ts`
- **~100 Translation-Keys**, **52 neue Tests** — **343 Tests gesamt**

### v4.1.0 — Multi-Table Overhaul: Seat-Level Tournament Management

- **Seat-Level Datenmodell**: `Table` mit `seats: Seat[]` (statt `playerIds[]`), `maxSeats`, `status: TableStatus`, `dealerSeat`. `TableMove` mit `fromSeat/toSeat`, `reason: TableMoveReason`, `timestamp`. `MultiTableConfig` (`dissolveThreshold`, `autoBalanceOnElimination`).
- **Domain Logic Rewrite**: 15+ Funktionen in `tables.ts` — seat-basierte Distribution (round-robin P1→T1S1, P2→T2S1), Balancing (höchster Sitz → niedrigster Sitz), Dissolution, `seatPlayerAtSmallestTable()`, `advanceTableDealer()`, `findPlayerSeat()`.
- **Tischauflösung**: Auto-Dissolution bei ≤ Schwelle Spieler, Status `'dissolved'`, Round-Robin-Verteilung auf aktive Tische.
- **Elimination Chain**: removeFromTable → Dissolution Loop → Final Table Check → Auto-Balance. Move-Protocol über Refs + useEffect + Voice.
- **Reinstate/Late Reg**: Automatische Platzierung am kleinsten Tisch.
- **MultiTablePanel Rewrite**: Seat-Grid, Dealer-Badge, Move-Log mit Reason-Icons, aufgelöste Tische.
- **Setup**: `MultiTableConfig` UI (Dissolve-Threshold, Auto-Balance, empfohlene Tischanzahl, Sitzplatz-Preview).
- **PlayerPanel**: Tisch/Sitz-Badge. **SeatingScreen**: Multi-Table SVG Grid. **DisplayMode**: Tables-Prop.
- **Voice**: `announceTableMove()` mit Sitz, `announceTableDissolution()` neu.
- **Backward-Compat**: `migrateTable()` konvertiert altes → neues Format.
- **~30 Translation-Keys**, **14 neue Tests** — **291 Tests gesamt**

### v4.0.1 — Sprachansagen-Vervollständigung

- **5 neue Ansagen**: Mystery Bounty Draw, Call the Clock (Start + Ablauf), Late Registration geschlossen, personalisierter Turniersieger.
- **8 neue MP3s** (4 DE + 4 EN). **460 Audio-Dateien** (230 pro Sprache).
- **8 Translation-Keys**, `voiceEnabled`-Prop an CallTheClock, `winnerName` an useGameEvents.

### v4.0.0 — Phase 5: Multi-Table Support (Basic)

- **Multi-Table Datenmodell**: Erste Version mit `Table`, `TableMove`, `tables.ts`, `MultiTablePanel.tsx`.
- **Table Balancing**, **Final Table Merge**, **Setup-Integration**.
- **28 Translation-Keys**, **15 neue Tests** — **277 Tests gesamt**

### v3.1.0 — Phase 4: UX & Druckansicht

- **Druckbare Blindstruktur**: `PrintView.tsx` — Print-Button auf Setup-Seite, `@media print` Styles, Blind-Tabelle + Chips + Auszahlung.
- **Setup-Wizard**: `SetupWizard.tsx` — 5-Schritte-Ersteinrichtung (Willkommen → Spieler → Buy-In → Geschwindigkeit → Start). Nur bei erstem Besuch.
- **Sitzplatz-Diagramm**: `SeatingScreen.tsx` — SVG-Pokertisch im TV-Modus. Dealer-Button, Chip-Leader, Status-Indikatoren.
- **Neue Dateien**: `PrintView.tsx`, `SetupWizard.tsx`, `display/SeatingScreen.tsx`
- **26 Translation-Keys**, **2 neue Tests** — **262 Tests gesamt**

### v3.0.0 — Phase 3: Liga-Management & Mystery Bounty

- **Liga-Management**: `League`, `PointSystem`, `LeagueStanding` Types. CRUD in `poker-timer-leagues`. `LeagueManager.tsx` Modal mit Leaderboard, Text/CSV-Export. `computeLeagueStandings()`. Liga-Dropdown im Setup.
- **Mystery Bounty**: `BountyConfig.type: 'fixed' | 'mystery'`, `mysteryPool`. `drawMysteryBounty()`. Segmentierter Toggle + Pool-Editor im BountyEditor.
- **Neue Datei**: `LeagueManager.tsx`
- **60 Translation-Keys**, **14 neue Tests** — **260 Tests gesamt**

### v2.11.0 — Phase 2: Player Ecosystem & Architektur

- **Persistente Spielerdatenbank**: Spielernamen in `poker-timer-players` (localStorage) gespeichert. Autocomplete via `<datalist>` im PlayerManager. CRUD: `loadPlayerDatabase()`, `addRegisteredPlayer()`, `deleteRegisteredPlayer()`, `importPlayersFromHistory()`, `syncPlayersToDatabase()`. Auto-Sync bei Turnierend.
- **Call-the-Clock Timer**: Shot-Clock-Countdown Modal (Default: 60s, 10–300s). Großer Countdown, Fortschrittsbalken, Tension-Beeps letzte 10s, Auto-Close bei 0. Tastenkürzel `C`. `callTheClockSeconds` in Settings. Lazy-loaded (~2.3 KB Chunk).
- **Reinstate-Verbesserung**: Alle eliminierten Spieler reinstatable (nicht nur der letzte). Placements automatisch neu berechnet bei Reinstate aus der Mitte.
- **logic.ts Module Split**: 1760 Zeilen → 9 Module + Barrel. `helpers.ts`, `format.ts`, `timer.ts`, `blinds.ts`, `players.ts`, `chips.ts`, `validation.ts`, `tournament.ts`, `persistence.ts`. Alle bestehenden Imports via Barrel unverändert.
- **DisplayMode Subfolder**: 642 Zeilen → 7 Dateien in `components/display/`. Orchestrator + 5 Sub-Screens + Barrel.
- **Neue Dateien**: `CallTheClock.tsx` + 9 Domain-Module + `display/` Subfolder (7 Dateien)
- **14 neue Translation-Keys** (7 DE + 7 EN)
- **7 neue Tests** — **246 Tests gesamt**

### v2.10.0 — Phase 1: Foundation & Quick Wins

- **SetupPage Refactoring**: App.tsx von 1465 auf 1102 Zeilen reduziert. Neue `SetupPage.tsx` (406 Zeilen).
- **Per-Player Rebuy Cap**: `maxRebuysPerPlayer` in RebuyConfig, `canPlayerRebuy()` Helper.
- **Late Registration**: `LateRegistrationConfig`, `isLateRegistrationOpen()`, Spieler während Turnier hinzufügen.
- **Benannte Pausen**: `Level.label` im DisplayMode + Voice-Ansage.
- **Lautstärke-Regler**: Master Volume (0–100%), Range-Slider im SettingsPanel.
- **Bug-Fixes**: Sidebar i18n, `formatResultAsText` Locale, dynamische QR-URL.
- **Neue Datei**: `src/components/SetupPage.tsx`
- **24 Translation-Keys**, **7 neue Tests** — **239 Tests gesamt**.

### v2.9.4 — TV-Modus: 5 rotierende Screens

- **3 neue TV-Screens**: Spieler, Stats, Auszahlung im TV/Projector-Display. 5 rotierende Screens: Spieler → Stats → Auszahlung → Blindstruktur → Chips.
- **8 neue Props** an DisplayMode, **~15 neue Translation-Keys** pro Sprache.
- **232 Tests**, Lint + Build bestanden.

### v2.9.3 — Sprachausgabe: Elimination + Hand-for-Hand MP3

- **Spieler-Elimination Ansage**: `announceElimination(t)` spielt jetzt MP3 „Ein Spieler ist ausgeschieden!" statt leer. Wird bei jeder Elimination getriggert (vor Bounty-Ansage).
- **Hand-for-Hand MP3**: `announceHandForHand()` nutzt jetzt ElevenLabs MP3 statt reinem Web Speech API Fallback.
- **4 neue MP3-Dateien**: `hand-for-hand.mp3` + `player-eliminated.mp3` je DE + EN. **450 Audio-Dateien** (225 pro Sprache).
- **Translation-Key**: `voice.playerEliminated` von dynamisch zu generisch geändert.

### v2.9.2 — QR-Code Vereinfachung

- **Ergebnis-QR-Code entfernt**: Nur noch statischer App-QR-Code. `encodeResultForQR()` und `QR_BASE_URL` aus logic.ts entfernt. `decodeResultFromQR()` bleibt für bestehende `#r=`-Links.
- **App-QR-Code auf Setupseite**: QR-Code zur App-URL wird jetzt auch auf der Setupseite unterhalb des Start-Buttons angezeigt.
- **Translation-Keys**: 2 entfernt (`finished.qrCodes`, `finished.qrResult`). 1 Test entfernt, 1 umgeschrieben — **232 Tests gesamt**

### v2.9.1 — Bug-Fixes: QR-Code + TV-Modus

- **QR-Code Timing-Fix**: Ergebnis-QR-Code wurde nie angezeigt (localStorage-Timing-Bug). Fix: `TournamentResult` als Prop übergeben statt aus localStorage lesen. Text-Kopieren und CSV-Download nutzen ebenfalls Prop direkt.
- **TV-Modus Split-Layout**: Timer + Blinds permanent im oberen Bereich (~55%), nur unterer Bereich rotiert zwischen Blind-Schedule (8 kompakte Zeilen) und Chip-Werten. Vorher: gesamter Screen rotierte, Timer 2/3 der Zeit nicht sichtbar.
- **App.tsx**: Neues `finishedResult` Memo, als Prop an TournamentFinished übergeben.

### v2.9.0 — Hand-for-Hand Mode + Stack Tracking

- **Hand-for-Hand Mode**: Manueller Toggle (Tastenkürzel: H) während der Bubble-Phase. Roter Banner in BubbleIndicator und DisplayMode. „Nächste Hand"-Button startet Timer, User pausiert manuell. Voice-Ansage (`announceHandForHand`) bei Aktivierung via Web Speech API. Deaktiviert sich automatisch wenn Bubble platzt.
- **Stack Tracking pro Spieler**: Optionales `chips?: number` Feld im Player-Interface. `initializePlayerStacks()` berechnet Starting-Stack + Rebuys + Add-Ons. `findChipLeader()` findet den Spieler mit den meisten Chips. `computeAverageStackFromPlayers()` berechnet Durchschnitt aus individuellen Stacks. Inline-Zahleneingabe im PlayerPanel. Chip-Leader-Badge (amber „C"-Kreis). Auto-Adjustment bei Rebuy/Add-On/Elimination. Backward-kompatibel via `parseConfigObject`.
- **28 neue Translation-Keys** (14 DE + 14 EN): Hand-for-Hand (8 pro Sprache), Stack Tracking (5 pro Sprache), Voice (1 pro Sprache)
- **11 neue Tests**: Stack-Tracking-Funktionen — **233 Tests gesamt**

### v2.8.0 — QR-Codes auf dem Ergebnis-Screen

- **QR-Code App-URL**: Statischer QR-Code auf dem Ergebnis-Screen verlinkt zur App (Vercel-URL). Andere Spieler können die App direkt installieren.
- **QR-Code Turnierergebnis**: Dynamischer QR-Code kodiert Turnierergebnis kompakt (Pipe-delimited Format in URL-Hash `#r=`). Empfänger sieht Ergebnisse in der App.
- **SharedResultView**: Neues read-only Modal zeigt geteilte Turnierergebnisse (Standings, Turnier-Info). Wird automatisch geöffnet wenn App mit `#r=` Hash aufgerufen wird.
- **Kompakte Kodierung**: `encodeResultForQR()` / `decodeResultFromQR()` — 8-Spieler-Turnier in ~375 Bytes URL-encoded. Pipe-delimited Header + Semicolon-delimited Players.
- **Theme-aware QR**: `QRCodeSVG` aus `qrcode.react` mit angepassten Farben für Dark/Light Mode. Inline SVG wird von `html-to-image` korrekt in Screenshots erfasst.
- **Neue Dependency**: `qrcode.react` (~13KB gzip, im TournamentFinished-Chunk)
- **Neue Datei**: `src/components/SharedResultView.tsx` (~120 Zeilen)
- **12 neue Translation-Keys** (6 DE + 6 EN): `finished.qrCodes/qrApp/qrResult`, `shared.title/close/invalidData`
- **4 neue Tests**: encodeResultForQR URL-Format, Round-Trip encode/decode, Invalid-Input-Handling — **222 Tests gesamt**

### v2.7.0 — Refactoring + Big Blind Ante

- **Hook-Extraktion `useVoiceAnnouncements()`**: 8 Voice-Announcement-Effects mit Refs aus App.tsx in eigenen Hook extrahiert (~200 Zeilen). Returns `{ reset }` Callback. App.tsx um ~160 Zeilen reduziert.
- **Hook-Extraktion `useGameEvents()`**: Victory-Sound/Pause, Bubble-Sound, ITM-Sound/Flash in eigenen Hook extrahiert (~100 Zeilen). Verwaltet `showItmFlash` State intern. Returns `{ showItmFlash, reset }`.
- **Big Blind Ante (BBA)**: Neuer `AnteMode`-Typ (`'standard' | 'bigBlindAnte'`) in TournamentConfig. BBA-Modus setzt Ante = Big Blind (WSOP/EPT-Standard). Segmentierter Toggle im Setup (Standard / Big Blind Ante), nur sichtbar wenn Ante aktiviert. TimerDisplay zeigt „BBA" statt „Ante". Backward-kompatibles Parsing in `parseConfigObject`.
- **App.tsx Reduktion**: Von ~1500 auf ~1284 Zeilen durch Hook-Extraktion.
- **2 neue Dateien**: `src/hooks/useVoiceAnnouncements.ts`, `src/hooks/useGameEvents.ts`
- **6 neue Translation-Keys** (3 DE + 3 EN): `app.anteStandard`, `app.anteBBA`, `timer.bba`
- **4 neue Tests**: BBA computeDefaultAnte, Standard mode, applyDefaultAntes BBA, importConfigJSON backward compat — **218 Tests gesamt**

### v2.6.0 — Turnier-Historie, Spieler-Statistiken & Export

- **Turnier-Historie**: Ergebnisse werden automatisch nach Turnierende in localStorage gespeichert (max 50 Einträge). Neue `TournamentHistory.tsx` Modal-Komponente mit aufklappbaren Turniereinträgen (Datum, Name, Sieger, Spielerzahl, Prizepool), vollständiger Standings-Tabelle, Einzel-/Gesamt-Löschfunktion.
- **Spieler-Statistiken**: Tab „Spielerstatistik" im Historie-Modal aggregiert alle Ergebnisse nach normalisiertem Spielernamen — zeigt Turniere, Siege, Cashes, Auszahlung, Einsatz, Bilanz, Ø Platz, Knockouts. Sortiert nach Netto-Bilanz.
- **Text-Export (WhatsApp)**: „Text kopieren" Button in TournamentFinished + TournamentHistory — WhatsApp-freundliches Format mit Emoji-Platzierungen (🏆🥈🥉), Prizepool, Spielerzahl.
- **CSV-Export**: „CSV herunterladen" Button — vollständige Turnierdaten als CSV (Place, Name, Payout, Rebuys, AddOn, Knockouts, NetBalance).
- **Neue Interfaces**: `PlayerResult`, `TournamentResult`, `PlayerStat` in types.ts
- **Neue Funktionen**: `buildTournamentResult`, `saveTournamentResult`, `loadTournamentHistory`, `deleteTournamentResult`, `clearTournamentHistory`, `formatResultAsText`, `formatResultAsCSV`, `computePlayerStats` in logic.ts
- **Neue Datei**: `src/components/TournamentHistory.tsx`
- **50 neue Translation-Keys** (27 DE + 27 EN): `history.*`, `app.history`, `finished.copyText/textCopied/downloadCSV/exportOptions`
- **11 neue Tests**: buildTournamentResult (2), Persistence CRUD (4), formatResultAsText, formatResultAsCSV, computePlayerStats (3) — 214 Tests gesamt

### v2.5.0 — TV-Display-Modus

- **TV/Projector Display**: Neuer dedizierter Vollbild-Anzeigemodus (`DisplayMode.tsx`) optimiert für Projektoren und Fernseher. Dunkler Hintergrund, sehr großer Timer (bis 12rem), keine sensiblen Daten (kein Prizepool, keine Standings, keine Controls).
- **Drei rotierende Screens**: Timer-Hauptanzeige (Blinds + Countdown + Fortschrittsbalken + Bubble/Last-Hand-Banner), Blindstruktur-Tabelle (14 sichtbare Levels, aktuelles Level hervorgehoben, vergangene durchgestrichen), Chip-Werte (Grid mit Farben, Werten und nächstem Color-Up).
- **Auto-Rotation**: Automatischer Screen-Wechsel alle 15 Sekunden. Manuelle Navigation per Pfeiltasten (←/→). Screen-Indikator-Punkte in der Top-Bar.
- **Keyboard-Shortcut**: `T` zum Ein-/Ausschalten des TV-Modus. `Escape` zum Beenden.
- **Header-Button**: 📺-Button im Header während des Spielmodus (nicht bei Turnierende).
- **Lazy-loaded**: ~8,5 KB separater Chunk, nur bei Bedarf geladen.
- **11 neue Translation-Keys** pro Sprache: `display.exit`, `display.playersRemaining`, `display.nextLevel`, `display.blind`, `display.ante`, `display.break`, `display.activate`, `display.schedule`, `display.chips`, `display.rotationHint`, `display.navigate`
- **Neue Datei**: `src/components/DisplayMode.tsx` (~320 Zeilen)
- **App.tsx**: `displayMode` State, `KeyT` Shortcut, 📺 Header-Button, DisplayMode-Overlay-Rendering

### v2.4.0 — Quick Wins: Uhrzeit, Letzte Hand, Dealer-Rotation, ErrorBoundary

- **Uhrzeit im Spielmodus**: Echtzeit-Uhr im Game-Mode-Header, aktualisiert alle 30 Sekunden. Zeigt lokale Uhrzeit im `font-mono tabular-nums` Format.
- **„Letzte Hand"-Banner + Ansage**: Toggle-Button in Controls (amber-Styling) + Tastenkürzel `L`. Zeigt amber Banner über `BubbleIndicator`, Voice-Ansage via `announceLastHand()` (unterscheidet „vor Pause" / „Ende des Levels"). Auto-Reset bei Level-Wechsel.
- **Dealer Auto-Rotation**: Neuer `advanceDealer()` in `logic.ts` — überspringt eliminierte Spieler mit Wrap-Around. „Dealer weiter"-Button im PlayerPanel-Header neben Spieleranzahl.
- **React ErrorBoundary**: `ErrorBoundary.tsx` Class Component in `main.tsx` wrapping gesamte App. Fängt Lazy-Load-Fehler und Render-Crashes ab. Hardcoded English Fallback-UI mit Reload-Button.
- **Promise-basierte Sound-Voice-Koordination**: `playVictorySound()`, `playBubbleSound()`, `playInTheMoneySound()` geben jetzt `Promise<void>` zurück. `setTimeout`-Pattern in App.tsx durch `async/await` ersetzt — keine Race Conditions mehr bei langsamer AudioContext-Initialisierung.
- **Neue Datei**: `src/components/ErrorBoundary.tsx`
- **10 neue Translation-Keys**: `controls.lastHand`, `controls.lastHandTooltip`, `game.lastHand`, `game.lastHandHint`, `playerPanel.advanceDealer` (DE + EN)
- **8 neue Tests**: advanceDealer (5), Promise-Sounds (3) — 203 Tests gesamt

### v2.3.0 — ElevenLabs MP3 Voice (Deutsch + Englisch)

- **ElevenLabs MP3 Sprachausgabe**: 450 professionelle MP3-Audiodateien — Deutsch (Stimme: Ava) und Englisch (ElevenLabs Voice Library). Modular aufgebaut: Building-Blocks (`blinds.mp3`, `ante.mp3`, `color-up.mp3`) + einzelne Dateien für Levels, Blind-Paare, Ante-Werte, Countdowns, Pausen (minutengenau 1–30 Min) und 27 feste Ansagen.
- **Dreistufiger Audio-Fallback**: Web Audio API (gapless, mit Trailing-Silence-Trimming) → HTMLAudioElement (sequentiell, maximale Browser-Kompatibilität) → Web Speech API (Browser-Stimme als letzter Ausweg). Behebt stille MP3-Fehler in bestimmten Browsern.
- **Neue Datei**: `src/domain/audioPlayer.ts` — MP3-Playback-Engine mit Web Audio API + HTMLAudioElement-Fallback, dynamischem Sprachpfad (`audio/de/` / `audio/en/`)
- **speech.ts Refactoring**: Unified Queue mit `audio`- und `speech`-Items. Manifest-basierte Dateiprüfung (110 Blind-Paare, 20 Ante-Werte, 25 Levels, 30 Pausen-Dauern). Fehler-Logging im Catch-Handler für Diagnose.
- **Beide Sprachen mit Voice**: Sowohl Deutsch als auch Englisch nutzen ElevenLabs MP3s. Voice standardmäßig aktiviert. Bei deaktivierter Sprachausgabe nur Beep-Sounds.
- **Erweiterte Ansagen**: Turnierstart ("Shuffle up and deal!"), Heads-Up, dynamische Spieleranzahl-Ansagen (4–10 Spieler basierend auf ausgezahlten Plätzen), Letzte Hand / Letzte Hand vor der Pause, Noch 5 Minuten, Pause vorbei, Color-Up nächste Pause, Timer pausiert/fortgesetzt. Voice-Countdown nur in Spiellevels (Beeps in Pausen).
- **Vollständige Blind-Pair-Abdeckung**: Alle 110 Blind-Kombinationen vorhanden — Generator-Blinds für Startstacks 1k–100k (schnell/normal/langsam) plus Standard-Kombinationen aus Poker-Turnierformaten (Home Games, WSOP). Kein Speech-Fallback mehr für übliche Blindstrukturen.
- **Pausenzeiten minutengenau**: Alle Pausenansagen von 1 bis 30 Minuten als eigene MP3-Dateien (vorher nur 5/10/15/20/25/30)
- **PWA-Caching**: `.mp3` zu Workbox `globPatterns` hinzugefügt — Audio offline verfügbar
- **Qualitätsverbesserungen**: Race-Condition-Fix in `audioPlayer.ts` (onended bei `source.stop()`), Speech-Fallback für alle Ansagen, HTMLAudioElement überspringt fehlerhafte Dateien statt Abbruch, `victoryVoicePlayedRef` Reset in `switchToSetup`, 20 ungenutzte MP3s entfernt, 4 neue Translation-Keys
- **450 Audio-Dateien** in `public/audio/de/` + `public/audio/en/` (225 pro Sprache, 7 Unterverzeichnisse)
- **3 neue Tests**: audioPlayer Degradation, announceCountdown Return-Value, Dual-Language-Support (203 Tests gesamt)

### v2.2.1 — Dual Deployment (GitHub Pages + Vercel)

- **Vercel-Deployment**: App jetzt auch über Vercel erreichbar (https://7mountainpoker.vercel.app/). Automatisches Deploy bei Push auf `main`.
- **Dynamischer Base-Pfad**: `vite.config.ts` nutzt `VITE_BASE_PATH` Umgebungsvariable (Default: `/`). GitHub Actions setzt `/7MountainPoker/` für GitHub Pages. Keine hardcodierten Pfade mehr in `index.html`.
- **PWA-Pfade dynamisch**: `start_url` und `scope` im PWA-Manifest nutzen dieselbe Base-Variable.

### v2.2.0 — Sprachausgabe-Verfeinerung & VoiceSwitcher

- **VoiceSwitcher im Header**: Neue `VoiceSwitcher.tsx`-Komponente — 2-Segment-Toggle (Noten-Icon / Mikrofon-Icon) zwischen LanguageSwitcher und Mode-Button. Ersetzt Voice-Toggle aus SettingsPanel. Verfügbar in Setup + Spielmodus.
- **Sequentielle Sprachwiedergabe**: Speech-Queue mit `onend`-Verkettung — Ansagen werden nacheinander abgespielt (kein Überlappen). `announceImmediate()` für zeitkritische Countdown-Zahlen (Queue leeren + sofort sprechen).
- **Phonetische Aussprache**: Alle englischen Pokerbegriffe in deutschen Voice-Texten phonetisch angepasst: Bleindz (Blinds), Riebai (Rebuy), Ädd-On (Add-On), Babbl (Bubble), Kaller-App (Color-Up), Inn se Manni (In The Money).
- **Countdown komplett gesprochen**: Voice-Countdown für alle 10 Sekunden (war: nur letzte 5). Timing-Fix: `Math.floor` statt `Math.ceil` — synchron mit Anzeige.
- **Sound-Voice-Koordination**: Sound-Effekte werden vor Sprachansagen abgespielt (delay-basiert, conditional auf `soundEnabled`).
- **Add-On/Rebuy-Timing**: Ansage und Banner vor Pause/nächstem Level. Zentralisierter `lastRebuyLevelIndex`. Add-On-Text: „einmalig verfügbar".

### v2.1.0 — Sprachansagen (Web Speech API)

- **Voice Announcements**: Web Speech API Sprachansagen für Level-Wechsel, Pausen (Start + 30s-Warnung), Bubble, ITM, Eliminierungen, Turniersieger, Add-On, Rebuy-Ende, Color-Up. Verbaler Countdown letzte 5 Sekunden. Offline-fähig, keine Sounddateien.
- **Neue Datei**: `src/domain/speech.ts` — Voice-Engine mit DE/EN-Sprachauswahl, Cancel-before-speak Queue, 11 Convenience-Funktionen
- **Settings**: `voiceEnabled: boolean` in Settings, Toggle „Sprachansagen" im Einstellungspanel
- **13 neue Translation-Keys**: `settings.voice` + 11× `voice.*` (DE + EN)
- **5 neue Tests**: Speech-Modul Degradation + Announcement-Builder (203 Tests gesamt)

### v2.0.1 — Light-Mode-Fixes, Sektionsumbenennung & Clean-View-Button

- **Light-Mode Lesbarkeit**: Alle farbigen UI-Elemente (rot/grün/amber) mit Light-Mode-Basis-Farben + `dark:`-Varianten versehen (14 Dateien)
- **Sektionsumbenennung**: „Turnier-Format" → „Rebuy / Add-On / Bounty" (DE + EN)
- **Clean-View-Button**: In Controls-Komponente integriert, mittig unter Start-Button (über Reset/Restart), prominenter mit Border + Shadow, immer sichtbar
- **Theme ohne Flash**: Inline-Script in `index.html` setzt Dark/Light-Modus vor dem ersten Paint (localStorage oder `prefers-color-scheme`)
- **Theme/Sprache im Spielmodus**: Theme-Switcher und Language-Switcher auch im Spielmodus verfügbar
- **Chips standardmäßig deaktiviert**: `defaultChipConfig()` gibt `enabled: false` zurück; ChipSidebar nur bei aktivierten Chips
- **Color-Up realistischer**: Chips werden erst bei der übernächsten Pause entfernt (nicht bei der ersten möglichen)
- **Add-On-Timing**: Ankündigung erscheint nach Ende der Rebuy-Phase — mit Pause: Banner in Pause + nächstem Level, Timer läuft weiter; ohne Pause: Timer pausiert automatisch für Add-On. `useTimer` akzeptiert optionalen `pauseAtLevelIndex`-Parameter.

### v2.0.0 — Dark/Light Mode, SVG-Chevrons, NumberStepper & Performance

- **Dark/Light Mode**: Vollständiges Theming mit 3-Wege-Toggle (System/Hell/Dunkel). `ThemeProvider` mit System-Preference-Listener, `useTheme()` Hook, `@custom-variant dark` in Tailwind 4, `dark:` Varianten auf allen 24+ Komponenten. PWA `theme-color` dynamisch. CSS Custom Properties für theme-aware Timer-Glow-Animation. Screenshot-Hintergrund passt sich dem Theme an.
- **SVG-Chevrons**: Neue `ChevronIcon`-Komponente ersetzt Unicode-Dreiecke — `w-4 h-4`, `strokeWidth={2.5}`, CSS-Rotation-Animation, `group-hover`-Farbwechsel. Verwendet in CollapsibleSection, CollapsibleSubSection, ChipSidebar, TemplateManager, TournamentFinished.
- **NumberStepper**: Neue Komponente ersetzt native Browser-Spinner — Custom `+`/`-` Buttons mit Long-Press-Support (400ms Delay, 100ms Repeat), optionale `snap`-Funktion, konfigurierbares min/max/step. Verwendet in App.tsx, PlayerManager, ConfigEditor, RebuyEditor, AddOnEditor, BountyEditor, PayoutEditor, ChipEditor.
- **Performance**: Game-Mode-Komponenten (10 Stück) per `React.lazy()` + `Suspense` lazy-loaded. `html-to-image` dynamisch importiert. Haupt-Bundle von 341KB auf 302KB reduziert + ~30KB Game-Chunks.
- **Neue Dateien**: `ChevronIcon.tsx`, `NumberStepper.tsx`, `ThemeSwitcher.tsx`, `src/theme/` (ThemeContext, useTheme, themeContextValue, index)
- **3 neue Translation-Keys**: `theme.system`, `theme.light`, `theme.dark` (DE + EN)

### v1.9.1 — Scrub-Slider Redesign & Add-On-Ankündigung

- **Custom Scrub-Slider**: Nativen Range-Input durch `ScrubSlider`-Komponente ersetzt — identisches Aussehen wie Fortschrittsbalken (Gradient, Glow, Thumb). Pointer Events für Touch + Mouse. Break-Levels in amber.
- **Add-On-Ankündigung**: Prominenter amber Banner in Hauptanzeige (wie Bubble/ITM) wenn Rebuy-Phase endet. `BubbleIndicator` erweitert um `addOnWindowOpen`-Props, Fragment-Return für gleichzeitige Banner.
- **Neue Animation**: `animate-addon-pulse` (amber box-shadow pulse) in `index.css`
- **2 neue Translation-Keys**: `addOn.announcement`, `addOn.announcementDetail` (DE + EN)
- **Range-Slider CSS entfernt**: Globale `input[type="range"]`-Regeln gelöscht (nicht mehr benötigt)

### v1.9.0 — Design Polish: Konsistenz & Verfeinerung

- **Abrundungs-Hierarchie**: Container `rounded-2xl` → Cards `rounded-xl` → Buttons `rounded-lg` → Badges `rounded-md`/`rounded-full` durchgehend vereinheitlicht (10 Komponenten, ~25 Fixes)
- **Border-Standardisierung**: `border-gray-700/40` (Standard), `border-gray-600/50` (Hover), `border-gray-700/30` (Sidebar). Amber-Borders auf `/40` normalisiert (12+ Dateien)
- **Sekundäre Buttons**: Reset/Restart mit `shadow-md` und `active:scale-[0.97]`
- **Range-Slider**: Custom CSS — Emerald-Gradient-Track, Gradient-Thumb mit Glow (webkit + moz)
- **Sidebar-Trennung**: `bg-gray-900/40` Hintergrund, `border-gray-700/30`, Toggle-Buttons vergrößert (`w-7 h-20`)
- **Focus-States**: `ring-1 ring-emerald-500/20` → `ring-2 ring-emerald-500/25` auf allen Inputs (9 Komponenten)
- **Tabellen-Rows**: Hover-States und `border-b` auf Standings, Bounty-Tabelle, Level-Editor; 1. Platz mit amber Border-Left
- **Spieler-Rows**: Hover-Border, Dealer-Badge-Glow, Rebuy-Badge, eliminierte Spieler `opacity-40`
- **Body-Gradient**: Verstärkt + zweiter Gradient bottom-right
- **Checkpoint-Banner**: `border-2`, `shadow-lg`, `animate-fade-in`, Gradient-Restore-Button, Ghost-Dismiss
- **Card-Hover**: CollapsibleSection/SubSection Header mit Hover-Shadows
- **Confirm-Dialog**: Button-Hierarchie verfeinert — Cancel subtiler, Confirm mit Red-Shadow und Scale
- **22 Dateien geändert**: Rein visuelle/CSS-Änderungen, keine Logik, keine neuen Dateien/Dependencies

### v1.8.0 — Premium UI: Glassmorphism, Animationen & taktiles Design

- **Glassmorphic Cards**: `CollapsibleSection` und `CollapsibleSubSection` mit `backdrop-blur-sm`, weichen Schatten und halbtransparenten Backgrounds; Content mit `animate-fade-in`
- **Timer-Glow**: Signatur-Effekt — pulsierender `text-shadow` auf laufendem Timer, Gradient-Fortschrittsbalken mit Glow-Shadow, `animate-countdown-pulse` für Countdown
- **Taktile Buttons**: Gradient-Buttons mit `active:scale-[0.97]`, Shadows und weicheren Borders durchgehend
- **8 Custom Animationen**: `fade-in`, `timer-glow`, `countdown-pulse`, `bubble-pulse`, `itm-flash`, `scale-in`, `slide-in-left`, `slide-in-right` als `@keyframes` + `@utility` in `index.css`
- **Modal-Polish**: `backdrop-blur-sm`, `animate-scale-in`, `shadow-2xl`, `rounded-2xl` auf Confirm-Dialog und TemplateManager
- **Bubble/ITM**: Custom Pulse-Animationen statt `animate-pulse`
- **Globales Input-Pattern**: `bg-gray-800/80`, `border-gray-700/60`, Focus-Ring, `rounded-lg`, Transition auf allen Inputs (10 Komponenten)
- **Settings-Polish**: Checkbox-Gradient, Keycap-Look auf Tastenkürzel-Anzeige
- **Header & Body**: `backdrop-blur-sm` Header, Body-Gradient (`radial-gradient` emerald), Gradient-Buttons
- **23 Dateien geändert**: Rein visuelle/CSS-Änderungen, keine Logik, keine neuen Dateien, keine neuen Translation-Keys

### v1.5.0 — Usability & Progressive Disclosure

- **Collapsible Setup-Sektionen**: Neue `CollapsibleSection`-Karten-Komponente — Setup-Bereiche sind in Karten mit klickbarem Header und Chevron-Indikator gewrappt. Essentielle Sektionen (Spieler, Buy-In, Blindstruktur) standardmäßig offen, optionale (Chip-Werte, Auszahlung, Turnier-Format) eingeklappt mit Summary-Text
- **Turnier-Format-Gruppierung**: Rebuy, Add-On und Bounty in einer gemeinsamen „Turnier-Format"-Karte zusammengefasst (logische Gruppierung verwandter Optionen)
- **Summary-Badges**: Eingeklappte Sektionen zeigen kompakte Zusammenfassung (z.B. „5 Chips, Color-Up aktiv", „3 Plätze, % Prozent", „Rebuy, Bounty: 5 €")
- **Clean View auf Mobile**: Clean-View-Toggle in der mobilen Button-Leiste im Spielmodus hinzugefügt (neben Spieler/Sidebar)

### v1.7.0 — Setup UX: Blindstruktur ausklappbar + Cleanup

- **Blindstruktur ausklappbar**: Level-Tabelle (ConfigEditor) in `CollapsibleSubSection` gewrappt, standardmäßig eingeklappt mit Summary „12 Levels, 3 Pausen, Ø 15 Min"
- **BlindGenerator vereinheitlicht**: Eigener Toggle durch `CollapsibleSubSection` ersetzt — konsistente Chevrons und Styling
- **Turnier-Name + Buy-In zusammengeführt**: Neue „Turnier-Grundlagen"-Karte spart eine Sektion
- **Summary-Badges auch bei offenen Sektionen**: Dezenter Subtitle unter dem Titel zeigt Key-Info
- **Spieler-Summary**: „6 Spieler"-Badge auf Spieler-Sektion
- **Sticky Start-Button auf Mobile**: Button bleibt am unteren Bildschirmrand sichtbar
- **Neue Komponente**: `CollapsibleSubSection.tsx` — leichteres Collapsible für Verschachtelung in Karten
- **3 neue Tests**: `computeBlindStructureSummary` (187 Tests gesamt)

### v1.6.0 — Bug-Fixes, Accessibility & Turnier-Checkpoint

- **useTimer-Fix**: Render-Phase-State-Mutation durch `useRef` + `useEffect` ersetzt
- **Tastenkürzel-Fix**: Dokumentation korrigiert (P → V für „Vorheriges Level")
- **Accessibility**: ARIA-Labels auf Timer, Controls, Bubble/ITM, Collapsible-Sections; `role="dialog"` + `aria-modal` + Auto-Focus + Escape-to-Close auf Modals (TemplateManager, Confirm-Dialog)
- **Turnier-Checkpoint**: Automatisches Speichern des Spielstands bei jeder Aktion im Spielmodus; bei App-Neustart Wiederherstellungs-Banner im Setup mit „Turnier fortsetzen" / „Verwerfen"; Timer wird immer pausiert wiederhergestellt
- **8 neue Translation-Keys**: `checkpoint.*` (DE + EN)

### v1.4.0 — Vorlagen, Clean View & Stabilität

- **Einheitlicher Vorlagen-Dialog**: Ein Button „Vorlagen" im Setup vereint alles — Browser-Vorlagen speichern/laden/löschen, als JSON-Datei exportieren/importieren (File System Access API mit nativem Dateidialog, Download-Fallback für Safari/Firefox), und aufklappbare JSON-Import/Export-Sektion für Power-User. Separates Import/Export-Modal entfernt.
- **Safari-Hinweis**: Automatischer Tipp wenn der Browser keine native Ordnerauswahl beim Speichern unterstützt (Safari → Einstellungen → Download-Ort auf „Nachfragen")
- **Editierbarer Color-Up Plan**: Color-Up Zeitpunkte manuell anpassen oder automatisch generieren (Chip Race)
- **Clean View**: Umschalter im Spielmodus blendet Stats, Sidebars und sekundäre Buttons aus — nur Timer, Blinds und Bubble bleiben (Tastenkürzel: F)
- **Auto-Start bei Levelwechsel**: Timer startet automatisch bei Weiter/Zurück
- **Timer-Zuverlässigkeit**: Fix für sporadisches Nicht-Starten bei Levelwechsel (eager interval restart)
- **iPad-Kompatibilität**: Build-Target auf Safari 14 / ES2020 angepasst, Lade-Fallback in index.html
- **Wake Lock**: Bildschirm bleibt während laufendem Timer an (Wake Lock API), wird bei Tab-Wechsel automatisch neu angefordert
- **Sound-Fix für Safari**: Gemeinsamer AudioContext aus User-Geste initialisiert, Custom Checkboxen (grün/grau) statt native accent-color
- **Text & i18n**: „Nächstes: Pause" (Grammatik-Fix), Color-Up Banner mit „(Chip Race)", lokalisierte Pause-Labels, aktualisierte Beschreibungen, unbenutzte Translation-Keys entfernt
- **7 neue Tests**: exportTemplateToJSON, parseTemplateFile Round-Trip und Fehlerbehandlung (184 Tests gesamt)
- **Cross-Device-Kompatibilität**: Safe Area Insets (viewport-fit=cover, env() Padding), 100dvh statt 100vh, größere Touch-Targets (Checkboxen, Rebuy-Buttons), inputmode="numeric" auf allen Zahleneingaben, Fullscreen API mit webkit-Prefix und try-catch, Clipboard API abgesichert, localStorage try-catch für Private Browsing, Tablet-Breakpoint (md: ab 768px)

### v1.3.0

- **Turnier-Statistiken**: Live-Anzeige im Spielmodus — Spieleranzahl, Preisgeld, Ø Stack in BB, Spielzeit, geschätzte Restzeit
- **Bubble-Anzeige**: Rot pulsierender "BUBBLE!"-Banner wenn activePlayers === paidPlaces + 1, grüner "In The Money!"-Flash beim Bubble-Burst (5 Sek)
- **Bubble/ITM Sounds**: Spannungs-Sound (Sawtooth) bei Bubble, Fanfare (Triangle) bei In The Money
- **Screenshot/Teilen**: Turnier-Ergebnisse als PNG capturen — Web Share API auf Mobile, Download-Fallback auf Desktop (html-to-image)
- **PWA**: Progressive Web App mit Manifest, Service Worker, installierbar auf Mobile/Desktop (vite-plugin-pwa)
- **Turnier-Templates**: Benannte Turnierkonfs speichern/laden/löschen via localStorage
- **23 neue Tests**: formatElapsedTime, computeEstimatedRemainingSeconds, computeAverageStackInBB, isBubble, isInTheMoney, Template-CRUD (177 Tests gesamt)

### v1.2.0

- **Blindstruktur-Generator**: 3 Geschwindigkeiten (schnell/normal/langsam) mit eigener BB-Progression, chip-aware Rundung, geschätzte Turnierdauer basierend auf Spieleranzahl
- **Chip-Blind-Kompatibilitätsprüfung**: Warnung wenn Chip-Werte geändert werden und die Blindstruktur nicht mehr darstellbar ist
- **PresetPicker entfernt**: Blindstrukturen werden jetzt komplett über den Generator erstellt
- **Add-On automatisch deaktiviert**: Wird Rebuy ausgeschaltet, wird Add-On automatisch zurückgesetzt
- **Rebuy-Anzeige**: Nur während aktiver Rebuy-Phase sichtbar
- **Chip-Duplikat-Warnung**: Warnung bei doppelten Chip-Farben
- **Chip-Auto-Sort**: Automatische Sortierung nach Wertigkeit
- **Color-Up gekoppelt mit Pause**: Chip-Race-Empfehlungen an nächste Pause gekoppelt

### v1.1.0

- Chip-Farben / Denomination-Management mit Color-Up Erinnerung
- Sitzplatz-Zuordnung mit Drag & Drop, Shuffle und Dealer-Button
- Add-On nur in Rebuy-Turnieren verfügbar
- Shuffle-Bestätigung
