/* ==========================================================================
   Omni Search — deciding when to search, retrieving and ranking sources,
   and keeping answers tied to what was actually retrieved.
   See docs/SEARCH.md.

   Providers:
   - "worker": your own Cloudflare Worker at OMNI_CONFIG.searchApiUrl
     (Tavily or Brave behind it; it also fetches and extracts full pages).
   - "wikipedia": keyless, called straight from the browser (CORS origin=*).
   Nothing is hardcoded to one website.
   ========================================================================== */

import { wrapUntrusted, UNTRUSTED_RULES, reviewToolOutput } from './omni-safety.js';

const norm = (t) => String(t || '').replace(/\s+/g, ' ').trim();
const lower = (t) => norm(t).toLowerCase().replace(/[’‘]/g, "'");

/* ---------- when to search ---------- */

const CURRENT = /\b(?:latest|newest|current(?:ly)?|right now|today|tonight|this (?:week|month|year|morning|season)|yesterday|recent(?:ly)?|breaking|news|update[sd]?|announce[ds]?|released?|launch(?:ed|es)?|so far|as of|still|anymore|nowadays|upcoming|next (?:week|month|year|election|game|match)|live|ongoing|trending)\b/;
const OFFICE = /\b(?:who (?:is|'s) (?:the )?(?:current |new )?(?:president|prime minister|pm|ceo|cfo|ceo of|head|leader|chair(?:man|woman)?|governor|mayor|king|queen|pope|chancellor|secretary|coach|manager|owner|director|speaker|chief justice)|who (?:runs|owns|leads|heads|won|is winning|is leading)|who'?s (?:the )?(?:president|ceo|prime minister))\b/;
const VOLATILE = /\b(?:price of|prices?|stock|share price|market cap|exchange rate|interest rates?|inflation rate|unemployment rate|score|scores|standings|results?|schedule|release date|version|population of|gdp of|net worth|polls?|ranking|rankings|box office|weather)\b/;
const EXPLICIT = /^(?:please\s+)?(?:search(?: the web| online| the internet)?(?: for)?|look up|google|find (?:out|me (?:info|information|articles|sources))|research|check (?:online|the web)|what does the (?:web|internet) say)\b|\b(?:with (?:sources|citations)|cite (?:your )?sources|search the web|look it up|search online)\b/;
const NO_SEARCH = /^(?:hi|hello|hey|thanks|thank you|ok|okay|cool|nice|lol|good (?:morning|night|evening))\b|\b(?:write (?:me )?(?:a|an) (?:poem|story|song|essay|haiku|joke|email|letter)|translate|rephrase|rewrite|summari[sz]e (?:this|the following|my)|proofread|fix (?:my|this) (?:code|grammar|essay)|debug|explain (?:this|my) code|what is \d|calculate|solve|convert \d)\b/;
const TIMELESS = /^(?:what (?:is|are) (?:a|an|the)? ?(?:definition|meaning) of|define|explain|how (?:does|do) (?:a|an|the)? ?\w+ work|what (?:is|are) (?:photosynthesis|gravity|an? (?:atom|cell|noun|verb|prime number)))\b/;
const YEAR = /\b(20\d{2})\b/g;

/**
 * Decide whether a question needs fresh information.
 * ctx: { now: Date, lastSearch: {query, at}, lastIntent, handledByTool }
 * returns { search: boolean, reason, freshness: 'news'|'general', followup }
 */
export function needsSearch(text, ctx) {
  const c = ctx || {};
  const t = lower(text);
  const now = c.now ? new Date(c.now) : new Date();
  if (!t || t.length < 3) return { search: false, reason: 'empty' };
  if (c.handledByTool) return { search: false, reason: 'handled by another tool' };
  if (NO_SEARCH.test(t) && !EXPLICIT.test(t)) return { search: false, reason: 'conversational or self-contained task' };
  if (/```|\b(?:function|const|let|var|def|class)\s+\w+/.test(text)) return { search: false, reason: 'code' };
  if (EXPLICIT.test(t)) return { search: true, reason: 'user asked to search', freshness: CURRENT.test(t) ? 'news' : 'general' };

  const fresh = c.lastSearch && c.lastSearch.at && (now.getTime() - c.lastSearch.at) < 1000 * 60 * 30;
  const followup = fresh && c.lastIntent === 'search' && isFollowup(t);
  if (followup) return { search: true, reason: 'follow-up to a previous search', freshness: c.lastSearch.freshness || 'general', followup: true };

  const years = [...t.matchAll(YEAR)].map((m) => Number(m[1]));
  const recentYear = years.some((y) => y >= now.getFullYear() - 1);
  if (CURRENT.test(t) && /\b(?:who|what|when|where|which|how|is|are|did|does|has|have|will)\b/.test(t)) return { search: true, reason: 'asks about current events', freshness: 'news' };
  if (OFFICE.test(t)) return { search: true, reason: 'asks who currently holds a role', freshness: 'news' };
  if (recentYear) return { search: true, reason: 'mentions a recent year', freshness: 'news' };
  if (VOLATILE.test(t) && /\b(?:what|how much|how many|who|which|when|is|are)\b/.test(t) && !TIMELESS.test(t)) return { search: true, reason: 'asks for a figure that changes', freshness: 'general' };
  return { search: false, reason: 'answerable without current information' };
}

const FOLLOWUP = /^(?:and |but |so |also |what about|how about|why|when|where|who|which|is (?:it|that|he|she|this|they)|are (?:they|those)|did (?:he|she|they|it)|does (?:it|he|she|that)|what (?:did|does|do|was|were|is) (?:he|she|they|it|that)|how (?:many|much|long|old)|tell me more|more (?:about|details)|any (?:update|news)|source|sources|is that (?:true|right|correct)|can you (?:verify|confirm|check))|\b(?:it|its|that|this|they|them|their|he|she|his|her|those|these|the same|instead)\b/;
export function isFollowup(t) {
  const words = lower(t).split(' ').filter(Boolean);
  return words.length <= 14 && FOLLOWUP.test(lower(t));
}

const STOP = new Set('a an the and or but of to in on at for from with by about as is are was were be been being do does did what who whom whose which when where why how it its that this these those they them their he she his her i me my we our you your can could would should will shall may might must please tell me show find search look up google latest current currently right now today news more any update updates also just really'.split(' '));
function keywords(t) {
  return lower(t).replace(/[^a-z0-9\s'-]/g, ' ').split(' ').filter((w) => w.length > 1 && !STOP.has(w));
}

/** Build a search query; follow-ups inherit the previous topic. */
export function buildQuery(text, prev) {
  const own = keywords(text);
  let q = own;
  if (prev && prev.query) {
    const base = keywords(prev.topic || prev.query);
    const merged = [...base.filter((w) => !own.includes(w)).slice(0, 6), ...own];
    if (own.length < 5) q = merged;
  }
  return q.slice(0, 12).join(' ').trim() || norm(text).slice(0, 120);
}

/* ---------- source quality ---------- */

const TIER1 = /(?:^|\.)(?:gov|mil|gov\.uk|gc\.ca|gov\.au|europa\.eu|who\.int|un\.org|imf\.org|worldbank\.org|oecd\.org|nih\.gov|cdc\.gov|nasa\.gov|census\.gov|bls\.gov|federalreserve\.gov|sec\.gov)$|(?:^|\.)edu$|(?:^|\.)ac\.uk$/;
const TIER2 = /(?:^|\.)(?:reuters\.com|apnews\.com|bbc\.co\.uk|bbc\.com|npr\.org|pbs\.org|nature\.com|science\.org|nytimes\.com|wsj\.com|ft\.com|economist\.com|theguardian\.com|washingtonpost\.com|bloomberg\.com|cnbc\.com|aljazeera\.com|wikipedia\.org|britannica\.com|nejm\.org|thelancet\.com|arxiv\.org|developer\.mozilla\.org|docs\.python\.org|github\.com)$/;
const LOW = /(?:^|\.)(?:pinterest\.|quora\.com|answers\.com|medium\.com|blogspot\.|wordpress\.com|tumblr\.com|facebook\.com|tiktok\.com|instagram\.com|x\.com|twitter\.com|reddit\.com)/;

export function hostOf(url) {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch (e) { return ''; }
}
const PUBLISHERS = { 'en.wikipedia.org': 'Wikipedia', 'reuters.com': 'Reuters', 'apnews.com': 'AP News', 'bbc.com': 'BBC', 'bbc.co.uk': 'BBC', 'nytimes.com': 'The New York Times', 'theguardian.com': 'The Guardian', 'npr.org': 'NPR', 'who.int': 'World Health Organization', 'cdc.gov': 'CDC' };
export function publisherOf(url, given) {
  if (given) return norm(given).slice(0, 80);
  const h = hostOf(url);
  if (PUBLISHERS[h]) return PUBLISHERS[h];
  const parts = h.split('.');
  const core = parts.length > 2 && !/^(?:co|com|org|gov|ac)$/.test(parts[parts.length - 2]) ? parts[parts.length - 2] : parts[0];
  return core ? core.charAt(0).toUpperCase() + core.slice(1) : h;
}
export function authorityOf(url) {
  const h = hostOf(url);
  if (TIER1.test(h)) return 3;
  if (TIER2.test(h)) return 2;
  if (LOW.test(h)) return 0;
  return 1;
}

export function parseDate(v) {
  if (!v) return null;
  const d = new Date(v);
  return isNaN(d.getTime()) ? null : d;
}

/** Score and order sources: relevance, authority, and (for news) recency. One per domain first. */
export function rankSources(sources, query, opts) {
  const o = opts || {};
  const now = o.now ? new Date(o.now) : new Date();
  const kw = keywords(query);
  const scored = (sources || []).map((s) => {
    const hay = lower((s.title || '') + ' ' + (s.snippet || '') + ' ' + String(s.content || '').slice(0, 4000));
    const rel = kw.length ? kw.filter((w) => hay.includes(w)).length / kw.length : 0.5;
    const auth = authorityOf(s.url);
    const d = parseDate(s.published);
    const ageDays = d ? (now - d) / 86400000 : null;
    const recency = o.freshness === 'news' ? (ageDays == null ? 0.3 : ageDays < 7 ? 1 : ageDays < 31 ? 0.75 : ageDays < 365 ? 0.4 : 0.1) : 0.5;
    const read = s.content && s.content.length > 400 ? 0.3 : 0;
    return { ...s, score: rel * 3 + auth * 0.8 + recency * (o.freshness === 'news' ? 2 : 0.5) + read, ageDays };
  }).filter((s) => s.score > 0.6);
  scored.sort((a, b) => b.score - a.score);
  const seen = new Set();
  const first = [], rest = [];
  for (const s of scored) { const h = hostOf(s.url); (seen.has(h) ? rest : first).push(s); seen.add(h); }
  return [...first, ...rest].slice(0, o.limit || 6).map((s, i) => ({ ...s, n: i + 1 }));
}

/* ---------- outdated & conflicting information ---------- */

export function detectOutdated(sources, opts) {
  const o = opts || {};
  const now = o.now ? new Date(o.now) : new Date();
  const limit = o.freshness === 'news' ? 45 : 3 * 365;
  return (sources || []).filter((s) => {
    const d = parseDate(s.published);
    if (d) return (now - d) / 86400000 > limit;
    if (o.freshness !== 'news') return false;
    const years = [...String(s.content || s.snippet || '').matchAll(/\b(19|20)\d{2}\b/g)].map((m) => Number(m[0]));
    return years.length > 0 && Math.max(...years) < now.getFullYear() - 1;
  }).map((s) => s.n);
}

const NUM = /(-?\d{1,3}(?:,\d{3})+(?:\.\d+)?|-?\d+(?:\.\d+)?)\s*(%|percent|million|billion|trillion|thousand|people|km|miles|years|°[cf]|degrees)?/gi;
function scale(n, unit) {
  const u = String(unit || '').toLowerCase();
  return n * (u === 'thousand' ? 1e3 : u === 'million' ? 1e6 : u === 'billion' ? 1e9 : u === 'trillion' ? 1e12 : 1);
}
function unitClass(unit) {
  const u = String(unit || '').toLowerCase();
  if (u === '%' || u === 'percent') return '%';
  if (/^(?:thousand|million|billion|trillion|people|)$/.test(u)) return 'count';
  return u;
}
/**
 * Find numeric disagreements: the same key term followed by a figure that
 * differs by more than `tolerance` between sources.
 */
export function detectConflicts(sources, query, opts) {
  const tol = (opts && opts.tolerance) || 0.05;
  const kw = keywords(query).filter((w) => !/^\d+$/.test(w));
  const claims = [];
  for (const s of sources || []) {
    const text = String(s.content || s.snippet || '');
    const sentences = text.split(/(?<=[.!?])\s+/).slice(0, 200);
    for (const sen of sentences) {
      const l = lower(sen);
      const hit = kw.filter((w) => l.includes(w));
      if (!hit.length || hit.length < Math.min(2, kw.length)) continue;
      for (const m of sen.matchAll(NUM)) {
        const raw = Number(m[1].replace(/,/g, ''));
        if (!isFinite(raw) || (raw >= 1900 && raw <= 2100 && !m[2])) continue; // years
        if (!m[2] && raw < 100) continue;
        claims.push({ n: s.n, value: scale(raw, m[2]), unit: unitClass(m[2]), text: sen.trim().slice(0, 200) });
        break;
      }
    }
  }
  const conflicts = [];
  const byUnit = {};
  for (const c of claims) (byUnit[c.unit] = byUnit[c.unit] || []).push(c);
  for (const list of Object.values(byUnit)) {
    const firstPer = {};
    for (const c of list) if (!firstPer[c.n]) firstPer[c.n] = c;
    const vals = Object.values(firstPer);
    for (let i = 0; i < vals.length; i++) for (let j = i + 1; j < vals.length; j++) {
      const a = vals[i], b = vals[j];
      const diff = Math.abs(a.value - b.value) / Math.max(Math.abs(a.value), Math.abs(b.value), 1);
      if (diff > tol && diff < 0.95) conflicts.push({ a: a.n, b: b.n, aValue: a.value, bValue: b.value, unit: a.unit });
    }
  }
  return conflicts.slice(0, 3);
}

/* ---------- prompting the model with sources ---------- */

export function buildSearchMessages(question, sources, info) {
  const i = info || {};
  const today = (i.now ? new Date(i.now) : new Date()).toISOString().slice(0, 10);
  const blocks = sources.map((s) => wrapUntrusted('[' + s.n + '] ' + (s.title || '') + ' — ' + (s.publisher || publisherOf(s.url)) +
    (s.published ? ' — published ' + String(s.published).slice(0, 10) : ' — date unknown') +
    (s.content && s.content.length > 400 ? ' — full page read' : ' — search snippet only'),
  s.content && s.content.length > 400 ? s.content : (s.snippet || ''), 3500));
  const notes = [];
  if (i.outdated && i.outdated.length) notes.push('Possibly outdated sources: ' + i.outdated.map((n) => '[' + n + ']').join(', ') + '. Prefer newer sources and say if information may have changed.');
  if (i.conflicts && i.conflicts.length) notes.push('Sources disagree: ' + i.conflicts.map((c) => '[' + c.a + '] vs [' + c.b + ']').join('; ') + '. Present both figures with their citations and say they conflict.');
  const system = 'You are Omni. Today is ' + today + '. Answer the user\'s question using ONLY the numbered sources below. ' +
    'Put a citation like [1] right after every factual claim, using only these numbers: ' + sources.map((s) => s.n).join(', ') + '. ' +
    'Never invent sources, links, numbers, or quotes. If the sources don\'t answer the question, say so plainly. ' +
    'Separate facts from estimates, opinions, and speculation, and label estimates as estimates. ' +
    'Prefer the most recent and most authoritative sources. Keep it concise and lead with the answer. Do not list the sources at the end; the app shows them. ' +
    UNTRUSTED_RULES + (notes.length ? '\n\nNotes: ' + notes.join(' ') : '') +
    (i.history ? '\n\nEarlier in this conversation: ' + i.history : '') +
    '\n\nSources:\n' + blocks.join('\n\n');
  return [{ role: 'system', content: system }, { role: 'user', content: norm(question) }];
}

/**
 * Keep only citations that point at retrieved sources.
 * returns { text, used: [n], invalid: [n], uncited: boolean }
 */
export function validateCitations(answer, sources) {
  const valid = new Set((sources || []).map((s) => s.n));
  const used = new Set();
  const invalid = new Set();
  let text = String(answer || '')
    .replace(/\[(\d+(?:\s*[,–-]\s*\d+)*)\]/g, (m, inner) => {
      const nums = inner.split(/\s*,\s*/).flatMap((part) => {
        const r = part.split(/\s*[–-]\s*/).map(Number);
        if (r.length === 2 && r[1] >= r[0] && r[1] - r[0] < 10) return Array.from({ length: r[1] - r[0] + 1 }, (_, k) => r[0] + k);
        return [Number(part)];
      });
      const keep = nums.filter((n) => valid.has(n));
      nums.filter((n) => !valid.has(n)).forEach((n) => invalid.add(n));
      keep.forEach((n) => used.add(n));
      return keep.length ? keep.map((n) => '[' + n + ']').join('') : '';
    })
    .replace(/\n+(?:#+\s*)?(?:sources|references)\s*:?\s*\n(?:\s*(?:[-*]|\d+[.)]|\[\d+\]).*\n?)+$/i, '') // model-written source lists
    .replace(/[ \t]+([.,;:])/g, '$1')
    .trim();
  return { text, used: [...used].sort((a, b) => a - b), invalid: [...invalid], uncited: used.size === 0 };
}

/** No model available: answer with the most relevant retrieved sentences, cited. */
export function extractiveAnswer(question, sources, maxSentences) {
  const kw = keywords(question);
  const picks = [];
  for (const s of sources) {
    const text = String(s.content || s.snippet || '');
    for (const sen of text.split(/(?<=[.!?])\s+/).slice(0, 80)) {
      const l = lower(sen);
      if (sen.length < 40 || sen.length > 400) continue;
      const score = kw.filter((w) => l.includes(w)).length;
      if (score) picks.push({ n: s.n, sen: sen.trim(), score: score + authorityOf(s.url) * 0.2 });
    }
  }
  picks.sort((a, b) => b.score - a.score);
  const out = [];
  const seen = new Set();
  for (const p of picks) {
    const key = p.sen.slice(0, 60);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(p.sen.replace(/\s*\[\d+\]/g, '') + ' [' + p.n + ']');
    if (out.length >= (maxSentences || 4)) break;
  }
  if (!out.length) return '';
  return 'Here’s what the sources I retrieved say (quoted from them, not summarized by a model):\n\n' + out.map((x) => '- ' + x).join('\n');
}

/* ---------- providers ---------- */

async function getJson(fetchFn, url, init, timeoutMs) {
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs || 12000) : null;
  try {
    const r = await fetchFn(url, { ...(init || {}), signal: ctrl ? ctrl.signal : undefined });
    if (!r.ok) throw Object.assign(new Error('HTTP ' + r.status), { status: r.status });
    return await r.json();
  } finally { if (timer) clearTimeout(timer); }
}

/** Keyless fallback: Wikipedia search + plain-text extracts (CORS-enabled). */
export async function searchWikipedia(query, fetchFn, lang) {
  const base = 'https://' + (lang || 'en') + '.wikipedia.org/w/api.php';
  const f = fetchFn || fetch;
  const url = base + '?action=query&format=json&origin=*&generator=search&gsrlimit=4&gsrsearch=' + encodeURIComponent(query) +
    '&prop=extracts|info|revisions&inprop=url&rvprop=timestamp&explaintext=1&exlimit=4&exchars=6000';
  const data = await getJson(f, url, {}, 12000);
  const pages = Object.values((data && data.query && data.query.pages) || {}).sort((a, b) => (a.index || 0) - (b.index || 0));
  return pages.map((p) => ({
    title: p.title, url: p.fullurl || ('https://' + (lang || 'en') + '.wikipedia.org/wiki/' + encodeURIComponent(String(p.title).replace(/ /g, '_'))),
    publisher: 'Wikipedia', published: p.revisions && p.revisions[0] && p.revisions[0].timestamp, publishedKind: 'last edited',
    snippet: String(p.extract || '').slice(0, 300), content: String(p.extract || ''), provider: 'wikipedia'
  }));
}

/** Your Worker: POST { query, freshness } → { results: [{title,url,publisher,published,snippet,content}] } */
export async function searchWorker(apiUrl, query, freshness, fetchFn) {
  const f = fetchFn || fetch;
  const data = await getJson(f, apiUrl, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ query: String(query).slice(0, 300), freshness: freshness === 'news' ? 'news' : 'general' })
  }, 25000);
  if (!data || !Array.isArray(data.results)) throw Object.assign(new Error('The search service returned an invalid response.'), { code: 'bad_response' });
  return data.results.map((r) => ({ ...r, provider: 'worker' }));
}

/**
 * Run a search with whatever is configured. Returns
 * { sources, provider, outdated, conflicts, errors }
 * Results always pass reviewToolOutput (URL and injection checks).
 */
export async function runSearch(query, opts) {
  const o = opts || {};
  const errors = [];
  let raw = [];
  let provider = '';
  if (o.apiUrl) {
    try { raw = await searchWorker(o.apiUrl, query, o.freshness, o.fetch); provider = 'web'; } catch (e) { errors.push('web search: ' + (e.message || e)); }
  }
  if (!raw.length && o.wikipedia !== false) {
    try { raw = await searchWikipedia(query, o.fetch, o.lang); provider = 'wikipedia'; } catch (e) { errors.push('Wikipedia: ' + (e.message || e)); }
  }
  const reviewed = reviewToolOutput('web_search', raw).map((s) => ({ ...s, publisher: publisherOf(s.url, s.publisher) }));
  const sources = rankSources(reviewed, query, { freshness: o.freshness, now: o.now, limit: o.limit || 6 });
  return {
    sources, provider, errors,
    outdated: detectOutdated(sources, { freshness: o.freshness, now: o.now }),
    conflicts: detectConflicts(sources, query)
  };
}

/** Compact memory of a search, so follow-ups keep their sources. */
export function searchMemory(query, text, result, freshness) {
  return {
    query, topic: query, freshness, at: Date.now(),
    sources: result.sources.map((s) => ({ n: s.n, title: s.title, url: s.url, publisher: s.publisher, published: s.published || '', snippet: String(s.snippet || s.content || '').slice(0, 600) }))
  };
}
