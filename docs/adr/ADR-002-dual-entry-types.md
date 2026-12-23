# ADR-002: Dual CommonJS and ESM entry points with TypeScript definitions

[English](ADR-002-dual-entry-types.md) · [Português](ADR-002-dual-entry-types.pt-BR.md)


- Status: Accepted
- Date: 2026-12-23

## Context

Until 1.2.0 the package was CommonJS only, with no TypeScript
definitions. Most consumers building LLM agents work in TypeScript
and ESM; a package without types is discarded at first look,
regardless of quality.

## Decision

Keep the implementation CommonJS in `src/index.js`. Add
`src/index.mjs`, a thin wrapper re-exporting the same functions with
named exports, and hand-written `index.d.ts` definitions with
generics for extraction and parsing results. The `exports` map
declares `types`, `import` and `require`. No build step and no
dependency is introduced; definitions are maintained by hand next
to the API reference.

## Consequences

Both `require('safe-json-extract')` and
`import { extractJson } from 'safe-json-extract'` work, with types.
The definitions must be updated in the same change as any API change.
