# AGENTS.md

unibridge: one bridge API for mini-apps on Telegram, VK (including OK) and MAX, extensible to more
platforms. Packages: `@unibridge/core`, `@unibridge/react`, `@unibridge/vue`,
`@unibridge/signed-payload`. Vite only.

Keep this file short. Add a rule only after an agent failed without it; delete rules that
no longer prevent a failure. Details live in the documents listed under "Read next".

## Language rules (hard)

- Every document, plan, code comment, commit message and PR text is written in **English**.
- Talk to the human owner in **Russian** only. Never write Russian into the repository.

## Commands

Use Yarn 4 through Corepack. Dependencies live in `node_modules/` (`nodeLinker: node-modules`).

| Command                                    | Purpose                                                                                                                                                         |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `yarn install`                             | Install (no PnP)                                                                                                                                                |
| `yarn verify`                              | The single done-gate: lint, format check, build packages, typecheck, test, docs build, site JS budget, build playground variants, check bundles, Playwright e2e |
| `yarn format`                              | Prettier write; run it before `yarn verify` (the gate only checks)                                                                                              |
| `yarn test`                                | Vitest against sources (no build needed)                                                                                                                        |
| `yarn build:packages`                      | Build core, react, vue, signed-payload                                                                                                                          |
| `yarn workspace @unibridge/playground dev` | Manual check in a browser                                                                                                                                       |

If Corepack fails with a permission error, run it with `COREPACK_HOME=/tmp/corepack COREPACK_ENABLE_DOWNLOAD_PROMPT=0`.

## Definition of done

A task is done only when `yarn verify` exits 0 and every acceptance criterion in the task
file has evidence (test name or command output). "It should work" is not evidence.
Passing output is silent; read failures completely before changing code.

## Architecture rules

- `@unibridge/core` has no React and no DOM-framework code. `@unibridge/react` depends only on the public API of core.
- Universal types (`packages/core/src/types.ts`) describe concepts that exist on at least two platforms. Platform-only things go through `bridge.nativeOf(id)` (or untyped `bridge.native()`). Exception: `FeatureMap.dialog` is Telegram-only; other hosts share the dialog surface through `createControls` fallbacks (see ADR 0007 and `types.ts`).
- A missing feature is `undefined` (`bridge.feature(name)`), never a silent no-op and never a thrown error. `bridge.require(name)` is the throwing variant.
- Every platform adapter lives in `platforms/<id>.adapter.ts` and is loaded only through a dynamic `import()` in `platforms/<id>.ts`. Never import an adapter statically. (Exempted default: the browser fallback adapter in `platforms/browser.ts` is statically imported — see ADR 0008.) This keeps single-platform builds small.
- Compile-time flags `__UNIBRIDGE_<ID>__` are read only in `platforms/index.ts`.
- The docs theme (`docs/.vitepress/`) loads anything heavier than the theme itself with a dynamic `import()`. `yarn check:site` fails the Pages build when the first page exceeds its JS preload budget.
- Do not add runtime dependencies without an ADR in `docs/decisions/`.
- Do not use `any`. Do not use `console` in library code.
- Keep method, type, and variable names short and precise: prefer clear, idiomatic names without redundant prefixes or verbose qualifiers. Follow modern best practices (immutable snapshots, composition/IoC, native platform/framework primitives).

## Versions and supply chain

- Use the latest stable releases. TypeScript must be compatible with the installed Vite (check Vite's peer range before upgrading either).
- Yarn's `npmMinimalAgeGate` is pinned to `1d` in `.yarnrc.yml` (24 hours). Keep it enabled. When a fresh version is blocked, pin the newest version older than a day.
- Declarations come from `tsc --emitDeclarationOnly`. TypeScript 7 ships without the JavaScript Compiler API that `vite-plugin-dts` / `unplugin-dts` used; later `unplugin-dts` can fall back to `@typescript/typescript6`. This repo keeps one compiler (`tsc`) — see ADR 0003.

## Working loop (summary)

1. Read the task file and `PROGRESS.md`. Task files are created from `docs/plans/task-template.md`
   and live in `.agent-runs/plans/` (gitignored). They never enter git or a merge request — owner rule.
2. Work on exactly one task. Write or update tests first for behavior changes.
3. Run `yarn verify`. Fix and re-run, at most twice per failure cause.
4. If still failing after two attempts, stop, record the blocker in `PROGRESS.md`, and escalate to the human.
5. If a file named `AGENT_STOP` exists at the repo root, stop immediately.
6. Update `PROGRESS.md` before ending the session.
7. After the plan/task is validated and merged (or accepted), delete its task file from
   `.agent-runs/plans/`. Do not keep finished task stubs.

Never commit or push unless the human asked. Never skip hooks or verification.

## Planning

A plan's todos are the build order. Each todo is one step and one outcome.

- Types and `FeatureMap` are their own todo.
- Each pure helper is its own todo and includes that helper's tests.
- Each platform adapter is its own todo. Its tests are the next todo. A missing feature on a
  platform is a test todo, not folded into another adapter.
- The React hook and the provider are separate todos when both change.
- Each doc file is its own todo.
- The playground is its own todo.
- `yarn verify` is its own last todo.
- Do not put two platforms in one todo. Do not put docs or the playground in the same todo as
  library code.

## Read next

- `CONCEPTION.md`: what the product is and why.
- `ARCHITECTURE.md`: how it is built; module map; build variants.
- `docs/agents/workflow.md`: roles, task states, model routing.
- `docs/agents/harness.md`: gates, loop limits, escalation.
- `docs/platforms/mapping.md`: per-platform capability matrix and API mapping.
- `docs/platforms/methods.md`: universal vs options vs `nativeOf`, plus per-platform inventories.
- `docs/platforms/manual-verification.md`: human checklist via playground in real clients.
- `docs/platforms/signed-payload.md`: backend recipes to verify `launch.signedPayload`.
- `docs/architecture/fallback-providers.md`: host chrome headless controllers, React/Vue fallback slots, layered safe-area.
- `docs/plans/ROADMAP.md`: ordered backlog. `docs/decisions/`: ADRs.
