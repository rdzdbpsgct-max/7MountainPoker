# 7MPX — 7Mountain Poker Interchange Format, v1

Ein versioniertes JSON-Format, mit dem die Web-App Turnier-Vorlagen,
-Ergebnisse und Liga-Stände zwischen Geräten teilt — per Link (`#7mpx=`),
Datei oder Clipboard.

> Breaking Changes am Schema heben die Versionsnummer (`v`) an (siehe §7).

---

## 1. Designziele

1. **Verlustarm, nicht verlustfrei.** Ein Payload transportiert die fachlich
   relevanten Felder, nicht den internen App-Zustand. Empfänger füllen fehlende
   Felder mit ihren Defaults.
2. **Vorwärts-tolerant.** Unbekannte Felder werden ignoriert, nie als Fehler
   behandelt. Neue optionale Felder erhöhen `v` **nicht**; nur
   breaking changes (umbenannte/entfernte Pflichtfelder) tun das.
3. **QR-tauglich.** Kompakte Repräsentation, optional Base64URL-kodiert für
   `#7mpx=`-Hash-URLs.
4. **Mensch-lesbar.** Reines JSON, keine Binär-Container.

---

## 2. Envelope

Jeder 7MPX-Payload ist ein JSON-Objekt mit einheitlichem Umschlag:

```jsonc
{
  "fmt": "7mpx",          // konstant — Format-Marker
  "v": 1,                 // Schema-Version (Integer)
  "kind": "template",     // "template" | "result" | "league"
  "app": {                // Herkunft (rein informativ, optional)
    "src": "web",         // erzeugende App
    "ver": "7.9.0"        // App-Versionsstring
  },
  "createdAt": "2026-06-13T18:30:00Z", // ISO-8601, optional
  "payload": { /* kind-spezifisch, siehe §4 */ }
}
```

