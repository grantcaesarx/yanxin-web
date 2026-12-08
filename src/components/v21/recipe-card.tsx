'use client';

import { useState } from 'react';
import type { ProfileSnapshot } from '@/lib/profile';
import {
  formatRecipePlainText,
  saveRecipe,
  type RecipePayload,
  type StoredRecipe,
} from '@/lib/recipe';

function extractProfileFacts(profile: ProfileSnapshot) {
  const answers = profile.session?.answers ?? [];
  const findRaw = (cat: string) => answers.find((a) => a.category === cat)?.raw?.trim();
  return {
    capability: findRaw('capability'),
    experience: findRaw('experience'),
    surprise: findRaw('interest'),
    topDirection: profile.session?.insight?.directions[0]?.title,
  };
}

function buildLocalFallbackRecipe(stage: '3' | '7', profile: ProfileSnapshot): RecipePayload {
  const isDay7 = stage === '7';
  const facts = extractProfileFacts(profile);
  const chargeNote =
    profile.dailyEntries.find((d) => d.energy === 'charge' && d.note)?.note?.trim().slice(0, 18) ||
    facts.surprise?.slice(0, 18) ||
    '让你做完更有劲的那件顺手小事';
  const skill =
    facts.capability?.slice(0, 18) || facts.experience?.slice(0, 18) || '你已验证过的专业积累';
  const direction = facts.topDirection?.slice(0, 20) || '低成本可验证的轻交付方向';

  return {
    stage,
    title: isDay7 ? '你的 7 天专属错位副业配方（初步）' : '你的 3 天错位副业初版配方（初步）',
    misalignment: `你顺手就能做好「${skill}」，市场愿意为省时间买单，你的机会就在把「${chargeNote}」做成可交付的小服务。`,
    formula: {
      what: `围绕「${direction}」打包 1 件 2 小时内可交付的轻服务`,
      who: '身边正在为同类问题卡住的同事、同行或熟人圈子',
      firstPay: '先发 3 句话说明给 3 位熟人，定一个低门槛体验价收第一笔定金',
    },
    whyYou: {
      want: `想做的（充电）：你在「${chargeNote}」上自带正反馈，做完不内耗`,
      can: `能做的（技能）：你已有「${skill}」的底子，不需要从零学起`,
      should: `应该做的（方向）：「${direction}」启动成本低、本周就能见反馈`,
    },
    sevenDayVerify: {
      steps: isDay7
        ? [
            `把「${skill}」写成 3 句话服务说明（≤30 分钟）`,
            '发给 3 位信任的熟人或同行收集真实需求（≤30 分钟）',
            '完成 1 次最小交付并记录做完后的能量体感（≤30 分钟）',
          ]
        : [`把「${skill}」写成 3 句话说明，本周发给 3 位熟人收 1 条真实反馈（≤30 分钟）`],
      criterion: '本周内拿到 ≥1 条明确付费意向或真实预约即算跑通，否则缩小切口再试。',
    },
  };
}

/**
 * v2.1 3/7 天「错位副业配方」卡片（PRD v1.2 V21-R6 & §8.4 四段骨架）：
 * - <3 天：锁定态；
 * - ≥3 天：初版（85 分，简化版：段 1 + 段 2 简化 + 1 个本周动作）；
 * - ≥7 天：95 分版（完整 4 段骨架）；fallback 版支持手动重新生成；满 7 天后再满 7 有效日支持再调一版且保留旧版。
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
            profileFacts: extractProfileFacts(profile),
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
        if (json.data?.formula && json.data?.whyYou && json.data?.sevenDayVerify) {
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

  const isDay7View = stageKey === '7';

  return (
    <section
      data-testid="recipe-card"
      className="rounded-[20px] border border-line bg-card p-5 shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="rounded-full bg-[color-mix(in_srgb,var(--brand)_12%,var(--card))] px-2.5 py-1 text-[11.5px] font-semibold text-brand">
          {isDay7View ? '专属配方 · 95 分' : '初版 · 第 7 天会再调'}
        </span>
        <div className="flex items-center gap-3">
          {activeRecipe?.source === 'fallback' ? (
            <button
              type="button"
              disabled={loading}
              onClick={() => void handleGenerate(stageKey)}
              className="text-[12px] font-medium text-[var(--v2-ink-soft)] hover:text-ink"
            >
              {loading ? '生成中…' : '重新生成'}
            </button>
          ) : null}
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
      </div>

      {!activeRecipe || (isDay7View && activeRecipe.stage !== '7') ? (
        <div className="mt-3">
          <p className="text-[14px] font-semibold text-ink">
            {isDay7View
              ? '已满 7 个有效日，可以生成你的 95 分专属配方'
              : '已满 3 个有效日，可以生成你的 85 分初版配方'}
          </p>
          <button
            type="button"
            disabled={loading}
            onClick={() => void handleGenerate(stageKey)}
            className="mt-3 flex h-11 w-full items-center justify-center rounded-xl bg-brand px-4 text-[14px] font-medium text-white disabled:opacity-50"
          >
            {loading ? '正在生成配方…' : isDay7View ? '生成 95 分专属配方' : '生成 3 天初版配方'}
          </button>
        </div>
      ) : (
        <div className="mt-3 space-y-3 text-[13.5px] leading-[1.7] text-[var(--v2-ink-soft)]">
          <h3 className="text-[16px] font-semibold text-ink">{activeRecipe.data.title}</h3>

          <div>
            <p className="text-[12px] font-semibold text-ink">1. 你的错位点</p>
            <p className="mt-0.5">{activeRecipe.data.misalignment}</p>
          </div>

          <div>
            <p className="text-[12px] font-semibold text-ink">
              2. 配方：做什么 × 卖给谁 × 怎么收第一笔
            </p>
            <ul className="mt-0.5 space-y-1">
              <li>做什么：{activeRecipe.data.formula.what}</li>
              <li>卖给谁：{activeRecipe.data.formula.who}</li>
              <li>怎么收第一笔：{activeRecipe.data.formula.firstPay}</li>
            </ul>
          </div>

          {isDay7View ? (
            <div>
              <p className="text-[12px] font-semibold text-ink">3. 为什么是你</p>
              <ul className="mt-0.5 space-y-1">
                <li>{activeRecipe.data.whyYou.want}</li>
                <li>{activeRecipe.data.whyYou.can}</li>
                <li>{activeRecipe.data.whyYou.should}</li>
              </ul>
            </div>
          ) : null}

          <div>
            <p className="text-[12px] font-semibold text-ink">
              {isDay7View ? '4. 7 天怎么验' : '3. 本周最小动作'}
            </p>
            <ol className="mt-0.5 list-decimal space-y-1 pl-4">
              {(isDay7View
                ? activeRecipe.data.sevenDayVerify.steps
                : activeRecipe.data.sevenDayVerify.steps.slice(0, 1)
              ).map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
            <p className="mt-1 text-[12.5px] text-ink">
              判断标准：{activeRecipe.data.sevenDayVerify.criterion}
            </p>
          </div>

          {isDay7View ? (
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
                          <p className="mt-0.5">{old.data.misalignment}</p>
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
