# HelperBot

A small desktop helper for macOS (Windows supported, best-effort). It sits on your desktop as a chat widget: you type a request, it answers. Reminders, notes, math, unit conversions, opening links and apps, web search, clipboard text, and the date and time all work with no account and no API key. The same helper also runs on a phone. See [Run it on your iPhone](#run-it-on-your-iphone).

If you set an API key, free-form questions go to an OpenAI-compatible API or Anthropic. Without a key, those questions get a short explanation and the built-in commands keep working.

HelperBot does **not** look at your screen. It has no screen capture, no screenshots, and no reading of other apps’ windows. It also refuses to open or attach to private or incognito browser windows. That is hard-coded. There is no setting for it.

[![Watch how to install HelperBot](https://img.youtube.com/vi/77SUZ5j4NBU/maxresdefault.jpg)](https://www.youtube.com/watch?v=77SUZ5j4NBU)

▶️ Watch how to install HelperBot: https://www.youtube.com/watch?v=77SUZ5j4NBU

## What you can ask

| Skill | Examples |
| --- | --- |
| Reminders and timers | `remind me in 10 minutes to stretch`, `timer 25m pomodoro`, `reminders`, `cancel ab12cd` |
| Notes (saved locally) | `note Buy milk`, `notes`, `search notes milk`, `delete note ab12cd` |
| Calculator | `2 * (3 + 4)`, `20% of 80`, `calc sqrt(81)` |
| Unit conversions | `10 km to miles`, `32 f to c`, `1 GiB to MiB` |
| Open | `open https://example.com`, `open ~/Documents`, `open Safari` |
| Web search | `search electron security`, `google weather` |
| Clipboard (text only) | `copy Hello`, `clipboard`, `clear clipboard` |
| Date and time | `time`, `date`, `time in Tokyo` |
| Help | `help`, `help notes` |

Timers and reminders fire a desktop notification even when the widget is hidden. Notes, reminders, and the chat transcript are JSON files in the app’s user-data folder.

The widget is draggable (the title bar), resizable, and can be pinned above other windows. Show or hide it from the menu-bar / tray icon (left click) or with the global shortcut **⌘⇧Space** on macOS and **Ctrl+Shift+Space** on Windows and Linux. Right-click the tray icon for Show, Pin on Top, and Quit. Closing the window hides it; Quit actually exits.

## Privacy rule (hard, non-overridable)

> HelperBot never views, captures, records, or reads your screen or other apps’ windows, and never touches private or incognito browser windows.

Enforced in code, not by a setting:

* [`src/main/privacy`](src/main/privacy) holds a frozen rule. It reads no config, environment variable, or settings file. It exports no setter. Unknown settings keys are dropped, and there is no key that could turn the rule off.
* Requests to view the screen, list windows, or record the desktop are refused before any skill or AI call runs.
* `open` refuses private / incognito launches (Incognito, InPrivate, private browsing, and common localized phrases) and refuses to launch screen-capture tools. A normal `https` page whose topic happens to use those words is still allowed. Links are opened with the operating system’s default handler (`http`, `https`, and `mailto` only). No private-browsing flag is ever added.
* At startup the app replaces capture entry points on the Electron module with functions that throw, denies every permission request, and turns down display-capture handling when the runtime provides it.
* A unit test walks the codebase and **fails if screen-capture APIs appear anywhere** in source, tests, scripts, or docs. See [`tests/architecture.test.ts`](tests/architecture.test.ts) and [`tests/privacy.test.ts`](tests/privacy.test.ts).

### Honest limits

* The app never inspects which browser window is in front. `open https://…` asks the OS to open that URL in the default browser. HelperBot does not choose a window and does not pass private-mode flags. It also cannot see whether the OS later reuses a window you already had open.
* Title-bar dragging uses the normal window manager. The app does not read pixels from the desktop to do it.
* Clipboard helpers are text only.

## Requirements

* Node.js 20 or newer, and npm
* macOS is the primary target. Windows launch commands and the tray icon are included. Linux can run it too; opening an app by name uses `gtk-launch` and depends on a `.desktop` file.

## Install, run, build, test

```bash
npm install          # Electron, TypeScript, esbuild, Vitest, dotenv
npm start            # build, then launch the app
npm run dev          # build, then launch with DevTools for the widget
npm run typecheck    # tsc --noEmit (strict)
npm run build        # esbuild -> dist/ (main, preload, widget, assets)
npm test             # Vitest unit tests
npm run check        # typecheck + build + test
```

`dist/` is build output and is gitignored. Electron downloads its binary on first launch. Packaging and code signing are not set up; `npm start` runs from the source tree.

The phone app has its own checks. From the `mobile` folder, `npm run typecheck` and `npm test`.

## Run it on your iPhone

You do not need an Apple developer account. The phone app is in the `mobile` folder. It uses Expo, and the free Expo Go app runs it.

1. On the iPhone, install **Expo Go** from the App Store.
2. On the Mac, install Node.js 20 or newer if it is not installed yet.
3. In Terminal:

```bash
cd mobile
npm install
npx expo start
```

4. Scan the QR code with the iPhone camera. The phone and the Mac have to be on the same Wi-Fi.

If they are not on the same Wi-Fi, stop the server and run `npx expo start --tunnel`, then scan the new QR code.

The phone app does the same everyday jobs: reminders and timers (they use the phone’s notifications), notes saved on the phone, calculator, unit conversions, opening links, web search, clipboard text, and the date and time. Opening Mac apps and files stays on the desktop app. For free-form answers, open Settings on the phone and paste an API key. The key stays on the device. Nothing here looks at your screen.

## Share it with other people

Three ways. Pick the one that fits.

### A website they can add to their home screen (free)

After this project is on GitHub, turn on Pages:

1. Open the repository on GitHub.
2. Go to **Settings**, then **Pages**.
3. Under **Build and deployment**, set **Source** to **GitHub Actions**.

The next push to `main` publishes the site. The link is:

**https://duke86898.github.io/helper-bot/**

On a phone, open that link in the browser. On an iPhone, tap Share and choose **Add to Home Screen**. On Android, use the browser menu and choose **Add to Home screen** (or Install app). Timers on the website ring while the page is open. The installed iPhone and Android apps can ring after you leave the app.

### Google Play (one-time $25)

Create a Google Play developer account ($25 once) and a free Expo account. From the `mobile` folder, install the Expo build tool if you do not already have it (`npm install -g eas-cli`), then:

```bash
cd mobile
eas login
eas build -p android
eas submit -p android
```

The first build asks Expo to create a project for this app. When the build finishes, `eas submit` sends it to Play Console. Finish the store listing there and roll it out.

### Apple App Store ($99 a year)

Enroll in the Apple Developer Program ($99 a year). Apple reviews the app before it appears on the store. From the `mobile` folder:

```bash
cd mobile
eas login
eas build -p ios
eas submit -p ios
```

`eas build` signs the app with the Apple account you sign in to. After the build, `eas submit` uploads it to App Store Connect. In App Store Connect, fill in the listing and send it to Apple for review.

The name, icon, and store ids live in `mobile/app.config.ts`. The iOS id is `com.judsonlumber.helperbot` and the Android package is the same. Change both there if you use a different name. Store build options are in `mobile/eas.json`.

## Configuration

Precedence, low to high: **built-in defaults < `.env` files < process environment < `settings.json`**.

Copy [`.env.example`](.env.example) to `.env` in the project directory (or in the user-data directory). Restart after changes. Every value is optional.

`settings.json` lives in Electron’s `userData` folder. The widget writes only the pin state and the search engine there. API keys are never written to it and never sent to the window.

| Variable | Meaning |
| --- | --- |
| `OPENAI_API_KEY` | Optional. Enables free-form answers. Also works with any OpenAI-compatible API. |
| `OPENAI_BASE_URL` | Default `https://api.openai.com/v1`. Must be `https`, or `http` on localhost. |
| `OPENAI_MODEL` | Default `gpt-4o-mini`. |
| `ANTHROPIC_API_KEY` | Optional Anthropic key. |
| `ANTHROPIC_MODEL` | Default `claude-3-5-haiku-latest`. |
| `HELPERBOT_AI_PROVIDER` | `auto` (default), `openai`, `anthropic`, or `off`. `auto` uses OpenAI when that key is set, otherwise Anthropic. |
| `HELPERBOT_SEARCH_ENGINE` | `duckduckgo` (default) or `google`. |
| `HELPERBOT_ALWAYS_ON_TOP` | Start pinned (`false`). |
| `HELPERBOT_SHORTCUT` | Global shortcut. Default `CommandOrControl+Shift+Space`. Needs a modifier. |

There is deliberately **no** variable for the privacy rule.

If the AI request fails, the widget says so and the built-in commands still work. Built-in commands always win over the AI, so `timer 5m` stays local even when a key is set. The model is not given tools and is not given anything from the screen — the app has nothing from the screen to give it.

## Project structure

```
src/
├─ shared/types.ts              IPC and chat types
├─ main/
│  ├─ index.ts                  app lifecycle, widget window, shortcut, wiring
│  ├─ ipc.ts                    one validated invoke channel
│  ├─ tray.ts                   menu-bar / tray icon
│  ├─ windowState.ts            saved widget bounds
│  ├─ config/                   defaults + .env + settings.json
│  ├─ privacy/                  frozen rule, request checks, capture guard
│  ├─ skills/                   command router and built-in skills
│  │  ├─ lib/                   pure parsers (math, units, time, open, search)
│  │  └─ builtins/              one file per command
│  ├─ services/                 notes, reminders, app launch
│  ├─ modules/                  background module registry (the scheduler)
│  └─ assistant/session.ts      chat transcript
├─ preload/index.ts             contextBridge API
└─ renderer/widget/             the desktop widget
tests/                          Vitest: commands, privacy, AI, config, registry, architecture
mobile/                         Expo app for iPhone, Android, and the website
  app.config.ts                 name, icon, splash, store ids
  eas.json                      production store builds
  src/                          phone UI and the wiring around the desktop skills
```

### Security model

* `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true` on the widget. The preload exposes a small typed API through `contextBridge`.
* One IPC channel. The main process rejects callers other than the widget and validates inputs. Settings are an allow-list. Secrets stay in the main process.
* Strict Content-Security-Policy. The renderer does not use `innerHTML`. Permission requests are denied. Navigation and `window.open` are blocked.
* External URLs are limited to `http`, `https`, and `mailto`. App launches use `spawn` with an argument array, not a shell, and only after the name is checked.

### Adding a command

Implement `Skill` (`src/main/skills/types.ts`), register it in `src/main/skills/index.ts`, and give it examples so `help` can show them. Matching is first-hit, so put specific skills before broad ones. Skills receive a `SkillContext` and must not import Electron.

Background work (timers, watchers) implements `HelperModule` and is registered in `src/main/modules/index.ts`. The registry only runs actions a module declares.

## License

MIT
