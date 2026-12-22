/**
 * safe-json-extract — internal partial reconstruction
 *
 * Author: Eliezer Tavares de Oliveira
 * License: MIT
 *
 * Salvages complete fields and elements from a structure that is
 * otherwise unparseable, recursively: a broken object inside an
 * array does not take its neighbours down, and a broken nested
 * value does not take the whole object down.
 */

'use strict';

const { splitTopLevel, topLevelColon, setOwn } = require('./scanner');
const { readString, decodeSingleQuoted } = require('./repairCore');

/**
 * Parses a raw key token: double-quoted, single-quoted or bare
 * identifier. Returns null when the token is not a usable key.
 */
function parseKey(raw) {
  const token = raw.trim();
  if (token === '') return null;

  if (token[0] === '"' || token[0] === "'") {
    const { body, end, terminated } = readString(token, 0);
    if (!terminated || token.slice(end).trim() !== '') return null;
    if (token[0] === "'") return decodeSingleQuoted(body);
    try {
      return JSON.parse(token);
    } catch {
      return body;
    }
  }

  if (/^[A-Za-z_$][A-Za-z0-9_$-]*$/.test(token)) {
    return token;
  }
  return null;
}

/**
 * Attempts to salvage a value from raw text. `repairValue` is the
 * full repair pipeline (injected to avoid a circular require); it
 * returns a JSON string or null. Returns { ok, value }.
 */
function salvageValue(raw, repairValue) {
  const text = raw.trim();
  if (text === '') return { ok: false };

  try {
    return { ok: true, value: JSON.parse(text) };
  } catch {
    // fall through to repair
  }

  const repaired = repairValue(text);
  if (repaired !== null) {
    try {
      return { ok: true, value: JSON.parse(repaired) };
    } catch {
      // fall through
    }
  }

  return { ok: false };
}

/**
 * Partially reconstructs an object from its raw text (with or
 * without the outer braces). Complete fields are kept, broken
 * fields are skipped. Returns null when nothing can be salvaged.
 */
function partialObject(raw, repairValue) {
  let inner = raw.trim();
  if (inner.startsWith('{')) inner = inner.slice(1);
  if (inner.endsWith('}')) inner = inner.slice(0, -1);

  const result = {};
  let salvaged = 0;

  for (const segment of splitTopLevel(inner)) {
    const colon = topLevelColon(segment);
    if (colon === -1) continue;

    const key = parseKey(segment.slice(0, colon));
    if (key === null) continue;

    const { ok, value } = salvageValue(segment.slice(colon + 1), repairValue);
    if (!ok) continue;

    setOwn(result, key, value);
    salvaged++;
  }

  return salvaged > 0 ? result : null;
}

/**
 * Partially reconstructs an array from its raw text (with or
 * without the outer brackets). Broken elements are skipped,
 * complete neighbours are kept in order. Returns null when no
 * element can be salvaged; an empty array stays an empty array.
 */
function partialArray(raw, repairValue) {
  let inner = raw.trim();
  if (inner.startsWith('[')) inner = inner.slice(1);
  if (inner.endsWith(']')) inner = inner.slice(0, -1);
  if (inner.trim() === '') return [];

  const result = [];
  for (const segment of splitTopLevel(inner)) {
    if (segment.trim() === '') continue;
    const { ok, value } = salvageValue(segment, repairValue);
    if (ok) result.push(value);
  }

  return result.length > 0 ? result : null;
}

module.exports = { partialObject, partialArray, parseKey };
