/* Omni deployment settings — edit per site. Nothing here is secret.
 *
 * searchApiUrl: full URL of your Cloudflare Worker's search route, e.g.
 *   'https://omniai-image-api.<your-subdomain>.workers.dev/api/search'
 *   Leave '' to use keyless Wikipedia search only.
 *   The Worker decides which sites may call it (ALLOWED_ORIGINS in wrangler.toml),
 *   so the same value works on GitHub Pages and on your custom domain.
 */
window.OMNI_CONFIG = Object.assign({
  searchApiUrl: ''
}, window.OMNI_CONFIG || {});
