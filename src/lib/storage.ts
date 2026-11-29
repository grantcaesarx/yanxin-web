import type { Answer, Insight } from './types';

/** yanxin 会话在 localStorage 中的读写，便于跨页面共享（对话页 -> 洞察卡页）。 */

const ANSWERS_KEY = 'yanxin:answers';
const INSIGHT_KEY = 'yanxin:insight';

export function saveAnswers(answers: Answer[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ANSWERS_KEY, JSON.stringify(answers));
  } catch {
    /* 隐私模式等场景下静默失败 */
  }
}

export function loadAnswers(): Answer[] | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(ANSWERS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Answer[];
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function saveInsight(insight: Insight): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(INSIGHT_KEY, JSON.stringify(insight));
  } catch {
    /* 静默失败 */
  }
}

export function loadInsight(): Insight | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(INSIGHT_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as Insight;
  } catch {
    return null;
  }
}

export function clearSession(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(ANSWERS_KEY);
    window.localStorage.removeItem(INSIGHT_KEY);
  } catch {
    /* 静默失败 */
  }
}