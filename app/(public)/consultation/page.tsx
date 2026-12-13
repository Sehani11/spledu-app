import type { Metadata } from 'next'
import { headers } from 'next/headers'
import Link from 'next/link'

import {
  ArrowRight,
  BookOpen,
  CheckCircle,
  GraduationCap,
  Lightbulb,
  MapPin,
  MessageSquare,
  Sparkles,
  Video,
} from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'

import { getGeneralSessionFee } from '@/lib/constants/payment'
import { prisma } from '@/lib/prisma'

export const metadata: Metadata = {
  title: 'Consultation | SPL Education & Training',
  description:
    'Book a one-to-one consultation with our tutors. Get honest guidance on your English level, goals, and the best course to help you get there.',
}

const whatWeCovers = [
  {
    icon: MapPin,
    title: 'Find the right course',
    description:
      "Not sure which course fits your goals? We'll walk you through your options and point you in the right direction.",
  },
  {
    icon: Lightbulb,
    title: 'Understand your level',
    description:
      'Get an honest picture of where you stand so you know exactly what to focus on and how long it might take.',
  },
  {
    icon: BookOpen,
    title: 'Prepare for your exam',
    description:
      'Wondering if you’ve chosen the right prep course? Ask anything – we’ll explain the process, the timeline and what to expect.',
  },
  {
    icon: GraduationCap,
    title: 'Build a learning plan',
    description:
      'Leave with a realistic plan built around your schedule, budget, and target outcome.',
  },
  {
    icon: MessageSquare,
    title: 'Ask anything',
    description:
      'No question is too basic. Our tutors give you straightforward, practical answers without the sales pitch.',
  },
  {
    icon: Sparkles,
    title: 'Discover your next step',
    description:
      "Whether you're a complete beginner or returning to study, we'll help you take that next step with clarity.",
  },
]

const steps = [
  {
    step: '01',
    title: 'Book a session',
    description: 'Sign in and pick an available time that works for you.',
  },
  {
    step: '02',
    title: 'Tell us about yourself',
    description: 'Share your current level, goals, and any questions you have in mind.',
  },
  {
    step: '03',
    title: 'Chat with a tutor',
    description: 'A friendly, honest conversation — live via video, no pressure.',
  },
  {
    step: '04',
    title: 'Get your roadmap',
    description: 'Leave with clear direction, a course recommendation, and real next steps.',
  },
]

const highlights = [
  'One-to-one or small group sessions available',
  'Honest advice — not a sales call',
  'No long-term commitment required',
  'Flexible scheduling across all time zones',
  'Suitable for all levels, from beginner upward',
  'Clear course recommendations to suit your goals',
]

async function getConsultationPricing() {
  const headersList = await headers()
  const country =
    headersList.get('x-vercel-ip-country') ||
    headersList.get('cf-ipcountry') ||
    process.env.NEXT_PUBLIC_DEV_COUNTRY ||
    null
  const isLK = country === 'LK'

  const records = await prisma.systemConfig.findMany({
    where: {
      key: {
        in: [
          'general_session_hourly_rate',
          'general_session_lk_hourly_rate',
          'group_session_hourly_rate',
          'group_session_lk_hourly_rate',
        ],
      },
    },
  })
  const map = Object.fromEntries(records.map((r) => [r.key, parseFloat(r.value)]))

  const oneOnOneRate = isLK
    ? (map['general_session_lk_hourly_rate'] ??
      map['general_session_hourly_rate'] ??
      getGeneralSessionFee())
    : (map['general_session_hourly_rate'] ?? getGeneralSessionFee())

  const groupGbp = map['group_session_hourly_rate'] ?? null
  const groupLkr = map['group_session_lk_hourly_rate'] ?? null
  const groupRate = isLK ? (groupLkr ?? groupGbp) : groupGbp

  return {
    oneOnOneFree: oneOnOneRate === 0,
    groupFree: groupRate !== null && groupRate === 0,
  }
}

