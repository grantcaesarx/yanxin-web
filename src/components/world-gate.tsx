'use client';

import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { AiAvatar } from '@/components/ai-avatar';

type Phase = 'in' | 'hold' | 'out';

/**
 * 「推开深夜书房的门」转场仪式：
 * 门外夜色 → 门缝金光从中心扩散 → 暖光笼罩整间书房 → 温柔文案 + 呼吸三点 → 亮起 → 回调跳转。
 * 全程只动 transform / opacity，GPU 合成，移动端流畅。
 */
export function WorldGate({
  onDone,
  label = '门后的书房，正为你亮着灯',
  sub = '把现在的犹豫，留在门外',
}: {
  onDone: () => void;
  label?: string;
  sub?: string;
}) {
  const [phase, setPhase] = useState<Phase>('in');
  const doneRef = useRef(onDone);
  useEffect(() => {
    doneRef.current = onDone;
  });

  useEffect(() => {
    const t1 = window.setTimeout(() => setPhase('hold'), 950);
    const t2 = window.setTimeout(() => setPhase('out'), 2450);
    const t3 = window.setTimeout(() => doneRef.current(), 2950);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, []);

  return (
    <div className="fixed inset-0 z-[90] overflow-hidden" role="status" aria-live="assertive">
      {/* 最底：书房深处（最终世界，双主题暖底：深色=深夜，浅色=咖啡馆） */}
      <div className="absolute inset-0 bg-gate-night-1" />

      {/* 门外夜色 / 门外浅阳：随 phase 渐隐，露出书房 */}
      <div
        className={cn(
          'absolute inset-0 bg-gate-night-2 transition-opacity duration-[1100ms] ease-out',
          phase === 'in' ? 'opacity-100' : 'opacity-0'
        )}
      />

      {/* 门缝里的暖光：中心小 → 迅速扩散，柔和笼罩书房 */}
      <div
        className={cn(
          'pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full',
          'bg-gradient-to-br from-door-slit-1 via-door-slit-2 to-brand-deep',
          'transition-all duration-[1200ms] ease-[cubic-bezier(0.22,1,0.36,1)]',
          phase === 'in' ? 'size-8 opacity-90' : 'size-[170vmax] opacity-[0.2]'
        )}
      />
      {/* 灯芯暖光：高亮中心，稳定存在 */}
      <div
        aria-hidden
        className="pointer-events-none absolute top-[46%] left-1/2 size-[46vmax] -translate-x-1/2 -translate-y-1/2 rounded-full bg-lamp/18 blur-2xl transition-opacity duration-1000"
      />

      {/* 内容层：灯光中的文案与呼吸三点 */}
      <div
        className={cn(
          'absolute inset-0 flex flex-col items-center justify-center gap-4 px-8 text-center',
          'transition-opacity duration-500',
          phase === 'hold' ? 'opacity-100' : 'pointer-events-none opacity-0'
        )}
      >
        <div className="rounded-full bg-card/80 p-2 shadow-[0_10px_30px_-12px_rgb(0_0_0/0.6)] ring-1 ring-gold/25 backdrop-blur-sm">
          <AiAvatar size="lg" withHalo />
        </div>
        <p className="text-lg font-semibold tracking-tight text-ink">{label}</p>
        <p className="text-sm text-muted-foreground">{sub}</p>
        <span className="mt-1 flex items-center gap-1.5" aria-hidden>
          <span className="gate-dot size-1.5 rounded-full bg-gold" />
          <span className="gate-dot size-1.5 rounded-full bg-gold" style={{ animationDelay: '0.15s' }} />
          <span className="gate-dot size-1.5 rounded-full bg-gold" style={{ animationDelay: '0.3s' }} />
        </span>
      </div>

      {/* 尾声：整间书房亮起，铺满后触发跳转 */}
      <div
        className={cn(
          'pointer-events-none absolute inset-0 bg-lamp-soft transition-opacity duration-300',
          phase === 'out' ? 'opacity-[0.45]' : 'opacity-0'
        )}
      />
    </div>
  );
}