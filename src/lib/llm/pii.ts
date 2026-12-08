import { scrub } from '@/lib/v2/future-day';

/**
 * 出站 PII 脱敏（复用 v2.0 6 类脱敏：手机号 / 邮箱 / 身份证号 / URL / 社交账号 / 连续数字）。
 * 所有进入模型 prompt 的用户文本必须先过此层。
 */
export function scrubOutboundText(text: string): string {
  return scrub(text);
}

/** 递归脱敏任意 JSON payload 中的全部字符串字段 */
export function scrubOutboundValue<T>(value: T): T {
  if (typeof value === 'string') {
    return scrub(value) as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => scrubOutboundValue(item)) as T;
  }
  if (value && typeof value === 'object') {
    const next: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      next[k] = scrubOutboundValue(v);
    }
    return next as T;
  }
  return value;
}
