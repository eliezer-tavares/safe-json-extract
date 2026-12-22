/**
 * safe-json-extract
 *
 * Author: Eliezer Tavares de Oliveira
 * License: MIT
 */

'use strict';

/**
 * Parses JSON safely, without throwing.
 * Faz parse de JSON sem lançar exceções.
 *
 * @param {string} input - JSON text.
 * @returns {{ok: true, data: *}|{ok: false, error: string}}
 *   Structured result. Never throws.
 */
function safeParse(input) {
  try {
    return {
      ok: true,
      data: JSON.parse(input)
    };
  } catch (error) {
    return {
      ok: false,
      error: error.message
    };
  }
}

module.exports = safeParse;
