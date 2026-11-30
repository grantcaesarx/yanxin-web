import { Compass, DoorOpen, Feather, MessageCircle, ShieldCheck } from 'lucide-react';
import { Shell } from '@/components/shell';
import { Brand } from '@/components/brand';
import { LightDoor } from '@/components/light-door';
import { PortalEntry } from '@/components/portal-entry';
import { LandingBeacon } from '@/components/telemetry/landing-beacon';

const STEPS = [
  {
    index: '01',
    icon: DoorOpen,
    title: '推开门，坐下来',
    desc: '把能力、经历、烦心事，还有你理想里的日子，用自己平常的话讲一遍——不用整理，不用完美。',
  },
  {
    index: '02',
    icon: MessageCircle,
    title: '姐姐在灯下听你说完',
    desc: '几道温柔的追问 + 一个理想锚点，一盏灯下，方向慢慢透出光来。',
  },
  {
    index: '03',
    icon: Feather,
    title: '天亮时，带走那封信',
    desc: '一张洞察卡、3 个方向、10+ 条行动灵感——今天就能迈出第一步。',
  },
];

export default function LandingPage() {
  return (
    <Shell>
      <LandingBeacon />
      <div className="flex flex-1 flex-col px-6 pt-6 pb-8">
        {/* 顶栏 */}
        <header className="flex items-center justify-between">
          <Brand />
          <span className="text-xs text-muted-foreground">深夜书房 · 灯还亮着</span>
        </header>

        {/* Hero */}
        <section className="pt-12 pb-10">
          <div className="mb-6 inline-flex items-center gap-1.5 rounded-full border border-gold/30 bg-card px-3 py-1.5 text-xs text-gold">
            <Feather className="size-3.5" />
            另一个你，正在门后等你
          </div>

          <h1 className="text-[2.05rem] leading-[1.2] font-bold tracking-tight text-ink">
            把你会的东西，变成
            <span className="relative text-brand">
              这周就能做的第一步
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
            夜深了，书房里那盏灯还亮着——是留给你的。
            把现在的纠结、犹豫、想做又没做的事留在门外，
            推开它，把「会的东西」变成
            <span className="font-medium text-ink">真正动手的第一步</span>。
          </p>

          {/* 光之门 */}
          <div className="mt-9">
            <LightDoor />
          </div>

          <div className="mt-9">
            <PortalEntry />
          </div>
        </section>

        {/* 三步说明 */}
        <section className="pt-2">
          <div className="mb-5 flex items-center gap-3">
            <span className="h-px flex-1 bg-border" />
            <h2 className="text-sm font-semibold tracking-wide text-ink/70">
              今晚会发生什么
            </h2>
            <span className="h-px flex-1 bg-border" />
          </div>

          <ol className="flex flex-col gap-3.5">
            {STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <li
                  key={step.index}
                  className="relative flex gap-4 rounded-2xl border border-border/70 bg-card p-4 shadow-[0_6px_20px_-12px_rgb(0_0_0/0.5)]"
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
              <span className="font-semibold text-ink"> 全国心理援助热线 <a href="tel:12356" className="underline decoration-brand/30 underline-offset-2">12356</a></span>
              （24 小时），先照顾好自己。
            </p>
          </div>
          <p className="mt-5 flex items-center justify-center gap-1.5 text-center text-[0.7rem] text-muted-foreground/80">
            <Compass className="size-3" />
            © 2025 言心 yanxin · 温柔地陪你把路走顺
          </p>
        </section>
      </div>
    </Shell>
  );
}