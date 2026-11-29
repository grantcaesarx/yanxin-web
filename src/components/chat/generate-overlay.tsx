'use client';

import { useEffect, useState } from 'react';
import { AiAvatar } from '@/components/ai-avatar';

/**
 * 温和的生成过渡态：像姐姐坐在纸前替你写字——
 * 笔尖沿着手写线与写信，文案轻轻轮换，没有生硬的加载圈。
 */
const COPY = [
  '把你刚才说的话，一句句摊开来看',
  '我听见了你说的，也看见了没说的',
  '方向正在成形，再等我一小会儿',
];

const PEN_PATH = 'M8 26 C 42 6, 72 32, 101 15 S 146 8, 152 22';

export function GenerateOverlay() {
  const [line, setLine] = useState(0);

  useEffect(() => {
    const t = window.setInterval(
      () => setLine((v) => (v + 1) % COPY.length),
      1600
    );
    return () => window.clearInterval(t);
  }, []);

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-cream"
    >
      {/* 氛围光晕 */}
      <div aria-hidden className="pointer-events-none absolute -top-24 -right-24 size-80 rounded-full bg-brand/15 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -bottom-32 -left-20 size-80 rounded-full bg-gold/25 blur-3xl" />

      {/* 纸上写字 */}
      <div className="relative w-[272px] rounded-[1.5rem] border border-border/80 bg-card p-6 shadow-[0_28px_70px_-34px_rgb(201_168_124/0.6)] animate-fade-up">
        <svg
          viewBox="0 0 160 38"
          className="mx-auto mb-4 w-full max-w-[180px] text-gold"
          fill="none"
          aria-hidden
        >
          <path
            d={PEN_PATH}
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            pathLength={100}
            className="pen-line"
          />
          <circle r="3.5" fill="#e85d4a">
            <animateMotion
              dur="2.6s"
              repeatCount="indefinite"
              path={PEN_PATH}
            />
          </circle>
        </svg>
        {/* 已经写下的那些字 */}
        <div className="space-y-2.5">
          <div className="h-2 w-full rounded-full bg-muted" />
          <div className="h-2 w-11/12 rounded-full bg-muted" />
          <div className="h-2 w-3/4 rounded-full bg-muted" />
        </div>
      </div>

      {/* 温柔文案 */}
      <div className="mt-10 flex flex-col items-center gap-3 px-6 text-center">
        <AiAvatar size="lg" withHalo />
        <p className="text-lg font-semibold tracking-tight text-ink">
          正在为你写这张卡…
        </p>
        <p
          key={line}
          className="h-6 text-sm leading-6 text-muted-foreground animate-fade-up"
        >
          {COPY[line]}
        </p>
      </div>
    </div>
  );
}