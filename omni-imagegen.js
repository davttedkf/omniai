/* ==========================================================================
   Omni Image Studio — image generation and conversational editing via Puter.js
   https://docs.puter.com/AI/txt2img/

   Pure logic lives here so it can be tested in Node without a browser:
   intent detection, the edit-version chain, Puter calls, and error mapping.
   index.html owns the UI and storage.

   Puter uses a "User-Pays" model: each user signs in with their own Puter
   account and image usage is charged against *their* monthly allowance.
   Omni holds no API key and never pays for these requests.
   ========================================================================== */

export const PUTER_SDK_URL = 'https://js.puter.com/v2/';

/* ---------- intent detection ---------- */

const GEN_VERB = /\b(?:generate|create|make|draw|paint|sketch|illustrate|render|design|imagine|produce|visuali[sz]e)\b/i;
const INHERENTLY_VISUAL_VERB = /^(?:please\s+|can you\s+|could you\s+)?(?:draw|paint|sketch|illustrate)\b/i;
const VISUAL_NOUN = /\b(?:images?|pictures?|pics?|photos?|photographs?|illustrations?|drawings?|paintings?|artwork|art|wallpapers?|logos?|icons?|posters?|portraits?|renders?|renderings?|sketch(?:es)?|landscapes?|scenery|cartoons?|anime|digital art|concept art|pixel art|watercolou?rs?|oil painting|selfie|avatar|thumbnail|banner|sticker)\b/i;
const VISUAL_STYLE = /\b(?:realistic|photorealistic|photo-realistic|cinematic|hyperrealistic|hyper-realistic|watercolou?r|oil-painted|8k|4k|studio lighting|bokeh)\b/i;
// Text/code artifacts: "make a list", "create a website" are not image requests.
const TEXT_ARTIFACT = /\b(?:stor(?:y|ies)|poems?|essays?|lists?|code|functions?|scripts?|apps?|application|websites?|web ?pages?|landing pages?|html|css|emails?|letters?|plans?|summar(?:y|ies)|tables?|charts?|graphs?|diagrams?|flowcharts?|spreadsheets?|json|sql|programs?|recipes?|songs?|lyrics|jokes?|outlines?|resumes?|cvs?|presentations?|slides?|components?|class(?:es)?|api|regex|quer(?:y|ies)|database|game|password|names?|titles?|captions?|prompts?|quiz|schedule|budget|conclusion|comparison|bullet points|paragraphs?|sentences?|words?|tweets?|posts?|articles?|reports?|documents?|docs?)\b/i;
const SEARCH_PHRASE = /^(?:please\s+)?(?:can you\s+|could you\s+)?(?:show|find|search|look\s+(?:for|up)|pull\s+up|get|fetch|grab|give me)\b/i;

const EDIT_VERB = /\b(?:change|make|turn|replace|remove|erase|delete|get rid of|take out|add|put|insert|place|recolou?r|colou?r|paint|darken|brighten|lighten|blur|sharpen|edit|swap|transform|restyle|retouch|clean up|fix|convert|give|dress|repaint|tint|warm|cool|saturate|desaturate|enhance|stylize|stylise|set|switch|move|extend|fill)\b/i;
const EDIT_TARGET = /\b(?:it|this|that|the|its|background|foreground|sky|colou?rs?|lighting|light|windows?|car|object|person|people|face|hair|shirt|wall|image|picture|photo|scene|style)\b/i;
const ANALYSIS = /^(?:please\s+)?(?:what|who|where|when|why|which|how many|how much|is|are|does|do|can you (?:tell|see|read|describe|explain|identify|find out)|could you (?:tell|read|describe|explain|identify)|describe|explain|read|transcribe|identify|count|translate|summari[sz]e|analy[sz]e|tell me|ocr|extract)\b/i;

