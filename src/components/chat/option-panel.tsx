'use client';

import { useRef, useState } from 'react';
import { PenLine, Send } from 'lucide-react';
import type { Question, QuestionOption } from '@/lib/types';
import { cn } from '@/lib/utils';

/**
 * 追问选项面板：2-4 个可点选选项 + 「自己写一段」自由输入入口。
 * 点选即推进；自由输入发送后同样推进。
 */
export function OptionPanel({
  question,
  busy,
  onPick,
  onFreeText,
}: {
  question: Question;
  busy: boolean;
  onPick: (option: QuestionOption) => void;
  onFreeText: (text: string) => void;
}) {
  const [showInput, setShowInput] = useState(false);
  const [draft, setDraft] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const isFreePrimary = question.freeTextPrimary === true;

  const submit = () => {
    const text = draft.trim();
    if (!text || busy) return;
    const matched = isFreePrimary ? question.options.find((o) => o.label === text) : undefined;
    if (matched) {
      onPick(matched);
    } else {
      onFreeText(text);
    }
    setDraft('');
    setShowInput(false);
  };

  // 「自述烦恼」类题目：自由输入为主，示例标签只帮忙起个头
  if (isFreePrimary) {
    return (
      <div className="flex flex-col gap-2.5 pl-[52px] animate-fade-up" style={{ animationDelay: '80ms' }}>
        <div className="flex flex-wrap gap-2">
          {question.options.map((option) => (
            <button
              key={option.label}
              type="button"
              disabled={busy}
              onClick={() => {
                setDraft(option.label);
                inputRef.current?.focus();
              }}
              className="rounded-full border border-gold/30 bg-card px-3.5 py-2 text-[0.8rem] leading-5 text-ink/80 transition hover:border-brand/50 hover:bg-brand/5 active:scale-[0.98] disabled:opacity-60"
            >
              {option.label}
            </button>
          ))}
        </div>

        <div className="flex items-end gap-2">
          <input
            ref={inputRef}
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') submit();
            }}
            placeholder={question.placeholder}
            disabled={busy}
            className="min-w-0 flex-1 rounded-xl border border-gold/40 bg-card px-3.5 py-2.5 text-sm text-ink outline-none placeholder:text-muted-foreground/70 focus:border-brand"
          />
          <button
            type="button"
            onClick={submit}
            disabled={busy || !draft.trim()}
            aria-label="发送"
            className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand text-white shadow-[0_6px_14px_-6px_rgb(240_101_74/0.6)] transition active:scale-95 disabled:opacity-50"
          >
            <Send className="size-4" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2.5 pl-[52px] animate-fade-up" style={{ animationDelay: '80ms' }}>
      <div className="flex flex-wrap gap-2">
        {question.options.map((option) => (
          <button
            key={option.label}
            type="button"
            disabled={busy}
            onClick={() => onPick(option)}
            className={cn(
              'w-full rounded-2xl border border-gold/30 bg-card px-4 py-3 text-left transition',
              'hover:border-brand/50 hover:bg-brand/5 active:scale-[0.99]',
              'disabled:cursor-not-allowed disabled:opacity-60'
            )}
          >
            <span className="block text-[0.92rem] font-medium text-ink">
              {option.label}
            </span>
            {option.hint ? (
              <span className="mt-0.5 block text-xs leading-5 text-muted-foreground">
                {option.hint}
              </span>
            ) : null}
          </button>
        ))}
      </div>

      {!showInput ? (
        <button
          type="button"
          disabled={busy}
          onClick={() => setShowInput(true)}
          className="inline-flex items-center justify-center gap-1.5 self-start rounded-full px-3 py-1.5 text-[0.8rem] font-medium text-brand active:scale-[0.98] disabled:opacity-60"
        >
          <PenLine className="size-3.5" />
          自己写
        </button>
      ) : (
        <div className="flex items-end gap-2">
          <input
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') submit();
            }}
            placeholder={question.placeholder}
            disabled={busy}
            className="min-w-0 flex-1 rounded-xl border border-gold/40 bg-card px-3.5 py-2.5 text-sm text-ink outline-none placeholder:text-muted-foreground/70 focus:border-brand"
          />
          <button
            type="button"
            onClick={submit}
            disabled={busy || !draft.trim()}
            aria-label="发送"
            className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand text-white shadow-[0_6px_14px_-6px_rgb(240_101_74/0.6)] transition active:scale-95 disabled:opacity-50"
          >
            <Send className="size-4" />
          </button>
        </div>
      )}
    </div>
  );
}