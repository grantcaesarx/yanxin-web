'use client';

import { useEffect, useMemo, useState } from 'react';
import type { Answer, IncomeTier, Insight } from '@/lib/types';

interface Day1ModelData {
  headline: string;
  summary: string;
  copyableArtifact: string;
  pitfallsSaved: string[];
  followUpQuestion: string;
}

function buildLocalDay1(insight: Insight): Day1ModelData {
  const topDir = insight.directions[0];
  const topIdea = topDir?.deep[0];
  return {
    headline: insight.theme,
    summary: insight.aboutYou[0] ?? '先从你最顺手的一件事做最小验证。',
    copyableArtifact: topIdea
      ? `【${topIdea.title}】\n第一步：${topIdea.how}\n切入句：${topIdea.hook}`
      : '先写一段 100 字以内的小服务说明，发给 3 位熟悉你的朋友问一句"如果你遇到这个问题，会愿意花多少钱让我帮你省掉麻烦？"',
    pitfallsSaved: [
      '先不急着注册公司或囤货，先用一次真实交付验证有人愿意买单',
      '先不做大而全的定位，只盯住一个你顺手就能帮人省时间的小问题',
    ],
    followUpQuestion: '上面这条最小动作里，哪一步最让你觉得今晚就能花 20 分钟试一下？',
  };
}

/**
 * v2.1 第 1 天升级卡（PRD v1.2 V21-R3）：
 * - 状态标签「初步草图 · 60 分」；
 * - 「今晚第一步」可一键复制成品 + 「帮你省了哪些弯路」1–3 条；
 * - 调用 `/api/generate` (`task: 'day1'`)，无 Key/超时/故障时静默使用本地保底。
 */
export function Day1UpgradeCard({
  answers,
  incomeTier,
  routing,
  insight,
}: {
  answers: Answer[];
  incomeTier: IncomeTier;
  routing?: 'money' | 'craft' | null;
  insight: Insight;
}) {
  const fallbackData = useMemo(() => buildLocalDay1(insight), [insight]);
  const [data, setData] = useState<Day1ModelData>(fallbackData);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setData(fallbackData);
    if (answers.length === 0) return;

    const cacheKey = `yanxin:day1:${incomeTier}:${routing ?? 'none'}:${answers.map((a) => a.raw).join('|').slice(0, 120)}`;
    try {
      const cached = window.sessionStorage.getItem(cacheKey);
      if (cached) {
        setData(JSON.parse(cached) as Day1ModelData);
        return;
      }
    } catch {
      /* 忽略 sessionStorage 异常 */
    }

    let cancelled = false;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 15_000);

    void (async () => {
      try {
        const res = await fetch('/api/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            task: 'day1',
            payload: {
              answers,
              incomeTier,
              ...(routing ? { routing } : {}),
            },
          }),
        });
        if (!res.ok || cancelled) return;
        const json = (await res.json()) as {
          crisis?: boolean;
          data?: Day1ModelData | null;
        };
        if (!cancelled && !json.crisis && json.data?.copyableArtifact) {
          setData(json.data);
          try {
            window.sessionStorage.setItem(cacheKey, JSON.stringify(json.data));
          } catch {
            /* 忽略 */
          }
        }
      } catch {
        /* 静默保底，不展示任何错误提示 */
      } finally {
        window.clearTimeout(timer);
      }
    })();

    return () => {
      cancelled = true;
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [answers, incomeTier, routing, fallbackData]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(data.copyableArtifact);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      /* 忽略剪贴板权限异常 */
    }
  };

  return (
    <section
      data-testid="day1-upgrade-card"
      className="rounded-[20px] border border-line bg-card p-5 shadow-xs"
    >
      <div className="flex items-center justify-between gap-2">
        <span
          data-testid="draft60-badge"
          className="rounded-full bg-[color-mix(in_srgb,var(--brand)_12%,var(--card))] px-2.5 py-1 text-[11.5px] font-semibold text-brand"
        >
          初步草图 · 60 分
        </span>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="text-[12px] font-medium text-brand hover:underline"
        >
          {copied ? '已复制成品' : '一键复制成品'}
        </button>
      </div>

      <p className="mt-3 text-[13px] font-semibold text-ink">今晚第一步 · 可直接抄作业的成品</p>
      <pre className="mt-2 whitespace-pre-wrap rounded-xl bg-cream/70 p-3.5 font-sans text-[13px] leading-[1.7] text-ink">
        {data.copyableArtifact}
      </pre>

      <p className="mt-4 text-[13px] font-semibold text-ink">帮你省了哪些弯路</p>
      <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[13px] leading-[1.65] text-[var(--v2-ink-soft)]">
        {data.pitfallsSaved.slice(0, 3).map((item, idx) => (
          <li key={idx}>{item}</li>
        ))}
      </ul>
    </section>
  );
}
