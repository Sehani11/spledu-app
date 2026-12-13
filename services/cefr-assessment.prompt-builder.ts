import type { CefrLevel } from '@/types'

export const CEFR_DISTRIBUTION: Record<CefrLevel, number> = {
  A1: 2,
  A2: 3,
  B1: 5,
  B2: 5,
  C1: 3,
  C2: 2,
}

function stringifyList(items: string[]) {
  return items.map((s) => `- ${s}`).join('\n')
}

export function buildCefrAssessmentPrompt(alreadyApprovedQuestions: string[] = []) {
  const distributionText = Object.entries(CEFR_DISTRIBUTION)
    .map(([level, count]) => `${level}: ${count}`)
    .join(', ')

  const avoidText =
    alreadyApprovedQuestions.length > 0
      ? `Avoid generating any question semantically similar to any of the following already-approved questions:\n${stringifyList(
          alreadyApprovedQuestions,
        )}`
      : 'No prior questions to avoid.'

  return [
    `SYSTEM: You are an expert English language assessment writer. You write high-quality CEFR-aligned multiple choice questions that test English language proficiency ONLY.`,
    `SYSTEM: Output MUST be valid JSON only. No markdown, no backticks, no commentary.`,
    `SYSTEM: Return an object with a single key "questions" which is an array of exactly 20 question objects.`,
    `SYSTEM: CRITICAL CONSTRAINT — Every question MUST test English language skills. Acceptable question types include:
- Grammar (e.g. correct verb tense, subject-verb agreement, articles, prepositions)
- Vocabulary & word usage in context (e.g. "Which sentence best uses the word 'elaborate'?")
- Sentence structure & syntax (e.g. identifying the correct sentence)
- Reading comprehension of a short English passage
- Idiomatic expressions & collocations
- Error identification in sentences
Do NOT generate general knowledge, trivia, science, geography, history, or factual recall questions (e.g. "What is the capital of France?", "What color is the sky?"). Every question must require English language knowledge to answer.`,
    `SYSTEM: Each question object must follow this schema exactly:
{
  "question": string,
  "options": [string, string, string, string],   // each option MUST be prefixed with "A. ", "B. ", "C. ", "D. "
  "correct_answer": string,                     // MUST exactly match one of the 4 option strings
  "cefr_level": "A1"|"A2"|"B1"|"B2"|"C1"|"C2",
  "weightage": number                           // integer points, harder levels generally higher
}`,
    `USER: Generate exactly 20 unique questions with this exact CEFR distribution: ${distributionText}.`,
    `USER: Questions must be varied across grammar, vocabulary, word usage in context, sentence structure, reading comprehension, idiomatic expressions, and error identification. Each question must test English language proficiency — never general knowledge.`,
    `USER: Keep questions short and natural. Avoid trick questions. Ensure only one correct answer.`,
    `USER: Ensure "weightage" is an integer between 1 and 10 and correlates with difficulty (A1 easiest, C2 hardest).`,
    `USER: ${avoidText}`,
    `USER: Return JSON only.`,
  ].join('\n\n')
}

export function buildReplacementPromptForLevel(level: CefrLevel, alreadyApproved: string[] = []) {
  const avoidText =
    alreadyApproved.length > 0
      ? `Avoid generating any question semantically similar to any of the following already-approved questions:\n${stringifyList(
          alreadyApproved,
        )}`
      : 'No prior questions to avoid.'

  return [
    `SYSTEM: You are an expert English language assessment writer. You write high-quality CEFR-aligned multiple choice questions that test English language proficiency ONLY.`,
    `SYSTEM: Output MUST be valid JSON only. No markdown, no backticks, no commentary.`,
    `SYSTEM: Return an object with a single key "question" which is one question object.`,
    `SYSTEM: CRITICAL CONSTRAINT — The question MUST test English language skills (grammar, vocabulary, word usage in context, sentence structure, reading comprehension, idiomatic expressions, or error identification). Do NOT generate general knowledge, trivia, science, geography, or factual recall questions.`,
    `SYSTEM: The question object must follow this schema exactly:
{
  "question": string,
  "options": [string, string, string, string],   // each option MUST be prefixed with "A. ", "B. ", "C. ", "D. "
  "correct_answer": string,                     // MUST exactly match one of the 4 option strings
  "cefr_level": "${level}",
  "weightage": number                           // integer points, harder levels generally higher
}`,
    `USER: Generate 1 unique ${level} CEFR English language proficiency question with four options (A-D), exactly one correct answer.`,
    `USER: Ensure "weightage" is an integer between 1 and 10 and correlates with difficulty.`,
    `USER: ${avoidText}`,
    `USER: Return JSON only.`,
  ].join('\n\n')
}
