# Harness and loops

## Gates

`yarn verify` is the only done-gate. In order: lint, format check, build packages, typecheck, unit tests,
docs build, site JS budget (`check:site`), build playground variants, bundle content check, Playwright e2e.
Output is silent when green and verbose when red; never grep failures away.

| Gate                        | Catches                                                                      |
| --------------------------- | ---------------------------------------------------------------------------- |
| `prettier --check`          | Style drift; fix with `yarn format`, never by hand                           |
| `oxlint --deny-warnings`    | Correctness bugs, type-import hygiene, hook dependency rules                 |
| build + `tsc --noEmit`      | Type errors, broken exports and declarations                                 |
| `vitest`                    | Detection, adapter mapping, bridge lifecycle, React hooks, plugin resolution |
| `docs:build` + `check:site` | Docs compile and the first page stays inside its JS preload budget           |
| `check:bundles`             | Platform code leaking into single-platform builds; mock marker present       |
| `playwright` (e2e)          | Built-variant boot, host preview, and mock-host flows in a real browser      |

Add a gate only when a real failure slipped through. Add the matching rule to `AGENTS.md`.

The Pages workflow runs typecheck after `yarn build:packages`, then `yarn pages:build` (which
includes `yarn check:site`). `yarn verify` already builds the docs and runs `check:site`.

## Loop limits

- At most **2** fix attempts per distinct failure cause. A third attempt needs a different approach or human input.
- Done is decided by the external gate and the evaluator, never by the builder's own statement.
- Stop immediately when a file named `AGENT_STOP` exists in the repo root (ignored by git).
- Do not retry the same failing command unchanged. Gather new evidence first (read the error fully, inspect the file, check versions).

## Escalation

Escalate to the human (in Russian, short) when: attempt cap reached; a decision changes
public API or adds a runtime dependency; platform behavior cannot be verified without a real
client; a security question appears. State what was tried, what is known, and the options.

## Safety

- No commit or push without an explicit human request.
- No destructive git commands, no hook skipping, no secrets in the repo.
- Keep the Yarn age gate on; do not install versions younger than 24 hours.
