import type { Answer, Insight } from './types';

/**
 * yanxin 会话持久化（localStorage）。
 * 数据流重构 v3：单一 key 保存整份会话（answers + insight + crisis + meta），
 * 带 schema 版本号，支持从旧版（分离的 answers/insight 两个 key）自动迁移。
 */

export const SESSION_KEY = 'yanxin:session';
export const SESSION_VERSION = 3;

export interface SessionData {
  version: typeof SESSION_VERSION;
  answers: Answer[];
  insight: Insight | null;
  /** 硬停过：restore 时直接进 crisis 态，不追问，也不把危机句当卡面输入 */
  crisis: boolean;
  /** R15 分流题的选择：不写进 answers[]，只记在 session 上 */
  routing: 'money' | 'craft' | null;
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
      const parsed = JSON.parse(raw) as {
        version?: number;
        answers?: unknown;
        insight?: unknown;
        crisis?: unknown;
        routing?: unknown;
        updatedAt?: unknown;
      };
      if (
        (parsed?.version === 2 || parsed?.version === SESSION_VERSION) &&
        Array.isArray(parsed.answers) &&
        typeof parsed.updatedAt === 'number'
      ) {
        // v2 没有 crisis 字段：按未发生处理（旧会话不可能硬停过）
        return {
          version: SESSION_VERSION,
          answers: parsed.answers as Answer[],
          insight: (parsed.insight ?? null) as Insight | null,
          crisis: parsed.crisis === true,
          routing:
            parsed.routing === 'money' || parsed.routing === 'craft' ? parsed.routing : null,
          updatedAt: parsed.updatedAt,
        };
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
      crisis: false,
      routing: null,
      updatedAt: Date.now(),
    };
    // 直接写，不能再调 saveSession：saveSession 会回头读 loadSession，
    // 而旧 key 尚未删除，递归到栈溢出（旧数据 /chat 白屏的根因）。
    writeRaw(SESSION_KEY, JSON.stringify(migrated));
    removeRaw(LEGACY_ANSWERS_KEY);
    removeRaw(LEGACY_INSIGHT_KEY);
    return migrated;
  }

  return null;
}

/**
 * 写入整份会话。以「上一次的会话」为底（`...prev`）承载未传入的字段，
 * 所以 `saveSession({ answers })` 不会把已经写入的 crisis / insight 丢掉。
 */
export function saveSession(data: Partial<Omit<SessionData, 'version' | 'updatedAt'>>): void {
  if (typeof window === 'undefined') return;
  const prev = loadSession();
  const next: SessionData = {
    ...(prev ?? { answers: [], insight: null, crisis: false, routing: null }),
    version: SESSION_VERSION,
    updatedAt: Date.now(),
    ...(data.answers !== undefined ? { answers: data.answers } : {}),
    ...(data.insight !== undefined ? { insight: data.insight } : {}),
    ...(data.crisis !== undefined ? { crisis: data.crisis } : {}),
    ...(data.routing !== undefined ? { routing: data.routing } : {}),
  };
  writeRaw(SESSION_KEY, JSON.stringify(next));
}

/** 清空整份会话 */
export function clearSession(): void {
  removeRaw(SESSION_KEY);
  removeRaw(LEGACY_ANSWERS_KEY);
  removeRaw(LEGACY_INSIGHT_KEY);
}
