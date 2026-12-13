# Lernapp MuI mit Maskottchen

Lernapp für Medien und Informatik (7. Klasse). Aktuelles Thema: **Internet, Online-Bewertungen und KI**
(entspricht dem Test «Internet, Bewertungen und KI», 15 Punkte).

## Starten

`index.html` doppelklicken, die App läuft im Browser. Es braucht weder Internet noch Installation.
Zum Verteilen an die Klasse den ganzen Ordner weitergeben oder z. B. über GitHub Pages veröffentlichen.

Funktionen:
- **Theorie lernen**: Lernkarten pro Kapitel, jeweils mit Merksatz. Die App merkt sich, welche Karten gelernt sind.
- **Üben**: Fragen pro Kapitel oder gemischt, mit sofortiger Rückmeldung und Erklärung.
- **Probetest**: wie der echte Test, mit Timer, Selbstbewertung der offenen Fragen und Note nach dem Notenschlüssel.
- **Lernen & Spielen**: Jede richtige Antwort lädt Energie. Ist sie voll (Standard: 3 richtige Antworten), gibt es eine Spielrunde.
  Falsch beantwortete Fragen kommen kurz danach nochmals. Offene Fragen sind ausgeschlossen, weil sie sich selbst bewerten lassen.
  Zu Beginn wählen die Schüler/innen eines von vier Spielen. Bei Flug, Fänger und Viren-Jagd folgt eine Stufe (Leicht, Mittel, Schwer); Rekorde gelten pro Stufe:
  - 🚀 **Globi-Flug** (Geschicklichkeit): gedrückt halten = steigen, Pakete sammeln, Viren ausweichen
  - ⭐ **Bewertungs-Fänger** (Geschicklichkeit): echte Bewertungen (Sterne) fangen, «FAKE» meiden; Maus/Finger oder ← →
  - 🦠 **Viren-Jagd** (Reaktion): Viren auf den Bildschirmen antippen, Datenpakete nicht; drei Stufen (Leicht, Mittel, Schwer mit 16 Bildschirmen), Rekorde pro Stufe; bei Leicht und Mittel auch mit Tasten 1–9
  - 🏰 **Firewall-Verteidigung** (Strategie): Viren-Wellen laufen über eine Datenleitung zu Globis Computer. Jede richtige Antwort bringt 2 Münzen für Abwehrtürme
    (🧱 Firewall, 🔍 Virenscanner, ⚡ Turbo-Filter, 🐕 Bläss bremst Viren); Türme lassen sich zweimal verbessern oder verkaufen. Die Viren werden mit jeder Welle zäher,
    ab Welle 2 kommen Würmer, ab Welle 3 Trojaner, alle 5 Wellen ein Endgegner. Rekord = abgewehrte Wellen pro Stufe.
  - 🗂️ **Sortier-Rennen** (Lernspiel, ohne Fragen dazwischen): Karten mit Begriffen fallen herunter und müssen in die richtige Kiste
    (Tippen oder Tasten 1–4). Bei Fehlern zeigt das Spiel die richtige Kiste, am Ende kommt eine Liste aller Fehler. Die Sortieraufgaben
    stehen im Material unter `sortieren` und werden im Editor im Reiter «Sortieren» erfasst; der KI-Import erstellt passende Aufgaben mit.
  - 🏗️ **Globis Stadt** (ruhig, ohne Zeitdruck): Aufbauspiel mit Rohstoffen. Jede richtige Antwort gibt eine Belohnung je nach Schwere der Frage: leicht 1 Gold, mittel 2 Gold + 1 Grundrohstoff (Holz oder Nahrung), schwer 3 Gold + 1 Grundrohstoff + 1 Edelrohstoff (Stein, ab Stufe Stadt Ziegel). Holzfäller, Felder, Läden u. a. liefern bei jedem Besuch der Stadt Rohstoffe; Häuser bringen Einwohner. Mit 4 Einwohnern kommt Stein dazu (Stufe Dorf), mit 8 Lehm und Ziegel (Stufe Stadt). Der Spielstand bleibt gespeichert

  Im Editor unter «Allgemein» stellst du ein: Antworten pro Runde, Rundendauer und welche Spiele zur Auswahl stehen.

Der Lernfortschritt wird nur im Browser des jeweiligen Geräts gespeichert.

### Aktuell und Repetition

