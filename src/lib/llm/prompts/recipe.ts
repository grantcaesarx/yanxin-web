import { z } from 'zod';

export const PROMPT_VERSION = 'recipe@2026-12-08.3';
export const TEMPERATURE = 0.4;
export const MAX_TOKENS = 1600;

const dailyEntrySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  energy: z.enum(['charge', 'drain']).nullable(),
  note: z.string().max(300).optional(),
});

const profileFactsSchema = z.object({
  capability: z.string().max(120).optional(),
  experience: z.string().max(120).optional(),
  surprise: z.string().max(120).optional(),
  topDirection: z.string().max(120).optional(),
});

export const inputSchema = z.object({
  stage: z.enum(['3', '7']),
  activeDays: z.number().int().min(1).max(3650),
  days: z.array(dailyEntrySchema).min(1).max(60),
  profileFacts: profileFactsSchema.optional(),
  summaryHint: z.string().max(400).optional(),
});

export type RecipeInput = z.infer<typeof inputSchema>;

/** 严格对齐 PRD v1.2 §8.4 四段骨架 */
export const outputSchema = z.object({
  stage: z.enum(['3', '7']),
  title: z.string().min(4).max(80),
  /** 段 1：你的错位点 */
  misalignment: z.string().min(10).max(200),
  /** 段 2：配方：做什么 × 卖给谁 × 怎么收第一笔 */
  formula: z.object({
    what: z.string().min(4).max(100),
    who: z.string().min(4).max(100),
    firstPay: z.string().min(4).max(100),
  }),
  /** 段 3：为什么是你（三行三源：想做的 / 能做的 / 应该做的） */
  whyYou: z.object({
    want: z.string().min(4).max(100),
    can: z.string().min(4).max(100),
    should: z.string().min(4).max(100),
  }),
  /** 段 4：7 天怎么验（初版 1 个本周动作，7 天版 3 个动作 + 1 句判断标准） */
  sevenDayVerify: z.object({
    steps: z.array(z.string().min(4).max(100)).min(1).max(3),
    criterion: z.string().min(4).max(100),
  }),
});

export type RecipeOutput = z.infer<typeof outputSchema>;

const SYSTEM_PROMPT = [
  '你是衍心，根据用户的初始画像与累计 3 天或 7 天的真实能量账单，生成专属"错位副业配方"。',
  '规则：只基于用户真实记录推导，不画大饼、不承诺收益、不做临床诊断。第 3 天为简化初版（1 个本周动作），第 7 天为完整 95 分版（3 个动作）。',
  '请严格输出合法 JSON，包含：stage("3"|"7")、title、misalignment(你的错位点)、formula({what,who,firstPay})、whyYou({want(想做的/充电),can(能做的/技能),should(应该做的/方向)}，每行必须引用用户事实)、sevenDayVerify({steps,criterion})。',
].join('\n');

export function build(input: RecipeInput): { system: string; user: string } {
  const rows = input.days
    .slice(-14)
    .map((d) => `- ${d.date} [${d.energy ?? 'none'}] ${d.note ?? ''}`.trim());
  const f = input.profileFacts;
  const factsLines = [
    f?.capability ? `- 已有能力：${f.capability}` : '',
    f?.experience ? `- 已有经历：${f.experience}` : '',
    f?.surprise ? `- 惊讶与不解测试：${f.surprise}` : '',
    f?.topDirection ? `- 上升期方向：${f.topDirection}` : '',
  ].filter(Boolean);
  const hint = input.summaryHint ? `\n背景摘要：${input.summaryHint}` : '';
  return {
    system: SYSTEM_PROMPT,
    user: `阶段：第 ${input.stage} 天配方（累计有效日 ${input.activeDays} 天）${hint}\n三源画像：\n${factsLines.join('\n') || '- 待结合近期记录'}\n近期能量记录：\n${rows.join('\n')}`,
  };
}

/** 本地保底：严格按 PRD §8.4 四段骨架拼装，显式引用三源（充电/技能/方向） */
export function fallback(input: RecipeInput): RecipeOutput {
  const isDay7 = input.stage === '7';
  const chargeNote =
    input.days.find((d) => d.energy === 'charge' && d.note)?.note?.trim().slice(0, 18) ||
    input.profileFacts?.surprise?.trim().slice(0, 18) ||
    '让你做完更有劲的那件顺手小事';
  const skill =
    input.profileFacts?.capability?.trim().slice(0, 18) ||
    input.profileFacts?.experience?.trim().slice(0, 18) ||
    '你已经验证过的专业积累';
  const direction =
    input.profileFacts?.topDirection?.trim().slice(0, 20) ||
    '低成本可验证的轻交付方向';

  return {
    stage: input.stage,
    title: isDay7 ? '你的 7 天专属错位副业配方（初步）' : '你的 3 天错位副业初版配方（初步）',
    misalignment: `你顺手就能做好「${skill}」，市场愿意为省时间买单，你的机会就在把「${chargeNote}」做成可交付的小服务。`,
    formula: {
      what: `围绕「${direction}」打包 1 件 2 小时内可交付的轻服务`,
      who: '身边正在为同类问题卡住的同事、同行或熟人圈子',
      firstPay: '先发 3 句话说明给 3 位熟人，定一个低门槛体验价收第一笔定金',
    },
    whyYou: {
      want: `想做的（充电）：你在「${chargeNote}」上自带正反馈，做完不内耗`,
      can: `能做的（技能）：你已有「${skill}」的底子，不需要从零学起`,
      should: `应该做的（方向）：「${direction}」启动成本低、本周就能见反馈`,
    },
    sevenDayVerify: {
      steps: isDay7
        ? [
            `把「${skill}」写成 3 句话服务说明（≤30 分钟）`,
            '发给 3 位信任的熟人或同行收集真实需求（≤30 分钟）',
            '完成 1 次最小交付并记录做完后的能量体感（≤30 分钟）',
          ]
        : [`把「${skill}」写成 3 句话说明，本周发给 3 位熟人收 1 条真实反馈（≤30 分钟）`],
      criterion: '本周内拿到 ≥1 条明确付费意向或真实预约即算跑通，否则缩小切口再试。',
    },
  };
}
