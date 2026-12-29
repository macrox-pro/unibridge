# Manual verification in real clients

Use one playground URL as the mini-app on every host. Do not create a separate app per
platform. Expected behaviour comes from [mapping.md](mapping.md); this document only says
what to open, what to press, and how to report.

The playground console is `apps/playground`: Preview host, Session, Viewport & fullscreen,
Theme colors, Capabilities, Host controls, Actions, Result log, and Verification report
(Checks and Raw JSON). On phone widths a sticky bar holds **Collect report**, then **Refresh
report** and **Copy report**.

## Browser host preview

The published playground
([https://macrox-pro.github.io/unibridge/playground/](https://macrox-pro.github.io/unibridge/playground/))
and local Vite both show a host switcher in a normal browser. Pick Telegram, VK, OK, MAX, or
a mock browser, or open `?mock=telegram` (also `vk`, `ok`, `max`, `browser`, `fail`). Unknown
`?mock=` values show a warning and fall through to real detection. The switcher and `?mock=`
**never** activate inside a real Telegram, VK, OK, or MAX WebView — those launches keep the
real host SDK. Use preview for UI work; use a real client for Pass / Fail on host chrome.

## Prepare once

1. Build or serve the playground (HTTPS required — hosts reject plain `http://localhost`):
   - **Dev + tunnel (recommended):** run the Vite server, then expose it with
     [Tuna](https://tuna.am) (see [HTTPS tunnel with Tuna](#https-tunnel-with-tuna) below).
   - Or: `yarn workspace @unibridge/playground build` and host `apps/playground/dist/all`
     on any HTTPS origin (static CDN, or `tuna http --file-server-spa apps/playground/dist/all`).
2. In each platform cabinet (Telegram bot, VK mini app, OK launch of that app, MAX bot/app),
   set the **same HTTPS URL** as the mini-app entry.
3. Never put bot tokens, app secrets, or signing keys in this repository.
4. Keep [mapping.md](mapping.md) open while you fill Pass / Fail.

## Viewport: automated evidence vs real-client checks

Automated unit tests, SSR tests and deterministic mocks (default fixture `390×844`; mock
`publish`) cover the viewport contract, per-axis fallback precedence, subscription/cleanup and
disposal guards. Playwright browser checks cover the playground's built-in read-only
[Viewport & fullscreen panel](https://macrox-pro.github.io/unibridge/playground/#viewport-fullscreen):
the `390 × 844` CSS px mock fixtures, browser resize updates, unknown readings, and responsive
layout/readability at 375, 767, 768, 1024 and 1440 CSS px without horizontal overflow. They do
**not** prove real host timing or values. Use the panel for live `useViewport()` dimensions in
CSS pixels and the Capabilities card for feature presence; the viewport rows in the host
tables below stay pending until a human runs them in real clients.

Keyboard visibility is not part of the viewport checks: `safeArea` is a layout inset,
`viewport` is size-only, and Telegram `hideKeyboard()` is a command. Fullscreen state and
optional controls have separate checks below (ADR 0011,
`docs/decisions/0011-fullscreen-control.md`) and are not inferred from viewport size.

## Fullscreen: automated evidence vs real-client checks

Automated unit, SSR and deterministic mock tests cover the source-scoped `fullscreen` contract,
host/browser precedence, command routing, same-direction and opposing transitions, failures,
disposal, unknown/blocked APIs, listener cleanup and framework bindings. Playwright browser
checks cover the playground panel's explicit `false` / `true` values, scope display, `Unknown`
and `Unsupported` states, `document-target` `fullscreenchange` updates, and Telegram/VK mock
scopes; they do **not** prove real-client placement or event behavior. The built-in
[Viewport & fullscreen panel](https://macrox-pro.github.io/unibridge/playground/#viewport-fullscreen)
shows the boolean and scope from `useFullscreen()`. Use the Actions panel's Enter / Exit buttons
to call the optional controls; browser requests must come directly from the click. `Unknown`
means the feature exists without a reading and `Unsupported` means no source is available. Mock
hosts also accept `bridge.native().publishFullscreen(value)` in automated tests. The fullscreen
rows in the host tables below stay pending until a human runs them in real clients. PWA
display-mode is not DOM fullscreen and must remain independent of the `document-target` reading.

## HTTPS tunnel with Tuna

[Tuna](https://tuna.am) (`tuna.am`) publishes a public HTTPS URL to a local process. Use it so
Telegram / VK / OK / MAX can load the playground from your machine. Docs:
[HTTP tunnels](https://tuna.am/en/docs/tunnels/http/),
[CLI install](https://tuna.am/en/docs/guides/install/install-cli/).

### Install and login (once)

```sh
# macOS
brew install yuccastream/tap/tuna

# Linux
sh -c "$(curl -sSLf https://releases.tuna.am/tuna/get.sh)"

# Windows
winget install --id yuccastream.tuna
```

```sh
tuna login
tuna help
```

### Dev playground

Vite’s default port is **5173** (check the terminal if you changed it).

```sh
# terminal 1
yarn workspace @unibridge/playground dev

# terminal 2 — public HTTPS → http://localhost:5173
tuna http 5173
# optional: QR for phone clients
tuna http 5173 --qr
```

Copy the printed `https://…` URL into every platform cabinet as the mini-app entry.

### Stable URL (cabinet-friendly)

Dynamic Tuna addresses change when the tunnel restarts. Prefer a **permanent subdomain** so
you do not rewrite Telegram / VK / MAX settings each session:

```sh
# Free plan: one permanent name per account (shown by tuna / dashboard), e.g.
tuna http 5173 --subdomain=brave-otter-4821
# → https://brave-otter-4821.a.tuna.free
```

Paid plans can reserve a custom subdomain (`--subdomain=…`) or attach your own domain
(`--domain=…`). See Tuna’s tunnel docs for zones and limits.

### Built SPA without Vite

```sh
yarn workspace @unibridge/playground build
tuna http --file-server-spa apps/playground/dist/all
```

### Mini-app caveats

- **Do not** put `--basic-auth` or `--key-auth` on the mini-app entry URL — host WebViews will
  not send those credentials and the app will not open.
- On the **free** plan, browsers may see a one-time Tuna interstitial. If a host WebView sticks
  on that page, use a permanent subdomain / paid plan, or host the built `dist/all` elsewhere.
- The local request inspector (default `http://127.0.0.1:4040`) is useful when debugging host
  launch queries; it is optional for checklist runs (`--inspect=false` to disable).
- Keep secrets out of the tunnel URL and out of this repository.

## Browser and standalone PWA

The same playground (or your app) on platform `browser` exercises fallbacks and CSS safe-area
without a mini-app host. unibridge itself does **not** ship a service worker in published
packages; the **playground** production builds already wire
[`vite-plugin-pwa`](https://vite-pwa-org.netlify.app/) next to `unibridge()` (`registerType:
'autoUpdate'`, SW disabled in `vite dev`). Consumer apps that need an installable PWA should add
the same plugin in their own Vite config. Architecture notes:
[Standalone PWA with Vite PWA](../architecture/fallback-providers.md#standalone-pwa-with-vite-pwa).

Quick check (no platform cabinets):

1. Open the [published playground](https://macrox-pro.github.io/unibridge/playground/) or the
   playground over HTTPS (Tuna or `vite preview` / a built `dist/*` variant on localhost).
2. Session: `platform` is `browser`. Switch hosts with the preview control to inspect mock
   Telegram / VK / OK / MAX capabilities.
3. Toggle main/secondary/back and the dialog control — expect `mode: fallback` UI on `browser`.
4. With `viewport-fit=cover`, Session / CSS `--ub-safe-*` reflect `env(safe-area-inset-*)` on
   notched devices (zeros on desktop).
5. Resize the browser window or DevTools responsive viewport and watch the built-in
   Viewport & fullscreen panel (`#viewport-fullscreen`): capability `viewport` is `yes`, and
   the panel shows the resolved width × height in CSS pixels and follows the visible viewport
   (`visualViewport` when it has valid dimensions, otherwise `innerWidth` / `innerHeight`)
   without a reload.
6. In the browser, click **Enter fullscreen** in Actions: the default target is
   `document.documentElement` (or the configured `resolveBrowserTarget`), scope becomes
   `document-target`, and state follows `fullscreenchange` plus `document.fullscreenElement`
   identity. Click **Exit fullscreen** and confirm the target leaves fullscreen. A rejected
   command appears in the Action log. In an iframe without `allowfullscreen`, or when
   `document.fullscreenEnabled === false`, controls may be absent or the request may reject; the
   reading stays `Unknown` / `Unsupported`, never a fabricated `false`. Installed PWA standalone
   display mode alone must not show `document-target` `true`.
7. From a production playground build, install from the browser menu (manifest + SW) and re-check
   fallbacks in standalone display mode.

## Report template

After each host, press **Collect report** in the playground. It stays on the device: the JSON
is copied to the clipboard (Collect / Refresh also copy; use **Copy report** to copy again). A
host dialog confirms a successful copy. On phone widths the sticky bar becomes **Refresh report**

- **Copy report** after the first collect. It is not uploaded.

The file includes:

- `collectedAt` in **Europe/Moscow**
- Session (platform, OS, client version, `startParam`, extras, back-press count)
- Capabilities (`yes` / `no` / `pending`)
- Safe area and control modes
- Launch JSON
- Result log, including probe lines
- `checks`

**Actions panel:** universal controls stay visible (dimmed when unsupported). Platform-option
buttons appear only on that host — e.g. **Open with Instant View** on Telegram,
**Haptic impact without vibration fallback** on MAX. Matching `checks` rows follow the same rule.

How to read `checks`:

- `probed` — a safe API call returned (`lifecycle.ready`, storage set/get/remove, haptics calls,
  `closingConfirmation.set(true)` then `set(false)`). This is not a Pass for vibration or for the
  close prompt.
- `needs-human` — phone, QR, location, share, dialogs, links, back, button look, theme, and
  whether `startParam` matches the deep link. Fill Pass / Fail yourself.
- `unsupported` — the capability is absent.
- `error` — the probe threw or a storage round-trip mismatched.
- `pending` — the bridge was not ready.

**Privacy:** the JSON contains the launch payload, including `signedPayload` and user fields.
`Request phone` is not part of the automatic probes; running it yourself may send the number to
the bot (Telegram) or return it with a proof (VK / MAX). Use a test account. QR and dialogs
trigger real permission UI.

If something fails, add a dated note under Known gaps in [mapping.md](mapping.md). Attach the
report JSON to your issue or PR.

---

## Telegram

### Open

The published playground opens in Telegram from the
[check bot](https://t.me/unibridge_playground_bot). That bot launches the playground so you
can run this checklist without pointing a new bot at your own HTTPS URL.

1. Open the mini-app from the bot (Menu Button or `/start` web app link). For the published
   playground, use the check bot above.
2. Pass a test start parameter in the deep link (`startapp` / `startattach` as documented by
   Telegram) and confirm `launch.startParam` in Session matches it.

### Checklist

| Action                              | Expected (see mapping)                                                                                                                                                                                                                                                                                                                                 | Pass | Fail | Notes |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---- | ---- | ----- |
| Session platform                    | `telegram`                                                                                                                                                                                                                                                                                                                                             |      |      |       |
| startParam                          | equals deep-link value                                                                                                                                                                                                                                                                                                                                 |      |      |       |
| Capabilities                        | storage / cloudStorage / secureStorage / dialog / qr / phone per Bot API version                                                                                                                                                                                                                                                                       |      |      |       |
| Ready                               | `[ok] lifecycle.ready`                                                                                                                                                                                                                                                                                                                                 |      |      |       |
| Open link                           | opens HTTPS page                                                                                                                                                                                                                                                                                                                                       |      |      |       |
| Open with Instant View              | does not throw; Instant View when client supports it                                                                                                                                                                                                                                                                                                   |      |      |       |
| Haptics                             | impact / notification / selection succeed on supported clients                                                                                                                                                                                                                                                                                         |      |      |       |
| Back button                         | off by default (Telegram shows ✕); Toggle back button → Back; press increments counter                                                                                                                                                                                                                                                                 |      |      |       |
| mainButton (native)                 | off by default; Toggle main button shows Telegram MainButton; rename without flicker                                                                                                                                                                                                                                                                   |      |      |       |
| secondaryButton (Bot API ≥ 7.10)    | Toggle secondary button shows SecondaryButton; below 7.10 uses fallback slot                                                                                                                                                                                                                                                                           |      |      |       |
| Closing confirmation                | enable then try close (prompt when supported)                                                                                                                                                                                                                                                                                                          |      |      |       |
| storage Set/Get/Remove              | works when capability `yes` (Bot API ≥ 9.0)                                                                                                                                                                                                                                                                                                            |      |      |       |
| cloudStorage Set/Get/Remove         | works when capability `yes` (Bot API ≥ 6.9)                                                                                                                                                                                                                                                                                                            |      |      |       |
| secureStorage Set/Get/Remove        | works when capability `yes` (Bot API ≥ 9.0)                                                                                                                                                                                                                                                                                                            |      |      |       |
| Request phone                       | resolves `{}` or `[err user_declined]` (number goes to the bot)                                                                                                                                                                                                                                                                                        |      |      |       |
| Dialog alert / confirm / show       | native UI; confirm false is not an error                                                                                                                                                                                                                                                                                                               |      |      |       |
| Controls dialog (useDialog)         | same as FeatureMap dialog while native; no window.alert                                                                                                                                                                                                                                                                                                |      |      |       |
| Scan QR code                        | returns text or `user_declined`                                                                                                                                                                                                                                                                                                                        |      |      |       |
| safeArea (Bot API ≥ 8.0)            | capability `yes`; Session shows source/total insets                                                                                                                                                                                                                                                                                                    |      |      |       |
| viewport                            | capability `yes`; Viewport & fullscreen panel shows width × height in CSS px; height follows visible area on drag/expand (intermediate and settled events); width matches visible width; stable/expanded state stays native                                                                                                                            |      |      |       |
| fullscreen (Bot API < 8.0 vs ≥ 8.0) | below 8.0 the SDK default `false` is not host state; 8.0+ shows explicit state with scope `host-shell` and follows `fullscreenChanged`; true host state wins, while a true browser target remains visible. `request()` / `exit()` use Telegram commands when available and reject on `fullscreenFailed`; otherwise host-first may use browser controls |      |      |       |

---

## VK

### Open

1. Open the VK mini app that points at the playground HTTPS URL.
2. Confirm Session: `platform` is `vk`, `extras.vk.client` is `vk`.

### Checklist

| Action                   | Expected (see mapping)                                                                                                                                                                                                                                                                                                                                                                 | Pass | Fail | Notes |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- | ---- | ----- |
| Session platform         | `vk`                                                                                                                                                                                                                                                                                                                                                                                   |      |      |       |
| extras.vk.client         | `vk`                                                                                                                                                                                                                                                                                                                                                                                   |      |      |       |
| cloudStorage             | capability `yes`; Set/Get/Remove work                                                                                                                                                                                                                                                                                                                                                  |      |      |       |
| storage / secureStorage  | capability `no`                                                                                                                                                                                                                                                                                                                                                                        |      |      |       |
| phone                    | returns `phone` + proof or `user_declined`                                                                                                                                                                                                                                                                                                                                             |      |      |       |
| haptics                  | works when host supports Taptic; rigid/soft mapped                                                                                                                                                                                                                                                                                                                                     |      |      |       |
| qr                       | works when capability `yes`                                                                                                                                                                                                                                                                                                                                                            |      |      |       |
| dialog                   | capability `no`                                                                                                                                                                                                                                                                                                                                                                        |      |      |       |
| fallback mainButton      | Toggle main button shows playground fallback button                                                                                                                                                                                                                                                                                                                                    |      |      |       |
| fallback secondaryButton | Toggle secondary button shows fallback button                                                                                                                                                                                                                                                                                                                                          |      |      |       |
| fallback dialog          | Controls dialog alert shows provider overlay                                                                                                                                                                                                                                                                                                                                           |      |      |       |
| theme                    | follows VK appearance when config events fire                                                                                                                                                                                                                                                                                                                                          |      |      |       |
| safeArea (iOS)           | capability `yes` after inset event; Session total                                                                                                                                                                                                                                                                                                                                      |      |      |       |
| viewport (web)           | capability `yes`; Viewport & fullscreen panel shows width × height in CSS px; matches visible web viewport from `VKWebAppGetConfig` / `VKWebAppUpdateConfig`; browser resize updates where config events fire                                                                                                                                                                          |      |      |       |
| fullscreen               | capability `yes`; host state uses scope `host-placement`; `integration` `fullscreen`/`popup_fullscreen` → true, `content`/`popup` → false, missing/unrecognized → `Unknown`; partial updates preserve the last reading and placement changes follow runtime events. VK has no host command; browser controls may be available, and exit applies only while `document-target` is active |      |      |       |

---

## OK host (still platform `vk`)

### Open

1. Launch the same mini-app from an OK host (`vk_client=ok` or `vk_platform` ending `_ok`).
2. Confirm Session: `platform` is `vk`, `extras.vk.client` is `ok`.

### Checklist

| Action           | Expected (see mapping)                                                                                                                                                                                 | Pass | Fail | Notes |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---- | ---- | ----- |
| Session platform | `vk`                                                                                                                                                                                                   |      |      |       |
| extras.vk.client | `ok`                                                                                                                                                                                                   |      |      |       |
| cloudStorage     | capability `no`                                                                                                                                                                                        |      |      |       |
| phone            | capability `no`                                                                                                                                                                                        |      |      |       |
| theme            | follows system scheme                                                                                                                                                                                  |      |      |       |
| haptics          | `yes` on iOS when host supports Taptic; `no` on Android                                                                                                                                                |      |      |       |
| qr               | same rule as VK (`supports` OpenCodeReader)                                                                                                                                                            |      |      |       |
| viewport         | capability `yes`; Viewport & fullscreen panel shows width × height in CSS px and matches the visible viewport (browser fallback when OK config has no dimensions)                                      |      |      |       |
| fullscreen       | no host reading; state and candidate enter/exit controls use browser `document-target` when available (host-shaped integration events are ignored); unresolved target or unavailable operation rejects |      |      |       |

---

## MAX

### Open

1. Open the MAX mini-app / bot web app pointing at the same HTTPS URL.
2. Note whether the client is mobile (`ios` / `android`) or `desktop` / `web` in Session.

### Checklist

| Action                                   | Expected (see mapping)                                                                                                                                                                                                         | Pass | Fail | Notes |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---- | ---- | ----- |
| Session platform                         | `max`                                                                                                                                                                                                                          |      |      |       |
| storage / secureStorage / haptics        | `yes` on mobile; `no` on desktop/web                                                                                                                                                                                           |      |      |       |
| qr                                       | Scan works (host defaults; MAX may offer file pick)                                                                                                                                                                            |      |      |       |
| phone                                    | returns `phone` + proof fields or `user_declined`                                                                                                                                                                              |      |      |       |
| dialog                                   | capability `no`                                                                                                                                                                                                                |      |      |       |
| native backButton                        | Toggle back button on; press increments; mode `native`                                                                                                                                                                         |      |      |       |
| fallback main/secondary/dialog           | Toggle buttons + Controls dialog use fallback UI                                                                                                                                                                               |      |      |       |
| Haptic impact without vibration fallback | succeeds on mobile with `disableVibrationFallback`                                                                                                                                                                             |      |      |       |
| closingConfirmation                      | present                                                                                                                                                                                                                        |      |      |       |
| viewport                                 | capability `yes`; Viewport & fullscreen panel shows the async snapshot in CSS px and matches the viewport on open; rotate/resize: record whether values update live or only after reload/relaunch (no documented resize event) |      |      |       |
| fullscreen                               | no host reading; state and candidate enter/exit controls use browser `document-target` when available; blocked/missing API shows `Unknown` or `Unsupported`, and unavailable operations reject                                 |      |      |       |

---

## After all hosts

1. Paste each report into the review thread or ticket.
2. Update Known gaps in [mapping.md](mapping.md) for every Fail.
