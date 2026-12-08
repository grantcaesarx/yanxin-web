import { NextResponse } from 'next/server';
import { isLlmConfigured } from '@/lib/llm/env';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * 模型网关健康检查（ADR-003 D1）：
 * 仅返回 configured | fallback_only，绝不泄露任何密钥或配置详情。
 */
export async function GET() {
  return NextResponse.json(
    {
      llm: isLlmConfigured() ? 'configured' : 'fallback_only',
    },
    { status: 200 },
  );
}
