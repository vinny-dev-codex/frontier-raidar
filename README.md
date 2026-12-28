# Frontier Radar

面向个人学习的低成本前沿信息库。它从 31 个正式来源发现文章、访谈和播客，并根据选题规则和可验证原文生成摘要、论点、证据、分析和图表。

## 当前状态

这是可直接验收的本地完整版，并保留真实服务接入口：

- 已完成 Today、Library、Detail、Sources、Settings 五个页面和 PWA 外壳。
- 未配置密钥时使用明确标记的本地演示模式，能够搜索、筛选、收藏、标记已读、导出阅读状态。
- 每条知识卡片提供关键论点、原文证据、中文分析、中文可视化结构和原始资源的一键链接。
- 硅谷101作为第 31 个来源，绑定官方频道 `UCKV2yWPB3wn0RTZh3cTD8YA`，仅处理官方视频版已有中文字幕，优先上传字幕；保留中文原文与时间定位，跳过重复中文翻译。缺少中文字幕时等待，不用英文自动字幕代替，也不下载音频或转录。它与其他来源共享选题规则和每日两张总额度。
- 每个来源都绑定了唯一的官方 YouTube 频道 ID。APA 来源限定为 Speaking of Psychology 官方播放列表。Reuters Institute 通过 RSS 发现官网正文，也可使用官方频道已有字幕。
- Huberman Lab 位列第 2 优先级；Huberman Lab 与 Wayde AI 均按标准流程直接发布，不设置额外数据门禁。Alex Hormozi 位列第 4；Acquired 已下调到第 30。
- 首页「一键翻译英文」使用已缓存的英文内容，语言选择在首页、知识库和详情页之间保留；缺失英文缓存的卡片会标注并回退到中文。
- 已实现跨平台匹配评分、证据片段校验、DeepSeek 提取接口和 Qwen 768 维嵌入接口。
- 已提供 Supabase 数据库、来源种子数据、阅读状态、行级权限和全文/向量混合搜索迁移。
- 页面中的示例内容均明确标记为 Prototype Demonstration，并非真实抓取结果。

## 最小流程

1. Discover：RSS 或官方网站只发现元数据和平台版本。
2. Verify：只接受官方正文、官方文字稿、发布者 RSS 文稿、创作者字幕或 YouTube 已存在的平台字幕；文章只接受官方正文或官方 RSS 正文。最终规则明确禁止下载音频或自行语音转录。
3. Extract：DeepSeek 只返回论点和字幕片段 ID；程序再从原文精确复制引文，防止模型改写。
4. Store/Search：仅保存摘要、论点、相关证据和分析；全文搜索覆盖所有保存文本，Qwen 只嵌入摘要、论点、证据组和标签。

没有字幕或正文时只保留标题和状态，不生成内容。系统设计的重试节奏是 24 小时、72 小时、7 天，之后每周检查。

## 本地运行

需要 Node.js 24。

```powershell
Copy-Item .env.example .env.local
npm install
npm run dev
```

打开 `http://localhost:3000/setup` 可以在本机页面填写 Supabase、DeepSeek、百炼和 YouTube 的连接信息。该页面仅在本地开发环境可用，提交内容只写入被 Git 忽略的 `.env.local`；重启开发服务器后生效。

打开 `http://localhost:3000`。未配置外部服务时仍可浏览演示界面和运行测试。

主要页面：

- `/`：首页统计、已完成的知识卡片，以及关键词、来源、收藏和排序筛选。
- `/item/<id>`：摘要、5–10 个关键论点、精确原文证据、分析和图表。
- `/sources`：来源、采集顺序、优先级和发布门禁。
- `/longform`：24 个长文来源、DeepSeek 分主题释义、横纵分析、知识树和对比表。
- `/api/health`、`/api/items`、`/api/sources`：运行状态和只读数据接口。

## 外部服务

在 `.env.local` 填写：

- Supabase：公开只读知识库、全文和向量搜索。
- DeepSeek：中文摘要、5–10 条关键论点和拓展分析。
- DashScope Qwen Embedding：轻量语义搜索，仅 768 维精选文本。
- Google Cloud YouTube Data API v3：官方频道、视频标题、发布时间与平台版本发现。

截至 2026-09-20 已按官方文档核对默认模型名：`deepseek-flash` 对应 DeepSeek-V4.1-Flash；`qwen3.7-text-embedding-flash` 支持 768 维输出。模型和价格会变化，部署前仍应查看供应商最新文档。

