import { describe, expect, it } from "vitest";
import {
  calculateWeightedScore,
  mapScoreToCefrLevel,
  bandScoreForLevel,
} from "@/services/cefr-assessment-scoring.service";

// Minimal shape matching CefrAssessmentQuestionRow used by the scorer
function q(id: string, weightage: number, options: string[], correct: string) {
  return { id, weightage, options, correct_answer: correct } as any;
}

describe("calculateWeightedScore", () => {
  const questions = [
    q("a", 2, ["x", "y"], "y"),   // correct index 1
    q("b", 3, ["p", "q"], "p"),   // correct index 0
    q("c", 5, ["m", "n"], "n"),   // correct index 1
  ];

  it("sums weightage only for correctly answered questions", () => {
    const res = calculateWeightedScore(questions, { a: 1, b: 0, c: 0 }); // a,b correct; c wrong
    expect(res.totalWeight).toBe(10);
    expect(res.earnedWeight).toBe(5); // 2 + 3
    expect(res.correctCount).toBe(2);
    expect(res.percentage).toBe(50);
  });

  it("treats unanswered questions as incorrect (skipped)", () => {
    const res = calculateWeightedScore(questions, { a: 1 }); // only a answered+correct
    expect(res.earnedWeight).toBe(2);
    expect(res.correctCount).toBe(1);
    expect(res.percentage).toBe(20);
  });

  it("returns 0% when there is no weight", () => {
    expect(calculateWeightedScore([], {}).percentage).toBe(0);
  });

  it("gives 100% for an all-correct submission", () => {
    expect(calculateWeightedScore(questions, { a: 1, b: 0, c: 1 }).percentage).toBe(100);
  });
});

describe("mapScoreToCefrLevel — band boundaries", () => {
  it.each([
    [100, "C2"], [90, "C2"], [89.9, "C1"],
    [75, "C1"], [74.9, "B2"],
    [60, "B2"], [59.9, "B1"],
    [45, "B1"], [44.9, "A2"],
    [30, "A2"], [29.9, "A1"],
    [0, "A1"],
  ])("%i%% → %s", (pct, level) => {
    expect(mapScoreToCefrLevel(pct as number)).toBe(level);
  });
});

describe("bandScoreForLevel", () => {
  it("returns the IELTS band range for each CEFR level", () => {
    expect(bandScoreForLevel("A1")).toBe("1.0 - 2.0");
    expect(bandScoreForLevel("B2")).toBe("5.5 - 6.5");
    expect(bandScoreForLevel("C2")).toBe("8.5 - 9.0");
  });
});
