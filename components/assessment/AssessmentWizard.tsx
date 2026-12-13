'use client'

import { useState } from 'react'

import type { CefrAssessmentQuestionPublic } from '@/types'
import { ChevronLeft, ChevronRight, Send } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Progress } from '@/components/ui/progress'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'

interface AssessmentWizardProps {
  questions: CefrAssessmentQuestionPublic[]
  onSubmit: (answers: Record<string, number>) => void
  isSubmitting: boolean
}

const QUESTIONS_PER_PAGE = 5

export const AssessmentWizard = ({ questions, onSubmit, isSubmitting }: AssessmentWizardProps) => {
  const [currentPage, setCurrentPage] = useState(0)
  const [answers, setAnswers] = useState<Record<string, number>>({})

  const totalPages = Math.ceil(questions.length / QUESTIONS_PER_PAGE)
  const pageQuestions = questions.slice(
    currentPage * QUESTIONS_PER_PAGE,
    (currentPage + 1) * QUESTIONS_PER_PAGE,
  )

  const progress = ((currentPage + 1) / totalPages) * 100
  const allCurrentAnswered = pageQuestions.every((q) => answers[q.id] !== undefined)

  const handleAnswer = (questionId: string, optionIndex: number) => {
    setAnswers((prev) => ({ ...prev, [questionId]: optionIndex }))
  }

  const handleNext = () => {
    if (currentPage < totalPages - 1) setCurrentPage((p) => p + 1)
  }

  const handlePrev = () => {
    if (currentPage > 0) setCurrentPage((p) => p - 1)
  }

  const handleSubmit = () => onSubmit(answers)

  const isLastPage = currentPage === totalPages - 1
  const allAnswered = questions.every((q) => answers[q.id] !== undefined)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between body-text-sm text-muted-foreground">
          <span>
            Part {currentPage + 1} of {totalPages}
          </span>
          <span>
            {Object.keys(answers).length} / {questions.length} answered
          </span>
        </div>
        <Progress value={progress} className="h-2" />
      </div>

      <div className="flex flex-col gap-4">
        {pageQuestions.map((q, idx) => (
          <QuestionCard
            key={q.id}
            question={q}
            index={currentPage * QUESTIONS_PER_PAGE + idx + 1}
            selectedAnswer={answers[q.id]}
            onAnswer={(optionIndex) => handleAnswer(q.id, optionIndex)}
          />
        ))}
      </div>

      <div className="flex items-center justify-between">
        <Button variant="outline" onClick={handlePrev} disabled={currentPage === 0}>
          <ChevronLeft className="mr-1 h-4 w-4" />
          Previous
        </Button>
        {isLastPage ? (
          <Button onClick={handleSubmit} disabled={!allAnswered || isSubmitting}>
            <Send className="mr-1 h-4 w-4" />
            {isSubmitting ? 'Analysing...' : 'Submit Assessment'}
          </Button>
        ) : (
          <Button onClick={handleNext} disabled={!allCurrentAnswered}>
            Next
            <ChevronRight className="ml-1 h-4 w-4" />
          </Button>
        )}
      </div>
    </div>
  )
}

function QuestionCard({
  question,
  index,
  selectedAnswer,
  onAnswer,
}: {
  question: CefrAssessmentQuestionPublic
  index: number
  selectedAnswer?: number
  onAnswer: (optionIndex: number) => void
}) {
  return (
    <Card className="gap-0 py-0">
      <CardContent className="p-5">
        <p className="body-text-sm font-medium text-foreground">
          <span className="text-primary">Q{index}.</span> {question.question}
        </p>
        <RadioGroup
          className="mt-4 flex flex-col gap-2"
          value={selectedAnswer !== undefined ? String(selectedAnswer) : undefined}
          onValueChange={(v) => onAnswer(parseInt(v))}
        >
          {question.options.map((option, i) => (
            <Label
              key={i}
              htmlFor={`${question.id}-${i}`}
              className="group flex cursor-pointer items-center gap-3 rounded-md border border-border px-3 py-2.5 transition-colors hover:bg-primary hover:border-primary"
            >
              <RadioGroupItem value={String(i)} id={`${question.id}-${i}`} />
              <span className="body-text-sm text-foreground group-hover:text-primary-foreground">
                {option}
              </span>
            </Label>
          ))}
        </RadioGroup>
      </CardContent>
    </Card>
  )
}
