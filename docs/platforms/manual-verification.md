# Manual verification in real clients

Use one playground URL as the mini-app on every host. Do not create a separate app per
platform. Expected behaviour comes from [mapping.md](mapping.md); this document only says
what to open, what to press, and how to report.

The playground console is `apps/playground` (Session, Capabilities, Actions, Result log).

## Prepare once

1. Build or serve the playground:
   - Dev: `yarn workspace @unibridge/playground dev`, then expose it with an HTTPS tunnel
     (for example Cloudflare Tunnel or ngrok). Mini-app hosts reject plain `http://localhost`.
   - Or: `yarn workspace @unibridge/playground build` and host `apps/playground/dist/all` on HTTPS.
2. In each platform cabinet (Telegram bot, VK mini app, OK launch of that app, MAX bot/app),
   set the **same HTTPS URL** as the mini-app entry.
3. Never put bot tokens, app secrets, or signing keys in this repository.
4. Keep [mapping.md](mapping.md) open while you fill Pass / Fail.

## Report template

After each host, copy:

- Date and time in **Europe/Moscow**
- Host: Telegram | VK | OK | MAX
- Device OS and client version (from Session)
- Session JSON (Copy launch JSON)
- Result log (Copy log)
- Checklist table with Pass / Fail / Notes

**Privacy:** `Request phone` may send the number to the bot (Telegram) or return it with a
proof (VK / MAX). Use a test account. QR and dialogs trigger real permission UI.

If something fails, add a dated note under Known gaps in [mapping.md](mapping.md) and a line
in `PROGRESS.md`. Attach the Session JSON and Result log.

---

## Telegram

### Open

1. Open the mini-app from the bot (Menu Button or `/start` web app link).
2. Pass a test start parameter in the deep link (`startapp` / `startattach` as documented by
   Telegram) and confirm `launch.startParam` in Session matches it.

### Checklist

| Action                           | Expected (see mapping)                                                            | Pass | Fail | Notes |
| -------------------------------- | --------------------------------------------------------------------------------- | ---- | ---- | ----- |
| Session platform                 | `telegram`                                                                        |      |      |       |
| startParam                       | equals deep-link value                                                            |      |      |       |
| Capabilities                     | storage / cloudStorage / secureStorage / dialog / qr / phone per Bot API version  |      |      |       |
| Ready                            | `[ok] lifecycle.ready`                                                            |      |      |       |
| Open link                        | opens HTTPS page                                                                  |      |      |       |
| Open with tryInstantView         | does not throw; Instant View when client supports it                              |      |      |       |
| Haptics                          | impact / notification / selection succeed on supported clients                    |      |      |       |
| Back button                      | press increments counter                                                          |      |      |       |
| mainButton (native)              | Toggle mainButton shows Telegram MainButton; rename updates label without flicker |      |      |       |
| secondaryButton (Bot API ≥ 7.10) | Toggle secondaryButton shows SecondaryButton; below 7.10 uses fallback slot       |      |      |       |
| Closing confirmation             | enable then try close (prompt when supported)                                     |      |      |       |
| storage Set/Get/Remove           | works when capability `yes` (Bot API ≥ 9.0)                                       |      |      |       |
| cloudStorage Set/Get/Remove      | works when capability `yes` (Bot API ≥ 6.9)                                       |      |      |       |
| secureStorage Set/Get/Remove     | works when capability `yes` (Bot API ≥ 9.0)                                       |      |      |       |
| Request phone                    | resolves `{}` or `[err user_declined]` (number goes to the bot)                   |      |      |       |
| Dialog alert / confirm / show    | native UI; confirm false is not an error                                          |      |      |       |
| Controls dialog (useDialog)      | same as FeatureMap dialog while native; no window.alert                           |      |      |       |
| QR scan                          | returns text or `user_declined`                                                   |      |      |       |
| safeArea (Bot API ≥ 8.0)         | capability `yes`; Session shows source/total insets                               |      |      |       |

---

## VK

### Open

1. Open the VK mini app that points at the playground HTTPS URL.
2. Confirm Session: `platform` is `vk`, `extras.vk.client` is `vk`.

### Checklist

| Action                   | Expected (see mapping)                             | Pass | Fail | Notes |
| ------------------------ | -------------------------------------------------- | ---- | ---- | ----- |
| Session platform         | `vk`                                               |      |      |       |
| extras.vk.client         | `vk`                                               |      |      |       |
| cloudStorage             | capability `yes`; Set/Get/Remove work              |      |      |       |
| storage / secureStorage  | capability `no`                                    |      |      |       |
| phone                    | returns `phone` + proof or `user_declined`         |      |      |       |
| haptics                  | works when host supports Taptic; rigid/soft mapped |      |      |       |
| qr                       | works when capability `yes`                        |      |      |       |
| dialog                   | capability `no`                                    |      |      |       |
| fallback mainButton      | Toggle mainButton shows playground fallback button |      |      |       |
| fallback secondaryButton | Toggle secondaryButton shows fallback button       |      |      |       |
| fallback dialog          | Controls dialog alert shows provider overlay       |      |      |       |
| theme                    | follows VK appearance when config events fire      |      |      |       |
| safeArea (iOS)           | capability `yes` after inset event; Session total  |      |      |       |

---

## OK host (still platform `vk`)

### Open

1. Launch the same mini-app from an OK host (`vk_client=ok` or `vk_platform` ending `_ok`).
2. Confirm Session: `platform` is `vk`, `extras.vk.client` is `ok`.

### Checklist

| Action           | Expected (see mapping)                                  | Pass | Fail | Notes |
| ---------------- | ------------------------------------------------------- | ---- | ---- | ----- |
| Session platform | `vk`                                                    |      |      |       |
| extras.vk.client | `ok`                                                    |      |      |       |
| cloudStorage     | capability `no`                                         |      |      |       |
| phone            | capability `no`                                         |      |      |       |
| theme            | follows system scheme                                   |      |      |       |
| haptics          | `yes` on iOS when host supports Taptic; `no` on Android |      |      |       |
| qr               | same rule as VK (`supports` OpenCodeReader)             |      |      |       |

---

## MAX

### Open

1. Open the MAX mini-app / bot web app pointing at the same HTTPS URL.
2. Note whether the client is mobile (`ios` / `android`) or `desktop` / `web` in Session.

### Checklist

| Action                            | Expected (see mapping)                                 | Pass | Fail | Notes |
| --------------------------------- | ------------------------------------------------------ | ---- | ---- | ----- |
| Session platform                  | `max`                                                  |      |      |       |
| storage / secureStorage / haptics | `yes` on mobile; `no` on desktop/web                   |      |      |       |
| qr                                | Scan works; camera-only option uses `fileSelect=false` |      |      |       |
| phone                             | returns `phone` + proof fields or `user_declined`      |      |      |       |
| dialog                            | capability `no`                                        |      |      |       |
| native backButton                 | press increments counter; mode `native` in Session     |      |      |       |
| fallback main/secondary/dialog    | Toggle buttons + Controls dialog use fallback UI       |      |      |       |
| Haptic impact (MAX fallback)      | succeeds on mobile with `disableVibrationFallback`     |      |      |       |
| closingConfirmation               | present                                                |      |      |       |

---

## After all hosts

1. Paste each report into the review thread or ticket.
2. Update Known gaps in [mapping.md](mapping.md) for every Fail.
3. Add a `PROGRESS.md` entry with the date and which hosts passed.
