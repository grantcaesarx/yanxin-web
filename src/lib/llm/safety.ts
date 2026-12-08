import { detectCrisis } from '@/lib/safety';
import { extractStrings } from '@/lib/safety/evaluate';

/**
 * 输出侧二道闸（ADR-003 D4）：
 * 对模型返回的结构化内容再过一遍本地危机关键词。
 * 命中 hard → 丢弃整份结果，由网关返回 `safety_blocked`（不记原文）。
 */
export function containsCrisisOutput(data: unknown): boolean {
  const texts = extractStrings(data);
  for (const text of texts) {
    if (detectCrisis(text) === 'hard') {
      return true;
    }
  }
  return false;
}
