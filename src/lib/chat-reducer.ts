import type { Answer, ChatMessage, Question } from './types';
import { hasRequiredCategories } from './questions';

/** 会话阶段：asking=对话中 / crisis=危机转介 / generating=生成中 */
export type ChatPhase = 'asking' | 'crisis' | 'generating';

/** 生成入口的文案（v1.4 定稿：不再劝她"再聊两句"） */
export const PRODUCE_TEXT = '这些够我写一张卡了。';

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
}

export type ChatAction =
  | { type: 'restore'; answers: Answer[]; crisis: boolean }
  | { type: 'welcome' }
  | { type: 'user-answer'; answer: Answer; text: string }
  | { type: 'reveal'; crisis?: boolean; notice?: string; produce?: boolean; next?: Question | null; closing?: string | null }
  | { type: 'generate' }
  | { type: 'restart' };

export const EMPTY_STATE: ChatState = {
  messages: [],
  answered: [],
  typing: false,
  phase: 'asking',
  produced: false,
  restored: false,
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
    case 'generate':
      return { ...state, phase: 'generating' };
    case 'restart':
      return { ...EMPTY_STATE };
    default:
      return state;
  }
}
