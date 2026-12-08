/**
 * 服务端大模型环境变量（ADR-003 D1 + patch v1.1 §1）：
 * - 全仓仅在此处读取一次 `process.env` 并冻结为常量；
 * - 确定性优先级：
 *   - baseUrl: LLM_BASE_URL → YANXIN_LLM_BASE_URL
 *   - apiKey:  LLM_API_KEY → DEEPSEEK_API_KEY → YANXIN_LLM_API_KEY
 *   - model:   LLM_MODEL → YANXIN_LLM_MODEL
 *   - timeout: LLM_TIMEOUT_MS → YANXIN_LLM_TIMEOUT_MS → 12000
 *   - maxOut:  LLM_MAX_OUTPUT_TOKENS → YANXIN_LLM_MAX_OUTPUT_TOKENS → 2000
 * - 同一项多来源被设且值不一致时，打一行 conflict 日志（只记变量名，不记值）。
 */

export interface LlmEnvConfig {
  readonly baseUrl: string;
  readonly apiKey: string;
  readonly model: string;
  readonly timeoutMs: number;
  readonly maxOutputTokens: number;
}

export interface LlmEnvDiagnostics {
  readonly missing: readonly string[];
  readonly resolvedFrom: {
    readonly baseUrl: string | null;
    readonly apiKey: string | null;
    readonly model: string | null;
  };
  readonly conflict: boolean;
}

const DEFAULT_TIMEOUT_MS = 12_000;
const DEFAULT_MAX_OUTPUT_TOKENS = 2_000;

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw.trim(), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function normalizeBaseUrl(raw: string): string {
  return raw.trim().replace(/\/+$/, '');
}

function resolveField(
  source: Record<string, string | undefined>,
  field: string,
  names: readonly string[],
  normalizer: (v: string) => string = (v) => v.trim(),
): { value: string; resolvedFrom: string | null; conflict: boolean } {
  const present: Array<{ name: string; value: string }> = [];
  for (const name of names) {
    const raw = source[name];
    if (typeof raw === 'string' && raw.trim()) {
      present.push({ name, value: normalizer(raw) });
    }
  }
  if (present.length === 0) {
    return { value: '', resolvedFrom: null, conflict: false };
  }
  const uniqueValues = new Set(present.map((p) => p.value));
  const conflict = uniqueValues.size > 1;
  if (conflict) {
    // 仅记变量名，绝不记值
    console.warn(
      JSON.stringify({
        outcome: 'llm_env_conflict',
        field,
        names: present.map((p) => p.name),
      }),
    );
  }
  return {
    value: present[0].value,
    resolvedFrom: present[0].name,
    conflict,
  };
}

export function resolveLlmEnvFrom(source: Record<string, string | undefined>): {
  config: Readonly<LlmEnvConfig>;
  diagnostics: Readonly<LlmEnvDiagnostics>;
} {
  const baseUrl = resolveField(
    source,
    'baseUrl',
    ['LLM_BASE_URL', 'YANXIN_LLM_BASE_URL'],
    normalizeBaseUrl,
  );
  const apiKey = resolveField(source, 'apiKey', [
    'LLM_API_KEY',
    'DEEPSEEK_API_KEY',
    'YANXIN_LLM_API_KEY',
  ]);
  const model = resolveField(source, 'model', ['LLM_MODEL', 'YANXIN_LLM_MODEL']);
  const timeout = resolveField(source, 'timeoutMs', [
    'LLM_TIMEOUT_MS',
    'YANXIN_LLM_TIMEOUT_MS',
  ]);
  const maxOut = resolveField(source, 'maxOutputTokens', [
    'LLM_MAX_OUTPUT_TOKENS',
    'YANXIN_LLM_MAX_OUTPUT_TOKENS',
  ]);

  const missing: string[] = [];
  if (!baseUrl.value) missing.push('LLM_BASE_URL');
  if (!apiKey.value) missing.push('LLM_API_KEY');
  if (!model.value) missing.push('LLM_MODEL');

  const config: Readonly<LlmEnvConfig> = Object.freeze({
    baseUrl: baseUrl.value,
    apiKey: apiKey.value,
    model: model.value,
    timeoutMs: parsePositiveInt(timeout.value || undefined, DEFAULT_TIMEOUT_MS),
    maxOutputTokens: parsePositiveInt(
      maxOut.value || undefined,
      DEFAULT_MAX_OUTPUT_TOKENS,
    ),
  });

  const diagnostics: Readonly<LlmEnvDiagnostics> = Object.freeze({
    missing: Object.freeze(missing),
    resolvedFrom: Object.freeze({
      baseUrl: baseUrl.resolvedFrom,
      apiKey: apiKey.resolvedFrom,
      model: model.resolvedFrom,
    }),
    conflict:
      baseUrl.conflict ||
      apiKey.conflict ||
      model.conflict ||
      timeout.conflict ||
      maxOut.conflict,
  });

  return { config, diagnostics };
}

const RESOLVED = resolveLlmEnvFrom(process.env);

export const LLM_ENV: Readonly<LlmEnvConfig> = RESOLVED.config;
export const LLM_ENV_DIAGNOSTICS: Readonly<LlmEnvDiagnostics> = RESOLVED.diagnostics;

export function isLlmConfigured(config: Readonly<LlmEnvConfig> = LLM_ENV): boolean {
  return Boolean(config.baseUrl && config.apiKey && config.model);
}
