import type { Answer, CategoryId, Direction, Insight } from './types';
import { detectCrisis } from './safety';

/**
 * MVP：基于用户回答做轻量关键词匹配，模板化拼接出洞察卡内容。
 * 结构刻意保留 "inputs -> insight" 的数据流，后续替换成真实 LLM 调用即可，
 * 页面与组件无需改动。
 */

function getAnswer(answers: Answer[], category: CategoryId): Answer | undefined {
  return answers.find((a) => a.category === category);
}

function hasAny(text: string, words: string[]): boolean {
  return words.some((w) => text.includes(w));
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
  const quote = cap.raw.length > 30 ? `${cap.raw.slice(0, 30)}…` : cap.raw;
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
  const quoteCap = cap.raw.length > 24 ? `${cap.raw.slice(0, 24)}…` : cap.raw;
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
  const quote = cap.raw.length > 24 ? `${cap.raw.slice(0, 24)}…` : cap.raw;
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
  const quote = interest.raw.length > 24 ? `${interest.raw.slice(0, 24)}…` : interest.raw;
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
  const isPeople = interest ? hasAny(interest.raw, ['人', '听', '整理', '连接', '撮合']) : false;
  if (!hasNetwork && !isPeople) return null;
  const quote =
    resource.raw.length > 24 ? `${resource.raw.slice(0, 24)}…` : resource.raw;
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
  const timeText = time ? (time.raw.length > 24 ? `${time.raw.slice(0, 24)}…` : time.raw) : '尽量挤出时间';
  return {
    title: '先跑一单「看得见进账」的小单子，建立正反馈',
    quote: `你希望「${goal.raw}」，而你说时间上「${timeText}」——那第一步就该是一笔能快速闭环的小生意。`,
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
  // 兜底：匹配不足时用安全通用模板补齐 3 条
  while (picked.length < 3) {
    picked.push(fallbackDirection(picked.length, answers));
  }
  return picked;
}

function fallbackDirection(index: number, answers: Answer[]): Direction {
  const cap = getAnswer(answers, 'capability');
  const exp = getAnswer(answers, 'experience');
  const anchor = cap ?? exp;
  const baseQuote =
    anchor && anchor.raw.length > 24 ? `${anchor.raw.slice(0, 24)}…` : (anchor?.raw ?? '你擅长的事');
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
      quote: `结合你的情况，最顺手的切入点永远是「已经认识你的人」，信任成本最低。`,
      logic:
        '第一单往往来自熟人转介绍。与其海量曝光，不如精准服务好一个信任圈层，让口碑自己滚动。',
      verification: '本周列出 10 个"最可能需要你帮助"的人，1 对 1 聊一次，问出他们真正的痛点。',
    },
    {
      title: '用「一周小实验」代替长期规划，先跑通最小闭环',
      quote: `方向没那么玄乎，先让「有人买」这件事发生一次，你就知道答案了。`,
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
  const exp = getAnswer(answers, 'experience');
  const interest = getAnswer(answers, 'interest');
  const goal = getAnswer(answers, 'goal');
  const time = getAnswer(answers, 'time');

  const capText = cap ? (cap.raw.length > 24 ? `${cap.raw.slice(0, 24)}…` : cap.raw) : '一些被隐藏的技能';
  const expText = exp ? (exp.raw.length > 24 ? `${exp.raw.slice(0, 24)}…` : exp.raw) : '做成了不少事情';
  const interestText = interest
    ? (interest.raw.length > 24 ? `${interest.raw.slice(0, 24)}…` : interest.raw)
    : '有自己沉浸的小世界';

  const aboutYou: string[] = [
    `你不是没有能力，而是能力太"顺手"，顺手到你自己都不当回事。比如「${capText}」——这在很多人眼里，恰恰是稀缺的。`,
    `从经历的脉络看，你更擅长「${expText}」这件事里的那种踏实感：能做成、能被看见、能帮到人。`,
    `你还保留了「${interestText}」这样让自己沉浸的兴趣。别小看它，方向往往就藏在"不需要坚持也愿意做"的事情里。`,
  ];

  const theme = goal
    ? `想要${goal.raw.length > 14 ? `${goal.raw.slice(0, 14)}…` : goal.raw}的你，其实离第一步很近`
    : '你其实离第一步很近';

  const timeText = time ? time.raw : '可以安排的时间';

  return {
    theme,
    aboutYou,
    directions: generateDirections(answers),
    firstStep: {
      action:
        '挑上面 3 个方向中你最有感觉的那个，把它对应"验证动作"里的第一件事写进日程：今天下午花 30 分钟，只做它的最小一步。',
      time: `以「${timeText}」为前提，这周的节奏定为：周一到周四各 30 分钟执行，周末 1 小时复盘数据与反馈。`,
      note: '第一步的目的不是"做到完美"，而是"让这周有人因此认识你 / 愿意回应你"。',
    },
    whyThese: [
      '三个方向都从你"已有的东西"出发，不依赖你重新学习一门新技能。',
      '每一条都自带一个"低成本验证动作"：投入小、周期短、这周就能看到真实反馈。',
      '它们互为台阶：内容带来曝光，服务带来现金流，教与撮合放大你的时间价值，可以先跑通任意一条再复利。',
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