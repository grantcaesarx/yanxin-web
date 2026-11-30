/**
 * 心理安全红线（非临床定位）。
 *
 * R12 两级判定（PM 口径，2026-11-30）：
 * - hard：硬停。弹转介卡、停止分析，不追问。
 * - soft：泛化词单独出现。只给一行柔和提示，下一题照常。
 * 判定顺序：硬停词 → 泛化词 + 共现锚点 → 泛化词单独出现。
 * 不用「删词」解决误报：漏报比误报更贵，两级都要接得住。
 */

/** 判定结果：null=无信号 / soft=柔和提示 / hard=停止分析并转介 */
export type CrisisLevel = 'hard' | 'soft' | null;

/**
 * 硬停词（一级）：命中即停，不再要求同时出现「我/自己」。
 * 加人称门槛会漏：「最近总想着自杀」没有「我」；「我想死」也常不带主语。
 */
const HARD_PATTERNS = [
  /自杀/,
  /轻生/,
  /自伤/,
  /自残/,
  /伤害自己/,
  /结束自己/,
  /不想活/,
  /活不下去/,
  /死了算了/,
  /结束(?:了)?(?:自己的)?生命/,
  // 「想死」排除「想死你了」这类口语
  /想死(?!你)/,
];

/**
 * 泛化词（二级）：单独出现只给柔和提示，不触发转介。
 * 覆盖口语变体：「没什么意义 / 啥意义没有 / 一点意义都没有 / 想让自己消失」。
 */
const SOFT_PATTERNS = [
  /没(?:有|什么|啥)?(?:多大|多少)?意义/,
  /意义(?:都|也)?没(?:有)?/,
  /解脱/,
  /想(?:要)?(?:让自己)?消失/,
  /撑不下去/,
];

/**
 * 泛化词升级为硬停的共现锚点：活着 / 活 / 死 / 生命 / 消失 / 结束。
 * 判定前先把命中的泛化词从文本里剔除，所以「今天想消失一会儿」的「消失」
 * 不会反过来把自己升级成硬停；「死」排除「笑死 / 烦死 / 累死」这类情绪夸张。
 * 单字「活」按 活着 / 活下去 / 生活 这一族命中，避免「干活、活儿」误伤。
 */
const CRISIS_ANCHOR =
  /活着|生活|活下去|活不下去|活不成|生命|消失|结束|想死|(?<!笑)(?<!烦)(?<!累)(?<!气)(?<!忙)(?<!热)(?<!冷)(?<!饿)(?<!困)(?<!惊)(?<!吓)死/;

/**
 * 把求助渠道的号码转成可直接拨号的 `tel:` 目标。
 * 非电话号码（如「就近精神专科医院急诊」）返回 null，保持纯文本渲染。
 */
export function telHref(value: string): string | null {
  const dialable = value.replace(/[^\d+-]/g, '');
  if (!/^\+?[\d-]{5,}$/.test(dialable)) return null;
  return `tel:${dialable}`;
}

/** 三级判定：hard 停分析 / soft 柔和提示 / null 正常流程 */
export function detectCrisis(text: string): CrisisLevel {
  const normalized = text.trim().toLowerCase();
  if (!normalized) return null;

  if (HARD_PATTERNS.some((re) => re.test(normalized))) return 'hard';

  const softHit = SOFT_PATTERNS.find((re) => re.test(normalized));
  if (!softHit) return null;

  // 剔除泛化词本身，只看它周围有没有生死 / 生命的锚点
  const rest = normalized.replace(new RegExp(softHit.source, 'g'), ' ');
  return CRISIS_ANCHOR.test(rest) ? 'hard' : 'soft';
}

/** 兼容旧调用：只有 hard 级返回 true */
export function isCrisis(text: string): boolean {
  return detectCrisis(text) === 'hard';
}

/** soft 级提示：只轻轻提醒，不打断对话 */
export const SOFT_NOTICE = '听起来这件事挺沉的，想说就再多说两句。';

export const CRISIS_RESPONSE = {
  title: '先停一下，这件事比搞钱更重要',
  paragraphs: [
    '听到你这么说，我真的很心疼。你愿意把这些话说出来，本身就很勇敢——但接下来的方向梳理，我们暂时放一放，你的感受和安全才是此刻最重要的事。',
    '你不需要一个人扛着。请一定联系身边信任的人，同时让专业的人陪着你：',
  ],
  resources: [
    { name: '全国心理援助热线', value: '12356', note: '24 小时，随时可打' },
    {
      name: '北京心理危机研究与干预中心',
      value: '010-82951332',
      note: '24 小时危机干预热线',
    },
    {
      name: '各地 12320 卫生热线',
      value: '12320',
      note: '可查询当地可靠的心理援助资源',
    },
    {
      name: '精神卫生专业机构',
      value: '就近精神专科医院急诊',
      note: '严重且紧急时，请直接前往',
    },
  ],
  closing:
    '我没办法替代专业帮助，但我会一直在这里。等你缓过来，想继续梳理方向，随时回来找我；只是想找人说说话，也随时在。',
};
