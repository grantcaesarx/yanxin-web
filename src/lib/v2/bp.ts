import type { DirectionKey } from '../direction-score';
import type { DeepIdea, Direction, IncomeTier } from '../types';
import { fillVars, findUnresolvedSlots } from './interpolate';

/**
 * v2.0 BP 6 段数据结构与纯函数渲染器（ADR-002 D1）。
 * 模板不进组件：组件只接收 BpDocument，不 import 模板表。
 */

export type BpSectionKey = 'pain' | 'market' | 'validation' | 'pilot' | 'plan' | 'money';

export interface BpSectionTemplate {
  direction: DirectionKey;
  section: BpSectionKey;
  title: string;
  body: string;
}

/** 穷举表：少一格 = 编译期报错，不允许运行时回落成通用文案 */
export type BpTemplateTable = Record<DirectionKey, Record<BpSectionKey, BpSectionTemplate>>;

export const BP_SECTIONS: readonly BpSectionKey[] = [
  'pain',
  'market',
  'validation',
  'pilot',
  'plan',
  'money',
] as const;

export const BP_TIER_LABELS: Record<IncomeTier, string> = {
  few_k: '每月多赚几千块',
  '10k_30k': '每月 1–3 万',
  '50k_plus': '每月 5 万以上',
  big_biz: '做成生意',
};

export interface BpInput {
  direction: DirectionKey;
  ideaKey: string;
  idea: DeepIdea;
  section: Direction;
  incomeTier?: IncomeTier;
}

export interface BpDocumentSection {
  key: BpSectionKey;
  title: string;
  text: string;
  citesUser: boolean;
  citesIdea: boolean;
}

export interface BpDocument {
  source: 'template';
  ideaKey: string;
  sections: BpDocumentSection[];
}

function stripFallback(text: string): string {
  return text
    .replace(/「\uE000([^」]*?)\uE001」/g, '$1')
    .replace(/[\uE000\uE001]/g, '');
}

function trimTo(text: string | undefined, max: number): string {
  if (!text) return '';
  const clean = stripFallback(text).trim();
  return clean.length > max ? clean.slice(0, max) : clean;
}

/** 纯函数，无 IO、无随机、无时间 */
export function renderBp(table: BpTemplateTable, input: BpInput): BpDocument {
  const dirTable = table[input.direction];
  const tier = input.incomeTier ?? 'few_k';

  const cap = trimTo(input.idea.ctx.cap, 10) || '你顺手会的本事';
  const exp = trimTo(input.idea.ctx.exp, 12) || '你做成的经历';
  const frust = trimTo(input.idea.ctx.frust, 26) || '眼前卡住的那件事';
  const ideaTitle = trimTo(input.idea.title, 24);
  const step = trimTo(input.section.action || input.idea.hook, 24);

  const vars: Record<string, string> = {
    cap,
    exp,
    frust,
    tier: BP_TIER_LABELS[tier],
    idea: ideaTitle,
    step,
    ideaTitle,
    ideaWhat: trimTo(input.idea.how, 40),
    firstStep: step,
    userProof: exp.length >= cap.length ? exp : cap,
  };

  const sections: BpDocumentSection[] = BP_SECTIONS.map((key) => {
    const tpl = dirTable[key];
    const rawText = fillVars(tpl.body, vars);
    const unresolved = findUnresolvedSlots(rawText);
    if (unresolved.length > 0) {
      throw new Error(`BP 模板存在未替换槽位（${input.direction}.${key}）：${unresolved.join(', ')}`);
    }
    const text = stripFallback(rawText);
    const citesUser =
      tpl.body.includes('{cap}') ||
      tpl.body.includes('{exp}') ||
      tpl.body.includes('{frust}') ||
      tpl.body.includes('{userProof}');
    const citesIdea =
      tpl.body.includes('{idea}') ||
      tpl.body.includes('{step}') ||
      tpl.body.includes('{ideaTitle}') ||
      tpl.body.includes('{ideaWhat}') ||
      tpl.body.includes('{firstStep}');
    return {
      key,
      title: tpl.title,
      text,
      citesUser,
      citesIdea,
    };
  });

  return {
    source: 'template',
    ideaKey: input.ideaKey,
    sections,
  };
}

/** 脚本验收断言：6 段齐、每段 ≥140 字、无未替换槽位 */
export function assertBpComplete(doc: BpDocument): void {
  if (doc.sections.length !== 6) {
    throw new Error(`BP 段数不为 6（实际 ${doc.sections.length}）`);
  }
  for (const s of doc.sections) {
    if (s.text.length < 140) {
      throw new Error(`BP 段 ${s.key} 长度不足 140 字（实际 ${s.text.length}）`);
    }
    const unresolved = findUnresolvedSlots(s.text);
    if (unresolved.length > 0) {
      throw new Error(`BP 段 ${s.key} 存在未替换槽位：${unresolved.join(', ')}`);
    }
  }
}
