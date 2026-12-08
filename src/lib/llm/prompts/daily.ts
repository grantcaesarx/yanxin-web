import { z } from 'zod';

export const PROMPT_VERSION = 'daily@2026-12-08.3';
export const TEMPERATURE = 0.5;
export const MAX_TOKENS = 200;

export const inputSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  energy: z.enum(['charge', 'drain']).nullable().optional(),
  note: z.string().min(1).max(300),
  activeDays: z.number().int().min(1).max(3650).optional(),
  /** 用户此前的具体事实（初始 answers 或历史记录），供回执引用（PRD V21-R5 AC4） */
  facts: z.array(z.string().max(120)).max(6).optional(),
  probes: z
    .array(z.object({ q: z.string().max(120), a: z.string().max(200) }))
    .max(2)
    .optional(),
});

export type DailyInput = z.infer<typeof inputSchema>;

/** reply ≤60 字（对齐 PRD V21-R5 AC4），nextPrompt ≤40 字 */
export const outputSchema = z.object({
  reply: z.string().min(4).max(60),
  nextPrompt: z.string().min(4).max(40),
});

export type DailyOutput = z.infer<typeof outputSchema>;

const SYSTEM_PROMPT = [
  '你是言心，正在陪用户做每日 1 分钟能量账单记录。',
  '规则：简短、温和、不评判、不做临床诊断；禁止空话（如"加油""你一定可以"）；察觉危机立即温和转介。',
  '请严格输出合法 JSON：reply（1-2 句共情回应，不超过 60 字，且必须引用用户此前的一条具体事实或今日记录片段）、nextPrompt（1 句轻量收尾问题，不超过 40 字）。',
].join('\n');

export function build(input: DailyInput): { system: string; user: string } {
  const energyLabel =
    input.energy === 'charge' ? '充能' : input.energy === 'drain' ? '耗能' : '未标记';
  const factsLine =
    input.facts && input.facts.length > 0
      ? `\n用户此前事实：${input.facts.join('；')}`
      : '';
  return {
    system: SYSTEM_PROMPT,
    user: `日期：${input.date}\n累计有效日：${input.activeDays ?? 1}\n能量标记：${energyLabel}\n今日记录：${input.note}${factsLine}`,
  };
}

/** 本地保底：≤60 字且显式引用用户此前事实或今日记录片段（PRD V21-R5 AC4） */
export function fallback(input: DailyInput): DailyOutput {
  const ref = (input.facts?.[0] ?? input.note).trim().slice(0, 10);
  if (input.energy === 'charge') {
    const reply = ref
      ? `记下了，结合你之前的「${ref}」，这种做完有劲的瞬间正是你的线索。`
      : '今天这段顺手的劲儿，就是你的线索——先记住它出现在什么事上。';
    return {
      reply: reply.slice(0, 60),
      nextPrompt: '明天如果只留 15 分钟给同类小事，先做哪件？',
    };
  }
  if (input.energy === 'drain') {
    const reply = ref
      ? `辛苦了，对照「${ref}」，把消耗你的事标出来本身就在帮你避坑。`
      : '被耗掉也算信息：让你累的那件事，往往正好卡在你最在意的地方。';
    return {
      reply: reply.slice(0, 60),
      nextPrompt: '这件事里，有没有一小块下次可以顺手砍掉？',
    };
  }
  const reply = ref
    ? `记好了，结合「${ref}」，每天 1 分钟会让配方越来越贴近你。`
    : '今天的记录已经收好，每天 1 分钟会让配方越来越贴近你。';
  return {
    reply: reply.slice(0, 60),
    nextPrompt: '今天最顺手和最卡顿的瞬间分别是什么？',
  };
}
