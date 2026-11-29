'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  CalendarDays,
  ChevronRight,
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
import { loadInsight, clearSession } from '@/lib/storage';
import type { Direction, Insight } from '@/lib/types';

function formatDate(ts: number) {
  const d = new Date(ts);
  return `${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日`;
}

/** 洞察卡页：先读本地会话；没有就引导去对话 */
export function InsightScreen() {
  const router = useRouter();
  const [insight, setInsight] = useState<Insight | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [activeDir, setActiveDir] = useState<Direction | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setInsight(loadInsight());
    setLoaded(true);
  }, []);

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
          <h1 className="text-xl font-semibold text-ink">还没有你的洞察卡</h1>
          <p className="text-sm leading-6 text-muted-foreground">
            先和言心聊几分钟，把你的经历和本事讲出来，
            这里就会长出一张属于你的方向卡。
          </p>
          <Link
            href="/chat"
            className="mt-2 inline-flex h-12 items-center justify-center rounded-2xl bg-brand px-8 text-sm font-semibold text-white shadow-[0_10px_24px_-10px_rgb(232_93_74/0.7)] transition hover:bg-brand-deep active:scale-[0.98]"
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
        {/* 卡片顶部水印 */}
        <header className="mb-6 flex items-center justify-between">
          <Brand />
          <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <CalendarDays className="size-3.5 text-gold" />
            {formatDate(insight.createdAt)}
          </span>
        </header>

        {/* 卡片主体 */}
        <article className="overflow-hidden rounded-[1.75rem] border border-border/80 bg-card shadow-[0_20px_60px_-30px_rgb(201_168_124/0.6)]">
          {/* 卡头渐变条 */}
          <div className="h-2 bg-gradient-to-r from-brand via-[#f09277] to-gold" />

          <div className="px-5 py-6 sm:px-6">
            {/* ① 关于你 */}
            <section className="border-b border-dashed border-border pb-6">
              <SectionTag index="01" label="关于你" icon={Heart} />
              <h2 className="mt-3 font-serif text-[1.55rem] leading-snug font-semibold text-ink">
                {insight.theme}
              </h2>
              <div className="mt-4 flex flex-col gap-3">
                {insight.aboutYou.map((p) => (
                  <p key={p} className="text-[0.88rem] leading-6 text-ink/80">
                    {p}
                  </p>
                ))}
              </div>
            </section>

            {/* ② 3 个搞钱方向 */}
            <section className="border-b border-dashed border-border py-6">
              <SectionTag index="02" label="3 个搞钱方向" icon={Lightbulb} />
              <div className="mt-4 flex flex-col gap-4">
                {insight.directions.map((dir, i) => (
                  <div
                    key={dir.title}
                    className="rounded-2xl border border-gold/25 bg-cream/60 p-4"
                  >
                    <div className="flex items-start gap-3">
                      <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-brand/10 font-serif text-sm text-brand">
                        {i + 1}
                      </span>
                      <h3 className="pt-0.5 text-[0.95rem] font-semibold leading-6 text-ink">
                        {dir.title}
                      </h3>
                    </div>
                    <p className="mt-2.5 border-l-2 border-gold/50 pl-3 font-serif text-[0.85rem] leading-6 text-gold">
                      {dir.quote}
                    </p>
                    <p className="mt-2.5 text-[0.83rem] leading-6 text-ink/75">
                      {dir.logic}
                    </p>
                    <p className="mt-2 rounded-xl bg-moss/10 px-3 py-2.5 text-[0.8rem] leading-5 text-moss">
                      低成本验证：{dir.verification}
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveDir(dir)}
                      className="mt-3 inline-flex items-center gap-1 text-[0.8rem] font-semibold text-brand transition active:scale-[0.98]"
                    >
                      继续深入这个方向
                      <ChevronRight className="size-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </section>

            {/* ③ 这周能做的第一步 */}
            <section className="border-b border-dashed border-border py-6">
              <SectionTag index="03" label="这周能做的第一步" icon={Target} />
              <div className="mt-4 rounded-2xl border border-brand/25 bg-brand/[0.07] p-4">
                <p className="font-serif text-lg font-semibold text-brand">
                  先完成 1 次「最小闭环」
                </p>
                <p className="mt-2.5 text-[0.88rem] leading-6 text-ink/85">
                  {insight.firstStep.action}
                </p>
                <p className="mt-2 text-[0.82rem] leading-6 text-ink/70">
                  {insight.firstStep.time}
                </p>
                <p className="mt-2.5 text-[0.78rem] leading-5 text-muted-foreground">
                  {insight.firstStep.note}
                </p>
              </div>
            </section>

            {/* ④ 选型逻辑 */}
            <section className="border-b border-dashed border-border py-6">
              <SectionTag index="04" label="为什么是这 3 个方向" icon={ListChecks} />
              <ul className="mt-4 flex flex-col gap-2.5">
                {insight.whyThese.map((w) => (
                  <li
                    key={w}
                    className="flex items-start gap-2.5 text-[0.85rem] leading-6 text-ink/80"
                  >
                    <span className="mt-[0.6em] size-1.5 shrink-0 rounded-full bg-gold" />
                    {w}
                  </li>
                ))}
              </ul>
            </section>

            {/* ⑤ 继续深入钩子 */}
            <section className="pt-6">
              <SectionTag index="05" label="还想走得更远" icon={Sparkles} />
              <p className="mt-3 text-[0.82rem] leading-6 text-muted-foreground">
                每个方向下面都藏着 10+ 条贴着你的行动灵感。
                挑一个最心动的，点开看看怎么走得更远：
              </p>
              <div className="mt-3 flex flex-col gap-2">
                {insight.directions.map((dir, i) => (
                  <button
                    key={dir.title}
                    type="button"
                    onClick={() => setActiveDir(dir)}
                    className="flex w-full items-center justify-between gap-2 rounded-2xl border border-gold/25 bg-cream px-4 py-3 text-left transition hover:border-brand/50 hover:bg-brand/5 active:scale-[0.99]"
                  >
                    <span className="min-w-0 text-[0.85rem] font-medium text-ink">
                      <span className="mr-2 font-serif text-brand tabular-nums">
                        {i + 1}
                      </span>
                      <span className="truncate">{dir.title}</span>
                    </span>
                    <ChevronRight className="size-4 shrink-0 text-brand/70" />
                  </button>
                ))}
              </div>
            </section>
          </div>
        </article>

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
            className="inline-flex h-13 items-center gap-2 rounded-2xl bg-brand px-6 text-sm font-semibold text-white shadow-[0_10px_24px_-10px_rgb(232_93_74/0.7)] transition hover:bg-brand-deep active:scale-[0.98]"
          >
            <Share2 className="size-4" />
            {copied ? '已复制' : '分享这张卡'}
          </button>
        </footer>
        <p className="mt-4 text-center text-[0.7rem] text-muted-foreground/80">
          洞察卡由言心基于你的回答整理，仅供思路参考 · 不构成投资与职业建议
        </p>
      </div>

      {activeDir ? (
        <DeepSheet
          direction={activeDir}
          index={insight.directions.findIndex((d) => d.title === activeDir.title)}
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
      <span className="grid size-6 place-items-center rounded-md bg-brand/10 text-brand">
        <Icon className="size-3.5" strokeWidth={2} />
      </span>
      <span className="font-serif text-sm tracking-widest text-gold">
        {index}
      </span>
      <span className="text-[0.82rem] font-semibold tracking-wide text-ink/70">
        {label}
      </span>
    </div>
  );
}