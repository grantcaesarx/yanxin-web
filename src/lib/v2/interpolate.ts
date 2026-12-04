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
