'use client';

import { useState } from 'react';
import { ArrowLeft, ChevronDown, Sparkles } from 'lucide-react';
import type { Direction, DriveLevel, Entitlements, IncomeTier } from '@/lib/types';
import { ObstacleBlock } from './obstacle-block';
import { IdeaActionPanel } from '@/components/v2/idea-action-panel';

/**
 * 「继续深入」深挖面板：全屏底部滑入，移动端优先。
 * 展示某个方向 10+ 条贴合用户处境的行动灵感；选中 1 条后展开动力屏与两处 PaywallEntry。
 */
export function DeepSheet({
  direction,
  index,
  incomeTier,
  driveLevel,
  ent,
  onSelectDrive,
  onMarkExperienced,
  onClose,
}: {
  direction: Direction;
  index: number;
  incomeTier: IncomeTier;
  driveLevel: DriveLevel | null;
  ent: Entitlements;
  onSelectDrive: (level: DriveLevel) => void;
  onMarkExperienced: (slot: 'bp' | 'futureDay') => void;
  onClose: () => void;
}) {
  const total = direction.deep.length;
  const [pickedIdeaIdx, setPickedIdeaIdx] = useState<number | null>(null);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-cream animate-sheet-in">
      {/* 顶部 */}
      <header className="sticky top-0 z-10 border-b border-border/60 bg-cream/90 px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] pb-3 backdrop-blur">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            aria-label="返回洞察卡"
            className="grid size-9 shrink-0 place-items-center rounded-full border border-border bg-card text-ink transition hover:bg-muted active:scale-95"
          >
            <ArrowLeft className="size-4" />
          </button>
          <div className="min-w-0 flex-1">
            <p className="text-[0.68rem] tracking-widest text-gold uppercase">
              深挖灵感 · 第 {index + 1} 个方向
            </p>
            <h1 className="truncate text-[0.95rem] font-semibold text-ink">
              {direction.title}
            </h1>
          </div>
        </div>
      </header>

      {/* 引言 */}
      <div className="px-5 pt-5 pb-2">
        <div className="rounded-2xl border border-gold/25 bg-card p-4">
          <p className="border-l-2 border-gold/50 pl-3 font-serif text-[0.85rem] italic leading-6 text-gold">
            {direction.quote}
          </p>
          <p className="mt-2.5 text-[0.83rem] leading-6 text-ink/75">
            {direction.logic}
          </p>
          {direction.idealEcho ? (
            <p className="mt-2.5 flex items-start gap-1.5 text-[0.8rem] font-medium text-gold">
              <Sparkles className="mt-0.5 size-3.5 shrink-0" />
              {direction.idealEcho}
            </p>
          ) : null}
        </div>
        <p className="mt-4 text-[0.8rem] leading-5 text-muted-foreground">
          下面这 {total} 条灵感，是专门照着你的情况写的——不用全做，先挑一条最顺手的。
        </p>
      </div>

      {/* 灵感列表 */}
      <main className="flex-1 overflow-y-auto px-5 pt-2 pb-6">
        <div className="flex flex-col gap-3">
          {direction.deep.map((idea, i) => (
            <article
              key={idea.title}
              className="rounded-2xl border border-border/70 bg-card p-4 animate-fade-up"
              style={{ animationDelay: `${Math.min(i * 40, 360)}ms` }}
            >
              <div className="flex items-start gap-3">
                <span className="mt-0.5 shrink-0 font-serif text-sm tracking-widest text-brand/80 tabular-nums">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="text-[0.92rem] leading-6 font-semibold text-ink">
                    {idea.title}
                  </h3>
                  <p className="mt-1.5 text-[0.83rem] leading-6 text-ink/75">{idea.how}</p>
                  <p className="mt-2 inline-flex items-start gap-1.5 rounded-lg bg-moss/10 px-2.5 py-1.5 text-[0.78rem] leading-5 text-moss">
                    <Sparkles className="mt-0.5 size-3.5 shrink-0" />
                    {idea.hook}
                  </p>
                  {/* 障碍识别 + 破障 */}
                  <ObstacleBlock idea={idea} />

                  {/* v2.0 选中 1 个 idea → 动力屏 + 未来某一天 / BP 入口 */}
                  <div className="mt-3 border-t border-border/60 pt-3">
                    <button
                      type="button"
                      onClick={() => setPickedIdeaIdx(pickedIdeaIdx === i ? null : i)}
                      className="inline-flex h-9 items-center rounded-xl border border-line bg-cream px-3 text-[13px] font-medium text-ink transition-colors hover:border-brand/50"
                    >
                      {pickedIdeaIdx === i ? '收起这一条的下一步' : '就选这条，看下一步'}
                    </button>

                    {pickedIdeaIdx === i ? (
                      <IdeaActionPanel
                        direction={direction}
                        idea={idea}
                        ideaIndex={i}
                        incomeTier={incomeTier}
                        driveLevel={driveLevel}
                        ent={ent}
                        onSelectDrive={onSelectDrive}
                        onMarkExperienced={onMarkExperienced}
                      />
                    ) : null}
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl border border-gold/30 bg-card px-4 py-3.5 text-sm font-semibold text-ink transition hover:border-brand/50 hover:bg-brand/5 active:scale-[0.99]"
        >
          <ChevronDown className="size-4 text-brand" />
          回到我的洞察卡
        </button>
      </main>
    </div>
  );
}