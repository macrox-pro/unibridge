# Agent workflow (graph)

The human owner sets a task. Agents plan, build and evaluate it. Each task is a file in
`docs/plans/tasks/<id>-<slug>.md` created from `docs/plans/task-template.md`.

## Task state graph

```
proposed -> planned -> building -> evaluating -> done
                ^          |            |
                |          v            v
                +------ blocked <--- failed (attempt < 2)
                           |
                           v
                      escalated (human decides)
```

| State               | Entered when                                           | Exit rule                                          |
| ------------------- | ------------------------------------------------------ | -------------------------------------------------- |
| proposed            | Human writes the goal                                  | Planner produces the plan                          |
| planned             | Plan has scope, acceptance criteria, test list, risks  | Builder starts                                     |
| building            | Builder works on one task                              | Builder runs `yarn verify` green, writes handoff   |
| evaluating          | Evaluator starts with fresh context                    | Every acceptance criterion has evidence            |
| failed              | Evaluator rejects (default verdict)                    | Back to building, attempt +1                       |
| blocked / escalated | Attempt cap reached, missing decision, or `AGENT_STOP` | Human decision recorded in the task file           |
| done                | Evaluator passes and `yarn verify` exits 0             | Human merges or commits; then delete the task file |

The default evaluator verdict is FAIL. It passes only with evidence per criterion.

## Task file cleanup

After a plan (or a single task) is implemented, `yarn verify` is green, and the change is
merged (or the human accepts it), **delete** the corresponding `docs/plans/tasks/<id>-*.md`
files in the same follow-up commit. Durable history lives in git, `PROGRESS.md`, ROADMAP
Done sections, and ADRs — not in finished task files. Do not leave `State: done` stubs in
the tree.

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
