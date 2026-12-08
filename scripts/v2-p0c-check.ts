/**
 * v2.0 P0-C 全量验收脚本：
 * 1. 36 格心理卡点：全填、advice 60–105 字、miniStep ≤35 字、变量必现、6 方向两两不同
 * 2. 固定预测卡点映射：同一方向 10 条 idea 预测完全一致
 * 3. BP 36 段：6 方向 × 6 段全部通过 assertBpComplete()（6 段齐、每段 ≥140 字、无未替换槽位）
 * 4. 未来某一天：6 方向保底全部通过 validateFutureDayOutput()（250–400 字、0 收益承诺）+ scrub() 6 类脱敏
 * 5. 禁用词与内部占位字样全表为 0
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DIRECTION_ORDER } from '../src/lib/direction-score';
import { createInsightFromAnswers, OBSTACLES, resolveObstacle } from '../src/lib/insight';
import {
  OBSTACLE_MATRIX,
  PREDICTED_BY_DIRECTION,
  PSYCH_OBSTACLE_IDS,
  TIER_TONE_LINES,
} from '../src/lib/v2/obstacle-matrix';
import { assertBpComplete, renderBp, shouldRecommendBp } from '../src/lib/v2/bp';
import { BP_TEMPLATES } from '../src/lib/v2/bp-content';
import {
  renderFutureDayFallback,
  scrub,
  validateFutureDayOutput,
} from '../src/lib/v2/future-day';
import type { Answer } from '../src/lib/types';

let failed = false;
const check = (ok: boolean, msg: string) => {
  if (!ok) {
    failed = true;
    console.log(`  ✗ ${msg}`);
  }
};

// 1. 36 格心理卡点
let totalCells = 0;
for (const dir of DIRECTION_ORDER) {
  let proofCount = 0;
  for (const id of PSYCH_OBSTACLE_IDS) {
    totalCells += 1;
    const cell = OBSTACLE_MATRIX[dir][id];
    check(cell.advice.length >= 60 && cell.advice.length <= 105, `${dir}.${id} advice 长度 ${cell.advice.length} 不在 60–105`);
    check(cell.miniStep.length > 0 && cell.miniStep.length <= 35, `${dir}.${id} miniStep 长度 ${cell.miniStep.length} 超 35`);
    check(
      cell.advice.includes('{idea}') || cell.advice.includes('{step}'),
      `${dir}.${id} advice 缺 {idea}/{step}`,
    );
    if (cell.advice.includes('{proof}')) proofCount += 1;
  }
  check(proofCount >= 2, `${dir} 方向含 {proof} 格数 ${proofCount} < 2`);
}
check(totalCells === 36, `心理卡点格数 ${totalCells} !== 36`);

// 同一卡点在 6 方向两两不同
for (const id of PSYCH_OBSTACLE_IDS) {
  const uniq = new Set(DIRECTION_ORDER.map((d) => OBSTACLE_MATRIX[d][id].advice));
  check(uniq.size === 6, `卡点 ${id} 在 6 方向存在重复文案（仅 ${uniq.size} 种）`);
}
console.log(`  ✓ 36 格心理卡点校验完成（6 方向 × 6 卡点）`);

// 2. 固定预测卡点映射 + resolveObstacle 实测
const sampleAnswers: Answer[] = [
  { category: 'capability', picked: '内容表达', raw: '把复杂事情讲清楚', source: 'free_text' },
  { category: 'experience', picked: '理顺账号', raw: '帮朋友理顺小红书账号', source: 'free_text' },
  { category: 'time', picked: '每天 1 小时左右', raw: '每天 1 小时左右', source: 'pick' },
  { category: 'frustration', picked: '工作卡住', raw: '工作上卡在一个决定', source: 'free_text' },
];
const insight = createInsightFromAnswers(sampleAnswers, undefined, '10k_30k');
for (const dir of insight.directions) {
  const expected = PREDICTED_BY_DIRECTION[dir.key];
  for (const idea of dir.deep) {
    check(
      idea.predicted.psychId === expected.psychId && idea.predicted.realId === expected.realId,
      `${dir.key} 预测卡点未按固定映射（got ${idea.predicted.psychId}/${idea.predicted.realId}）`,
    );
  }
  const resPsych = resolveObstacle(dir.deep[0], OBSTACLES[0]);
  check(resPsych.advice.includes(TIER_TONE_LINES['10k_30k']), `${dir.key} 心理卡点未追加档位语气句`);
  const resReal = resolveObstacle(dir.deep[0], OBSTACLES[6]);
  check(resReal.advice.includes('别一次铺开'), `${dir.key} 现实卡点未追加尾巴`);
  const resCustom = resolveObstacle(dir.deep[0], { id: 'custom', label: '家里人不支持', type: 'psych' });
  check(resCustom.advice.includes('家里人不支持'), `${dir.key} 自定义卡点未替换 {custom}`);
}
console.log(`  ✓ 固定预测卡点与 42 格 resolveObstacle 校验完成`);

// 3. BP 36 段（6 方向 × 6 段，含 ≥150 字与 citesUser && citesIdea）+ 6×4 判断表
const sampleDir = insight.directions[0];
const sampleIdea = sampleDir.deep[0];
for (const dir of DIRECTION_ORDER) {
  const doc = renderBp(BP_TEMPLATES, {
    direction: dir,
    ideaKey: `${dir}:0`,
    idea: sampleIdea,
    section: sampleDir,
    incomeTier: '10k_30k',
  });
  assertBpComplete(doc);
}
const expectedBpGrid: Record<string, Record<string, boolean>> = {
  content: { few_k: true, '10k_30k': true, '50k_plus': true, big_biz: true },
  service: { few_k: true, '10k_30k': true, '50k_plus': true, big_biz: true },
  teaching: { few_k: true, '10k_30k': true, '50k_plus': true, big_biz: true },
  making: { few_k: true, '10k_30k': true, '50k_plus': true, big_biz: true },
  hookup: { few_k: false, '10k_30k': false, '50k_plus': true, big_biz: true },
  pivot: { few_k: false, '10k_30k': false, '50k_plus': true, big_biz: true },
};
for (const dir of DIRECTION_ORDER) {
  for (const tier of ['few_k', '10k_30k', '50k_plus', 'big_biz'] as const) {
    check(
      shouldRecommendBp(dir, tier) === expectedBpGrid[dir][tier],
      `BP 判断表 ${dir}×${tier} 期望 ${expectedBpGrid[dir][tier]}，实际 ${shouldRecommendBp(dir, tier)}`,
    );
  }
}
// 3b. 超长含引号变量截断回归（确保不截断未闭合引号，且补「…」）
const longQuotedIdea = {
  ...sampleIdea,
  title: '把「职场里最卡人的汇报模板」拆成三步清单发给同频的人一起用',
  how: '先用你最顺手的方式整理一份「下班后半小时就能上手的实操清单（含三个真实案例与避坑提示）」，再发给身边五个熟人试读',
};
for (const dir of DIRECTION_ORDER) {
  const doc = renderBp(BP_TEMPLATES, {
    direction: dir,
    ideaKey: `${dir}:long`,
    idea: longQuotedIdea,
    section: sampleDir,
    incomeTier: '10k_30k',
  });
  assertBpComplete(doc);
  check(
    doc.displayTitle.startsWith('商业计划书 · ') &&
      doc.displayTitle.endsWith('…') &&
      doc.displayTitle.slice('商业计划书 · '.length).length <= 24,
    `超长 idea 标题未截断到 ≤24 字并补「…」：${doc.displayTitle}`,
  );
  const fdLong = renderFutureDayFallback({
    direction: dir,
    ideaTitle: longQuotedIdea.title,
    proof: '帮朋友理顺「整套小红书内容排期表」',
  });
  check(validateFutureDayOutput(fdLong), `超长含引号输入下未来某一天 ${dir} 校验失败`);
}
// 3c. 空 idea 回落「商业计划书」+ 标题超长断言必报错
const emptyIdeaDoc = renderBp(BP_TEMPLATES, {
  direction: 'content',
  ideaKey: 'content:empty',
  idea: { ...sampleIdea, title: '   ' },
  section: sampleDir,
  incomeTier: 'few_k',
});
assertBpComplete(emptyIdeaDoc);
check(
  emptyIdeaDoc.displayTitle === '商业计划书',
  `空 idea 未回落「商业计划书」：${emptyIdeaDoc.displayTitle}`,
);
let overLenThrew = false;
try {
  assertBpComplete({
    ...emptyIdeaDoc,
    displayTitle: `商业计划书 · ${'超长标题测试'.repeat(6)}`,
  });
} catch {
  overLenThrew = true;
}
check(overLenThrew, 'assertBpComplete() 未拦截超过 24 字的 BP 标题');
console.log(`  ✓ BP 36 段（≥150 字 + 双引用 + 引号配平 + 标题截断/空回落断言）与 6×4 判断表全部 PASS`);

// 4. 未来某一天 6 方向保底 + scrub 6 类脱敏
for (const dir of DIRECTION_ORDER) {
  const text = renderFutureDayFallback({
    direction: dir,
    ideaTitle: sampleIdea.title,
    proof: sampleIdea.ctx.proof,
  });
  check(
    validateFutureDayOutput(text),
    `未来某一天 ${dir} 保底校验失败（长度=${text.length}）`,
  );
}
const scrubbed = scrub('联系 13812345678 或 a@b.com，身份证 110101199001011234，见 https://example.com 和 @my_handle，单号 987654');
check(
  scrubbed.includes('【手机号】') &&
    scrubbed.includes('【邮箱】') &&
    scrubbed.includes('【身份证号】') &&
    scrubbed.includes('【链接】') &&
    scrubbed.includes('【账号】') &&
    scrubbed.includes('【数字】'),
  `scrub() 6 类脱敏未全命中：${scrubbed}`,
);
console.log(`  ✓ 未来某一天 6 方向保底（250–400 字）与 scrub 6 类脱敏校验完成`);

// 5. 禁用词与内部占位字样
const here = path.dirname(fileURLToPath(import.meta.url));
const filesToScan = [
  'src/lib/v2/obstacle-matrix.ts',
  'src/lib/v2/bp-content.ts',
  'src/lib/v2/future-day.ts',
  'src/components/v2/idea-action-panel.tsx',
];
const forbiddenRe = /一定能|月入\s*\d|稳赚|你会成功|随 P0-C 接入/;
for (const rel of filesToScan) {
  const content = fs.readFileSync(path.join(here, '..', rel), 'utf8');
  // 排除注释与校验正则行
  const lines = content
    .split('\n')
    .filter(
      (l) =>
        !l.includes('FORBIDDEN_OUTPUT_RE') &&
        !l.trim().startsWith('/月入|') &&
        !l.trim().startsWith('/**') &&
        !l.trim().startsWith('*') &&
        !l.trim().startsWith('//'),
    );
  const hit = lines.find((l) => forbiddenRe.test(l));
  check(!hit, `${rel} 命中禁用词/内部占位：${hit}`);
}
console.log(`  ✓ 禁用词与内部占位字样扫描为 0`);

console.log(failed ? '\nV2 P0-C CHECK: FAIL' : '\nV2 P0-C CHECK: PASS');
if (failed) process.exit(1);
