# safe-json-extract

![safe-json-extract — extrai e repara JSON de saídas de LLM / extracts and repairs JSON from LLM outputs](docs/assets/safe-json-extract-banner.jpg)


[English](README.md) · [Português](README.pt-BR.md)


[![CI](https://github.com/eliezer-tavares/safe-json-extract/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/eliezer-tavares/safe-json-extract/actions/workflows/ci.yml)
[![npm version](https://img.shields.io/npm/v/safe-json-extract.svg)](https://www.npmjs.com/package/safe-json-extract)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node](https://img.shields.io/node/v/safe-json-extract.svg)](https://www.npmjs.com/package/safe-json-extract)

A production-grade, zero-dependency JavaScript library for safely extracting, repairing, and parsing JSON from LLM-generated outputs.

**v2.0.0 · 15 functions · Node.js >= 18 · CommonJS and ESM · TypeScript types included · streaming**

---

## Table of contents

- [Why this library exists](#why-this-library-exists)
- [Key principles](#key-principles)
- [Installation](#installation)
- [Quick start](#quick-start)
- [API](#api)
- [Error handling model](#error-handling-model)
- [What makes this library different](#what-makes-this-library-different)
- [Use cases](#use-cases)
- [Design philosophy](#design-philosophy)
- [Compatibility](#compatibility)
- [Performance](#performance)
- [Documentation](#documentation)
- [Project](#project)
- [Roadmap](#roadmap)
- [Final note](#final-note)

---

## Why this library exists

Modern LLMs often produce structured data that is not safely parseable.

When working with LLMs in production, JSON responses are often:

- mixed with natural language
- wrapped in markdown
- truncated mid-response
- using invalid syntax (single quotes, trailing commas)
- partially structured but not machine-safe

This creates a recurring problem:

> The output looks like JSON, but cannot be safely parsed.

safe-json-extract solves this by providing a deterministic extraction and repair layer.

It is designed to handle outputs from:

- OpenAI
- Anthropic Claude
- Google Gemini
- xAI Grok
- Alibaba Qwen
- DeepSeek
- Ollama

---

## Key principles

- Zero dependencies
- Deterministic output
- Pure functions
- No side effects
- No telemetry or data collection

---

## Installation

```bash
npm install safe-json-extract
```

---

## Quick start

```javascript
const { parseLLMResponse } = require('safe-json-extract');

const input = `
Here is the response:

{"name":"Eliezer", "age":42}
`;

const result = parseLLMResponse(input);

console.log(result);
```

Output:

```javascript
{
  ok: true,
  repaired: false,
  sourceType: 'json',
  data: { name: 'Eliezer', age: 42 }
}
```

---

## API

All 15 exported functions are dependency-free and never throw. The 12 whole-string functions are pure; the 3 streaming functions are stateful by design.

### Extraction

| Function | Description |
| --- | --- |
| `extractJson(text)` | Returns the first JSON structure found in raw text, even when surrounded by prose. |
| `extractArray(text)` | Returns the first JSON array found in the input. |
| `extractAllJson(text)` | Returns every JSON structure present in the input, in order of appearance. |
| `extractFirstValid(text)` | Convenience over `extractAllJson`: returns the first structure that parses, or `null`. |
| `extractCodeBlock(text)` | Extracts JSON from the first fenced markdown code block (` ```json `). |
| `extractAllCodeBlocks(text)` | Returns the contents of all fenced markdown code blocks in the input. |

### Validation

| Function | Description |
| --- | --- |
| `isJson(text)` | Returns `true`/`false` â€” strict validation of a JSON string, no repair attempts. |
| `safeParse(text)` | `JSON.parse` without throwing. Returns a structured result (see [Error handling model](#error-handling-model)). |

### Repair and normalization

| Function | Description |
| --- | --- |
| `repairJson(text)` | Token-level repair: single-quoted strings (apostrophes in text survive), unquoted keys, comments, trailing commas, markdown fences, Python-style literals, then truncation recovery and partial reconstruction. |
| `recoverTruncatedJson(text)` | Balances unclosed braces by appending the missing `}` characters â€” for outputs cut off mid-object. |
| `normalizeJson(obj)` | Recursive copy with all keys lowercased; colliding keys are preserved with a numeric suffix instead of overwriting. |

### High-level

| Function | Description |
| --- | --- |
| `parseLLMResponse(text)` | The recommended entry point. Runs the full pipeline: direct extraction first, repair flow as fallback. Returns `{ ok, repaired, sourceType, data }`. |

### Streaming (v2.0.0)

Parse the answer while it is still being generated. Chunks may cut anywhere; partial results are stable — a field is only reported once its value is complete, so partials never need retraction.

| Function | Description |
| --- | --- |
| `createJsonStreamParser(options?)` | Incremental parser: `push(chunk)` / `end()` return `partial` / `complete` / `error` events. |
| `parseJsonStream(source, options?)` | Async generator over a `ReadableStream`, async/sync iterable, string or bytes. |
| `collectJsonStream(source, options?)` | Consumes the stream, resolves with the last complete result and event counts. |

```javascript
for await (const event of parseJsonStream(response.body)) {
  if (event.type === 'partial') render(event.data);
  if (event.type === 'complete') runTool(event.data);
}
```

---

## Error handling model

Instead of throwing errors, the library always returns structured results:

```javascript
{
  ok: true | false,        // whether usable data was produced
  repaired: true | false,  // whether repair was needed
  sourceType: 'json' | 'unknown',  // where the data came from (parseLLMResponse)
  data: object | null,     // the parsed payload
  error?: string           // present only when ok is false
}
```

This ensures predictable control flow â€” no `try/catch` gymnastics around LLM output.

---

## What makes this library different

Most JSON parsers assume valid input.

This library assumes the opposite:

> Real-world AI output is messy, inconsistent, and partially invalid.

Instead of failing, it:

- extracts valid structures
- repairs common formatting issues
- safely returns structured results
- avoids throwing runtime exceptions

---

## Use cases

- AI agent development
- LLM API integrations
- Backend data pipelines
- Log parsing systems
- Structured response extraction
- Automation systems using GPT-like models

---

## Design philosophy

This library is not a replacement for `JSON.parse`.

It is a **reliability layer between LLM outputs and your application logic**.

Its goal is to make unpredictable outputs usable in production systems.

---

## Compatibility

- Node.js >= 18 (LTS), proven by CI on Node 18, 20 and 22
- CommonJS and ESM entry points, TypeScript definitions included
- Streaming API built only on async iterators, `ReadableStream` readers and `TextDecoder`, so the same code runs in browsers, Bun and Deno; Node.js is CI-proven, the others follow by construction

---

## Performance

- No dependencies â€” the whole library is ~600 lines of auditable JavaScript
- Lightweight execution
- Designed for high-frequency parsing
- Safe for backend pipelines and serverless/edge environments

---

## Documentation

| Document | Description |
| --- | --- |
| [Roadmap](docs/roadmap.md) | Single source of truth for current and upcoming versions |
| [API reference](docs/api.md) | Full reference for all 15 exported functions |
| [Architecture](docs/architecture.md) | Architecture specification and design vision |
| [Changelog](CHANGELOG.md) | Notable changes per release |
| [Architecture decisions](docs/adr/README.md) | ADRs: why the architecture looks the way it does |
| [Contributing](CONTRIBUTING.md) | How to contribute |
| [Security](SECURITY.md) | Security policy |

---

## Project

**Author** â€” Eliezer Tavares de Oliveira
Computer Engineering Student â€” UNIVESP

- GitHub: https://github.com/eliezer-tavares
- Email: contact@eliezertavaresdeoliveira.com

**License** â€” MIT. This project is free to use, modify, and distribute.

**Contributing** â€” contributions are welcome. You can help by:

- reporting edge cases from LLM outputs
- improving parsing robustness
- suggesting new extraction utilities
- optimizing performance

See [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

---

## Roadmap

| Version | Status | Theme |
| --- | --- | --- |
| 1.1.0 | âœ… Released | Markdown support, multi-JSON extraction, truncation recovery, normalization |
| 1.2.0 | Released | Advanced JSON recovery: string-aware scanning, token-level repair, truncation v2, partial reconstruction, edge-case corpus |
| 1.3.0 | Released | TypeScript definitions, ESM entry point, automated npm publishing |
| 2.0.0 | Next | Streaming support: stable partial results and real-time agent processing |
| 3.0.0 | ðŸ’­ Exploring | Provider plugin system and structured adapters (OpenAI, Grok, Qwen, Claude) |

âž¡ï¸ **Full roadmap with details:** [docs/roadmap.md](docs/roadmap.md)

---

## Final note

If you have ever received an LLM response that is "almost JSON but not quite valid", this library was built for that exact problem.

## Patrocínio

Se este projeto ajuda você, considere apoiar o desenvolvimento:

- GitHub Sponsors: https://github.com/sponsors/eliezer-tavares
- Pix: pix@eliezertavaresdeoliveira.com


## Sponsorship

If this project helps you, consider supporting its development:

- GitHub Sponsors: https://github.com/sponsors/eliezer-tavares
- Pix: pix@eliezertavaresdeoliveira.com
