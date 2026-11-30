/**
 * 心理安全红线（非临床定位）。
 * 当用户表露严重心理危机 / 自伤倾向时，不做任何分析，温和转介专业支持。
 */

export const CRISIS_KEYWORDS = [
  '不想活',
  '活不下去',
  '自杀',
  '轻生',
  '自伤',
  '自残',
  '伤害自己',
  '结束生命',
  '想消失',
  '撑不下去',
  '死了算了',
  '没有意义',
  '解脱',
];

/**
 * 把求助渠道的号码转成可直接拨号的 `tel:` 目标。
 * 非电话号码（如「就近精神专科医院急诊」）返回 null，保持纯文本渲染。
 */
export function telHref(value: string): string | null {
  const dialable = value.replace(/[^\d+-]/g, '');
  if (!/^\+?[\d-]{5,}$/.test(dialable)) return null;
  return `tel:${dialable}`;
}

export function detectCrisis(text: string): boolean {
  const normalized = text.trim().toLowerCase();
  if (!normalized) return false;
  return CRISIS_KEYWORDS.some((kw) => normalized.includes(kw));
}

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