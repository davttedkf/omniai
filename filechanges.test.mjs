// File change cards: diff engine, change sets, undo safety, and the real
// index.html wiring (settleReply → card → View changes → Undo) in jsdom.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as F from '../omni-filechanges.js';
import * as S from '../omni-safety.js';

/* ---------- diff engine ---------- */
test('diff reproduces both versions exactly (randomized)', () => {
  let seed = 7;
  const rnd = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
  for (let t = 0; t < 300; t++) {
    const a = Array.from({ length: rnd(40) }, () => 'l' + rnd(8));
    const b = a.slice();
    for (let k = rnd(10); k > 0; k--) {
      const op = rnd(3), i = rnd(b.length + 1);
      if (op === 0) b.splice(i, 0, 'n' + rnd(8)); else if (op === 1 && b.length) b.splice(i % b.length, 1); else if (b.length) b[i % b.length] = 'c' + rnd(8);
    }
    const ops = F.diffLines(a.join('\n'), b.join('\n'));
    assert.deepEqual(ops.filter((o) => o.type !== 'add').map((o) => o.text), a);
    assert.deepEqual(ops.filter((o) => o.type !== 'remove').map((o) => o.text), b);
    const st = F.diffStats(a.join('\n'), b.join('\n'));
    assert.equal(st.added - st.removed, b.length - a.length);
  }
});
test('stats are exact for simple edits; trailing newline is not a line', () => {
  assert.deepEqual(F.diffStats('a\nb\nc\n', 'a\nB\nc\nd\n'), { added: 2, removed: 1 });
  assert.deepEqual(F.diffStats('', 'x\ny\n'), { added: 2, removed: 0 });
  assert.deepEqual(F.diffStats('same\n', 'same'), { added: 0, removed: 0 });
  const ops = F.diffLines('1\n2\n3\n4\n5\n6\n7\n8\n9\n10\n11\n12\n', '1\n2\n3\n4\n5\nSIX\n7\n8\n9\n10\n11\n12\n');
  const h = F.hunks(ops, 2);
  assert.equal(h.length, 1);
  assert.equal(h[0].ops[0].text, '4');
  const rows = F.sideBySide(ops);
  assert.ok(rows.some((r) => r.left && r.left.text === '6' && r.right && r.right.text === 'SIX'));
});

/* ---------- change sets ---------- */
test('1-4. change sets for edit, create, delete, rename and multiple files', () => {
  const before = { 'Feedback.md': '# Notes\n', 'a.js': 'x\n', 'old.css': 'body{}\n', 'gone.txt': 'bye\nnow\n' };
  const after = { 'Feedback.md': '# Notes\n' + Array.from({ length: 19 }, (_, i) => 'line ' + i).join('\n') + '\n', 'a.js': 'x\n', 'new.css': 'body{}\n', 'b.js': 'y\nz\n' };
  const cs = F.buildChangeSet(before, after, [{ from: 'old.css', to: 'new.css' }]);
  const by = Object.fromEntries(cs.entries.map((e) => [e.path, e]));
  assert.equal(cs.files, 4, 'a.js was only read/unchanged: no entry');
  assert.deepEqual([by['Feedback.md'].kind, by['Feedback.md'].added, by['Feedback.md'].removed], ['edited', 19, 0]);
  assert.deepEqual([by['b.js'].kind, by['b.js'].added], ['created', 2]);
  assert.deepEqual([by['gone.txt'].kind, by['gone.txt'].removed], ['deleted', 2]);
  assert.deepEqual([by['new.css'].kind, by['new.css'].from, by['new.css'].added], ['renamed', 'old.css', 0]);
  assert.equal(cs.added, 21);
  assert.equal(cs.removed, 2);
  assert.equal(F.changeTitle(cs), 'Changed 4 files');
  assert.equal(F.changeTitle(F.buildChangeSet({ 'f.md': 'a' }, { 'f.md': 'b' })), 'Edited f.md');
  assert.equal(F.changeTitle(F.buildChangeSet({}, { 'src/x.ts': 'a' })), 'Created x.ts');
  assert.equal(F.buildChangeSet({ a: '1' }, { a: '1' }).entries.length, 0, 'no change → no card');
});

