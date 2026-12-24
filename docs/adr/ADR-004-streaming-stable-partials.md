# ADR-004: Streaming API with stable partial results

[English](ADR-004-streaming-stable-partials.md) · [Português](ADR-004-streaming-stable-partials.pt-BR.md)


- Status: Accepted
- Date: 2026-12-24

## Context

The roadmap defines v2.0.0 as streaming support: parse the answer
while it is still being generated, for tool-calls that cannot wait
for the full response. Chunks from an LLM API can cut the text
anywhere, including inside a string, a number or a literal.

The naive approach — repair and parse whatever has arrived so far —
produces unstable partials: `{"age":4` would report age 4 and then
retract it when the next chunk makes it 42. A consumer acting on a
partial (rendering, prefetching, preparing a tool call) cannot
un-act.

## Decision

Add three functions in `src/stream.js`, leaving the 12 whole-string
functions untouched:

- `createJsonStreamParser(options?)` — incremental parser with
  `push(chunk)` / `end()` returning event arrays;
- `parseJsonStream(source, options?)` — async generator over a
  `ReadableStream`, async iterable, sync iterable, string or bytes;
- `collectJsonStream(source, options?)` — consumes the stream and
  resolves with the last complete result.

Partial results are stable by construction. The scanner tracks the
last boundary where a field or element value is provably complete:
a closed string value, a closed nested structure, a comma after a
value, or whitespace after a complete number/literal. Only the
prefix up to that boundary is closed and parsed, through the same
`parseLLMResponse` pipeline as whole-string input, so repair
behaviour is identical. A value still being typed is never reported.

Events are `{ type: 'partial' | 'complete' | 'error', ok, complete,
data?, text, repaired, sourceType, error? }`. Multiple structures in
one stream each emit `complete`; a truncated stream is recovered at
`end()` and marked repaired. Invalid chunks and sources emit
`error` events instead of throwing, keeping the never-throw rule.
Byte chunks are decoded with `TextDecoder` in streaming mode, so a
multi-byte character split across chunks survives.

Only language built-ins are used — async iterators,
`ReadableStream` readers, `TextDecoder` — so the same code runs in
Node.js >= 18, browsers, Bun and Deno with zero dependencies
(ADR-001). Node.js is proven by CI; the other runtimes follow by
construction and are not claimed as CI-proven.

## Consequences

The library gains state: a stream parser instance holds a buffer.
That is confined to the new module; the original API stays pure.
Buffer growth is bounded per structure by the opt-in
`maxBufferSize` option. Partial latency is one delimiter behind the
stream — a field is reported when the comma or closer after it
arrives — which is the price of never retracting a partial.
