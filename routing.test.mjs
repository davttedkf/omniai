import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './harness.mjs';

function fresh() { const H = load(); H.resetMemory(); return H; }

test('weather in Paris routes to the weather tool', () => {
  const H = fresh();
  assert.equal(H.analyzeMessage('What is the weather in Paris?', H.ensureMemory()).intent, 'weather');
});

test('weather follow-ups: time and place', () => {
  const H = fresh();
  const mem = H.ensureMemory();
  mem.lastIntent = 'weather';
  mem.weather = { place: { name: 'Paris' }, parsed: { when: { kind: 'now' } }, at: Date.now() };
  const t = H.analyzeMessage('What about tomorrow?', mem);
  assert.equal(t.intent, 'weather');
  assert.equal(t.weather.follow, true);
  const p = H.analyzeMessage('What about London?', mem);
  assert.equal(p.intent, 'weather');
  assert.equal(p.weather.placeText, 'London');
  const q = H.analyzeMessage('and how about New York City?', mem);
  assert.equal(q.weather.placeText, 'New York City');
});

test('"what about London?" without a weather context is not weather', () => {
  const H = fresh();
  assert.equal(H.analyzeMessage('What about London?', H.ensureMemory()).intent, 'general');
});

test('population questions are not misrouted to tools', () => {
  const H = fresh();
  assert.equal(H.analyzeMessage('What is the population of Paris?', H.ensureMemory()).intent, 'general');
});

test('snowy bear image search, then "make it clearer" keeps the subject', () => {
  const H = fresh();
  const s = H.analyzeMessage('Show me a snowy bear', H.ensureMemory());
  assert.equal(s.intent, 'image');
  const mem = H.ensureMemory();
  mem.lastIntent = 'image';
  mem.image = { query: 'snowy bear', subject: 'snowy bear', shownIds: ['a1'], at: Date.now() };
  for (const q of ['Make it clearer', 'make it sharper', 'can you make it higher quality?', 'a clearer one please', 'higher resolution']) {
    const r = H.analyzeMessage(q, mem);
    assert.equal(r.intent, 'image-followup', q);
    assert.equal(r.image.mode, 'quality', q);
    assert.equal(r.image.query, 'snowy bear', q);
    assert.deepEqual(r.image.avoid, ['a1'], q);
  }
});

test('content refinements still extend the subject', () => {
  const H = fresh();
  const mem = H.ensureMemory();
  mem.lastIntent = 'image';
  mem.image = { query: 'snowy bear', shownIds: [], at: Date.now() };
  const r = H.analyzeMessage('make it at night', mem);
  assert.equal(r.image.mode, 'refine');
  assert.match(r.image.query, /^snowy bear\b.*night/);
  const a = H.analyzeMessage('show me another', mem);
  assert.equal(a.image.mode, 'another');
});

test('code debugging routes to coding', () => {
  const H = fresh();
  assert.equal(H.analyzeMessage('Fix this: function f(x) { return x+ }', H.ensureMemory()).intent, 'coding');
});

test('JSON / code requests are not hijacked by math', () => {
  const H = fresh();
  assert.notEqual(H.analyzeMessage('Format this as JSON: {"a":1,"b":[1,2,3]}', H.ensureMemory()).intent, 'math');
  assert.notEqual(H.analyzeMessage('Write a python function that returns x = y + 1', H.ensureMemory()).intent, 'math');
});
