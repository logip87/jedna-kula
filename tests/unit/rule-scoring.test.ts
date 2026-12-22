import { expect, it } from "vitest";
import { correctRuleAnswers } from "../../src/features/rules/answer-key";
import {
  awardDevelopment,
  skillScores,
} from "../../src/features/development/model";
import { emptyState } from "../../src/domain";

it("retains historical tactical progress without awarding new quiz XP", () => {
  expect(correctRuleAnswers({ unknown: 0 })).toBe(0);
  const answers = { q01: 0, q02: 1, q03: 2 };
  const next = {
    ...emptyState,
    rulesQuiz: {
      version: "1",
      ids: Object.keys(answers),
      answers,
      currentIndex: 2,
      startedAt: "2026-10-22T10:00:00Z",
    },
  };
  expect(skillScores(next).find((s) => s.id === "tactics")?.samples).toBe(3);
  const awarded = awardDevelopment(emptyState, next);
  expect(
    awarded.coaching?.xpEvents?.some((e) => e.kind === "quiz"),
  ).toBeFalsy();
});
