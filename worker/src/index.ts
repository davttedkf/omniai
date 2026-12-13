interface KVNamespace {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
}
type ExportedHandler<Env> = { fetch(request: Request, env: Env): Promise<Response> };

interface Env {
  RATE_LIMIT: KVNamespace;
  ALLOWED_ORIGIN: string;
  CLOUDFLARE_ACCOUNT_ID: string;
  CLOUDFLARE_API_TOKEN: string;
  OMNI_SESSION_HMAC_SECRET: string;
}

const MODEL = '@cf/black-forest-labs/flux-1-schnell';
const WINDOW_SECONDS = 60;
const MAX_REQUESTS_PER_WINDOW = 6;
const MAX_PROMPT_LENGTH = 1_000;

const json = (body: unknown, status = 200, origin?: string) => new Response(JSON.stringify(body), {
  status,
  headers: {
    'content-type': 'application/json; charset=utf-8',
    ...(origin ? { 'access-control-allow-origin': origin, vary: 'Origin' } : {}),
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
  },
});

function allowedOrigin(request: Request, env: Env) {
  const origin = request.headers.get('Origin');
  return origin && origin === env.ALLOWED_ORIGIN ? origin : null;
}

function base64UrlDecode(value: string) {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((value.length + 3) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

async function verifySession(request: Request, env: Env): Promise<string | null> {
  // Tokens are issued by your real auth backend; browser-local accounts are not trusted here.
  try {
    const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
    if (!token) return null;
    const [payloadPart, signature] = token.split('.');
    if (!payloadPart || !signature) return null;
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.OMNI_SESSION_HMAC_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
    const valid = await crypto.subtle.verify('HMAC', key, base64UrlDecode(signature), new TextEncoder().encode(payloadPart));
    if (!valid) return null;
    const payload = JSON.parse(new TextDecoder().decode(base64UrlDecode(payloadPart)));
    if (!payload?.sub || !Number.isFinite(payload.exp) || payload.exp * 1000 <= Date.now()) return null;
    return String(payload.sub).slice(0, 128);
  } catch { return null; }
}

async function rateLimit(key: string, env: Env) {
  const bucket = `image:${key}:${Math.floor(Date.now() / (WINDOW_SECONDS * 1000))}`;
  const current = Number(await env.RATE_LIMIT.get(bucket) || '0');
  if (current >= MAX_REQUESTS_PER_WINDOW) return false;
  await env.RATE_LIMIT.put(bucket, String(current + 1), { expirationTtl: WINDOW_SECONDS + 5 });
  return true;
}

export default {
  async fetch(request, env): Promise<Response> {
    const origin = allowedOrigin(request, env);
    if (!origin) return json({ error: 'Origin not allowed.' }, 403);
    if (request.method === 'OPTIONS') return new Response(null, {
      status: 204,
      headers: {
        'access-control-allow-origin': origin,
        'access-control-allow-methods': 'POST, OPTIONS',
        'access-control-allow-headers': 'content-type, authorization',
        'access-control-max-age': '600',
        vary: 'Origin',
      },
    });
    if (request.method !== 'POST' || new URL(request.url).pathname !== '/api/images') return json({ error: 'Not found.' }, 404, origin);

    const userId = await verifySession(request, env);
    if (!userId) return json({ error: 'Sign in is required to create images.' }, 401, origin);
    if (!(await rateLimit(userId, env))) return json({ error: 'Too many image requests. Please wait a minute.' }, 429, origin);

    let body: { prompt?: unknown; seed?: unknown };
    try { body = await request.json(); } catch { return json({ error: 'Invalid request.' }, 400, origin); }
    const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
    if (!prompt || prompt.length > MAX_PROMPT_LENGTH) return json({ error: `Prompt must be between 1 and ${MAX_PROMPT_LENGTH} characters.` }, 400, origin);
    const seed = Number.isSafeInteger(body.seed) && Number(body.seed) >= 0 ? Number(body.seed) : Math.floor(Math.random() * 2 ** 31);

    try {
      const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(env.CLOUDFLARE_ACCOUNT_ID)}/ai/run/${MODEL}`, {
        method: 'POST',
        headers: { authorization: `Bearer ${env.CLOUDFLARE_API_TOKEN}`, 'content-type': 'application/json' },
        body: JSON.stringify({ prompt, seed }),
      });
      if (!response.ok) return json({ error: 'Image service is temporarily unavailable. Please try again.' }, 502, origin);
      const payload = await response.json() as { result?: { image?: string } };
      const image = payload.result?.image;
      if (!image || typeof image !== 'string') return json({ error: 'Image service returned an invalid response.' }, 502, origin);
      return json({ image: `data:image/jpeg;base64,${image}`, seed }, 200, origin);
    } catch {
      return json({ error: 'Image service is temporarily unavailable. Please try again.' }, 502, origin);
    }
  },
} satisfies ExportedHandler<Env>;
