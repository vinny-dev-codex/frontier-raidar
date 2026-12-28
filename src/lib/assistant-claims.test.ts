import { describe, expect, it } from "vitest";
import { claimBeforeCitation, contradictsSource, diagramClaimLabel, verifiedDiagram } from "./assistant-claims";

describe("citation claim context", () => {
  it("keeps the last English sentence when punctuation precedes a citation", () => {
    const text = "Earlier claim. The actual result improved. [C1][C2]";
    expect(claimBeforeCitation(text, text.indexOf("[C1]"))).toBe("The actual result improved.");
    expect(claimBeforeCitation(text, text.indexOf("[C2]"))).toBe("The actual result improved.");
  });
  it("extracts only the current sentence and keeps adjacent citations on the same claim", () => {
    const text = "😀前一句。新的结论 [C2][C3]。";
    expect(claimBeforeCitation(text, text.indexOf("[C2]"))).toBe("新的结论");
    expect(claimBeforeCitation(text, text.indexOf("[C3]"))).toBe("新的结论");
  });
  it("does not mix adjacent table cells", () => {
    const text = "| 效果 | 主动回忆更好 [C1] | 重复阅读不一定有效 [C2] |";
    expect(claimBeforeCitation(text, text.indexOf("[C2]"))).toBe("重复阅读不一定有效");
  });
});

describe("source relation checks", () => {
  it("does not attach a duration to versions from a separate batch", () => {
    const source = "We can launch 3.6, 3.7, 3.8 in a couple of weeks. We did argon, carbon, hydrogen, neon within two to three weeks.";
    expect(contradictsSource("3.6、3.7、3.8 和 Argon、Carbon 都在两到三周内完成", source)).toBe(true);
    expect(contradictsSource("3.6、3.7、3.8 可在几周内发布，Argon、Carbon、Hydrogen、Neon 的周期为两到三周", source)).toBe(false);
  });

  it("checks a completed-action assertion before a genuine quote", () => {
    const source = "It was in our tier two. We should make that to tier one next time.";
    const text = "谷歌已经把二级指标提升了一级：“We should make that to tier one next time.” [C1]";
    expect(contradictsSource(claimBeforeCitation(text, text.indexOf("[C1]")), source)).toBe(true);
    expect(contradictsSource("受访者建议下次把该指标提升为一级，尚未完成。", source)).toBe(false);
    expect(contradictsSource("据此把未关注的指标从第二层级提到第一层级", source)).toBe(true);
    expect(contradictsSource("受访者建议下次把未关注的指标从第二层级提到第一层级", source)).toBe(false);
  });
});

describe("verified diagrams", () => {
  it("preserves years, decimal points, percentages and qualifications", () => {
    expect(diagramClaimLabel("1. 2024 年计划增长 3.5% [C2]")).toBe("2024 年计划增长 3.5%");
    expect(diagramClaimLabel("- 3.5% is a proposed target [C1]")).toBe("3.5% is a proposed target");
  });

  it("builds a mind map from verified lines and requires two distinct points", () => {
    expect(verifiedDiagram(["计划调整 [C1]", "已开始试点 [C2]"], true, false)).toContain("mindmap\n  root((已核验要点))\n    计划调整\n    已开始试点");
    expect(verifiedDiagram(["同一条 [C1]", "同一条 [C2]"], true, false)).toBe("");
  });
});
