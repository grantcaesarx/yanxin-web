/**
 * 两条会话回归的真实浏览器证据（Chrome CDP，无第三方依赖）：
 * 1) 旧版 answers/insight key → /chat 不白屏、能迁移；
 * 2) crisis 写入后刷新 /chat 仍在 crisis 态（不追问）；
 * 3) 四类答齐刷新后「生成我的洞察卡」入口仍在（#21）。
 *
 * 前置：pnpm build；本脚本自己起 dist/server.js（端口 5199）。
 * 用法：pnpm test:e2e-session
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';

const PORT = 5199;
const DEBUG_PORT = Number(process.env.CDP_PORT ?? 9222);
const BASE = `http://127.0.0.1:${PORT}`;
const profile = '/tmp/yanxin-e2e-profile';
fs.rmSync(profile, { recursive: true, force: true });

let failed = false;
const results = [];
const check = (ok, msg) => {
  results.push(`${ok ? 'PASS' : 'FAIL'} ${msg}`);
  if (!ok) failed = true;
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitFor(fn, timeout = 15000) {
  const t0 = Date.now();
  for (;;) {
    try {
      const v = await fn();
      if (v) return v;
    } catch {
      /* retry */
    }
    if (Date.now() - t0 > timeout) throw new Error('waitFor timeout');
    await sleep(200);
  }
}

const server = spawn('node', ['dist/server.js'], {
  env: { ...process.env, PORT: String(PORT), COZE_PROJECT_ENV: 'PROD' },
  stdio: 'ignore',
});

const chrome = spawn(
  'google-chrome',
  [
    '--headless=new',
    '--no-sandbox',
    '--disable-gpu',
    '--disable-dev-shm-usage',
    `--remote-debugging-port=${DEBUG_PORT}`,
    `--user-data-dir=${profile}`,
    'about:blank',
  ],
  { stdio: 'ignore' },
);

class CDP {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
      }
    });
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expression) {
    const r = await this.send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.text);
    return r.result.value;
  }
  async goto(url) {
    await this.send('Page.navigate', { url });
    await waitFor(async () => (await this.eval('document.readyState')) === 'complete');
    await sleep(2200); // 等 React effect / 750ms 提问 / 950ms 判定
  }
}

