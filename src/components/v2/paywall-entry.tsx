'use client';

import { useEffect, useRef } from 'react';
import { ChevronRight, Lock } from 'lucide-react';
import { usePaywallMode, type PaywallMode, type PaywallSlot } from '@/lib/v2/paywall';
import { recordPaywallOpen, recordPaywallView } from '@/lib/v2/paywall-counters';

/** 会话内 view 计数去重（同一加载周期每个 slot 最多记 1 次） */
const viewedInSession = new Set<PaywallSlot>();

/**
 * v2.0 PaywallEntry 试用期免费壳（一个组件两处挂载：未来某一天 / BP）。
 * - trial 分支渲染树中绝不出现任何价格数字、货币符号、划线价；
 * - live 分支仅保留锁定态结构与视觉占位，不含任何支付 SDK；
 * - experienced 为 true 时不再渲染卡片，改为 44px 高文字链。
 */
export function PaywallEntry({
  slot,
  title,
  mode: modeProp,
  experienced,
  price,
  onOpen,
}: {
  slot: PaywallSlot;
  title: string;
  mode?: PaywallMode;
  experienced: boolean;
  price?: string;
  onOpen: () => void;
}) {
  const defaultMode = usePaywallMode();
  const mode = modeProp ?? defaultMode;
  const cardRef = useRef<HTMLButtonElement | null>(null);

  // paywall.view：进入视口并停留 ≥1s 记一次（session 内去重）
  useEffect(() => {
    if (experienced || viewedInSession.has(slot)) return;
    const el = cardRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;

    let timer: number | null = null;
    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        if (entry.isIntersecting) {
          if (timer === null && !viewedInSession.has(slot)) {
            timer = window.setTimeout(() => {
              if (!viewedInSession.has(slot)) {
                viewedInSession.add(slot);
                recordPaywallView(slot);
              }
            }, 1000);
          }
        } else if (timer !== null) {
          window.clearTimeout(timer);
          timer = null;
        }
      },
      { threshold: 0.5 },
    );

    io.observe(el);
    return () => {
      if (timer !== null) window.clearTimeout(timer);
      io.disconnect();
    };
  }, [experienced, slot]);

  const handleClick = () => {
    recordPaywallOpen(slot);
    onOpen();
  };

  if (experienced) {
    return (
      <button
        type="button"
        onClick={handleClick}
        data-testid={`paywall-entry-${slot}-experienced`}
        className="flex h-11 w-full items-center justify-between px-1 text-left text-[13px] font-medium text-[var(--v2-ink-soft)] transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      >
        <span>已看过 · {title} ›</span>
      </button>
    );
  }

  return (
    <button
      ref={cardRef}
      type="button"
      onClick={handleClick}
      data-testid={`paywall-entry-${slot}`}
      data-paywall-mode={mode}
      className="relative flex min-h-[84px] w-full items-center justify-between rounded-[18px] border border-line bg-card p-4 text-left transition-transform duration-120 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
    >
      <span
        aria-label="付费内容"
        className="pointer-events-none absolute top-3 right-3 inline-flex h-5 items-center rounded-full border border-gold/40 bg-[var(--v2-tag-bg)] px-2 text-[11px] font-semibold text-[var(--v2-tag-ink)]"
      >
        付费内容
      </span>

      <div className="min-w-0 flex-1 pr-2">
        <p className="pr-[76px] text-[17px] leading-snug font-semibold text-ink">
          {title}
        </p>
        {mode === 'trial' ? (
          <p className="mt-1.5 text-[13px] font-medium text-moss-deep">
            试用期免费看
          </p>
        ) : (
          <p className="mt-1.5 inline-flex items-center gap-1.5 text-[20px] font-bold text-ink">
            <Lock className="size-4 shrink-0 text-[var(--v2-ink-soft)]" aria-hidden />
            <span>{price ?? '解锁查看'}</span>
          </p>
        )}
      </div>

      <ChevronRight className="size-5 shrink-0 text-[var(--v2-ink-soft)]" aria-hidden />
    </button>
  );
}
