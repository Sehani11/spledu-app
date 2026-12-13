'use client'

import { useMutation, useQuery } from '@tanstack/react-query'

import * as assessmentService from '@/services/assessment.service'

export const useAssessmentQuestions = () => {
  return useQuery({
    queryKey: ['assessment', 'questions'],
    queryFn: () => assessmentService.getQuestions(),
  })
}

export const useSubmitAssessment = () => {
  return useMutation({
    mutationFn: ({ answers, email }: { answers: Record<string, number>; email: string }) =>
      assessmentService.submitAssessment(answers, email),
  })
}
