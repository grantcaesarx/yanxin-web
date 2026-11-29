import { cn } from '@/lib/utils';

/**
 * 「深夜书房的门」：拱形木门 + 门缝透出的台灯暖光（呼吸）+ 门脚涌光 + 金色粒子。
 * 意象：深夜书房里那盏灯还亮着，门缝透出的光在等人推开。
 * 浅色版「米白咖啡馆」：木门变暖阳木色、光晕变暖阳橘、粒子变暖阳亮橘，整体保持咖啡馆明亮气质。
 */
const PARTICLES = [
  { left: '50%', delay: '0s', size: 3 },
  { left: '38%', delay: '0.6s', size: 2 },
  { left: '62%', delay: '1.1s', size: 2.5 },
  { left: '44%', delay: '1.6s', size: 2 },
  { left: '56%', delay: '2s', size: 3 },
  { left: '33%', delay: '0.3s', size: 2 },
  { left: '67%', delay: '1.4s', size: 2.5 },
  { left: '48%', delay: '0.9s', size: 2 },
  { left: '60%', delay: '2.3s', size: 2.5 },
  { left: '40%', delay: '1.9s', size: 2 },
];

export function LightDoor({ className }: { className?: string }) {
  return (
    <div className={cn('relative mx-auto w-full max-w-[300px]', className)}>
      {/* 氛围光：深夜书房=门缝灯光，咖啡馆=暖阳晕染 */}
      <div aria-hidden className="absolute inset-0 -z-10 rounded-[10rem] bg-brand/12 blur-3xl" />
      <div aria-hidden className="absolute -bottom-6 left-1/2 h-24 w-[120%] -translate-x-1/2 rounded-full bg-lamp/14 blur-2xl" />

      {/* 木门框 + 拱形（门色随主题：墨棕木门 / 暖阳木门） */}
      <div className="relative overflow-hidden rounded-t-[11rem] rounded-b-2xl border border-line/70 bg-gradient-to-b from-door-1 via-door-2 to-door-3 shadow-[0_30px_60px_-30px_rgb(0_0_0/0.7)]">
        {/* 门板木纹 */}
        <div
          aria-hidden
          className="absolute inset-0 opacity-40"
          style={{
            backgroundImage:
              'repeating-linear-gradient(90deg, rgba(255,255,255,0.025) 0 2px, transparent 2px 34px)',
          }}
        />
        {/* 中央门缝：灯光透出，呼吸 */}
        <div className="absolute top-[8%] bottom-[6%] left-1/2 w-[10%] -translate-x-1/2">
          <div className="door-slit h-full w-full rounded-full bg-gradient-to-b from-door-slit-1 via-door-slit-2 to-door-slit-3 shadow-[0_0_38px_10px_rgb(255_176_102/0.45)]" />
        </div>
        {/* 门脚涌光 */}
        <div
          aria-hidden
          className="absolute right-[16%] bottom-0 left-[16%] h-8 rounded-t-[14px] bg-gradient-to-b from-lamp/0 to-lamp/28 blur-[2px]"
        />
        {/* 金色/暖阳粒子上升 */}
        {PARTICLES.map((p, i) => (
          <span
            key={i}
            aria-hidden
            className="gate-particle absolute bottom-2 rounded-full bg-lamp-soft"
            style={{
              left: p.left,
              width: p.size,
              height: p.size,
              animationDelay: p.delay,
              boxShadow: '0 0 6px 1px rgb(255 217 168 / 0.55)',
            }}
          />
        ))}
      </div>

      {/* 门把手：一点微光 */}
      <div className="absolute top-[52%] right-[14%] size-3 -translate-y-1/2 rounded-full border border-gold/50 bg-ink-soft shadow-[0_0_10px_2px_rgb(232_192_138/0.25)]" />

      {/* 檐下小灯 */}
      <div aria-hidden className="absolute -top-1 left-1/2 -translate-x-1/2">
        <div className="size-2 rounded-full bg-lamp-soft shadow-[0_0_12px_4px_rgb(255_217_168/0.5)]" />
      </div>
    </div>
  );
}