const UNSUPPORTED = [
  { re: /\b(?:animate|animation|animated|gif|video|movie clip|make it move)\b/i,
    reason: 'Puter’s image API returns still images only, so I can’t animate it or turn it into a video or GIF.' },
  { re: /\b(?:3d model|\.obj|\.stl|\.glb|mesh)\b/i,
    reason: 'Puter’s image API produces flat images, not 3D model files.' },
  { re: /\b(?:vector|svg|\.eps|\.ai file)\b/i,
    reason: 'Puter’s image API returns raster images (PNG/JPEG), not vector or SVG files.' },
  { re: /\b(?:crop|rotate|flip)\b.*\b(?:\d+\s*(?:px|pixels|degrees|°|%)|exactly)\b|\bresize\b.*\b\d+\s*(?:x|×)\s*\d+\b|\bexactly\s+\d+\s*(?:px|pixels)\b/i,
    reason: 'Exact pixel-level crops, rotations and resizes aren’t something the AI editor can guarantee; it redraws the image rather than applying precise geometry.' },
  { re: /\b(?:this|my|the attached|a)\s+mask\b|\bmask(?:ed)? (?:area|region)\b/i,
    reason: 'Omni can’t send a hand-drawn mask: Puter’s documented editing takes an image plus a text instruction. Describe the area in words instead (for example “the car on the left”).' }
];

const UNSUPPORTED_VERB = /\b(?:animate|turn|convert|crop|rotate|flip|resize|export|save as)\b/i;
const REVERT = /\b(?:undo(?: that| the last (?:edit|change))?|revert|go back to (?:the )?(?:original|previous|last|earlier)(?: (?:one|image|version|picture))?|back to the original|use the original|show (?:me )?the original|restore (?:the )?original|start over from the original|previous version)\b/i;

function norm(text) { return String(text || '').replace(/\s+/g, ' ').trim(); }

export function looksLikeEditInstruction(text) {
  const t = norm(text);
  if (!t || t.length > 600) return false;
  if (ANALYSIS.test(t) && !/^(?:can|could|would) you (?:please )?(?:change|make|turn|replace|remove|erase|add|put|recolou?r|darken|brighten|edit|swap)\b/i.test(t)) return false;
  if (!EDIT_VERB.test(t)) return false;
  if (TEXT_ARTIFACT.test(t) && !EDIT_TARGET.test(t)) return false;
  return EDIT_TARGET.test(t) || /\b(?:warmer|cooler|darker|brighter|lighter|sharper|softer|bluer|redder|greener|black and white|grayscale|greyscale|sepia|vintage|night|sunset|snowy|winter|summer)\b/i.test(t);
}

export function looksLikeGenerateRequest(text) {
  const t = norm(text);
  if (!t || t.length > 1200) return false;
  if (SEARCH_PHRASE.test(t) && !/\b(?:generate|draw|paint|create|render|illustrate)\b/i.test(t)) return false;
  if (ANALYSIS.test(t) && !/^(?:can|could|would) you (?:please )?(?:generate|create|make|draw|paint|sketch|illustrate|render|design)\b/i.test(t)) return false;
  if (INHERENTLY_VISUAL_VERB.test(t)) return !/\b(?:diagram|flowchart|chart|graph|conclusion|comparison|parallel|line under)\b/i.test(t);
  if (!GEN_VERB.test(t)) return false;
  const visual = VISUAL_NOUN.test(t) || VISUAL_STYLE.test(t);
  if (!visual) return false;
  // "create an image" wins even if the subject mentions a noun like "app"
  if (/\b(?:image|picture|photo|illustration|drawing|painting|artwork|wallpaper|render)\s+(?:of|showing|with|for)\b/i.test(t)) return true;
  return !TEXT_ARTIFACT.test(t);
}

export function findUnsupported(text) {
  const t = norm(text);
  for (const u of UNSUPPORTED) if (u.re.test(t)) return u.reason;
  return null;
}

/** Strip the request wrapper so the provider gets the subject, not "can you generate". */
export function cleanGenerationPrompt(text) {
  const t = norm(text)
    .replace(/^(?:hey\s+omni[,\s]+|omni[,\s]+)/i, '')
    .replace(/^(?:(?:ok(?:ay)?|now|and|also|then|great|cool|nice|thanks)[,!.\s]+)+/i, '')
    .replace(/^(?:please\s+)?(?:can|could|would) you\s+(?:please\s+)?/i, '')
    .replace(/^(?:please\s+)?(?:generate|create|make|draw|paint|sketch|illustrate|render|design|imagine|produce)\s+(?:me\s+)?/i, '')
    .replace(/^(?:an?\s+|another\s+)?(?:new\s+|different\s+)?(?:ai\s+)?(?:images?|pictures?|photos?|illustrations?|drawings?|paintings?|artwork|render(?:ing)?)\s+(?:of|showing)\s+/i, '')
    .replace(/[\s.!?]+$/, '')
    .trim();
  return t || norm(text);
}

