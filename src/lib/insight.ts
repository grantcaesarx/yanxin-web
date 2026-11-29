import type { Answer, CategoryId, Direction, Insight } from './types';
import { detectCrisis } from './safety';

/**
 * MVP：基于用户回答做轻量关键词匹配，模板化拼接出洞察卡内容。
 * 6 类信息（能力/资源/经历/兴趣/时间/目标）都会真正传入洞察卡，
 * 关键表述引用用户点选或自由输入的原话。
 * 结构刻意保留 "inputs -> insight" 的数据流，后续替换成真实 LLM 调用即可。
 */

function getAnswer(answers: Answer[], category: CategoryId): Answer | undefined {
  return answers.find((a) => a.category === category);
}

function hasAny(text: string, words: string[]): boolean {
  return words.some((w) => text.includes(w));
}

/** 截断原文生成"引用片段" */
function brief(text: string | undefined, max = 24): string {
  if (!text) return '';
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

/** 能力类 → 方向匹配 -------------------------------------------------- */

function buildContentDirection(answers: Answer[]): Direction | null {
  const cap = getAnswer(answers, 'capability');
  if (!cap) return null;
  const isContent = hasAny(cap.raw, [
    '写',
    '剪',
    '拍照',
    '摄',
    '海报',
    '设计',
    '内容',
    '讲',
    '表达',
    '菜',
    '烘焙',
    '收纳',
  ]);
  if (!isContent) return null;
  const quote = brief(cap.raw, 30);
  return {
    title: '把「你会的那件事」做成每周更新的内容资产',
    quote: `你提到「${quote}」——这正是别人愿意关注、甚至付费的起点。`,
    logic:
      '内容方向不靠囤货、不靠启动资金，最稳妥的验证方式是用你已有的技能持续输出，让需求自己找上门。',
    verification:
      '这周发布 3 条"你最擅长的事怎么做"的干货笔记（小红书/朋友圈均可），记录每条的数据，找出最有共鸣的那条。',
  };
}

function buildServiceDirection(answers: Answer[]): Direction | null {
  const cap = getAnswer(answers, 'capability');
  const exp = getAnswer(answers, 'experience');
  if (!cap || !exp) return null;
  const canServe = hasAny(exp.raw, [
    '帮',
    '解决',
    '朋友',
    '客户',
    '带动',
    '数据',
    '完成',
    '成绩',
    '上线',
  ]);
  if (!canServe) return null;
  const quoteCap = brief(cap.raw, 26);
  return {
    title: '把「你的能力 + 做成过的事」打包成 1 对 1 轻服务',
    quote: `你说「${quoteCap}」，而且你确实把这件事做成过——这就是最有说服力的案例。`,
    logic:
      '服务型副业起步最快：不需要产品、不需要库存，你卖的是"你已经验证过的结果"，定价从结果出发。',
    verification:
      '写一条"我帮谁解决了什么问题、结果如何"的经验帖，公开接 1 个付费咨询名额（可以低门槛起步），把完整过程记录下来。',
  };
}

function buildTeachingDirection(answers: Answer[]): Direction | null {
  const cap = getAnswer(answers, 'capability');
  const goal = getAnswer(answers, 'goal');
  if (!cap) return null;
  const canTeach =
    goal !== undefined || hasAny(cap.raw, ['讲', '教', '带', '整理', '清楚', '复杂']);
  if (!canTeach) return null;
  const quote = brief(cap.raw, 26);
  return {
    title: '把「你走过的弯路」做成一套小班/付费练手课',
    quote: `你对「${quote}」这件事有真实的体感，而"从 0 到 1 自己趟过来的人"恰恰是新手最愿意付费的人。`,
    logic:
      '你的经验就是稀缺教材。教别人不需要你是行业专家，只需要你比对方多走半步，且讲得清楚。',
    verification:
      '本周做一次 30 分钟的免费分享（朋友圈/小社群），讲"我从零做好这件事的 5 个关键步骤"，收集反馈后开一期付费小班。',
  };
}

function buildMakingDirection(answers: Answer[]): Direction | null {
  const interest = getAnswer(answers, 'interest');
  if (!interest) return null;
  const isMaking = hasAny(interest.raw, [
    '动手',
    '烘焙',
    '手工',
    '改造',
    '设计',
    '做东西',
    '好物',
    '收藏',
  ]);
  if (!isMaking) return null;
  const quote = brief(interest.raw, 26);
  return {
    title: '把你的「小收藏/小手艺」变成有人愿意带回家的小作品',
    quote: `你说自己在「${quote}」上能不知不觉投入很久——这种沉浸感就是产品的雏形。`,
    logic:
      '小而美的手作/精选类产品，验证成本极低：一次小批量、一个小摊位或一篇图文就能试出真需求。',
    verification:
      '本周做出 1 个"最小样品"，发 1 条图文问朋友圈/社群"如果有人愿意付 XX 元，举手"，攒够 5 个真实意向再动手量产。',
  };
}

function buildHookupDirection(answers: Answer[]): Direction | null {
  const resource = getAnswer(answers, 'resource');
  const interest = getAnswer(answers, 'interest');
  if (!resource) return null;
  const hasNetwork = hasAny(resource.raw, ['人脉', '圈子', '朋友', '社群', '创业者']);
  const isPeople = interest
    ? hasAny(interest.raw, ['人', '听', '整理', '连接', '撮合'])
    : false;
  if (!hasNetwork && !isPeople) return null;
  const quote = brief(resource.raw, 26);
  return {
    title: '把你连接到的资源，做成「需求撮合」的信息服务',
    quote: `你说「${quote}」——你手里握着别人够不着的连接点。`,
    logic:
      '撮合生意的本质是信息差：你认识对的人、了解真实需求，就能把"两边都在找人"变成"你中间牵线"的现金流。',
    verification:
      '本周列出 3 组"朋友 A 有需求、朋友 B 恰好能解决"的组合，主动撮合一次并收取合理介绍费（或事先谈好比例），把流程跑通。',
  };
}

function buildPivotDirection(answers: Answer[]): Direction | null {
  const goal = getAnswer(answers, 'goal');
  const time = getAnswer(answers, 'time');
  if (!goal) return null;
  const wantsIncome = hasAny(goal.raw, [
    '副业',
    '收入',
    '赚钱',
    '进账',
    '报价',
    '付费',
    '买单',
  ]);
  const hasBudget = time
    ? hasAny(time.raw, ['更多', '自由', '2~3', '大半天'])
    : false;
  if (!wantsIncome && !hasBudget) return null;
  const timeText = time ? brief(time.raw, 26) : '尽量挤出时间';
  return {
    title: '先跑一单「看得见进账」的小单子，建立正反馈',
    quote: `你希望「${brief(goal.raw, 20)}」，而你说时间上「${timeText}」——那第一步就该是一笔能快速闭环的小生意。`,
    logic:
      '对想先看到钱的你来说，方向正确不如"这个礼拜就有回音"重要。从小单起步，边做边校准，比憋大招更靠谱。',
    verification:
      '本周在熟人圈发布 1 个"限量 3 单"的服务/商品（价格不超过心理预期），成交后立刻复盘报价与交付流程，下一周提价 20%。',
  };
}

/** 方向组合 ---------------------------------------------------------- */

export function generateDirections(answers: Answer[]): Direction[] {
  const builders = [
    buildContentDirection,
    buildServiceDirection,
    buildTeachingDirection,
    buildMakingDirection,
    buildHookupDirection,
    buildPivotDirection,
  ];
  const picked: Direction[] = [];
  for (const builder of builders) {
    const d = builder(answers);
    if (d) picked.push(d);
    if (picked.length >= 3) break;
  }
  while (picked.length < 3) {
    picked.push(fallbackDirection(picked.length, answers));
  }
  return picked;
}

function fallbackDirection(index: number, answers: Answer[]): Direction {
  const cap = getAnswer(answers, 'capability');
  const exp = getAnswer(answers, 'experience');
  const anchor = cap ?? exp;
  const baseQuote = anchor ? brief(anchor.raw, 26) : '你擅长的事';
  const fallbacks: Direction[] = [
    {
      title: '把「你擅长的小事」做成一个可被搜索到的招牌',
      quote: `我们聊到的「${baseQuote}」值得被更多人看见——先从整理成一句话招牌开始。`,
      logic:
        '大多数人缺的不是能力，是"别人知道你行"。先把招牌立起来，需求才会找上门。',
      verification:
        '本周写一条 30 字内的个人招牌（例如：帮上班族 1 小时做出 3 道家常菜），发到朋友圈并置顶，收集 5 条真实反馈。',
    },
    {
      title: '从「你最熟的人群」里，找到第一个付费对象',
      quote: `结合你刚才说的「${baseQuote}」，最顺手的切入点永远是「已经认识你的人」，信任成本最低。`,
      logic:
        '第一单往往来自熟人转介绍。与其海量曝光，不如精准服务好一个信任圈层，让口碑自己滚动。',
      verification: '本周列出 10 个"最可能需要你帮助"的人，1 对 1 聊一次，问出他们真正的痛点。',
    },
    {
      title: '用「一周小实验」代替长期规划，先跑通最小闭环',
      quote: `方向没那么玄乎，像你说的「${baseQuote}」——先让「有人买」这件事发生一次，你就知道答案了。`,
      logic:
        'MVP 阶段不需要完美方案，一个最小动作就能同时验证需求、报价和你的执行意愿。',
      verification:
        '本周设定一个"周一发布、周日复盘"的小实验（发帖/摆摊/拉群都可以），以"是否有人愿意付费"为唯一成功标准。',
    },
  ];
  return fallbacks[index] ?? fallbacks[0];
}

/** 完整洞察卡 -------------------------------------------------------- */

export function generateInsight(answers: Answer[]): Insight {
  const cap = getAnswer(answers, 'capability');
  const resource = getAnswer(answers, 'resource');
  const exp = getAnswer(answers, 'experience');
  const interest = getAnswer(answers, 'interest');
  const time = getAnswer(answers, 'time');
  const goal = getAnswer(answers, 'goal');

  const capText = brief(cap?.raw, 30) || '一些你自己习以为常的技能';
  const expText = brief(exp?.raw, 30) || '做成了、也被看见过的事';
  const interestText = brief(interest?.raw, 30) || '有自己沉浸的小世界';
  const timeText = time?.raw || '可以安排的时间';
  const resourceText = brief(resource?.raw, 26) || '手头还没有特别的资源';
  const goalText = brief(goal?.raw, 20) || '找到方向';

  const directions = generateDirections(answers);

  const aboutYou: string[] = [
    cap
      ? `你不是没有能力，而是能力太「顺手」，顺手到你自己都不当回事。比如「${capText}」——这在很多人眼里，恰恰是稀缺的。`
      : '你不是没有能力，只是还没人帮你把「你会的东西」翻译成别人愿意付费的语言。',
    exp
      ? `从经历的脉络看，你做了「${expText}」这样的事，而且是有结果、被看见的——这正是可以借力的杠杆。`
      : '从经历的脉络看，你一直在认真做事，只是还没有人帮你把「做过的事」变成「可以讲的案例」。',
    interest
      ? `你还保留了「${interestText}」这样的兴趣。别小看它，方向往往就藏在「不坚持也愿意做」的事情里。`
      : '你还保留着自己的兴趣小火苗。别小看它，方向往往藏在「不需要坚持也愿意做」的事里。',
    `时间上你说「${timeText}」，资源上「${resourceText}」——所以我挑的方向，尽量不用你额外押上太多启动成本。`,
  ];

  const theme = goal
    ? `想要「${goalText}」的你，其实离第一步很近`
    : '你其实离第一步很近';

  return {
    theme,
    aboutYou,
    directions,
    firstStep: {
      action: directions[0]
        ? `从三个方向里挑一个你最有感觉的「${brief(directions[0].title, 18)}」，把它配套的验证动作定为本周目标：${directions[0].verification}`
        : '挑一个最有感觉的方向，从它的「低成本验证」动作开始。',
      time: `按你说的「${timeText}」来排：周一到周四每天 30 分钟推进，周末 1 小时复盘数据与真实反馈。`,
      note: `你希望「${goalText}」，所以这周唯一的标准是：让「有人愿意回应 / 付费」发生一次。真的发生了，再谈坚持。`,
    },
    whyThese: [
      `三个方向都从你「说起话来眼睛会亮」的那部分出发：你提到「${interestText}」——不用你现学一门新技能。`,
      `它们都自带一个能直接做的「低成本验证」动作：不囤货、不押注，这周就能拿到真实反馈。`,
      `你提到资源上「${resourceText}」——所以三个方向都以「你手里已有的东西」为起点，几乎不需要额外启动资金。`,
    ],
    createdAt: Date.now(),
  };
}

/** 供对话页判断是否应该转介（复用入口） */
export { detectCrisis };

/** 供给页面使用的统一产出入口（mock；后续换成真实模型调用） */
export function createInsightFromAnswers(answers: Answer[]): Insight {
  return generateInsight(answers);
}