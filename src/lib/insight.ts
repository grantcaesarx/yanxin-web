import type {
  Answer,
  CategoryId,
  DeepIdea,
  DeepIdeaCtx,
  Direction,
  Insight,
  ObstacleOption,
} from './types';

/**
 * MVP：基于用户回答做轻量关键词匹配，模板化拼接出洞察卡内容。
 * 7 类信息（能力/资源/经历/兴趣/时间/目标/自述烦恼）都会真正传入洞察卡，
 * 关键表述引用用户点选或自由输入的原话；「纠纷烦恼」场景作为每条建议的锚点反复引用。
 * 结构刻意保留 "inputs -> insight" 的数据流，后续替换成真实 LLM 调用即可。
 */

function getAnswer(answers: Answer[], category: CategoryId): Answer | undefined {
  return answers.find((a) => a.category === category);
}

function hasAny(text: string, words: string[]): boolean {
  return words.some((w) => text.includes(w));
}

/**
 * 用户没答这一类时的占位短语。占位短语不是她说过的话，
 * 因此不允许出现在「」引用里（见 stripFallbackQuote）。
 */
const FB_OPEN = '\uE000';
const FB_CLOSE = '\uE001';
const fb = (text: string) => `${FB_OPEN}${text}${FB_CLOSE}`;

/** 把「⟦占位短语⟧」的引号去掉：不是原话，就不做引用 */
function stripFallbackQuote(text: string): string {
  return text
    .replace(/「\uE000([^」]*?)\uE001」/g, '$1')
    .replace(/[\uE000\uE001]/g, '');
}

/** 截断原文生成"引用片段" */
function brief(text: string | undefined, max = 24): string {
  if (!text) return '';
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

/** 能力类 → 方向匹配 -------------------------------------------------- */

function buildContentDirection(answers: Answer[]): Omit<Direction, 'deep'> | null {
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
      '写 1 条 300 字笔记「这件事我是怎么做的」，今晚花 30 分钟发到小红书；明晚看有没有人回，回一条就够。',
  };
}

function buildServiceDirection(answers: Answer[]): Omit<Direction, 'deep'> | null {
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
      '发 1 条「我帮谁解决了什么问题」到朋友圈，今晚花 20 分钟，接 1 个低价名额；明晚看有没有人来问，来一个就够。',
  };
}

function buildTeachingDirection(answers: Answer[]): Omit<Direction, 'deep'> | null {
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
      '发 1 条「我从零做好这件事的 3 个关键步骤」到朋友圈或小群，今晚花 30 分钟，末尾问一句「有人想听我讲 30 分钟吗」；明晚看有几个人举手。',
  };
}

function buildMakingDirection(answers: Answer[]): Omit<Direction, 'deep'> | null {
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
      '做出 1 个最小样品、拍 3 张照片，今晚花 30 分钟发到朋友圈问「这个要是卖，你会买吗」；明晚看有几个人说想买。',
  };
}

function buildHookupDirection(answers: Answer[]): Omit<Direction, 'deep'> | null {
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
      '发 1 句「最近在帮人对接，你需要什么、能提供什么，私信我」到朋友圈，今晚花 20 分钟；明晚看有几个人私信你。',
  };
}

function buildPivotDirection(answers: Answer[]): Omit<Direction, 'deep'> | null {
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
  return {
    title: '先跑一单「看得见进账」的小单子，建立正反馈',
    quote: time
      ? `你希望「${brief(goal.raw, 20)}」，而你说时间上「${brief(time.raw, 26)}」——那第一步就该是一笔能快速闭环的小生意。`
      : `你希望「${brief(goal.raw, 20)}」——时间上你还没说，所以我按「每晚半小时」给你排，第一步就是一笔能快速闭环的小生意。`,
    logic:
      '对想先看到钱的你来说，方向正确不如"这个礼拜就有回音"重要。从小单起步，边做边校准，比憋大招更靠谱。',
    verification:
      '发 1 个「限量 3 单」的小服务到熟人圈，今晚花 30 分钟把价格写清楚；明晚看有没有人下单，来 1 单就够。',
  };
}

/** 方向组合 ---------------------------------------------------------- */

export type DirectionKey = 'content' | 'service' | 'teaching' | 'making' | 'hookup' | 'pivot';

/** fallback 方向分别借用哪一套深挖灵感最贴切 */
const FALLBACK_KEYS: DirectionKey[] = ['content', 'hookup', 'pivot'];

