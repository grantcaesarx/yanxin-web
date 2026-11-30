'use client';

import { AiAvatar } from '@/components/ai-avatar';
import type { ChatMessage, Question, QuestionOption } from '@/lib/types';
import { cn } from '@/lib/utils';
import { OptionPanel } from '@/components/chat/option-panel';
import { ProduceCard } from '@/components/chat/produce-card';
import { CrisisCard } from '@/components/chat/crisis-card';
import { TypingIndicator } from '@/components/chat/typing-indicator';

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
  onPick,
  onFreeText,
  onGenerate,
}: {
  messages: ChatMessage[];
  typing: boolean;
  generating: boolean;
  activeQuestion: ActiveQuestion;
  crisisMode: boolean;
  onPick: (option: QuestionOption) => void;
  onFreeText: (text: string) => void;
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
                    先不急着聊&quot;怎么赚钱&quot;，陪我聊聊你这几年攒下的本事。我不会追问太多，够用就好。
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