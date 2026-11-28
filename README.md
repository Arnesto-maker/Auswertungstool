# KI Automatisierung: Auswertungstool

Barrierefreie (WCAG 2.1 AA), clientseitige Browser-Web-App im Dark Mode nach **Arnesto Architektur (`arnesto+`)**. Die Analyse uebernimmt ein eingebundenes KI-Modell (Gemini API) – die App zeigt Auswertung, Flussdiagramm und Swimlane an und exportiert sie als PDF.

> **Wichtig:** Ohne eingebundenes KI-Modell (Gemini API-Key in den Settings) ist keine Analyse moeglich.

## Funktionen
- **Frame 0 – Live-Tutorial:** 3-Schritte-Onboarding mit BYOK-Hinweis und Hinweis-Box „Ohne eingebundenes KI-Modell keine Analyse“.
- **Frame 1 – Interview-Upload (`S`, `i1`, `e1`):** Drag & Drop oder Dateiauswahl fuer `.pdf` und `.md` (`> 0 Bytes`, `<= 10 MB`).
- **Frame 2 – Prozess-Stepper (`O1`–`O5`):** 4-stufiger vertikaler Status-Stepper mit blinkendem Aktiv-Punkt, 120s-Timeout (`AbortController`) und Fehlerknoten mit Retry.
- **Frame 3 – Referenz-Eingabe (`O3`):** Upload/Auswahl von `.pdf`/`.md`-Referenzen inklusive `Saved:`-Sidebar mit maximal 3 Slots und `+`-Quellen-Auswahl.
- **Frame 4 – Settings (`BYOK`):** Firebase-Primary `Base URL` (streng HTTPS-validiert), `Cloud API (Gemini)` mit Session-Key (`sessionStorage`), Modellwahl (`gemini-4-hydrogen` / `gemini-3.5-flash-lite`) und `thinkingLevel` (`low` / `medium` / `high`), `Ollama lokal` (in Vorbereitung).
- **Frame 5 – History:** Scrollbare Historie ueber Firebase Primary mit automatischem `localStorage`-Fallback.
- **Frame 6 – Split-Screen & Varianten:** Original-Vorschau links, 3 isolierte A4-Layout-Varianten rechts (`<iframe sandbox="" srcdoc="...">`) mit den von Gemini gelieferten Abschnitten, Flussdiagramm und Swimlane, `Abbrechen`, `Nachjustieren` (`Inhalt` / `Design`) und `Bestaetigen`.
- **Frame 7 – PDF-Export (`O6`, `e7`, `a5`, `a6`, `F`):** Clientseitiger A4-PDF-1.4-Export (Text- plus Vektor-Diagrammseiten) mit 1-Klick-Download sowie isolierter A4-Druckansicht (`css/print-a4.css`).

## Ablauf der KI-Auswertung
1. Gemini erhaelt Ausgangslage und Referenz und liefert ein JSON mit `summary`, `sections`, `flowchart` (Knoten `start` / `process` / `decision` / `end` plus Kanten mit `ja` / `nein`) und `swimlane` (Bahnen, Phasen, Taetigkeiten).
2. Die App bereinigt das JSON, zeichnet Flussdiagramm und Swimlane 1:1 nach (Canvas fuer die Vorschau, Vektorgrafik im PDF) und stellt alle Inhalte als Stichpunkt-Listen dar.

## Sicherheit (BYOK / Oeffentliches GitHub & Schul-Domain)
- Keine API-Keys, keine Firebase-URLs und keine privaten Kursdaten im Repository (`.gitignore` schuetzt `data/private/`, `.env*`, `*.key`).
- **RAM-only BYOK-Schutz (Shared-Domain-sicher):** Der Gemini-API-Key wird **weder** in `localStorage` **noch** in `sessionStorage` oder als HTML-`value`-Attribut abgelegt, sondern liegt ausschliesslich im fluechtigen Arbeitsspeicher des aktuellen Tabs und wird nur ueber den Header `x-goog-api-key` uebertragen.
- **PDF.js & XSS-Schutz:** `isEvalSupported: false` (`CVE-2024-4367`-Haertung), SHA-384-SRI, `escapeHtml()`, `.innerText`, `<iframe sandbox="">` und Content-Security-Policy (`form-action 'self'`, `object-src 'none'`).
- **Apache Security-Header (`.htaccess`):** Setzt `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Permissions-Policy` und `frame-ancestors 'none'` fuer das Hosting auf Schul-Webspace.
- **Datenschutz-Hinweis:** Hochgeladene Texte werden zur Auswertung an die Google Gemini API gesendet; bitte keine personenbezogenen oder vertraulichen Firmendaten hochladen und keine sensiblen Daten in eine unauthentifizierte Firebase-Datenbank schreiben.

## Lokaler Start
Oeffne `index.html` direkt im Browser oder starte einen statischen HTTP-Server im Projekt-Root (z. B. `npx serve .`). Trage anschliessend in den Settings deinen Gemini API-Key ein. Beispiel-Dateien zum Testen liegen in `data/demo/`.
