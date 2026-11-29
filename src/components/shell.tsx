import { ThemeToggle } from '@/components/theme-toggle';

/** 移动端优先的页面外壳：桌面端呈现"居中卡片式手机壳"，双主题氛围（深夜书房 / 米白咖啡馆）。 */

export function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative min-h-dvh bg-cream">
      {/* 主题切换入口：右上角悬浮（不遮挡内容） */}
      <ThemeToggle />

      {/* 桌面端氛围光晕（深色=书房台灯，浅色=咖啡馆暖阳） */}
      <div aria-hidden className="pointer-events-none fixed inset-0 hidden md:block">
        <div className="absolute -top-40 left-1/2 size-[520px] -translate-x-1/2 rounded-full bg-lamp/10 blur-3xl" />
        <div className="absolute -bottom-48 -left-32 size-[460px] rounded-full bg-brand/10 blur-3xl" />
        <div className="absolute -right-32 -bottom-32 size-[480px] rounded-full bg-gold/15 blur-3xl" />
      </div>

      <div className="relative mx-auto flex min-h-dvh w-full max-w-[430px] flex-col bg-cream shadow-[0_24px_80px_-24px_rgb(0_0_0/0.55)] md:my-8 md:min-h-[calc(100dvh-4rem)] md:rounded-[2rem] md:border md:border-line/60">
        {children}
      </div>
    </div>
  );
}