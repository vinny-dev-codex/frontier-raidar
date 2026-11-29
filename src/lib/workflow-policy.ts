import { singaporeWeekday } from "./singapore-time";

export const WORKFLOW_POLICY = {
  maximumDailyCards: 2,
  maximumEditorialReviewsPerRun: 8,
  explorationWeekdays: [2, 5],
  maximumExplorationReviewsPerRun: 3,
  allowAudioTranscription: false,
  allowEmailDelivery: false,
  acceptedPrimaryText: [
    "official_article",
    "official_transcript",
    "creator_or_platform_captions",
    "publisher_rss_transcript",
  ],
} as const;

export type EditorialScreening = "core" | "exploration";

export const EDITORIAL_TOPICS = [
  "Learning, attention, and self-understanding: memory, practice, procrastination, emotion, sleep, and habits as they affect everyday life.",
  "Thinking, evaluating evidence, and communicating: better judgment, competing explanations, evidence literacy, writing, and making complex ideas accessible.",
  "Product, brand, and creative practice: real user needs, interviews, prototypes, willingness to pay, positioning, and visual or short-form storytelling.",
  "Applied AI for individuals and small teams: research, learning, creative or product workflows, measurable results, rework, and failure cases.",
  "Philosophy, ethical choices, and social mechanisms: agency, identity, values, trust, incentives, and institutions as they affect real decisions.",
] as const;

export function shouldExploreTopics(now: Date, completedToday: number) {
  const weekday = singaporeWeekday(now);
  return completedToday === 0 && WORKFLOW_POLICY.explorationWeekdays.some((day) => day === weekday);
}

export function dailyCardLimit(value?: string) {
  const requested = Number.parseInt(value ?? String(WORKFLOW_POLICY.maximumDailyCards), 10);
  if (!Number.isFinite(requested) || requested < 1) return WORKFLOW_POLICY.maximumDailyCards;
  return Math.min(requested, WORKFLOW_POLICY.maximumDailyCards);
}
