import type { CefrAssessmentQuestionAdminDraft, CefrLevel } from '@/types'
import { z } from 'zod'

import {
  buildCefrAssessmentPrompt,
  buildReplacementPromptForLevel,
} from '@/services/cefr-assessment.prompt-builder'
import { mockAssessmentQuestions } from '@/services/mock-data/assessment'

// TODO: Set to false once OPENAI_API_KEY is available to use real generation.
const USE_MOCK_DATA = false

const optionSchema = z
  .string()
  .min(1)
  .refine(
    (s) => /^(A|B|C|D)\.\s+/.test(s),
    'Option must be prefixed with "A. ", "B. ", "C. ", or "D. "',
  )

const draftQuestionSchema = z.object({
  question: z.string().min(5),
  options: z.tuple([optionSchema, optionSchema, optionSchema, optionSchema]),
  correct_answer: z.string().min(1),
  cefr_level: z.enum(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']),
  weightage: z.number().int().min(1).max(10),
})

const assessmentResponseSchema = z.object({
  questions: z.array(draftQuestionSchema).length(20),
})

const replacementResponseSchema = z.object({
  question: draftQuestionSchema,
})

function assertCorrectAnswerInOptions(q: z.infer<typeof draftQuestionSchema>) {
  if (!q.options.includes(q.correct_answer)) {
    throw new Error('OpenAI returned correct_answer that does not match any option string')
  }
}

async function callOpenAIJson(prompt: string) {
  const apiKey = process.env.OPENAI_API_KEY
  if (!apiKey) throw new Error('Missing OPENAI_API_KEY')

  const model = process.env.OPENAI_MODEL || 'gpt-4.1-mini'

  const res = await fetch('https://api.openai.com/v1/responses', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      input: prompt,
      temperature: 0.4,
      max_output_tokens: 50000,
      text: { format: { type: 'json_object' } },
    }),
  })

  if (!res.ok) {
    const text = await res.text()
    throw new Error(`OpenAI request failed (${res.status}): ${text}`)
  }

  const data = (await res.json()) as any
  const outputText: string | undefined =
    data?.output?.[0]?.content?.find?.((c: any) => c.type === 'output_text')?.text ??
    data?.output_text ??
    data?.output?.[0]?.content?.[0]?.text

  if (!outputText || typeof outputText !== 'string') {
    throw new Error('OpenAI response missing output_text')
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(outputText)
  } catch {
    throw new Error('OpenAI returned non-JSON output')
  }

  return parsed
}

function mockQuestionsAsDrafts(): CefrAssessmentQuestionAdminDraft[] {
  return mockAssessmentQuestions.map((q) => ({
    question: q.question,
    options: q.options as [string, string, string, string],
    correct_answer: q.correct_answer,
    cefr_level: q.cefr_level as CefrLevel,
    weightage: q.weightage,
  }))
}

export async function generateNewAssessment(alreadyApprovedQuestions: string[] = []) {
  // TODO: Remove mock bypass once OPENAI_API_KEY is available
  if (USE_MOCK_DATA) {
    return mockQuestionsAsDrafts()
  }

  const prompt = buildCefrAssessmentPrompt(alreadyApprovedQuestions)

  // gpt-4o-mini sometimes returns fewer than 20 questions — retry up to 3 times
  const MAX_ATTEMPTS = 3
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const raw = await callOpenAIJson(prompt)
    const result = assessmentResponseSchema.safeParse(raw)

    if (result.success) {
      for (const q of result.data.questions) assertCorrectAnswerInOptions(q)
      return result.data.questions as CefrAssessmentQuestionAdminDraft[]
    }

    const questionCount = Array.isArray((raw as any)?.questions)
      ? (raw as any).questions.length
      : 'N/A'
    console.warn(
      `[CEFR Generator] Attempt ${attempt}/${MAX_ATTEMPTS} failed: got ${questionCount} questions instead of 20`,
    )

    if (attempt === MAX_ATTEMPTS) {
      // On final failure, throw the Zod error
      assessmentResponseSchema.parse(raw)
    }
  }

  // Unreachable, but satisfies TypeScript
  throw new Error('Failed to generate assessment')
}

export async function generateReplacementForLevel(
  level: CefrLevel,
  alreadyApproved: string[] = [],
) {
  // TODO: Remove mock bypass once OPENAI_API_KEY is available
  if (USE_MOCK_DATA) {
    const match = mockAssessmentQuestions.find((q) => q.cefr_level === level)
    if (!match) throw new Error(`No mock question available for CEFR level ${level}`)
    return {
      question: match.question,
      options: match.options as [string, string, string, string],
      correct_answer: match.correct_answer,
      cefr_level: match.cefr_level as CefrLevel,
      weightage: match.weightage,
    } as CefrAssessmentQuestionAdminDraft
  }

  const prompt = buildReplacementPromptForLevel(level, alreadyApproved)
  const raw = await callOpenAIJson(prompt)

  // OpenAI may return { question: {...} } (wrapped) or the question object directly
  const wrapped = replacementResponseSchema.safeParse(raw)
  if (wrapped.success) {
    assertCorrectAnswerInOptions(wrapped.data.question)
    return wrapped.data.question as CefrAssessmentQuestionAdminDraft
  }

  const direct = draftQuestionSchema.safeParse(raw)
  if (direct.success) {
    assertCorrectAnswerInOptions(direct.data)
    return direct.data as CefrAssessmentQuestionAdminDraft
  }

  // Neither shape matched — throw for diagnostics
  throw new Error('OpenAI returned unexpected response shape for replacement question')
}
