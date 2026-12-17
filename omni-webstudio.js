/* ==========================================================================
   Omni Website Studio — design intelligence for generated websites.
   See docs/WEBSITE_STUDIO.md.

   Why this exists: Omni's default model is a small in-browser model. Asking it
   to write a whole site inside a JSON block produced unstyled pages. This
   engine does the design work in code (direction, tokens, layout, components,
   interactions, assets, render checks) and uses the model only for copy,
   which small models can do well.

   Design rules are distilled from, with thanks:
   - Google Gemini "gemini-frontend-design" (Apache-2.0)
     https://github.com/google-gemini/demolab
   - Anthropic "frontend-design" (see its LICENSE.txt)
     https://github.com/anthropics/skills
   - Vercel "web-interface-guidelines" (MIT)
     https://github.com/vercel-labs/web-interface-guidelines
   - Leonxlnx "taste-skill" (MIT) https://github.com/Leonxlnx/taste-skill
   Icons: Lucide (ISC) https://lucide.dev
   Brand logos: Simple Icons 13.21 (CC0-1.0) https://simpleicons.org; the marks
   are trademarks of their owners and are only used to refer to those services.
   ========================================================================== */

export const STUDIO_VERSION = '1.0.0';

/* ---------- small utils ---------- */
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const slug = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'item';
function hash(str) { let h = 2166136261; for (const c of String(str)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const pick = (r, arr) => arr[Math.floor(r() * arr.length) % arr.length];
export { esc, slug, hash };

/* ---------- color ---------- */
export function hexToRgb(h) { const m = String(h).replace('#', ''); const v = m.length === 3 ? m.split('').map((c) => c + c).join('') : m; return [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16)); }
export function rgbToHex(r, g, b) { return '#' + [r, g, b].map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join(''); }
export function luminance(hex) { return hexToRgb(hex).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0); }
export function contrast(a, b) { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); }
export function mix(a, b, t) { const A = hexToRgb(a), B = hexToRgb(b); return rgbToHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t); }
/** Move `fg` toward black or white until it reaches `min` contrast on `bg`. */
export function ensureContrast(fg, bg, min) {
  if (contrast(fg, bg) >= min) return fg;
  const toward = luminance(bg) > 0.4 ? '#000000' : '#ffffff';
  for (let t = 0.05; t <= 1.0001; t += 0.05) { const c = mix(fg, toward, t); if (contrast(c, bg) >= min) return c; }
  return toward;
}

/* ---------- site understanding ---------- */
const CATEGORY_RULES = [
  ['dashboard', /\b(dashboard|admin panel|analytics|metrics|kpi|crm|back ?office|control panel|data viz|reporting tool)\b/],
  ['ecommerce', /\b(e-?commerce|store|storefront|shop|boutique|clothing|apparel|fashion|merch|sneakers?|jewel(?:ry|lery)|cosmetics|skincare|products? (?:page|catalog)|retail)\b/],
  ['restaurant', /\b(restaurant|cafe|café|coffee shop|bakery|bistro|bar|pizzeria|diner|food truck|eatery|brasserie|sushi|tavern|menu)\b/],
  ['gaming', /\b(gaming|game|esports?|guild|clan|minecraft|roblox|discord community|tournament|gamer|mmo|fps)\b/],
  ['portfolio', /\b(portfolio|personal (?:site|website|brand)|my work|designer|photographer|illustrator|resume|cv|freelancer)\b/],
  ['launch', /\b(product launch|launch page|pre-?order|waitlist|coming soon|new device|gadget|headphones|smartwatch|keyboard|drone)\b/],
  ['saas', /\b(saas|software|app landing|startup|platform|api product|developer tool|ai tool|productivity app|b2b|subscription)\b/],
  ['news', /\b(news|magazine|blog|publication|journal|newsletter site|editorial)\b/],
  ['business', /\b(business|company|agency|consult(?:ing|ancy)|law firm|accounting|dental|clinic|plumb(?:er|ing)|construction|real estate|corporate|services?|firm|studio)\b/]
];
export function classifySite(prompt) {
  const t = String(prompt || '').toLowerCase();
  for (const [cat, re] of CATEGORY_RULES) if (re.test(t)) return cat;
  return 'business';
}

const WEBSITE_NOUN = /\b(web ?sites?|web ?pages?|landing pages?|home ?page|site|storefront|online store|e-?commerce|dashboard|portfolio|web app|frontend|front-end|launch page|microsite)\b/i;
const BUILD_VERB = /\b(build|create|make|design|generate|code|develop|craft|put together|set up|spin up)\b/i;
/** A request for a new website (not an edit of the open workspace project). */
export function isWebsiteRequest(text, opts) {
  const t = String(text || '');
  if (!WEBSITE_NOUN.test(t) || !BUILD_VERB.test(t)) return false;
  // Backend work names a website only as its context ("an API for my website"), so it stays with the model
  // unless the request also asks for pages or visual design.
  if (/\b(api|endpoint|backend|server|database|schema|sql|cli|script|python|lua|roblox studio|component only|react component)\b/i.test(t) && !/\b(landing page|storefront|home ?page|dashboard ui|frontend|front-end|ui|design|pages?|layout)\b/i.test(t)) return false;
  if (opts && opts.hasProject && /\b(change|update|edit|fix|tweak|adjust|add|remove|make (?:it|the)|replace)\b/i.test(t) && !/\b(new|another|different|from scratch|separate)\b/i.test(t)) return false;
  return true;
}

/* ---------- design directions ---------- */
// Palettes avoid the common AI defaults named in Anthropic's and Google's skills
// (cream + terracotta, near-black + acid green, slate + neon purple).
const FONTS = {
  grotesk: { display: 'Space Grotesk', body: 'Inter', css: 'family=Space+Grotesk:wght@500;600;700&family=Inter:wght@400;500;600' },
  tight: { display: 'Inter Tight', body: 'Inter', css: 'family=Inter+Tight:wght@500;600;700;800&family=Inter:wght@400;500;600' },
  bodoni: { display: 'Bodoni Moda', body: 'Jost', css: 'family=Bodoni+Moda:opsz,wght@6..96,500;6..96,600&family=Jost:wght@400;500;600' },
  fraunces: { display: 'Fraunces', body: 'Manrope', css: 'family=Fraunces:opsz,wght@9..144,500;9..144,650&family=Manrope:wght@400;500;600;700' },
  archivo: { display: 'Archivo', body: 'Archivo', css: 'family=Archivo:wght@400;500;600;700;800' },
  instrument: { display: 'Instrument Serif', body: 'Inter', css: 'family=Instrument+Serif&family=Inter:wght@400;500;600' },
  oxanium: { display: 'Oxanium', body: 'Inter', css: 'family=Oxanium:wght@500;600;700;800&family=Inter:wght@400;500;600' },
  plex: { display: 'IBM Plex Sans', body: 'IBM Plex Sans', css: 'family=IBM+Plex+Sans:wght@400;500;600;700' },
  newsreader: { display: 'Newsreader', body: 'Inter', css: 'family=Newsreader:opsz,wght@6..72,500;6..72,600&family=Inter:wght@400;500;600' },
  syne: { display: 'Syne', body: 'Manrope', css: 'family=Syne:wght@600;700;800&family=Manrope:wght@400;500;600' }
};
const P = (name, bg, surface, text, muted, accent, mode) => ({ name, bg, surface, text, muted, accent, mode: mode || 'light' });
export const DIRECTIONS = {
  ecommerce: {
    label: 'Editorial retail', fonts: ['bodoni', 'syne', 'tight'], radius: [0, 2, 6], heroes: ['full-image', 'editorial'],
    palettes: [P('Stone & forest', '#fafaf9', '#eeede9', '#161616', '#57544f', '#1f3a2e'), P('Fog & navy', '#f7f8f8', '#e8ebec', '#111827', '#4b5563', '#1b2b4b'), P('Bone & oxblood', '#f6f6f4', '#ebe9e4', '#1a1716', '#5b5552', '#5c1a26'), P('Night & brass', '#0f1012', '#1a1b1f', '#f2f1ee', '#a7a49e', '#c8a96a', 'dark')]
  },
  saas: {
    label: 'Product-led SaaS', fonts: ['tight', 'grotesk', 'plex'], radius: [10, 14], heroes: ['product-stage', 'type-led'],
    palettes: [P('Indigo', '#fbfbfe', '#f0f1f9', '#0f1222', '#4f556d', '#4338ca'), P('Teal', '#f7fbfa', '#e9f3f1', '#0b1f1c', '#47605b', '#0f766e'), P('Midnight', '#0b0e1a', '#131829', '#e9ecf6', '#9aa2bd', '#7c8cff', 'dark'), P('Ember', '#fffdfb', '#f6efe9', '#1d1410', '#665850', '#c2410c')]
  },
  business: {
    label: 'Confident corporate', fonts: ['archivo', 'plex', 'tight'], radius: [4, 8], heroes: ['full-image', 'type-led'],
    palettes: [P('Harbor', '#ffffff', '#f2f5f8', '#0e1b2c', '#4e5d70', '#0b5cad'), P('Evergreen', '#fbfcfb', '#eef3f0', '#10211a', '#4c5f56', '#1d6b4f'), P('Graphite & cobalt', '#f8f9fa', '#e9ecef', '#16181b', '#555b61', '#2547d0')]
  },
  portfolio: {
    label: 'Typographic portfolio', fonts: ['instrument', 'syne', 'grotesk'], radius: [0, 4], heroes: ['type-led'],
    palettes: [P('Gallery white', '#f5f5f4', '#e8e7e4', '#1c1917', '#57534e', '#2b50aa'), P('Darkroom', '#111214', '#1b1c1f', '#ecebe8', '#a19f9a', '#8fb8ff', 'dark'), P('Sage', '#f3f5f1', '#e4e9e0', '#1b2118', '#556052', '#3f6b3a')]
  },
  dashboard: {
    label: 'Calm data workspace', fonts: ['plex', 'tight'], radius: [8, 10], heroes: ['none'],
    palettes: [P('Clear', '#f5f7fa', '#ffffff', '#111827', '#5b6474', '#2563eb'), P('Night ops', '#0d1117', '#161b22', '#e6edf3', '#8b949e', '#58a6ff', 'dark'), P('Mint', '#f4f8f7', '#ffffff', '#0f1f1b', '#53645f', '#0e7a5f')]
  },
  gaming: {
    label: 'Immersive arena', fonts: ['oxanium', 'syne'], radius: [4, 10], heroes: ['immersive'],
    palettes: [P('Arena red', '#090a12', '#141627', '#f1f2ff', '#a7abc9', '#ff4d6d', 'dark'), P('Solar', '#0b0a08', '#1a1712', '#fff7e8', '#b8ac95', '#ffb020', 'dark'), P('Ice', '#070d14', '#0f1b29', '#eaf6ff', '#9db3c7', '#3ad0ff', 'dark')]
  },
  restaurant: {
    label: 'Warm hospitality', fonts: ['fraunces', 'bodoni'], radius: [6, 14], heroes: ['full-image', 'editorial'],
    palettes: [P('Olive & oxblood', '#f8f7f3', '#ebe8df', '#1f1a14', '#625a4e', '#6b1f2a'), P('Candlelight', '#14110e', '#211c17', '#f3ece1', '#b6aa98', '#d8a84b', 'dark'), P('Sea salt', '#f5f8f8', '#e3eceb', '#102326', '#4b6164', '#1f6f78')]
  },
  launch: {
    label: 'Product reveal', fonts: ['grotesk', 'tight', 'syne'], radius: [12, 20], heroes: ['product-stage', 'immersive'],
    palettes: [P('Black stage', '#050608', '#0f1116', '#f5f7fa', '#9aa1ad', '#4f8cff', 'dark'), P('Signal orange', '#ffffff', '#f2f2f0', '#111111', '#56575a', '#e8560f'), P('Aurora', '#06120f', '#0d211c', '#e9fbf4', '#93b7aa', '#38d39f', 'dark')]
  },
  news: {
    label: 'Content-first editorial', fonts: ['newsreader'], radius: [0, 2], heroes: ['none'],
    palettes: [P('Newsprint', '#ffffff', '#f3f3f1', '#111111', '#555555', '#b4232c'), P('Ink', '#101113', '#191a1d', '#ececea', '#a3a3a0', '#e0a43a', 'dark')]
  }
};

/** Build the design system (tokens) for a plan. Contrast is enforced, not assumed. */
export function designSystem(category, seedText, overrides) {
  const o = overrides || {};
  const dir = DIRECTIONS[category] || DIRECTIONS.business;
  const r = rng(hash(seedText + ':' + category));
  const pal = { ...(o.palette || dir.palettes[o.paletteIndex != null ? o.paletteIndex % dir.palettes.length : Math.floor(r() * dir.palettes.length)]) };
  const fontKey = o.font || pick(r, dir.fonts);
  const font = FONTS[fontKey];
  const radius = o.radius != null ? o.radius : pick(r, dir.radius);
  const hero = o.hero || pick(r, dir.heroes);
  const minMuted = o.strictContrast ? 5.5 : 4.6;
  pal.text = ensureContrast(pal.text, pal.bg, 12);
  pal.muted = ensureContrast(pal.muted, pal.bg, minMuted);
  pal.muted = ensureContrast(pal.muted, pal.surface, 4.5);
  pal.accent = ensureContrast(pal.accent, pal.bg, 3.2);
  const accentInk = contrast('#ffffff', pal.accent) >= 4.5 ? '#ffffff' : (contrast('#0b0b0b', pal.accent) >= 4.5 ? '#0b0b0b' : ensureContrast('#ffffff', pal.accent, 4.5));
  const accentText = ensureContrast(pal.accent, pal.bg, 4.5);
  const line = mix(pal.bg, pal.text, pal.mode === 'dark' ? 0.16 : 0.12);
  const tokens = {
    '--bg': pal.bg, '--surface': pal.surface, '--surface-2': mix(pal.surface, pal.text, 0.05), '--text': pal.text, '--muted': pal.muted,
    '--accent': pal.accent, '--accent-ink': accentInk, '--accent-text': accentText, '--line': line,
    '--font-display': `'${font.display}', ui-sans-serif, system-ui, sans-serif`, '--font-body': `'${font.body}', ui-sans-serif, system-ui, sans-serif`,
    '--radius': radius + 'px', '--radius-sm': Math.max(0, Math.round(radius / 2)) + 'px', '--radius-lg': Math.round(radius * 1.6) + 'px',
    '--shadow': pal.mode === 'dark' ? '0 1px 0 rgba(255,255,255,.04), 0 12px 32px rgba(0,0,0,.45)' : '0 1px 2px rgba(16,24,40,.06), 0 10px 28px rgba(16,24,40,.08)',
    '--space-1': '4px', '--space-2': '8px', '--space-3': '12px', '--space-4': '16px', '--space-5': '24px', '--space-6': '32px', '--space-7': '48px', '--space-8': '72px', '--space-9': '112px',
    '--step--1': 'clamp(.8125rem, .79rem + .1vw, .875rem)', '--step-0': 'clamp(1rem, .97rem + .15vw, 1.0625rem)', '--step-1': 'clamp(1.2rem, 1.12rem + .4vw, 1.4rem)',
    '--step-2': 'clamp(1.5rem, 1.32rem + .9vw, 2rem)', '--step-3': 'clamp(2rem, 1.6rem + 2vw, 3rem)', '--step-4': o.compactHero ? 'clamp(2.2rem, 1.6rem + 3.2vw, 4rem)' : 'clamp(2.6rem, 1.7rem + 4.6vw, 5.6rem)',
    '--ease': 'cubic-bezier(.22, 1, .36, 1)', '--container': '1200px'
  };
  return { category, direction: dir.label, palette: pal, font, fontKey, radius, hero, tokens, mode: pal.mode,
    checks: { text: contrast(pal.text, pal.bg), muted: contrast(pal.muted, pal.bg), accentInk: contrast(accentInk, pal.accent), accentText: contrast(accentText, pal.bg) } };
}

/* ---------- skills applied per site type (orchestration) ---------- */
export const SITE_SKILLS = {
  ecommerce: ['website-studio', 'frontend-design', 'ecommerce-patterns', 'responsive-layout', 'web-interface-guidelines'],
  saas: ['website-studio', 'frontend-design', 'saas-landing', 'responsive-layout', 'web-interface-guidelines'],
  business: ['website-studio', 'frontend-design', 'business-site', 'responsive-layout', 'web-interface-guidelines'],
  portfolio: ['website-studio', 'frontend-design', 'portfolio-editorial', 'responsive-layout', 'web-interface-guidelines'],
  dashboard: ['website-studio', 'dashboard-design', 'data-visualization', 'responsive-layout', 'web-interface-guidelines'],
  gaming: ['website-studio', 'frontend-design', 'immersive-gaming', 'responsive-layout', 'web-interface-guidelines'],
  restaurant: ['website-studio', 'frontend-design', 'hospitality-site', 'responsive-layout', 'web-interface-guidelines'],
  launch: ['website-studio', 'frontend-design', 'product-launch', 'responsive-layout', 'web-interface-guidelines'],
  news: ['website-studio', 'content-first-editorial', 'responsive-layout', 'web-interface-guidelines']
};

/* ---------- icons (Lucide, ISC license) ---------- */
const ICONS = {"shopping-bag":"<path d=\"M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z\"/><path d=\"M3 6h18\"/><path d=\"M16 10a4 4 0 0 1-8 0\"/>","search":"<circle cx=\"11\" cy=\"11\" r=\"8\"/><path d=\"m21 21-4.3-4.3\"/>","menu":"<line x1=\"4\" x2=\"20\" y1=\"12\" y2=\"12\"/><line x1=\"4\" x2=\"20\" y1=\"6\" y2=\"6\"/><line x1=\"4\" x2=\"20\" y1=\"18\" y2=\"18\"/>","x":"<path d=\"M18 6 6 18\"/><path d=\"m6 6 12 12\"/>","star":"<polygon points=\"12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2\"/>","arrow-right":"<path d=\"M5 12h14\"/><path d=\"m12 5 7 7-7 7\"/>","check":"<path d=\"M20 6 9 17l-5-5\"/>","plus":"<path d=\"M5 12h14\"/><path d=\"M12 5v14\"/>","minus":"<path d=\"M5 12h14\"/>","heart":"<path d=\"M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z\"/>","truck":"<path d=\"M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2\"/><path d=\"M15 18H9\"/><path d=\"M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14\"/><circle cx=\"17\" cy=\"18\" r=\"2\"/><circle cx=\"7\" cy=\"18\" r=\"2\"/>","rotate-ccw":"<path d=\"M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8\"/><path d=\"M3 3v5h5\"/>","shield-check":"<path d=\"M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z\"/><path d=\"m9 12 2 2 4-4\"/>","sparkles":"<path d=\"M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z\"/><path d=\"M20 3v4\"/><path d=\"M22 5h-4\"/><path d=\"M4 17v2\"/><path d=\"M5 18H3\"/>","zap":"<path d=\"M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z\"/>","bar-chart3":"<path d=\"M3 3v16a2 2 0 0 0 2 2h16\"/><path d=\"M18 17V9\"/><path d=\"M13 17V5\"/><path d=\"M8 17v-3\"/>","users":"<path d=\"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2\"/><circle cx=\"9\" cy=\"7\" r=\"4\"/><path d=\"M22 21v-2a4 4 0 0 0-3-3.87\"/><path d=\"M16 3.13a4 4 0 0 1 0 7.75\"/>","lock":"<rect width=\"18\" height=\"11\" x=\"3\" y=\"11\" rx=\"2\" ry=\"2\"/><path d=\"M7 11V7a5 5 0 0 1 10 0v4\"/>","globe":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20\"/><path d=\"M2 12h20\"/>","clock":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><polyline points=\"12 6 12 12 16 14\"/>","map-pin":"<path d=\"M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0\"/><circle cx=\"12\" cy=\"10\" r=\"3\"/>","phone":"<path d=\"M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z\"/>","mail":"<rect width=\"20\" height=\"16\" x=\"2\" y=\"4\" rx=\"2\"/><path d=\"m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7\"/>","calendar":"<path d=\"M8 2v4\"/><path d=\"M16 2v4\"/><rect width=\"18\" height=\"18\" x=\"3\" y=\"4\" rx=\"2\"/><path d=\"M3 10h18\"/>","chevron-down":"<path d=\"m6 9 6 6 6-6\"/>","gamepad2":"<line x1=\"6\" x2=\"10\" y1=\"11\" y2=\"11\"/><line x1=\"8\" x2=\"8\" y1=\"9\" y2=\"13\"/><line x1=\"15\" x2=\"15.01\" y1=\"12\" y2=\"12\"/><line x1=\"18\" x2=\"18.01\" y1=\"10\" y2=\"10\"/><path d=\"M17.32 5H6.68a4 4 0 0 0-3.978 3.59c-.006.052-.01.101-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258-.007-.05-.011-.1-.017-.151A4 4 0 0 0 17.32 5z\"/>","trophy":"<path d=\"M6 9H4.5a2.5 2.5 0 0 1 0-5H6\"/><path d=\"M18 9h1.5a2.5 2.5 0 0 0 0-5H18\"/><path d=\"M4 22h16\"/><path d=\"M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22\"/><path d=\"M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22\"/><path d=\"M18 2H6v7a6 6 0 0 0 12 0V2Z\"/>","sword":"<polyline points=\"14.5 17.5 3 6 3 3 6 3 17.5 14.5\"/><line x1=\"13\" x2=\"19\" y1=\"19\" y2=\"13\"/><line x1=\"16\" x2=\"20\" y1=\"16\" y2=\"20\"/><line x1=\"19\" x2=\"21\" y1=\"21\" y2=\"19\"/>","utensils-crossed":"<path d=\"m16 2-2.3 2.3a3 3 0 0 0 0 4.2l1.8 1.8a3 3 0 0 0 4.2 0L22 8\"/><path d=\"M15 15 3.3 3.3a4.2 4.2 0 0 0 0 6l7.3 7.3c.7.7 2 .7 2.8 0L15 15Zm0 0 7 7\"/><path d=\"m2.1 21.8 6.4-6.3\"/><path d=\"m19 5-7 7\"/>","leaf":"<path d=\"M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z\"/><path d=\"M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12\"/>","wine":"<path d=\"M8 22h8\"/><path d=\"M7 10h10\"/><path d=\"M12 15v7\"/><path d=\"M12 15a5 5 0 0 0 5-5c0-2-.5-4-2-8H9c-1.5 4-2 6-2 8a5 5 0 0 0 5 5Z\"/>","briefcase":"<path d=\"M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16\"/><rect width=\"20\" height=\"14\" x=\"2\" y=\"6\" rx=\"2\"/>","award":"<path d=\"m15.477 12.89 1.515 8.526a.5.5 0 0 1-.81.47l-3.58-2.687a1 1 0 0 0-1.197 0l-3.586 2.686a.5.5 0 0 1-.81-.469l1.514-8.526\"/><circle cx=\"12\" cy=\"8\" r=\"6\"/>","line-chart":"<path d=\"M3 3v16a2 2 0 0 0 2 2h16\"/><path d=\"m19 9-5 5-4-4-3 3\"/>","layout-dashboard":"<rect width=\"7\" height=\"9\" x=\"3\" y=\"3\" rx=\"1\"/><rect width=\"7\" height=\"5\" x=\"14\" y=\"3\" rx=\"1\"/><rect width=\"7\" height=\"9\" x=\"14\" y=\"12\" rx=\"1\"/><rect width=\"7\" height=\"5\" x=\"3\" y=\"16\" rx=\"1\"/>","settings":"<path d=\"M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/>","bell":"<path d=\"M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9\"/><path d=\"M10.3 21a1.94 1.94 0 0 0 3.4 0\"/>","trending-up":"<polyline points=\"22 7 13.5 15.5 8.5 10.5 2 17\"/><polyline points=\"16 7 22 7 22 13\"/>","trending-down":"<polyline points=\"22 17 13.5 8.5 8.5 13.5 2 7\"/><polyline points=\"16 17 22 17 22 11\"/>","filter":"<polygon points=\"22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3\"/>","layers":"<path d=\"m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z\"/><path d=\"m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65\"/><path d=\"m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65\"/>","code2":"<path d=\"m18 16 4-4-4-4\"/><path d=\"m6 8-4 4 4 4\"/><path d=\"m14.5 4-5 16\"/>","rocket":"<path d=\"M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z\"/><path d=\"m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z\"/><path d=\"M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0\"/><path d=\"M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5\"/>","cpu":"<rect width=\"16\" height=\"16\" x=\"4\" y=\"4\" rx=\"2\"/><rect width=\"6\" height=\"6\" x=\"9\" y=\"9\" rx=\"1\"/><path d=\"M15 2v2\"/><path d=\"M15 20v2\"/><path d=\"M2 15h2\"/><path d=\"M2 9h2\"/><path d=\"M20 15h2\"/><path d=\"M20 9h2\"/><path d=\"M9 2v2\"/><path d=\"M9 20v2\"/>","battery":"<rect width=\"16\" height=\"10\" x=\"2\" y=\"7\" rx=\"2\" ry=\"2\"/><line x1=\"22\" x2=\"22\" y1=\"11\" y2=\"13\"/>","camera":"<path d=\"M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z\"/><circle cx=\"12\" cy=\"13\" r=\"3\"/>","play":"<polygon points=\"6 3 20 12 6 21 6 3\"/>","instagram":"<rect width=\"20\" height=\"20\" x=\"2\" y=\"2\" rx=\"5\" ry=\"5\"/><path d=\"M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z\"/><line x1=\"17.5\" x2=\"17.51\" y1=\"6.5\" y2=\"6.5\"/>","github":"<path d=\"M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4\"/><path d=\"M9 18c-4.51 2-5-2-7-2\"/>","linkedin":"<path d=\"M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z\"/><rect width=\"4\" height=\"12\" x=\"2\" y=\"9\"/><circle cx=\"4\" cy=\"4\" r=\"2\"/>","twitter":"<path d=\"M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z\"/>","external-link":"<path d=\"M15 3h6v6\"/><path d=\"M10 14 21 3\"/><path d=\"M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6\"/>","quote":"<path d=\"M16 3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2 1 1 0 0 1 1 1v1a2 2 0 0 1-2 2 1 1 0 0 0-1 1v2a1 1 0 0 0 1 1 6 6 0 0 0 6-6V5a2 2 0 0 0-2-2z\"/><path d=\"M5 3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2 1 1 0 0 1 1 1v1a2 2 0 0 1-2 2 1 1 0 0 0-1 1v2a1 1 0 0 0 1 1 6 6 0 0 0 6-6V5a2 2 0 0 0-2-2z\"/>","send":"<path d=\"M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z\"/><path d=\"m21.854 2.147-10.94 10.939\"/>","dollar-sign":"<line x1=\"12\" x2=\"12\" y1=\"2\" y2=\"22\"/><path d=\"M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6\"/>","pie-chart":"<path d=\"M21 12c.552 0 1.005-.449.95-.998a10 10 0 0 0-8.953-8.951c-.55-.055-.998.398-.998.95v8a1 1 0 0 0 1 1z\"/><path d=\"M21.21 15.89A10 10 0 1 1 8 2.83\"/>","activity":"<path d=\"M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2\"/>","package":"<path d=\"M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z\"/><path d=\"M12 22V12\"/><path d=\"m3.3 7 7.703 4.734a2 2 0 0 0 1.994 0L20.7 7\"/><path d=\"m7.5 4.27 9 5.15\"/>","credit-card":"<rect width=\"20\" height=\"14\" x=\"2\" y=\"5\" rx=\"2\"/><line x1=\"2\" x2=\"22\" y1=\"10\" y2=\"10\"/>","gift":"<rect x=\"3\" y=\"8\" width=\"18\" height=\"4\" rx=\"1\"/><path d=\"M12 8v13\"/><path d=\"M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7\"/><path d=\"M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5\"/>","coffee":"<path d=\"M10 2v2\"/><path d=\"M14 2v2\"/><path d=\"M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1\"/><path d=\"M6 2v2\"/>","flame":"<path d=\"M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z\"/>","target":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><circle cx=\"12\" cy=\"12\" r=\"6\"/><circle cx=\"12\" cy=\"12\" r=\"2\"/>","lightbulb":"<path d=\"M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5\"/><path d=\"M9 18h6\"/><path d=\"M10 22h4\"/>","compass":"<path d=\"m16.24 7.76-1.804 5.411a2 2 0 0 1-1.265 1.265L7.76 16.24l1.804-5.411a2 2 0 0 1 1.265-1.265z\"/><circle cx=\"12\" cy=\"12\" r=\"10\"/>","feather":"<path d=\"M12.67 19a2 2 0 0 0 1.416-.588l6.154-6.172a6 6 0 0 0-8.49-8.49L5.586 9.914A2 2 0 0 0 5 11.328V18a1 1 0 0 0 1 1z\"/><path d=\"M16 8 2 22\"/><path d=\"M17.5 15H9\"/>","palette":"<circle cx=\"13.5\" cy=\"6.5\" r=\".5\" fill=\"currentColor\"/><circle cx=\"17.5\" cy=\"10.5\" r=\".5\" fill=\"currentColor\"/><circle cx=\"8.5\" cy=\"7.5\" r=\".5\" fill=\"currentColor\"/><circle cx=\"6.5\" cy=\"12.5\" r=\".5\" fill=\"currentColor\"/><path d=\"M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z\"/>","pen-tool":"<path d=\"M15.707 21.293a1 1 0 0 1-1.414 0l-1.586-1.586a1 1 0 0 1 0-1.414l5.586-5.586a1 1 0 0 1 1.414 0l1.586 1.586a1 1 0 0 1 0 1.414z\"/><path d=\"m18 13-1.375-6.874a1 1 0 0 0-.746-.776L3.235 2.028a1 1 0 0 0-1.207 1.207L5.35 15.879a1 1 0 0 0 .776.746L13 18\"/><path d=\"m2.3 2.3 7.286 7.286\"/><circle cx=\"11\" cy=\"11\" r=\"2\"/>","mic":"<path d=\"M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z\"/><path d=\"M19 10v2a7 7 0 0 1-14 0v-2\"/><line x1=\"12\" x2=\"12\" y1=\"19\" y2=\"22\"/>","headphones":"<path d=\"M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3\"/>","wifi":"<path d=\"M12 20h.01\"/><path d=\"M2 8.82a15 15 0 0 1 20 0\"/><path d=\"M5 12.859a10 10 0 0 1 14 0\"/><path d=\"M8.5 16.429a5 5 0 0 1 7 0\"/>","download":"<path d=\"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4\"/><polyline points=\"7 10 12 15 17 10\"/><line x1=\"12\" x2=\"12\" y1=\"15\" y2=\"3\"/>","eye":"<path d=\"M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/>","chevron-right":"<path d=\"m9 18 6-6-6-6\"/>","chevron-left":"<path d=\"m15 18-6-6 6-6\"/>","home":"<path d=\"M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8\"/><path d=\"M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z\"/>","folder":"<path d=\"M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z\"/>","file-text":"<path d=\"M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z\"/><path d=\"M14 2v4a2 2 0 0 0 2 2h4\"/><path d=\"M10 9H8\"/><path d=\"M16 13H8\"/><path d=\"M16 17H8\"/>","building2":"<path d=\"M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z\"/><path d=\"M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2\"/><path d=\"M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2\"/><path d=\"M10 6h4\"/><path d=\"M10 10h4\"/><path d=\"M10 14h4\"/><path d=\"M10 18h4\"/>","heart-pulse":"<path d=\"M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z\"/><path d=\"M3.22 12H9.5l.5-1 2 4.5 2-7 1.5 3.5h5.27\"/>","scale":"<path d=\"m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z\"/><path d=\"m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z\"/><path d=\"M7 21h10\"/><path d=\"M12 3v18\"/><path d=\"M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2\"/>","hammer":"<path d=\"m15 12-8.373 8.373a1 1 0 1 1-3-3L12 9\"/><path d=\"m18 15 4-4\"/><path d=\"m21.5 11.5-1.914-1.914A2 2 0 0 1 19 8.172V7l-2.26-2.26a6 6 0 0 0-4.202-1.756L9 2.96l.92.82A6.18 6.18 0 0 1 12 8.4V10l2 2h1.172a2 2 0 0 1 1.414.586L18.5 14.5\"/>","car":"<path d=\"M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2\"/><circle cx=\"7\" cy=\"17\" r=\"2\"/><path d=\"M9 17h6\"/><circle cx=\"17\" cy=\"17\" r=\"2\"/>","plane":"<path d=\"M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z\"/>","graduation-cap":"<path d=\"M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z\"/><path d=\"M22 10v6\"/><path d=\"M6 12.5V16a6 3 0 0 0 12 0v-3.5\"/>","music":"<path d=\"M9 18V5l12-2v13\"/><circle cx=\"6\" cy=\"18\" r=\"3\"/><circle cx=\"18\" cy=\"16\" r=\"3\"/>","dumbbell":"<path d=\"M14.4 14.4 9.6 9.6\"/><path d=\"M18.657 21.485a2 2 0 1 1-2.829-2.828l-1.767 1.768a2 2 0 1 1-2.829-2.829l6.364-6.364a2 2 0 1 1 2.829 2.829l-1.768 1.767a2 2 0 1 1 2.828 2.829z\"/><path d=\"m21.5 21.5-1.4-1.4\"/><path d=\"M3.9 3.9 2.5 2.5\"/><path d=\"M6.404 12.768a2 2 0 1 1-2.829-2.829l1.768-1.767a2 2 0 1 1-2.828-2.829l2.828-2.828a2 2 0 1 1 2.829 2.828l1.767-1.768a2 2 0 1 1 2.829 2.829z\"/>","shirt":"<path d=\"M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z\"/>","gem":"<path d=\"M6 3h12l4 6-10 13L2 9Z\"/><path d=\"M11 3 8 9l4 13 4-13-3-6\"/><path d=\"M2 9h20\"/>","moon":"<path d=\"M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z\"/>","sun":"<circle cx=\"12\" cy=\"12\" r=\"4\"/><path d=\"M12 2v2\"/><path d=\"M12 20v2\"/><path d=\"m4.93 4.93 1.41 1.41\"/><path d=\"m17.66 17.66 1.41 1.41\"/><path d=\"M2 12h2\"/><path d=\"M20 12h2\"/><path d=\"m6.34 17.66-1.41 1.41\"/><path d=\"m19.07 4.93-1.41 1.41\"/>","smartphone":"<rect width=\"14\" height=\"20\" x=\"5\" y=\"2\" rx=\"2\" ry=\"2\"/><path d=\"M12 18h.01\"/>","monitor":"<rect width=\"20\" height=\"14\" x=\"2\" y=\"3\" rx=\"2\"/><line x1=\"8\" x2=\"16\" y1=\"21\" y2=\"21\"/><line x1=\"12\" x2=\"12\" y1=\"17\" y2=\"21\"/>","footprints":"<path d=\"M4 16v-2.38C4 11.5 2.97 10.5 3 8c.03-2.72 1.49-6 4.5-6C9.37 2 10 3.8 10 5.5c0 3.11-2 5.66-2 8.68V16a2 2 0 1 1-4 0Z\"/><path d=\"M20 20v-2.38c0-2.12 1.03-3.12 1-5.62-.03-2.72-1.49-6-4.5-6C14.63 6 14 7.8 14 9.5c0 3.11 2 5.66 2 8.68V20a2 2 0 1 0 4 0Z\"/><path d=\"M16 17h4\"/><path d=\"M4 13h4\"/>","droplet":"<path d=\"M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z\"/>"};
export function icon(name, size) {
  const body = ICONS[name] || ICONS['sparkles'];
  const s = size || 20;
  return '<svg class="ic" xmlns="http://www.w3.org/2000/svg" width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + body + '</svg>';
}
export const ICON_NAMES = Object.keys(ICONS);

