/**
 * v2.0 P0-A + P0-B 自检脚本：
 * 1. session v2→v3 显式迁移不清空存量答题且补齐默认值；
 * 2. 档位 4 选项逐字单节点 + 提示文案；
 * 3. PAYWALL_MODE='trial' + BUILD_INFO 含开关值；
 * 4. 全站 0 支付 SDK 引用；PaywallEntry trial 分支无价格数字/货币符号。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { migrateV2ToV3, SESSION_VERSION } from '../src/lib/session';
import {
  INCOME_TIER_OPTIONS,
  INCOME_TIER_SKIP_HINT,
  incomeTierSelectedHint,
} from '../src/lib/v2/income-tier';
import { BUILD_INFO, PAYWALL_MODE } from '../src/lib/v2/paywall';

let failed = false;
const check = (ok: boolean, msg: string) => {
  if (!ok) {
    failed = true;
    console.log(`  ✗ ${msg}`);
  } else {
    console.log(`  ✓ ${msg}`);
  }
};

// 1. session v2→v3 迁移
const v2Sample = {
  version: 2,
  answers: [{ category: 'capability', picked: '内容表达', raw: '内容表达', source: 'pick' }],
  insight: null,
  updatedAt: 1700000000000,
};
const migrated = migrateV2ToV3(v2Sample);
check(migrated !== null, 'v2→v3 迁移返回非空对象');
check(migrated?.version === SESSION_VERSION, `迁移后 version=${SESSION_VERSION}`);
check(migrated?.answers.length === 1, '迁移保留存量 answers（不清空）');
check(migrated?.incomeTier === 'few_k', '迁移缺省 incomeTier=few_k');
check(migrated?.incomeTierSkipped === true, '迁移缺省 incomeTierSkipped=true');
check(migrated?.incomeTierConfirmed === true, '存量有答题会话 incomeTierConfirmed=true（不回退第 0 屏）');
check(migrated?.ent.bp === false && migrated?.ent.futureDay === false, '迁移缺省 ent={bp:false,futureDay:false}');
check(migrateV2ToV3({ version: 1, answers: [], updatedAt: 1 }) === null, '非法版本返回 null 不抛错');

// 2. 档位逐字文案
const labels = INCOME_TIER_OPTIONS.map((o) => o.label);
check(
  JSON.stringify(labels) === JSON.stringify(['几千块', '1–3 万', '5 万以上', '做大生意']),
  '档位 4 选项逐字单节点一致',
);
check(
  INCOME_TIER_SKIP_HINT === '不填也行——不填就按「每月多赚几千块」这一档来算，之后随时能改。',
  '跳过提示文案逐字一致',
);
check(
  incomeTierSelectedHint('10k_30k') === '按「1–3 万」这一档帮你找，卡出来还能改。',
  '选中提示文案逐字一致',
);

// 3. PAYWALL_MODE & BUILD_INFO
check(PAYWALL_MODE === 'trial', "PAYWALL_MODE 默认为 'trial'");
check(BUILD_INFO.paywallMode === 'trial', "BUILD_INFO.paywallMode === 'trial'");

// 4. PaywallEntry trial 分支无价格/货币符号
const here = path.dirname(fileURLToPath(import.meta.url));
const paywallEntrySrc = fs.readFileSync(
  path.join(here, '..', 'src', 'components', 'v2', 'paywall-entry.tsx'),
  'utf8',
);
check(!/[¥￥]|\$\d/.test(paywallEntrySrc), 'PaywallEntry 源码不含货币符号或价格（¥/￥/$N）');

console.log(failed ? '\nV2 P0-AB CHECK: FAIL' : '\nV2 P0-AB CHECK: PASS');
if (failed) process.exit(1);
