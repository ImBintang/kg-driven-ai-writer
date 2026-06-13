# KG-Driven AI Writer

A Knowledge Graph-driven AI writing assistant for long-form web novels. Built on Electron, it combines LLM-powered AI agents with structured knowledge management to support the full creative workflow — character management, plot tracking, intelligent brainstorming, and chapter editing.

## Project Architecture

```
kg-driven-ai-writer/
├── resources/                # Static assets (app icons, etc.)
├── src/
│   ├── main/                 # Electron Main Process (Node.js backend)
│   │   ├── index.ts          # Entry point: window creation, DB init, IPC registration
│   │   ├── agents/           # AI Agent layer
│   │   │   ├── base-agent.ts           # Abstract agent base class (retry, JSON parsing, logging)
│   │   │   ├── brainstorm.ts           # Brainstorm agent (SSE streaming chat)
│   │   │   ├── conflict-detection.ts   # Conflict detection agent (attribute contradictions)
│   │   │   ├── entity-extraction.ts    # Entity extraction agent (characters, locations, artifacts, etc.)
│   │   │   ├── outline-to-markdown.ts  # Outline-to-markdown agent
│   │   │   └── plot-extraction.ts      # Plot extraction agent
│   │   ├── db/               # Database layer
│   │   │   ├── index.ts              # Database manager (dual-DB architecture + WAL mode)
│   │   │   ├── seed.ts               # Default data (API config, 5 built-in prompt templates)
│   │   │   ├── migrations/           # Database migration scripts
│   │   │   └── schema/               # Drizzle ORM schema definitions
│   │   ├── ipc/               # IPC communication layer (Main ↔ Renderer)
│   │   ├── lib/               # Infrastructure libraries
│   │   │   ├── llm-client.ts         # LLM API client (model tiering, auto-degradation, caching)
│   │   │   ├── compact.ts            # Conversation history compression
│   │   │   ├── font-downloader.ts    # Offline font downloader (Noto Serif SC, Libre Baskerville)
│   │   │   └── sandbox.ts           # Path traversal sandbox
│   │   └── services/          # Business service layer
│   ├── preload/              # Preload script (contextBridge exposes typed API)
│   │   ├── index.ts
│   │   └── api.d.ts          # Full TypeScript API surface declarations
│   └── renderer/             # Renderer Process (React frontend)
│       ├── main.tsx           # React entry point
│       ├── App.tsx            # Router + global toast provider
│       ├── globals.css        # Theme styles (xuan-paper aesthetic / dark mode)
│       ├── components/        # Shared components
│       │   ├── brainstorm/    # Brainstorm chat components
│       │   ├── layout/        # Layout components (sidebar, app shell)
│       │   └── ui/            # UI primitives (Button, Dialog, Toast, etc.)
│       ├── hooks/             # Custom React Hooks
│       ├── lib/               # Frontend utility functions
│       ├── pages/             # Pages (13 routed views)
│       ├── router/            # HashRouter configuration
│       └── stores/            # Zustand state management
├── electron.vite.config.ts   # electron-vite build configuration
├── tailwind.config.ts        # Tailwind CSS theme configuration
├── tsconfig.json             # TypeScript configuration
└── package.json              # Project dependencies & scripts
```

Three-layer architecture:

- **Main Process**: Node.js runtime handling database operations, LLM API calls, file I/O, and IPC server endpoints.
- **Preload Script**: Exposes a type-safe `window.electronAPI` to the renderer via `contextBridge`, with `contextIsolation: true`.
- **Renderer Process**: React SPA with HashRouter routing, Zustand state management, and Tailwind CSS styling.

## Tech Stack

