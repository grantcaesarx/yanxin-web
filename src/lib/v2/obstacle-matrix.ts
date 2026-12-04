import type { DirectionKey } from '../direction-score';
import type { IncomeTier } from '../types';

/**
 * v2.0 P0-C 42 格卡点矩阵（言心 v2 P0-C 内容表 v1.0，Jessica Lin 2026-12-04）。
 * - 36 格心理卡点（6 方向 × 6 心理），编译期穷举
 * - 4 条档位语气句（渲染时拼在 advice 末尾，不进格子）
 * - 5 类现实卡点尾巴 + 1 格自定义卡点
 * - 固定预测卡点映射（取代 i % length 轮转）
 */

export type PsychObstacleId =
  | 'shy'
  | 'fear'
  | 'judged'
  | 'fail'
  | 'procrastinate'
  | 'selfdoubt';

export type RealObstacleId = 'nores' | 'nomentor' | 'notime' | 'nomoney' | 'noexp';

export interface ObstacleCell {
  advice: string;
  miniStep: string;
}

export type ObstacleMatrix = Record<DirectionKey, Record<PsychObstacleId, ObstacleCell>>;

export const PSYCH_OBSTACLE_IDS: readonly PsychObstacleId[] = [
  'shy',
  'fear',
  'judged',
  'fail',
  'procrastinate',
  'selfdoubt',
] as const;

export const REAL_OBSTACLE_IDS: readonly RealObstacleId[] = [
  'nores',
  'nomentor',
  'notime',
  'nomoney',
  'noexp',
] as const;

export function isPsychObstacleId(id: string): id is PsychObstacleId {
  return (PSYCH_OBSTACLE_IDS as readonly string[]).includes(id);
}

export function isRealObstacleId(id: string): id is RealObstacleId {
  return (REAL_OBSTACLE_IDS as readonly string[]).includes(id);
}

