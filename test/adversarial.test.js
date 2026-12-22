const test = require('node:test');
const assert = require('node:assert');

const {
  extractJson,
  extractArray,
  extractAllJson,
  extractCodeBlock,
  repairJson,
  recoverTruncatedJson,
  normalizeJson,
  parseLLMResponse
} = require('../src');

// --- Scanner: strings and escapes (roadmap 1.2.0, item 1) ---

test('extractJson ignores braces inside strings', () => {
  assert.deepStrictEqual(
    extractJson('prefix {"note":"use {x} and } here","a":1} suffix'),
    { note: 'use {x} and } here', a: 1 }
  );
});

test('extractJson honours escaped quotes inside strings', () => {
  assert.deepStrictEqual(
    extractJson('{"quote":"she said \\"hi {there}\\"","a":2}'),
    { quote: 'she said "hi {there}"', a: 2 }
  );
});

test('extractArray ignores brackets inside strings', () => {
  assert.deepStrictEqual(
    extractArray('list: ["a]b", "[c]", 3] end'),
    ['a]b', '[c]', 3]
  );
});

test('invalid candidate does not block a later valid object', () => {
  assert.deepStrictEqual(
    extractJson('{not json} then {"ok":true}'),
    { ok: true }
  );
});

test('invalid candidate does not block a later valid array', () => {
  assert.deepStrictEqual(
    extractArray('[1, oops] then [4,5]'),
    [4, 5]
  );
});

test('extractAllJson salvages nested object from invalid parent', () => {
  assert.deepStrictEqual(
    extractAllJson('{"outer": {"inner":1}, broken} {"second":2}'),
    [{ inner: 1 }, { second: 2 }]
  );
});

// --- repairJson by tokens (item 2) ---

test('repairJson keeps apostrophe inside double-quoted text', () => {
  assert.strictEqual(
    repairJson('{"name":"O\'Brien"}'),
    '{"name":"O\'Brien"}'
  );
});

test('repairJson converts single-quoted strings with escapes', () => {
  assert.deepStrictEqual(
    JSON.parse(repairJson("{'name':'O\\'Brien','note':'it\\'s {fine}'}")),
    { name: "O'Brien", note: "it's {fine}" }
  );
});

test('repairJson quotes unquoted keys, including hyphenated', () => {
  assert.deepStrictEqual(
    JSON.parse(repairJson('{name: "Eliezer", content-type: "json", age: 42}')),
    { name: 'Eliezer', 'content-type': 'json', age: 42 }
  );
});

test('repairJson removes comments outside strings only', () => {
  assert.deepStrictEqual(
    JSON.parse(repairJson('{"url":"https://example.com/a//b", /* pick */ "a":1} // done')),
    { url: 'https://example.com/a//b', a: 1 }
  );
});

test('repairJson converts Python-style literals', () => {
  assert.deepStrictEqual(
    JSON.parse(repairJson('{"ok": True, "no": False, "x": None}')),
    { ok: true, no: false, x: null }
  );
});

test('repairJson escapes raw newlines inside strings', () => {
  assert.deepStrictEqual(
    JSON.parse(repairJson('{"a":"line1\nline2"}')),
    { a: 'line1\nline2' }
  );
});

// --- Truncation recovery v2 (item 3) ---

test('recoverTruncatedJson closes cut-off string value', () => {
  assert.strictEqual(
    recoverTruncatedJson('{"name":"Elie'),
    '{"name":"Elie"}'
  );
});

test('recoverTruncatedJson discards cut-off key field', () => {
  assert.deepStrictEqual(
    JSON.parse(recoverTruncatedJson('{"a":1,"nam')),
    { a: 1 }
  );
});

test('recoverTruncatedJson closes arrays and objects in stack order', () => {
  assert.deepStrictEqual(
    JSON.parse(recoverTruncatedJson('{"a":[1,{"b":2}')),
    { a: [1, { b: 2 }] }
  );
});

test('recoverTruncatedJson discards incomplete literal and trailing comma', () => {
  assert.deepStrictEqual(
    JSON.parse(recoverTruncatedJson('{"a":1,"b": tru')),
    { a: 1 }
  );
  assert.deepStrictEqual(
    JSON.parse(recoverTruncatedJson('[1,2,')),
    [1, 2]
  );
});

