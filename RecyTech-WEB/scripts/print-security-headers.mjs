// Uso: npm run headers:print -- https://api.seudominio.com
// Imprime os headers HTTP que o servidor do frontend deve enviar (fonte: security-headers.ts).
import { buildSecurityHeaders } from '../security-headers.ts';

const apiUrl = process.argv[2];
if (!apiUrl) {
  console.error('Informe a URL da API (a mesma de VITE_API_URL). Ex.: npm run headers:print -- https://api.seudominio.com');
  process.exit(1);
}
try {
  new URL(apiUrl);
} catch {
  console.error('URL da API inválida.');
  process.exit(1);
}
for (const [name, value] of Object.entries(buildSecurityHeaders(apiUrl, { https: new URL(apiUrl).protocol === 'https:' }))) {
  console.log(`${name}: ${value}`);
}
