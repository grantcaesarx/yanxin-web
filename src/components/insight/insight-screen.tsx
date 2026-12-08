'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  CalendarDays,
  ChevronRight,
  GitCompareArrows,
  Heart,
  Lightbulb,
  ListChecks,
  RefreshCw,
  Share2,
  Sparkles,
  Target,
} from 'lucide-react';
import { Shell } from '@/components/shell';
import { Brand } from '@/components/brand';
import { DeepSheet } from '@/components/insight/deep-sheet';
import { Day1UpgradeCard } from '@/components/v21/day1-upgrade-card';
import { ExpectationCard } from '@/components/v21/expectation-card';
import { DailyCheckinCard } from '@/components/v21/daily-checkin-card';
import { RecipeCard } from '@/components/v21/recipe-card';
import { loadSession, saveSession, clearSession } from '@/lib/session';
import { loadProfile, type ProfileSnapshot } from '@/lib/profile';
import { createInsightFromAnswers } from '@/lib/insight';
import { trackInsightView } from '@/lib/events/funnel';
import { DEFAULT_INCOME_TIER, INCOME_TIER_OPTIONS } from '@/lib/v2/income-tier';
import { BUILD_INFO } from '@/lib/v2/paywall';
import type { Answer, Direction, DriveLevel, Entitlements, IncomeTier, Insight } from '@/lib/types';
import type { Routing } from '@/lib/direction-score';

function formatDate(ts: number) {
  const d = new Date(ts);
  return `${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日`;
}

