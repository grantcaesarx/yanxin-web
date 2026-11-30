'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { WorldGate } from '@/components/world-gate';
import { trackDoorClick } from '@/lib/events/funnel';

/** 落地页主按钮「免费找到我的方向」：点击后播放世界切换仪式，再进入对话页 */
export function PortalEntry() {
  const router = useRouter();
  const [gate, setGate] = useState(false);

  return (
    <div className="flex flex-col items-stretch gap-3">
      <button
        type="button"
        onClick={() => {
          trackDoorClick();
          setGate(true);
        }}
        className="group inline-flex h-14 items-center justify-center gap-2 rounded-2xl bg-brand px-6 text-base font-semibold text-white shadow-[0_10px_24px_-8px_rgb(240_101_74/0.65)] transition active:scale-[0.98] hover:bg-brand-deep"
      >
        免费找到我的方向
        <ArrowRight className="size-5 transition-transform group-hover:translate-x-0.5" />
      </button>
      <p className="text-center text-xs text-muted-foreground">
        约 5 分钟 · 全程不需要注册
      </p>

      {gate && (
        <WorldGate
          label="门后的世界，正为你亮起"
          onDone={() => router.push('/chat')}
        />
      )}
    </div>
  );
}