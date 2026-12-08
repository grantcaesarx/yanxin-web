'use client';

import { useState } from 'react';

export const EXPECTATION_CARD_TITLE = '这只是一张草图';
export const EXPECTATION_CARD_LINE_1 =
  '今天只聊了几分钟，所以你看到的是 60 分的初步草图，不是结论。';
export const EXPECTATION_CARD_LINE_2 =
  '每天花至少一分钟跟我聊聊你的日常感受，或回答几个小问题，至少聊 3 到 7 天及以上——这样我可以发现更多你身上潜在的可能性，帮你把方向调到最贴合你的当下情况。';
export const EXPECTATION_CARD_SUBLINE = '第 3 天先给你一版配方，第 7 天再调一版更贴合的。';
export const EXPECTATION_CARD_CTA = '好，从明天开始（1 分钟）';
export const EXPECTATION_CARD_FOOTNOTE = '不填也能用，只是每条建议会更通用一点。';

/**
 * v2.1 预期管理卡（PRD v1.2 §8.2 CEO 定稿逐字）：
 * 默认展开、可折叠；折叠后保留标题「这只是一张草图」；主按钮直达每日入口。
 */
export function ExpectationCard({ onStartDaily }: { onStartDaily: () => void }) {
  const [expanded, setExpanded] = useState(true);

  return (
    <section
      data-testid="expectation-card"
      className="rounded-[20px] border border-line bg-card p-5 shadow-xs"
    >
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-[15px] font-semibold text-ink">{EXPECTATION_CARD_TITLE}</h3>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="text-[12px] font-medium text-[var(--v2-ink-soft)] hover:text-ink"
        >
          {expanded ? '收起' : '展开'}
        </button>
      </div>

      {expanded ? (
        <div className="mt-3 space-y-2.5 text-[13.5px] leading-[1.7] text-[var(--v2-ink-soft)]">
          <p>{EXPECTATION_CARD_LINE_1}</p>
          <p className="text-ink">{EXPECTATION_CARD_LINE_2}</p>
          <p className="text-[12.5px]">{EXPECTATION_CARD_SUBLINE}</p>
          <div className="pt-1">
            <button
              type="button"
              onClick={onStartDaily}
              className="flex h-11 w-full items-center justify-center rounded-xl bg-brand px-4 text-[14px] font-medium text-white transition-opacity hover:opacity-95"
            >
              {EXPECTATION_CARD_CTA}
            </button>
            <p className="mt-2 text-center text-[12px] text-[var(--v2-ink-soft)]">
              {EXPECTATION_CARD_FOOTNOTE}
            </p>
          </div>
        </div>
      ) : null}
    </section>
  );
}
