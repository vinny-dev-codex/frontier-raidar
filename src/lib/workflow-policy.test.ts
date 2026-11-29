import { describe, expect, it } from "vitest";
import { singaporeDate, singaporeTimestamp, startOfSingaporeDay } from "./singapore-time";
import { dailyCardLimit, shouldExploreTopics, WORKFLOW_POLICY } from "./workflow-policy";

describe("final workflow policy", () => {
  it("never permits more than two cards per day", () => {
    expect(dailyCardLimit()).toBe(2);
    expect(dailyCardLimit("1")).toBe(1);
    expect(dailyCardLimit("2")).toBe(2);
    expect(dailyCardLimit("99")).toBe(2);
  });

  it("forbids audio transcription and email delivery", () => {
    expect(WORKFLOW_POLICY.allowAudioTranscription).toBe(false);
    expect(WORKFLOW_POLICY.allowEmailDelivery).toBe(false);
  });

  it("counts the daily limit from Singapore midnight throughout the year", () => {
    expect(startOfSingaporeDay(new Date("2026-01-15T12:00:00Z")).toISOString()).toBe("2026-01-14T16:00:00.000Z");
    expect(startOfSingaporeDay(new Date("2026-07-15T12:00:00Z")).toISOString()).toBe("2026-07-14T16:00:00.000Z");
    expect(singaporeDate(new Date("2026-11-30T16:00:00Z"))).toBe("2026-12-01");
    expect(singaporeTimestamp(new Date("2026-11-30T16:00:00Z"))).toBe("2026-12-01T00:00:00.000+08:00");
  });

  it("opens exactly two weekly exploration windows in Singapore before the first card of the day", () => {
    const weekdays = Array.from({ length: 7 }, (_, index) => new Date(Date.UTC(2026, 10, 29 + index, 16)));
    expect(weekdays.filter((date) => shouldExploreTopics(date, 0)).map((date) => singaporeDate(date))).toEqual([
      "2026-12-01", "2026-12-04",
    ]);
    expect(weekdays.some((date) => shouldExploreTopics(date, 1))).toBe(false);
  });
});