export function generateDirections(answers: Answer[]): Direction[] {
  const builders: {
    key: DirectionKey;
    build: (answers: Answer[]) => Omit<Direction, 'deep'> | null;
  }[] = [
    { key: 'content', build: buildContentDirection },
    { key: 'service', build: buildServiceDirection },
    { key: 'teaching', build: buildTeachingDirection },
    { key: 'making', build: buildMakingDirection },
    { key: 'hookup', build: buildHookupDirection },
    { key: 'pivot', build: buildPivotDirection },
  ];

  const ideal = getAnswer(answers, 'ideal');
  const idealText = brief(ideal?.raw, 26) || fb('你理想里的生活');
  const idealEcho = `这个方向，会带你一步步走近：「${idealText}」`;

  const picked: Direction[] = [];
  for (const { key, build } of builders) {
    const base = build(answers);
    if (base) {
      picked.push({
        ...base,
        // 同一句「会带你走近…」只在第 1 个方向下说一次，三处重复会读成模板
        idealEcho: picked.length === 0 ? idealEcho : undefined,
        deep: buildDeepIdeas(key, answers),
      });
      if (picked.length >= 3) break;
    }
  }
  while (picked.length < 3) {
    const base = fallbackDirection(picked.length, answers);
    picked.push({
      ...base,
      idealEcho: picked.length === 0 ? idealEcho : undefined,
      deep: buildDeepIdeas(FALLBACK_KEYS[picked.length] ?? 'content', answers),
    });
  }
  return picked.map((d) => ({
    ...d,
    quote: stripFallbackQuote(d.quote),
    logic: stripFallbackQuote(d.logic),
    verification: stripFallbackQuote(d.verification),
    idealEcho: d.idealEcho ? stripFallbackQuote(d.idealEcho) : undefined,
  }));
}

function fallbackDirection(index: number, answers: Answer[]): Omit<Direction, 'deep'> {
  const cap = getAnswer(answers, 'capability');
  const exp = getAnswer(answers, 'experience');
  const anchor = cap ?? exp;
  const baseQuote = anchor ? brief(anchor.raw, 26) : fb('你擅长的事');
  const fallbacks: Omit<Direction, 'deep'>[] = [
    {
      title: '把「你擅长的小事」做成一个可被搜索到的招牌',
      quote: `我们聊到的「${baseQuote}」值得被更多人看见——先从整理成一句话招牌开始。`,
      logic:
        '大多数人缺的不是能力，是"别人知道你行"。先把招牌立起来，需求才会找上门。',
      verification:
        '写 1 条 30 字以内的招牌（帮谁、做什么、多久），今晚花 20 分钟发到朋友圈并置顶；明晚看有没有人来问。',
    },
    {
      title: '从「你最熟的人群」里，找到第一个付费对象',
      quote: `结合你刚才说的「${baseQuote}」，最顺手的切入点永远是「已经认识你的人」，信任成本最低。`,
      logic:
        '第一单往往来自熟人转介绍。与其海量曝光，不如精准服务好一个信任圈层，让口碑自己滚动。',
      verification: '给 3 个最可能需要你帮忙的人各发一条消息，问一句「最近有什么卡住的」，今晚花 20 分钟；明晚看谁回了你。',
    },
    {
      title: '用「一周小实验」代替长期规划，先跑通最小闭环',
      quote: `方向没那么玄乎，像你说的「${baseQuote}」——先让「有人买」这件事发生一次，你就知道答案了。`,
      logic:
        'MVP 阶段不需要完美方案，一个最小动作就能同时验证需求、报价和你的执行意愿。',
      verification:
        '定下这周唯一的动作：做 1 件事、发到 1 个地方，今晚花 20 分钟；明晚看有没有人回应，有 1 条就算跑通。',
    },
  ];
  return fallbacks[index] ?? fallbacks[0];
}

/** 深挖灵感：10+ 条贴合用户处境的行动建议 ------------------------------- */

interface DeepTemplate {
  title: string;
  how: string;
  hook: string;
}

function fillVars(template: string, vars: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (match: string, key: string) => vars[key] ?? match);
}

