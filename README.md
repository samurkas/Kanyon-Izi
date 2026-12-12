<p align="center">
  <a href="https://kanyon-izi-samurkas.feyadage2.chatgpt.site">
    <img src="magaza/Tanitim.png" alt="Kanyon İzi cover art featuring a rally car on a narrow bridge through Red Valley" width="960">
  </a>
</p>

# Kanyon İzi

An offline racing game for Android and web browsers. Drive through three canyon environments, cross narrow bridges, and chase your fastest run.

**[Play in your browser](https://kanyon-izi-samurkas.feyadage2.chatgpt.site)** · **[Download the Android APK](releases/1.5.0/Kanyon-Izi-1.5.0.apk)** · [Google Play App Bundle](releases/1.5.0/Kanyon-Izi-1.5.0.aab) · [Standalone HTML](releases/1.5.0/Kanyon-Izi-1.5.0.html)

## Screenshots

| Red Valley · Kızıl Vadi | Moon Pass · Ay Geçidi |
| :---: | :---: |
| [![Touch steering on a narrow bridge in Red Valley](magaza/02-Kopru.png)](magaza/02-Kopru.png) | [![Night driving through Moon Pass](magaza/04-Ay-Gecidi.png)](magaza/04-Ay-Gecidi.png) |
| **Snow Ridge · Kar Sırtı** | **Crystal Sprint** |
| [![Driving through the snow on Snow Ridge](magaza/05-Kar-Sirti.png)](magaza/05-Kar-Sirti.png) | [![Crystal Sprint countdown and a turquoise crystal on the road](magaza/06-Sprint.png)](magaza/06-Sprint.png) |
| **Track and mode selection** | **Finish and personal best** |
| [![Start menu with route and mode selection](magaza/01-Kanyon.png)](magaza/01-Kanyon.png) | [![Race results with a new personal best](magaza/03-Finis.png)](magaza/03-Finis.png) |

## Game modes

| Mode | Objective |
| --- | --- |
| Full Race | Finish all eight stages of a 3.6 km route as quickly as you can. |
| Daily Challenge | Complete a stage that rotates with your local calendar. Each attempt gives you one life. |
| Crystal Sprint | Start with 38 seconds. Each crystal adds three seconds. Reach the finish before the timer runs out. |
| Practice | Learn any 450 m stage at a lower speed. |

## Android version

Version `1.5.0` · Version code `6` · Application ID `tr.samurkas.kanyonizi`

## Controls

On a phone, turn the touch steering wheel and hold the brake pedal to slow down. On a keyboard, use the left and right arrows or A and D to steer. Press Space or Down to brake.

## Build and test

Install JDK 17, Android SDK 36, and Android Build Tools 36.0.0. Run `./gradlew lintRelease assembleRelease bundleRelease` on Linux or macOS, or `gradlew.bat lintRelease assembleRelease bundleRelease` on Windows. To test the web game from source, open `app/src/main/assets/index.html`.

Run the simulation checks from the repository root with Node.js.

```sh
node tests/collision.cjs
node tests/drive140.cjs
node tests/sprint.cjs
```

## Project layout

- `app/src/main/assets/` contains the game logic, rendering, styles, and replay code.
- `app/src/main/java/` contains the native Android entry point.
- `magaza/` contains store screenshots, Turkish store copy, and the privacy policy.
- `releases/1.5.0/` contains the signed Android builds and the standalone web build.
