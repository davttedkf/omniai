// Loads the real routing / memory / math code out of index.html so tests
// exercise exactly what ships, without a browser or a model.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as CI from '../omni-codeintel.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const html = fs.readFileSync(root + 'index.html', 'utf8');

function slice(startMarker, endMarker) {
  const s = html.indexOf(startMarker);
  const e = html.indexOf(endMarker, s);
  if (s < 0 || e < 0) throw new Error('harness: marker not found: ' + (s < 0 ? startMarker : endMarker));
  return html.slice(s, e);
}

export function load() {
  const code = slice('/* ---------- conversation memory ---------- */', '/* ---------- routing ---------- */');
  const state = { memory: null, thread: [], contextFrom: 0 };
  const api = new Function('state', 'detectTopicShift', code + `
    return { analyzeMessage, answerMath, ensureMemory, resetMemory, mxLooksLikeMath,
             wxLooksLike, imageFollowup, imageFollowupQuery };`)(state, CI.detectTopicShift);
  return { ...api, state };
}

/** The history builder + topic-shift tracker used for every model call. */
export function loadHistory() {
  const code = slice('function modelHistory(', 'const MATH_HINT');
  const state = { thread: [], contextFrom: 0 };
  const api = new Function('state', 'detectTopicShift', 'imagesToBase64', code + `
    return { modelHistory, startsNewTopic, priorUserPrompt };`)(state, CI.detectTopicShift, () => []);
  return { ...api, state };
}

export { CI, html };
