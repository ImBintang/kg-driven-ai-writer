# KG-Driven AI Writer

基于知识图谱（Knowledge Graph）驱动的 AI 网文写作助手。以 Electron 桌面应用为载体，结合 LLM 大语言模型与结构化知识管理，为长篇小说创作提供角色管理、情节追踪、智能头脑风暴与章节编辑等全流程支持。

## 项目架构

```
kg-driven-ai-writer/
├── resources/                # 应用图标等静态资源
├── src/
│   ├── main/                 # Electron 主进程 (Node.js 后端)
│   │   ├── index.ts          # 应用入口：窗口创建、数据库初始化、IPC 注册
│   │   ├── agents/           # AI Agent 层
│   │   │   ├── base-agent.ts           # Agent 抽象基类（重试、JSON 解析、日志）
│   │   │   ├── brainstorm.ts           # 头脑风暴 Agent（SSE 流式对话）
│   │   │   ├── conflict-detection.ts   # 冲突检测 Agent（属性矛盾识别）
│   │   │   ├── entity-extraction.ts    # 实体抽取 Agent（角色/地点/技法等）
│   │   │   ├── outline-to-markdown.ts  # 大纲转 Markdown Agent
│   │   │   └── plot-extraction.ts      # 情节抽取 Agent
│   │   ├── db/               # 数据库层
│   │   │   ├── index.ts              # 数据库管理器（双库架构 + WAL 模式）
│   │   │   ├── seed.ts               # 默认数据（API 配置、5 套预置提示词模板）
│   │   │   ├── migrations/           # 数据库迁移脚本
│   │   │   └── schema/               # Drizzle ORM Schema 定义
│   │   ├── ipc/               # IPC 通信层（主进程 ↔ 渲染进程）
│   │   ├── lib/               # 基础设施库
│   │   │   ├── llm-client.ts         # LLM API 客户端（模型分级、自动降级、缓存）
│   │   │   ├── compact.ts            # 对话历史压缩
│   │   │   ├── font-downloader.ts    # 离线字体下载（思源宋体、Libre Baskerville）
│   │   │   └── sandbox.ts           # 路径安全沙箱
│   │   └── services/          # 业务服务层
│   ├── preload/              # 预加载脚本（contextBridge 暴露安全 API）
│   │   ├── index.ts
│   │   └── api.d.ts          # 完整类型声明
│   └── renderer/             # 渲染进程 (React 前端)
│       ├── main.tsx           # React 入口
│       ├── App.tsx            # 路由 + 全局 Toast
│       ├── globals.css        # 主题样式（宣纸美学 / 深色模式）
│       ├── components/        # 通用组件
│       │   ├── brainstorm/    # 头脑风暴组件
│       │   ├── layout/        # 布局组件（侧边栏、主框架）
│       │   └── ui/            # UI 基础组件（Button、Dialog、Toast 等）
│       ├── hooks/             # 自定义 Hooks
│       ├── lib/               # 前端工具函数
│       ├── pages/             # 页面（13 个路由页面）
│       ├── router/            # HashRouter 路由配置
│       └── stores/            # Zustand 状态管理
├── electron.vite.config.ts   # electron-vite 构建配置
├── tailwind.config.ts        # Tailwind CSS 主题配置
├── tsconfig.json             # TypeScript 配置
└── package.json              # 项目依赖与脚本
```

三层架构：

- **主进程（Main Process）**：Node.js 运行时，负责数据库操作、LLM API 调用、文件 I/O、IPC 服务端。
- **预加载脚本（Preload）**：通过 `contextBridge` 向渲染进程暴露类型安全的 `window.electronAPI`，保持 `contextIsolation: true`。
- **渲染进程（Renderer）**：React SPA 单页应用，HashRouter 路由，Zustand 状态管理，Tailwind CSS 样式。

## 技术栈

