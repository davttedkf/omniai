/* ==========================================================================
   Omni file changes — real diffs, change sets, and safe undo for files Omni
   writes in the workspace. The UI (cards, diff viewer) lives in index.html.

   A change set records, for one AI operation, every file it created, edited,
   deleted or renamed, with exact before/after text. Stats are computed from
   that text with a line diff (Myers), never estimated.
   ========================================================================== */

/* ---------- line diff (Myers O(ND), with common prefix/suffix trimmed) ---------- */

export function splitLines(text) {
  const s = String(text == null ? '' : text);
  if (s === '') return [];
  const lines = s.split(/\r\n|\n|\r/);
  if (lines[lines.length - 1] === '') lines.pop(); // trailing newline is not an extra line
  return lines;
}

/**
 * Returns ops: [{ type: 'equal'|'add'|'remove', a: oldLineNo|null, b: newLineNo|null, text }]
 * Line numbers are 1-based.
 */
export function diffLines(oldText, newText) {
  const a = splitLines(oldText);
  const b = splitLines(newText);
  let pre = 0;
  while (pre < a.length && pre < b.length && a[pre] === b[pre]) pre++;
  let suf = 0;
  while (suf < a.length - pre && suf < b.length - pre && a[a.length - 1 - suf] === b[b.length - 1 - suf]) suf++;
  const A = a.slice(pre, a.length - suf);
  const B = b.slice(pre, b.length - suf);
  const mid = myers(A, B);
  const ops = [];
  for (let i = 0; i < pre; i++) ops.push({ type: 'equal', a: i + 1, b: i + 1, text: a[i] });
  let ai = pre, bi = pre;
  for (const t of mid) {
    if (t === '=') { ops.push({ type: 'equal', a: ai + 1, b: bi + 1, text: a[ai] }); ai++; bi++; }
    else if (t === '-') { ops.push({ type: 'remove', a: ai + 1, b: null, text: a[ai] }); ai++; }
    else { ops.push({ type: 'add', a: null, b: bi + 1, text: b[bi] }); bi++; }
  }
  for (let i = 0; i < suf; i++) ops.push({ type: 'equal', a: ai + i + 1, b: bi + i + 1, text: a[ai + i] });
  return ops;
}

function myers(A, B) {
  const n = A.length, m = B.length;
  if (!n) return Array(m).fill('+');
  if (!m) return Array(n).fill('-');
  const max = n + m;
  // Very large, very different inputs: fall back to "replace everything" (still exact, just not minimal).
  if (max > 40000) return [...Array(n).fill('-'), ...Array(m).fill('+')];
  const off = max;
  let v = new Int32Array(2 * max + 2);
  const trace = [];
  for (let d = 0; d <= max; d++) {
    trace.push(v.slice());
    for (let k = -d; k <= d; k += 2) {
      let x = (k === -d || (k !== d && v[off + k - 1] < v[off + k + 1])) ? v[off + k + 1] : v[off + k - 1] + 1;
      let y = x - k;
      while (x < n && y < m && A[x] === B[y]) { x++; y++; }
      v[off + k] = x;
      if (x >= n && y >= m) return backtrack(trace, A, B, off, d);
    }
    if (d > 3000) return [...Array(n).fill('-'), ...Array(m).fill('+')];
  }
  return [];
}
function backtrack(trace, A, B, off, dEnd) {
  let x = A.length, y = B.length;
  const out = [];
  for (let d = dEnd; d > 0; d--) {
    const v = trace[d];
    const k = x - y;
    const prevK = (k === -d || (k !== d && v[off + k - 1] < v[off + k + 1])) ? k + 1 : k - 1;
    const prevX = v[off + prevK];
    const prevY = prevX - prevK;
    while (x > prevX && y > prevY) { out.push('='); x--; y--; }
    if (x === prevX) { out.push('+'); y--; } else { out.push('-'); x--; }
  }
  while (x > 0 && y > 0) { out.push('='); x--; y--; }
  return out.reverse();
}