Kapitel sind nach Themen aufgebaut, nicht nach Terminen. Jedes Kapitel gehört zu einem von zwei Bereichen:
- **aktuell** (Standard): Stoff bis zur nächsten Prüfung. Erscheint als Kachel auf der Startseite.
- **repetition**: Stoff früherer Prüfungen. Erscheint im aufklappbaren Bereich «🔁 Repetition». Die Schüler/innen wählen
  pro Kapitel, ob es in «Gemischt üben» und «Lernen & Spielen» mitkommt (Standard: nicht gewählt). Theorie und Üben pro Kapitel gehen immer.

Im Material: `"bereich": "repetition"` beim Kapitel, im Editor unter Theorie → Kapitel → «Bereich».
Sortieraufgaben mit `"kapitel": "<id>"` folgen der Wahl ihres Kapitels, ohne `kapitel` sind sie immer dabei.
Der Fortschritt hängt an Fach und Stufe. Neue Kapitel löschen ihn nicht mehr; ein alter Stand wird beim ersten Öffnen übernommen.

## Material mit KI erstellen

Im Editor (Lehrperson → Editor öffnen) gibt es den Reiter **✨ Aus Material**:

1. Unterrichtsmaterial hochladen oder hineinziehen: PDF, Bilder (z. B. Fotos von Arbeitsblättern), Word (.docx) oder Text. Mehrere Dateien gehen zusammen. Alte Word-Dateien (.doc) bitte zuerst als .docx oder PDF speichern.
2. Wählen: **neues Thema** (ersetzt Theorie, Übungen und Probetest, Maskottchen und Spiele bleiben) oder **neue Kapitel hinzufügen**. Dazu Übungen pro Kapitel, Punkte und Minuten für den Probetest und optional Wünsche an die KI.
3. **Klassencode** eintragen (derselbe wie in der Lernwerkstatt) und «✨ Mit KI erstellen». Das dauert meist 1 bis 3 Minuten.
4. Ergebnis in den Reitern Theorie, Übungen und Probetest durchsehen und anpassen, dann «In App übernehmen» oder «thema.js herunterladen».

Die KI läuft über den Server der Lernwerkstatt (Vercel, Repo Container). Dein Anthropic-Schlüssel bleibt dort, die App kennt ihn nicht. Es gelten Klassencode und Stundenlimit des Servers.
Grenzen: Der Server nimmt pro Anfrage höchstens etwa 4 MB an (Base64-kodiert). Grosse PDFs vorher auf die wichtigen Seiten kürzen. Bilder werden automatisch verkleinert.
Datenschutz: Das Material geht an Anthropic (USA). Keine Namen oder Personendaten von Schülerinnen und Schülern hochladen.
Die KI kann Fehler machen. Vor dem Einsatz alles durchsehen.

## Lehrerbereich mit Passwort

Der Bereich «Lehrperson» (Editor, Material laden, Fortschritt löschen) ist mit einem Passwort geschützt.
Gespeichert wird nur ein Prüfwert (gesalzen, 20 000-mal SHA-256), nicht das Passwort selbst.
Nach dem Entsperren bleibt der Bereich offen, bis der Browser-Tab geschlossen oder «Sperren» geklickt wird.

Passwort ändern: Editor → Allgemein → «Passwort für den Lehrerbereich». Es gilt nach «In App übernehmen» im eigenen Browser,
für alle Geräte erst, wenn die neue `thema.js` hochgeladen ist (siehe unten).

Grenzen: Die App läuft ganz im Browser. Wer sich mit Webentwicklung auskennt, kann einen solchen Schutz umgehen.
Er hält Schülerinnen und Schüler aus dem Lehrerbereich fern, ist aber kein Hochsicherheitsschutz.
Änderungen im Lehrerbereich betreffen ohnehin nur den eigenen Browser, nie die veröffentlichte Version.

## Online-Version und neues Material verteilen

Die veröffentlichte Version wird automatisch aus dem Branch `main` erstellt (Vercel).
Neues Material für alle: im Editor «thema.js herunterladen», dann auf GitHub im Branch `main` im Ordner `inhalt`
über «Add file → Upload files» hochladen und bestätigen. Nach etwa einer Minute ist die Seite aktualisiert,
die Schülerinnen und Schüler laden die Seite neu.

## Material austauschen

Alle Inhalte stehen in **`inhalt/thema.js`**. Die übrigen Dateien bleiben unverändert.

