# Kanyon İzi

Kanyon İzi is an offline racing game for Android and web browsers. Drive across narrow canyon bridges, chase your ghost, and earn bonuses for close passes.

[Play in your browser](https://kanyon-izi-samurkas.feyadage2.chatgpt.site)

![Crystal Sprint on the canyon track](magaza/06-Sprint.png)

## Game modes

| Mode | Objective |
| --- | --- |
| Full Race | Finish all eight stages of a 3.6 km route as quickly as you can. |
| Daily Challenge | Complete a stage that rotates with your local calendar. Each attempt gives you one life. |
| Crystal Sprint | Start with 38 seconds. Each crystal adds three seconds. Reach the finish before the timer runs out. |
| Practice | Learn any 450 m stage at a lower speed. |

## Version 1.6.0

- [Android APK](releases/1.6.0/Kanyon-Izi-1.6.0.apk)
- [Google Play App Bundle](releases/1.6.0/Kanyon-Izi-1.6.0.aab)
- [Standalone HTML game](releases/1.6.0/Kanyon-Izi-1.6.0.html)

The Android application ID is `tr.samurkas.kanyonizi` and the version code is `6`.

## Controls

On a phone, turn the touch steering wheel and hold the brake pedal to slow down. On a keyboard, use the left and right arrows or A and D to steer. Press Space or Down to brake. Use the camera button or C to switch views, and the wiper button or V to toggle the wiper in the cockpit.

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
- `releases/1.6.0/` contains the signed Android builds and the standalone web build.
