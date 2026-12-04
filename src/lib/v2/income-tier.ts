import type { IncomeTier } from '../types';

export interface IncomeTierOption {
  id: IncomeTier;
  /** 逐字单节点标签（回归脚本断言用） */
  label: string;
  /** 愿景量级表述 */
  visionScale: string;
}

export const INCOME_TIER_OPTIONS: readonly IncomeTierOption[] = [
  { id: 'few_k', label: '几千块', visionScale: '每月多赚几千块' },
  { id: '10k_30k', label: '1–3 万', visionScale: '每月多赚 1–3 万' },
  { id: '50k_plus', label: '5 万以上', visionScale: '每月多赚 5 万以上' },
  { id: 'big_biz', label: '做大生意', visionScale: '做成一门更大的生意' },
] as const;

export const DEFAULT_INCOME_TIER: IncomeTier = 'few_k';

export const INCOME_TIER_SKIP_HINT =
  '不填也行——不填就按「每月多赚几千块」这一档来算，之后随时能改。';

export function getIncomeTierOption(tier: IncomeTier): IncomeTierOption {
  return INCOME_TIER_OPTIONS.find((o) => o.id === tier) ?? INCOME_TIER_OPTIONS[0];
}

export function incomeTierSelectedHint(tier: IncomeTier): string {
  const { label } = getIncomeTierOption(tier);
  return `按「${label}」这一档帮你找，卡出来还能改。`;
}

export function isIncomeTier(value: unknown): value is IncomeTier {
  return (
    value === 'few_k' ||
    value === '10k_30k' ||
    value === '50k_plus' ||
    value === 'big_biz'
  );
}
