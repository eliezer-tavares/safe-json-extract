/**
 * safe-json-extract
 *
 * Author: Eliezer Tavares de Oliveira
 * License: MIT
 */

'use strict';

/**
 * Checks if a string is valid JSON. Strict validation, no repair.
 * Verifica se uma string é um JSON válido.
 *
 * @param {string} input - Text to validate.
 * @returns {boolean} True only when JSON.parse accepts the whole
 *   string. Never throws.
 */
function isJson(input) {
  if (typeof input !== 'string') {
    return false;
  }

  try {
    JSON.parse(input);
    return true;
  } catch {
    return false;
  }
}

module.exports = isJson;
