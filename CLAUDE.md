# Cursor Source Analyzer

> 交互式可视化分析 Cursor AI 代码编辑器的内部架构、AI 集成机制、代码库索引系统和上下文管理。

## 技术栈

- 前端：React 19 + TypeScript + Vite + Mantine UI v7
- 图表：@xyflow/react + dagre
- 后端：Python Flask + flask-cors
- 数据：静态 JSON（无数据库）

## 项目结构

```
cursor-source-analyzer/
├── start.sh                    # 一键启动脚本
├── backend/
│   ├── app.py                  # Flask API（单文件）
│   ├── requirements.txt
│   └── data/                   # 9 个 JSON 数据文件
│       ├── overview.json
│       ├── architecture.json
│       ├── modules.json
│       ├── flows.json
│       ├── prompts.json
│       ├── indexing.json
│       ├── context.json
│       ├── config.json
│       └── comparison.json
└── frontend/
    ├── package.json
    ├── vite.config.ts
    ├── tsconfig.json
    ├── index.html
    └── src/
        ├── App.tsx             # 布局 + 路由
        ├── main.tsx
        ├── components/         # SearchModal, ErrorState
        └── pages/              # 9 个页面组件
```

## 开发命令

```bash
# 启动（前后端同时）
bash start.sh

# 仅前端
cd frontend && npm install && npm run dev    # http://localhost:5173

# 仅后端
cd backend && python -m venv venv && source venv/bin/activate
pip install -r requirements.txt && python app.py  # http://localhost:5001
```

## 代码规范

- 前端组件使用函数式组件 + TypeScript 严格类型
- 页面组件命名：`{Name}Page.tsx`
- 数据获取统一使用 `fetch` + 自定义 hook 或直接在组件中调用
- Mantine 组件优先，避免引入额外 UI 库
- ReactFlow 图使用 dagre 自动布局，节点使用 Mantine Card 样式
- 后端 API 路由统一前缀 `/api/`，返回 JSON

## 数据驱动

所有页面内容从 `backend/data/*.json` 加载，前后端通过 REST API 通信。修改数据只需编辑 JSON 文件，无需改前端代码（除非涉及新字段的渲染）。

## 数据标注规范

每条数据项包含两个元数据字段：
- `source`：数据来源，如 "official-docs" / "blog-post" / "github-issue" / "inferred"
- `confidence`：置信度标签
  - `confirmed` — 官方文档/博客明确说明
  - `inferred` — 基于可观测行为和 VS Code 架构合理推断
  - `speculative` — 未经验证的推测

## 注意事项

- Cursor 是闭源产品，分析基于官方文档、博客和可观测行为
- 数据来源需标注在 JSON 的 `source` 字段中
- 架构推断需明确标注为"推断"而非"确认"
- 与 Claude Code 的对比分析是重要差异化内容
