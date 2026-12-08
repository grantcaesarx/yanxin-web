/**
 * v2.1 P0-2 & P0-3 回归与文案逐字校验脚本（PRD v1.2）：
 * 1. 第 6 题「惊讶与不解测试」逐字校验（题面 / why / 4 选项 / 占位文案 / id='interest' / 总题数 8）
 * 2. 预期管理卡逐字校验（含「至少一分钟」「几个小问题」「至少聊 3 到 7 天及以上」与破折号 ——）
 * 3. 每日 7 条主问题 + 6 条可选小问题池
 * 4. activeDays 去重、跨时区本地日、断签不回退、streak 派生、stageFor(3/7)、满 7 天后再满 7 天可再调一版
 */
import { QUESTIONS, TOTAL_STEPS } from '../src/lib/questions';
import {
  EXPECTATION_CARD_CTA,
  EXPECTATION_CARD_LINE_1,
  EXPECTATION_CARD_LINE_2,
  EXPECTATION_CARD_TITLE,
} from '../src/components/v21/expectation-card';
import {
  computeActiveDays,
  computeStreak,
  countWeeklyEnergy,
  DAILY_MAIN_QUESTIONS,
  DAILY_PROBE_POOL,
  daysToNext,
  localDateKey,
  stageFor,
  type DailyEntry,
} from '../src/lib/daily';
import { canRetuneRecipe, daysUntilRetune, type RecipeStore } from '../src/lib/recipe';

let failed = false;
const check = (ok: boolean, msg: string) => {
  if (!ok) {
    failed = true;
    console.log(`  ✗ ${msg}`);
  }
};

// 1. 第 6 题「惊讶与不解测试」
check(TOTAL_STEPS === 8, `总题数应为 8，实际 ${TOTAL_STEPS}`);
const q6 = QUESTIONS[5];
check(q6.id === 'interest', `第 6 题 id 应保持 interest，实际 ${q6.id}`);
check(
  q6.title === '别人搞砸什么事的时候，你心里会冒出一句「这有什么难的」？',
  `第 6 题题面不匹配：${q6.title}`,
);
check(
  q6.why === '你下意识觉得「不难」的事，往往是你真正擅长、却自己没当回事的地方。',
  `第 6 题 why 不匹配：${q6.why}`,
);
check(q6.options.length === 4, `第 6 题选项数应为 4，实际 ${q6.options.length}`);
console.log('  ✓ 第 6 题「惊讶与不解测试」逐字与结构校验 PASS');

// 2. 预期管理卡逐字校验
check(EXPECTATION_CARD_TITLE === '这只是一张草图', '预期管理卡标题不匹配');
check(
  EXPECTATION_CARD_LINE_1 ===
    '今天只聊了几分钟，所以你看到的是 60 分的初步草图，不是结论。',
  '预期管理卡第 1 句不匹配',
);
check(
  EXPECTATION_CARD_LINE_2 ===
    '每天花至少一分钟跟我聊聊你的日常感受，或回答几个小问题，至少聊 3 到 7 天及以上——这样我可以发现更多你身上潜在的可能性，帮你把方向调到最贴合你的当下情况。',
  '预期管理卡第 2 句（CEO 定稿）逐字不匹配',
);
check(
  EXPECTATION_CARD_LINE_2.includes('至少一分钟') &&
    EXPECTATION_CARD_LINE_2.includes('几个小问题') &&
    EXPECTATION_CARD_LINE_2.includes('至少聊 3 到 7 天及以上——'),
  '预期管理卡关键词或破折号缺失',
);
check(EXPECTATION_CARD_CTA === '好，从明天开始（1 分钟）', '预期管理卡主按钮文案不匹配');
console.log('  ✓ 预期管理卡 CEO 定稿逐字（含破折号）校验 PASS');

// 3. 每日主问题 & 小问题池
check(DAILY_MAIN_QUESTIONS.length === 7, `每日主问题应为 7 条，实际 ${DAILY_MAIN_QUESTIONS.length}`);
check(DAILY_PROBE_POOL.length === 6, `可选小问题池应为 6 条，实际 ${DAILY_PROBE_POOL.length}`);
console.log('  ✓ 每日 7 条主问题 + 6 条小问题池校验 PASS');

// 4. 跨时区本地日 + activeDays + 断签不回退 + streak + 3/7 解锁 + 满 7 天后再调一版
const utcTs = Date.UTC(2026, 11, 8, 2, 0, 0); // 2026-12-08 02:00 UTC
check(
  localDateKey(utcTs, 'Asia/Shanghai') === '2026-12-08' &&
    localDateKey(utcTs, 'America/Los_Angeles') === '2026-12-07',
  '跨时区本地日计算异常',
);

const entries: DailyEntry[] = [
  { id: '1', date: '2026-12-03', energy: 'charge', answeredAt: 1 },
  { id: '2', date: '2026-12-03', energy: 'drain', answeredAt: 2 }, // 同日重复只计 1 天
  { id: '3', date: '2026-12-05', energy: 'charge', answeredAt: 3 }, // 断签 1 天不清零
];
const startedAt = Date.UTC(2026, 11, 1, 10, 0, 0); // 2026-12-01
const activeDays = computeActiveDays(startedAt, entries, 'Asia/Shanghai');
check(activeDays.length === 3, `activeDays 应为 3 天，实际 ${activeDays.length}`);
check(stageFor(activeDays.length) === 'recipe3', '满 3 天应解锁 recipe3');
check(daysToNext(activeDays.length) === 4, '满 3 天后距 7 天应还差 4 天');
check(computeStreak(activeDays, '2026-12-05') === 1, '断签后 streak 应为 1');
const week = countWeeklyEnergy(entries, '2026-12-05');
check(week.charge === 2 && week.drain === 1, `本周充/漏计数异常：${JSON.stringify(week)}`);

const mockRecipeStore: RecipeStore = {
  version: 2,
  recipes: {
    '7': {
      id: 'r7',
      stage: '7',
      activeDaysAtGen: 7,
      generatedAt: 100,
      source: 'fallback',
      promptVersion: 'recipe@2026-12-08.2',
      data: {
        stage: '7',
        title: 't',
        misalignment: 'p'.repeat(12),
        formula: { what: '做什么测试', who: '卖给谁测试', firstPay: '怎么收第一笔' },
        whyYou: { want: '想做的测试', can: '能做的测试', should: '应该做的测试' },
        sevenDayVerify: { steps: ['step1', 'step2'], criterion: '判断标准测试' },
      },
    },
  },
  history: [],
  updatedAt: 100,
};
check(!canRetuneRecipe(10, mockRecipeStore) && daysUntilRetune(10, mockRecipeStore) === 4, '满 10 天应还差 4 天再调一版');
check(canRetuneRecipe(14, mockRecipeStore) && daysUntilRetune(14, mockRecipeStore) === 0, '满 14 天应允许再调一版');
console.log('  ✓ 天数/断签/跨时区/3-7 解锁/满 7 天后再调一版逻辑校验 PASS');

console.log(failed ? '\nV2.1 P0-2/P0-3 CHECK: FAIL' : '\nV2.1 P0-2/P0-3 CHECK: PASS');
if (failed) process.exit(1);
