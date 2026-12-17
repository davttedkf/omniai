import test from 'node:test';
import assert from 'node:assert/strict';
import { loadHistory, CI } from './harness.mjs';

// Simulates the real turn loop: push user msg, decide fresh/not, build history.
function converse(turns) {
  const h = loadHistory();
  const seen = [];
  for (const [user, reply] of turns) {
    h.state.thread.push({ role: 'user', text: user, prompt: user });
    const fresh = h.startsNewTopic(user);
    seen.push(h.modelHistory(10, fresh).map((m) => m.content));
    h.state.thread.push({ role: 'assistant', text: reply });
  }
  return seen;
}

test('Paris → London → which is larger keeps both cities in context', () => {
  const hist = converse([
    ['What is the population of Paris?', 'About 2.1 million in the city proper.'],
    ['What about London?', 'About 8.9 million.'],
    ['Which is larger?', '']
  ]);
  const last = hist[2].join('\n');
  assert.match(last, /Paris/);
  assert.match(last, /London/);
  assert.match(hist[1].join('\n'), /Paris/, 'London follow-up must see the Paris question');
});

test('pronoun follow-ups keep the subject', () => {
  for (const [a, b] of [
    ['Who was Napoleon?', 'When did he die?'],
    ['Who was Napoleon?', 'Where was he born?'],
    ['Tell me about Marie Curie', 'What did she discover?'],
    ['Explain recursion', 'Give me an example'],
    ['What is the GDP of Japan?', 'Germany?'],
    ['What is the GDP of Japan?', 'Compare that with Germany'],
    ['Write a python function to sort a list', 'Now explain the time complexity'],
    ['Tell me about the Eiffel Tower', 'How tall is it?']
  ]) {
    assert.equal(CI.detectTopicShift(a, b).shifted, false, `"${b}" after "${a}" must be a follow-up`);
  }
});

test('clearly unrelated self-contained questions still start a new topic', () => {
  assert.equal(CI.detectTopicShift('What is 2+2?', 'Who won the world cup in 2018?').shifted, true);
  assert.equal(CI.detectTopicShift('explain gravity', 'what is the capital of France').shifted, true);
  assert.equal(CI.detectTopicShift('write a haiku about rain', 'how do I reset a Linux root password').shifted, true);
});

test('after a topic shift, the old topic is excluded but the new one accumulates', () => {
  const hist = converse([
    ['Write a haiku about rain', 'Soft rain on tin roofs…'],
    ['What is the capital of Australia?', 'Canberra.'],
    ['How many people live there?', '']
  ]);
  const last = hist[2].join('\n');
  assert.doesNotMatch(last, /haiku/);
  assert.match(last, /Australia/);
});

test('message ordering is preserved and ends with the current user turn', () => {
  const hist = converse([
    ['Name a prime number', '7'],
    ['Another one?', '']
  ]);
  assert.deepEqual(hist[1], ['Name a prime number', '7', 'Another one?']);
});
