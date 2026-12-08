'use client';

import { useState } from 'react';
import type { ProfileSnapshot } from '@/lib/profile';
import {
  formatRecipePlainText,
  saveRecipe,
  type RecipePayload,
  type StoredRecipe,
} from '@/lib/recipe';

function buildLocalFallbackRecipe(stage: '3' | '7', profile: ProfileSnapshot): RecipePayload {
  const isDay7 = stage === '7';
  return {
    stage,
    title: isDay7 ? '你的 7 天专属错位副业配方（初步）' : '你的 3 天错位副业初版配方（初步）',
    positioning: `基于你累计 ${profile.activeDaysCount} 天的真实记录（本周充电 ${profile.weekEnergy.charge} 次、漏电 ${profile.weekEnergy.drain} 次），优先围绕做完不累的小交付切入。`,
    whyFit:
      '结合你已有的真实技能、日常充能信号与上升期方向，先把最小一笔正反馈跑通。',
    firstWeekSteps: [
      '从最近充能记录里挑 1 件别人常向你请教的小事，写成 3 句话服务说明',
      '发给 3 位熟人或同行收集真实反馈，先不急着大改',
      '用不超过 2 小时完成 1 次最小交付，记录做完后的体感',
    ],
    avoidList: [
      '避开近期反复标记为漏电的事务类型，不靠硬扛启动',
      '拿到第一条真实需求前，不投入重资产或长周期开发',
    ],
  };
}

/**
 * v2.1 3/7 天「错位副业配方」卡片（PRD v1.2 V21-R6）：
 * - <3 天：锁定态（还差 X 天 + 每天至少 1 分钟就够，无价格无付费解锁文案）；
 * - ≥3 天：初版（85 分，标签「初版 · 第 7 天会再调」）；
 * - ≥7 天：95 分版（标签「专属配方 · 95 分」）；满 7 天后再满 7 有效日支持手动再调一版且保留旧版；
 * - 底部纵向衔接现有 BP 与「未来某一天」，支持一键复制纯文本。
 */
