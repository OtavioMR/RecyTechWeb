import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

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

  return {
    plugins: [react(), tailwindcss()],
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
    },
  };
});
