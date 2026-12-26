# Task <id>: <title>

State: proposed | planned | building | evaluating | failed | blocked | escalated | done
Fix attempts by cause: none
Owner roles: planner / builder / evaluator (model tiers, see docs/agents/workflow.md)

## Goal

One paragraph in the owner's terms.

## Scope

In: ...
Out: ...

## Acceptance criteria

1. Criterion, observable and checkable. Evidence: <test name | command output>
2. ...

## Build order

List outcomes in dependency order (see `docs/agents/workflow.md`). End with `yarn verify`.

## Test list

- ...

## Risks and open questions

- ...

## Review evidence

Record relevant baseline and final results. For new private helpers, identify actual
callers or explain the concrete reason for keeping a single-use function.

## Evaluation log

- Verdict: FAIL (default). Evidence: ...

After merge/acceptance with `yarn verify` green, delete this file (see
`docs/agents/workflow.md` → Task file cleanup).
