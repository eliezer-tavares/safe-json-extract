// ES module entry point. The implementation stays CommonJS in
// src/index.js; this wrapper re-exports it with named exports so
// `import { extractJson } from 'safe-json-extract'` works.
import pkg from './index.js';

export const {
  extractJson,
  extractArray,
  extractAllJson,
  extractFirstValid,
  extractCodeBlock,
  extractAllCodeBlocks,
  isJson,
  safeParse,
  repairJson,
  recoverTruncatedJson,
  normalizeJson,
  parseLLMResponse,
  createJsonStreamParser,
  parseJsonStream,
  collectJsonStream
} = pkg;

export default pkg;
