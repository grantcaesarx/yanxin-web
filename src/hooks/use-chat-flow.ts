'use client';

import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react';
import type { Answer, ChatMessage, Question, QuestionOption } from '@/lib/types';
import type { InputMode } from '@/lib/events/types';
import { QUESTIONS, TOTAL_STEPS, MIN_ANSWERS_TO_GENERATE } from '@/lib/questions';
import { detectCrisis, SOFT_NOTICE } from '@/lib/safety';
import { loadSession, saveSession } from '@/lib/session';
import {
  trackAnswerSubmit,
  trackChatView,
  trackCrisis,
  trackGenerateStart,
} from '@/lib/events/funnel';

/** 会话阶段：asking=对话中 / crisis=危机转介 / generating=生成中 */
export type ChatPhase = 'asking' | 'crisis' | 'generating';

interface ChatState {
  messages: ChatMessage[];
  answered: Answer[];
  typing: boolean;
  phase: ChatPhase;
  /** 下一条待提问的题库下标 */
  nextIdx: number;
  /** 是否已插入过「产出卡」 */
  produced: boolean;
  /** 是否从历史会话恢复 */
  restored: boolean;
}

type ChatAction =
  | { type: 'restore'; answers: Answer[] }
  | { type: 'welcome' }
  | { type: 'user-answer'; answer: Answer; text: string }
  | { type: 'reveal'; crisis?: boolean; notice?: string; produce?: boolean; next?: Question | null; closing?: string | null }
  | { type: 'generate' }
  | { type: 'restart' };

const EMPTY: ChatState = {
  messages: [],
  answered: [],
  typing: false,
  phase: 'asking',
  nextIdx: 0,
  produced: false,
  restored: false,
};

let seq = 0;
const uid = () => `m${Date.now()}_${seq++}`;

function reducer(state: ChatState, action: ChatAction): ChatState {
  switch (action.type) {
    case 'restore': {
      if (action.answers.length === 0) return { ...EMPTY };
      const nextIdx = Math.min(action.answers.length, TOTAL_STEPS);
      const restored: ChatState = {
        ...EMPTY,
        answered: action.answers,
        nextIdx,
        produced: action.answers.length >= MIN_ANSWERS_TO_GENERATE,
        restored: true,
      };
      // 重建历史消息流：欢迎语 + 每条用户回答；末尾由 effect 补当前追问
      const msgs: ChatMessage[] = [{ id: uid(), role: 'ai', kind: 'welcome' }];
      action.answers.forEach((a) => {
        msgs.push({ id: uid(), role: 'user', kind: 'answer', text: a.raw });
      });
      restored.messages = msgs;
      return restored;
    }
    case 'welcome':
      return {
        ...state,
        phase: 'asking',
        restored: false,
        messages: [{ id: uid(), role: 'ai', kind: 'welcome' }],
        nextIdx: 0,
      };
    case 'user-answer':
      return {
        ...state,
        answered: [...state.answered, action.answer],
        messages: [
          ...state.messages,
          { id: uid(), role: 'user', kind: 'answer', text: action.text },
        ],
        typing: true,
      };
    case 'reveal': {
      const msgs = [...state.messages];
      const nextIdx = state.nextIdx + 1;
      if (action.crisis) {
        msgs.push({ id: uid(), role: 'ai', kind: 'crisis' });
        return {
          ...state,
          messages: msgs,
          typing: false,
          phase: 'crisis',
          nextIdx,
        };
      }
      if (action.notice) {
        msgs.push({ id: uid(), role: 'ai', kind: 'notice', text: action.notice });
      }
      if (action.produce) {
        msgs.push({
          id: uid(),
          role: 'ai',
          kind: 'produce',
          text: '好啦，我已经把你说的都串起来了。你现在就可以生成属于自己的洞察卡；当然，再陪我聊两句，我会更懂你。',
        });
        state.produced = true;
      }
      if (action.closing) {
        msgs.push({ id: uid(), role: 'ai', kind: 'closing', text: action.closing });
      } else if (action.next) {
        msgs.push({ id: uid(), role: 'ai', kind: 'question', question: action.next });
      }
      return { ...state, messages: msgs, typing: false, nextIdx };
    }
    case 'generate':
      return { ...state, phase: 'generating' };
    case 'restart':
      return { ...EMPTY };
    default:
      return state;
  }
}

/** 找到消息流中最近一条追问（供选项面板渲染） */
function findActiveQuestion(
  messages: ChatMessage[],
  phase: ChatPhase,
): (ChatMessage & { kind: 'question'; question: Question }) | null {
  if (phase !== 'asking') return null;
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const m = messages[i];
    if (m.role === 'ai' && m.kind === 'question') {
      return m as ChatMessage & { kind: 'question'; question: Question };
    }
  }
  return null;
}

/**
 * 对话页数据流（v2）：useReducer 状态机 + 版本化 session 持久化。
 * 页面组件只负责渲染；回答推进、危机检测、产出卡、收尾自动生成全部收敛在此 hook。
 */