const DEEP_TEMPLATES: Record<DirectionKey, DeepTemplate[]> = {
  content: [
    {
      title: '把「{frust8}」写成第一篇过来人的贴子',
      how: '以「{frust8}」开头，写下 800 字「我从不会到会踩过的 3 个坑」，发到小红书或公众号。',
      hook: '直戳「{frust8}」这个你正卡着的点，最容易引来共鸣，先试这一篇。',
    },
    {
      title: '把「{cap}」拆成 10 个「能教别人」的步骤',
      how: '用一晚把「{cap}」写成 10 条步骤 + 1 张流程图，再剪成 3 条短内容发出去。',
      hook: '「{cap}」是你自己的经验，讲出来不需要现学，这就是天然素材。',
    },
    {
      title: '用「{interest}」做 7 天日更实验',
      how: '每天发 1 条「{interest}」相关记录 + 1 句你的真实观点，固定时段发。',
      hook: '你能在「{interest}」上沉浸很久，把它变成输出，是最省力的坚持。',
    },
    {
      title: '把「{exp}」重讲成一篇完整复盘贴',
      how: '按时间线把「{exp}」拆成图文，结尾写「如果再让我做一次，我会…」。',
      hook: '做成过的事最有说服力，你「{exp}」的经验就是稀缺内容。',
    },
    {
      title: '收集 30 个「{frust8}」同款问题做成合集',
      how: '在评论区/私信收集 30 个相关问题，分 5 期做成答疑合集发布。',
      hook: '问题即选题，围绕「{frust8}」产生的问题，就是你的第一批真实读者。',
    },
    {
      title: '对镜讲一次「你最会的 3 件事」',
      how: '录 3 分钟视频「我最能帮别人的 3 件事」，发出来让熟人点评。',
      hook: '视频是内容分发最稳的载体，先不管好不好看，先让别人知道你行。',
    },
    {
      title: '写一篇「劝退文」反向输出专业度',
      how: '围绕「{cap}」写「不建议新手马上做 X，除非…」，把踩过的坑讲透。',
      hook: '「不建议」比「推荐」更能建立信任，你「{cap}」踩的坑越多越有说服力。',
    },
    {
      title: '把每周输出归档成「第 N 期」',
      how: '固定每周一篇，标题带「第 N 期」，形成看得见的系列感。',
      hook: '你「{time}」有限，系列化让每篇都成为上一篇的续集，越写越省力。',
    },
    {
      title: '把一次真实对话改成 Q&A 稿',
      how: '找朋友聊 30 分钟「{cap}」，把对话整理成问答形式发布。',
      hook: '对话体离读者最近，「{cap}」的门外汉问题就是最好的选题池。',
    },
    {
      title: '用「{goal}」定一个 7 天创作小目标',
      how: '目标别定「涨粉」，定「发满 7 条 + 回复所有人」。',
      hook: '你说希望「{goal}」，先让「被回应」发生一次，数据自然跟上来。',
    },
  ],
  service: [
    {
      title: '把「{cap}」写成一张「我能帮你什么」招牌',
      how: '用 200 字写清：我擅长什么、帮谁解决什么问题、结果长什么样。',
      hook: '招牌先立起来，需求才会找上门——「{cap}」变现正好从这一步开始。',
    },
    {
      title: '回访 3 位「{exp}」里的老朋友',
      how: '私信问一句「最近还有类似需求吗？需要的话我可以帮忙」。',
      hook: '你说过「{exp}」，对方记得你做成过，信任成本最低。',
    },
    {
      title: '挂 1 个「1 小时答疑」名额',
      how: '发朋友圈/社群：「本周开放 1 小时答疑，前 3 人 9.9 元试价」。',
      hook: '先让付费动作发生一次，你才知道「{time}」里的 1 小时值多少钱。',
    },
    {
      title: '用「{frust8}」开一场 30 分钟义诊',
      how: '开直播/社群答疑，主题就叫「关于「{frust8}」，我踩过的坑你别踩」。',
      hook: '「{frust8}」是你最有体感的话题，聊着聊着真实需求就冒出来了。',
    },
    {
      title: '先收成本价跑通 3 单',
      how: '前三单只收诚意价，重点记录交付过程与客户反馈。',
      hook: '完成 3 次最小交付后，你的定价和流程自然会有底气。',
    },
    {
      title: '把每次服务写成复盘日记',
      how: '交付后写 3 条：「这次哪里帮到了对方、下次怎么更好」。',
      hook: '服务过程本身就是广告，让下一位客户顺着笔记找上门。',
    },
    {
      title: '为「{cap}」做一页避坑清单当赠品',
      how: '整理 10 条「{cap}」相关的常见坑，做成一张可转发的清单。',
      hook: '赠品帮你破冰，也让人知道你在「{cap}」上是懂行的。',
    },
    {
      title: '直接摆上货架：「{cap}」我能帮你做',
      how: '在信任的群/朋友圈发：「{cap}」这件事我能帮你做，有人需要吗？先收 1 单。',
      hook: '最直接的验证：把「{cap}」摆上货架，看有没有人愿意为它付钱。',
    },
    {
      title: '记录 3 条客户原话做证言墙',
      how: '服务后请对方用一句话说「解决了什么」，截图存档。',
      hook: '别人的原话胜过你的自我描述，三句话就能撑起你的第一版名片。',
    },
    {
      title: '把「{frust8}」讲给一位「可能懂」的人听',
      how: '约一位前辈或朋友 30 分钟，只讲「{frust8}」，听完记 3 个启发。',
      hook: '把烦恼说出口，答案往往随之浮现——这也是你第一次为「自己」下单。',
    },
  ],
  teaching: [
    {
      title: '把「{cap}」压成「30 分钟学得会的一课」',
      how: '只讲一个最实用的点，录成 30 分钟可回看的语音/图文课。',
      hook: '新手不需要专家，需要「比我先走半步、讲得清楚」的你——恰是「{cap}」。',
    },
    {
      title: '开一期「{frust8}」主题的小型分享',
      how: '邀 5 个人听 30 分钟「{frust8} 这件事，我是怎么处理的」。',
      hook: '「{frust8}」是你最有体感的话题，讲起来不卡壳，听众也觉得真实。',
    },
    {
      title: '录一条 3 分钟「讲清一个点」的语音',
      how: '围绕「{cap}」录一条语音，只把一个点讲到别人能复述。',
      hook: '语音比图文更亲近，一条 3 分钟也压不垮你的「{time}」。',
    },
    {
      title: '整理「{cap}」的 10 个新手坑发成图文',
      how: '写「我学「{cap}」踩过的 10 个坑」，配一张学习路线图。',
      hook: '新手最怕踩坑，你的坑就是他们的路标——「{exp}」的价值再变现。',
    },
    {
      title: '把「{exp}」做成一次迷你案例拆解',
      how: '把「{exp}」的过程拆成「背景—动作—结果」，发一屏长图。',
      hook: '案例教学比讲理论有说服力，你亲手做过的「{exp}」就是招牌课。',
    },
    {
      title: '征集 3 个「{frust8}」同款问题直播解答',
      how: '发问卷/私信收集 3 个同款问题，开 30 分钟直播逐一解答。',
      hook: '带着真实问题开讲，比自说自话更能留住人，也帮你攒第一批学员。',
    },
    {
      title: '画一张「从 0 到 1」的路线图',
      how: '把你「{cap}」的学习路径画成 5 步地图，配简单说明。',
      hook: '「会的人不教、教的人不会」——你能从 0 学会「{cap}」，这张图就是稀缺品。',
    },
    {
      title: '找 2 个身边人免费试听并录音',
      how: '把试听过程录下来，重点记下他们问得最多的问题。',
      hook: '试听反馈是你大纲最好的地图，先小范围验证比憋大招靠谱。',
    },
    {
      title: '把输出统一标成「第 N 讲」',
      how: '语音/图文/直播都归到同一系列矩阵里，形成体系。',
      hook: '「{goal}」需要积累信任，系列化让每一讲都在为下一讲铺垫。',
    },
    {
      title: '发起 7 天陪跑小社群',
      how: '拉一个 7 天群，每天给 1 个 5 分钟任务 + 晚上统一答疑。',
      hook: '陪跑比单次课更能沉淀人和口碑；你「{time}」，5 分钟级的轻任务刚好带得动。',
    },
  ],
  making: [
    {
      title: '做 1 个「{interest}」周边样品',
      how: '基于「{interest}」做 1 个最小样品，在自然光下拍 3 张照片。',
      hook: '你「{interest}」的沉浸感就是产品雏形，先把样品握在手里。',
    },
    {
      title: '发「过程记录」问「这个值 XX 吗」',
      how: '把制作过程剪成 30 秒视频，配文「这个值多少钱？我认真问」。',
      hook: '用提问代替报价，评论区就会帮你定价，还能攒一波真实意向。',
    },
    {
      title: '把「{frust8}」做成一件具象的小物',
      how: '把「{frust8}」画/做成能摆出来的东西——明信片、装饰、手账页都行。',
      hook: '把烦恼做出来，焦虑就安放了一半——这个动作本身就很有仪式感。',
    },
    {
      title: '周末小摊 / 社群接龙预售 1 件',
      how: '带上 3 个样品去一次市集，或在社群发起接龙预售。',
      hook: '一次出摊就能测出「有没有人想要」，比在家猜测真实一百倍。',
    },
    {
      title: '做 3 个版本让朋友盲选',
      how: '同款做 3 个细节不同的版本，让 5 个朋友盲选并说理由。',
      hook: '「{time}」有限也别省掉这步，盲选反馈直接告诉你该优化哪里。',
    },
    {
      title: '给每个样品写 30 字故事文案',
      how: '每个作品配一段「为什么做它」的小故事。',
      hook: '手作卖的是故事和温度，你「{frust8}」里的情绪反而就是最好的文案。',
    },
    {
      title: '用「{time}」固定一个「手工时段」',
      how: '把 DIY 时间写进日程，和上班一样不许挪用。',
      hook: '「{time}」再碎，固定下来就能攒出作品，这就是你的产能。',
    },
    {
      title: '拍一条 30 秒制作短视频',
      how: '只拍「从 0 到成品」的加速镜头，配一句文案。',
      hook: '「过程视频」比成品图更有传播力，第一条先发出去再说。',
    },
    {
      title: '找 5 个陌生人问「你想买吗 / 出多少」',
      how: '带着样品或图文，问 5 个不认识你的人这两个问题。',
      hook: '陌生人的回答才接近真实市场，5 个样本就够你判断方向。',
    },
    {
      title: '记一笔「材料 + 工时」账',
      how: '每个样品记录成本与耗时，算出能复制的定价。',
      hook: '定价不是拍脑袋；把账算清，你的「{goal}」才有具体数字撑腰。',
    },
  ],
  hookup: [
    {
      title: '列出「{exp}」里的人脉清单',
      how: '写下 10 个「认识且靠谱」的人，标出各自的需求与能力。',
      hook: '这些人本就在你的半径里，先盘点再谈撮合，千万别浪费「{exp}」的积累。',
    },
    {
      title: '撮合第一对「A 有需求 × B 能解决」',
      how: '从清单里找一对需求互补的人，正式介绍一次。',
      hook: '第一单撮合不求收费，先把「两边都感谢你」这个机制跑起来。',
    },
    {
      title: '把「{frust8}」抛给认识的人收集解法',
      how: '在朋友圈问一句「{frust8}，有人遇到过吗」，收集真实故事。',
      hook: '「{frust8}」一旦说出口，你会发现身边就有答案渠道——这就是连接的起点。',
    },
    {
      title: '建一个「需求收集」群，先不交易',
      how: '拉一个主题群，只做两件事：大家发需求、你整理归档。',
      hook: '先做信息枢纽不做生意，群活跃起来后你的位置自然重要。',
    },
    {
      title: '复盘「{res}」里资源的真实使用率',
      how: '把你「{res}」的牌列一遍，标出哪些其实一直闲置。',
      hook: '闲置的牌才是最便宜的启动资源，盘点完你会有意外发现。',
    },
    {
      title: '写一条「我认识谁、能帮上什么」的朋友圈',
      how: '公开说「最近在撮合一些资源，需要 XX 或能提供 XX 的可以找我」。',
      hook: '信息只有流动才有价值，一句话就能让需求自己来找你。',
    },
    {
      title: '每周三做一次「牵线 1 人」实验',
      how: '每周固定介绍 1 个人给你认识的人，不问回报。',
      hook: '你「{time}」有限，把撮合做成一件固定的例行动作最靠谱。',
    },
    {
      title: '把撮合过程写成「中间人日记」',
      how: '每次牵线后用 3 句话记录「发生了什么、下次怎么改」。',
      hook: '过程记录就是你的方法论，也是以后「{goal}」谈介绍费的话术素材。',
    },
    {
      title: '采访 2 位「既缺资源也在找人」的朋友',
      how: '每人 20 分钟，只问「你现在最卡的是什么」，记下来不评判。',
      hook: '最真实的供需都在朋友身上，问出来你就有了第一批单子线索。',
    },
    {
      title: '约定介绍费前，先做 3 次免费撮合',
      how: '前 3 次不收费，专注把履约体验做漂亮。',
      hook: '信任没建立前收钱会伤关系，3 次成功案例才是你收介绍费的通行证。',
    },
  ],
  pivot: [
    {
      title: '本周目标就定「成交 1 笔小额」',
      how: '金额定在你敢承受的心理线下，先让「有人付钱」发生一次。',
      hook: '你说「{goal}」，一笔成交胜过十次犹豫，这就是最快的正反馈。',
    },
    {
      title: '用「{frust8}」定一个 7 天小实验',
      how: '把「{frust8}」拆成一个「7 天里往前挪一小步」的动作，做完就复盘。',
      hook: '「{frust8}」正是你最有动力的切口，把烦恼推进一半就是实验成果。',
    },
    {
      title: '三单式定价实验',
      how: '连做 3 笔小单，分别试 3 个价位，看哪一档最顺。',
      hook: '靠 3 个真实样本定价，远超你猜一个月——「{cap}」值得这个测试。',
    },
    {
      title: '固定每周 30 分钟复盘',
      how: '只记 3 组数：见了谁、做了啥、收到什么反馈。',
      hook: '「{time}」再满也能挤出半小时，数据会代替情绪告诉你方向。',
    },
    {
      title: '把「{goal}」拆成本周 3 个数',
      how: '例：「发 3 条内容 + 聊 5 个人 + 收 1 笔」，写下来贴墙上。',
      hook: '「{goal}」是个大词，拆成 3 个数就变成这周能做完的事。',
    },
    {
      title: '把「{time}」当冲刺期用',
      how: '集中火力 7 天，之后休息 3 天，再决定是否继续。',
      hook: '慢热的人不缺决心，缺「先全力 7 天」的时限——恰好你的「{time}」够用。',
    },
    {
      title: '每天写 1 条「今日进了一步」',
      how: '睡前 1 分钟写一句，发在只有自己可见的地方。',
      hook: '正反馈是「{goal}」路上最稀缺的燃料，先把胜利感攒起来。',
    },
    {
      title: '拆解 1 个对标者的报价单',
      how: '找一个同类小生意，算出它的定价结构与交付内容。',
      hook: '把「{interest}」的钻研劲用在拆价单上，一份就够你定价三次。',
    },
    {
      title: '让第一次成交「慢一点、深一点」',
      how: '第一位客户只收小钱，但把服务做深，请对方帮你转介绍。',
      hook: '第一单的价值不是钱，是口碑起点；做好了「{goal}」就能复制。',
    },
    {
      title: '成交后立刻记下客户 3 句原话',
      how: '在问卷或聊天里问「你觉得最值的是哪一点」，原话存档。',
      hook: '原话是后续所有文案的弹药，也是你走出「{frust8}」后最踏实的证据。',
    },
  ],
};

