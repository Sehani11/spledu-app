'use client'

import { useState } from 'react'

import { useSession } from '@/providers/AuthProvider'
import type { AssessmentResult } from '@/types'

import { AssessmentResultView } from '@/components/assessment/AssessmentResult'
import { AssessmentWizard } from '@/components/assessment/AssessmentWizard'
import { EmailModal } from '@/components/assessment/EmailModal'
import { ErrorMessage } from '@/components/shared/ErrorMessage'
import { LoadingSpinner } from '@/components/shared/LoadingSpinner'
import { PageHeader } from '@/components/shared/PageHeader'

import { useAssessmentQuestions, useSubmitAssessment } from '@/hooks/useAssessment'

const AssessmentPage = () => {
  const { data: questions, isLoading, isError, refetch } = useAssessmentQuestions()
  const submitMutation = useSubmitAssessment()
  const { session, status } = useSession()
  const [result, setResult] = useState<AssessmentResult | null>(null)
  const [email, setEmail] = useState<string | null>(null)

  // Determine if we need the email modal:
  // - Auth still loading: wait
  // - Logged in: use session email, no modal needed
  // - Not logged in and no email yet: show modal
  const isLoggedIn = status === 'authenticated' && !!session?.user?.email
  const userEmail = isLoggedIn ? session.user.email : email
  const showEmailModal = status !== 'loading' && !isLoggedIn && !email

  const handleEmailSubmit = (submittedEmail: string) => {
    setEmail(submittedEmail)
  }

  const handleSubmit = (answers: Record<string, number>) => {
    if (!userEmail) return
    submitMutation.mutate({ answers, email: userEmail }, { onSuccess: (data) => setResult(data) })
  }

  const handleRetake = () => {
    setResult(null)
  }

  if (isLoading)
    return (
      <div className="mx-auto max-w-7xl px-4 py-12">
        <LoadingSpinner />
      </div>
    )
  if (isError)
    return (
      <div className="mx-auto max-w-7xl px-4 py-12">
        <ErrorMessage onRetry={() => refetch()} />
      </div>
    )

  if (!questions || questions.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-8 lg:py-12">
        <PageHeader
          title="English Level Assessment"
          description="Discover your CEFR level with our free assessment. Answer 20 questions and get a personalised programme recommendation."
          breadcrumbs={[{ label: 'Home', href: '/' }, { label: 'Assessment' }]}
        />
        <div className="mt-8 rounded-lg border border-border bg-card p-6 text-muted-foreground">
          No assessment available right now. Please check back later.
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 lg:py-12">
      <PageHeader
        title="English Level Assessment"
        description="Discover your CEFR level with our free assessment. Answer 20 questions and get a personalised course recommendation."
        breadcrumbs={[{ label: 'Home', href: '/' }, { label: 'Assessment' }]}
      />

      <EmailModal open={showEmailModal} onSubmit={handleEmailSubmit} />

      <div className="mt-8">
        {result ? (
          <AssessmentResultView result={result} onRetake={handleRetake} />
        ) : (
          <AssessmentWizard
            questions={questions}
            onSubmit={handleSubmit}
            isSubmitting={submitMutation.isPending}
          />
        )}
      </div>
    </div>
  )
}

export default AssessmentPage
