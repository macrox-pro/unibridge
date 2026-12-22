# ADR 0003: Declarations emitted by tsc

Status: accepted

Context: TypeScript 7 is the native compiler used with Vite 8 in this repo. TypeScript 7.0
ships without the JavaScript Compiler API
([announcement](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/)).
`vite-plugin-dts` is backed by `unplugin-dts`. Releases before `unplugin-dts` 1.1.2 needed
that API. Version 1.1.2 can fall back to `@typescript/typescript6`
([changelog](https://github.com/qmhc/unplugin-dts/blob/main/packages/unplugin-dts/CHANGELOG.md)).

Decision: Vite builds JS in library mode; `tsc --emitDeclarationOnly -p tsconfig.build.json`
writes `dist/types`. Package `exports` map `types` to `dist/types/*`. The build stays on one
compiler and does not depend on the TypeScript 6 shim.

Consequences: Dependents typecheck against built output, so builds run before typechecks
(`yarn verify`).
