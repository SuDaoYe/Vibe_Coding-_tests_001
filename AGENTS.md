# AI Story Foundry — 项目说明

## 项目概览

AI Story Foundry 是一个 AI 驱动的互动叙事平台，支持单机和联机多人模式。核心流程：故事输入 → Story Bible 生成 → 创建房间 → 选择角色 → 玩家行动 → Rule Engine 结算 → GM 叙事 → 结局。

## 版本技术栈

- **Framework**: Next.js 16 (App Router)
- **Core**: React 19
- **Language**: TypeScript 5
- **UI 组件**: shadcn/ui (基于 Radix UI)
- **Styling**: Tailwind CSS 4
- **WebSocket**: ws (原生 WebSocket)
- **LLM**: coze-coding-dev-sdk

## 目录结构

```
├── src/
│   ├── app/                    # 页面路由与布局
│   │   ├── api/                # API Routes
│   │   │   ├── stories/generate/   # 故事生成
│   │   │   ├── rooms/              # 房间 CRUD
│   │   │   │   ├── [roomId]/
│   │   │   │   │   ├── actions/    # 行动提交
│   │   │   │   │   ├── chat/       # 聊天
│   │   │   │   │   ├── ending/     # 结局
│   │   │   │   │   ├── join/       # 加入房间
│   │   │   │   │   ├── select-role/ # 选择角色
│   │   │   │   │   ├── start/      # 开始游戏
│   │   │   │   │   ├── state/      # 房间状态
│   │   │   │   │   └── players/[playerId]/view/ # 玩家视图
│   │   │   │   └── join/           # 通过房间码加入
│   │   ├── room/[roomId]/      # 游戏房间页面
│   │   ├── ending/[roomId]/    # 结局页面
│   │   └── page.tsx            # 首页
│   ├── components/ui/          # Shadcn UI 组件
│   ├── engine/                 # 游戏引擎
│   │   ├── actionParser.ts     # 行动解析
│   │   ├── ruleEngine.ts       # 规则引擎 (核心)
│   │   ├── knowledgeBoundary.ts # 知识边界 & 视图构建
│   │   ├── demoStoryBible.ts   # Demo 故事剧本
│   │   └── storyBibleValidator.ts # 剧本校验
│   ├── lib/
│   │   ├── roomManager.ts      # 房间管理 (内存存储)
│   │   ├── llmProvider.ts      # LLM 调用封装
│   │   ├── ws-client.ts        # WebSocket 客户端工具
│   │   └── utils.ts            # 通用工具
│   ├── types/
│   │   ├── story.ts            # 核心 StoryBible/WorldState 类型
│   │   ├── room.ts             # 房间类型
│   │   ├── action.ts           # 行动类型
│   │   └── chat.ts             # 聊天类型
│   └── server.ts               # 自定义 Next.js 服务器 (含 WebSocket)
├── scripts/                    # 构建与启动脚本
├── DESIGN.md                   # 设计规范
└── .coze                       # Coze CLI 配置
```

## 构建与启动命令

- **开发**: `coze dev` 或 `pnpm dev` (端口 5000)
- **构建**: `coze build` 或 `pnpm build && pnpm tsup src/server.ts --format cjs --platform node --target node20 --outDir dist`
- **生产**: `coze start` 或 `node dist/server.js`

## 核心业务流程

### 单机模式
1. 用户点击"快速体验" → POST `/api/stories/generate` (is_demo=true) → 创建房间并跳转
2. 用户在房间页选择角色 → POST `/api/rooms/{id}/select-role`
3. 开始游戏 → POST `/api/rooms/{id}/start` → 返回开场叙事
4. 输入行动 → POST `/api/rooms/{id}/actions` → Rule Engine 结算 → GM 叙事
5. 达成结局条件 → 自动跳转结局页

### 联机模式
1. 主机创建房间 → POST `/api/rooms` (mode=multi)
2. 其他玩家通过房间码加入 → POST `/api/rooms/join`
3. 所有人选角色后，房主开始游戏
4. WebSocket (`/ws/game`) 实时同步状态更新

## 关键模块说明

### ruleEngine.ts — 规则引擎
- `processAction()`: 核心行动处理流程 (计算成功率 → 结算 → 知识获取 → 事件触发 → GM叙事)
- `checkForEnding()`: 检查是否达成结局条件
- `generateGMNarrative()`: 通过 LLM 生成沉浸式叙事 (含 fallback)

### knowledgeBoundary.ts — 知识边界
- `buildPlayerView()`: 构建玩家视角 (只展示该角色应知的信息)
- 确保信息隔离：不同角色看到不同的 NPC、线索和阵营信息

### roomManager.ts — 房间管理
- 内存存储 (Map)，重启后数据丢失
- 房间状态机: waiting → ready → running → finished

## 代码风格

- TypeScript strict 模式
- 禁止隐式 any 和 as any
- 函数参数、返回值必须标注类型
- 中文注释，英文代码标识符
- 使用 pnpm 管理依赖

## 注意事项

- 内存存储重启丢失：开发/生产环境重启后房间数据清空
- LLM 调用可能超时：actions API 需要 10-30 秒响应
- WebSocket 路径统一使用 `/ws/*` 前缀
- 角色选择不做有效性验证（MVP），后续可加强
