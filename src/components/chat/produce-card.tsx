'use client';

import { ArrowRight, Loader2 } from 'lucide-react';
import { AiAvatar } from '@/components/ai-avatar';

/**
 * 产出入口卡片：信息收集达标后出现，
 * 用户可以随时点「生成我的洞察卡」，也可以继续聊完剩余问题。
 */
export function ProduceCard({
  text,
  generating,
  onGenerate,
}: {
  text: string;
  generating: boolean;
  onGenerate: () => void;
}) {
  return (
    <div className="flex items-end gap-2.5 animate-fade-up">
      <AiAvatar size="sm" withHalo />
      <div className="min-w-0 max-w-[85%] rounded-2xl rounded-bl-md border border-brand/25 bg-brand/[0.06] p-4">
        <p className="text-[0.9rem] leading-6 text-ink">{text}</p>
        <button
          type="button"
          onClick={onGenerate}
          disabled={generating}
          className="mt-3 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand text-sm font-semibold text-white shadow-[0_8px_18px_-8px_rgb(240_101_74/0.7)] transition hover:bg-brand-deep active:scale-[0.98] disabled:opacity-70"
        >
          {generating ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              正在把你的话捋成一张卡…
            </>
          ) : (
            <>
              生成我的洞察卡
              <ArrowRight className="size-4" />
            </>
          )}
        </button>
        <p className="mt-2 text-center text-[0.72rem] text-muted-foreground">
          生成后随时可以回来继续聊 · 也可以就此出发
        </p>
      </div>
    </div>
  );
}