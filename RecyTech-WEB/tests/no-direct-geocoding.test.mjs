import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { test } from 'node:test';

/**
 * REC-27 (regressão): o navegador não pode contatar provedores de geocodificação/CEP/IP.
 * Tudo passa pela API (`/geocoding/*`). Só provedores de MAPA (tiles/estilos) são permitidos,
 * e apenas em InteractiveMap.tsx.
 */
const SRC = new URL('../src', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

const files = walk(SRC).filter((f) => /\.(ts|tsx|js|jsx)$/.test(f));
const read = (f) => readFileSync(f, 'utf8');

test('nenhum arquivo de src referencia provedores de geocodificação, CEP ou IP', () => {
  const proibidos = /nominatim\.openstreetmap|photon\.komoot|viacep\.com|ipwho\.is|geojs\.io|opencagedata|mapbox\.com\/geocoding|maps\.googleapis\.com/i;
  // A Política de Privacidade cita os provedores (que o BACKEND consulta) por transparência.
  const documentacao = ['pages', 'public', 'PrivacyPolicyPage.tsx'].join(sep);
  const achados = files.filter((f) => relative(SRC, f) !== documentacao && proibidos.test(read(f))).map((f) => relative(SRC, f));
  assert.deepEqual(achados, []);
});

test('não há chamadas fetch() diretas em src (use apiClient/adminApiClient)', () => {
  const achados = files.filter((f) => /\bfetch\s*\(/.test(read(f))).map((f) => relative(SRC, f));
  assert.deepEqual(achados, []);
});

test('URLs absolutas externas só existem no componente de mapa e em links de navegação', () => {
  const permitidos = new Set(['components/shared/InteractiveMap.tsx', 'lib/maps.ts'].map((p) => p.split('/').join(sep)));
  const achados = files
    .filter((f) => /https?:\/\/(?!localhost|127\.0\.0\.1|www\.w3\.org)/.test(read(f)))
    .map((f) => relative(SRC, f))
    .filter((f) => !permitidos.has(f));
  // Arquivos listados aqui exigem revisão: se um novo aparecer, confirme que não é chamada de dados.
  const aceitosPorRevisao = new Set();
  assert.deepEqual(achados.filter((f) => !aceitosPorRevisao.has(f)), []);
});

test('o cliente de geocodificação usa apenas rotas /geocoding da API', () => {
  const geo = read(join(SRC, 'lib', 'geocoding.ts')) + read(join(SRC, 'lib', 'viacep.ts'));
  const rotas = [...geo.matchAll(/['"`](\/geocoding[^'"`?]*)/g)].map((m) => m[1]);
  assert.ok(rotas.length >= 5);
  assert.ok(rotas.every((r) => r.startsWith('/geocoding/')));
});