### Mit dem Editor (empfohlen)

In der App auf **Lehrperson → Editor öffnen** klicken. Der Editor hat vier Reiter:

- **Allgemein:** Titel, Fach und Stufe des Themas sowie das Maskottchen (Name, Bild, Sprüche). Ein Bild kannst du direkt auswählen; es wird verkleinert und ins Material eingebettet.
- **Theorie:** Kapitel mit Lernkarten (Titel, Text, Merksatz)
- **Übungen:** Fragen je Kapitel. Bei Auswahlfragen markierst du die richtige Antwort per Klick.
- **Probetest:** Zeit, Fragen mit Punkten und Notenschlüssel (Formel oder eigene Tabelle)

Danach:
- **In App übernehmen:** Der Editor prüft das Material auf Fehler und lädt die App mit dem neuen Material neu. Das gilt nur für diesen Browser.
- **thema.js herunterladen:** Damit ersetzt du `inhalt/thema.js`. So bekommen alle Geräte das neue Material.
- **JSON herunterladen / Datei öffnen:** Material sichern, weitergeben oder später weiterbearbeiten

Der Editor sichert laufend einen Entwurf im Browser. Schliesst du ihn versehentlich, kannst du beim nächsten Öffnen dort weiterfahren.

### Ohne Editor

**Variante A (für alle):** `inhalt/thema.js` durch eine neue Datei mit gleichem Aufbau ersetzen.

**Variante B (nur in diesem Browser):** In der App auf **Lehrperson → Material laden** klicken und eine `.json`- oder `.js`-Datei
wählen. Die App prüft die Datei und zeigt Fehler an.
Mit «Aktuelles Material als Vorlage herunterladen» bekommst du eine JSON-Vorlage zum Bearbeiten.
Mit «Standardmaterial wiederherstellen» wird wieder `inhalt/thema.js` verwendet.

### Aufbau

```
titel, fach, stufe
maskottchen: name, bild, begruessung, lob[], trost[]
begleiter:  name, bild, zeigen          (optional; Hund neben dem Maskottchen, ohne Bild wird ein gezeichneter Hund verwendet)
spiel:      fragenProRunde, sekunden, spiele[]   (optional; Standard 3, 30, alle Spiele)
sortieren[]: { titel, kapitel (optional), kategorien: [{ name, begriffe: [...] }] }   (optional; 2 bis 4 Kisten, mind. 4 Begriffe)
kapitel[]:  id, titel, icon, bereich (aktuell|repetition, optional), karten[]: { titel, text, merksatz }
uebungen[]: { kapitel: <id>, typ, frage, ... , erklaerung }
probetest:  titel, minuten, hinweis, notenschluessel[], fragen[]
```

Fragetypen:

| typ | Felder | Bewertung |
|---|---|---|
| `auswahl` | `optionen[]`, `richtig` (Index, ab 0) | automatisch |
| `mehrfach` | `optionen[]`, `richtig[]` (Liste von Indizes) | automatisch, alle richtig nötig |
| `zuordnen` | `paare[]: { links, rechts }` | automatisch, Teilpunkte |
| `offen` | `musterloesung`, `punkte` | Selbstbewertung nach Ansicht der Lösung |

Optional bei jeder Frage: `schwierigkeit` (1 bis 3, sonst nach Fragetyp: auswahl 1, zuordnen 2, mehrfach 3), `punkte`, `abschnitt` (Überschrift im Probetest) und `kontext`
(Text oder Tabelle `{ "kopf": [...], "zeilen": [[...], ...] }`).

Fehlt der `notenschluessel`, rechnet die App mit Note = 1 + 5 × Punkte ÷ Maximum, gerundet auf Viertelnoten.

Wichtig: Nach `window.LERNINHALT =` muss gültiges JSON stehen, also doppelte Anführungszeichen und kein Komma nach
dem letzten Eintrag einer Liste.

## Maskottchen-Bild

Lege ein Bild als `bilder/maskottchen.png` ab, idealerweise quadratisch mit transparentem Hintergrund.
Ein anderer Dateiname geht auch, dann `maskottchen.bild` in `inhalt/thema.js` anpassen.
Ohne Bild zeigt die App eine neutrale Platzhalter-Figur.

Hinweis: Globi ist eine urheberrechtlich geschützte Figur. Verwende nur Bilder, für die ihr Nutzungsrechte habt.