/** 洞察卡页：读本地会话（信封内页为浅纸深字，自成对比），没有就引导去对话 */
export function InsightScreen() {
  const router = useRouter();
  const [insight, setInsight] = useState<Insight | null>(null);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [routing, setRouting] = useState<Routing | null>(null);
  const [incomeTier, setIncomeTier] = useState<IncomeTier>(DEFAULT_INCOME_TIER);
  const [driveLevel, setDriveLevel] = useState<DriveLevel | null>(null);
  const [ent, setEnt] = useState<Entitlements>({ bp: false, futureDay: false });
  const [loaded, setLoaded] = useState(false);
  const [activeDir, setActiveDir] = useState<Direction | null>(null);
  const [copied, setCopied] = useState(false);
  const [profile, setProfile] = useState<ProfileSnapshot | null>(null);

  const refreshProfile = () => {
    setProfile(loadProfile());
  };

  useEffect(() => {
    const session = loadSession();
    const card = session?.insight ?? null;
    setInsight(card);
    setAnswers(session?.answers ?? []);
    setRouting(session?.routing ?? null);
    setIncomeTier(session?.incomeTier ?? card?.incomeTier ?? DEFAULT_INCOME_TIER);
    setDriveLevel(session?.driveLevel ?? null);
    setEnt(session?.ent ?? { bp: false, futureDay: false });
    setProfile(loadProfile());
    setLoaded(true);
    // 契约 §3 第 6 行：只有真拿到卡才发；无卡的兜底分支不发
    if (session?.insight) trackInsightView(session.answers.length);
  }, []);

  const handleChangeTier = (nextTier: IncomeTier) => {
    if (nextTier === incomeTier) return;
    setIncomeTier(nextTier);
    const nextInsight =
      answers.length > 0
        ? createInsightFromAnswers(answers, routing ?? undefined, nextTier)
        : insight;
    if (nextInsight) setInsight(nextInsight);
    saveSession({
      incomeTier: nextTier,
      incomeTierSkipped: false,
      incomeTierConfirmed: true,
      ...(nextInsight ? { insight: nextInsight } : {}),
    });
  };

  const handleSelectDrive = (level: DriveLevel) => {
    setDriveLevel(level);
    saveSession({ driveLevel: level });
  };

  const handleMarkExperienced = (slot: 'bp' | 'futureDay') => {
    const nextEnt: Entitlements = { ...ent, [slot]: true };
    setEnt(nextEnt);
    saveSession({ ent: nextEnt });
  };

  if (!loaded) {
    return (
      <Shell>
        <div className="flex min-h-[100dvh] items-center justify-center md:min-h-[calc(100dvh-4rem)]">
          <Sparkles className="size-5 animate-pulse text-gold" />
        </div>
      </Shell>
    );
  }

  if (!insight) {
    return (
      <Shell>
        <div className="flex flex-1 flex-col items-center justify-center gap-5 px-8 text-center">
          <Heart className="size-10 text-brand/70" />
          <h1 className="text-xl font-semibold text-ink">还没有写给你的信</h1>
          <p className="text-sm leading-6 text-muted-foreground">
            先和言心聊几分钟，把你的经历和本事讲出来，
            这里就会长出一封属于你的方向信。
          </p>
          <Link
            href="/chat"
            className="mt-2 inline-flex h-12 items-center justify-center rounded-2xl bg-brand px-8 text-sm font-semibold text-white shadow-[0_10px_24px_-10px_rgb(240_101_74/0.7)] transition hover:bg-brand-deep active:scale-[0.98]"
          >
            去和言心聊聊
          </Link>
        </div>
      </Shell>
    );
  }

  const shareText = [
    `我在「言心」拿到了自己的搞钱方向卡 💌`,
    ...insight.directions.map((d, i) => `${i + 1}. ${d.title}`),
    `这周第一步：${insight.firstStep.action.slice(0, 40)}…`,
    '',
    '—— 你也可以试试：把会的东西，变成这周就能做的第一步',
  ].join('\n');

  const handleShare = async () => {
    const url = typeof window !== 'undefined' ? window.location.href : '';
    try {
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({
          title: '我的言心洞察卡',
          text: shareText,
          url,
        });
        return;
      }
      await navigator.clipboard.writeText(`${shareText}\n${url}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      /* 用户取消分享时静默 */
    }
  };

  const handleRestart = () => {
    clearSession();
    router.push('/');
  };

  return (
    <Shell>
      <div className="flex flex-1 flex-col px-5 pt-6 pb-10">
        {/* 顶栏水印 */}
        <header className="mb-6 flex items-center justify-between">
          <Brand />
          <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <CalendarDays className="size-3.5 text-gold" />
            {formatDate(insight.createdAt)}
          </span>
        </header>

        {/* 信封：外皮（深棕皮革 / 米白纸皮）+ 内页暖纸（浅底深字） */}
        <article className="animate-envelope-in">
          {/* 外皮：深棕信封 / 纸质信封 + 上方翻盖 + 火漆 */}
          <div className="relative mx-1 rounded-[1.6rem] border border-line/80 bg-gradient-to-b from-env-1 to-env-2 p-3 shadow-[0_30px_60px_-30px_rgb(0_0_0/0.8)]">
            {/* 封口：倒三角翻盖 */}
            <div aria-hidden className="absolute top-0 left-1/2 h-6 w-[68%] -translate-x-1/2 rounded-b-[2rem] bg-gradient-to-b from-env-flap to-transparent opacity-90" />
            {/* 火漆（深夜版珊瑚橙 / 咖啡馆版奶茶金） */}
            <div className="absolute top-5 left-1/2 z-10 flex h-10 w-10 -translate-x-1/2 items-center justify-center rounded-full bg-gradient-to-br from-env-seal to-env-seal-deep shadow-[0_6px_16px_-6px_rgb(240_101_74/0.8)]">
              <Heart className="size-4 text-[#fff4ea]" fill="currentColor" strokeWidth={0} />
            </div>

            {/* 内页：暖纸 */}
            <div className="relative mt-8 overflow-hidden rounded-[1.15rem] bg-env-page px-5 py-6 text-ink-soft sm:px-6">
              {/* 纸面微光 */}
              <div aria-hidden className="pointer-events-none absolute inset-0 opacity-60" style={{ backgroundImage: 'radial-gradient(rgb(58 45 34 / 12%) 1px, transparent 1px)', backgroundSize: '16px 16px' }} />

              {/* ① 关于你（固定 3 段：能力 / 经历 / 烦恼） */}
              <section className="relative border-b border-dashed border-ink-soft/25 pb-6">
                <SectionTag index="01" label="关于你" icon={Heart} />
                <h2 className="mt-3 font-serif text-[1.55rem] leading-snug font-semibold text-ink-soft">
                  {insight.theme}
                </h2>
                <div className="mt-4 flex flex-col gap-3">
                  {insight.aboutYou.map((p) => (
                    <p key={p} className="text-[0.88rem] leading-6 text-ink-soft/90">
                      {p}
                    </p>
                  ))}
                </div>
              </section>

              {/* ② 这周就做这一件（从第 4 位提到第 2 位） */}
              <section className="relative border-b border-dashed border-ink-soft/25 py-6">
                <SectionTag index="02" label="这周就做这一件" icon={Target} />
                <div className="mt-4 rounded-2xl border border-env-seal-deep/30 bg-env-seal-deep/[0.06] p-4">
                  <p className="font-serif text-lg font-semibold text-env-seal-deep">
                    这周就做这一件
                  </p>
                  <p className="mt-2.5 text-[0.88rem] leading-6 text-ink-soft/90">
                    {insight.firstStep.action}
                  </p>
                  <p className="mt-2 text-[0.82rem] leading-6 text-ink-soft/75">
                    {insight.firstStep.time}
                  </p>
                  <p className="mt-2.5 text-[0.78rem] leading-5 text-env-dim">
                    {insight.firstStep.note}
                  </p>
                </div>
              </section>

              {/* ③ 3 个搞钱方向 */}
              <section className="relative border-b border-dashed border-ink-soft/25 py-6">
                <SectionTag index="03" label="3 个搞钱方向" icon={Lightbulb} />
                {/* v2.0 期望月增收档位切换：卡面可改，改后重算方向与愿景量级 */}
                <div className="mt-3 flex flex-wrap items-center gap-1.5" data-testid="insight-tier-switcher">
                  <span className="text-[0.75rem] text-env-dim">当前按档位：</span>
                  {INCOME_TIER_OPTIONS.map((opt) => {
                    const active = opt.id === incomeTier;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleChangeTier(opt.id)}
                        aria-pressed={active}
                        className={`rounded-full border px-2.5 py-0.5 text-[0.75rem] font-medium transition-colors ${
                          active
                            ? 'border-env-seal-deep bg-env-seal-deep text-white'
                            : 'border-ink-soft/20 bg-env-card text-ink-soft/80 hover:border-env-seal-deep/50'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                <div className="mt-4 flex flex-col gap-4">
                  {insight.directions.map((dir, i) => (
                    <div key={dir.title} className="rounded-2xl border border-ink-soft/15 bg-env-card p-4 shadow-[0_4px_14px_-10px_rgb(58_45_34/0.4)]">
                      <div className="flex items-start gap-3">
                        <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-env-seal-deep/10 font-serif text-sm text-env-seal-deep">
                          {i + 1}
                        </span>
                        <h3 className="pt-0.5 text-[0.95rem] font-semibold leading-6 text-ink-soft">
                          {dir.title}
                        </h3>
                      </div>
                      <p className="mt-2.5 border-l-2 border-env-gold/60 pl-3 font-serif text-[0.85rem] leading-6 text-env-dim">
                        {dir.quote}
                      </p>
                      <p className="mt-2.5 text-[0.83rem] leading-6 text-ink-soft/80">
                        {dir.logic}
                      </p>
                      <p className="mt-2 rounded-xl bg-moss/12 px-3 py-2.5 text-[0.8rem] leading-5 text-moss-deep">
                        低成本验证：{dir.verification}
                      </p>
                      {dir.idealEcho ? (
                        <p className="mt-2 inline-flex items-center gap-1.5 text-[0.8rem] font-medium text-env-gold">
                          <Sparkles className="size-3.5 shrink-0" />
                          {dir.idealEcho}
                        </p>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => setActiveDir(dir)}
                        className="mt-3 inline-flex items-center gap-1 text-[0.8rem] font-semibold text-env-seal-deep transition active:scale-[0.98]"
                      >
                        继续深入这个方向
                        <ChevronRight className="size-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </section>

              {/* ④ 这扇门的两边（从第 2 位移到方向之后当回声） */}
              <section className="relative border-b border-dashed border-ink-soft/25 py-6">
                <SectionTag index="04" label="这扇门的两边" icon={GitCompareArrows} />
                <div className="mt-4 flex flex-col gap-3">
                  <div className="rounded-2xl border border-ink-soft/15 bg-ink-soft/[0.045] p-4">
                    <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-env-dim">
                      <span className="size-1.5 rounded-full bg-env-dim/50" />
                      现在的你（还在夜里）
                    </p>
                    <ul className="mt-2.5 flex flex-col gap-2">
                      {insight.twoYou.now.map((t) => (
                        <li key={t} className="flex items-start gap-2 text-[0.8rem] leading-5 text-ink-soft/70">
                          <span className="mt-[0.55em] size-1 shrink-0 rounded-full bg-env-dim/40" />
                          {t}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <p className="flex items-center justify-center gap-2 font-serif text-sm text-env-gold">
                    <span className="h-px w-8 bg-env-gold/40" />
                    你只差一个天亮
                    <span className="h-px w-8 bg-env-gold/40" />
                  </p>

                  <div className="rounded-2xl border border-env-gold/45 bg-gradient-to-b from-brand/10 to-gold/25 p-4 shadow-[0_8px_24px_-14px_rgb(240_101_74/0.4)]">
                    <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-env-seal-deep">
                      <span className="size-1.5 rounded-full bg-env-seal-deep" />
                      门后的你（天亮了）
                    </p>
                    <ul className="mt-2.5 flex flex-col gap-2">
                      {insight.twoYou.future.map((t) => (
                        <li key={t} className="flex items-start gap-2 text-[0.8rem] leading-5 text-ink-soft/85">
                          <span className="mt-[0.55em] size-1 shrink-0 rounded-full bg-env-seal-deep/70" />
                          {t}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </section>

              {/* ⑤ 选型逻辑（3 条） */}
              <section className="relative py-6">
                <SectionTag index="05" label="为什么是这三个" icon={ListChecks} />
                <ul className="mt-4 flex flex-col gap-2.5">
                  {insight.whyThese.map((w) => (
                    <li key={w} className="flex items-start gap-2.5 text-[0.85rem] leading-6 text-ink-soft/85">
                      <span className="mt-[0.6em] size-1.5 shrink-0 rounded-full bg-env-gold" />
                      {w}
                    </li>
                  ))}
                </ul>
              </section>

              {/* 落款 */}
              <div className="relative mt-7 flex items-end justify-between">
                <p className="font-serif text-[0.8rem] italic text-env-dim">
                  天亮前 · 言心为你写下
                </p>
                <div className="flex items-center gap-1 text-[0.72rem] text-env-dim">
                  <Heart className="size-3.5" fill="currentColor" strokeWidth={0} />
                  言心 yanxin
                </div>
              </div>
            </div>
          </div>
        </article>

        {/* v2.1 第 1 天升级 + 预期管理卡 + 每日 1 分钟能量账单 + 3/7 天错位副业配方 */}
        <div className="mt-6 space-y-4">
          <Day1UpgradeCard
            answers={answers}
            incomeTier={incomeTier}
            routing={routing}
            insight={insight}
          />
          <ExpectationCard
            onStartDaily={() => {
              document.getElementById('daily-checkin')?.scrollIntoView({ behavior: 'smooth' });
            }}
          />
          {profile ? (
            <>
              {profile.dailyEntries.length > 0 ||
              (profile.activeDays[0] && profile.todayDate > profile.activeDays[0]) ? (
                <DailyCheckinCard profile={profile} onUpdated={refreshProfile} />
              ) : (
                <section
                  id="daily-checkin"
                  data-testid="daily-checkin-tomorrow"
                  className="rounded-[20px] border border-dashed border-line bg-cream/40 p-5"
                >
                  <p className="text-[12px] font-semibold text-brand">每日 1 分钟能量账单</p>
                  <p className="mt-1 text-[13.5px] font-medium text-ink">
                    今天已完成第 1 天草图，明天 00:00 起这里会出现每日 1 分钟入口。
                  </p>
                  <p className="mt-1 text-[12px] text-[var(--v2-ink-soft)]">
                    累计满 3 天解锁初版配方（85 分），满 7 天调到 95 分版。
                  </p>
                </section>
              )}
              <RecipeCard
                profile={profile}
                onUpdated={refreshProfile}
                onJumpToAction={() => {
                  if (insight.directions[0]) setActiveDir(insight.directions[0]);
                }}
              />
            </>
          ) : null}
        </div>

        {/* 底部操作 */}
        <footer className="mt-7 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={handleRestart}
            className="inline-flex h-13 items-center gap-2 rounded-2xl border border-border bg-card px-6 text-sm font-medium text-ink transition hover:bg-muted active:scale-[0.98]"
          >
            <RefreshCw className="size-4" />
            重新开始
          </button>
          <button
            type="button"
            onClick={handleShare}
            className="inline-flex h-13 items-center gap-2 rounded-2xl bg-brand px-6 text-sm font-semibold text-white shadow-[0_10px_24px_-10px_rgb(240_101_74/0.7)] transition hover:bg-brand-deep active:scale-[0.98]"
          >
            <Share2 className="size-4" />
            {copied ? '已复制' : '分享这封信'}
          </button>
        </footer>
        <p className="mt-4 text-center text-[0.7rem] text-muted-foreground/80">
          这封信由言心基于你的回答整理，仅供思路参考 · 不构成投资与职业建议
        </p>
        <p
          data-testid="build-version-info"
          className="mt-1 text-center font-mono text-[0.65rem] text-muted-foreground/60"
        >
          {BUILD_INFO.appVersion} · paywall:{BUILD_INFO.paywallMode}
        </p>
      </div>

      {activeDir ? (
        <DeepSheet
          direction={activeDir}
          index={insight.directions.findIndex((d) => d.title === activeDir.title)}
          incomeTier={incomeTier}
          driveLevel={driveLevel}
          ent={ent}
          onSelectDrive={handleSelectDrive}
          onMarkExperienced={handleMarkExperienced}
          onClose={() => setActiveDir(null)}
        />
      ) : null}
    </Shell>
  );
}

function SectionTag({
  index,
  label,
  icon: Icon,
}: {
  index: string;
  label: string;
  icon: typeof Heart;
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="grid size-6 place-items-center rounded-md bg-env-seal-deep/10 text-env-seal-deep">
        <Icon className="size-3.5" strokeWidth={2} />
      </span>
      <span className="font-serif text-sm tracking-widest text-env-gold">
        {index}
      </span>
      <span className="text-[0.82rem] font-semibold tracking-wide text-ink-soft/80">
        {label}
      </span>
    </div>
  );
}