/* ---------- undo ---------- */
test('6. undo restores exact previous contents and verifies', () => {
  const before = { 'a.md': 'one\n', 'del.txt': 'keep me\n', 'old.js': 'o\n' };
  const after = { 'a.md': 'one\ntwo\n', 'new.txt': 'n\n', 'new.js': 'o\n' };
  const cs = F.buildChangeSet(before, after, [{ from: 'old.js', to: 'new.js' }]);
  const r = F.applyUndo(cs, after, false);
  assert.equal(r.ok, true);
  assert.deepEqual(r.files, before);
  assert.equal(F.verifyUndo(cs, r.files), true);
});
test('7. undo refuses when a file changed after the edit; nothing is overwritten', () => {
  const cs = F.buildChangeSet({ 'a.md': 'one\n' }, { 'a.md': 'one\ntwo\n', 'b.md': 'b\n' });
  const current = { 'a.md': 'one\ntwo\nuser edit\n', 'b.md': 'b\n' };
  const r = F.applyUndo(cs, current, false);
  assert.equal(r.ok, false);
  assert.equal(r.files, current, 'same object, untouched');
  assert.deepEqual(r.conflicts, [{ path: 'a.md', reason: 'changed since' }]);
  const forced = F.applyUndo(cs, current, true);
  assert.deepEqual(forced.files, { 'a.md': 'one\n' });
  // deleted-file undo when something new now sits at that path
  const del = F.buildChangeSet({ 'x.txt': 'old' }, {});
  assert.equal(F.checkUndo(del, { 'x.txt': 'brand new' }).ok, false);
});
test('sensitive files are detected so their contents are hidden by default', () => {
  assert.equal(F.isSensitive('.env', 'A=1'), true);
  assert.equal(F.isSensitive('config/secrets.json', '{}'), true);
  assert.equal(F.isSensitive('app.js', 'const key = "sk-abcdefghijklmnopqrstuvwxyz12"'), true);
  assert.equal(F.isSensitive('app.js', 'const x = 1'), false);
});

/* ---------- index.html wiring in jsdom ---------- */
let JSDOM = null;
try { ({ JSDOM } = await import('jsdom')); } catch (e) { /* skip */ }
const html = fs.readFileSync(fileURLToPath(new URL('../index.html', import.meta.url)), 'utf8');
const between = (a, b) => { const s = html.indexOf(a); const e = html.indexOf(b, s); assert.ok(s > 0 && e > s, 'missing ' + a); return html.slice(s, e); };

