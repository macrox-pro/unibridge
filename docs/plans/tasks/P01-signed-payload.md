# Task P01: @unibridge/signed-payload package

State: done
Attempt: 1
Owner roles: planner / builder / evaluator (model tiers, see docs/agents/workflow.md)

## Goal

Lift `examples/verify-signed-payload/` into a published Node package `@unibridge/signed-payload`
with zero runtime dependencies, version-locked with core/react/vue.

## Scope

In: `packages/signed-payload`, docs updates, release wiring, remove example project.

Out: Core re-export, browser bundle.

## Acceptance criteria

1. Package builds with `tsc` and exports `verifySignedPayload`. Evidence: `yarn build:packages`.
2. Existing tests move and pass under `@vitest-environment node`. Evidence: Vitest.
3. Example directory and `typecheck:examples` removed. Evidence: files gone; `yarn verify` exit 0.
4. Release tag check and `release.yml` include the package. Evidence: file contents.

## Test list

- Moved verify-signed-payload tests (all cases)

## Risks and open questions

- Human must create npm package + Trusted Publisher before first joint tag that includes it.

## Evaluation log

- Verdict: PASS. Evidence: `yarn verify` exit 0 (162 unit + 8 e2e); package builds via
  `tsc`; example removed; release tag check and `release.yml` include the package.