export function diffStats(oldText, newText) {
  let added = 0, removed = 0;
  for (const o of diffLines(oldText, newText)) { if (o.type === 'add') added++; else if (o.type === 'remove') removed++; }
  return { added, removed };
}

/** Group ops into hunks with `context` unchanged lines around each change. */
export function hunks(ops, context) {
  const ctx = context == null ? 3 : context;
  const changed = ops.map((o, i) => (o.type === 'equal' ? -1 : i)).filter((i) => i >= 0);
  if (!changed.length) return [];
  const out = [];
  let start = Math.max(0, changed[0] - ctx), end = Math.min(ops.length - 1, changed[0] + ctx);
  for (const i of changed.slice(1)) {
    if (i - ctx <= end + 1) end = Math.min(ops.length - 1, i + ctx);
    else { out.push({ start, end }); start = Math.max(0, i - ctx); end = Math.min(ops.length - 1, i + ctx); }
  }
  out.push({ start, end });
  return out.map((h) => ({ ...h, ops: ops.slice(h.start, h.end + 1), hiddenBefore: h.start }));
}

/** Pair removed/added runs into side-by-side rows: [{ left: op|null, right: op|null }] */
export function sideBySide(ops) {
  const rows = [];
  let i = 0;
  while (i < ops.length) {
    if (ops[i].type === 'equal') { rows.push({ left: ops[i], right: ops[i] }); i++; continue; }
    const rem = [], add = [];
    while (i < ops.length && ops[i].type === 'remove') rem.push(ops[i++]);
    while (i < ops.length && ops[i].type === 'add') add.push(ops[i++]);
    for (let j = 0; j < Math.max(rem.length, add.length); j++) rows.push({ left: rem[j] || null, right: add[j] || null });
  }
  return rows;
}

/* ---------- change sets ---------- */

/**
 * Compare two workspace file maps ({ path: text }) and describe what changed.
 * renames: [{ from, to }] declared by the operation (content may also change).
 * Returns entries in a stable order with exact before/after text and stats.
 */
export function buildChangeSet(beforeFiles, afterFiles, renames) {
  const before = beforeFiles || {}, after = afterFiles || {};
  const entries = [];
  const handled = new Set();
  for (const r of renames || []) {
    if (before[r.from] == null || after[r.to] == null || after[r.from] != null) continue;
    const st = diffStats(before[r.from], after[r.to]);
    entries.push({ kind: 'renamed', path: r.to, from: r.from, before: before[r.from], after: after[r.to], ...st });
    handled.add(r.from); handled.add(r.to);
  }
  const paths = [...new Set([...Object.keys(before), ...Object.keys(after)])].sort();
  for (const p of paths) {
    if (handled.has(p)) continue;
    const had = before[p] != null, has = after[p] != null;
    if (had && has && before[p] === after[p]) continue;
    if (!had && has) entries.push({ kind: 'created', path: p, before: null, after: after[p], added: splitLines(after[p]).length, removed: 0 });
    else if (had && !has) entries.push({ kind: 'deleted', path: p, before: before[p], after: null, added: 0, removed: splitLines(before[p]).length });
    else entries.push({ kind: 'edited', path: p, before: before[p], after: after[p], ...diffStats(before[p], after[p]) });
  }
  const totals = entries.reduce((t, e) => ({ added: t.added + e.added, removed: t.removed + e.removed }), { added: 0, removed: 0 });
  return { entries, files: entries.length, ...totals };
}

export function changeTitle(cs) {
  if (!cs || !cs.entries.length) return '';
  if (cs.entries.length === 1) {
    const e = cs.entries[0];
    const name = baseName(e.path);
    if (e.kind === 'renamed') return 'Renamed ' + baseName(e.from) + ' → ' + name;
    return (e.kind === 'created' ? 'Created ' : e.kind === 'deleted' ? 'Deleted ' : 'Edited ') + name;
  }
  const kinds = new Set(cs.entries.map((e) => e.kind));
  const verb = kinds.size === 1 ? ({ created: 'Created', deleted: 'Deleted', renamed: 'Renamed', edited: 'Edited' })[[...kinds][0]] : 'Changed';
  return verb + ' ' + cs.entries.length + ' files';
}
export function baseName(p) { return String(p || '').split('/').pop(); }
export function dirName(p) { const s = String(p || ''); const i = s.lastIndexOf('/'); return i >= 0 ? s.slice(0, i + 1) : ''; }

