/**
 * Type definitions for safe-json-extract.
 * All functions are dependency-free and never throw on string input.
 * The streaming functions are stateful by design (see ADR-004).
 */

export interface CodeBlock {
  language: string;
  content: string;
}

export type SafeParseResult<T = unknown> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export type ParseLLMResponseResult<T = unknown> =
  | { ok: true; repaired: boolean; sourceType: string; data: T }
  | { ok: false; repaired: boolean; sourceType: string; error: string };

/** First valid JSON object in raw text, even surrounded by prose. */
export function extractJson<T = Record<string, unknown>>(text: string): T | null;
/** First valid JSON array in raw text. */
export function extractArray<T = unknown>(text: string): T[] | null;
/** Every valid JSON object in the input, in order of appearance. */
export function extractAllJson<T = Record<string, unknown>>(text: string): T[];
/** The first object in the input that parses. */
export function extractFirstValid<T = Record<string, unknown>>(text: string): T | null;
/** First fenced Markdown code block. */
export function extractCodeBlock(text: string): CodeBlock | null;
/** Every fenced Markdown code block, in order. */
export function extractAllCodeBlocks(text: string): CodeBlock[];
/** Strict validation: true only when JSON.parse accepts the whole string. */
export function isJson(text: string): boolean;
/** JSON.parse without throwing. */
export function safeParse<T = unknown>(text: string): SafeParseResult<T>;
/** Repairs common LLM JSON mistakes and returns JSON text. */
export function repairJson(text: string): string;
/** Closes truncated JSON structures and returns JSON text. */
export function recoverTruncatedJson(text: string): string;
/** Returns a copy with all object keys lowercased, recursively. */
export function normalizeJson<T>(value: T): T;
/** High-level pipeline: extract first, repair as fallback. */
export function parseLLMResponse<T = unknown>(text: string): ParseLLMResponseResult<T>;

export interface JsonStreamEvent<T = unknown> {
  type: 'partial' | 'complete' | 'error';
  ok: boolean;
  complete: boolean;
  data?: T;
  text: string;
  repaired: boolean;
  sourceType: string;
  error?: string;
}

export interface JsonStreamOptions {
  emitPartial?: boolean;
  maxBufferSize?: number;
}

export interface JsonStreamParser<T = unknown> {
  push(chunk: string | Uint8Array | ArrayBuffer): JsonStreamEvent<T>[];
  end(): JsonStreamEvent<T>[];
  buffered(): string;
}

export type JsonStreamSource =
  | string
  | Uint8Array
  | ArrayBuffer
  | ReadableStream<Uint8Array | string>
  | AsyncIterable<string | Uint8Array | ArrayBuffer>
  | Iterable<string | Uint8Array | ArrayBuffer>;

export type CollectJsonStreamResult<T = unknown> =
  | { ok: true; repaired: boolean; sourceType: string; data: T;
      partials: number; completes: number }
  | { ok: false; repaired: boolean; sourceType: string; error: string;
      partials: number; completes: number };

/** Incremental parser: push chunks, receive stable partial events. */
export function createJsonStreamParser<T = unknown>(
  options?: JsonStreamOptions
): JsonStreamParser<T>;
/** Yields partial/complete events from a stream or chunk iterable. */
export function parseJsonStream<T = unknown>(
  source: JsonStreamSource,
  options?: JsonStreamOptions
): AsyncGenerator<JsonStreamEvent<T>>;
/** Consumes a stream and resolves with the last complete result. */
export function collectJsonStream<T = unknown>(
  source: JsonStreamSource,
  options?: JsonStreamOptions & {
    onEvent?: (event: JsonStreamEvent<T>) => void;
  }
): Promise<CollectJsonStreamResult<T>>;

declare const safeJsonExtract: {
  extractJson: typeof extractJson;
  extractArray: typeof extractArray;
  extractAllJson: typeof extractAllJson;
  extractFirstValid: typeof extractFirstValid;
  extractCodeBlock: typeof extractCodeBlock;
  extractAllCodeBlocks: typeof extractAllCodeBlocks;
  isJson: typeof isJson;
  safeParse: typeof safeParse;
  repairJson: typeof repairJson;
  recoverTruncatedJson: typeof recoverTruncatedJson;
  normalizeJson: typeof normalizeJson;
  parseLLMResponse: typeof parseLLMResponse;
  createJsonStreamParser: typeof createJsonStreamParser;
  parseJsonStream: typeof parseJsonStream;
  collectJsonStream: typeof collectJsonStream;
};

export default safeJsonExtract;
