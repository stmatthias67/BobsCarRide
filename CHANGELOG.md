# Änderungen

## 1.3.0

- **Ruhiges Design**: neuer Schalter ganz oben in den Einstellungen, anfangs aus. Er wirkt sofort, auch in der Pause, und beim Ausschalten kommt das bisherige Aussehen unverändert zurück
  - Asphaltgrau mit Signalgelb, eine Schrift, Linien-Symbole statt Emojis, sachliche Texte in allen 8 Sprachen
  - Die Balance-Anzeige ist eine Wasserwaage: Die Luftblase gehört zwischen die beiden Striche
  - Bob steht groß im Startmenü, der Shop zeigt gezeichnete Bilder von Autos und Skins
  - Himmel, Straße und Landschaft in gedämpften Farben. Bob, Autos und Hindernisse bleiben kräftig
- Spielregeln, Level und Spielstand sind in beiden Designs gleich
- „Zurücksetzen“ in den Einstellungen lässt das gewählte Design, wie es ist

## 1.2.0

### Neue Inhalte

- **Level 41–60** in zwei neuen Zonen: Winterstraße (Auto rutscht länger, Schneefall) und Nachtwüste (Windböen drücken Auto und Bob zur Seite, der Sand zeigt die Richtung)
- **Rampen** (ab Level 3) tragen über Hindernisse, **Pfützen** und Glatteis (ab Level 5) nehmen Lenkung, die **Feder** macht Bob 7 Sekunden lang leichter
- **Drei neue Autos** (Eiswagen, Monstertruck, Rakete) und **drei Skins** (Koch, Zauberer, Weihnachten)
- Alle Autos unterscheiden sich jetzt in Tempo, Lenkung, Stabilität und Boost-Dauer. Der Shop zeigt die Werte als Balken

### Neue Spielmodi

- **Tages-Challenge:** jeden Tag eine andere Strecke mit Besonderheit, für alle Autos gleiche Werte. Belohnung einmal am Tag, steigend mit der Serie
- **Zeitfahren:** feste Strecke, Bestzeit je Level und Schwierigkeit, drei Medaillen
- **Überleben:** drei Leben, alle 30 Sekunden eine härtere Etappe mit Bonus

### Erfolge und Einstellungen

- **18 Erfolge** mit Belohnung für den Shop
- Lautstärke für Musik und Effekte getrennt, Vibration an/aus, drei Schriftgrößen
- Lenken durch Neigen, Empfindlichkeit für Lenkung und Balance, freie Tastenbelegung
- Einstellungen sind auch in der Pause erreichbar

### Hinweise

- Spielstände aus 1.1.0 werden übernommen. Wer Level 40 schon geschafft hatte, muss es einmal erneut schaffen, um Level 41 freizuschalten
- Rampen, Schild, Magnet und Feder machen die alten Level im Schnitt etwas leichter
- Auf schmalen Handys wächst die Anzeige während der Fahrt nicht mit der Schriftgröße mit, sonst würde sie aus dem Bild ragen

## 1.1.0

Ausgangspunkt war eine einzelne `index.html` mit 5303 Zeilen.

### Behobene Fehler

| Fehler | Ursache | Lösung |
| --- | --- | --- |
| Ohne Internet komplett unbenutzbar | Tailwind und Schriften kamen vom CDN | Beides liegt lokal, keine externen Anfragen mehr |
| Späte Level praktisch unschaffbar | Kurvendruck wuchs mit Bobs Gewicht schneller als die Balance-Kraft, die grüne Zone sprang schneller, als Bob folgen konnte | Gewichtseinfluss begrenzt, Sprungweite begrenzt, Kurven und Streckenlängen abgeflacht |
| Burger im grünen Bereich, Bob fällt trotzdem | Anzeige hatte eine Mindestbreite, die Berechnung nicht | Anzeige entspricht exakt der Berechnung |
| Rekord ging verloren | Beim Levelabschluss nur in einen alten Schlüssel geschrieben | Wird immer mitgespeichert |
| Free Mode setzte das gewählte Level auf 1 | `currentLevel` wurde überschrieben | Auswahl bleibt erhalten |
| Neue Fahrt begann mit altem Tempo, alter Position und klemmenden Tasten | Zustand wurde nicht zurückgesetzt | Vollständiger Reset, Tasten werden bei Fensterwechsel gelöst |
| Bob wurde nach dem Furz-Boost riesig | Obergrenze fehlte in diesem Zweig | Eine gemeinsame Funktion für die Körpergröße |
| Musik lief im Hintergrund weiter | Keine Pause | Automatische Pause beim Verlassen der App |
| Balance-Übung im Tutorial erledigte sich von selbst | Toleranz größer als der Abstand zur Zone | Echte Übung mit Notausgang nach 15 Sekunden |
| „JETZT AB INS ZIEL!“ nach jedem Tutorial-Schritt | Ein Text für alle Schritte | Eigener Text für Zwischenschritte |
| Titel im Startmenü auf Handys abgeschnitten | Zentrierung bei zu hohem Inhalt | Menü scrollt, Startknopf weiter oben |
| Levelraster wurde nicht als Raster angezeigt, Shop ohne Hintergrund | Fehlende bzw. ungültige CSS-Klassen | Korrigiert |
| Doppelt so viele Partikel auf 120-Hz-Displays | Erzeugung pro Bild | Erzeugung pro Sekunde |
| Deutsche Texte in anderen Sprachen | Fest eingetragene Texte | Übersetzt in alle 8 Sprachen |

