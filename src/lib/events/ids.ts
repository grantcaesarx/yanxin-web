/**
 * 标识符（契约 D4）
 *
 * - session：16 字节随机值，localStorage['yanxin:sid']，按自然日自动作废旧值
 * - run_id：一次漏斗尝试，sessionStorage['yanxin:run']，关标签页即消失
 *
 * 只在开关打开时被调用（调用方在读取 id 之前已早返回），
 * 所以关闭态不会产生任何新的标识符或存储写入。
 * 两者都是不透明随机串：不含时间、不含设备、不含用户信息，也不随请求头发送。
 */

const SID_KEY = 'yanxin:sid';
const RUN_KEY = 'yanxin:run';

/** 16 字节随机 → 32 位十六进制 */
function randomHex(): string {
  const buf = new Uint8Array(16);
  crypto.getRandomValues(buf);
  return Array.from(buf, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** 本地自然日（跟随用户时区，不用 UTC，避免跨时区在半夜换人） */
function localDay(): string {
  const now = new Date();
  return `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
}

/** 当日 session id：跨天自动重生成，且不读旧值以外的任何信息 */
export function getSessionId(): string {
  try {
    const raw = window.localStorage.getItem(SID_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { id?: string; day?: string };
      if (typeof parsed.id === 'string' && parsed.id.length > 0 && parsed.day === localDay()) {
        return parsed.id;
      }
    }
    const id = randomHex();
    window.localStorage.setItem(SID_KEY, JSON.stringify({ id, day: localDay() }));
    return id;
  } catch {
    /* 隐私模式：本 run 用内存值，不落盘 */
    return randomHex();
  }
}

/** 当前 run id；没有则新建 */
export function getRunId(): string {
  try {
    const existing = window.sessionStorage.getItem(RUN_KEY);
    if (existing) return existing;
    const id = randomHex();
    window.sessionStorage.setItem(RUN_KEY, id);
    return id;
  } catch {
    return randomHex();
  }
}

/** 开始新的一次漏斗尝试（重新落地页 / 重新开始时调用） */
export function startRun(): string {
  const id = randomHex();
  try {
    window.sessionStorage.setItem(RUN_KEY, id);
  } catch {
    /* 静默失败 */
  }
  return id;
}
