/**
 * v2.1 3/7 天错位副业配方存储（ADR-003 D6 + PRD v1.2 V21-R6）：
 * - 独立 key `yanxin:recipe.v1`，不动 `yanxin:session`；
 * - 每阶段只生成一次并存档；
 * - 满 7 天后，每再满 7 个有效日支持手动「用最近的记录再调一版」，且保留旧版在 history[] 可回看。
 */

export const RECIPE_KEY = 'yanxin:recipe.v1';
export const RECIPE_VERSION = 1;

export interface RecipePayload {
  stage: '3' | '7';
  title: string;
  positioning: string;
  whyFit: string;
  firstWeekSteps: string[];
  avoidList: string[];
}

export interface StoredRecipe {
  id: string;
  stage: '3' | '7';
  activeDaysAtGen: number;
  generatedAt: number;
  source: 'model' | 'fallback';
  promptVersion: string;
  data: RecipePayload;
}

export interface RecipeStore {
  version: typeof RECIPE_VERSION;
  recipes: {
    '3'?: StoredRecipe;
    '7'?: StoredRecipe;
  };
  /** 满 7 天后再调一版时，旧版归档在此可回看，不静默覆盖 */
  history: StoredRecipe[];
  updatedAt: number;
}

export function loadRecipeStore(): RecipeStore {
  if (typeof window === 'undefined') {
    return { version: RECIPE_VERSION, recipes: {}, history: [], updatedAt: 0 };
  }
  try {
    const raw = window.localStorage.getItem(RECIPE_KEY);
    if (!raw) return { version: RECIPE_VERSION, recipes: {}, history: [], updatedAt: 0 };
    const parsed = JSON.parse(raw) as Partial<RecipeStore>;
    if (parsed.version !== RECIPE_VERSION || !parsed.recipes || typeof parsed.recipes !== 'object') {
      return { version: RECIPE_VERSION, recipes: {}, history: [], updatedAt: 0 };
    }
    return {
      version: RECIPE_VERSION,
      recipes: parsed.recipes,
      history: Array.isArray(parsed.history) ? parsed.history : [],
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
    };
  } catch {
    return { version: RECIPE_VERSION, recipes: {}, history: [], updatedAt: 0 };
  }
}

/** 存档配方；若为第 7 天版且已有旧 7 天版，将旧版压入 history 保留可回看 */
export function saveRecipe(recipe: StoredRecipe): RecipeStore {
  const prev = loadRecipeStore();
  const nextHistory = [...prev.history];
  if (recipe.stage === '7' && prev.recipes['7']) {
    nextHistory.unshift(prev.recipes['7']);
  }
  const next: RecipeStore = {
    version: RECIPE_VERSION,
    recipes: {
      ...prev.recipes,
      [recipe.stage]: recipe,
    },
    history: nextHistory.slice(0, 10),
    updatedAt: Date.now(),
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(RECIPE_KEY, JSON.stringify(next));
    } catch {
      /* 静默失败 */
    }
  }
  return next;
}

/** 满 7 天后，距上次 7 天版生成是否已再满 7 个有效日（支持手动再调一版） */
export function canRetuneRecipe(activeDaysCount: number, store: RecipeStore): boolean {
  const latest7 = store.recipes['7'];
  if (!latest7) return false;
  return activeDaysCount - latest7.activeDaysAtGen >= 7;
}

/** 距离下一次可「再调一版」还差几个有效日 */
export function daysUntilRetune(activeDaysCount: number, store: RecipeStore): number {
  const latest7 = store.recipes['7'];
  if (!latest7) return Math.max(0, 7 - activeDaysCount);
  const diff = activeDaysCount - latest7.activeDaysAtGen;
  return Math.max(0, 7 - diff);
}

/** 将配方转为可一键复制的纯文本（PRD V21-R6 AC7） */
export function formatRecipePlainText(recipe: StoredRecipe): string {
  const { data } = recipe;
  const lines = [
    data.title,
    '',
    `一、你的错位点`,
    data.positioning,
    '',
    `二、为什么是你`,
    data.whyFit,
    '',
    `三、7 天怎么验`,
    ...data.firstWeekSteps.map((s, i) => `${i + 1}. ${s}`),
    '',
    `四、先避开的坑`,
    ...data.avoidList.map((a) => `- ${a}`),
  ];
  return lines.join('\n');
}