/* ---------- planning + content ---------- */
const BRANDS = {
  ecommerce: ['Northwell', 'Atelier Rune', 'Hollis & Grey', 'Marlow Supply', 'Fennwick', 'Odd Harbor'],
  saas: ['Lumen', 'Cadence', 'Relay', 'Fathom', 'Quarry', 'Tidewise'],
  business: ['Brightline Partners', 'Ashford & Cole', 'Keystone Advisory', 'Meridian Works', 'Halden Group'],
  portfolio: ['Mara Ellison', 'Jonah Reyes', 'Iris Okafor', 'Theo Lindqvist'],
  dashboard: ['Pulse', 'Ledgerline', 'Northstar Ops', 'Beacon'],
  gaming: ['Ironveil', 'Nightforge', 'Riftborne', 'Emberfall'],
  restaurant: ['Osteria Lume', 'Salt & Ember', 'The Copper Pot', 'Maison Verre', 'Little Harbor'],
  launch: ['Arc One', 'Halo Buds', 'Stride X', 'Nova Pad'],
  news: ['The Ledger', 'Northern Dispatch', 'Signal Weekly']
};
function brandFrom(prompt, category, r) {
  const m = String(prompt).match(/\b(?:called|named|brand(?:ed)? as|for)\s+["“']?([A-Z][\w&'.-]*(?:\s+[A-Z&][\w&'.-]*){0,3})["”']?/);
  if (m && !/^(A|An|The|My|Our|Me|Modern|Premium|Small|Local)$/i.test(m[1].split(' ')[0])) return m[1].trim();
  return pick(r, BRANDS[category] || BRANDS.business);
}
const PRODUCT_KINDS = [
  ['clothing', /\b(cloth|apparel|fashion|wear|shirt|jacket|denim|knit|garment|outfit)\w*/],
  ['shoes', /\b(shoe|sneaker|boot|footwear)\w*/],
  ['jewelry', /\b(jewel|ring|necklace|earring|bracelet)\w*/],
  ['skincare', /\b(skin ?care|cosmetic|beauty|serum|makeup)\w*/],
  ['coffee', /\b(coffee|tea|roast)\w*/],
  ['home', /\b(home|furniture|decor|candle|ceramic|kitchen|general retail|general store)\w*/]
];
const CATALOG = {
  clothing: [['Linen overshirt', 'Tops', 128, 'linen shirt fashion'], ['Merino crew knit', 'Knitwear', 145, 'merino sweater fashion'], ['Relaxed wool trouser', 'Bottoms', 165, 'wool trousers fashion'], ['Waxed field jacket', 'Outerwear', 289, 'field jacket fashion'], ['Organic cotton tee', 'Tops', 48, 'cotton t-shirt fashion'], ['Selvedge straight denim', 'Bottoms', 178, 'selvedge denim jeans'], ['Brushed flannel shirt', 'Tops', 112, 'flannel shirt'], ['Quilted liner vest', 'Outerwear', 154, 'quilted vest fashion']],
  shoes: [['Court leather sneaker', 'Sneakers', 160, 'white leather sneakers'], ['Suede chukka', 'Boots', 210, 'suede chukka boots'], ['Trail runner', 'Running', 145, 'trail running shoes'], ['Derby shoe', 'Formal', 235, 'leather derby shoes'], ['Canvas low', 'Sneakers', 85, 'canvas sneakers'], ['Chelsea boot', 'Boots', 260, 'chelsea boots']],
  jewelry: [['Signet ring', 'Rings', 220, 'gold signet ring'], ['Fine chain necklace', 'Necklaces', 180, 'gold chain necklace'], ['Pearl drop earrings', 'Earrings', 140, 'pearl earrings'], ['Cuff bracelet', 'Bracelets', 260, 'silver cuff bracelet'], ['Stacking band', 'Rings', 95, 'thin gold ring'], ['Hoop earrings', 'Earrings', 120, 'gold hoop earrings']],
  skincare: [['Daily gel cleanser', 'Cleanse', 28, 'facial cleanser bottle'], ['Niacinamide serum', 'Treat', 42, 'serum dropper bottle'], ['Barrier cream', 'Moisturize', 46, 'face cream jar'], ['Mineral SPF 40', 'Protect', 34, 'sunscreen bottle'], ['Overnight mask', 'Treat', 52, 'skincare jar'], ['Lip balm trio', 'Care', 18, 'lip balm']],
  coffee: [['Ethiopia Guji', 'Single origin', 22, 'coffee beans bag'], ['House espresso', 'Blends', 19, 'espresso coffee'], ['Colombia Huila', 'Single origin', 21, 'coffee beans'], ['Decaf Sierra', 'Decaf', 20, 'coffee bag'], ['Pour-over kit', 'Gear', 64, 'pour over coffee'], ['Ceramic mug', 'Gear', 26, 'ceramic coffee mug']],
  home: [['Stoneware table set', 'Kitchen', 96, 'stoneware plates'], ['Linen throw', 'Living', 120, 'linen throw blanket'], ['Soy candle', 'Living', 34, 'candle'], ['Oak serving board', 'Kitchen', 58, 'wooden cutting board'], ['Wool cushion', 'Living', 72, 'wool cushion'], ['Glass carafe', 'Kitchen', 40, 'glass carafe'], ['Woven basket', 'Storage', 64, 'woven basket'], ['Desk lamp', 'Lighting', 140, 'desk lamp']]
};
function productKind(prompt) { const t = String(prompt).toLowerCase(); for (const [k, re] of PRODUCT_KINDS) if (re.test(t)) return k; return 'home'; }

export function planSite(prompt, opts) {
  const o = opts || {};
  const category = o.category || classifySite(prompt);
  const r = rng(hash(prompt));
  const brand = o.brand || brandFrom(prompt, category, r);
  const design = designSystem(category, prompt + (o.variant || ''), o.design || {});
  return { prompt: String(prompt || ''), category, brand, design, kind: category === 'ecommerce' ? productKind(prompt) : '', skills: (SITE_SKILLS[category] || SITE_SKILLS.business).slice(), seed: hash(prompt) };
}

/** Built-in copy for each site type: specific, plain, no filler words. */
export function defaultContent(plan) {
  const b = plan.brand;
  const c = plan.category;
  const r = rng(plan.seed + 7);
  if (c === 'ecommerce') {
    const items = CATALOG[plan.kind] || CATALOG.home;
    const label = { clothing: 'clothing', shoes: 'footwear', jewelry: 'jewelry', skincare: 'skincare', coffee: 'coffee', home: 'goods for the home' }[plan.kind] || 'goods';
    return {
      tagline: plan.kind === 'clothing' ? 'Clothes made to be worn for years' : 'Well-made ' + label + ', chosen with care',
      intro: 'Small runs, honest materials, and fits that hold their shape. Free returns within 30 days.',
      cta: 'Shop the collection',
      categories: [...new Set(items.map((i) => i[1]))],
      products: items.map(([name, cat, price, query], i) => ({ id: slug(name), name, category: cat, price, note: pick(r, ['New', 'Restocked', '', '', 'Limited']), query, rating: (4.4 + r() * 0.5).toFixed(1) })),
      story: { title: 'Made slowly, on purpose', text: b + ' works with a handful of family-run mills and workshops. Every piece is sampled, worn, and washed before it reaches the shop.' },
      perks: [['truck', 'Free shipping over $150'], ['rotate-ccw', '30-day returns'], ['shield-check', 'Two-year repair promise']],
      reviews: [['Ana P.', 'The overshirt has softened beautifully after a dozen washes.'], ['Marcus T.', 'Sizing guide was spot on and delivery took two days.'], ['Leah W.', 'Customer service sorted an exchange in one email.']]
    };
  }
  if (c === 'saas') return {
    tagline: 'Plan, ship, and report on work in one place', intro: b + ' gives product teams one shared view of priorities, progress, and blockers, so status meetings get shorter.',
    cta: 'Start free trial', cta2: 'Book a demo',
    features: [['layers', 'Shared roadmap', 'Every project, milestone, and dependency on one timeline that updates itself.'], ['zap', 'Automations', 'Route requests, assign owners, and nudge reviewers without writing scripts.'], ['bar-chart3', 'Live reporting', 'Cycle time, throughput, and scope change, ready for Monday review.'], ['lock', 'Admin controls', 'SSO, audit logs, and role-based access for growing teams.']],
    steps: [['Connect your tools', 'Import from GitHub, Jira, or a CSV in a few minutes.'], ['Set your rhythm', 'Pick sprint length, review days, and who gets notified.'], ['See the whole picture', 'Dashboards fill in as work moves.']],
    plans: [['Starter', 0, 0, ['Up to 5 people', 'Unlimited projects', 'Basic reports']], ['Team', 12, 10, ['Everything in Starter', 'Automations', 'Timeline view', 'Priority support']], ['Business', 24, 20, ['Everything in Team', 'SSO and audit logs', 'Custom fields', 'Dedicated success manager']]],
    quote: ['Our weekly status call went from an hour to fifteen minutes.', 'Priya Natarajan', 'Head of Product, sample customer'],
    faqs: [['Is there a free plan?', 'Yes. Starter is free for up to five people with no time limit.'], ['Can we import existing work?', 'Projects and issues import from GitHub, Jira, Linear, and CSV.'], ['Where is data stored?', 'In encrypted databases in the region you choose at sign-up.'], ['Can we cancel anytime?', 'Yes. Plans are month to month unless you choose yearly billing.']]
  };
  if (c === 'business') return {
    tagline: 'Practical advice for growing companies', intro: b + ' helps owner-led businesses plan finances, hire well, and open new markets with a team that has run companies before.',
    cta: 'Book a consultation',
    services: [['line-chart', 'Financial planning', 'Budgets, forecasts, and funding plans built around your numbers.'], ['users', 'Hiring and teams', 'Org design, role scorecards, and interview processes that work.'], ['globe', 'Market expansion', 'Research, pricing, and launch plans for new regions.'], ['scale', 'Operations', 'Clear processes, sensible tools, and fewer bottlenecks.']],
    process: [['Discovery call', 'A free 30-minute conversation about where you are and where you want to be.'], ['Plan', 'A written plan with priorities, owners, and a realistic timeline.'], ['Work together', 'Monthly sessions and hands-on help until the plan is running.']],
    stats: [['15', 'years advising founders'], ['240+', 'client engagements'], ['9', 'industries served']],
    quotes: [['They turned a messy spreadsheet into a plan our whole team understands.', 'Dana K., founder (sample)'], ['Clear advice, no jargon, and they stuck around for the hard part.', 'Owen M., CEO (sample)']],
    contact: { email: 'hello@' + slug(b).replace(/-/g, '') + '.com', phone: '(555) 014-2290', city: 'Portland, OR' }
  };
  if (c === 'portfolio') return {
    tagline: 'Brand and product designer', intro: b + ' designs identities and digital products for small companies with big ideas. Currently booking for spring.',
    cta: 'Start a project',
    projects: [['Harbor Coffee', 'Identity', 'A warm, typographic identity for a neighborhood roaster.', 'coffee shop branding'], ['Fieldnote', 'Product', 'A calm note-taking app for researchers in the field.', 'notebook app design'], ['Kiln Studio', 'Identity', 'Packaging and signage for a ceramics studio.', 'ceramics studio'], ['Transit Map', 'Editorial', 'A redesigned regional transit map and wayfinding system.', 'city map design'], ['Grove', 'Product', 'Onboarding and checkout for a plant subscription service.', 'plants shop'], ['Atlas Annual', 'Editorial', 'Layout and art direction for a 200-page annual report.', 'magazine layout']],
    about: 'Ten years across agencies and in-house teams. I care about type, clear structure, and work that holds up in daily use.',
    clients: ['Harbor Coffee', 'Fieldnote', 'Kiln Studio', 'Grove', 'Atlas'],
    email: 'hello@' + slug(b).replace(/-/g, '') + '.design'
  };
  if (c === 'dashboard') return {
    tagline: 'Revenue overview', intro: 'Track revenue, active customers, and churn across plans.',
    kpis: [['Revenue', 128450, 'currency', 8.2], ['Active customers', 3412, 'number', 3.1], ['Churn rate', 2.4, 'percent', -0.6], ['Avg. order value', 86.4, 'currency', 1.9]],
    series: { '7d': [18, 22, 19, 25, 27, 24, 31], '30d': Array.from({ length: 30 }, (_, i) => Math.round(60 + 25 * Math.sin(i / 4) + i * 1.6 + r() * 10)), '90d': Array.from({ length: 12 }, (_, i) => Math.round(180 + i * 14 + r() * 30)) },
    channels: [['Direct', 38], ['Search', 27], ['Referral', 18], ['Social', 11], ['Email', 6]],
    rows: [['INV-2041', 'Acme Co', 'Team', 1240, 'Paid'], ['INV-2040', 'Brightside', 'Business', 3820, 'Paid'], ['INV-2039', 'Northfield', 'Starter', 0, 'Trial'], ['INV-2038', 'Lumen Labs', 'Team', 1180, 'Overdue'], ['INV-2037', 'Quarry', 'Business', 4100, 'Paid'], ['INV-2036', 'Harbor', 'Team', 960, 'Paid'], ['INV-2035', 'Kestrel', 'Starter', 0, 'Trial'], ['INV-2034', 'Pinewood', 'Business', 2875, 'Overdue']],
    nav: [['layout-dashboard', 'Overview'], ['line-chart', 'Revenue'], ['users', 'Customers'], ['package', 'Products'], ['file-text', 'Invoices'], ['settings', 'Settings']]
  };
  if (c === 'gaming') return {
    tagline: 'A community for players who show up every night', intro: b + ' runs weekly tournaments, ranked ladders, and a friendly Discord for competitive and casual players.',
    cta: 'Join the community',
    modes: [['Ranked ladder', 'Climb a season-long ladder with fair matchmaking and weekly resets.', 'trophy', [['Format', '5v5, best of 3'], ['Schedule', 'Every night, 6 PM to 1 AM'], ['Rewards', 'Season badges and finals seeding']]], ['Weekend cups', 'Bracket tournaments every Saturday with prizes for the top four.', 'sword', [['Format', 'Single elimination, 64 teams'], ['Schedule', 'Saturdays at 8 PM'], ['Rewards', 'Prize pool for the top four']]], ['Casual nights', 'Open lobbies, new-player coaching, and no-pressure scrims.', 'gamepad2', [['Format', 'Mixed lobbies'], ['Schedule', 'Wednesdays and Sundays'], ['Rewards', 'Coaching from ranked players']]]],
    leaderboard: [['Vexa', 2841, 62], ['Kiro', 2790, 58], ['Moth', 2712, 55], ['Arden', 2680, 51], ['Juno', 2654, 49]],
    events: [['Winter Cup qualifier', 'Sat 8:00 PM', '64 teams'], ['Coaching night', 'Wed 7:00 PM', 'All ranks'], ['Season 4 finals', 'Jan 18', 'Top 8']],
    stats: [['12k', 'members'], ['48', 'events per season'], ['24/7', 'open lobbies']]
  };
  if (c === 'restaurant') return {
    tagline: 'Seasonal cooking, wood fire, and a long table', intro: b + ' cooks with what nearby farms bring in each week. Walk-ins welcome at the bar; book ahead for dinner.',
    cta: 'Reserve a table',
    menu: { Starters: [['Charred leeks', 'hazelnut, brown butter', 14], ['Burrata', 'blood orange, basil oil', 17], ['Fire-roasted squid', 'chili, lemon, parsley', 16]], Mains: [['Wood-fired chicken', 'salsa verde, crispy potatoes', 29], ['Hand-cut tagliatelle', 'mushrooms, parmesan', 26], ['Market fish', 'fennel, white beans, aioli', 34]], Desserts: [['Olive oil cake', 'whipped crème fraîche', 11], ['Dark chocolate tart', 'sea salt, cream', 12]], Drinks: [['House spritz', 'aperitivo, prosecco, orange', 13], ['Natural wine by the glass', 'ask about tonight', 12]] },
    hours: [['Tue – Thu', '5:00 – 10:00 PM'], ['Fri – Sat', '5:00 – 11:00 PM'], ['Sunday', '4:00 – 9:00 PM'], ['Monday', 'Closed']],
    address: '418 Alder Street, Portland, OR', phone: '(555) 013-7781',
    story: 'Our kitchen is built around a wood-fired hearth. The menu changes with the seasons, and so does the wine list.'
  };
  if (c === 'launch') return {
    tagline: 'Sound that stays out of your way', intro: b + ' are wireless earbuds with adaptive noise control, 32 hours of battery, and a case smaller than a matchbox.',
    cta: 'Pre-order now', price: 179, ship: '2027-03-01T00:00:00Z',
    highlights: [['headphones', 'Adaptive quiet', 'Noise control that adjusts to the room every few milliseconds.'], ['battery', '32 hours', '8 hours per charge plus three refills from the case.'], ['wifi', 'Instant pairing', 'Switch between phone and laptop without menus.']],
    specs: [['Drivers', '11 mm dynamic'], ['Battery', '8 h + 24 h case'], ['Charging', 'USB-C, wireless'], ['Water resistance', 'IPX5'], ['Weight', '4.6 g per earbud'], ['Colors', 'Graphite, Fog, Moss']],
    colors: [['Graphite', '#2b2d31'], ['Fog', '#c9ccd1'], ['Moss', '#55624a']],
    faqs: [['When will it ship?', 'Pre-orders ship in March 2027.'], ['Can I cancel?', 'Yes, any time before it ships, with a full refund.']]
  };
  return {
    tagline: 'Reporting that respects your time', intro: 'Independent reporting on cities, climate, and technology.',
    stories: [['City council approves new transit corridor', 'Cities', 'The plan adds 14 bus-priority miles and a downtown loop by 2028.'], ['How heat pumps are changing winter bills', 'Climate', 'Three households compare costs after one full season.'], ['The quiet rise of repair cafés', 'Culture', 'Volunteers fix toasters and bikes, and keep tons out of landfills.'], ['What the new privacy law means for apps', 'Technology', 'A plain-language guide to the rules that start in March.'], ['Inside the region’s busiest food bank', 'Cities', 'Demand is up 30 percent. Here is how they keep up.'], ['A field guide to urban birds', 'Culture', 'Six species to spot on your morning walk.']]
  };
}

/** Short JSON prompt so a small model can write the copy for a planned site. */
export function contentPrompt(plan) {
  const shape = {
    ecommerce: '{"brand":"","tagline":"max 8 words","intro":"max 25 words","story":{"title":"","text":"max 40 words"},"products":[{"name":"","category":"","price":0}]}',
    saas: '{"brand":"","tagline":"max 10 words","intro":"max 30 words","features":[{"title":"","text":"max 18 words"}],"faqs":[{"q":"","a":""}]}',
    business: '{"brand":"","tagline":"max 8 words","intro":"max 30 words","services":[{"title":"","text":"max 16 words"}]}',
    portfolio: '{"brand":"person name","tagline":"role, max 6 words","intro":"max 30 words","projects":[{"title":"","type":"","text":"max 14 words"}]}',
    dashboard: '{"brand":"","tagline":"page title"}',
    gaming: '{"brand":"","tagline":"max 10 words","intro":"max 30 words","modes":[{"title":"","text":"max 16 words"}]}',
    restaurant: '{"brand":"","tagline":"max 10 words","intro":"max 30 words","story":"max 35 words"}',
    launch: '{"brand":"product name","tagline":"max 8 words","intro":"max 30 words","highlights":[{"title":"","text":"max 14 words"}]}',
    news: '{"brand":"","tagline":"max 8 words"}'
  }[plan.category] || '{"brand":"","tagline":"","intro":""}';
  return [
    { role: 'system', content: 'You write website copy. Reply with ONLY valid JSON matching the shape given. Plain, specific language a customer would use. No filler words (seamless, elevate, unlock, revolutionize, cutting-edge), no em dashes, no emojis, no made-up statistics. Keep lists to 3-6 items.' },
    { role: 'user', content: 'Website request: "' + String(plan.prompt).slice(0, 400) + '"\nSite type: ' + plan.category + '. Suggested brand name: ' + plan.brand + ' (keep it unless the request names one).\nJSON shape: ' + shape }
  ];
}

const FILLER = /\b(seamless(?:ly)?|elevate[sd]?|unlock|revolutioni[sz]e|cutting[- ]edge|game[- ]chang\w*|synerg\w*|next[- ]level|world[- ]class|leverage)\b/gi;
const cleanCopy = (s, max) => String(s || '').replace(/[—–]/g, ', ').replace(FILLER, '').replace(/\s{2,}/g, ' ').replace(/\s+([,.])/g, '$1').trim().slice(0, max || 400);
/** Merge model JSON into built-in content. Bad or missing fields keep the built-in copy. */
export function mergeContent(plan, base, raw) {
  let j = null;
  if (raw && typeof raw === 'object') j = raw;
  else { try { const s = String(raw || ''); const a = s.indexOf('{'), b = s.lastIndexOf('}'); if (a >= 0 && b > a) j = JSON.parse(s.slice(a, b + 1)); } catch (e) { j = null; } }
  const out = JSON.parse(JSON.stringify(base));
  const used = [];
  if (!j || typeof j !== 'object') return { content: out, brand: plan.brand, used };
  const txt = (v, max) => (typeof v === 'string' && v.trim().length > 1 ? cleanCopy(v, max) : '');
  let brand = plan.brand;
  if (txt(j.brand, 40) && /^[\w&'. -]{2,40}$/.test(j.brand.trim())) { brand = j.brand.trim(); used.push('brand'); }
  ['tagline', 'intro'].forEach((k) => { const v = txt(j[k], k === 'tagline' ? 90 : 260); if (v) { out[k] = v; used.push(k); } });
  if (plan.category === 'ecommerce') {
    if (j.story && txt(j.story.title, 60) && txt(j.story.text, 300)) { out.story = { title: txt(j.story.title, 60), text: txt(j.story.text, 300) }; used.push('story'); }
    if (Array.isArray(j.products)) {
      j.products.slice(0, out.products.length).forEach((p, i) => {
        if (!p || !txt(p.name, 40)) return;
        const price = Number(p.price);
        out.products[i] = { ...out.products[i], name: txt(p.name, 40), id: slug(p.name) + '-' + i, category: txt(p.category, 24) || out.products[i].category, price: price > 0 && price < 100000 ? Math.round(price) : out.products[i].price, query: txt(p.name, 40) + ' ' + (plan.kind || '') };
      });
      out.categories = [...new Set(out.products.map((p) => p.category))];
      used.push('products');
    }
  }
  const lists = { saas: ['features', 'title', 'text'], business: ['services', 'title', 'text'], gaming: ['modes', 'title', 'text'], launch: ['highlights', 'title', 'text'] }[plan.category];
  if (lists && Array.isArray(j[lists[0]])) {
    const key = lists[0];
    j[key].slice(0, out[key].length).forEach((f, i) => {
      if (!f || !txt(f.title, 40) || !txt(f.text, 160)) return;
      const cur = out[key][i];
      if (key === 'modes') out[key][i] = [txt(f.title, 40), txt(f.text, 160), cur[2], cur[3]];
      else out[key][i] = [cur[0], txt(f.title, 40), txt(f.text, 160)];
    });
    used.push(key);
  }
  if (plan.category === 'saas' && Array.isArray(j.faqs)) { const f = j.faqs.filter((x) => x && txt(x.q, 90) && txt(x.a, 240)).slice(0, 5).map((x) => [txt(x.q, 90), txt(x.a, 240)]); if (f.length >= 2) { out.faqs = f; used.push('faqs'); } }
  if (plan.category === 'portfolio' && Array.isArray(j.projects)) {
    j.projects.slice(0, out.projects.length).forEach((p, i) => { if (p && txt(p.title, 40)) out.projects[i] = [txt(p.title, 40), txt(p.type, 20) || out.projects[i][1], txt(p.text, 140) || out.projects[i][2], txt(p.title, 40)]; });
    used.push('projects');
  }
  if (plan.category === 'restaurant' && txt(j.story, 300)) { out.story = txt(j.story, 300); used.push('story'); }
  return { content: out, brand, used };
}

/** Image slots each site wants, with search queries. Never URLs: those come from a real search. */
export function imageSlots(plan, content) {
  const c = plan.category;
  const slots = [];
  const add = (id, query, aspect, role) => slots.push({ id, query, aspect, role });
  if (c === 'ecommerce') {
    add('hero', { clothing: 'fashion model editorial', shoes: 'sneakers lifestyle', jewelry: 'jewelry closeup', skincare: 'skincare products flatlay', coffee: 'coffee roastery', home: 'interior living room' }[plan.kind] || 'store interior', '16/9', 'hero');
    content.products.forEach((p) => add('p-' + p.id, p.query, '4/5', 'product'));
    add('story', { clothing: 'textile mill fabric', shoes: 'shoemaker workshop', jewelry: 'jeweler workshop', skincare: 'botanical ingredients', coffee: 'coffee farm', home: 'ceramics workshop' }[plan.kind] || 'workshop', '4/3', 'story');
  } else if (c === 'restaurant') {
    add('hero', 'restaurant dinner table food', '16/9', 'hero');
    add('story', 'chef cooking wood fire', '4/3', 'story');
    ['pasta dish', 'roasted vegetables plate', 'wine glasses restaurant'].forEach((q, i) => add('g' + i, q, '1/1', 'gallery'));
  } else if (c === 'business') {
    add('hero', 'office team meeting', '16/9', 'hero');
    add('about', 'consultant working laptop', '4/3', 'story');
  } else if (c === 'portfolio') {
    content.projects.forEach((p, i) => add('proj' + i, p[3] || p[0], '4/3', 'project'));
  } else if (c === 'gaming') {
    add('hero', 'esports gaming setup neon', '16/9', 'hero');
  } else if (c === 'saas') {
    add('team', 'team working office', '4/3', 'story');
  }
  return slots;
}

/* ---------- generated artwork (used when no real photo is available) ---------- */
/**
 * Designed stand-in artwork for when no real photo is available.
 * Crisp and intentional (covers, patterns, product stills), never a blurred
 * placeholder or a broken image. Deterministic per seed.
 */
export function artSvg(seedText, design, aspect, label, style, glyph) {
  const [aw, ah] = String(aspect || '4/3').split('/').map(Number);
  const W = 1200, H = Math.round(1200 * (ah || 3) / (aw || 4));
  const r = rng(hash(seedText));
  const p = design.palette;
  const dark = p.mode === 'dark';
  const base = dark ? mix(p.surface, p.accent, 0.12 + r() * 0.1) : mix(p.surface, p.accent, 0.06 + r() * 0.12);
  const ink = mix(base, p.accent, 0.55);
  const soft = mix(base, p.accent, 0.22);
  const line = mix(base, p.text, 0.18);
  const kind = style || ['cover', 'pattern'][Math.floor(r() * 2)];
  let body = '';
  if (kind === 'product') {
    // studio still: floor shadow + product glyph
    const s = Math.min(W, H) * 0.42;
    body = `<ellipse cx="${W / 2}" cy="${H * 0.8}" rx="${s * 0.75}" ry="${s * 0.09}" fill="${mix(base, p.text, 0.12)}"/>` +
      `<g transform="translate(${W / 2 - s / 2} ${H * 0.44 - s / 2}) scale(${s / 24})" fill="none" stroke="${ink}" stroke-width="${1.4}" stroke-linecap="round" stroke-linejoin="round">${glyph || ''}</g>`;
  } else if (kind === 'pattern') {
    const step = 40 + Math.floor(r() * 40);
    const mode = Math.floor(r() * 3);
    for (let y = -step; y < H + step; y += step) for (let x = -step; x < W + step; x += step) {
      if (mode === 0) body += `<rect x="${x}" y="${y}" width="${step / 2}" height="${step / 2}" fill="${(x / step + y / step) % 2 ? soft : 'none'}"/>`;
      else if (mode === 1) body += `<circle cx="${x}" cy="${y}" r="${step / 7}" fill="${soft}"/>`;
      else body += `<path d="M${x} ${y + step / 2} q ${step / 4} ${-step / 3} ${step / 2} 0 t ${step / 2} 0" stroke="${soft}" stroke-width="3" fill="none"/>`;
    }
    const cx = W * (0.3 + r() * 0.4), cy = H * (0.35 + r() * 0.3), R = Math.min(W, H) * (0.22 + r() * 0.12);
    body += `<circle cx="${cx}" cy="${cy}" r="${R}" fill="${ink}"/><circle cx="${cx + R * 0.9}" cy="${cy + R * 0.5}" r="${R * 0.55}" fill="none" stroke="${line}" stroke-width="4"/>`;
  } else {
    // cover: bold geometric composition with a title, like a case-study cover
    const cols = 6, gw = W / cols;
    for (let i = 0; i <= cols; i++) body += `<line x1="${i * gw}" y1="0" x2="${i * gw}" y2="${H}" stroke="${line}" stroke-width="1" opacity=".5"/>`;
    const blocks = 2 + Math.floor(r() * 3);
    for (let i = 0; i < blocks; i++) {
      const c = Math.floor(r() * cols), span = 1 + Math.floor(r() * 3);
      const y = H * (0.1 + r() * 0.5), h = H * (0.2 + r() * 0.35);
      body += i % 2 ? `<circle cx="${(c + span / 2) * gw}" cy="${y + h / 2}" r="${Math.min(span * gw, h) / 2}" fill="${i === 1 ? ink : soft}"/>` : `<rect x="${c * gw}" y="${y}" width="${span * gw}" height="${h}" fill="${i ? soft : ink}"/>`;
    }
    if (label) body += `<text x="${W * 0.06}" y="${H * 0.9}" font-family="Georgia, 'Times New Roman', serif" font-size="${Math.round(H * 0.09)}" fill="${dark ? '#ffffff' : p.text}" opacity=".88">${esc(String(label).slice(0, 28))}</text>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(label || 'Illustration')}"><rect width="${W}" height="${H}" fill="${base}"/>${body}</svg>`;
}
const PRODUCT_GLYPH = { clothing: 'shirt', shoes: 'footprints', jewelry: 'gem', skincare: 'droplet', coffee: 'coffee', home: 'package' };

/* ---------- html helpers ---------- */
function money(n) { return '$' + Number(n).toLocaleString('en-US', { minimumFractionDigits: Number(n) % 1 ? 2 : 0, maximumFractionDigits: 2 }); }
function imgTag(ctx, id, alt, cls, opts) {
  const o = opts || {};
  const real = ctx.images[id];
  const fallback = 'assets/' + id + '.svg';
  const style = o.style || (id.startsWith('p-') ? 'product' : id.startsWith('proj') ? 'cover' : 'pattern');
  const glyphName = o.glyph || PRODUCT_GLYPH[ctx.plan.kind] || 'package';
  ctx.assets[fallback] = artSvg(ctx.plan.brand + id, ctx.plan.design, o.aspect || '4/3', o.coverTitle || alt, style, ICONS[glyphName] || ICONS['package']);
  const [w, h] = String(o.aspect || '4/3').split('/').map((n) => Number(n) * 300);
  const src = real && real.url ? real.url : fallback;
  if (real && real.url) ctx.credits.push(real);
  return `<img class="${cls || ''}" src="${esc(src)}" data-fallback="${fallback}" alt="${esc(alt)}" width="${w}" height="${h}"${o.eager ? ' fetchpriority="high"' : ' loading="lazy"'} decoding="async"${real && real.url ? ' referrerpolicy="no-referrer"' : ''}>`;
}
function navLinks(ctx, links) { return links.map(([href, label]) => `<li><a href="${href}">${esc(label)}</a></li>`).join(''); }
function header(ctx, links, extra) {
  return `<header class="site-header" data-header>
  <div class="container header-row">
    ${wordmark(ctx)}
    <nav class="primary-nav" aria-label="Main">
      <ul data-nav id="site-nav">${navLinks(ctx, links)}</ul>
    </nav>
    <div class="header-actions">${extra || ''}
      <button class="icon-btn nav-toggle" type="button" data-nav-toggle aria-expanded="false" aria-controls="site-nav" aria-label="Open menu">${icon('menu')}</button>
    </div>
  </div>
</header>`;
}
function footer(ctx, links) {
  const credits = ctx.credits.length
    ? '<p class="credits">Photos: ' + ctx.credits.map((c) => `<a href="${esc(c.landing || c.url)}" rel="noopener" target="_blank">${esc(c.title || 'photo')}</a>${c.creator ? ' by ' + esc(c.creator) : ''}${c.license ? ' (' + esc(c.license) + ')' : ''}`).join(', ') + '.</p>'
    : '';
  return `<footer class="site-footer">
  <div class="container footer-grid">
    <div>${wordmark(ctx)}<p class="muted">${esc(ctx.content.tagline)}</p></div>
    <nav aria-label="Footer"><ul class="footer-links">${navLinks(ctx, links)}</ul></nav>
  </div>${brandRows(ctx)}
  <div class="container footer-meta"><p>© ${new Date().getFullYear()} ${esc(ctx.brand)}. Sample content generated by Omni; replace it before publishing.</p>${credits}</div>
</footer>`;
}
function newsletter(ctx, title, text) {
  return `<form class="inline-form" data-validate novalidate>
  <h3>${esc(title)}</h3><p class="muted">${esc(text)}</p>
  <div class="field-row"><label class="sr-only" for="nl-email">Email address</label>
  <input id="nl-email" name="email" type="email" autocomplete="email" spellcheck="false" placeholder="you@example.com" required>
  <button class="btn btn-primary" type="submit">Subscribe</button></div>
  <p class="form-error" data-error aria-live="polite"></p><p class="form-success" data-success aria-live="polite" hidden>Thanks. You’re on the list.</p>
</form>`;
}

/* ---------- section builders by site type ---------- */
const BUILDERS = {};

const hasPhoto = (ctx, id) => !!(ctx.images[id] && ctx.images[id].url);
BUILDERS.ecommerce = (ctx) => {
  const c = ctx.content, d = { ...ctx.plan.design };
  if (d.hero === 'full-image' && !hasPhoto(ctx, 'hero')) d.hero = 'editorial';
  const links = [['#shop', 'Shop'], ['#story', 'Our story'], ['#reviews', 'Reviews'], ['#newsletter', 'Newsletter']];
  const cart = `<button class="icon-btn cart-btn" type="button" data-cart-open aria-label="Open bag">${icon('shopping-bag')}<span class="badge" data-cart-count aria-live="polite">0</span></button>`;
  const heroImg = imgTag(ctx, 'hero', c.tagline, 'hero-media', { aspect: '16/9', eager: true });
  const hero = d.hero === 'editorial'
    ? `<section class="hero hero-editorial" id="top"><div class="container hero-grid"><div class="hero-copy"><h1>${esc(c.tagline)}</h1><p class="lede">${esc(c.intro)}</p><a class="btn btn-primary" href="#shop">${esc(c.cta)}</a></div><figure class="hero-figure">${heroImg}</figure></div></section>`
    : `<section class="hero hero-image" id="top">${heroImg}<div class="hero-shade"></div><div class="container hero-copy"><h1>${esc(c.tagline)}</h1><p class="lede">${esc(c.intro)}</p><a class="btn btn-primary" href="#shop">${esc(c.cta)}</a></div></section>`;
  const chips = ['All', ...c.categories].map((cat, i) => `<button type="button" class="chip" data-filter="${i ? esc(cat) : '*'}" aria-pressed="${i ? 'false' : 'true'}">${esc(cat)}</button>`).join('');
  const cards = c.products.map((p, i) => `<article class="product" data-item data-category="${esc(p.category)}" data-price="${p.price}" data-order="${i}">
      <figure class="product-media">${imgTag(ctx, 'p-' + p.id, p.name, '', { aspect: '4/5' })}${p.note ? `<span class="tag">${esc(p.note)}</span>` : ''}</figure>
      <div class="product-info"><h3>${esc(p.name)}</h3><p class="muted">${esc(p.category)} · ${icon('star', 14)} ${esc(p.rating)}</p></div>
      <div class="product-buy"><span class="price">${money(p.price)}</span><button class="btn btn-small" type="button" data-add-to-cart data-id="${esc(p.id)}" data-name="${esc(p.name)}" data-price="${p.price}">Add to bag</button></div>
    </article>`).join('');
  return header(ctx, links, cart) + `<main id="main">${hero}
<section class="perks"><div class="container perk-row">${c.perks.map(([ic, t]) => `<p>${icon(ic)}<span>${esc(t)}</span></p>`).join('')}</div></section>
<section class="section" id="shop" aria-labelledby="shop-title"><div class="container">
  <div class="section-head"><h2 id="shop-title">The collection</h2>
  <div class="toolbar"><div class="chips" role="group" aria-label="Filter by category">${chips}</div>
  <label class="select"><span class="sr-only">Sort products</span><select data-sort><option value="featured">Featured</option><option value="price-asc">Price: low to high</option><option value="price-desc">Price: high to low</option></select></label></div></div>
  <p class="muted result-count" data-result-count aria-live="polite">${c.products.length} items</p>
  <div class="product-grid" data-list>${cards}</div>
</div></section>
<section class="section story" id="story"><div class="container story-grid"><figure>${imgTag(ctx, 'story', c.story.title, '', { aspect: '4/3' })}</figure><div><h2>${esc(c.story.title)}</h2><p class="lede">${esc(c.story.text)}</p><a class="text-link" href="#shop">Browse the collection</a></div></div></section>
<section class="section reviews" id="reviews"><div class="container"><h2>What customers say</h2><div class="quote-grid">${c.reviews.map(([n, q], i) => `<figure class="quote${i === 0 ? ' quote-lg' : ''}"><blockquote>${esc(q)}</blockquote><figcaption>${esc(n)}, sample review</figcaption></figure>`).join('')}</div></div></section>
<section class="section" id="newsletter"><div class="container narrow">${newsletter(ctx, 'New pieces, once a month', 'One short email when a new run lands. No spam.')}</div></section>
</main>
<aside class="drawer" data-cart aria-label="Shopping bag" aria-hidden="true" inert>
  <div class="drawer-head"><h2>Your bag</h2><button class="icon-btn" type="button" data-cart-close aria-label="Close bag">${icon('x')}</button></div>
  <ul class="cart-lines" data-cart-lines></ul>
  <p class="muted cart-empty" data-cart-empty>Your bag is empty.</p>
  <div class="drawer-foot"><p class="subtotal"><span>Subtotal</span><strong data-cart-subtotal>$0</strong></p><button class="btn btn-primary btn-block" type="button" data-checkout>Checkout</button><p class="muted small" data-checkout-note aria-live="polite"></p></div>
</aside><div class="scrim" data-scrim hidden></div>` + footer(ctx, links);
};

BUILDERS.saas = (ctx) => {
  const c = ctx.content, d = ctx.plan.design;
  const links = [['#features', 'Features'], ['#how', 'How it works'], ['#pricing', 'Pricing'], ['#faq', 'FAQ']];
  const mock = `<div class="app-mock" role="img" aria-label="${esc(ctx.brand)} roadmap view"><div class="mock-bar"><i></i><i></i><i></i><span>${esc(ctx.brand)} · Roadmap</span></div><div class="mock-body"><aside>${['Roadmap', 'Projects', 'Reports', 'Team'].map((x, i) => `<span class="${i ? '' : 'on'}">${x}</span>`).join('')}</aside><div class="mock-cols">${[['Planned', 3], ['In progress', 2], ['Shipped', 3]].map(([t, n], ci) => `<div class="mock-col"><b>${t}</b>${Array.from({ length: n }, (_, k) => `<span class="mock-card"><em style="width:${55 + ((ci * 3 + k) * 13) % 40}%"></em><small></small></span>`).join('')}</div>`).join('')}</div></div></div>`;
  const copy = `<h1>${esc(c.tagline)}</h1><p class="lede">${esc(c.intro)}</p><div class="actions"><a class="btn btn-primary" href="#pricing">${esc(c.cta)}</a><a class="btn btn-ghost" href="#how">${esc(c.cta2)}</a></div>`;
  const hero = d.hero === 'type-led'
    ? `<section class="hero hero-product" id="top"><div class="container hero-side"><div>${copy}</div>${mock}</div></section>`
    : `<section class="hero hero-product" id="top"><div class="container hero-stack">${copy}${mock}</div></section>`;
  const lanes = [['Discovery', 4, 30], ['Design', 22, 34], ['Build', 46, 40], ['Launch', 80, 16]];
  const visual = `<div class="feature-visual" aria-hidden="true"><div class="fv-scale"><span>Jan</span><span>Feb</span><span>Mar</span><span>Apr</span></div>${lanes.map(([n, start, w], k) => `<div class="fv-lane"><span class="fv-name">${n}</span><span class="fv-track"><i style="left:${start}%;width:${w}%;opacity:${1 - k * 0.15}"></i></span></div>`).join('')}<div class="fv-today" style="left:58%"></div></div>`;
  const feats = c.features.map(([ic, t, x], i) => `<article class="feature${i === 0 ? ' feature-wide' : ''}">${i === 0 ? visual : ''}${icon(ic, 22)}<h3>${esc(t)}</h3><p class="muted">${esc(x)}</p></article>`).join('');
  const plans = c.plans.map(([n, m, y, list], i) => `<article class="plan${i === 1 ? ' plan-featured' : ''}"><h3>${esc(n)}</h3><p class="plan-price"><span data-price-monthly>${m ? money(m) : 'Free'}</span><span data-price-yearly hidden>${y ? money(y) : 'Free'}</span>${m ? '<small> per user / month</small>' : ''}</p><ul>${list.map((l) => `<li>${icon('check', 16)}${esc(l)}</li>`).join('')}</ul><a class="btn ${i === 1 ? 'btn-primary' : 'btn-ghost'} btn-block" href="#top">${m ? 'Choose ' + esc(n) : 'Start free'}</a></article>`).join('');
  return header(ctx, links, `<a class="btn btn-small btn-primary hide-sm" href="#pricing">${esc(c.cta)}</a>`) + `<main id="main">${hero}${integrationStrip(ctx)}
<section class="section" id="features"><div class="container"><h2 class="section-title">Everything your team needs to stay aligned</h2><div class="feature-grid">${feats}</div></div></section>
<section class="section band" id="how"><div class="container"><h2 class="section-title">Up and running in an afternoon</h2><ol class="steps">${c.steps.map(([t, x]) => `<li><h3>${esc(t)}</h3><p class="muted">${esc(x)}</p></li>`).join('')}</ol></div></section>
<section class="section" id="pricing"><div class="container"><div class="section-head center"><h2>Simple pricing</h2>
<div class="segmented" role="group" aria-label="Billing period"><button type="button" data-billing="monthly" aria-pressed="true">Monthly</button><button type="button" data-billing="yearly" aria-pressed="false">Yearly, save 17%</button></div></div>
<div class="plan-grid">${plans}</div></div></section>
<section class="section"><div class="container narrow"><figure class="quote quote-xl"><blockquote>${esc(c.quote[0])}</blockquote><figcaption>${esc(c.quote[1])}, ${esc(c.quote[2])}</figcaption></figure></div></section>
<section class="section band" id="faq"><div class="container narrow"><h2 class="section-title">Questions, answered</h2>${c.faqs.map(([q, a]) => `<details class="faq"><summary>${esc(q)}${icon('chevron-down', 18)}</summary><p class="muted">${esc(a)}</p></details>`).join('')}</div></section>
<section class="section cta"><div class="container narrow center"><h2>Try ${esc(ctx.brand)} with your team this week</h2><a class="btn btn-primary" href="#pricing">${esc(c.cta)}</a></div></section>
</main>` + footer(ctx, links);
};

BUILDERS.business = (ctx) => {
  const c = ctx.content, d = { ...ctx.plan.design };
  if (d.hero === 'full-image' && !hasPhoto(ctx, 'hero')) d.hero = 'type-led';
  const links = [['#services', 'Services'], ['#process', 'Process'], ['#about', 'About'], ['#contact', 'Contact']];
  const hero = d.hero === 'type-led'
    ? `<section class="hero hero-type" id="top"><div class="container"><h1>${esc(c.tagline)}</h1><div class="hero-sub"><p class="lede">${esc(c.intro)}</p><a class="btn btn-primary" href="#contact">${esc(c.cta)}</a></div></div></section>`
    : `<section class="hero hero-image" id="top">${imgTag(ctx, 'hero', c.tagline, 'hero-media', { aspect: '16/9', eager: true })}<div class="hero-shade"></div><div class="container hero-copy"><h1>${esc(c.tagline)}</h1><p class="lede">${esc(c.intro)}</p><a class="btn btn-primary" href="#contact">${esc(c.cta)}</a></div></section>`;
  return header(ctx, links, `<a class="btn btn-small btn-primary hide-sm" href="#contact">${esc(c.cta)}</a>`) + `<main id="main">${hero}
<section class="section" id="services"><div class="container"><h2 class="section-title">How we help</h2><div class="service-list">${c.services.map(([ic, t, x]) => `<article class="service">${icon(ic, 22)}<div><h3>${esc(t)}</h3><p class="muted">${esc(x)}</p></div></article>`).join('')}</div></div></section>
<section class="section band" id="process"><div class="container"><h2 class="section-title">Working together</h2><ol class="steps">${c.process.map(([t, x]) => `<li><h3>${esc(t)}</h3><p class="muted">${esc(x)}</p></li>`).join('')}</ol></div></section>
<section class="section" id="about"><div class="container story-grid"><figure>${imgTag(ctx, 'about', 'Our team at work', '', { aspect: '4/3' })}</figure><div><h2>Advisors who have run companies</h2><p class="lede">${esc(c.intro)}</p><dl class="stats">${c.stats.map(([n, l]) => `<div><dt>${esc(l)}</dt><dd>${esc(n)}</dd></div>`).join('')}</dl></div></div></section>
<section class="section band"><div class="container"><div class="quote-grid two">${c.quotes.map(([q, n], i) => `<figure class="quote${i === 0 ? ' quote-lg' : ''}"><blockquote>${esc(q)}</blockquote><figcaption>${esc(n)}</figcaption></figure>`).join('')}</div></div></section>
<section class="section" id="contact"><div class="container contact-grid"><div><h2>Let’s talk about your next step</h2><p class="lede">Tell us a little about your business. We reply within one working day.</p><ul class="contact-list"><li>${icon('mail')}<a href="mailto:${esc(c.contact.email)}">${esc(c.contact.email)}</a></li><li>${icon('phone')}<a href="tel:${esc(c.contact.phone.replace(/[^\d+]/g, ''))}">${esc(c.contact.phone)}</a></li><li>${icon('map-pin')}<span>${esc(c.contact.city)}</span></li></ul></div>
<form class="card-form" data-validate novalidate><div class="field"><label for="c-name">Name</label><input id="c-name" name="name" type="text" autocomplete="name" required></div><div class="field"><label for="c-email">Work email</label><input id="c-email" name="email" type="email" autocomplete="email" spellcheck="false" required></div><div class="field"><label for="c-msg">What can we help with?</label><textarea id="c-msg" name="message" rows="4" required minlength="10"></textarea></div><button class="btn btn-primary" type="submit">Send message</button><p class="form-error" data-error aria-live="polite"></p><p class="form-success" data-success aria-live="polite" hidden>Thanks. This demo form doesn’t send email yet; connect it to your inbox before launch.</p></form></div></section>
</main>` + footer(ctx, links);
};

BUILDERS.portfolio = (ctx) => {
  const c = ctx.content;
  const links = [['#work', 'Work'], ['#about', 'About'], ['#contact', 'Contact']];
  const types = ['All', ...new Set(c.projects.map((p) => p[1]))];
  return header(ctx, links) + `<main id="main"><section class="hero hero-type portfolio-hero" id="top"><div class="container"><p class="role">${esc(c.tagline)}</p><h1>${esc(c.intro)}</h1><a class="btn btn-primary" href="mailto:${esc(c.email)}">${esc(c.cta)}</a></div></section>
<section class="section" id="work"><div class="container"><div class="section-head"><h2>Selected work</h2><div class="chips" role="group" aria-label="Filter projects">${types.map((t, i) => `<button type="button" class="chip" data-filter="${i ? esc(t) : '*'}" aria-pressed="${i ? 'false' : 'true'}">${esc(t)}</button>`).join('')}</div></div>
<p class="muted result-count" data-result-count aria-live="polite">${c.projects.length} projects</p>
<div class="work-grid" data-list>${c.projects.map(([t, ty, x], i) => `<article class="work${i === 0 ? ' work-wide' : ''}" data-item data-category="${esc(ty)}"><button type="button" class="work-open" data-modal-open="proj-${i}" aria-haspopup="dialog" aria-label="Open ${esc(t)} project">${imgTag(ctx, 'proj' + i, t, '', { aspect: '4/3', coverTitle: t })}</button><div class="work-meta"><h3>${esc(t)}</h3><span class="muted">${esc(ty)}</span></div>
<dialog id="proj-${i}" class="modal" aria-labelledby="proj-${i}-t"><div class="modal-inner"><button class="icon-btn modal-close" type="button" data-modal-close aria-label="Close">${icon('x')}</button><h3 id="proj-${i}-t">${esc(t)}</h3><p class="muted">${esc(ty)}</p><p>${esc(x)}</p></div></dialog></article>`).join('')}</div></div></section>
<section class="section band" id="about"><div class="container narrow"><h2>About</h2><p class="lede">${esc(c.about)}</p><p class="muted">Recent clients: ${c.clients.map(esc).join(', ')}.</p></div></section>
<section class="section" id="contact"><div class="container narrow center"><h2>Have a project in mind?</h2><p class="lede">Send a few lines about it and I’ll reply within two days.</p><a class="btn btn-primary" href="mailto:${esc(c.email)}">${esc(c.email)}</a></div></section>
</main>` + footer(ctx, links);
};

BUILDERS.dashboard = (ctx) => {
  const c = ctx.content;
  const fmt = (v, kind) => kind === 'currency' ? money(v) : kind === 'percent' ? v + '%' : Number(v).toLocaleString('en-US');
  return `<div class="app" id="top">
<aside class="sidebar" data-sidebar>${wordmark(ctx)}<nav aria-label="Dashboard"><ul data-nav id="site-nav">${c.nav.map(([ic, t], i) => `<li><a href="#main"${i ? '' : ' aria-current="page"'}>${icon(ic, 18)}<span>${esc(t)}</span></a></li>`).join('')}</ul></nav></aside>
<div class="app-main"><header class="app-header"><button class="icon-btn nav-toggle" type="button" data-nav-toggle aria-expanded="false" aria-controls="site-nav" aria-label="Open menu">${icon('menu')}</button><h1>${esc(c.tagline)}</h1>
<div class="segmented" role="group" aria-label="Date range">${['7d', '30d', '90d'].map((k, i) => `<button type="button" data-range="${k}" aria-pressed="${i === 1}">${k === '7d' ? '7 days' : k === '30d' ? '30 days' : '90 days'}</button>`).join('')}</div></header>
<main id="main" class="app-content"><p class="muted">${esc(c.intro)}</p>
<section class="kpis" aria-label="Key metrics">${c.kpis.map(([l, v, k, d]) => `<article class="kpi"><h2>${esc(l)}</h2><p class="kpi-value" data-kpi="${esc(slug(l))}" data-base="${v}" data-kind="${k}">${fmt(v, k)}</p><p class="kpi-delta ${d >= 0 ? 'up' : 'down'}">${icon(d >= 0 ? 'trending-up' : 'trending-down', 16)}<span>${d >= 0 ? '+' : ''}${d}% vs previous period</span></p></article>`).join('')}</section>
<section class="panel-grid"><article class="panel chart-panel"><div class="panel-head"><h2>Revenue trend</h2><span class="muted" data-range-label>Last 30 days</span></div><div class="chart" data-chart role="img" aria-label="Revenue trend chart"></div></article>
<article class="panel"><div class="panel-head"><h2>Traffic sources</h2></div><ul class="bars">${c.channels.map(([n, v]) => `<li><span>${esc(n)}</span><span class="bar"><i style="width:${v * 2.4}%"></i></span><span class="num">${v}%</span></li>`).join('')}</ul></article></section>
<section class="panel"><div class="panel-head"><h2>Recent invoices</h2><label class="search"><span class="sr-only">Search invoices</span>${icon('search', 16)}<input type="search" placeholder="Search customers" data-table-search></label></div>
<div class="table-wrap"><table class="data-table" data-table><thead><tr><th scope="col"><button type="button" data-sort-col="0">Invoice</button></th><th scope="col"><button type="button" data-sort-col="1">Customer</button></th><th scope="col"><button type="button" data-sort-col="2">Plan</button></th><th scope="col" class="num"><button type="button" data-sort-col="3" data-type="num">Amount</button></th><th scope="col"><button type="button" data-sort-col="4">Status</button></th></tr></thead>
<tbody>${c.rows.map(([id, cu, pl, amt, st]) => `<tr><td>${esc(id)}</td><td>${esc(cu)}</td><td>${esc(pl)}</td><td class="num" data-value="${amt}">${money(amt)}</td><td><span class="status status-${slug(st)}">${esc(st)}</span></td></tr>`).join('')}</tbody></table><p class="muted empty" data-table-empty hidden>No invoices match that search.</p></div></section>
</main></div></div>
<script type="application/json" id="chart-data">${JSON.stringify(c.series).replace(/</g, '\\u003c')}</script>`;
};

BUILDERS.gaming = (ctx) => {
  const c = ctx.content;
  const links = [['#modes', 'Modes'], ['#leaderboard', 'Leaderboard'], ['#events', 'Events'], ['#join', 'Join']];
  return header(ctx, links, `<a class="btn btn-small btn-primary hide-sm" href="#join">${esc(c.cta)}</a>`) + `<main id="main"><section class="hero hero-immersive" id="top"><canvas class="field" data-field aria-hidden="true"></canvas>${ctx.images.hero && ctx.images.hero.url ? imgTag(ctx, 'hero', '', 'hero-media dim', { aspect: '16/9', eager: true }) : ''}<div class="container hero-copy"><h1>${esc(c.tagline)}</h1><p class="lede">${esc(c.intro)}</p><div class="actions"><a class="btn btn-primary" href="#join">${esc(c.cta)}</a><a class="btn btn-ghost" href="#events">See this week’s events</a></div><dl class="stats inline">${c.stats.map(([n, l]) => `<div><dt>${esc(l)}</dt><dd>${esc(n)}</dd></div>`).join('')}</dl></div></section>
<section class="section" id="modes"><div class="container"><h2 class="section-title">Pick how you play</h2><div class="tabs" data-tabs><div role="tablist" aria-label="Game modes">${c.modes.map(([t], i) => `<button role="tab" type="button" id="tab-${i}" aria-controls="panel-${i}" aria-selected="${i === 0}" tabindex="${i ? -1 : 0}">${esc(t)}</button>`).join('')}</div>${c.modes.map(([t, x, ic, facts], i) => `<div role="tabpanel" id="panel-${i}" aria-labelledby="tab-${i}" class="tab-panel mode-panel"${i ? ' hidden' : ''}><div>${icon(ic, 32)}<h3>${esc(t)}</h3><p class="lede">${esc(x)}</p><a class="btn btn-ghost" href="#join">Play ${esc(t.toLowerCase())}</a></div><dl class="spec-list single">${(facts || []).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></div>`).join('')}</div></div></section>
<section class="section band" id="leaderboard"><div class="container"><h2 class="section-title">Season leaderboard</h2><div class="table-wrap"><table class="data-table"><thead><tr><th scope="col">Rank</th><th scope="col">Player</th><th scope="col" class="num">Rating</th><th scope="col" class="num">Wins</th></tr></thead><tbody>${c.leaderboard.map(([n, r, w], i) => `<tr><td>${i + 1}</td><td>${esc(n)}</td><td class="num">${r}</td><td class="num">${w}</td></tr>`).join('')}</tbody></table></div></div></section>
<section class="section" id="events"><div class="container"><h2 class="section-title">Coming up</h2><ul class="event-list">${c.events.map(([t, w, x]) => `<li>${icon('calendar')}<div><h3>${esc(t)}</h3><p class="muted">${esc(w)} · ${esc(x)}</p></div></li>`).join('')}</ul></div></section>
<section class="section band" id="join"><div class="container narrow"><form class="card-form" data-validate novalidate><h2>Join ${esc(ctx.brand)}</h2><div class="field"><label for="g-tag">Gamertag</label><input id="g-tag" name="tag" type="text" required minlength="3" maxlength="16" autocomplete="nickname"></div><div class="field"><label for="g-email">Email</label><input id="g-email" name="email" type="email" required autocomplete="email" spellcheck="false"></div><button class="btn btn-primary" type="submit">Get my invite</button><p class="form-error" data-error aria-live="polite"></p><p class="form-success" data-success aria-live="polite" hidden>You’re in. Check your email for the invite link (demo: nothing is sent).</p></form></div></section>
</main>` + footer(ctx, links);
};

BUILDERS.restaurant = (ctx) => {
  const c = ctx.content, d = { ...ctx.plan.design };
  if (d.hero === 'full-image' && !hasPhoto(ctx, 'hero')) d.hero = 'editorial';
  const links = [['#menu', 'Menu'], ['#story', 'Our kitchen'], ['#visit', 'Visit'], ['#reserve', 'Reserve']];
  const cats = Object.keys(c.menu);
  const today = new Date().toISOString().slice(0, 10);
  const hero = d.hero === 'editorial'
    ? `<section class="hero hero-editorial" id="top"><div class="container hero-grid"><div class="hero-copy"><h1>${esc(c.tagline)}</h1><p class="lede">${esc(c.intro)}</p><a class="btn btn-primary" href="#reserve">${esc(c.cta)}</a></div><figure class="hero-figure">${imgTag(ctx, 'hero', 'A dinner table at ' + ctx.brand, 'hero-media', { aspect: '16/9', eager: true })}</figure></div></section>`
    : `<section class="hero hero-image" id="top">${imgTag(ctx, 'hero', 'A dinner table at ' + ctx.brand, 'hero-media', { aspect: '16/9', eager: true })}<div class="hero-shade"></div><div class="container hero-copy"><h1>${esc(c.tagline)}</h1><p class="lede">${esc(c.intro)}</p><a class="btn btn-primary" href="#reserve">${esc(c.cta)}</a></div></section>`;
  return header(ctx, links, `<a class="btn btn-small btn-primary hide-sm" href="#reserve">${esc(c.cta)}</a>`) + `<main id="main">${hero}
<section class="section" id="menu"><div class="container narrow"><h2 class="section-title">Tonight’s menu</h2><div class="tabs" data-tabs><div role="tablist" aria-label="Menu sections">${cats.map((t, i) => `<button role="tab" type="button" id="tab-${i}" aria-controls="panel-${i}" aria-selected="${i === 0}" tabindex="${i ? -1 : 0}">${esc(t)}</button>`).join('')}</div>${cats.map((t, i) => `<div role="tabpanel" id="panel-${i}" aria-labelledby="tab-${i}" class="tab-panel"${i ? ' hidden' : ''}><ul class="menu-list">${c.menu[t].map(([n, x, p]) => `<li><div><h3>${esc(n)}</h3><p class="muted">${esc(x)}</p></div><span class="dots" aria-hidden="true"></span><span class="price">${money(p)}</span></li>`).join('')}</ul></div>`).join('')}</div></div></section>
<section class="section band" id="story"><div class="container story-grid"><figure>${imgTag(ctx, 'story', 'Cooking over the wood fire', '', { aspect: '4/3' })}</figure><div><h2>Cooked over fire</h2><p class="lede">${esc(c.story)}</p></div></div></section>
<section class="section gallery" aria-label="From the kitchen"><div class="container gallery-grid">${[0, 1, 2].map((i) => `<figure>${imgTag(ctx, 'g' + i, ['Fresh pasta', 'Roasted vegetables', 'Wine at the bar'][i], '', { aspect: '1/1' })}</figure>`).join('')}</div></section>
<section class="section" id="visit"><div class="container contact-grid"><div><h2>Visit</h2><p class="lede">${esc(c.address)}</p><p><a href="tel:${esc(c.phone.replace(/[^\d+]/g, ''))}">${esc(c.phone)}</a></p></div><dl class="hours">${c.hours.map(([dd, h]) => `<div><dt>${esc(dd)}</dt><dd>${esc(h)}</dd></div>`).join('')}</dl></div></section>
<section class="section band" id="reserve"><div class="container narrow"><form class="card-form" data-validate novalidate><h2>Reserve a table</h2><div class="field-grid"><div class="field"><label for="r-date">Date</label><input id="r-date" name="date" type="date" min="${today}" required></div><div class="field"><label for="r-time">Time</label><select id="r-time" name="time" required><option value="">Choose a time</option>${['5:30 PM', '6:00 PM', '6:30 PM', '7:00 PM', '7:30 PM', '8:00 PM', '8:30 PM', '9:00 PM'].map((t) => `<option>${t}</option>`).join('')}</select></div><div class="field"><label for="r-size">Guests</label><select id="r-size" name="size" required>${[1, 2, 3, 4, 5, 6].map((n) => `<option${n === 2 ? ' selected' : ''}>${n}</option>`).join('')}</select></div><div class="field"><label for="r-name">Name</label><input id="r-name" name="name" type="text" autocomplete="name" required></div></div><div class="field"><label for="r-email">Email</label><input id="r-email" name="email" type="email" autocomplete="email" spellcheck="false" required></div><button class="btn btn-primary" type="submit">Request reservation</button><p class="form-error" data-error aria-live="polite"></p><p class="form-success" data-success aria-live="polite" hidden>Request noted. This demo doesn’t send reservations yet; connect a booking service before launch.</p></form></div></section>
</main>` + footer(ctx, links);
};

BUILDERS.launch = (ctx) => {
  const c = ctx.content;
  const links = [['#features', 'Features'], ['#specs', 'Specs'], ['#preorder', 'Pre-order']];
  const device = `<svg class="device" viewBox="0 0 400 300" role="img" aria-label="${esc(ctx.brand)} product render"><defs><radialGradient id="glow" cx="50%" cy="55%" r="55%"><stop offset="0" stop-color="${ctx.plan.design.palette.accent}" stop-opacity=".55"/><stop offset="1" stop-color="${ctx.plan.design.palette.accent}" stop-opacity="0"/></radialGradient><linearGradient id="shell" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".22"/><stop offset="1" stop-color="#000000" stop-opacity=".25"/></linearGradient></defs><ellipse cx="200" cy="170" rx="190" ry="120" fill="url(#glow)"/><rect x="95" y="95" width="210" height="140" rx="62" fill="${c.colors[0][1]}" data-device-color/><rect x="95" y="95" width="210" height="140" rx="62" fill="url(#shell)"/><circle cx="160" cy="165" r="34" fill="${c.colors[0][1]}" stroke="rgba(255,255,255,.25)" stroke-width="3" data-device-color/><circle cx="240" cy="165" r="34" fill="${c.colors[0][1]}" stroke="rgba(255,255,255,.25)" stroke-width="3" data-device-color/><rect x="190" y="118" width="20" height="6" rx="3" fill="${ctx.plan.design.palette.accent}"/></svg>`;
  return header(ctx, links, `<a class="btn btn-small btn-primary hide-sm" href="#preorder">${esc(c.cta)}</a>`) + `<main id="main"><section class="hero hero-stage" id="top"><div class="container hero-stack center"><h1>${esc(c.tagline)}</h1><p class="lede">${esc(c.intro)}</p>${device}<div class="actions center"><a class="btn btn-primary" href="#preorder">${esc(c.cta)} · ${money(c.price)}</a></div><p class="muted countdown" data-countdown="${esc(c.ship)}" aria-live="off">Ships soon</p></div></section>
<section class="section" id="features"><div class="container highlight-list">${c.highlights.map(([ic, t, x], i) => `<article class="highlight${i % 2 ? ' flip' : ''}"><span class="highlight-ic">${icon(ic, 40)}</span><div><h2>${esc(t)}</h2><p class="lede">${esc(x)}</p></div></article>`).join('')}</div></section>
<section class="section band" id="specs"><div class="container narrow"><h2 class="section-title">Specs</h2><dl class="spec-list">${c.specs.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></div></section>
<section class="section" id="preorder"><div class="container narrow"><form class="card-form" data-validate novalidate><h2>Pre-order ${esc(ctx.brand)}</h2><fieldset class="swatches"><legend>Color</legend>${c.colors.map(([n, hex], i) => `<label class="swatch"><input type="radio" name="color" value="${esc(n)}" data-color="${hex}"${i ? '' : ' checked'}><span style="--sw:${hex}"></span>${esc(n)}</label>`).join('')}</fieldset><div class="field"><label for="p-email">Email for shipping updates</label><input id="p-email" name="email" type="email" autocomplete="email" spellcheck="false" required></div><button class="btn btn-primary" type="submit">Reserve mine for ${money(c.price)}</button><p class="form-error" data-error aria-live="polite"></p><p class="form-success" data-success aria-live="polite" hidden>Reserved. This demo doesn’t take payment; connect checkout before launch.</p></form>
${c.faqs.map(([q, a]) => `<details class="faq"><summary>${esc(q)}${icon('chevron-down', 18)}</summary><p class="muted">${esc(a)}</p></details>`).join('')}</div></section>
</main>` + footer(ctx, links);
};

BUILDERS.news = (ctx) => {
  const c = ctx.content;
  const links = [['#latest', 'Latest'], ['#newsletter', 'Newsletter']];
  const [lead, ...rest] = c.stories;
  return header(ctx, links) + `<main id="main"><section class="section news-top" id="latest"><div class="container news-grid"><article class="lead-story"><p class="muted">${esc(lead[1])}</p><h1>${esc(lead[0])}</h1><p class="lede">${esc(lead[2])}</p></article><ol class="story-list">${rest.map(([t, cat, x]) => `<li><p class="muted">${esc(cat)}</p><h2>${esc(t)}</h2><p>${esc(x)}</p></li>`).join('')}</ol></div></section>
<section class="section band" id="newsletter"><div class="container narrow">${newsletter(ctx, 'The morning briefing', 'Five stories, every weekday at 7.')}</div></section></main>` + footer(ctx, links);
};

/* ---------- stylesheet ---------- */
export function buildCss(plan, opts) {
  const d = plan.design, t = d.tokens, o = opts || {};
  const vars = Object.entries(t).map(([k, v]) => `  ${k}: ${v};`).join('\n');
  const dark = d.mode === 'dark';
  return `/* ${plan.brand}: ${d.direction} (${d.palette.name}). Generated by Omni Website Studio. */
:root {
${vars}
  color-scheme: ${dark ? 'dark' : 'light'};
}
*, *::before, *::after { box-sizing: border-box; }
[hidden] { display: none !important; }
html { scroll-behavior: smooth; -webkit-text-size-adjust: 100%; }
body { margin: 0; background: var(--bg); color: var(--text); font: 400 var(--step-0)/1.6 var(--font-body); -webkit-font-smoothing: antialiased; text-rendering: optimizeLegibility; overflow-x: clip; }
img, svg, video, canvas { display: block; max-width: 100%; }
img { height: auto; }
h1, h2, h3 { font-family: var(--font-display); line-height: 1.08; letter-spacing: -0.025em; margin: 0 0 var(--space-4); font-weight: 650; text-wrap: balance; overflow-wrap: break-word; }
h1 { font-size: var(--step-4); letter-spacing: -0.035em; }
h2 { font-size: var(--step-3); }
h3 { font-size: var(--step-1); letter-spacing: -0.01em; }
p { margin: 0 0 var(--space-4); overflow-wrap: break-word; }
a { color: inherit; text-decoration-thickness: 1px; text-underline-offset: 3px; }
button, input, select, textarea { font: inherit; color: inherit; }
:focus-visible { outline: 2px solid var(--accent-text); outline-offset: 3px; border-radius: 4px; }
.sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0; }
.skip-link { position: absolute; left: var(--space-4); top: -60px; z-index: 100; padding: var(--space-3) var(--space-4); background: var(--accent); color: var(--accent-ink); border-radius: var(--radius-sm); }
.skip-link:focus { top: var(--space-4); }
.container { width: min(100% - 2 * clamp(20px, 5vw, 48px), var(--container)); margin-inline: auto; }
.narrow { width: min(100% - 2 * clamp(20px, 5vw, 48px), 760px); }
.center { text-align: center; }
.muted { color: var(--muted); }
.small { font-size: var(--step--1); }
.lede { font-size: var(--step-1); line-height: 1.5; color: var(--muted); max-width: 60ch; }
.center .lede { margin-inline: auto; }
.section { padding-block: var(--space-9); }
.band { background: var(--surface); }
.section-title { max-width: 22ch; margin-bottom: var(--space-7); }
.center .section-title, .section-title.center { margin-inline: auto; }
.section-head { display: flex; flex-wrap: wrap; align-items: end; justify-content: space-between; gap: var(--space-5); margin-bottom: var(--space-5); }
.section-head.center { flex-direction: column; align-items: center; text-align: center; }
.section-head h2 { margin: 0; }

/* buttons */
.btn { display: inline-flex; align-items: center; justify-content: center; gap: var(--space-2); min-height: 48px; padding: 0 var(--space-5); border-radius: calc(var(--radius) + 2px); border: 1px solid transparent; font-weight: 600; text-decoration: none; cursor: pointer; transition: transform .16s var(--ease), background-color .16s var(--ease), border-color .16s var(--ease), box-shadow .16s var(--ease); }
.btn:active { transform: translateY(1px) scale(.99); }
.btn-primary { background: var(--accent); color: var(--accent-ink); box-shadow: var(--shadow); }
.btn-primary:hover { background: color-mix(in srgb, var(--accent) 88%, var(--text)); }
.btn-ghost { border-color: var(--line); background: transparent; }
.btn-ghost:hover { border-color: var(--text); }
.btn-small { min-height: 40px; padding: 0 var(--space-4); font-size: var(--step--1); }
.btn-block { width: 100%; }
.text-link { font-weight: 600; color: var(--accent-text); }
.icon-btn { position: relative; display: inline-grid; place-items: center; width: 44px; height: 44px; border-radius: 999px; border: 1px solid transparent; background: transparent; cursor: pointer; transition: background-color .16s var(--ease); }
.icon-btn:hover { background: var(--surface); }
.badge { position: absolute; top: 4px; right: 2px; min-width: 18px; height: 18px; padding: 0 5px; border-radius: 999px; background: var(--accent); color: var(--accent-ink); font-size: 11px; font-weight: 700; line-height: 18px; text-align: center; font-variant-numeric: tabular-nums; }
.badge[data-zero] { opacity: 0; }

/* header */
.site-header { position: sticky; top: 0; z-index: 40; background: color-mix(in srgb, var(--bg) 82%, transparent); backdrop-filter: saturate(1.4) blur(12px); border-bottom: 1px solid transparent; transition: border-color .2s var(--ease), background-color .2s var(--ease); }
.site-header.scrolled { border-bottom-color: var(--line); background: color-mix(in srgb, var(--bg) 94%, transparent); }
.header-row { display: flex; align-items: center; gap: var(--space-5); min-height: 72px; }
.wordmark { display: inline-flex; align-items: center; gap: 10px; font-family: var(--font-display); font-weight: 700; font-size: var(--step-1); letter-spacing: -0.02em; text-decoration: none; white-space: nowrap; }
.logo-mark { width: 30px; height: 30px; flex: none; }
.brand-rows { display: flex; flex-wrap: wrap; justify-content: space-between; gap: var(--space-5); margin-top: var(--space-6); padding-top: var(--space-5); border-top: 1px solid var(--line); }
.brand-row { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-3); }
.brand-row-label { font-size: var(--step--1); color: var(--muted); margin: 0 var(--space-2) 0 0; }
.brand-row ul { display: flex; flex-wrap: wrap; gap: var(--space-2); list-style: none; margin: 0; padding: 0; }
.brand-row svg { width: 20px; height: 20px; fill: currentColor; }
.social-links a { display: inline-grid; place-items: center; width: 44px; height: 44px; border-radius: 999px; color: var(--muted); border: 1px solid var(--line); transition: color .2s var(--ease), border-color .2s var(--ease); }
.social-links a:hover { color: var(--text); border-color: var(--text); }
.pay-marks li { display: inline-grid; place-items: center; width: 52px; height: 34px; border: 1px solid var(--line); border-radius: 6px; color: var(--text); background: var(--bg); }
.custom-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr)); gap: var(--space-5); margin-top: var(--space-6); }
.custom-card { padding: var(--space-5); border: 1px solid var(--line); border-radius: var(--radius); background: var(--bg); }
.custom-card svg { color: var(--accent-text); margin-bottom: var(--space-3); }
.logo-strip { padding-block: var(--space-7); border-block: 1px solid var(--line); }
.logo-strip p { text-align: center; color: var(--muted); font-size: var(--step--1); margin-bottom: var(--space-5); }
.logo-strip ul { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: var(--space-5) var(--space-7); list-style: none; margin: 0; padding: 0; }
.logo-strip li { display: inline-flex; align-items: center; gap: var(--space-2); color: var(--muted); font-weight: 600; }
.logo-strip svg { width: 22px; height: 22px; fill: currentColor; }
.primary-nav { margin-left: auto; }
.primary-nav ul { display: flex; gap: var(--space-5); list-style: none; margin: 0; padding: 0; }
.primary-nav a { text-decoration: none; color: var(--muted); font-weight: 500; padding: var(--space-2) 0; transition: color .16s var(--ease); }
.primary-nav a:hover { color: var(--text); }
.header-actions { display: flex; align-items: center; gap: var(--space-2); }
.nav-toggle { display: none; }

/* hero */
.hero { position: relative; }
.hero-image { min-height: min(82vh, 780px); display: grid; align-items: end; color: #fff; isolation: isolate; overflow: hidden; }
.hero-image .hero-media { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; z-index: -2; }
.hero-shade { position: absolute; inset: 0; z-index: -1; background: linear-gradient(180deg, rgba(0,0,0,.18) 0%, rgba(0,0,0,.05) 40%, rgba(0,0,0,.62) 100%); }
.hero-image .hero-copy { padding-block: var(--space-9) var(--space-8); }
.hero-image h1 { max-width: 14ch; color: #fff; }
.hero-image .lede { color: rgba(255,255,255,.88); }
.hero-editorial { padding-block: var(--space-8) var(--space-9); }
.hero-grid { display: grid; grid-template-columns: 5fr 7fr; gap: var(--space-7); align-items: center; }
.hero-editorial h1 { max-width: 12ch; }
.hero-figure { margin: 0; border-radius: var(--radius-lg); overflow: hidden; aspect-ratio: 4/3; }
.hero-figure img { width: 100%; height: 100%; object-fit: cover; }
.hero-product, .hero-stage { padding-block: var(--space-9) var(--space-8); overflow: hidden; }
.hero-stack { display: flex; flex-direction: column; align-items: flex-start; }
.hero-stack.center { align-items: center; text-align: center; }
.hero-stack h1 { max-width: 16ch; }
.actions { display: flex; flex-wrap: wrap; gap: var(--space-3); margin-block: var(--space-2) var(--space-7); }
.actions.center { justify-content: center; }
.hero-type { padding-block: var(--space-9); }
.hero-type h1 { max-width: 18ch; font-size: clamp(2.4rem, 1.4rem + 5vw, 6rem); }
.hero-sub { display: flex; flex-wrap: wrap; gap: var(--space-6); align-items: end; justify-content: space-between; margin-top: var(--space-6); }
.hero-sub .lede { margin: 0; }
.portfolio-hero .role { color: var(--accent-text); font-weight: 600; }
.portfolio-hero h1 { font-weight: 400; max-width: 24ch; line-height: 1.12; }
.hero-immersive { min-height: min(90vh, 860px); display: grid; align-items: center; overflow: hidden; isolation: isolate; }
.hero-immersive .field { position: absolute; inset: 0; width: 100%; height: 100%; z-index: -2; }
.hero-immersive .hero-media { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; z-index: -3; opacity: .28; }
.hero-immersive h1 { max-width: 15ch; text-transform: none; }
.hero h1 { animation: rise .7s var(--ease) both; }
.hero .lede { animation: rise .7s .08s var(--ease) both; }
@keyframes rise { from { transform: translateY(14px); opacity: .001; } }

/* app mock (saas) */
.app-mock { width: 100%; border: 1px solid var(--line); border-radius: var(--radius-lg); background: var(--surface); box-shadow: var(--shadow); overflow: hidden; }
.mock-bar { display: flex; align-items: center; gap: 6px; padding: 10px 14px; border-bottom: 1px solid var(--line); font-size: var(--step--1); color: var(--muted); }
.mock-bar i { width: 10px; height: 10px; border-radius: 50%; background: var(--line); }
.mock-bar span { margin-left: 8px; }
.mock-body { display: grid; grid-template-columns: 160px 1fr; min-height: 300px; }
.mock-body aside { display: flex; flex-direction: column; gap: 4px; padding: 14px; border-right: 1px solid var(--line); font-size: var(--step--1); color: var(--muted); }
.mock-body aside span { padding: 6px 10px; border-radius: var(--radius-sm); }
.mock-body aside .on { background: var(--bg); color: var(--text); font-weight: 600; }
.mock-cols { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; padding: 14px; }
.mock-col { display: flex; flex-direction: column; gap: 10px; font-size: var(--step--1); }
.mock-card { display: block; padding: 12px; border-radius: var(--radius-sm); background: var(--bg); border: 1px solid var(--line); }
.mock-card em { display: block; height: 8px; border-radius: 4px; background: color-mix(in srgb, var(--accent) 55%, var(--surface)); margin-bottom: 8px; }
.mock-card small { display: block; height: 6px; width: 40%; border-radius: 3px; background: var(--line); }

/* grids & cards */
.perks { border-block: 1px solid var(--line); }
.perk-row { display: flex; flex-wrap: wrap; justify-content: space-between; gap: var(--space-4) var(--space-6); padding-block: var(--space-5); }
.perk-row p { display: flex; align-items: center; gap: var(--space-2); margin: 0; color: var(--muted); }
.toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-3); }
.chips { display: flex; flex-wrap: wrap; gap: var(--space-2); }
.chip { min-height: 40px; padding: 0 var(--space-4); border-radius: 999px; border: 1px solid var(--line); background: transparent; cursor: pointer; font-size: var(--step--1); font-weight: 500; transition: background-color .16s var(--ease), border-color .16s var(--ease); }
.chip:hover { border-color: var(--text); }
.chip[aria-pressed="true"] { background: var(--text); color: var(--bg); border-color: var(--text); }
.select select { min-height: 40px; padding: 0 var(--space-6) 0 var(--space-3); border-radius: var(--radius-sm); border: 1px solid var(--line); background: var(--bg); }
.result-count { font-size: var(--step--1); margin-bottom: var(--space-5); }
.product-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--space-7) var(--space-5); }
.product { display: flex; flex-direction: column; }
.product[hidden] { display: none; }
.product-media { position: relative; margin: 0 0 var(--space-3); aspect-ratio: 4/5; overflow: hidden; border-radius: var(--radius); background: var(--surface); }
.product-media img { width: 100%; height: 100%; object-fit: cover; transition: transform .4s var(--ease); }
.product:hover .product-media img { transform: scale(1.03); }
.tag { position: absolute; left: var(--space-3); top: var(--space-3); padding: 2px 8px; border-radius: var(--radius-sm); background: var(--bg); font-size: var(--step--1); font-weight: 600; }
.product-info h3 { font-size: var(--step-0); font-family: var(--font-body); font-weight: 600; letter-spacing: 0; margin-bottom: 2px; }
.product-info p { display: flex; align-items: center; gap: 4px; font-size: var(--step--1); margin-bottom: var(--space-3); }
.product-buy { margin-top: auto; display: flex; align-items: center; justify-content: space-between; gap: var(--space-2); }
.price { font-weight: 600; font-variant-numeric: tabular-nums; }
.product .btn-small { background: var(--surface); }
.product .btn-small:hover { background: var(--text); color: var(--bg); }
.story-grid { display: grid; grid-template-columns: 7fr 5fr; gap: var(--space-8); align-items: center; }
.story-grid figure { margin: 0; border-radius: var(--radius-lg); overflow: hidden; aspect-ratio: 4/3; }
.story-grid figure img { width: 100%; height: 100%; object-fit: cover; }
.quote-grid { display: grid; grid-template-columns: 1.4fr 1fr 1fr; gap: var(--space-6); }
.quote-grid.two { grid-template-columns: 1.4fr 1fr; }
.quote { margin: 0; padding-left: var(--space-5); border-left: 2px solid var(--accent); }
.quote blockquote { margin: 0 0 var(--space-3); font-size: var(--step-1); line-height: 1.45; }
.quote-lg blockquote { font-family: var(--font-display); font-size: var(--step-2); line-height: 1.25; letter-spacing: -0.015em; }
.quote-xl { border: 0; padding: 0; text-align: center; }
.quote-xl blockquote { font-family: var(--font-display); font-size: var(--step-3); line-height: 1.15; letter-spacing: -0.02em; }
.quote figcaption { color: var(--muted); font-size: var(--step--1); }
.feature-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-5); }
.feature { padding: var(--space-6); border-radius: var(--radius-lg); background: var(--surface); }
.feature .ic { color: var(--accent-text); margin-bottom: var(--space-4); }
.feature-wide { grid-column: span 2; grid-row: span 3; display: flex; flex-direction: column; justify-content: flex-end; background: linear-gradient(160deg, var(--surface), color-mix(in srgb, var(--accent) 14%, var(--surface))); }
.feature-wide h3 { font-size: var(--step-2); }
.feature-visual { position: relative; display: grid; gap: var(--space-3); margin-bottom: auto; padding: var(--space-5); border: 1px solid var(--line); border-radius: var(--radius); background: color-mix(in srgb, var(--bg) 60%, transparent); }
.fv-scale { display: grid; grid-template-columns: 90px repeat(4, 1fr); font-size: var(--step--1); color: var(--muted); }
.fv-scale span:first-child { grid-column: 2; }
.fv-lane { display: grid; grid-template-columns: 90px 1fr; align-items: center; gap: 0; font-size: var(--step--1); color: var(--muted); }
.fv-track { position: relative; height: 14px; border-radius: 999px; background: var(--surface-2); }
.fv-track i { position: absolute; top: 0; bottom: 0; border-radius: 999px; background: var(--accent); }
.fv-today { position: absolute; top: var(--space-4); bottom: var(--space-4); width: 2px; margin-left: calc(90px * .42); background: var(--accent-text); opacity: .5; }
.feature-wide .feature-visual + svg { margin-top: var(--space-6); }
.hero-side { display: grid; grid-template-columns: 5fr 7fr; gap: var(--space-7); align-items: center; }
.hero-side h1 { font-size: var(--step-3); }
.mode-panel { display: grid; grid-template-columns: 1.2fr 1fr; gap: var(--space-7); align-items: start; padding: var(--space-6); border: 1px solid var(--line); border-radius: var(--radius-lg); background: var(--surface); }
.spec-list.single { grid-template-columns: 1fr; }
.steps { list-style: none; counter-reset: s; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-6); }
.steps li { counter-increment: s; padding-top: var(--space-5); border-top: 1px solid var(--line); }
.steps li::before { content: counter(s); display: block; font-family: var(--font-display); font-size: var(--step-2); color: var(--accent-text); margin-bottom: var(--space-3); }
.segmented { display: inline-flex; padding: 4px; border-radius: 999px; border: 1px solid var(--line); background: var(--surface); }
.segmented button { min-height: 40px; padding: 0 var(--space-4); border: 0; border-radius: 999px; background: transparent; cursor: pointer; font-weight: 500; font-size: var(--step--1); color: var(--muted); }
.segmented button[aria-pressed="true"] { background: var(--bg); color: var(--text); box-shadow: var(--shadow); }
.plan-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-5); align-items: start; }
.plan { padding: var(--space-6); border: 1px solid var(--line); border-radius: var(--radius-lg); background: var(--bg); }
.plan-featured { border-color: var(--accent); box-shadow: var(--shadow); }
.plan-price { font-family: var(--font-display); font-size: var(--step-3); margin-bottom: var(--space-4); }
.plan-price small { font-family: var(--font-body); font-size: var(--step--1); color: var(--muted); }
.plan ul { list-style: none; margin: 0 0 var(--space-6); padding: 0; display: grid; gap: var(--space-2); }
.plan li { display: flex; gap: var(--space-2); align-items: start; }
.plan li .ic { color: var(--accent-text); flex: none; margin-top: 4px; }
.faq { border-bottom: 1px solid var(--line); }
.faq summary { display: flex; align-items: center; justify-content: space-between; gap: var(--space-4); min-height: 56px; cursor: pointer; font-weight: 600; list-style: none; }
.faq summary::-webkit-details-marker { display: none; }
.faq summary .ic { transition: transform .2s var(--ease); flex: none; }
.faq[open] summary .ic { transform: rotate(180deg); }
.cta { background: var(--accent); color: var(--accent-ink); }
.cta .btn-primary { background: var(--accent-ink); color: var(--accent); }
.service-list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-6) var(--space-7); }
.service { display: flex; gap: var(--space-4); padding-top: var(--space-5); border-top: 1px solid var(--line); }
.service .ic { color: var(--accent-text); flex: none; }
.stats { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-5); margin: var(--space-6) 0 0; }
.stats dt { color: var(--muted); font-size: var(--step--1); order: 2; }
.stats div { display: flex; flex-direction: column; }
.stats dd { margin: 0; font-family: var(--font-display); font-size: var(--step-3); font-weight: 650; letter-spacing: -0.03em; font-variant-numeric: tabular-nums; }
.stats.inline { max-width: 560px; }
.contact-grid { display: grid; grid-template-columns: 5fr 6fr; gap: var(--space-8); align-items: start; }
.contact-list { list-style: none; padding: 0; margin: var(--space-5) 0 0; display: grid; gap: var(--space-3); }
.contact-list li { display: flex; align-items: center; gap: var(--space-3); }
.card-form, .inline-form { padding: var(--space-6); border: 1px solid var(--line); border-radius: var(--radius-lg); background: var(--bg); }
.band .card-form { background: var(--bg); }
.field { display: grid; gap: var(--space-2); margin-bottom: var(--space-4); }
.field label, legend { font-weight: 600; font-size: var(--step--1); }
.field-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 var(--space-4); }
input, select, textarea { width: 100%; min-height: 48px; padding: var(--space-3) var(--space-4); border-radius: var(--radius-sm); border: 1px solid var(--line); background: var(--bg); font-size: 16px; transition: border-color .16s var(--ease), box-shadow .16s var(--ease); }
textarea { resize: vertical; }
input:focus, select:focus, textarea:focus { outline: none; border-color: var(--accent-text); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 25%, transparent); }
[aria-invalid="true"] { border-color: #d14343; }
.field-row { display: flex; gap: var(--space-2); }
.field-row input { flex: 1; }
.form-error { color: ${dark ? '#ff8a8a' : '#b42318'}; min-height: 1.4em; margin: var(--space-3) 0 0; font-size: var(--step--1); }
.form-success { color: var(--accent-text); font-weight: 600; margin: var(--space-3) 0 0; }
.work-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-7) var(--space-5); }
.work[hidden] { display: none; }
.work-wide { grid-column: span 2; }
.work-open { display: block; width: 100%; padding: 0; border: 0; background: none; text-align: left; cursor: pointer; }
.work-open img { width: 100%; aspect-ratio: 4/3; object-fit: cover; border-radius: var(--radius); transition: transform .4s var(--ease); }
.work-wide .work-open img { aspect-ratio: 16/8; }
.work-open:hover img { transform: scale(1.01); }
.work-meta { display: flex; justify-content: space-between; align-items: baseline; gap: var(--space-3); margin-top: var(--space-3); }
.work-meta h3 { margin: 0; }
.modal { max-width: min(560px, calc(100vw - 32px)); width: 100%; border: 1px solid var(--line); border-radius: var(--radius-lg); padding: 0; background: var(--bg); color: var(--text); box-shadow: var(--shadow); }
.modal::backdrop { background: rgba(0,0,0,.5); }
.modal-inner { padding: var(--space-6); position: relative; }
.modal-close { position: absolute; top: var(--space-3); right: var(--space-3); }
.tabs [role="tablist"] { display: flex; flex-wrap: wrap; gap: var(--space-2); border-bottom: 1px solid var(--line); margin-bottom: var(--space-6); }
.tabs [role="tab"] { min-height: 48px; padding: 0 var(--space-4); border: 0; border-bottom: 2px solid transparent; background: none; cursor: pointer; color: var(--muted); font-weight: 600; margin-bottom: -1px; }
.tabs [role="tab"][aria-selected="true"] { color: var(--text); border-bottom-color: var(--accent); }
.tab-panel .ic { color: var(--accent-text); margin-bottom: var(--space-3); }
.menu-list { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--space-5); }
.menu-list li { display: grid; grid-template-columns: auto 1fr auto; gap: var(--space-3); align-items: baseline; }
.menu-list h3 { font-size: var(--step-1); margin: 0; }
.menu-list p { margin: 0; }
.dots { border-bottom: 1px dotted var(--line); transform: translateY(-6px); }
.gallery-grid { display: grid; grid-template-columns: 1.3fr 1fr 1fr; gap: var(--space-4); }
.gallery-grid figure { margin: 0; overflow: hidden; border-radius: var(--radius); aspect-ratio: 1/1; }
.gallery-grid img { width: 100%; height: 100%; object-fit: cover; }
.hours { margin: 0; display: grid; gap: var(--space-3); }
.hours div { display: flex; justify-content: space-between; gap: var(--space-4); padding-bottom: var(--space-3); border-bottom: 1px solid var(--line); }
.hours dd { margin: 0; font-variant-numeric: tabular-nums; }
.event-list { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--space-4); }
.event-list li { display: flex; gap: var(--space-4); align-items: start; padding: var(--space-5); border: 1px solid var(--line); border-radius: var(--radius); background: var(--surface); }
.event-list .ic { color: var(--accent-text); flex: none; }
.event-list h3 { margin-bottom: 2px; }
.event-list p { margin: 0; }
.table-wrap { overflow-x: auto; border: 1px solid var(--line); border-radius: var(--radius); }
.data-table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
.data-table th, .data-table td { padding: var(--space-3) var(--space-4); text-align: left; border-bottom: 1px solid var(--line); white-space: nowrap; }
.data-table tbody tr:last-child td { border-bottom: 0; }
.data-table th { font-size: var(--step--1); color: var(--muted); font-weight: 600; }
.data-table th button { all: unset; cursor: pointer; display: inline-flex; align-items: center; min-height: 40px; min-width: 44px; }
.data-table th button:focus-visible { outline: 2px solid var(--accent-text); }
.data-table .num { text-align: right; }
.status { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: var(--step--1); font-weight: 600; background: var(--surface-2); }
.status-paid { color: ${dark ? '#7ee2a8' : '#11703f'}; }
.status-overdue { color: ${dark ? '#ff9c9c' : '#b42318'}; }
.status-trial { color: var(--muted); }
.highlight-list { display: grid; gap: var(--space-8); }
.highlight { display: grid; grid-template-columns: auto 1fr; gap: var(--space-6); align-items: center; max-width: 860px; }
.highlight.flip { margin-left: auto; }
.highlight-ic { display: grid; place-items: center; width: 96px; height: 96px; border-radius: var(--radius-lg); background: var(--surface); color: var(--accent-text); }
.device { width: min(520px, 90%); margin: var(--space-6) auto 0; filter: drop-shadow(0 30px 40px rgba(0,0,0,.35)); }
.device [data-device-color] { transition: fill .3s var(--ease); }
.countdown { font-variant-numeric: tabular-nums; margin-top: var(--space-3); }
.spec-list { margin: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 var(--space-6); }
.spec-list div { display: flex; justify-content: space-between; gap: var(--space-4); padding-block: var(--space-4); border-bottom: 1px solid var(--line); }
.spec-list dt { color: var(--muted); }
.spec-list dd { margin: 0; font-weight: 600; text-align: right; }
.swatches { border: 0; padding: 0; margin: 0 0 var(--space-5); display: flex; flex-wrap: wrap; gap: var(--space-4); }
.swatches legend { margin-bottom: var(--space-3); }
.swatch { display: inline-flex; align-items: center; gap: var(--space-2); cursor: pointer; min-height: 44px; }
.swatch input { position: absolute; opacity: 0; width: 1px; height: 1px; }
.swatch span { width: 28px; height: 28px; border-radius: 50%; background: var(--sw); box-shadow: inset 0 0 0 1px rgba(127,127,127,.4); }
.swatch input:checked + span { box-shadow: 0 0 0 2px var(--bg), 0 0 0 4px var(--accent-text); }
.swatch input:focus-visible + span { outline: 2px solid var(--accent-text); outline-offset: 4px; }
.news-grid { display: grid; grid-template-columns: 1.5fr 1fr; gap: var(--space-8); }
.lead-story h1 { font-size: var(--step-4); }
.story-list { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--space-5); }
.story-list li { padding-bottom: var(--space-5); border-bottom: 1px solid var(--line); }
.story-list h2 { font-size: var(--step-1); }

/* dashboard app shell */
.app { display: grid; grid-template-columns: 248px 1fr; min-height: 100vh; }
.sidebar { position: sticky; top: 0; height: 100vh; padding: var(--space-5); border-right: 1px solid var(--line); background: var(--surface); }
.sidebar .wordmark { display: flex; margin-bottom: var(--space-6); }
.sidebar ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; }
.sidebar a { display: flex; align-items: center; gap: var(--space-3); min-height: 40px; padding: 0 var(--space-3); border-radius: var(--radius-sm); text-decoration: none; color: var(--muted); font-weight: 500; }
.sidebar a:hover, .sidebar a[aria-current] { background: var(--bg); color: var(--text); }
.app-main { min-width: 0; }
.app-header { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-4); padding: var(--space-5) var(--space-6); border-bottom: 1px solid var(--line); }
.app-header h1 { font-size: var(--step-2); margin: 0; margin-right: auto; animation: none; }
.app-content { padding: var(--space-6); display: grid; gap: var(--space-5); }
.app-content > p { margin: 0; }
.kpis { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--space-4); }
.kpi, .panel { padding: var(--space-5); border: 1px solid var(--line); border-radius: var(--radius); background: var(--surface); min-width: 0; }
.kpi h2 { font-family: var(--font-body); font-size: var(--step--1); color: var(--muted); font-weight: 500; letter-spacing: 0; margin-bottom: var(--space-2); }
.kpi-value { font-size: var(--step-2); font-weight: 650; margin: 0 0 var(--space-2); font-variant-numeric: tabular-nums; letter-spacing: -0.02em; }
.kpi-delta { display: flex; align-items: center; gap: 4px; margin: 0; font-size: var(--step--1); }
.kpi-delta.up { color: ${dark ? '#7ee2a8' : '#11703f'}; }
.kpi-delta.down { color: ${dark ? '#ff9c9c' : '#b42318'}; }
.panel-grid { display: grid; grid-template-columns: 2fr 1fr; gap: var(--space-4); }
.panel-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--space-3); margin-bottom: var(--space-4); }
.panel-head h2 { font-family: var(--font-body); font-size: var(--step-0); letter-spacing: 0; margin: 0; }
.chart { height: 260px; }
.chart svg { width: 100%; height: 100%; overflow: visible; }
.chart .grid line { stroke: var(--line); }
.chart .axis text { fill: var(--muted); font-size: 12px; }
.chart .area { fill: color-mix(in srgb, var(--accent) 16%, transparent); }
.chart .line { fill: none; stroke: var(--accent); stroke-width: 2.5; }
.chart .pt { fill: var(--bg); stroke: var(--accent); stroke-width: 2; }
.bars { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--space-3); }
.bars li { display: grid; grid-template-columns: 72px 1fr 40px; align-items: center; gap: var(--space-3); font-size: var(--step--1); }
.bar { height: 8px; border-radius: 4px; background: var(--surface-2); overflow: hidden; }
.bar i { display: block; height: 100%; background: var(--accent); border-radius: 4px; }
.bars .num { text-align: right; font-variant-numeric: tabular-nums; }
.search { display: flex; align-items: center; gap: var(--space-2); padding: 0 var(--space-3); border: 1px solid var(--line); border-radius: var(--radius-sm); background: var(--bg); }
.search input { border: 0; min-height: 40px; padding: 0; background: transparent; box-shadow: none; }
.empty { padding: var(--space-5); margin: 0; }

/* drawer */
.drawer { position: fixed; top: 0; right: 0; z-index: 60; width: min(420px, 100vw); height: 100dvh; display: flex; flex-direction: column; background: var(--bg); border-left: 1px solid var(--line); box-shadow: var(--shadow); transform: translateX(100%); visibility: hidden; transition: transform .24s var(--ease), visibility 0s .24s; }
.drawer.open { transform: none; visibility: visible; transition: transform .24s var(--ease); }
.drawer-head { display: flex; align-items: center; justify-content: space-between; padding: var(--space-4) var(--space-5); border-bottom: 1px solid var(--line); }
.drawer-head h2 { font-size: var(--step-1); margin: 0; }
.cart-lines { list-style: none; margin: 0; padding: var(--space-4) var(--space-5); display: grid; gap: var(--space-4); overflow-y: auto; }
.cart-lines li { display: grid; grid-template-columns: 1fr auto; gap: var(--space-2); align-items: center; }
.cart-lines .qty { display: inline-flex; align-items: center; gap: var(--space-2); }
.cart-lines .qty button { width: 32px; height: 32px; border-radius: 50%; border: 1px solid var(--line); background: none; cursor: pointer; }
.cart-empty { padding: 0 var(--space-5); }
.drawer-foot { margin-top: auto; padding: var(--space-5); border-top: 1px solid var(--line); }
.subtotal { display: flex; justify-content: space-between; font-size: var(--step-1); }
.scrim { position: fixed; inset: 0; z-index: 55; background: rgba(0,0,0,.4); }

/* footer */
.site-footer { border-top: 1px solid var(--line); padding-block: var(--space-8) var(--space-6); }
.footer-grid { display: flex; flex-wrap: wrap; justify-content: space-between; gap: var(--space-6); }
.footer-links { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: var(--space-3) var(--space-5); }
.footer-links a { color: var(--muted); text-decoration: none; }
.footer-links a:hover { color: var(--text); }
.footer-meta { margin-top: var(--space-7); font-size: var(--step--1); color: var(--muted); }
.footer-meta p { margin: 0 0 var(--space-2); }
.credits a { color: var(--muted); }

/* responsive: reconsidered, not shrunk */
@media (max-width: 1024px) {
  .product-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .feature-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .feature-wide { grid-row: auto; grid-column: 1 / -1; }
  .kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .panel-grid { grid-template-columns: 1fr; }
  .app { grid-template-columns: 1fr; }
  .sidebar { position: fixed; z-index: 50; left: 0; top: 0; width: 260px; transform: translateX(-100%); visibility: hidden; transition: transform .24s var(--ease), visibility 0s .24s; }
  .sidebar.open { transform: none; visibility: visible; transition: transform .24s var(--ease); }
  .app-header .nav-toggle { display: inline-grid; }
}
@media (max-width: 860px) {
  .section { padding-block: var(--space-8); }
  .nav-toggle { display: inline-grid; }
  .primary-nav { position: absolute; left: 0; right: 0; top: 100%; margin: 0; background: var(--bg); border-bottom: 1px solid var(--line); }
  .primary-nav ul { display: none; flex-direction: column; gap: 0; padding: var(--space-2) clamp(20px, 5vw, 48px) var(--space-4); }
  .primary-nav ul.open { display: flex; }
  .primary-nav a { display: flex; align-items: center; min-height: 48px; font-size: var(--step-1); color: var(--text); }
  .hide-sm { display: none; }
  .header-actions { margin-left: auto; }
  .hero-grid, .story-grid, .contact-grid, .news-grid, .hero-side, .mode-panel { grid-template-columns: 1fr; gap: var(--space-6); }
  .hero-editorial .hero-figure { order: -1; aspect-ratio: 4/3; }
  .quote-grid, .quote-grid.two, .steps, .plan-grid, .service-list { grid-template-columns: 1fr; }
  .plan-featured { order: -1; }
  .gallery-grid { grid-template-columns: 1fr 1fr; }
  .gallery-grid figure:first-child { grid-column: span 2; aspect-ratio: 16/10; }
  .spec-list { grid-template-columns: 1fr; }
}
@media (max-width: 600px) {
  .product-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-6) var(--space-3); }
  .product-buy { flex-direction: column; align-items: stretch; }
  .product-buy .btn { width: 100%; min-height: 44px; }
  .feature-grid, .work-grid, .kpis { grid-template-columns: 1fr; }
  .feature-wide, .work-wide { grid-column: auto; }
  .work-wide .work-open img { aspect-ratio: 4/3; }
  .mock-body { grid-template-columns: 1fr; }
  .mock-body aside { display: none; }
  .mock-cols { grid-template-columns: repeat(2, 1fr); }
  .mock-col:last-child { display: none; }
  .field-grid { grid-template-columns: 1fr; }
  .field-row { flex-direction: column; }
  .stats { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-3); }
  .highlight { grid-template-columns: 1fr; gap: var(--space-4); }
  .hero-image { min-height: 78svh; }
  .app-header { padding: var(--space-4); }
  .app-content { padding: var(--space-4); }
  .menu-list li { grid-template-columns: 1fr auto; }
  .menu-list .dots { display: none; }
  .chip, .segmented button { min-height: 44px; }
  .perk-row { justify-content: flex-start; }
}
${o.extraCss || ''}
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: .001ms !important; animation-iteration-count: 1 !important; transition-duration: .001ms !important; scroll-behavior: auto !important; }
}
`;
}

/* ---------- runtime shipped with every generated site (plain JS, no dependencies) ---------- */
export const RUNTIME_JS = `/* Interactions for this site. Every control here does something real. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var money = function (n) { return '$' + Number(n).toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }); };

  /* images: never leave a broken image on screen */
  function useFallback(img) { var f = img.getAttribute('data-fallback'); if (f && img.getAttribute('src') !== f) { img.removeAttribute('srcset'); img.src = f; } }
  $$('img[data-fallback]').forEach(function (img) {
    if (img.complete && img.naturalWidth === 0) useFallback(img);
    img.addEventListener('error', function () { useFallback(img); });
  });

  /* header: separate from content once the page scrolls */
  var header = $('[data-header]');
  if (header) { var onScroll = function () { header.classList.toggle('scrolled', window.scrollY > 8); }; onScroll(); window.addEventListener('scroll', onScroll, { passive: true }); }

  /* mobile navigation */
  var toggle = $('[data-nav-toggle]');
  var nav = $('[data-nav]');
  var sidebar = $('[data-sidebar]');
  if (toggle && nav) {
    var setOpen = function (open) {
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      nav.classList.toggle('open', open);
      if (sidebar) sidebar.classList.toggle('open', open);
    };
    toggle.addEventListener('click', function () { setOpen(toggle.getAttribute('aria-expanded') !== 'true'); });
    nav.addEventListener('click', function (e) { if (e.target.closest('a')) setOpen(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setOpen(false); });
  }

  /* filter + sort lists */
  var list = $('[data-list]');
  if (list) {
    var items = $$('[data-item]', list);
    var count = $('[data-result-count]');
    var noun = count ? count.textContent.replace(/^\\d+\\s*/, '').replace(/^(\\w+?)s?$/, '$1') : 'item';
    var current = '*';
    var apply = function () {
      var shown = 0;
      items.forEach(function (el) { var ok = current === '*' || el.getAttribute('data-category') === current; el.hidden = !ok; if (ok) shown++; });
      if (count) count.textContent = shown + ' ' + noun + (shown === 1 ? '' : 's');
    };
    $$('[data-filter]').forEach(function (b) {
      b.addEventListener('click', function () {
        current = b.getAttribute('data-filter');
        $$('[data-filter]').forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); });
        apply();
      });
    });
    var sort = $('[data-sort]');
    if (sort) sort.addEventListener('change', function () {
      var v = sort.value;
      items.slice().sort(function (a, b) {
        if (v === 'price-asc') return a.getAttribute('data-price') - b.getAttribute('data-price');
        if (v === 'price-desc') return b.getAttribute('data-price') - a.getAttribute('data-price');
        return a.getAttribute('data-order') - b.getAttribute('data-order');
      }).forEach(function (el) { list.appendChild(el); });
    });
  }

  /* cart */
  var drawer = $('[data-cart]');
  if (drawer) {
    var cart = [];
    var scrim = $('[data-scrim]');
    var lines = $('[data-cart-lines]');
    var lastFocus = null;
    var render = function () {
      var qty = cart.reduce(function (a, l) { return a + l.qty; }, 0);
      var sub = cart.reduce(function (a, l) { return a + l.qty * l.price; }, 0);
      $$('[data-cart-count]').forEach(function (c) { c.textContent = qty; if (qty) c.removeAttribute('data-zero'); else c.setAttribute('data-zero', ''); });
      $('[data-cart-subtotal]').textContent = money(sub);
      $('[data-cart-empty]').hidden = cart.length > 0;
      lines.innerHTML = '';
      cart.forEach(function (l) {
        var li = document.createElement('li');
        var name = document.createElement('div');
        name.innerHTML = '<strong></strong><br><span class="muted"></span>';
        name.querySelector('strong').textContent = l.name;
        name.querySelector('span').textContent = money(l.price);
        var q = document.createElement('div');
        q.className = 'qty';
        q.innerHTML = '<button type="button" aria-label="Remove one">−</button><span></span><button type="button" aria-label="Add one">+</button>';
        q.querySelector('span').textContent = l.qty;
        q.children[0].addEventListener('click', function () { l.qty--; if (l.qty <= 0) cart.splice(cart.indexOf(l), 1); render(); });
        q.children[2].addEventListener('click', function () { l.qty++; render(); });
        li.appendChild(name); li.appendChild(q); lines.appendChild(li);
      });
    };
    var open = function (o) {
      drawer.classList.toggle('open', o);
      drawer.setAttribute('aria-hidden', String(!o));
      if (o) { drawer.removeAttribute('inert'); lastFocus = document.activeElement; var c = $('[data-cart-close]'); if (c) c.focus(); }
      else { drawer.setAttribute('inert', ''); if (lastFocus) lastFocus.focus(); }
      if (scrim) scrim.hidden = !o;
    };
    $$('[data-add-to-cart]').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-id');
        var l = cart.filter(function (x) { return x.id === id; })[0];
        if (l) l.qty++; else cart.push({ id: id, name: b.getAttribute('data-name'), price: Number(b.getAttribute('data-price')), qty: 1 });
        render();
        var t = b.textContent; b.textContent = 'Added'; setTimeout(function () { b.textContent = t; }, 1200);
      });
    });
    $$('[data-cart-open]').forEach(function (b) { b.addEventListener('click', function () { open(true); }); });
    $('[data-cart-close]').addEventListener('click', function () { open(false); });
    if (scrim) scrim.addEventListener('click', function () { open(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && drawer.classList.contains('open')) open(false); });
    var co = $('[data-checkout]');
    if (co) co.addEventListener('click', function () { $('[data-checkout-note]').textContent = cart.length ? 'Checkout isn’t connected in this demo. Add a payment provider before launch.' : 'Add something to your bag first.'; });
    render();
  }

  /* billing toggle */
  $$('[data-billing]').forEach(function (b) {
    b.addEventListener('click', function () {
      var yearly = b.getAttribute('data-billing') === 'yearly';
      $$('[data-billing]').forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); });
      $$('[data-price-monthly]').forEach(function (e) { e.hidden = yearly; });
      $$('[data-price-yearly]').forEach(function (e) { e.hidden = !yearly; });
    });
  });

  /* tabs (WAI-ARIA pattern with arrow keys) */
  $$('[data-tabs]').forEach(function (root) {
    var tabs = $$('[role="tab"]', root);
    var select = function (t, focus) {
      tabs.forEach(function (o) { var on = o === t; o.setAttribute('aria-selected', String(on)); o.tabIndex = on ? 0 : -1; var p = document.getElementById(o.getAttribute('aria-controls')); if (p) p.hidden = !on; });
      if (focus) t.focus();
    };
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { select(t); });
      t.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); select(tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length], true); }
      });
    });
  });

  /* dialogs */
  $$('[data-modal-open]').forEach(function (b) {
    b.addEventListener('click', function () { var d = document.getElementById(b.getAttribute('data-modal-open')); if (d && d.showModal) d.showModal(); else if (d) d.setAttribute('open', ''); });
  });
  $$('dialog').forEach(function (d) {
    d.addEventListener('click', function (e) { if (e.target === d) d.close(); });
    $$('[data-modal-close]', d).forEach(function (c) { c.addEventListener('click', function () { d.close ? d.close() : d.removeAttribute('open'); }); });
  });

  /* forms: inline validation, first error focused, honest success */
  $$('form[data-validate]').forEach(function (f) {
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var err = $('[data-error]', f), ok = $('[data-success]', f), first = null, msg = '';
      $$('input, select, textarea', f).forEach(function (el) {
        var valid = el.checkValidity();
        el.setAttribute('aria-invalid', String(!valid));
        if (!valid && !first) {
          first = el;
          var lab = f.querySelector('label[for="' + el.id + '"]');
          var name = lab ? lab.textContent.trim() : (el.getAttribute('placeholder') || 'This field');
          msg = el.validity.valueMissing ? name + ' is required.' : el.validity.typeMismatch ? 'Enter a valid ' + (el.type === 'email' ? 'email address' : name.toLowerCase()) + '.' : el.validity.tooShort ? name + ' needs at least ' + el.minLength + ' characters.' : 'Check ' + name.toLowerCase() + '.';
        }
      });
      if (first) { if (err) err.textContent = msg; if (ok) ok.hidden = true; first.focus(); return; }
      if (err) err.textContent = '';
      if (ok) ok.hidden = false;
      f.reset();
    });
  });

  /* countdown */
  $$('[data-countdown]').forEach(function (el) {
    var end = Date.parse(el.getAttribute('data-countdown'));
    var tick = function () {
      var ms = end - Date.now();
      if (!(ms > 0)) { el.textContent = 'Shipping now'; return; }
      var d = Math.floor(ms / 864e5), h = Math.floor(ms % 864e5 / 36e5), m = Math.floor(ms % 36e5 / 6e4);
      el.textContent = 'Ships in ' + d + ' days, ' + h + ' hours, ' + m + ' minutes';
    };
    tick(); setInterval(tick, 30000);
  });

  /* product color picker */
  $$('input[data-color]').forEach(function (r) {
    r.addEventListener('change', function () { $$('[data-device-color]').forEach(function (s) { s.setAttribute('fill', r.getAttribute('data-color')); }); });
  });

  /* dashboard: range switching, chart, table sort + search */
  var dataEl = document.getElementById('chart-data');
  var chart = $('[data-chart]');
  if (dataEl && chart) {
    var series = JSON.parse(dataEl.textContent);
    var labels = { '7d': 'Last 7 days', '30d': 'Last 30 days', '90d': 'Last 90 days' };
    var draw = function (key) {
      var pts = series[key] || [];
      var W = 640, H = 240, pad = 32;
      var max = Math.max.apply(null, pts) * 1.1, min = Math.min.apply(null, pts) * 0.85;
      var x = function (i) { return pad + i * (W - pad * 2) / Math.max(1, pts.length - 1); };
      var y = function (v) { return H - pad - (v - min) / (max - min || 1) * (H - pad * 2); };
      var line = pts.map(function (v, i) { return (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1); }).join(' ');
      var grid = [0, 1, 2, 3].map(function (g) { var gy = pad + g * (H - pad * 2) / 3; var val = Math.round(max - g * (max - min) / 3); return '<line x1="' + pad + '" x2="' + (W - pad) + '" y1="' + gy + '" y2="' + gy + '"/><text x="0" y="' + (gy + 4) + '">' + val + 'k</text>'; }).join('');
      chart.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none"><g class="grid axis">' + grid + '</g><path class="area" d="' + line + ' L' + x(pts.length - 1) + ' ' + (H - pad) + ' L' + x(0) + ' ' + (H - pad) + ' Z"/><path class="line" d="' + line + '"/>' + pts.map(function (v, i) { return '<circle class="pt" r="3" cx="' + x(i).toFixed(1) + '" cy="' + y(v).toFixed(1) + '"><title>' + v + 'k</title></circle>'; }).join('') + '</svg>';
      chart.setAttribute('data-points', String(pts.length));
      var lab = $('[data-range-label]'); if (lab) lab.textContent = labels[key];
      var factor = { '7d': 0.24, '30d': 1, '90d': 2.9 }[key];
      $$('[data-kpi]').forEach(function (k) {
        var base = Number(k.getAttribute('data-base')), kind = k.getAttribute('data-kind');
        var v = kind === 'percent' ? base : base * (kind === 'currency' && k.getAttribute('data-kpi') === 'revenue' ? factor : (kind === 'currency' ? 1 : factor > 1 ? 1.06 : factor < 1 ? 0.97 : 1));
        k.textContent = kind === 'currency' ? money(Math.round(v * 100) / 100) : kind === 'percent' ? v + '%' : Math.round(v).toLocaleString('en-US');
      });
    };
    $$('[data-range]').forEach(function (b) {
      b.addEventListener('click', function () { $$('[data-range]').forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); }); draw(b.getAttribute('data-range')); });
    });
    draw('30d');
  }
  var table = $('[data-table]');
  if (table) {
    var body = table.tBodies[0];
    var dir = {};
    $$('[data-sort-col]', table).forEach(function (b) {
      b.addEventListener('click', function () {
        var col = Number(b.getAttribute('data-sort-col')), num = b.getAttribute('data-type') === 'num';
        dir[col] = !dir[col];
        var rows = Array.prototype.slice.call(body.rows);
        rows.sort(function (r1, r2) {
          var a = num ? Number(r1.cells[col].getAttribute('data-value')) : r1.cells[col].textContent;
          var c = num ? Number(r2.cells[col].getAttribute('data-value')) : r2.cells[col].textContent;
          return (num ? a - c : String(a).localeCompare(String(c))) * (dir[col] ? 1 : -1);
        }).forEach(function (r) { body.appendChild(r); });
        $$('th', table).forEach(function (th) { th.removeAttribute('aria-sort'); });
        b.closest('th').setAttribute('aria-sort', dir[col] ? 'ascending' : 'descending');
      });
    });
    var search = $('[data-table-search]');
    if (search) search.addEventListener('input', function () {
      var q = search.value.trim().toLowerCase(), shown = 0;
      Array.prototype.forEach.call(body.rows, function (r) { var ok = !q || r.textContent.toLowerCase().indexOf(q) >= 0; r.hidden = !ok; if (ok) shown++; });
      $('[data-table-empty]').hidden = shown > 0;
    });
  }

  /* ambient field for immersive heroes: static when motion is reduced */
  $$('canvas[data-field]').forEach(function (cv) {
    var ctx = cv.getContext('2d'); if (!ctx) return;
    var accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#fff';
    var dots = [], w, h, raf;
    var size = function () { var r = cv.getBoundingClientRect(); w = cv.width = Math.max(1, r.width); h = cv.height = Math.max(1, r.height); dots = Array.from({ length: Math.round(w * h / 9000) }, function () { return { x: Math.random() * w, y: Math.random() * h, r: Math.random() * 1.6 + 0.3, v: Math.random() * 0.25 + 0.05 }; }); };
    var frame = function () {
      ctx.clearRect(0, 0, w, h);
      var g = ctx.createRadialGradient(w * 0.7, h * 0.3, 0, w * 0.7, h * 0.3, Math.max(w, h) * 0.7);
      g.addColorStop(0, accent + '55'); g.addColorStop(1, 'transparent');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(255,255,255,.7)';
      dots.forEach(function (d) { ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, 6.283); ctx.fill(); if (!reduce) { d.y -= d.v; if (d.y < 0) d.y = h; } });
      if (!reduce && !document.hidden) raf = requestAnimationFrame(frame);
    };
    size(); frame();
    window.addEventListener('resize', function () { cancelAnimationFrame(raf); size(); frame(); });
    document.addEventListener('visibilitychange', function () { if (!document.hidden && !reduce) frame(); });
  });
})();
`;

/* ---------- interaction tests the checker runs in the rendered page ---------- */
export function interactionTests(plan) {
  const t = [];
  const add = (x) => t.push(x);
  if (plan.category !== 'dashboard') add({ name: 'Mobile menu opens and closes', viewport: 'mobile', steps: [{ click: '[data-nav-toggle]' }], expect: [{ attr: ['[data-nav-toggle]', 'aria-expanded', 'true'] }, { visible: '[data-nav] a' }] });
  else add({ name: 'Sidebar opens on small screens', viewport: 'mobile', steps: [{ click: '[data-nav-toggle]' }], expect: [{ visible: '[data-sidebar] a' }] });
  if (plan.category === 'ecommerce') {
    add({ name: 'Add to bag updates the count', steps: [{ click: '[data-add-to-cart]' }], expect: [{ text: ['[data-cart-count]', '1'] }] });
    add({ name: 'Bag opens with the item and subtotal', steps: [{ click: '[data-cart-open]' }], expect: [{ visible: '[data-cart] [data-cart-lines] li' }, { notText: ['[data-cart-subtotal]', '$0'] }] });
    add({ name: 'Category filter hides other items', steps: [{ key: 'Escape' }, { clickNth: ['[data-filter]', 1] }], expect: [{ filterConsistent: '[data-item]' }] });
    add({ name: 'Sort by price works', steps: [{ clickNth: ['[data-filter]', 0] }, { select: ['[data-sort]', 'price-asc'] }], expect: [{ sortedBy: ['[data-item]', 'data-price'] }] });
  }
  if (plan.category === 'saas') add({ name: 'Yearly billing changes prices', steps: [{ click: '[data-billing="yearly"]' }], expect: [{ visible: '[data-price-yearly]' }, { hidden: '[data-price-monthly]' }] });
  if (plan.category === 'portfolio') {
    add({ name: 'Project filter works', steps: [{ clickNth: ['[data-filter]', 1] }], expect: [{ filterConsistent: '[data-item]' }] });
    add({ name: 'Project details open in a dialog', steps: [{ clickNth: ['[data-filter]', 0] }, { click: '[data-modal-open]' }], expect: [{ open: 'dialog' }] });
  }
  if (plan.category === 'dashboard') {
    add({ name: 'Range switch redraws the chart', steps: [{ click: '[data-range="7d"]' }], expect: [{ attr: ['[data-chart]', 'data-points', '7'] }] });
    add({ name: 'Table search filters rows', steps: [{ type: ['[data-table-search]', 'Quarry'] }], expect: [{ countVisible: ['[data-table] tbody tr', 1] }] });
    add({ name: 'Table sorts by amount', steps: [{ type: ['[data-table-search]', ''] }, { click: '[data-sort-col="3"]' }], expect: [{ sortedBy: ['[data-table] tbody tr td.num', 'data-value'] }] });
  }
  if (plan.category === 'gaming' || plan.category === 'restaurant') add({ name: 'Tabs switch panels', steps: [{ clickNth: ['[role="tab"]', 1] }], expect: [{ visible: '#panel-1' }, { hidden: '#panel-0' }] });
  if (plan.category === 'launch') {
    add({ name: 'Color choice updates the product', steps: [{ clickNth: ['input[data-color]', 1] }], expect: [{ attrDiffers: ['[data-device-color]', 'fill', '__initial__'] }] });
    add({ name: 'Countdown shows a value', steps: [], expect: [{ textMatches: ['[data-countdown]', 'Ships in|Shipping now'] }] });
  }
  if (['ecommerce', 'business', 'gaming', 'restaurant', 'launch', 'news'].includes(plan.category)) add({ name: 'Form blocks an empty submit with a message', steps: [{ submit: 'form[data-validate]' }], expect: [{ textMatches: ['form[data-validate] [data-error]', '.+'] }] });
  return t;
}

/** A test only runs when the elements it uses are still on the page (sections can be removed by edits). */
export function testApplies(test, html) {
  const sels = [];
  const grab = (v) => { if (typeof v === 'string') sels.push(v); else if (Array.isArray(v) && typeof v[0] === 'string') sels.push(v[0]); };
  (test.steps || []).forEach((st) => Object.values(st).forEach(grab));
  (test.expect || []).forEach((ex) => Object.values(ex).forEach(grab));
  for (const sel of sels) {
    for (const m of sel.matchAll(/\[([a-z-]+)(?:="([^"]*)")?\]/g)) {
      if (!new RegExp('\\s' + m[1] + (m[2] != null ? '="' + m[2].replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '"' : '(?:[\\s=>/])')).test(html)) return false;
    }
    for (const m of sel.matchAll(/#([a-z0-9_-]+)/gi)) if (!html.includes('id="' + m[1] + '"')) return false;
  }
  return true;
}

/* ---------- assemble files ---------- */
export function buildSite(plan, content, images, opts) {
  const o = opts || {};
  const ctx = { plan, content, brand: o.brand || plan.brand, images: images || {}, assets: {}, credits: [] };
  let body = (BUILDERS[plan.category] || BUILDERS.business)(ctx);
  if (plan.customSections && plan.customSections.length) body = insertCustomSections(body, plan.customSections);
  if (plan.hiddenSections && plan.hiddenSections.length) body = removeSections(body, plan.hiddenSections);
  const d = plan.design;
  const title = ctx.brand + (plan.category === 'dashboard' ? ' · ' + content.tagline : ' · ' + content.tagline);
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(String(content.intro || content.tagline).slice(0, 155))}">
<meta name="theme-color" content="${d.palette.bg}">
${plan.logo === 'none' ? '' : '<link rel="icon" href="' + svgDataUrl(logoSvg(ctx.brand, d, plan.category, { favicon: true })) + '">'}
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?${d.font.css}&display=swap">
<link rel="stylesheet" href="styles.css">
</head>
<body>
<a class="skip-link" href="#main">Skip to content</a>
${body}
<script src="app.js" defer></script>
</body>
</html>
`;
  const files = { 'index.html': html, 'styles.css': buildCss(plan, o), 'app.js': RUNTIME_JS };
  Object.entries(ctx.assets).forEach(([k, v]) => { files[k] = v; });
  return { files, credits: ctx.credits, tests: interactionTests(plan).filter((t) => testApplies(t, html)), title };
}

const BRAND_ICONS = {"instagram":["Instagram","M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077"],"x":["X","M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z"],"tiktok":["TikTok","M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z"],"youtube":["YouTube","M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"],"facebook":["Facebook","M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z"],"linkedin":["LinkedIn","M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"],"github":["GitHub","M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"],"discord":["Discord","M20.317 4.3698a19.7913 19.7913 0 00-4.8851-1.5152.0741.0741 0 00-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 00-.0785-.037 19.7363 19.7363 0 00-4.8852 1.515.0699.0699 0 00-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 00.0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 00.0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 00-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 01-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 01.0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 01.0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 01-.0066.1276 12.2986 12.2986 0 01-1.873.8914.0766.0766 0 00-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 00.0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 00.0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 00-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1568 2.4189Z"],"twitch":["Twitch","M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z"],"steam":["Steam","M11.979 0C5.678 0 .511 4.86.022 11.037l6.432 2.658c.545-.371 1.203-.59 1.912-.59.063 0 .125.004.188.006l2.861-4.142V8.91c0-2.495 2.028-4.524 4.524-4.524 2.494 0 4.524 2.031 4.524 4.527s-2.03 4.525-4.524 4.525h-.105l-4.076 2.911c0 .052.004.105.004.159 0 1.875-1.515 3.396-3.39 3.396-1.635 0-3.016-1.173-3.331-2.727L.436 15.27C1.862 20.307 6.486 24 11.979 24c6.627 0 11.999-5.373 11.999-12S18.605 0 11.979 0zM7.54 18.21l-1.473-.61c.262.543.714.999 1.314 1.25 1.297.539 2.793-.076 3.332-1.375.263-.63.264-1.319.005-1.949s-.75-1.121-1.377-1.383c-.624-.26-1.29-.249-1.878-.03l1.523.63c.956.4 1.409 1.5 1.009 2.455-.397.957-1.497 1.41-2.454 1.012H7.54zm11.415-9.303c0-1.662-1.353-3.015-3.015-3.015-1.665 0-3.015 1.353-3.015 3.015 0 1.665 1.35 3.015 3.015 3.015 1.663 0 3.015-1.35 3.015-3.015zm-5.273-.005c0-1.252 1.013-2.266 2.265-2.266 1.249 0 2.266 1.014 2.266 2.266 0 1.251-1.017 2.265-2.266 2.265-1.253 0-2.265-1.014-2.265-2.265z"],"playstation":["PlayStation","M8.984 2.596v17.547l3.915 1.261V6.688c0-.69.304-1.151.794-.991.636.18.76.814.76 1.505v5.875c2.441 1.193 4.362-.002 4.362-3.152 0-3.237-1.126-4.675-4.438-5.827-1.307-.448-3.728-1.186-5.39-1.502zm4.656 16.241l6.296-2.275c.715-.258.826-.625.246-.818-.586-.192-1.637-.139-2.357.123l-4.205 1.5V14.98l.24-.085s1.201-.42 2.913-.615c1.696-.18 3.785.03 5.437.661 1.848.601 2.04 1.472 1.576 2.072-.465.6-1.622 1.036-1.622 1.036l-8.544 3.107V18.86zM1.807 18.6c-1.9-.545-2.214-1.668-1.352-2.32.801-.586 2.16-1.052 2.16-1.052l5.615-2.013v2.313L4.205 17c-.705.271-.825.632-.239.826.586.195 1.637.15 2.343-.12L8.247 17v2.074c-.12.03-.256.044-.39.073-1.939.331-3.996.196-6.038-.479z"],"nintendoswitch":["Nintendo Switch","M14.176 24h3.674c3.376 0 6.15-2.774 6.15-6.15V6.15C24 2.775 21.226 0 17.85 0H14.1c-.074 0-.15.074-.15.15v23.7c-.001.076.075.15.226.15zm4.574-13.199c1.351 0 2.399 1.125 2.399 2.398 0 1.352-1.125 2.4-2.399 2.4-1.35 0-2.4-1.049-2.4-2.4-.075-1.349 1.05-2.398 2.4-2.398zM11.4 0H6.15C2.775 0 0 2.775 0 6.15v11.7C0 21.226 2.775 24 6.15 24h5.25c.074 0 .15-.074.15-.149V.15c.001-.076-.075-.15-.15-.15zM9.676 22.051H6.15c-2.326 0-4.201-1.875-4.201-4.201V6.15c0-2.326 1.875-4.201 4.201-4.201H9.6l.076 20.102zM3.75 7.199c0 1.275.975 2.25 2.25 2.25s2.25-.975 2.25-2.25c0-1.273-.975-2.25-2.25-2.25s-2.25.977-2.25 2.25z"],"epicgames":["Epic Games","M3.537 0C2.165 0 1.66.506 1.66 1.879V18.44a4.262 4.262 0 00.02.433c.031.3.037.59.316.92.027.033.311.245.311.245.153.075.258.13.43.2l8.335 3.491c.433.199.614.276.928.27h.002c.314.006.495-.071.928-.27l8.335-3.492c.172-.07.277-.124.43-.2 0 0 .284-.211.311-.243.28-.33.285-.621.316-.92a4.261 4.261 0 00.02-.434V1.879c0-1.373-.506-1.88-1.878-1.88zm13.366 3.11h.68c1.138 0 1.688.553 1.688 1.696v1.88h-1.374v-1.8c0-.369-.17-.54-.523-.54h-.235c-.367 0-.537.17-.537.539v5.81c0 .369.17.54.537.54h.262c.353 0 .523-.171.523-.54V8.619h1.373v2.143c0 1.144-.562 1.71-1.7 1.71h-.694c-1.138 0-1.7-.566-1.7-1.71V4.82c0-1.144.562-1.709 1.7-1.709zm-12.186.08h3.114v1.274H6.117v2.603h1.648v1.275H6.117v2.774h1.74v1.275h-3.14zm3.816 0h2.198c1.138 0 1.7.564 1.7 1.708v2.445c0 1.144-.562 1.71-1.7 1.71h-.799v3.338h-1.4zm4.53 0h1.4v9.201h-1.4zm-3.13 1.235v3.392h.575c.354 0 .523-.171.523-.54V4.965c0-.368-.17-.54-.523-.54zm-3.74 10.147a1.708 1.708 0 01.591.108 1.745 1.745 0 01.49.299l-.452.546a1.247 1.247 0 00-.308-.195.91.91 0 00-.363-.068.658.658 0 00-.28.06.703.703 0 00-.224.163.783.783 0 00-.151.243.799.799 0 00-.056.299v.008a.852.852 0 00.056.31.7.7 0 00.157.245.736.736 0 00.238.16.774.774 0 00.303.058.79.79 0 00.445-.116v-.339h-.548v-.565H7.37v1.255a2.019 2.019 0 01-.524.307 1.789 1.789 0 01-.683.123 1.642 1.642 0 01-.602-.107 1.46 1.46 0 01-.478-.3 1.371 1.371 0 01-.318-.455 1.438 1.438 0 01-.115-.58v-.008a1.426 1.426 0 01.113-.57 1.449 1.449 0 01.312-.46 1.418 1.418 0 01.474-.309 1.58 1.58 0 01.598-.111 1.708 1.708 0 01.045 0zm11.963.008a2.006 2.006 0 01.612.094 1.61 1.61 0 01.507.277l-.386.546a1.562 1.562 0 00-.39-.205 1.178 1.178 0 00-.388-.07.347.347 0 00-.208.052.154.154 0 00-.07.127v.008a.158.158 0 00.022.084.198.198 0 00.076.066.831.831 0 00.147.06c.062.02.14.04.236.061a3.389 3.389 0 01.43.122 1.292 1.292 0 01.328.17.678.678 0 01.207.24.739.739 0 01.071.337v.008a.865.865 0 01-.081.382.82.82 0 01-.229.285 1.032 1.032 0 01-.353.18 1.606 1.606 0 01-.46.061 2.16 2.16 0 01-.71-.116 1.718 1.718 0 01-.593-.346l.43-.514c.277.223.578.335.9.335a.457.457 0 00.236-.05.157.157 0 00.082-.142v-.008a.15.15 0 00-.02-.077.204.204 0 00-.073-.066.753.753 0 00-.143-.062 2.45 2.45 0 00-.233-.062 5.036 5.036 0 01-.413-.113 1.26 1.26 0 01-.331-.16.72.72 0 01-.222-.243.73.73 0 01-.082-.36v-.008a.863.863 0 01.074-.359.794.794 0 01.214-.283 1.007 1.007 0 01.34-.185 1.423 1.423 0 01.448-.066 2.006 2.006 0 01.025 0zm-9.358.025h.742l1.183 2.81h-.825l-.203-.499H8.623l-.198.498h-.81zm2.197.02h.814l.663 1.08.663-1.08h.814v2.79h-.766v-1.602l-.711 1.091h-.016l-.707-1.083v1.593h-.754zm3.469 0h2.235v.658h-1.473v.422h1.334v.61h-1.334v.442h1.493v.658h-2.255zm-5.3.897l-.315.793h.624zm-1.145 5.19h8.014l-4.09 1.348z"],"visa":["Visa","M9.112 8.262L5.97 15.758H3.92L2.374 9.775c-.094-.368-.175-.503-.461-.658C1.447 8.864.677 8.627 0 8.479l.046-.217h3.3a.904.904 0 01.894.764l.817 4.338 2.018-5.102zm8.033 5.049c.008-1.979-2.736-2.088-2.717-2.972.006-.269.262-.555.822-.628a3.66 3.66 0 011.913.336l.34-1.59a5.207 5.207 0 00-1.814-.333c-1.917 0-3.266 1.02-3.278 2.479-.012 1.079.963 1.68 1.698 2.04.756.367 1.01.603 1.006.931-.005.504-.602.725-1.16.734-.975.015-1.54-.263-1.992-.473l-.351 1.642c.453.208 1.289.39 2.156.398 2.037 0 3.37-1.006 3.377-2.564m5.061 2.447H24l-1.565-7.496h-1.656a.883.883 0 00-.826.55l-2.909 6.946h2.036l.405-1.12h2.488zm-2.163-2.656l1.02-2.815.588 2.815zm-8.16-4.84l-1.603 7.496H8.34l1.605-7.496z"],"mastercard":["MasterCard","M11.343 18.031c.058.049.12.098.181.146-1.177.783-2.59 1.238-4.107 1.238C3.32 19.416 0 16.096 0 12c0-4.095 3.32-7.416 7.416-7.416 1.518 0 2.931.456 4.105 1.238-.06.051-.12.098-.165.15C9.6 7.489 8.595 9.688 8.595 12c0 2.311 1.001 4.51 2.748 6.031zm5.241-13.447c-1.52 0-2.931.456-4.105 1.238.06.051.12.098.165.15C14.4 7.489 15.405 9.688 15.405 12c0 2.31-1.001 4.507-2.748 6.031-.058.049-.12.098-.181.146 1.177.783 2.588 1.238 4.107 1.238C20.68 19.416 24 16.096 24 12c0-4.094-3.32-7.416-7.416-7.416zM12 6.174c-.096.075-.189.15-.28.231C10.156 7.764 9.169 9.765 9.169 12c0 2.236.987 4.236 2.551 5.595.09.08.185.158.28.232.096-.074.189-.152.28-.232 1.563-1.359 2.551-3.359 2.551-5.595 0-2.235-.987-4.236-2.551-5.595-.09-.08-.184-.156-.28-.231z"],"americanexpress":["American Express","M16.015 14.378c0-.32-.135-.496-.344-.622-.21-.12-.464-.135-.81-.135h-1.543v2.82h.675v-1.027h.72c.24 0 .39.024.478.125.12.13.104.38.104.55v.35h.66v-.555c-.002-.25-.017-.376-.108-.516-.06-.08-.18-.18-.33-.234l.02-.008c.18-.072.48-.297.48-.747zm-.87.407l-.028-.002c-.09.053-.195.058-.33.058h-.81v-.63h.824c.12 0 .24 0 .33.05.098.048.156.147.15.255 0 .12-.045.215-.134.27zM20.297 15.837H19v.6h1.304c.676 0 1.05-.278 1.05-.884 0-.28-.066-.448-.187-.582-.153-.133-.392-.193-.73-.207l-.376-.015c-.104 0-.18 0-.255-.03-.09-.03-.15-.105-.15-.21 0-.09.017-.166.09-.21.083-.046.177-.066.272-.06h1.23v-.602h-1.35c-.704 0-.958.437-.958.84 0 .9.776.855 1.407.87.104 0 .18.015.225.06.046.03.082.106.082.18 0 .077-.035.15-.08.18-.06.053-.15.07-.277.07zM0 0v10.096L.81 8.22h1.75l.225.464V8.22h2.043l.45 1.02.437-1.013h6.502c.295 0 .56.057.756.236v-.23h1.787v.23c.307-.17.686-.23 1.12-.23h2.606l.24.466v-.466h1.918l.254.465v-.466h1.858v3.948H20.87l-.36-.6v.585h-2.353l-.256-.63h-.583l-.27.614h-1.213c-.48 0-.84-.104-1.08-.24v.24h-2.89v-.884c0-.12-.03-.12-.105-.135h-.105v1.036H6.067v-.48l-.21.48H4.69l-.202-.48v.465H2.235l-.256-.624H1.4l-.256.624H0V24h23.786v-7.108c-.27.135-.613.18-.973.18H21.09v-.255c-.21.165-.57.255-.914.255H14.71v-.9c0-.12-.018-.12-.12-.12h-.075v1.022h-1.8v-1.066c-.298.136-.643.15-.928.136h-.214v.915h-2.18l-.54-.617-.57.6H4.742v-3.93h3.61l.518.602.554-.6h2.412c.28 0 .74.03.942.225v-.24h2.177c.202 0 .644.045.903.225v-.24h3.265v.24c.163-.164.508-.24.803-.24h1.89v.24c.194-.15.464-.24.84-.24h1.176V0H0zM21.156 14.955c.004.005.006.012.01.016.01.01.024.01.032.02l-.042-.035zM23.828 13.082h.065v.555h-.065zM23.865 15.03v-.005c-.03-.025-.046-.048-.075-.07-.15-.153-.39-.215-.764-.225l-.36-.012c-.12 0-.194-.007-.27-.03-.09-.03-.15-.105-.15-.21 0-.09.03-.16.09-.204.076-.045.15-.05.27-.05h1.223v-.588h-1.283c-.69 0-.96.437-.96.84 0 .9.78.855 1.41.87.104 0 .18.015.224.06.046.03.076.106.076.18 0 .07-.034.138-.09.18-.045.056-.136.07-.27.07h-1.288v.605h1.287c.42 0 .734-.118.9-.36h.03c.09-.134.135-.3.135-.523 0-.24-.045-.39-.135-.526zM18.597 14.208v-.583h-2.235V16.458h2.235v-.585h-1.57v-.57h1.533v-.584h-1.532v-.51M13.51 8.787h.685V11.6h-.684zM13.126 9.543l-.007.006c0-.314-.13-.5-.34-.624-.217-.125-.47-.135-.81-.135H10.43v2.82h.674v-1.034h.72c.24 0 .39.03.487.12.122.136.107.378.107.548v.354h.677v-.553c0-.25-.016-.375-.11-.516-.09-.107-.202-.19-.33-.237.172-.07.472-.3.472-.75zm-.855.396h-.015c-.09.054-.195.056-.33.056H11.1v-.623h.825c.12 0 .24.004.33.05.09.04.15.128.15.25s-.047.22-.134.266zM15.92 9.373h.632v-.6h-.644c-.464 0-.804.105-1.02.33-.286.3-.362.69-.362 1.11 0 .512.123.833.36 1.074.232.238.645.31.97.31h.78l.255-.627h1.39l.262.627h1.36v-2.11l1.272 2.11h.95l.002.002V8.786h-.684v1.963l-1.18-1.96h-1.02V11.4L18.11 8.744h-1.004l-.943 2.22h-.3c-.177 0-.362-.03-.468-.134-.125-.15-.186-.36-.186-.662 0-.285.08-.51.194-.63.133-.135.272-.165.516-.165zm1.668-.108l.464 1.118v.002h-.93l.466-1.12zM2.38 10.97l.254.628H4V9.393l.972 2.205h.584l.973-2.202.015 2.202h.69v-2.81H6.118l-.807 1.904-.876-1.905H3.343v2.663L2.205 8.787h-.997L.01 11.597h.72l.26-.626h1.39zm-.688-1.705l.46 1.118-.003.002h-.915l.457-1.12zM11.856 13.62H9.714l-.85.923-.825-.922H5.346v2.82H8l.855-.932.824.93h1.302v-.94h.838c.6 0 1.17-.164 1.17-.945l-.006-.003c0-.78-.598-.93-1.128-.93zM7.67 15.853l-.014-.002H6.02v-.557h1.47v-.574H6.02v-.51H7.7l.733.82-.764.824zm2.642.33l-1.03-1.147 1.03-1.108v2.253zm1.553-1.258h-.885v-.717h.885c.24 0 .42.098.42.344 0 .243-.15.372-.42.372zM9.967 9.373v-.586H7.73V11.6h2.237v-.58H8.4v-.564h1.527V9.88H8.4v-.507"],"applepay":["Apple Pay","M2.15 4.318a42.16 42.16 0 0 0-.454.003c-.15.005-.303.013-.452.04a1.44 1.44 0 0 0-1.06.772c-.07.138-.114.278-.14.43-.028.148-.037.3-.04.45A10.2 10.2 0 0 0 0 6.222v11.557c0 .07.002.138.003.207.004.15.013.303.04.452.027.15.072.291.142.429a1.436 1.436 0 0 0 .63.63c.138.07.278.115.43.142.148.027.3.036.45.04l.208.003h20.194l.207-.003c.15-.004.303-.013.452-.04.15-.027.291-.071.428-.141a1.432 1.432 0 0 0 .631-.631c.07-.138.115-.278.141-.43.027-.148.036-.3.04-.45.002-.07.003-.138.003-.208l.001-.246V6.221c0-.07-.002-.138-.004-.207a2.995 2.995 0 0 0-.04-.452 1.446 1.446 0 0 0-1.2-1.201 3.022 3.022 0 0 0-.452-.04 10.448 10.448 0 0 0-.453-.003zm0 .512h19.942c.066 0 .131.002.197.003.115.004.25.01.375.032.109.02.2.05.287.094a.927.927 0 0 1 .407.407.997.997 0 0 1 .094.288c.022.123.028.258.031.374.002.065.003.13.003.197v11.552c0 .065 0 .13-.003.196-.003.115-.009.25-.032.375a.927.927 0 0 1-.5.693 1.002 1.002 0 0 1-.286.094 2.598 2.598 0 0 1-.373.032l-.2.003H1.906c-.066 0-.133-.002-.196-.003a2.61 2.61 0 0 1-.375-.032c-.109-.02-.2-.05-.288-.094a.918.918 0 0 1-.406-.407 1.006 1.006 0 0 1-.094-.288 2.531 2.531 0 0 1-.032-.373 9.588 9.588 0 0 1-.002-.197V6.224c0-.065 0-.131.002-.197.004-.114.01-.248.032-.375.02-.108.05-.199.094-.287a.925.925 0 0 1 .407-.406 1.03 1.03 0 0 1 .287-.094c.125-.022.26-.029.375-.032.065-.002.131-.002.196-.003zm4.71 3.7c-.3.016-.668.199-.88.456-.191.22-.36.58-.316.918.338.03.675-.169.888-.418.205-.258.345-.603.308-.955zm2.207.42v5.493h.852v-1.877h1.18c1.078 0 1.835-.739 1.835-1.812 0-1.07-.742-1.805-1.808-1.805zm.852.719h.982c.739 0 1.161.396 1.161 1.089 0 .692-.422 1.092-1.164 1.092h-.979zm-3.154.3c-.45.01-.83.28-1.05.28-.235 0-.593-.264-.981-.257a1.446 1.446 0 0 0-1.23.747c-.527.908-.139 2.255.374 2.995.249.366.549.769.944.754.373-.014.52-.242.973-.242.454 0 .586.242.98.235.41-.007.667-.366.915-.733.286-.417.403-.82.41-.841-.007-.008-.79-.308-.797-1.209-.008-.754.615-1.113.644-1.135-.352-.52-.9-.578-1.09-.593a1.123 1.123 0 0 0-.092-.002zm8.204.397c-.99 0-1.606.533-1.652 1.256h.777c.072-.358.369-.586.845-.586.502 0 .803.266.803.711v.309l-1.097.064c-.951.054-1.488.484-1.488 1.184 0 .72.548 1.207 1.332 1.207.526 0 1.032-.281 1.264-.727h.019v.659h.788v-2.76c0-.803-.62-1.317-1.591-1.317zm1.94.072l1.446 4.009c0 .003-.073.24-.073.247-.125.41-.33.571-.711.571-.069 0-.206 0-.267-.015v.666c.06.011.267.019.335.019.83 0 1.226-.312 1.568-1.283l1.5-4.214h-.868l-1.012 3.259h-.015l-1.013-3.26zm-1.167 2.189v.316c0 .521-.45.917-1.024.917-.442 0-.731-.228-.731-.579 0-.342.278-.56.769-.593z"],"googlepay":["Google Pay","M3.963 7.235A3.963 3.963 0 00.422 9.419a3.963 3.963 0 000 3.559 3.963 3.963 0 003.541 2.184c1.07 0 1.97-.352 2.627-.957.748-.69 1.18-1.71 1.18-2.916a4.722 4.722 0 00-.07-.806H3.964v1.526h2.14a1.835 1.835 0 01-.79 1.205c-.356.241-.814.379-1.35.379-1.034 0-1.911-.697-2.225-1.636a2.375 2.375 0 010-1.517c.314-.94 1.191-1.636 2.225-1.636a2.152 2.152 0 011.52.594l1.132-1.13a3.808 3.808 0 00-2.652-1.033zm6.501.55v6.9h.886V11.89h1.465c.603 0 1.11-.196 1.522-.588a1.911 1.911 0 00.635-1.464 1.92 1.92 0 00-.635-1.456 2.125 2.125 0 00-1.522-.598zm2.427.85a1.156 1.156 0 01.823.365 1.176 1.176 0 010 1.686 1.171 1.171 0 01-.877.357H11.35V8.635h1.487a1.156 1.156 0 01.054 0zm4.124 1.175c-.842 0-1.477.308-1.907.925l.781.491c.288-.417.68-.626 1.175-.626a1.255 1.255 0 01.856.323 1.009 1.009 0 01.366.785v.202c-.34-.193-.774-.289-1.3-.289-.617 0-1.11.145-1.479.434-.37.288-.554.677-.554 1.165a1.476 1.476 0 00.525 1.156c.35.308.785.463 1.305.463.61 0 1.098-.27 1.465-.81h.038v.655h.848v-2.909c0-.61-.19-1.09-.568-1.44-.38-.35-.896-.525-1.551-.525zm2.263.154l1.946 4.422-1.098 2.38h.915L24 9.963h-.965l-1.368 3.391h-.02l-1.406-3.39zm-2.146 2.368c.494 0 .88.11 1.156.33 0 .372-.147.696-.44.973a1.413 1.413 0 01-.997.414 1.081 1.081 0 01-.69-.232.708.708 0 01-.293-.578c0-.257.12-.47.363-.647.24-.173.54-.26.9-.26Z"],"paypal":["PayPal","M7.016 19.198h-4.2a.562.562 0 0 1-.555-.65L5.093.584A.692.692 0 0 1 5.776 0h7.222c3.417 0 5.904 2.488 5.846 5.5-.006.25-.027.5-.066.747A6.794 6.794 0 0 1 12.071 12H8.743a.69.69 0 0 0-.682.583l-.325 2.056-.013.083-.692 4.39-.015.087zM19.79 6.142c-.01.087-.01.175-.023.261a7.76 7.76 0 0 1-7.695 6.598H9.007l-.283 1.795-.013.083-.692 4.39-.134.843-.014.088H6.86l-.497 3.15a.562.562 0 0 0 .555.65h3.612c.34 0 .63-.249.683-.585l.952-6.031a.692.692 0 0 1 .683-.584h2.126a6.793 6.793 0 0 0 6.707-5.752c.306-1.95-.466-3.744-1.89-4.906z"],"klarna":["Klarna","M4.592 2v20H0V2h4.592zm11.46 0c0 4.194-1.583 8.105-4.415 11.068l-.278.283L17.702 22h-5.668l-6.893-9.4 1.779-1.332c2.858-2.14 4.535-5.378 4.637-8.924L11.562 2h4.49zM21.5 17a2.5 2.5 0 110 5 2.5 2.5 0 010-5z"],"slack":["Slack","M5.042 15.165a2.528 2.528 0 0 1-2.52 2.523A2.528 2.528 0 0 1 0 15.165a2.527 2.527 0 0 1 2.522-2.52h2.52v2.52zM6.313 15.165a2.527 2.527 0 0 1 2.521-2.52 2.527 2.527 0 0 1 2.521 2.52v6.313A2.528 2.528 0 0 1 8.834 24a2.528 2.528 0 0 1-2.521-2.522v-6.313zM8.834 5.042a2.528 2.528 0 0 1-2.521-2.52A2.528 2.528 0 0 1 8.834 0a2.528 2.528 0 0 1 2.521 2.522v2.52H8.834zM8.834 6.313a2.528 2.528 0 0 1 2.521 2.521 2.528 2.528 0 0 1-2.521 2.521H2.522A2.528 2.528 0 0 1 0 8.834a2.528 2.528 0 0 1 2.522-2.521h6.312zM18.956 8.834a2.528 2.528 0 0 1 2.522-2.521A2.528 2.528 0 0 1 24 8.834a2.528 2.528 0 0 1-2.522 2.521h-2.522V8.834zM17.688 8.834a2.528 2.528 0 0 1-2.523 2.521 2.527 2.527 0 0 1-2.52-2.521V2.522A2.527 2.527 0 0 1 15.165 0a2.528 2.528 0 0 1 2.523 2.522v6.312zM15.165 18.956a2.528 2.528 0 0 1 2.523 2.522A2.528 2.528 0 0 1 15.165 24a2.527 2.527 0 0 1-2.52-2.522v-2.522h2.52zM15.165 17.688a2.527 2.527 0 0 1-2.52-2.523 2.526 2.526 0 0 1 2.52-2.52h6.313A2.527 2.527 0 0 1 24 15.165a2.528 2.528 0 0 1-2.522 2.523h-6.313z"],"notion":["Notion","M4.459 4.208c.746.606 1.026.56 2.428.466l13.215-.793c.28 0 .047-.28-.046-.326L17.86 1.968c-.42-.326-.981-.7-2.055-.607L3.01 2.295c-.466.046-.56.28-.374.466zm.793 3.08v13.904c0 .747.373 1.027 1.214.98l14.523-.84c.841-.046.935-.56.935-1.167V6.354c0-.606-.233-.933-.748-.887l-15.177.887c-.56.047-.747.327-.747.933zm14.337.745c.093.42 0 .84-.42.888l-.7.14v10.264c-.608.327-1.168.514-1.635.514-.748 0-.935-.234-1.495-.933l-4.577-7.186v6.952L12.21 19s0 .84-1.168.84l-3.222.186c-.093-.186 0-.653.327-.746l.84-.233V9.854L7.822 9.76c-.094-.42.14-1.026.793-1.073l3.456-.233 4.764 7.279v-6.44l-1.215-.139c-.093-.514.28-.887.747-.933zM1.936 1.035l13.31-.98c1.634-.14 2.055-.047 3.082.7l4.249 2.986c.7.513.934.653.934 1.213v16.378c0 1.026-.373 1.634-1.68 1.726l-15.458.934c-.98.047-1.448-.093-1.962-.747l-3.129-4.06c-.56-.747-.793-1.306-.793-1.96V2.667c0-.839.374-1.54 1.447-1.632z"],"figma":["Figma","M15.852 8.981h-4.588V0h4.588c2.476 0 4.49 2.014 4.49 4.49s-2.014 4.491-4.49 4.491zM12.735 7.51h3.117c1.665 0 3.019-1.355 3.019-3.019s-1.355-3.019-3.019-3.019h-3.117V7.51zm0 1.471H8.148c-2.476 0-4.49-2.014-4.49-4.49S5.672 0 8.148 0h4.588v8.981zm-4.587-7.51c-1.665 0-3.019 1.355-3.019 3.019s1.354 3.02 3.019 3.02h3.117V1.471H8.148zm4.587 15.019H8.148c-2.476 0-4.49-2.014-4.49-4.49s2.014-4.49 4.49-4.49h4.588v8.98zM8.148 8.981c-1.665 0-3.019 1.355-3.019 3.019s1.355 3.019 3.019 3.019h3.117V8.981H8.148zM8.172 24c-2.489 0-4.515-2.014-4.515-4.49s2.014-4.49 4.49-4.49h4.588v4.441c0 2.503-2.047 4.539-4.563 4.539zm-.024-7.51a3.023 3.023 0 0 0-3.019 3.019c0 1.665 1.365 3.019 3.044 3.019 1.705 0 3.093-1.376 3.093-3.068v-2.97H8.148zm7.704 0h-.098c-2.476 0-4.49-2.014-4.49-4.49s2.014-4.49 4.49-4.49h.098c2.476 0 4.49 2.014 4.49 4.49s-2.014 4.49-4.49 4.49zm-.097-7.509c-1.665 0-3.019 1.355-3.019 3.019s1.355 3.019 3.019 3.019h.098c1.665 0 3.019-1.355 3.019-3.019s-1.355-3.019-3.019-3.019h-.098z"],"googledrive":["Google Drive","M12.01 1.485c-2.082 0-3.754.02-3.743.047.01.02 1.708 3.001 3.774 6.62l3.76 6.574h3.76c2.081 0 3.753-.02 3.742-.047-.005-.02-1.708-3.001-3.775-6.62l-3.76-6.574zm-4.76 1.73a789.828 789.861 0 0 0-3.63 6.319L0 15.868l1.89 3.298 1.885 3.297 3.62-6.335 3.618-6.33-1.88-3.287C8.1 4.704 7.255 3.22 7.25 3.214zm2.259 12.653-.203.348c-.114.198-.96 1.672-1.88 3.287a423.93 423.948 0 0 1-1.698 2.97c-.01.026 3.24.042 7.222.042h7.244l1.796-3.157c.992-1.734 1.85-3.23 1.906-3.323l.104-.167h-7.249z"],"jira":["Jira","M11.571 11.513H0a5.218 5.218 0 0 0 5.232 5.215h2.13v2.057A5.215 5.215 0 0 0 12.575 24V12.518a1.005 1.005 0 0 0-1.005-1.005zm5.723-5.756H5.736a5.215 5.215 0 0 0 5.215 5.214h2.129v2.058a5.218 5.218 0 0 0 5.215 5.214V6.758a1.001 1.001 0 0 0-1.001-1.001zM23.013 0H11.455a5.215 5.215 0 0 0 5.215 5.215h2.129v2.057A5.215 5.215 0 0 0 24 12.483V1.005A1.001 1.001 0 0 0 23.013 0Z"],"linear":["Linear","M2.886 4.18A11.982 11.982 0 0 1 11.99 0C18.624 0 24 5.376 24 12.009c0 3.64-1.62 6.903-4.18 9.105L2.887 4.18ZM1.817 5.626l16.556 16.556c-.524.33-1.075.62-1.65.866L.951 7.277c.247-.575.537-1.126.866-1.65ZM.322 9.163l14.515 14.515c-.71.172-1.443.282-2.195.322L0 11.358a12 12 0 0 1 .322-2.195Zm-.17 4.862 9.823 9.824a12.02 12.02 0 0 1-9.824-9.824Z"],"zoom":["Zoom","M5.033 14.649H.743a.74.74 0 0 1-.686-.458.74.74 0 0 1 .16-.808L3.19 10.41H1.06A1.06 1.06 0 0 1 0 9.35h3.957c.301 0 .57.18.686.458a.74.74 0 0 1-.161.808L1.51 13.59h2.464c.585 0 1.06.475 1.06 1.06zM24 11.338c0-1.14-.927-2.066-2.066-2.066-.61 0-1.158.265-1.537.686a2.061 2.061 0 0 0-1.536-.686c-1.14 0-2.066.926-2.066 2.066v3.311a1.06 1.06 0 0 0 1.06-1.06v-2.251a1.004 1.004 0 0 1 2.013 0v2.251c0 .586.474 1.06 1.06 1.06v-3.311a1.004 1.004 0 0 1 2.012 0v2.251c0 .586.475 1.06 1.06 1.06zM16.265 12a2.728 2.728 0 1 1-5.457 0 2.728 2.728 0 0 1 5.457 0zm-1.06 0a1.669 1.669 0 1 0-3.338 0 1.669 1.669 0 0 0 3.338 0zm-4.82 0a2.728 2.728 0 1 1-5.458 0 2.728 2.728 0 0 1 5.457 0zm-1.06 0a1.669 1.669 0 1 0-3.338 0 1.669 1.669 0 0 0 3.338 0z"],"hubspot":["HubSpot","M18.164 7.93V5.084a2.198 2.198 0 001.267-1.978v-.067A2.2 2.2 0 0017.238.845h-.067a2.2 2.2 0 00-2.193 2.193v.067a2.196 2.196 0 001.252 1.973l.013.006v2.852a6.22 6.22 0 00-2.969 1.31l.012-.01-7.828-6.095A2.497 2.497 0 104.3 4.656l-.012.006 7.697 5.991a6.176 6.176 0 00-1.038 3.446c0 1.343.425 2.588 1.147 3.607l-.013-.02-2.342 2.343a1.968 1.968 0 00-.58-.095h-.002a2.033 2.033 0 102.033 2.033 1.978 1.978 0 00-.1-.595l.005.014 2.317-2.317a6.247 6.247 0 104.782-11.134l-.036-.005zm-.964 9.378a3.206 3.206 0 113.215-3.207v.002a3.206 3.206 0 01-3.207 3.207z"],"zapier":["Zapier","M4.157 0A4.151 4.151 0 0 0 0 4.161v15.678A4.151 4.151 0 0 0 4.157 24h15.682A4.152 4.152 0 0 0 24 19.839V4.161A4.152 4.152 0 0 0 19.839 0H4.157Zm10.61 8.761h.03a.577.577 0 0 1 .23.038.585.585 0 0 1 .201.124.63.63 0 0 1 .162.431.612.612 0 0 1-.162.435.58.58 0 0 1-.201.128.58.58 0 0 1-.23.042.529.529 0 0 1-.235-.042.585.585 0 0 1-.332-.328.559.559 0 0 1-.038-.235.613.613 0 0 1 .17-.431.59.59 0 0 1 .405-.162Zm2.853 1.572c.03.004.061.004.095.004.325-.011.646.064.937.219.238.144.431.355.552.609.128.279.189.582.185.888v.193a2 2 0 0 1 0 .219h-2.498c.003.227.075.45.204.642a.78.78 0 0 0 .646.265.714.714 0 0 0 .484-.136.642.642 0 0 0 .23-.318l.915.257a1.398 1.398 0 0 1-.28.537c-.14.159-.321.284-.521.355a2.234 2.234 0 0 1-.836.136 1.923 1.923 0 0 1-1.001-.245 1.618 1.618 0 0 1-.665-.703 2.221 2.221 0 0 1-.227-1.036 1.95 1.95 0 0 1 .48-1.398 1.9 1.9 0 0 1 1.3-.488Zm-9.607.023c.162.004.325.026.48.079.207.065.4.174.563.314.26.302.393.692.366 1.088v2.276H8.53l-.109-.711h-.065c-.064.163-.155.31-.272.439a1.122 1.122 0 0 1-.374.264 1.023 1.023 0 0 1-.453.083 1.334 1.334 0 0 1-.866-.264.965.965 0 0 1-.329-.801.993.993 0 0 1 .076-.431 1.02 1.02 0 0 1 .242-.363 1.478 1.478 0 0 1 1.043-.303h.952v-.181a.696.696 0 0 0-.136-.454.553.553 0 0 0-.438-.154.695.695 0 0 0-.378.086.48.48 0 0 0-.193.254l-.99-.144a1.26 1.26 0 0 1 .257-.563c.14-.174.321-.302.533-.378.261-.091.54-.136.82-.129.053-.003.106-.007.163-.007Zm4.384.007c.174 0 .347.038.506.114.182.083.34.211.458.374.257.423.377.911.351 1.406a2.53 2.53 0 0 1-.355 1.448 1.148 1.148 0 0 1-1.009.517c-.204 0-.401-.045-.582-.136a1.052 1.052 0 0 1-.48-.457 1.298 1.298 0 0 1-.114-.234h-.045l.004 1.784h-1.059v-4.713h.904l.117.805h.057c.068-.208.177-.401.328-.56a1.129 1.129 0 0 1 .843-.344h.076v-.004Zm7.559.084h.903l.113.805h.053a1.37 1.37 0 0 1 .235-.484.813.813 0 0 1 .313-.242.82.82 0 0 1 .39-.076h.234v1.051h-.401a.662.662 0 0 0-.313.008.623.623 0 0 0-.272.155.663.663 0 0 0-.174.26.683.683 0 0 0-.027.314v1.875h-1.054v-3.666Zm-17.515.003h3.262v.896L3.73 13.104l.034.113h1.973l.042.9H2.4v-.9l1.931-1.754-.045-.117H2.441v-.896Zm11.815 0h1.055v3.659h-1.055V10.45Zm3.443.684.019.016a.69.69 0 0 0-.351.045.756.756 0 0 0-.287.204c-.11.155-.174.336-.189.522h1.545c-.034-.526-.257-.787-.74-.787h.003Zm-5.718.163c-.026 0-.057 0-.083.004a.78.78 0 0 0-.31.053.746.746 0 0 0-.257.189 1.016 1.016 0 0 0-.204.695v.064c-.015.257.057.507.204.711a.634.634 0 0 0 .253.196.638.638 0 0 0 .314.061.644.644 0 0 0 .578-.265c.14-.223.204-.48.189-.74a1.216 1.216 0 0 0-.181-.711.677.677 0 0 0-.503-.257Zm-4.509 1.266a.464.464 0 0 0-.268.102.373.373 0 0 0-.114.276c0 .053.008.106.027.155a.375.375 0 0 0 .087.132.576.576 0 0 0 .397.11v.004a.863.863 0 0 0 .563-.182.573.573 0 0 0 .211-.457v-.14h-.903Z"],"googlecalendar":["Google Calendar","M18.316 5.684H24v12.632h-5.684V5.684zM5.684 24h12.632v-5.684H5.684V24zM18.316 5.684V0H1.895A1.894 1.894 0 0 0 0 1.895v16.421h5.684V5.684h12.632zm-7.207 6.25v-.065c.272-.144.5-.349.687-.617s.279-.595.279-.982c0-.379-.099-.72-.3-1.025a2.05 2.05 0 0 0-.832-.714 2.703 2.703 0 0 0-1.197-.257c-.6 0-1.094.156-1.481.467-.386.311-.65.671-.793 1.078l1.085.452c.086-.249.224-.461.413-.633.189-.172.445-.257.767-.257.33 0 .602.088.816.264a.86.86 0 0 1 .322.703c0 .33-.12.589-.36.778-.24.19-.535.284-.886.284h-.567v1.085h.633c.407 0 .748.109 1.02.327.272.218.407.499.407.843 0 .336-.129.614-.387.832s-.565.327-.924.327c-.351 0-.651-.103-.897-.311-.248-.208-.422-.502-.521-.881l-1.096.452c.178.616.505 1.082.977 1.401.472.319.984.478 1.538.477a2.84 2.84 0 0 0 1.293-.291c.382-.193.684-.458.902-.794.218-.336.327-.72.327-1.149 0-.429-.115-.797-.344-1.105a2.067 2.067 0 0 0-.881-.689zm2.093-1.931l.602.913L15 10.045v5.744h1.187V8.446h-.827l-2.158 1.557zM22.105 0h-3.289v5.184H24V1.895A1.894 1.894 0 0 0 22.105 0zm-3.289 23.5l4.684-4.684h-4.684V23.5zM0 22.105C0 23.152.848 24 1.895 24h3.289v-5.184H0v3.289z"],"pinterest":["Pinterest","M12.017 0C5.396 0 .029 5.367.029 11.987c0 5.079 3.158 9.417 7.618 11.162-.105-.949-.199-2.403.041-3.439.219-.937 1.406-5.957 1.406-5.957s-.359-.72-.359-1.781c0-1.663.967-2.911 2.168-2.911 1.024 0 1.518.769 1.518 1.688 0 1.029-.653 2.567-.992 3.992-.285 1.193.6 2.165 1.775 2.165 2.128 0 3.768-2.245 3.768-5.487 0-2.861-2.063-4.869-5.008-4.869-3.41 0-5.409 2.562-5.409 5.199 0 1.033.394 2.143.889 2.741.099.12.112.225.085.345-.09.375-.293 1.199-.334 1.363-.053.225-.172.271-.401.165-1.495-.69-2.433-2.878-2.433-4.646 0-3.776 2.748-7.252 7.92-7.252 4.158 0 7.392 2.967 7.392 6.923 0 4.135-2.607 7.462-6.233 7.462-1.214 0-2.354-.629-2.758-1.379l-.749 2.848c-.269 1.045-1.004 2.352-1.498 3.146 1.123.345 2.306.535 3.55.535 6.607 0 11.985-5.365 11.985-11.987C23.97 5.39 18.592.026 11.985.026L12.017 0z"],"spotify":["Spotify","M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z"],"threads":["Threads","M12.186 24h-.007c-3.581-.024-6.334-1.205-8.184-3.509C2.35 18.44 1.5 15.586 1.472 12.01v-.017c.03-3.579.879-6.43 2.525-8.482C5.845 1.205 8.6.024 12.18 0h.014c2.746.02 5.043.725 6.826 2.098 1.677 1.29 2.858 3.13 3.509 5.467l-2.04.569c-1.104-3.96-3.898-5.984-8.304-6.015-2.91.022-5.11.936-6.54 2.717C4.307 6.504 3.616 8.914 3.589 12c.027 3.086.718 5.496 2.057 7.164 1.43 1.783 3.631 2.698 6.54 2.717 2.623-.02 4.358-.631 5.8-2.045 1.647-1.613 1.618-3.593 1.09-4.798-.31-.71-.873-1.3-1.634-1.75-.192 1.352-.622 2.446-1.284 3.272-.886 1.102-2.14 1.704-3.73 1.79-1.202.065-2.361-.218-3.259-.801-1.063-.689-1.685-1.74-1.752-2.964-.065-1.19.408-2.285 1.33-3.082.88-.76 2.119-1.207 3.583-1.291a13.853 13.853 0 0 1 3.02.142c-.126-.742-.375-1.332-.75-1.757-.513-.586-1.308-.883-2.359-.89h-.029c-.844 0-1.992.232-2.721 1.32L7.734 7.847c.98-1.454 2.568-2.256 4.478-2.256h.044c3.194.02 5.097 1.975 5.287 5.388.108.046.216.094.321.142 1.49.7 2.58 1.761 3.154 3.07.797 1.82.871 4.79-1.548 7.158-1.85 1.81-4.094 2.628-7.277 2.65Zm1.003-11.69c-.242 0-.487.007-.739.021-1.836.103-2.98.946-2.916 2.143.067 1.256 1.452 1.839 2.784 1.767 1.224-.065 2.818-.543 3.086-3.71a10.5 10.5 0 0 0-2.215-.221z"],"yelp":["Yelp","m7.6885 15.1415-3.6715.8483c-.3769.0871-.755.183-1.1452.155-.2611-.0188-.5122-.0414-.7606-.213a1.179 1.179 0 0 1-.331-.3594c-.3486-.5519-.3656-1.3661-.3697-2.0004a6.2874 6.2874 0 0 1 .3314-2.0642 1.857 1.857 0 0 1 .1073-.2474 2.3426 2.3426 0 0 1 .1255-.2165 2.4572 2.4572 0 0 1 .1563-.1975 1.1736 1.1736 0 0 1 .399-.2831 1.082 1.082 0 0 1 .4592-.0837c.2355.0016.5139.052.91.1734.0555.0191.1237.0382.1856.0572.3277.1013.7048.2404 1.1499.3987.6863.2404 1.3663.487 2.0463.7397l1.2117.4423c.2217.0807.4363.18.6412.297.174.0984.3273.2298.4512.387a1.217 1.217 0 0 1 .192.4309 1.2205 1.2205 0 0 1-.872 1.4522c-.0468.0151-.0852.0239-.1085.0293l-1.105.2553-.0031-.001zM18.8208 7.565a1.8506 1.8506 0 0 0-.2042-.1754 2.4082 2.4082 0 0 0-.2077-.1394 2.3607 2.3607 0 0 0-.2269-.109 1.1705 1.1705 0 0 0-.482-.0796 1.0862 1.0862 0 0 0-.4498.1263c-.2107.1048-.4388.2732-.742.5551-.042.0417-.0947.0886-.142.133-.2502.2351-.5286.5252-.8599.863a114.6363 114.6363 0 0 0-1.5166 1.5629l-.8962.9293a4.1897 4.1897 0 0 0-.4466.5483 1.541 1.541 0 0 0-.2364.5459 1.2199 1.2199 0 0 0 .0107.4518l.0046.02a1.218 1.218 0 0 0 1.4184.923 1.162 1.162 0 0 0 .1105-.0213l4.7781-1.104c.3766-.087.7587-.1667 1.097-.3631.2269-.1316.4428-.262.5909-.5252a1.1793 1.1793 0 0 0 .1405-.4683c.0733-.6512-.2668-1.3908-.5403-1.963a6.2792 6.2792 0 0 0-1.2001-1.7103zM8.9703.0754a8.6724 8.6724 0 0 0-.83.1564c-.2754.066-.548.1383-.8146.2236-.868.2844-2.0884.8063-2.295 1.8065-.1165.5655.1595 1.1439.3737 1.66.2595.6254.614 1.1889.9373 1.7777.8543 1.5545 1.7245 3.0993 2.5922 4.6457.259.4617.5416 1.0464 1.043 1.2856a1.058 1.058 0 0 0 .1013.0383c.2248.0851.4699.1016.7041.0471a4.3015 4.3015 0 0 0 .0418-.0097 1.2136 1.2136 0 0 0 .5658-.3397 1.1033 1.1033 0 0 0 .079-.0822c.3463-.435.3454-1.0833.3764-1.6134.1042-1.771.2139-3.5423.3009-5.3142.0332-.6712.1055-1.3333.0655-2.0096-.0328-.5579-.0368-1.1984-.3891-1.6563-.6218-.8073-1.9476-.741-2.8523-.6158zm2.084 15.9505a1.1053 1.1053 0 0 0-1.2306-.4145 1.1398 1.1398 0 0 0-.1526.0633 1.4806 1.4806 0 0 0-.2171.1354c-.1992.1475-.3668.3392-.5196.5315-.0386.049-.074.1143-.12.1562l-.7686 1.0573a113.9168 113.9168 0 0 0-1.2913 1.789c-.278.3895-.5184.7184-.7083 1.0094-.036.0547-.0734.116-.1075.1647-.2277.3522-.3566.6092-.4228.8381a1.0945 1.0945 0 0 0-.046.4721c.0211.1655.0768.3246.1635.467.046.0715.0957.1406.1487.207a2.334 2.334 0 0 0 .1754.1825 1.843 1.843 0 0 0 .2108.1732c.5304.369 1.1112.6342 1.722.8391a6.0958 6.0958 0 0 0 1.5716.3004c.091.0046.1821.0025.2728-.006a2.3878 2.3878 0 0 0 .2506-.0351 2.3862 2.3862 0 0 0 .2447-.071 1.1927 1.1927 0 0 0 .4175-.2658c.1127-.113.1994-.249.2541-.3989.0889-.2214.1473-.5026.1857-.92.0034-.0593.0118-.1305.0177-.1958.0304-.3463.0443-.7531.0666-1.2315.0375-.7357.067-1.4681.0903-2.2026 0 0 .0495-1.3053.0494-1.306.0113-.3008.002-.6342-.0814-.9336a1.396 1.396 0 0 0-.1756-.4054zm8.6754 2.0439c-.1605-.176-.3878-.3514-.7462-.5682-.0518-.0288-.1124-.0674-.1684-.1009-.2985-.1795-.658-.3684-1.078-.5965a120.7615 120.7615 0 0 0-1.9427-1.042l-1.1515-.6107c-.0597-.0175-.1203-.0607-.1766-.0878-.2212-.1058-.4558-.2045-.6992-.2498a1.4915 1.4915 0 0 0-.2545-.0265 1.1527 1.1527 0 0 0-.1648.01 1.1077 1.1077 0 0 0-.9227.9133 1.4186 1.4186 0 0 0 .0159.439c.0563.3065.1932.6096.3346.875l.615 1.1526c.3422.65.6884 1.2963 1.0435 1.9406.229.4202.4196.7799.5982 1.078.0338.056.0721.1163.1011.1682.2173.3584.392.584.569.7458.1146.1107.252.195.4026.247.1583.0525.326.071.4919.0546a2.368 2.368 0 0 0 .251-.0435c.0817-.022.1622-.048.241-.0784a1.863 1.863 0 0 0 .2475-.1143 6.1018 6.1018 0 0 0 1.2818-.9597c.4596-.4522.8659-.9454 1.182-1.51.044-.08.0819-.163.1138-.2483a2.49 2.49 0 0 0 .0773-.2411c.0186-.083.033-.1669.0429-.2513a1.188 1.188 0 0 0-.0565-.491 1.0933 1.0933 0 0 0-.248-.4041zm2.86 3.742a.8523.8523 0 0 1-.111.4236c-.074.132-.178.2377-.3115.3172a.8428.8428 0 0 1-.4385.119.847.847 0 0 1-.4373-.1179.8526.8526 0 0 1-.3125-.3171.8548.8548 0 0 1-.111-.4248c0-.1526.038-.2958.1143-.4294a.8405.8405 0 0 1 .315-.3159.849.849 0 0 1 .4315-.1156.8514.8514 0 0 1 .4294.1144.84.84 0 0 1 .316.3148.8494.8494 0 0 1 .1156.4317zm-.1202 0c0-.1328-.0332-.256-.0996-.3698s-.1564-.2038-.2702-.2702a.7125.7125 0 0 0-.371-.1007.7204.7204 0 0 0-.3698.0996.7487.7487 0 0 0-.2713.2702.7181.7181 0 0 0-.0996.3709c0 .132.0332.2557.0996.371a.7355.7355 0 0 0 .2713.2713.7354.7354 0 0 0 .3698.0985.7205.7205 0 0 0 .3698-.0996.7423.7423 0 0 0 .2702-.2691.7186.7186 0 0 0 .1008-.3721zm-.577.0584.2724.4522h-.1922l-.237-.4052h-.1546v.4052h-.1695v-1.02h.2988c.1268 0 .2195.0247.2783.0744.0595.0496.0892.1252.0892.2267a.2785.2785 0 0 1-.0492.1625c-.032.0466-.0775.0813-.1362.1042zm-.0412-.1408a.1532.1532 0 0 0 .056-.1214c0-.0573-.0164-.0981-.0491-.1225-.0329-.0251-.0847-.0377-.1557-.0377h-.1214v.3285h.1237c.061 0 .1098-.0157.1465-.047z"],"tripadvisor":["Tripadvisor","M12.006 4.295c-2.67 0-5.338.784-7.645 2.353H0l1.963 2.135a5.997 5.997 0 0 0 4.04 10.43 5.976 5.976 0 0 0 4.075-1.6L12 19.705l1.922-2.09a5.972 5.972 0 0 0 4.072 1.598 6 6 0 0 0 6-5.998 5.982 5.982 0 0 0-1.957-4.432L24 6.648h-4.35a13.573 13.573 0 0 0-7.644-2.353zM12 6.255c1.531 0 3.063.303 4.504.903C13.943 8.138 12 10.43 12 13.1c0-2.671-1.942-4.962-4.504-5.942A11.72 11.72 0 0 1 12 6.256zM6.002 9.157a4.059 4.059 0 1 1 0 8.118 4.059 4.059 0 0 1 0-8.118zm11.992.002a4.057 4.057 0 1 1 .003 8.115 4.057 4.057 0 0 1-.003-8.115zm-11.992 1.93a2.128 2.128 0 0 0 0 4.256 2.128 2.128 0 0 0 0-4.256zm11.992 0a2.128 2.128 0 0 0 0 4.256 2.128 2.128 0 0 0 0-4.256z"],"ubereats":["Uber Eats","M0 2.8645v4.9972c0 1.8834 1.3315 3.1297 3.0835 3.1297a2.9652 2.9652 0 0 0 2.1502-.876v.7425H6.445V2.8645H5.223v4.9339c0 1.2642-.8696 2.1198-1.9954 2.122-1.1386-.0023-1.997-.834-1.997-2.122V2.8645zm7.3625 0v7.9934h1.163v-.7318a2.9915 2.9915 0 0 0 2.1177.876c1.714.048 3.1295-1.3283 3.1295-3.0429s-1.4155-3.091-3.1295-3.0429a2.9674 2.9674 0 0 0-2.107.876V2.8645zm9.8857 2.0561c-1.6752-.0074-3.0369 1.3492-3.0356 3.0245 0 1.7366 1.3732 3.0373 3.1537 3.0373a3.123 3.123 0 0 0 2.5578-1.2438l-.8495-.6177a2.0498 2.0498 0 0 1-1.7083.8585c-.9763.0126-1.8147-.6915-1.971-1.6553h4.818v-.379c0-1.734-1.254-3.0238-2.9638-3.0245zm6.1632.0667a1.5943 1.5943 0 0 0-1.376.7657v-.7186h-1.163v5.8235h1.1741V7.5465c0-.9023.5581-1.4847 1.3268-1.4847h.4949V4.9886c-.1576.0013-.3186-.0009-.4568-.0013zm-6.2034.944a1.844 1.844 0 0 1 1.8337 1.486H15.424a1.844 1.844 0 0 1 1.784-1.486zm-6.6589.0056c1.1223-.0084 2.0365.8992 2.0364 2.0215-.0026 1.1203-.914 2.0258-2.0343 2.021a2.0151 2.0151 0 0 1-1.4159-.5987A2.0152 2.0152 0 0 1 8.55 7.9592a2.0152 2.0152 0 0 1 .5838-1.422 2.0152 2.0152 0 0 1 1.4153-.6003zM0 12.9864v7.9716h5.7222v-1.3666H1.5458v-1.971h4.0647v-1.314H1.5458v-1.9556h4.1764v-1.3644zm14.5608.4097v1.6861h-1.1519v1.338h1.1545v3.143c0 .7927.5712 1.4209 1.6005 1.4209h1.6425L17.8 19.646h-1.1412c-.3482 0-.5714-.1509-.5714-.464v-2.7683H17.8v-1.3316h-1.7062v-1.686zm-5.2974 1.5275c-1.7348-.0103-3.141 1.4035-3.1214 3.1382.0196 1.7346 1.4575 3.1163 3.1915 3.0668a2.9915 2.9915 0 0 0 1.912-.6655v.532h1.5175v-5.9129h-1.509v.5257a3.0047 3.0047 0 0 0-1.9205-.6835c-.0244-.0007-.0492-.0006-.0701-.0008zm11.771.0077c-1.5855 0-2.7002.6437-2.7002 1.8854 0 .8607.6132 1.4213 1.936 1.695l1.4478.3286c.5694.1095.7224.2585.7224.4906 0 .3701-.438.6022-1.1279.6022-.876 0-1.3774-.1907-1.5723-.8477h-1.533c.219 1.2307 1.1563 2.05 3.0484 2.05h.0022c1.752 0 2.7422-.819 2.7422-1.9534 0-.8059-.5847-1.4084-1.8089-1.6668l-1.2943-.2605c-.7511-.1358-.988-.2738-.988-.5454 0-.357.3616-.5757 1.0295-.5757.7227 0 1.2527.1925 1.406.8473h1.5175c-.0854-1.2286-.9899-2.0497-2.8273-2.0497zM9.467 16.1815c1.0092.0096 1.8188.8369 1.8067 1.8461.0014 1.0046-.8198 1.816-1.8243 1.8025-1.0075-.0048-1.8203-.8256-1.8155-1.833.0048-1.0076.8255-1.8204 1.833-1.8156z"],"doordash":["DoorDash","M23.071 8.409a6.09 6.09 0 00-5.396-3.228H.584A.589.589 0 00.17 6.184L3.894 9.93a1.752 1.752 0 001.242.516h12.049a1.554 1.554 0 11.031 3.108H8.91a.589.589 0 00-.415 1.003l3.725 3.747a1.75 1.75 0 001.242.516h3.757c4.887 0 8.584-5.225 5.852-10.413"],"apple":["Apple","M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701"],"googleplay":["Google Play","M22.018 13.298l-3.919 2.218-3.515-3.493 3.543-3.521 3.891 2.202a1.49 1.49 0 0 1 0 2.594zM1.337.924a1.486 1.486 0 0 0-.112.568v21.017c0 .217.045.419.124.6l11.155-11.087L1.337.924zm12.207 10.065l3.258-3.238L3.45.195a1.466 1.466 0 0 0-.946-.179l11.04 10.973zm0 2.067l-11 10.933c.298.036.612-.016.906-.183l13.324-7.54-3.23-3.21z"],"appstore":["App Store","M8.8086 14.9194l6.1107-11.0368c.0837-.1513.1682-.302.2437-.4584.0685-.142.1267-.2854.1646-.4403.0803-.3259.0588-.6656-.066-.9767-.1238-.3095-.3417-.5678-.6201-.7355a1.4175 1.4175 0 0 0-.921-.1924c-.3207.043-.6135.1935-.8443.4288-.1094.1118-.1996.2361-.2832.369-.092.1463-.175.2979-.259.4492l-.3864.6979-.3865-.6979c-.0837-.1515-.1667-.303-.2587-.4492-.0837-.1329-.1739-.2572-.2835-.369-.2305-.2353-.5233-.3857-.844-.429a1.4181 1.4181 0 0 0-.921.1926c-.2784.1677-.4964.426-.6203.7355-.1246.311-.1461.6508-.066.9767.038.155.0962.2984.1648.4403.0753.1564.1598.307.2437.4584l1.248 2.2543-4.8625 8.7825H2.0295c-.1676 0-.3351-.0007-.5026.0092-.1522.009-.3004.0284-.448.0714-.3108.0906-.5822.2798-.7783.548-.195.2665-.3006.5929-.3006.9279 0 .3352.1057.6612.3006.9277.196.2683.4675.4575.7782.548.1477.043.296.0623.4481.0715.1675.01.335.009.5026.009h13.0974c.0171-.0357.059-.1294.1-.2697.415-1.4151-.6156-2.843-2.0347-2.843zM3.113 18.5418l-.7922 1.5008c-.0818.1553-.1644.31-.2384.4705-.067.1458-.124.293-.1611.452-.0785.3346-.0576.6834.0645 1.0029.1212.3175.3346.583.607.7549.2727.172.5891.2416.9013.1975.3139-.044.6005-.1986.8263-.4402.1072-.1148.1954-.2424.2772-.3787.0902-.1503.1714-.3059.2535-.4612L6 19.4636c-.0896-.149-.9473-1.4704-2.887-.9218m20.5861-3.0056a1.4707 1.4707 0 0 0-.779-.5407c-.1476-.0425-.2961-.0616-.4483-.0705-.1678-.0099-.3352-.0091-.503-.0091H18.648l-4.3891-7.817c-.6655.7005-.9632 1.485-1.0773 2.1976-.1655 1.0333.0367 2.0934.546 3.0004l5.2741 9.3933c.084.1494.167.299.2591.4435.0837.131.1739.2537.2836.364.231.2323.5238.3809.8449.4232.3192.0424.643-.0244.9217-.1899.2784-.1653.4968-.4204.621-.7257.1246-.3072.146-.6425.0658-.9641-.0381-.1529-.0962-.2945-.165-.4346-.0753-.1543-.1598-.303-.2438-.4524l-1.216-2.1662h1.596c.1677 0 .3351.0009.5029-.009.1522-.009.3007-.028.4483-.0705a1.4707 1.4707 0 0 0 .779-.5407A1.5386 1.5386 0 0 0 24 16.452a1.539 1.539 0 0 0-.3009-.9158Z"],"dribbble":["Dribbble","M12 24C5.385 24 0 18.615 0 12S5.385 0 12 0s12 5.385 12 12-5.385 12-12 12zm10.12-10.358c-.35-.11-3.17-.953-6.384-.438 1.34 3.684 1.887 6.684 1.992 7.308 2.3-1.555 3.936-4.02 4.395-6.87zm-6.115 7.808c-.153-.9-.75-4.032-2.19-7.77l-.066.02c-5.79 2.015-7.86 6.025-8.04 6.4 1.73 1.358 3.92 2.166 6.29 2.166 1.42 0 2.77-.29 4-.814zm-11.62-2.58c.232-.4 3.045-5.055 8.332-6.765.135-.045.27-.084.405-.12-.26-.585-.54-1.167-.832-1.74C7.17 11.775 2.206 11.71 1.756 11.7l-.004.312c0 2.633.998 5.037 2.634 6.855zm-2.42-8.955c.46.008 4.683.026 9.477-1.248-1.698-3.018-3.53-5.558-3.8-5.928-2.868 1.35-5.01 3.99-5.676 7.17zM9.6 2.052c.282.38 2.145 2.914 3.822 6 3.645-1.365 5.19-3.44 5.373-3.702-1.81-1.61-4.19-2.586-6.795-2.586-.825 0-1.63.1-2.4.285zm10.335 3.483c-.218.29-1.935 2.493-5.724 4.04.24.49.47.985.68 1.486.08.18.15.36.22.53 3.41-.43 6.8.26 7.14.33-.02-2.42-.88-4.64-2.31-6.38z"],"behance":["Behance","M16.969 16.927a2.561 2.561 0 0 0 1.901.677 2.501 2.501 0 0 0 1.531-.475c.362-.235.636-.584.779-.99h2.585a5.091 5.091 0 0 1-1.9 2.896 5.292 5.292 0 0 1-3.091.88 5.839 5.839 0 0 1-2.284-.433 4.871 4.871 0 0 1-1.723-1.211 5.657 5.657 0 0 1-1.08-1.874 7.057 7.057 0 0 1-.383-2.393c-.005-.8.129-1.595.396-2.349a5.313 5.313 0 0 1 5.088-3.604 4.87 4.87 0 0 1 2.376.563c.661.362 1.231.87 1.668 1.485a6.2 6.2 0 0 1 .943 2.133c.194.821.263 1.666.205 2.508h-7.699c-.063.79.184 1.574.688 2.187ZM6.947 4.084a8.065 8.065 0 0 1 1.928.198 4.29 4.29 0 0 1 1.49.638c.418.303.748.711.958 1.182.241.579.357 1.203.341 1.83a3.506 3.506 0 0 1-.506 1.961 3.726 3.726 0 0 1-1.503 1.287 3.588 3.588 0 0 1 2.027 1.437c.464.747.697 1.615.67 2.494a4.593 4.593 0 0 1-.423 2.032 3.945 3.945 0 0 1-1.163 1.413 5.114 5.114 0 0 1-1.683.807 7.135 7.135 0 0 1-1.928.259H0V4.084h6.947Zm-.235 12.9c.308.004.616-.029.916-.099a2.18 2.18 0 0 0 .766-.332c.228-.158.411-.371.534-.619.142-.317.208-.663.191-1.009a2.08 2.08 0 0 0-.642-1.715 2.618 2.618 0 0 0-1.696-.505h-3.54v4.279h3.471Zm13.635-5.967a2.13 2.13 0 0 0-1.654-.619 2.336 2.336 0 0 0-1.163.259 2.474 2.474 0 0 0-.738.62 2.359 2.359 0 0 0-.396.792c-.074.239-.12.485-.137.734h4.769a3.239 3.239 0 0 0-.679-1.785l-.002-.001Zm-13.813-.648a2.254 2.254 0 0 0 1.423-.433c.399-.355.607-.88.56-1.413a1.916 1.916 0 0 0-.178-.891 1.298 1.298 0 0 0-.495-.533 1.851 1.851 0 0 0-.711-.274 3.966 3.966 0 0 0-.835-.073H3.241v3.631h3.293v-.014ZM21.62 5.122h-5.976v1.527h5.976V5.122Z"],"medium":["Medium","M4.21 0A4.201 4.201 0 0 0 0 4.21v15.58A4.201 4.201 0 0 0 4.21 24h15.58A4.201 4.201 0 0 0 24 19.79v-1.093c-.137.013-.278.02-.422.02-2.577 0-4.027-2.146-4.09-4.832a7.592 7.592 0 0 1 .022-.708c.093-1.186.475-2.241 1.105-3.022a3.885 3.885 0 0 1 1.395-1.1c.468-.237 1.127-.367 1.664-.367h.023c.101 0 .202.004.303.01V4.211A4.201 4.201 0 0 0 19.79 0Zm.198 5.583h4.165l3.588 8.435 3.59-8.435h3.864v.146l-.019.004c-.705.16-1.063.397-1.063 1.254h-.003l.003 10.274c.06.676.424.885 1.063 1.03l.02.004v.145h-4.923v-.145l.019-.005c.639-.144.994-.353 1.054-1.03V7.267l-4.745 11.15h-.261L6.15 7.569v9.445c0 .857.358 1.094 1.063 1.253l.02.004v.147H4.405v-.147l.019-.004c.705-.16 1.065-.397 1.065-1.253V6.987c0-.857-.358-1.094-1.064-1.254l-.018-.004zm19.25 3.668c-1.086.023-1.733 1.323-1.813 3.124H24V9.298a1.378 1.378 0 0 0-.342-.047Zm-1.862 3.632c-.1 1.756.86 3.239 2.204 3.634v-3.634z"],"substack":["Substack","M22.539 8.242H1.46V5.406h21.08v2.836zM1.46 10.812V24L12 18.11 22.54 24V10.812H1.46zM22.54 0H1.46v2.836h21.08V0z"],"dropbox":["Dropbox","M6 1.807L0 5.629l6 3.822 6.001-3.822L6 1.807zM18 1.807l-6 3.822 6 3.822 6-3.822-6-3.822zM0 13.274l6 3.822 6.001-3.822L6 9.452l-6 3.822zM18 9.452l-6 3.822 6 3.822 6-3.822-6-3.822zM6 18.371l6.001 3.822 6-3.822-6-3.822L6 18.371z"],"bluesky":["Bluesky","M12 10.8c-1.087-2.114-4.046-6.053-6.798-7.995C2.566.944 1.561 1.266.902 1.565.139 1.908 0 3.08 0 3.768c0 .69.378 5.65.624 6.479.815 2.736 3.713 3.66 6.383 3.364.136-.02.275-.039.415-.056-.138.022-.276.04-.415.056-3.912.58-7.387 2.005-2.83 7.078 5.013 5.19 6.87-1.113 7.823-4.308.953 3.195 2.05 9.271 7.733 4.308 4.267-4.308 1.172-6.498-2.74-7.078a8.741 8.741 0 0 1-.415-.056c.14.017.279.036.415.056 2.67.297 5.568-.628 6.383-3.364.246-.828.624-5.79.624-6.478 0-.69-.139-1.861-.902-2.206-.659-.298-1.664-.62-4.3 1.24C16.046 4.748 13.087 8.687 12 10.8Z"],"whatsapp":["WhatsApp","M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"],"vimeo":["Vimeo","M23.9765 6.4168c-.105 2.338-1.739 5.5429-4.894 9.6088-3.2679 4.247-6.0258 6.3699-8.2898 6.3699-1.409 0-2.578-1.294-3.553-3.881l-1.9179-7.1138c-.719-2.584-1.488-3.878-2.312-3.878-.179 0-.806.378-1.8809 1.132l-1.129-1.457a315.06 315.06 0 003.501-3.1279c1.579-1.368 2.765-2.085 3.5539-2.159 1.867-.18 3.016 1.1 3.447 3.838.465 2.953.789 4.789.971 5.5069.5389 2.45 1.1309 3.674 1.7759 3.674.502 0 1.256-.796 2.265-2.385 1.004-1.589 1.54-2.797 1.612-3.628.144-1.371-.395-2.061-1.614-2.061-.574 0-1.167.121-1.777.391 1.186-3.8679 3.434-5.7568 6.7619-5.6368 2.4729.06 3.6279 1.664 3.4929 4.7969z"],"soundcloud":["SoundCloud","M23.999 14.165c-.052 1.796-1.612 3.169-3.4 3.169h-8.18a.68.68 0 0 1-.675-.683V7.862a.747.747 0 0 1 .452-.724s.75-.513 2.333-.513a5.364 5.364 0 0 1 2.763.755 5.433 5.433 0 0 1 2.57 3.54c.282-.08.574-.121.868-.12.884 0 1.73.358 2.347.992s.948 1.49.922 2.373ZM10.721 8.421c.247 2.98.427 5.697 0 8.672a.264.264 0 0 1-.53 0c-.395-2.946-.22-5.718 0-8.672a.264.264 0 0 1 .53 0ZM9.072 9.448c.285 2.659.37 4.986-.006 7.655a.277.277 0 0 1-.55 0c-.331-2.63-.256-5.02 0-7.655a.277.277 0 0 1 .556 0Zm-1.663-.257c.27 2.726.39 5.171 0 7.904a.266.266 0 0 1-.532 0c-.38-2.69-.257-5.21 0-7.904a.266.266 0 0 1 .532 0Zm-1.647.77a26.108 26.108 0 0 1-.008 7.147.272.272 0 0 1-.542 0 27.955 27.955 0 0 1 0-7.147.275.275 0 0 1 .55 0Zm-1.67 1.769c.421 1.865.228 3.5-.029 5.388a.257.257 0 0 1-.514 0c-.21-1.858-.398-3.549 0-5.389a.272.272 0 0 1 .543 0Zm-1.655-.273c.388 1.897.26 3.508-.01 5.412-.026.28-.514.283-.54 0-.244-1.878-.347-3.54-.01-5.412a.283.283 0 0 1 .56 0Zm-1.668.911c.4 1.268.257 2.292-.026 3.572a.257.257 0 0 1-.514 0c-.241-1.262-.354-2.312-.023-3.572a.283.283 0 0 1 .563 0Z"],"calendly":["Calendly","M19.655 14.262c.281 0 .557.023.828.064 0 .005-.005.01-.005.014-.105.267-.234.534-.381.786l-1.219 2.106c-1.112 1.936-3.177 3.127-5.411 3.127h-2.432c-2.23 0-4.294-1.191-5.412-3.127l-1.218-2.106a6.251 6.251 0 0 1 0-6.252l1.218-2.106C6.736 4.832 8.8 3.641 11.035 3.641h2.432c2.23 0 4.294 1.191 5.411 3.127l1.219 2.106c.147.252.271.519.381.786 0 .004.005.009.005.014-.267.041-.543.064-.828.064-1.816 0-2.501-.607-3.291-1.306-.764-.676-1.711-1.517-3.44-1.517h-1.029c-1.251 0-2.387.455-3.2 1.278-.796.805-1.233 1.904-1.233 3.099v1.411c0 1.196.437 2.295 1.233 3.099.813.823 1.949 1.278 3.2 1.278h1.034c1.729 0 2.676-.841 3.439-1.517.791-.703 1.471-1.306 3.287-1.301Zm.005-3.237c.399 0 .794-.036 1.179-.11-.002-.004-.002-.01-.002-.014-.073-.414-.193-.823-.349-1.218.731-.12 1.407-.396 1.986-.819 0-.004-.005-.013-.005-.018-.331-1.085-.832-2.101-1.489-3.03-.649-.915-1.435-1.719-2.331-2.395-1.867-1.398-4.088-2.138-6.428-2.138-1.448 0-2.855.28-4.175.841-1.273.543-2.423 1.315-3.407 2.299S2.878 6.552 2.341 7.83c-.557 1.324-.842 2.726-.842 4.175 0 1.448.281 2.855.842 4.174.542 1.274 1.314 2.423 2.298 3.407s2.129 1.761 3.407 2.299c1.324.556 2.727.841 4.175.841 2.34 0 4.561-.74 6.428-2.137a10.815 10.815 0 0 0 2.331-2.396c.652-.929 1.158-1.949 1.489-3.03 0-.004.005-.014.005-.018-.579-.423-1.255-.699-1.986-.819.161-.395.276-.804.349-1.218.005-.009.005-.014.005-.023.869.166 1.692.506 2.404 1.035.685.505.552 1.075.446 1.416C22.184 20.437 17.619 24 12.221 24c-6.625 0-12-5.375-12-12s5.37-12 12-12c5.398 0 9.963 3.563 11.471 8.464.106.341.239.915-.446 1.421-.717.529-1.535.873-2.404 1.034.128.716.128 1.45 0 2.166-.387-.074-.782-.11-1.182-.11-4.184 0-3.968 2.823-6.736 2.823h-1.029c-1.899 0-3.15-1.357-3.15-3.095v-1.411c0-1.738 1.251-3.094 3.15-3.094h1.034c2.768 0 2.552 2.823 6.731 2.827Z"],"googlemaps":["Google Maps","M19.527 4.799c1.212 2.608.937 5.678-.405 8.173-1.101 2.047-2.744 3.74-4.098 5.614-.619.858-1.244 1.75-1.669 2.727-.141.325-.263.658-.383.992-.121.333-.224.673-.34 1.008-.109.314-.236.684-.627.687h-.007c-.466-.001-.579-.53-.695-.887-.284-.874-.581-1.713-1.019-2.525-.51-.944-1.145-1.817-1.79-2.671L19.527 4.799zM8.545 7.705l-3.959 4.707c.724 1.54 1.821 2.863 2.871 4.18.247.31.494.622.737.936l4.984-5.925-.029.01c-1.741.601-3.691-.291-4.392-1.987a3.377 3.377 0 0 1-.209-.716c-.063-.437-.077-.761-.004-1.198l.001-.007zM5.492 3.149l-.003.004c-1.947 2.466-2.281 5.88-1.117 8.77l4.785-5.689-.058-.05-3.607-3.035zM14.661.436l-3.838 4.563a.295.295 0 0 1 .027-.01c1.6-.551 3.403.15 4.22 1.626.176.319.323.683.377 1.045.068.446.085.773.012 1.22l-.003.016 3.836-4.561A8.382 8.382 0 0 0 14.67.439l-.009-.003zM9.466 5.868L14.162.285l-.047-.012A8.31 8.31 0 0 0 11.986 0a8.439 8.439 0 0 0-6.169 2.766l-.016.018 3.665 3.084z"],"applemusic":["Apple Music","M23.994 6.124a9.23 9.23 0 00-.24-2.19c-.317-1.31-1.062-2.31-2.18-3.043a5.022 5.022 0 00-1.877-.726 10.496 10.496 0 00-1.564-.15c-.04-.003-.083-.01-.124-.013H5.986c-.152.01-.303.017-.455.026-.747.043-1.49.123-2.193.4-1.336.53-2.3 1.452-2.865 2.78-.192.448-.292.925-.363 1.408-.056.392-.088.785-.1 1.18 0 .032-.007.062-.01.093v12.223c.01.14.017.283.027.424.05.815.154 1.624.497 2.373.65 1.42 1.738 2.353 3.234 2.801.42.127.856.187 1.293.228.555.053 1.11.06 1.667.06h11.03a12.5 12.5 0 001.57-.1c.822-.106 1.596-.35 2.295-.81a5.046 5.046 0 001.88-2.207c.186-.42.293-.87.37-1.324.113-.675.138-1.358.137-2.04-.002-3.8 0-7.595-.003-11.393zm-6.423 3.99v5.712c0 .417-.058.827-.244 1.206-.29.59-.76.962-1.388 1.14-.35.1-.706.157-1.07.173-.95.045-1.773-.6-1.943-1.536a1.88 1.88 0 011.038-2.022c.323-.16.67-.25 1.018-.324.378-.082.758-.153 1.134-.24.274-.063.457-.23.51-.516a.904.904 0 00.02-.193c0-1.815 0-3.63-.002-5.443a.725.725 0 00-.026-.185c-.04-.15-.15-.243-.304-.234-.16.01-.318.035-.475.066-.76.15-1.52.303-2.28.456l-2.325.47-1.374.278c-.016.003-.032.01-.048.013-.277.077-.377.203-.39.49-.002.042 0 .086 0 .13-.002 2.602 0 5.204-.003 7.805 0 .42-.047.836-.215 1.227-.278.64-.77 1.04-1.434 1.233-.35.1-.71.16-1.075.172-.96.036-1.755-.6-1.92-1.544-.14-.812.23-1.685 1.154-2.075.357-.15.73-.232 1.108-.31.287-.06.575-.116.86-.177.383-.083.583-.323.6-.714v-.15c0-2.96 0-5.922.002-8.882 0-.123.013-.25.042-.37.07-.285.273-.448.546-.518.255-.066.515-.112.774-.165.733-.15 1.466-.296 2.2-.444l2.27-.46c.67-.134 1.34-.27 2.01-.403.22-.043.442-.088.663-.106.31-.025.523.17.554.482.008.073.012.148.012.223.002 1.91.002 3.822 0 5.732z"],"stripe":["Stripe","M13.976 9.15c-2.172-.806-3.356-1.426-3.356-2.409 0-.831.683-1.305 1.901-1.305 2.227 0 4.515.858 6.09 1.631l.89-5.494C18.252.975 15.697 0 12.165 0 9.667 0 7.589.654 6.104 1.872 4.56 3.147 3.757 4.992 3.757 7.218c0 4.039 2.467 5.76 6.476 7.219 2.585.92 3.445 1.574 3.445 2.583 0 .98-.84 1.545-2.354 1.545-1.875 0-4.965-.921-6.99-2.109l-.9 5.555C5.175 22.99 8.385 24 11.714 24c2.641 0 4.843-.624 6.328-1.813 1.664-1.305 2.525-3.236 2.525-5.732 0-4.128-2.524-5.851-6.594-7.305h.003z"],"shopify":["Shopify","M15.337 23.979l7.216-1.561s-2.604-17.613-2.625-17.73c-.018-.116-.114-.192-.211-.192s-1.929-.136-1.929-.136-1.275-1.274-1.439-1.411c-.045-.037-.075-.057-.121-.074l-.914 21.104h.023zM11.71 11.305s-.81-.424-1.774-.424c-1.447 0-1.504.906-1.504 1.141 0 1.232 3.24 1.715 3.24 4.629 0 2.295-1.44 3.76-3.406 3.76-2.354 0-3.54-1.465-3.54-1.465l.646-2.086s1.245 1.066 2.28 1.066c.675 0 .975-.545.975-.932 0-1.619-2.654-1.694-2.654-4.359-.034-2.237 1.571-4.416 4.827-4.416 1.257 0 1.875.361 1.875.361l-.945 2.715-.02.01zM11.17.83c.136 0 .271.038.405.135-.984.465-2.064 1.639-2.508 3.992-.656.213-1.293.405-1.889.578C7.697 3.75 8.951.84 11.17.84V.83zm1.235 2.949v.135c-.754.232-1.583.484-2.394.736.466-1.777 1.333-2.645 2.085-2.971.193.501.309 1.176.309 2.1zm.539-2.234c.694.074 1.141.867 1.429 1.755-.349.114-.735.231-1.158.366v-.252c0-.752-.096-1.371-.271-1.871v.002zm2.992 1.289c-.02 0-.06.021-.078.021s-.289.075-.714.21c-.423-1.233-1.176-2.37-2.508-2.37h-.115C12.135.209 11.669 0 11.265 0 8.159 0 6.675 3.877 6.21 5.846c-1.194.365-2.063.636-2.16.674-.675.213-.694.232-.772.87-.075.462-1.83 14.063-1.83 14.063L15.009 24l.927-21.166z"]};
/* ---------- logos ----------
 * Real brand marks (social networks, payment methods, platforms, integrations) come from
 * Simple Icons 13.21 (CC0-1.0, https://simpleicons.org). The marks themselves are trademarks of
 * their owners: they are only used to point at those services, never to suggest endorsement.
 * The site's own logo is generated: a monogram or geometric mark drawn from the design tokens.
 */
export const BRAND_NAMES = Object.keys(BRAND_ICONS);
export function brandLogo(name, size) {
  const b = BRAND_ICONS[name];
  if (!b) return '';
  const s = size || 20;
  return `<svg viewBox="0 0 24 24" width="${s}" height="${s}" role="img" aria-label="${esc(b[0])}" focusable="false"><path d="${b[1]}"/></svg>`;
}
function initials(brand) {
  const words = String(brand || '').replace(/&/g, ' ').split(/\s+/).filter((w) => /^[A-Za-z0-9]/.test(w) && !/^(the|of|and)$/i.test(w));
  if (!words.length) return 'O';
  if (words.length === 1) return words[0][0].toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}
export function svgDataUrl(svg) { return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); }
export const LOGO_STYLES = ['monogram-circle', 'monogram-square', 'monogram-arch', 'mark-orbit', 'mark-stack', 'mark-split'];
/** The site's own logo mark. Deterministic per brand so rebuilds keep the same logo. */
export function logoSvg(brand, design, category, opts) {
  const o = opts || {};
  const p = design.palette;
  const fg = design.tokens['--accent'];
  const ink = design.tokens['--accent-ink'];
  const style = o.style || (design.logoStyle) || LOGO_STYLES[hash(brand + ':' + category) % LOGO_STYLES.length];
  const ini = initials(brand);
  const font = o.favicon ? `'${design.font.display}', Georgia, serif` : 'var(--font-display)';
  const fs = ini.length > 1 ? 13 : 17;
  const text = `<text x="16" y="16.5" text-anchor="middle" dominant-baseline="central" font-family="${font}" font-size="${fs}" font-weight="700" fill="${ink}" letter-spacing="-0.5">${esc(ini)}</text>`;
  let shape;
  if (style === 'monogram-circle') shape = `<circle cx="16" cy="16" r="16" fill="${fg}"/>` + text;
  else if (style === 'monogram-square') shape = `<rect width="32" height="32" rx="${Math.min(10, design.radius + 4)}" fill="${fg}"/>` + text;
  else if (style === 'monogram-arch') shape = `<path d="M0 32V16a16 16 0 0 1 32 0v16Z" fill="${fg}"/>` + text.replace('y="16.5"', 'y="19"');
  else if (style === 'mark-orbit') shape = `<circle cx="16" cy="16" r="15" fill="none" stroke="${fg}" stroke-width="2"/><circle cx="16" cy="16" r="7" fill="${fg}"/><circle cx="26" cy="8" r="3" fill="${fg}"/>`;
  else if (style === 'mark-stack') shape = `<rect x="2" y="4" width="28" height="6" rx="3" fill="${fg}"/><rect x="2" y="13" width="20" height="6" rx="3" fill="${fg}" opacity=".75"/><rect x="2" y="22" width="12" height="6" rx="3" fill="${fg}" opacity=".5"/>`;
  else shape = `<path d="M16 1 31 16 16 31 1 16Z" fill="${fg}"/><path d="M16 1v30L1 16Z" fill="${mix(fg, p.bg, 0.35)}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32"${o.favicon ? '' : ' class="logo-mark" aria-hidden="true" focusable="false"'}>${shape}</svg>`;
}
function wordmark(ctx) {
  const mark = ctx.plan.logo === 'none' ? '' : logoSvg(ctx.brand, ctx.plan.design, ctx.plan.category);
  return `<a class="wordmark" href="#top">${mark}<span>${esc(ctx.brand)}</span></a>`;
}
const SOCIAL_URLS = { instagram: 'https://www.instagram.com/', x: 'https://x.com/', tiktok: 'https://www.tiktok.com/', youtube: 'https://www.youtube.com/', facebook: 'https://www.facebook.com/', linkedin: 'https://www.linkedin.com/', github: 'https://github.com/', discord: 'https://discord.com/', twitch: 'https://www.twitch.tv/', pinterest: 'https://www.pinterest.com/', dribbble: 'https://dribbble.com/', behance: 'https://www.behance.net/', tripadvisor: 'https://www.tripadvisor.com/', yelp: 'https://www.yelp.com/', threads: 'https://www.threads.net/', bluesky: 'https://bsky.app/', substack: 'https://substack.com/', spotify: 'https://open.spotify.com/' };
export const BRAND_SETS = {
  ecommerce: { social: ['instagram', 'pinterest', 'tiktok'], pay: ['visa', 'mastercard', 'americanexpress', 'applepay', 'googlepay', 'paypal'] },
  saas: { social: ['x', 'linkedin', 'github', 'youtube'], integrations: ['slack', 'notion', 'figma', 'googledrive', 'jira', 'linear', 'zoom'] },
  business: { social: ['linkedin', 'x', 'facebook'] },
  portfolio: { social: ['dribbble', 'behance', 'instagram', 'linkedin'] },
  dashboard: {},
  gaming: { social: ['discord', 'twitch', 'youtube', 'x'], platforms: ['steam', 'playstation', 'nintendoswitch', 'epicgames'] },
  restaurant: { social: ['instagram', 'facebook', 'tripadvisor', 'yelp'] },
  launch: { social: ['instagram', 'youtube', 'x'], platforms: ['appstore', 'googleplay'] },
  news: { social: ['x', 'threads', 'bluesky', 'facebook'] }
};
function brandSet(ctx) { return ctx.plan.brands || BRAND_SETS[ctx.plan.category] || {}; }
function brandRows(ctx) {
  const set = brandSet(ctx);
  const rows = [];
  if (set.pay && set.pay.length) rows.push(`<div class="brand-row"><p class="brand-row-label">We accept</p><ul class="pay-marks" role="list" aria-label="Accepted payment methods">${set.pay.map((k) => `<li>${brandLogo(k, 22)}</li>`).join('')}</ul></div>`);
  if (set.platforms && set.platforms.length) rows.push(`<div class="brand-row"><p class="brand-row-label">Available on</p><ul class="pay-marks" role="list" aria-label="Platforms">${set.platforms.map((k) => `<li>${brandLogo(k, 20)}</li>`).join('')}</ul></div>`);
  if (set.social && set.social.length) rows.push(`<div class="brand-row"><p class="brand-row-label">Follow</p><ul class="social-links">${set.social.filter((k) => BRAND_ICONS[k]).map((k) => `<li><a href="${SOCIAL_URLS[k] || '#top'}" rel="noopener" target="_blank" aria-label="${esc(ctx.brand)} on ${esc(BRAND_ICONS[k][0])} (sample link)">${brandLogo(k, 18).replace(/ role="img" aria-label="[^"]*"/, ' aria-hidden="true"')}</a></li>`).join('')}</ul></div>`);
  return rows.length ? `<div class="container brand-rows">${rows.join('')}</div>` : '';
}
function integrationStrip(ctx) {
  const set = brandSet(ctx);
  if (!set.integrations || !set.integrations.length) return '';
  return `<section class="logo-strip" id="integrations" aria-label="Integrations"><div class="container"><p>Connects to the tools your team already uses</p><ul>${set.integrations.map((k) => `<li>${brandLogo(k, 22).replace(/ role="img" aria-label="[^"]*"/, ' aria-hidden="true"')}<span>${esc(BRAND_ICONS[k][0])}</span></li>`).join('')}</ul></div></section>`;
}

/* ---------- editing a site Omni built ----------
 * A built site keeps a small spec (prompt, brand, design choices, copy, photos). Edits change the
 * spec, rebuild, and then merge: files nobody touched are replaced by the rebuild; files the user
 * or the model changed get targeted patches (design tokens, fonts, text) so their edits survive.
 */
export function fileHash(text) { return hash(String(text)).toString(36) + ':' + String(text).length; }
export function studioSpec(x) {
  const d = x.plan.design;
  const built = {};
  Object.entries(x.files || {}).forEach(([k, v]) => { built[k] = fileHash(v); });
  return {
    v: 1, prompt: x.prompt, category: x.plan.category, brand: x.brand, kind: x.plan.kind,
    design: { palette: { ...d.palette }, font: d.fontKey, radius: d.radius, hero: d.hero, compactHero: !!(x.overrides && x.overrides.compactHero), strictContrast: !!(x.overrides && x.overrides.strictContrast), logoStyle: d.logoStyle || '' },
    logo: x.plan.logo || 'mark', brands: x.plan.brands || null, hiddenSections: (x.plan.hiddenSections || []).slice(), customSections: (x.plan.customSections || []).slice(),
    content: JSON.parse(JSON.stringify(x.content)), images: JSON.parse(JSON.stringify(x.images || {})), extraCss: x.extraCss || '', built
  };
}
export function planFromSpec(spec) {
  const plan = planSite(spec.prompt, { category: spec.category, brand: spec.brand, design: { palette: spec.design.palette, font: spec.design.font, radius: spec.design.radius, hero: spec.design.hero, compactHero: spec.design.compactHero, strictContrast: spec.design.strictContrast } });
  if (spec.kind) plan.kind = spec.kind;
  if (spec.design.logoStyle) plan.design.logoStyle = spec.design.logoStyle;
  plan.logo = spec.logo || 'mark';
  plan.brands = spec.brands || null;
  plan.hiddenSections = spec.hiddenSections || [];
  plan.customSections = spec.customSections || [];
  return plan;
}
export function buildFromSpec(spec) {
  const plan = planFromSpec(spec);
  const site = buildSite(plan, spec.content, spec.images, { brand: spec.brand, extraCss: spec.extraCss });
  return { plan, ...site };
}
/** Removes <section id="…"> blocks (balanced) and nav links that pointed at them. */
export function removeSections(html, ids) {
  let out = String(html);
  for (const id of ids) {
    const open = new RegExp('<section\\b[^>]*\\bid="' + id.replace(/[^a-z0-9-]/gi, '') + '"[^>]*>', 'i');
    const m = open.exec(out);
    if (!m) continue;
    let depth = 1, i = m.index + m[0].length;
    const tag = /<\/?section\b[^>]*>/gi;
    tag.lastIndex = i;
    let t;
    while (depth && (t = tag.exec(out))) { depth += t[0][1] === '/' ? -1 : 1; i = tag.lastIndex; }
    if (depth) continue;
    out = out.slice(0, m.index) + out.slice(i);
    out = out.replace(new RegExp('<li><a href="#' + id + '"[^>]*>[^<]*</a></li>', 'g'), '');
  }
  return out;
}

const COLOR_WORDS = {
  red: '#c62828', crimson: '#b01e3a', burgundy: '#6d1a2b', maroon: '#6b1f2a', pink: '#d6336c', rose: '#e11d48', coral: '#f06449', orange: '#e8590c', amber: '#d97706', gold: '#b8860b', yellow: '#eab308', mustard: '#c99a06',
  lime: '#65a30d', green: '#2f7d4f', 'forest green': '#1f4d36', emerald: '#047857', mint: '#2bb58a', olive: '#6b7a2a', sage: '#7a9a7e', teal: '#0f766e', cyan: '#0891b2', turquoise: '#14b8a6',
  blue: '#2563eb', 'sky blue': '#0ea5e9', navy: '#1b2b4b', cobalt: '#2547d0', indigo: '#4338ca', purple: '#7c3aed', violet: '#7c3aed', lavender: '#8b7fd6', magenta: '#c026d3', plum: '#7e2a5e',
  brown: '#7a4b2a', tan: '#b08a5e', beige: '#d8c8a8', black: '#111111', charcoal: '#2b2d31', gray: '#6b7280', grey: '#6b7280', silver: '#9ca3af', white: '#ffffff', cream: '#f6f0e3'
};
const FONT_WORDS = [
  [/\b(?:bodoni|luxur\w*|elegant|fancy|high[- ]end|fashion\w*)\b/i, 'bodoni'],
  [/\b(?:fraunces|warm serif|friendly serif|soft serif)\b/i, 'fraunces'],
  [/\b(?:newsreader|editorial|newspaper|classic|bookish|traditional)\b/i, 'newsreader'],
  [/\b(?:instrument serif|artsy|gallery)\b/i, 'instrument'],
  [/\b(?:serif)\b/i, 'fraunces'],
  [/\b(?:oxanium|tech\w*|futuristic|sci[- ]?fi|gamer|gaming)\b/i, 'oxanium'],
  [/\b(?:syne|playful|quirky|fun|bold|expressive|funky)\b/i, 'syne'],
  [/\b(?:space grotesk|grotesk|geometric)\b/i, 'grotesk'],
  [/\b(?:plex|ibm|corporate|professional|serious|business)\b/i, 'plex'],
  [/\b(?:archivo|sturdy|strong)\b/i, 'archivo'],
  [/\b(?:inter|modern|clean|minimal|simple|sans[- ]?serif|sans)\b/i, 'tight']
];
const SECTION_WORDS = [
  [/\b(?:testimonials?|reviews?|quotes?)\b/i, ['reviews']], [/\b(?:newsletter|sign[- ]?up|subscribe|mailing list|email list)\b/i, ['newsletter', 'join']],
  [/\b(?:faqs?|questions)\b/i, ['faq']], [/\b(?:pricing|prices|plans)\b/i, ['pricing']], [/\b(?:story|about)\b/i, ['story', 'about']],
  [/\b(?:features?)\b/i, ['features']], [/\b(?:how it works|steps)\b/i, ['how']], [/\b(?:process)\b/i, ['process']], [/\b(?:contact)\b/i, ['contact']],
  [/\b(?:menu)\b/i, ['menu']], [/\b(?:events?)\b/i, ['events']], [/\b(?:leaderboard|rankings?)\b/i, ['leaderboard']], [/\b(?:specs?|specifications?)\b/i, ['specs']],
  [/\b(?:services)\b/i, ['services']], [/\b(?:work|projects?|case studies)\b/i, ['work']], [/\b(?:reservations?|booking|reserve)\b/i, ['reserve']],
  [/\b(?:visit|location|hours|map)\b/i, ['visit']], [/\b(?:integrations?|logos? strip|tool logos?)\b/i, ['integrations']], [/\b(?:game modes?|modes)\b/i, ['modes']], [/\b(?:pre-?order)\b/i, ['preorder']]
];
const SOCIAL_WORDS = { instagram: 'instagram', insta: 'instagram', tiktok: 'tiktok', youtube: 'youtube', facebook: 'facebook', linkedin: 'linkedin', github: 'github', discord: 'discord', twitch: 'twitch', pinterest: 'pinterest', dribbble: 'dribbble', behance: 'behance', twitter: 'x', 'x\\.com': 'x', threads: 'threads', bluesky: 'bluesky', spotify: 'spotify', yelp: 'yelp', tripadvisor: 'tripadvisor', substack: 'substack' };

function quoted(text) {
  const t = String(text);
  // double quotes first, so apostrophes inside the text ("Nonna's kitchen") survive
  let m = t.match(/["“”]([^"“”]{1,200})["“”]/g);
  if (!m) m = t.match(/(?:^|[\s(:])['‘]([^'‘’]{1,200})['’](?=$|[\s.,!?;)])/g);
  return m ? m.map((x) => x.replace(/^[\s(:]/, '').slice(1, -1).trim()) : [];
}
function cleanValue(v) { return String(v || '').trim().replace(/^["“'‘]|["”'’.!]+$/g, '').trim(); }
function colorFrom(text) {
  const hex = String(text).match(/#(?:[0-9a-f]{6}|[0-9a-f]{3})\b/i);
  if (hex) return hex[0].length === 4 ? '#' + hex[0].slice(1).split('').map((c) => c + c).join('') : hex[0].toLowerCase();
  const keys = Object.keys(COLOR_WORDS).sort((a, b) => b.length - a.length);
  for (const k of keys) if (new RegExp('\\b' + k + '\\b', 'i').test(text)) return COLOR_WORDS[k];
  return null;
}
function paletteFor(mode, accent, base) {
  if (mode === 'dark') return { name: 'Custom dark', bg: '#0e1013', surface: '#171a1f', text: '#eceef1', muted: '#a0a6b0', accent: accent || base.accent, mode: 'dark' };
  return { name: 'Custom light', bg: '#fbfbfa', surface: '#efeeeb', text: '#141414', muted: '#55575c', accent: accent || base.accent, mode: 'light' };
}
function backgroundPalette(bgHex, base) {
  const dark = luminance(bgHex) < 0.18;
  return { name: 'Custom', bg: bgHex, surface: mix(bgHex, dark ? '#ffffff' : '#000000', 0.06), text: dark ? '#f1f1f1' : '#141414', muted: dark ? '#a9adb4' : '#55575c', accent: base.accent, mode: dark ? 'dark' : 'light' };
}
function deepReplace(obj, from, to) {
  if (typeof obj === 'string') return obj.split(from).join(to);
  if (Array.isArray(obj)) return obj.map((x) => deepReplace(x, from, to));
  if (obj && typeof obj === 'object') { const o = {}; Object.entries(obj).forEach(([k, v]) => { o[k] = deepReplace(v, from, to); }); return o; }
  return obj;
}
const EDIT_VERB = /\b(make|change|switch|turn|use|set|swap|replace|rename|call|remove|delete|hide|drop|get rid of|add|bring back|restore|show|give|try|update|edit|fix|tweak|darken|lighten|increase|decrease|bigger|smaller|round|sharpen)\b/i;
/** Does this message look like a request to change the current site? */
export function isStudioEditRequest(text) {
  const t = String(text || '');
  if (!t.trim() || t.length > 600) return false;
  if (/^\s*(?:what|why|how|who|when|explain|tell me)\b/i.test(t) && !/\b(?:can you|could you|please)\b/i.test(t)) return false;
  return EDIT_VERB.test(t);
}
/** Splits a request into clauses and turns the ones it understands into edit operations. */
export function parseStudioEdit(text, spec) {
  const raw = String(text || '').trim();
  const ops = [];
  const unhandled = [];
  // whole-request patterns that contain "and" or commas inside them
  const lit = raw.match(/\b(?:change|replace|swap)\s+["“](.+?)["”]\s+(?:to|with|for)\s+["“](.+?)["”]/i) || raw.match(/\b(?:change|replace|swap)\s+['‘](.+?)['’]\s+(?:to|with|for)\s+['‘](.+?)['’](?=$|[\s.,!?])/i);
  if (lit) { ops.push({ op: 'replaceText', from: lit[1], to: lit[2], label: `Replaced “${lit[1]}” with “${lit[2]}”` }); }
  const textOf = lit ? raw.replace(lit[0], ' ') : raw;
  const clauses = textOf.split(/\s*(?:[;\n]|,?\s+and then\s+|,\s+then\s+|,\s*and\s+|,\s+|\s+and\s+(?=(?:make|change|switch|turn|use|set|swap|replace|rename|call|remove|delete|hide|drop|get rid|add|bring|restore|show|give|try|update)\b)|\.\s+)\s*/i).map((c) => c.trim()).filter((c) => c.length > 1);
  for (const c of clauses) {
    const before = ops.length;
    const q = quoted(c);
    let m;
    if ((m = c.match(/\b(?:rename|call)\b(?:\s+(?:it|the (?:site|brand|business|store|company|shop|restaurant|studio|game|product)))?\s+(?:to\s+)?(.+)$/i)) || (m = c.match(/\b(?:change|set|make)\s+the\s+(?:brand(?:\s+name)?|name|business name|company name|store name|site name)\s+(?:to|into)\s+(.+)$/i))) {
      const v = cleanValue(q[0] || m[1]);
      if (v && v.length <= 40) ops.push({ op: 'brand', value: v, label: `Renamed the brand to ${v}` });
    } else if ((m = c.match(/\b(?:headline|heading|title|hero text|main text|h1)\b.*?\b(?:to|say|says|read|reads)\b\s*:?\s*(.+)$/i))) {
      const v = cleanValue(q[0] || m[1]);
      if (v) ops.push({ op: 'content', key: 'tagline', value: v, label: `Changed the headline to “${v}”` });
    } else if ((m = c.match(/\b(?:subheading|subtitle|intro|description|lede|subtext|tagline)\b.*?\b(?:to|say|says|read|reads)\b\s*:?\s*(.+)$/i))) {
      const v = cleanValue(q[0] || m[1]);
      if (v) ops.push({ op: 'content', key: 'intro', value: v, label: `Changed the intro text` });
    } else if ((m = c.match(/\b(?:button|cta|call to action)\b.*?\b(?:to|say|says|read|reads)\b\s*:?\s*(.+)$/i))) {
      const v = cleanValue(q[0] || m[1]);
      if (v && v.length <= 40) ops.push({ op: 'content', key: 'cta', value: v, label: `Changed the main button to “${v}”` });
    } else if (/\b(?:remove|delete|hide|drop|get rid of|take out|no)\b/i.test(c) && /\blogo\b/i.test(c) && !/\b(?:instagram|tiktok|social|payment|brand logos?)\b/i.test(c)) {
      ops.push({ op: 'logo', value: 'none', label: 'Removed the logo mark' });
    } else if (/\b(?:new|different|another|change|redo|redesign|update|better)\b.*\blogo\b|\blogo\b.*\b(?:different|change|new|another|style)\b|\b(?:add|show|bring back|use)\b.*\blogo\b/i.test(c)) {
      ops.push({ op: 'logoStyle', label: 'Gave the brand a new logo mark' });
    } else if ((m = c.match(/\b(?:remove|delete|hide|drop|get rid of|take out|lose)\b(.*)$/i))) {
      const rest = m[1];
      const ids = [];
      SECTION_WORDS.forEach(([re, list]) => { if (re.test(rest)) ids.push(...list); });
      if (/\b(?:social|socials|social media|social icons?|social links?)\b/i.test(rest)) ops.push({ op: 'brandsSet', key: 'social', value: [], label: 'Removed the social links' });
      else if (/\b(?:payment|card) (?:logos?|icons?|marks?|methods?)\b/i.test(rest)) ops.push({ op: 'brandsSet', key: 'pay', value: [], label: 'Removed the payment logos' });
      else {
        const social = Object.entries(SOCIAL_WORDS).filter(([w]) => new RegExp('\\b' + w + '\\b', 'i').test(rest)).map(([, k]) => k);
        if (social.length) ops.push({ op: 'socialRemove', value: social, label: 'Removed ' + social.map((k) => BRAND_ICONS[k][0]).join(', ') });
        else if (ids.length) ops.push({ op: 'hide', value: ids, label: 'Removed the ' + rest.replace(/\b(?:the|section|sections|part|block)\b/gi, '').replace(/\s+/g, ' ').trim() + ' section' });
      }
    } else if ((m = c.match(/\b(?:add back|bring back|restore|show|unhide|put back)\b(.*)$/i)) && (spec.hiddenSections || []).length) {
      const ids = [];
      SECTION_WORDS.forEach(([re, list]) => { if (re.test(m[1])) ids.push(...list); });
      if (ids.length) ops.push({ op: 'unhide', value: ids, label: 'Brought back the ' + m[1].replace(/\b(?:the|section)\b/gi, '').trim() + ' section' });
    } else if ((m = c.match(/\badd\b\s+(?:a|an|another|one more)?\s*(?:new\s+)?(?:section|block|area|part|band)\s+(?:about|for|on|with|showing|that shows|listing|to show)\s+(.+)$/i)) || (m = c.match(/\badd\b\s+(?:a|an|another)?\s*(?:new\s+)?(.{2,40}?)\s+(?:section|block|area)\b/i))) {
      const topic = cleanValue(m[1]).replace(/^(?:our|my|the)\s+/i, (x) => x);
      const hiddenHit = [];
      SECTION_WORDS.forEach(([re, list]) => { if (re.test(topic)) hiddenHit.push(...list.filter((id) => (spec.hiddenSections || []).includes(id))); });
      if (hiddenHit.length) ops.push({ op: 'unhide', value: hiddenHit, label: 'Brought back the ' + topic + ' section' });
      else if (topic) ops.push({ op: 'addSection', topic, label: 'Added a section about ' + topic });
    } else if (/\badd\b/i.test(c) && Object.keys(SOCIAL_WORDS).some((w) => new RegExp('\\b' + w + '\\b', 'i').test(c))) {
      const social = Object.entries(SOCIAL_WORDS).filter(([w]) => new RegExp('\\b' + w + '\\b', 'i').test(c)).map(([, k]) => k);
      ops.push({ op: 'socialAdd', value: social, label: 'Added ' + social.map((k) => BRAND_ICONS[k][0]).join(', ') + ' links' });
    } else if (/\b(?:dark mode|dark theme|darker theme|make it dark|go dark|night mode|black background)\b/i.test(c) || /\bdark\b/i.test(c) && /\b(?:make|switch|turn|change|go|use)\b/i.test(c) && !/\b(?:text|font|button)\b/i.test(c)) {
      { const acc = colorFrom(c.replace(/\bblack\b/i, '')); ops.push({ op: 'mode', value: 'dark', accent: acc, label: 'Switched to a dark theme' + (acc ? ' with a ' + acc + ' accent' : '') }); }
    } else if (/\b(?:light mode|light theme|make it light|white background|lighter theme)\b/i.test(c) || /\blight\b/i.test(c) && /\b(?:make|switch|turn|change|go|use)\b/i.test(c) && !/\b(?:text|font|weight)\b/i.test(c)) {
      { const acc = colorFrom(c.replace(/\bwhite\b/i, '')); ops.push({ op: 'mode', value: 'light', accent: acc, label: 'Switched to a light theme' + (acc ? ' with a ' + acc + ' accent' : '') }); }
    } else if (/\bbackground\b/i.test(c) && colorFrom(c)) {
      const col = colorFrom(c.replace(/^.*\bbackground\b/i, '')) || colorFrom(c);
      ops.push({ op: 'background', value: col, label: 'Changed the background to ' + col });
    } else if (/\b(?:font|fonts|typeface|typography|type)\b/i.test(c) || /\b(?:serif|sans)\b/i.test(c)) {
      const f = FONT_WORDS.find(([re]) => re.test(c));
      if (f) ops.push({ op: 'font', value: f[1], label: 'Changed the fonts to ' + FONTS[f[1]].display + (FONTS[f[1]].body !== FONTS[f[1]].display ? ' with ' + FONTS[f[1]].body : '') });
      else if (/\b(?:different|another|change|new)\b/i.test(c)) ops.push({ op: 'font', value: null, label: 'Changed the fonts' });
    } else if (/\b(?:round(?:ed|er)?|pill|soft(?:er)? corners|curv\w*)\b/i.test(c)) {
      ops.push({ op: 'radius', value: /\b(?:very|more|super|pill)\b/i.test(c) ? 22 : 14, label: 'Rounded the corners' });
    } else if (/\b(?:sharp(?:er)?|square(?:d)?|no round\w*|hard) (?:corners|edges)\b|\bsquare\b|\bsharp(?:er)?\b/i.test(c)) {
      ops.push({ op: 'radius', value: 0, label: 'Squared off the corners' });
    } else if (/\b(?:smaller|shorter|tone down|less huge)\b.*\b(?:headline|hero|heading|title|text)\b|\b(?:headline|hero|heading|title)\b.*\b(?:smaller|shorter)\b/i.test(c)) {
      ops.push({ op: 'compactHero', value: true, label: 'Made the headline smaller' });
    } else if (/\b(?:bigger|larger|huge|more dramatic)\b.*\b(?:headline|hero|heading|title|text)\b|\b(?:headline|hero|heading|title)\b.*\b(?:bigger|larger)\b/i.test(c)) {
      ops.push({ op: 'compactHero', value: false, label: 'Made the headline bigger' });
    } else if (/\b(?:different|new|another|fresh|other)\s+(?:look|style|design|vibe|theme|palette|colou?r scheme|colou?rs)\b|\b(?:redesign|restyle|shuffle)\b/i.test(c)) {
      ops.push({ op: 'variant', label: 'Tried a different palette and type pairing' });
    } else if (colorFrom(c) && /\b(?:colou?r|accent|theme|make|change|switch|use|button|buttons|brand colou?r)\b/i.test(c)) {
      const col = colorFrom(c);
      ops.push({ op: 'accent', value: col, label: 'Changed the accent color to ' + col });
    } else if (/\b(?:hero)\b.*\b(?:photo|image|picture)\b/i.test(c)) {
      ops.push({ op: 'hero', value: 'full-image', label: 'Switched to a photo hero' });
    } else if (/\b(?:hero)\b.*\b(?:text|type|typographic|minimal|no (?:photo|image))\b/i.test(c)) {
      ops.push({ op: 'hero', value: 'type-led', label: 'Switched to a text-led hero' });
    }
    if (ops.length === before && !(lit && /^\W*$/.test(c))) unhandled.push(c);
  }
  return { ops, unhandled };
}
/** Applies parsed edits to the spec. Returns the new spec and what changed. */
export function applyEditOps(spec, ops) {
  const s = JSON.parse(JSON.stringify(spec));
  const notes = [];
  const textPatches = [];
  const dir = DIRECTIONS[s.category] || DIRECTIONS.business;
  for (const o of ops) {
    if (o.op === 'brand') { const old = s.brand; s.content = deepReplace(s.content, old, o.value); s.brand = o.value; textPatches.push([old, o.value]); }
    else if (o.op === 'content') { const old = s.content[o.key]; if (typeof old === 'string') textPatches.push([old, o.value]); s.content[o.key] = o.value; }
    else if (o.op === 'replaceText') { s.content = deepReplace(s.content, o.from, o.to); textPatches.push([o.from, o.to]); }
    else if (o.op === 'hide') s.hiddenSections = [...new Set([...(s.hiddenSections || []), ...o.value])];
    else if (o.op === 'unhide') s.hiddenSections = (s.hiddenSections || []).filter((x) => !o.value.includes(x));
    else if (o.op === 'logo') s.logo = o.value;
    else if (o.op === 'logoStyle') { s.logo = 'mark'; const cur = s.design.logoStyle || LOGO_STYLES[hash(s.brand + ':' + s.category) % LOGO_STYLES.length]; s.design.logoStyle = LOGO_STYLES[(LOGO_STYLES.indexOf(cur) + 1) % LOGO_STYLES.length]; }
    else if (o.op === 'brandsSet') { s.brands = { ...(s.brands || BRAND_SETS[s.category] || {}) }; s.brands[o.key] = o.value; }
    else if (o.op === 'socialRemove') { s.brands = { ...(s.brands || BRAND_SETS[s.category] || {}) }; s.brands.social = (s.brands.social || []).filter((k) => !o.value.includes(k)); }
    else if (o.op === 'socialAdd') { s.brands = { ...(s.brands || BRAND_SETS[s.category] || {}) }; s.brands.social = [...new Set([...(s.brands.social || []), ...o.value])]; }
    else if (o.op === 'mode') {
      const pick2 = dir.palettes.find((p) => (p.mode || 'light') === o.value && p.name !== s.design.palette.name);
      s.design.palette = o.accent ? paletteFor(o.value, o.accent, s.design.palette) : (pick2 ? { ...pick2 } : paletteFor(o.value, null, s.design.palette));
    }
    else if (o.op === 'background') s.design.palette = backgroundPalette(o.value, s.design.palette);
    else if (o.op === 'accent') s.design.palette = { ...s.design.palette, name: s.design.palette.name.replace(/ \(custom accent\)$/, '') + ' (custom accent)', accent: o.value };
    else if (o.op === 'font') { const opts = Object.keys(FONTS).filter((k) => k !== s.design.font); s.design.font = o.value || opts[hash(s.prompt + s.design.font) % opts.length]; }
    else if (o.op === 'radius') s.design.radius = o.value;
    else if (o.op === 'addSection') { if (!o.content) continue; s.customSections = [...(s.customSections || []), { id: uniqueSectionId(o.topic, s.customSections || []), ...o.content }]; }
    else if (o.op === 'compactHero') s.design.compactHero = o.value;
    else if (o.op === 'hero') s.design.hero = o.value;
    else if (o.op === 'variant') {
      const i = dir.palettes.findIndex((p) => p.name === s.design.palette.name);
      s.design.palette = { ...dir.palettes[(i + 1) % dir.palettes.length] };
      const fi = dir.fonts.indexOf(s.design.font);
      s.design.font = dir.fonts[(fi + 1) % dir.fonts.length];
    }
    notes.push(o.label);
  }
  return { spec: s, notes, textPatches };
}
function escText(t) { return esc(String(t)); }
/**
 * Merges a rebuild with the current files. Untouched files are replaced; edited files get
 * targeted patches so manual or model edits are kept.
 */
export function mergeStudioEdit(spec, nextSpec, currentFiles, textPatches) {
  const fresh = buildFromSpec(nextSpec);
  const out = { ...currentFiles };
  const kept = [];
  Object.entries(fresh.files).forEach(([path, text]) => {
    const cur = currentFiles[path];
    const untouched = cur == null || (spec.built && spec.built[path] === fileHash(cur));
    if (untouched) { out[path] = text; return; }
    kept.push(path);
    let next = cur;
    if (/\.css$/i.test(path)) {
      const root = /:root\s*\{[\s\S]*?\n\}/;
      const freshRoot = text.match(root);
      if (freshRoot && root.test(next)) next = next.replace(root, freshRoot[0]);
    } else if (/\.html?$/i.test(path)) {
      const fontLink = text.match(/<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com[^"]*">/);
      if (fontLink) next = next.replace(/<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com[^"]*">/, fontLink[0]);
      const theme = text.match(/<meta name="theme-color" content="[^"]*">/);
      if (theme) next = next.replace(/<meta name="theme-color" content="[^"]*">/, theme[0]);
      const icon = text.match(/<link rel="icon" href="[^"]*">/);
      next = next.replace(/<link rel="icon" href="[^"]*">\n?/, icon ? icon[0] + '\n' : '');
      const marks = text.match(/<svg[^>]*class="logo-mark"[\s\S]*?<\/svg>/);
      next = next.replace(/<svg[^>]*class="logo-mark"[\s\S]*?<\/svg>/g, marks ? marks[0] : '');
      for (const [from, to] of textPatches || []) if (from) next = next.split(escText(from)).join(escText(to));
      const added = (nextSpec.customSections || []).filter((cs) => !new RegExp('id="' + cs.id + '"').test(next));
      if (added.length) next = insertCustomSections(next, added);
      if (nextSpec.hiddenSections && nextSpec.hiddenSections.length) next = removeSections(next, nextSpec.hiddenSections);
    }
    out[path] = next;
  });
  const built = {};
  Object.entries(out).forEach(([k, v]) => { if (fresh.files[k] === v) built[k] = fileHash(v); });
  return { files: out, kept, spec: { ...nextSpec, built }, plan: fresh.plan, tests: fresh.tests, credits: fresh.credits };
}
function uniqueSectionId(topic, list) {
  let base = 'sec-' + (slug(topic).slice(0, 24) || 'more');
  let id = base, n = 2;
  while (list.some((x) => x.id === id)) id = base + '-' + n++;
  return id;
}
export function customSectionHtml(cs, i) {
  const items = (cs.items || []).slice(0, 6);
  return `<section class="section${i % 2 ? '' : ' band'}" id="${esc(cs.id)}"><div class="container"><h2 class="section-title">${esc(cs.title)}</h2>${cs.text ? `<p class="lede">${esc(cs.text)}</p>` : ''}${items.length ? `<div class="custom-grid">${items.map((it) => `<article class="custom-card">${it.icon && ICONS[it.icon] ? icon(it.icon, 22) : ''}<h3>${esc(it.title)}</h3><p class="muted">${esc(it.text)}</p></article>`).join('')}</div>` : ''}</div></section>`;
}
function insertCustomSections(html, list) {
  const block = list.map((cs, i) => customSectionHtml(cs, i)).join('\n');
  return /<\/main>/.test(html) ? html.replace(/<\/main>/, block + '\n</main>') : html.replace(/<footer\b/, block + '\n<footer');
}
/** Messages asking a model for one new section, as JSON. */
export function sectionPrompt(spec, topic) {
  return [
    { role: 'system', content: 'You write one section of website copy. Reply with ONLY valid JSON: {"title":"max 8 words","text":"max 30 words","items":[{"title":"max 5 words","text":"max 18 words"}]} with 0 to 4 items. Plain, specific language. No filler words (seamless, elevate, unlock, revolutionize, cutting-edge), no em dashes, no lorem ipsum. Do not invent awards, statistics, or customer names.' },
    { role: 'user', content: 'Website: ' + spec.brand + ' (' + spec.category + '). Original request: "' + String(spec.prompt).slice(0, 200) + '". Tagline: "' + (spec.content.tagline || '') + '".\nWrite a section about: ' + String(topic).slice(0, 160) }
  ];
}
export function parseSection(raw, topic) {
  const t = String(raw || '');
  const m = t.match(/\{[\s\S]*\}/);
  if (!m) return null;
  let j;
  try { j = JSON.parse(m[0]); } catch (e) { return null; }
  const clean = (x, n) => String(x || '').replace(FILLER, '').replace(/\s*[—–]\s*/g, ', ').replace(/\s{2,}/g, ' ').trim().slice(0, n);
  const title = clean(j.title, 80);
  if (!title) return null;
  const items = (Array.isArray(j.items) ? j.items : []).map((it) => ({ title: clean(it && it.title, 60), text: clean(it && it.text, 200) })).filter((it) => it.title && it.text).slice(0, 4);
  return { title, text: clean(j.text, 260), items, topic: String(topic || '') };
}
/** Like studioEdit, but asks writeSection(messages) for copy when the user adds a section. */
export async function studioEditAsync(spec, currentFiles, request, opts) {
  const o = opts || {};
  const parsed = checkOpsAgainstPage(parseStudioEdit(request, spec), currentFiles);
  const needs = [];
  for (const op of parsed.ops) {
    if (op.op !== 'addSection') continue;
    let content = null;
    if (o.writeSection) { try { content = parseSection(await o.writeSection(sectionPrompt(spec, op.topic)), op.topic); } catch (e) { content = null; } }
    if (content) op.content = content; else needs.push(op.topic);
  }
  const ops = parsed.ops.filter((op) => op.op !== 'addSection' || op.content);
  if (!ops.length) return { handled: false, unhandled: parsed.unhandled, missing: parsed.missing, needsModel: needs };
  const applied = applyEditOps(spec, ops);
  const merged = mergeStudioEdit(spec, applied.spec, currentFiles, applied.textPatches);
  return { handled: true, notes: applied.notes, unhandled: parsed.unhandled, needsModel: needs, ...merged };
}

/** Drops edits that target things the page doesn't have, and says why. */
function checkOpsAgainstPage(parsed, files) {
  const html = String((files && files['index.html']) || '');
  const ops = [];
  const missing = [];
  for (const op of parsed.ops) {
    if (op.op === 'hide') {
      const present = op.value.filter((id) => new RegExp('id="' + id + '"').test(html));
      if (!present.length) { missing.push(op.label.replace(/^Removed the /, '').replace(/ section$/, '') + ' (this site has no such section)'); continue; }
      ops.push({ ...op, value: present });
    } else if (op.op === 'replaceText') {
      if (!html.includes(esc(op.from)) && !html.includes(op.from)) { missing.push('“' + op.from + '” (that text isn’t on the page)'); continue; }
      ops.push(op);
    } else ops.push(op);
  }
  return { ops, unhandled: parsed.unhandled.concat(missing), missing };
}

/** One call: parse, apply, merge. handled=false means nothing was understood (send it to the model). */
export function studioEdit(spec, currentFiles, request) {
  const parsed = checkOpsAgainstPage(parseStudioEdit(request, spec), currentFiles);
  if (!parsed.ops.length) return { handled: false, unhandled: parsed.unhandled, missing: parsed.missing };
  const applied = applyEditOps(spec, parsed.ops);
  const merged = mergeStudioEdit(spec, applied.spec, currentFiles, applied.textPatches);
  return { handled: true, notes: applied.notes, unhandled: parsed.unhandled, ...merged };
}


/* ---------- render check: runs INSIDE the rendered page ---------- */
/**
 * Measures the real rendered page. Self-contained so it can be injected into a
 * sandboxed preview iframe (no same-origin access needed) or run by a browser driver.
 * Returns { viewport, width, metrics, issues: [{ id, severity, detail }], tests: [...] }.
 */
export function pageAudit(viewport, tests, runTests) {
  var W = window.innerWidth, doc = document, issues = [];
  var add = function (id, severity, detail) { issues.push({ id: id, severity: severity, detail: String(detail).slice(0, 220) }); };
  var vis = function (el) { if (!el) return false; var s = getComputedStyle(el); if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) === 0) return false; var r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  var desc = function (el) { return el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : ''); };
  var parse = function (c) { var m = String(c).match(/rgba?\(([^)]+)\)/); if (!m) return null; var p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  var lum = function (c) { return [c.r, c.g, c.b].map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }).reduce(function (a, v, i) { return a + v * [0.2126, 0.7152, 0.0722][i]; }, 0); };
  var overMedia = function (el) {
    var r = el.getBoundingClientRect();
    for (var n = el.parentElement; n && n !== doc.body; n = n.parentElement) {
      var media = n.querySelectorAll(':scope > img, :scope > canvas, :scope > video');
      for (var i = 0; i < media.length; i++) {
        var ms = getComputedStyle(media[i]);
        if (ms.position !== 'absolute' && ms.position !== 'fixed') continue;
        var m = media[i].getBoundingClientRect();
        if (m.left <= r.left && m.right >= r.right && m.top <= r.top && m.bottom >= r.bottom) return true;
      }
    }
    return false;
  };
  var bgOf = function (el) {
    if (overMedia(el)) return null;
    for (var n = el; n && n.nodeType === 1; n = n.parentElement) {
      var s = getComputedStyle(n);
      if (s.backgroundImage && s.backgroundImage !== 'none') return null;
      var c = parse(s.backgroundColor);
      if (c && c.a > 0.85) return c;
    }
    return parse(getComputedStyle(doc.body).backgroundColor) || { r: 255, g: 255, b: 255, a: 1 };
  };
  var metrics = { scrollWidth: doc.documentElement.scrollWidth, height: doc.documentElement.scrollHeight };

  // document basics
  if (!doc.title || doc.title.length < 3) add('missing_title', 'major', 'No page title');
  if (!doc.querySelector('meta[name="viewport"]')) add('missing_viewport', 'major', 'No viewport meta tag');
  if (!doc.documentElement.lang) add('missing_lang', 'minor', 'html lang missing');
  if (!doc.querySelector('meta[name="description"]')) add('missing_description', 'minor', 'No meta description');
  var h1s = doc.querySelectorAll('h1');
  if (h1s.length !== 1) add('h1_count', 'minor', h1s.length + ' h1 elements');

  // unstyled page (the original failure): serif default font, default blue links, no stylesheet
  var bodyFont = getComputedStyle(doc.body).fontFamily.toLowerCase();
  var styled = doc.styleSheets.length > 0 && Array.prototype.some.call(doc.styleSheets, function (s) { try { return s.cssRules && s.cssRules.length > 5; } catch (e) { return true; } });
  if (!styled || /^\s*"?times/.test(bodyFont)) add('unstyled', 'critical', 'Page renders with browser default styles (font: ' + bodyFont.slice(0, 40) + ')');
  var defaultLinks = Array.prototype.filter.call(doc.querySelectorAll('a'), function (a) { return vis(a) && getComputedStyle(a).color === 'rgb(0, 0, 238)'; }).length;
  if (defaultLinks > 2) add('default_links', 'major', defaultLinks + ' links still use the browser default blue');

  // horizontal overflow
  if (metrics.scrollWidth > W + 1) {
    var off = Array.prototype.filter.call(doc.body.querySelectorAll('*'), function (el) { var r = el.getBoundingClientRect(); return r.right > W + 1 && r.width > 0 && getComputedStyle(el).position !== 'fixed'; }).slice(0, 3).map(desc);
    add('overflow_x', 'critical', 'Page is ' + metrics.scrollWidth + 'px wide in a ' + W + 'px viewport: ' + off.join(', '));
  }

  // images
  var imgs = Array.prototype.slice.call(doc.images);
  metrics.images = imgs.length;
  imgs.forEach(function (im) {
    if (im.complete && im.naturalWidth === 0 && vis(im)) add('broken_image', 'major', (im.getAttribute('src') || '').slice(0, 80));
    if (!im.hasAttribute('alt')) add('img_alt', 'minor', (im.getAttribute('src') || '').slice(0, 60));
  });

  // text contrast (WCAG 2), sampled
  var checked = 0, low = [];
  Array.prototype.forEach.call(doc.querySelectorAll('h1,h2,h3,p,a,button,li,dt,dd,label,span,td,th,figcaption,blockquote'), function (el) {
    if (checked > 260 || !vis(el)) return;
    var own = Array.prototype.some.call(el.childNodes, function (n) { return n.nodeType === 3 && n.textContent.trim().length > 1; });
    if (!own) return;
    var s = getComputedStyle(el), fg = parse(s.color), bg = bgOf(el);
    if (!fg || !bg || fg.a < 0.5) return;
    checked++;
    var L1 = lum(fg), L2 = lum(bg), ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    var size = parseFloat(s.fontSize), bold = Number(s.fontWeight) >= 600;
    var need = size >= 24 || (size >= 18.66 && bold) ? 3 : 4.5;
    if (ratio < need) low.push(desc(el) + ' ' + ratio.toFixed(2) + ':1');
  });
  metrics.contrastChecked = checked;
  if (low.length) add('low_contrast', low.length > 3 ? 'major' : 'minor', low.length + ' text elements below WCAG AA: ' + low.slice(0, 3).join('; '));

  // typography floor
  var tiny = Array.prototype.filter.call(doc.querySelectorAll('p,a,li,span,button,label,td'), function (el) { return vis(el) && el.textContent.trim() && parseFloat(getComputedStyle(el).fontSize) < 12.5 && el.getBoundingClientRect().top < window.innerHeight; }).length;
  if (tiny > 2) add('tiny_text', 'minor', tiny + ' text elements smaller than 13px above the fold');

  // touch targets on small screens
  if (W < 600) {
    var small = Array.prototype.filter.call(doc.querySelectorAll('a.btn, button, [role="tab"], input, select'), function (el) { if (!vis(el)) return false; var r = el.getBoundingClientRect(); return r.height < 40 || r.width < 40; }).slice(0, 4).map(desc);
    if (small.length) add('tap_targets', 'minor', 'Controls under 40px: ' + small.join(', '));
  }

  // fake links / empty handlers
  var fake = Array.prototype.filter.call(doc.querySelectorAll('a[href="#"], a:not([href])'), vis).length;
  if (fake) add('dead_links', 'major', fake + ' links go nowhere');

  // hero and sections
  var first = doc.querySelector('main > section, main > *');
  if (first) {
    var fr = first.getBoundingClientRect();
    if (fr.height < 160 && !doc.querySelector('.app')) add('weak_hero', 'major', 'Opening section is only ' + Math.round(fr.height) + 'px tall');
  } else if (!doc.querySelector('.app')) add('no_main', 'major', 'No main content');
  Array.prototype.forEach.call(doc.querySelectorAll('main section'), function (s) { if (vis(s) && s.getBoundingClientRect().height < 60 && !s.textContent.trim() && !s.querySelector('img,svg,canvas')) add('empty_section', 'minor', desc(s)); });

  // fonts
  try { metrics.fontsLoaded = doc.fonts ? doc.fonts.status : 'unknown'; } catch (e) {}

  var result = { viewport: viewport, width: W, metrics: metrics, issues: issues, tests: [] };
  if (!runTests || !tests || !tests.length) return Promise.resolve(result);

  // interaction tests, run in order on the live page
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var q = function (s) { return doc.querySelector(s); };
  var qa = function (s) { return Array.prototype.slice.call(doc.querySelectorAll(s)); };
  var initial = {};
  qa('[data-device-color]').forEach(function (e, i) { initial[i] = e.getAttribute('fill'); });
  var run = function (t) {
    var steps = t.steps || [];
    var p = Promise.resolve();
    steps.forEach(function (st) {
      p = p.then(function () {
        if (st.click) { var el = q(st.click); if (!el) throw new Error('missing ' + st.click); el.click(); }
        if (st.clickNth) { var els = qa(st.clickNth[0]); var e2 = els[st.clickNth[1]]; if (!e2) throw new Error('missing ' + st.clickNth[0] + '[' + st.clickNth[1] + ']'); e2.click(); }
        if (st.select) { var sel = q(st.select[0]); sel.value = st.select[1]; sel.dispatchEvent(new Event('change', { bubbles: true })); }
        if (st.type) { var inp = q(st.type[0]); inp.value = st.type[1]; inp.dispatchEvent(new Event('input', { bubbles: true })); }
        if (st.submit) { var f = q(st.submit); if (!f) throw new Error('missing form'); if (f.requestSubmit) f.requestSubmit(); else f.dispatchEvent(new Event('submit', { cancelable: true })); }
        if (st.key) doc.dispatchEvent(new KeyboardEvent('keydown', { key: st.key, bubbles: true }));
        return wait(120);
      });
    });
    return p.then(function () {
      var fails = [];
      (t.expect || []).forEach(function (ex) {
        if (ex.visible && !qa(ex.visible).some(vis)) fails.push('not visible: ' + ex.visible);
        if (ex.hidden && qa(ex.hidden).some(vis)) fails.push('still visible: ' + ex.hidden);
        if (ex.text && (q(ex.text[0]) || {}).textContent !== ex.text[1]) fails.push(ex.text[0] + ' text is "' + ((q(ex.text[0]) || {}).textContent || '') + '"');
        if (ex.notText && ((q(ex.notText[0]) || {}).textContent || '') === ex.notText[1]) fails.push(ex.notText[0] + ' is still ' + ex.notText[1]);
        if (ex.textMatches && !new RegExp(ex.textMatches[1]).test(((q(ex.textMatches[0]) || {}).textContent || '').trim())) fails.push(ex.textMatches[0] + ' has no expected text');
        if (ex.attr && ((q(ex.attr[0]) || { getAttribute: function () { return null; } }).getAttribute(ex.attr[1])) !== ex.attr[2]) fails.push(ex.attr[0] + ' ' + ex.attr[1] + ' != ' + ex.attr[2]);
        if (ex.attrDiffers) { var el2 = q(ex.attrDiffers[0]); if (!el2 || el2.getAttribute(ex.attrDiffers[1]) === initial[0]) fails.push(ex.attrDiffers[0] + ' did not change'); }
        if (ex.open && !q(ex.open + '[open]')) fails.push('no open ' + ex.open);
        if (ex.countVisible) { var n = qa(ex.countVisible[0]).filter(function (e) { return !e.hidden; }).length; if (n !== ex.countVisible[1]) fails.push(n + ' visible, expected ' + ex.countVisible[1]); }
        if (ex.filterConsistent) { var shown = qa(ex.filterConsistent).filter(function (e) { return !e.hidden; }); var cats = shown.map(function (e) { return e.getAttribute('data-category'); }); var all = qa(ex.filterConsistent).length; if (!shown.length || shown.length === all || new Set(cats).size !== 1) fails.push('filter showed ' + shown.length + '/' + all); }
        if (ex.sortedBy) { var vals = qa(ex.sortedBy[0]).filter(function (e) { return !e.hidden && !(e.closest('tr') || {}).hidden; }).map(function (e) { return Number(e.getAttribute(ex.sortedBy[1])); }); for (var i = 1; i < vals.length; i++) if (vals[i] < vals[i - 1]) { fails.push('not sorted ascending: ' + vals.join(',')); break; } }
      });
      return { name: t.name, pass: !fails.length, detail: fails.join('; ') };
    }).catch(function (e) { return { name: t.name, pass: false, detail: String(e && e.message || e) }; });
  };
  var chain = Promise.resolve();
  tests.filter(function (t) { return (t.viewport || 'desktop') === viewport || (viewport === 'mobile' && t.viewport === 'mobile'); }).forEach(function (t) {
    chain = chain.then(function () { return run(t).then(function (r) { result.tests.push(r); }); });
  });
  return chain.then(function () { return result; });
}
export const AUDIT_SOURCE = pageAudit.toString();

/* ---------- scoring + fixes ---------- */
const WEIGHT = { critical: 25, major: 10, minor: 3 };
export function scoreAudits(audits, consoleErrors) {
  const all = audits.flatMap((a) => a.issues.map((i) => ({ ...i, viewport: a.viewport })));
  const tests = audits.flatMap((a) => a.tests || []);
  const penalty = all.reduce((s, i) => s + (WEIGHT[i.severity] || 3), 0) + (consoleErrors || []).length * 10;
  const passRate = tests.length ? tests.filter((t) => t.pass).length / tests.length : 1;
  const score = Math.max(0, Math.round(100 - penalty - (1 - passRate) * 40));
  return { score, issues: all, tests, passRate, blocking: all.filter((i) => i.severity !== 'minor').length + tests.filter((t) => !t.pass).length + (consoleErrors || []).length };
}

/** Turn measured problems into generator changes. Returns { overrides, extraCss, notes } */
export function planFixes(scored, prev) {
  const ov = { ...(prev && prev.overrides) };
  let css = (prev && prev.extraCss) || '';
  const notes = [];
  const has = (id) => scored.issues.some((i) => i.id === id);
  if (has('low_contrast')) { ov.strictContrast = true; notes.push('raised text contrast'); }
  if (has('overflow_x')) {
    ov.compactHero = true;
    if (!css.includes('/* fix:overflow */')) css += '\n/* fix:overflow */\nmain, section, .container { max-width: 100%; }\nh1, h2, h3, p, a, li, td { overflow-wrap: anywhere; }\n.table-wrap { max-width: 100%; }\n';
    notes.push('fixed horizontal overflow');
  }
  if (has('tap_targets') && !css.includes('/* fix:targets */')) { css += '\n/* fix:targets */\n@media (max-width: 600px) { .btn, button, [role="tab"], input, select { min-height: 44px; } .icon-btn { min-width: 44px; } }\n'; notes.push('enlarged touch targets'); }
  if (has('tiny_text') && !css.includes('/* fix:text */')) { css += '\n/* fix:text */\n:root { --step--1: .875rem; }\n'; notes.push('raised small text to 14px'); }
  if (has('weak_hero')) { ov.hero = DIRECTIONS[(prev && prev.category) || 'business'] ? 'full-image' : ov.hero; notes.push('gave the opening section more presence'); }
  if (has('broken_image')) { ov.dropImages = true; notes.push('replaced images that failed to load with generated art'); }
  return { overrides: ov, extraCss: css, notes };
}

/* ---------- optional vision review (only with a vision-capable model) ---------- */
export const VISION_FIXES = ['hero_weak', 'low_contrast', 'cramped_spacing', 'text_overflow', 'cluttered', 'looks_unstyled', 'images_irrelevant'];
export function visionPrompt(plan, viewport) {
  return 'You are reviewing a screenshot of a ' + plan.category + ' website (' + viewport + ' view) for visual quality. ' +
    'Reply with ONLY JSON: {"score":0-100,"problems":[{"id":one of ' + JSON.stringify(VISION_FIXES) + ',"where":"short location","why":"max 15 words"}]}. ' +
    'Report only problems you can actually see. If it looks polished, return an empty problems list.';
}
export function parseVision(text) {
  try { const s = String(text || ''); const j = JSON.parse(s.slice(s.indexOf('{'), s.lastIndexOf('}') + 1)); return { score: Math.max(0, Math.min(100, Number(j.score) || 0)), problems: (j.problems || []).filter((p) => p && VISION_FIXES.includes(p.id)).slice(0, 6) }; } catch (e) { return null; }
}
export function visionToIssues(v) {
  if (!v) return [];
  const map = { hero_weak: 'weak_hero', low_contrast: 'low_contrast', cramped_spacing: 'cramped', text_overflow: 'overflow_x', cluttered: 'cluttered', looks_unstyled: 'unstyled', images_irrelevant: 'broken_image' };
  return v.problems.map((p) => ({ id: map[p.id], severity: 'minor', detail: 'vision: ' + (p.where || '') + ' ' + (p.why || ''), source: 'vision' }));
}

/* ---------- the build loop ---------- */
export const VIEWPORTS = [{ name: 'desktop', width: 1280, height: 860 }, { name: 'tablet', width: 820, height: 1100 }, { name: 'mobile', width: 390, height: 844 }];
/**
 * Plan → write → render → inspect → fix → re-render, up to `maxRounds`.
 * Environment hooks (all async, all optional except render):
 *   writeCopy(messages) → model text            (small model writes the copy)
 *   findImages(slots)   → { slotId: {url,...} } (real search results only)
 *   render(files, viewport, tests) → { audit, consoleErrors, screenshot? }
 *   review(screenshot, prompt) → vision model text (only when a vision model exists)
 *   onStep(label, detail)
 */
export async function runStudio(prompt, hooks, opts) {
  const h = hooks || {};
  const o = opts || {};
  const step = (a, b) => { try { h.onStep && h.onStep(a, b); } catch (e) {} };
  const maxRounds = o.maxRounds || 3;
  const plan = planSite(prompt, o);
  step('plan', plan.design.direction + ' · ' + plan.design.palette.name + ' · ' + plan.design.font.display + ' / ' + plan.design.font.body);
  let content = defaultContent(plan);
  let brand = plan.brand, copySource = 'built-in';
  if (h.writeCopy) {
    try {
      const raw = await h.writeCopy(contentPrompt(plan));
      const merged = mergeContent(plan, content, raw);
      if (merged.used.length) { content = merged.content; brand = merged.brand; copySource = 'model (' + merged.used.join(', ') + ')'; }
    } catch (e) { copySource = 'built-in (model failed: ' + String(e.message || e).slice(0, 60) + ')'; }
  }
  step('copy', copySource);
  plan.brand = brand;
  let images = {};
  const slots = imageSlots(plan, content);
  if (h.findImages && slots.length && !o.noImages) {
    try { images = (await h.findImages(slots)) || {}; } catch (e) { images = {}; }
  }
  step('images', Object.keys(images).filter((k) => images[k] && images[k].url).length + ' real photos, ' + (slots.length - Object.keys(images).filter((k) => images[k] && images[k].url).length) + ' generated illustrations');
  let fixes = { overrides: {}, extraCss: '', notes: [], category: plan.category };
  const rounds = [];
  let best = null;
  for (let round = 1; round <= maxRounds; round++) {
    if (round > 1) {
      plan.design = designSystem(plan.category, prompt + (o.variant || ''), { ...(o.design || {}), ...fixes.overrides });
      if (fixes.overrides.dropImages) images = {};
    }
    const site = buildSite(plan, content, images, { brand, extraCss: fixes.extraCss });
    step('build', 'Round ' + round + ': ' + Object.keys(site.files).length + ' files');
    if (!h.render) { best = { site, score: null, round, audits: [], fixes, images }; break; }
    const audits = [];
    const consoleErrors = [];
    let vision = null;
    for (const vp of (o.viewports || VIEWPORTS)) {
      const r = await h.render(site.files, vp, site.tests);
      if (r && r.audit) audits.push(r.audit);
      (r && r.consoleErrors || []).forEach((e) => consoleErrors.push(vp.name + ': ' + e));
      if (h.review && r && r.screenshot && (vp.name === 'desktop' || vp.name === 'mobile')) {
        try { const v = parseVision(await h.review(r.screenshot, visionPrompt(plan, vp.name))); if (v) { vision = vision || {}; vision[vp.name] = v; audits[audits.length - 1].issues.push(...visionToIssues(v)); } } catch (e) {}
      }
    }
    const scored = scoreAudits(audits, consoleErrors);
    rounds.push({ round, score: scored.score, blocking: scored.blocking, issues: scored.issues.map((i) => i.viewport + ': ' + i.id + ' (' + i.detail + ')'), tests: scored.tests, consoleErrors, vision, fixes: fixes.notes.slice() });
    step('check', 'Round ' + round + ': score ' + scored.score + ', ' + scored.blocking + ' blocking, tests ' + scored.tests.filter((t) => t.pass).length + '/' + scored.tests.length);
    if (!best || scored.score > best.score) best = { site, score: scored.score, round, audits, scored, fixes, images };
    if (!scored.blocking && scored.issues.length <= 1) break;
    const next = planFixes(scored, fixes);
    if (next.notes.length === fixes.notes.length && JSON.stringify(next.overrides) === JSON.stringify(fixes.overrides) && next.extraCss === fixes.extraCss) break; // nothing new to try
    fixes = { ...next, category: plan.category };
    step('fix', next.notes.join(', '));
  }
  const spec = studioSpec({ prompt, plan, brand, content, images: best.images, extraCss: best.fixes.extraCss, overrides: { ...(o.design || {}), ...best.fixes.overrides }, files: best.site.files });
  return { plan, brand, content, copySource, files: best.site.files, title: best.site.title, credits: best.site.credits, tests: best.site.tests, score: best.score, bestRound: best.round, rounds, skills: plan.skills, spec };
}
