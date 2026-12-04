import type { PaywallSlot } from './paywall';

/**
 * v2.0 付费壳本地计数（ADR-002 D3）。
 * 独立 localStorage key `yanxin:paywall.v1`，不并进 `yanxin:session`，不接 `emit()`。
 * 非阻断、不上报、全部 try/catch 静默失败。
 */

export const PAYWALL_COUNTERS_KEY = 'yanxin:paywall.v1';

export interface PaywallCounters {
  view: { bp: number; futureDay: number };
  open: { bp: number; futureDay: number };
  lastAt: number;
}

function emptyCounters(): PaywallCounters {
  return {
    view: { bp: 0, futureDay: 0 },
    open: { bp: 0, futureDay: 0 },
    lastAt: 0,
  };
}

export function readPaywallCounters(): PaywallCounters {
  if (typeof window === 'undefined') return emptyCounters();
  try {
    const raw = window.localStorage.getItem(PAYWALL_COUNTERS_KEY);
    if (!raw) return emptyCounters();
    const parsed = JSON.parse(raw) as Partial<PaywallCounters>;
    return {
      view: {
        bp: typeof parsed.view?.bp === 'number' ? parsed.view.bp : 0,
        futureDay: typeof parsed.view?.futureDay === 'number' ? parsed.view.futureDay : 0,
      },
      open: {
        bp: typeof parsed.open?.bp === 'number' ? parsed.open.bp : 0,
        futureDay: typeof parsed.open?.futureDay === 'number' ? parsed.open.futureDay : 0,
      },
      lastAt: typeof parsed.lastAt === 'number' ? parsed.lastAt : 0,
    };
  } catch {
    return emptyCounters();
  }
}

function writePaywallCounters(next: PaywallCounters): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PAYWALL_COUNTERS_KEY, JSON.stringify(next));
  } catch {
    /* 隐私模式或配额满时静默失败 */
  }
}

/** 入口卡进入视口并停留 ≥1s 时记一次（非阻断） */
export function recordPaywallView(slot: PaywallSlot): void {
  const cur = readPaywallCounters();
  cur.view[slot] += 1;
  cur.lastAt = Date.now();
  writePaywallCounters(cur);
}

/** 点击入口进入正文（或 live 态点击未解锁）时记一次（非阻断） */
export function recordPaywallOpen(slot: PaywallSlot): void {
  const cur = readPaywallCounters();
  cur.open[slot] += 1;
  cur.lastAt = Date.now();
  writePaywallCounters(cur);
}
