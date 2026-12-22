/**
 * safe-json-extract
 *
 * Author: Eliezer Tavares de Oliveira
 * License: MIT
 */

'use strict';

const { extractAll } = require('./internal/extract');

/**
 * Extracts every valid JSON object present in the input, in order
 * of appearance. Invalid candidates are skipped without blocking
 * later ones; nested objects are salvaged from invalid parents.
 *
 * @param {string} input - Raw text, possibly containing prose.
 * @returns {object[]} Parsed objects, possibly empty. Never throws.
 */
function extractAllJson(input) {
  if (typeof input !== 'string') {
    return [];
  }
  return extractAll(input, '{');
}

module.exports = extractAllJson;
