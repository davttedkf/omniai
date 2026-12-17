// Puter image studio: intent routing, the edit chain, and error handling.
// Runs the real code from omni-imagegen.js and the studio section of index.html
// against a fake Puter SDK (no network, no account).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as G from '../omni-imagegen.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const html = fs.readFileSync(root + 'index.html', 'utf8');

/* ---------- fake Puter ---------- */
function fakePuter(opts) {
  const o = opts || {};
  const calls = [];
  let n = 0;
  return {
    calls,
    signedIn: o.signedIn !== false,
    auth: { isSignedIn: async function () { return this.parent.signedIn; }, signIn: async () => ({}) },
    ai: {
      txt2img: async (prompt, options) => {
        calls.push({ prompt, options: options || {} });
        if (o.fail) throw o.fail;
        n++;
        return { src: 'data:image/png;base64,OUT' + n };
      }
    }
  };
}
function puterFor(opts) { const p = fakePuter(opts); p.auth.parent = p; return p; }

/* ---------- studio section of index.html with UI stubs ---------- */
function loadStudio(puter) {
  const s = html.indexOf('/* ---------- image studio: Puter.js generation');
  const e = html.indexOf('/* ---------- safety: notices, tool gate, local replies ---------- */', s);
  assert.ok(s > 0 && e > s, 'studio section not found in index.html');
  const code = html.slice(s, e);
  const ui = { cards: [], busy: [], toasts: [] };
  const state = { thread: [], memory: null, lastPrompt: '' };
  const ensureMemory = () => (state.memory || (state.memory = { lastIntent: '' }));
  const env = {
    state, ensureMemory, ui,
    window: { puter, OMNI_CONFIG: {} }, document: {},
    indexedDB: undefined, fetch: async () => { throw new Error('no network in tests'); },
    FileReader: class {}, AbortSignal: { timeout: () => undefined },
    toast: (m) => ui.toasts.push(m),
    busyStatus: (b, t) => ui.busy.push(t),
    createAiBubble: () => ({}),
    finishRich: (b, card, text) => ui.cards.push({ card, text }),
    replaceCard: (b, card, text) => ui.cards.push({ card, text, replaced: true }),
    attachThought: () => {}, quickThought: (p, r) => ({ r }), cardThoughtFor: () => null,
    persistSession: () => {}, beginIntelTurn: () => {}, endIntelTurn: () => {},
    classifyImageRequest: G.classifyImageRequest, classifyPuterError: G.classifyPuterError,
    loadPuter: async () => { if (!puter) throw Object.assign(new Error('x'), { code: 'sdk_unavailable' }); return puter; },
    puterSignedIn: G.puterSignedIn, generateImage: G.generateImage, editImage: G.editImage,
    newCanvas: G.newCanvas, pushVersion: G.pushVersion, revertCanvas: G.revertCanvas
  };
  const names = Object.keys(env);
  const api = new Function(...names, code + '\nreturn { routeImageStudio, runStudioJob, studioGet, studioPut };')(...names.map((k) => env[k]));
  return { ...api, state, ui, puter };
}
async function say(S, text, images) {
  S.state.lastPrompt = text;
  S.state.thread.push({ role: 'user', text });
  const handled = await S.routeImageStudio(text, text, images || []);
  return { handled, last: S.ui.cards[S.ui.cards.length - 1] };
}
const UPLOAD = [{ name: 'car.png', mime: 'image/png', dataUrl: 'data:image/png;base64,REDCAR' }];

/* ---------- 1. generate ---------- */
test('1. text prompt generates an image via puter.ai.txt2img (no input image)', async () => {
  const S = loadStudio(puterFor());
  const r = await say(S, 'Generate a realistic snowy mountain landscape.');
  assert.equal(r.handled, true);
  assert.equal(S.puter.calls.length, 1);
  assert.equal(S.puter.calls[0].prompt, 'a realistic snowy mountain landscape');
  assert.equal(S.puter.calls[0].options.input_image, undefined);
  assert.equal(r.last.card.type, 'image');
  assert.equal(r.last.card.generated, true);
  assert.equal(r.last.card.item.image, 'data:image/png;base64,OUT1');
  assert.equal(S.state.memory.lastIntent, 'image-gen');
  assert.equal(await S.studioGet(S.state.memory.canvas.currentId), 'data:image/png;base64,OUT1');
});

