'use client'

import type { CefrAssessmentQuestionAdminDraft, CefrLevel } from '@/types'
import { useMutation, useQuery } from '@tanstack/react-query'

import * as adminAssessment from '@/services/cefr-assessment-admin.service'

export const useActiveCefrAssessmentInfo = () => {
  return useQuery({
    queryKey: ['admin', 'cefr-assessment', 'active'],
    queryFn: () => adminAssessment.getActiveInfo(),
  })
}

export const useActiveCefrAssessmentQuestions = (enabled: boolean) => {
  return useQuery({
    queryKey: ['admin', 'cefr-assessment', 'active', 'questions'],
    queryFn: () => adminAssessment.getActiveQuestions(),
    enabled,
  })
}

export const useGenerateCefrAssessment = () => {
  return useMutation({
    mutationFn: (alreadyApprovedQuestions: string[]) =>
      adminAssessment.generateNew20(alreadyApprovedQuestions),
  })
}

export const useReplaceCefrQuestion = () => {
  return useMutation({
    mutationFn: (params: { level: CefrLevel; alreadyApproved: string[] }) =>
      adminAssessment.replaceOne(params.level, params.alreadyApproved),
  })
}

export const usePublishCefrAssessment = () => {
  return useMutation({
    mutationFn: (params: {
      assessmentLabel: string
      questions: CefrAssessmentQuestionAdminDraft[]
    }) => adminAssessment.publish(params.assessmentLabel, params.questions),
  })
}

export const useArchiveCefrAssessment = () => {
  return useMutation({
    mutationFn: () => adminAssessment.archiveCurrent(),
  })
}

export const useArchivedAssessments = () => {
  return useQuery({
    queryKey: ['admin', 'cefr-assessment', 'archived'],
    queryFn: () => adminAssessment.getArchivedAssessments(),
  })
}

export const useArchivedAssessmentQuestions = (label: string | null) => {
  return useQuery({
    queryKey: ['admin', 'cefr-assessment', 'archived', 'questions', label],
    queryFn: () => adminAssessment.getArchivedAssessmentQuestions(label!),
    enabled: !!label,
  })
}

export const useAssessmentResults = (page: number, pageSize: number) => {
  return useQuery({
    queryKey: ['admin', 'cefr-assessment', 'results', page, pageSize],
    queryFn: () => adminAssessment.getAssessmentResults(page, pageSize),
  })
}
