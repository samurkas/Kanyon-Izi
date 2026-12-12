# Kanyon İzi (v2.0.0)

**Kanyon İzi** is an ultra-lightweight (~100 KB standalone HTML / sub-1 MB Android APK), zero-dependency, offline canyon rally racing game with procedural audio, biome surface physics, drift & nitro mechanics, ghost racing, and an immersive cockpit camera.

![Crystal Sprint on the canyon track](magaza/06-Sprint.png)

## What's New in v2.0.0

- **Biome Surface Physics:** Canyon gravel drag, high-grip narrow bridges with rail-scrape sparks, Snow Ridge low-friction braking & ice patches, and Moon Pass crest airtime.
- **Drift, Nitro & Risk-Reward:** Controlled drifting & near-misses charge the Nitro bar; clean sectors raise the score multiplier up to `×2.5`; sharp turns reward Clean Apex bonuses.
- **4 Distinct Vehicle Profiles:** *Kanyon Ralli* (Balanced), *Kaya Buggy* (Agile), *Kar 4x4* (Snow grip + 1 obstacle shield per sector), and *Ay Prototipi* (Top speed & turbo, unlocked on first finish).
- **6 Game Modes:** Full Race (3.6 km), Grand Tour Championship (4 biomes), Daily Seed Canyon (deterministic Mulberry32 `YYYY-MM-DD` track + streak), Endless Trail (checkpoint survival + cycling biomes), Crystal Sprint+, and Stage Practice.
- **Target Ghosts & Shareable Replay Codes:** Race against Gold, Silver, Bronze, Personal, or Friend ghosts encoded into compact `KI2.` delta-varint Base64 codes (zero backend).
- **Upgraded Cockpit & Visuals:** Object-pooled particles (dust, snow, sparks, nitro flames), world-space tire skid marks, G-force roll/pitch & screen shake, dynamic sunset & Moon Pass aurora/headlights, tachometer & gear indicator, rearview ghost mirror, and Co-Driver Pace Notes.
- **Zero-Asset Procedural Web Audio:** 6-speed dual-oscillator rally engine, bandpass drift/gravel noise, bridge plank clatter, nitro jet, near-miss combo chimes, and victory fanfare.
- **4 Control Schemes & Native Android Integration:** Touch Steering Wheel, Arrow Buttons, Thumb Slider, and Gyroscope Tilt Steering; native Android `@JavascriptInterface` haptic feedback, `FLAG_KEEP_SCREEN_ON`, immersive sticky fullscreen, auto-pause/audio suspend, plus PWA (`manifest.json` + `sw.js`).
- **12 Achievements** stored locally on device.

## Controls

- **Mobile:** Choose between Touch Wheel, Left/Right Buttons, Thumb Slider, or Tilt (Gyroscope), plus Brake & Nitro pedals.
- **Keyboard:** `←`/`→` or `A`/`D` to steer, `Space`/`↓`/`S` to brake, `Shift`/`↑`/`W` for **Nitro**, `C` for Cockpit camera, `V` for Wiper, `F`/`L` for Headlights, `H` for Horn, `R` for Instant Restart, `Esc`/`P` to Pause.
- **Gamepad / Controller:** Left Stick or D-Pad to steer, `LT`/`B` to brake, `RT`/`A`/`X` for **Nitro**, `Y`/`RB` for Camera, `LB` for Headlights, `Back`/`L3` for Wiper (in cockpit), `R3` for Horn, `Start` to Pause/Resume, plus dual-rumble haptic feedback.

## Version 2.0.0

- [Android APK](releases/2.0.0/Kanyon-Izi-2.0.0.apk)
- [Standalone HTML game](releases/2.0.0/Kanyon-Izi-2.0.0.html)
- Android `applicationId`: `tr.samurkas.kanyonizi` · `versionCode`: `8` · `versionName`: `2.0.0`

## Build and Test

Build the standalone single-file HTML release (zero external dependencies):

```sh
node scripts/build.mjs
```

Run the full simulation & regression test suite:

```sh
node tests/collision.cjs
node tests/drive140.cjs
node tests/sprint.cjs
node tests/determinism.cjs
node tests/replay.cjs
node tests/surface_physics.cjs
node tests/modes.cjs
node tests/bundle_size.cjs
```

Build Android APK directly with Android SDK build-tools (`scripts/build_apk.ps1`) or Gradle:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/build_apk.ps1
```

Or with Gradle (JDK 17+, Android SDK 36, Build Tools 36.0.0):

```sh
./gradlew lintRelease assembleRelease bundleRelease
```

## Project Layout

- `app/src/main/assets/` — Core simulation (`track.js`), replay codec & target ghosts (`replay.js`), procedural Web Audio (`audio.js`), Canvas 2D renderer (`scene.js`), game loop & UI (`game.js`), PWA (`manifest.json`, `sw.js`, `icon.svg`).
- `app/src/main/java/` — Native Android `TrailActivity.java` with `@JavascriptInterface` haptics, immersive fullscreen, keep-screen-on, and share/clipboard bridge.
- `scripts/build.mjs` — Zero-dependency minifier and standalone HTML bundler.
- `tests/` — Collision, 3-route AI drive, sprint, determinism, replay compression, surface physics, modes, and bundle-size tests.
- `magaza/` — Store visuals, Turkish ASO store copy, and privacy policy.
- `releases/2.0.0/` — Packaged v2.0.0 build artifacts.
