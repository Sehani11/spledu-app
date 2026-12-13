import { beforeEach, describe, expect, it, vi } from "vitest";

const fromMock = vi.fn();
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({ from: fromMock }),
}));

import {
  publishAssessment,
  getArchivedAssessments,
  saveAssessmentResult,
} from "@/services/cefr-assessment-db.service";

/** A chainable, awaitable Supabase query-builder mock that resolves to `result`. */
function builder(result: unknown) {
  const b: any = {};
  for (const m of ["select", "update", "insert", "eq", "not", "order", "range"]) {
    b[m] = vi.fn(() => b);
  }
  b.then = (res: any, rej: any) => Promise.resolve(result).then(res, rej);
  return b;
}

function q(i: number) {
  return {
    question: `Q${i}`,
    options: ["a", "b", "c", "d"],
    correct_answer: "a",
    cefr_level: "B1",
    weightage: 1,
  };
}

beforeEach(() => vi.clearAllMocks());

describe("publishAssessment — validation", () => {
  it("requires a non-empty assessment label", async () => {
    await expect(
      publishAssessment({ assessmentLabel: "  ", programmeId: "p1", questions: Array.from({ length: 20 }, (_, i) => q(i)) })
    ).rejects.toThrow(/label is required/);
    expect(fromMock).not.toHaveBeenCalled(); // fails before touching the DB
  });

  it("requires a programme id", async () => {
    await expect(
      publishAssessment({ assessmentLabel: "Set A", programmeId: "", questions: Array.from({ length: 20 }, (_, i) => q(i)) })
    ).rejects.toThrow(/Programme ID is required/);
  });

  it("requires exactly 20 questions", async () => {
    await expect(
      publishAssessment({ assessmentLabel: "Set A", programmeId: "p1", questions: [q(1)] })
    ).rejects.toThrow(/exactly 20 questions/);
  });
});

describe("publishAssessment — write path", () => {
  it("archives the current active batch, then inserts the 20 new questions", async () => {
    const b = builder({ error: null });
    fromMock.mockReturnValue(b);

    await publishAssessment({
      assessmentLabel: "Set A",
      programmeId: "p1",
      questions: Array.from({ length: 20 }, (_, i) => q(i)),
    });

    // archive = update is_active:false on the active batch
    expect(b.update).toHaveBeenCalledWith(expect.objectContaining({ is_active: false }));
    // insert exactly 20 rows, all marked active and tagged with label + programme
    const rows = b.insert.mock.calls[0][0];
    expect(rows).toHaveLength(20);
    expect(rows[0]).toMatchObject({ is_active: true, assessment_label: "Set A", programme_id: "p1" });
  });
});

describe("getArchivedAssessments — grouping", () => {
  it("groups archived questions by label with counts", async () => {
    fromMock.mockReturnValue(
      builder({
        data: [
          { assessment_label: "Set A", archived_at: "2026-06-01" },
          { assessment_label: "Set A", archived_at: "2026-06-01" },
          { assessment_label: "Set B", archived_at: "2026-05-01" },
        ],
        error: null,
      })
    );
    const result = await getArchivedAssessments();
    expect(result).toEqual([
      { assessment_label: "Set A", count: 2, archived_at: "2026-06-01" },
      { assessment_label: "Set B", count: 1, archived_at: "2026-05-01" },
    ]);
  });
});

describe("saveAssessmentResult", () => {
  it("inserts the snake_cased result row", async () => {
    const b = builder({ error: null });
    fromMock.mockReturnValue(b);
    await saveAssessmentResult({
      email: "a@x.com", cefrLevel: "B2", score: 65, assessmentLabel: "Set A",
      answers: [{ questionId: "q1", answer: 0 }],
    });
    expect(b.insert.mock.calls[0][0]).toMatchObject({
      email: "a@x.com", cefr_level: "B2", score: 65, assessment_label: "Set A",
    });
  });
});
