-- CreateTable
CREATE TABLE IF NOT EXISTS "user_assessment_results" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "email" TEXT NOT NULL,
    "cefr_level" TEXT NOT NULL,
    "score" DOUBLE PRECISION NOT NULL,
    "assessment_label" TEXT NOT NULL,
    "answers" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT "user_assessment_results_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "user_assessment_results_email_idx" ON "user_assessment_results"("email");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "user_assessment_results_assessment_label_idx" ON "user_assessment_results"("assessment_label");

-- Enable RLS
ALTER TABLE "user_assessment_results" ENABLE ROW LEVEL SECURITY;

-- Grant privileges
GRANT ALL ON "user_assessment_results" TO service_role;
GRANT INSERT ON "user_assessment_results" TO anon, authenticated;
GRANT SELECT ON "user_assessment_results" TO authenticated;
