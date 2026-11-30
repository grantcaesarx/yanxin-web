/**
 * 语义包装（契约 §3 / §5）：调用方只传业务参数，字段由 session 和运行时钟推导。
 * 每个函数的第一行都是关闭态早返回——早返回必须在取 id 之前（§5）。
 */
import { emit, emitSensitive, funnelEnabled, sensitiveEnabled } from './index';
import { getRunId, getSessionId, startRun } from './ids';
import {
  APP_VERSION,
  SCHEMA_VERSION,
  type Envelope,
  type GenerateTrigger,
  type InputMode,
  type RefBucket,
} from './types';

/** 本 run 上一个事件的内存时钟；跨刷新自然为 null */
let lastAt: number | null = null;

/**
 * 注意泛型：不写 S 的话，展开后 step 会退化成 FunnelStep 联合，
 * 赋值给 FunnelEvent 直接报错（契约 §5 已实测）。
 */
function envelope<S extends Envelope['step']>(step: S): Envelope & { step: S } {
  const now = Date.now();
  const env: Envelope = {
    v: SCHEMA_VERSION,
    event_id: crypto.randomUUID(),
    ts_client: now,
    session: getSessionId(),
    run_id: getRunId(),
    step,
    app_version: APP_VERSION,
    since_prev_ms: lastAt === null ? null : now - lastAt,
  };
  lastAt = now;
  return env as Envelope & { step: S };
}

/** 来源分桶：只取 document.referrer 的主机名，不存完整 URL、不存 query */
function refBucket(): RefBucket {
  try {
    const ref = document.referrer;
    if (!ref) return 'direct';
    const host = new URL(ref).hostname.toLowerCase();
    if (host === window.location.hostname.toLowerCase()) return 'internal';
    if (/(^|\.)(google|bing|baidu|sogou|so|sm|duckduckgo)\./.test(host)) return 'search';
    if (/(^|\.)(weibo|x|twitter|t|xiaohongshu|xhslink|zhihu|douyin|kuaishou|wechat|qq)\./.test(host)) {
      return 'social';
    }
    return 'unknown';
  } catch {
    return 'unknown';
  }
}

/** 1 · 落地页可见：每次进入落地页算一次新的漏斗尝试（D4） */
export function trackLandingView(): void {
  if (!funnelEnabled) return;
  startRun();
  lastAt = null;
  emit({ ...envelope(1), name: 'landing.view', ref_bucket: refBucket() });
}

/** 2 · 推门：点击主按钮，进入转场动画之前 */
export function trackDoorClick(): void {
  if (!funnelEnabled) return;
  emit({ ...envelope(2), name: 'door.click' });
}

/** 3 · 对话页到达（restore 判定之后） */
export function trackChatView(isRestored: boolean): void {
  if (!funnelEnabled) return;
  emit({ ...envelope(3), name: 'chat.view', is_restored: isRestored });
}

/** 3 · 提交一条回答（不携带回答内容，只带序号与方式） */
export function trackAnswerSubmit(input: {
  qIndex: number;
  answeredCount: number;
  inputMode: InputMode;
}): void {
  if (!funnelEnabled) return;
  emit({
    ...envelope(3),
    name: 'chat.answer',
    q_index: input.qIndex,
    answered_count: input.answeredCount,
    input_mode: input.inputMode,
    is_first_answer: input.qIndex === 0,
  });
}

/** 3 · 进入生成阶段 */
export function trackGenerateStart(trigger: GenerateTrigger, answeredCount: number): void {
  if (!funnelEnabled) return;
  emit({ ...envelope(3), name: 'chat.generate', answered_count: answeredCount, trigger });
}

/** 4 · 洞察卡可见（无卡的兜底分支不发） */
export function trackInsightView(answeredCount: number): void {
  if (!funnelEnabled) return;
  emit({ ...envelope(4), name: 'insight.view', answered_count: answeredCount });
}

/** ⚠️ 敏感事件：独立开关，即使总开关打开它也默认关；不与漏斗同表、不进看板 */
export function trackCrisis(qIndex: number): void {
  if (!sensitiveEnabled) return;
  emitSensitive({ ...envelope(null), name: 'safety.crisis', q_index: qIndex });
}