所有密钥只允许放在服务端环境变量或 GitHub/Vercel Secrets，不能提交到仓库。`SUPABASE_SERVICE_ROLE_KEY` 绝不能发送给浏览器。

## 数据库

在 Supabase SQL Editor 执行：

`supabase/migrations/202609180001_initial_schema.sql`

然后执行：

`supabase/migrations/202609240002_processing_controls.sql`

第二个迁移会记录每次 DeepSeek 与百炼调用的模型、时间、令牌数和结果，不保存密钥或完整文稿；它也提供 350 MiB 数据库预警阈值。默认每天最多成功处理 2 条知识卡片，不以填满额度为目标。失败会标记为需人工重试，只有显式设置 `FORCE_RETRY=true` 才能重试。

Windows 本地生产任务每天 **14:00（新加坡时间，UTC+08:00）**运行。任务同步来源配置，验证正文、已有文稿或字幕，通过选题和质量筛选后保存翻译与搜索向量并发布。每日额度按新加坡时间 00:00 重置，每个自然日最多 2 张卡片。网站显示的发布日期也使用新加坡时间。运行入口是 `scripts/run-local-automation.ps1`，安装入口是 `scripts/install-local-scheduled-task.ps1`。锁屏或睡眠恢复后可补跑。生产失败后每 10 分钟重试，最多 3 次。日志保留 30 天并写入 `E:\AI\Codex\FrontierRadar\logs`，最近一次状态写入 `E:\AI\Codex\FrontierRadar\status\latest.json`。

定向制卡使用 `npm run article:publish -- <来源 ID> <官方文章 URL>`。它使用同一套原文校验、主题筛选、每日配额和发布流程。

长文每日任务使用 `npm run automate:combined`，由现有 14:00 计划任务调用。原流程先保留一个名额，长文每天最多一张，两者共享每天最多两张；长文无合格内容时剩余额度可回到原流程。所有生产入口也会扣除当天已发布的长文额度。`npm run longform:audit` 只读检查全部 24 个 RSS；`npm run longform:automate -- <来源 ID> <官方文章 URL>` 可定向生成。`--sample` 仅允许更新现有三张初始卡片，不可用于新增内容绕过每日配额。

长文生成规则保存在 `src/lib/longform-generation.ts`：完整免费正文作为输入，选择主要意思用自己的话组织，按文章实际逻辑分主题，保留来源段落定位；独立分析与图表单独呈现。原文仅在处理内存中使用。已发布笔记保存于独立的 Supabase Storage `longform-published/cards.json`，网页读取已保存结果，不因访客阅读调用模型。公开存储区只包含制卡结果，没有原文全文或凭据；写入使用服务端密钥。生产互斥锁和现有日志位于 E 盘。

本地生产自动化从未提交的 `.env.local` 读取凭据。GitHub 仓库 Secrets 继续用于云端预检与容量审计；GitHub Actions 负责类型检查、测试、Lint 和额度健康检查，不再从托管数据中心执行注定拿不到 YouTube 字幕的生产制卡。`OWNER_EMAIL` 只用于多用户数据库中定位内容所有者，不用于通知。

GitHub Actions 的每日健康检查于 **06:15（新加坡时间）**触发。

最后执行：

`supabase/migrations/202609260004_public_read_library.sql`

这条迁移仅开放已完成知识卡片及其展示所需的关联数据给匿名访客；模型用量、处理记录、搜索嵌入和所有写入权限保持私有。

最后执行：

`supabase/migrations/202609260005_cache_evidence_translations.sql`

每张卡片的全部英文证据会在制作时一次性译为中文并保存。网页只显示已保存译文，不会因访客点击而重复调用模型。

最后执行：

`supabase/migrations/202609270006_switch_to_29_sources.sql`

这条迁移会停用旧来源、启用带固定优先级和官方频道 ID 的 29 个正式来源，并删除旧的邮件投递表。最终决定是不发送邮件通知。

## 上线与分享

采用最小部署：Vercel 托管网站，Supabase 托管数据。任何拿到链接的人都可直接阅读，不需要登录。

1. 将仓库推送到 GitHub，并在 Vercel 导入仓库。首次可直接使用 Vercel 提供的 `*.vercel.app` 地址。
2. 在 Vercel 环境变量中填写 `NEXT_PUBLIC_SUPABASE_URL` 与 `NEXT_PUBLIC_SUPABASE_ANON_KEY`。
3. 执行公开读取迁移后，直接把 Vercel 网址分享给家人。

### 首页总浏览量