/** 心理 & 现实障碍池：用于「主动预判」，按 idea 序号轮换，保证 10 条覆盖两类多样障碍 */
const PSYCH_POOL = ['judged', 'shy', 'selfdoubt', 'procrastinate', 'fail', 'fear'];
const REAL_POOL = ['notime', 'noexp', 'nomoney', 'nores', 'nomentor'];

function buildDeepIdeas(key: DirectionKey, answers: Answer[]): DeepIdea[] {
  const cap = getAnswer(answers, 'capability');
  const res = getAnswer(answers, 'resource');
  const exp = getAnswer(answers, 'experience');
  const interest = getAnswer(answers, 'interest');
  const time = getAnswer(answers, 'time');
  const goal = getAnswer(answers, 'goal');
  const frust = getAnswer(answers, 'frustration');
  const ideal = getAnswer(answers, 'ideal');

  const ctx: DeepIdeaCtx = {
    cap: brief(cap?.raw, 10) || fb('你顺手的那件事'),
    res: brief(res?.raw, 10) || fb('手头已有的东西'),
    exp: brief(exp?.raw, 12) || fb('你做成过的事'),
    interest: brief(interest?.raw, 10) || fb('你沉浸的小爱好'),
    time: brief(time?.raw, 12) || fb('可以安排的时间'),
    goal: brief(goal?.raw, 12) || fb('想先跑起来'),
    frust: brief(frust?.raw, 26) || fb('那件反复想起来的小事'),
    // 深挖模板里用的是 {frust8}（8 = 第八类信息），与 {frust} 指向同一句话
    frust8: brief(frust?.raw, 26) || fb('那件反复想起来的小事'),
    ideal: brief(ideal?.raw, 16) || fb('你理想里的日子'),
  };

  return (DEEP_TEMPLATES[key] ?? []).map((t, i) => ({
    title: stripFallbackQuote(fillVars(t.title, ctx)),
    how: stripFallbackQuote(fillVars(t.how, ctx)),
    hook: stripFallbackQuote(fillVars(t.hook, ctx)),
    predicted: {
      psychId: PSYCH_POOL[i % PSYCH_POOL.length],
      realId: REAL_POOL[i % REAL_POOL.length],
    },
    ctx,
  }));
}

