/**
 * R15 分流题的真实浏览器证据（Chrome CDP，无第三方依赖）：
 * 1) 纯点选会话在出卡口出现 1 次分流题，连点「生成」不重复；
 * 2) 答分流题不写 answers[]，只写 session.routing，随后 950ms 进 generating 并出卡；
 * 3) 答过之后刷新不问第二次；含自由输入的会话 0 次。
 *
 * 前置：pnpm build；本脚本自己起 dist/server.js（端口 5198）。
 * 用法：pnpm test:e2e-routing
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';

const PORT = 5198;
const DEBUG_PORT = Number(process.env.CDP_PORT ?? 9222);
const BASE = `http://127.0.0.1:${PORT}`;
const profile = '/tmp/yanxin-e2e-routing-profile';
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


const pickAnswers = [
  { category: 'capability', picked: '内容表达', raw: '内容表达', source: 'pick' },
  { category: 'experience', picked: '帮别人解决过实际问题', raw: '帮别人解决过实际问题', source: 'pick' },
  { category: 'time', picked: '每天 1 小时左右', raw: '每天 1 小时左右', source: 'pick' },
  { category: 'frustration', picked: '钱上面：总觉得不够踏实，心里发慌', raw: '钱上面：总觉得不够踏实，心里发慌', source: 'pick' },
  { category: 'resource', picked: '身边有人脉', raw: '身边有人脉', source: 'pick' },
  { category: 'interest', picked: '写东西和表达', raw: '写东西和表达', source: 'pick' },
  { category: 'goal', picked: '每个月多一笔副业收入', raw: '每个月多一笔副业收入', source: 'pick' },
  { category: 'ideal', picked: '每月有稳定进账，不再为钱心慌', raw: '每月有稳定进账，不再为钱心慌', source: 'pick' },
];

const freeAnswers = [
  { category: 'capability', picked: '我很会做家常菜', raw: '我很会做家常菜，也擅长把复杂的事情讲清楚', source: 'free_text' },
  { category: 'experience', picked: '理顺账号', raw: '去年帮朋友公司理顺了整套账号，数据翻了三倍', source: 'free_text' },
  { category: 'time', picked: '晚上有空', raw: '工作日晚上八点后基本都空着', source: 'free_text' },
  { category: 'frustration', picked: '没成就感', raw: '项目做完了却没有成就感，我开始怀疑自己想要什么', source: 'free_text' },
  { category: 'resource', picked: '时间自由', raw: '下班后时间自由，朋友里有很多创业者', source: 'free_text' },
  { category: 'interest', picked: '找好物', raw: '刷收藏夹能逛一晚上，特别会找小众好物', source: 'free_text' },
  { category: 'goal', picked: '验证想法', raw: '先验证我的想法有没有人买单，再考虑要不要全职', source: 'free_text' },
  { category: 'ideal', picked: '做擅长的事', raw: '白天做自己擅长的事，晚上和喜欢的人散步', source: 'free_text' },
];

const seed = async (cdp, answers) => {
  await cdp.goto(`${BASE}/`);
  await cdp.eval('localStorage.clear()');
  await cdp.eval(
    `localStorage.setItem('yanxin:session', ${JSON.stringify(
      JSON.stringify({ version: 3, answers, insight: null, crisis: false, routing: null, updatedAt: Date.now() }),
    )})`,
  );
  await cdp.goto(`${BASE}/chat`);
  await sleep(2600); // 收尾话术 1500ms → 出卡口
};

const count = (text, needle) => (text.match(new RegExp(needle, 'g')) ?? []).length;
const storage = (cdp) =>
  cdp.eval(`(() => { const r = localStorage.getItem('yanxin:session'); if (!r) return null; const s = JSON.parse(r); return JSON.stringify({ n: s.answers?.length, routing: s.routing ?? null, insight: !!s.insight }); })()`);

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

  // 1) 纯点选：出卡口出现 1 次分流题（AC1/AC5）
  await seed(cdp, pickAnswers);
  let body = await cdp.eval('document.body.innerText');
  check(count(body, '这一版，你更想先要哪一种？') === 1, `AC1：纯点选会话分流题出现 1 次（实际 ${count(body, '这一版，你更想先要哪一种？')}）`);
  check(body.includes('先快速变现') && body.includes('先攒作品和经验'), 'AC5：两个选项文案逐字出现');
  check(!body.includes('第 9 题') && !body.includes('还剩 0 题'), 'AC5：无「第 9 题」、不出题号进度');

  // 2) 连点生成：仍只出现 1 次
  await cdp.eval(`(() => {
    const btn = [...document.querySelectorAll('button')].find((b) => b.innerText.includes('生成我的洞察卡'));
    if (btn) { btn.click(); btn.click(); }
    return !!btn;
  })()`);
  await sleep(600);
  body = await cdp.eval('document.body.innerText');
  check(count(body, '这一版，你更想先要哪一种？') === 1, 'AC1：连点「生成」仍只有 1 次分流题');

  // 3) 答分流题前后 answers[] 长度不变
  const before = JSON.parse((await storage(cdp)) ?? '{}');
  check(before.n === 8, `AC3：答分流题前 answers 长度 8（实际 ${before.n}）`);
  const clicked = await cdp.eval(`(() => {
    const btn = [...document.querySelectorAll('button')].find((b) => b.innerText.trim() === '先快速变现');
    if (!btn) return false;
    btn.click();
    return true;
  })()`);
  check(clicked, 'AC1：分流题选项可点');
  await sleep(1600);
  const generating = await cdp.eval(`!!document.querySelector('[role="status"]')`);
  check(generating, 'AC1：答完两选一后 950ms 窗口内进入 generating 过渡态');
  await sleep(4600);
  const after = JSON.parse((await storage(cdp)) ?? '{}');
  const path = await cdp.eval('location.pathname');
  check(after.n === 8, `AC3：答分流题后 answers 长度仍 8（实际 ${after.n}）`);
  check(after.routing === 'money', `R15.4：session.routing 写成 money（实际 ${after.routing}）`);
  check(path === '/insight', `AC1：答完分流题后离开 /chat 出卡（实际 ${path}）`);

  // 4) 刷新 /chat 不再问第二次，且方向结果与未刷新一致（AC4）
  const keysOf = (cdp) =>
    cdp.eval(`(() => { const r = localStorage.getItem('yanxin:session'); if (!r) return ''; const s = JSON.parse(r); return (s.insight?.directions ?? []).map((d) => d.key).join('>'); })()`);
  const keysBefore = await keysOf(cdp);
  await cdp.goto(`${BASE}/chat`);
  await sleep(7000);
  body = await cdp.eval('document.body.innerText');
  check(count(body, '这一版，你更想先要哪一种？') === 0, 'AC4：答过之后刷新不再问第二次');
  const keysAfter = await keysOf(cdp);
  check(keysBefore === keysAfter && keysBefore !== '', `AC4：刷新前后方向一致（前 ${keysBefore} / 后 ${keysAfter}）`);

  // 5) 含自由输入：0 次（AC2）
  await seed(cdp, freeAnswers);
  await sleep(2600);
  body = await cdp.eval('document.body.innerText');
  check(count(body, '这一版，你更想先要哪一种？') === 0, `AC2：自由输入会话分流题 0 次（实际 ${count(body, '这一版，你更想先要哪一种？')}）`);
  const freeStore = JSON.parse((await storage(cdp)) ?? '{}');
  check(freeStore.routing === null, 'AC2：自由输入会话不写 routing');

  // 6) F1 回归：1.5s 自动生成窗口内手动点「生成我的洞察卡」，分流题不能被定时器顶掉
  await cdp.goto(`${BASE}/chat`);
  await cdp.eval(`localStorage.setItem('yanxin:session', ${JSON.stringify(
    JSON.stringify({ version: 2, answers: pickAnswers, updatedAt: Date.now() }),
  )})`);
  await cdp.goto(`${BASE}/chat`);
  await sleep(300);
  const earlyClick = await cdp.eval(`(() => {
    const btn = [...document.querySelectorAll('button')].find((b) => b.innerText.includes('生成我的洞察卡'));
    if (!btn) return false;
    btn.click();
    return true;
  })()`);
  check(earlyClick, 'F1 回归：1.5s 窗口内点到「生成我的洞察卡」');
  await sleep(2200);
  body = await cdp.eval('document.body.innerText');
  const f1Path = await cdp.eval('location.pathname');
  const f1Store = JSON.parse((await storage(cdp)) ?? '{}');
  check(count(body, '这一版，你更想先要哪一种？') === 1, `F1 回归：定时器触发后分流题仍在（实际 ${count(body, '这一版，你更想先要哪一种？')}）`);
  check(f1Path === '/chat', `F1 回归：未跳走 /insight（实际 ${f1Path}）`);
  check(f1Store.n === 8, `F1 回归：answers 长度仍 8（实际 ${f1Store.n}）`);

  // 7) P0 回归：从空会话真实逐题点选（含第 4 题 freeTextPrimary 点预设短语并点发送），走通分流题
  await cdp.eval(`localStorage.clear()`);
  await cdp.goto(`${BASE}/chat`);
  await sleep(1100);
  const realClicks = [
    { label: '内容表达' },
    { label: '把工作做出过成绩' },
    { label: '每天 1 小时左右' },
    { label: '工作上：卡在一个决定，不知道该往哪走', send: true },
    { label: '目前比较空白' },
    { label: '写东西和表达' },
    { label: '每个月多一笔副业收入' },
    { label: '有自己说了算的时间，靠本事吃饭', send: true },
  ];
  let clickedAll = true;
  for (const step of realClicks) {
    const ok = await cdp.eval(`(() => {
      const btn = [...document.querySelectorAll('button')].find((b) => b.innerText.includes(${JSON.stringify(step.label)}));
      if (!btn) return false;
      btn.click();
      return true;
    })()`);
    if (!ok) {
      clickedAll = false;
      break;
    }
    if (step.send) {
      await sleep(100);
      const sent = await cdp.eval(`(() => {
        const sendBtn = document.querySelector('button[aria-label="发送"]');
        if (!sendBtn || sendBtn.disabled) return false;
        sendBtn.click();
        return true;
      })()`);
      if (!sent) {
        clickedAll = false;
        break;
      }
    }
    await sleep(1150);
  }
  check(clickedAll, 'P0 回归：8 题真实点选（含第 4 题预设短语发送）全部完成');
  const q4Source = await cdp.eval(`(() => {
    const s = JSON.parse(localStorage.getItem('yanxin:session') || '{}');
    return s.answers?.[3]?.source ?? null;
  })()`);
  check(q4Source === 'pick', `P0 回归：第 4 题预设短语提交后 source 为 pick（实际 ${q4Source}）`);
  await sleep(1900);
  body = await cdp.eval('document.body.innerText');
  check(count(body, '这一版，你更想先要哪一种？') === 1, `P0 回归：真实纯点选链路出卡口弹出分流题（实际 ${count(body, '这一版，你更想先要哪一种？')}）`);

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
console.log(failed ? '\nE2E-ROUTING: FAIL' : '\nE2E-ROUTING: PASS');
process.exit(failed ? 1 : 0);
