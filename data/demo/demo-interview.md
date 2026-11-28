# Interview-Protokoll: Nordwind Logistik GmbH (Fiktive Demo)

**Gespraechspartner:** Mara Lindner (Leitung Auftragsabwicklung)
**Datum:** 15.11.2026

## 1. Ausgangslage & Prozessbeschreibung
Jeden Tag treffen rund 120 Lieferavis-Dokumente per E-Mail als PDF im allgemeinen Postfach ein. Drei Mitarbeitende oeffnen jede Datei manuell, lesen Auftragsnummer, Lieferdatum und Palettenanzahl ab und tippen die Werte in das ERP-System ein.

## 2. Schmerzpunkte & Engpaesse
- Rund 4,5 Stunden taeglicher Aufwand fuer reine Abtipparbeit.
- Bei etwa 6 Prozent der Belege entstehen Zahlendreher, die spaeter Rueckfragen im Lager ausloesen.
- Wenn eine Fachkraft krank ist, stauen sich die Lieferavise bis zum Nachmittag.

## 3. Automatisierungsziel & KPI
Ziel ist es, mindestens 80 Prozent der Standard-Lieferavise innerhalb von 60 Sekunden automatisch auszulesen und die Fehlerquote unter 1 Prozent zu senken. Das Team soll taeglich mindestens 3,5 Stunden einsparen.

## 4. Vorgeschlagene KI-Architektur
Eingehende PDFs werden ueber einen Parser in strukturierten Text ueberfuehrt, per LLM in ein festes JSON-Schema extrahiert und vor dem ERP-Import ueber feste Plausibilitaetsregeln geprueft. Unsichere Faelle landen in einer Freigabe-Maske.

## 5. Datenschutz & Sicherheit
Die Lieferavise enthalten Kontaktdaten von Fahrern. Deshalb muessen personenbezogene Felder maskiert werden, API-Keys duerfen nicht im Frontend liegen und fuer Sonderfaelle bleibt ein verbindlicher Human-in-the-Loop-Schritt bestehen.
