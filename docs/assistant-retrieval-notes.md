# 阅读助手检索与回答

## 参考实现与取舍

| 来源 | 可借鉴的设计 | Frontier Radar 的选择 |
| --- | --- | --- |
| [RAGFlow 检索测试](https://github.com/infiniflow/ragflow/blob/main/docs/guides/dataset/retrieval_testing.md) | 分开检查召回、相似度阈值与重排结果 | 保留混合召回，建立中英文正反例校准阈值 |
| [Haystack DocumentJoiner](https://docs.haystack.deepset.ai/docs/3.1/documentjoiner) | 使用排名融合合并不同检索器结果 | 沿用数据库 RRF，避免直接比较不同分数 |
| [Supabase Hybrid Search](https://supabase.com/docs/guides/ai/hybrid-search) | 全文与向量检索经 RRF 合并 | 保留现有 SQL 与关键词回退 |
| [Anthropic Contextual Retrieval](https://www.anthropic.com/research/contextual-retrieval) | 给片段补上下文后索引，再重排 | 为摘录保留卡片标题与论点，后续用实际问题评估索引改造 |
| [Ragas Faithfulness](https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/faithfulness/) | 将回答拆为论断，统计能由上下文支持的比例 | 当前仅检查带引用的局部论断，需另测未引用论断 |
| [Vane 架构](https://github.com/ItzCrazyKns/Vane/blob/master/docs/architecture/README.md) | 分类、检索、生成及引用分工 | 保留单次生成，优先走当前卡片或站内检索 |

## 当前回答流程

1. 当前卡片的明确问题跳过跨卡片召回与全库摘要加载。站内检索先收集候选 ID，再加载对应摘要用于重排。
2. 摘录匹配结合原文、译文和论点。只传输选中的摘录、定位信息及与问题相关的有限对话。
3. 正文流式生成。最多一次批量核验，优先检查带数字的论断，合并同一论断和证据的重复核验，并提示缺少引用的事实。
4. 关闭联网后追问先前网页时，说明核实所需的原文，避免从旧链接推断网页细节。

## 验证

启动本地开发服务后，运行 `node --import tsx scripts/evaluate-assistant-live.ts` 检查六组真实问题。脚本记录首字延迟、核验耗时、证据数量、通过核验的来源和回答片段。

重排阈值保留 0.4。经用户授权，使用 8 个问题和小型候选集进行了 Qwen 校准，包含 7 个指定正例和 1 个无指定正例的问题。在该样本中，0.4、0.5、0.6 均保留 7 个指定正例，未选入其他候选。0.7 漏掉 1 个英文问题的指定正例。0.3 选入 3 个未标为正例的候选。

该评估并未完整标注所有相关卡片，也没有覆盖生产环境的真实召回候选。上述统计只用于初步诊断，不能视作总体精确率或召回率。
