# RecyTech Web (Frontend v2.0)

Frontend oficial da plataforma **RecyTech**, construído em React 19, TypeScript estrito, Vite 6 e Tailwind CSS v4 sobre os contratos reais da API NestJS (`RecyTechAPIBack`).

---

## 1. Visão Geral e Arquitetura

A aplicação separa de forma estrita três domínios independentes:

1. **Área Pública (`/`, `/entrar`, `/cadastro/morador`, `/cadastro/catador`)**:
   - Landing page institucional com alternância de jornada entre Morador e Catador e listagem dinâmica de materiais aceitos (`GET /tipos-lixo`).
   - Tela de login com seleção explícita de perfil (`Morador` vs `Catador`).
   - Cadastro de Morador com login automático e Wizard de 2 passos para Catador (conta + telefone/veículo).
2. **Área do Morador (`/morador/*`) e Central do Catador (`/catador/*`)**:
   - Protegidas por `AuthProvider` (`recytech_user_token`) e `RoleGuard`, impedindo acesso cruzado entre perfis.
   - Morador: solicitação rápida em tela única, acompanhamento ao vivo (polling seguro de 12s), endereços com consulta de CEP (via backend) e perfil sem CPF (LGPD).
   - Catador: checklist de prontidão (telefone + veículo), radar de coletas disponíveis com tratamento de concorrência (`409 Conflict`), recusa persistida e painel de corrida ativa com links para Google Maps e Waze.
3. **Portal Administrativo Separado (`/admin/login` e `/admin/*`)**:
   - Sessão completamente isolada via `AdminAuthProvider` (`recytech_admin_token` + `adminApiClient`), permitindo manter o painel admin aberto sem colidir com sessões de teste de Morador/Catador.
   - Controle de acesso granular (RBAC) por permissão (`AdminPermissionGuard`) e respeito à hierarquia (`super_admin > admin > operador > visualizador`).

---

## 2. Estrutura de Pastas

```text
src/
├── app/
│   ├── guards.tsx              # RoleGuard, AdminGuard e AdminPermissionGuard
│   ├── providers.tsx           # ErrorBoundary, QueryClient, AuthProvider, AdminAuthProvider, Toaster
│   └── router.tsx              # Mapa completo de rotas públicas, Morador, Catador e Admin
├── assets/images/              # Imagens editoriais locais da landing page
├── components/
│   ├── layout/                 # PublicHeader, WorkspaceShell, AdminShell
│   ├── shared/                 # BrandMark, MaterialIcon, OrderTimeline, ErrorBoundary
│   └── ui/                     # Button, Input, Select, Textarea, SegmentedControl, Dialog, StatusPill
├── features/
│   ├── admin/                  # AdminAuthContext e admin.service.ts
│   ├── auth/                   # AuthContext e auth.service.ts
│   ├── catador/                # catador.service.ts, ActivePickupPanel, VehicleFormDialog
│   └── morador/                # morador.service.ts, AddressFormDialog, CancelPedidoDialog
├── lib/
│   ├── errors.ts               # AppApiError, parseApiError e showApiErrorToast
│   ├── http.ts                 # Instâncias Axios isoladas (apiClient e adminApiClient)
│   ├── maps.ts                 # Deep-links Google Maps/Waze e formatadores pt-BR
│   ├── queryClient.ts          # Configuração TanStack Query e intervalo LIVE_POLLING_MS (12s)
│   └── viacep.ts               # Autocomplete de endereço por CEP
├── pages/
│   ├── public/                 # LandingPage, LoginPage, RegisterMoradorPage, RegisterCatadorPage, NotFoundPage
│   ├── morador/                # MoradorHomePage, MoradorColetasPage, MoradorEnderecosPage, MoradorPerfilPage
│   ├── catador/                # CatadorRadarPage, CatadorColetasPage, CatadorVeiculosPage, CatadorPerfilPage
│   └── admin/                  # AdminLoginPage, AdminDashboardPage, AdminPedidosPage, AdminUsuariosPage,
│                               # AdminCatadoresPage, AdminTiposLixoPage, AdminTeamPage, AdminProfilePage
└── types/
    └── api.ts                  # Enums e interfaces TypeScript espelhando os DTOs do NestJS
```

---

## 3. Configuração e Execução Local

### Variáveis de Ambiente
Copie `.env.example` para `.env`:

```env
VITE_API_URL=http://localhost:3000
```

### Scripts Disponíveis

```bash
# Instalar dependências
npm install

# Rodar servidor de desenvolvimento (http://localhost:5173)
npm run dev

# Verificação de tipos + build de produção
npm run build

# Verificação de lint (ESLint)
npm run lint

# Pré-visualizar build de produção
npm run preview
```

### Publicação (independente de provedor)

O projeto não depende de nenhuma plataforma de hospedagem. O `dist/` é estático e o servidor que o publicar precisa:

1. Responder rotas desconhecidas com `index.html` (fallback de SPA).
2. Enviar os headers de `buildSecurityHeaders()` em [`security-headers.ts`](security-headers.ts) (`X-Frame-Options`, `frame-ancestors`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, COOP e HSTS sob HTTPS).
3. Ficar no **mesmo site** (mesmo domínio registrável) da API, ex.: `app.exemplo.com` + `api.exemplo.com`: a sessão usa cookies `SameSite=Strict`.

Detalhes, limitações da `<meta>` e o que configurar no servidor: [SECURITY-HEADERS.md](SECURITY-HEADERS.md). **Geocodificação (REC-27):** o navegador só fala com a API (`/geocoding/*`); testes de regressão: `npm test`.

A CSP já é injetada como `<meta>` no `index.html` do build (com a origem de `VITE_API_URL`); `npm run preview` aplica todos os headers para validação local.

---

## 4. Segurança e Tratamento de Erros

- **Sessão por cookies HttpOnly**: nenhum token fica em `localStorage`/`sessionStorage`. Morador/Catador e Admin têm cookies e escopos (`X-Auth-Scope`) separados. Em `401` o cliente tenta uma única renovação (`POST /auth/refresh`, compartilhada entre requisições) e, se recusada, dispara `AUTH_EXPIRED_EVENT` limpando cache e sessão. Só resta no storage o flag não sensível `recytech_session_*` (sincronia entre abas).
- **Rate Limiting (`ThrottlerGuard` 60 req/min)**: O polling ao vivo das telas de acompanhamento e radar usa intervalo de `12s` com `refetchIntervalInBackground: false` e `refetchOnWindowFocus: false`.
- **Concorrência (`409 Conflict`)**: Quando dois catadores tentam aceitar a mesma coleta simultaneamente, o perdedor recebe feedback informativo e a fila é atualizada imediatamente.
- **Prevenção de Tela Branca**: `ErrorBoundary` global captura falhas de renderização, e todas as queries possuem `ErrorState` com botão de nova tentativa.
