/**
 * safe-json-extract — internal extraction
 *
 * Author: Eliezer Tavares de Oliveira
 * License: MIT
 */

'use strict';

const { candidateSpans } = require('./scanner');

/**
 * Returns every value that parses from a candidate span opening
 * with `openChar`, in order of appearance. An invalid candidate
 * never blocks later ones: its nested candidates are tried, then
 * scanning continues after it. Truncated candidates are skipped
 * here; recovery is the repair pipeline's job.
 */
function extractAll(input, openChar) {
  const results = [];
  const queue = candidateSpans(input, openChar);

  while (queue.length > 0) {
    const span = queue.shift();
    if (span.end === -1) {
      // Truncated: nested complete candidates were already queued
      // after it by candidateSpans.
      continue;
    }
    const candidate = input.slice(span.start, span.end);
    try {
      results.push(JSON.parse(candidate));
    } catch {
      // Salvage nested candidates inside the invalid span, in
      // position order, before moving on to later spans.
      const inner = candidateSpans(candidate.slice(1), openChar)
        .map(s => ({
          start: s.start + span.start + 1,
          end: s.end === -1 ? -1 : s.end + span.start + 1,
          open: openChar
        }));
      queue.unshift(...inner);
    }
  }

  return results;
}

/**
 * Returns the first value that parses from a candidate span
 * opening with `openChar`, or null.
 */
function extractFirst(input, openChar) {
  const all = extractAll(input, openChar);
  return all.length > 0 ? all[0] : null;
}

module.exports = { extractAll, extractFirst };
