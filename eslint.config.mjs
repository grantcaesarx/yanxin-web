import nextTs from 'eslint-config-next/typescript';
import nextVitals from 'eslint-config-next/core-web-vitals';
import { defineConfig, globalIgnores } from 'eslint/config';

const syntaxRules = [
  {
    selector: 'JSXOpeningElement[name.name="head"]',
    message:
      '禁止使用 head 标签，优先使用 metadata。三方 CSS、字体等资源可以在 globals.css 中顶部通过 @import 引入或者使用 next/font；preload, preconnect, dns-prefetch 通过 ReactDOM 的 preload、preconnect、dns-prefetch 方法引入；json-ld 可阅读 https://nextjs.org/docs/app/guides/json-ld',
  },
];

const nextConfigRestrictedSyntaxRules = [
  {
    selector:
      'Property[key.name=/^(root|outputFileTracingRoot)$/] > Literal[value=/^\\//]',
    message:
      '禁止在 next.config 中写死绝对路径，请改用 path.resolve(__dirname, ...)、import.meta.dirname 或 process.cwd() 动态拼接。',
  },
];

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    settings: {
      // node_modules 里的 barrel 包（lucide-react 等）不参与 ExportMap 构建，
      // import/no-cycle 只需要项目源码的依赖图。
      'import/ignore': ['/node_modules/'],
    },
    rules: {
      'import/no-cycle': ['error', { ignoreExternal: true }],
      'react-hooks/set-state-in-effect': 'off',
      'no-restricted-syntax': ['error', ...syntaxRules],
    },
  },
  {
    files: ['next.config.ts'],
    rules: {
      'no-restricted-syntax': ['error', ...nextConfigRestrictedSyntaxRules],
    },
  },
  // 事件契约 §5 的结构防线：上报只能经 funnel.ts 的语义函数，
  // 组件不得直接触达唯一出口或 sink，也不得引第三方分析 SDK。
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/lib/events/**', 'src/components/telemetry/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/lib/events/sink', '@/lib/events/index'],
              message:
                '只允许经 src/lib/events/funnel.ts 的语义函数上报事件；组件不得直接触达出口或 sink。',
            },
            {
              group: ['posthog-js', '@vercel/analytics', '@sentry/*', '*gtag*'],
              message: 'v1 明确不接任何第三方分析 SDK。',
            },
          ],
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next (trailing slash prunes the whole
    // directory instead of walking into it):
    '.next/',
    'out/',
    'build/',
    'next-env.d.ts',
    // Build artifacts:
    'server.js',
    'dist/',
    // Script files (CommonJS):
    'scripts/**/*.{js,cjs}',
  ]),
]);

export default eslintConfig;