| 层次 | 技术 | 版本 |
|------|------|------|
| 桌面框架 | Electron | v33 |
| 构建工具 | electron-vite + Vite | v2 / v5 |
| 前端框架 | React | v18 |
| 路由 | react-router-dom | v6 |
| 状态管理 | Zustand | v5 |
| 样式 | Tailwind CSS | v3 |
| UI 组件 | Radix UI + lucide-react | - |
| 图可视化 | @antv/g6 | v5 |
| 数据库 | better-sqlite3 | v11 |
| ORM | Drizzle ORM | v0.36 |
| 语言 | TypeScript | v5.6 |
| 代码规范 | ESLint + Prettier | - |

## 系统功能

### 知识图谱管理
- **实体抽取**：从章节文本中自动提取角色、地点、功法、器物等实体，支持人工审核后入库。
- **版本化实体**：每个实体按章节范围记录有效期，支持时间旅行查询。
- **别名管理**：支持多名称实体合并解析。
- **冲突检测**：自动识别实体属性矛盾（如角色在前文已死但后文出现），低置信度结果交由 Pro 模型复审。
- **全文检索**：基于 SQLite FTS5 + 三元组分词 + LLM 重排序的知识搜索。
- **关系图谱**：基于 AntV G6 的力导向图，支持章节范围筛选、径向聚焦、PNG/SVG 导出。

### 情节管理
- **情节抽取**：从章节范围自动识别情节线、叙事技法、伏笔及内部图结构。
- **叙事线分类**：主线 / 支线 / 背景线。
- **DAG 可视化**：基于 G6 的有向无环图展示情节时间流，虚线边标识闪回/倒叙。
- **伏笔追踪**：抽取伏笔自动生成待办事项。

### AI 头脑风暴
- **主题对话**：按话题组织的 AI 创作讨论，支持 SSE 流式响应。
- **问答模式**：注入知识库实体上下文，针对角色、情节进行定向问答。
- **提示词模板**：5 套预置模板（命名助手、设定讨论、情节推演、灵感激发、自我检查），支持自定义扩展。
- **深度思考**：可开启 Thinking 模式进行长程推理。
- **结果归并**：AI 产出可一键归入大纲或实体知识库。

### 写作工具
- **章节编辑器**：支持自动保存与字数统计。
- **TXT 导入**：编码自动检测（jschardet），3 种正则策略智能分章，冲突检测。
- **大纲系统**：层级化大纲草案管理，支持拖拽排序与 AI 生成 Markdown 写作指南。
- **待办系统**：手动创建或自动生成（伏笔提取），支持拖拽排序。

### 导入导出
- **.ai-book 格式**：ZIP 包内包含 `metadata.json` + `data.db` + 封面 + 工作区文件，支持完整项目迁移。

### 主题设计
- **宣纸美学**：暖色调米色基底、棕色点缀、衬线字体，模拟传统书写体验。
- **深色模式**：墨色背景、琥珀色高亮，适合夜间长时间创作。

## 系统开发调试

### 环境要求
- Node.js ≥ 18
- npm ≥ 9

### 安装依赖
```bash
npm install
```

### 开发模式
```bash
npm run dev
```
启动 Vite 开发服务器并打开 Electron 窗口，渲染进程支持热模块替换（HMR）。

### 生产构建
```bash
npm run build        # 构建生产包
npm run preview      # 预览构建结果
```

### 代码质量
```bash
npm run lint         # ESLint 检查
npm run typecheck    # TypeScript 类型检查
```

### 调试要点
- Agent 日志统一以 `[Agent:{name}]` 前缀输出，便于过滤。
- 未配置 API Key 时，LLM 客户端自动启用 **Mock 模式**，所有 AI 功能返回模拟数据，方便前端联调。
- 数据库文件（`.db`、`-wal`、`-shm`）存储在用户选择的数据目录中，已加入 `.gitignore`。
- 应用首次运行时弹窗选择数据存储路径，配置写入 Electron `userData` 下的 `config.json`。
- 开发模式下可通过 F12 / Ctrl+Shift+I 打开 Chrome DevTools。
