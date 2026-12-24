# API reference

[English](api.md) · [Português](api.pt-BR.md)


All 15 exported functions are dependency-free and never throw
on string input. The 12 whole-string functions are pure; the 3 streaming
functions are stateful by design (ADR-004). The package ships CommonJS and ESM entry points with TypeScript
type definitions, Node.js >= 18.

```javascript
const {
  extractJson, extractArray, extractAllJson, extractFirstValid,
  extractCodeBlock, extractAllCodeBlocks,
  isJson, safeParse,
  repairJson, recoverTruncatedJson, normalizeJson,
  parseLLMResponse,
  createJsonStreamParser, parseJsonStream, collectJsonStream
} = require('safe-json-extract');
```

## Extraction

### `extractJson(text) -> object | null`

First valid JSON object in raw text, even surrounded by prose.
Braces inside strings do not affect nesting, and an invalid
candidate object does not block a later valid one.

```javascript
extractJson('Result: {"note":"use {x} here","a":1} done');
// { note: 'use {x} here', a: 1 }
```

### `extractArray(text) -> Array | null`

First valid JSON array in raw text, with the same string-aware
scanning and invalid-candidate skipping as `extractJson`.

### `extractAllJson(text) -> object[]`

Every valid JSON object in the input, in order of appearance.
Nested objects are salvaged from invalid parents.

### `extractFirstValid(text) -> object | null`

Convenience over `extractAllJson`: the first object that parses.

### `extractCodeBlock(text) -> { language, content } | null`

First fenced Markdown code block. `language` is the fence tag
(`''` when absent) and `content` is trimmed.

### `extractAllCodeBlocks(text) -> Array<{ language, content }>`

Every fenced Markdown code block, in order.

## Validation

### `isJson(text) -> boolean`

Strict validation: true only when `JSON.parse` accepts the whole
string. No repair attempts.

### `safeParse(text) -> { ok: true, data } | { ok: false, error }`

`JSON.parse` without throwing, as a structured result.

## Repair and normalization

### `repairJson(text) -> string`

Repairs common LLM JSON mistakes and returns JSON text:

- single-quoted strings become double-quoted, without corrupting
  apostrophes inside double-quoted text;
- unquoted keys (including hyphenated ones) gain quotes;
- `//` and `/* */` comments outside strings are removed;
- trailing commas and Markdown fences are removed;
- Python-style literals (`True`, `False`, `None`) are converted;
- raw control characters inside strings are escaped;
- then truncation recovery and partial reconstruction run, so a
  cut-off or partially broken structure still yields JSON with its
  complete fields and elements.

When the input mixes prose with a structure, the repaired
structure is returned. Input with no salvageable structure is
returned after token repair and trimming. Non-string input
returns `''`.

### `recoverTruncatedJson(text) -> string`

Truncation recovery v2. Closes a cut-off string value, then arrays
and objects in stack order, and discards a final incomplete field
or element instead of emitting invalid JSON. Mismatched closers
are fixed (`{"a":[1,2}` becomes `{"a":[1,2]}`) and braces inside
strings do not count. Non-string input is returned unchanged.

```javascript
recoverTruncatedJson('{"name":"Elie');   // '{"name":"Elie"}'
recoverTruncatedJson('{"a":1,"b": tru'); // '{"a":1}'
```

### `normalizeJson(value) -> value`

Returns a copy with all object keys lowercased, recursively,
including objects inside arrays. When two keys collide after
lowercasing, the first keeps the normalised name and later ones
are preserved with a numeric suffix (`name_2`, `name_3`, ...), so
no data is silently lost. Non-plain values (Date, class
instances, primitives) are returned unchanged, circular
references are preserved as cycles, and a `__proto__` key cannot
pollute the result's prototype.

## High-level

### `parseLLMResponse(text) -> result`

The recommended entry point. Whichever structure opens first
(object or array) is extracted directly when valid; otherwise the
repair pipeline runs. Returns:

```javascript
{
  ok: boolean,        // usable data was produced
  repaired: boolean,  // repair was needed
  sourceType: 'json' | 'repaired-json' | 'unknown',
  data: *,            // present when ok is true
  error: string       // present when ok is false
}
```

## Streaming (v2.0.0)

Parse the answer while it is still being generated. Chunks may cut
the text anywhere — inside a string, a number, a literal or a nested
structure. Partial results are **stable**: a field or element is only
reported once its value is complete, so a partial never has to be
retracted when more chunks arrive.

### `createJsonStreamParser(options?) -> parser`

Incremental parser. `parser.push(chunk)` accepts a string,
`Uint8Array` or `ArrayBuffer` chunk and returns an array of events;
`parser.end()` flushes and returns the final events;
`parser.buffered()` returns the text not yet consumed.

### `parseJsonStream(source, options?) -> AsyncGenerator<event>`

Yields events from a `ReadableStream`, an async iterable, a sync
iterable of chunks, a single string or bytes. Breaking out of the
loop cancels a `ReadableStream` reader.

```javascript
for await (const event of parseJsonStream(response.body)) {
  if (event.type === 'partial') render(event.data);   // stable so far
  if (event.type === 'complete') runTool(event.data); // final
}
```

### `collectJsonStream(source, options?) -> Promise<result>`

Consumes the whole stream and resolves with the last complete
result: `{ ok, repaired, sourceType, data, partials, completes }`.
`options.onEvent` receives every event as it happens.

### Events and options

```javascript
{
  type: 'partial' | 'complete' | 'error',
  ok: boolean,
  complete: boolean,   // true only for 'complete'
  data: *,             // present on partial/complete
  text: string,        // structure text behind this event
  repaired: boolean,
  sourceType: 'json' | 'repaired-json' | 'unknown',
  error: string        // present only on 'error'
}
```

Options: `emitPartial` (default `true`) and `maxBufferSize`
(default `Infinity`) bounding the buffered text of one structure.
Multiple structures in one stream each emit `complete`; a truncated
stream is recovered at `end()` and marked `repaired: true`. Byte
chunks split inside a UTF-8 character are reassembled. Invalid
chunks and sources produce `error` events instead of throwing.
