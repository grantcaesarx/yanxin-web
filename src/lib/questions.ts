import type { Answer, CategoryId, Question } from './types';

/**
 * 言心的八道追问题库（v1.4 定稿题序）。
 * 原则：写卡必需的信息排前四题（能力 → 经历 → 时间 → 烦恼），后四题只做加法。
 * MVP 用 mock 题库跑通流程，后续接入真实模型时替换为 LLM 生成的追问即可。
 */
export const QUESTIONS: Question[] = [
  {
    id: 'capability',
    title: '最近半年，有没有人找你帮过一个小忙——哪怕是顺手的那种？',
    options: [
      {
        label: '内容表达',
        hint: '写作、剪辑、拍照、做海报、讲东西人人听得懂',
      },
      {
        label: '专业硬技能',
        hint: '设计、编程、财务、法律、运营、数据分析……',
      },
      {
        label: '生活经验',
        hint: '做饭、收纳、育儿、养宠物、健身、穿搭……',
      },
      {
        label: '职场积累',
        hint: '行业资源、销售谈判、项目管理、带团队的经验',
      },
    ],
    placeholder: '例如：我很会做家常菜，也擅长把复杂事情讲清楚',
  },
  {
    id: 'experience',
    title: '这两年，有哪件事你做完之后，心里是踏实的？',
    options: [
      {
        label: '把工作做出过成绩',
        hint: '项目上线、业绩达标、被看见被认可',
      },
      {
        label: '帮别人解决过实际问题',
        hint: '朋友、家人、同事真的因为你省了事',
      },
      {
        label: '从零自学掌握过新东西',
        hint: '一个人啃下来一门技能或一件事',
      },
      {
        label: '组织或带过一群人',
        hint: '办过活动、带过小团队、组过局',
      },
    ],
    placeholder: '例如：去年帮朋友公司理顺了整套小红书账号，数据翻了三倍',
  },
  {
    id: 'time',
    title: '这周你大概能挤出多少时间？按平时真实情况选就行。',
    options: [
      {
        label: '每天 1 小时左右',
        hint: '通勤、午休、睡前的时间',
      },
      {
        label: '每天 2~3 小时',
        hint: '晚上或早上有一段完整时间',
      },
      {
        label: '周末集中一天',
        hint: '平时忙，但周末能空出大半天',
      },
      {
        label: '可以投入更多',
        hint: '近一两个月时间很自由',
      },
    ],
    placeholder: '例如：工作日晚上 8 点后基本都空着',
  },
  {
    id: 'frustration',
    title:
      '最近有没有一件小事，你反复想起来、有点烦，又说不清为什么？随便说，说个大概就行。',
    why: '你愿意说出的具体场景，是让方向真正「贴着你的日子」落地的锚点，这样生成的建议才不会空泛。',
    options: [
      {
        label: '工作上：卡在一个决定，不知道该往哪走',
      },
      {
        label: '钱上面：总觉得不够踏实，心里发慌',
      },
      {
        label: '关系里：有件小事一直别扭，又说不出口',
      },
    ],
    placeholder:
      '例如：今年有个项目做完了，但没有一点成就感，我开始怀疑自己到底在职场里想要什么…',
    freeTextPrimary: true,
  },
  {
    id: 'resource',
    title: '先不算钱——你手上现在马上能用的是什么？',
    options: [
      {
        label: '时间比较弹性',
        hint: '每天都能挤出完整的一两个小时',
      },
      {
        label: '有点闲钱可以试错',
        hint: '几千到一两万，亏了也不伤筋动骨',
      },
      {
        label: '身边有人脉',
        hint: '社群、行业圈子，或已经有一些信任你的朋友',
      },
      {
        label: '目前比较空白',
        hint: '暂时没有特别的资源，但愿意从零开始',
      },
    ],
    placeholder: '例如：我下班后基本自由，朋友里有很多创业者',
  },
  {
    id: 'interest',
    title: '别人搞砸什么事的时候，你心里会冒出一句「这有什么难的」？',
    why: '你下意识觉得「不难」的事，往往是你真正擅长、却自己没当回事的地方。',
    options: [
      {
        label: '写个东西、拍条东西，半天说不明白',
        hint: '别人憋半天，你随手就能出来',
      },
      {
        label: '跟人谈事、协调关系，越弄越僵',
        hint: '你几句话就能把事捋顺',
      },
      {
        label: '做具体的东西，总做得毛毛躁躁',
        hint: '你上手就知道该从哪改',
      },
      {
        label: '账算不清、计划排不明白、一团乱',
        hint: '你看着就知道先动哪一块',
      },
    ],
    placeholder: '例如：同事写个通知改了三遍还说不清，我十分钟就写好了，一直以为这不算本事',
  },
  {
    id: 'goal',
    title: '说到钱这件事：如果它真做成了，你最先想看到的是什么？',
    options: [
      {
        label: '验证一个想法值不值得做',
        hint: '不确定能不能成，想先试试水',
      },
      {
        label: '每个月多一笔副业收入',
        hint: '先看到钱回来，有正反馈才踏实',
      },
      {
        label: '找到一个长期方向',
        hint: '不想只做一锤子，想沉淀成事业',
      },
      {
        label: '先小步跑起来',
        hint: '别想太多，先做点具体的事',
      },
    ],
    placeholder: '例如：先验证我的想法有没有人买单，再考虑要不要全职',
  },
  {
    id: 'ideal',
    title:
      '最后一题，往远了看：你理想的生活，长什么样？不用想得太宏大——越具体越好，比如周末的一个上午。',
    why: '它是一束坐标光。之后每一条建议，都会帮你确认：「这是不是通往你想要日子的那一步」。',
    options: [
      {
        label: '有自己说了算的时间，靠本事吃饭',
      },
      {
        label: '每月有稳定进账，不再为钱心慌',
      },
      {
        label: '被同频的人认可，做的事真的有用',
      },
      {
        label: '说不上来，但肯定不是现在这样',
      },
    ],
    placeholder:
      '例如：早上不用被闹钟追，醒来先下楼买杯豆浆，白天做自己擅长的事，晚上和喜欢的人散步…',
    freeTextPrimary: true,
  },
];

