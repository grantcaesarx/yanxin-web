import { detectCrisis } from '@/lib/safety';
import { extractStrings } from '@/lib/safety/evaluate';

/**
 * 输出侧二道闸（ADR-003 D4 + PRD R1-AC5 / R3-AC2 / R3-AC6）：
 * 1. 危机关键词：命中 hard → 丢弃整份结果，返回 `safety_blocked`（不记原文）；
 * 2. 禁用词与未填占位符：命中即视为不合规输出，返回 `invalid` 静默降级。
 */

const FORBIDDEN_OUTPUT_RE = /一定能|月入\s*\d|稳赚|你会成功|保证(?:赚|回本|盈利|月入|变现)/;
const PLACEHOLDER_OUTPUT_RE = /\{[a-zA-Z0-9_\u4e00-\u9fa5]+\}|【你的[^】]*】|\bXX\b/;

export function containsCrisisOutput(data: unknown): boolean {
  const texts = extractStrings(data);
  for (const text of texts) {
    if (detectCrisis(text) === 'hard') {
      return true;
    }
  }
  return false;
}

export function containsForbiddenOrPlaceholderOutput(data: unknown): boolean {
  const texts = extractStrings(data);
  for (const text of texts) {
    if (FORBIDDEN_OUTPUT_RE.test(text) || PLACEHOLDER_OUTPUT_RE.test(text)) {
      return true;
    }
  }
  return false;
}
