/**
 * safe-json-extract
 *
 * Author: Eliezer Tavares de Oliveira
 * License: MIT
 */

'use strict';

const { repairTokens } = require('./internal/repairCore');
const { recoverTruncated } = require('./internal/truncate');
const { partialObject, partialArray } = require('./internal/partial');
const { candidateSpans } = require('./internal/scanner');

function tryParse(text) {
  try {
    JSON.parse(text);
    return true;
  } catch {
    return false;
  }
}

/**
 * Full repair pipeline for one candidate structure: token repair,
 * then truncation recovery, then partial reconstruction.
 * Returns a JSON string, or null when nothing can be salvaged.
 */
function repairCandidate(candidate) {
  const tokenRepaired = repairTokens(candidate);
  if (tryParse(tokenRepaired)) {
    return tokenRepaired;
  }

  const recovered = recoverTruncated(tokenRepaired);
  if (tryParse(recovered)) {
    return recovered;
  }

  const trimmed = recovered.trim();
  const partial = trimmed.startsWith('[')
    ? partialArray(trimmed, repairCandidate)
    : partialObject(trimmed, repairCandidate);
  if (partial !== null) {
    return JSON.stringify(partial);
  }

  return null;
}

/**
 * Attempts to repair common JSON mistakes.
 * Tenta corrigir erros comuns de JSON.
 *
 * Token-level repair (single-quoted strings without corrupting
 * apostrophes, unquoted keys, comments, trailing commas, markdown
 * fences, Python-style literals), then truncation recovery, then
 * partial reconstruction of complete fields and elements. When the
 * input mixes prose with a structure, the repaired structure is
 * returned. Input with no salvageable structure is returned after
 * token repair and trimming, as before.
 *
 * @param {string} input - JSON-ish text, possibly with prose.
 * @returns {string} Repaired JSON text, or '' for non-string
 *   input. Never throws.
 */
function repairJson(input) {
  if (typeof input !== 'string') {
    return '';
  }

  const tokenRepaired = repairTokens(input);
  if (tryParse(tokenRepaired)) {
    return tokenRepaired;
  }

  // Try each candidate structure in the token-repaired text, in
  // order of appearance, objects and arrays alike.
  const spans = [
    ...candidateSpans(tokenRepaired, '{'),
    ...candidateSpans(tokenRepaired, '[')
  ].sort((a, b) => a.start - b.start);

  for (const span of spans) {
    const candidate = span.end === -1
      ? tokenRepaired.slice(span.start)
      : tokenRepaired.slice(span.start, span.end);
    const repaired = repairCandidate(candidate);
    if (repaired !== null) {
      return repaired;
    }
  }

  return tokenRepaired;
}

module.exports = repairJson;