/* ---------- undo ---------- */

/**
 * Check whether a change set can be undone against the current files.
 * A file counts as "changed since" when its current text isn't exactly what
 * the operation left behind. Undo never overwrites such files silently.
 * returns { ok, conflicts: [{ path, reason }] }
 */
export function checkUndo(cs, currentFiles) {
  const cur = currentFiles || {};
  const conflicts = [];
  for (const e of cs.entries) {
    if (e.kind === 'created') {
      if (cur[e.path] == null) conflicts.push({ path: e.path, reason: 'already removed' });
      else if (cur[e.path] !== e.after) conflicts.push({ path: e.path, reason: 'changed since' });
    } else if (e.kind === 'edited') {
      if (cur[e.path] == null) conflicts.push({ path: e.path, reason: 'deleted since' });
      else if (cur[e.path] !== e.after) conflicts.push({ path: e.path, reason: 'changed since' });
    } else if (e.kind === 'deleted') {
      if (cur[e.path] != null) conflicts.push({ path: e.path, reason: 'a new file now exists at this path' });
    } else if (e.kind === 'renamed') {
      if (cur[e.path] == null) conflicts.push({ path: e.path, reason: 'deleted since' });
      else if (cur[e.path] !== e.after) conflicts.push({ path: e.path, reason: 'changed since' });
      if (cur[e.from] != null) conflicts.push({ path: e.from, reason: 'a new file now exists at the old path' });
    }
  }
  return { ok: conflicts.length === 0, conflicts };
}

/**
 * Apply an undo to a copy of the files. With force=false, refuses on any conflict
 * (nothing is changed). Returns { ok, files, conflicts }.
 */
export function applyUndo(cs, currentFiles, force) {
  const check = checkUndo(cs, currentFiles);
  if (!check.ok && !force) return { ok: false, files: currentFiles, conflicts: check.conflicts };
  const files = { ...(currentFiles || {}) };
  for (const e of [...cs.entries].reverse()) {
    if (e.kind === 'created') delete files[e.path];
    else if (e.kind === 'edited') files[e.path] = e.before;
    else if (e.kind === 'deleted') files[e.path] = e.before;
    else if (e.kind === 'renamed') { delete files[e.path]; files[e.from] = e.before; }
  }
  return { ok: true, files, conflicts: check.conflicts };
}

/** Confirm the files now match what existed before the operation. */
export function verifyUndo(cs, files) {
  const f = files || {};
  for (const e of cs.entries) {
    if (e.kind === 'created' && f[e.path] != null) return false;
    if ((e.kind === 'edited' || e.kind === 'deleted') && f[e.path] !== e.before) return false;
    if (e.kind === 'renamed' && (f[e.from] !== e.before || f[e.path] != null)) return false;
  }
  return true;
}

/* ---------- sensitive content ---------- */

const SENSITIVE_PATH = /(?:^|\/)(?:\.env(?:\.[\w-]+)?|\.npmrc|\.netrc|\.pypirc|id_rsa|id_ed25519|.*\.pem|.*\.key|.*\.p12|.*\.pfx|credentials(?:\.json)?|secrets?\.(?:json|ya?ml|toml)|service[-_]account.*\.json)$/i;
const SECRET_TEXT = /\b(?:sk-[A-Za-z0-9_-]{20,}|AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{30,}|xox[bap]-[A-Za-z0-9-]{20,}|AIza[0-9A-Za-z_-]{30,})\b|-----BEGIN [A-Z ]*PRIVATE KEY-----|\b(?:api[_-]?key|secret|password|passwd|token)\s*[:=]\s*["']?[^\s"']{8,}/i;
/** Files whose contents should be hidden in the diff viewer until the user asks. */
export function isSensitive(path, text) {
  return SENSITIVE_PATH.test(String(path || '')) || SECRET_TEXT.test(String(text || ''));
}
