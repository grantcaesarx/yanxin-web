'use client';

import { useState } from 'react';
import {
  appendDailyEntry,
  pickDailyMainQuestion,
  pickDailyProbes,
  type EnergySide,
} from '@/lib/daily';
import type { ProfileSnapshot } from '@/lib/profile';
import { evaluate } from '@/lib/safety/evaluate';
import { CrisisCard } from '@/components/chat/crisis-card';

function buildLocalDailyReply(energy: EnergySide, facts: readonly string[], note: string): string {
  const ref = (facts[0] ?? note).trim().slice(0, 10);
  if (energy === 'charge') {
    return (
      ref
        ? `记下了，结合你之前的「${ref}」，这种做完有劲的瞬间正是你的线索。`
        : '今天这段顺手的劲儿，就是你的线索——先记住它出现在什么事上。'
    ).slice(0, 60);
  }
  return (
    ref
      ? `辛苦了，对照「${ref}」，把消耗你的事标出来本身就在帮你避坑。`
      : '被耗掉也算信息：让你累的那件事，往往正好卡在你最在意的地方。'
  ).slice(0, 60);
}

/**
 * v2.1 每日 1 分钟能量账单卡片（PRD v1.2 V21-R5）：
 * - 提交前先过 `evaluate()`：hard 0 出站渲染 CrisisCard；soft 0 出站展示 SOFT_NOTICE 并本地落库；
 * - 正常路径先本地落库并立刻给回执（关页不丢记录、秒出），模型返回后再平滑更新回执；
 * - 入参携带用户此前事实（初始 answers / 历史记录），支撑回执引用。
 */