function setup(width) {
  const dom = new JSDOM('<!doctype html><body><div id="chat"></div></body>', { pretendToBeVisual: true, url: 'https://omni.test/' });
  const { window } = dom; const document = window.document;
  const chatEl = document.getElementById('chat');
  const state = { thread: [], project: null, chatId: 'c1', busy: false, memory: {} };
  const ui = { toasts: [], snapshots: 0, renders: 0, confirms: [] };
  const intelEl = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const createAiBubble = () => { const row = document.createElement('div'); row.className = 'msg ai'; row.innerHTML = '<div class="ai-col"><div class="bubble"></div></div>'; chatEl.append(row); return row.querySelector('.bubble'); };
  const finishAi = (b, text) => { b.textContent = text; };
  const env = {
    window, document, state, ui, chatEl, intelEl, createAiBubble, finishAi,
    iconI: (n) => intelEl('i', 'icon-' + n), paintIcons: () => {}, toast: (m) => ui.toasts.push(m),
    persistSession: () => { ui.persisted = JSON.parse(JSON.stringify(state.thread)); },
    wsSnapshot: () => { ui.snapshots++; }, wsRenderAll: () => { ui.renders++; }, wsScheduleRefresh: () => {}, wsScheduleSave: () => {},
    isMobile: () => (width || 1200) <= 820, confirm: (m) => { ui.confirms.push(m); return true; }, localStorage: window.localStorage,
    // a minimal stand-in for Omni's file writer: writes files into the project like wsApplyProjectFiles
    wsApplyProjectFiles: (files, name, auto, onFiles) => {
      if (ui.failWrite) throw new Error('disk full');
      if (!state.project) state.project = { name, files: {}, open: [], active: null, versions: [] };
      Object.entries(files).forEach(([k, v]) => { state.project.files[k] = v; });
      onFiles && onFiles(Object.keys(files)); return true;
    },
    wsProjectNameFromChat: () => 'Project', mountActivity: () => ({ add() {}, done() {}, failRunning() {}, visible: true }), runProjectCheck: async () => null, nullActivity: () => null,
    revisePlanAfterValidation: () => {}, recordSkillChecks: () => {}, normalizeThought: (t) => t, composeThoughtProcess: () => ({}), traceFromTurn: () => ({}),
    attachThought: () => {}, guardOutput: S.guardOutput, ensureMemory: () => state.memory, wsDirty: false,
    buildChangeSet: F.buildChangeSet, changeTitle: F.changeTitle, applyUndo: F.applyUndo, verifyUndo: F.verifyUndo,
    diffLines: F.diffLines, hunks: F.hunks, sideBySide: F.sideBySide, isSensitive: F.isSensitive, baseName: F.baseName, dirName: F.dirName
  };
  const code = between('function wsParseJson(raw) {', 'function wsWorthWorkspace(files) {') +
    'function wsCleanPath(p){ return String(p||"").replace(/^\\.?\\/+/,"").trim(); }\nfunction wsWorthWorkspace(f){ return Object.keys(f||{}).length>0; }\n' +
    between('function wsExtractProject(text) {', 'function wsProjectNameFromChat()') +
    between('async function settleReply(bubble, clean, prompt, agent, opts) {', 'function finishStopped(') +
    between('/* ---------- file change cards', '/* ---------- home city ---------- */');
  const names = Object.keys(env);
  const api = new Function(...names, code + '\nreturn { settleReply, wsExtractProject, renderChangeCard, openDiffViewer, fcUndo };')(...names.map((k) => env[k]));
  const reply = async (text) => {
    const b = createAiBubble();
    await api.settleReply(b, text, 'prompt', null, {});
    return b.closest('.ai-col');
  };
  const block = (files) => 'Done.\n```omni-project\n' + JSON.stringify({ name: 'P', files }) + '\n```';
  return { ...api, reply, block, state, ui, document, window, chatEl };
}
const card = (col) => col.querySelector('.fc-card');
const T = { skip: !JSDOM && 'jsdom not installed' };

test('UI 1+5: editing one file shows a real card and a real diff', T, async () => {
  const U = setup();
  U.state.project = { name: 'P', files: { 'Feedback.md': '# Feedback\n' }, open: ['Feedback.md'], active: 'Feedback.md', versions: [] };
  const col = await U.reply(U.block([{ path: 'Feedback.md', content: '# Feedback\n' + Array.from({ length: 19 }, (_, i) => '- point ' + (i + 1)).join('\n') + '\n' }]));
  const c = card(col);
  assert.equal(c.querySelector('.fc-title').textContent, 'Edited Feedback.md');
  assert.equal(c.querySelector('.fc-stat').textContent, '+19-0');
  assert.ok(c.querySelector('.fc-undo') && !c.querySelector('.fc-undo').disabled);
  assert.equal(U.state.thread.at(-1).changes.entries[0].added, 19);
  c.querySelector('.fc-view').click();
  const ov = U.document.querySelector('.diff-overlay');
  assert.ok(ov, 'viewer opened');
  assert.equal(ov.querySelectorAll('tr.dl-add').length, 19);
  assert.equal(ov.querySelectorAll('tr.dl-remove').length, 0);
  assert.equal(ov.querySelector('tr.dl-add td.ln:nth-child(2)').textContent, '2', 'new-side line numbers');
  [...ov.querySelectorAll('.diff-seg button')].find((b) => b.textContent === 'Side by side').click();
  assert.ok(U.document.querySelector('.diff-table.split'), 'side-by-side layout');
  U.document.dispatchEvent(new U.window.KeyboardEvent('keydown', { key: 'Escape' }));
  assert.equal(U.document.querySelector('.diff-overlay'), null);
});

