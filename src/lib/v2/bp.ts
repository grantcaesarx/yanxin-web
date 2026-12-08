import type { DirectionKey } from '../direction-score';
import type { DeepIdea, Direction, IncomeTier } from '../types';
import { fillVars, findUnresolvedSlots, hasBalancedQuotes, safeTrim } from './interpolate';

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
  big_biz: '做大生意',
};

/**
 * BP 判断卡 6 方向 × 4 档位冻结规则（P1-3）：
 * - 内容 / 教学 / 手作 / 轻服务 → 建议看
 * - 撮合 / 小额成交 → 小生意不用看；5 万以上或做大生意档位覆盖为建议看
 */
export function shouldRecommendBp(direction: DirectionKey, incomeTier: IncomeTier): boolean {
  if (incomeTier === 'big_biz') return true;
  if (direction === 'hookup' || direction === 'pivot') {
    return incomeTier === '50k_plus';
  }
  return true;
}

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
  /** 渲染层安全截断后的标题行（≤24 字 idea 部分；空 idea 回落「商业计划书」） */
  displayTitle: string;
  sections: BpDocumentSection[];
}

export const BP_TITLE_PREFIX = '商业计划书 · ';
export const BP_TITLE_FALLBACK = '商业计划书';
export const BP_IDEA_TITLE_MAX = 24;

/**
 * 渲染层 BP 标题行格式化（ADR-003 D9）：
 * 不改动存储中的原始 idea 文案；超 24 字按词/句边界安全截断并补「…」，空 idea 回落「商业计划书」。
 */
export function formatBpTitle(ideaTitle?: string): string {
  const trimmed = safeTrim(ideaTitle, BP_IDEA_TITLE_MAX);
  return trimmed ? `${BP_TITLE_PREFIX}${trimmed}` : BP_TITLE_FALLBACK;
}

function stripFallback(text: string): string {
  return text
    .replace(/「\uE000([^」]*?)\uE001」/g, '$1')
    .replace(/[\uE000\uE001]/g, '');
}

function trimTo(text: string | undefined, max: number): string {
  return safeTrim(text, max);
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
    displayTitle: formatBpTitle(input.idea.title),
    sections,
  };
}

/**
 * 脚本验收与运行时断言（ADR-003 D9）：
 * 1. 6 段齐、无空段、每段 ≥150 字；
 * 2. 每段同时引用用户事实与 idea 要素、引号配平；
 * 3. 无未替换 `{slot}` 或 `${` 残留；
 * 4. 渲染标题行合法（空 idea 回落「商业计划书」，非空时 idea 部分 ≤24 字且引号配平）。
 */
export function assertBpComplete(doc: BpDocument): void {
  if (!doc.displayTitle || !doc.displayTitle.trim()) {
    throw new Error('BP 标题行为空');
  }
  if (doc.displayTitle !== BP_TITLE_FALLBACK) {
    if (!doc.displayTitle.startsWith(BP_TITLE_PREFIX)) {
      throw new Error(`BP 标题行格式异常：${doc.displayTitle}`);
    }
    const ideaPart = doc.displayTitle.slice(BP_TITLE_PREFIX.length);
    if (!ideaPart || ideaPart.length > BP_IDEA_TITLE_MAX) {
      throw new Error(`BP 标题行 idea 长度超限（${ideaPart.length} > ${BP_IDEA_TITLE_MAX}）`);
    }
    if (!hasBalancedQuotes(doc.displayTitle)) {
      throw new Error('BP 标题行存在未闭合引号或括号');
    }
  }
  if (doc.displayTitle.includes('${') || findUnresolvedSlots(doc.displayTitle).length > 0) {
    throw new Error(`BP 标题行存在未替换变量：${doc.displayTitle}`);
  }

  if (doc.sections.length !== 6) {
    throw new Error(`BP 段数不为 6（实际 ${doc.sections.length}）`);
  }
  for (const s of doc.sections) {
    if (!s.text.trim()) {
      throw new Error(`BP 段 ${s.key} 为空`);
    }
    if (s.text.length < 150) {
      throw new Error(`BP 段 ${s.key} 长度不足 150 字（实际 ${s.text.length}）`);
    }
    if (!s.citesUser) {
      throw new Error(`BP 段 ${s.key} 未引用用户事实（citesUser=false）`);
    }
    if (!s.citesIdea) {
      throw new Error(`BP 段 ${s.key} 未引用该 idea 要素（citesIdea=false）`);
    }
    if (!hasBalancedQuotes(s.text)) {
      throw new Error(`BP 段 ${s.key} 存在未闭合引号或括号`);
    }
    if (s.text.includes('${')) {
      throw new Error(`BP 段 ${s.key} 存在未替换 \${ 模板残留`);
    }
    const unresolved = findUnresolvedSlots(s.text);
    if (unresolved.length > 0) {
      throw new Error(`BP 段 ${s.key} 存在未替换槽位：${unresolved.join(', ')}`);
    }
  }
}

/**
 * 分环境校验封装（ADR-003 D9）：
 * - 开发/测试环境：直接 throw，让问题在 CI 与本地暴露；
 * - 生产环境：记录 `outcome=bp_incomplete` 结构化日志并回落保底文档，避免白屏。
 */
export function ensureBpComplete(doc: BpDocument, fallback: () => BpDocument): BpDocument {
  try {
    assertBpComplete(doc);
    return doc;
  } catch (err) {
    if (process.env.NODE_ENV === 'production') {
      console.warn(JSON.stringify({ outcome: 'bp_incomplete', ideaKey: doc.ideaKey }));
      return fallback();
    }
    throw err;
  }
}
