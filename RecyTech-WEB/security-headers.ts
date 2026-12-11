/**
 * Fonte única dos headers de segurança e da CSP do frontend (independente de provedor de hospedagem).
 *
 * - `vite preview` e `vite dev` aplicam os headers via `server.headers`/`preview.headers`.
 * - O build injeta a CSP como `<meta http-equiv>` no `index.html`, então a política acompanha o
 *   artefato estático em qualquer servidor. Diretivas que só valem como header HTTP
 *   (`frame-ancestors`) e os demais headers precisam ser replicados pelo servidor que servir o `dist/`
 *   (use `buildSecurityHeaders()` como referência).
 */

/** Hosts externos de dados usados pelo app (geocodificação, CEP e mapas). */
const EXTERNAL_CONNECT = [
  'https://viacep.com.br',
  'https://tile.openstreetmap.org',
  'https://basemaps.cartocdn.com',
  'https://*.cartocdn.com',
  'https://tiles.openfreemap.org',
  'https://nominatim.openstreetmap.org',
  'https://photon.komoot.io',
  'https://ipwho.is',
  'https://get.geojs.io',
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
