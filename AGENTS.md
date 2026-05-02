# Agents 配置

## 数据采集 Agent

职责：从 Cursor 官方资源采集架构信息
- 数据来源：cursor.com/docs、cursor.com/blog、GitHub issues
- 采集内容：功能描述、配置格式、协议实现、性能数据
- 输出格式：结构化 JSON，符合 `backend/data/` 下各文件的 schema

## 前端开发 Agent

职责：React 页面组件开发
- 技术栈：React 19 + TypeScript + Mantine v7 + @xyflow/react
- 页面模式：从 API 获取数据 → 渲染 Mantine 组件 → 交互式图表
- 图表模式：dagre 布局 → ReactFlow 渲染 → 节点可交互
- 搜索模式：Cmd+K 全局搜索，加权评分算法

## 后端开发 Agent

职责：Flask API 开发
- 单文件模式：所有路由在 `app.py` 中
- 数据模式：`load_json()` 读取 `data/*.json`
- 搜索模式：跨文件全文搜索 + 加权评分
- 端点规范：`/api/{resource}` 命名

## 内容分析 Agent

职责：Cursor 架构深度分析
- 分析维度：9 个数据文件对应的主题
- 对比维度：与 Claude Code、VS Code、GitHub Copilot 的差异
- 标注规范：事实 vs 推断需明确区分
- 更新策略：跟踪 Cursor 版本更新和博客发布
