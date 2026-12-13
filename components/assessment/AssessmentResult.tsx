import Link from 'next/link'

import type { AssessmentResult } from '@/types'
import { Award, BookOpen, RotateCcw, Target } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'

interface AssessmentResultViewProps {
  result: AssessmentResult
  onRetake: () => void
}

const levelDescriptions: Record<string, string> = {
  A1: 'You are at the beginning of your English journey. You can understand basic phrases and introduce yourself.',
  A2: 'You can communicate in simple everyday situations and understand frequently used expressions.',
  B1: 'You can handle most travel situations and describe experiences, events, and ambitions.',
  B2: 'You can interact fluently with native speakers and produce clear, detailed text on a wide range of subjects.',
  C1: 'You can express yourself fluently and use language flexibly for social, academic, and professional purposes.',
  C2: 'You have near-native proficiency and can understand virtually everything heard or read.',
}

export const AssessmentResultView = ({ result, onRetake }: AssessmentResultViewProps) => {
  const percentage = Math.round((result.correctAnswers / result.totalQuestions) * 100)

  return (
    <div className="flex flex-col gap-6">
      <Card className="gap-0 py-0 text-center">
        <CardContent className="flex flex-col items-center gap-4 p-8">
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-primary/10">
            <Award className="h-10 w-10 text-primary" />
          </div>
          <div>
            <p className="body-text-sm text-muted-foreground">Your Estimated CEFR Level</p>
            <p className="mt-1 heading-3 font-bold text-primary">{result.cefrLevel}</p>
          </div>
          <Badge variant="secondary" className="body-text-sm">
            IELTS Band Score: {result.bandScore}
          </Badge>
          <p className="max-w-md body-text-sm text-muted-foreground leading-relaxed">
            {levelDescriptions[result.cefrLevel] || 'Great job completing the assessment!'}
          </p>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card className="gap-0 py-0">
          <CardContent className="flex items-center gap-4 p-5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-green-100">
              <Target className="h-6 w-6 text-green-600" />
            </div>
            <div>
              <p className="heading-7 text-foreground">
                {result.correctAnswers}/{result.totalQuestions}
              </p>
              <p className="body-text-sm text-muted-foreground">Correct Answers ({percentage}%)</p>
            </div>
          </CardContent>
        </Card>
        <Card className="gap-0 py-0">
          <CardContent className="flex items-center gap-4 p-5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-primary/10">
              <BookOpen className="h-6 w-6 text-primary" />
            </div>
            <div>
              <p className="heading-7 text-foreground">{result.cefrLevel}</p>
              <p className="body-text-sm text-muted-foreground">CEFR Level Detected</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {result.recommendedProgramme && (
        <>
          <Separator />
          <div>
            <h3 className="body-text-lg font-semibold text-foreground">Recommended Course</h3>
            <Card className="mt-4 gap-0 py-0">
              <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h4 className="font-semibold text-foreground">
                    {result.recommendedProgramme.title}
                  </h4>
                  <p className="mt-1 body-text-sm text-muted-foreground">
                    {result.recommendedProgramme.description.substring(0, 120)}...
                  </p>
                  <div className="mt-2 flex gap-2">
                    <Badge variant="secondary">{result.recommendedProgramme.level}</Badge>
                    <Badge variant="outline">&pound;{result.recommendedProgramme.price}</Badge>
                  </div>
                </div>
                <Button asChild className="shrink-0">
                  <Link href={`/programmes/${result.recommendedProgramme.slug}`}>Enrol Now</Link>
                </Button>
              </CardContent>
            </Card>
          </div>
        </>
      )}

      <div className="flex flex-col items-center gap-3 text-center">
        <p className="max-w-lg body-text-sm text-muted-foreground leading-relaxed">
          Ready to improve your English? Browse our programmes designed for every CEFR level and
          start your learning journey with us today.
        </p>
        <Button asChild>
          <Link href="/programmes">View All Programmes</Link>
        </Button>
      </div>

      <div className="flex justify-center">
        <Button variant="outline" onClick={onRetake}>
          <RotateCcw className="mr-2 h-4 w-4" />
          Retake Assessment
        </Button>
      </div>
    </div>
  )
}