/* 障碍识别 + 破障 --------------------------------------------------- */

/** 全量可点选障碍（心理 6 类 + 现实 5 类） */
export const OBSTACLES: ObstacleOption[] = [
  { id: 'shy', label: '害羞', type: 'psych' },
  { id: 'fear', label: '恐惧', type: 'psych' },
  { id: 'judged', label: '怕被评价', type: 'psych' },
  { id: 'fail', label: '怕失败', type: 'psych' },
  { id: 'procrastinate', label: '拖延', type: 'psych' },
  { id: 'selfdoubt', label: '自我怀疑', type: 'psych' },
  { id: 'nores', label: '没资源', type: 'real' },
  { id: 'nomentor', label: '没人脉', type: 'real' },
  { id: 'notime', label: '没时间', type: 'real' },
  { id: 'nomoney', label: '没钱', type: 'real' },
  { id: 'noexp', label: '没经验', type: 'real' },
];

interface ObstacleTemplate {
  advice: string;
  miniStep: string;
}

const OBSTACLE_TEMPLATES: Record<string, ObstacleTemplate> = {
  shy: {
    advice:
      '害羞怕的是「被看见」，不是「做不了」。把动作改成不露脸版本：不写真名、不拍脸、不发朋友圈——先在没人认识你的角落把第一步做出去。',
    miniStep: '今天注册一个不写真名的新账号，只做「发出去」这一件事，10 分钟搞定。',
  },
  fear: {
    advice:
      '恐惧大多来自「想象失败的场面」。把最坏结果写在纸上，你大概率会发现它只是「多花半小时」而已。回到出发点：你只是想解决「{frust}」这件事，不是要赌上什么。',
    miniStep: '花 5 分钟把最坏结果写出来，再把它划掉，然后开始做第一件小事。',
  },
  judged: {
    advice:
      '怕被评价，就选一个「几乎没有熟人」的场：新平台、小群、匿名信箱都行。第一次发布唯一的任务不是「做得好」，是「让一条真实反馈回来」。',
    miniStep: '挑一个没有熟人的平台，把第一步发出去，只求 1 条真实反馈。',
  },
  fail: {
    advice:
      '把「成功」的定义换成「验证一次」：只要拿到一条真实回应，无论正负，这周都算赢。「{frust}」你已经想了很久，让它结束在「试过」上，比停在「想」上体面得多。',
    miniStep: '给自己写下本周唯一标准：拿到 1 条真实反馈，而不是「做得好」。',
  },
  procrastinate: {
    advice:
      '拖延往往不是懒，是任务太大。把动作砍到 2 分钟能完成：打开、写第一句、发出。再借「{time}」定一个固定锚点，比如每晚 21:30 只做这一下。',
    miniStep: '今晚设一个 2 分钟闹钟，只完成「打开 + 写第一句」，就收工。',
  },
  selfdoubt: {
    advice:
      '你怀疑「我行不行」，可你明明说过「{cap}」——那是你验证过的能力。别用感觉判自己，用最小实证：这周把动作做 1 次，只收集一条体外反馈，让数据替你说话。',
    miniStep: '今天把你做过的一件事写成三句话，作为「我确实行」的证据存档。',
  },
  nores: {
    advice:
      '资源不够，就把规模砍到最小：不买课、不囤料、不组队。你手里有「{cap}」这块砖，第一步只需要它，不需要别的。',
    miniStep: '清点一下身边已经在的东西，用它完成第一次尝试，一分钱不花。',
  },
  nomentor: {
    advice:
      '没人脉不是障碍，障碍是「还没把自己变成作品」。零人脉起步法：先做出一个能被看见的成果，人脉会反过来找你——从「{interest}」切入最容易。',
    miniStep: '把第一步做成「带成果的一页」，先发给自己看，再发给一个陌生人。',
  },
  notime: {
    advice:
      '你说时间上「{time}」，那就别用「抽时间」的思维，用「粘动作」：把这一步粘在每天必做的事后面（比如睡前 10 分钟、通勤路上）。2 分钟起步都算数。',
    miniStep: '把这一步挂到每天必做的动作后面，连做 3 天就算赢。',
  },
  nomoney: {
    advice:
      '没钱反而安全：这个方向从第 0 天就是零成本版本。验证从来不需要花钱，只需要「有人回应」。',
    miniStep: '今天只做零成本动作：把第一版做出来，不花一分钱，就发出去。',
  },
  noexp: {
    advice:
      '没经验 ≠ 没素材。你刚说的「{cap}」「{exp}」就是经验，只是还没被整理。第一步不是学新东西，是把已有经历「翻译」成能交付的样子。',
    miniStep: '把你做过的 1 件事，改写成一段 3 行字，作为你的「经验档案」第一页。',
  },
  custom: {
    advice:
      '「{custom}」——把它写小一点：先找出这件事里「最小的那一个卡点」，一次只解一个，剩下的交给下一步。卡点一旦小于一个动作，它就不再是障碍了。',
    miniStep: '用一句话把最大的障碍拆成最小的一个，写在手机备忘录里，今天就解它。',
  },
};

