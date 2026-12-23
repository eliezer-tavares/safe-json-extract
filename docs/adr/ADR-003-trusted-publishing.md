# ADR-003: Automated npm publishing via Trusted Publishing

[English](ADR-003-trusted-publishing.md) · [Português](ADR-003-trusted-publishing.pt-BR.md)


- Status: Accepted
- Date: 2026-12-23

## Context

Publishing was manual (`npm publish` from the maintainer machine),
which depends on a long-lived npm token and on memory. Long-lived
publish tokens are a known supply-chain attack target.

## Decision

Publishing a GitHub release tagged `vx.y.z` runs
`.github/workflows/publish.yml`: it checks the tag against
`package.json`, runs the test suite, and publishes to npm using
Trusted Publishing (OIDC). No npm token is stored anywhere;
provenance is generated automatically. A trusted publisher
configuration that has not published within 48 hours expires, so
configuration and first release happen together.

## Consequences

Releases are reproducible and attributable to a commit and a
workflow run. Cutting a release is the only manual publish step.
