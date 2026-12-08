import { z } from 'zod';

export const PROMPT_VERSION = 'daily@2026-12-08.2';
export const TEMPERATURE = 0.5;
export const MAX_TOKENS = 200;

export const inputSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  energy: z.enum(['charge', 'drain']).nullable().optional(),
  note: z.string().min(1).max(300),
  activeDays: z.number().int().min(1).max(3650).optional(),
  probes: z
    .array(z.object({ q: z.string().max(120), a: z.string().max(200) }))
    .max(2)
    .optional(),
});

export type DailyInput = z.infer<typeof inputSchema>;

export const outputSchema = z.object({
  reply: z.string().min(4).max(100),
  nextPrompt: z.string().min(4).max(40),
});

export type DailyOutput = z.infer<typeof outputSchema>;

const SYSTEM_PROMPT = [
  '你是衍心，正在陪用户做每日 1 分钟能量账单记录。',
  '规则：简短、温和、不评判、不做临床诊断；察觉危机立即温和转介。',
  '请严格输出合法 JSON：reply（1-2 句共情回应，不超过 80 字）、nextPrompt（1 句轻量收尾问题，不超过 40 字）。',
].join('\n');

export function build(input: DailyInput): { system: string; user: string } {
  const energyLabel =
    input.energy === 'charge' ? '充能' : input.energy === 'drain' ? '耗能' : '未标记';
  return {
    system: SYSTEM_PROMPT,
    user: `日期：${input.date}\n累计有效日：${input.activeDays ?? 1}\n能量标记：${energyLabel}\n今日记录：${input.note}`,
  };
}

/** 本地保底：固定共情短句 + 一个轻量问题（ADR-003 模型/规则分工表） */
export function fallback(input: DailyInput): DailyOutput {
  if (input.energy === 'charge') {
    return {
      reply: '记下来了。这种做完反而更有劲的瞬间，往往藏着你最不费力的优势。',
      nextPrompt: '明天如果只留 15 分钟给同类小事，你最想先做哪一件？',
    };
  }
  if (input.energy === 'drain') {
    return {
      reply: '辛苦了，把消耗你的事标出来本身就是在帮未来的自己避坑。',
      nextPrompt: '这件事里，有没有一小块是下次可以顺手砍掉或延后的？',
    };
  }
  return {
    reply: '今天的记录已经收好。每天留 1 分钟诚实看一眼自己的状态，配方会越来越准。',
    nextPrompt: '今天最让你顺手或最卡顿的那一刻，分别是什么？',
  };
}
