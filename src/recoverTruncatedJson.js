/**
 * safe-json-extract
 *
 * Author: Eliezer Tavares de Oliveira
 * License: MIT
 */

'use strict';

const { recoverTruncated } = require('./internal/truncate');

/**
 * Attempts to recover truncated JSON (truncation recovery v2).
 *
 * Closes a cut-off string value, then arrays and objects in stack
 * order, and discards a final incomplete field or element instead
 * of emitting invalid JSON. Braces inside strings do not count.
 *
 * @param {string} input - Possibly truncated JSON text.
 * @returns {string} Recovered JSON text. Non-string input is
 *   returned unchanged. Never throws.
 */
function recoverTruncatedJson(input) {
  if (typeof input !== 'string') {
    return input;
  }
  return recoverTruncated(input);
}

module.exports = recoverTruncatedJson;
