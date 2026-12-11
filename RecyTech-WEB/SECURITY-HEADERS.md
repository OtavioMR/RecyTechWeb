# Headers de segurança e CSP — o que o responsável pela hospedagem precisa configurar

Fonte única: [`security-headers.ts`](security-headers.ts). Nenhum domínio de produção está fixado no código:
a única origem dependente do ambiente é a da API, lida de `VITE_API_URL` no momento do build.

## 1. Por que a `<meta>` não basta

O build injeta a CSP como `<meta http-equiv="Content-Security-Policy">` (defesa em profundidade).
Limitações **da meta tag** (especificação CSP):

| Item | Na `<meta>` | Consequência |
| --- | --- | --- |
| `frame-ancestors` | ignorada | proteção anti-clickjacking exige **header HTTP** (e `X-Frame-Options`) |
| `report-uri` / `report-to` | ignoradas | relatório de violações só por header |
| `sandbox` | ignorada | só header |
| Cobertura | só vale depois que o parser lê a tag; não protege o próprio carregamento do HTML nem respostas que não sejam HTML | enviar como header em **todas** as respostas |
| `Strict-Transport-Security`, `X-Frame-Options`, `X-Content-Type-Options`, `Permissions-Policy`, `Cross-Origin-Opener-Policy` | não existem como meta | **somente header HTTP** |

Portanto o servidor que servir `dist/` **deve enviar todos os headers como HTTP**, inclusive a CSP completa.

## 2. O que configurar (passo a passo)

1. Gere a lista exata para o seu ambiente (use a mesma URL de `VITE_API_URL`):

   ```powershell
   npm run headers:print -- https://SUA-API
   ```

2. Configure o servidor/CDN para enviar esses headers em **todas** as respostas (HTML, JS/CSS/imagens e o
   fallback de SPA para `index.html`; inclusive 404).
3. Fallback de SPA: rotas desconhecidas devem devolver `index.html` (status 200).
4. HSTS (`Strict-Transport-Security`) só sob HTTPS. Avalie `includeSubDomains`/`preload` antes de ativar em domínio compartilhado.
5. Front e API no **mesmo site** (mesmo domínio registrável; ex.: `app.exemplo.com` e `api.exemplo.com`): os
   cookies de sessão são `SameSite=Strict`. A API deve ter `CORS_ORIGIN` com a origem exata do front
   (nunca `*`), `COOKIE_SECURE=true` e `TRUST_PROXY` com o número de proxies à frente da API.
6. `.env` do build do front: `VITE_API_URL=https://SUA-API` (o build falha sem ela ou com http fora de localhost).
7. Se precisar mudar de CDN/mapa, ajuste `security-headers.ts` e regenere os headers; não edite só o servidor.

## 3. Política efetiva e justificativas

| Diretiva | Valor | Por quê |
| --- | --- | --- |
| `default-src` | `'self'` | base restritiva |
| `script-src` | `'self'` | sem `unsafe-inline`/`unsafe-eval`; o bundle e `theme-init.js` são arquivos próprios |
| `style-src` | `'self' 'unsafe-inline' https://fonts.googleapis.com` | o build injeta elementos `<style>` em runtime (React/Radix) e há estilos inline; `unsafe-inline` aqui é risco aceito e documentado (XSS por CSS é bem menos grave que por script) |
| `font-src` | `'self' https://fonts.gstatic.com` | Google Fonts (ver "decisões" abaixo) |
| `img-src` | `'self' data: blob: https://*.openstreetmap.org https://*.cartocdn.com https://tiles.openfreemap.org` | avatar em `data:`, imagens do MapLibre em `blob:`, tiles raster |
| `connect-src` | `'self'` + origem da API (`https://api` e `wss://api`) + `tile.openstreetmap.org`, `basemaps.cartocdn.com`, `*.cartocdn.com`, `tiles.openfreemap.org` | API REST, **WebSocket (Socket.IO)** e dados do mapa (estilo JSON, sprites, glyphs, vector tiles). Geocodificação/CEP/IP **não** estão mais aqui (REC-27: passam pela API) |
| `worker-src` / `child-src` | `'self' blob:` | o MapLibre cria Web Workers a partir de `blob:` |
| `object-src` | `'none'` | sem plugins |
| `base-uri` / `form-action` | `'self'` | evita injeção de `<base>` e formulários externos |
| `frame-ancestors` | `'none'` (**só header**) | clickjacking |

Headers adicionais (sempre HTTP): `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`,
`Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (`geolocation=(self)` porque o app usa GPS),
`Cross-Origin-Opener-Policy: same-origin`, `Strict-Transport-Security` (HTTPS).

## 4. Itens que NÃO foram validados em navegador real e exigem teste manual

- Mapa completo (estilo claro/escuro, fallback OpenFreeMap e fallback raster OSM) com a CSP de header ativa
  (`npm run build && npm run preview`, abrir DevTools → Console e procurar "Refused to ...").
- Socket.IO (polling e WebSocket) contra a API real, com `wss://`.
- Seleção de arquivo/recorte de avatar (usa `blob:`/`data:`).

## 5. Decisões pendentes (não alteradas automaticamente)

- **Google Fonts**: cada visitante envia o IP ao Google. Hospedar as fontes localmente permitiria remover
  `fonts.googleapis.com`/`fonts.gstatic.com` da CSP e da Política de Privacidade.
- **`style-src 'unsafe-inline'`**: eliminá-lo exigiria nonces/hash (o que não é possível com site 100% estático
  sem o servidor injetar um nonce por resposta) ou remover as injeções de `<style>` em runtime.
- **CSP report-only/relatórios**: sem endpoint de relatório definido, `report-to` não foi configurado.
