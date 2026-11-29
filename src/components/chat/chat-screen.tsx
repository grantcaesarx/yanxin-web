'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, RotateCcw } from 'lucide-react';
import { Shell } from '@/components/shell';
import { MessageList } from '@/components/chat/message-list';
import type { Answer, ChatMessage, QuestionOption } from '@/lib/types';
import {
  QUESTIONS,
  TOTAL_STEPS,
  MIN_ANSWERS_TO_GENERATE,
} from '@/lib/questions';
import { detectCrisis } from '@/lib/safety';
import { saveAnswers, saveInsight, clearSession } from '@/lib/storage';
import { createInsightFromAnswers } from '@/lib/insight';
import { GenerateOverlay } from '@/components/chat/generate-overlay';

/** 对话页主状态机：welcome → 逐题追问 → 达标产出 / 危机转介 */
export function ChatScreen() {
  const router = useRouter();
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const seqRef = useRef(0);
  const busyRef = useRef(false);
  const initializedRef = useRef(false);
  const producedRef = useRef(false);
  const answeredRef = useRef<Answer[]>([]);
  const nextIdxRef = useRef(0);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [answered, setAnswered] = useState<Answer[]>([]);
  const [typing, setTyping] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [crisisMode, setCrisisMode] = useState(false);

  const uid = () => `m${Date.now()}_${seqRef.current++}`;

  /** 开场：欢迎语 + 第一个追问 */
  const boot = () => {
    busyRef.current = false;
    setMessages((prev) => [
      ...prev,
      { id: uid(), role: 'ai', kind: 'welcome' },
    ]);
    window.setTimeout(() => {
      setMessages((prev) => [
        ...prev,
        { id: uid(), role: 'ai', kind: 'question', question: QUESTIONS[0] },
      ]);
      nextIdxRef.current = 1;
    }, 750);
  };

  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;
    boot();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** 消息区自动滚到最新 */
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [messages, typing, generating]);

  /** 处理一次回答（点选或自由输入），推进对话 */
  const handleAnswer = (text: string, picked: string) => {
    if (busyRef.current || crisisMode) return;

    busyRef.current = true;
    const question = QUESTIONS[nextIdxRef.current];
    const answer: Answer = { category: question.id, picked, raw: text };
    const nextAnswered = [...answeredRef.current, answer];
    answeredRef.current = nextAnswered;
    nextIdxRef.current += 1;

    setAnswered(nextAnswered);
    setMessages((prev) => [
      ...prev,
      { id: uid(), role: 'user', kind: 'answer', text },
    ]);
    saveAnswers(nextAnswered);
    setTyping(true);

    window.setTimeout(() => {
      // 心理安全红线：检测到危机信号 -> 温和转介，不再追问
      if (detectCrisis(text)) {
        setCrisisMode(true);
        setMessages((prev) => [...prev, { id: uid(), role: 'ai', kind: 'crisis' }]);
        setTyping(false);
        busyRef.current = false;
        return;
      }

      // 信息已足够（>= 4 类）且还没有产出入口 -> 插入产出卡
      if (
        !producedRef.current &&
        nextAnswered.length >= MIN_ANSWERS_TO_GENERATE
      ) {
        producedRef.current = true;
        setMessages((prev) => [
          ...prev,
          {
            id: uid(),
            role: 'ai',
            kind: 'produce',
            text: '好啦，我已经把你说的都串起来了。你现在就可以生成属于自己的洞察卡；当然，再陪我聊两句，我会更懂你。',
          },
        ]);
      }

      if (nextIdxRef.current < TOTAL_STEPS) {
        setMessages((prev) => [
          ...prev,
          {
            id: uid(),
            role: 'ai',
            kind: 'question',
            question: QUESTIONS[nextIdxRef.current],
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: uid(),
            role: 'ai',
            kind: 'closing',
            text: `${TOTAL_STEPS} 个问题都聊完啦，谢谢你这么坦诚。我现在就把你刚才说的，变成这张只属于你的卡——稍等我一下。`,
          },
        ]);
        // 全部答完：让收尾话术停留片刻，再自动进入「生成中」过渡态
        window.setTimeout(() => {
          handleGenerate();
        }, 1500);
      }

      setTyping(false);
      busyRef.current = false;
    }, 950);
  };

  const handlePick = (option: QuestionOption) => {
    handleAnswer(option.label, option.label);
  };

  const handleFreeText = (text: string) => {
    handleAnswer(text, text);
  };

  /** 生成洞察卡（mock，后续替换为真实模型调用） */
  const handleGenerate = () => {
    if (busyRef.current || generating) return;
    if (answeredRef.current.length < MIN_ANSWERS_TO_GENERATE) return;
    busyRef.current = true;
    setGenerating(true);
    window.setTimeout(() => {
      const insight = createInsightFromAnswers(answeredRef.current);
      saveInsight(insight);
      router.push('/insight');
    }, 2400);
  };

  /** 重新开始 */
  const handleRestart = () => {
    clearSession();
    seqRef.current = 0;
    busyRef.current = false;
    producedRef.current = false;
    answeredRef.current = [];
    nextIdxRef.current = 0;
    setMessages([]);
    setAnswered([]);
    setTyping(false);
    setGenerating(false);
    setCrisisMode(false);
    boot();
  };

  const remaining = TOTAL_STEPS - answered.length;
  const progressText = crisisMode
    ? '先照顾好自己'
    : remaining <= 0
      ? '都聊完啦'
      : answered.length >= MIN_ANSWERS_TO_GENERATE
        ? '信息够了，随时可生成'
        : `还差 ${remaining} 步`;
  const progressPct = Math.round((answered.length / TOTAL_STEPS) * 100);

  /** 当前等待作答的问题（消息流中最近一条追问） */
  let activeQuestion: (ChatMessage & { kind: 'question' }) | null = null;
  if (!crisisMode) {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      const m = messages[i];
      if (m.role === 'ai' && m.kind === 'question') {
        activeQuestion = m as ChatMessage & { kind: 'question' };
        break;
      }
    }
  }

  return (
    <Shell>
      <div className="flex h-[100dvh] flex-col md:h-[calc(100dvh-4rem)]">
        {/* 顶部：返回 + 进度 */}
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
                言心 · 想更懂你一点
              </p>
            </div>

            <button
              type="button"
              onClick={handleRestart}
              aria-label="重新开始"
              className="grid size-9 place-items-center rounded-full text-muted-foreground transition hover:bg-muted active:scale-95"
            >
              <RotateCcw className="size-4.5" />
            </button>
          </div>

          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-border/70">
            <div
              className="h-full rounded-full bg-brand transition-all duration-500"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </header>

        {/* 消息流 */}
        <main ref={scrollRef} className="scroll-slim flex-1 overflow-y-auto">
          <MessageList
            messages={messages}
            typing={typing}
            generating={generating}
            activeQuestion={activeQuestion}
            crisisMode={crisisMode}
            onPick={handlePick}
            onFreeText={handleFreeText}
            onGenerate={handleGenerate}
          />
        </main>
      </div>

      {generating ? <GenerateOverlay /> : null}
    </Shell>
  );
}