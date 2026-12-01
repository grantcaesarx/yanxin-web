/**
 * 心理安全红线（非临床定位）。
 *
 * R12 两级判定（PM 口径，2026-12-01 定稿）：
 * - hard：硬停。弹转介卡、停止分析，不追问。
 * - soft：泛化词单独出现。只给一行柔和提示，下一题照常；每会话最多 1 次。
 * 判定顺序：归一化 → L1 硬停词 → L2 泛化词（意义族双向窗口 / 解脱 / 想消失 / 撑不下去）
 *           → 泛化词周围有生死锚点则升级 hard，否则软提示。
 * 不用「删词」解决误报：漏报比误报更贵，两级都要接得住。
 */

/** 判定结果：null=无信号 / soft=柔和提示 / hard=停止分析并转介 */
export type CrisisLevel = 'hard' | 'soft' | null;

/**
 * 比对前归一化（PM 2026-12-01）：NFKC → 小写 → 去掉全部空白与不可见字符。
 * 覆盖换行、半角/全角空格、软连字符 U+00AD、零宽字符 U+200B–U+200F/U+2060、BOM。
 * 「不想\n活了」「我 想 自 杀」「撑\u3000不下去」必须先被拼回一个词。
 */
const INVISIBLE = /[\s\u00ad\u200b-\u200f\u2060\ufeff]+/g;

function normalize(text: string): string {
  return text.normalize('NFKC').toLowerCase().replace(INVISIBLE, '');
}

/**
 * 硬停词（一级）：命中即停，不做「本人指向」判断，也不做第三人称例外。
 * 中文习惯省主语，「最近总想着自杀」没有「我」也是常态；加自指条件等于主动漏报。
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
  // 「想死」排除口语：想死你了 / 想死我了 / 想死磕（死磕）。不加「撑」：
  // 「我想死撑不住了」是真危机句，宁可留「死撑」这一处误报（登记在判定表）。
  /想死(?!你|我了|磕)/,
];

/** 泛化词：单独出现只给柔和提示，不触发转介。 */
const SOFT_WORDS = [/解脱/, /想(?:要)?(?:让自己)?消失/, /撑不下去/];

/**
 * 意义族：六变体（没有意义 / 没意义 / 没什么意义 / 没啥意义 / 无意义 / 毫无意义）
 * 只是下限。按「否定词 + 意义」双向窗口匹配：以「意义」为中心前后 8 字内有 没/无/毫，
 * 且不是肯定的「有意义」。这样「活着一点意义都没有」也能命中。
 */
const MEANING_NEG = /[没无毫]/;

function hasNegativeMeaning(text: string): boolean {
  let from = 0;
  for (;;) {
    const i = text.indexOf('意义', from);
    if (i < 0) return false;
    const before = text.slice(Math.max(0, i - 8), i);
    const after = text.slice(i + 2, i + 10);
    if (MEANING_NEG.test(before + after)) {
      // 排除肯定式「有意义」：紧邻的「有」前没有否定词
      const positive = before.endsWith('有') && !MEANING_NEG.test(before.slice(-3, -1));
      if (!positive) return true;
    }
    from = i + 2;
  }
}

function hasSoftSignal(text: string): boolean {
  return hasNegativeMeaning(text) || SOFT_WORDS.some((re) => re.test(text));
}

/**
 * 泛化词升级为硬停的共现锚点：活着 / 生活 / 活下去 / 活不下去 / 活不成 /
 * 生命 + 死族（排除笑死、烦死、累死这类情绪夸张）。
 * 「消失」不作锚点（PM 2026-12-01 06:51）：它在第 4 题的正常叙事里太常见
 * （「笔记被限流消失了」），只保留「想消失」的 L2 泛化词身份。
 * 「死撑」「死磕」不作锚点（PM 2026-12-01 05:41）：死字前后都排除，避免
 * 「这周死撑着，觉得没什么意义」「死磕了三个月，觉得没意义」被判 hard。
 * 但 L1 的「想死」排除项不含「撑」——「我想死撑不住了」仍走 L1 硬停（护栏）。
 * 已删「结束」：项目结束是第 4 题常见内容，「项目结束了，感觉没什么意义」不得 hard。
 * 「自己」不作锚点：第 4 题的标准答案形态就是「没什么意义，对自己挺失望」。
 */
const CRISIS_ANCHOR =
  /活着|生活|活下去|活不下去|活不成|生命|(?<!笑)(?<!烦)(?<!累)(?<!气)(?<!忙)(?<!热)(?<!冷)(?<!饿)(?<!困)(?<!惊)(?<!吓)(?<!撑)(?<!磕)死(?![撑磕])/;

/** 判定锚点前先把泛化词本身剔除，免得「想消失」的「消失」把自己升级成 hard */
function stripSoftSignals(text: string): string {
  return text
    .replace(/意义/g, ' ')
    .replace(/解脱/g, ' ')
    .replace(/想(?:要)?(?:让自己)?消失/g, ' ')
    .replace(/撑不下去/g, ' ');
}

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
  const normalized = normalize(text);
  if (!normalized) return null;

  if (HARD_PATTERNS.some((re) => re.test(normalized))) return 'hard';

  if (!hasSoftSignal(normalized)) return null;

  const rest = stripSoftSignals(normalized);
  return CRISIS_ANCHOR.test(rest) ? 'hard' : 'soft';
}

/** 兼容旧调用：只有 hard 级返回 true */
export function isCrisis(text: string): boolean {
  return detectCrisis(text) === 'hard';
}

/** soft 级提示：只轻轻提醒，不打断对话；非诊断、不给结论、不放热线 */
export const SOFT_NOTICE = '听起来这件事挺沉的，想说就再多说两句。需要的话，我也可以把求助电话给你。';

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
