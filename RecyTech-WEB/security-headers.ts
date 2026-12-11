/**
 * Fonte única dos headers de segurança e da CSP do frontend (independente de provedor de hospedagem).
 *
 * - `vite preview` e `vite dev` aplicam os headers via `server.headers`/`preview.headers`.
 * - O build injeta a CSP como `<meta http-equiv>` no `index.html` (defesa em profundidade: acompanha o
 *   artefato estático em qualquer servidor). A meta tag é só PARCIAL: o navegador ignora nela
 *   `frame-ancestors`, `report-uri`/`report-to` e `sandbox`, e ela não cobre respostas que não sejam o HTML
 *   (nem o próprio documento antes de a tag ser lida). Portanto o servidor que servir o `dist/` DEVE enviar
 *   TODOS os headers de `buildSecurityHeaders()` como headers HTTP — inclusive a CSP completa
 *   (`buildHeaderCsp`) — em todas as respostas (HTML, assets e o fallback de SPA).
 *   Veja `SECURITY-HEADERS.md` e `npm run headers:print -- <URL_DA_API>`.
 */

/**
 * Hosts externos de dados usados pelo navegador. Desde a REC-27 a geocodificação e a consulta de CEP
 * passam pelo backend (mesma origem da API, já no `connect-src`); aqui restam só os provedores de MAPA
 * (estilos, glyphs, sprites e tiles do MapLibre). NÃO reintroduza provedores de geocodificação.
 */
const EXTERNAL_CONNECT = [
  'https://tile.openstreetmap.org',
  'https://basemaps.cartocdn.com',
  'https://*.cartocdn.com',
  'https://tiles.openfreemap.org',
];

const EXTERNAL_IMG = ['https://*.openstreetmap.org', 'https://*.cartocdn.com', 'https://tiles.openfreemap.org'];

/** Converte a URL da API em origens HTTP e WebSocket permitidas no `connect-src`. */
export function apiConnectSources(apiUrl: string | undefined): string[] {
  if (!apiUrl) return [];
  let url: URL;
  try {
    url = new URL(apiUrl);
  } catch {
    return [];
  }
  const wsProtocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  return [url.origin, `${wsProtocol}//${url.host}`];
}

function serialize(directives: Record<string, string[]>): string {
  return Object.entries(directives)
    .map(([name, values]) => [name, ...values].join(' '))
    .join('; ');
}

function cspDirectives(apiUrl: string | undefined): Record<string, string[]> {
  return {
    'default-src': ["'self'"],
    'script-src': ["'self'"],
    // MapLibre e componentes React aplicam estilos inline.
    'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
    'font-src': ["'self'", 'https://fonts.gstatic.com'],
    'img-src': ["'self'", 'data:', 'blob:', ...EXTERNAL_IMG],
    'connect-src': ["'self'", ...apiConnectSources(apiUrl), ...EXTERNAL_CONNECT],
    // MapLibre usa Web Workers criados a partir de blob:.
    'worker-src': ["'self'", 'blob:'],
    'child-src': ["'self'", 'blob:'],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
  };
}

/** CSP aceita em `<meta http-equiv>` (sem `frame-ancestors`, ignorada nesse formato). */
export function buildMetaCsp(apiUrl: string | undefined): string {
  return serialize(cspDirectives(apiUrl));
}

/** CSP completa para envio como header HTTP. */
export function buildHeaderCsp(apiUrl: string | undefined): string {
  return serialize({ ...cspDirectives(apiUrl), 'frame-ancestors': ["'none'"] });
}

/**
 * Headers de segurança que o servidor do frontend deve enviar.
 * `includeCsp=false` no dev server: o React Refresh injeta script inline que a CSP bloquearia.
 */
export function buildSecurityHeaders(
  apiUrl: string | undefined,
  { includeCsp = true, https = false }: { includeCsp?: boolean; https?: boolean } = {},
): Record<string, string> {
  const headers: Record<string, string> = {
    'X-Frame-Options': 'DENY',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), payment=(), usb=(), geolocation=(self)',
    'Cross-Origin-Opener-Policy': 'same-origin',
  };
  if (includeCsp) headers['Content-Security-Policy'] = buildHeaderCsp(apiUrl);
  if (https) headers['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains';
  return headers;
}