/**
 * Wrap a user edit instruction so the model edits rather than re-imagines.
 * The user's words are kept verbatim.
 */
export function buildEditPrompt(instruction) {
  const ins = norm(instruction).replace(/^(?:please\s+)?(?:can|could|would) you\s+(?:please\s+)?/i, '').replace(/[?]+$/, '');
  return 'Edit the provided image. Instruction: ' + ins + '. ' +
    'Apply only this change. Keep everything else exactly as it is — the same composition, framing, ' +
    'camera angle, subjects, colors, lighting, and background — unless the instruction says to change them. ' +
    'Do not add text or watermarks.';
}

/**
 * Decide what an incoming message means for the image studio.
 * ctx: { hasUpload, uploadCount, canvas (current canvas or null), lastIntent, now }
 * returns { kind: 'generate'|'edit'|'revert'|'unsupported'|null, ... }
 */
export function classifyImageRequest(text, ctx) {
  const c = ctx || {};
  const t = norm(text);
  const canvas = c.canvas && c.canvas.currentId ? c.canvas : null;
  const fresh = canvas && (c.now || Date.now()) - (canvas.at || 0) < 1000 * 60 * 60 * 12;
  const studioActive = !!(canvas && fresh && (c.lastIntent === 'image-gen' || c.lastIntent === 'image-edit' || c.mentionsImage));

  if (c.hasUpload) {
    if (!t) return { kind: null };
    const bad = findUnsupported(t);
    if (bad && (EDIT_VERB.test(t) || UNSUPPORTED_VERB.test(t))) return { kind: 'unsupported', reason: bad, source: 'upload' };
    if (looksLikeEditInstruction(t)) return { kind: 'edit', instruction: t, source: 'upload' };
    return { kind: null }; // questions about the upload go to the vision model
  }

  if (studioActive && REVERT.test(t) && t.length < 120) {
    return { kind: 'revert', to: /\b(?:undo|previous|last|earlier)\b/i.test(t) && !/\boriginal\b/i.test(t) ? 'previous' : 'original' };
  }

  // A fresh, explicit generation request wins ("now generate a picture of a dog").
  const gen = looksLikeGenerateRequest(t);
  const newSubject = /\b(?:new|another|different|separate)\s+(?:image|picture|photo|illustration|one)\b/i.test(t) ||
    /^(?:please\s+)?(?:generate|create|draw|paint|sketch|illustrate|render|imagine)\s+(?:me\s+)?(?:an?\s|some\s)/i.test(t);

  if (studioActive && !newSubject) {
    const bad = findUnsupported(t);
    if (bad && (EDIT_VERB.test(t) || UNSUPPORTED_VERB.test(t))) return { kind: 'unsupported', reason: bad, source: 'canvas' };
    if (looksLikeEditInstruction(t)) return { kind: 'edit', instruction: t, source: 'canvas' };
  }
  if (gen) {
    const bad = findUnsupported(t);
    if (bad && /\b(?:animate|animation|animated|gif|video|3d model|vector|svg)\b/i.test(t)) return { kind: 'unsupported', reason: bad, source: 'generate' };
    return { kind: 'generate', prompt: cleanGenerationPrompt(t) };
  }
  return { kind: null };
}

/* ---------- edit-version chain ---------- */

/**
 * A canvas is the image the user is working on and every version of it.
 * Only ids are stored here (JSON-safe, persisted with chat memory);
 * image bytes live in the app's image store.
 */
