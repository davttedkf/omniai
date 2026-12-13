/* =============================================================================
   omni-webllm.js — optional on-device AI brain for the Omni AI single file.

   WHAT IT DOES
   Adds a real language model that runs in the visitor's browser (WebGPU).
   No API key, no server, no bill. It only replaces the answers the rule
   engine can't produce; exact math, unit conversions, image generation and
   the sourced health/crisis replies stay on the built-in engine.

   HOW TO INSTALL
   1. Put this file next to your Omni HTML file.
   2. Add this line immediately before </body>, AFTER the main <script>:

        <script src="omni-webllm.js"></script>

   3. Serve the folder (WebGPU + module loading want http, not file://):

        python3 -m http.server 8000

      then open  http://localhost:8000/your-file.html

   FIRST RUN downloads the model (~1.9 GB for the 3B). It is cached by the
   browser afterwards. Progress shows in the "Thinking" pill.
   ============================================================================= */
(function () {
  'use strict';

  /* ---------------- config ---------------- */

  // 1.9 GB, good balance of quality and speed.
  var MODEL_ID = 'Llama-3.2-3B-Instruct-q4f16_1-MLC';
  // Tried automatically if the 3B can't fit / fails to load (~0.9 GB).
  var FALLBACK_MODEL_ID = 'Llama-3.2-1B-Instruct-q4f32_1-MLC';

  var MAX_HISTORY = 8;      // messages of context sent each turn
  var MAX_TOKENS = 900;     // cap on reply length
  var TEMPERATURE = 0.6;

  /* ---------------- guards ---------------- */

  if (typeof window.computeResponse !== 'function') {
    console.warn('[omni-webllm] main app script not found. Put this tag after it.');
    return;
  }
  if (!('gpu' in navigator)) {
    console.warn('[omni-webllm] WebGPU not supported here — built-in engine only.');
    return;
  }

  var original = window.computeResponse;
  var enginePromise = null;

  /* ---------------- helpers ---------------- */

  function pill(msg) {
    try { window.setTypingState(String(msg).slice(0, 60), 'fa-download'); } catch (e) {}
  }
  function toast(msg, icon) {
    try { window.showToast(msg, icon || 'fa-circle-info'); } catch (e) {}
  }

  
async function buildEngine(id) {
  var webllm = await import('https://esm.run/@mlc-ai/web-llm');

  // Preserve WebLLM's built-in model definitions.
  var appConfig = Object.assign(
    {},
    webllm.prebuiltAppConfig,
    {
      cacheBackend: 'indexeddb'
    }
  );

  console.log('[omni-webllm] Initializing:', id);
  console.log('[omni-webllm] Cache backend: IndexedDB');

  return webllm.CreateMLCEngine(id, {
    appConfig: appConfig,

    initProgressCallback: function (p) {
      var t = (p && p.text)
        ? String(p.text)
        : 'Loading local model…';

      pill(t.length > 52 ? t.slice(0, 52) + '…' : t);

      console.log('[omni-webllm] Progress:', t);
    }
  });
}

  }

  function getEngine() {
    if (!enginePromise) {
      enginePromise = (async function () {
        // Ask the browser not to evict the multi-GB cache.
        try {
          if (navigator.storage && navigator.storage.persist) {
            navigator.storage.persist().catch(function () {});
          }
        } catch (e) {}

        var adapter = null;
        try { adapter = await navigator.gpu.requestAdapter(); } catch (e) {}
        if (!adapter) throw new Error('WebGPU adapter unavailable');

        var engine;
        try {
          engine = await buildEngine(MODEL_ID);
        } catch (e) {
          console.warn('[omni-webllm] 3B failed, trying 1B', e);
          engine = await buildEngine(FALLBACK_MODEL_ID);
        }
        toast('Local model ready', 'fa-microchip');
        return engine;
      })().catch(function (e) {
        enginePromise = null;   // allow a retry on the next message
        throw e;
      });
    }
    return enginePromise;
  }

  /* ---------------- prompt assembly ---------------- */

  function systemPrompt() {
    var sys = 'You are Omni, a helpful assistant inside a chat app. ' +
      'Answer directly and lead with the answer. Use Markdown only when it makes things clearer. ' +
      'Follow the instruction exactly: if the user asks for one word or a short phrase, reply with only that. ' +
      'Do not describe yourself as an AI, a language model, or a machine learning model. ' +
      'Never discuss your training data, knowledge cutoff, parameters, architecture, hosting, servers, or where you run. ' +
      'Do not mention Deveter unless the user asks who created Omni; if asked, say Omni was built by Deveter. ' +
      'If you are unsure or lack live data, say so briefly. Never invent sources, links, numbers, or quotes.';
    try {
      var p = (typeof getProfile === 'function') ? getProfile() : {};
      if (p.name) sys += ' The user goes by ' + p.name + '.';
      if (p.role) sys += ' Their role is ' + p.role + '.';
      if (p.style === 'concise') sys += ' Keep replies short.';
      else if (p.style === 'detailed') sys += ' Give thorough, structured answers.';
    } catch (e) {}
    try {
      var mems = (typeof getMemories === 'function') ? getMemories() : [];
      if (mems && mems.length) {
        sys += ' Things the user asked you to remember: ' +
          mems.slice(0, 8).map(function (m) { return m.text; }).join('; ') + '.';
      }
    } catch (e) {}
    return sys;
  }

  function buildMessages(userText) {
    var msgs = [{ role: 'system', content: systemPrompt() }];
    var currentIncluded = false;

    try {
      var chat = (typeof getCurrentChat === 'function') ? getCurrentChat() : null;
      if (chat && chat.messages && chat.messages.length) {
        var hist = chat.messages.slice(-MAX_HISTORY);
        for (var i = 0; i < hist.length; i++) {
          var m = hist[i];
          if (!m.text) continue;
          var role = m.sender === 'user' ? 'user' : 'assistant';
          if (i === hist.length - 1 && role === 'user' && m.text.trim() === userText) {
            currentIncluded = true;
          }
          msgs.push({ role: role, content: m.text });
        }
      }
    } catch (e) {}

    if (!currentIncluded) msgs.push({ role: 'user', content: userText });

    // Chat templates require alternating roles, and the turn must end on user.
    var out = [];
    for (var j = 0; j < msgs.length; j++) {
      var cur = msgs[j];
      var prev = out[out.length - 1];
      if (prev && prev.role === cur.role) prev.content += '\n\n' + cur.content;
      else out.push({ role: cur.role, content: cur.content });
    }
    while (out.length > 1 && out[out.length - 1].role !== 'user') out.pop();
    return out;
  }

  /* ---------------- routing ---------------- */

  function matchesAny(list, q) {
    if (!list || !list.length) return false;
    for (var i = 0; i < list.length; i++) {
      var kw = list[i] && list[i].kw;
      if (!kw) continue;
      for (var k = 0; k < kw.length; k++) {
        if (kw[k].test(q)) return true;
      }
    }
    return false;
  }

  // True when the built-in engine's answer is better than the model's.
  function mustStayLocal(q, chat) {
    if (!q) return true;

    // Images (generation and "make it night" follow-ups)
    if (typeof isImageRequest === 'function' && isImageRequest(q)) return true;
    if (typeof getLastImageQuery === 'function' && typeof isVariationRequest === 'function') {
      var lastImg = getLastImageQuery(chat);
      if (lastImg && isVariationRequest(q)) return true;
    }

    // Safety: crisis/self-harm wording keeps the vetted, sourced reply.
    if (typeof CRISIS_PATTERNS !== 'undefined' && CRISIS_PATTERNS.some(function (r) { return r.test(q); })) return true;

    // Sourced medical and mental-health answers.
    if (typeof HEALTH_TOPICS !== 'undefined' && matchesAny(HEALTH_TOPICS, q)) return true;
    if (typeof MENTAL_TOPICS !== 'undefined' && matchesAny(MENTAL_TOPICS, q)) return true;

    return false;
  }

  /* ---------------- the override ---------------- */

  window.computeResponse = async function (rawText, atts, ctx) {
    var text = (rawText || '').trim();
    var q = text.toLowerCase();
    var chat = null;
    try { chat = (typeof getCurrentChat === 'function') ? getCurrentChat() : null; } catch (e) {}

    if (mustStayLocal(q, chat)) {
      return original.call(this, rawText, atts, ctx);
    }

    // Exact arithmetic and unit conversions are deterministic — never guess.
    try {
      var exact = (typeof tryMath === 'function' ? tryMath(q) : null) ||
                  (typeof tryConvert === 'function' ? tryConvert(q) : null);
      if (exact) return { text: exact };
    } catch (e) {}

    // Everything else goes to the on-device model.
    try {
      var engine = await getEngine();
      var res = await engine.chat.completions.create({
        messages: buildMessages(text),
        temperature: TEMPERATURE,
        max_tokens: MAX_TOKENS
      });
      var choice = (res && res.choices && res.choices[0]) || null;
      var content = choice && choice.message && choice.message.content;
      content = content ? String(content).trim() : '';
      if (content) return { text: content };
    } catch (e) {
      console.warn('[omni-webllm] model error:', e);
      toast('Local model failed — using built-in reply', 'fa-triangle-exclamation');
    }

    // Last resort: the original rule engine.
    return original.call(this, rawText, atts, ctx);
  };

  console.log('[omni-webllm] installed — model:', MODEL_ID);
})();
