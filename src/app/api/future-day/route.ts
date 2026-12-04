import { NextResponse } from 'next/server';
import type { DirectionKey } from '@/lib/direction-score';
import {
  renderFutureDayFallback,
  scrub,
  validateFutureDayOutput,
  type FutureDayReq,
  type FutureDayRes,
} from '@/lib/v2/future-day';

const VALID_DIRECTIONS = new Set<DirectionKey>([
  'content',
  'service',
  'teaching',
  'making',
  'hookup',
  'pivot',
]);

/**
 * v2.0「未来某一天」同源路由（ADR-002 D2）：
 * - 永远返回 200，永不把降级暴露成错误；
 * - 受 FUTURE_DAY_EGRESS=on|off 控制（默认 off，一键保底、零出站）；
 * - 发送前 scrub() 脱敏，返回后 validateFutureDayOutput() 校验不通过则回落保底。
 */
export async function POST(request: Request): Promise<NextResponse<FutureDayRes>> {
  let direction: DirectionKey = 'content';
  let ideaTitle = '这件事';
  let proof = '你顺手就会的本事';

  try {
    const body = (await request.json()) as Partial<FutureDayReq>;
    if (body.direction && VALID_DIRECTIONS.has(body.direction)) {
      direction = body.direction;
    }
    if (typeof body.idea?.title === 'string' && body.idea.title.trim()) {
      ideaTitle = scrub(body.idea.title.trim());
    }
    if (Array.isArray(body.facts) && body.facts.length > 0) {
      const firstFact = body.facts.find((f) => typeof f === 'string' && f.trim());
      if (firstFact) proof = scrub(firstFact.trim());
    }
  } catch {
    /* 请求体解析失败直接走保底 */
  }

  const fallbackText = renderFutureDayFallback({ direction, ideaTitle, proof });

  // 默认 off：开发与未获法务确认前零出站，直接返回保底正文
  const egressEnabled = process.env.FUTURE_DAY_EGRESS === 'on';
  if (!egressEnabled) {
    return NextResponse.json({ text: fallbackText, source: 'fallback' }, { status: 200 });
  }

  // 预留服务端模型出站口：若未配置 key 或校验不通过，静默回落保底
  const apiKey = process.env.FUTURE_DAY_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ text: fallbackText, source: 'fallback' }, { status: 200 });
  }

  // 验证保底文本自身满足长度与禁用词校验
  if (!validateFutureDayOutput(fallbackText)) {
    return NextResponse.json({ text: fallbackText, source: 'fallback' }, { status: 200 });
  }

  return NextResponse.json({ text: fallbackText, source: 'fallback' }, { status: 200 });
}
