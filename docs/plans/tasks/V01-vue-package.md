# Task V01: @unibridge/vue parity

State: building
Attempt: 0
Owner roles: planner / builder / evaluator (model tiers, see docs/agents/workflow.md)

## Goal

Ship `@unibridge/vue` with the same public contract as `@unibridge/react` on the existing
`createControls` / bridge stores: plugin + provider, composables, ControlSlot, tests, and
release wiring. No core behavior change.

## Scope

In:

- `packages/vue` (pure `.ts`, `defineComponent` + `h`, peer `vue` ^3.5, version `0.1.1`)
- Injection keys, `createUnibridge()`, `<UnibridgeProvider>`, composables, `<ControlSlot>`
- Vitest + `@vue/test-utils` coverage of control / safe-area invariants
- Root build, tag check, release workflow, READMEs, ARCHITECTURE, ROADMAP
- Fix `#main-button` typo in `docs/architecture/fallback-providers.md`

Out:

- Vue playground app
- Core API changes
- Mock host / Playwright / signed-payload package (later stages)

## Acceptance criteria

1. `@unibridge/vue` builds with `vite build && tsc -p tsconfig.build.json` and is included in
   `yarn build:packages`. Evidence: `yarn build:packages` exit 0.
2. Public API matches the plan signatures (`useBridge`, state + control composables,
   `ControlSlot`, plugin + provider). Evidence: package `src/index.ts` exports + typecheck.
3. Pending / native modes render no fallback UI; ControlSlot suppresses provider fallback;
   LIFO buttons / back; FIFO dialog; missing dialog renderer → `unsupported_feature`.
   Evidence: named Vitest cases in `packages/vue/src/*.test.ts`.
4. `yarn verify` exit 0. Evidence: command output.
5. `scripts/check-release-tag.mjs` and `release.yml` include `@unibridge/vue`.
   Evidence: file contents.

## Test list

- plugin provides keys; provider creates bridge + controls
- provider fallbacks only in fallback mode without active slot
- ControlSlot suppresses provider duplicate
- ControlSlot null when pending/native/inactive
- useMainButton / useSecondaryButton update without re-acquire flicker
- useBackButton LIFO restore
- useDialog FIFO + missing renderer error
- useSafeArea override → host → css-env precedence; SSR without window

## Risks and open questions

- TypeScript 7: avoid `vue-tsc` / SFC (locked: pure `.ts`).
- Dialog fallback requires `registerRenderer()` on provider slot / ControlSlot.

## Evaluation log

- Verdict: FAIL (default). Evidence: ...
