import type { ZodType } from 'zod';
import { isLlmConfigured, LLM_ENV, type LlmEnvConfig } from './env';
import { scrubOutboundText } from './pii';
import { repairJson } from './repair';
import { containsCrisisOutput, containsForbiddenOrPlaceholderOutput } from './safety';
import { detectCrisis } from '@/lib/safety';

/**
 * 唯一服务端大模型出站边界（ADR-003 D1/D2/D3/D4）：
 * - 不抛供应商异常，降级是返回值（GenResult<T>）；
 * - 服务端默认 12s 超时；
 * - 仅 5xx 与网络错误重试 1 次（间隔 800ms）；429 与超时绝不重试；
 * - 出站前危机硬停（0 出站）+ PII 6 类脱敏；
 * - 响应走本地 JSON 修复 + zod 校验 + 输出侧二道安全闸；
 * - 结构化 stdout 日志永不打印用户原文或请求体。
 */

export type LlmTask = 'day1' | 'daily' | 'recipe';
export type FallbackReason = 'no_key' | 'timeout' | 'http' | 'invalid' | 'safety_blocked';

export type GenResult<T> =
  | { source: 'model'; data: T }
  | { source: 'fallback'; reason: FallbackReason };

export interface GenerateRequest<T> {
  task: LlmTask;
  promptVersion: string;
  system: string;
  user: string;
  schema: ZodType<T>;
  maxTokens?: number;
  temperature?: number;
  /** 仅用于单测注入，生产调用不传 */
  configOverride?: Readonly<LlmEnvConfig>;
  /** 仅用于单测注入，生产调用不传 */
  fetchImpl?: typeof fetch;
  /** 仅用于单测缩短重试等待，生产默认 800ms */
  retryDelayMs?: number;
}

interface LogRecord {
  task: LlmTask;
  model: string;
  promptVersion: string;
  ms: number;
  inTok: number;
  outTok: number;
  outcome: 'ok' | FallbackReason;
  fallback: boolean;
  status?: number;
}

const DEFAULT_RETRY_DELAY_MS = 800;

