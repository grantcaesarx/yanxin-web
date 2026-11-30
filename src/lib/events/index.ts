/**
 * 唯一出口（契约 §5）：emit() / emitSensitive()。
 *
 * 组件永远不直接调用 sink，也不传自由字段；只经 funnel.ts 的语义函数。
 * 关闭态第一行就返回：不分配、不读存储、不发请求（D5 编译期开关 + 单分支早返回）。
 */
import type { FunnelEvent, SensitiveEvent } from './types';
import { NullSink, type Sink } from './sink';

const ENABLED = process.env.NEXT_PUBLIC_YANXIN_EVENTS === '1';
const SENSITIVE_ENABLED = ENABLED && process.env.NEXT_PUBLIC_YANXIN_EVENTS_SENSITIVE === '1';

/** 打开开关时唯一需要改的一行：new HttpSink('/api/events') */
let sink: Sink = new NullSink();

export const funnelEnabled: boolean = ENABLED;
export const sensitiveEnabled: boolean = SENSITIVE_ENABLED;

export function emit(event: FunnelEvent): void {
  if (!ENABLED) return;
  sink.send([event]);
}

export function emitSensitive(event: SensitiveEvent): void {
  if (!SENSITIVE_ENABLED) return;
  sink.send([event]);
}

/**
 * v1 生产路径固定 NullSink；这个入口只给发起端自检脚本注入观察用 sink，
 * 不改生产行为（打开开关仍按 §6.2 直接换上面那行初始值）。
 */
export function setSink(next: Sink): void {
  sink = next;
}
