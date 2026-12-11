import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import { buildMetaCsp, buildSecurityHeaders } from './security-headers';

/** Injeta a CSP no index.html do build: a política viaja com o artefato estático. */
function cspMetaPlugin(apiUrl: string | undefined): Plugin {
  return {
    name: 'recytech-csp-meta',
    apply: 'build',
    transformIndexHtml() {
      return [
        {
          tag: 'meta',
          attrs: { 'http-equiv': 'Content-Security-Policy', content: buildMetaCsp(apiUrl) },
          injectTo: 'head-prepend',
        },
      ];
    },
  };
}

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  // Build de produção nunca pode cair no fallback `localhost` nem em HTTP puro.
  if (command === 'build' || mode === 'production') {
    const apiUrl = (env.VITE_API_URL ?? '').trim();
    if (!apiUrl) {
      throw new Error(
        '[RecyTech] VITE_API_URL é obrigatória no build de produção (ex.: https://api.seudominio.com).',
      );
    }
    let parsed: URL | null = null;
    try {
      parsed = new URL(apiUrl);
    } catch {
      parsed = null;
    }
    const isLocalHttp =
      parsed?.protocol === 'http:' &&
      ['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname);
    if (!parsed || (parsed.protocol !== 'https:' && !isLocalHttp)) {
      throw new Error(
        '[RecyTech] VITE_API_URL deve usar https:// no build de produção (http:// só para localhost/127.0.0.1).',
      );
    }
  }

  const apiUrl = (env.VITE_API_URL ?? '').trim() || (command === 'serve' ? 'http://localhost:3000' : undefined);

  return {
    plugins: [react(), tailwindcss(), cspMetaPlugin(apiUrl)],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    server: {
      // Padrão seguro: apenas localhost (evita DNS rebinding). Para expor na rede local,
      // defina VITE_DEV_HOST=true (ou um IP/host específico).
      host: env.VITE_DEV_HOST === 'true' ? true : env.VITE_DEV_HOST || 'localhost',
      port: 5173,
      // Túnel HTTPS (cloudflared) para testar GPS no celular: ver scripts/dev-tunnel.ps1.
      allowedHosts: ['.trycloudflare.com'],
      // Sem CSP no dev: o React Refresh injeta script inline.
      headers: buildSecurityHeaders(apiUrl, { includeCsp: false }),
    },
    // `vite preview` reproduz os headers de produção para validar a CSP localmente.
    preview: {
      headers: buildSecurityHeaders(apiUrl),
    },
  };
});
