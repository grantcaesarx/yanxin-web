/**
 * 事件契约自检的 worker：每次进程只跑一种开关组合。
 * 开关是编译期常量（`process.env.NEXT_PUBLIC_*`），所以必须每个组合
 * 一个进程，不能用同一个模块实例来回切。
 *
 *   node --import tsx scripts/events-selftest.worker.ts closed|open|sensitive
 */
import assert from 'node:assert/strict';

type Mode = 'closed' | 'open' | 'sensitive';

const mode = process.argv[2] as Mode | undefined;
if (mode !== 'closed' && mode !== 'open' && mode !== 'sensitive') {
  console.error('用法：events-selftest.worker.ts closed|open|sensitive');
  process.exit(2);
}

function makeStorage(): Storage {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, String(v));
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
    clear: () => map.clear(),
    key: (i: number) => [...map.keys()][i] ?? null,
    get length() {
      return map.size;
    },
  } as unknown as Storage;
}

const local = makeStorage();
const session = makeStorage();

const fakeWindow = {
  localStorage: local,
  sessionStorage: session,
  location: { hostname: 'yanxin.test', search: '' },
  setTimeout,
  clearTimeout,
} as unknown as Window & typeof globalThis;

const fakeDocument = { referrer: '' } as unknown as Document;

Object.assign(globalThis, { window: fakeWindow, document: fakeDocument });

async function main() {
  // 伪造环境必须在 import 之前（模块在 import 时读 window / env）
  const index = await import('../src/lib/events/index');
  const funnel = await import('../src/lib/events/funnel');
  const types = await import('../src/lib/events/types');

  const received: unknown[] = [];
  index.setSink({
    send: (batch) => {
      received.push(...batch);
    },
  });

  // 关闭态：每个埋点第一行就返回，不写存储、不生成标识符
  if (mode === 'closed') {
    assert.equal(index.funnelEnabled, false, '未设 env 时漏斗应关闭');
    assert.equal(index.sensitiveEnabled, false, '未设 env 时敏感事件应关闭');
    funnel.trackLandingView();
    funnel.trackDoorClick();
    funnel.trackChatView(false);
    funnel.trackAnswerSubmit({ qIndex: 0, answeredCount: 1, inputMode: 'pick' });
    funnel.trackGenerateStart('manual', 4);
    funnel.trackInsightView(4);
    funnel.trackCrisis(0);
    assert.equal(received.length, 0, '关闭态不应发出任何事件');
    assert.equal(local.length, 0, '关闭态不应写 localStorage（无 yanxin:sid）');
    assert.equal(session.length, 0, '关闭态不应写 sessionStorage（无 yanxin:run）');
    console.log('closed: OK（0 事件、0 存储写入）');
    return;
  }

  // 打开态：漏斗开、敏感默认关
  if (mode === 'open') {
    assert.equal(index.funnelEnabled, true, 'env=1 时漏斗应打开');
    assert.equal(index.sensitiveEnabled, false, '敏感事件默认应仍然关闭');

    funnel.trackLandingView();
    funnel.trackDoorClick();
    funnel.trackChatView(true);
    funnel.trackAnswerSubmit({ qIndex: 0, answeredCount: 1, inputMode: 'free_text' });
    funnel.trackGenerateStart('manual', 4);
    funnel.trackInsightView(4);

    assert.equal(received.length, 6, '应发出 6 个漏斗事件');
    const names = received.map((e) => (e as { name: string }).name);
    assert.deepEqual(
      names,
      [
        'landing.view',
        'door.click',
        'chat.view',
        'chat.answer',
        'chat.generate',
        'insight.view',
      ],
      '事件名与顺序应与契约 §3 一致',
    );

    const steps = received.map((e) => (e as { step: number | null }).step);
    assert.deepEqual(steps, [1, 2, 3, 3, 3, 4], 'step 应由事件名推导');

    const first = received[0] as Record<string, unknown> & { name: string };
    assert.equal(first.v, types.SCHEMA_VERSION, '应带 schema 版本');
    assert.equal(first.app_version, 'abc1234', 'app_version 应取自构建期 env');
    assert.equal(typeof first.event_id, 'string', '应带 event_id');
    assert.equal(typeof first.ts_client, 'number', '应带客户端时间戳');
    assert.equal(first.ref_bucket, 'direct', '无 referrer 时应为 direct');
    assert.equal(first.since_prev_ms, null, '首事件的 since_prev_ms 应为 null');

    const sessionId = first.session as string;
    assert.match(sessionId, /^[0-9a-f]{32}$/, 'session 应为 32 位十六进制随机串');
    assert.equal(
      (received[1] as Record<string, unknown>).session,
      sessionId,
      '同一浏览器当日应复用 session',
    );
    assert.equal(
      (received[1] as Record<string, unknown>).since_prev_ms !== null,
      true,
      '第二个事件应有 since_prev_ms',
    );
    assert.equal(
      new Set(received.map((e) => (e as Record<string, unknown>).event_id)).size,
      6,
      'event_id 应唯一',
    );

    const answer = received[3] as Record<string, unknown>;
    assert.equal(answer.q_index, 0, 'chat.answer 应带题号');
    assert.equal(answer.answered_count, 1, 'chat.answer 应带已答数');
    assert.equal(answer.input_mode, 'free_text', 'chat.answer 应区分自由输入');
    assert.equal(answer.is_first_answer, true, '首题应标记 is_first_answer');
    assert.equal(
      Object.keys(answer).some((k) => /raw|text|quote|content|title/i.test(k)),
      false,
      '事件里不得出现用户内容字段',
    );

    // 危机事件：总开关打开、敏感开关未开 -> 不发
    funnel.trackCrisis(2);
    assert.equal(received.length, 6, '敏感开关未开时不应发出 safety.crisis');

    assert.equal(local.length, 1, '打开态应只写 session id 一项');
    assert.equal(session.length, 1, '打开态应只写 run id 一项');
    console.log('open: OK（6 个漏斗事件、敏感事件已关闭、仅 2 项标识符写入）');
    return;
  }

  // 敏感事件单独打开
  assert.equal(index.funnelEnabled, true, '敏感事件打开时总开关也应为开');
  assert.equal(index.sensitiveEnabled, true, '敏感开关 env=1 时应打开');
  funnel.trackCrisis(2);
  assert.equal(received.length, 1, '敏感开关打开后应发出 safety.crisis');
  const crisis = received[0] as Record<string, unknown>;
  assert.equal(crisis.name, 'safety.crisis', '事件名应为 safety.crisis');
  assert.equal(crisis.step, null, '敏感事件的 step 应为 null');
  assert.equal(crisis.q_index, 2, '敏感事件应带题号');
  assert.equal(
    Object.keys(crisis).some((k) => /raw|text|quote|keyword/i.test(k)),
    false,
    '敏感事件里不得出现危机关键词或原文',
  );
  console.log('sensitive: OK（独立开关生效，字段仅题号）');
}

main().catch((error: unknown) => {
  console.error('events selftest worker: FAILED');
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
