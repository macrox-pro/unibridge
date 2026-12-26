# Agent workflow (graph)

The human owner sets a task. Agents plan, build and evaluate it. Each task is a file created from
`docs/plans/task-template.md` and kept in `.agent-runs/plans/` (gitignored). Task files never
enter git or a merge request — owner rule.

## Plan in build order

Write one observable outcome per step. Separate types and FeatureMap, each platform adapter,
framework hooks or composables, providers, each document and the playground. Put each
adapter's tests immediately before its implementation. Give unsupported platforms their
own absence tests. Include pure logic and its tests with the behavior they implement.
Finish with `yarn verify`.

## Independent review

- Trace the change from the caller to the affected package. For bug fixes, check that the
  baseline failed for the reported reason and that the same scenario now passes.
- For each new private function or method, inspect callers against the rules in `AGENTS.md`.
  Ask what would break or become harder to maintain if the body were inline.
  Reject thin wrappers justified only by hypothetical reuse or isolated unit tests.
- Record evidence for each criterion and distinguish untested real-client behavior from
  mock or browser results.

## Task state graph

| State               | Entered when                                          | Exit rule                                        |
| ------------------- | ----------------------------------------------------- | ------------------------------------------------ |
| proposed            | Human writes the goal                                 | Planner produces the plan                        |
| planned             | Plan has scope, acceptance criteria, test list, risks | Builder starts                                   |
| building            | Builder works on one task                             | Builder runs `yarn verify` green, writes handoff |
| evaluating          | Evaluator starts with fresh context                   | Every acceptance criterion has evidence          |
| failed              | Evaluator rejects (default verdict)                   | Apply the per-cause retry limit in the harness   |
| blocked / escalated | Attempt cap reached or missing decision               | Human decision recorded in the task file         |
| done                | Evaluator passes and `yarn verify` exits 0            | Clean up after merge or human acceptance         |

The default evaluator verdict is FAIL. It passes only with evidence per criterion.

## Task file cleanup

After a plan (or a single task) is implemented, `yarn verify` is green, and the change is
merged (or the human accepts it), **delete** the corresponding task file from
`.agent-runs/plans/`. Task files are working state, not repository content: they must never be
committed. Durable history lives in git, `PROGRESS.md`, ROADMAP Done sections, and ADRs.

## Roles and model tiers

Model names change quickly. The repo defines tiers; the human maps tiers to models.

| Role       | Tier                                                              | Reads                                            | Writes                                       |
| ---------- | ----------------------------------------------------------------- | ------------------------------------------------ | -------------------------------------------- |
| Planner    | Strongest reasoning model                                         | CONCEPTION, ARCHITECTURE, ROADMAP, platform docs | Task file: scope, criteria, test list, risks |
| Builder    | Fast, strong coding model                                         | Task file, relevant source                       | Code, tests, `PROGRESS.md`                   |
| Evaluator  | Strong model from a different family when possible, fresh context | Task file, diff, `yarn verify` output            | Verdict and evidence in the task file        |
| Researcher | Fast model with web access                                        | Platform docs, changelogs                        | `docs/platforms/*` updates with source links |

Rules:

- The builder never evaluates its own work. The evaluator never edits code.
- Planner output is a contract: the builder may not widen scope. A needed change goes back to the planner.
- Use the strongest tier for ambiguous design and review, the fast tier for well-specified edits.
- Parallel builders need separate git worktrees and disjoint file sets.

## Handoff

Each session ends by updating `PROGRESS.md`: what changed, what is verified, what is next,
open questions. A new session starts by reading `AGENTS.md`, `PROGRESS.md` and its task file,
not by relying on chat history.
