/** yanxin 核心领域类型 */

export type CategoryId =
  | 'capability' // 能力
  | 'resource' // 资源
  | 'experience' // 经历
  | 'interest' // 兴趣
  | 'time' // 时间投入
  | 'goal' // 目标
  | 'frustration' // 自述烦恼场景
  | 'ideal'; // 理想锚定

export interface QuestionOption {
  /** 选项主文案 */
  label: string;
  /** 选项下的小字补充说明 */
  hint?: string;
}

export interface Question {
  id: CategoryId;
  /** 追问主文案 */
  title: string;
  /** 为什么问这条（仅烦恼/理想两题保留，其余不再向用户解释流程） */
  why?: string;
  /** 可点选选项（freeTextPrimary 时作为示例引导） */
  options: QuestionOption[];
  /** 自由输入占位文案 */
  placeholder: string;
  /** 以自由输入为主（示例标签点击只填入输入框、不直接提交） */
  freeTextPrimary?: boolean;
}

export interface Answer {
  /** 对应信息类别 */
  category: CategoryId;
  /** 用户选中的选项文本 / 自由输入内容（用于生成） */
  picked: string;
  /** 用户原始措辞（用于洞察卡引用） */
  raw: string;
  /**
   * 回答来源（R11）：点选标签不是她说过的话，不能写成「你提到」。
   * 旧会话没有这个字段，按 picked === raw 兜底为点选。
   */
  source?: 'pick' | 'free_text';
}

/** 障碍类型：心理 / 现实 */
export type ObstacleType = 'psych' | 'real';

/** 可点选的执行障碍选项 */
export interface ObstacleOption {
  id: string;
  label: string;
  type: ObstacleType;
}

/** 单条灵感生成时的用户上下文（用于破障建议插值） */
export interface DeepIdeaCtx extends Record<string, string> {
  frust: string;
  cap: string;
  res: string;
  exp: string;
  interest: string;
  time: string;
  goal: string;
  ideal: string;
}

/** 「继续深入」里的单条行动灵感 */
export interface DeepIdea {
  /** 灵感名称（简短行动句） */
  title: string;
  /** 具体怎么做 / 切入点 */
  how: string;
  /** 「为什么适合你」或「怎么开始第一步」 */
  hook: string;
  /** 主动预判的障碍（心理 + 现实各一个，降低自我识别门槛） */
  predicted: { psychId: string; realId: string };
  /** 生成时的用户上下文，供「破障建议」引用真实处境 */
  ctx: DeepIdeaCtx;
}

/** 洞察卡里的一个搞钱方向 */
export interface Direction {
  /** 方向 key（R14：content/service/teaching/making/hookup/pivot） */
  key: 'content' | 'service' | 'teaching' | 'making' | 'hookup' | 'pivot';
  /** 方向标题（R13：动作句；第 1 位是 R16.2 那一格的原文） */
  title: string;
  /** 引用用户原话 */
  quote: string;
  /** 为什么适合你 */
  logic: string;
  /** 这周就能低成本验证的动作（今晚做 1 件 + 明天看 1 个反馈） */
  verification: string;
  /** 第一步的动作句：动词开头、≤24 字、只含一个动作、写明发到哪 */
  action: string;
  /** 判据里的验证物（R16.1：由方向定，如「1 条回应」「1 笔小单成交」） */
  firstStepProof: string;
  /** 继续深入：10+ 条贴合用户处境的行动灵感 */
  deep: DeepIdea[];
  /** 呼应理想生活的一句话（平行世界锚点） */
  idealEcho?: string;
}

/** 对话页消息（渲染层模型） */
export type ChatMessage =
  | { id: string; role: 'ai'; kind: 'welcome' }
  | { id: string; role: 'ai'; kind: 'question'; question: Question }
  | { id: string; role: 'ai'; kind: 'produce'; text: string }
  | { id: string; role: 'ai'; kind: 'crisis' }
  | { id: string; role: 'ai'; kind: 'notice'; text: string }
  | { id: string; role: 'ai'; kind: 'routing'; text: string }
  | { id: string; role: 'ai'; kind: 'closing'; text: string }
  | { id: string; role: 'user'; kind: 'answer'; text: string };

/** 期望月增收档位（v2.0 第 0 屏） */
export type IncomeTier = 'few_k' | '10k_30k' | '50k_plus' | 'big_biz';

/** 动力题档位（v2.0 动力屏） */
export type DriveLevel = 'now' | 'almost' | 'unsure';

/** 试用期体验态（v2.0：未体验 → 已体验） */
export interface Entitlements {
  bp: boolean;
  futureDay: boolean;
}

/** 「未来某一天」缓存 */
export interface FutureDayCache {
  text: string;
  source: 'model' | 'fallback';
  ideaKey: string;
}

/** 洞察卡（mock 生成） */
export interface Insight {
  /** 关于你：主题句 */
  theme: string;
  /** 关于你：温柔准确的理解摘要（多段） */
  aboutYou: string[];
  /** 「现在的你 vs 门后的你」对比（平行世界叙事） */
  twoYou: {
    /** 现在的你：卡在烦恼与犹豫里 */
    now: string[];
    /** 门后的你：迈出第一步后的样子 */
    future: string[];
  };
  /** 3 个搞钱方向 */
  directions: Direction[];
  /** 这周能做的第一步 */
  firstStep: {
    action: string;
    time: string;
    note: string;
  };
  /** 选型逻辑简述 */
  whyThese: string[];
  /** 生成该卡时使用的期望月增收档位（v2.0） */
  incomeTier?: IncomeTier;
  /** 生成时间戳 */
  createdAt: number;
}