import { Heart } from 'lucide-react';
import { cn } from '@/lib/utils';

/** 品牌字标：言心 yanxin */
export function Brand({
  light = false,
  className,
}: {
  /** 深底上使用时传 true（当前无深色场景，保留扩展） */
  light?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn('inline-flex items-center gap-2', light && 'text-white', className)}
    >
      <span className="grid size-8 shrink-0 place-items-center rounded-[0.7rem] bg-brand text-white shadow-[0_4px_12px_-4px_rgb(240_101_74/0.6)]">
        <Heart className="size-4.5" fill="currentColor" strokeWidth={0} />
      </span>
      <span className="text-lg font-semibold tracking-tight text-ink">
        言心
        <span className="ml-1.5 text-[0.72rem] font-medium tracking-[0.18em] text-gold uppercase">
          yanxin
        </span>
      </span>
    </span>
  );
}