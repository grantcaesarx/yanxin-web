'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, RotateCcw } from 'lucide-react';
import { Shell } from '@/components/shell';
import { MessageList } from '@/components/chat/message-list';
import { GenerateOverlay } from '@/components/chat/generate-overlay';
import { IncomeTierScreen } from '@/components/chat/income-tier-screen';
import { useChatFlow } from '@/hooks/use-chat-flow';
import { saveSession } from '@/lib/session';
import { createInsightFromAnswers } from '@/lib/insight';

/** 对话页：由 useChatFlow 状态机驱动，组件只负责渲染与跳转 */
export function ChatScreen() {
  const router = useRouter();
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const flow = useChatFlow();
  const { messages, typing, phase, progressText, progressPct } = flow;

  // 消息区自动滚到最新
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [messages, typing, phase]);

  if (!flow.sessionLoaded) {
    return (
      <Shell>
        <div className="flex h-[100dvh] items-center justify-center md:h-[calc(100dvh-4rem)]" />
      </Shell>
    );
  }

  // v2.0 第 0 屏：期望月增收档位（独立一屏，无题号与进度条）
  if (!flow.incomeTierConfirmed && flow.answered.length === 0) {
    return (
      <Shell>
        <IncomeTierScreen
          onConfirm={flow.confirmIncomeTier}
          onSkip={flow.skipIncomeTier}
        />
      </Shell>
    );
  }

  return (
    <Shell>
      <div className="flex h-[100dvh] flex-col md:h-[calc(100dvh-4rem)]">
        {/* 顶部：返回 + 进度（天光渐亮） */}
        <header className="sticky top-0 z-20 border-b border-border/60 bg-cream/90 px-4 pt-4 pb-3 backdrop-blur">
          <div className="flex items-center justify-between">
            <Link
              href="/"
              aria-label="返回首页"
              className="grid size-9 place-items-center rounded-full text-muted-foreground transition hover:bg-muted"
            >
              <ArrowLeft className="size-5" />
            </Link>

            <div className="text-center">
              <p className="text-sm font-semibold text-ink">{progressText}</p>
              <p className="text-[0.68rem] text-muted-foreground">
                言心 · 书房里的灯一直亮着
              </p>
            </div>

            <button
              type="button"
              onClick={flow.restart}
              aria-label="重新开始"
              className="grid size-9 place-items-center rounded-full text-muted-foreground transition hover:bg-muted active:scale-95"
            >
              <RotateCcw className="size-4.5" />
            </button>
          </div>

          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-border/70">
            <div
              className="h-full rounded-full bg-gradient-to-r from-gold/60 via-gold to-brand transition-all duration-500"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </header>

        {/* 消息流 */}
        <main ref={scrollRef} className="scroll-slim flex-1 overflow-y-auto">
          <MessageList
            messages={messages}
            typing={typing}
            generating={phase === 'generating'}
            activeQuestion={flow.activeQuestion}
            crisisMode={phase === 'crisis'}
            routingPending={flow.routingPending}
            onPick={flow.onPick}
            onFreeText={flow.onFreeText}
            onRouting={flow.onRouting}
            onGenerate={flow.generate}
          />
        </main>
      </div>

      {phase === 'generating' ? (
        <GenerateOverlay
          onDone={() => {
            const insight = createInsightFromAnswers(
              flow.answered,
              flow.routing ?? undefined,
              flow.incomeTier,
            );
            saveSession({ insight });
            router.push('/insight');
          }}
        />
      ) : null}
    </Shell>
  );
}