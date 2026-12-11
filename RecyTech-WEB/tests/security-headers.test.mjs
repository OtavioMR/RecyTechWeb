import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  apiConnectSources,
  buildHeaderCsp,
  buildMetaCsp,
  buildSecurityHeaders,
} from '../security-headers.ts';

const API = 'https://api.exemplo.test';

function directives(csp) {
  return Object.fromEntries(
    csp.split(';').map((d) => {
      const [name, ...values] = d.trim().split(/\s+/);
      return [name, values];
    }),
  );
}

test('CSP via meta não contém diretivas ignoradas em <meta>; a de header contém frame-ancestors', () => {
  const meta = directives(buildMetaCsp(API));
  const header = directives(buildHeaderCsp(API));
  assert.equal(meta['frame-ancestors'], undefined);
  assert.deepEqual(header['frame-ancestors'], ["'none'"]);
  assert.equal(meta['report-uri'], undefined);
});

test('script-src é restrito a self (sem unsafe-inline/unsafe-eval/wasm-unsafe-eval/curingas)', () => {
  const d = directives(buildHeaderCsp(API));
  assert.deepEqual(d['script-src'], ["'self'"]);
  assert.deepEqual(d['default-src'], ["'self'"]);
  assert.deepEqual(d['object-src'], ["'none'"]);
  assert.deepEqual(d['base-uri'], ["'self'"]);
});

test('connect-src: API (http e WebSocket) + só provedores de mapa; nenhum provedor de geocodificação (REC-27)', () => {
  const d = directives(buildHeaderCsp(API));
  assert.ok(d['connect-src'].includes('https://api.exemplo.test'));
  assert.ok(d['connect-src'].includes('wss://api.exemplo.test'));
  const all = buildHeaderCsp(API);
  for (const host of ['nominatim', 'photon.komoot', 'viacep', 'ipwho', 'geojs']) {
    assert.ok(!all.includes(host), `CSP não deve liberar ${host}`);
  }
  assert.ok(d['connect-src'].every((s) => s !== '*' && !s.startsWith('http:')));
});

test('MapLibre: worker-src permite blob: e img-src permite blob:/data:', () => {
  const d = directives(buildHeaderCsp(API));
  assert.ok(d['worker-src'].includes('blob:'));
  assert.ok(d['img-src'].includes('blob:') && d['img-src'].includes('data:'));
});

test('API em http gera ws:; URL inválida/ausente não gera fontes', () => {
  assert.deepEqual(apiConnectSources('http://localhost:3000'), ['http://localhost:3000', 'ws://localhost:3000']);
  assert.deepEqual(apiConnectSources(undefined), []);
  assert.deepEqual(apiConnectSources('not a url'), []);
});

test('headers HTTP obrigatórios; HSTS só sob HTTPS; sem CSP no dev', () => {
  const h = buildSecurityHeaders(API, { https: true });
  assert.equal(h['X-Frame-Options'], 'DENY');
  assert.equal(h['X-Content-Type-Options'], 'nosniff');
  assert.match(h['Strict-Transport-Security'], /max-age=\d+/);
  assert.ok(h['Content-Security-Policy'].includes("frame-ancestors 'none'"));
  assert.match(h['Permissions-Policy'], /camera=\(\)/);
  assert.equal(buildSecurityHeaders(API)['Strict-Transport-Security'], undefined);
  assert.equal(buildSecurityHeaders(API, { includeCsp: false })['Content-Security-Policy'], undefined);
});