/** §2 卡点 36 格（6 方向 × 6 心理） */
export const OBSTACLE_MATRIX: ObstacleMatrix = {
  content: {
    shy: {
      advice:
        '你怕的是被看见，不是写不出来。内容这条路的第一关是「有人读」，不是「有人夸」。把「{idea}」先发在一个没有熟人的地方，第一次发布唯一的任务，是让一个陌生人读完。',
      miniStep: '开个不带真名的小号，把「{step}」发出去',
    },
    fear: {
      advice:
        '恐惧多半是脑补了「被嘲笑」的场面。内容的风险其实很低：一条没人看，成本是半小时；一条有人回，你就拿到了选题。「{proof}」说明你能把话说清楚，「{idea}」的第一篇先写你最有把握的那段。',
      miniStep: '先写 200 字，设 25 分钟，写完就发',
    },
    judged: {
      advice:
        '怕被评价，就别把第一次发布当作品，当样本。选一个几乎没有熟人的场（新平台、小众话题、匿名提问箱），先让「{idea}」被 5 个陌生人看到，评价好坏都记下来当素材。',
      miniStep: '挑一个没熟人的场，发出去，只看 3 条评论',
    },
    fail: {
      advice:
        '内容这条路的失败只有一种：发出去没人回。那就把成功定义成「拿到 1 条真实回复」，不是「火了」。「{idea}」不是要写成爆款，是找到一个能持续写下去的题。',
      miniStep: '发布后只等 1 条回复，等到就收工',
    },
    procrastinate: {
      advice:
        '拖延通常不是懒，是你把「做好」和「发出去」绑在了一起。先把「{idea}」砍成「{step}」，限时 25 分钟，写完就发，改留到第二篇。',
      miniStep: '定 25 分钟闹钟，只做「{step}」',
    },
    selfdoubt: {
      advice:
        '你怀疑自己「写得不够好」，可「{proof}」是你真做过的事，把它写出来就是内容。内容不是文笔比赛，是「谁经历过、谁说得清」，「{idea}」就是把这些写出来。',
      miniStep: '把「{proof}」写成 3 句话，今天发出去',
    },
  },
  service: {
    shy: {
      advice:
        '做服务绕不开直接开口，但开口的对象可以挑。先找 3 个你已经熟、且知道你「{proof}」的人，一对一私聊，不用发朋友圈、不用公开报价——「{idea}」的第一单几乎都来自熟人。',
      miniStep: '私聊 3 个熟人，各发一句「我在试这个」',
    },
    fear: {
      advice:
        '你怕的多半是「答应了做不好」。把范围写死：只做「{step}」这一件，时长、交付物、价格三行写清，超出范围的一律说「这次不做」。边界清楚，恐惧就小一半。',
      miniStep: '写三行：帮谁、做什么、多少钱',
    },
    judged: {
      advice:
        '被评价在做服务里是常态，把它变成流程：每单结束问一句「哪里最没用」。你收的是反馈，不是评分。「{idea}」的第一单，就按这个流程走。',
      miniStep: '交付后只问一句「哪里最没用」',
    },
    fail: {
      advice:
        '服务的失败不是「做砸了」，是「没人愿意试」。所以第一单别追求完美交付，追求「有人肯付一次」。「{idea}」的第一单只收成本价也行，成交本身就验证了需求。',
      miniStep: '找 1 个人，成本价接第一单',
    },
    procrastinate: {
      advice:
        '服务拖延常常卡在「报价」那一步。今天就只做一件事：把「{idea}」写成三行——帮谁、做什么、多少钱，发给 1 个人问「你会买吗」。不用等准备好。',
      miniStep: '写三行，发 1 个人，问「你会买吗」',
    },
    selfdoubt: {
      advice:
        '你觉得「我这点本事也配收费」——可别人找你帮忙时，你已经在免费提供了。把「{proof}」明码标价一次，先给「{idea}」报一次，看有没有人接。',
      miniStep: '给「{proof}」报一次价，看对方反应',
    },
  },
  teaching: {
    shy: {
      advice:
        '讲课的怕，多半怕的是「被当场问住」。第一场别叫课，叫「聊 30 分钟」：只讲你最有把握的一段「{proof}」，其余说「这个我还没想清楚」。「{idea}」的第一场就这么开。',
      miniStep: '约 3 个人，聊 30 分钟，只讲一段',
    },
    fear: {
      advice:
        '教学的风险是「讲了没人来」。所以第一场不公开招生，先拉 3–5 个熟人试讲，收 3 句反馈。「{idea}」的第一场，3 个人就够，不用先证明自己能当老师。',
      miniStep: '拉 3 个熟人试讲，收 3 句反馈',
    },
    judged: {
      advice:
        '学员的评价会很难听，也很具体。提前定好只收一种评价：「哪一句你没听懂」。其余夸奖和差评都只当气氛。「{idea}」的第一版，就是被这句话改出来的。',
      miniStep: '只记「哪句没听懂」，其余不记',
    },
    fail: {
      advice:
        '教学的失败不是「讲得不好」，是「没人愿意为下一次付钱」。第一场结束只问一句：「下次还来吗，愿意付多少？」「{idea}」讲完这一场，答案就有了。',
      miniStep: '结束时问「下次还来吗、付多少」',
    },
    procrastinate: {
      advice:
        '备课最容易无限延长。给「{idea}」设一个硬约束：只讲 30 分钟、只讲 3 个点、今晚就定稿。讲完再改，讲之前永远改不完。',
      miniStep: '今晚只写 3 个点，写完就定',
    },
    selfdoubt: {
      advice:
        '你觉得自己「不够格教」，可「{proof}」是你亲手做过的，而你的学员正卡在你走过的那一步。「{idea}」就是你的第一节课，卖的不是资历，是「我比你早走了半年」。',
      miniStep: '把「{proof}」拆成 5 步，当提纲',
    },
  },
  making: {
    shy: {
      advice:
        '手作的怕，是怕作品被当面挑剔。第一轮别摆摊、别直播，只拍 3 张自然光照片，发给 5 个熟人问「你会买吗、出多少」。「{idea}」的第一轮就这么做。你做过「{proof}」，手上有活，剩下的只是被看见。',
      miniStep: '拍 3 张自然光照片，发 5 个人',
    },
    fear: {
      advice:
        '手作的真实风险是压货，不是丢脸。所以第一版不量产：「{step}」只做 1 个，成本记在纸上，卖不掉就自己用。用 1 个样品的成本换一次真实出价，很划算。',
      miniStep: '只做 1 个，成本记纸上，不备料',
    },
    judged: {
      advice:
        '手作的评价最直接——「不好看」「太贵」。把它拆成两个问题分开问：样子你打几分、多少钱你会买。前者改设计，后者改定价。「{idea}」的第一版，只改一处。',
      miniStep: '分开问两句：打几分、出多少钱',
    },
    fail: {
      advice:
        '卖不掉不等于做失败。「{idea}」的第一次验证只求 3 个真实出价，哪怕都低于你的预期——那说明你知道了价格带在哪，这比「我觉得好看」有用。',
      miniStep: '问 5 个人出价，记下 3 个数',
    },
    procrastinate: {
      advice:
        '手作容易陷在「再改一版」。给「{idea}」定死：这一版只做 1 个、只改 1 处、今晚收工。做完拍照发出去，下一版等有人出价再改。',
      miniStep: '这一版只改 1 处，今晚收工',
    },
    selfdoubt: {
      advice:
        '你会觉得「这算什么作品」。可「{proof}」是你真做出来的东西，手感骗不了人。「{idea}」先从 5 个陌生人开始，摸到或看到，再决定它值不值得继续。',
      miniStep: '带 1 个成品给 3 个陌生人看',
    },
  },
  hookup: {
    shy: {
      advice:
        '撮合的怕，是怕两边都觉得你多事。其实你只是传一句话。先挑一对你确定「A 有需求、B 能解决」的人，私聊各问一句「要不要我帮你们对接」，第一组就挑「{idea}」里的两边。「{proof}」就是你的名单。',
      miniStep: '挑 1 对，各问一句「要不要对接」',
    },
    fear: {
      advice:
        '撮合失败的成本很低：一句「没成，下次有合适的再找你」。真正的风险是不开口。「{idea}」的第一周，只做 1 次牵线，成不成都不影响你继续。',
      miniStep: '只牵 1 次线，成不成都算完成',
    },
    judged: {
      advice:
        '撮合不需要你专业，只需要你靠谱。别怕被说「你不懂」，你的价值是「你认识两边」。被拒绝时记住：拒绝的是这次匹配，不是你这个人；「{idea}」这次没成，就换下一组。',
      miniStep: '介绍时只说一句「他可能需要你」',
    },
    fail: {
      advice:
        '撮合不成的概率本来就高，这行靠次数。把目标定成「这周问 3 组人」，不是「这周成 1 单」。「{idea}」也按次数算，不按结果算——问了 3 组没成，也算走通。',
      miniStep: '这周问 3 组，只记哪组接不上',
    },
    procrastinate: {
      advice:
        '撮合拖着不做，通常是因为「还没想清楚谁合适」。今天只写 3 组「谁需要、谁能给」，这 3 组就对着「{idea}」找，写完挑 1 组发消息。想得再清楚，不如发出去一句。',
      miniStep: '写 3 组配对，挑 1 组发消息',
    },
    selfdoubt: {
      advice:
        '你觉得「我没什么资源，凭什么撮合」。可「{proof}」让你认识了一批人，认识就是资源。「{idea}」的第一组配对，就靠这批人，门槛不是能力，是愿意多问一句。',
      miniStep: '列出 5 个认识的人，标谁能解决什么',
    },
  },
  pivot: {
    shy: {
      advice:
        '直接问人要钱最难开口。把它变成一句普通的话：「我最近在试「{idea}」，这个价你要不要试一次？」发给最熟的 3 个人。熟人拒绝你的成本，比你想象的低。你做过「{proof}」，东西是真的，只差开口。',
      miniStep: '发给最熟的 3 个人，只发同一句',
    },
    fear: {
      advice:
        '你怕的是「被当成推销」。区别在有没有给对方退路：加一句「不方便就当我没说」。「{idea}」第一句话先说清给什么，真正会买的人不会跑，不会买的人也不尴尬。',
      miniStep: '发消息时加一句「不方便就当我没说」',
    },
    judged: {
      advice:
        '被拒绝一次不代表你被否定。「{idea}」的验证只需要 1 笔成交，前面被拒 9 次都是过程。把「不」记下来，看是不是同一个原因，那才是要改的地方。「{proof}」是真的，被拒的是这次报价。',
      miniStep: '记下每次拒绝的理由，只找共同点',
    },
    fail: {
      advice:
        '成交失败最常见的原因是「你没说清买的是什么」。把交付写成一句话：「你付多少、我给你什么、多久给」。「{idea}」也一样，先说清，再谈价。',
      miniStep: '把交付写成一句：付多少、给什么、多久',
    },
    procrastinate: {
      advice:
        '别等「准备好」再卖，永远没有那一天。今天只发 3 条消息，问同一句话，发完就收工；回复明天再看。「{idea}」的第一条消息，今天就发。',
      miniStep: '今天发 3 条，发完就收工',
    },
    selfdoubt: {
      advice:
        '你觉得「我这东西不值这个价」。可价格是试出来的，不是想出来的。先报一个你不好意思说出口的价，看对方反应；「{idea}」先报一次，再谈值不值。',
      miniStep: '报一个你觉得偏高的价，看反应',
    },
  },
};

