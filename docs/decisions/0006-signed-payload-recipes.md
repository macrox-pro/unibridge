# ADR 0006: Signed payload recipes in examples/

Status: accepted

Context: Client-side `launch.user` is never trusted. Each host exposes a raw signed string
(`telegram-init-data`, `max-init-data`, `vk-launch-params`). Roadmap asked for documented
verification recipes before a dedicated package.

Decision:

- Keep verification on the server. Ship an executable recipe under
  `examples/verify-signed-payload/` using `node:crypto`.
- Do not export the recipe from `@unibridge/core` (client bridge, no Node crypto in the
  browser bundle) and do not publish a package in this slice.
- Document the steps in `docs/platforms/signed-payload.md` so they match the tests.

Consequences: Apps can copy the example into a backend. A future `@unibridge/verify` (or
similar) package can lift the same algorithms without changing the client contract.

## Update (2026-12-14)

The recipe was promoted to `@unibridge/signed-payload` (`packages/signed-payload`). The
example directory was removed. Core still does not re-export verification.
