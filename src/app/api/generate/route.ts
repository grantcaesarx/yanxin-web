import { NextResponse } from 'next/server';
import { z } from 'zod';
import { generate } from '@/lib/llm/gateway';
import * as day1Prompt from '@/lib/llm/prompts/day1';
import * as dailyPrompt from '@/lib/llm/prompts/daily';
import * as recipePrompt from '@/lib/llm/prompts/recipe';
import { evaluateTexts, extractStrings } from '@/lib/safety/evaluate';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const requestEnvelopeSchema = z.discriminatedUnion('task', [
  z.object({ task: z.literal('day1'), payload: day1Prompt.inputSchema }),
  z.object({ task: z.literal('daily'), payload: dailyPrompt.inputSchema }),
  z.object({ task: z.literal('recipe'), payload: recipePrompt.inputSchema }),
]);

/**
 * 统一服务端生成入口（ADR-003 D2/D3/D4 + patch v1.1 §2/§5）：
 * - POST { task: 'day1' | 'daily' | 'recipe', payload }
 * - 400 仅用于请求体本身非法；
 * - 危机命中：0 出站，单独记 `outcome: 'crisis'`，返回 `crisis: true` + `card`；
 * - 无 Key / 超时 / 429 / 5xx / 校验失败：静默降级返回 200 `{ source: 'fallback', promptVersion, data }`；
 * - 出站 PII 脱敏统一在 `gateway.ts` 单点执行，避免双重脱敏。
 */
export async function POST(request: Request) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 });
  }

  const parsed = requestEnvelopeSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid_request' }, { status: 400 });
  }

  const { task, payload } = parsed.data;

  // 危机零出站闸：任意字段命中 hard，不发起任何出站请求，单独计 outcome='crisis'
  const safetyCheck = evaluateTexts(extractStrings(payload));
  if (safetyCheck.kind === 'crisis') {
    const promptVersion =
      task === 'day1'
        ? day1Prompt.PROMPT_VERSION
        : task === 'daily'
          ? dailyPrompt.PROMPT_VERSION
          : recipePrompt.PROMPT_VERSION;
    console.info(
      JSON.stringify({
        task,
        model: 'none',
        promptVersion,
        ms: 0,
        inTok: 0,
        outTok: 0,
        outcome: 'crisis',
        fallback: false,
      }),
    );
    // crisis 分支不含 fetch（ADR-003 D4 红线）
    return NextResponse.json(
      {
        source: 'crisis' as const,
        promptVersion,
        crisis: true,
        card: safetyCheck.card,
        data: null,
      },
      { status: 200 },
    );
  }

  if (task === 'day1') {
    const { system, user } = day1Prompt.build(payload);
    const result = await generate({
      task: 'day1',
      promptVersion: day1Prompt.PROMPT_VERSION,
      system,
      user,
      schema: day1Prompt.outputSchema,
      maxTokens: day1Prompt.MAX_TOKENS,
      temperature: day1Prompt.TEMPERATURE,
    });
    const data = result.source === 'model' ? result.data : day1Prompt.fallback(payload);
    return NextResponse.json(
      {
        source: result.source,
        promptVersion: day1Prompt.PROMPT_VERSION,
        data,
      },
      { status: 200 },
    );
  }

  if (task === 'daily') {
    const { system, user } = dailyPrompt.build(payload);
    const result = await generate({
      task: 'daily',
      promptVersion: dailyPrompt.PROMPT_VERSION,
      system,
      user,
      schema: dailyPrompt.outputSchema,
      maxTokens: dailyPrompt.MAX_TOKENS,
      temperature: dailyPrompt.TEMPERATURE,
    });
    const data = result.source === 'model' ? result.data : dailyPrompt.fallback(payload);
    return NextResponse.json(
      {
        source: result.source,
        promptVersion: dailyPrompt.PROMPT_VERSION,
        data,
      },
      { status: 200 },
    );
  }

  const { system, user } = recipePrompt.build(payload);
  const result = await generate({
    task: 'recipe',
    promptVersion: recipePrompt.PROMPT_VERSION,
    system,
    user,
    schema: recipePrompt.outputSchema,
    maxTokens: recipePrompt.MAX_TOKENS,
    temperature: recipePrompt.TEMPERATURE,
  });
  const data = result.source === 'model' ? result.data : recipePrompt.fallback(payload);
  return NextResponse.json(
    {
      source: result.source,
      promptVersion: recipePrompt.PROMPT_VERSION,
      data,
    },
    { status: 200 },
  );
}
