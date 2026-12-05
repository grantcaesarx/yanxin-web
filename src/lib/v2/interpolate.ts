/**
 * 单一插值器（ADR-002 D1）：全仓统一使用 `{slotName}` 语法，禁止第二套插值语法。
 */
export function fillVars(tpl: string, vars: Record<string, string>): string {
  return tpl.replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? '');
}

/** 校验插值结果中不残留未替换的 `{slot}` */
export function findUnresolvedSlots(text: string): string[] {
  const matches = text.match(/\{(\w+)\}/g);
  return matches ? [...new Set(matches)] : [];
}

const QUOTE_PAIRS: ReadonlyArray<readonly [string, string]> = [
  ['「', '」'],
  ['『', '』'],
  ['“', '”'],
  ['（', '）'],
];

/** 校验中文引号与括号配平（成对闭合、不倒挂） */
export function hasBalancedQuotes(text: string): boolean {
  for (const [open, close] of QUOTE_PAIRS) {
    let depth = 0;
    for (const ch of text) {
      if (ch === open) depth += 1;
      else if (ch === close) {
        depth -= 1;
        if (depth < 0) return false;
      }
    }
    if (depth !== 0) return false;
  }
  return true;
}

/** 清理不配平的孤立开/闭引号与括号 */
function balanceQuotes(text: string): string {
  let out = text;
  for (const [open, close] of QUOTE_PAIRS) {
    let depth = 0;
    const chars: string[] = [];
    for (const ch of out) {
      if (ch === open) {
        depth += 1;
        chars.push(ch);
      } else if (ch === close) {
        if (depth > 0) {
          depth -= 1;
          chars.push(ch);
        }
      } else {
        chars.push(ch);
      }
    }
    // 若仍有未闭合的开引号，去掉末尾多余的开引号
    while (depth > 0) {
      const lastIdx = chars.lastIndexOf(open);
      if (lastIdx === -1) break;
      chars.splice(lastIdx, 1);
      depth -= 1;
    }
    out = chars.join('');
  }
  return out;
}

/**
 * 按词/句边界安全截断：不硬切引号，超出时在合适边界截断并补「…」，保证引号配平。
 */
export function safeTrim(text: string | undefined, max: number): string {
  if (!text) return '';
  const clean = text
    .replace(/「\uE000([^」]*?)\uE001」/g, '$1')
    .replace(/[\uE000\uE001]/g, '')
    .trim();
  if (!clean) return '';
  if (clean.length <= max) return balanceQuotes(clean);

  const budget = Math.max(1, max - 1);
  let cut = clean.slice(0, budget);
  // 优先回退到最近的句读/分隔符（保留至少 60% 长度，避免截得过短）
  const boundaryIdx = Math.max(
    cut.lastIndexOf('。'),
    cut.lastIndexOf('；'),
    cut.lastIndexOf('，'),
    cut.lastIndexOf('、'),
    cut.lastIndexOf('：'),
    cut.lastIndexOf(' '),
  );
  if (boundaryIdx >= Math.floor(budget * 0.6)) {
    cut = cut.slice(0, boundaryIdx);
  }
  cut = cut.replace(/[，。；、：！？「『“（\s]+$/g, '');
  cut = balanceQuotes(cut);
  return cut ? `${cut}…` : `${balanceQuotes(clean.slice(0, budget))}…`;
}
