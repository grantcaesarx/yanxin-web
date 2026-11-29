import { AiAvatar } from '@/components/ai-avatar';

/** 「姐姐正在整理思路」的打字指示 */
export function TypingIndicator() {
  return (
    <div className="flex items-end gap-2.5 animate-fade-up">
      <AiAvatar size="sm" withHalo />
      <span className="flex items-center gap-1.5 rounded-2xl rounded-bl-md border border-border/70 bg-card px-4 py-3.5">
        <span className="typing-dot size-1.5 rounded-full bg-brand" />
        <span className="typing-dot size-1.5 rounded-full bg-brand" />
        <span className="typing-dot size-1.5 rounded-full bg-brand" />
      </span>
    </div>
  );
}