/**
 * safe-json-extract — streaming support (v2.0.0)
 *
 * Author: Eliezer Tavares de Oliveira
 * License: MIT
 *
 * Incremental parsing for LLM output that is still being generated.
 * Chunks may cut the text anywhere: inside a string, inside a
 * number, between a key and its value, or in the middle of a
 * nested structure. Partial results are stable: a field or element
 * is only reported once its value is complete, so a partial result
 * never has to be retracted when more chunks arrive. A string value
 * still being typed, a number that may gain more digits and a
 * literal that may gain more letters are all held back until a
 * delimiter proves them finished.
 *
 * The implementation uses only language built-ins available in
 * Node.js >= 18, browsers, Bun and Deno: async iterators,
 * ReadableStream readers and TextDecoder. Zero dependencies.
 */

'use strict';

const parseLLMResponse = require('./parseLLMResponse');
const { isOpen, isClose, matchingClose } = require('./internal/scanner');

const COMPLETE_BARE_TOKEN =
  /^(true|false|null|-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?)$/;

function isEmptyStructure(data) {
  if (Array.isArray(data)) return data.length === 0;
  if (data !== null && typeof data === 'object') {
    return Object.keys(data).length === 0;
  }
  return false;
}

/**
 * Scans one candidate structure starting at `start` (a '{' or '[').
 * Returns the balanced end (exclusive) or -1 when the structure is
 * still incomplete, plus the last stable boundary seen: a prefix
 * ending right after a complete field or element, together with the
 * stack of structures still open at that point. Closing that stack
 * turns the prefix into a complete, stable partial result.
 */
function scanCandidate(input, start) {
  const stack = [];
  // Per depth: whether a ':' was seen in the current field, and
  // where the current bare token (number/literal) started.
  const colonByDepth = [];
  let quote = null;
  let stringIsValue = false;
  let tokenStart = -1;
  let stable = null;

  const markStable = (end) => {
    stable = { end, stack: stack.slice() };
  };

  for (let i = start; i < input.length; i++) {
    const char = input[i];

    if (quote !== null) {
      if (char === '\\') {
        i++; // skip the escaped character, even across chunks
      } else if (char === quote) {
        quote = null;
        if (stringIsValue) {
          // A closed string value cannot grow any more.
          markStable(i + 1);
        }
        stringIsValue = false;
      }
      continue;
    }

    if (char === '"' || char === "'") {
      quote = char;
      const depth = stack.length;
      stringIsValue =
        depth > 0 &&
        (stack[depth - 1] === '[' || colonByDepth[depth] === true);
      tokenStart = -1;
      continue;
    }

    if (isOpen(char)) {
      stack.push(char);
      colonByDepth[stack.length] = false;
      tokenStart = -1;
      continue;
    }

    if (isClose(char)) {
      const open = stack.pop();
      if (open === undefined || matchingClose(open) !== char) {
        return { end: -2, stable: null }; // unbalanced candidate
      }
      tokenStart = -1;
      if (stack.length === 0) {
        return { end: i + 1, stable: null };
      }
      // A closed nested structure is a complete value.
      markStable(i + 1);
      continue;
    }

    if (char === ',' && stack.length > 0) {
      // Everything before this comma is a complete field/element.
      markStable(i);
      colonByDepth[stack.length] = false;
      tokenStart = -1;
      continue;
    }

    if (char === ':' && stack.length > 0) {
      colonByDepth[stack.length] = true;
      tokenStart = -1;
      continue;
    }

    if (/\s/.test(char)) {
      if (tokenStart !== -1) {
        const token = input.slice(tokenStart, i);
        if (COMPLETE_BARE_TOKEN.test(token)) {
          // Whitespace after a complete number/literal ends it.
          markStable(i);
        }
        tokenStart = -1;
      }
      continue;
    }

    if (tokenStart === -1) {
      tokenStart = i;
    }
  }

  return { end: -1, stable };
}

function closeWithStack(text, stack) {
  let out = text;
  for (let i = stack.length - 1; i >= 0; i--) {
    out += matchingClose(stack[i]);
  }
  return out;
}