test('recoverTruncatedJson fixes mismatched closer', () => {
  assert.deepStrictEqual(
    JSON.parse(recoverTruncatedJson('{"a":[1,2}')),
    { a: [1, 2] }
  );
});

test('recoverTruncatedJson ignores braces inside strings', () => {
  assert.deepStrictEqual(
    JSON.parse(recoverTruncatedJson('{"a":"x}y"')),
    { a: 'x}y' }
  );
});

// --- Partial reconstruction and nested recovery (item 4) ---

test('parseLLMResponse salvages complete fields from broken object', () => {
  const result = parseLLMResponse('{"name":"Eliezer","age":42,"broken":@@@}');
  assert.strictEqual(result.ok, true);
  assert.deepStrictEqual(result.data, { name: 'Eliezer', age: 42 });
});

test('parseLLMResponse keeps array neighbours of a broken element', () => {
  const result = parseLLMResponse('[{"a":1}, {broken}, {"b":2}]');
  assert.strictEqual(result.ok, true);
  assert.deepStrictEqual(result.data, [{ a: 1 }, { b: 2 }]);
});

test('parseLLMResponse repairs broken object nested in array', () => {
  const result = parseLLMResponse("[{'a':1}, {b: 2}]");
  assert.strictEqual(result.ok, true);
  assert.deepStrictEqual(result.data, [{ a: 1 }, { b: 2 }]);
});

test('parseLLMResponse repairs broken array nested in object', () => {
  const result = parseLLMResponse("{'items': [1, 2,], 'total': 3}");
  assert.strictEqual(result.ok, true);
  assert.deepStrictEqual(result.data, { items: [1, 2], total: 3 });
});

test('parseLLMResponse recovers truncated response', () => {
  const result = parseLLMResponse('Here: {"name":"Eliezer","tags":["a","b"');
  assert.strictEqual(result.ok, true);
  assert.deepStrictEqual(result.data, { name: 'Eliezer', tags: ['a', 'b'] });
});

// --- normalizeJson recursive (item 5) ---

test('normalizeJson recurses into nested objects and arrays', () => {
  assert.deepStrictEqual(
    normalizeJson({ User: { Name: 'Eliezer', Tags: [{ Label: 'x' }] } }),
    { user: { name: 'Eliezer', tags: [{ label: 'x' }] } }
  );
});

test('normalizeJson collision keeps both values with suffix', () => {
  assert.deepStrictEqual(
    normalizeJson({ Name: 'first', name: 'second', NAME: 'third' }),
    { name: 'first', name_2: 'second', name_3: 'third' }
  );
});

test('normalizeJson does not pollute prototype via __proto__ key', () => {
  const input = JSON.parse('{"__PROTO__":{"polluted":true},"A":1}');
  const result = normalizeJson(input);
  assert.strictEqual({}.polluted, undefined);
  assert.strictEqual(Object.prototype.hasOwnProperty.call(result, '__proto__'), true);
  assert.strictEqual(result.a, 1);
});

// --- Code block bugfix ---

test('extractCodeBlock returns clean content without stray backticks', () => {
  const result = extractCodeBlock('Text\n\n```json\n{"x":1}\n```\n');
  assert.strictEqual(result.language, 'json');
  assert.strictEqual(result.content, '{"x":1}');
});

// --- Robustness ---

test('empty and non-string inputs never throw', () => {
  assert.strictEqual(parseLLMResponse('').ok, false);
  assert.strictEqual(parseLLMResponse(null).ok, false);
  assert.strictEqual(extractJson(''), null);
  assert.deepStrictEqual(extractAllJson(''), []);
  assert.strictEqual(repairJson(null), '');
});

test('large input with many braces completes quickly', () => {
  const filler = 'prose {not json} '.repeat(5000);
  const started = Date.now();
  const result = parseLLMResponse(filler + '{"ok":true}');
  assert.strictEqual(result.ok, true);
  assert.deepStrictEqual(result.data, { ok: true });
  assert.ok(Date.now() - started < 5000, 'should not take seconds');
});
