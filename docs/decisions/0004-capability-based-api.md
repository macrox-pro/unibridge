# ADR 0004: Capability-based API instead of a lowest common denominator

Status: accepted

Context: Platforms differ widely (VK has no back button; Telegram delivers phone numbers to the bot only).

Decision: Expose a `FeatureMap`. A missing capability is `undefined`; `require()` throws
`unsupported_feature`. Platform-only APIs stay behind `bridge.nativeOf(id)` (built-in
`NativeMap` values are `unknown`) or untyped `bridge.native()`. Applications can extend
`FeatureMap` through module augmentation.

Consequences: Callers handle absence explicitly. The universal surface grows with concepts
present on at least two platforms. Recorded exception: `FeatureMap.dialog` is Telegram-only;
other hosts share a dialog surface through `createControls` fallbacks (ADR 0007).
