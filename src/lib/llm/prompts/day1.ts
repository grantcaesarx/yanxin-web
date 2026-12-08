import { z } from 'zod';
import { createInsightFromAnswers } from '@/lib/insight';
import type { Answer, IncomeTier } from '@/lib/types';

export const PROMPT_VERSION = 'day1@2026-12-08.3';
export const TEMPERATURE = 0.6;
export const MAX_TOKENS = 1200;

const answerSchema = z.object({
  category: z.enum([
    'capability',
    'resource',
    'experience',
    'interest',
    'time',
    'goal',
    'frustration',
    'ideal',
  ]),
  picked: z.string().min(1).max(200),
  raw: z.string().min(1).max(1000),
  source: z.enum(['pick', 'free_text']).optional(),
});

export const inputSchema = z.object({
  answers: z.array(answerSchema).min(1).max(12),
  incomeTier: z.enum(['few_k', '10k_30k', '50k_plus', 'big_biz']).optional(),
  routing: z.enum(['money', 'craft']).optional(),
  surpriseNote: z.string().max(500).optional(),
});

export type Day1Input = z.infer<typeof inputSchema>;

/** 总字数上界 60+260+560+3*30+60 = 1030 ≤ MAX_TOKENS(1200) */
export const outputSchema = z.object({
  headline: z.string().min(4).max(60),
  summary: z.string().min(10).max(260),
  copyableArtifact: z.string().min(10).max(560),
  pitfallsSaved: z.array(z.string().min(4).max(30)).min(1).max(3),
  followUpQuestion: z.string().min(4).max(60),
});

export type Day1Output = z.infer<typeof outputSchema>;

const SYSTEM_PROMPT = [
  '你是衍心（个人副业方向梳理助手）。你只做现实、克制的副业方向与最小可行动作梳理。',
  '规则：不做临床诊断、不劝不评判、不承诺收益（禁止出现"一定能""稳赚""月入X万"）。察觉自伤或轻生倾向立即温和转介专业帮助。',
  '请严格输出合法 JSON：headline（≤60字）、summary（≤260字）、copyableArtifact（≤560字，可直接粘贴发出的成品，0占位符）、pitfallsSaved（1-3条，每条≤30字，且至少1条原样引用用户回答中的≥2字原话片段）、followUpQuestion（≤60字）。',
].join('\n');

export function build(input: Day1Input): { system: string; user: string } {
  const lines = input.answers.map((a) => `- [${a.category}] ${a.raw}`);
  if (input.incomeTier) lines.push(`- [incomeTier] ${input.incomeTier}`);
  if (input.routing) lines.push(`- [routing] ${input.routing}`);
  if (input.surpriseNote) lines.push(`- [surpriseNote] ${input.surpriseNote}`);
  return {
    system: SYSTEM_PROMPT,
    user: `以下是用户首日梳理的回答，请一次产出 60 分初版洞察与可直接抄作业的成品：\n${lines.join('\n')}`,
  };
}

/** 校验 pitfallsSaved 至少 1 条引用了用户原话（≥2 字连续命中） */
export function citesUserInPitfalls(pitfalls: readonly string[], answers: readonly { raw: string }[]): boolean {
  const raws = answers.map((a) => a.raw.trim()).filter((r) => r.length >= 2);
  if (raws.length === 0) return true;
  for (const p of pitfalls) {
    for (const raw of raws) {
      for (let i = 0; i <= raw.length - 2; i += 1) {
        const sub = raw.slice(i, i + 2);
        if (/^[\s，。、：；！？,.!?:;]+$/.test(sub)) continue;
        if (p.includes(sub)) return true;
      }
    }
  }
  return false;
}

/** 本地保底：复用 insight.ts（透传 routing 保证 top-1 一致），并在 pitfallsSaved 引用用户原话 */
export function fallback(input: Day1Input): Day1Output {
  const answers: Answer[] = input.answers.map((a) => ({
    category: a.category,
    picked: a.picked,
    raw: a.raw,
    source: a.source ?? 'free_text',
  }));
  const tier: IncomeTier = input.incomeTier ?? 'few_k';
  const insight = createInsightFromAnswers(answers, input.routing, tier);
  const topDir = insight.directions[0];
  const topIdea = topDir?.deep[0];

  const userSnippet = (answers[0]?.raw ?? '').trim().slice(0, 8);
  const pitfall1 = userSnippet
    ? `别把「${userSnippet}」做成重资产，先试1单`
    : '先不囤货不注册，先用1次交付验证需求';

  return {
    headline: (insight.theme || '先从你最顺手的一件事做最小验证').slice(0, 60),
    summary: (
      insight.aboutYou.join(' ') ||
      '结合你现在的精力与已有积累，先挑一个低成本、一周内能出反馈的小切口试跑，比空想更管用。'
    ).slice(0, 260),
    copyableArtifact: (topIdea
      ? `【${topIdea.title}】\n第一步：${topIdea.how}\n切入句：${topIdea.hook}`
      : '先写一段 100 字以内的小服务说明，发给 3 位熟悉你的朋友问一句"如果你遇到这个问题，会愿意花多少钱让我帮你省掉麻烦？"'
    ).slice(0, 560),
    pitfallsSaved: [
      pitfall1.slice(0, 30),
      '不做大而全定位，只盯住1个具体小问题',
    ],
    followUpQuestion: '上面这条最小动作里，哪一步今晚就能花 20 分钟试一下？',
  };
}
