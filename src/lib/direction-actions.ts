import type { Answer } from './types';
import type { DirectionKey } from './direction-score';
import { isPickAnswer } from './direction-score';
import { excerpt } from './text';

/**
 * R16：27 格动作表（6 方向 × 3 档 ＋ 兜底 3 条 × 3 档，PRD v1.5.2 §R16.2）。
 * 逐格定稿，开发不另写文案；改任何一格都要在提交说明里写明影响哪组 snapshot。
 */

export type Tier = 30 | 45 | 60;

export interface ActionCell {
  /** 动作（动词开头、≤24 字、一个动作、写明做什么＋落到哪） */
  action: string;
  /** 验证物（判据里的「就算走成」） */
  proof: string;
}

export type ActionRowKey =
  | DirectionKey
  | 'fallback_badge'
  | 'fallback_people'
  | 'fallback_test';

export const ACTION_GRID: Record<ActionRowKey, Record<Tier, ActionCell>> = {
  content: {
    30: { action: '写 3 条要点，今晚发 1 条笔记', proof: '1 条回应' },
    45: { action: '写 1 条 300 字笔记，今晚发出去', proof: '1 条回应' },
    60: { action: '写 1 条 600 字笔记，配 1 张图发出', proof: '1 条回应' },
  },
  service: {
    30: { action: '写 1 句你能帮谁，发 3 个熟人', proof: '1 个人说要' },
    45: { action: '写 1 句你能帮谁，发 5 个熟人', proof: '1 个人说要' },
    60: { action: '写 1 页服务说明，发 8 个熟人，接 1 单', proof: '1 个人说要' },
  },
  teaching: {
    30: { action: '列 1 份 3 步清单，发给 2 个新手', proof: '1 句反馈' },
    45: { action: '拉 3 个人，讲 20 分钟的最小课', proof: '1 句反馈' },
    60: { action: '拉 5 个人，讲 30 分钟的小分享', proof: '1 句反馈' },
  },
  making: {
    30: { action: '做 1 个小样，拍 1 张照问 3 个人', proof: '1 个人说想买' },
    45: { action: '做 1 个样品，拍 3 张照问 5 个人', proof: '1 个人说想买' },
    60: { action: '做 2 个样品，拍 3 张照，问 5 个人买不买', proof: '1 个人说想买' },
  },
  hookup: {
    30: { action: '写 1 组谁需要谁给，发给这 2 个人', proof: '1 个人愿意约' },
    45: { action: '写 3 组谁需要谁给，挑 1 组牵线', proof: '1 个人愿意约' },
    60: { action: '写 3 组关系，牵 1 次线，让两边说上话', proof: '1 个人愿意约' },
  },
  pivot: {
    30: { action: '给 1 个最熟的人发消息，问试一单', proof: '1 笔小单成交' },
    45: { action: '给 3 个熟人各发 1 句，问要不要试一单', proof: '1 笔小单成交' },
    60: { action: '给 5 个熟人各发 1 句，谈成 1 笔试单', proof: '1 笔小单成交' },
  },
  fallback_badge: {
    30: { action: '写 1 句 30 字招牌，发给 3 个朋友', proof: '1 个人来问' },
    45: { action: '写 1 句 30 字招牌，发朋友圈', proof: '1 个人来问' },
    60: { action: '写 1 句招牌 + 3 条例子，发朋友圈', proof: '1 个人来问' },
  },
  fallback_people: {
    30: { action: '列 5 个能帮的人，先私信 2 个', proof: '1 个人回你' },
    45: { action: '列 8 个能帮的人，私信其中 3 个', proof: '1 个人回你' },
    60: { action: '列 10 个能帮的人，逐个私信一遍', proof: '1 个人回你' },
  },
  fallback_test: {
    30: { action: '问 2 个人 1 句话：这事你愿意付钱吗', proof: '1 条有效回答' },
    45: { action: '问 5 个人同一个问题，记下回答', proof: '1 条有效回答' },
    60: { action: '问 8 个人同一个问题，记下 3 句原话', proof: '1 条有效回答' },
  },
};

/** R16.1-1 时间点只由档位定 */
export const TIMEPOINT_BY_TIER: Record<Tier, string> = {
  30: '今晚',
  45: '明晚',
  60: '这三天内',
};

/** R16.2 兜底 3 条的标题（R13 定稿，时长中立），用于 ③ 节非第 1 位 */
export const FALLBACK_TITLES: Record<'fallback_badge' | 'fallback_people' | 'fallback_test', string> = {
  fallback_badge: '写一句 30 字的招牌，发朋友圈',
  fallback_people: '列出 10 个可能需要你帮忙的人',
  fallback_test: '问 5 个人同一个问题，记下回答',
};

export const FALLBACK_ORDER: Array<'fallback_badge' | 'fallback_people' | 'fallback_test'> = [
  'fallback_badge',
  'fallback_people',
  'fallback_test',
];

/** R16.1-3 场景名只由第 4 题定；点选标签不得进「」，自由输入 ≥8 字才可引用 */
export function sceneName(answers: Answer[]): string {
  const frust = answers.find((a) => a.category === 'frustration');
  if (!frust) return '你说的那件烦心事';
  if (isPickAnswer(frust)) {
    if (frust.picked.includes('工作上')) return '你工作里那个卡住的决定';
    if (frust.picked.includes('钱上面')) return '钱上那份不踏实';
    if (frust.picked.includes('关系里')) return '关系里那件别扭的小事';
    return '你说的那件烦心事';
  }
  const text = (frust.raw ?? '').replace(/\s+/g, '');
  if (text.length >= 8) return `你提到「${excerpt(frust.raw, 24)}」`;
  return '你说的那件烦心事';
}

/** R16.1-3 一句判据：{时间点}前做成这 1 件，{验证物}就算走成；这 1 件对着的，是{场景名}。 */
export function buildCriteria(tier: Tier, proof: string, scene: string): string {
  // 「这三天内」本身已含时间窗，再加「前」读不通；30/45 档是「今晚前／明晚前」
  const when = TIMEPOINT_BY_TIER[tier];
  const head = when === '这三天内' ? when : `${when}前`;
  return `${head}做成这 1 件，${proof}就算走成；这 1 件对着的，是${scene}。`;
}
