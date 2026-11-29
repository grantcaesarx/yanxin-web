/** 移动端优先的页面外壳：桌面端呈现"居中卡片式手机壳"。 */

export function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative min-h-dvh bg-cream">
      {/* 桌面端氛围光晕 */}
      <div aria-hidden className="pointer-events-none fixed inset-0 hidden md:block">
        <div className="absolute -top-40 -left-32 size-[460px] rounded-full bg-brand/10 blur-3xl" />
        <div className="absolute -bottom-48 -right-32 size-[520px] rounded-full bg-gold/25 blur-3xl" />
        <div className="absolute top-1/3 right-[12%] size-64 rounded-full bg-moss/10 blur-3xl" />
      </div>

      <div className="relative mx-auto flex min-h-dvh w-full max-w-[430px] flex-col bg-cream shadow-[0_24px_80px_-24px_rgb(201_168_124/0.5)] md:my-8 md:min-h-[calc(100dvh-4rem)] md:rounded-[2rem] md:border md:border-border/80">
        {children}
      </div>
    </div>
  );
}