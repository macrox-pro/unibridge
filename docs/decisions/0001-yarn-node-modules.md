# ADR 0001: Yarn 4 with the node-modules linker

Status: accepted

Context: Yarn 4 defaults to Plug'n'Play, which has no `node_modules/`. Tooling around Vite,
Vitest and editors is smoother with a real `node_modules/`, and the owner requires it.

Decision: Use Yarn 4 via Corepack (`packageManager` field) with `nodeLinker: node-modules`,
`enableGlobalCache: false`. Keep `npmMinimalAgeGate` (24 h) enabled as supply-chain protection.
Workspace scripts call top-level binaries through `yarn run -T`.

Consequences: Larger install than PnP. Fresh package releases may be quarantined; pin an older version.
