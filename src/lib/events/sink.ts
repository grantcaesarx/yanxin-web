/**
 * 发送层（契约 D6）：v1 只有 NullSink，不预埋 /api/events。
 *
 * 打开开关时（100 用户后）按契约 §6.2：本文件新增 HttpSink，
 * 同时新增 src/app/api/events/route.ts，再把 index.ts 的初始 sink 换掉。
 * 调用点与组件一行不改。
 */
import type { FunnelEvent, SensitiveEvent } from './types';

/** 上送的事件：漏斗事件或敏感事件 */
export type WireEvent = FunnelEvent | SensitiveEvent;

export interface Sink {
  send(events: WireEvent[]): void;
}

/** v1 唯一实现：什么都不做（零请求、零存储、零第三方依赖） */
export class NullSink implements Sink {
  send(): void {
    /* v1 不采集：故意留空 */
  }
}