/**
 * Creates an incremental stream parser.
 *
 * @param {{emitPartial?: boolean, maxBufferSize?: number}} [options]
 *   `emitPartial` (default true) controls stable partial events.
 *   `maxBufferSize` (default Infinity) bounds the buffered text of
 *   one structure; exceeding it emits an error event and resets.
 * @returns {{push: function, end: function, buffered: function}}
 *   `push(chunk)` accepts a string, Uint8Array or ArrayBuffer chunk
 *   and returns an array of events. `end()` flushes the decoder and
 *   returns the final events. Events are
 *   `{ type: 'partial'|'complete'|'error', ok, complete, data?,
 *      text, repaired, sourceType, error? }`.
 *   Never throws on chunk input.
 */
function createJsonStreamParser(options) {
  const opts = options || {};
  const emitPartial = opts.emitPartial !== false;
  const maxBufferSize =
    typeof opts.maxBufferSize === 'number' && opts.maxBufferSize > 0
      ? opts.maxBufferSize
      : Infinity;

  const decoder =
    typeof TextDecoder !== 'undefined' ? new TextDecoder() : null;
  let buffer = '';
  let lastPartialJson = null;
  let ended = false;

  function errorEvent(message) {
    return {
      type: 'error',
      ok: false,
      complete: false,
      text: buffer,
      repaired: false,
      sourceType: 'unknown',
      error: message
    };
  }

  function decodeChunk(chunk) {
    if (typeof chunk === 'string') return chunk;
    if (chunk instanceof ArrayBuffer) {
      chunk = new Uint8Array(chunk);
    }
    if (ArrayBuffer.isView(chunk)) {
      const bytes = new Uint8Array(
        chunk.buffer,
        chunk.byteOffset,
        chunk.byteLength
      );
      if (decoder !== null) {
        // stream:true keeps a multi-byte character split across
        // chunks intact instead of emitting replacement characters.
        return decoder.decode(bytes, { stream: true });
      }
      let out = '';
      for (const byte of bytes) out += String.fromCharCode(byte);
      return out;
    }
    return null;
  }

  function drain(final) {
    const events = [];

    for (;;) {
      const objectAt = buffer.indexOf('{');
      const arrayAt = buffer.indexOf('[');
      let start = -1;
      if (objectAt !== -1 && arrayAt !== -1) {
        start = Math.min(objectAt, arrayAt);
      } else {
        start = Math.max(objectAt, arrayAt);
      }

      if (start === -1) {
        if (final) {
          buffer = '';
        } else if (buffer.length > maxBufferSize) {
          events.push(errorEvent('Buffer size limit exceeded'));
          buffer = '';
        }
        return events;
      }

      const { end, stable } = scanCandidate(buffer, start);

      if (end === -2) {
        // Unbalanced candidate (mismatched closer): drop its opener
        // and keep scanning, like the whole-string extraction does.
        buffer = buffer.slice(start + 1);
        continue;
      }

      if (end !== -1) {
        const text = buffer.slice(start, end);
        const result = parseLLMResponse(text);
        buffer = buffer.slice(end);
        lastPartialJson = null;
        if (result.ok) {
          events.push({
            type: 'complete',
            ok: true,
            complete: true,
            data: result.data,
            text,
            repaired: result.repaired,
            sourceType: result.sourceType
          });
        }
        // An unparseable balanced candidate does not block a later
        // valid structure in the same stream.
        continue;
      }

      // Structure still incomplete.
      if (buffer.length - start > maxBufferSize) {
        events.push(errorEvent('Buffer size limit exceeded'));
        buffer = '';
        lastPartialJson = null;
        return events;
      }

      if (final) {
        const text = buffer.slice(start);
        const result = parseLLMResponse(text);
        buffer = '';
        lastPartialJson = null;
        if (result.ok && !isEmptyStructure(result.data)) {
          events.push({
            type: 'complete',
            ok: true,
            complete: true,
            data: result.data,
            text,
            repaired: true,
            sourceType: result.sourceType
          });
        } else if (!result.ok) {
          events.push({
            type: 'error',
            ok: false,
            complete: false,
            text,
            repaired: false,
            sourceType: 'unknown',
            error: result.error || 'Unable to parse response'
          });
        }
        return events;
      }

      if (emitPartial && stable !== null) {
        const text = closeWithStack(
          buffer.slice(start, stable.end),
          stable.stack
        );
        const result = parseLLMResponse(text);
        if (result.ok && !isEmptyStructure(result.data)) {
          const json = JSON.stringify(result.data);
          if (json !== lastPartialJson) {
            lastPartialJson = json;
            events.push({
              type: 'partial',
              ok: true,
              complete: false,
              data: result.data,
              text,
              repaired: result.repaired,
              sourceType: result.sourceType
            });
          }
        }
      }
      return events;
    }
  }

  return {
    push(chunk) {
      if (ended) {
        return [errorEvent('Parser already ended')];
      }
      const text = decodeChunk(chunk);
      if (text === null) {
        return [errorEvent('Chunk must be a string or bytes')];
      }
      buffer += text;
      return drain(false);
    },

    end() {
      if (ended) return [];
      ended = true;
      if (decoder !== null) {
        buffer += decoder.decode();
      }
      return drain(true);
    },

    buffered() {
      return buffer;
    }
  };
}