export function newCanvas(original) {
  return {
    originalId: original.id,
    currentId: original.id,
    versions: [{ id: original.id, kind: original.kind || 'upload', label: original.label || 'Original', prompt: original.prompt || '' }],
    at: Date.now()
  };
}
export function pushVersion(canvas, v) {
  const next = {
    ...canvas,
    versions: [...(canvas.versions || []), { id: v.id, kind: v.kind || 'edit', label: v.label || '', prompt: v.prompt || '', from: canvas.currentId }],
    currentId: v.id,
    at: Date.now()
  };
  return next;
}
export function revertCanvas(canvas, to) {
  if (!canvas) return null;
  if (to === 'previous') {
    const cur = (canvas.versions || []).find((v) => v.id === canvas.currentId);
    const prevId = cur && cur.from ? cur.from : canvas.originalId;
    return { ...canvas, currentId: prevId, at: Date.now() };
  }
  return { ...canvas, currentId: canvas.originalId, at: Date.now() };
}

/* ---------- Puter ---------- */

export function loadPuter(win, doc, timeoutMs) {
  const w = win || globalThis;
  if (w.puter && w.puter.ai && typeof w.puter.ai.txt2img === 'function') return Promise.resolve(w.puter);
  if (w.__omniPuterLoading) return w.__omniPuterLoading;
  w.__omniPuterLoading = new Promise((resolve, reject) => {
    const d = doc || w.document;
    if (!d) { reject(Object.assign(new Error('Puter.js needs a browser.'), { code: 'sdk_unavailable' })); return; }
    const s = d.createElement('script');
    s.src = PUTER_SDK_URL;
    s.async = true;
    const timer = setTimeout(() => fail('Timed out loading Puter.js.'), timeoutMs || 15000);
    function fail(msg) {
      clearTimeout(timer);
      w.__omniPuterLoading = null;
      s.remove();
      reject(Object.assign(new Error(msg), { code: 'sdk_unavailable' }));
    }
    s.onload = () => {
      clearTimeout(timer);
      if (w.puter && w.puter.ai) resolve(w.puter);
      else fail('Puter.js loaded but its AI API is missing.');
    };
    s.onerror = () => fail('Couldn’t load Puter.js from ' + PUTER_SDK_URL + '.');
    d.head.append(s);
  });
  return w.__omniPuterLoading;
}

export async function puterSignedIn(puter) {
  try { return !!(puter && puter.auth && await puter.auth.isSignedIn()); } catch (e) { return false; }
}

function imageSrcOf(result) {
  if (!result) return '';
  if (typeof result === 'string') return result;
  if (result.src) return String(result.src);
  try { const s = String(result.valueOf ? result.valueOf() : result); return /^(?:data:|https?:|blob:)/.test(s) ? s : ''; } catch (e) { return ''; }
}

function puterOptions(base, config) {
  const o = { ...base };
  const cfg = config || {};
  if (cfg.model) o.model = cfg.model;
  return o;
}

/** Text-to-image. Resolves { src } or throws a classified error. */
export async function generateImage(puter, prompt, config) {
  const p = norm(prompt);
  if (!p) throw Object.assign(new Error('Describe the image you want.'), { code: 'prompt_required' });
  const out = await puter.ai.txt2img(p, puterOptions({}, config));
  const src = imageSrcOf(out);
  if (!src) throw Object.assign(new Error('Puter returned no image.'), { code: 'empty_result' });
  return { src };
}

/**
 * Image-to-image edit. `input` is the CURRENT image (data URI, URL or Blob).
 * Uses the documented `input_image` option; never falls back to text-only.
 */
export async function editImage(puter, instruction, input, config) {
  if (!input) throw Object.assign(new Error('There is no image to edit.'), { code: 'no_input_image' });
  const opts = puterOptions({ input_image: input }, config);
  if (typeof input === 'string' && !/^data:|^https?:/i.test(input)) opts.input_image_mime_type = 'image/png';
  const out = await puter.ai.txt2img(buildEditPrompt(instruction), opts);
  const src = imageSrcOf(out);
  if (!src) throw Object.assign(new Error('Puter returned no image.'), { code: 'empty_result' });
  return { src };
}

/* ---------- error mapping ---------- */

