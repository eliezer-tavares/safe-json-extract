# Changelog

All notable changes to **safe-json-extract** will be documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.0.0/)
and this project uses Semantic Versioning.

---

## [Unreleased]

### Added

- Streaming support (v2.0.0 roadmap): `createJsonStreamParser`,
  `parseJsonStream` and `collectJsonStream`. Chunks may cut the text
  anywhere — inside strings, numbers, literals or nested structures —
  and partial results are stable: a field or element is only reported
  once its value is complete, so partials never need retraction.
  Sources: `ReadableStream`, async iterables, sync iterables, a single
  string or bytes; byte chunks split inside a UTF-8 character are
  reassembled with `TextDecoder`. Multiple structures in one stream
  each emit a `complete` event; a truncated stream is recovered at
  `end()`. Options: `emitPartial`, `maxBufferSize`, and `onEvent` on
  `collectJsonStream`
- TypeScript definitions and ESM named exports for the streaming API;
  22 new tests (86 total)
- ADR-004 recording the streaming design and the stable-partial rule

### Changed

- 15 exported functions (the original 12 unchanged); version bumped to
  2.0.0 for the streaming major, per the roadmap. No breaking change to
  the 1.x API

---

## [1.3.0] - 2026-12-23

### Added

- TypeScript type definitions (`index.d.ts`) for all 12 functions, with generics for the extraction and parsing results
- ES module entry point (`src/index.mjs`) with named exports, alongside the existing CommonJS entry; `exports` map declares `types`, `import` and `require`
- Automated npm publishing: publishing a GitHub release runs the tests and publishes to npm via Trusted Publishing (OIDC), with provenance and no stored token

### Changed

- Roadmap updated: v1.2.0 marked shipped and published, v1.3.0 added, release process now describes the automated flow
- README runtime claim narrowed to what CI proves (Node.js >= 18); Bun, Deno and browser parity remains a v2.0.0 roadmap item

---

## [1.2.0] - 2026-12-21

### Added

- String-aware scanner shared by extraction, repair and recovery: braces and brackets inside strings no longer affect nesting, and an invalid candidate no longer blocks a later valid one
- Token-level `repairJson`: single-quoted strings with escapes (apostrophes inside double-quoted text survive), unquoted and hyphenated keys, `//` and `/* */` comments outside strings, Python-style literals (`True`, `False`, `None`), raw control characters escaped
- Truncation recovery v2: cut-off string values are closed, arrays and objects close in stack order, a final incomplete field or element is discarded, mismatched closers are fixed
- Partial reconstruction and nested recovery: complete fields and elements are salvaged from an otherwise unparseable structure, recursively, so one broken element does not take its neighbours down
- Recursive `normalizeJson`, including objects inside arrays, with a declared collision rule: first key wins the normalised name, later colliding keys are preserved with a numeric suffix (`name_2`, `name_3`, ...)
- Public edge-case corpus (`test/fixtures/llm-outputs.json`) as the acceptance suite for every release, plus adversarial tests; 64 tests in total
- API reference for all 12 functions in `docs/api.md`, with JSDoc on every exported function
- `.gitattributes` enforcing LF line endings across platforms (prevents CRLF/LF churn between Windows and Linux)

### Changed

- `parseLLMResponse` also extracts and repairs top-level arrays; whichever structure opens first wins
- Documentation restructured: `docs/roadmap.md` is now the single source of truth for versions, and the README shows only a summary table linked to it
- Historical planning document moved from `docs/v1.1.md` to `docs/releases/v1.1-plan.md`
- README rewritten: proper CI badge (linked to the Actions page), npm/license/Node badges, full API reference covering all 12 exported functions, and a table of contents

### Fixed

- `extractCodeBlock` fence regex matched a single backtick, leaving stray backticks in the returned content
- CI workflow: corrected invalid YAML indentation in `.github/workflows/ci.yml` that made every run fail before any job could execute (runs #1–#3)

### Security

- `normalizeJson` and partial reconstruction assign untrusted keys without triggering the `__proto__` setter, so a crafted key cannot pollute the result's prototype

---

## [1.1.0] - 2026-06-25

### Added

- Improved JSON extraction reliability from LLM-generated text
- Enhanced support for multiple JSON structures in a single input
- Better handling of malformed JSON responses (trailing commas, single quotes)
- Recovery logic for partially truncated JSON objects
- Improved Markdown code block extraction robustness
- Stronger normalization of object keys (case consistency improvements)
- Expanded test coverage for edge-case LLM outputs

---

### Changed

- Refined internal parsing pipeline for more deterministic behavior
- Improved consistency of `safeParse` return structure
- Enhanced `parseLLMResponse` logic to prioritize direct extraction before repair flow
- Better error handling strategy (no unexpected exceptions thrown)

---

### Fixed

- Edge cases where valid JSON inside text was not detected
- Incorrect parsing when multiple JSON objects exist in the same input
- Inconsistent behavior when encountering malformed arrays
- Minor normalization inconsistencies in key formatting

---

### Security

- Improved resilience against malformed or intentionally broken JSON input
- Reduced risk of unexpected parsing crashes from untrusted LLM outputs

---

## [1.0.0] - 2026-06-25

### Added

- extractJson
- extractArray
- safeParse
- repairJson
- isJson
- extractCodeBlock
- normalizeJson

---

### Notes

- First stable release of safe-json-extract
- Focused on deterministic parsing of LLM outputs

---

[Unreleased]: https://github.com/eliezer-tavares/safe-json-extract/compare/v1.2.0...HEAD
[1.2.0]: https://github.com/eliezer-tavares/safe-json-extract/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/eliezer-tavares/safe-json-extract/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/eliezer-tavares/safe-json-extract/releases/tag/v1.0.0