/** §3 档位语气句（4 条，渲染时拼在 advice 末尾，不进格子） */
export const TIER_TONE_LINES: Record<IncomeTier, string> = {
  few_k: '先按「每月多赚几千块」这个量级做：一单几十到几百，能成交比能做大重要。',
  '10k_30k': '按「每月 1–3 万」这个量级，你要盯的不是第一单，是一个月能重复几单。',
  '50k_plus': '按「每月 5 万以上」这个量级，单价和复购都得抬起来，别用低价换量。',
  big_biz: '按「做成生意」这个量级，你得开始想谁替你交付，而不是自己多干两小时。',
};

/** §4 现实 5 类末尾统一追加 */
export const REAL_OBSTACLE_TAIL = '这一步先按「{idea}」试，别一次铺开。';

/** §4 自定义卡点（1 格） */
export const CUSTOM_OBSTACLE_CELL: ObstacleCell = {
  advice:
    '「{custom}」这件事，放到「{idea}」上看会更具体：它挡住的到底是「开口」「定价」还是「交付」？只挑一个，用「{step}」去试，其余先不管。',
  miniStep: '把「{custom}」写成一句话，标出它挡的是哪一步',
};

/** §5 预测卡点映射（按方向固定，替代 i % length 轮转） */
export const PREDICTED_BY_DIRECTION: Record<
  DirectionKey,
  { psychId: PsychObstacleId; realId: RealObstacleId }
> = {
  content: { psychId: 'shy', realId: 'notime' },
  service: { psychId: 'fear', realId: 'nomentor' },
  teaching: { psychId: 'judged', realId: 'noexp' },
  making: { psychId: 'judged', realId: 'nomoney' },
  hookup: { psychId: 'shy', realId: 'nomentor' },
  pivot: { psychId: 'shy', realId: 'nores' },
};
