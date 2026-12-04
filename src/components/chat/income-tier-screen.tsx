'use client';

import { useState } from 'react';
import { Check } from 'lucide-react';
import type { IncomeTier } from '@/lib/types';
import {
  INCOME_TIER_OPTIONS,
  INCOME_TIER_SKIP_HINT,
  incomeTierSelectedHint,
} from '@/lib/v2/income-tier';

/**
 * v2.0 第 0 屏：期望月增收档位（独立一屏，不进 TOTAL_STEPS、无题号与进度条）。
 * 交互（PM 拍板）：选中不自动跳屏，更新提示并激活「继续」按钮；
 * 「跳过」写 incomeTier='few_k' + incomeTierSkipped=true 直接进入第 1 题。
 */
export function IncomeTierScreen({
  onConfirm,
  onSkip,
}: {
  onConfirm: (tier: IncomeTier) => void;
  onSkip: () => void;
}) {
  const [selected, setSelected] = useState<IncomeTier | null>(null);

  const hint = selected ? incomeTierSelectedHint(selected) : INCOME_TIER_SKIP_HINT;

  return (
    <div
      className="flex min-h-[100dvh] flex-col px-5 pt-14 pb-8 md:min-h-[calc(100dvh-4rem)]"
      data-testid="income-tier-screen"
    >
      <h1 className="text-[24px] leading-[1.35] font-semibold text-ink">
        你希望每月多赚多少？
      </h1>
      <p className="mt-1.5 text-[13px] leading-[1.6] text-[var(--v2-ink-soft)]">
        不问你现在赚多少，只问你想要多少。
      </p>

      <div
        role="radiogroup"
        aria-label="期望每月多赚多少"
        className="mt-7 flex flex-col gap-3"
      >
        {INCOME_TIER_OPTIONS.map((opt) => {
          const checked = selected === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              role="radio"
              aria-checked={checked}
              onClick={() => setSelected(opt.id)}
              className={`flex h-14 w-full items-center justify-between rounded-[14px] border pr-4 pl-[18px] text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                checked
                  ? 'border-brand bg-[color-mix(in_srgb,var(--brand)_8%,var(--card))] shadow-[inset_0_0_0_1px_var(--brand)]'
                  : 'border-line bg-card'
              }`}
            >
              <span className="text-[15px] font-medium text-ink">{opt.label}</span>
              <span
                aria-hidden
                className={`grid size-[18px] shrink-0 place-items-center rounded-full border-[1.5px] transition-colors ${
                  checked ? 'border-brand bg-brand text-white' : 'border-line bg-transparent'
                }`}
              >
                {checked ? <Check className="size-3.5" strokeWidth={2.5} /> : null}
              </span>
            </button>
          );
        })}
      </div>

      <button
        type="button"
        aria-disabled={!selected}
        onClick={() => {
          if (selected) onConfirm(selected);
        }}
        className={`mt-6 flex h-12 w-full items-center justify-center rounded-[14px] text-[16px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
          selected
            ? 'bg-[var(--v2-cta-fill)] text-white active:scale-[0.99]'
            : 'cursor-not-allowed bg-line text-muted-foreground shadow-none'
        }`}
      >
        继续
      </button>

      <button
        type="button"
        onClick={onSkip}
        className="mt-1 flex h-11 w-full items-center justify-center text-[14px] font-medium text-[var(--v2-ink-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      >
        跳过
      </button>

      <p
        aria-live="polite"
        data-testid="income-tier-hint"
        className="mt-2 min-h-[40px] text-center text-[12px] leading-[1.6] text-[var(--v2-ink-soft)]"
      >
        {hint}
      </p>
    </div>
  );
}
