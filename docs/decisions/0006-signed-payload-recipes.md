# ADR 0006: Signed payload verification package

Status: accepted

Context: Client-side `launch.user` is never trusted. Each host exposes a raw signed string
(`telegram-init-data`, `max-init-data`, `vk-launch-params`). Verification belongs on the
server. Core must not pull `node:crypto` into a browser bundle.

Decision:

- Keep verification on the server.
- Publish `@unibridge/signed-payload` (`packages/signed-payload`) with
  `verifySignedPayload`. Do not export it from `@unibridge/core`.
- Document the steps in `docs/platforms/signed-payload.md` so they match the tests.

Consequences: Backends depend on the Node-only package. The client contract stays
`launch.signedPayload`. An earlier recipe under `examples/verify-signed-payload/` was
removed when the package shipped (2026-12-14).
