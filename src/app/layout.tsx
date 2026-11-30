import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: '言心 yanxin | 把你会的东西，变成这周就能做的第一步',
    template: '%s | 言心 yanxin',
  },
  description:
    '言心帮你梳理自身能力、资源与经历，给出 3 个本周就能低成本验证的搞钱方向。不做鸡汤，只给这周能落地的第一步。',
  keywords: [
    '副业',
    '搞钱方向',
    '个人优势',
    '低成本创业',
    '职业方向',
    '能力梳理',
    'AI 助手',
  ],
  authors: [{ name: 'yanxin' }],
  openGraph: {
    title: '言心 yanxin | 把你会的东西，变成这周就能做的第一步',
    description:
      '温和地帮你梳理经历与能力，拿到属于你的 3 个搞钱方向，以及这周就能做的第一步。',
    siteName: 'yanxin',
    locale: 'zh_CN',
    type: 'website',
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  themeColor: '#fff4ee',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
};

const themeInitScript = `(function(){try{var k='yanxin:theme';var t=localStorage.getItem(k);var theme=(t==='deep')?'deep':'cream';var root=document.documentElement;root.dataset.theme=theme;var meta=document.querySelector('meta[name="theme-color"]');if(meta){var colors={deep:'#191310',cream:'#fff4ee'};meta.setAttribute('content',colors[theme]||'#fff4ee');}}catch(e){document.documentElement.dataset.theme='cream';}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" data-theme="cream">
      {/* suppressHydrationWarning: 忽略 Grammarly 等浏览器扩展向 <body> 注入
          data-gr-ext-installed 等属性导致的水合属性不一致，避免 hydration 报错拦截页 */}
      <body suppressHydrationWarning className="antialiased paper-noise">
        {/* 主题初始化：body 开头的同步内联脚本，在 React 水合前就位 data-theme，避免首屏闪烁 */}
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        {children}
      </body>
    </html>
  );
}