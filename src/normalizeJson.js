/**
 * safe-json-extract
 *
 * Author: Eliezer Tavares de Oliveira
 * License: MIT
 */

'use strict';

const { setOwn } = require('./internal/scanner');

function isPlainObject(value) {
  if (value === null || typeof value !== 'object') return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function normalize(value, seen) {
  if (Array.isArray(value)) {
    if (seen.has(value)) return seen.get(value);
    const copy = [];
    seen.set(value, copy);
    for (const item of value) {
      copy.push(normalize(item, seen));
    }
    return copy;
  }

  if (!isPlainObject(value)) {
    return value;
  }

  if (seen.has(value)) return seen.get(value);
  const normalized = {};
  seen.set(value, normalized);

  for (const key of Object.keys(value)) {
    const lower = key.toLowerCase();
    let target = lower;
    if (Object.prototype.hasOwnProperty.call(normalized, target)) {
      // Collision rule: the first key wins the normalised name;
      // later colliding keys are preserved with a numeric suffix
      // (name_2, name_3, ...) instead of silently overwriting.
      let suffix = 2;
      while (Object.prototype.hasOwnProperty.call(normalized, lower + '_' + suffix)) {
        suffix++;
      }
      target = lower + '_' + suffix;
    }
    setOwn(normalized, target, normalize(value[key], seen));
  }

  return normalized;
}

/**
 * Normalizes JSON object keys to lowercase, recursively.
 * Normaliza chaves de objetos JSON.
 *
 * Nested objects and arrays are normalized too. When two keys
 * collide after lowercasing, the first keeps the normalised name
 * and later ones are preserved with a numeric suffix (name_2,
 * name_3, ...), so no data is silently lost. Non-plain values
 * (Date, class instances, primitives) are returned unchanged, and
 * circular references are preserved as cycles in the copy.
 *
 * @param {*} obj - Value to normalize.
 * @returns {*} A normalized copy. Never throws on plain data.
 */
function normalizeJson(obj) {
  if (!obj || typeof obj !== 'object') {
    return obj;
  }
  return normalize(obj, new WeakMap());
}

module.exports = normalizeJson;
