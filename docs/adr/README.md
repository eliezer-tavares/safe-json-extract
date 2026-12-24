# Architecture Decision Records

[English](README.md) · [Português](README.pt-BR.md)


Decisions that shape this library, recorded when they were made.
The roadmap (`docs/roadmap.md`) says what ships in each version;
these records say why the architecture looks the way it does.

| ADR | Decision | Status |
| --- | --- | --- |
| [ADR-001](ADR-001-zero-dependencies.md) | Zero runtime dependencies, pure functions, never throw on string input | Accepted |
| [ADR-002](ADR-002-dual-entry-types.md) | Dual CommonJS and ESM entry points with hand-written TypeScript definitions | Accepted |
| [ADR-003](ADR-003-trusted-publishing.md) | Automated npm publishing from GitHub releases via Trusted Publishing | Accepted |
| [ADR-004](ADR-004-streaming-stable-partials.md) | Streaming API with stable partial results | Accepted |

New decisions take the next number and are never renumbered.
