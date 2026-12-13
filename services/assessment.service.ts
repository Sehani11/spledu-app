import type { AssessmentResult, CefrAssessmentQuestionPublic } from '@/types'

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

export async function getQuestions(): Promise<CefrAssessmentQuestionPublic[]> {
  return api<CefrAssessmentQuestionPublic[]>('/api/v1/assessment/questions')
}

export async function submitAssessment(
  answers: Record<string, number>,
  email: string,
): Promise<AssessmentResult> {
  return api<AssessmentResult>('/api/v1/assessment/submit', {
    method: 'POST',
    body: JSON.stringify({ answers, email }),
  })
}
