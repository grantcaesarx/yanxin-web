/** 移动端优先的页面外壳：桌面端呈现"居中卡片式手机壳"，深夜书房氛围光。 */

export function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative min-h-dvh bg-cream">
      {/* 桌面端氛围光晕（深夜书房：上方一盏台灯，两侧暖金晕染） */}
      <div aria-hidden className="pointer-events-none fixed inset-0 hidden md:block">
        <div className="absolute -top-40 left-1/2 size-[520px] -translate-x-1/2 rounded-full bg-[#ffb066]/10 blur-3xl" />
        <div className="absolute -bottom-48 -left-32 size-[460px] rounded-full bg-brand/10 blur-3xl" />
        <div className="absolute -right-32 -bottom-32 size-[480px] rounded-full bg-gold/12 blur-3xl" />
      </div>

      <div className="relative mx-auto flex min-h-dvh w-full max-w-[430px] flex-col bg-cream shadow-[0_24px_80px_-24px_rgb(0_0_0/0.55)] md:my-8 md:min-h-[calc(100dvh-4rem)] md:rounded-[2rem] md:border md:border-[#4a3a2c]/60">
        {children}
      </div>
    </div>
  );
}