/* ---------- 2 + 3. upload, edit, edit again ---------- */
test('2-3. uploaded image is edited, and the second edit uses the first edit’s output', async () => {
  const S = loadStudio(puterFor());
  const r1 = await say(S, 'Change the red car to green.', UPLOAD);
  assert.equal(r1.handled, true);
  assert.equal(S.puter.calls[0].options.input_image, 'data:image/png;base64,REDCAR', 'edit 1 must use the upload');
  assert.match(S.puter.calls[0].prompt, /Change the red car to green/);
  assert.match(S.puter.calls[0].prompt, /Keep everything else exactly as it is/);
  assert.equal(r1.last.card.item.image, 'data:image/png;base64,OUT1');

  const r2 = await say(S, 'Make the windows darker.');
  assert.equal(r2.handled, true);
  assert.equal(S.puter.calls[1].options.input_image, 'data:image/png;base64,OUT1', 'edit 2 must use edit 1’s result');

  await say(S, 'Remove the object in the background.');
  assert.equal(S.puter.calls[2].options.input_image, 'data:image/png;base64,OUT2');
  await say(S, 'Make the lighting warmer.');
  assert.equal(S.puter.calls[3].options.input_image, 'data:image/png;base64,OUT3');
  assert.equal(S.state.memory.canvas.versions.length, 5);
  assert.equal(await S.studioGet(S.state.memory.canvas.originalId), 'data:image/png;base64,REDCAR', 'original is preserved');
});

/* ---------- 4. background ---------- */
test('4. background change is an edit of the current image', async () => {
  const S = loadStudio(puterFor());
  await say(S, 'Generate a photo of a red car on a city street');
  await say(S, 'Change the background to a sunset beach');
  assert.equal(S.puter.calls.length, 2);
  assert.equal(S.puter.calls[1].options.input_image, 'data:image/png;base64,OUT1');
  assert.match(S.puter.calls[1].prompt, /background to a sunset beach/);
});

/* ---------- 5. unsupported ---------- */
test('5. unsupported edits are explained and never sent to Puter', async () => {
  const S = loadStudio(puterFor());
  await say(S, 'Generate an image of a lighthouse');
  for (const q of ['make it a gif', 'animate it', 'crop it to exactly 500 px wide', 'export it as an svg', 'use this mask to remove the car']) {
    const r = await say(S, q);
    assert.equal(r.handled, true, q);
    assert.equal(r.last.card.type, 'notice', q);
    assert.match(r.last.card.title, /isn’t supported/, q);
  }
  assert.equal(S.puter.calls.length, 1);
  const up = await say(S, 'animate this', UPLOAD);
  assert.equal(up.last.card.type, 'notice');
  assert.equal(S.puter.calls.length, 1);
});

/* ---------- 6. auth + usage limits ---------- */
test('6a. signed-out users get a sign-in card and nothing is generated', async () => {
  const S = loadStudio(puterFor({ signedIn: false }));
  const r = await say(S, 'Generate a realistic snowy mountain landscape.');
  assert.equal(S.puter.calls.length, 0);
  assert.equal(r.last.card.type, 'notice');
  assert.match(r.last.card.title, /Sign in to Puter/);
  assert.equal(r.last.card.actions[0].kind, 'puter-signin');
  assert.deepEqual(r.last.card.actions[0].job, { op: 'generate', prompt: 'a realistic snowy mountain landscape' });
  assert.notEqual(S.state.memory.lastIntent, 'image-gen', 'no fake success recorded');
});

