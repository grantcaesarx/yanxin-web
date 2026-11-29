import Link from 'next/link';
import { ArrowRight, Compass, MessageCircle, ShieldCheck, Sparkles } from 'lucide-react';
import { Shell } from '@/components/shell';
import { Brand } from '@/components/brand';

const STEPS = [
  {
    index: '01',
    icon: MessageCircle,
    title: '讲出你的经历',
    desc: '能力、经历、兴趣、时间……用你平常的话说一遍，不用整理，不用完美。',
  },
  {
    index: '02',
    icon: Sparkles,
    title: '言心一点点追问',
    desc: '每条问题都有选项可以点选，说不上来的也能自己写。6 步左右，不追到你把话说完。',
  },
  {
    index: '03',
    icon: Compass,
    title: '拿到你的洞察卡',
    desc: '3 个可以低成本验证的搞钱方向，加上这周就能做的第一步。',
  },
];

export default function LandingPage() {
  return (
    <Shell>
      <div className="flex flex-1 flex-col px-6 pt-6 pb-8">
        {/* 顶栏 */}
        <header className="flex items-center justify-between">
          <Brand />
          <span className="text-xs text-muted-foreground">本周就能落地</span>
        </header>

        {/* Hero */}
        <section className="pt-14 pb-12">
          <div className="mb-6 inline-flex items-center gap-1.5 rounded-full border border-gold/30 bg-card px-3 py-1.5 text-xs text-gold">
            <Sparkles className="size-3.5" />
            不画饼 · 只给这周能做的第一步
          </div>

          <h1 className="text-[2.05rem] leading-[1.22] font-bold tracking-tight text-ink">
            把你会的东西，
            <br />
            变成这周就能做的
            <span className="relative text-brand">
              第一步
              <svg
                aria-hidden
                viewBox="0 0 120 10"
                className="absolute -bottom-1 left-0 w-full text-gold/70"
                fill="none"
                preserveAspectRatio="none"
              >
                <path
                  d="M2 8 C 30 2, 90 2, 118 7"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
              </svg>
            </span>
          </h1>

          <p className="mt-5 text-[0.95rem] leading-7 text-muted-foreground">
            「言心」像一位帮你梳理方向的姐姐：听你讲完经历，帮你把
            <span className="font-medium text-ink">「不觉得是技能」的东西</span>
            抖出来，变成有人愿意付费的方向。
          </p>

          <div className="mt-9 flex flex-col items-stretch gap-3">
            <Link
              href="/chat"
              className="group inline-flex h-14 items-center justify-center gap-2 rounded-2xl bg-brand px-6 text-base font-semibold text-white shadow-[0_10px_24px_-8px_rgb(232_93_74/0.65)] transition active:scale-[0.98] hover:bg-brand-deep"
            >
              免费找到我的方向
              <ArrowRight className="size-5 transition-transform group-hover:translate-x-0.5" />
            </Link>
            <p className="text-center text-xs text-muted-foreground">
              约 3 分钟 · 全程不需要注册
            </p>
          </div>
        </section>

        {/* 三步说明 */}
        <section className="pt-2">
          <div className="mb-5 flex items-center gap-3">
            <span className="h-px flex-1 bg-border" />
            <h2 className="text-sm font-semibold tracking-wide text-ink/70">
              怎么发生的
            </h2>
            <span className="h-px flex-1 bg-border" />
          </div>

          <ol className="flex flex-col gap-3.5">
            {STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <li
                  key={step.index}
                  className="relative flex gap-4 rounded-2xl border border-border/70 bg-card p-4 shadow-[0_6px_20px_-12px_rgb(201_168_124/0.5)]"
                >
                  <span className="font-serif text-sm tracking-widest text-gold">
                    {step.index}
                  </span>
                  <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-brand/10 text-brand">
                    <Icon className="size-4.5" strokeWidth={1.9} />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-[0.95rem] font-semibold text-ink">
                      {step.title}
                    </h3>
                    <p className="mt-1 text-[0.82rem] leading-6 text-muted-foreground">
                      {step.desc}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>

        {/* 信任提示 */}
        <section className="mt-auto pt-10">
          <div className="flex items-start gap-2.5 rounded-2xl bg-muted/70 p-3.5 text-xs leading-5 text-muted-foreground">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-gold" />
            <p>
              言心提供的是方向梳理与思路启发，不替代专业职业咨询或心理、医疗建议。
              如果此刻你正经历低谷、觉得自己撑不下去，请优先联系身边信任的人，或拨打
              <span className="font-semibold text-ink"> 全国心理援助热线 12356</span>
              （24 小时），先照顾好自己。
            </p>
          </div>
          <p className="mt-5 text-center text-[0.7rem] text-muted-foreground/80">
            © 2025 言心 yanxin · 温柔地陪你把路走顺
          </p>
        </section>
      </div>
    </Shell>
  );
}