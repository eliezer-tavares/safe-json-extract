/**
 * safe-json-extract
 *
 * Author: Eliezer Tavares de Oliveira
 * Computer Engineering Student — UNIVESP
 * License: MIT
 */

'use strict';

const { extractFirst } = require('./internal/extract');

/**
 * Extracts the first valid JSON object from text.
 * Extrai o primeiro objeto JSON válido encontrado.
 *
 * Braces inside strings do not affect nesting, and an invalid
 * candidate object does not block a later valid one.
 *
 * @param {string} input - Raw text, possibly containing prose.
 * @returns {object|null} The parsed object, or null when no valid
 *   JSON object is present. Never throws.
 */
function extractJson(input) {
  if (typeof input !== 'string') {
    return null;
  }
  return extractFirst(input, '{');
}

module.exports = extractJson;
