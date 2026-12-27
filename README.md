# Bobs Auto-Fahrt

Arcade-Balance-Racer: Bob sitzt auf dem Autodach, du lenkst und hältst ihn im Gleichgewicht.
60 Level in sechs Zonen, vier weitere Spielmodi, Erfolge, Shop mit Autos und Skins, 8 Sprachen. Läuft im Browser und als Android-App, komplett ohne Internet.

## Spielen

**Android:** [`release/BobsCarRide-1.3.0.apk`](release/BobsCarRide-1.3.0.apk) aufs Handy laden, öffnen und die Installation aus dieser Quelle erlauben. Ab Android 7.0, die „Android System WebView“ sollte aktuell sein (getestet ab Version 83).

**Browser:** `index.html` öffnen. Es ist kein Server und kein Build nötig, auch GitHub Pages funktioniert direkt.

| Aktion | Touch | Tastatur |
| --- | --- | --- |
| Lenken | ◀ ▶ oder Handy neigen (in den Einstellungen) | A / D oder Pfeiltasten |
| Balance | ◀⚖️ ⚖️▶ | Q / E |
| Pause | ⏸ oder Zurück-Taste | Esc oder P |

Tasten, Empfindlichkeit, Lautstärke, Vibration und Schriftgröße lassen sich in den Einstellungen ändern.

Ganz oben in den Einstellungen steht der Schalter **Ruhiges Design**: dunkles Asphaltgrau mit Signalgelb, sachliche Texte ohne Emojis, die Balance als Wasserwaage und gedämpfte Farben für Himmel, Straße und Landschaft. Er wirkt sofort, auch in der Pause, und lässt sich jederzeit zurücknehmen.

| Modus | Ziel |
| --- | --- |
| Kampagne | 60 Level: Küste, Wüste, Vulkan, Nachtstadt, Winterstraße (glatt), Nachtwüste (Windböen) |
| Heute | Tages-Challenge: eine Strecke pro Tag, gleiche Werte für jedes Auto, Belohnung wächst mit der Serie |
| Zeitfahren | feste Strecke pro Level und Schwierigkeit. Wer in der grünen Zone bleibt, baut Schwung auf. Medaillen in Bronze, Silber, Gold |
| Überleben | 3 Leben, alle 30 Sekunden eine härtere Etappe, jede dritte Etappe bringt ein Leben zurück |
| Free Mode | endlos mit einem Leben |

## Aufbau

```
index.html          Oberfläche (HUD, Menüs, Overlays)
css/game.css        eigene Styles und Schriften
css/calm.css        ruhiges Design, wirkt nur mit der Klasse „calm“ am <html>
css/tailwind.css    generiert, nicht von Hand ändern
js/config.js        Schwierigkeit, Level, Shop, Balancing
js/i18n.js          Texte in 8 Sprachen
js/i18n-extra.js    Texte für Modi, Erfolge und Einstellungen
js/i18n-calm.js     Texte für das ruhige Design
js/calm.js          ruhiges Design: Umschalten, Symbole, Landschaftsfarben
js/state.js         Spielzustand
js/audio.js         Web-Audio-Synthesizer
js/storage.js       Spielstand
js/modes.js         Tages-Challenge, Zeitfahren, Überleben, Erfolge
js/settings.js      Einstellungen, Tastenbelegung, Neigungslenkung
js/render.js        Zeichnen auf dem Canvas
js/ui.js            Menü, Shop, Tutorial-Banner
js/game.js          Ablauf, Physik, Kollision, HUD
js/input.js         Tastatur, Touch, Android-Zurück
js/main.js          Render-Schleife und Start
android/            Android-Projekt (WebView-App ohne Zusatzbibliotheken)
tests/              Browsertests
release/            fertige APK
```

## Entwickeln

```bash
npm install
npm test            # Regressionstests (einmalig vorher: npx playwright install chromium)
npm run build:css   # nötig, wenn neue Tailwind-Klassen dazukommen
```

## APK bauen

Voraussetzung: JDK 17 oder neuer und das Android SDK (Plattform 35), `ANDROID_HOME` gesetzt.

```bash
cd android
./gradlew assembleRelease
# Ergebnis: app/build/outputs/apk/release/app-release.apk
```

Der Build übernimmt die Spieldateien automatisch aus dem Hauptverzeichnis.

### Signieren

Android installiert ein Update nur, wenn es mit demselben Schlüssel signiert ist wie die vorhandene App.
Der Schlüssel der veröffentlichten APK liegt deshalb **nicht** im Repository. Zum Signieren gehören zwei Dateien nach `android/`
(beide stehen in `.gitignore`):

- `bobscarride-release.jks`
- `keystore.properties` mit `storeFile`, `storePassword`, `keyAlias`, `keyPassword`

Fehlen sie, wird mit dem lokalen Debug-Schlüssel signiert. Diese APK lässt sich installieren, aber nicht über die veröffentlichte Version.

Für ein Update zusätzlich `versionCode` und `versionName` in `android/app/build.gradle` erhöhen.

## Lizenzen

Die Schriften Fredoka, Orbitron und Bricolage Grotesque stehen unter der SIL Open Font License, die Linien-Symbole von Lucide unter der ISC-Lizenz, siehe `fonts/`. Das ruhige Design folgt den Regeln von [unslop](https://github.com/heydamir/unslop) von Damir Sokolovsky (@heydamir), CC BY 4.0.
Alle Änderungen stehen in [`CHANGELOG.md`](CHANGELOG.md).