function logCall(rec: LogRecord): void {
  // 严格遵守日志纪律：不记用户原文、不记请求体、不记密钥
  console.info(JSON.stringify(rec));
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface ProviderResponse {
  choices?: Array<{ message?: { content?: string | null } }>;
  usage?: { prompt_tokens?: number; completion_tokens?: number };
}

type AttemptOutcome =
  | { ok: true; content: string; inTok: number; outTok: number }
  | { ok: false; reason: 'timeout' | 'http'; retryable: boolean; status?: number };

async function callOnce(
  config: Readonly<LlmEnvConfig>,
  fetchFn: typeof fetch,
  body: Record<string, unknown>,
): Promise<AttemptOutcome> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.timeoutMs);

  try {
    const res = await fetchFn(`${config.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    if (!res.ok) {
      // 429 与 4xx 不重试；仅 5xx 重试 1 次
      const retryable = res.status >= 500 && res.status < 600;
      return { ok: false, reason: 'http', retryable, status: res.status };
    }

    const json = (await res.json()) as ProviderResponse;
    const content = json.choices?.[0]?.message?.content ?? '';
    return {
      ok: true,
      content: typeof content === 'string' ? content : '',
      inTok: json.usage?.prompt_tokens ?? 0,
      outTok: json.usage?.completion_tokens ?? 0,
    };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    if (isAbort) {
      // 超时不重试
      return { ok: false, reason: 'timeout', retryable: false };
    }
    // 网络错误重试 1 次
    return { ok: false, reason: 'http', retryable: true };
  } finally {
    clearTimeout(timer);
  }
}

export async function generate<T>(req: GenerateRequest<T>): Promise<GenResult<T>> {
  if (typeof window !== 'undefined') {
    throw new Error('src/lib/llm/gateway.ts must only run on the server');
  }

  const startedAt = Date.now();
  const config = req.configOverride ?? LLM_ENV;
  const fetchFn = req.fetchImpl ?? fetch;
  const retryDelayMs = req.retryDelayMs ?? DEFAULT_RETRY_DELAY_MS;

  // 1. 危机零出站二道防线（即使调用方漏检，网关也不允许危机文本出站）
  if (detectCrisis(req.user) === 'hard') {
    logCall({
      task: req.task,
      model: config.model || 'none',
      promptVersion: req.promptVersion,
      ms: Date.now() - startedAt,
      inTok: 0,
      outTok: 0,
      outcome: 'safety_blocked',
      fallback: true,
    });
    return { source: 'fallback', reason: 'safety_blocked' };
  }

  // 2. 层 C：无 Key 直接本地保底，不发请求
  if (!isLlmConfigured(config)) {
    logCall({
      task: req.task,
      model: 'none',
      promptVersion: req.promptVersion,
      ms: Date.now() - startedAt,
      inTok: 0,
      outTok: 0,
      outcome: 'no_key',
      fallback: true,
    });
    return { source: 'fallback', reason: 'no_key' };
  }

  // 3. 出站 PII 脱敏
  const safeUser = scrubOutboundText(req.user);

  const payload = {
    model: config.model,
    temperature: req.temperature ?? 0.5,
    max_tokens: req.maxTokens ?? config.maxOutputTokens,
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: req.system },
      { role: 'user', content: safeUser },
    ],
  };

  // 4. 请求 + 最多 1 次重试（仅 5xx / 网络错误）
  let attempt = await callOnce(config, fetchFn, payload);
  if (!attempt.ok && attempt.retryable) {
    await sleep(retryDelayMs);
    attempt = await callOnce(config, fetchFn, payload);
  }

  if (!attempt.ok) {
    logCall({
      task: req.task,
      model: config.model,
      promptVersion: req.promptVersion,
      ms: Date.now() - startedAt,
      inTok: 0,
      outTok: 0,
      outcome: attempt.reason,
      fallback: true,
      status: attempt.status,
    });
    return { source: 'fallback', reason: attempt.reason };
  }

  // 5. 本地 JSON 修复 + zod 校验
  const repaired = repairJson(attempt.content);
  if (!repaired.ok) {
    logCall({
      task: req.task,
      model: config.model,
      promptVersion: req.promptVersion,
      ms: Date.now() - startedAt,
      inTok: attempt.inTok,
      outTok: attempt.outTok,
      outcome: 'invalid',
      fallback: true,
    });
    return { source: 'fallback', reason: 'invalid' };
  }

  const parsed = req.schema.safeParse(repaired.value);
  if (!parsed.success) {
    logCall({
      task: req.task,
      model: config.model,
      promptVersion: req.promptVersion,
      ms: Date.now() - startedAt,
      inTok: attempt.inTok,
      outTok: attempt.outTok,
      outcome: 'invalid',
      fallback: true,
    });
    return { source: 'fallback', reason: 'invalid' };
  }

  // 6. 输出侧二道安全闸（危机优先）+ 禁用词/未填占位符校验（R1-AC5）
  if (containsCrisisOutput(parsed.data)) {
    logCall({
      task: req.task,
      model: config.model,
      promptVersion: req.promptVersion,
      ms: Date.now() - startedAt,
      inTok: attempt.inTok,
      outTok: attempt.outTok,
      outcome: 'safety_blocked',
      fallback: true,
    });
    return { source: 'fallback', reason: 'safety_blocked' };
  }

  if (containsForbiddenOrPlaceholderOutput(parsed.data)) {
    logCall({
      task: req.task,
      model: config.model,
      promptVersion: req.promptVersion,
      ms: Date.now() - startedAt,
      inTok: attempt.inTok,
      outTok: attempt.outTok,
      outcome: 'invalid',
      fallback: true,
    });
    return { source: 'fallback', reason: 'invalid' };
  }

  logCall({
    task: req.task,
    model: config.model,
    promptVersion: req.promptVersion,
    ms: Date.now() - startedAt,
    inTok: attempt.inTok,
    outTok: attempt.outTok,
    outcome: 'ok',
    fallback: false,
  });

  return { source: 'model', data: parsed.data };
}
