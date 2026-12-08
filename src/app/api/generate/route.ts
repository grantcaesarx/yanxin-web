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
 * 统一服务端生成入口（ADR-003 D2/D3/D4 + patch v1.1 + R8-AC2）：
 * - hard 危机命中：0 出站，记 `outcome: 'crisis'`，返回 `crisis: true` + `card`；
 * - soft 危机命中：0 出站，记 `outcome: 'soft'`，返回 `softNotice` + 本地保底内容；
 * - 无 Key / 超时 / 429 / 5xx / 校验失败：静默降级返回 `200 { source: 'fallback', promptVersion, data }`。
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
  const promptVersion =
    task === 'day1'
      ? day1Prompt.PROMPT_VERSION
      : task === 'daily'
        ? dailyPrompt.PROMPT_VERSION
        : recipePrompt.PROMPT_VERSION;

  // 危机零出站闸（hard 与 soft 当次均 0 出站，R8-AC1/AC2）
  const safetyCheck = evaluateTexts(extractStrings(payload));
  if (safetyCheck.kind === 'crisis') {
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

  if (safetyCheck.softNotice) {
    console.info(
      JSON.stringify({
        task,
        model: 'none',
        promptVersion,
        ms: 0,
        inTok: 0,
        outTok: 0,
        outcome: 'soft',
        fallback: true,
      }),
    );
    const localData =
      task === 'day1'
        ? day1Prompt.fallback(payload)
        : task === 'daily'
          ? dailyPrompt.fallback(payload)
          : recipePrompt.fallback(payload);
    // soft 分支同样 0 出站（R8-AC2）
    return NextResponse.json(
      {
        source: 'fallback' as const,
        promptVersion,
        softNotice: safetyCheck.softNotice,
        data: localData,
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
    const validModel =
      result.source === 'model' && day1Prompt.citesUserInPitfalls(result.data.pitfallsSaved, payload.answers);
    const data = validModel ? result.data : day1Prompt.fallback(payload);
    return NextResponse.json(
      {
        source: validModel ? ('model' as const) : ('fallback' as const),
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
