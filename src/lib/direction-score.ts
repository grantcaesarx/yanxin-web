import type { Answer, CategoryId, IncomeTier } from './types';
import { DURATION_BY_TIME } from './questions';

/**
 * R14：方向匹配按组合加权（PRD v1.5.2 §R14）。
 * 顺序取前 3 → 打分取前 3：点选按「选项标签 → 信号」精确映射，
 * 自由输入按关键词表映射（沿用 9552b18 的 hasAny 词表），同一张表算 6 个方向的分。
 * 权重表是唯一出处（R14.1）——改任何一行都属行为变更，须在提交说明里写明。
 */

export type DirectionKey = 'content' | 'service' | 'teaching' | 'making' | 'hookup' | 'pivot';

/** R14.2-2 同分保序的固定顺序 */
export const DIRECTION_ORDER: DirectionKey[] = [
  'content',
  'service',
  'teaching',
  'making',
  'hookup',
  'pivot',
];

/** R14.2-1 分数低于此值的方向不得进候选 */
export const MIN_SCORE = 2;

export type Routing = 'money' | 'craft';

type Add = Partial<Record<DirectionKey, number>>;

/** R14.1 权重表：点选按选项标签精确映射（labels 与 questions.ts 逐字一致） */
type WeightCategory = CategoryId | 'routing';

const PICK_WEIGHTS: ReadonlyArray<{ category: WeightCategory; label: string; add: Add }> = [
  // 能力（第 1 题）
  { category: 'capability', label: '内容表达', add: { content: 3, teaching: 1 } },
  { category: 'capability', label: '专业硬技能', add: { service: 2, teaching: 2 } },
  { category: 'capability', label: '生活经验', add: { making: 2, content: 1, teaching: 1 } },
  { category: 'capability', label: '职场积累', add: { service: 2, hookup: 3 } },
  // 时长（第 3 题）
  { category: 'time', label: '每天 1 小时左右', add: { pivot: 3 } },
  { category: 'time', label: '每天 2~3 小时', add: { teaching: 2, service: 2 } },
  { category: 'time', label: '周末集中一天', add: { making: 3, service: 2 } },
  { category: 'time', label: '可以投入更多', add: { teaching: 2, making: 2 } },
  // 烦恼（第 4 题）
  { category: 'frustration', label: '工作上：卡在一个决定，不知道该往哪走', add: { content: 2, pivot: 1 } },
  { category: 'frustration', label: '钱上面：总觉得不够踏实，心里发慌', add: { pivot: 2, service: 1 } },
  { category: 'frustration', label: '关系里：有件小事一直别扭，又说不出口', add: { hookup: 2, service: 2 } },
  // 分流题（R15，仅纯点选会话）
  { category: 'routing', label: '先快速变现', add: { pivot: 2, service: 1 } },
  { category: 'routing', label: '先攒作品和经验', add: { teaching: 2, content: 2 } },
  // 经历（第 2 题）
  { category: 'experience', label: '把工作做出过成绩', add: { service: 1, teaching: 1 } },
  { category: 'experience', label: '帮别人解决过实际问题', add: { service: 2 } },
  { category: 'experience', label: '从零自学掌握过新东西', add: { teaching: 2, content: 1 } },
  { category: 'experience', label: '组织或带过一群人', add: { hookup: 2, teaching: 1 } },
  // 资源（第 5 题）
  { category: 'resource', label: '身边有人脉', add: { hookup: 2 } },
  { category: 'resource', label: '有点闲钱可以试错', add: { making: 1 } },
  { category: 'resource', label: '时间比较弹性', add: { pivot: 1, content: 1 } },
  { category: 'resource', label: '目前比较空白', add: {} },
  // 惊讶与不解测试（第 6 题，id 保持 interest；保留旧 label 兼容存量会话）
  { category: 'interest', label: '写个东西、拍条东西，半天说不明白', add: { content: 2 } },
  { category: 'interest', label: '跟人谈事、协调关系，越弄越僵', add: { hookup: 2 } },
  { category: 'interest', label: '做具体的东西，总做得毛毛躁躁', add: { making: 2 } },
  { category: 'interest', label: '账算不清、计划排不明白、一团乱', add: { content: 1, teaching: 1 } },
  { category: 'interest', label: '写东西和表达', add: { content: 2 } },
  { category: 'interest', label: '和人打交道', add: { hookup: 2 } },
  { category: 'interest', label: '动手做东西', add: { making: 2 } },
  { category: 'interest', label: '研究分析', add: { content: 1, teaching: 1 } },
  // 目标（第 7 题）
  { category: 'goal', label: '每个月多一笔副业收入', add: { pivot: 1 } },
  { category: 'goal', label: '验证一个想法值不值得做', add: { content: 1, pivot: 1 } },
  { category: 'goal', label: '找到一个长期方向', add: { teaching: 1 } },
  { category: 'goal', label: '先小步跑起来', add: { content: 1 } },
];

