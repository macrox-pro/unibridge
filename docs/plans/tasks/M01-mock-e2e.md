# Task M01: @unibridge/core/mock + Playwright E2E

State: building
Attempt: 0
Owner roles: planner / builder / evaluator (model tiers, see docs/agents/workflow.md)

## Goal

Add a dev/test mock host (`@unibridge/core/mock`) built on `createBridge()`, wire it into the
playground under `import.meta.env.DEV`, and cover built variants + mock flows with Playwright
inside `yarn verify`.

## Scope

In: `packages/core/src/mock`, playground DEV query `?mock=`, `scripts/check-bundles.mjs` marker,
Playwright harness + specs, CI/Release Chromium install.

Out: Vue playground, real-client checklist, byte-size budgets.

## Acceptance criteria

1. `createMockBridge` uses `createBridge` so `createControls` sees drivers. Evidence: unit tests.
2. Production playground `dist/*` contains no mock marker. Evidence: `yarn check:bundles`.
3. `yarn test:e2e` covers 4 built variants smoke + mock flows. Evidence: Playwright exit 0.
4. `yarn verify` exit 0 including e2e. Evidence: command output.

## Test list

- mock telegram/vk/ok/max/browser feature + driver matrix
- bundle negative marker
- e2e built smoke + e2e mock flows

## Risks and open questions

- Playwright browsers must install in both `ci.yml` and `release.yml`.

## Evaluation log

- Verdict: FAIL (default). Evidence: ...
