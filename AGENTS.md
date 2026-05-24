# AI Story Foundry — 项目说明

## 项目概览

AI Story Foundry 是一个 AI 驱动的互动叙事平台，支持单机和联机多人模式。核心流程：故事输入 → Story Bible 生成 → 创建房间 → 选择角色 → 玩家行动 → Rule Engine 结算 → AI NPC 行动 → GM 叙事 → 结局。

## 版本技术栈

- **Framework**: Next.js 16 (App Router)
- **Core**: React 19
- **Language**: TypeScript 5
- **UI 组件**: shadcn/ui (基于 Radix UI)
- **Styling**: Tailwind CSS 4
- **WebSocket**: ws (原生 WebSocket)
- **LLM**: coze-coding-dev-sdk

## 核心游戏机制

### 智能 NPC 替代系统
- 未被真人玩家选择的角色由 AI NPC 自动操控
- AI NPC 每回合执行 2 次行动（与真人玩家相同）
- AI NPC 行动基于角色目标、阵营和当前局势，由 LLM 生成
- AI NPC 行动结果通过 GM 叙事暗示给玩家（隐秘行动）

### 两动制回合
- 每个玩家（真人 + AI NPC）每回合 2 次行动
- 聊天不消耗行动次数
- 当所有真人玩家行动用完后，自动结算 AI NPC 行动并推进回合

### 阵营与信息隔离
- 不同阵营的成员信息默认不可见
- 阵营内成员可直接私聊，跨阵营需特定事件解锁
- 聊天频道：公共频道、阵营频道（自动判定）、私聊
- 对玩家不可见的角色行动通过 GM 叙事暗示

### GM 平衡机制
- GM Agent 检测优势/劣势玩家并生成少量随机事件进行平衡
- 基于 LLM 判断态势，生成符合剧情的平衡事件

### AI 推荐行动
- 每回合 GM 根据当前剧情和剧本语境实时生成 3 个推荐行动选项
- 推荐行动基于 LLM API 调用生成，非模板套用
- 不同选项推动剧情向不同结局发展

### 量化指标系统
- Story Bible 中的角色属性使用量化数值（1-10）
- 全局指标跟踪剧情进度
- 事件触发基于指标阈值
- 结局条件基于指标和标志

## 目录结构

