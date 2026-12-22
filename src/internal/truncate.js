/**
 * safe-json-extract — internal truncation recovery (v2)
 *
 * Author: Eliezer Tavares de Oliveira
 * License: MIT
 *
 * Closes cut-off strings, arrays and objects in stack order and
 * discards a final incomplete field or element instead of emitting
 * invalid JSON. String-aware: braces inside strings do not count.
 */

'use strict';

const { isOpen, isClose, matchingClose } = require('./scanner');

/**
 * Removes stray closers and inserts missing closers before a
 * mismatched closer, e.g. {"a":[1,2} becomes {"a":[1,2]}.
 */
function fixMismatchedClosers(input) {
  const stack = [];
  let quote = null;
  let out = '';

  for (let i = 0; i < input.length; i++) {
    const char = input[i];

    if (quote !== null) {
      out += char;
      if (char === '\\' && i + 1 < input.length) {
        out += input[++i];
      } else if (char === quote) {
        quote = null;
      }
      continue;
    }

    if (char === '"' || char === "'") {
      quote = char;
      out += char;
    } else if (isOpen(char)) {
      stack.push(char);
      out += char;
    } else if (isClose(char)) {
      const wanted = char === '}' ? '{' : '[';
      const at = stack.lastIndexOf(wanted);
      if (at === -1) {
        // Stray closer with nothing to close: drop it.
        continue;
      }
      while (stack.length - 1 > at) {
        out += matchingClose(stack.pop());
      }
      stack.pop();
      out += char;
    } else {
      out += char;
    }
  }

  return out;
}

/**
 * Analyses the tail of a (possibly truncated) structure.
 * Returns the open stack, whether scanning ended inside a string,
 * where that string started, and the positions needed to discard
 * the final incomplete field or element.
 */
function analyse(input) {
  const stack = [];
  let quote = null;
  let stringStart = -1;
  // For each depth, the index where the current field/element began
  // (just after the opening bracket or the last top-level comma).
  const segmentStartByDepth = [];
  // For each depth, whether a top-level ':' was seen in the segment.
  const colonByDepth = [];

  for (let i = 0; i < input.length; i++) {
    const char = input[i];

    if (quote !== null) {
      if (char === '\\') {
        i++;
      } else if (char === quote) {
        quote = null;
      }
      continue;
    }

    if (char === '"' || char === "'") {
      quote = char;
      stringStart = i;
    } else if (isOpen(char)) {
      stack.push(char);
      segmentStartByDepth[stack.length] = i + 1;
      colonByDepth[stack.length] = false;
    } else if (isClose(char)) {
      stack.pop();
    } else if (char === ',' && stack.length > 0) {
      segmentStartByDepth[stack.length] = i + 1;
      colonByDepth[stack.length] = false;
    } else if (char === ':' && stack.length > 0) {
      colonByDepth[stack.length] = true;
    }
  }

  return { stack, quote, stringStart, segmentStartByDepth, colonByDepth };
}

function closeStack(text, stack) {
  let out = text;
  for (let i = stack.length - 1; i >= 0; i--) {
    out += matchingClose(stack[i]);
  }
  return out;
}

const PARTIAL_LITERAL = /^(t|tr|tru|f|fa|fal|fals|n|nu|nul)$/;
const COMPLETE_NUMBER = /^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?$/;

/**
 * Recovers a truncated JSON text. Complete fields and elements are
 * preserved; a final incomplete field/element is discarded; a
 * cut-off string value is closed and kept.
 */
function recoverTruncated(input) {
  let text = fixMismatchedClosers(input.trimEnd());

  // Each iteration either finishes or shortens the text, so this
  // always terminates; the bound is only a safety net.
  for (let guard = 0; guard < 1000; guard++) {
    const info = analyse(text);
    const { stack, quote } = info;
    const depth = stack.length;

    if (depth === 0 && quote === null) {
      return text;
    }

    if (quote !== null) {
      const inObject = depth > 0 && stack[depth - 1] === '{';
      const isKey = inObject && !info.colonByDepth[depth];
      if (isKey) {
        // Cut off in the middle of a key: discard the whole field.
        text = text.slice(0, info.segmentStartByDepth[depth]).trimEnd();
        continue;
      }
      // Cut off inside a value/element string: close it, dropping a
      // dangling escape or incomplete \uXXXX sequence first.
      let body = text;
      const dangling = body.match(/\\(u[0-9a-fA-F]{0,3})?$/);
      if (dangling) {
        body = body.slice(0, body.length - dangling[0].length);
      }
      return closeStack(body + quote, stack);
    }

    const trimmed = text.trimEnd();
    const last = trimmed[trimmed.length - 1];

    if (last === ',' || last === '{' || last === '[') {
      if (last === ',') {
        text = trimmed.slice(0, -1);
        continue;
      }
      return closeStack(trimmed, stack);
    }

    if (last === ':') {
      // Key with no value yet: discard the field.
      text = text.slice(0, info.segmentStartByDepth[depth]).trimEnd();
      continue;
    }

    // Inspect the final bare token (literal, number or identifier).
    const segmentStart = info.segmentStartByDepth[depth] || 0;
    const segment = text.slice(segmentStart);
    const colonAt = segment.indexOf(':');
    const valuePart = (colonAt === -1 ? segment : segment.slice(colonAt + 1)).trim();

    const inObject = depth > 0 && stack[depth - 1] === '{';
    if (inObject && !info.colonByDepth[depth]) {
      // Segment holds only a key, complete or not: discard it.
      text = text.slice(0, segmentStart).trimEnd();
      continue;
    }

    if (valuePart === '') {
      // Segment holds only a key (or nothing): discard it.
      text = text.slice(0, segmentStart).trimEnd();
      continue;
    }

    if (PARTIAL_LITERAL.test(valuePart) ||
        (/^-?[\d.eE+-]+$/.test(valuePart) && !COMPLETE_NUMBER.test(valuePart) &&
         !/^-?\d+\.$/.test(valuePart))) {
      // Incomplete literal or number: discard field/element.
      text = text.slice(0, segmentStart).trimEnd();
      continue;
    }

    if (/^-?\d+\.$/.test(valuePart)) {
      // "12." cut off: keep the integer part.
      text = trimmed.slice(0, -1);
      continue;
    }

    // Ends with a complete value, a closed string or a closed
    // nested structure: just close what is still open.
    return closeStack(trimmed, stack);
  }

  return text;
}

module.exports = { recoverTruncated, fixMismatchedClosers };
