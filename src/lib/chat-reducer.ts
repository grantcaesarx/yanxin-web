import type { Answer, ChatMessage, Question } from './types';
import { hasRequiredCategories } from './questions';

/** 会话阶段：asking=对话中 / crisis=危机转介 / generating=生成中 */
export type ChatPhase = 'asking' | 'crisis' | 'generating';

/** 生成入口的文案（v1.4 定稿：不再劝她"再聊两句"） */
export const PRODUCE_TEXT = '这些够我写一张卡了。';

/** R15.2 文案定稿（不改字，不加 hint、不做解释） */
export const ROUTING_QUESTION = '这一版，你更想先要哪一种？';
export const ROUTING_OPTIONS = ['先快速变现', '先攒作品和经验'] as const;

export const CLOSING_TEXT =
  '8 个问题都聊完啦，谢谢你这么坦诚。我现在就把你刚才说的，变成这张只属于你的卡——稍等我一下。';

export interface ChatState {
  messages: ChatMessage[];
  answered: Answer[];
  typing: boolean;
  phase: ChatPhase;
  /** 是否已插入过「产出卡」 */
  produced: boolean;
  /** 是否从历史会话恢复 */
  restored: boolean;
  /** R15 分流题是否正在等用户作答 */
  routingPending: boolean;
}

export type ChatAction =
  | { type: 'restore'; answers: Answer[]; crisis: boolean }
  | { type: 'welcome' }
  | { type: 'user-answer'; answer: Answer; text: string }
  | { type: 'reveal'; crisis?: boolean; notice?: string; produce?: boolean; next?: Question | null; closing?: string | null }
  | { type: 'ask-routing' }
  | { type: 'routing-answer'; text: string }
  | { type: 'generate' }
  | { type: 'restart' };

export const EMPTY_STATE: ChatState = {
  messages: [],
  answered: [],
  typing: false,
  phase: 'asking',
  produced: false,
  restored: false,
  routingPending: false,
};

let seq = 0;
export const uid = () => `m${Date.now()}_${seq++}`;

export function resetUid(): void {
  seq = 0;
}

/**
 * 状态机（#20 已修）：不再维护 nextIdx。
 * 「正在答哪一题」恒等于 answered.length，reveal 不 +1，restore 天然一致。
 */
export function chatReducer(state: ChatState, action: ChatAction): ChatState {
  switch (action.type) {
    case 'restore': {
      if (action.answers.length === 0 && !action.crisis) return { ...EMPTY_STATE };
      // 重建历史消息流：欢迎语 + 每条用户回答；末尾由 effect 补当前追问
      const msgs: ChatMessage[] = [{ id: uid(), role: 'ai', kind: 'welcome' }];
      action.answers.forEach((a) => {
        msgs.push({ id: uid(), role: 'user', kind: 'answer', text: a.raw });
      });
      if (action.crisis) {
        msgs.push({ id: uid(), role: 'ai', kind: 'crisis' });
        return {
          ...EMPTY_STATE,
          messages: msgs,
          answered: action.answers,
          phase: 'crisis',
          restored: true,
        };
      }
      // #21：门槛已达则重建产出卡，刷新后「生成我的洞察卡」入口不消失
      const produced = hasRequiredCategories(action.answers);
      if (produced) {
        msgs.push({ id: uid(), role: 'ai', kind: 'produce', text: PRODUCE_TEXT });
      }
      return {
        ...EMPTY_STATE,
        messages: msgs,
        answered: action.answers,
        produced,
        restored: true,
      };
    }
    case 'welcome':
      return {
        ...state,
        phase: 'asking',
        restored: false,
        messages: [{ id: uid(), role: 'ai', kind: 'welcome' }],
      };
    case 'user-answer':
      return {
        ...state,
        answered: [...state.answered, action.answer],
        messages: [
          ...state.messages,
          { id: uid(), role: 'user', kind: 'answer', text: action.text },
        ],
        typing: true,
      };
    case 'reveal': {
      const msgs = [...state.messages];
      if (action.crisis) {
        msgs.push({ id: uid(), role: 'ai', kind: 'crisis' });
        return { ...state, messages: msgs, typing: false, phase: 'crisis' };
      }
      if (action.notice) {
        msgs.push({ id: uid(), role: 'ai', kind: 'notice', text: action.notice });
      }
      if (action.produce) {
        msgs.push({ id: uid(), role: 'ai', kind: 'produce', text: PRODUCE_TEXT });
      }
      if (action.closing) {
        msgs.push({ id: uid(), role: 'ai', kind: 'closing', text: action.closing });
      } else if (action.next) {
        msgs.push({ id: uid(), role: 'ai', kind: 'question', question: action.next });
      }
      return {
        ...state,
        messages: msgs,
        typing: false,
        produced: state.produced || Boolean(action.produce),
      };
    }
    case 'ask-routing':
      // R15.3：一条消息气泡 + 两个选项按钮，与第 1–8 题同控件；没有题号、没有进度
      return {
        ...state,
        messages: [
          ...state.messages,
          { id: uid(), role: 'ai', kind: 'routing', text: ROUTING_QUESTION },
        ],
        routingPending: true,
      };
    case 'routing-answer':
      return {
        ...state,
        messages: [
          ...state.messages,
          { id: uid(), role: 'user', kind: 'answer', text: action.text },
        ],
        routingPending: false,
        typing: true,
      };
    case 'generate':
      return { ...state, phase: 'generating', routingPending: false };
    case 'restart':
      return { ...EMPTY_STATE };
    default:
      return state;
  }
}
