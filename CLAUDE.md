# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

# Projekt: Taskplanner

Gemeinsames Familien-Aufgaben-Board (Offen / In Arbeit / Fertig) mit Zuständigen, Fälligkeiten, Prioritäten und Kommentaren. Die ganze App ist eine Datei, `index.html` (CSS inline, ein IIFE-Skript, kein Framework, kein Build). `supabase/schema.sql` enthält Datenbankschema und Zugriffsregeln. Veröffentlicht über GitHub Pages vom Branch `main` (`https://mguenter1.github.io/Taskplanner/`).

Alle Texte in der Oberfläche, Code-Kommentare und die README sind **deutsch**; neue Texte für Nutzer ebenfalls deutsch.

## Befehle
- App lokal starten: `python3 -m http.server 8000`, dann `http://localhost:8000/` öffnen. Der Supabase-Anmeldelink leitet nur auf Adressen zurück, die im Supabase-Dashboard unter *Authentication → URL Configuration* eingetragen sind; für lokales Anmelden die lokale Adresse dort ergänzen.
- Einrichtung Tests (Node nötig): `npm install && npx playwright install chromium`
- Alle Tests: `npm test` (lokal nur Chromium, in CI Chromium, Firefox, WebKit)
- Einzelner Test: `npx playwright test -g "Kommentar hinzufügen"` oder `npx playwright test e2e/board.spec.ts:20`
- Tests mit Oberfläche: `npm run test:ui`
- CI: `.github/workflows/ci.yml` führt die Playwright-Tests bei jedem Push und Pull Request aus.

Die Playwright-Tests (`e2e/`) blockieren supabase-js vom CDN. Dadurch läuft die App im localStorage-Modus und berührt nie die echte Datenbank. Login, Einladungen und Rollen sind deshalb nicht abgedeckt.

## Architektur

### Drei Speicher hinter einem `store`-Objekt
Beim Start (Ende des Skripts) wählt die App einen Speicher, in dieser Reihenfolge:
1. **Claude-Artifact-Laufzeit**: wenn `window.claude.use("db")` klappt, Collections `tasks`, `comments`, `members` mit `onSnapshot`; `window.claude.use("user")` liefert Identität, Namen (`userApi.profiles`) und Schreibrecht. Die Einladungshinweise zum „Teilen-Menü“ im HTML gehören zu diesem Modus.
2. **Supabase** (`supabaseBoard()`): wenn `SUPABASE_KEY` gesetzt ist und supabase-js geladen wurde. Anmeldung per E-Mail-Link, danach verknüpft `rpc("join_board")` die Einladung mit dem Konto und liefert die Rolle (`owner`/`editor`/`viewer`, oder null = kein Zugriff).
3. **localStorage** (`localStore()`): Rückfall, Schlüssel `aufgaben.v1` / `aufgaben.comments.v1`, mit Warnhinweis, dass nichts geteilt wird.

Die Oberfläche spricht nie direkt mit einem Speicher, sondern ruft `store.add/update/remove/addComment/removeComment/setNick/removeMember` auf (`invite/uninvite` nur bei Supabase). Eine neue Schreiboperation muss in jedem Speicher umgesetzt werden, der sie unterstützt. `sbMode` schaltet Teile der Oberfläche um, die sich je nach Modus unterscheiden.

### Datenmodell
Aufgaben im Speicher des Browsers nutzen camelCase (`due` als `"YYYY-MM-DD"` oder `""`, `doneAt`/`createdAt` als Epoch-ms, `assignee`/`createdBy` als User-ID oder `""`). Supabase-Zeilen nutzen snake_case, Zeitstempel und `null`; `fromTask`/`toTask` in `supabaseBoard()` übersetzen. Ein neues Feld braucht: Spalte im Schema, beide Übersetzer, die Insert-Daten in `store.add` und den Render-Code. `statusOf()` versteht auch das alte `done`-Boolean.

### Rendern und Synchronisation
- `render()` baut Board, Familienleiste und Filter komplett neu auf, mit DOM-APIs (`textContent` statt `innerHTML` für Nutzerdaten).
- Änderungen von außen laufen über `refresh()`, das wartet, solange `busy()` gilt (Titel oder Name wird bearbeitet, Drag läuft, Fokus in Kommentarfeld oder Auswahlliste). Ein neues Eingabefeld, das Live-Updates überstehen soll, muss in den Selektor von `busy()`.
- Schreiben ist optimistisch: `save()` ändert die Aufgabe lokal, rendert, ruft dann den Speicher. Im Supabase-Modus löst jede Schreibaktion und jedes Realtime-Ereignis ein gebündeltes (150 ms) komplettes `load()` aller drei Tabellen aus.
- Drag-and-drop über Pointer-Events am Griff `.grip` (auch Touch); Pfeiltasten am fokussierten Griff ändern den Status.

### Berechtigungen
Die echte Absicherung ist Row Level Security in `schema.sql`: `my_role()` (security definer) steckt in jeder Policy; Leser nur lesen, Bearbeiter und Besitzer schreiben Aufgaben und Kommentare, nur der Besitzer lädt ein oder entfernt und kann keinen zweiten Besitzer anlegen. Der Browser spiegelt das nur: `body.readonly` blendet Bedienelemente per CSS aus.

### Schemaänderungen
`schema.sql` ist ein einmaliges Einrichtungsskript, keine Migration. Änderungen an einer bestehenden Datenbank als eigenes SQL im Supabase-SQL-Editor ausführen und `schema.sql` mitpflegen. Neue Tabellen brauchen RLS, Grants für `authenticated` und, für Live-Updates, einen Eintrag in der Publication `supabase_realtime`.

`SUPABASE_KEY` in `index.html` ist der öffentliche publishable/anon Key und gehört dorthin; niemals einen `service_role`/secret Key in die Seite.

## Arbeitsweise
- Erst Plan, dann Code. Bei Unklarheit fragen statt raten.
- Tests zuerst schreiben, dann implementieren.
- Tests NIE ändern oder löschen, nur damit sie grün werden. Ist ein Test falsch, begründen und nachfragen.
- Kleine Schritte, nach jedem grünen Teilschritt committen.
- Keine neuen npm-Pakete ohne Rückfrage.
- Keine Secrets in Code oder Logs.
