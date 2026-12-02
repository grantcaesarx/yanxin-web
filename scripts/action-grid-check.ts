/**
 * R16 验收：27 格动作表（AC1）、30 档可完成（AC3）、场景随第 4 题（AC4）、时长同源（AC2）。
 * 用法：pnpm tsx scripts/action-grid-check.ts
 */
import {
  ACTION_GRID,
  FALLBACK_ORDER,
  buildCriteria,
  sceneName,
  type ActionRowKey,
  type Tier,
} from '../src/lib/direction-actions';
import { DIRECTION_ORDER } from '../src/lib/direction-score';
import { createInsightFromAnswers } from '../src/lib/insight';
import type { Answer } from '../src/lib/types';

let failed = false;
const check = (ok: boolean, msg: string) => {
  if (!ok) {
    failed = true;
    console.log(`  ✗ ${msg}`);
  }
};

const rows: ActionRowKey[] = [...DIRECTION_ORDER, ...FALLBACK_ORDER];
const tiers: Tier[] = [30, 45, 60];

console.log('## AC1：27 格（9 行 × 3 档）');
let cells = 0;
for (const row of rows) {
  const actions = [ACTION_GRID[row][30].action, ACTION_GRID[row][45].action, ACTION_GRID[row][60].action];
  console.log(`${row.padEnd(16)} | ${actions.join(' | ')}`);
  cells += 3;
  check(new Set(actions).size === 3, `${row}：三档动作有重复`);
  actions.forEach((a) => check(a.length <= 24, `${row}：动作超过 24 字（${a.length}）：${a}`));
}
check(cells === 27, `格数应为 27，实际 ${cells}`);
console.log(`  行数 ${rows.length} × 3 档 = ${cells}`);

console.log('\n## AC3：30 档不得出现超半小时的量');
const tooBigFor30 = ['300 字', '600 字', '样品', '讲 20 分钟', '讲 30 分钟', '8 个熟人'];
for (const row of rows) {
  const action = ACTION_GRID[row][30].action;
  tooBigFor30.forEach((w) => check(!action.includes(w), `30 档 ${row} 含「${w}」：${action}`));
}

console.log('\n## 判据形态（时间点 + 验证物 + 场景名）');
for (const row of rows) {
  for (const tier of tiers) {
    const c = buildCriteria(tier, ACTION_GRID[row][tier].proof, '你工作里那个卡住的决定');
    console.log(`${row}/${tier}: ${c}`);
    check(
      /^((今晚|明晚)前|这三天内)做成这 1 件，.+就算走成；这 1 件对着的，是[^。]+。$/.test(c),
      `${row}/${tier} 判据形态不对`,
    );
  }
}

console.log('\n## AC4：同一方向同一档位，第 4 题三种点选 → 场景名逐字不同且无「」');
const base: Answer[] = [
  { category: 'capability', picked: '内容表达', raw: '内容表达', source: 'pick' },
  { category: 'experience', picked: '帮别人解决过实际问题', raw: '帮别人解决过实际问题', source: 'pick' },
  { category: 'time', picked: '每天 1 小时左右', raw: '每天 1 小时左右', source: 'pick' },
];
const frustPicks = [
  '工作上：卡在一个决定，不知道该往哪走',
  '钱上面：总觉得不够踏实，心里发慌',
  '关系里：有件小事一直别扭，又说不出口',
];
const scenes = frustPicks.map((label) => {
  const answers: Answer[] = [...base, { category: 'frustration', picked: label, raw: label, source: 'pick' }];
  const scene = sceneName(answers);
  console.log(`  ${label} → ${scene}`);
  check(!scene.includes('「'), `场景名含「」：${scene}`);
  return scene;
});
check(new Set(scenes).size === 3, 'AC4：三种烦恼答案的场景名不完全不同');

console.log('\n## AC2：时长同源，换第 3 题动作随档位换');
const times = [
  ['每天 1 小时左右', 30],
  ['每天 2~3 小时', 45],
  ['周末集中一天', 60],
] as const;
const seen: string[] = [];
for (const [label, minutes] of times) {
  const answers: Answer[] = [
    ...base.filter((a) => a.category !== 'time'),
    { category: 'time', picked: label, raw: label, source: 'pick' },
    { category: 'frustration', picked: frustPicks[0], raw: frustPicks[0], source: 'pick' },
  ];
  const card = createInsightFromAnswers(answers);
  console.log(`  ${label} → ${card.firstStep.time} / ${card.firstStep.action}`);
  check(card.firstStep.time === `预计 ${minutes} 分钟，一次做完。`, `${label} 时长行不匹配`);
  seen.push(card.firstStep.action);
}
check(new Set(seen).size === 3, 'AC2：三档动作没有随档位变化');

console.log('\n## 兜底不出现在候选充足时');
const strong = createInsightFromAnswers([
  { category: 'capability', picked: '内容表达', raw: '内容表达', source: 'pick' },
  { category: 'experience', picked: '帮别人解决过实际问题', raw: '帮别人解决过实际问题', source: 'pick' },
  { category: 'time', picked: '每天 2~3 小时', raw: '每天 2~3 小时', source: 'pick' },
  { category: 'frustration', picked: frustPicks[1], raw: frustPicks[1], source: 'pick' },
  { category: 'interest', picked: '写东西和表达', raw: '写东西和表达', source: 'pick' },
  { category: 'goal', picked: '每个月多一笔副业收入', raw: '每个月多一笔副业收入', source: 'pick' },
], 'money');
const fallbackTitles = FALLBACK_ORDER.map((k) => ACTION_GRID[k][30].action);
fallbackTitles.forEach((t) => check(!strong.directions.some((d) => d.title === t || d.action === t), `候选充足却出现兜底「${t}」`));

console.log(failed ? '\nACTION-GRID: FAIL' : '\nACTION-GRID: PASS');
if (failed) process.exit(1);
