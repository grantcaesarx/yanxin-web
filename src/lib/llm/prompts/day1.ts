import { z } from 'zod';
import { createInsightFromAnswers } from '@/lib/insight';
import type { Answer, IncomeTier } from '@/lib/types';

export const PROMPT_VERSION = 'day1@2026-12-08.2';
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
  surpriseNote: z.string().max(500).optional(),
});

export type Day1Input = z.infer<typeof inputSchema>;

export const outputSchema = z.object({
  headline: z.string().min(4).max(60),
  summary: z.string().min(10).max(260),
  copyableArtifact: z.string().min(10).max(600),
  pitfallsSaved: z.array(z.string().min(4).max(88)).min(1).max(3),
  followUpQuestion: z.string().min(4).max(60),
});

export type Day1Output = z.infer<typeof outputSchema>;

const SYSTEM_PROMPT = [
  '你是衍心（个人副业方向梳理助手）。你只做现实、克制的副业方向与最小可行动作梳理。',
  '规则：不做临床诊断、不劝不评判、不承诺收益（禁止出现"一定能""稳赚""月入X万"）。察觉自伤或轻生倾向立即温和转介专业帮助。',
  '请严格输出合法 JSON，字段为：headline（一句话核心判断）、summary（60分初版洞察）、copyableArtifact（可直接抄作业的成品草稿）、pitfallsSaved（1-3条帮用户省下的弯路数组）、followUpQuestion（一句自然追问）。',
].join('\n');

export function build(input: Day1Input): { system: string; user: string } {
  const lines = input.answers.map((a) => `- [${a.category}] ${a.raw}`);
  if (input.incomeTier) {
    lines.push(`- [incomeTier] ${input.incomeTier}`);
  }
  if (input.surpriseNote) {
    lines.push(`- [surpriseNote] ${input.surpriseNote}`);
  }
  return {
    system: SYSTEM_PROMPT,
    user: `以下是用户首日梳理的回答，请一次产出 60 分初版洞察与可直接抄作业的成品：\n${lines.join('\n')}`,
  };
}

/** 本地保底：直接复用 insight.ts 模板引擎，保证无 Key/故障时仍产出合格 60 分初版 */
export function fallback(input: Day1Input): Day1Output {
  const answers: Answer[] = input.answers.map((a) => ({
    category: a.category,
    picked: a.picked,
    raw: a.raw,
    source: a.source ?? 'free_text',
  }));
  const tier: IncomeTier = input.incomeTier ?? 'few_k';
  const insight = createInsightFromAnswers(answers, undefined, tier);
  const topDir = insight.directions[0];
  const topIdea = topDir?.deep[0];

  return {
    headline: insight.theme || '先从你最顺手的一件事做最小验证',
    summary:
      insight.aboutYou.join(' ') ||
      '结合你现在的精力与已有积累，先挑一个低成本、一周内能出反馈的小切口试跑，比空想更管用。',
    copyableArtifact: topIdea
      ? `【${topIdea.title}】\n第一步：${topIdea.how}\n切入句：${topIdea.hook}`
      : '先写下一段 100 字以内的小服务说明，发给 3 位最熟悉你的朋友问一句"如果你遇到这个问题，会愿意花多少钱让我帮你省掉麻烦？"',
    pitfallsSaved: [
      '先不急着注册公司或囤货，先用一次真实交付验证有人愿意买单',
      '先不做大而全的定位，只盯住一个你顺手就能帮人省时间的小问题',
    ],
    followUpQuestion: '上面这条最小动作里，哪一步最让你觉得"今晚就能花 20 分钟试一下"？',
  };
}