export function RecipeCard({
  profile,
  onUpdated,
  onJumpToAction,
}: {
  profile: ProfileSnapshot;
  onUpdated: () => void;
  onJumpToAction: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  const stageKey: '3' | '7' | null =
    profile.stage === 'recipe7' ? '7' : profile.stage === 'recipe3' ? '3' : null;
  const activeRecipe: StoredRecipe | undefined = stageKey
    ? profile.recipeStore.recipes[stageKey] ?? profile.recipeStore.recipes['3']
    : undefined;

  const handleGenerate = async (targetStage: '3' | '7') => {
    if (loading) return;
    setLoading(true);
    let data = buildLocalFallbackRecipe(targetStage, profile);
    let source: 'model' | 'fallback' = 'fallback';
    let promptVersion = 'recipe@local';

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 15_000);
    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          task: 'recipe',
          payload: {
            stage: targetStage,
            activeDays: profile.activeDaysCount,
            days: profile.dailyEntries.slice(-14).map((d) => ({
              date: d.date,
              energy: d.energy,
              note: d.note,
            })),
            summaryHint: profile.session?.insight?.theme,
          },
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as {
          source?: 'model' | 'fallback';
          promptVersion?: string;
          data?: RecipePayload | null;
        };
        if (json.data) {
          data = json.data;
          source = json.source === 'model' ? 'model' : 'fallback';
          promptVersion = json.promptVersion ?? promptVersion;
        }
      }
    } catch {
      /* 静默降级 */
    } finally {
      window.clearTimeout(timer);
      setLoading(false);
    }

    saveRecipe({
      id: `r_${Date.now()}`,
      stage: targetStage,
      activeDaysAtGen: profile.activeDaysCount,
      generatedAt: Date.now(),
      source,
      promptVersion,
      data,
    });
    onUpdated();
  };

  const handleCopy = async () => {
    if (!activeRecipe) return;
    try {
      await navigator.clipboard.writeText(formatRecipePlainText(activeRecipe));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      /* 忽略剪贴板权限异常 */
    }
  };

  if (!stageKey) {
    return (
      <section
        data-testid="recipe-locked"
        className="rounded-[20px] border border-dashed border-line bg-cream/40 p-5"
      >
        <p className="text-[12px] font-semibold text-[var(--v2-ink-soft)]">专属错位副业配方</p>
        <p className="mt-1.5 text-[15px] font-semibold text-ink">
          还差 {profile.daysToNext} 天解锁初版配方（85 分）
        </p>
        <p className="mt-1 text-[13px] text-[var(--v2-ink-soft)]">
          每天至少 1 分钟就够，满 3 天先出初版，满 7 天再调到 95 分版。
        </p>
      </section>
    );
  }

  return (
    <section
      data-testid="recipe-card"
      className="rounded-[20px] border border-line bg-card p-5 shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="rounded-full bg-[color-mix(in_srgb,var(--brand)_12%,var(--card))] px-2.5 py-1 text-[11.5px] font-semibold text-brand">
          {stageKey === '7' ? '专属配方 · 95 分' : '初版 · 第 7 天会再调'}
        </span>
        {activeRecipe ? (
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="text-[12px] font-medium text-brand hover:underline"
          >
            {copied ? '已复制纯文本' : '复制配方'}
          </button>
        ) : null}
      </div>

      {!activeRecipe || (stageKey === '7' && activeRecipe.stage !== '7') ? (
        <div className="mt-3">
          <p className="text-[14px] font-semibold text-ink">
            {stageKey === '7'
              ? '已满 7 个有效日，可以生成你的 95 分专属配方'
              : '已满 3 个有效日，可以生成你的 85 分初版配方'}
          </p>
          <button
            type="button"
            disabled={loading}
            onClick={() => void handleGenerate(stageKey)}
            className="mt-3 flex h-11 w-full items-center justify-center rounded-xl bg-brand px-4 text-[14px] font-medium text-white disabled:opacity-50"
          >
            {loading ? '正在生成配方…' : stageKey === '7' ? '生成 95 分专属配方' : '生成 3 天初版配方'}
          </button>
        </div>
      ) : (
        <div className="mt-3 space-y-3 text-[13.5px] leading-[1.7] text-[var(--v2-ink-soft)]">
          <h3 className="text-[16px] font-semibold text-ink">{activeRecipe.data.title}</h3>
          <div>
            <p className="text-[12px] font-semibold text-ink">1. 你的错位点</p>
            <p className="mt-0.5">{activeRecipe.data.positioning}</p>
          </div>
          <div>
            <p className="text-[12px] font-semibold text-ink">2. 为什么是你</p>
            <p className="mt-0.5">{activeRecipe.data.whyFit}</p>
          </div>
          <div>
            <p className="text-[12px] font-semibold text-ink">3. 7 天怎么验</p>
            <ol className="mt-0.5 list-decimal space-y-1 pl-4">
              {activeRecipe.data.firstWeekSteps.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
          </div>
          <div>
            <p className="text-[12px] font-semibold text-ink">4. 先避开的坑</p>
            <ul className="mt-0.5 list-disc space-y-1 pl-4">
              {activeRecipe.data.avoidList.map((a, i) => (
                <li key={i}>{a}</li>
              ))}
            </ul>
          </div>

          {stageKey === '7' ? (
            <div className="border-t border-line pt-3">
              {profile.canRetune ? (
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void handleGenerate('7')}
                  className="flex h-10 w-full items-center justify-center rounded-xl border border-brand text-[13px] font-medium text-brand hover:bg-cream/60"
                >
                  {loading ? '正在再调一版…' : '用最近的记录再调一版'}
                </button>
              ) : (
                <p className="text-[12px] text-[var(--v2-ink-soft)]">
                  再攒 {profile.daysUntilRetune} 天可「用最近的记录再调一版」
                </p>
              )}

              {profile.recipeStore.history.length > 0 ? (
                <div className="mt-2">
                  <button
                    type="button"
                    onClick={() => setShowHistory((v) => !v)}
                    className="text-[12px] text-[var(--v2-ink-soft)] underline"
                  >
                    {showHistory
                      ? '收起旧版配方'
                      : `查看已保留的旧版配方（${profile.recipeStore.history.length} 版）`}
                  </button>
                  {showHistory ? (
                    <div className="mt-2 space-y-2 rounded-xl bg-cream/50 p-3 text-[12.5px]">
                      {profile.recipeStore.history.map((old) => (
                        <div key={old.id} className="border-b border-line pb-2 last:border-b-0 last:pb-0">
                          <p className="font-semibold text-ink">{old.data.title}</p>
                          <p className="mt-0.5">{old.data.positioning}</p>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : (
            <p className="text-[12px] text-[var(--v2-ink-soft)]">
              第 7 天我会把它调得更贴你现在的状态。
            </p>
          )}

          {/* 底部纵向衔接现有 BP 与「未来某一天」（不并排） */}
          <div className="space-y-2 border-t border-line pt-3">
            <button
              type="button"
              onClick={onJumpToAction}
              className="flex h-10 w-full items-center justify-center rounded-xl border border-line bg-cream/60 text-[13px] font-medium text-ink hover:border-brand"
            >
              用它写 BP ›
            </button>
            <button
              type="button"
              onClick={onJumpToAction}
              className="flex h-10 w-full items-center justify-center rounded-xl border border-line bg-cream/60 text-[13px] font-medium text-ink hover:border-brand"
            >
              看看未来某一天 ›
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
