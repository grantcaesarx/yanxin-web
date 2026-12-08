'use client';

import { useMemo, useState } from 'react';
import type { DeepIdea, Direction, DriveLevel, Entitlements, IncomeTier } from '@/lib/types';
import { usePaywallMode } from '@/lib/v2/paywall';
import { shouldRecommendBp } from '@/lib/v2/bp';
import { buildBpDocument } from '@/lib/v2/bp-builder';
import { renderFutureDayFallback, type FutureDayRes } from '@/lib/v2/future-day';
import { loadSession, saveSession } from '@/lib/session';
import { PaywallEntry } from '@/components/v2/paywall-entry';

const DRIVE_OPTIONS: readonly { id: DriveLevel; label: string }[] = [
  { id: 'now', label: '现在就做' },
  { id: 'almost', label: '想，但还差点劲' },
  { id: 'unsure', label: '说不上来' },
] as const;

function driveGuideText(level: DriveLevel): string {
  if (level === 'now') {
    return '那就不多说。想顺手看看「未来某一天」长什么样吗？就当提前瞄一眼。';
  }
  return '你还差点劲，很正常。要不要先看看「未来某一天」——那天你在做什么，可能比讲道理管用。';
}

/**
 * v2.0 选中 1 个 idea 后的纵向收口面板（P0-B 挂载两处 PaywallEntry）：
 * ⑥ 动力题 → 引导句（44px 固定槽位）→ ⑦ 未来某一天入口（始终出现）+「先不看，继续 ›」
 * → ⑧ BP 判断卡（小生意不用看 vs 建议看）+ BP PaywallEntry
 * → ⑨ 试用期直接展开内容；live 态展示锁定分支（0 支付代码）。
 */
