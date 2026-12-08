/**
 * v2.1 每日 1 分钟能量账单存储与纯函数派生（ADR-003 D6/D7 + PRD v1.2 §5/§8.3）：
 * - 独立 key `yanxin:daily.v1`，不动 `yanxin:session`；
 * - 本地自然日用 `Intl.DateTimeFormat('sv-SE', { timeZone })`，禁用 `toISOString().slice(0,10)`；
 * - `activeDays` 为唯一进度真源，断签不清零；`streak` 纯派生不落库；
 * - 写入时裁剪保留最近 60 天。
 */

export const DAILY_KEY = 'yanxin:daily.v1';
export const DAILY_VERSION = 1;
const MAX_RETENTION_DAYS = 60;

export type EnergySide = 'charge' | 'drain';

export interface DailyProbeAnswer {
  q: string;
  a: string;
}

export interface DailyEntry {
  id: string;
  /** 本地自然日 YYYY-MM-DD */
  date: string;
  energy: EnergySide | null;
  /** 自由记录 ≤200 字 */
  note?: string;
  /** 可选小问题回答 0–2 条 */
  probes?: DailyProbeAnswer[];
  /** 模型或保底短回执 */
  reply?: string;
  source?: 'model' | 'fallback';
  answeredAt: number;
}

export interface DailyStore {
  version: typeof DAILY_VERSION;
  days: DailyEntry[];
  updatedAt: number;
}

export type JourneyStage = 'draft60' | 'recipe3' | 'recipe7';

/** PRD §8.3 每日必答主问题（第 2–8 天，第 9 天起循环） */
export const DAILY_MAIN_QUESTIONS: readonly string[] = [
  '今天有没有哪一刻，你觉得「这事我顺手」？',
  '今天什么事最费劲？',
  '今天谁找你帮过忙，或者谁没找你？',
  '今天有没有一件小事，让你心里堵了一下？',
  '如果明天多出 1 小时，你最想拿来干什么？',
  '这 7 天里，你发现自己最常做的一件事是什么？',
  '今天有没有一个瞬间，你觉得自己「不像平时的自己」？',
] as const;

/** PRD §8.3.1 可选小问题池（每次至多取 2 条，可整段跳过） */
export const DAILY_PROBE_POOL: readonly { id: string; q: string }[] = [
  { id: 'scene', q: '具体是哪一刻？一句话就行。' },
  { id: 'people', q: '这件事跟谁有关？同事、家人、还是陌生人？' },
  { id: 'proud', q: '有没有哪件很小的事，你做完是有点得意的？' },
  { id: 'pace', q: '你更想「马上能赚一点」，还是「先攒点作品」？' },
  { id: 'duration', q: '今天这件事，你花了多久？' },
  { id: 'recipe_feedback', q: '上次那份配方里，哪一条最不像你？' },
] as const;

