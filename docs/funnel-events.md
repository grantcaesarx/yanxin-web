# 事件接口（v1 默认关闭）

实现依据：**《衍心 v1 事件契约 v0.1》**（软件架构师，2026-11-30，随本批一起交付）。
字段表、事件语义、永不发送清单都在那份契约里，本文件只写**代码落在哪、怎么验**，
避免两处字段表各自漂移。

## 开关

| 用途 | 方式 |
| --- | --- |
| 构建期（唯一正式开关） | `NEXT_PUBLIC_YANXIN_EVENTS=1` 后重新构建部署 |
| 敏感事件（单独一道） | `NEXT_PUBLIC_YANXIN_EVENTS_SENSITIVE=1`，且总开关必须已开 |
| 自检 | `pnpm test:events`（三个开关组合各起一个进程跑断言） |

未设变量时每个埋点第一行 `return`：不写存储、不生成标识符、不发请求、
不新增路由；页面仍是全 Static。

## 代码落点

```
src/lib/events/types.ts   事件联合类型 + 信封（唯一 schema 真相）
src/lib/events/ids.ts     session（当日轮换）/ run_id
src/lib/events/funnel.ts  6 个漏斗语义函数 + 1 个敏感函数
src/lib/events/index.ts   唯一出口 emit() / emitSensitive()
src/lib/events/sink.ts    Sink 接口 + NullSink（v1 不发送）
src/components/telemetry/landing-beacon.tsx   落地页可见（零视觉）
```

`app_version` = 构建时的短提交 SHA，由 `scripts/build.sh` 注入
（无 git 时退化为 `unknown`），不写死。

## 结构防线

- `eslint.config.mjs`：`src/**` 里除 `src/lib/events/**` 与
  `src/components/telemetry/**` 外，禁止 import `@/lib/events/index`、
  `@/lib/events/sink` 和任何第三方分析 SDK。
- `scripts/events-contract-types.ts`：三条负向类型断言（漏 `step`、
  未定义事件名、事件里塞 `raw_text`），随 `pnpm ts-check` 一起跑；
  防线失效时 tsc 会先失败。

## 关闭态自检（契约 §6.1）

```bash
pnpm build                      # 路由表全 ○ (Static)，无 /api/events
pnpm ts-check                   # 含三条负向断言
pnpm test:events                # closed / open / sensitive
grep -rn "lib/events" src --exclude-dir=events   # 只应命中调用点
```

真机走查（落地 → 点门 → 8 题 → 生成 → 洞察）只看三件事：Network 里
非本源请求 0 条、`localStorage` 不出现 `yanxin:sid`、`document.cookie` 为空。

## 100 用户后打开（契约 §6.2）

1. `src/lib/events/sink.ts` 加 `HttpSink`（批量 ≤20 / 10s 或 pagehide flush）。
2. 新增 `src/app/api/events/route.ts`（白名单重建对象、NDJSON 追加、不记 IP/UA）。
3. `src/lib/events/index.ts` 初始 sink 换成 `new HttpSink('/api/events')`。
4. 部署环境加 `NEXT_PUBLIC_YANXIN_EVENTS=1` 重新部署。

调用点与组件一行不改。敏感事件另行过合规评审后再开。

一个打开前的硬前提：部署必须是 https（`crypto.randomUUID` 只在安全上下文可用；
本地 `127.0.0.1` 也算安全上下文），否则每次埋点会在取 `event_id` 时抛错。
