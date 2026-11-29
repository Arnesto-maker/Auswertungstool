# Interview-Protokoll: Nordwind Logistik GmbH (Fiktive Demo)

**Gesprächspartner:** Mara Lindner (Leitung Auftragsabwicklung)
**Datum:** 15.11.2026

## 1. Ausgangslage & Prozessbeschreibung
Jeden Tag treffen rund 120 Lieferavis-Dokumente per E-Mail als PDF im allgemeinen Postfach ein. Drei Mitarbeitende öffnen jede Datei manuell, lesen Auftragsnummer, Lieferdatum und Palettenanzahl ab und tippen die Werte in das ERP-System ein.

## 2. Schmerzpunkte & Engpässe
- Rund 4,5 Stunden täglicher Aufwand für reine Abtipparbeit.
- Bei etwa 6 Prozent der Belege entstehen Zahlendreher, die später Rückfragen im Lager auslösen.
- Wenn eine Fachkraft krank ist, stauen sich die Lieferavise bis zum Nachmittag.

## 3. Automatisierungsziel & KPI
Ziel ist es, mindestens 80 Prozent der Standard-Lieferavise innerhalb von 60 Sekunden automatisch auszulesen und die Fehlerquote unter 1 Prozent zu senken. Das Team soll täglich mindestens 3,5 Stunden einsparen.

## 4. Vorgeschlagene KI-Architektur
Eingehende PDFs werden über einen Parser in strukturierten Text überführt, per LLM in ein festes JSON-Schema extrahiert und vor dem ERP-Import über feste Plausibilitätsregeln geprüft. Unsichere Fälle landen in einer Freigabe-Maske.

## 5. Datenschutz & Sicherheit
Die Lieferavise enthalten Kontaktdaten von Fahrern. Deshalb müssen personenbezogene Felder maskiert werden, API-Keys dürfen nicht im Frontend liegen und für Sonderfälle bleibt ein verbindlicher Human-in-the-Loop-Schritt bestehen.
