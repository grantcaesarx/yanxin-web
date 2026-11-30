import { Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * 衍心（姐姐）的头像：暖橙渐变圆 + 柔光 + 星光符号。
 * 温柔、有辨识度、不带"机器人脸"。
 */
export function AiAvatar({
  size = 'md',
  withHalo = false,
  className,
}: {
  size?: 'sm' | 'md' | 'lg';
  withHalo?: boolean;
  className?: string;
}) {
  const sizeCls = {
    sm: 'size-8',
    md: 'size-10',
    lg: 'size-12',
  }[size];

  const iconCls = {
    sm: 'size-4',
    md: 'size-5',
    lg: 'size-6',
  }[size];

  return (
    <span
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand to-[color-mix(in_srgb,var(--brand)_78%,#fff)] text-white shadow-[0_4px_14px_-4px_rgb(240_101_74/0.55)]',
        sizeCls,
        className
      )}
    >
      <Sparkles className={iconCls} strokeWidth={2.1} />
      {withHalo ? (
        <span className="absolute inset-0 -z-10 rounded-full bg-brand/25 blur-md" />
      ) : null}
    </span>
  );
}