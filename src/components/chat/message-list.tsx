'use client';

import { AiAvatar } from '@/components/ai-avatar';
import type { ChatMessage, Question, QuestionOption } from '@/lib/types';
import { cn } from '@/lib/utils';
import { OptionPanel } from '@/components/chat/option-panel';
import { ProduceCard } from '@/components/chat/produce-card';
import { CrisisCard } from '@/components/chat/crisis-card';
import { TypingIndicator } from '@/components/chat/typing-indicator';
import { ROUTING_OPTIONS } from '@/lib/chat-reducer';

type ActiveQuestion = (ChatMessage & { kind: 'question'; question: Question }) | null;

/** 是否渲染选项面板：既是当前问题、又没有正在打字、也未进入危机模式 */
function shouldShowPanel(active: ActiveQuestion, typing: boolean, crisisMode: boolean) {
  return active !== null && !typing && !crisisMode;
}

/**
 * 对话消息流。
 */
export function MessageList({
  messages,
  typing,
  generating,
  activeQuestion,
  crisisMode,
  routingPending,
  onPick,
  onFreeText,
  onRouting,
  onGenerate,
}: {
  messages: ChatMessage[];
  typing: boolean;
  generating: boolean;
  activeQuestion: ActiveQuestion;
  crisisMode: boolean;
  routingPending: boolean;
  onPick: (option: QuestionOption) => void;
  onFreeText: (text: string) => void;
  onRouting: (label: string) => void;
  onGenerate: () => void;
}) {
  const showPanel = shouldShowPanel(activeQuestion, typing, crisisMode);

  return (
    <div className="flex flex-col gap-4 px-5 py-5">
      {messages.map((msg) => {
        if (msg.role === 'ai' && msg.kind === 'welcome') {
          return (
            <div key={msg.id} className="flex items-end gap-2.5 animate-fade-up">
              <AiAvatar size="sm" withHalo />
              <div className="max-w-[85%] rounded-2xl rounded-bl-md border border-border/70 bg-card px-4 py-3.5">
                <p className="text-[0.9rem] leading-6 text-ink">
                  嗨，我是言心。
                  <span className="mt-1 block text-muted-foreground">
                    先不聊怎么赚钱——我想听听你最近在忙什么、谁常来找你帮忙。想到哪说到哪就行，用不了几分钟。
                  </span>
                </p>
              </div>
            </div>
          );
        }

        if (msg.role === 'ai' && msg.kind === 'question') {
          const isActive = showPanel && activeQuestion?.id === msg.id;
          return (
            <div key={msg.id} className="flex flex-col gap-2.5">
              <div className="flex items-end gap-2.5 animate-fade-up">
                <AiAvatar size="sm" withHalo />
                <div className="max-w-[85%] rounded-2xl rounded-bl-md border border-border/70 bg-card px-4 py-3.5">
                  <p className="text-[0.92rem] leading-6 text-ink">{msg.question.title}</p>
                  {msg.question.why ? (
                    <p className="mt-1.5 text-xs text-gold">{msg.question.why}</p>
                  ) : null}
                </div>
              </div>
              {isActive ? (
                <OptionPanel
                  question={msg.question}
                  busy={false}
                  onPick={onPick}
                  onFreeText={onFreeText}
                />
              ) : null}
            </div>
          );
        }

        if (msg.role === 'ai' && msg.kind === 'routing') {
          // R15.3：与第 1–8 题同控件、同视觉；没有题号、没有进度、不出现「第 9 题」
          const showRouting = routingPending && !typing && !crisisMode;
          return (
            <div key={msg.id} className="flex flex-col gap-2.5">
              <div className="flex items-end gap-2.5 animate-fade-up">
                <AiAvatar size="sm" withHalo />
                <div className="max-w-[85%] rounded-2xl rounded-bl-md border border-border/70 bg-card px-4 py-3.5">
                  <p className="text-[0.92rem] leading-6 text-ink">{msg.text}</p>
                </div>
              </div>
              {showRouting ? (
                <div
                  className="flex flex-col gap-2.5 pl-[52px] animate-fade-up"
                  style={{ animationDelay: '80ms' }}
                >
                  <div className="flex flex-wrap gap-2">
                    {ROUTING_OPTIONS.map((option) => (
                      <button
                        key={option}
                        type="button"
                        onClick={() => onRouting(option)}
                        className={cn(
                          'w-full rounded-2xl border border-gold/30 bg-card px-4 py-3 text-left transition',
                          'hover:border-brand/50 hover:bg-brand/5 active:scale-[0.99]'
                        )}
                      >
                        <span className="block text-[0.92rem] font-medium text-ink">{option}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          );
        }

        if (msg.role === 'ai' && msg.kind === 'produce') {
          return (
            <ProduceCard
              key={msg.id}
              text={msg.text}
              generating={generating}
              onGenerate={onGenerate}
            />
          );
        }

        if (msg.role === 'ai' && msg.kind === 'crisis') {
          return <CrisisCard key={msg.id} />;
        }

        if (msg.role === 'ai' && msg.kind === 'notice') {
          return (
            <p
              key={msg.id}
              className="px-2 text-center text-xs leading-5 text-muted-foreground animate-fade-up"
            >
              {msg.text}
            </p>
          );
        }

        if (msg.role === 'ai' && msg.kind === 'closing') {
          return (
            <div key={msg.id} className="flex items-end gap-2.5 animate-fade-up">
              <AiAvatar size="sm" withHalo />
              <div className="max-w-[85%] rounded-2xl rounded-bl-md border border-border/70 bg-card px-4 py-3.5">
                <p className="text-[0.9rem] leading-6 text-ink">{msg.text}</p>
              </div>
            </div>
          );
        }

        return (
          <div key={msg.id} className="flex justify-end animate-fade-up">
            <div className="max-w-[85%] rounded-2xl rounded-br-md bg-brand px-4 py-3 text-[0.9rem] leading-6 text-white shadow-[0_8px_18px_-10px_rgb(240_101_74/0.7)]">
              {msg.text}
            </div>
          </div>
        );
      })}

      {typing ? <TypingIndicator /> : null}

      {crisisMode ? (
        <div
          className={cn(
            'mt-1 rounded-2xl border border-gold/25 bg-cream px-4 py-3 text-center text-xs leading-5 text-muted-foreground animate-fade-up'
          )}
        >
          方向梳理先放到一边，你的感受最重要。想重新开始一场轻松的对话，随时可以点右上角的「重新开始」。
        </div>
      ) : null}
    </div>
  );
}