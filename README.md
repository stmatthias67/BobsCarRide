# Bobs Auto-Fahrt

Arcade-Balance-Racer: Bob sitzt auf dem Autodach, du lenkst und hältst ihn im Gleichgewicht.
40 Level, Free Mode, Shop mit Autos und Skins, 8 Sprachen. Läuft im Browser und als Android-App, komplett ohne Internet.

## Spielen

**Android:** [`release/BobsCarRide-1.1.0.apk`](release/BobsCarRide-1.1.0.apk) aufs Handy laden, öffnen und die Installation aus dieser Quelle erlauben. Ab Android 7.0, die „Android System WebView“ sollte aktuell sein (getestet ab Version 83).

**Browser:** `index.html` öffnen. Es ist kein Server und kein Build nötig, auch GitHub Pages funktioniert direkt.

| Aktion | Touch | Tastatur |
| --- | --- | --- |
| Lenken | ◀ ▶ | A / D oder Pfeiltasten |
| Balance | ◀⚖️ ⚖️▶ | Q / E |
| Pause | ⏸ oder Zurück-Taste | Esc oder P |

## Aufbau

```
index.html          Oberfläche (HUD, Menüs, Overlays)
css/game.css        eigene Styles und Schriften
css/tailwind.css    generiert, nicht von Hand ändern
js/config.js        Schwierigkeit, Level, Shop, Balancing
js/i18n.js          Texte in 8 Sprachen
js/state.js         Spielzustand
js/audio.js         Web-Audio-Synthesizer
js/storage.js       Spielstand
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

Die Schriften Fredoka und Orbitron stehen unter der SIL Open Font License, siehe `fonts/`.
Alle Änderungen stehen in [`CHANGELOG.md`](CHANGELOG.md).
