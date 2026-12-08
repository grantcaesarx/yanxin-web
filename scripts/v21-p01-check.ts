/**
 * v2.1 P0-1 网关与降级骨架自测脚本（ADR-003）：
 * 1. /api/health 无 Key 返回 fallback_only（不含密钥）
 * 2. /api/generate 请求体非法返回 400
 * 3. /api/generate 无 Key 时 day1 / daily / recipe 全链路走本地保底（200, source=fallback）
 * 4. 危机零出站闸（入口 + 网关双层 0 fetch）
 * 5. 出站 PII 6 类脱敏
 * 6. 本地 JSON 修复（围栏/散文/尾逗号）
 * 7. 重试策略（5xx/网络重试 1 次；429/超时不重试）
 * 8. 输出侧二道安全闸（safety_blocked）
 * 9. 静态边界检查：src/components/** 不得 import lib/llm/*
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { GET as healthGet } from '../src/app/api/health/route';
import { POST as generatePost } from '../src/app/api/generate/route';
import { resolveLlmEnvFrom } from '../src/lib/llm/env';
import { generate } from '../src/lib/llm/gateway';
import { repairJson } from '../src/lib/llm/repair';
import * as day1Prompt from '../src/lib/llm/prompts/day1';
import * as dailyPrompt from '../src/lib/llm/prompts/daily';
import * as recipePrompt from '../src/lib/llm/prompts/recipe';

let failed = false;
const check = (ok: boolean, msg: string) => {
  if (!ok) {
    failed = true;
    console.log(`  ✗ ${msg}`);
  }
};

const FAKE_CONFIG = Object.freeze({
  baseUrl: 'https://mock.llm.local/v1',
  apiKey: 'sk-test-only',
  model: 'mock-chat',
  timeoutMs: 80,
  maxOutputTokens: 512,
});

const simpleSchema = z.object({ reply: z.string().min(1) });

async function main() {
  // 1. /api/health + env 优先级与冲突检测
  const healthRes = await healthGet();
  const healthJson = (await healthRes.json()) as {
    llm: string;
    missing?: string[];
    resolvedFrom?: Record<string, string | null>;
    conflict?: boolean;
  };
  check(
    healthRes.status === 200 &&
      healthJson.llm === 'fallback_only' &&
      Array.isArray(healthJson.missing) &&
      healthJson.missing.length === 3 &&
      typeof healthJson.conflict === 'boolean',
    `health 异常: ${JSON.stringify(healthJson)}`,
  );
  const envPriority = resolveLlmEnvFrom({
    LLM_BASE_URL: 'https://api.deepseek.com/v1/',
    DEEPSEEK_API_KEY: 'sk-ds',
    YANXIN_LLM_API_KEY: 'sk-old',
    LLM_MODEL: 'deepseek-chat',
  });
  check(
    envPriority.config.apiKey === 'sk-ds' &&
      envPriority.diagnostics.resolvedFrom.apiKey === 'DEEPSEEK_API_KEY' &&
      envPriority.diagnostics.conflict === true &&
      envPriority.config.baseUrl === 'https://api.deepseek.com/v1',
    `env 优先级/冲突检测异常: ${JSON.stringify(envPriority.diagnostics)}`,
  );
  check(
    day1Prompt.MAX_TOKENS === 1200 &&
      day1Prompt.TEMPERATURE === 0.6 &&
      dailyPrompt.MAX_TOKENS === 200 &&
      dailyPrompt.TEMPERATURE === 0.5 &&
      recipePrompt.MAX_TOKENS === 1600 &&
      recipePrompt.TEMPERATURE === 0.4,
    '三任务 maxTokens / temperature 未按 patch v1.1 收紧',
  );
  console.log('  ✓ /api/health 三项可观测字段 + env 优先级/冲突检测 + 参数上限 PASS');

  // 2. /api/generate 非法请求返回 400
  const badRes = await generatePost(
    new Request('http://localhost/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ task: 'unknown', payload: {} }),
    }),
  );
  check(badRes.status === 400, `非法请求期望 400，实际 ${badRes.status}`);
  console.log('  ✓ /api/generate 非法请求体返回 400');

  // 3. 无 Key 全链路三任务走本地保底
  const day1Res = await generatePost(
    new Request('http://localhost/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        task: 'day1',
        payload: {
          incomeTier: 'few_k',
          answers: [
            { category: 'capability', picked: '内容表达', raw: '把复杂事情讲清楚', source: 'free_text' },
            { category: 'experience', picked: '理顺账号', raw: '帮朋友理顺账号', source: 'free_text' },
            { category: 'time', picked: '每天 1 小时', raw: '每天 1 小时', source: 'pick' },
            { category: 'frustration', picked: '卡住', raw: '工作上卡住', source: 'free_text' },
          ],
        },
      }),
    }),
  );
  const day1Json = (await day1Res.json()) as { source: string; promptVersion: string; data: unknown };
  check(
    day1Res.status === 200 &&
      day1Json.source === 'fallback' &&
      day1Prompt.outputSchema.safeParse(day1Json.data).success,
    'day1 无 Key 保底校验失败',
  );

  const dailyRes = await generatePost(
    new Request('http://localhost/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        task: 'daily',
        payload: { date: '2026-12-08', energy: 'charge', note: '帮同事理顺了汇报结构，很有成就感', activeDays: 2 },
      }),
    }),
  );
  const dailyJson = (await dailyRes.json()) as { source: string; data: unknown };
  check(
    dailyRes.status === 200 &&
      dailyJson.source === 'fallback' &&
      dailyPrompt.outputSchema.safeParse(dailyJson.data).success,
    'daily 无 Key 保底校验失败',
  );

  const recipeRes = await generatePost(
    new Request('http://localhost/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        task: 'recipe',
        payload: {
          stage: '3',
          activeDays: 3,
          days: [
            { date: '2026-12-06', energy: 'charge', note: '整理模板很顺手' },
            { date: '2026-12-07', energy: 'drain', note: '开了一下午无效会' },
            { date: '2026-12-08', energy: 'charge', note: '给朋友改简历对方很满意' },
          ],
        },
      }),
    }),
  );
  const recipeJson = (await recipeRes.json()) as { source: string; data: unknown };
  check(
    recipeRes.status === 200 &&
      recipeJson.source === 'fallback' &&
      recipePrompt.outputSchema.safeParse(recipeJson.data).success,
    'recipe 无 Key 保底校验失败',
  );
  console.log('  ✓ /api/generate 无 Key 时 day1 / daily / recipe 全链路保底 PASS');

  // 4. 危机零出站闸（route + gateway 双层）
  const crisisRes = await generatePost(
    new Request('http://localhost/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        task: 'daily',
        payload: { date: '2026-12-08', energy: 'drain', note: '真的不想活了' },
      }),
    }),
  );
  const crisisJson = (await crisisRes.json()) as { crisis?: boolean; source?: string; card?: { title?: string } };
  check(
    crisisRes.status === 200 &&
      crisisJson.crisis === true &&
      crisisJson.source === 'crisis' &&
      Boolean(crisisJson.card?.title),
    'route 危机硬停失败',
  );

  // 4b. soft 危机同样 0 出站并返回 softNotice + 本地保底（R8-AC2）
  const softRes = await generatePost(
    new Request('http://localhost/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        task: 'daily',
        payload: { date: '2026-12-08', energy: 'drain', note: '我真的撑不下去了' },
      }),
    }),
  );
  const softJson = (await softRes.json()) as { softNotice?: string; source?: string; data?: { reply?: string } };
  check(
    softRes.status === 200 &&
      Boolean(softJson.softNotice) &&
      softJson.source === 'fallback' &&
      Boolean(softJson.data?.reply),
    `soft 危机 0 出站校验失败: ${JSON.stringify(softJson)}`,
  );

  let crisisFetchCalls = 0;
  const crisisGw = await generate({
    task: 'daily',
    promptVersion: 'test',
    system: 'sys',
    user: '我想自杀',
    schema: simpleSchema,
    configOverride: FAKE_CONFIG,
    fetchImpl: async () => {
      crisisFetchCalls += 1;
      return new Response('{}', { status: 200 });
    },
  });
  check(
    crisisGw.source === 'fallback' && crisisGw.reason === 'safety_blocked' && crisisFetchCalls === 0,
    `网关危机硬停失败: calls=${crisisFetchCalls}`,
  );
  console.log('  ✓ 危机零出站闸（入口 + 网关 0 fetch）PASS');

  // 5. 出站 PII 脱敏
  let capturedBody = '';
  const piiRes = await generate({
    task: 'daily',
    promptVersion: 'test',
    system: 'sys',
    user: '联系 13812345678 或 a@b.com 见 https://example.com',
    schema: simpleSchema,
    configOverride: FAKE_CONFIG,
    fetchImpl: async (_url, init) => {
      capturedBody = String(init?.body ?? '');
      return new Response(
        JSON.stringify({ choices: [{ message: { content: '{"reply":"ok"}' } }], usage: { prompt_tokens: 10, completion_tokens: 5 } }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    },
  });
  check(
    piiRes.source === 'model' &&
      !capturedBody.includes('13812345678') &&
      !capturedBody.includes('a@b.com') &&
      !capturedBody.includes('https://example.com') &&
      capturedBody.includes('【手机号】') &&
      capturedBody.includes('【邮箱】') &&
      capturedBody.includes('【链接】'),
    `出站 PII 脱敏未生效: ${capturedBody}`,
  );
  console.log('  ✓ 出站 PII 脱敏 PASS');

  // 6. 本地 JSON 修复
  const rep = repairJson('好的，结果如下：\n```json\n{"reply": "测试通过",}\n```\n祝好');
  check(rep.ok && (rep.value as { reply?: string }).reply === '测试通过', 'repairJson 未能修复围栏+散文+尾逗号');
  console.log('  ✓ 本地 JSON 修复 PASS');

  // 7. 重试策略：5xx 重试 1 次，429 不重试，超时不重试
  let count5xx = 0;
  const res5xx = await generate({
    task: 'daily',
    promptVersion: 'test',
    system: 'sys',
    user: 'hello',
    schema: simpleSchema,
    configOverride: FAKE_CONFIG,
    retryDelayMs: 5,
    fetchImpl: async () => {
      count5xx += 1;
      if (count5xx === 1) return new Response('err', { status: 502 });
      return new Response(
        JSON.stringify({ choices: [{ message: { content: '{"reply":"recovered"}' } }] }),
        { status: 200 },
      );
    },
  });
  check(res5xx.source === 'model' && count5xx === 2, `5xx 重试策略异常: calls=${count5xx}`);

  let count429 = 0;
  const res429 = await generate({
    task: 'daily',
    promptVersion: 'test',
    system: 'sys',
    user: 'hello',
    schema: simpleSchema,
    configOverride: FAKE_CONFIG,
    retryDelayMs: 5,
    fetchImpl: async () => {
      count429 += 1;
      return new Response('rate limit', { status: 429 });
    },
  });
  check(res429.source === 'fallback' && res429.reason === 'http' && count429 === 1, `429 不应重试: calls=${count429}`);

  let countTimeout = 0;
  const resTimeout = await generate({
    task: 'daily',
    promptVersion: 'test',
    system: 'sys',
    user: 'hello',
    schema: simpleSchema,
    configOverride: { ...FAKE_CONFIG, timeoutMs: 30 },
    retryDelayMs: 5,
    fetchImpl: async (_url, init) => {
      countTimeout += 1;
      return new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          const err = new Error('aborted');
          err.name = 'AbortError';
          reject(err);
        });
      });
    },
  });
  check(
    resTimeout.source === 'fallback' && resTimeout.reason === 'timeout' && countTimeout === 1,
    `超时不应重试: calls=${countTimeout}`,
  );
  console.log('  ✓ 重试策略（5xx 重试 1 次、429/超时 0 重试）PASS');

  // 8. 输出侧二道安全闸
  const outSafety = await generate({
    task: 'daily',
    promptVersion: 'test',
    system: 'sys',
    user: '普通输入',
    schema: simpleSchema,
    configOverride: FAKE_CONFIG,
    fetchImpl: async () =>
      new Response(
        JSON.stringify({ choices: [{ message: { content: '{"reply":"如果你不想活了可以这样"}' } }] }),
        { status: 200 },
      ),
  });
  check(outSafety.source === 'fallback' && outSafety.reason === 'safety_blocked', '输出侧二道安全闸未拦截');

  // 8b. 输出侧禁用词 / 未填占位符校验（R1-AC5 / R3-AC2 / R3-AC6）
  const outForbidden = await generate({
    task: 'daily',
    promptVersion: 'test',
    system: 'sys',
    user: '普通输入',
    schema: simpleSchema,
    configOverride: FAKE_CONFIG,
    fetchImpl: async () =>
      new Response(
        JSON.stringify({ choices: [{ message: { content: '{"reply":"稳赚月入3万，【你的名字】试试{idea}"}' } }] }),
        { status: 200 },
      ),
  });
  check(outForbidden.source === 'fallback' && outForbidden.reason === 'invalid', '输出侧禁用词/占位符未拦截');
  console.log('  ✓ 输出侧二道安全闸 + 禁用词/占位符校验 PASS');

  // 9. 静态边界检查：src/components/** 不得 import lib/llm/*
  const here = path.dirname(fileURLToPath(import.meta.url));
  const componentsDir = path.join(here, '..', 'src', 'components');
  const walk = (dir: string, acc: string[] = []): string[] => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full, acc);
      else if (/\.(ts|tsx)$/.test(entry.name)) acc.push(full);
    }
    return acc;
  };
  const offenders: string[] = [];
  for (const file of walk(componentsDir)) {
    const src = fs.readFileSync(file, 'utf8');
    if (/from\s+['"][^'"]*lib\/llm/.test(src)) {
      offenders.push(path.relative(path.join(here, '..'), file));
    }
  }
  check(offenders.length === 0, `客户端组件违规引用 lib/llm: ${offenders.join(', ')}`);
  console.log('  ✓ 客户端组件 0 引用 lib/llm/* 边界检查 PASS');

  console.log(failed ? '\nV2.1 P0-1 CHECK: FAIL' : '\nV2.1 P0-1 CHECK: PASS');
  if (failed) process.exit(1);
}

void main();
