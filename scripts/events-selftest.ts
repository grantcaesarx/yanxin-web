/**
 * 事件契约自检：pnpm test:events
 *
 * 开关是编译期常量，所以每个开关组合单独起一个进程跑
 * （scripts/events-selftest.worker.ts），断言都在 worker 里。
 */
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const worker = path.join(here, 'events-selftest.worker.ts');

const CASES: Array<{ mode: string; env: Record<string, string> }> = [
  { mode: 'closed', env: {} },
  { mode: 'open', env: { NEXT_PUBLIC_YANXIN_EVENTS: '1' } },
  {
    mode: 'sensitive',
    env: { NEXT_PUBLIC_YANXIN_EVENTS: '1', NEXT_PUBLIC_YANXIN_EVENTS_SENSITIVE: '1' },
  },
];

let failed = false;

for (const testCase of CASES) {
  const env: NodeJS.ProcessEnv = { ...process.env, NEXT_PUBLIC_APP_VERSION: 'abc1234' };
  delete env.NEXT_PUBLIC_YANXIN_EVENTS;
  delete env.NEXT_PUBLIC_YANXIN_EVENTS_SENSITIVE;
  Object.assign(env, testCase.env);

  const result = spawnSync(process.execPath, ['--import', 'tsx', worker, testCase.mode], {
    env,
    encoding: 'utf8',
  });

  const output = `${result.stdout ?? ''}${result.stderr ?? ''}`.trim();
  if (result.status === 0) {
    console.log(output);
  } else {
    failed = true;
    console.error(`[${testCase.mode}] FAILED`);
    console.error(output);
  }
}

if (failed) {
  process.exitCode = 1;
} else {
  console.log('events contract selftest: OK（closed / open / sensitive 三种开关组合）');
}
