import type { CefrAssessmentQuestionRow, CefrLevel } from '@/types'

export function calculateWeightedScore(questions: CefrAssessmentQuestionRow[], answers: Record<string, number>) {
  let totalWeight = 0
  let earnedWeight = 0
  let correctCount = 0

  for (const q of questions) {
    totalWeight += q.weightage
    const selectedIdx = answers[q.id]
    if (selectedIdx === undefined) continue
    const selectedOption = q.options[selectedIdx]
    if (selectedOption && selectedOption === q.correct_answer) {
      earnedWeight += q.weightage
      correctCount++
    }
  }

  const percentage = totalWeight > 0 ? (earnedWeight / totalWeight) * 100 : 0
  return { totalWeight, earnedWeight, percentage, correctCount }
}

export function mapScoreToCefrLevel(percentage: number): CefrLevel {
  if (percentage >= 90) return 'C2'
  if (percentage >= 75) return 'C1'
  if (percentage >= 60) return 'B2'
  if (percentage >= 45) return 'B1'
  if (percentage >= 30) return 'A2'
  return 'A1'
}

export function bandScoreForLevel(level: CefrLevel) {
  const bandMap: Record<CefrLevel, string> = {
    A1: '1.0 - 2.0',
    A2: '2.5 - 3.5',
    B1: '4.0 - 5.0',
    B2: '5.5 - 6.5',
    C1: '7.0 - 8.0',
    C2: '8.5 - 9.0',
  }
  return bandMap[level]
}

