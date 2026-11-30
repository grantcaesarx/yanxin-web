'use client';

import { useEffect, useRef } from 'react';
import { trackLandingView } from '@/lib/events/funnel';

/**
 * 落地页可见事件（契约 §3 第 1 行）：唯一新增的 UI 文件。
 * 不含视觉：不渲染 DOM、不读尺寸与位置，只在客户端挂载后发一次
 * （StrictMode 双调用用 ref 去重）。
 */
export function LandingBeacon() {
  const fired = useRef(false);

  useEffect(() => {
    if (fired.current) return;
    fired.current = true;
    trackLandingView();
  }, []);

  return null;
}