function errCode(e) {
  if (!e) return '';
  const pick = (x) => (x && (x.code || x.error_code || (typeof x.error === 'string' ? x.error : ''))) || '';
  return String(pick(e) || pick(e.error) || pick(e.response) || '').toLowerCase();
}
function errStatus(e) {
  return Number((e && (e.status || e.statusCode || (e.error && e.error.status) || (e.response && e.response.status))) || 0);
}
function errText(e) {
  if (!e) return '';
  if (typeof e === 'string') return e;
  return String(e.message || (e.error && (e.error.message || e.error)) || e.msg || '');
}

/**
 * Map a Puter/SDK failure to what the user sees. Codes from
 * https://docs.puter.com/rate-limits-and-quotas/ and /Auth/signIn/.
 */
export function classifyPuterError(e) {
  const code = errCode(e);
  const status = errStatus(e);
  const text = errText(e);
  const all = (code + ' ' + text).toLowerCase();
  const out = (kind, title, message, extra) => ({ kind, code: code || String(status || ''), title, message, detail: text, ...extra });

  if (/popup_blocked/.test(all)) return out('auth', 'Sign-in window was blocked', 'Your browser blocked the Puter sign-in window. Allow pop-ups for this site, then press “Sign in with Puter” again.', { needsSignIn: true });
  if (/auth_window_closed/.test(all)) return out('auth', 'Sign-in was cancelled', 'The Puter sign-in window was closed before you finished. Sign in to generate or edit images.', { needsSignIn: true });
  if (/unsupported_origin|not_available_in_app/.test(all)) return out('auth', 'Puter sign-in isn’t available here', 'Puter doesn’t allow sign-in from this page’s address (' + (code || 'unsupported origin') + '). Open Omni from its normal web address and try again.', {});
  if (status === 401 || status === 403 || /unauthori[sz]ed|not signed in|authenticat|token_auth_failed|forbidden|session/.test(all)) return out('auth', 'Puter sign-in needed', 'Your Puter session isn’t valid. Sign in with Puter to continue.', { needsSignIn: true });
  if (/insufficient_funds/.test(all) || (status === 402 && !/subscription_required/.test(all))) return out('quota', 'Puter usage allowance used up', 'Your Puter account has used its monthly image allowance. Image requests are billed to your Puter account, not Omni, so you can add credit or upgrade in Puter’s billing settings, or wait for the monthly reset.', {});
  if (/subscription_required/.test(all)) return out('quota', 'Puter plan required', 'This Puter model needs a paid Puter plan.', {});
  if (/phone_verification_required|card_verification_required/.test(all)) return out('auth', 'Puter needs to verify your account', 'Puter asked you to verify your account before using AI. Finish the verification in the Puter window, then try again.', { needsSignIn: true });
  if (status === 429 || /too_many_requests|upstream_rate_limited|rate.?limit/.test(all)) return out('rate', 'Too many image requests', 'Puter is rate-limiting requests right now. Wait a few seconds and try again.', { retry: true });
  if (/moderation_flagged|moderation|content policy|safety/.test(all)) return out('moderation', 'The image provider declined this request', 'Puter’s provider flagged this request under its content rules, so no image was made. Try rephrasing it.', {});
  if (status === 413 || /input_too_large|storage_limit_reached|too large/.test(all)) return out('input', 'The image is too large', 'The image was too large for the provider. Try a smaller image.', {});
  if (/prompt_required/.test(all)) return out('input', 'Describe the image', 'Tell me what to create or change.', {});
  if (/no_input_image/.test(all)) return out('input', 'No image to edit', 'Upload an image or generate one first, then tell me what to change.', {});
  if (/sdk_unavailable|failed to fetch|networkerror|load failed|network/.test(all)) return out('network', 'Couldn’t reach Puter', 'Omni couldn’t connect to Puter. Check your connection (and any content blocker), then try again.', { retry: true });
  if (/empty_result/.test(all)) return out('provider', 'No image came back', 'Puter finished without returning an image. Try again.', { retry: true });
  if (status === 502 || status === 504 || /upstream_failed|upstream_timeout|timeout|bad_request|model/.test(all)) return out('provider', 'The image provider failed', 'Puter’s image provider didn’t complete this request' + (text ? ': ' + text : '.') + ' Try again in a moment.', { retry: true });
  return out('unknown', 'Image request failed', 'Puter returned an error' + (text ? ': ' + text : '') + '. No image was created.', { retry: true });
}
