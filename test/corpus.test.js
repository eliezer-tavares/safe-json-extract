const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const { parseLLMResponse } = require('../src');

// Public edge-case corpus: real broken LLM outputs, used as the
// acceptance test for every release (roadmap 1.2.0).
const corpus = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'fixtures', 'llm-outputs.json'), 'utf8')
);

for (const entry of corpus) {
  test('corpus: ' + entry.name, () => {
    const result = parseLLMResponse(entry.input);
    if (entry.expected === null) {
      assert.strictEqual(result.ok, false);
    } else {
      assert.strictEqual(result.ok, true, 'expected ok for: ' + entry.input);
      assert.deepStrictEqual(result.data, entry.expected);
    }
  });
}
