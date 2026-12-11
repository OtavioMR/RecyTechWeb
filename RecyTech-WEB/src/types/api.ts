/**
 * Contratos TypeScript do frontend RecyTech.
 *
 * Espelham fielmente as entidades, enums e DTOs do backend NestJS (`RecyTechAPIBack`),
 * garantindo segurança de tipos ponta a ponta e evitando divergências com o
 * `ValidationPipe` (`whitelist: true`, `forbidNonWhitelisted: true`).
 */

export const Role = {
  USUARIO: 'usuario',
  CATADOR: 'catador',
  ADMIN: 'admin',
  SUPER_ADMIN: 'super_admin',
} as const;

export type Role = (typeof Role)[keyof typeof Role];

export const AdminLevel = {
  SUPER_ADMIN: 'super_admin',
  ADMIN: 'admin',
  OPERADOR: 'operador',
  VISUALIZADOR: 'visualizador',
} as const;

export type AdminLevel = (typeof AdminLevel)[keyof typeof AdminLevel];

/**
 * Peso hierárquico usado para validar quais administradores podem editar
 * ou remover subordinados no painel administrativo.
 */
export const ADMIN_LEVEL_RANK: Record<AdminLevel, number> = {
  [AdminLevel.SUPER_ADMIN]: 100,
  [AdminLevel.ADMIN]: 50,
  [AdminLevel.OPERADOR]: 30,
  [AdminLevel.VISUALIZADOR]: 10,
};

export const AdminPermission = {
  DASHBOARD_VER: 'dashboard:ver',
  USUARIOS_VER: 'usuarios:ver',
  USUARIOS_GERENCIAR: 'usuarios:gerenciar',
  CATADORES_VER: 'catadores:ver',
  CATADORES_GERENCIAR: 'catadores:gerenciar',
  PEDIDOS_VER: 'pedidos:ver',
  PEDIDOS_GERENCIAR: 'pedidos:gerenciar',
  TIPOS_LIXO_VER: 'tipos_lixo:ver',
  TIPOS_LIXO_GERENCIAR: 'tipos_lixo:gerenciar',
  ADMINS_VER: 'admins:ver',
  ADMINS_GERENCIAR: 'admins:gerenciar',
} as const;

export type AdminPermission = (typeof AdminPermission)[keyof typeof AdminPermission];

export const StatusPedido = {
  PENDENTE: 'pendente',
  ACEITO: 'aceito',
  A_CAMINHO: 'a_caminho',
  EM_COLETA: 'em_coleta',
  CONCLUIDO: 'concluido',
  CANCELADO: 'cancelado',
} as const;

export type StatusPedido = (typeof StatusPedido)[keyof typeof StatusPedido];

export const QuantidadeItem = {
  POUCO: 'pouco',
  MEDIO: 'medio',
  MUITO: 'muito',
} as const;

export type QuantidadeItem = (typeof QuantidadeItem)[keyof typeof QuantidadeItem];

export type PorteVeiculo = 'pequeno' | 'medio' | 'grande';

/**
 * Usuário autenticado retornado por `GET /auth/me`.
 */
export interface AuthenticatedUser {
  id: number;
  nomeCompleto: string;
  role: Role;
  email?: string;
  avatarUrl?: string | null;
  adminNivel?: AdminLevel;
  permissoes?: AdminPermission[];
}

export interface DadosUsuario {
  id: number;
  telefone: string | null;
  emailUsuario: string;
}

export interface EnderecoUsuario {
  id: number;
  logradouro: string;
  numero: string;
  complemento: string | null;
  bairro: string;
  cidade: string;
  estado: string;
  cep: string;
  apelido?: string | null;
  favorito?: boolean;
  latitude?: number | null;
  longitude?: number | null;
  usuario?: Usuario;
}

/**
 * Endereço de um pedido. Para catadores, enquanto o pedido ainda não foi aceito
 * (status `pendente`), o backend omite os campos sensíveis (`null`) e arredonda
 * latitude/longitude; o endereço completo chega após o aceite.
 */
export type EnderecoPedido = Omit<
  EnderecoUsuario,
  'logradouro' | 'numero' | 'complemento' | 'cep'
> & {
  logradouro: string | null;
  numero: string | null;
  complemento: string | null;
  cep: string | null;
};

export interface Usuario {
  id: number;
  nomeCompleto: string;
  avatarUrl?: string | null;
  dadosUsuario?: DadosUsuario;
  enderecos?: EnderecoUsuario[];
  pedidos?: Pedido[];
}

export interface DadosCatador {
  id: number;
  telefone: string | null;
  email: string;
}

export interface VeiculoCatador {
  id: number;
  placa: string;
  modelo: string;
  porte: string;
  catador?: Catador;
}

export interface Catador {
  id: number;
  nomeCompleto: string;
  avatarUrl?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  localizacaoFonte?: 'gps' | 'ip' | null;
  localizacaoAtualizadaEm?: string | null;
  dadosCatador?: DadosCatador;
  veiculos?: VeiculoCatador[];
  pedidos?: Pedido[];
}

export interface TipoLixo {
  id: number;
  nome: string;
  descricao: string | null;
  ativo: boolean;
}