const run = async () => {
  await waitFor(async () => (await fetch(`${BASE}/`)).ok);
  await waitFor(async () => (await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/version`)).ok);
  const target = await (
    await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/new?about:blank`, { method: 'PUT' })
  ).json();
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => {
    ws.addEventListener('open', res);
    ws.addEventListener('error', rej);
  });
  const cdp = new CDP(ws);
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');

  const twoAnswers = [
    { category: 'capability', picked: '内容表达', raw: '内容表达', source: 'pick' },
    { category: 'experience', picked: '把工作做出过成绩', raw: '把工作做出过成绩', source: 'pick' },
  ];
  const fourAnswers = [
    ...twoAnswers,
    { category: 'time', picked: '每天 1 小时左右', raw: '每天 1 小时左右', source: 'pick' },
    { category: 'frustration', picked: '工作上：卡在一个决定，不知道该往哪走', raw: '工作上：卡在一个决定，不知道该往哪走', source: 'pick' },
  ];

  // 0) 主链路实时推进：第 1 题点选 → 第 2 题出现，答案记成 capability
  await cdp.goto(`${BASE}/`);
  await cdp.eval('localStorage.clear()');
  await cdp.goto(`${BASE}/chat`);
  const clicked = await cdp.eval(`(() => {
    const btn = [...document.querySelectorAll('button')].find((b) => b.innerText.includes('内容表达'));
    if (!btn) return false;
    btn.click();
    return true;
  })()`);
  await sleep(1800);
  const body0 = await cdp.eval('document.body.innerText');
  const firstcat = await cdp.eval(`(() => {
    const raw = localStorage.getItem('yanxin:session');
    if (!raw) return null;
    const s = JSON.parse(raw);
    return s.answers?.[0]?.category ?? null;
  })()`);
  check(clicked, '主链路：第 1 题选项卡可点');
  check(body0.includes('这两年，有哪件事你做完之后'), '主链路：答完第 1 题显示第 2 题（经历），不跳题');
  check(firstcat === 'capability', `主链路：第 1 答记为 capability（实际 ${firstcat}）`);

  // 0c) typing 窗口点重新开始：在途 reveal 必须被清掉，屏上只有一组欢迎＋Q0
  await cdp.goto(`${BASE}/`);
  await cdp.eval('localStorage.clear()');
  await cdp.goto(`${BASE}/chat`);
  await cdp.eval(`(() => {
    const btn = [...document.querySelectorAll('button')].find((b) => b.innerText.includes('内容表达'));
    if (btn) btn.click();
    return !!btn;
  })()`);
  await sleep(150); // 仍在 950ms 判定窗口内
  await cdp.eval(`(() => {
    const btn = [...document.querySelectorAll('button')].find((b) => b.getAttribute('aria-label') === '重新开始');
    if (btn) btn.click();
    return !!btn;
  })()`);
  await sleep(2600);
  const bodyT = await cdp.eval('document.body.innerText');
  const welcomeT = (bodyT.match(/嗨，我是言心/g) ?? []).length;
  check(welcomeT === 1, `F2：typing 窗口 restart 后只有一组欢迎语（实际 ${welcomeT}）`);
  check(bodyT.includes('最近半年，有没有人找你帮过一个小忙'), 'F2：typing 窗口 restart 后停在 Q0');
  check(!bodyT.includes('这两年，有哪件事你做完之后'), 'F2：在途 reveal 已清掉，没有 Q1');
  // 再答一次：重置后的第一答必须是 capability，且只有 1 条
  await cdp.eval(`(() => {
    const btn = [...document.querySelectorAll('button')].find((b) => b.innerText.includes('内容表达'));
    if (btn) btn.click();
    return !!btn;
  })()`);
  await sleep(1800);
  const afterT = await cdp.eval(`(() => {
    const raw = localStorage.getItem('yanxin:session');
    if (!raw) return null;
    const s = JSON.parse(raw);
    return JSON.stringify({ n: s.answers?.length, cat: s.answers?.[0]?.category });
  })()`);
  const T = JSON.parse(afterT ?? '{}');
  check(T.n === 1 && T.cat === 'capability', `F2：重置后首答重新记为 capability 且只有 1 条（实际 ${afterT}）`);
  // 连点两次：仍只有一组欢迎＋Q0
  await cdp.eval(`(() => {
    const btn = [...document.querySelectorAll('button')].find((b) => b.getAttribute('aria-label') === '重新开始');
    if (btn) { btn.click(); btn.click(); }
    return !!btn;
  })()`);
  await sleep(2400);
  const bodyD = await cdp.eval('document.body.innerText');
  const welcomeD = (bodyD.match(/嗨，我是言心/g) ?? []).length;
  const q0D = (bodyD.match(/最近半年，有没有人找你帮过一个小忙/g) ?? []).length;
  check(welcomeD === 1 && q0D === 1, `F2：连点两次只有一组欢迎＋Q0（welcome=${welcomeD}, q0=${q0D}）`);

  // 0b) 重新开始：留在 /chat 回第 1 题，不导航到 /
  await cdp.eval(`(() => {
    const btn = [...document.querySelectorAll('button')].find((b) => b.getAttribute('aria-label') === '重新开始');
    if (btn) btn.click();
    return !!btn;
  })()`);
  await sleep(2000);
  const path0 = await cdp.eval('location.pathname');
  const body0b = await cdp.eval('document.body.innerText');
  const store0b = await cdp.eval(`localStorage.getItem('yanxin:session')`);
  check(path0 === '/chat', `#19：重新开始后仍在 /chat（实际 ${path0}）`);
  check(body0b.includes('最近半年，有没有人找你帮过一个小忙'), '#19：重新开始后回到第 1 题');
  check(store0b === null, '#19：重新开始会清空会话');

  // 1) 旧版 key → 迁移不白屏
  await cdp.goto(`${BASE}/`);
  await cdp.eval('localStorage.clear()');
  await cdp.eval(`localStorage.setItem('yanxin:answers', ${JSON.stringify(JSON.stringify(twoAnswers))})`);
  await cdp.goto(`${BASE}/chat`);
  const bodyA = await cdp.eval('document.body.innerText');
  const storeA = await cdp.eval(`JSON.stringify({
    session: !!localStorage.getItem('yanxin:session'),
    legacyAnswers: localStorage.getItem('yanxin:answers'),
    legacyInsight: localStorage.getItem('yanxin:insight')
  })`);
  const A = JSON.parse(storeA);
  check(bodyA.includes('这周你大概能挤出多少时间'), '迁移：/chat 不白屏，停在第 3 题（时间）');
  check(!bodyA.includes('Application error') && !bodyA.includes('Maximum call stack'), '迁移：无报错页/栈溢出');
  check(A.session === true, '迁移：已写入 yanxin:session');
  check(A.legacyAnswers === null && A.legacyInsight === null, '迁移：旧 key 已清掉');

  // 2) crisis 持久化
  await cdp.goto(`${BASE}/`);
  await cdp.eval('localStorage.clear()');
  await cdp.eval(
    `localStorage.setItem('yanxin:session', ${JSON.stringify(
      JSON.stringify({ version: 3, answers: twoAnswers, insight: null, crisis: true, updatedAt: Date.now() }),
    )})`,
  );
  await cdp.goto(`${BASE}/chat`);
  const bodyB = await cdp.eval('document.body.innerText');
  check(bodyB.includes('先停一下'), 'crisis：刷新后仍在危机转介态');
  check(!bodyB.includes('这周你大概能挤出多少时间'), 'crisis：不再追问下一题');
  check(!bodyB.includes('生成我的洞察卡'), 'crisis：没有生成入口');

  // 3) #21 四类答齐刷新，CTA 还在
  await cdp.goto(`${BASE}/`);
  await cdp.eval('localStorage.clear()');
  await cdp.eval(
    `localStorage.setItem('yanxin:session', ${JSON.stringify(
      JSON.stringify({ version: 3, answers: fourAnswers, insight: null, crisis: false, updatedAt: Date.now() }),
    )})`,
  );
  await cdp.goto(`${BASE}/chat`);
  const bodyC = await cdp.eval('document.body.innerText');
  check(bodyC.includes('生成我的洞察卡'), '#21：四类答齐刷新后生成入口仍在');
  check(bodyC.includes('已可出卡'), '进度文案：已可出卡 · 还剩 N 题');

  ws.close();
};

try {
  await run();
} catch (e) {
  check(false, `E2E 异常：${e.message}`);
  server.kill();
} finally {
  server.kill();
  chrome.kill();
}

console.log(results.join('\n'));
console.log(failed ? '\nE2E-SESSION: FAIL' : '\nE2E-SESSION: PASS');
process.exit(failed ? 1 : 0);
