'use client';

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import type { Answer, ChatMessage, IncomeTier, Question, QuestionOption } from '@/lib/types';
import type { InputMode } from '@/lib/events/types';
import type { Routing } from '@/lib/direction-score';
import { isPickAnswer } from '@/lib/direction-score';
import { QUESTIONS, TOTAL_STEPS, hasRequiredCategories } from '@/lib/questions';
import { detectCrisis, SOFT_NOTICE } from '@/lib/safety';
import { clearSession, loadSession, saveSession } from '@/lib/session';
import { DEFAULT_INCOME_TIER } from '@/lib/v2/income-tier';
import {
  CLOSING_TEXT,
  EMPTY_STATE,
  chatReducer,
  resetUid,
} from '@/lib/chat-reducer';
import {
  trackAnswerSubmit,
  trackChatView,
  trackCrisis,
  trackGenerateStart,
} from '@/lib/events/funnel';

/**
 * 对话页数据流（v3）：useReducer 状态机 + 版本化 session 持久化。
 * 页面组件只负责渲染；回答推进、危机检测、产出卡、收尾自动生成全部收敛在此 hook。
 *
 * 三条不变式（#20）：
 * 1. 显示的第 n 题 id == 该次回答写入的 Answer.category；
 * 2. 一次回答只推进一题，8 题按 能力→经历→时间→烦恼→资源→兴趣→目标→理想；
 * 3. 刷新后停在未答的那题，不重问。
 * 「正在答哪一题」不再单独存：恒等于 answered.length。
 */
