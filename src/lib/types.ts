/** yanxin 核心领域类型 */

export type CategoryId =
  | 'capability' // 能力
  | 'resource' // 资源
  | 'experience' // 经历
  | 'interest' // 兴趣
  | 'time' // 时间投入
  | 'goal'; // 目标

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
  /** 为什么问这条（给用户安心感） */
  why: string;
  /** 可点选选项 */
  options: QuestionOption[];
  /** 自由输入占位文案 */
  placeholder: string;
}

export interface Answer {
  /** 对应信息类别 */
  category: CategoryId;
  /** 用户选中的选项文本 / 自由输入内容（用于生成） */
  picked: string;
  /** 用户原始措辞（用于洞察卡引用） */
  raw: string;
}

/** 洞察卡里的一个搞钱方向 */
export interface Direction {
  title: string;
  /** 引用用户原话 */
  quote: string;
  /** 为什么适合你 */
  logic: string;
  /** 这周就能低成本验证的动作（这句话也进第一步） */
  verification: string;
}

/** 对话页消息（渲染层模型） */
export type ChatMessage =
  | { id: string; role: 'ai'; kind: 'welcome' }
  | { id: string; role: 'ai'; kind: 'question'; question: Question }
  | { id: string; role: 'ai'; kind: 'produce'; text: string }
  | { id: string; role: 'ai'; kind: 'crisis' }
  | { id: string; role: 'ai'; kind: 'closing'; text: string }
  | { id: string; role: 'user'; kind: 'answer'; text: string };

/** 洞察卡（mock 生成） */
export interface Insight {
  /** 关于你：主题句 */
  theme: string;
  /** 关于你：温柔准确的理解摘要（多段） */
  aboutYou: string[];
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
  /** 生成时间戳 */
  createdAt: number;
}