/**
 * Parses a stream of chunks, yielding events as stable partial and
 * complete results become available.
 *
 * Accepts a ReadableStream, an async iterable, a sync iterable of
 * chunks, a single string, or a single Uint8Array/ArrayBuffer.
 * Breaking out of the loop cancels a ReadableStream reader.
 *
 * @param {*} source - Stream or iterable of string/byte chunks.
 * @param {{emitPartial?: boolean, maxBufferSize?: number}} [options]
 * @returns {AsyncGenerator<object>} Stream events, same shape as
 *   createJsonStreamParser.
 */
async function* parseJsonStream(source, options) {
  const parser = createJsonStreamParser(options);

  if (typeof source === 'string' || ArrayBuffer.isView(source) ||
      source instanceof ArrayBuffer) {
    yield* parser.push(source);
    yield* parser.end();
    return;
  }

  if (source && typeof source.getReader === 'function') {
    const reader = source.getReader();
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        yield* parser.push(value);
      }
    } finally {
      try {
        await reader.cancel();
      } catch {
        // Reader already closed; nothing to cancel.
      }
      if (typeof reader.releaseLock === 'function') {
        reader.releaseLock();
      }
    }
    yield* parser.end();
    return;
  }

  if (source &&
      (typeof source[Symbol.asyncIterator] === 'function' ||
       typeof source[Symbol.iterator] === 'function')) {
    for await (const chunk of source) {
      yield* parser.push(chunk);
    }
    yield* parser.end();
    return;
  }

  yield {
    type: 'error',
    ok: false,
    complete: false,
    text: '',
    repaired: false,
    sourceType: 'unknown',
    error: 'Source must be a stream or an iterable of chunks'
  };
}

/**
 * Consumes a whole stream and resolves with the last complete
 * result, for tool-call flows that want partial events counted but
 * only the final data returned.
 *
 * @param {*} source - Same sources as parseJsonStream.
 * @param {{emitPartial?: boolean, maxBufferSize?: number,
 *   onEvent?: function}} [options] `onEvent` receives every event.
 * @returns {Promise<{ok: boolean, repaired: boolean,
 *   sourceType: string, data?: *, error?: string,
 *   partials: number, completes: number}>}
 */
async function collectJsonStream(source, options) {
  const opts = options || {};
  let last = null;
  let partials = 0;
  let completes = 0;

  for await (const event of parseJsonStream(source, opts)) {
    if (typeof opts.onEvent === 'function') {
      opts.onEvent(event);
    }
    if (event.type === 'partial') {
      partials++;
    } else if (event.type === 'complete') {
      completes++;
      last = event;
    } else if (event.type === 'error' && last === null) {
      last = event;
    }
  }

  if (last !== null && last.ok) {
    return {
      ok: true,
      repaired: last.repaired,
      sourceType: last.sourceType,
      data: last.data,
      partials,
      completes
    };
  }

  return {
    ok: false,
    repaired: false,
    sourceType: 'unknown',
    error: (last && last.error) || 'Unable to parse response',
    partials,
    completes
  };
}

module.exports = {
  createJsonStreamParser,
  parseJsonStream,
  collectJsonStream
};
