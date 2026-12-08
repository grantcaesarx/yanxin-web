import type {
  Answer,
  DriveLevel,
  Entitlements,
  FutureDayCache,
  IncomeTier,
  Insight,
} from './types';
import { DEFAULT_INCOME_TIER, isIncomeTier } from './v2/income-tier';

/**
 * yanxin 会话持久化（localStorage）。
 * 数据流重构 v3：单一 key 保存整份会话（answers + insight + crisis + meta + v2 字段），
 * 带 schema 版本号，支持从 v1.x（分离 key）与 v2 自动迁移且不清空存量答题。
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
  /** v2.0 期望月增收档位（缺省 few_k） */
  incomeTier: IncomeTier;
  /** v2.0 是否跳过了档位屏 */
  incomeTierSkipped: boolean;
  /** v2.0 是否已完成或跳过第 0 屏（存量有答题会话默认 true） */
  incomeTierConfirmed: boolean;
  /** v2.0 动力题选择 */
  driveLevel: DriveLevel | null;
  /** v2.0 试用期体验态（未体验 → 已体验） */
  ent: Entitlements;
  /** v2.0「未来某一天」缓存 */
  fd: FutureDayCache | null;
  updatedAt: number;
}

const DEFAULT_ENT: Entitlements = { bp: false, futureDay: false };

function isDriveLevel(v: unknown): v is DriveLevel {
  return v === 'now' || v === 'almost' || v === 'unsure';
}

function parseEntitlements(v: unknown): Entitlements {
  if (!v || typeof v !== 'object') return { ...DEFAULT_ENT };
  const obj = v as Record<string, unknown>;
  return {
    bp: obj.bp === true,
    futureDay: obj.futureDay === true,
  };
}

function parseFutureDayCache(v: unknown): FutureDayCache | null {
  if (!v || typeof v !== 'object') return null;
  const obj = v as Record<string, unknown>;
  if (
    typeof obj.text === 'string' &&
    (obj.source === 'model' || obj.source === 'fallback') &&
    typeof obj.ideaKey === 'string'
  ) {
    return { text: obj.text, source: obj.source, ideaKey: obj.ideaKey };
  }
  return null;
}

/**
 * 显式 v2 → v3 迁移函数（ADR-002 D4）：
 * 不清空存量答题；缺字段给默认值（incomeTier='few_k' + incomeTierSkipped=true）且不抛错。
 */
export function migrateV2ToV3(parsed: Record<string, unknown>): SessionData | null {
  if (
    (parsed?.version !== 2 && parsed?.version !== SESSION_VERSION) ||
    !Array.isArray(parsed.answers) ||
    typeof parsed.updatedAt !== 'number'
  ) {
    return null;
  }
  const answers = parsed.answers as Answer[];
  const insight = (parsed.insight ?? null) as Insight | null;
  const hasTier = isIncomeTier(parsed.incomeTier);
  const incomeTier: IncomeTier = isIncomeTier(parsed.incomeTier)
    ? parsed.incomeTier
    : DEFAULT_INCOME_TIER;
  const incomeTierSkipped =
    typeof parsed.incomeTierSkipped === 'boolean' ? parsed.incomeTierSkipped : !hasTier;
  const incomeTierConfirmed =
    typeof parsed.incomeTierConfirmed === 'boolean'
      ? parsed.incomeTierConfirmed
      : answers.length > 0 || Boolean(insight) || hasTier;

  return {
    version: SESSION_VERSION,
    answers,
    insight,
    crisis: parsed.crisis === true,
    routing: parsed.routing === 'money' || parsed.routing === 'craft' ? parsed.routing : null,
    incomeTier,
    incomeTierSkipped,
    incomeTierConfirmed,
    driveLevel: isDriveLevel(parsed.driveLevel) ? parsed.driveLevel : null,
    ent: parseEntitlements(parsed.ent),
    fd: parseFutureDayCache(parsed.fd),
    updatedAt: parsed.updatedAt,
  };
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
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      const migrated = migrateV2ToV3(parsed);
      if (migrated) return migrated;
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
      incomeTier: DEFAULT_INCOME_TIER,
      incomeTierSkipped: true,
      incomeTierConfirmed: answers.length > 0 || Boolean(insight),
      driveLevel: null,
      ent: { ...DEFAULT_ENT },
      fd: null,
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
 * 所以 `saveSession({ answers })` 不会把已经写入的 crisis / insight / v2 字段丢掉。
 */
export function saveSession(data: Partial<Omit<SessionData, 'version' | 'updatedAt'>>): void {
  if (typeof window === 'undefined') return;
  const prev = loadSession();
  const base: Omit<SessionData, 'version' | 'updatedAt'> = prev ?? {
    answers: [],
    insight: null,
    crisis: false,
    routing: null,
    incomeTier: DEFAULT_INCOME_TIER,
    incomeTierSkipped: true,
    incomeTierConfirmed: false,
    driveLevel: null,
    ent: { ...DEFAULT_ENT },
    fd: null,
  };
  const next: SessionData = {
    ...base,
    version: SESSION_VERSION,
    updatedAt: Date.now(),
    ...(data.answers !== undefined ? { answers: data.answers } : {}),
    ...(data.insight !== undefined ? { insight: data.insight } : {}),
    ...(data.crisis !== undefined ? { crisis: data.crisis } : {}),
    ...(data.routing !== undefined ? { routing: data.routing } : {}),
    ...(data.incomeTier !== undefined ? { incomeTier: data.incomeTier } : {}),
    ...(data.incomeTierSkipped !== undefined ? { incomeTierSkipped: data.incomeTierSkipped } : {}),
    ...(data.incomeTierConfirmed !== undefined
      ? { incomeTierConfirmed: data.incomeTierConfirmed }
      : {}),
    ...(data.driveLevel !== undefined ? { driveLevel: data.driveLevel } : {}),
    ...(data.ent !== undefined ? { ent: { ...base.ent, ...data.ent } } : {}),
    ...(data.fd !== undefined ? { fd: data.fd } : {}),
  };
  writeRaw(SESSION_KEY, JSON.stringify(next));
}

/** 清空整份会话（含 v2.1 独立 daily / recipe 存储 key，不留残留） */
export function clearSession(): void {
  removeRaw(SESSION_KEY);
  removeRaw(LEGACY_ANSWERS_KEY);
  removeRaw(LEGACY_INSIGHT_KEY);
  removeRaw('yanxin:daily.v1');
  removeRaw('yanxin:recipe.v1');
}
