# ADR 0003: Declarations emitted by tsc

Status: accepted

Context: TypeScript 7 (native compiler) is current and compatible with Vite 8. `vite-plugin-dts`
does not support it.

Decision: Vite builds JS in library mode; `tsc --emitDeclarationOnly -p tsconfig.build.json` writes
`dist/types`. Package `exports` map `types` to `dist/types/*`.

Consequences: Dependents typecheck against built output, so builds run before typechecks (`yarn verify`).