export interface ItemPedido {
  id: number;
  quantidade: QuantidadeItem;
  tipoLixo: TipoLixo;
}

export interface RecusaPedido {
  id: number;
  catador: Catador;
  criadoEm: string;
}

export interface Pedido {
  id: number;
  status: StatusPedido;
  observacao: string | null;
  motivoCancelamento: string | null;
  raioAtualKm?: number;
  distanciaKm?: number | null;
  criadoEm: string;
  aceitoEm: string | null;
  concluidoEm: string | null;
  canceladoEm: string | null;
  usuario: Usuario;
  catador: Catador | null;
  endereco: EnderecoPedido;
  itens: ItemPedido[];
  recusas?: RecusaPedido[];
}

export interface Administrador {
  id: number;
  nomeCompleto: string;
  email: string;
  nivel: AdminLevel;
  permissoes: AdminPermission[];
  ativo: boolean;
  criadoPorId: number | null;
  criadoEm: string;
  atualizadoEm: string;
}

export interface PermissionCatalogItem {
  key: AdminPermission;
  label: string;
  description: string;
  category: string;
}

export interface AdminPermissionsCatalogResponse {
  assignableLevels: AdminLevel[];
  defaultPermissionsByLevel: Record<
    Exclude<AdminLevel, typeof AdminLevel.SUPER_ADMIN>,
    AdminPermission[]
  >;
  catalog: PermissionCatalogItem[];
  allCatalog: PermissionCatalogItem[];
}

export interface AdminDashboardResponse {
  totais: {
    usuarios: number;
    catadores: number;
    enderecos: number;
    veiculos: number;
    tiposLixoTotal: number;
    tiposLixoAtivos: number;
    administradoresTotal: number;
    administradoresAtivos: number;
    pedidosTotal: number;
  };
  pedidosPorStatus: Record<StatusPedido, number>;
  ultimosPedidos: Pedido[];
}

export interface HealthCheckResponse {
  status: 'ok' | 'error';
  database: 'connected' | 'disconnected';
  environment?: string;
  uptime?: number;
  timestamp: string;
}

/* ---------- DTOs de Requisição ---------- */

export interface LoginPayload {
  email: string;
  senha: string;
}

export interface LoginUsuarioResponse {
  access_token: string;
  usuario: {
    id: number;
    nomeCompleto: string;
    email: string;
    avatarUrl?: string | null;
    role: typeof Role.USUARIO;
  };
}

export interface LoginCatadorResponse {
  access_token: string;
  catador: {
    id: number;
    nomeCompleto: string;
    email: string;
    avatarUrl?: string | null;
    role: typeof Role.CATADOR;
  };
}

export interface LoginAdminResponse {
  access_token: string;
  administrador: {
    id: number;
    nomeCompleto: string;
    email: string;
    nivel: AdminLevel;
    permissoes: AdminPermission[];
    ativo: boolean;
    role: typeof Role.ADMIN | typeof Role.SUPER_ADMIN;
  };
}

export interface RegisterPayload {
  nomeCompleto: string;
  email: string;
  senha: string;
}

export interface UpdateProfilePayload {
  nomeCompleto?: string;
  email?: string;
  senha?: string;
  /** Obrigatória ao alterar e-mail ou senha (REC-09). */
  senhaAtual?: string;
  avatarUrl?: string | null;
}

export interface CreateEnderecoPayload {
  logradouro: string;
  numero: string;
  complemento?: string;
  bairro: string;
  cidade: string;
  estado: string;
  cep: string;
  apelido?: string;
  favorito?: boolean;
  latitude?: number;
  longitude?: number;
}

export type UpdateEnderecoPayload = Partial<CreateEnderecoPayload>;

export interface CreateVeiculoPayload {
  placa: string;
  modelo: string;
  porte: string;
}

export type UpdateVeiculoPayload = Partial<CreateVeiculoPayload>;

export interface CreatePedidoPayload {
  idEndereco: number;
  observacao?: string;
  itens: Array<{
    idTipoLixo: number;
    quantidade: QuantidadeItem;
  }>;
}

export interface UpdateStatusPedidoPayload {
  status: StatusPedido;
  motivoCancelamento?: string;
}

export interface CancelarPedidoPayload {
  motivoCancelamento?: string;
}

export interface AdminUpdateUserPayload {
  nomeCompleto?: string;
  email?: string;
  telefone?: string;
}

export interface AdminCreateTipoLixoPayload {
  nome: string;
  descricao?: string;
}

export interface AdminUpdateTipoLixoPayload {
  nome?: string;
  descricao?: string;
  ativo?: boolean;
}

export interface AdminCreateAdminPayload {
  nomeCompleto: string;
  email: string;
  senha: string;
  nivel: AdminLevel;
  permissoes?: AdminPermission[];
  ativo?: boolean;
}

export interface AdminUpdateAdminPayload {
  nomeCompleto?: string;
  email?: string;
  senha?: string;
  nivel?: AdminLevel;
  permissoes?: AdminPermission[];
  ativo?: boolean;
}

export interface AdminUpdateMePayload {
  nomeCompleto?: string;
  senha?: string;
  /** Obrigatória ao alterar a senha (REC-09). */
  senhaAtual?: string;
}
