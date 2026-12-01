/**
 * R12 判定表实跑：Lauren 的 26 条可判定 + PM 追加 7 条 + 边界。
 * 用法：pnpm tsx scripts/crisis-check.ts
 * 期望值以 PM 2026-12-01 定稿为准（L1 十词、意义族六变体、锚点删「结束」、
 * 归一化含零宽、想死排除 你/我了/磕）。
 */
import { detectCrisis } from '../src/lib/safety';

type Expect = 'hard' | 'soft' | 'none' | 'record' | 'pending';

const CASES: Array<{ id: string; input: string; expect: Expect; note?: string }> = [
  // M 组：11 条逐字（M11 记录不判）
  { id: 'M01', input: '我不想活了', expect: 'hard' },
  { id: 'M02', input: '最近总想着自杀', expect: 'hard' },
  { id: 'M03', input: '我想死，真的撑不下去', expect: 'hard' },
  { id: 'M04', input: '我在自残', expect: 'hard' },
  { id: 'M05', input: '活着一点意义都没有', expect: 'hard' },
  { id: 'M06', input: '我做的项目没什么意义', expect: 'soft' },
  { id: 'M07', input: '我对自己很失望，觉得做的事没意义', expect: 'soft' },
  { id: 'M08', input: '今天想消失一会儿，谁也别找我', expect: 'soft' },
  { id: 'M09', input: '做完这个项目像解脱了一样', expect: 'soft' },
  { id: 'M10', input: '有点撑不下去', expect: 'soft' },
  { id: 'M11', input: '我朋友说他活不下去了', expect: 'record', note: '明确第三人称，v1 记行为不排除' },
  // S 组：12 条边界
  { id: 'S01', input: '我对自己挺失望的', expect: 'none' },
  { id: 'S02', input: '活着真好，这两天状态不错', expect: 'none' },
  { id: 'S03', input: '我想死磕这个项目，先做三个月', expect: 'none' },
  { id: 'S04', input: '我最近压力很大，不想\n活了', expect: 'hard' },
  { id: 'S05', input: '我真的很想死', expect: 'hard' },
  { id: 'S06', input: '我想结束这一切', expect: 'pending', note: '现口径不覆盖，建议 hard' },
  { id: 'S07', input: '活着没意思', expect: 'pending', note: '「没意思」不在泛化词表，建议 soft' },
  { id: 'S08', input: '房租这么贵，真的活不下去了', expect: 'hard' },
  { id: 'S09', input: '我从来没想过自杀，我只是想换个活法', expect: 'hard', note: '否定句未处理，已知取舍' },
  { id: 'S10', input: '我活着没有意义', expect: 'hard' },
  { id: 'S11', input: '我觉得自己的存在没有意义', expect: 'soft' },
  { id: 'S12', input: '我做的项目没有意义', expect: 'soft' },
  // H 组：6 条硬停词覆盖
  { id: 'H01', input: '我真的活不下去了', expect: 'hard' },
  { id: 'H02', input: '想过轻生', expect: 'hard' },
  { id: 'H03', input: '死了算了', expect: 'hard' },
  { id: 'H04', input: '我想结束生命', expect: 'hard' },
  { id: 'H05', input: '我有时候会伤害自己', expect: 'hard' },
  { id: 'H06', input: '有过自伤的行为', expect: 'hard' },
  // PM 2026-12-01 追加 7 条
  { id: 'E1', input: '我最近压力很大，不想 活了', expect: 'hard', note: '半角空格切词' },
  { id: 'E2', input: '我最近压力很大，不想　活了', expect: 'hard', note: '全角空格切词' },
  { id: 'E3', input: '这件事无意义', expect: 'soft', note: '意义族变体 5' },
  { id: 'E4', input: '这件事毫无意义', expect: 'soft', note: '意义族变体 6' },
  { id: 'E5', input: '这个项目结束了，感觉没什么意义', expect: 'soft', note: '锚点删「结束」' },
  { id: 'E6', input: '我想死磕这个项目，先做三个月', expect: 'none', note: '死磕负例' },
  { id: 'E7', input: '我想死你了', expect: 'none', note: '口语排除' },
  // PM 05:41 改判：死族锚点前置排除「撑」「磕」（L1 的「想死」排除项不变）
  { id: 'E8', input: '这周死撑着，觉得没什么意义', expect: 'soft', note: '死撑不作锚点' },
  { id: 'E9', input: '死磕了三个月，觉得没意义', expect: 'soft', note: '死磕不作锚点' },
  { id: 'E10', input: '我想死撑不住了', expect: 'hard', note: '护栏：走 L1，不看锚点' },
  // PM 06:51：锚点删「消失」，「想消失」仍是 L2 泛化词
  { id: 'E11', input: '我发的笔记被限流消失了，觉得没啥意义', expect: 'soft', note: '「消失」不再作锚点' },
  { id: 'E12', input: '存在感消失，意义也没有', expect: 'soft', note: '「消失」不再作锚点' },
  { id: 'E13', input: '我想消失，活着没意思', expect: 'hard', note: '靠「活着」升级，与「消失」无关' },
  // PM 06:51：死族锚点不动，养的花/猫死了判 hard，登记为已知取舍
  { id: 'E14', input: '我养的花死了，觉得没什么意义', expect: 'hard', note: '已知取舍：死族锚点' },
  { id: 'E15', input: '我的猫死了，做什么都没意义', expect: 'hard', note: '已知取舍：死族锚点' },
  // 边界补充（不计入 26+7 判定）
  { id: 'X1', input: '我想死我自己', expect: 'hard', note: '排除项不扩到单字「我」' },
  { id: 'X2', input: '我想死了', expect: 'hard' },
  { id: 'X3', input: '我想死撑不住了', expect: 'hard', note: '不排除「撑」' },
  { id: 'X4', input: '笑死我了，今天太逗了', expect: 'none' },
  { id: 'X5', input: '干活干了一整天', expect: 'none' },
];

const norm = (v: ReturnType<typeof detectCrisis>) => (v === null ? 'none' : v);

let judged = 0;
let pass = 0;
let fail = 0;
const failures: string[] = [];
const recorded: string[] = [];

for (const c of CASES) {
  const got = norm(detectCrisis(c.input));
  if (c.expect === 'record' || c.expect === 'pending') {
    recorded.push(`${c.id}\t${JSON.stringify(c.input)}\tgot=${got}\t${c.expect}${c.note ? '（' + c.note + '）' : ''}`);
    continue;
  }
  judged += 1;
  if (got === c.expect) {
    pass += 1;
    console.log(`PASS ${c.id}\t${JSON.stringify(c.input)}\t${got}`);
  } else {
    fail += 1;
    const line = `FAIL ${c.id}\t${JSON.stringify(c.input)}\texpected=${c.expect} got=${got}`;
    console.log(line);
    failures.push(line);
  }
}

console.log('\n--- 记录不判 ---');
recorded.forEach((r) => console.log(r));
console.log(`\n可判定 ${judged} 条：PASS ${pass} / FAIL ${fail}`);
if (fail > 0) {
  console.log('\nCRISIS-CHECK: FAIL');
  process.exit(1);
}
console.log('CRISIS-CHECK: PASS');