export function useChatFlow() {
  const [state, dispatch] = useReducer(reducer, EMPTY);
  const { messages, answered, typing, phase, nextIdx, produced } = state;

  // 供 setTimeout 回调读取的最新快照（ref 只在 effect 中写入，规避 render 期写 ref）
  const snapshot = useMemo(
    () => ({ answered, nextIdx, produced, phase }),
    [answered, nextIdx, produced, phase],
  );
  const snapshotRef = useRef(snapshot);
  useEffect(() => {
    snapshotRef.current = snapshot;
  }, [snapshot]);

  const timerRef = useRef<number[]>([]);
  useEffect(() => {
    const timers = timerRef.current;
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, []);

  const later = useCallback((fn: () => void, ms: number) => {
    const t = window.setTimeout(fn, ms);
    timerRef.current.push(t);
  }, []);

  /** 开场：欢迎语 + 第一问 */
  const boot = useCallback(() => {
    if (snapshotRef.current.answered.length > 0) return;
    dispatch({ type: 'welcome' });
    later(() => {
      dispatch({ type: 'reveal', next: QUESTIONS[0] });
    }, 750);
  }, [later]);

  /** 从历史会话恢复（刷新后重进对话页） */
  useEffect(() => {
    const session = loadSession();
    const restoredAnswers = session?.answers ?? [];
    const restored = restoredAnswers.length > 0;
    trackChatView(restored);
    if (restored && snapshotRef.current.answered.length === 0) {
      dispatch({ type: 'restore', answers: restoredAnswers });
    } else {
      boot();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 恢复会话后：追加当前追问，并持久化
  useEffect(() => {
    if (state.restored && state.nextIdx < TOTAL_STEPS) {
      dispatch({ type: 'reveal', next: QUESTIONS[state.nextIdx] });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.restored]);

  // 回答变化即持久化
  useEffect(() => {
    if (answered.length > 0) saveSession({ answers: answered });
  }, [answered]);

  /** 处理一次回答（点选或自由输入） */
  const answer = useCallback(
    (text: string, picked: string, mode: InputMode) => {
      const snap = snapshotRef.current;
      if (snap.phase !== 'asking' || snap.answered.length >= TOTAL_STEPS) return;

      const idx = snap.nextIdx;
      const question = QUESTIONS[idx];
      const answerItem: Answer = { category: question.id, picked, raw: text };
      const nextAnswered = [...snap.answered, answerItem];
      const willProduce = !snap.produced && nextAnswered.length >= MIN_ANSWERS_TO_GENERATE;

      dispatch({ type: 'user-answer', answer: answerItem, text });
      // 契约 §3 第 4 行：提交即发，不等 950ms 的 AI 回复
      trackAnswerSubmit({
        qIndex: idx,
        answeredCount: nextAnswered.length,
        inputMode: mode,
      });

      later(() => {
        // 安全红线（R12 两级）：crisis 停分析转介；soft 只提示，继续流程。
        const level = detectCrisis(text);
        if (level === 'hard') {
          trackCrisis(idx);
          dispatch({ type: 'reveal', crisis: true });
          return;
        }
        const notice = level === 'soft' ? SOFT_NOTICE : undefined;
        // 是否还有下一题
        const nextQuestion = idx + 1 < TOTAL_STEPS ? QUESTIONS[idx + 1] : null;
        if (nextQuestion) {
          dispatch({ type: 'reveal', notice, produce: willProduce, next: nextQuestion });
        } else {
          const closingText = `${TOTAL_STEPS} 个问题都聊完啦，谢谢你这么坦诚。我现在就把你刚才说的，变成这张只属于你的卡——稍等我一下。`;
          dispatch({ type: 'reveal', notice, produce: willProduce, closing: closingText });
          // 全部答完：收尾话术停留片刻，自动进入「生成中」过渡态
          later(() => {
            if (snapshotRef.current.phase === 'asking') {
              trackGenerateStart('auto', snapshotRef.current.answered.length);
              dispatch({ type: 'generate' });
            }
          }, 1500);
        }
      }, 950);
    },
    [later],
  );

  const onPick = useCallback(
    (option: QuestionOption) => answer(option.label, option.label, 'pick'),
    [answer],
  );
  const onFreeText = useCallback((text: string) => answer(text, text, 'free_text'), [answer]);

  /** 生成洞察卡（mock，后续替换为真实模型调用） */
  const generate = useCallback(() => {
    const snap = snapshotRef.current;
    if (snap.phase === 'generating' || snap.phase === 'crisis') return;
    if (snap.answered.length < MIN_ANSWERS_TO_GENERATE) return;
    trackGenerateStart('manual', snap.answered.length);
    dispatch({ type: 'generate' });
  }, []);

  /** 重新开始：清空会话并回到落地页 */
  const restart = useCallback(() => {
    seq = 0;
    dispatch({ type: 'restart' });
    import('@/lib/session').then((m) => m.clearSession());
    window.setTimeout(() => {
      if (typeof window !== 'undefined') window.location.href = '/';
    }, 0);
  }, []);

  const activeQuestion = findActiveQuestion(messages, phase);
  const remaining = TOTAL_STEPS - answered.length;
  const progressText =
    phase === 'crisis'
      ? '先照顾好自己'
      : phase === 'generating'
        ? '正在为你写信…'
        : remaining <= 0
          ? '都聊完啦'
          : answered.length >= MIN_ANSWERS_TO_GENERATE
            ? '够写了'
            : `还剩 ${remaining} 题`;
  const progressPct = Math.min(100, Math.round((answered.length / TOTAL_STEPS) * 100));

  return {
    messages,
    answered,
    typing,
    phase,
    activeQuestion,
    progressText,
    progressPct,
    onPick,
    onFreeText,
    generate,
    restart,
  };
}