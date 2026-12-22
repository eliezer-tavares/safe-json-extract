/**
 * safe-json-extract
 *
 * Author: Eliezer Tavares de Oliveira
 * License: MIT
 */

'use strict';

const extractAllJson = require('./extractAllJson');

/**
 * Returns the first valid JSON object in the input.
 * Convenience over extractAllJson.
 *
 * @param {string} input - Raw text, possibly containing prose.
 * @returns {object|null} The first parsed object, or null when
 *   none is present. Never throws.
 */
function extractFirstValid(input) {
  const list = extractAllJson(input);
  return list.length === 0 ? null : list[0];
}

module.exports = extractFirstValid;
