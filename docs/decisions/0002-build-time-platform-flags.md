# ADR 0002: Compile-time platform flags with lazy adapters

Status: accepted

Context: Single-platform bundles must not contain other platforms' code, while all-in-one
stays the default.

Decision: A Vite plugin defines `__UNIBRIDGE_<ID>__` booleans. `getBuiltinPlatforms()` guards
each platform with `typeof flag === 'undefined' || flag`. Adapters are reached only through
dynamic `import()` in the platform definition, so dead-code elimination removes the chunk.
An undefined flag means enabled.

Alternatives rejected: separate entry points per platform (breaks the shared default and
multiplies the API surface); runtime-only lazy loading (still ships the chunks).

Consequences: Verified by `yarn check:bundles`. OK is part of the VK adapter, not a separate flag.
