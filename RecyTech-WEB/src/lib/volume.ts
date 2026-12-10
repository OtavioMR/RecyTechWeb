import { QuantidadeItem } from '@/types/api';

export interface VolumeMeta {
  value: QuantidadeItem;
  label: string;
  shortLabel: string;
  reference: string;
  description: string;
}

export const VOLUME_OPTIONS: VolumeMeta[] = [
  {
    value: QuantidadeItem.POUCO,
    label: 'Pequena quantidade',
    shortLabel: 'Pequena',
    reference: '1 a 2 sacolas • até 10 kg',
    description: 'Ideal para recicláveis da semana em casa ou apartamento.',
  },
  {
    value: QuantidadeItem.MEDIO,
    label: 'Quantidade moderada',
    shortLabel: 'Moderada',
    reference: '1 caixa grande ou 3 a 5 sacolas • 10 a 30 kg',
    description: 'Bom volume acumulado de embalagens, papelão ou garrafas.',
  },
  {
    value: QuantidadeItem.MUITO,
    label: 'Grande volume',
    shortLabel: 'Grande volume',
    reference: 'Várias caixas ou sacos cheios • acima de 30 kg',
    description: 'Limpeza geral, comércio, condomínio ou muitos volumes.',
  },
];

const VOLUME_MAP: Record<QuantidadeItem, VolumeMeta> = VOLUME_OPTIONS.reduce(
  (acc, item) => {
    acc[item.value] = item;
    return acc;
  },
  {} as Record<QuantidadeItem, VolumeMeta>,
);

/**
 * Retorna os rótulos descritivos amigáveis para o volume estimado do pedido.
 */
export function getVolumeMeta(quantidade: QuantidadeItem): VolumeMeta {
  return VOLUME_MAP[quantidade] ?? VOLUME_OPTIONS[1];
}

/**
 * Indica se todos os itens compartilham o mesmo nível de volume.
 */
export function hasUniformVolume(quantidades: QuantidadeItem[]): boolean {
  if (quantidades.length <= 1) return true;
  return quantidades.every((q) => q === quantidades[0]);
}
