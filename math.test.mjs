import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './harness.mjs';

const H = load();
function ask(q) {
  const plan = H.analyzeMessage(q, H.ensureMemory());
  const r = plan.intent === 'math' ? H.answerMath(q, H.ensureMemory()) : null;
  if (r) { H.state.memory.lastIntent = 'math'; H.state.memory.math = r.memory || H.state.memory.math; }
  return { intent: plan.intent, text: r ? r.text : null };
}
// first bold value in the reply, as a number
function headline(text) {
  const m = String(text).match(/\*\*[^*]*?(-?\d[\d,]*(?:\.\d+)?)/);
  return m ? Number(m[1].replace(/,/g, '')) : NaN;
}
const near = (a, b, tol = 1e-3) => Math.abs(a - b) <= tol;

test('arithmetic and precedence', () => {
  assert.equal(headline(ask('what is 2+2').text), 4);
  assert.equal(headline(ask('What is (3+4)*2^3 - 10/4?').text), 53.5);
  assert.equal(headline(ask('What is 0.1 + 0.2?').text), 0.3);
});

test('population standard deviation (default, labelled)', () => {
  const r = ask('What is the standard deviation of 2, 4, 4, 4, 5, 5, 7, 9?');
  assert.match(r.text, /population standard deviation is \*\*\$2\$\*\*/);
});

test('sample standard deviation', () => {
  const r = ask('What is the sample standard deviation of 2, 4, 4, 4, 5, 5, 7, 9?');
  assert.match(r.text, /sample standard deviation is \*\*\$2\.138/);
});

test('sample size in the sentence is not treated as data', () => {
  const r = ask('A sample of 5 students scored 80, 85, 90, 75, 70. What is the standard deviation?');
  assert.ok(r.text, 'should be answered locally');
  assert.match(r.text, /80, 85, 90, 75, 70/);
  assert.doesNotMatch(r.text, /Data set: \$5,/);
  assert.match(r.text, /sample standard deviation is \*\*\$7\.905/);
});

test('mean and standard deviation together report both', () => {
  const r = ask('Find the mean and standard deviation of 10, 12, 23, 23, 16, 23, 21, 16');
  assert.match(r.text, /mean is \*\*\$18\$\*\*/);
  assert.match(r.text, /standard deviation is \*\*\$4\.898/);
});

test('average speed word problem is not a stats question', () => {
  const r = ask('If a train travels 120 km in 1.5 hours, what is its average speed?');
  assert.ok(r.text);
  assert.doesNotMatch(r.text, /mean/i);
  assert.equal(headline(r.text), 80);
  assert.match(r.text, /kilometers per hour|km\/h/);
});

test('speed in miles keeps mph', () => {
  const r = ask('A car drives 150 miles in 3 hours. What is its average speed?');
  assert.equal(headline(r.text), 50);
  assert.match(r.text, /miles per hour|mph/);
});

test('rounding instructions are honoured', () => {
  const r = ask('what is 10 divided by 3, rounded to 2 decimal places');
  assert.ok(r.text);
  assert.doesNotMatch(r.text, /couldn.t evaluate/);
  assert.equal(headline(r.text), 3.33);
});

test('equations', () => {
  assert.match(ask('Solve 2x + 3 = 11').text, /x = 4/);
  assert.match(ask('Solve x^2 - 5x + 6 = 0').text, /x = 2\$ or \$x = 3/);
});

test('calculus', () => {
  assert.match(ask('What is the derivative of x^3 + 2x?').text, /3x\^\{2\} \+ 2/);
});

test('unit conversions', () => {
  assert.ok(near(headline(ask('Convert 5 miles to km').text.replace(/^\*\*\$5\$ miles = /, '**')), 8.04672));
  assert.match(ask('Convert 100 fahrenheit to celsius').text, /37\.77/);
});

test('percentages', () => {
  assert.equal(headline(ask('What is 17% of 240?').text), 40.8);
});

test('follow-up calculation reuses the previous result', () => {
  ask('What is 144 / 12?');
  const r = ask('what about 6?');
  assert.ok(r.text, 'follow-up should be handled');
  assert.equal(headline(r.text), 24);
});

test('a parse failure on a wordy question falls back to the model instead of showing an error', () => {
  const r = ask('what is the sum of the first 3 primes, plus 4 squared, roughly?');
  assert.ok(r.text === null || !/couldn.t evaluate/.test(r.text));
});
