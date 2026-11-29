'use client';

import { useState } from 'react';
import { CornerDownRight, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import { OBSTACLES, resolveObstacle } from '@/lib/insight';
import type { DeepIdea, ObstacleOption } from '@/lib/types';

const PSYCH = OBSTACLES.filter((o) => o.type === 'psych');
const REAL = OBSTACLES.filter((o) => o.type === 'real');

function byId(id: string): ObstacleOption {
  return OBSTACLES.find((o) => o.id === id) ?? OBSTACLES[0];
}

/** 模块级障碍芯片：避免在 render 中定义组件导致状态重置 */
function ObstacleChip({
  option,
  active,
  tone = 'default',
  onClick,
}: {
  option: ObstacleOption;
  active: boolean;
  tone?: 'default' | 'predicted';
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'rounded-full px-2.5 py-1 text-[12px] leading-none transition-all active:scale-95',
        tone === 'predicted'
          ? 'border border-gold/40 bg-gold/10 text-gold-deep'
          : 'border border-ink/10 bg-white/80 text-ink/70',
        active && 'border-brand bg-brand/10 text-brand',
      )}
    >
      {option.label}
      {option.type === 'psych' ? '（心理）' : '（现实）'}
    </button>
  );
}

/** 单条灵感下的「障碍识别 + 破障」环节 */
export function ObstacleBlock({ idea }: { idea: DeepIdea }) {
  const [selected, setSelected] = useState<ObstacleOption | null>(null);
  const [customOpen, setCustomOpen] = useState(false);
  const [custom, setCustom] = useState('');

  const pick = (o: ObstacleOption) => {
    setSelected(o);
    setCustomOpen(false);
  };

  const submitCustom = () => {
    const text = custom.trim();
    if (!text) return;
    setSelected({ id: 'custom', label: text, type: 'psych' });
    setCustomOpen(false);
    setCustom('');
  };

  const sel = selected;
  const resolved = sel ? resolveObstacle(idea, sel) : null;

  return (
    <div className="mt-3 rounded-xl border border-gold/25 bg-gradient-to-b from-white/80 to-cream/70 p-3.5">
      {/* 主动预判：降低自我识别门槛 */}
      {!sel && (
        <div className="animate-fade-up">
          <p className="text-[12px] font-medium text-muted-foreground">
            姐姐提前帮你看了这步——两个最可能的卡点，点一下就知道怎么破：
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <ObstacleChip
              option={byId(idea.predicted.psychId)}
              tone="predicted"
              active={false}
              onClick={() => pick(byId(idea.predicted.psychId))}
            />
            <ObstacleChip
              option={byId(idea.predicted.realId)}
              tone="predicted"
              active={false}
              onClick={() => pick(byId(idea.predicted.realId))}
            />
          </div>
        </div>
      )}

      {/* 障碍标签分组（已选后仍可换） */}
      <div className="mt-3 animate-fade-up">
        <div className="flex flex-wrap gap-1.5">
          {PSYCH.map((o) => (
            <ObstacleChip key={o.id} option={o} active={sel?.id === o.id} onClick={() => pick(o)} />
          ))}
        </div>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {REAL.map((o) => (
            <ObstacleChip key={o.id} option={o} active={sel?.id === o.id} onClick={() => pick(o)} />
          ))}
        </div>
        <button
          type="button"
          onClick={() => setCustomOpen((v) => !v)}
          className={cn(
            'mt-2 text-[12px] text-brand/80 underline-offset-2 transition-colors hover:text-brand hover:underline',
            customOpen && 'text-brand',
          )}
        >
          {customOpen ? '收起' : '别的障碍，我自己说'}
        </button>

        {customOpen && (
          <div className="mt-2 flex items-center gap-2 animate-fade-up">
            <input
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') submitCustom();
              }}
              placeholder="比如：怕做的方向赚不到钱…"
              className="h-9 min-w-0 flex-1 rounded-lg border border-ink/15 bg-white/90 px-3 text-[13px] text-ink outline-none placeholder:text-ink/35 focus:border-brand/60"
              autoFocus
            />
            <button
              type="button"
              onClick={submitCustom}
              className="h-9 shrink-0 rounded-lg bg-brand px-3 text-[13px] font-medium text-white transition-all active:scale-95"
            >
              看看怎么破
            </button>
          </div>
        )}
      </div>

      {/* 破障建议 */}
      {resolved && sel && (
        <div className="mt-3 rounded-xl border-l-2 border-moss bg-moss/5 p-3 animate-fade-up">
          <p className="flex items-center gap-1.5 text-[12px] font-semibold text-moss">
            <CornerDownRight className="size-3.5" />
            姐姐的建议 · 关于「{sel.label}」
          </p>
          <p className="mt-1.5 text-[13px] leading-relaxed text-ink/85">{resolved.advice}</p>
          <p className="mt-2 flex items-start gap-1.5 text-[13px] font-medium leading-snug text-gold-deep">
            <Sparkles className="mt-0.5 size-3.5 shrink-0" />
            <span>今天就做的一小步：{resolved.miniStep}</span>
          </p>
        </div>
      )}
    </div>
  );
}