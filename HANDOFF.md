# Frontier Radar 项目续接说明

## 当前目标

维护一个供个人学习使用的低成本前沿信息 PWA：从正式来源发现内容，只在取得可验证文字材料后制作可追溯的知识卡片，并通过 Vercel 提供公开只读访问。

## 已确认且不可再沿用旧说法的决定

- 当前启用 31 个来源。No Priors、Acquired 和 Product Talk 已退出轮询。实际采集使用官网、RSS、官方文字稿或可验证字幕。
- 31 个来源均已绑定唯一官方 YouTube 频道 ID，避免按名称搜索导致串台。
- 硅谷101位列第 31，来源 ID 为 `silicon-valley-101`，官方频道为 `UCKV2yWPB3wn0RTZh3cTD8YA`。只读取已有中文字幕，优先上传字幕；中文原文证据不重复翻译，沿用现有选题筛选和每日额度。
- 来源顺序和启用状态以 `src/lib/sources.ts` 为准。Huberman Lab 位列第 2。Huberman Lab 与 Wayde AI 均按标准流程发布。
- 每个新加坡自然日最多制作 2 张卡片。每周二和周五各有一次跨主题探索机会，每次最多发布一张，计入当天额度。标准见 README 的每日选题规则。
- 文字材料只接受官方正文、官方文字稿、发布者 RSS 文稿或可验证字幕。最终决定明确禁止音频转录。
- 英文证据的中文翻译继续保留；中文原文不重复翻译。DeepSeek 负责提取和翻译，Qwen Embedding 继续负责 768 维精选文本向量。
- 最终决定是不发送邮件通知。`OWNER_EMAIL` 只用于多用户 Supabase 中定位内容所有者；新迁移会删除旧的邮件投递表。
- 网站只维护 Vercel + Supabase 部署路径。

## 当前实现状态

- 来源注册表已包含 31 来源工作流。
- `src/lib/sources.ts` 是来源、优先级、固定频道 ID、采集顺序和发布门禁的唯一代码事实来源。
- `src/lib/workflow-policy.ts` 定义每日上限、两次探索机会、禁音频转录和禁邮件投递。
- 本地生产入口是 `scripts/run-local-automation.ps1`。计划任务每天新加坡时间 14:00 运行，日志写入 `E:\AI\Codex\FrontierRadar\logs` 并保留 30 天。
- GitHub Actions 已改为云端健康检查：校验 Secrets、类型、测试、Lint 和数据库容量，不再执行托管环境中注定无法取得 YouTube 字幕的生产制卡。
- 自动发现会遍历全部 31 个启用来源并按优先级轮询；同一轮每个来源最多取一条，优先形成多来源批次。
- 本机网络的最近 10 条审计结果是 29/29 可取得现成字幕，但 GitHub 托管运行器连续两次审计均为 0/29。已验证频道配置和字幕解析正常，阻断点是 GitHub 数据中心网络无法取得 YouTube 字幕轨；生产链路因此迁移到本地计划任务，不能把 GitHub 的绿色健康检查误报成制卡产出。
- 无可验证文字材料时不调用模型，也不为了填满 2 张而降低标准。
- 页面显示 31 个来源及其采集顺序。全部来源通过原文证据校验后直接发布。
- 2026-12-01 本地验证：73 项测试、类型检查、Lint 和 Next.js Webpack 生产构建通过；默认 Turbopack 在本机启动 CSS 子进程时异常，未修改构建配置。硅谷101最新三集均可通过项目原有抓取代码取得中文上传字幕。
- 2026-12-01 已按精确来源 ID 同步 Supabase，复核硅谷101启用、优先级 31、固定频道 ID 正确，数据库共 31 个启用来源。每日任务读取当前 C 盘工作区，下一轮可纳入该来源。本次未运行额外生产制卡，也未提交 Git 或重新部署 Vercel；网页中文展示适配仍需随代码部署上线。

## 数据库与运行态待核对

- 新迁移：`supabase/migrations/202609270007_rebalance_sources.sql`。它调整优先级并移除 Huberman Lab 与 Wayde AI 的旧发布门禁。
- 旧库中曾有两条 The Batch 半成品和一条悬空 Acquired 处理记录。执行删除前必须先备份到 `E:\AI\Codex\FrontierRadar\backups`，然后按已核对的精确 ID 清理，不能模糊删除。
- 2026-09-27 已公开 6 张成品卡片，覆盖 Acquired、Stanford HAI、Y Combinator、The Knowledge Project 四个来源；当日成功处理数为 5，已达到每日硬上限。
- DeepSeek Responses API 必须使用 `reasoning: { effort: "none" }` 关闭提取和翻译中的推理消耗；`reasoning.enabled=false` 不生效。提供方偶尔超过 JSON Schema 数组上限时，程序端会确定性裁剪到卡片规格，避免无意义重试。

## 关键文件

- `src/lib/sources.ts`：31 来源、排序、频道 ID、字幕语言和发布策略。
- `src/lib/workflow-policy.ts`：最终工作流限制。
- `src/lib/discovery.ts`：RSS 与固定 YouTube 频道发现。
- `src/lib/automation.ts`：每日配额、轮询、卡片制作和发布门禁。
- `.github/workflows/discover.yml`、`scripts/check-automation-env.ts`：GitHub Actions 与 Secrets 预检。
- `supabase/migrations/202609270006_switch_to_29_sources.sql`：数据库来源切换与禁邮件落地。
