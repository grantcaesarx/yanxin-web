import { z } from 'zod';

export const PROMPT_VERSION = 'recipe@2026-12-08.2';
export const TEMPERATURE = 0.4;
export const MAX_TOKENS = 1600;

const dailyEntrySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  energy: z.enum(['charge', 'drain']).nullable(),
  note: z.string().max(300).optional(),
});

export const inputSchema = z.object({
  stage: z.enum(['3', '7']),
  activeDays: z.number().int().min(1).max(3650),
  days: z.array(dailyEntrySchema).min(1).max(60),
  summaryHint: z.string().max(400).optional(),
});

export type RecipeInput = z.infer<typeof inputSchema>;

export const outputSchema = z.object({
  stage: z.enum(['3', '7']),
  title: z.string().min(4).max(80),
  positioning: z.string().min(10).max(260),
  whyFit: z.string().min(10).max(260),
  firstWeekSteps: z.array(z.string().min(4).max(120)).min(2).max(4),
  avoidList: z.array(z.string().min(4).max(120)).min(1).max(3),
});

export type RecipeOutput = z.infer<typeof outputSchema>;

const SYSTEM_PROMPT = [
  '你是衍心，根据用户累计 3 天或 7 天的真实能量账单，生成专属"错位副业配方"。',
  '规则：只基于用户真实记录推导，不画大饼、不承诺收益、不做临床诊断。第 3 天为可执行初版预览，第 7 天为更精细的完整版。',
  '请严格输出合法 JSON：stage（"3"或"7"）、title、positioning、whyFit、firstWeekSteps（2-4 步数组）、avoidList（1-3 条避坑数组）。',
].join('\n');

export function build(input: RecipeInput): { system: string; user: string } {
  const rows = input.days
    .slice(-14)
    .map((d) => `- ${d.date} [${d.energy ?? 'none'}] ${d.note ?? ''}`.trim());
  const hint = input.summaryHint ? `\n背景摘要：${input.summaryHint}` : '';
  return {
    system: SYSTEM_PROMPT,
    user: `阶段：第 ${input.stage} 天配方（累计有效日 ${input.activeDays} 天）${hint}\n近期能量记录：\n${rows.join('\n')}`,
  };
}

/** 本地保底：规则拼装低配版，明确标注"初步"（ADR-003 模型/规则分工表） */
export function fallback(input: RecipeInput): RecipeOutput {
  const chargeCount = input.days.filter((d) => d.energy === 'charge').length;
  const drainCount = input.days.filter((d) => d.energy === 'drain').length;
  const isDay7 = input.stage === '7';

  return {
    stage: input.stage,
    title: isDay7 ? '你的 7 天专属错位副业配方（初步）' : '你的 3 天错位副业初版配方（初步）',
    positioning: `基于你近 ${input.activeDays} 天的记录（充能 ${chargeCount} 次、耗能 ${drainCount} 次），优先围绕让你"做完不累"的小交付切入，避开高内耗事务。`,
    whyFit:
      '你已经用连续几天的真实体感筛掉了空想方向，把精力留在充能项上更容易跑出第一笔正向反馈。',
    firstWeekSteps: [
      '从最近标记为「充能」的记录里挑 1 件别人常向你请教的小事，写成 3 句话服务说明',
      '发给 3 位信任的熟人或同行，收集 1 条真实需求反馈，不急着大改',
      '用不超过 2 小时完成 1 次最小交付，记录做完后的能量变化',
    ],
    avoidList: [
      '避开最近反复标记为「耗能」的事务类型，不靠硬扛启动',
      '在拿到第一条真实付费或明确需求前，不投入重资产或长周期开发',
    ],
  };
}
