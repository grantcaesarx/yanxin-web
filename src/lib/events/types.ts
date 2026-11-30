/**
 * 事件 schema 的唯一真相（契约 v0.1 §5）
 *
 * 新增事件/字段只改本文件；字段白名单见契约 §4.3（永不发送清单）。
 * 结构上不允许附加快照对象：每个事件是封闭联合类型的一支，
 * 往事件里塞 `raw_text` 这类字段会直接编译失败。
 */

export const SCHEMA_VERSION = 1 as const;

/** 构建时短提交 SHA（build.sh 注入 NEXT_PUBLIC_APP_VERSION）；未注入时为 unknown，不写死 */
export const APP_VERSION = process.env.NEXT_PUBLIC_APP_VERSION || 'unknown';

export type RefBucket = 'direct' | 'search' | 'social' | 'internal' | 'unknown';
export type InputMode = 'pick' | 'free_text';
export type GenerateTrigger = 'auto' | 'manual';
export type FunnelStep = 1 | 2 | 3 | 4 | null;

/** 公共信封：所有事件都有；step 由事件名推导，不由调用方传 */
export interface Envelope {
  v: typeof SCHEMA_VERSION;
  event_id: string;
  /** 客户端时钟：只用于同一 run 内排序，不作权威时间 */
  ts_client: number;
  /** 当日轮换的随机 id（localStorage，非 cookie） */
  session: string;
  /** 一次漏斗尝试（sessionStorage，关标签页即消失） */
  run_id: string;
  step: FunnelStep;
  app_version: string;
  since_prev_ms: number | null;
}

/** 6 个漏斗事件（4 跳：落地 → 推门 → 对话 → 洞察） */
export type FunnelEvent =
  | (Envelope & { name: 'landing.view'; step: 1; ref_bucket: RefBucket })
  | (Envelope & { name: 'door.click'; step: 2 })
  | (Envelope & { name: 'chat.view'; step: 3; is_restored: boolean })
  | (Envelope & {
      name: 'chat.answer';
      step: 3;
      q_index: number;
      answered_count: number;
      input_mode: InputMode;
      is_first_answer: boolean;
    })
  | (Envelope & { name: 'chat.generate'; step: 3; answered_count: number; trigger: GenerateTrigger })
  | (Envelope & { name: 'insight.view'; step: 4; answered_count: number });

/** 敏感事件独立联合类型：默认路径无法构造（契约 D7） */
export type SensitiveEvent = Envelope & { name: 'safety.crisis'; step: null; q_index: number };

/** 信封层：与具体事件无关的部分 */
export type FunnelEnvelope = Envelope;