/** 取设备本地自然日 YYYY-MM-DD（支持传入 timeZone 用于跨时区单测） */
export function localDateKey(ts: number = Date.now(), timeZone?: string): string {
  const fmt = new Intl.DateTimeFormat('sv-SE', {
    ...(timeZone ? { timeZone } : {}),
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return fmt.format(new Date(ts));
}

function addDays(dateStr: string, delta: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

/** 按累计有效日数选当日必答主问题（第 2 天起，7 条循环） */
export function pickDailyMainQuestion(activeDaysCount: number): string {
  const idx = Math.max(0, activeDaysCount - 1) % DAILY_MAIN_QUESTIONS.length;
  return DAILY_MAIN_QUESTIONS[idx];
}

/** 按累计有效日与阶段选至多 2 条可选小问题（零模型、确定性） */
export function pickDailyProbes(activeDaysCount: number): readonly { id: string; q: string }[] {
  const pool =
    activeDaysCount >= 3
      ? DAILY_PROBE_POOL
      : DAILY_PROBE_POOL.filter((p) => p.id !== 'recipe_feedback');
  const start = Math.max(0, activeDaysCount - 1) % pool.length;
  return [pool[start], pool[(start + 1) % pool.length]];
}

/**
 * 唯一进度真源 `activeDays`（去重升序 YYYY-MM-DD）：
 * 第 1 天（startedAt）自动计入 + 所有每日记录的本地自然日；同日多条只计 1 天。
 */
export function computeActiveDays(
  startedAt: number | null | undefined,
  entries: readonly DailyEntry[],
  timeZone?: string,
): string[] {
  const set = new Set<string>();
  if (typeof startedAt === 'number' && Number.isFinite(startedAt)) {
    set.add(localDateKey(startedAt, timeZone));
  }
  for (const e of entries) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(e.date)) {
      set.add(e.date);
    }
  }
  return [...set].sort();
}

/** 连续天数纯派生（以今天或昨天结尾的连续段计为当前 streak，今天未答不算断） */
export function computeStreak(activeDays: readonly string[], todayDate: string): number {
  if (activeDays.length === 0) return 0;
  const set = new Set(activeDays);
  let cursor = set.has(todayDate) ? todayDate : addDays(todayDate, -1);
  if (!set.has(cursor)) return 0;
  let streak = 0;
  while (set.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

/** 阶段判定（纯函数，不落库） */
export function stageFor(activeDaysCount: number): JourneyStage {
  if (activeDaysCount >= 7) return 'recipe7';
  if (activeDaysCount >= 3) return 'recipe3';
  return 'draft60';
}

/** 距下一解锁节点还差几天（3 天初版 → 7 天 95 分版 → 0） */
export function daysToNext(activeDaysCount: number): number {
  if (activeDaysCount < 3) return 3 - activeDaysCount;
  if (activeDaysCount < 7) return 7 - activeDaysCount;
  return 0;
}

/** 统计近 7 天充电 / 漏电次数（仅计数，不做伪评分） */
export function countWeeklyEnergy(
  entries: readonly DailyEntry[],
  todayDate: string,
): { charge: number; drain: number } {
  const cutoff = addDays(todayDate, -6);
  let charge = 0;
  let drain = 0;
  for (const e of entries) {
    if (e.date >= cutoff && e.date <= todayDate) {
      if (e.energy === 'charge') charge += 1;
      else if (e.energy === 'drain') drain += 1;
    }
  }
  return { charge, drain };
}

/** 读取 `yanxin:daily.v1` */
export function loadDailyStore(): DailyStore {
  if (typeof window === 'undefined') {
    return { version: DAILY_VERSION, days: [], updatedAt: 0 };
  }
  try {
    const raw = window.localStorage.getItem(DAILY_KEY);
    if (!raw) return { version: DAILY_VERSION, days: [], updatedAt: 0 };
    const parsed = JSON.parse(raw) as Partial<DailyStore>;
    if (parsed.version !== DAILY_VERSION || !Array.isArray(parsed.days)) {
      return { version: DAILY_VERSION, days: [], updatedAt: 0 };
    }
    return {
      version: DAILY_VERSION,
      days: parsed.days,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
    };
  } catch {
    return { version: DAILY_VERSION, days: [], updatedAt: 0 };
  }
}

/** 追加一条每日记录（同日保留历史记录，activeDays 自动去重；裁掉超过 60 天的最早记录） */
export function appendDailyEntry(
  entry: Omit<DailyEntry, 'id' | 'answeredAt'> & { answeredAt?: number },
): DailyStore {
  const prev = loadDailyStore();
  const now = entry.answeredAt ?? Date.now();
  const nextEntry: DailyEntry = {
    ...entry,
    id: `d_${now}_${Math.random().toString(36).slice(2, 6)}`,
    answeredAt: now,
  };
  const merged = [...prev.days, nextEntry];
  // 按自然日去重后最多保留最近 60 个自然日
  const uniqueDates = [...new Set(merged.map((d) => d.date))].sort();
  const keepDates = new Set(uniqueDates.slice(-MAX_RETENTION_DAYS));
  const trimmed = merged.filter((d) => keepDates.has(d.date));

  const next: DailyStore = {
    version: DAILY_VERSION,
    days: trimmed,
    updatedAt: now,
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(DAILY_KEY, JSON.stringify(next));
    } catch {
      /* 静默失败 */
    }
  }
  return next;
}
