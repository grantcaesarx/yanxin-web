/**
 * 本地 JSON 修复（ADR-003 D3，零额外模型调用）：
 * 1. 剥离 ```json / ``` 围栏与前后散文；
 * 2. 提取第一个括号平衡的 `{...}`；
 * 3. 清理尾随逗号后解析 JSON；
 * 4. 解析失败返回 `{ ok: false }`，由上层静默降级。
 */

export type RepairResult = { ok: true; value: unknown } | { ok: false };

function stripCodeFences(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  return fenced ? fenced[1].trim() : trimmed;
}

function extractFirstBalancedObject(text: string): string | null {
  const start = text.indexOf('{');
  if (start < 0) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = start; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
    } else if (ch === '{') {
      depth += 1;
    } else if (ch === '}') {
      depth -= 1;
      if (depth === 0) {
        return text.slice(start, i + 1);
      }
    }
  }
  return null;
}

function tryParse(candidate: string): RepairResult {
  try {
    return { ok: true, value: JSON.parse(candidate) };
  } catch {
    // 尝试清理对象/数组末尾多余逗号
    const cleaned = candidate.replace(/,\s*([}\]])/g, '$1');
    try {
      return { ok: true, value: JSON.parse(cleaned) };
    } catch {
      return { ok: false };
    }
  }
}

export function repairJson(raw: string): RepairResult {
  if (!raw || !raw.trim()) return { ok: false };
  const stripped = stripCodeFences(raw);
  const direct = tryParse(stripped);
  if (direct.ok) return direct;

  const extracted = extractFirstBalancedObject(stripped);
  if (!extracted) return { ok: false };
  return tryParse(extracted);
}