export function IdeaActionPanel({
  direction,
  idea,
  ideaIndex,
  incomeTier,
  driveLevel,
  ent,
  onSelectDrive,
  onMarkExperienced,
}: {
  direction: Direction;
  idea: DeepIdea;
  ideaIndex: number;
  incomeTier: IncomeTier;
  driveLevel: DriveLevel | null;
  ent: Entitlements;
  onSelectDrive: (level: DriveLevel) => void;
  onMarkExperienced: (slot: 'bp' | 'futureDay') => void;
}) {
  const mode = usePaywallMode();
  const [step, setStep] = useState<'drive' | 'bp'>('drive');
  const [openContent, setOpenContent] = useState<'futureDay' | 'bp' | null>(null);
  const [lockedNotice, setLockedNotice] = useState<'futureDay' | 'bp' | null>(null);

  const recommendBp = shouldRecommendBp(direction.key, incomeTier);
  const ideaKey = `${direction.key}:${ideaIndex}`;

  const bpDoc = useMemo(
    () =>
      buildBpDocument({
        direction: direction.key,
        ideaKey,
        idea,
        section: direction,
        incomeTier,
      }),
    [direction, ideaKey, idea, incomeTier],
  );

  const fallbackFutureDay = useMemo(
    () =>
      renderFutureDayFallback({
        direction: direction.key,
        ideaTitle: idea.title,
        proof: idea.ctx.proof || idea.ctx.exp || idea.ctx.cap,
      }),
    [direction.key, idea.title, idea.ctx.proof, idea.ctx.exp, idea.ctx.cap],
  );

  const [futureDayText, setFutureDayText] = useState<string>(fallbackFutureDay);

  const fetchFutureDay = async () => {
    const cached = loadSession()?.fd;
    if (cached && cached.ideaKey === ideaKey && cached.text.length >= 250) {
      setFutureDayText(cached.text);
      return;
    }
    setFutureDayText(fallbackFutureDay);
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 15000);
    try {
      const res = await fetch('/api/future-day', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          direction: direction.key,
          ideaKey,
          idea: { title: idea.title, how: idea.how },
          tier: incomeTier,
          driveLevel: driveLevel ?? 'unsure',
          facts: [idea.ctx.proof, idea.ctx.exp, idea.ctx.cap, idea.ctx.frust].filter(Boolean).slice(0, 6),
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as Partial<FutureDayRes>;
        if (typeof data.text === 'string' && data.text.length >= 250) {
          setFutureDayText(data.text);
          saveSession({
            fd: {
              text: data.text,
              source: data.source === 'model' ? 'model' : 'fallback',
              ideaKey,
            },
          });
        }
      }
    } catch {
      /* 超时或离线静默使用保底正文 */
    } finally {
      window.clearTimeout(timer);
    }
  };

  const handleOpen = (slot: 'futureDay' | 'bp') => {
    if (mode === 'live') {
      setLockedNotice(slot);
      return;
    }
    onMarkExperienced(slot);
    setLockedNotice(null);
    setOpenContent(slot);
    if (slot === 'futureDay') {
      void fetchFutureDay();
    }
  };

  return (
    <div
      className="mt-3 rounded-[18px] border border-line bg-cream/60 p-4"
      data-testid="idea-action-panel"
    >
      {step === 'drive' ? (
        <div>
          <p className="text-[14px] font-semibold text-ink">
            选好这条之后，你现在的感觉更接近哪一种？
          </p>

          <div className="mt-3 flex flex-wrap gap-2">
            {DRIVE_OPTIONS.map((opt) => {
              const active = driveLevel === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onSelectDrive(opt.id)}
                  aria-pressed={active}
                  className={`rounded-xl border px-3 py-2 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                    active
                      ? 'border-brand bg-[color-mix(in_srgb,var(--brand)_10%,var(--card))] text-ink'
                      : 'border-line bg-card text-[var(--v2-ink-soft)] hover:text-ink'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* 64px 固定槽位：375/390 下 3 行 62px 不撑高，保证入口卡不跳 */}
          <div className="mt-3 min-h-[64px]">
            {driveLevel ? (
              <p
                key={driveLevel}
                data-testid="drive-guide-text"
                className="animate-fade-up text-[13px] leading-[1.6] text-[var(--v2-ink-soft)]"
                style={{ animationDuration: '160ms' }}
              >
                {driveGuideText(driveLevel)}
              </p>
            ) : null}
          </div>

          {/* ⑦ 未来某一天入口（始终出现，不与 BP 并排） */}
          <div className="mt-3">
            <PaywallEntry
              slot="futureDay"
              title="未来某一天"
              experienced={ent.futureDay}
              onOpen={() => handleOpen('futureDay')}
            />
          </div>

          <button
            type="button"
            onClick={() => {
              setOpenContent(null);
              setLockedNotice(null);
              setStep('bp');
            }}
            className="mt-2 flex h-11 w-full items-center justify-center text-[14px] font-medium text-[var(--v2-ink-soft)] hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            先不看，继续 ›
          </button>
        </div>
      ) : (
        <div data-testid="bp-judgment-step">
          <div className="rounded-[14px] border border-line bg-card p-3.5">
            <p className="text-[12px] font-semibold text-[var(--v2-ink-soft)]">
              商业计划书判断
            </p>
            <p className="mt-1 text-[14px] font-semibold text-ink">
              {recommendBp ? '建议看' : '小生意不用看'}
            </p>
            <p className="mt-1 text-[13px] leading-[1.6] text-[var(--v2-ink-soft)]">
              {recommendBp
                ? '这个方向与档位涉及更稳的交付和增长节奏，建议先看一遍完整商业计划书再动手。'
                : '这个方向在当前档位先小步跑通第一单更重要，不用急着写长计划；如果你想系统理一遍，也可以直接看。'}
            </p>
          </div>

          <div className="mt-3">
            <PaywallEntry
              slot="bp"
              title="商业计划书"
              experienced={ent.bp}
              onOpen={() => handleOpen('bp')}
            />
          </div>

          <button
            type="button"
            onClick={() => {
              setOpenContent(null);
              setLockedNotice(null);
              setStep('drive');
            }}
            className="mt-2 flex h-11 w-full items-center justify-center text-[13px] font-medium text-[var(--v2-ink-soft)] hover:text-ink"
          >
            ‹ 返回上一步
          </button>
        </div>
      )}

      {lockedNotice ? (
        <div
          data-testid={`paywall-locked-${lockedNotice}`}
          className="mt-3 rounded-[14px] border border-line bg-card p-3.5 text-[13px] leading-[1.6] text-[var(--v2-ink-soft)]"
        >
          当前为正式锁定态（live），{lockedNotice === 'bp' ? '商业计划书' : '未来某一天'}
          需解锁后查看。
        </div>
      ) : null}

      {openContent === 'futureDay' ? (
        <div
          data-testid="future-day-content"
          className="mt-3 rounded-[14px] border border-line bg-card p-4 text-[13px] leading-[1.7] text-ink"
        >
          <p className="text-[12px] font-semibold text-[var(--v2-ink-soft)]">
            未来某一天
          </p>
          <p className="mt-2">{futureDayText}</p>
        </div>
      ) : null}

      {openContent === 'bp' ? (
        <div
          data-testid="bp-content"
          className="mt-3 flex flex-col gap-3 rounded-[14px] border border-line bg-card p-4 text-[13px] leading-[1.7] text-ink"
        >
          <p className="text-[12px] font-semibold text-[var(--v2-ink-soft)]" data-testid="bp-title">
            {bpDoc.displayTitle}
          </p>
          {bpDoc.sections.map((sec, idx) => (
            <section key={sec.key} className="border-t border-border/50 pt-2.5 first:border-t-0 first:pt-0">
              <h4 className="text-[13px] font-semibold text-ink">
                {idx + 1}. {sec.title}
              </h4>
              <p className="mt-1 text-[13px] leading-[1.7] text-[var(--v2-ink-soft)]">
                {sec.text}
              </p>
            </section>
          ))}
        </div>
      ) : null}
    </div>
  );
}
