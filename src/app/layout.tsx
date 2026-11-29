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
  themeColor: '#191310',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      {/* suppressHydrationWarning: 忽略 Grammarly 等浏览器扩展向 <body> 注入
          data-gr-ext-installed 等属性导致的水合属性不一致，避免 hydration 报错拦截页 */}
      <body suppressHydrationWarning className="antialiased paper-noise">
        {children}
      </body>
    </html>
  );
}