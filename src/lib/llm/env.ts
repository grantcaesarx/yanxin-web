/**
 * 服务端大模型环境变量（ADR-003 D1）：
 * 全仓仅在此处读取一次 `process.env` 并冻结为常量，其他文件不得直接碰 `process.env`。
 * 仅 5 个变量，永不加 `NEXT_PUBLIC_` 前缀。
 */

export interface LlmEnvConfig {
  readonly baseUrl: string;
  readonly apiKey: string;
  readonly model: string;
  readonly timeoutMs: number;
  readonly maxOutputTokens: number;
}

const DEFAULT_TIMEOUT_MS = 12_000;
const DEFAULT_MAX_OUTPUT_TOKENS = 2_000;

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw.trim(), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function normalizeBaseUrl(raw: string | undefined): string {
  if (!raw) return '';
  return raw.trim().replace(/\/+$/, '');
}

export const LLM_ENV: Readonly<LlmEnvConfig> = Object.freeze({
  baseUrl: normalizeBaseUrl(process.env.YANXIN_LLM_BASE_URL),
  apiKey: (process.env.YANXIN_LLM_API_KEY ?? '').trim(),
  model: (process.env.YANXIN_LLM_MODEL ?? '').trim(),
  timeoutMs: parsePositiveInt(process.env.YANXIN_LLM_TIMEOUT_MS, DEFAULT_TIMEOUT_MS),
  maxOutputTokens: parsePositiveInt(
    process.env.YANXIN_LLM_MAX_OUTPUT_TOKENS,
    DEFAULT_MAX_OUTPUT_TOKENS,
  ),
});

export function isLlmConfigured(config: Readonly<LlmEnvConfig> = LLM_ENV): boolean {
  return Boolean(config.baseUrl && config.apiKey && config.model);
}
