# Implementation Plan — JobPilot 对标 jobright.ai 功能增强

## Stage 1: i18n 中英文切换
**Goal**: 全站 UI 支持中/英文切换，语言偏好持久化（localStorage），侧边栏切换按钮。
**Success Criteria**: 切换语言后所有导航、按钮、标签、空状态文案即时切换；刷新后保持。
**Tests**: 手动验证各页面两种语言渲染。
**Status**: Complete

## Stage 2: LLM 真实简历解析
**Goal**: 用 LLM 结构化抽取替代关键词匹配（修复 Rust 等误报）；保留启发式作为降级路径，并修复子串误匹配 bug。
**Success Criteria**: 上传简历后 skills 只包含简历中真实存在的技能；LLM 不可用时降级仍可用。
**Tests**: 含 "trust"/"Google" 字样的简历不再误报 Rust/Go ✓（单元测试通过）。
**Status**: Complete

## Stage 3: 职位 URL 智能分析
**Goal**: 用户粘贴职位 URL → 后端抓取页面 → LLM 抽取标题/公司/技能/要求 → 入库并显示匹配分。
**Success Criteria**: 粘贴真实 JD 链接可生成职位卡片，带技能与要求。
**Tests**: POST /jobs/from-url 返回结构化职位（需 Ollama 运行做端到端验证）。
**Status**: Complete

## Stage 4: Agent 自动填表 (Autofill)
**Goal**: Agent 页新增"自动填表"标签：输入申请页 URL + 选择简历 → 后端解析表单字段 → LLM 生成字段值映射 → 一键复制 + bookmarklet。
**Success Criteria**: 对含表单的申请页返回字段→值映射表。
**Tests**: 表单解析器单元测试通过 ✓。
**Status**: Complete

## Stage 5: Messages / Feedback / Settings
**Goal**: 侧边栏底部新增消息、反馈、设置入口及页面；设置页可切换 AI Provider/模型/语言；反馈持久化；消息支持已读。
**Success Criteria**: 三个页面可用；设置实时生效（写入 os.environ + data/settings.json）。
**Tests**: /settings GET/PUT、/messages、/feedback POST 端到端验证通过 ✓。
**Status**: Complete

---
全部阶段完成。已知限制（后续可做）：
- Workday 等需登录/JS 渲染的申请页无法直接抓取表单（已在 UI 提示）；可引入 Playwright 渲染。
- 职位爬虫可接入 Jobcollector（Greenhouse/Lever/Ashby/Workable 适配器）批量导入。
- 自动化测试覆盖（pytest + vitest）尚未建立。
