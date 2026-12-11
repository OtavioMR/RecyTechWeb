import { StatusPedido, type EnderecoPedido, type EnderecoUsuario } from '@/types/api';

type EnderecoLike = EnderecoUsuario | EnderecoPedido;

const STATUS_LABELS: Record<StatusPedido, string> = {
  [StatusPedido.PENDENTE]: 'Aguardando catador',
  [StatusPedido.ACEITO]: 'Aceita',
  [StatusPedido.A_CAMINHO]: 'Catador a caminho',
  [StatusPedido.EM_COLETA]: 'Em coleta',
  [StatusPedido.CONCLUIDO]: 'Concluída',
  [StatusPedido.CANCELADO]: 'Cancelada',
};

/**
 * Retorna o rótulo legível em português para qualquer status da coleta.
 */
export function getStatusLabel(status: StatusPedido): string {
  return STATUS_LABELS[status] ?? status;
}

/**
 * Monta uma string legível de endereço para exibição e busca em aplicativos de rota.
 */
export function formatAddressLine(endereco?: EnderecoLike | null): string {
  if (!endereco) return 'Endereço não informado';
  const area = `${endereco.bairro}, ${endereco.cidade}/${endereco.estado}`;
  // Pedido pendente (visão do catador): logradouro/número ocultos até o aceite.
  if (!endereco.logradouro) return area;
  const base = endereco.numero ? `${endereco.logradouro}, ${endereco.numero}` : endereco.logradouro;
  const comp = endereco.complemento ? ` (${endereco.complemento})` : '';
  return `${base}${comp}, ${area}`;
}

/**
 * Gera deep-link seguro para abrir o endereço de coleta diretamente no Google Maps.
 */
export function buildGoogleMapsUrl(endereco: EnderecoLike): string {
  const query = [
    [endereco.logradouro, endereco.numero].filter(Boolean).join(', '),
    endereco.bairro,
    `${endereco.cidade} - ${endereco.estado}`,
    endereco.cep,
  ]
    .filter(Boolean)
    .join(', ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

/**
 * Gera deep-link seguro para iniciar navegação no Waze.
 */
export function buildWazeUrl(endereco: EnderecoLike): string {
  const query = [
    [endereco.logradouro, endereco.numero].filter(Boolean).join(', '),
    endereco.cidade,
    endereco.estado,
  ]
    .filter(Boolean)
    .join(', ');
  return `https://waze.com/ul?q=${encodeURIComponent(query)}&navigate=yes`;
}

/**
 * Formata CEP para `00000-000`.
 */
export function formatCepInput(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 5) return digits;
  return `${digits.slice(0, 5)}-${digits.slice(5)}`;
}

/**
 * Formata telefone brasileiro para `(00) 00000-0000` ou `(00) 0000-0000`.
 */
export function formatPhoneInput(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 2) return digits;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

/**
 * Normaliza placa veicular em maiúsculas sem espaços extras.
 */
export function formatPlateInput(value: string): string {
  return value.replace(/[^a-zA-Z0-9-]/g, '').toUpperCase().slice(0, 10);
}

/**
 * Formata datas ISO em `dd/mm/aaaa, hh:mm` usando `pt-BR`.
 */
export function formatDateTime(iso?: string | null): string {
  if (!iso) return 'Não registrado';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Data inválida';
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

/**
 * Calcula tempo relativo amigável para exibição no radar do catador (ex.: "Há 4 min").
 */
export function formatRelativeWait(iso: string): string {
  const created = new Date(iso).getTime();
  if (Number.isNaN(created)) return 'Agora';
  const diffMin = Math.max(0, Math.floor((Date.now() - created) / 60_000));
  if (diffMin < 1) return 'Agora mesmo';
  if (diffMin === 1) return 'Há 1 min';
  if (diffMin < 60) return `Há ${diffMin} min`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours === 1) return 'Há 1 hora';
  if (diffHours < 24) return `Há ${diffHours} horas`;
  const diffDays = Math.floor(diffHours / 24);
  return diffDays === 1 ? 'Há 1 dia' : `Há ${diffDays} dias`;
}