test('6b. usage-limit, auth, moderation and provider errors are reported, never shown as success', async () => {
  const cases = [
    [{ success: false, error: { code: 'insufficient_funds', message: 'Insufficient funds' }, status: 402 }, /allowance used up/, 'quota'],
    [{ error: { code: 'too_many_requests' }, status: 429 }, /Too many/, 'rate'],
    [{ code: 'popup_blocked' }, /blocked/, 'auth'],
    [{ status: 401, message: 'Unauthorized' }, /sign-in needed/i, 'auth'],
    [{ error: { code: 'moderation_flagged' }, status: 400 }, /declined/, 'moderation'],
    [{ error: { code: 'upstream_failed' }, status: 502 }, /provider failed/, 'provider'],
    [new TypeError('Failed to fetch'), /Couldn’t reach Puter/, 'network']
  ];
  for (const [err, title, kind] of cases) {
    const info = G.classifyPuterError(err);
    assert.match(info.title, title, JSON.stringify(err));
    assert.equal(info.kind, kind);
    const S = loadStudio(puterFor({ fail: err }));
    const r = await say(S, 'Change the red car to green.', UPLOAD);
    assert.equal(r.last.card.type, 'notice');
    assert.match(r.last.text, /failed/);
    assert.equal(S.state.memory.canvas.currentId, S.state.memory.canvas.originalId, 'failed edit must not advance the canvas');
  }
});

test('6c. Puter.js failing to load is reported as a connection problem', async () => {
  const S = loadStudio(null);
  const r = await say(S, 'Generate an image of a fox');
  assert.match(r.last.card.title, /Couldn’t reach Puter/);
});

/* ---------- 7 + 8. ordinary text + context ---------- */
test('7. ordinary messages after an image request go to the chat model', async () => {
  const S = loadStudio(puterFor());
  await say(S, 'Generate an image of a red car');
  for (const q of ['What is the capital of France?', 'thanks!', 'write a python function to add two numbers',
    'how do I bake bread?', 'make a list of groceries', 'Explain how image generation works']) {
    const r = await say(S, q);
    assert.equal(r.handled, false, q);
  }
  assert.equal(S.puter.calls.length, 1);
});

test('7b. text without image intent never triggers generation', () => {
  for (const q of ['create a website for my bakery', 'generate a list of baby names', 'write a poem about mountains',
    'make a python function to sort a list', 'draw a flowchart of the login process', 'design a landing page',
    'Show me a snowy bear', 'What is the population of Paris?', 'Make the windows darker.']) {
    assert.equal(G.classifyImageRequest(q, {}).kind, null, q);
  }
});

test('7c. questions about an upload go to the vision model, not the editor', () => {
  for (const q of ['What is in this image?', 'Can you read the text in this screenshot?', 'describe this photo', 'how many people are in this picture?']) {
    assert.equal(G.classifyImageRequest(q, { hasUpload: true }).kind, null, q);
  }
});

test('8. context: revert to the original, and the next edit starts from it', async () => {
  const S = loadStudio(puterFor());
  await say(S, 'Change the red car to green.', UPLOAD);
  await say(S, 'Make the windows darker.');
  const back = await say(S, 'go back to the original');
  assert.equal(back.last.card.item.image, 'data:image/png;base64,REDCAR');
  assert.equal(S.puter.calls.length, 2, 'revert must not call Puter');
  await say(S, 'Make the car blue.');
  assert.equal(S.puter.calls[2].options.input_image, 'data:image/png;base64,REDCAR');
  const undo = await say(S, 'undo');
  assert.equal(undo.last.card.item.image, 'data:image/png;base64,REDCAR');
});

test('8b. after a normal chat reply, image edits need an explicit image reference', () => {
  const canvas = { originalId: 'a', currentId: 'b', versions: [], at: Date.now() };
  assert.equal(G.classifyImageRequest('make the background darker', { canvas, lastIntent: 'general' }).kind, null);
  assert.equal(G.classifyImageRequest('make the background in the image darker', { canvas, lastIntent: 'general', mentionsImage: true }).kind, 'edit');
});

test('8c. a new generation request starts a new canvas', async () => {
  const S = loadStudio(puterFor());
  await say(S, 'Generate an image of a red car');
  const first = S.state.memory.canvas.originalId;
  await say(S, 'now generate a new image of a dog');
  assert.equal(S.puter.calls[1].options.input_image, undefined);
  assert.equal(S.puter.calls[1].prompt, 'a dog');
  assert.notEqual(S.state.memory.canvas.originalId, first);
});
