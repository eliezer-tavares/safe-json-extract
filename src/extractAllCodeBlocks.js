/**
 * safe-json-extract
 *
 * Author: Eliezer Tavares de Oliveira
 * License: MIT
 */

'use strict';

/**
 * Extracts every Markdown code block in the input, in order.
 *
 * @param {string} input - Raw text, possibly containing fences.
 * @returns {Array<{language: string, content: string}>} Blocks
 *   with language tag ('' when absent) and trimmed content,
 *   possibly empty. Never throws.
 */
function extractAllCodeBlocks(input) {
  if (typeof input !== 'string') {
    return [];
  }

  const regex = /```([\w-]*)[ \t]*\r?\n([\s\S]*?)```/g;
  const results = [];
  let match;

  while ((match = regex.exec(input)) !== null) {
    results.push({
      language: match[1] || '',
      content: match[2].trim()
    });
  }

  return results;
}

module.exports = extractAllCodeBlocks;
