import { CRISIS_RESPONSE, detectCrisis, SOFT_NOTICE } from '@/lib/safety';

export type CrisisCard = typeof CRISIS_RESPONSE;

export type EvaluateResult =
  | { kind: 'crisis'; card: CrisisCard }
  | { kind: 'normal'; softNotice?: string };

/**
 * 危机路径唯一入口（ADR-003 D4）：
 * 调用方拿到 `kind === 'crisis'` 时，不得发起任何网络请求，直接渲染危机转介卡。
 */
export function evaluate(text: string): EvaluateResult {
  const level = detectCrisis(text);
  if (level === 'hard') {
    return { kind: 'crisis', card: CRISIS_RESPONSE };
  }
  if (level === 'soft') {
    return { kind: 'normal', softNotice: SOFT_NOTICE };
  }
  return { kind: 'normal' };
}

/** 批量检查多段用户输入（用于服务端出站前二道防线，任意一段命中 hard 即零出站） */
export function evaluateTexts(texts: readonly string[]): EvaluateResult {
  let softNotice: string | undefined;
  for (const text of texts) {
    if (!text) continue;
    const res = evaluate(text);
    if (res.kind === 'crisis') return res;
    if (res.softNotice && !softNotice) {
      softNotice = res.softNotice;
    }
  }
  return softNotice ? { kind: 'normal', softNotice } : { kind: 'normal' };
}

/** 递归提取对象中的全部字符串值，用于服务端出站前危机硬停扫描 */
export function extractStrings(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') {
    if (value.trim()) out.push(value);
    return out;
  }
  if (Array.isArray(value)) {
    for (const item of value) extractStrings(item, out);
    return out;
  }
  if (value && typeof value === 'object') {
    for (const v of Object.values(value)) extractStrings(v, out);
  }
  return out;
}