/**
 * 针对用户选中的障碍，返回一条具体可落地的破障建议。
 * 自由输入障碍走 custom 模板；建议引用用户上下文（时间/能力/烦恼场景）让动作真正贴着他走。
 */
export function resolveObstacle(idea: DeepIdea, obstacle: ObstacleOption): { advice: string; miniStep: string } {
  const tpl = OBSTACLE_TEMPLATES[obstacle.id] ?? OBSTACLE_TEMPLATES.custom;
  const vars: Record<string, string> = {
    ...idea.ctx,
    idea: idea.title,
    custom: brief(obstacle.label, 20),
  };
  return {
    advice: stripFallbackQuote(fillVars(tpl.advice, vars)),
    miniStep: stripFallbackQuote(fillVars(tpl.miniStep, vars)),
  };
}

/** 完整洞察卡 -------------------------------------------------------- */

export function createInsightFromAnswers(answers: Answer[]): Insight {
  const cap = getAnswer(answers, 'capability');
  const resource = getAnswer(answers, 'resource');
  const exp = getAnswer(answers, 'experience');
  const interest = getAnswer(answers, 'interest');
  const time = getAnswer(answers, 'time');
  const goal = getAnswer(answers, 'goal');
  const frust = getAnswer(answers, 'frustration');
  const ideal = getAnswer(answers, 'ideal');

  const capText = brief(cap?.raw, 30) || fb('一些你自己习以为常的技能');
  const expText = brief(exp?.raw, 30) || fb('做成了、也被看见过的事');
  const interestText = brief(interest?.raw, 30) || fb('有自己沉浸的小世界');
  const timeText = time?.raw ? brief(time.raw, 26) : fb('可以安排的时间');
  const resourceText = brief(resource?.raw, 26) || fb('手头还没有特别的资源');
  const goalText = brief(goal?.raw, 20) || fb('找到方向');
  const frustText = brief(frust?.raw, 32) || fb('那件反复想起来、有点烦的小事');
  const idealText = brief(ideal?.raw, 28) || fb('你理想里的生活');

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
    time && resource
      ? `时间上你说「${timeText}」，资源上「${resourceText}」——所以我挑的方向，尽量不用你额外押上太多启动成本。`
      : time
        ? `时间上你说「${timeText}」——所以我挑的方向都按这个时间量来排，不用你额外押上太多启动成本。`
        : resource
          ? `资源上「${resourceText}」——时间上你还没说，我先按每晚半小时给你排；方向尽量不用你额外押上启动成本。`
          : '时间上你还没说，我先按每晚半小时给你排；方向也尽量不用你额外押上启动成本。',
    frust
      ? `我记住了你说的「${frustText}」。方向不是让你去够很远的地方——这周，先帮你把眼前的这个结，解开一点点。`
      : '我不急着给你一个远大目标——这周，先把眼前的某个结，解开一点点就很好。',
    ideal
      ? `而往远处看，你理想里的日子是「${idealText}」。别觉得远——把「${capText}」做成一件能交付的小事，就是往那个方向推进了一天。`
      : '至于未来长什么样，你可能还没完全想清楚——没关系，从一件能交付的小事开始，方向会边走边亮。',
  ];

  const theme = goal
    ? `想要「${goalText}」的你，其实离第一步很近`
    : '你其实离第一步很近';

  return {
    theme: stripFallbackQuote(theme),
    aboutYou: aboutYou.map(stripFallbackQuote),
    twoYou: {
      now: [
        `还卡在「${frustText}」这件事上，反复想、反复放不下`,
        '想法攒了不少，落地的很少，日子好像被什么轻轻困住了',
        '你其实知道，你不该只是现在这个样子',
      ].map(stripFallbackQuote),
      future: [
        `已经把「${capText}」做成了第一件能交付给别人看的小东西`,
        '每周都收到一条真实反馈——哪怕只是一句「有用」',
        `离「${idealText}」这样的日子，真的近了一个台阶`,
      ].map(stripFallbackQuote),
    },
    directions,
    firstStep: {
      // 不再让她「挑一个」：第 1 个方向替她挑好，动词开头，给时间点 + 动作 + 发到哪 + 多久
      action: directions[0]
        ? directions[0].verification
        : '写 300 字，把你最顺手的那件事讲清楚，今晚花 20 分钟发到一个有人看的地方。',
      time: '一次做完，30 分钟以内。',
      note: '有一条真实回应，就算这一步走成了。另外两个方向留在下面，随时可以换。',
    },
    whyThese: [
      '三个方向都从你手里已有的东西出发——不用你现学一门新技能。',
      '每一个都自带一个今晚就能做完的动作：不囤货、不押注，这周就能拿到一条真实反馈。',
      frust
        ? `其中一个，直接冲着你说的「${frustText}」去——不是套话，是贴着你的日子长出来的。`
        : '其中一个，直接冲着你这周最放不下的那件事去——不是套话，是贴着你的日子长出来的。',
    ].map(stripFallbackQuote),
    createdAt: Date.now(),
  };
}