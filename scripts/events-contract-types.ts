/**
 * 契约 §5 的三条负向类型断言（随 `pnpm ts-check` 一起跑）：
 * 漏 step / 写未定义事件名 / 往事件里塞额外字段，都必须编译失败。
 * 每条 `@ts-expect-error` 若不再报错，tsc 会把它本身报成错误——
 * 也就是说这三条防线一旦失效，CI 会先失败。
 */
import type { Envelope, FunnelEvent } from '../src/lib/events/types';

declare const envelope: Envelope;

// 1) 漏 step：chat.view 必须带 step
// @ts-expect-error 契约 §4.1：step 由事件名推导，构造时不可省略
const missingStep: FunnelEvent = { ...envelope, name: 'chat.view', is_restored: false };
void missingStep;

// 2) 未定义事件名
// @ts-expect-error 契约 §3：事件名是封闭集合，不存在 chat.abandon
const unknownName: FunnelEvent = { ...envelope, name: 'chat.abandon', step: 3 };
void unknownName;

// 3) 额外字段（最危险的一种：把用户原话塞进事件）
const withRawText: FunnelEvent = {
  ...envelope,
  name: 'chat.answer',
  step: 3,
  q_index: 0,
  answered_count: 1,
  input_mode: 'free_text',
  is_first_answer: true,
  // @ts-expect-error 契约 §4.3：任何事件都不得携带用户原话
  raw_text: '用户说过的话',
};
void withRawText;
