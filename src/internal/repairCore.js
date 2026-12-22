/**
 * safe-json-extract — internal token-level repair
 *
 * Author: Eliezer Tavares de Oliveira
 * License: MIT
 *
 * Repairs common LLM JSON mistakes token by token instead of with
 * global replacements, so apostrophes inside text, comment markers
 * inside strings and similar content survive untouched:
 * single-quoted strings, unquoted keys, // and block comments,
 * trailing commas, markdown fences and Python-style literals.
 */

'use strict';

const IDENT_START = /[A-Za-z_$]/;
const IDENT_PART = /[A-Za-z0-9_$-]/;

/**
 * Decodes the body of a single-quoted string, honouring backslash
 * escapes, so it can be re-emitted as a valid JSON string.
 */
function decodeSingleQuoted(body) {
  let out = '';
  for (let i = 0; i < body.length; i++) {
    const char = body[i];
    if (char !== '\\' || i + 1 >= body.length) {
      out += char;
      continue;
    }
    const next = body[++i];
    switch (next) {
      case 'n': out += '\n'; break;
      case 't': out += '\t'; break;
      case 'r': out += '\r'; break;
      case 'b': out += '\b'; break;
      case 'f': out += '\f'; break;
      case 'u': {
        const hex = body.slice(i + 1, i + 5);
        if (/^[0-9a-fA-F]{4}$/.test(hex)) {
          out += String.fromCharCode(parseInt(hex, 16));
          i += 4;
        } else {
          out += 'u';
        }
        break;
      }
      default:
        // Covers \', \" and \\, plus unknown escapes kept literally.
        out += next;
    }
  }
  return out;
}

/**
 * Sanitises the body of a double-quoted string: raw control
 * characters are escaped and invalid escape sequences are made
 * literal. Valid content is returned unchanged.
 */
function sanitiseDoubleQuoted(body) {
  let out = '';
  for (let i = 0; i < body.length; i++) {
    const char = body[i];
    if (char === '\\') {
      const next = body[i + 1];
      if (next !== undefined && '"\\/bfnrt'.includes(next)) {
        out += char + next;
        i++;
      } else if (next === 'u' && /^[0-9a-fA-F]{4}$/.test(body.slice(i + 2, i + 6))) {
        out += body.slice(i, i + 6);
        i += 5;
      } else {
        out += '\\\\';
      }
      continue;
    }
    if (char < ' ') {
      out += JSON.stringify(char).slice(1, -1);
    } else {
      out += char;
    }
  }
  return out;
}

/**
 * Reads a quoted string starting at `start`. Returns the raw body,
 * the index just past the closing quote (or end of input when the
 * string is unterminated) and whether it was terminated.
 */
function readString(input, start) {
  const quote = input[start];
  let i = start + 1;
  while (i < input.length) {
    const char = input[i];
    if (char === '\\') {
      i += 2;
      continue;
    }
    if (char === quote) {
      return { body: input.slice(start + 1, i), end: i + 1, terminated: true };
    }
    i++;
  }
  return { body: input.slice(start + 1), end: input.length, terminated: false };
}

const PYTHON_LITERALS = { True: 'true', False: 'false', None: 'null', undefined: 'null' };

/**
 * Token-level repair of a JSON-ish text. The result is trimmed.
 * Structure-level recovery (truncation, partial reconstruction)
 * lives in truncate.js and partial.js; this layer only fixes
 * tokens and never drops fields.
 */
function repairTokens(input) {
  let out = '';
  let i = 0;
  // Last significant (non-space) character emitted, for context.
  let lastSignificant = '';

  function emit(text) {
    out += text;
    const trimmed = text.trimEnd();
    if (trimmed !== '') {
      lastSignificant = trimmed[trimmed.length - 1];
    }
  }

  while (i < input.length) {
    const char = input[i];

    // Markdown fence outside strings: ``` or ```json etc.
    if (char === '`' && input.startsWith('```', i)) {
      i += 3;
      while (i < input.length && /[A-Za-z]/.test(input[i])) i++;
      continue;
    }

    // Comments outside strings.
    if (char === '/' && input[i + 1] === '/') {
      while (i < input.length && input[i] !== '\n') i++;
      continue;
    }
    if (char === '/' && input[i + 1] === '*') {
      const close = input.indexOf('*/', i + 2);
      i = close === -1 ? input.length : close + 2;
      emit(' ');
      continue;
    }

    // Strings: single-quoted become double-quoted; apostrophes
    // inside double-quoted text are never touched.
    if (char === '"' || char === "'") {
      const { body, end, terminated } = readString(input, i);
      if (char === "'") {
        emit(JSON.stringify(decodeSingleQuoted(body)));
      } else {
        emit('"' + sanitiseDoubleQuoted(body) + (terminated ? '"' : ''));
      }
      i = end;
      continue;
    }

    // Identifiers: unquoted keys and Python-style literals.
    if (IDENT_START.test(char)) {
      let j = i + 1;
      while (j < input.length && IDENT_PART.test(input[j])) j++;
      const word = input.slice(i, j);

      // Look ahead past spaces for a ':' (or '=' used as ':').
      let k = j;
      while (k < input.length && (input[k] === ' ' || input[k] === '\t')) k++;
      const separator = input[k];

      if ((separator === ':' || separator === '=') &&
          (lastSignificant === '{' || lastSignificant === ',')) {
        emit(JSON.stringify(word));
        i = j;
        continue;
      }

      if (Object.prototype.hasOwnProperty.call(PYTHON_LITERALS, word) &&
          (lastSignificant === ':' || lastSignificant === ',' ||
           lastSignificant === '[' || lastSignificant === '')) {
        emit(PYTHON_LITERALS[word]);
        i = j;
        continue;
      }

      emit(word);
      i = j;
      continue;
    }

    // '=' used as key/value separator after a quoted key.
    if (char === '=' && lastSignificant === '"') {
      emit(':');
      i++;
      continue;
    }

    // Trailing comma: drop it when the next significant token
    // closes a structure.
    if (char === ',') {
      let k = i + 1;
      while (k < input.length && /\s/.test(input[k])) k++;
      if (input[k] === '}' || input[k] === ']') {
        i++;
        continue;
      }
      emit(char);
      i++;
      continue;
    }

    emit(char);
    i++;
  }

  return out.trim();
}

module.exports = { repairTokens, readString, decodeSingleQuoted };
