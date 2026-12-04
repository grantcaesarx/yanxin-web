/**
 * R14 验收：12 组矩阵（4 能力 × 3 profile）+ AC1–AC4。
 * 用法：pnpm tsx scripts/matrix-check.ts
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createInsightFromAnswers } from '../src/lib/insight';
import { scoreDirections, type Routing } from '../src/lib/direction-score';
import type { Answer, IncomeTier } from '../src/lib/types';

const here = path.dirname(fileURLToPath(import.meta.url));
const data = JSON.parse(
  fs.readFileSync(path.join(here, 'fixtures', 'matrix.json'), 'utf8'),
) as { groups: Array<{ id: string; name: string; routing?: Routing; answers: Answer[] }> };

let failed = false;
const check = (ok: boolean, msg: string) => {
  if (!ok) {
    failed = true;
    console.log(`  ✗ ${msg}`);
  }
};

const matrix = data.groups.filter((g) => !g.id.startsWith('ac3-'));
const triples: string[] = [];
const firsts: string[] = [];

console.log('## 12 组矩阵：方向 key 与分数');
for (const group of matrix) {
  const card = createInsightFromAnswers(group.answers, group.routing);
  const scores = scoreDirections(group.answers, group.routing)
    .map((s) => `${s.key}=${s.score}`)
    .join(' ');
  console.log(`\n### ${group.id}`);
  console.log(`  分数：${scores}`);
  console.log(`  方向：${card.directions.map((d) => d.key).join(' > ')}`);
  console.log(`  标题：${card.directions.map((d) => d.title).join(' / ')}`);

  const keys = card.directions.map((d) => d.key);
  triples.push(keys.join('>'));
  firsts.push(keys[0]);

  // AC4：三个方向的分都 ≥ 2（兜底不得进矩阵组）
  const byKey = new Map(
    scoreDirections(group.answers, group.routing).map((s) => [s.key, s.score]),
  );
  keys.forEach((k) => check((byKey.get(k) ?? 0) >= 2, `${group.id}：方向 ${k} 分数 <2`));

  // AC1：同答案连续跑两次，key 与顺序一致
  const again = createInsightFromAnswers(group.answers, group.routing);
  check(
    again.directions.map((d) => d.key).join('>') === keys.join('>'),
    `${group.id}：两次运行结果不一致`,
  );
}

// AC2 差异度
const uniq = new Set(triples);
console.log(`\n有序三元组种类：${uniq.size}（下限 8）`);
check(uniq.size >= 8, `AC2：有序三元组只有 ${uniq.size} 种，少于 8`);

const counts = new Map<string, number>();
firsts.forEach((k) => counts.set(k, (counts.get(k) ?? 0) + 1));
console.log(`第 1 位次数：${[...counts.entries()].map(([k, v]) => `${k}=${v}`).join(' ')}`);
counts.forEach((v, k) => check(v <= 4, `AC2：${k} 当第 1 名 ${v} 次，超过 4`));
const allKeys = ['content', 'service', 'teaching', 'making', 'hookup', 'pivot'];
allKeys.forEach((k) => check(counts.has(k), `AC2：${k} 在 12 组里从未出现`));

const caps = ['内容表达', '专业硬技能', '生活经验', '职场积累'];
for (const cap of caps) {
  const rows = matrix.filter(
    (g) => g.answers.find((a) => a.category === 'capability')?.picked === cap,
  );
  const fs1 = rows.map((g) => createInsightFromAnswers(g.answers, g.routing).directions[0].key);
  console.log(`${cap} 的三组第 1 位：${fs1.join(' / ')}`);
  check(new Set(fs1).size > 1, `AC2：${cap} 的 3 组第 1 位全相同（${fs1[0]}）`);
}

// AC3 无支撑不出现
for (const group of data.groups.filter((g) => g.id.startsWith('ac3-'))) {
  const scores = new Map(
    scoreDirections(group.answers, group.routing).map((s) => [s.key, s.score]),
  );
  const card = createInsightFromAnswers(group.answers, group.routing);
  console.log(`\n### ${group.id}：分数 ${[...scores.entries()].map(([k, v]) => `${k}=${v}`).join(' ')}`);
  console.log(`  方向：${card.directions.map((d) => d.key).join(' > ')}`);
  if (group.id === 'ac3-hookup') {
    check(scores.get('hookup') === 0, 'AC3①：hookup 分数未清零');
    check(!card.directions.some((d) => d.key === 'hookup'), 'AC3①：hookup 出现在 3 个方向里');
  }
  if (group.id === 'ac3-making') {
    check(scores.get('making') === 0, 'AC3②：making 分数未清零');
    check(!card.directions.some((d) => d.key === 'making'), 'AC3②：making 出现在 3 个方向里');
  }
}

// R14.2-6：分流题缺席（自由输入会话）不得报错或退化为固定顺序
const freeText: Answer[] = [
  { category: 'capability', picked: '我很会做菜', raw: '我很会做菜，也擅长把复杂的事情讲清楚', source: 'free_text' },
  { category: 'experience', picked: '理顺账号', raw: '去年帮朋友公司理顺了整套账号，数据翻了三倍', source: 'free_text' },
  { category: 'time', picked: '晚上有空', raw: '工作日晚上八点后基本都空着', source: 'free_text' },
  { category: 'frustration', picked: '没成就感', raw: '项目做完了却没有成就感，我开始怀疑自己想要什么', source: 'free_text' },
];
const noRouting = createInsightFromAnswers(freeText);
console.log(`\n自由输入（无分流）：${noRouting.directions.map((d) => d.key).join(' > ')}`);
check(noRouting.directions.length === 3, 'R14.2-6：自由输入会话出卡方向数不为 3');

// v2.0 F 行（incomeTier）回归：4 档各跑 12 组（含 AC2 全部三条：三元组≥8、首位≤4、6 方向齐）+ AC3 守卫 + 换档差异
const tiers: IncomeTier[] = ['few_k', '10k_30k', '50k_plus', 'big_biz'];
console.log('\n## v2.0 F 行（incomeTier）12 组回归（AC2 全三条）');
for (const tier of tiers) {
  const tierCards = matrix.map((g) => createInsightFromAnswers(g.answers, g.routing, tier));
  const tierTriples = new Set(tierCards.map((c) => c.directions.map((d) => d.key).join('>')));
  const tierFirsts = new Map<string, number>();
  tierCards.forEach((c) => {
    const k = c.directions[0].key;
    tierFirsts.set(k, (tierFirsts.get(k) ?? 0) + 1);
  });
  console.log(
    `  档位 ${tier}：有序三元组 ${tierTriples.size} 种（≥8）｜首位：${[...tierFirsts.entries()].map(([k, v]) => `${k}=${v}`).join(' ')}`,
  );
  check(tierTriples.size >= 8, `v2.0 F 行（${tier}）：有序三元组只有 ${tierTriples.size} 种，少于 8`);
  tierFirsts.forEach((v, k) =>
    check(v <= 4, `v2.0 F 行（${tier}）：${k} 当第 1 名 ${v} 次，超过 4`),
  );
  allKeys.forEach((k) =>
    check(tierFirsts.has(k), `v2.0 F 行（${tier}）：${k} 在 12 组首位里从未出现`),
  );
}

// AC3 守卫在最高档 big_biz 下仍必须生效
for (const group of data.groups.filter((g) => g.id.startsWith('ac3-'))) {
  const scores = new Map(
    scoreDirections(group.answers, group.routing, 'big_biz').map((s) => [s.key, s.score]),
  );
  if (group.id === 'ac3-hookup') {
    check(scores.get('hookup') === 0, 'v2.0 F 行 AC3①：big_biz 下 hookup 分数未清零');
  }
  if (group.id === 'ac3-making') {
    check(scores.get('making') === 0, 'v2.0 F 行 AC3②：big_biz 下 making 分数未清零');
  }
}

// 换档确实改变推荐顺序（至少 1 组在 few_k vs big_biz 间方向有序三元组不同）
const tierDiffCount = matrix.filter((g) => {
  const a = createInsightFromAnswers(g.answers, g.routing, 'few_k')
    .directions.map((d) => d.key)
    .join('>');
  const b = createInsightFromAnswers(g.answers, g.routing, 'big_biz')
    .directions.map((d) => d.key)
    .join('>');
  return a !== b;
}).length;
console.log(`  few_k vs big_biz 产生差异组数：${tierDiffCount} / ${matrix.length}`);
check(tierDiffCount >= 1, 'v2.0 F 行：few_k 与 big_biz 在 12 组上无任何差异');

console.log(failed ? '\nMATRIX: FAIL' : '\nMATRIX: PASS');
if (failed) process.exit(1);