**Pflichtfelder:** `fmt`, `v`, `kind`, `payload`.
Ein Parser MUSS ablehnen, wenn `fmt !== "7mpx"`, `kind` unbekannt ist, oder
`v` von der unterstützten Version 1 abweicht (mit klarer Nutzer-Meldung
„Format zu neu, bitte App aktualisieren").

---

## 3. Transport-Kodierung

| Kanal | Kodierung |
|---|---|
| Datei (`.7mpx.json`) | UTF-8 JSON, optional pretty-printed |
| Clipboard | UTF-8 JSON, kompakt (keine Whitespaces) |
| Link / QR | `#7mpx=<[z.]base64url(payload)>` an die App-URL |

### Kompression (für QR-taugliche Linklänge)

Der base64url-kodierte Payload **darf raw-DEFLATE-komprimiert** sein (RFC 1951,
ohne zlib/gzip-Header). Komprimierte Payloads werden mit dem Präfix **`z.`**
direkt nach `7mpx=` markiert; unkomprimierte Payloads haben kein Präfix und
bleiben **rückwärtskompatibel** (ältere Links dekodieren unverändert).

Decoder-Regel: Beginnt der Teil nach `7mpx=` mit `z.`, dann base64url-dekodieren
→ raw-inflate → UTF-8-JSON; sonst base64url-dekodieren → UTF-8-JSON.

Codec: `fflate` `deflateSync`/`inflateSync` (raw DEFLATE). Ein volles
25-Level-Template schrumpft so von ~3,6 kB auf ~0,5 kB Link und passt damit in
einen QR-Code.

QR-Limit beachten: Ein `result`-Payload mit vollem Event-Log kann auch
komprimiert groß werden. Für QR gilt zusätzlich: **Event-Log (`events`)
weglassen**, wenn die kodierte Länge
> 2 KB überschreitet. Der Envelope SOLL dann `payload.truncated: true` setzen.

---

## 4. Payloads pro `kind`

Feldnamen folgen der Web-Domäne (`src/domain/types.ts`) als kanonische Referenz.
Geldbeträge sind Zahlen in der jeweiligen Währung (kein Cent-Integer).
`currency` ist ein ISO-4217-Code (`"EUR"`, `"USD"`, `"CHF"`, …), Default `"EUR"`.

### 4.1 `kind: "template"` — Turnier-Vorlage

Entspricht der `TournamentConfig`.

```jsonc
{
  "name": "Standard Home Game",
  "currency": "EUR",
  "buyIn": 20,
  "startingChips": 10000,
  "anteMode": "standard",            // "standard" | "bigBlindAnte"
  "levels": [
    { "type": "level", "smallBlind": 25,  "bigBlind": 50,  "ante": 0, "durationSeconds": 1200 },
    { "type": "level", "smallBlind": 50,  "bigBlind": 100, "ante": 0, "durationSeconds": 1200 },
    { "type": "break", "durationSeconds": 600, "label": "Pause" }
  ],
  "payout":  { "mode": "percent", "entries": [ { "place": 1, "value": 50 }, { "place": 2, "value": 30 }, { "place": 3, "value": 20 } ] },
  "rebuy":   { "enabled": true, "rebuyCost": 20, "limitType": "levels", "limitValue": 6 },
  "addOn":   { "enabled": false },
  "bounty":  { "enabled": false, "type": "fixed", "amount": 0 },
  "chips":   { "enabled": false, "denominations": [] },
  "players": [ { "name": "Spieler 1" }, { "name": "Spieler 2" } ]   // optional, nur Namen
}
```

- `levels[*].type`: `"level"` oder `"break"`. Bei `break` sind `smallBlind`/
  `bigBlind`/`ante` bedeutungslos und dürfen fehlen.
- `payout.mode`: `"percent"` (Werte summieren zu 100) oder `"euro"`
  (absolute Beträge).
- `payout` darf seit v7.6.0 zusätzlich die optionalen Felder `rakePercent`
  (Hausgebühr in % vom Pool, 0–50), `rakePerEntry` (Hausgebühr pro Einstieg),
  `addedMoney` (Zuschuss) und `guarantee` (garantierter Preispool) enthalten.
  Fehlen sie, gilt der klassische Preispool. `v` bleibt 1.
- Seit 7.24 ist `bounty.type` auch `progressive`. Der Betrag je Einstieg ist positiv und centgenau. Ergebnisse können das optionale Feld `bountyType` mit `fixed`, `mystery` oder `progressive` enthalten. Bei Progressive KO muss die Summe aller `bountyEarned` der Zahl der Einstiege (`playerCount`) mal `bountyAmount` entsprechen. Für diese Vorlagen benötigen beide Geräte mindestens 7.24. Ältere Versionen können die Variante ablehnen oder als festes Kopfgeld lesen. Bisherige Vorlagen und Ergebnisse ohne das neue Feld bleiben lesbar.
- Profilzuordnungen bleiben lokal in der Spielerdatenbank und in privaten Sicherungen. Der gesonderte Zuschauerlink `#watch=` ist keine 7MPX-Datei.
- Seit 7.10 kann `payout.manualSplit` die individuelle Auswahl festhalten. Bei `true` bleibt sie auch dann erhalten, wenn sie bei der aktuellen Personenzahl dem Standard entspricht. Ohne Kennzeichen wird nur der exakte Standard beim Ändern der Anzahl angepasst. Die Ergänzung ist optional, `v` bleibt 1.
- `players` ist **optional** — eine Vorlage kann ohne konkrete Namen geteilt
  werden. Empfänger erzeugt sonst Default-Namen in seiner UI-Sprache.
- Seit 7.12 kann eine Vorlage mit `fieldLimit` die Startgrenze 20, 48 oder 96 festlegen. Ohne Angabe gilt für die normale Einrichtung 48. Bereits größere Listen bis 96 werden erhalten. Ungültige Grenzwerte und mehr als 96 gleichzeitig aktive Personen werden abgewiesen. Das optionale Feld ist mit Version 1 kompatibel.
- Beim Import können IDs der Level und Personen vorhanden sein. Fehlende IDs ergänzt die App. Zahlungsfelder `paidAmount` und `entryPayments` werden beim Teilen und Einlesen von Vorlagen entfernt.

### 4.2 `kind: "result"` — Turnier-Ergebnis

Entspricht dem `TournamentResult`.

```jsonc
{
  "id": "tr_1718305800_a1b2",
  "name": "Freitagsrunde",
  "date": "2026-06-13T20:00:00Z",
  "currency": "EUR",
  "buyIn": 20,
  "prizePool": 240,
  "playerCount": 12,
  "bountyEnabled": false,
  "bountyAmount": 0,
  "rebuyEnabled": true,
  "totalRebuys": 5,
  "addOnEnabled": false,
  "totalAddOns": 0,
  "elapsedSeconds": 9300,
  "levelsPlayed": 14,
  "dealApplied": false,
  "leagueId": null,
  "players": [
    { "name": "Anna",  "place": 1, "payout": 120, "rebuys": 1, "addOn": false, "knockouts": 3, "bountyEarned": 0, "netBalance": 80 },
    { "name": "Ben",   "place": 2, "payout": 72,  "rebuys": 0, "addOn": false, "knockouts": 1, "bountyEarned": 0, "netBalance": 52 }
  ],
  "events": [ /* optional, TournamentEvent[]; bei QR weglassen */ ],
  "truncated": false
}
```

- Optional seit v7.6.0: `rake` (Hausgebühr an die Kasse), `addedMoney` und
  `guaranteeTopUp` (vom Gastgeber zugeschossen). Sie werden für die Abrechnung
  „Wer zahlt wem“ genutzt; fehlen sie, ist die Kasse ausgeglichen.
- Seit v7.6.0 enthält `netBalance` bei Bounty-Turnieren auch den Bounty-Einsatz
  pro Einstieg (vorher zu hoch ausgewiesen).
- Optional seit v7.7.0: `players[*].eliminatedBy` – Name der Person, die diesen
  Spieler rausgeworfen hat (für die Liga-Statistik „Angstgegner“).

`netBalance` ist abgeleitet (Auszahlung − Einsätze) und wird mitgeführt, damit
Empfänger ohne Neuberechnung anzeigen können; sie DÜRFEN es aber neu berechnen.

### 4.3 `kind: "league"` — Liga-Stand (read-only Snapshot)

Entspricht der `encodeLeagueStandingsForQR`-Nutzlast.

```jsonc
{
  "name": "Mittwochsliga 2026",
  "pointSystem": { "entries": [ { "place": 1, "points": 10 }, { "place": 2, "points": 7 }, { "place": 3, "points": 5 } ] },
  "standings": [
    { "rank": 1, "name": "Anna", "points": 48, "tournaments": 6, "wins": 2, "cashes": 4, "avgPlace": 2.3, "netBalance": 140 },
    { "rank": 2, "name": "Ben",  "points": 41, "tournaments": 6, "wins": 1, "cashes": 3, "avgPlace": 3.1, "netBalance": -20 }
  ]
}
```

Dieser Payload ist ein **Anzeige-Snapshot**, kein vollständiger Liga-Export
(keine GameDays, keine Korrekturen). Für eine vollständige Liga-Migration
zwischen Geräten ist der JSON-Export (LeagueExport v2) gedacht; 7MPX deckt das
Teilen der *Tabelle* ab.

---

## 5. Validierungsregeln (beim Import)

Ein Empfänger MUSS prüfen und bei Verletzung mit klarer Meldung ablehnen:

1. `fmt === "7mpx"` und `v === 1`.
2. `kind ∈ { template, result, league }`.
3. `template`: ≥ 1 `level`-Eintrag, `payout.entries` lückenlos ab Platz 1,
   `buyIn ≥ 0`. Ab 7.23 prüft `configValidation.ts` vor der Vorschau höchstens 200 Abschnitte mit positiver ganzzahliger Sekundenzahl, numerische Blinds mit 0 < SB < BB, nicht negatives Ante und optionale Texte. Chipwerte müssen positiv sein. Auszahlungsart, Rebuy-, Add-on- und Tischdaten werden typgeprüft. Fehlende optionale Gruppen erhalten ihre bisherigen Vorgaben. Die Startprüfung verhindert fallende Big Blinds. Das Austauschformat bleibt bei `v: 1`.
4. `result`: `players.length === playerCount` (Warnung bei Abweichung),
   `place`-Werte eindeutig oder bei Deal geteilt.
5. Prototype-Pollution-Schutz: `__proto__`/`constructor`/`prototype` als Keys
   ignorieren.

---

## 6. Implementierung

- Modul `src/domain/interchange.ts`: `encodeTemplate7mpx` / `encodeResult7mpx` /
  `encodeLeague7mpx`, `decode7mpx` (Envelope-Validierung), `decodeTemplate7mpx` /
  `decodeResult7mpx` / `decodeLeague7mpx`, Hash-Helfer `to7mpxHash` /
  `json7mpxFromHash` / `parse7mpxHash`. Der Template-Import erzeugt frische IDs.
- Empfang: `src/hooks/useSharedPayloads.ts` erkennt `#7mpx=` beim Start
  (template → Setup, result → `SharedResultView`, league → `SharedLeagueView`),
  zusätzlich zu den älteren `#r=`/`#ls=`-Links.
- Senden: „7MPX-Link“-Buttons in `TemplateManager`, `TournamentFinished` und
  `LeagueStandingsTable`.
- Test-Vektoren: `test-fixtures/7mpx/` (`template.json`, `result.json`,
  `league.json`), Round-Trip-Tests in `tests/interchange.test.ts`.

---

## 7. Versionierung & Changelog

### Web 7.21.0

Der öffentliche JSON-Filter entfernt `notes` auch in verschachtelten Daten. Vollständige lokale Sicherungen bleiben privat und behalten Notizen. Hülle und Version `v: 1` bleiben unverändert.

### Web 7.9.0

- Hülle weiterhin v1. Die Herkunft nennt die gebaute App-Version. Geteilte Resultate können zusätzlich `totalCost`, `entryCount` und `addOnCount` enthalten.
- Seit 7.11 entfernt der öffentliche Export zusätzlich `desk`, `waitingNames` und `ledgerId`. Die private Einstiegs-ID ist Teil von `entryPayments`. Buchungen, Notizen und Warteliste bleiben lokal. Das Austauschformat bleibt bei Version 1.
- `paidAmount` und `entryPayments` bleiben in der lokalen Sicherung. Der 7MPX-Export entfernt sie auch aus Vorlagen und Konfigurationskopien. Fehlende Zahlungen sind unbekannt.
- Höchstens 65.536 Byte unkomprimiertes UTF-8. Die App begrenzt die kodierte Eingabe vor dem Entpacken und den Ausgabepuffer während des Entpackens.
- Eine Vorlage erscheint zuerst als Vorschau. „Als Kopie speichern“ behält den aktuellen Entwurf und schließt die Vorschau erst, wenn die Kopie gespeichert ist. Bei einem Abbruch lässt sich das Speichern wiederholen. „Entwurf ersetzen“ übernimmt die Vorlage.

| v | Datum | Änderung |
|---|---|---|
| 1 | 2026-06-13 | Erstdefinition: Envelope + `template`/`result`/`league` |
| 1 | 2026-12-12 | Spec auf Web-only reduziert (iOS-App eingestellt), Schema unverändert |

Künftige Brüche (z. B. Pflichtfeld-Umbenennung) erhöhen `v` und ergänzen hier
eine Migrations-Notiz. Additive optionale Felder bleiben bei `v: 1`.
