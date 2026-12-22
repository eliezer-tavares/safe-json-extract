/**
 * safe-json-extract — internal scanner
 *
 * Author: Eliezer Tavares de Oliveira
 * License: MIT
 *
 * String-aware structural scanning shared by extraction, repair,
 * truncation recovery and partial reconstruction. Braces and brackets
 * inside single- or double-quoted strings never affect nesting depth,
 * and backslash escapes inside strings are honoured.
 */

'use strict';

function isOpen(char) {
  return char === '{' || char === '[';
}

function isClose(char) {
  return char === '}' || char === ']';
}

function matchingClose(open) {
  return open === '{' ? '}' : ']';
}

/**
 * Finds the end (exclusive) of the balanced structure that starts at
 * `start`, where input[start] is '{' or '['. Returns -1 when the
 * structure never closes (truncated input). A mismatched closer
 * (for example '}' while inside '[') ends the scan as unbalanced.
 */
function findBalancedEnd(input, start) {
  const stack = [];
  let quote = null;

  for (let i = start; i < input.length; i++) {
    const char = input[i];

    if (quote !== null) {
      if (char === '\\') {
        i++; // skip the escaped character
      } else if (char === quote) {
        quote = null;
      }
      continue;
    }

    if (char === '"' || char === "'") {
      quote = char;
    } else if (isOpen(char)) {
      stack.push(char);
    } else if (isClose(char)) {
      if (stack.length === 0) {
        return -1;
      }
      const open = stack.pop();
      if (matchingClose(open) !== char) {
        return -1;
      }
      if (stack.length === 0) {
        return i + 1;
      }
    }
  }

  return -1;
}

/**
 * Lists candidate structure spans in order of appearance.
 * Each span is { start, end, open } with end exclusive; end is -1
 * for a truncated candidate that runs to the end of the input.
 * Only spans opening with `openChar` are returned, but nesting of
 * the other bracket type is respected while scanning.
 */
function candidateSpans(input, openChar) {
  const spans = [];
  let i = 0;

  while (i < input.length) {
    if (input[i] === openChar) {
      const end = findBalancedEnd(input, i);
      spans.push({ start: i, end, open: openChar });
      if (end === -1) {
        // Truncated outer candidate: nested candidates inside it
        // may still be complete, so keep scanning inside.
        i++;
      } else {
        // Skip past a balanced candidate; callers that need nested
        // salvage search inside the span explicitly.
        i = end;
      }
    } else {
      i++;
    }
  }

  return spans;
}

/**
 * Splits the inside of a structure on top-level commas, respecting
 * strings and nested structures. Returns the raw segment strings.
 */
function splitTopLevel(inner) {
  const segments = [];
  const stack = [];
  let quote = null;
  let segmentStart = 0;

  for (let i = 0; i < inner.length; i++) {
    const char = inner[i];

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
    } else if (isOpen(char)) {
      stack.push(char);
    } else if (isClose(char)) {
      if (stack.length > 0) {
        stack.pop();
      }
    } else if (char === ',' && stack.length === 0) {
      segments.push(inner.slice(segmentStart, i));
      segmentStart = i + 1;
    }
  }

  segments.push(inner.slice(segmentStart));
  return segments;
}

/**
 * Finds the first top-level ':' in a segment (the key/value
 * separator of an object field), respecting strings and nesting.
 * Returns -1 when there is none.
 */
function topLevelColon(segment) {
  const stack = [];
  let quote = null;

  for (let i = 0; i < segment.length; i++) {
    const char = segment[i];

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
    } else if (isOpen(char)) {
      stack.push(char);
    } else if (isClose(char)) {
      if (stack.length > 0) {
        stack.pop();
      }
    } else if (char === ':' && stack.length === 0) {
      return i;
    }
  }

  return -1;
}

/**
 * Assigns an own property without triggering the __proto__ setter,
 * so untrusted keys cannot mutate the object's prototype.
 */
function setOwn(target, key, value) {
  Object.defineProperty(target, key, {
    value,
    writable: true,
    enumerable: true,
    configurable: true
  });
}

module.exports = {
  isOpen,
  isClose,
  matchingClose,
  findBalancedEnd,
  candidateSpans,
  splitTopLevel,
  topLevelColon,
  setOwn
};