在 Supabase SQL Editor 执行 `supabase/migrations/202611060010_homepage_views.sql`，并在 Vercel Production 设置服务端变量 `SUPABASE_SERVICE_ROLE_KEY` 和 `HOME_VIEW_COUNT_ENABLED=true`。

打开或刷新首页计一次；浏览其他页面不计数。数据库只保存累计数字，不记录 IP。统计自启用起累计，无法读取时显示「—」。

## 验证命令

```powershell
npm run lint
npm run typecheck
npm test
npm run build
npm run discover
```

`npm run discover` 是只读 dry run，只把发现结果打印到终端，不会下载音视频或永久保存全文。

## 来源优先级

来源顺序由 `src/lib/sources.ts` 定义。No Priors 和 Acquired 退出来源名单，已发布卡片作为历史记录保留。

31 个来源全部启用。YouTube 字幕审计检查每个来源最近 10 条内容的时长和现成字幕，并遵循来源指定的字幕语言。生产制卡由本地计划任务执行，GitHub Actions 只做云端健康检查。任何路径都不得用音频转录补缺。

## 每日选题规则

主线仍按既有来源顺序轮询，单篇须命中至少一个主题：

- 学习、注意力与自我理解
- 判断、证据与表达
- 产品、品牌与创作实践
- 个人及小团队的 AI 工作流
- 哲学、人生选择与社会机制

每周二、周五（新加坡时间）各有一次跨主题探索机会，**每天最多一张探索卡，每周最多两张，并计入每日两张的总额度**。探索优先检查不同来源的较新候选，最多筛三篇；主主题可以完全超出五条主线。优先选能解释陌生机制、用证据挑战常见判断，或带来跨学科、跨文化视角的内容。内容本身有启发即可。制卡应交代原文证据、适用范围和有依据的不同解释。当天找不到合格探索内容时，剩余额度照常用于主线。
### Codex 本地账号原型

在 PowerShell 中从当前工作区启动独立预览。Next.js 的构建目录保留在当前工作区内，预览账号数据库放在 E 盘。

```powershell
$previewDirectory = 'E:\AI\Temp\frontier-account-check'
New-Item -ItemType Directory -Path $previewDirectory -Force
$env:FRONTIER_PREVIEW_DB = Join-Path $previewDirectory 'prototype.sqlite'
$env:HOME_VIEW_COUNT_ENABLED = 'false'
npm.cmd run dev -- --webpack --hostname 127.0.0.1 --port 3291
```

在 Codex 内置浏览器打开 http://127.0.0.1:3291。通过顶部「登录」在两个演示账号之间切换。收藏、已读和天鹅助手历史写入各自的本地服务端记录。原型使用示例卡片和示例回复。

「读书 → 我的书库 → 管理书库」支持上传、下载和删除 PDF、EPUB。原文件和导图与账号关联，保存在同一个 SQLite 数据库中。导图基于浏览器提取的正文片段在本机生成，图中可展开阅读片段。需要文字层才能生成导图，无法提取正文时仍可管理已保存的原文件。

### 邮箱账号部署

先核对目标 Supabase 项目已应用的迁移，再补齐收藏、对话和书库所需的迁移。书库使用 `202612270015_account_books.sql` 建立私有的 `account-books` 文件桶和书目表。部署对应应用版本后，用真实邮箱验证账号流程。公开卡片和长文照常免登录阅读。

在 Supabase Auth 启用 Email 和 Confirm email。将 Site URL 设为对应部署的 HTTPS 根地址，末尾不加斜杠。正式发送注册、重置邮件时使用自定义 SMTP，并关闭邮件链接点击追踪。两个环境使用各自的 Supabase URL 和公开 key。

将 Confirm signup 和 Reset password 的邮件链接分别设为：

```html
<a href="{{ .SiteURL }}/account?mode=confirm&amp;type=email&amp;token_hash={{ .TokenHash }}">验证邮箱 · Verify email</a>
<a href="{{ .SiteURL }}/account?mode=confirm&amp;type=recovery&amp;token_hash={{ .TokenHash }}">重置密码 · Reset password</a>
```

打开邮件链接后在网页确认，可避免邮件扫描器仅访问链接就消耗验证凭据。上线验收用两个邮箱和两个独立浏览器会话，依次验证注册、确认、登录、收藏、已读、重置密码和退出。确认账号 A 的收藏能在另一个设备登录 A 后读取，账号 B 和访客无法读取。

用 PDF 和 EPUB 验证私有书库的上传、导图、下载、刷新恢复及账号隔离。生产书库单文件上限为 50 MB，浏览器用签名地址直传，生成导图调用已有的服务端接口。下载链接仅短时有效。
