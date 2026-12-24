const test = require('node:test');
const assert = require('node:assert');

const {
  createJsonStreamParser,
  parseJsonStream,
  collectJsonStream
} = require('../src/stream');

function feed(chunks, options) {
  const parser = createJsonStreamParser(options);
  const events = [];
  for (const chunk of chunks) events.push(...parser.push(chunk));
  events.push(...parser.end());
  return events;
}

function partials(events) {
  return events.filter((e) => e.type === 'partial').map((e) => e.data);
}

function completes(events) {
  return events.filter((e) => e.type === 'complete').map((e) => e.data);
}

test('stream: chunk cut inside a string holds the field back', () => {
  const events = feed(['{"name":"Eli', 'ezer","age":42}']);
  assert.deepStrictEqual(partials(events), []);
  assert.deepStrictEqual(completes(events), [{ name: 'Eliezer', age: 42 }]);
});

test('stream: completed field is a stable partial', () => {
  const events = feed(['{"name":"Eliezer",', '"age":42}']);
  assert.deepStrictEqual(partials(events), [{ name: 'Eliezer' }]);
  assert.deepStrictEqual(completes(events), [{ name: 'Eliezer', age: 42 }]);
});

test('stream: number cut mid-digits is not reported early', () => {
  const events = feed(['{"age":4', '2,"name":"Eliezer"}']);
  assert.deepStrictEqual(partials(events), []);
  assert.deepStrictEqual(completes(events), [{ age: 42, name: 'Eliezer' }]);
});

test('stream: number followed by comma becomes stable', () => {
  const events = feed(['{"age":42,', '"name":"Eliezer"}']);
  assert.deepStrictEqual(partials(events), [{ age: 42 }]);
});

test('stream: literal cut mid-word is held back', () => {
  const events = feed(['{"ok":tr', 'ue,"n":1}']);
  assert.deepStrictEqual(partials(events), []);
  assert.deepStrictEqual(completes(events), [{ ok: true, n: 1 }]);
});

test('stream: nested structure completes before the outer one', () => {
  const events = feed(['{"user":{"name":"Eliezer"}', ',"age":42}']);
  assert.deepStrictEqual(partials(events), [{ user: { name: 'Eliezer' } }]);
  assert.deepStrictEqual(completes(events), [
    { user: { name: 'Eliezer' }, age: 42 }
  ]);
});

test('stream: array elements arrive one by one', () => {
  const events = feed(['[1,', '2,', '3]']);
  assert.deepStrictEqual(partials(events), [[1], [1, 2]]);
  assert.deepStrictEqual(completes(events), [[1, 2, 3]]);
});

test('stream: one character at a time', () => {
  const text = '{"a":[1,{"b":"x{y}z"}],"c":null}';
  const events = feed([...text]);
  assert.deepStrictEqual(completes(events), [
    { a: [1, { b: 'x{y}z' }], c: null }
  ]);
  for (const partial of partials(events)) {
    assert.strictEqual(typeof partial, 'object');
  }
});

test('stream: prose and markdown fence around the structure', () => {
  const events = feed(['Here:\n```json\n{"a":1', '}\n```\ndone']);
  assert.deepStrictEqual(completes(events), [{ a: 1 }]);
});

test('stream: two structures in one stream', () => {
  const events = feed(['{"a":1} then {"b":2}']);
  assert.deepStrictEqual(completes(events), [{ a: 1 }, { b: 2 }]);
});

test('stream: repaired syntax in chunks', () => {
  const events = feed(["{name:'Eliezer',", 'age:42,}']);
  assert.deepStrictEqual(completes(events), [{ name: 'Eliezer', age: 42 }]);
});

test('stream: truncated stream recovers at end', () => {
  const events = feed(['{"name":"Eliezer","age":42']);
  const done = events.filter((e) => e.type === 'complete');
  assert.strictEqual(done.length, 1);
  assert.deepStrictEqual(done[0].data, { name: 'Eliezer', age: 42 });
  assert.strictEqual(done[0].repaired, true);
});

test('stream: byte chunks split inside a UTF-8 character', () => {
  const bytes = new TextEncoder().encode('{"cidade":"São Paulo"}');
  const cut = bytes.indexOf(0xc3) + 1; // inside the ã sequence
  const events = feed([bytes.slice(0, cut), bytes.slice(cut)]);
  assert.deepStrictEqual(completes(events), [{ cidade: 'São Paulo' }]);
});

test('stream: invalid chunk and push after end are error events', () => {
  const parser = createJsonStreamParser();
  assert.strictEqual(parser.push(42)[0].type, 'error');
  parser.push('{"a":1}');
  parser.end();
  assert.strictEqual(parser.push('{"b":2}')[0].type, 'error');
  assert.deepStrictEqual(parser.end(), []);
});

test('stream: emitPartial false suppresses partials', () => {
  const events = feed(['{"a":1,', '"b":2}'], { emitPartial: false });
  assert.deepStrictEqual(partials(events), []);
  assert.deepStrictEqual(completes(events), [{ a: 1, b: 2 }]);
});

test('stream: maxBufferSize bounds one structure', () => {
  const events = feed(['{"data":"' + 'x'.repeat(100)], {
    maxBufferSize: 16
  });
  assert.strictEqual(events[0].type, 'error');
  assert.match(events[0].error, /Buffer size/);
});

test('parseJsonStream: async iterable of chunks', async () => {
  async function* chunks() {
    yield '{"tool":"search",';
    yield '"query":"json"}';
  }
  const events = [];
  for await (const event of parseJsonStream(chunks())) events.push(event);
  assert.deepStrictEqual(partials(events), [{ tool: 'search' }]);
  assert.deepStrictEqual(completes(events), [
    { tool: 'search', query: 'json' }
  ]);
});

test('parseJsonStream: ReadableStream source', async () => {
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode('[1,'));
      controller.enqueue(new TextEncoder().encode('2]'));
      controller.close();
    }
  });
  const events = [];
  for await (const event of parseJsonStream(stream)) events.push(event);
  assert.deepStrictEqual(completes(events), [[1, 2]]);
});

test('parseJsonStream: sync iterable and single string', async () => {
  const fromArray = [];
  for await (const event of parseJsonStream(['{"a":', '1}'])) {
    fromArray.push(event);
  }
  assert.deepStrictEqual(completes(fromArray), [{ a: 1 }]);

  const fromString = [];
  for await (const event of parseJsonStream('{"a":1}')) {
    fromString.push(event);
  }
  assert.deepStrictEqual(completes(fromString), [{ a: 1 }]);
});

test('parseJsonStream: invalid source is an error event', async () => {
  const events = [];
  for await (const event of parseJsonStream(42)) events.push(event);
  assert.strictEqual(events.length, 1);
  assert.strictEqual(events[0].type, 'error');
});

test('collectJsonStream: final data with event counts', async () => {
  async function* chunks() {
    yield '{"a":1,';
    yield '"b":2}';
  }
  const seen = [];
  const result = await collectJsonStream(chunks(), {
    onEvent: (event) => seen.push(event.type)
  });
  assert.strictEqual(result.ok, true);
  assert.deepStrictEqual(result.data, { a: 1, b: 2 });
  assert.strictEqual(result.partials, 1);
  assert.strictEqual(result.completes, 1);
  assert.deepStrictEqual(seen, ['partial', 'complete']);
});

test('collectJsonStream: no structure resolves not ok', async () => {
  const result = await collectJsonStream(['no json here']);
  assert.strictEqual(result.ok, false);
  assert.strictEqual(result.completes, 0);
});