```
├── src/
│   ├── app/                    # 页面路由与布局
│   │   ├── api/                # API Routes
│   │   │   ├── stories/generate/   # 故事生成（含自定义 API 配置）
│   │   │   ├── stories/import/     # 故事导入（文本→Story Bible）
│   │   │   ├── rooms/              # 房间 CRUD
│   │   │   │   ├── [roomId]/
│   │   │   │   │   ├── actions/    # 行动提交
│   │   │   │   │   ├── chat/       # 聊天 (公共/阵营/私聊)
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
│   │   ├── actionParser.ts     # 行动解析 (含 AI 解析)
│   │   ├── ruleEngine.ts       # 规则引擎 (核心)
│   │   ├── knowledgeBoundary.ts # 知识边界 & 视图构建
│   │   ├── storyNormalizer.ts  # LLM 输出规范化器
│   │   ├── demoStoryBible.ts   # Demo 故事剧本
│   │   └── storyBibleValidator.ts # 剧本校验
│   ├── lib/
│   │   ├── roomManager.ts      # 房间管理 (globalThis 内存存储)
│   │   ├── llmProvider.ts      # LLM 调用封装 (coze SDK + OpenAI 兼容双模式)
│   │   ├── useApiConfig.ts     # 前端 API 配置 Hook (localStorage 持久化)
│   │   ├── ws-client.ts        # WebSocket 客户端工具
│   │   └── utils.ts            # 通用工具
│   ├── components/
│   │   ├── ui/                 # Shadcn UI 组件
│   │   └── ApiConfigPanel.tsx  # API 配置面板组件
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
3. 未选中角色自动由 AI NPC 操控
4. 开始游戏 → POST `/api/rooms/{id}/start` → 返回开场叙事 + 推荐行动
5. 输入行动 → POST `/api/rooms/{id}/actions` → Rule Engine 结算 → GM 叙事 + 推荐行动
6. 每回合 2 次行动，用完后 AI NPC 自动行动并推进回合
7. 达成结局条件 → 自动跳转结局页

### 自定义生成剧本
1. 用户在首页切换到"生成剧本"标签
2. 输入故事创意和类型偏好 → POST `/api/stories/generate` (idea + genre)
3. AI 生成完整 Story Bible → 通过 storyNormalizer 规范化 → 创建房间并跳转
4. 可配置自定义 OpenAI 兼容 API（首页 → API 配置面板 → x-api-endpoint/key/model 请求头）

### 导入故事
1. 用户在首页切换到"导入故事"标签
2. 粘贴故事文本（小说片段/大纲/剧本）→ POST `/api/stories/import` (story_text)
3. AI 解析为 Story Bible → 通过 storyNormalizer 规范化 → 创建房间并跳转
4. 支持自定义 API 配置（同上）

### 联机模式
1. 主机创建房间 → POST `/api/rooms` (mode=multi)
2. 其他玩家通过房间码加入 → POST `/api/rooms/join`
3. 所有人选角色后，房主开始游戏
4. WebSocket (`/ws/game`) 实时同步状态更新
5. 阵营频道/私聊支持信息隔离

## 关键模块说明

### ruleEngine.ts — 规则引擎
- `processAction()`: 核心行动处理流程 (解析 → 成功率计算 → 结算 → 知识获取 → 事件触发 → NPC行动 → GM平衡 → 叙事 → 推荐行动)
- `processAINPCTurn()`: AI NPC 回合处理（并行生成多个 NPC 行动）
- `checkForEnding()`: 检查是否达成结局条件
- `generateGMNarrative()`: 通过 LLM 生成沉浸式叙事 (含 fallback)
- `generateAINPCAction()`: AI NPC 行动生成 (含超时和 fallback)
- `generateAISuggestedActions()`: AI 推荐行动生成 (含超时和 fallback)
- `checkGMBalance()`: GM 平衡检测 (含超时和 fallback)

### knowledgeBoundary.ts — 知识边界
- `buildPlayerView()`: 构建玩家视角 (只展示该角色应知的信息)
- 阵营信息隔离：不同阵营的成员默认不可见
- 所有显示内容使用中文名称，内部 ID 不可泄露给用户
- `filterKnowledgeIds()`: 过滤原始 ID，只返回可显示的知识描述

### roomManager.ts — 房间管理
- 使用 `globalThis` 内存存储，HMR 重启后数据保留
- 房间状态机: waiting → ready → running → finished
- AI NPC 角色 `is_ai_controlled: true`，自动操控

### actionParser.ts — 行动解析
- `parseActionLocally()`: 本地快速解析行动类型
- `parseActionWithAI()`: 通过 LLM 精细解析行动
- `createActionFromParsed()`: 从解析结果创建行动对象

### storyNormalizer.ts — LLM 输出规范化器
- `normalizeStoryBible()`: 将 LLM 生成的各种格式 JSON 统一转换为标准 StoryBible 类型
- 兼容多种字段命名：playable_characters/characters/roles、knowledge/knowledge_scope 等
- 自动补全必需数据：默认角色、结局、指标、阵营
- 量化指标规范化：stats 支持 {value, display_name} 和纯数值两种格式
- 事件/结局条件格式统一：将各种条件格式转为标准 EventTrigger/EndingCondition

### llmProvider.ts — LLM 调用封装
- 双模式：coze SDK（默认）+ OpenAI 兼容 API（自定义配置）
- `chatCompletion()`: 非流式调用，支持 custom_config 参数切换模式
- `chatCompletionStream()`: 流式调用，双模式均支持 SSE
- `extractApiConfig()`: 从请求头提取 x-api-endpoint/key/model 配置
- `repairJSON()`: 修复 LLM 输出的截断 JSON（闭合未完成的括号/数组）

### useApiConfig.ts — 前端 API 配置 Hook
- localStorage 持久化自定义 API 配置
- `getHeaders()`: 生成带 x-api-* 前缀的请求头
- `hasCustomConfig`: 判断是否已配置自定义 API

## 代码风格

- TypeScript strict 模式
- 禁止隐式 any 和 as any
- 函数参数、返回值必须标注类型
- 中文注释，英文代码标识符
- 使用 pnpm 管理依赖

## 注意事项

- 内存存储使用 `globalThis` 保留数据：开发模式 HMR 重启不会丢失，但进程重启会清空
- LLM 调用可能超时：AI NPC 行动和推荐行动有 8 秒超时限制，超时后使用 fallback
- WebSocket 路径统一使用 `/ws/*` 前缀
- 所有用户可见内容必须使用显示名称（中文），不得泄露内部 ID
- 故事生成 prompt 要求包含阵营、量化指标、事件阈值和结局条件