export function useChatFlow() {
  const [state, dispatch] = useReducer(chatReducer, EMPTY_STATE);
  const { messages, answered, typing, phase, produced, routingPending } = state;

  // 供 setTimeout 回调读取的最新快照（ref 只在 effect 中写入，规避 render 期写 ref）
  const snapshot = useMemo(
    () => ({ answered, produced, phase, routingPending }),
    [answered, produced, phase, routingPending],
  );
  const snapshotRef = useRef(snapshot);
  useEffect(() => {
    snapshotRef.current = snapshot;
  }, [snapshot]);

  // 柔和提示每会话（一次页面加载）最多 1 次
  const noticeShownRef = useRef(false);
  // R15：分流题的已答值（session.routing）与「本次加载是否问过」
  const [routing, setRouting] = useState<Routing | null>(null);
  const routingRef = useRef<Routing | null>(null);
  const routingAskedRef = useRef(false);

  // v2.0 第 0 屏：期望月增收档位
  const [incomeTier, setIncomeTier] = useState<IncomeTier>(DEFAULT_INCOME_TIER);
  const [incomeTierSkipped, setIncomeTierSkipped] = useState<boolean>(true);
  const [incomeTierConfirmed, setIncomeTierConfirmed] = useState<boolean>(false);
  const [sessionLoaded, setSessionLoaded] = useState<boolean>(false);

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
    // R15.4：分流题的结果随会话保存；刷新后不再问第二次
    const restoredRouting = session?.routing ?? null;
    routingRef.current = restoredRouting;
    setRouting(restoredRouting);

    const restoredTier = session?.incomeTier ?? DEFAULT_INCOME_TIER;
    const restoredSkipped = session?.incomeTierSkipped ?? true;
    const restoredConfirmed = session?.incomeTierConfirmed ?? restoredAnswers.length > 0;
    setIncomeTier(restoredTier);
    setIncomeTierSkipped(restoredSkipped);
    setIncomeTierConfirmed(restoredConfirmed);
    setSessionLoaded(true);

    const restored = restoredAnswers.length > 0;
    trackChatView(restored);
    if (restored) {
      // AC9/AC10：硬停过的会话直接进 crisis 态，不追问，也不拿危机句去生成卡
      dispatch({ type: 'restore', answers: restoredAnswers, crisis: session?.crisis === true });
    } else if (restoredConfirmed) {
      boot();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** v2.0 第 0 屏：确认选中档位 */
  const confirmIncomeTier = useCallback(
    (tier: IncomeTier) => {
      setIncomeTier(tier);
      setIncomeTierSkipped(false);
      setIncomeTierConfirmed(true);
      saveSession({
        incomeTier: tier,
        incomeTierSkipped: false,
        incomeTierConfirmed: true,
      });
      boot();
    },
    [boot],
  );

  /** v2.0 第 0 屏：跳过（按 few_k 算） */
  const skipIncomeTier = useCallback(() => {
    setIncomeTier(DEFAULT_INCOME_TIER);
    setIncomeTierSkipped(true);
    setIncomeTierConfirmed(true);
    saveSession({
      incomeTier: DEFAULT_INCOME_TIER,
      incomeTierSkipped: true,
      incomeTierConfirmed: true,
    });
    boot();
  }, [boot]);

  // 恢复会话后：危机态不补问题；否则追加当前未答的追问（下标 = answered.length）
  useEffect(() => {
    if (!state.restored) return;
    if (state.phase === 'crisis') return;
    const nextIndex = state.answered.length;
    if (nextIndex < TOTAL_STEPS) {
      dispatch({ type: 'reveal', next: QUESTIONS[nextIndex] });
    } else {
      dispatch({ type: 'reveal', closing: CLOSING_TEXT });
      later(() => {
        if (snapshotRef.current.phase !== 'asking') return;
        if (snapshotRef.current.routingPending) return;
        // R15.1：恢复的纯点选会话到了出卡口，也要先问那一句
        if (shouldAskRouting(snapshotRef.current)) {
          askRouting();
          return;
        }
        trackGenerateStart('auto', snapshotRef.current.answered.length);
        dispatch({ type: 'generate' });
      }, 1500);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.restored]);

  // 答案变化即持久化
  useEffect(() => {
    if (answered.length > 0) saveSession({ answers: answered });
  }, [answered]);

  /** R15.1：三个条件同时成立才问分流题 */
  const shouldAskRouting = useCallback(
    (snap: { answered: Answer[]; phase: string; routingPending: boolean }) => {
      if (snap.phase !== 'asking' || snap.routingPending) return false;
      if (routingRef.current !== null || routingAskedRef.current) return false;
      if (!hasRequiredCategories(snap.answered)) return false;
      return snap.answered.every((a) => isPickAnswer(a));
    },
    [],
  );

  const askRouting = useCallback(() => {
    if (routingAskedRef.current) return;
    routingAskedRef.current = true;
    dispatch({ type: 'ask-routing' });
  }, []);

  /** 处理一次回答（点选或自由输入） */
  const answer = useCallback(
    (text: string, picked: string, mode: InputMode) => {
      const snap = snapshotRef.current;
      if (snap.phase !== 'asking' || snap.answered.length >= TOTAL_STEPS) return;
      // 分流题在等作答时，不接受普通答案
      if (snap.routingPending) return;

      // 不变式 1：正在答的那题 = answered.length，与显示顺序同一个下标
      const idx = snap.answered.length;
      const question = QUESTIONS[idx];
      const answerItem: Answer = {
        category: question.id,
        picked,
        raw: text,
        source: mode === 'pick' ? 'pick' : 'free_text',
      };
      const nextAnswered = [...snap.answered, answerItem];
      const willProduce = !snap.produced && hasRequiredCategories(nextAnswered);

      dispatch({ type: 'user-answer', answer: answerItem, text });
      // 契约 §3 第 4 行：提交即发，不等 950ms 的 AI 回复
      trackAnswerSubmit({
        qIndex: idx,
        answeredCount: nextAnswered.length,
        inputMode: mode,
      });

      later(() => {
        // 安全红线（R12 两级）：crisis 停分析转介；soft 只提示 1 次，继续流程。
        const level = detectCrisis(text);
        if (level === 'hard') {
          // AC9：危机态落 session，刷新不再回落答题
          saveSession({ crisis: true });
          trackCrisis(idx);
          dispatch({ type: 'reveal', crisis: true });
          return;
        }
        let notice: string | undefined;
        if (level === 'soft' && !noticeShownRef.current) {
          noticeShownRef.current = true;
          notice = SOFT_NOTICE;
        }
        // 是否还有下一题
        const nextQuestion = idx + 1 < TOTAL_STEPS ? QUESTIONS[idx + 1] : null;
        if (nextQuestion) {
          dispatch({ type: 'reveal', notice, produce: willProduce, next: nextQuestion });
        } else {
          dispatch({ type: 'reveal', notice, produce: willProduce, closing: CLOSING_TEXT });
          // 全部答完：收尾话术停留片刻，自动进入「生成中」过渡态
          later(() => {
            if (snapshotRef.current.phase !== 'asking') return;
            if (snapshotRef.current.routingPending) return;
            if (shouldAskRouting(snapshotRef.current)) {
              askRouting();
              return;
            }
            trackGenerateStart('auto', snapshotRef.current.answered.length);
            dispatch({ type: 'generate' });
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
    if (snap.routingPending) return;
    if (!hasRequiredCategories(snap.answered)) return;
    if (shouldAskRouting(snap)) {
      askRouting();
      return;
    }
    trackGenerateStart('manual', snap.answered.length);
    dispatch({ type: 'generate' });
  }, [askRouting, shouldAskRouting]);

  /** 回答分流题（R15.4）：只写 session.routing，不写 answers[] */
  const onRouting = useCallback(
    (label: string) => {
      const value: Routing = label === '先快速变现' ? 'money' : 'craft';
      if (routingRef.current !== null) return;
      routingRef.current = value;
      setRouting(value);
      saveSession({ routing: value });
      dispatch({ type: 'routing-answer', text: label });
      later(() => {
        if (snapshotRef.current.phase !== 'asking') return;
        trackGenerateStart('manual', snapshotRef.current.answered.length);
        dispatch({ type: 'generate' });
      }, 950);
    },
    [later],
  );

  /**
   * 重新开始（#19）：清空会话、留在 /chat 回到第 1 题。
   * 不再 `window.location.href='/'`——那是整页跳转，会丢掉对话页且打断埋点上下文。
   */
  const restart = useCallback(() => {
    // 先清掉在途定时器（typing 窗口里点重新开始，不能在 reset 后再补一条 reveal）
    timerRef.current.forEach((t) => window.clearTimeout(t));
    // 卸载/重开时清掉在途定时器但不能换成新数组：effect 的 cleanup 持有同一个引用
    timerRef.current.length = 0;
    clearSession();
    resetUid();
    noticeShownRef.current = false;
    routingRef.current = null;
    routingAskedRef.current = false;
    setRouting(null);
    setIncomeTier(DEFAULT_INCOME_TIER);
    setIncomeTierSkipped(true);
    setIncomeTierConfirmed(false);
    dispatch({ type: 'restart' });
  }, []);

  const activeQuestion = findActiveQuestion(messages, phase);
  const remaining = TOTAL_STEPS - answered.length;
  const canProduce = hasRequiredCategories(answered);
  const progressText =
    phase === 'crisis'
      ? '先照顾好自己'
      : phase === 'generating'
        ? '正在为你写信…'
        : remaining <= 0
          ? '都聊完啦'
          : canProduce
            ? `已可出卡 · 还剩 ${remaining} 题`
            : `还差 ${remaining} 题`;
  const progressPct = Math.min(100, Math.round((answered.length / TOTAL_STEPS) * 100));

  return {
    messages,
    answered,
    typing,
    phase,
    activeQuestion,
    progressText,
    progressPct,
    routingPending,
    routing,
    incomeTier,
    incomeTierSkipped,
    incomeTierConfirmed,
    sessionLoaded,
    confirmIncomeTier,
    skipIncomeTier,
    onPick,
    onFreeText,
    onRouting,
    generate,
    restart,
  };
}

/** 找到消息流中最近一条追问（供选项面板渲染） */
function findActiveQuestion(
  messages: ChatMessage[],
  phase: string,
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
