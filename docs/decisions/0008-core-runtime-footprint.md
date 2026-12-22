# ADR 0008: Core runtime footprint

Status: accepted

Context: the 2026-12-20 audit flagged two rule-vs-reality gaps in `@unibridge/core`. First,
AGENTS.md forbids runtime dependencies without an ADR, and `@vkontakte/vk-bridge` ships as one —
with no ADR explaining it. Second, the adapter rule says adapters load only through a dynamic
`import()`, while the browser fallback adapter is statically imported from `bridge.ts`.

Decision:

- **Keep `@vkontakte/vk-bridge` as the single runtime dependency of `@unibridge/core`.** VK
  Bridge has no canonical SDK script URL to inject (unlike `telegram.org/js/telegram-web-app.js`
  and `st.max.ru/js/max-web-app.js`); it is distributed as a package. The import lives only in
  the lazy VK adapter chunk, so Telegram/MAX/browser builds never load it.
- **Telegram and MAX keep the script-injection path** (`ensureSdk` in `utils.ts`) with
  overridable or disableable URLs (`sdkUrls: { telegram: false }`).
- **The browser fallback adapter stays statically imported** (`platforms/browser.ts`). It is the
  synchronous default behind `fallback: true`, talks to no SDK, and an async boundary would
  complicate `createBridge`. There is no `__UNIBRIDGE_BROWSER__` compile-time flag: the browser
  adapter stays in every single-platform bundle. `fallback: false` only skips using it at
  runtime when no mini-app host matches. This is the documented exception to the adapter rule in
  AGENTS.md.

Consequences:

- `@unibridge/core` ships exactly one runtime dependency until VK publishes a script build;
  revisiting that switch is cheap because the VK adapter is lazy.
- AGENTS.md carries the browser-fallback exemption inline, so future audits do not re-flag it.