export default async function ConsultationPage() {
  const { oneOnOneFree, groupFree } = await getConsultationPricing()
  const anyFree = oneOnOneFree || groupFree
  const bothFree = oneOnOneFree && groupFree

  const sessionTypeBadge = bothFree
    ? 'Free · One-to-one or group · Live · Online'
    : oneOnOneFree
      ? 'Free 1-on-1 · Group available · Live · Online'
      : groupFree
        ? '1-on-1 available · Free group · Live · Online'
        : 'One-to-one or group · Live · Online'

  return (
    <div className="flex flex-col">
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-primary/10 via-background to-secondary/10 px-4 py-20 text-center lg:py-32">
        <div className="pointer-events-none absolute -left-40 -top-40 h-[500px] w-[500px] rounded-full bg-primary/8 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 -right-40 h-[500px] w-[500px] rounded-full bg-secondary/8 blur-3xl" />

        <div className="relative mx-auto max-w-3xl">
          <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-4 py-1.5 text-sm font-medium text-primary">
            <Video className="h-3.5 w-3.5" />
            {sessionTypeBadge}
          </span>

          <h1 className="mt-6 text-4xl font-bold tracking-tight lg:text-6xl">
            Get guidance from
            <span className="block text-primary">someone who knows.</span>
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground">
            A session with one of our tutors — one-to-one or in a small group — to help you
            understand your current level, explore your options, and find the course that will
            actually move you forward.
          </p>

          <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
            <Button size="lg" asChild className="gap-2 px-8 text-base">
              <Link href="/sessions/request?source=consultation">
                {anyFree ? 'Book a Free Consultation' : 'Book a Consultation'}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild className="gap-2 text-base">
              <Link href="/programmes">Browse our courses</Link>
            </Button>
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-6 text-sm text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <Video className="h-4 w-4 text-primary" /> Live via video call
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle className="h-4 w-4 text-primary" /> No commitment
            </span>
            {anyFree && (
              <span className="flex items-center gap-1.5 font-medium text-primary">
                <CheckCircle className="h-4 w-4 text-primary" />
                {bothFree
                  ? 'Free consultation'
                  : oneOnOneFree
                    ? 'Free 1-on-1'
                    : 'Free group session'}
              </span>
            )}
          </div>
        </div>
      </section>

      {/* What we cover */}
      <section className="mx-auto w-full max-w-6xl px-4 py-16 lg:py-24">
        <div className="mb-12 text-center">
          <h2 className="text-2xl font-bold lg:text-3xl">
            Let’s have a focused conversation with Clarity and Guidance
          </h2>
          <p className="mt-3 text-muted-foreground">
            A focused conversation designed to give you clarity and direction.
          </p>
        </div>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {whatWeCovers.map((s) => (
            <Card key={s.title} className="gap-0 py-0 transition-shadow hover:shadow-md">
              <CardContent className="flex flex-col gap-3 p-6">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
                  <s.icon className="h-6 w-6 text-primary" />
                </div>
                <h3 className="text-lg font-semibold">{s.title}</h3>
                <p className="text-sm leading-relaxed text-muted-foreground font-medium">
                  {s.description}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="bg-muted/40 px-4 py-16 lg:py-24">
        <div className="mx-auto max-w-4xl">
          <h2 className="mb-12 text-center text-2xl font-bold lg:text-3xl">How it works</h2>
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((s) => (
              <div key={s.step} className="flex flex-col items-center text-center">
                <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary text-xl font-bold text-primary-foreground">
                  {s.step}
                </span>
                <h3 className="mb-2 font-semibold">{s.title}</h3>
                <p className="text-sm text-muted-foreground font-medium">{s.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Highlights + CTA */}
      <section className="mx-auto w-full max-w-5xl px-4 py-16 lg:py-24">
        <div className="grid gap-12 lg:grid-cols-2 lg:items-center">
          <div>
            <h2 className="text-2xl font-bold lg:text-3xl">What to expect</h2>
            <p className="mt-4 text-muted-foreground">
              Our consultations are practical and honest. We ask the right questions, listen
              carefully, and give you advice that&apos;s actually useful — not a generic pitch.
            </p>
            <ul className="mt-6 space-y-3">
              {highlights.map((item) => (
                <li key={item} className="flex items-start gap-3 text-sm">
                  <CheckCircle className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl bg-primary px-8 py-10 text-center text-primary-foreground">
            <Lightbulb className="mx-auto mb-4 h-8 w-8 opacity-80" />
            <h3 className="text-xl font-bold lg:text-2xl">The right course changes everything.</h3>
            <p className="mt-3 text-sm opacity-80">
              Let&apos;s make sure you&apos;re on the right one. Book a consultation and leave with
              a clear plan.
            </p>
            <Button
              size="lg"
              variant="secondary"
              asChild
              className="mt-8 gap-2 px-10 font-semibold text-white"
            >
              <Link href="/sessions/request?source=consultation">
                {anyFree ? 'Book a Free Session' : 'Book your session'}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <p className="mt-4 text-xs opacity-60">
              Not sure yet?{' '}
              <Link href="/contact" className="underline underline-offset-2">
                Send us a message first.
              </Link>
            </p>
          </div>
        </div>
      </section>
    </div>
  )
}