| Layer | Technology | Version |
|-------|-----------|---------|
| Desktop Framework | Electron | v33 |
| Build Tooling | electron-vite + Vite | v2 / v5 |
| Frontend Framework | React | v18 |
| Routing | react-router-dom | v6 |
| State Management | Zustand | v5 |
| Styling | Tailwind CSS | v3 |
| UI Components | Radix UI + lucide-react | - |
| Graph Visualization | @antv/g6 | v5 |
| Database | better-sqlite3 | v11 |
| ORM | Drizzle ORM | v0.36 |
| Language | TypeScript | v5.6 |
| Linting & Formatting | ESLint + Prettier | - |

## System Features

### Knowledge Graph Management
- **Entity Extraction**: Automatically extracts characters, locations, techniques, and artifacts from chapter text, with manual review before ingestion.
- **Versioned Entities**: Each entity tracks validity by chapter range, enabling time-travel queries.
- **Alias Management**: Multi-name entity resolution (e.g., merging "Xiao Yan" and "Yan-er").
- **Conflict Detection**: Automatically identifies attribute contradictions (e.g., a character appearing after death); low-confidence results escalate to Pro model for re-review.
- **Full-Text Search**: SQLite FTS5 with trigram tokenization + LLM re-ranking for knowledge base search.
- **Relationship Graph**: AntV G6 force-directed graph with chapter range filtering, radial focus mode, and PNG/SVG export.

### Plot Management
- **Plot Extraction**: Automatically identifies plot arcs, narrative techniques, foreshadowing, and internal graph structures from chapter ranges.
- **Narrative Line Classification**: Main plot / subplot / background.
- **DAG Visualization**: G6-based directed acyclic graph showing plot timeline flow, with dashed edges for flashbacks.
- **Foreshadowing Tracking**: Extracted foreshadowing automatically generates todo items.

### AI Brainstorm
- **Topic Conversations**: Topic-organized AI creative discussions with SSE streaming responses.
- **Q&A Mode**: Injects knowledge entity context for targeted Q&A about characters and plots.
- **Prompt Templates**: 5 built-in templates (naming assistant, setting discussion, plot deduction, inspiration, self-check), extensible with custom templates.
- **Deep Thinking**: Optional Thinking mode for long-chain reasoning.
- **Merge to Workspace**: AI outputs can be merged into outlines or the entity knowledge base in one click.

### Writing Tools
- **Chapter Editor**: Auto-save with word count tracking.
- **TXT Import**: Automatic encoding detection (jschardet), 3 regex splitting strategies for chapter segmentation, conflict detection.
- **Outline System**: Hierarchical outline draft management with drag-to-reorder and AI-generated markdown writing guides.
- **Todo System**: Manual creation or auto-generation (from foreshadowing extraction), with drag-to-reorder.

### Import & Export
- **.ai-book Format**: ZIP archive containing `metadata.json` + `data.db` + cover image + workspace files, enabling full project migration.

### Theme Design
- **Xuan-Paper Aesthetic**: Warm cream base, brown accents, serif fonts — emulating traditional writing materials.
- **Dark Mode**: Ink-black background with amber highlights, optimized for late-night writing sessions.

## Development & Debugging

### Prerequisites
- Node.js ≥ 18
- npm ≥ 9

### Install Dependencies
```bash
npm install
```

### Development Mode
```bash
npm run dev
```
Launches the Vite dev server and opens the Electron window. The renderer supports Hot Module Replacement (HMR).

### Production Build
```bash
npm run build        # Build for production
npm run preview      # Preview the production build
```

### Code Quality
```bash
npm run lint         # ESLint check
npm run typecheck    # TypeScript type checking
```

### Debugging Tips
- Agent logs are prefixed with `[Agent:{name}]` for easy filtering.
- When no API key is configured, the LLM client automatically enables **Mock Mode** — all AI features return realistic mock data for frontend development.
- Database files (`.db`, `-wal`, `-shm`) are stored in the user-selected data directory and are `.gitignore`d.
- On first launch, the app prompts for a data storage path; the setting is persisted to `config.json` in Electron's `userData` directory.
- In development mode, press `F12` / `Ctrl+Shift+I` to open Chrome DevTools.