/**
 * R14.2-5 自由输入的词表 = 9552b18 各 builder 的 hasAny 词表原样搬，
 * 只是「命中 → 出方向」改成「命中 → 加分」；单条答案对同一方向最多 +2。
 */
const FREE_TEXT_WORDS: ReadonlyArray<{
  direction: DirectionKey;
  categories: CategoryId[];
  words: string[];
}> = [
  {
    direction: 'content',
    categories: ['capability'],
    words: ['写', '剪', '拍照', '摄', '海报', '设计', '内容', '讲', '表达', '菜', '烘焙', '收纳'],
  },
  {
    direction: 'service',
    categories: ['experience'],
    words: ['帮', '解决', '朋友', '客户', '带动', '数据', '完成', '成绩', '上线'],
  },
  {
    direction: 'teaching',
    categories: ['capability'],
    words: ['讲', '教', '带', '整理', '清楚', '复杂'],
  },
  {
    direction: 'making',
    categories: ['interest'],
    words: ['动手', '烘焙', '手工', '改造', '设计', '做东西', '好物', '收藏'],
  },
  {
    direction: 'hookup',
    categories: ['resource', 'interest'],
    words: ['人脉', '圈子', '朋友', '社群', '创业者', '连接', '撮合'],
  },
  {
    direction: 'pivot',
    categories: ['goal', 'time'],
    words: ['副业', '收入', '赚钱', '进账', '报价', '付费', '买单'],
  },
];

/** R14.2-3 必要性守卫的自由输入词表 */
const HOOKUP_GUARD_WORDS = ['人脉', '圈子', '朋友', '社群', '创业者', '连接', '撮合'];
const HOOKUP_GUARD_CATEGORIES: CategoryId[] = ['experience', 'resource', 'interest'];
const MAKING_GUARD_WORDS = ['动手', '烘焙', '手工', '改造', '设计', '做东西', '好物', '收藏'];
const MAKING_GUARD_CATEGORIES: CategoryId[] = ['interest', 'capability'];

/** 旧会话没有 source 时按 picked === raw 判为点选（R14.2-7，同 R11） */
export function isPickAnswer(a: Answer): boolean {
  return a.source ? a.source === 'pick' : a.picked === a.raw;
}

export interface ScoredDirection {
  key: DirectionKey;
  score: number;
}

function findPickAnswer(answers: Answer[], category: CategoryId): Answer | undefined {
  return answers.find((a) => a.category === category && isPickAnswer(a));
}

function anyFreeText(answers: Answer[], categories: CategoryId[], words: string[]): boolean {
  return answers.some(
    (a) =>
      !isPickAnswer(a) &&
      categories.includes(a.category) &&
      words.some((w) => (a.raw ?? '').includes(w)),
  );
}

/** R14.2-3 守卫：hookup / making 必须有支撑，不许靠别项分数硬凑 */
function guardPasses(key: DirectionKey, answers: Answer[]): boolean {
  if (key === 'hookup') {
    const interestPick = findPickAnswer(answers, 'interest')?.picked;
    return (
      findPickAnswer(answers, 'resource')?.picked === '身边有人脉' ||
      interestPick === '跟人谈事、协调关系，越弄越僵' ||
      interestPick === '和人打交道' ||
      findPickAnswer(answers, 'experience')?.picked === '组织或带过一群人' ||
      anyFreeText(answers, HOOKUP_GUARD_CATEGORIES, HOOKUP_GUARD_WORDS)
    );
  }
  if (key === 'making') {
    const interestPick = findPickAnswer(answers, 'interest')?.picked;
    return (
      interestPick === '做具体的东西，总做得毛毛躁躁' ||
      interestPick === '动手做东西' ||
      findPickAnswer(answers, 'capability')?.picked === '生活经验' ||
      anyFreeText(answers, MAKING_GUARD_CATEGORIES, MAKING_GUARD_WORDS)
    );
  }
  return true;
}

