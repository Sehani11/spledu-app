import type { CefrAssessmentQuestionAdminDraft, CefrAssessmentQuestionRow } from '@/types'

import { createAdminClient } from '@/lib/supabase/admin'

const TABLE = 'cefr_assessment_questions'

export async function getActiveAssessmentQuestions(): Promise<CefrAssessmentQuestionRow[]> {
  const supabase = createAdminClient()
  const { data, error } = await supabase
    .from(TABLE)
    .select('*')
    .eq('is_active', true)
    .order('created_at', { ascending: true })

  if (error) throw error
  return (data ?? []) as CefrAssessmentQuestionRow[]
}

export async function archiveCurrentAssessment() {
  const supabase = createAdminClient()
  const now = new Date().toISOString()
  const { error } = await supabase
    .from(TABLE)
    .update({ is_active: false, archived_at: now })
    .eq('is_active', true)

  if (error) throw error
}

export async function publishAssessment(params: {
  assessmentLabel: string
  programmeId: string
  questions: CefrAssessmentQuestionAdminDraft[]
}) {
  const { assessmentLabel, programmeId, questions } = params
  if (!assessmentLabel.trim()) throw new Error('Assessment label is required')
  if (!programmeId.trim()) throw new Error('Programme ID is required')
  if (questions.length !== 20) throw new Error('Assessment must contain exactly 20 questions')

  const supabase = createAdminClient()
  const now = new Date().toISOString()

  // Archive existing active questions first (ensures only one active batch)
  const { error: archiveErr } = await supabase
    .from(TABLE)
    .update({ is_active: false, archived_at: now })
    .eq('is_active', true)

  if (archiveErr) throw archiveErr

  const rows = questions.map((q) => ({
    question: q.question,
    options: q.options,
    correct_answer: q.correct_answer,
    cefr_level: q.cefr_level,
    weightage: q.weightage,
    is_active: true,
    assessment_label: assessmentLabel,
    programme_id: programmeId,
    archived_at: null,
  }))

  const { error: insertErr } = await supabase.from(TABLE).insert(rows)
  if (insertErr) throw insertErr
}

export async function getArchivedAssessments(): Promise<
  { assessment_label: string; count: number; archived_at: string }[]
> {
  const supabase = createAdminClient()
  const { data, error } = await supabase
    .from(TABLE)
    .select('assessment_label, archived_at')
    .eq('is_active', false)
    .not('archived_at', 'is', null)
    .order('archived_at', { ascending: false })

  if (error) throw error

  const grouped = new Map<string, { count: number; archived_at: string }>()
  for (const row of data ?? []) {
    const key = row.assessment_label
    const existing = grouped.get(key)
    if (existing) {
      existing.count++
    } else {
      grouped.set(key, { count: 1, archived_at: row.archived_at })
    }
  }

  return Array.from(grouped.entries()).map(([label, info]) => ({
    assessment_label: label,
    count: info.count,
    archived_at: info.archived_at,
  }))
}

export async function getArchivedAssessmentQuestions(
  assessmentLabel: string,
): Promise<CefrAssessmentQuestionRow[]> {
  const supabase = createAdminClient()
  const { data, error } = await supabase
    .from(TABLE)
    .select('*')
    .eq('is_active', false)
    .eq('assessment_label', assessmentLabel)
    .not('archived_at', 'is', null)
    .order('created_at', { ascending: true })

  if (error) throw error
  return (data ?? []) as CefrAssessmentQuestionRow[]
}

const RESULTS_TABLE = 'user_assessment_results'

export async function saveAssessmentResult(params: {
  email: string
  cefrLevel: string
  score: number
  assessmentLabel: string
  answers: { questionId: string; answer: number }[]
}) {
  const supabase = createAdminClient()
  const { error } = await supabase.from(RESULTS_TABLE).insert({
    email: params.email,
    cefr_level: params.cefrLevel,
    score: params.score,
    assessment_label: params.assessmentLabel,
    answers: params.answers,
  })

  if (error) throw error
}

export async function getAssessmentResults(page: number, pageSize: number) {
  const supabase = createAdminClient()

  const { count, error: countError } = await supabase
    .from(RESULTS_TABLE)
    .select('*', { count: 'exact', head: true })
  if (countError) throw countError

  const total = count ?? 0
  const from = (page - 1) * pageSize
  const to = from + pageSize - 1

  const { data, error: fetchError } = await supabase
    .from(RESULTS_TABLE)
    .select('id, email, cefr_level, score, assessment_label, created_at')
    .order('created_at', { ascending: false })
    .range(from, to)

  if (fetchError) throw fetchError

  return {
    items: data ?? [],
    pagination: {
      total,
      page,
      pageSize,
      pageCount: Math.ceil(total / pageSize),
    },
  }
}
