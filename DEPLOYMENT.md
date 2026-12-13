# Omni AI deployment notes

## Image generation Worker

The browser calls `POST /api/images`; only the Worker talks to Cloudflare Workers AI. The Worker rejects all origins except `ALLOWED_ORIGIN`, requires an expiring signed user token, validates prompts, and limits each signed user to six images per minute.

1. In `worker/wrangler.toml`, replace the KV namespace ID and the exact production origin.
2. From `worker/`, install Wrangler and authenticate with your Cloudflare account.
3. Set these secrets interactively; do not put their values in a file, Git commit, browser config, or frontend script:

   ```sh
   npx wrangler secret put CLOUDFLARE_API_TOKEN
   npx wrangler secret put CLOUDFLARE_ACCOUNT_ID
   npx wrangler secret put OMNI_SESSION_HMAC_SECRET
   ```

4. Deploy with `npx wrangler deploy`, then either route `/api/images` through the Worker on the same Omni domain or set `window.OMNI_CONFIG.imageApiUrl` to the deployed Worker URL.
5. Your real authentication backend must issue short-lived HMAC-signed `{ sub, exp }` tokens and expose them through `window.OMNI_CONFIG.getSessionToken`. The local browser-only login in this project is intentionally not trusted for billing-sensitive image requests.

The Worker uses `@cf/black-forest-labs/flux-1-schnell` through Cloudflare's server-side REST API. It never returns the token or account ID. Cloudflare usage/pricing is account-plan dependent, so review your Cloudflare plan and Workers AI limits before enabling this production route.

## Think mode / Ollama

This repository originally used WebLLM in the browser; it did not contain an Ollama integration. The new Think control discovers local models via `http://localhost:11434/api/tags` and inspects each with `/api/show`. It sends `think: true` to `/api/chat` only for models whose `thinking.values` support it. Reasoning chunks are never displayed.

For a stable model mapping, configure only public values before the app script loads:

```html
<script>
window.OMNI_CONFIG = {
  ollamaUrl: 'http://localhost:11434',
  ollamaModels: {
    'Omni 1B': 'your-1b-model',
    'Omni 3B': 'your-3b-model',
    'Omni 7B': 'your-7b-thinking-model'
  },
  imageApiUrl: 'https://your-worker.example/api/images',
  getSessionToken: async () => /* fetch a short-lived token from your auth backend */ ''
};
</script>
```

If Ollama is unavailable or a selected model has no thinking capability, Think remains unavailable rather than pretending to work. For a browser hosted on another origin, configure Ollama's allowed origins locally; never expose an unauthenticated Ollama server to the public internet.

## External services and cost policy

The project uses browser-local WebLLM, optional local Ollama, and the Cloudflare image Worker. No weather, location, or other live-data provider is added by this change. If weather is later added, use browser Geolocation only when requested and Open-Meteo's no-key public API with caching and attribution; Open-Meteo's free endpoint is for non-commercial use and has a documented 10,000-call/day limit, so it must not silently be used for commercial traffic.