test('UI 2+3: creating and deleting files', T, async () => {
  const U = setup();
  U.state.project = { name: 'P', files: { 'index.html': '<h1>x</h1>\n', 'old.txt': 'a\nb\n' }, open: ['index.html', 'old.txt'], active: 'old.txt', versions: [] };
  const col = await U.reply(U.block([{ path: 'styles.css', content: 'body{}\nh1{}\n' }, { path: 'old.txt', delete: true }]));
  assert.equal(card(col).querySelector('.fc-title').textContent, 'Changed 2 files');
  const rows = [...card(col).querySelectorAll('.fc-row')].map((r) => r.textContent);
  assert.ok(rows.some((t) => /old\.txtDeleted\+0-2/.test(t)));
  assert.ok(rows.some((t) => /styles\.cssNew\+2-0/.test(t)));
  assert.equal(U.state.project.files['old.txt'], undefined, 'file really deleted');
  assert.equal(U.state.project.active, 'index.html');
  const one = await U.reply(U.block([{ path: 'readme.md', content: 'hi\n' }]));
  assert.equal(card(one).querySelector('.fc-title').textContent, 'Created readme.md');
});

test('UI 4: multiple files → grouped card, totals, show more, per-file diff', T, async () => {
  const U = setup();
  const files = {}; for (let i = 0; i < 11; i++) files['Source/SmackIt/F' + i + '.cpp'] = 'a\nb\n';
  U.state.project = { name: 'P', files: { ...files }, open: [], active: null, versions: [] };
  const edits = Object.keys(files).map((p, i) => ({ path: p, content: 'a\nB\n' + 'n\n'.repeat(i) }));
  const col = await U.reply(U.block(edits));
  const c = card(col);
  assert.equal(c.querySelector('.fc-title').textContent, 'Edited 11 files');
  assert.equal(c.querySelector('.fc-head .fc-stat').textContent, '+66-11');
  assert.equal(c.querySelectorAll('.fc-row').length, 11);
  assert.equal(c.querySelectorAll('.fc-row.fc-more').length, 8);
  assert.match(c.querySelector('.fc-showmore').textContent, /Show 8 more files/);
  c.querySelector('.fc-showmore').click();
  assert.ok(c.classList.contains('expanded'));
  const row = c.querySelectorAll('.fc-row')[4];
  const name = row.querySelector('.fc-path b').textContent;
  row.click();
  assert.equal(U.document.querySelector('.diff-files button.on span').textContent, name, 'clicked file opens in the viewer');
  assert.equal(U.document.querySelectorAll('.diff-files button').length, 11);
});

test('UI 6: Undo restores the file, verifies, updates the card, persists', T, async () => {
  const U = setup();
  U.state.project = { name: 'P', files: { 'a.md': 'one\n', 'gone.txt': 'g\n' }, open: ['a.md'], active: 'a.md', versions: [] };
  const col = await U.reply(U.block([{ path: 'a.md', content: 'one\ntwo\n' }, { path: 'b.md', content: 'b\n' }, { path: 'gone.txt', delete: true }]));
  const snaps = U.ui.snapshots;
  card(col).querySelector('.fc-undo').click();
  assert.deepEqual(U.state.project.files, { 'a.md': 'one\n', 'gone.txt': 'g\n' });
  assert.equal(U.ui.snapshots, snaps + 1, 'version snapshot taken before undo');
  const c = card(col);
  assert.equal(c.querySelector('.fc-undo').disabled, true);
  assert.match(c.querySelector('.fc-undo').textContent, /Undone/);
  assert.equal(U.ui.persisted.at(-1).changes.status, 'undone');
  assert.match(U.ui.toasts.at(-1), /Restored 3 files/);
});

