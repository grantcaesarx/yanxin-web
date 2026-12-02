/** 按句读截断（R4-AC4）：长回答不硬切，优先停在标点处 */
export function excerpt(text: string, max = 30): string {
  if (text.length <= max) return text;
  const head = text.slice(0, max);
  const marks = ['。', '！', '？', '；', '，', '、'];
  const idx = Math.max(...marks.map((m) => head.lastIndexOf(m)));
  if (idx >= 10) {
    const mark = head[idx];
    return mark === '，' || mark === '、' || mark === '；' ? head.slice(0, idx) : head.slice(0, idx + 1);
  }
  return `${head}…`;
}