/**
 * R14.1 F 行（v2.0 期望月增收档位权重，按冻结口径）：
 * 仅在守卫（R14.2-3）之前加分，不绕过 hookup / making 的必要性守卫。
 * few_k 为缺省/跳过档（0 偏移，保证默认档与存量基线完全一致且满足 AC2 三条门槛）；
 * 10k_30k / 50k_plus / big_biz 按档位量级微调。
 */
export const INCOME_TIER_WEIGHTS: Record<IncomeTier, Add> = {
  few_k: {},
  '10k_30k': { service: 1, hookup: 1 },
  '50k_plus': { service: 1, teaching: 1, hookup: 1 },
  big_biz: { service: 1, making: 1, hookup: 1 },
};

/**
 * 6 个方向的分数（R14.2 + v2.0 F 行）。分流题缺席（自由输入会话、旧会话、crisis）时该行按 0 计。
 * 返回顺序＝DIRECTION_ORDER（同分保序在这个顺序上做）。
 */
export function scoreDirections(
  answers: Answer[],
  routing?: Routing,
  incomeTier?: IncomeTier,
): ScoredDirection[] {
  const scores: Record<DirectionKey, number> = {
    content: 0,
    service: 0,
    teaching: 0,
    making: 0,
    hookup: 0,
    pivot: 0,
  };

  for (const a of answers) {
    if (!isPickAnswer(a)) continue;
    for (const row of PICK_WEIGHTS) {
      if (row.category !== a.category || row.label !== a.picked) continue;
      for (const [key, add] of Object.entries(row.add)) {
        scores[key as DirectionKey] += add ?? 0;
      }
    }
  }

  if (routing) {
    const row = PICK_WEIGHTS.find(
      (r) => r.category === 'routing' && r.label === (routing === 'money' ? '先快速变现' : '先攒作品和经验'),
    );
    if (row) {
      for (const [key, add] of Object.entries(row.add)) scores[key as DirectionKey] += add ?? 0;
    }
  }

  if (incomeTier) {
    const tierAdd = INCOME_TIER_WEIGHTS[incomeTier];
    for (const [key, add] of Object.entries(tierAdd)) {
      scores[key as DirectionKey] += add ?? 0;
    }
  }

  // 自由输入：按所属题目的关键词表映射，每个方向每条答案最多 +2（不叠加）
  for (const a of answers) {
    if (isPickAnswer(a)) continue;
    const text = a.raw ?? '';
    for (const { direction, categories, words } of FREE_TEXT_WORDS) {
      if (categories.includes(a.category) && words.some((w) => text.includes(w))) {
        scores[direction] += 2;
      }
    }
  }

  // 守卫：不满足的方向直接清零（不进候选）
  for (const key of DIRECTION_ORDER) {
    if (!guardPasses(key, answers)) scores[key] = 0;
  }

  return DIRECTION_ORDER.map((key) => ({ key, score: scores[key] }));
}

/** 取分最高且 ≥ MIN_SCORE 的候选，同分按 DIRECTION_ORDER 保序 */
export function rankedDirections(
  answers: Answer[],
  routing?: Routing,
  incomeTier?: IncomeTier,
): ScoredDirection[] {
  return scoreDirections(answers, routing, incomeTier)
    .filter((d) => d.score >= MIN_SCORE)
    .sort((a, b) => b.score - a.score || DIRECTION_ORDER.indexOf(a.key) - DIRECTION_ORDER.indexOf(b.key));
}

/** 时长档位（R16.1）：30 / 45 / 60，只来自第 3 题 */
export function tierForAnswer(answers: Answer[]): 30 | 45 | 60 {
  const time = findPickAnswer(answers, 'time') ?? answers.find((a) => a.category === 'time');
  if (!time) return 30;
  const hit = DURATION_BY_TIME.find((d) => time.picked.includes(d.match) || time.raw.includes(d.match));
  const minutes = hit?.minutes ?? 30;
  return minutes === 60 ? 60 : minutes === 45 ? 45 : 30;
}
