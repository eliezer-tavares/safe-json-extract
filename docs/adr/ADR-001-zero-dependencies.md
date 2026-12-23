# ADR-001: Zero runtime dependencies

[English](ADR-001-zero-dependencies.md) · [Português](ADR-001-zero-dependencies.pt-BR.md)


- Status: Accepted
- Date: 2026-06-25

## Context

The library parses untrusted LLM output inside production pipelines.
Every dependency is supply-chain surface and audit burden for a
component whose whole job is handling hostile text.

## Decision

No runtime dependencies, ever. All 12 exported functions are pure,
deterministic and never throw on string input; failure is reported
through return values (`null`, empty arrays, `{ ok: false, error }`).
Schema validation, provider adapters and network code stay outside
the core.

## Consequences

The whole library is small enough to audit line by line. Features
that would need a dependency are non-goals or optional layers on top.
