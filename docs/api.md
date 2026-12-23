# API reference

[English](api.md) · [Português](api.pt-BR.md)


All 12 exported functions are pure, dependency-free and never throw
on string input. The package ships CommonJS and ESM entry points with TypeScript
type definitions, Node.js >= 18.

```javascript
const {
  extractJson, extractArray, extractAllJson, extractFirstValid,
  extractCodeBlock, extractAllCodeBlocks,
  isJson, safeParse,
  repairJson, recoverTruncatedJson, normalizeJson,
  parseLLMResponse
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