test('UI 7: Undo after a newer user edit warns and changes nothing', T, async () => {
  const U = setup();
  U.state.project = { name: 'P', files: { 'a.md': 'one\n' }, open: ['a.md'], active: 'a.md', versions: [] };
  const col = await U.reply(U.block([{ path: 'a.md', content: 'one\ntwo\n' }]));
  U.state.project.files['a.md'] = 'one\ntwo\nmy own edit\n';
  card(col).querySelector('.fc-undo').click();
  assert.equal(U.state.project.files['a.md'], 'one\ntwo\nmy own edit\n', 'newer change kept');
  assert.match(card(col).querySelector('.fc-msg').textContent, /Not undone: a\.md \(changed since\)/);
  assert.equal(card(col).querySelector('.fc-undo').disabled, false);
  const anyway = [...card(col).querySelectorAll('.fc-msg-btn')].find((b) => b.textContent === 'Undo anyway');
  anyway.click();
  assert.equal(U.ui.confirms.length, 1, 'explicit confirmation required');
  assert.equal(U.state.project.files['a.md'], 'one\n');
});

test('UI 8: failed or empty operations show no success card', T, async () => {
  const U = setup();
  U.state.project = { name: 'P', files: { 'a.md': 'one\n' }, open: [], active: null, versions: [] };
  U.ui.failWrite = true;
  const col = await U.reply(U.block([{ path: 'a.md', content: 'changed\n' }]));
  assert.equal(card(col), null);
  assert.match(col.textContent, /couldn’t be applied \(disk full\)/);
  assert.equal(U.state.thread.at(-1).changes, undefined);
  U.ui.failWrite = false;
  const same = await U.reply(U.block([{ path: 'a.md', content: 'one\n' }]));
  assert.equal(card(same), null, 'nothing changed → no card');
  const broken = await U.reply('```omni-project\n{ not json\n```');
  assert.equal(card(broken), null);
  const del = await U.reply(U.block([{ path: 'missing.txt', delete: true }]));
  assert.equal(card(del), null, 'deleting a file that doesn’t exist changes nothing');
});

test('UI 9: history persistence — card and undo state come back from saved chat', T, async () => {
  const U = setup();
  U.state.project = { name: 'P', files: { 'a.md': 'one\n' }, open: [], active: null, versions: [] };
  await U.reply(U.block([{ path: 'a.md', content: 'one\ntwo\n' }]));
  const saved = JSON.parse(JSON.stringify(U.ui.persisted));
  const V = setup();
  V.state.thread = saved; V.state.project = { name: 'P', files: { 'a.md': 'one\ntwo\n' }, open: [], active: null, versions: [] };
  const row = V.document.createElement('div'); row.className = 'ai-col'; V.chatEl.append(row);
  V.renderChangeCard(row, saved.at(-1).changes);
  assert.equal(card(row).querySelector('.fc-title').textContent, 'Edited a.md');
  card(row).querySelector('.fc-undo').click();
  assert.equal(V.state.project.files['a.md'], 'one\n', 'undo works after reload');
});

test('UI 10: mobile forces inline diffs; sensitive files are hidden until revealed', T, async () => {
  const U = setup(390);
  U.state.project = { name: 'P', files: { '.env': 'A=1\n' }, open: [], active: null, versions: [] };
  const col = await U.reply(U.block([{ path: '.env', content: 'A=1\nSECRET_TOKEN=abcdefghijklmnop\n' }, { path: 'app.js', content: 'x\n' }]));
  card(col).querySelector('.fc-row').click();
  const ov = U.document.querySelector('.diff-overlay');
  assert.match(ov.textContent, /Contents hidden/);
  assert.doesNotMatch(ov.textContent, /abcdefghijklmnop/);
  [...ov.querySelectorAll('.diff-btn')].find((b) => b.textContent === 'Show contents').click();
  assert.match(U.document.querySelector('.diff-overlay').textContent, /SECRET_TOKEN/);
  [...U.document.querySelectorAll('.diff-seg button')].find((b) => b.textContent === 'Side by side').click();
  assert.equal(U.document.querySelector('.diff-table.split'), null, 'no side-by-side on a phone');
  assert.ok(U.document.querySelector('.diff-table.inline'));
  assert.match(html, /@media \(max-width: 560px\) \{\s*\.fc-head \{ flex-wrap: wrap; \}/, 'card actions wrap on narrow screens');
});
