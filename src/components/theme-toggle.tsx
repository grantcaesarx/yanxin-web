'use client';

import { Moon, Sun } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

export type YanxinTheme = 'deep' | 'cream';

const THEME_KEY = 'yanxin:theme';
const DEFAULT_THEME: YanxinTheme = 'cream';

/** 样式平滑过渡持续时长（与 globals.css .theme-switching 的 0.5s 对齐） */
const TRANSITION_MS = 550;

function applyTheme(theme: YanxinTheme) {
  const root = document.documentElement;
  root.classList.add('theme-switching');
  root.dataset.theme = theme;
  // 同步浏览器 UI 主题色
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', getComputedStyle(root).getPropertyValue('--meta-theme').trim());
  window.setTimeout(() => {
    root.classList.remove('theme-switching');
  }, TRANSITION_MS);
}

/**
 * 双主题切换：深色「深夜书房」/ 浅色「米白温柔咖啡馆」。
 * - 切换入口放 Shell 右上角（fixed），不遮挡内容。
 * - 首次进入默认米白温柔咖啡馆；用户选择写入 localStorage，下次保持。
 */
export function ThemeToggle() {
  const [theme, setTheme] = useState<YanxinTheme>(DEFAULT_THEME);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    const stored = (() => {
      try {
        const raw = window.localStorage.getItem(THEME_KEY);
        return raw === 'cream' || raw === 'deep' ? raw : DEFAULT_THEME;
      } catch {
        return DEFAULT_THEME;
      }
    })();
    // 以 html[data-theme] 为准回填 state（防首屏脚本已设好的不一致）
    const current =
      document.documentElement.dataset.theme === 'cream' ? 'cream' : 'deep';
    const final = stored === 'cream' || current === 'cream' ? 'cream' : 'deep';
    setTheme(final);
  }, []);

  useEffect(
    () => () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    },
    [],
  );

  const toggle = () => {
    const next: YanxinTheme = theme === 'deep' ? 'cream' : 'deep';
    try {
      window.localStorage.setItem(THEME_KEY, next);
    } catch {
      /* 隐私模式等场景忽略 */
    }
    setTheme(next);
    applyTheme(next);
  };

  const isDeep = theme === 'deep';

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={isDeep ? '切换到米白温柔咖啡馆主题' : '切换到深夜书房主题'}
      title={isDeep ? '切到浅色（咖啡馆）' : '切到深色（深夜书房）'}
      className="group fixed top-3 right-3 z-40 flex size-9 items-center justify-center rounded-full border border-border/80 bg-card/80 text-muted-foreground shadow-[0_6px_18px_-8px_rgb(0_0_0/0.35)] backdrop-blur-md transition active:scale-95 hover:text-brand"
    >
      <Sun
        className={`absolute size-4 transition-all duration-300 ${
          isDeep ? 'scale-100 opacity-100 rotate-0' : 'scale-50 opacity-0 -rotate-90'
        }`}
      />
      <Moon
        className={`absolute size-4 transition-all duration-300 ${
          isDeep ? 'scale-50 opacity-0 rotate-90' : 'scale-100 opacity-100 rotate-0'
        }`}
      />
    </button>
  );
}

/** 供 layout 内联脚本使用的主题初始化（防首屏闪烁） */
export const themeInitScript = `(function(){try{var t=localStorage.getItem('${THEME_KEY}');var theme=(t==='deep')?'deep':'cream';var root=document.documentElement;root.dataset.theme=theme;}catch(e){document.documentElement.dataset.theme='${DEFAULT_THEME}';}})();`;