export function DailyCheckinCard({
  profile,
  onUpdated,
}: {
  profile: ProfileSnapshot;
  onUpdated: () => void;
}) {
  const [energy, setEnergy] = useState<EnergySide | null>(null);
  const [note, setNote] = useState('');
  const [probeAnswers, setProbeAnswers] = useState<Record<string, string>>({});
  const [showProbes, setShowProbes] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [latestReply, setLatestReply] = useState<string | null>(null);
  const [softNotice, setSoftNotice] = useState<string | null>(null);
  const [crisisTriggered, setCrisisTriggered] = useState(false);

  const mainQuestion = pickDailyMainQuestion(Math.max(1, profile.activeDaysCount));
  const probes = pickDailyProbes(Math.max(1, profile.activeDaysCount));

  const progressText =
    profile.activeDaysCount < 3
      ? `距初版配方还差 ${profile.daysToNext} 天`
      : profile.activeDaysCount < 7
        ? `距 95 分版还差 ${profile.daysToNext} 天`
        : '已解锁 95 分专属配方';

  const progressPct =
    profile.activeDaysCount < 3
      ? Math.min(100, Math.round((profile.activeDaysCount / 3) * 100))
      : Math.min(100, Math.round((profile.activeDaysCount / 7) * 100));

  const handleSubmit = async () => {
    if (!energy || submitting) return;
    const trimmedNote = note.trim().slice(0, 200);
    const filledProbes = probes
      .map((p) => ({ q: p.q, a: (probeAnswers[p.id] ?? '').trim().slice(0, 200) }))
      .filter((p) => p.a.length > 0);

    const facts = [
      ...(profile.session?.answers ?? []).map((a) => a.raw.trim()).filter(Boolean).slice(0, 4),
      ...profile.dailyEntries
        .slice(-2)
        .map((d) => d.note?.trim() ?? '')
        .filter(Boolean),
    ].slice(0, 6);

    // 危机零出站闸（hard 与 soft 当次均 0 出站，ADR-003 D4 & R8-AC2）
    const combinedText = [trimmedNote, ...filledProbes.map((p) => p.a)].join('\n');
    const safety = evaluate(combinedText);
    if (safety.kind === 'crisis') {
      setCrisisTriggered(true);
      return;
    }

    const fallbackReply = buildLocalDailyReply(energy, facts, trimmedNote);

    if (safety.softNotice) {
      setSoftNotice(safety.softNotice);
      appendDailyEntry({
        date: profile.todayDate,
        energy,
        note: trimmedNote || undefined,
        probes: filledProbes.length > 0 ? filledProbes : undefined,
        reply: fallbackReply,
        source: 'fallback',
      });
      setLatestReply(fallbackReply);
      setNote('');
      setProbeAnswers({});
      onUpdated();
      return;
    }

    // 先本地落库并立刻出保底回执（F6：关页不丢记录，≤3s 可见）
    setSoftNotice(null);
    appendDailyEntry({
      date: profile.todayDate,
      energy,
      note: trimmedNote || undefined,
      probes: filledProbes.length > 0 ? filledProbes : undefined,
      reply: fallbackReply,
      source: 'fallback',
    });
    setLatestReply(fallbackReply);
    setNote('');
    setProbeAnswers({});
    onUpdated();

    setSubmitting(true);
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 15_000);
    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          task: 'daily',
          payload: {
            date: profile.todayDate,
            energy,
            note: trimmedNote || (energy === 'charge' ? '今天充上电了' : '今天被耗掉了'),
            activeDays: profile.activeDaysCount + 1,
            facts,
            probes: filledProbes.length > 0 ? filledProbes : undefined,
          },
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as {
          crisis?: boolean;
          softNotice?: string;
          data?: { reply?: string } | null;
        };
        if (json.crisis) {
          setCrisisTriggered(true);
          return;
        }
        if (json.softNotice) setSoftNotice(json.softNotice);
        if (json.data?.reply) {
          setLatestReply(json.data.reply);
        }
      }
    } catch {
      /* 已本地落库并展示保底回执，静默忽略 */
    } finally {
      window.clearTimeout(timer);
      setSubmitting(false);
    }
  };

  if (crisisTriggered) {
    return (
      <section id="daily-checkin" data-testid="daily-crisis">
        <CrisisCard />
      </section>
    );
  }

  return (
    <section
      id="daily-checkin"
      data-testid="daily-checkin-card"
      className="rounded-[20px] border border-line bg-card p-5 shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[12px] font-semibold text-brand">每日 1 分钟能量账单</p>
          <p className="mt-0.5 text-[12px] text-[var(--v2-ink-soft)]">
            累计 {profile.activeDaysCount} 天 · 已连续 {profile.streak} 天 · 本周充电{' '}
            {profile.weekEnergy.charge} 次 / 漏电 {profile.weekEnergy.drain} 次
          </p>
        </div>
        <span className="rounded-full bg-cream px-2.5 py-1 text-[11.5px] font-medium text-ink">
          {progressText}
        </span>
      </div>

      <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-cream">
        <div
          className="h-full rounded-full bg-brand transition-all"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      <p className="mt-4 text-[14.5px] font-semibold text-ink">{mainQuestion}</p>
      <p className="mt-1 text-[12px] text-[var(--v2-ink-soft)]">
        一句话就够，不想说也可以直接选。
      </p>

      <div className="mt-3 grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => setEnergy('charge')}
          aria-pressed={energy === 'charge'}
          className={`h-11 rounded-xl border text-[13.5px] font-medium transition-colors ${
            energy === 'charge'
              ? 'border-brand bg-[color-mix(in_srgb,var(--brand)_10%,var(--card))] text-ink'
              : 'border-line bg-cream/60 text-[var(--v2-ink-soft)] hover:text-ink'
          }`}
        >
          充上电了
        </button>
        <button
          type="button"
          onClick={() => setEnergy('drain')}
          aria-pressed={energy === 'drain'}
          className={`h-11 rounded-xl border text-[13.5px] font-medium transition-colors ${
            energy === 'drain'
              ? 'border-brand bg-[color-mix(in_srgb,var(--brand)_10%,var(--card))] text-ink'
              : 'border-line bg-cream/60 text-[var(--v2-ink-soft)] hover:text-ink'
          }`}
        >
          被耗掉了
        </button>
      </div>

      <textarea
        value={note}
        onChange={(e) => setNote(e.target.value.slice(0, 200))}
        rows={2}
        placeholder="顺手记一句今天的感受或具体小事（可选，≤200 字）"
        className="mt-3 w-full rounded-xl border border-line bg-cream/40 px-3 py-2 text-[13px] text-ink placeholder:text-[var(--v2-ink-soft)]/70 focus:border-brand focus:outline-none"
      />

      <div className="mt-2 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setShowProbes((v) => !v)}
          className="text-[12px] font-medium text-[var(--v2-ink-soft)] hover:text-ink"
        >
          {showProbes ? '收起可选小问题' : '顺便答 1–2 个小问题（可跳过）'}
        </button>
        <span className="text-[11px] text-[var(--v2-ink-soft)]">{note.length}/200</span>
      </div>

      {showProbes ? (
        <div className="mt-2.5 space-y-2.5 rounded-xl bg-cream/50 p-3">
          {probes.map((p) => (
            <div key={p.id}>
              <label className="block text-[12.5px] font-medium text-ink">{p.q}</label>
              <input
                type="text"
                value={probeAnswers[p.id] ?? ''}
                onChange={(e) =>
                  setProbeAnswers((prev) => ({
                    ...prev,
                    [p.id]: e.target.value.slice(0, 200),
                  }))
                }
                placeholder="可留空跳过"
                className="mt-1 w-full rounded-lg border border-line bg-card px-2.5 py-1.5 text-[12.5px] text-ink focus:border-brand focus:outline-none"
              />
            </div>
          ))}
          <p className="text-[11.5px] text-[var(--v2-ink-soft)]">跳过也没关系，明天再聊。</p>
        </div>
      ) : null}

      <button
        type="button"
        disabled={!energy || submitting}
        onClick={() => void handleSubmit()}
        className="mt-3 flex h-11 w-full items-center justify-center rounded-xl bg-brand px-4 text-[14px] font-medium text-white transition-opacity disabled:opacity-45"
      >
        {submitting ? '正在记下…' : '记下今天（1 分钟）'}
      </button>

      {softNotice ? (
        <p
          data-testid="daily-soft-notice"
          className="mt-2.5 rounded-xl bg-cream px-3 py-2 text-[12.5px] leading-[1.6] text-[var(--v2-ink-soft)]"
        >
          {softNotice}
        </p>
      ) : null}

      {latestReply ? (
        <div
          data-testid="daily-reply"
          className="mt-3 rounded-xl border border-brand/25 bg-[color-mix(in_srgb,var(--brand)_6%,var(--card))] p-3 text-[13px] leading-[1.65] text-ink"
        >
          {latestReply}
        </div>
      ) : null}
    </section>
  );
}
