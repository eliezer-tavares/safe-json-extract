/**
 * safe-json-extract
 *
 * Author: Eliezer Tavares de Oliveira
 * License: MIT
 */

'use strict';

const { extractFirst } = require('./internal/extract');

/**
 * Extracts the first valid JSON array from text.
 * Extrai o primeiro array JSON válido encontrado.
 *
 * Brackets inside strings do not affect nesting, and an invalid
 * candidate array does not block a later valid one.
 *
 * @param {string} input - Raw text, possibly containing prose.
 * @returns {Array|null} The parsed array, or null when no valid
 *   JSON array is present. Never throws.
 */
function extractArray(input) {
  if (typeof input !== 'string') {
    return null;
  }
  return extractFirst(input, '[');
}

module.exports = extractArray;
