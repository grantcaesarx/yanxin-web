import {
  computeActiveDays,
  computeStreak,
  countWeeklyEnergy,
  daysToNext,
  loadDailyStore,
  localDateKey,
  stageFor,
  type DailyEntry,
  type JourneyStage,
} from './daily';
import {
  canRetuneRecipe,
  daysUntilRetune,
  loadRecipeStore,
  type RecipeStore,
} from './recipe';
import { loadSession, type SessionData } from './session';

/**
 * 唯一读入口（ADR-003 D6）：
 * 将 `yanxin:session` + `yanxin:daily.v1` + `yanxin:recipe.v1` 合成为一份 ProfileSnapshot。
 * UI 组件与 prompt builder 通过此快照读取用户状态，不直接摸 localStorage。
 */

export interface ProfileSnapshot {
  session: SessionData | null;
  todayDate: string;
  /** 唯一进度真源（去重升序 YYYY-MM-DD） */
  activeDays: string[];
  activeDaysCount: number;
  streak: number;
  stage: JourneyStage;
  daysToNext: number;
  weekEnergy: { charge: number; drain: number };
  dailyEntries: DailyEntry[];
  recipeStore: RecipeStore;
  canRetune: boolean;
  daysUntilRetune: number;
}

export function loadProfile(now: number = Date.now(), timeZone?: string): ProfileSnapshot {
  const session = loadSession();
  const dailyStore = loadDailyStore();
  const recipeStore = loadRecipeStore();
  const todayDate = localDateKey(now, timeZone);

  const startedAt = session?.insight?.createdAt ?? session?.updatedAt ?? null;
  const activeDays = computeActiveDays(startedAt, dailyStore.days, timeZone);
  const activeDaysCount = activeDays.length;
  const streak = computeStreak(activeDays, todayDate);
  const stage = stageFor(activeDaysCount);

  return {
    session,
    todayDate,
    activeDays,
    activeDaysCount,
    streak,
    stage,
    daysToNext: daysToNext(activeDaysCount),
    weekEnergy: countWeeklyEnergy(dailyStore.days, todayDate),
    dailyEntries: dailyStore.days,
    recipeStore,
    canRetune: canRetuneRecipe(activeDaysCount, recipeStore),
    daysUntilRetune: daysUntilRetune(activeDaysCount, recipeStore),
  };
}
