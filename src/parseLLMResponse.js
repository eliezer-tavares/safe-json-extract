/**
 * safe-json-extract
 *
 * Author: Eliezer Tavares de Oliveira
 * Computer Engineering Student — UNIVESP
 * License: MIT
 */

'use strict';

const repairJson = require('./repairJson');
const safeParse = require('./safeParse');
const extractJson = require('./extractJson');
const extractArray = require('./extractArray');

/**
 * High-level pipeline for a raw LLM response: direct extraction of
 * the first valid object or array, then the repair pipeline
 * (token repair, truncation recovery, partial reconstruction).
 *
 * @param {string} input - Raw LLM output.
 * @returns {{ok: boolean, repaired: boolean, sourceType: string,
 *   data?: *, error?: string}} Structured result; `sourceType` is
 *   'json' for direct extraction, 'repaired-json' when repair was
 *   needed and 'unknown' on failure. Never throws.
 */
function parseLLMResponse(input) {
  if (typeof input !== 'string') {
    return {
      ok: false,
      repaired: false,
      sourceType: 'unknown',
      error: 'Input must be a string'
    };
  }

  // Whichever structure opens first wins, so an object nested in
  // an array response is not mistaken for the whole response.
  const firstObject = input.indexOf('{');
  const firstArray = input.indexOf('[');
  const arrayFirst =
    firstArray !== -1 && (firstObject === -1 || firstArray < firstObject);

  const extracted = arrayFirst ? extractArray(input) : extractJson(input);
  if (extracted !== null) {
    return {
      ok: true,
      repaired: false,
      sourceType: 'json',
      data: extracted
    };
  }

  const repaired = repairJson(input);
  const parsed = safeParse(repaired);

  if (parsed.ok) {
    return {
      ok: true,
      repaired: true,
      sourceType: 'repaired-json',
      data: parsed.data
    };
  }

  const fallback = arrayFirst ? extractJson(input) : extractArray(input);
  if (fallback !== null) {
    return {
      ok: true,
      repaired: false,
      sourceType: 'json',
      data: fallback
    };
  }

  return {
    ok: false,
    repaired: false,
    sourceType: 'unknown',
    error: 'Unable to parse response'
  };
}

module.exports = parseLLMResponse;
