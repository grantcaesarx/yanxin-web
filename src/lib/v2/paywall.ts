/**
 * v2.0 试用/正式付费壳开关（ADR-002 D3 / V2-R8）。
 * 全仓唯一读取点：PAYWALL_MODE 仅在此处定义并经 usePaywallMode() 暴露，
 * 默认 'trial'（试用期免费壳，0 支付代码）。
 */

export type PaywallMode = 'trial' | 'live';
export type PaywallSlot = 'bp' | 'futureDay';

export const PAYWALL_MODE: PaywallMode = 'trial';

export const BUILD_INFO = {
  appVersion: process.env.NEXT_PUBLIC_APP_VERSION ?? 'unknown',
  paywallMode: PAYWALL_MODE,
  bpTemplateVersion: 'bp-2026-12',
} as const;

export function usePaywallMode(): PaywallMode {
  return PAYWALL_MODE;
}
