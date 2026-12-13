'use client'

import { useMemo, useState } from 'react'

import type { CefrAssessmentQuestionAdminDraft, CefrLevel } from '@/types'
import {
  Check,
  CheckCheck,
  ChevronDown,
  ChevronUp,
  Eye,
  RefreshCw,
  Send,
  Trash2,
  X,
} from 'lucide-react'
import { toast } from 'sonner'

import { LoadingSpinner } from '@/components/shared/LoadingSpinner'
import { TablePagination } from '@/components/shared/TablePagination'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Separator } from '@/components/ui/separator'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

import {
  useActiveCefrAssessmentInfo,
  useActiveCefrAssessmentQuestions,
  useArchiveCefrAssessment,
  useArchivedAssessmentQuestions,
  useArchivedAssessments,
  useAssessmentResults,
  useGenerateCefrAssessment,
  usePublishCefrAssessment,
  useReplaceCefrQuestion,
} from '@/hooks/useCefrAssessmentBuilder'

import { PAGE_SIZE } from '@/lib/constants/pagination'

type DraftRow = CefrAssessmentQuestionAdminDraft & { approved: boolean }

const AdminAssessmentBuilderPage = () => {
  const activeInfo = useActiveCefrAssessmentInfo()
  const generate = useGenerateCefrAssessment()
  const replaceOne = useReplaceCefrQuestion()
  const publish = usePublishCefrAssessment()
  const archive = useArchiveCefrAssessment()

  const [draft, setDraft] = useState<DraftRow[]>([])
  const [label, setLabel] = useState('')
  const [showActiveQuestions, setShowActiveQuestions] = useState(false)
  const [expandedArchiveLabel, setExpandedArchiveLabel] = useState<string | null>(null)
  const [resultsPage, setResultsPage] = useState(1)

  const activeQuestions = useActiveCefrAssessmentQuestions(
    showActiveQuestions && !!activeInfo.data?.exists,
  )
  const archivedAssessments = useArchivedAssessments()
  const archivedQuestions = useArchivedAssessmentQuestions(expandedArchiveLabel)
  const assessmentResults = useAssessmentResults(resultsPage, PAGE_SIZE)

  const approvedTexts = useMemo(
    () => draft.filter((d) => d.approved).map((d) => d.question),
    [draft],
  )

  const approvedCount = useMemo(() => draft.filter((d) => d.approved).length, [draft])
  const allApproved = draft.length === 20 && approvedCount === 20

  const handleGenerate = () => {
    generate.mutate(approvedTexts, {
      onSuccess: (questions) => {
        setLabel('')
        setDraft(questions.map((q) => ({ ...q, approved: false })))
        toast.success('Generated 20 questions')
      },
      onError: (e) => toast.error(e instanceof Error ? e.message : 'Failed to generate questions'),
    })
  }

  const handleApprove = (index: number) => {
    setDraft((prev) => prev.map((q, i) => (i === index ? { ...q, approved: true } : q)))
  }

  const handleApproveAll = () => {
    setDraft((prev) => prev.map((q) => ({ ...q, approved: true })))
    toast.success('All 20 questions approved')
  }

  const handleRejectAndReplace = (index: number) => {
    const row = draft[index]
    if (!row) return
    const level = row.cefr_level as CefrLevel

    replaceOne.mutate(
      { level, alreadyApproved: approvedTexts },
      {
        onSuccess: (replacement) => {
          setDraft((prev) =>
            prev.map((q, i) => (i === index ? { ...replacement, approved: false } : q)),
          )
          toast.success(`Replaced ${level} question`)
        },
        onError: (e) => toast.error(e instanceof Error ? e.message : 'Failed to replace question'),
      },
    )
  }

  const handlePublish = () => {
    if (!allApproved) return
    publish.mutate(
      { assessmentLabel: label.trim(), questions: draft.map(({ approved: _a, ...q }) => q) },
      {
        onSuccess: async () => {
          toast.success('Assessment published')
          setDraft([])
          setLabel('')
          await activeInfo.refetch()
        },
        onError: (e) =>
          toast.error(e instanceof Error ? e.message : 'Failed to publish assessment'),
      },
    )
  }

  const handleArchive = () => {
    archive.mutate(undefined, {
      onSuccess: async () => {
        toast.success('Current assessment archived')
        await activeInfo.refetch()
        await archivedAssessments.refetch()
      },
      onError: (e) => toast.error(e instanceof Error ? e.message : 'Failed to archive assessment'),
    })
  }

  if (activeInfo.isLoading) return <LoadingSpinner />

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          CEFR Assessment Builder
        </h1>
        <p className="mt-1 text-muted-foreground">
          Generate, review, and publish a balanced 20-question CEFR assessment.
        </p>
      </div>

      {activeInfo.data?.exists && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Active Assessment</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-muted-foreground">
                <div>
                  <span className="font-medium text-foreground">Label:</span>{' '}
                  {activeInfo.data.assessmentLabel ?? '—'}
                </div>
                <div>
                  <span className="font-medium text-foreground">Questions:</span>{' '}
                  {activeInfo.data.count}
                </div>
              </div>
              <div className="flex flex-col gap-2 w-full sm:w-auto sm:flex-row">
                <Button
                  variant="outline"
                  onClick={() => setShowActiveQuestions((v) => !v)}
                  className="w-full sm:w-auto"
                >
                  {showActiveQuestions ? (
                    <ChevronUp className="mr-2 h-4 w-4" />
                  ) : (
                    <Eye className="mr-2 h-4 w-4" />
                  )}
                  {showActiveQuestions ? 'Hide Questions' : 'View Questions'}
                </Button>
                <Button
                  variant="destructive"
                  onClick={handleArchive}
                  disabled={archive.isPending}
                  className="w-full sm:w-auto"
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  {archive.isPending ? 'Archiving…' : 'Archive'}
                </Button>
              </div>
            </div>

            {showActiveQuestions && (
              <>
                <Separator />
                {activeQuestions.isLoading ? (
                  <div className="flex justify-center py-6">
                    <LoadingSpinner />
                  </div>
                ) : activeQuestions.data && activeQuestions.data.length > 0 ? (
                  <div className="flex flex-col gap-4">
                    {activeQuestions.data.map((q, index) => (
                      <Card key={q.id} className="py-0">
                        <CardContent className="p-4 sm:p-5">
                          <div className="flex flex-col gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <Badge variant="outline">{q.cefr_level}</Badge>
                              <Badge variant="secondary">Weight {q.weightage}</Badge>
                            </div>
                            <p className="font-medium text-foreground text-sm sm:text-base">
                              <span className="text-primary">Q{index + 1}.</span> {q.question}
                            </p>
                            <div className="grid gap-2 sm:grid-cols-2">
                              {q.options.map((opt: string) => (
                                <div
                                  key={opt}
                                  className={`rounded-md border px-3 py-2 body-text-sm ${
                                    opt === q.correct_answer
                                      ? 'border-primary bg-primary/5 text-foreground'
                                      : 'border-border text-muted-foreground'
                                  }`}
                                >
                                  {opt}
                                </div>
                              ))}
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                ) : (
                  <p className="text-muted-foreground py-4 text-center">No questions found.</p>
                )}
              </>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="text-lg">Draft Questions</CardTitle>
            <Button
              onClick={handleGenerate}
              disabled={generate.isPending}
              className="w-full sm:w-auto"
            >
              <RefreshCw className="mr-2 h-4 w-4" />
              {generate.isPending ? 'Generating…' : 'Generate New 20 Questions'}
            </Button>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {draft.length === 0 ? (
            <div className="rounded-md border border-dashed border-border p-6 text-muted-foreground">
              Generate a new set to begin reviewing.
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-muted-foreground">
                  Approved: <span className="font-medium text-foreground">{approvedCount}</span> /
                  20
                </div>
                {!allApproved && draft.length === 20 && (
                  <Button variant="outline" onClick={handleApproveAll}>
                    <CheckCheck className="mr-2 h-4 w-4" />
                    Approve All
                  </Button>
                )}
              </div>
              <Separator />
              <div className="flex flex-col gap-4">
                {draft.map((q, index) => (
                  <Card key={`${q.cefr_level}-${index}`} className="py-0">
                    <CardContent className="p-4 sm:p-5">
                      <div className="flex flex-col gap-3">
                        <div className="flex flex-col gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant="outline">{q.cefr_level}</Badge>
                            <Badge variant="secondary">Weight {q.weightage}</Badge>
                            {q.approved ? (
                              <Badge>Approved</Badge>
                            ) : (
                              <Badge variant="outline">Pending</Badge>
                            )}
                          </div>
                          <p className="font-medium text-foreground text-sm sm:text-base">
                            <span className="text-primary">Q{index + 1}.</span> {q.question}
                          </p>
                          <div className="grid gap-2 sm:grid-cols-2">
                            {q.options.map((opt) => (
                              <div
                                key={opt}
                                className={`rounded-md border px-3 py-2 body-text-sm ${
                                  opt === q.correct_answer
                                    ? 'border-primary bg-primary/5 text-foreground'
                                    : 'border-border text-muted-foreground'
                                }`}
                              >
                                {opt}
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="flex flex-col gap-2 sm:flex-row">
                          <Button
                            onClick={() => handleApprove(index)}
                            disabled={q.approved || replaceOne.isPending}
                            className="w-full sm:w-auto"
                          >
                            <Check className="mr-2 h-4 w-4" />
                            Approve
                          </Button>
                          <Button
                            variant="outline"
                            onClick={() => handleRejectAndReplace(index)}
                            disabled={replaceOne.isPending}
                            className="w-full sm:w-auto sm:whitespace-nowrap"
                          >
                            <X className="mr-2 h-4 w-4" />
                            {replaceOne.isPending ? 'Replacing…' : 'Reject & Replace'}
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>

              {allApproved && (
                <>
                  <Separator />
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex w-full flex-col gap-2 sm:max-w-md">
                      <label className="body-text-sm font-medium text-foreground">
                        Assessment Label
                      </label>
                      <Input
                        value={label}
                        onChange={(e) => setLabel(e.target.value)}
                        placeholder="e.g. March 2026 Assessment"
                      />
                    </div>
                    <Button
                      onClick={handlePublish}
                      disabled={!label.trim() || publish.isPending}
                      className="w-full sm:w-auto"
                    >
                      <Send className="mr-2 h-4 w-4" />
                      {publish.isPending ? 'Publishing…' : 'Publish Assessment'}
                    </Button>
                  </div>
                </>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Archived Assessments */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Archived Assessments</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {archivedAssessments.isLoading ? (
            <div className="flex justify-center py-6">
              <LoadingSpinner />
            </div>
          ) : !archivedAssessments.data || archivedAssessments.data.length === 0 ? (
            <p className="text-muted-foreground py-4 text-center">No archived assessments.</p>
          ) : (
            <div className="flex flex-col gap-3">
              {archivedAssessments.data.map((a) => {
                const isExpanded = expandedArchiveLabel === a.assessment_label
                return (
                  <div key={a.assessment_label} className="flex flex-col gap-3">
                    <div className="flex flex-col gap-2 rounded-md border border-border p-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="text-muted-foreground">
                        <div>
                          <span className="font-medium text-foreground">Label:</span>{' '}
                          {a.assessment_label}
                        </div>
                        <div>
                          <span className="font-medium text-foreground">Questions:</span> {a.count}
                        </div>
                        <div className="body-text-sm">
                          Archived:{' '}
                          {new Date(a.archived_at).toLocaleDateString('en-GB', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </div>
                      </div>
                      <Button
                        variant="outline"
                        onClick={() =>
                          setExpandedArchiveLabel(isExpanded ? null : a.assessment_label)
                        }
                        className="w-full sm:w-auto"
                      >
                        {isExpanded ? (
                          <ChevronUp className="mr-2 h-4 w-4" />
                        ) : (
                          <Eye className="mr-2 h-4 w-4" />
                        )}
                        {isExpanded ? 'Hide Questions' : 'View Questions'}
                      </Button>
                    </div>

                    {isExpanded && (
                      <>
                        {archivedQuestions.isLoading ? (
                          <div className="flex justify-center py-6">
                            <LoadingSpinner />
                          </div>
                        ) : archivedQuestions.data && archivedQuestions.data.length > 0 ? (
                          <div className="flex flex-col gap-3 pl-0 sm:pl-4">
                            {archivedQuestions.data.map((q, index) => (
                              <Card key={q.id} className="py-0">
                                <CardContent className="p-4 sm:p-5">
                                  <div className="flex flex-col gap-2">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <Badge variant="outline">{q.cefr_level}</Badge>
                                      <Badge variant="secondary">Weight {q.weightage}</Badge>
                                    </div>
                                    <p className="font-medium text-foreground text-sm sm:text-base">
                                      <span className="text-primary">Q{index + 1}.</span>{' '}
                                      {q.question}
                                    </p>
                                    <div className="grid gap-2 sm:grid-cols-2">
                                      {q.options.map((opt: string) => (
                                        <div
                                          key={opt}
                                          className={`rounded-md border px-3 py-2 body-text-sm ${
                                            opt === q.correct_answer
                                              ? 'border-primary bg-primary/5 text-foreground'
                                              : 'border-border text-muted-foreground'
                                          }`}
                                        >
                                          {opt}
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                </CardContent>
                              </Card>
                            ))}
                          </div>
                        ) : (
                          <p className="text-muted-foreground py-4 text-center">
                            No questions found.
                          </p>
                        )}
                      </>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* User Assessment Results */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">User Assessment Results</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {assessmentResults.isLoading ? (
            <div className="flex justify-center py-6">
              <LoadingSpinner />
            </div>
          ) : assessmentResults.isError ? (
            <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
              Failed to load results
              {assessmentResults.error instanceof Error
                ? `: ${assessmentResults.error.message}`
                : ''}
            </div>
          ) : !assessmentResults.data?.items.length ? (
            <p className="text-muted-foreground py-4 text-center">No results yet.</p>
          ) : (
            <>
              <div className="overflow-x-auto rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="min-w-[140px]">Email</TableHead>
                      <TableHead>CEFR Level</TableHead>
                      <TableHead>Score</TableHead>
                      <TableHead className="hidden sm:table-cell">Assessment</TableHead>
                      <TableHead>Date</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {assessmentResults.data.items.map((r) => (
                      <TableRow key={r.id}>
                        <TableCell className="font-medium max-w-[160px] truncate">
                          {r.email}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{r.cefr_level}</Badge>
                        </TableCell>
                        <TableCell>{r.score.toFixed(1)}%</TableCell>
                        <TableCell className="hidden sm:table-cell">{r.assessment_label}</TableCell>
                        <TableCell className="whitespace-nowrap">
                          {new Date(r.created_at).toLocaleDateString('en-GB', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <TablePagination
                page={assessmentResults.data.pagination.page}
                pageCount={assessmentResults.data.pagination.pageCount}
                from={
                  (assessmentResults.data.pagination.page - 1) *
                    assessmentResults.data.pagination.pageSize +
                  1
                }
                to={Math.min(
                  assessmentResults.data.pagination.page *
                    assessmentResults.data.pagination.pageSize,
                  assessmentResults.data.pagination.total,
                )}
                total={assessmentResults.data.pagination.total}
                onPageChange={setResultsPage}
              />
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

export default AdminAssessmentBuilderPage
