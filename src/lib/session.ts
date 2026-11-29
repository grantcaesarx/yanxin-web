import type { Answer, Insight } from './types';

/**
 * yanxin 会话持久化（localStorage）。
 * 数据流重构 v2：单一 key 保存整份会话（answers + insight + meta），
 * 带 schema 版本号，支持从旧版（分离的 answers/insight 两个 key）自动迁移。
 */

export const SESSION_KEY = 'yanxin:session';
export const SESSION_VERSION = 2;

export interface SessionData {
  version: typeof SESSION_VERSION;
  answers: Answer[];
  insight: Insight | null;
  updatedAt: number;
}

/** 旧版存储 key（1.x），迁移用 */
const LEGACY_ANSWERS_KEY = 'yanxin:answers';
const LEGACY_INSIGHT_KEY = 'yanxin:insight';

function readRaw(key: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeRaw(key: string, value: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* 隐私模式等场景下静默失败 */
  }
}

function removeRaw(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    /* 静默失败 */
  }
}

/** 读取整份会话；不存在或损坏则返回 null（不抛错） */
export function loadSession(): SessionData | null {
  const raw = readRaw(SESSION_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as Partial<SessionData>;
      if (
        parsed?.version === SESSION_VERSION &&
        Array.isArray(parsed.answers) &&
        typeof parsed.updatedAt === 'number'
      ) {
        return parsed as SessionData;
      }
    } catch {
      /* 损坏数据，走迁移或返回 null */
    }
  }

  // 旧版（1.x）：分离的 answers / insight 两个 key → 合并迁移
  const legacyAnswers = readRaw(LEGACY_ANSWERS_KEY);
  const legacyInsight = readRaw(LEGACY_INSIGHT_KEY);
  if (legacyAnswers || legacyInsight) {
    let answers: Answer[] = [];
    let insight: Insight | null = null;
    try {
      if (legacyAnswers) {
        const arr = JSON.parse(legacyAnswers) as unknown;
        if (Array.isArray(arr)) answers = arr as Answer[];
      }
      if (legacyInsight) {
        const obj = JSON.parse(legacyInsight) as unknown;
        if (obj && typeof obj === 'object') insight = obj as Insight;
      }
    } catch {
      /* 迁移数据损坏则放弃 */
    }
    const migrated: SessionData = {
      version: SESSION_VERSION,
      answers,
      insight,
      updatedAt: Date.now(),
    };
    saveSession(migrated);
    removeRaw(LEGACY_ANSWERS_KEY);
    removeRaw(LEGACY_INSIGHT_KEY);
    return migrated;
  }

  return null;
}

/** 写入整份会话（只保存非空字段；写入失败静默） */
export function saveSession(data: Partial<Omit<SessionData, 'version' | 'updatedAt'>>): void {
  if (typeof window === 'undefined') return;
  const prev = loadSession();
  const next: SessionData = {
    version: SESSION_VERSION,
    answers: data.answers ?? prev?.answers ?? [],
    insight: data.insight !== undefined ? data.insight : (prev?.insight ?? null),
    updatedAt: Date.now(),
  };
  writeRaw(SESSION_KEY, JSON.stringify(next));
}

/** 清空整份会话 */
export function clearSession(): void {
  removeRaw(SESSION_KEY);
  removeRaw(LEGACY_ANSWERS_KEY);
  removeRaw(LEGACY_INSIGHT_KEY);
}