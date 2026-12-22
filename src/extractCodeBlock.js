/**
 * safe-json-extract
 *
 * Author: Eliezer Tavares de Oliveira
 * License: MIT
 */

'use strict';

/**
 * Extracts the first Markdown code block.
 * Extrai o primeiro bloco de código Markdown.
 *
 * @param {string} input - Raw text, possibly containing fences.
 * @returns {{language: string, content: string}|null} The block's
 *   language tag ('' when absent) and trimmed content, or null
 *   when there is no fenced block. Never throws.
 */
function extractCodeBlock(input) {
  if (typeof input !== 'string') {
    return null;
  }

  const regex = /```([\w-]*)[ \t]*\r?\n([\s\S]*?)```/;
  const match = input.match(regex);

  if (!match) {
    return null;
  }

  return {
    language: match[1] || '',
    content: match[2].trim()
  };
}

module.exports = extractCodeBlock;
