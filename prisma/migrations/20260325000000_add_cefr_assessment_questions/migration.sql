-- CreateTable
CREATE TABLE IF NOT EXISTS "cefr_assessment_questions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "question" TEXT NOT NULL,
    "options" JSONB NOT NULL,
    "correct_answer" TEXT NOT NULL,
    "cefr_level" TEXT NOT NULL CHECK ("cefr_level" IN ('A1','A2','B1','B2','C1','C2')),
    "weightage" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT false,
    "assessment_label" TEXT NOT NULL,
    "programme_id" TEXT NOT NULL,
    "archived_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT "cefr_assessment_questions_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "cefr_assessment_questions_programme_id_fkey"
      FOREIGN KEY ("programme_id") REFERENCES "programmes"("id")
      ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "cefr_assessment_questions_is_active_idx" ON "cefr_assessment_questions"("is_active");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "cefr_assessment_questions_cefr_level_idx" ON "cefr_assessment_questions"("cefr_level");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "cefr_assessment_questions_assessment_label_idx" ON "cefr_assessment_questions"("assessment_label");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "cefr_assessment_questions_programme_id_idx" ON "cefr_assessment_questions"("programme_id");

-- Enable RLS (service_role key bypasses RLS automatically)
ALTER TABLE "cefr_assessment_questions" ENABLE ROW LEVEL SECURITY;

-- Grant schema usage and table privileges to Supabase roles
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON "cefr_assessment_questions" TO service_role;
GRANT SELECT ON "cefr_assessment_questions" TO anon, authenticated;

-- Auto-update updated_at on row changes
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_set_updated_at ON "cefr_assessment_questions";
CREATE TRIGGER trg_set_updated_at
BEFORE UPDATE ON "cefr_assessment_questions"
FOR EACH ROW EXECUTE PROCEDURE public.set_updated_at();
