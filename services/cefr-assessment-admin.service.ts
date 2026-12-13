import type {
  CefrAssessmentQuestionAdminDraft,
  CefrAssessmentQuestionRow,
  CefrLevel,
} from '@/types'

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  })

  const json = await res.json().catch(() => null)
  if (!res.ok) {
    const message = json?.message || json?.error || 'Request failed'
    throw new Error(message)
  }

  return (json?.data ?? json) as T
}

export async function getActiveInfo(): Promise<{
  exists: boolean
  count: number
  assessmentLabel: string | null
}> {
  return api('/api/v1/admin/cefr-assessment/active')
}

export async function generateNew20(alreadyApprovedQuestions: string[] = []) {
  return api<CefrAssessmentQuestionAdminDraft[]>('/api/v1/admin/cefr-assessment/generate', {
    method: 'POST',
    body: JSON.stringify({ alreadyApprovedQuestions }),
  })
}

export async function replaceOne(level: CefrLevel, alreadyApproved: string[] = []) {
  return api<CefrAssessmentQuestionAdminDraft>('/api/v1/admin/cefr-assessment/replace', {
    method: 'POST',
    body: JSON.stringify({ level, alreadyApproved }),
  })
}

export async function publish(
  assessmentLabel: string,
  questions: CefrAssessmentQuestionAdminDraft[],
) {
  return api<{ ok: true }>('/api/v1/admin/cefr-assessment/publish', {
    method: 'POST',
    body: JSON.stringify({ assessmentLabel, questions }),
  })
}

export async function getActiveQuestions(): Promise<CefrAssessmentQuestionRow[]> {
  return api<CefrAssessmentQuestionRow[]>('/api/v1/admin/cefr-assessment/active/questions')
}

export async function archiveCurrent() {
  return api<{ ok: true }>('/api/v1/admin/cefr-assessment/archive', { method: 'POST' })
}

export async function getArchivedAssessments() {
  return api<{ assessment_label: string; count: number; archived_at: string }[]>(
    '/api/v1/admin/cefr-assessment/archived',
  )
}

export async function getArchivedAssessmentQuestions(assessmentLabel: string) {
  return api<CefrAssessmentQuestionRow[]>(
    `/api/v1/admin/cefr-assessment/archived/questions?label=${encodeURIComponent(assessmentLabel)}`,
  )
}

export interface AssessmentResultRow {
  id: string
  email: string
  cefr_level: string
  score: number
  assessment_label: string
  created_at: string
}

export interface AssessmentResultsPagination {
  total: number
  page: number
  pageSize: number
  pageCount: number
}

export async function getAssessmentResults(page: number, pageSize: number) {
  const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) })
  return api<{ items: AssessmentResultRow[]; pagination: AssessmentResultsPagination }>(
    `/api/v1/admin/cefr-assessment/results?${params}`,
  )
}
