# AGENTS.md

unibridge: one bridge API for mini-apps on Telegram, VK (including OK) and MAX, extensible to more
platforms. Packages: `@unibridge/core`, `@unibridge/react`, `@unibridge/vue`,
`@unibridge/signed-payload`. Vite only.

Keep this file short. Add a rule only after an agent failed without it; delete rules that
no longer prevent a failure. Details live in the documents listed under "Read next".

## Language rules (hard)

- Every document, plan, code comment, commit message and PR text is written in **English**.
- Talk to the human owner in **Russian** only. Never write Russian into the repository.

## Working loop

1. Check for root `AGENT_STOP` before work and between steps. Stop immediately if present.
2. Read `PROGRESS.md`, inspect `git status --short`, and preserve unrelated edits. Use
   `docs/plans/task-template.md` for the task in `.agent-runs/plans/`. Keep plans out of Git and PRs.
3. Follow `docs/agents/workflow.md` for planning, independent review, handoff and cleanup.
   Stay within one task. Confirm public API or runtime dependency decisions with the owner.
4. For behavior changes, write tests first. For fixes, reproduce the reported failure with
   the same test before and after the change. Run focused tests while iterating.
5. Run `yarn format` before `yarn verify`. Completion requires exit 0 and independent evidence
   per criterion. Follow `docs/agents/harness.md` for commands, retry limits and escalation.

Never skip hooks or verification. Never commit or push without an explicit request.

## Functions and methods

- Before extracting a private helper, inspect existing implementations and count distinct
  production call sites. Tests and repeated execution of one call site do not count as reuse.
- Inline single-use logic. Use a local constant when the same result is needed again in scope.
  Keep simple property reads, defaults and forwarding calls inline even in a few places.
  Extract a trivial expression only when many independent callers share a rule that must
  change together. Two similar expressions alone do not justify a helper.
- Share nontrivial rules across actual callers in the narrowest common module. For example,
  storage operations share key validation in `packages/core/src/storage.ts`.
- A single-use function needs a concrete reason, such as a distinct algorithm (UTF-8 size
  calculation with a fallback) or a callback whose identity must survive renders.
  Preserve public contracts, lazy imports and subscription cleanup when inlining.
- Use short, precise names. Avoid speculative utilities and wrappers around native APIs.

## Architecture rules

- `@unibridge/core` stays framework-independent. React and Vue bindings consume only public core exports.
- Keep Node verification in `@unibridge/signed-payload` out of browser bundles. Keep that package free of runtime dependencies.
- For shared behavior changes, check both React hooks and Vue composables for initial state, updates and disposal.
- Universal types (`packages/core/src/types.ts`) describe concepts that exist on at least two platforms. Platform-only things go through `bridge.nativeOf(id)` (or untyped `bridge.native()`). Exception: `FeatureMap.dialog` is Telegram-only; other hosts share the dialog surface through `createControls` fallbacks (see ADR 0007 and `types.ts`).
- When designing cross-platform capabilities, treat semantic differences as inputs to a source-aware contract: compare platform/library patterns and propose an implementable fallback/unknown model before recommending deferral; ask the owner only about unresolved public-contract choices.
- A missing feature is `undefined` (`bridge.feature(name)`), never a silent no-op and never a thrown error. `bridge.require(name)` is the throwing variant.
- Every platform adapter lives in `platforms/<id>.adapter.ts` and is loaded only through a dynamic `import()` in `platforms/<id>.ts`. Never import an adapter statically. (Exempted default: the browser fallback adapter in `platforms/browser.ts` is statically imported — see ADR 0008.) This keeps single-platform builds small.
- Compile-time flags `__UNIBRIDGE_<ID>__` are read only in `platforms/index.ts`.
- The docs theme (`docs/.vitepress/`) loads anything heavier than the theme itself with a dynamic `import()`. `yarn check:site` fails the Pages build when the first page exceeds its JS preload budget.
- Published `docs/` pages are for library consumers: do not link to or name repository-only ADRs, plans, agent/progress files, or implementation sources. Explain public behavior and link to published guide/API pages.
- Do not add runtime dependencies without an ADR in `docs/decisions/`.
- Do not use `any`. Do not use `console` in library code.

## Versions and supply chain

- Use the latest stable releases. TypeScript must be compatible with the installed Vite (check Vite's peer range before upgrading either).
- Yarn's `npmMinimalAgeGate` is pinned to `1d` in `.yarnrc.yml` (24 hours). Keep it enabled. When a fresh version is blocked, pin the newest version older than a day.
- Declarations come from `tsc --emitDeclarationOnly`. TypeScript 7 ships without the JavaScript Compiler API that `vite-plugin-dts` / `unplugin-dts` used; later `unplugin-dts` can fall back to `@typescript/typescript6`. This repo keeps one compiler (`tsc`) — see ADR 0003.

## Read next

- `CONCEPTION.md`: what the product is and why.
- `ARCHITECTURE.md`: how it is built; module map; build variants.
- `docs/platforms/mapping.md`: per-platform capability matrix and API mapping.
- `docs/platforms/methods.md`: universal vs options vs `nativeOf`, plus per-platform inventories.
- `docs/platforms/manual-verification.md`: human checklist via playground in real clients.
- `docs/platforms/signed-payload.md`: backend recipes to verify `launch.signedPayload`.
- `docs/architecture/fallback-providers.md`: host chrome headless controllers, React/Vue fallback slots, layered safe-area.
- `docs/plans/ROADMAP.md`: ordered backlog. `docs/decisions/`: ADRs.
