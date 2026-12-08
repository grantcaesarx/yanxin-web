import { NextResponse } from 'next/server';
import { isLlmConfigured, LLM_ENV_DIAGNOSTICS } from '@/lib/llm/env';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * 模型网关健康检查（ADR-003 D1 + patch v1.1 §1）：
 * 仅返回配置态与变量名级可观测字段，绝不泄露任何密钥或配置值。
 */
export async function GET() {
  return NextResponse.json(
    {
      llm: isLlmConfigured() ? 'configured' : 'fallback_only',
      missing: LLM_ENV_DIAGNOSTICS.missing,
      resolvedFrom: LLM_ENV_DIAGNOSTICS.resolvedFrom,
      conflict: LLM_ENV_DIAGNOSTICS.conflict,
    },
    { status: 200 },
  );
}
