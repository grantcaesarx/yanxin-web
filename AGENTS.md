# 项目上下文

### 版本技术栈

- **Framework**: Next.js 16 (App Router)
- **Core**: React 19
- **Language**: TypeScript 5
- **UI 组件**: shadcn/ui (基于 Radix UI)
- **Styling**: Tailwind CSS 4

## 目录结构

```
├── public/                 # 静态资源
├── scripts/                # 构建与启动脚本
│   ├── build.sh            # 构建脚本
│   ├── dev.sh              # 开发环境启动脚本
│   ├── prepare.sh          # 预处理脚本
│   └── start.sh            # 生产环境启动脚本
├── src/
│   ├── app/                # 页面路由与布局
│   ├── components/ui/      # Shadcn UI 组件库
│   ├── hooks/              # 自定义 Hooks
│   ├── lib/                # 工具库
│   │   └── utils.ts        # 通用工具函数 (cn)
│   └── server.ts           # 自定义服务端入口
├── next.config.ts          # Next.js 配置
├── package.json            # 项目依赖管理
└── tsconfig.json           # TypeScript 配置
```

- 项目文件（如 app 目录、pages 目录、components 等）默认初始化到 `src/` 目录下。

## 包管理规范

**仅允许使用 pnpm** 作为包管理器，**严禁使用 npm 或 yarn**。
**常用命令**：
- 安装依赖：`pnpm add <package>`
- 安装开发依赖：`pnpm add -D <package>`
- 安装所有依赖：`pnpm install`
- 移除依赖：`pnpm remove <package>`

## 开发规范

### 编码规范

- 默认按 TypeScript `strict` 心智写代码；优先复用当前作用域已声明的变量、函数、类型和导入，禁止引用未声明标识符或拼错变量名。
- 禁止隐式 `any` 和 `as any`；函数参数、返回值、解构项、事件对象、`catch` 错误在使用前应有明确类型或先完成类型收窄，并清理未使用的变量和导入。

### next.config 配置规范

- 配置的路径不要写死绝对路径，必须使用 path.resolve(__dirname, ...)、import.meta.dirname 或 process.cwd() 动态拼接。

### Hydration 问题防范

1. 严禁在 JSX 渲染逻辑中直接使用 typeof window、Date.now()、Math.random() 等动态数据。**必须使用 'use client' 并配合 useEffect + useState 确保动态内容仅在客户端挂载后渲染**；同时严禁非法 HTML 嵌套（如 <p> 嵌套 <div>）。
2. **禁止使用 head 标签**，优先使用 metadata，详见文档：https://nextjs.org/docs/app/api-reference/functions/generate-metadata
   1. 三方 CSS、字体等资源可在 `globals.css` 中顶部通过 `@import` 引入或使用 next/font
   2. preload, preconnect, dns-prefetch 通过 ReactDOM 的 preload、preconnect、dns-prefetch 方法引入
   3. json-ld 可阅读 https://nextjs.org/docs/app/guides/json-ld

## UI 设计与组件规范 (UI & Styling Standards)

- 模板默认预装核心组件库 `shadcn/ui`，位于`src/components/ui/`目录下
- Next.js 项目**必须默认**采用 shadcn/ui 组件、风格和规范，**除非用户指定用其他的组件和规范。**

## yanxin（言心）产品模块

移动端优先的 AI 方向梳理 MVP，三路由单页应用，全站「深夜书房」深暖夜色视觉：

```
src/
├── app/
│   ├── layout.tsx           # 根布局：内联主题初始化脚本（防首屏闪）+ suppressHydrationWarning
│   ├── page.tsx             # 落地页（书房的门/咖啡馆门 + 光之门 + 三步说明 + CTA）
│   ├── chat/page.tsx        # 对话页（8 类信息追问 + 选项点选 + 进度 + 危机转介）
│   └── insight/page.tsx     # 洞察卡页（黎明/晨光信封：五部分精品卡片 + 分享/重新开始）
├── components/
│   ├── shell.tsx            # 移动端外壳（桌面居中卡片式，双主题氛围光晕；挂载 ThemeToggle）
│   ├── theme-toggle.tsx     # 双主题切换（deep 深夜书房 / cream 米白咖啡馆，localStorage 记忆）
│   ├── brand.tsx            # 品牌字标「言心 yanxin」
│   ├── ai-avatar.tsx        # AI（姐姐）头像（size/withHalo）
│   ├── light-door.tsx       # 落地页光之门（门缝涌光 + 粒子，色值随主题）
│   ├── portal-entry.tsx     # 「推开这扇门」按钮 + WorldGate 转场触发
│   ├── world-gate.tsx       # 世界切换转场仪式（门外夜色/浅阳 → 书房暖光）
│   ├── chat/                # 对话页子组件（消息流/选项面板/产出卡/危机卡/生成过渡）
│   └── insight/             # 洞察卡页组件（信封卡片/深挖面板/障碍破障）
├── hooks/
│   └── use-chat-flow.ts     # 对话状态机（useReducer）：答案推进/危机/产出/自动生成/持久化
└── lib/
    ├── types.ts             # 领域类型（Question/Answer/Insight/ChatMessage/DeepIdeaCtx）
    ├── questions.ts         # 八类追问题库 + 阈值（MIN_ANSWERS_TO_GENERATE=4）
    ├── safety.ts            # 心理危机检测与温和转介话术（安全红线）
    ├── insight.ts           # mock 洞察生成（inputs->Insight，后续可换真实模型）
    └── session.ts           # 版本化会话存储（schema v2 + 旧存储迁移，localStorage）
```

关键约定：
- **数据流**：对话推进全部收敛在 `useChatFlow`（useReducer 状态机）；回答变化即 `saveSession` 持久化；洞察卡页 `loadSession` 读取 -> `/insight`；`clearSession` 重新开始。
- **流程**：聊天收集 >= 4 类信息即可产出；回答内容存 localStorage 后跳转洞察卡页。
- **接入真实模型**：替换 `src/lib/insight.ts` 的 `createInsightFromAnswers` 与 `src/lib/questions.ts` 题库即可，页面组件无需改动。
- **安全红线**：`src/lib/safety.ts` 关键词命中即触发温和转介（12356 心理援助热线等），不做任何分析建议。
- **双主题规范（重要）**：全站同一套组件，靠 `html[data-theme]`（`deep` 深夜书房默认 / `cream` 米白咖啡馆）+ CSS 变量换肤，禁止维护两套组件、禁止在 JSX 里写死新色值（装饰色一律走 `globals.css` 两套 Token：`--brand/--cream/--ink/--gold/--moss/--lamp/--line/--ink-soft/--env-*/--door-*/--gate-*`）。新增 UI 依赖色必须先在两个主题块各补一个 Token 再引用。
- **视觉规范**：双主题体系见 `DESIGN.md`。深夜版底色 #191310 / 暖白 #F6EDE1 / 珊瑚橙 #F0654A / 香槟金 #E8C08A / 柔和绿 #7DBD95；咖啡馆版底色 #FFF4EE / 深灰 #2D2A26 / 珊瑚橙 #E85D4A / 奶茶金 #C9A87C / 柔和绿 #4A9E6F。信封内页为浅纸深字（env-page），两主题始终成立。