export const TOTAL_STEPS = QUESTIONS.length;

/**
 * 生成门槛：能力 + 经历 + 时间 + 烦恼四类齐全。
 * 判定对象是类目（Set），不是答案数量——写成 answers.length >= 4 会在调序后错位。
 */
export const REQUIRED_CATEGORIES: readonly CategoryId[] = [
  'capability',
  'experience',
  'time',
  'frustration',
];

export function hasRequiredCategories(answers: Answer[]): boolean {
  const got = new Set(answers.map((a) => a.category));
  return REQUIRED_CATEGORIES.every((c) => got.has(c));
}

/**
 * 「这周就做这一件」的时长档位（R4-AC5-6）：
 * 第 3 题（时间）的选择决定 N——每天 1 小时左右 → 30；每天 2~3 小时 → 45；
 * 周末集中一天 → 60；可以投入更多 → 45；自由输入/缺失 → 30。
 */
export const DURATION_BY_TIME: ReadonlyArray<{ match: string; minutes: number }> = [
  { match: '周末集中一天', minutes: 60 },
  { match: '每天 2~3 小时', minutes: 45 },
  { match: '可以投入更多', minutes: 45 },
  { match: '每天 1 小时左右', minutes: 30 },
];

export function durationForAnswer(answers: Answer[]): number {
  const time = answers.find((a) => a.category === 'time');
  if (!time) return 30;
  const hit = DURATION_BY_TIME.find((d) => time.picked.includes(d.match) || time.raw.includes(d.match));
  return hit?.minutes ?? 30;
}
