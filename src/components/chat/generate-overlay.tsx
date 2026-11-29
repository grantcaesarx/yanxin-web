'use client';

import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { AiAvatar } from '@/components/ai-avatar';

/**
 * 生成洞察卡的过渡态，两段仪式（深夜书房版）：
 *   writing：像姐姐在深夜灯下替你写信（笔迹动画 + 文案轮换）
 *   gate：纸上的话化作光，信封递出、暖光涌起 → onDone 跳转洞察卡页
 */

const COPY = [
  '把你刚才说的话，折成一封信',
  '这封信，正沿着你的答案慢慢写好',
  '天快亮了，信也快要递到你手里',
];

const PEN_PATH = 'M8 26 C 42 6, 72 32, 101 15 S 146 8, 152 22';

export function GenerateOverlay({ onDone }: { onDone: () => void }) {
  const [line, setLine] = useState(0);
  const [phase, setPhase] = useState<'writing' | 'gate'>('writing');
  const doneRef = useRef(onDone);
  useEffect(() => {
    doneRef.current = onDone;
  });

  useEffect(() => {
    const iv = window.setInterval(
      () => setLine((v) => (v + 1) % COPY.length),
      1500
    );
    const gateT = window.setTimeout(() => setPhase('gate'), 2700);
    const doneT = window.setTimeout(() => doneRef.current(), 4100);
    return () => {
      window.clearInterval(iv);
      window.clearTimeout(gateT);
      window.clearTimeout(doneT);
    };
  }, []);

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-background"
    >
      {/* 底色（双主题：深夜书房=墨棕，咖啡馆=米白） */}
      <div className="absolute inset-0 bg-cream" />
      {/* 台灯暖光 / 咖啡馆暖阳：随阶段由书桌局部扩散到全屏 */}
      <div
        aria-hidden
        className={cn(
          'pointer-events-none absolute inset-0 transition-opacity duration-[900ms]',
          phase === 'gate' ? 'opacity-100' : 'opacity-0'
        )}
        style={{
          background:
            'radial-gradient(circle at 50% 46%, rgba(255,217,168,0.5), rgba(232,192,138,0.22) 46%, rgba(240,101,74,0.1) 74%, transparent 100%)',
        }}
      />
      {/* 氛围光晕（writing 阶段）：书桌上的两盏小光 */}
      <div aria-hidden className="pointer-events-none absolute -top-24 -right-24 size-80 rounded-full bg-brand/15 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -bottom-32 -left-20 size-80 rounded-full bg-gold/20 blur-3xl" />

      {/* writing：灯下写信 / 窗边泡茶写信 */}
      <div
        className={cn(
          'relative w-[272px] rounded-[1.5rem] border border-line/70 bg-card p-6 shadow-[0_28px_70px_-34px_rgb(0_0_0/0.7)] transition-all duration-700',
          phase === 'writing' ? 'animate-fade-up opacity-100' : 'scale-[0.92] opacity-0'
        )}
      >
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
          <circle r="3.5" fill="var(--brand)">
            <animateMotion
              dur="2.6s"
              repeatCount="indefinite"
              path={PEN_PATH}
            />
          </circle>
        </svg>
        {/* 已经写下的那些字 */}
        <div className="space-y-2.5">
          <div className="h-2 w-full rounded-full bg-ink-soft/50" />
          <div className="h-2 w-11/12 rounded-full bg-ink-soft/50" />
          <div className="h-2 w-3/4 rounded-full bg-ink-soft/50" />
        </div>
      </div>

      {/* gate：信化作光，从书桌中央涌起 */}
      <div
        className={cn(
          'pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full',
          'bg-gradient-to-br from-door-slit-1 via-gold to-brand/80 transition-all duration-[1000ms] ease-[cubic-bezier(0.22,1,0.36,1)]',
          phase === 'gate' ? 'size-[90vmax] opacity-70' : 'size-10 opacity-0'
        )}
      />

      {/* 文案 */}
      <div className="relative mt-10 flex flex-col items-center gap-3 px-6 text-center">
        <AiAvatar size="lg" withHalo />
        <p className="text-lg font-semibold tracking-tight text-ink">
          {phase === 'writing' ? '夜深了，正在替你写信…' : '信，写好了'}
        </p>
        <p
          key={line}
          className="h-6 text-sm leading-6 text-muted-foreground animate-fade-up"
        >
          {phase === 'writing' ? COPY[line] : '天亮前，它会在门缝里等你'}
        </p>
      </div>
    </div>
  );
}