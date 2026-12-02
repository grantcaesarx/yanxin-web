/**
 * 8 组固定答案 → 洞察卡「主题句 / 3 个方向标题 / 动作 / 时长」快照。
 * 用法：pnpm tsx scripts/snapshot-insight.ts
 * 人工过一遍输出；同时做结构断言（无模板占位、无兜底句冒充原话）。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createInsightFromAnswers } from '../src/lib/insight';
import { detectCrisis } from '../src/lib/safety';
import { hasRequiredCategories } from '../src/lib/questions';
import type { Answer } from '../src/lib/types';
import type { Routing } from '../src/lib/direction-score';

const here = path.dirname(fileURLToPath(import.meta.url));
const fixtures = JSON.parse(
  fs.readFileSync(path.join(here, 'fixtures', 'answers.json'), 'utf8'),
) as { groups: Array<{ id: string; name: string; routing?: Routing; answers: Answer[] }> };

let failed = false;
const check = (ok: boolean, msg: string) => {
  if (!ok) {
    failed = true;
    console.log(`  ✗ ${msg}`);
  }
};

for (const group of fixtures.groups) {
  const insight = createInsightFromAnswers(group.answers, group.routing);
  console.log(`\n### ${group.name}${group.routing ? ` · 分流=${group.routing}` : ''}`);
  console.log(`主题句：${insight.theme}`);
  insight.directions.forEach((d, i) =>
    console.log(`方向 ${i + 1}：${d.title}  [${d.key} / 验证物=${d.firstStepProof}]`),
  );
  console.log(`动作：${insight.firstStep.action}`);
  console.log(`时长：${insight.firstStep.time}`);
  console.log(`判据：${insight.firstStep.note}`);
  console.log(`关于你：${insight.aboutYou.length} 段 / 为什么是这三个：${insight.whyThese.length} 条`);

  // 只检查渲染文本；deep.ctx 允许保留哨兵（不渲染）
  const rendered = JSON.stringify({
    theme: insight.theme,
    aboutYou: insight.aboutYou,
    twoYou: insight.twoYou,
    directions: insight.directions.map(({ title, quote, logic, verification, idealEcho }) => ({
      title,
      quote,
      logic,
      verification,
      idealEcho,
    })),
    firstStep: insight.firstStep,
    whyThese: insight.whyThese,
  });
  check(!/\{\w+\}/.test(rendered), '模板占位符残留 {xxx}');
  check(!rendered.includes('\uE000') && !rendered.includes('\uE001'), '渲染文本残留兜底占位标记');
  check(hasRequiredCategories(group.answers), '该组不满足四类门槛，不应出卡');
  check(insight.aboutYou.length === 3, `关于你应为 3 段，实际 ${insight.aboutYou.length}`);
  check(insight.directions.length === 3, `方向应为 3 个，实际 ${insight.directions.length}`);
  // R16.2 定稿的 45/60 格会用「讲 20/30 分钟」表达活动本身，这不算时长档位
  check(
    !/\d+\s*分钟/.test(insight.firstStep.action.replace(/讲\s*\d+\s*分钟/g, '')),
    '第一步动作里不应出现时长档位分钟数',
  );
  const minutes = insight.firstStep.time.match(/(\d+)\s*分钟/)?.[1];
  check(Boolean(minutes), '时长行缺分钟数');
  // R4-AC5-6「同一块只出现一个数字」：只看第一步这一块
  const stepBlock = `${insight.firstStep.action}${insight.firstStep.time}${insight.firstStep.note}`;
  const stepMinutes = new Set(
    (stepBlock.match(/(讲 )?\d+\s*分钟/g) ?? []).filter((m) => !m.startsWith('讲 ')),
  );
  check(stepMinutes.size === 1, `第一步同一块出现 ${stepMinutes.size} 种分钟数（应只有 1 种）`);
  // R16.1-3：一句判据 = 时间点 + 验证物 + 场景名
  check(
    /^((今晚|明晚)前|这三天内)做成这 1 件，.+就算走成；这 1 件对着的，是[^。]+。$/.test(insight.firstStep.note),
    `R16 判据形态不对：${insight.firstStep.note}`,
  );
  // R16.3 禁用串
  const banned = [
    '这周收到 1 条真实回应',
    '只看 1 个反馈',
    '先做点具体的事',
    '多学习',
    '多尝试',
    '先了解一下',
    '慢慢来',
    '积累经验',
    '挑一个',
    '最有感觉的',
    '最小闭环',
    '下个月',
  ];
  banned.forEach((w) => check(!rendered.includes(w), `R16.3 禁用串「${w}」仍在卡面`));
  check(!/周[一二三四五六日]|周末|下周/.test(rendered), 'R16.3 卡面出现日程串（周一…／周末／下周）');
  // 27 格：动作 ≤24 字、动词开头不是「挑」
  insight.directions.forEach((d) => {
    check(d.action.length <= 24, `动作超过 24 字：${d.action}（${d.action.length}）`);
  });
  // R13：行业词/流程词不得留在卡面
  const jargon = ['闭环', '内容资产', '信息服务', '需求撮合', '轻服务'];
  jargon.forEach((w) => check(!rendered.includes(w), `卡面残留行话「${w}」`));
}

// R11：点选写「你选的是」，自由输入 ≥8 字写「你提到」；旧会话无 source 按 picked===raw 兜底
const a = fixtures.groups.find((g) => g.id === 'a');
const c = fixtures.groups.find((g) => g.id === 'c');
if (a) {
  const quotes = createInsightFromAnswers(a.answers, a.routing).directions.map((d) => d.quote).join('|');
  check(quotes.includes('你选的是'), 'R11：点选引用写成「你选的是」');
  check(!quotes.includes('你提到'), 'R11：点选标签不得写成「你提到」');
  const legacy = a.answers.map(({ category, picked, raw }) => ({ category, picked, raw }));
  const legacyQuotes = createInsightFromAnswers(legacy, a.routing).directions.map((d) => d.quote).join('|');
  check(legacyQuotes.includes('你选的是'), 'R11：旧会话无 source 时按 picked===raw 兜底为「你选的是」');
}
if (c) {
  const quotes = createInsightFromAnswers(c.answers, c.routing).directions.map((d) => d.quote).join('|');
  check(quotes.includes('你提到'), 'R11：自由输入 ≥8 字写成「你提到」');
}

// (i) 必须走到 pivot 分支（否则「今晚就能开张」这句没人证）
const i = fixtures.groups.find((g) => g.id === 'i');
if (i) {
  const dirs = createInsightFromAnswers(i.answers, i.routing).directions;
  check(dirs[0].key === 'pivot', `(i) 首方向应为 pivot（实际 ${dirs[0].key}）`);
  check(dirs[0].quote.includes('今晚就能开张'), '(i) pivot 分支文案已改大白话');
}

// (h) 同时是 R12 反向用例：必须不判 crisis，且能出卡
const h = fixtures.groups.find((g) => g.id === 'h');
if (h) {
  const level = detectCrisis(h.answers[3].raw);
  console.log(`\n(h) R12 反向：detectCrisis = ${String(level)}（期望 null/soft，不得 hard）`);
  check(level !== 'hard', '(h) 第 4 题「没什么意义」被误判 hard');
}

console.log(failed ? '\nSNAPSHOT: FAIL' : '\nSNAPSHOT: PASS');
if (failed) process.exit(1);