### Neu

- **Pause** mit Weiterfahren, Neustart, Menü und Countdown
- **Kombo:** Treffer in Serie geben bis zu x4 Punkte, ein Hindernis beendet die Serie
- **Schutzschild** fängt einen Zusammenstoß ab, **Magnet** zieht 6 Sekunden lang Nützliches an
- Vibration bei Zusammenstoß und Sturz
- Eigene Kulissen je Zone: Kakteen, Vulkane, Straßenlaternen, Sternenhimmel
- Straßenstreifen bewegen sich im selben Tempo wie die Objekte statt zu flackern
- Stummschaltung wird gespeichert, Sprache beim ersten Start automatisch erkannt
- Android-App mit Vollbild, Zurück-Taste und Schutz vor Notch-Überdeckung

### Leistung

- Scharfe Darstellung auf HiDPI-Displays; auf langsamen Geräten sinkt die Auflösung automatisch
- HUD schreibt nur geänderte Werte und bewegt sich per `transform`; kein Weichzeichner mehr über dem Spielfeld
- Farbverläufe werden wiederverwendet, die Straße braucht 5 statt rund 125 Füllvorgänge
- Spielstand wird während der Fahrt gebündelt gespeichert statt bei jeder Münze

Gemessen in Chromium mit 6-fach gedrosselter CPU, Level 5, je 6 Sekunden bei gleicher Auflösung (Millisekunden pro Bild):

| | vorher | nachher |
| --- | --- | --- |
| Hauptthread gesamt | 53,4 | 41,0 |
| Skript | 7,7 | 6,0 |
| Layout | 2,9 | 1,8 |
| Stilberechnung | 3,9 | 0,7 |

Der Vorher-Wert ist ohne den Tailwind-Compiler gemessen, der im Original zusätzlich im Browser lief.

### Schwierigkeit

Erfolgsquote eines simulierten Spielers mit 220 ms Reaktionszeit (30 bis 40 Versuche je Level):

| Level | Leicht vorher → nachher | Normal vorher → nachher | Schwer vorher → nachher |
| --- | --- | --- | --- |
| 2 | 95 % → 100 % | 80 % → 97 % | 3 % → 73 % |
| 10 | 85 % → 100 % | 5 % → 90 % | 0 % → 40 % |
| 20 | 23 % → 97 % | 0 % → 63 % | 0 % → 7 % |
| 30 | 0 % → 97 % | 0 % → 53 % | 0 % → 20 % |
| 40 | 0 % → 77 % | 0 % → 20 % | 0 % → 0 % |

Level 40 auf „Schwer“ ist mit 50 ms Reaktionszeit in 17 % der Versuche schaffbar.

### Test auf Android

Geprüft im Android-11-Emulator mit WebView 83, bei 1080×2280 und 720×1280 Pixeln: Installation, Start ohne Internet, Menü, Lenken per Touch, Boni, Pause über die Zurück-Taste, automatische Pause beim Wechsel zum Startbildschirm, Spielstand nach hartem Beenden der App.

Nicht geprüft: echte Handys, Ton, Vibration und die Bildrate. Der Emulator lief ohne Hardware-Beschleunigung und erlaubt dazu keine Aussage.
