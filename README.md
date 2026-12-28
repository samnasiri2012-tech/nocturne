# NOCTURNE

*Find your quiet.*

![NOCTURNE in Rainy Tokyo](docs/preview.jpg)

NOCTURNE is an account-free soundscape and focus app. It ships with eight original environments, a procedural stereo mixer, a focus timer and task list, and a local library. There is no API key, remote media, sign-in or server-side database.

## Start listening

After running the build and standalone commands below, open **offline/NOCTURNE.html** in a current browser for the standalone edition. This file contains the app, images, fonts and notices. Use **Enter Experience** to start audio. Select a thumbnail to preview a scene, or use **Explore Worlds** for the full collection.

For consistent browser storage, serve the web build from a stable origin. After building, with Python installed, run the following from the extracted project directory.

```sh
python -m http.server 4173 --bind 127.0.0.1 --directory dist
```

Open [the local website](http://127.0.0.1:4173). Stop the server with Ctrl+C. The web build uses JavaScript modules, so open the single-file edition instead if you prefer to launch by double-clicking.

## Develop and build

Use Node.js 22.12 or newer and pnpm 11. From the folder containing package.json, install the locked dependencies and run the development server.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

The terminal prints the URL. For a production build and a local preview, run the following.

```sh
pnpm build
pnpm standalone
pnpm preview
```

- **dist/** is the deployable site. Copy its contents to any static HTTPS host. Keep the assets and scenes directories alongside index.html. Hash-based routes need no server rewrites.
- **offline/NOCTURNE.html** is the self-contained edition generated from dist/. Regenerate it after each build.
- **src/** contains the React, TypeScript and CSS source. The scene renderer uses Canvas 2D and CSS. Audio is generated locally with Web Audio.
- **public/scenes/** contains the eight WebP scenes, numbered 0–7 in collection order, and smaller card images. See [ARTWORK.md](ARTWORK.md) for the built-in ImageGen prompts.
- **public/THIRD-PARTY-NOTICES.txt** includes licenses for the bundled fonts, icons, and runtime libraries.

## Everyday use

- **Listening** — move the pointer, tap or use the keyboard to wake the player controls. Swipe across the scene on a touch device to change worlds. Tap the eye icon for Zen Mode and tap anywhere to return.
- **Mixing** — use the sound icon beside a channel to enable or disable it without losing its level. Dragging a slider above zero enables that channel. The mixer reset returns the current world's original sound combination.
- **Weather & light** — the available sliders depend on the environment. They affect animated layers and color grading. Details baked into the original art, like droplets on a window, remain. Sound levels are independent.
- **My Library** — a sound mix changes the audio in any world. An atmosphere preset restores the world, weather, lighting, sound toggles and levels, and master volume. Both support naming, renaming, duplication, deletion and JSON transfers. Re-importing an identical backup skips existing entries.
- **Focus** — choose Pomodoro, Deep Focus, Short Break or a custom duration of 1–720 whole minutes. Click a task to link or unlink it. The task menu includes edit, reorder and delete actions. The optional automatic transition starts a five-minute break after a completed work session. Skipped sessions and breaks do not count as focus time.
- **Sleep** — the moon icon starts a separate countdown with a fade over the final 30 seconds. Cancelling restores the mix. The sleep timer is tied to the current listening session.
- **Preferences** — Settings includes reduced motion, low power mode, a 24-hour clock and a confirmed reset for NOCTURNE's data in this browser.

## Keyboard shortcuts

| Key | Action |
| --- | --- |
| Space | Play or pause audio |
| M | Mute or unmute |
| F | Toggle fullscreen |
| Z | Toggle Zen Mode |
| T | Open or close Focus |
| S | Open or close the mixer |
| Left / right arrows | Previous / next environment |
| Escape | Close a dialog, leave Zen Mode or exit the player |
| ? | Show shortcuts |

Text fields and sliders retain their native controls. Space activates a focused button.

## Local data and browser support

Favorites, recent worlds, presets, mixes, preferences, tasks and focus history are saved in localStorage. Active focus sessions store a deadline and recover after a refresh. The current mix and scene are cached in sessionStorage. Reloading starts audio paused.

JSON backups cover presets and mixes. Other data stays in the current browser profile and origin. Moving a file, changing ports, private browsing, clearing site data or denying storage can isolate or erase local data. Export important mixes before changing devices.

The audio channels are synthesized, including the café murmur and birds. Browser autoplay rules require interaction, and suspended devices can defer playback or completion chimes. Fullscreen depends on browser support. The app uses a full-window player where native fullscreen is unavailable. Reduced motion follows both the operating system and the in-app preference.

## Verification

With Google Chrome installed, run the browser checks after building.

```sh
pnpm test
node tests/smoke.mjs --offline
```

The test runs in an isolated Chrome profile. It checks all eight worlds, actual audio output, mixer controls, visual settings, fullscreen and Zen Mode, library round-trips, task edits, focus recovery, a simulated background deadline, reset, and six viewport sizes. To use Playwright's own Chromium build, install it with `pnpm exec playwright install chromium` and set `BROWSER_CHANNEL=chromium` before running the tests.


