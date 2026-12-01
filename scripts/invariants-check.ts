/**
 * 三条不变式实跑（#20）：直接驱动生产状态机 chatReducer，不另写一套逻辑。
 * 用法：pnpm tsx scripts/invariants-check.ts
 */
import { QUESTIONS, TOTAL_STEPS } from '../src/lib/questions';
import { EMPTY_STATE, chatReducer, resetUid } from '../src/lib/chat-reducer';
import type { ChatState } from '../src/lib/chat-reducer';
import type { Answer } from '../src/lib/types';

let failed = false;
const check = (ok: boolean, msg: string) => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${msg}`);
  if (!ok) failed = true;
};

const lastQuestion = (s: ChatState) =>
  [...s.messages].reverse().find((m) => m.role === 'ai' && m.kind === 'question');

const run = () => {
  resetUid();
  let s: ChatState = chatReducer(EMPTY_STATE, { type: 'welcome' });
  s = chatReducer(s, { type: 'reveal', next: QUESTIONS[0] });

  const displayed: string[] = [];
  const recorded: string[] = [];

  for (let i = 0; i < TOTAL_STEPS; i += 1) {
    const q = lastQuestion(s);
    const qid = q && q.kind === 'question' ? q.question.id : null;
    displayed.push(String(qid));
    // 模拟 hook：正在答的那题下标 = answered.length
    const answer: Answer = {
      category: QUESTIONS[s.answered.length].id,
      picked: 'x',
      raw: '这是一段用于不变式校验的自由输入',
      source: 'free_text',
    };
    recorded.push(answer.category);
    s = chatReducer(s, { type: 'user-answer', answer, text: answer.raw });
    if (s.answered.length !== i + 1) {
      check(false, `一次回答应只推进一题：第 ${i + 1} 次后 answered=${s.answered.length}`);
    }
    if (i + 1 < TOTAL_STEPS) {
      s = chatReducer(s, { type: 'reveal', next: QUESTIONS[s.answered.length] });
    }
  }

  // 不变式 1：显示的第 n 题 id == 该次 Answer.category
  const mismatch = displayed.findIndex((id, i) => id !== recorded[i]);
  check(mismatch < 0, `不变式 1：显示题序与记录类目逐项对齐${mismatch >= 0 ? `（第 ${mismatch + 1} 项 ${displayed[mismatch]} vs ${recorded[mismatch]}）` : ''}`);

  // 不变式 2：8 题按 能力→经历→时间→烦恼→资源→兴趣→目标→理想
  const expected = QUESTIONS.map((q) => q.id);
  check(
    displayed.join(',') === expected.join(','),
    `不变式 2：题序 = ${displayed.join('→')}`,
  );

  // 不变式 3：刷新后停在未答的那题，不重问
  for (const k of [1, 2, 3, 4, 5, 7]) {
    const answers = QUESTIONS.slice(0, k).map<Answer>((q) => ({
      category: q.id,
      picked: 'x',
      raw: '这是一段用于不变式校验的自由输入',
      source: 'free_text',
    }));
    let r: ChatState = chatReducer(EMPTY_STATE, { type: 'restore', answers, crisis: false });
    r = chatReducer(r, { type: 'reveal', next: QUESTIONS[r.answered.length] });
    const q = lastQuestion(r);
    const qid = q && q.kind === 'question' ? q.question.id : null;
    check(qid === QUESTIONS[k].id, `不变式 3：答 ${k} 题刷新后显示 ${qid}（期望 ${QUESTIONS[k].id}，不是重问 ${QUESTIONS[k - 1].id}）`);
  }
};

run();

// #21：4 答刷新后产出卡仍在（CTA 不消失）
const four = QUESTIONS.slice(0, 4).map<Answer>((q) => ({
  category: q.id,
  picked: 'x',
  raw: '这是一段用于不变式校验的自由输入',
  source: 'free_text',
}));
const restored4 = chatReducer(EMPTY_STATE, { type: 'restore', answers: four, crisis: false });
const hasProduce = restored4.messages.some((m) => m.role === 'ai' && m.kind === 'produce');
check(hasProduce, '#21：四类答齐刷新后存在产出卡消息');
check(restored4.produced === true, '#21：restored.produced === true');

// AC9/AC10：crisis 会话恢复直接进 crisis，不追问
const crisisState = chatReducer(EMPTY_STATE, {
  type: 'restore',
  answers: four,
  crisis: true,
});
check(crisisState.phase === 'crisis', 'AC9：restore 见 crisis 标记直接进 crisis 态');
check(!crisisState.messages.some((m) => m.role === 'ai' && m.kind === 'question'), 'AC9：crisis 态不带追问');

// #20：状态里不再有 nextIdx
check(!('nextIdx' in (restored4 as unknown as Record<string, unknown>)), '#20：ChatState 无 nextIdx 字段');

console.log(failed ? '\nINVARIANTS: FAIL' : '\nINVARIANTS: 3/3 PASS');
if (failed) process.exit(1);
