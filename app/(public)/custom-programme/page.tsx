import type { Metadata } from 'next'
import Link from 'next/link'

import {
  ArrowRight,
  BookOpen,
  Briefcase,
  GraduationCap,
  MessageCircle,
  Sparkles,
  Star,
  Users,
} from 'lucide-react'

import { Button } from '@/components/ui/button'

export const metadata: Metadata = {
  title: 'Custom Course | SPL Education & Training',
  description:
    "Can't find the right course? We'll design a course around your exact goals. Let's talk.",
}

const features = [
  {
    icon: GraduationCap,
    title: 'Tailored Curriculum',
    description: 'Built around your goals, industry, and current level — not a generic template.',
  },
  {
    icon: Users,
    title: 'Flexible Delivery',
    description: 'One-on-one, small groups, live sessions, or self-paced — your choice.',
  },
  {
    icon: Briefcase,
    title: 'Industry-Focused',
    description: "We speak your sector. Whether it's finance, tech, healthcare, or law.",
  },
  {
    icon: BookOpen,
    title: 'Your Schedule',
    description: 'Sessions built around your time, not ours. Mornings, evenings, weekends.',
  },
]

const CustomProgrammePage = () => {
  return (
    <div className="flex flex-col">
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-primary/10 via-background to-secondary/10 px-4 py-20 text-center lg:py-32">
        {/* decorative blobs */}
        <div className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-primary/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 -right-32 h-96 w-96 rounded-full bg-secondary/10 blur-3xl" />

        <div className="relative mx-auto max-w-3xl">
          <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-4 py-1.5 text-sm font-medium text-primary">
            <Sparkles className="h-3.5 w-3.5" />
            Something built just for you
          </span>

          <h1 className="mt-6 text-4xl font-bold tracking-tight lg:text-6xl">
            We give you exactly
            <span className="block text-primary mt-2">what you need.</span>
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground">
            Can&apos;t find a course that fits? Tell us what you&apos;re aiming for — and we&apos;ll
            design a course around you. No compromise.
          </p>

          <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
            <Button size="lg" asChild className="gap-2 px-8 text-base">
              <Link href="/contact">
                <MessageCircle className="h-5 w-5" />
                Let&apos;s Talk
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button size="lg" variant="ghost" asChild className="gap-2 text-base">
              <Link href="/programmes">Browse existing courses</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="mx-auto w-full max-w-5xl px-4 py-16 lg:py-24">
        <h2 className="mb-12 text-center text-2xl font-bold lg:text-3xl">How it works for you</h2>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((f) => (
            <div
              key={f.title}
              className="group rounded-2xl border border-border bg-card p-6 transition-shadow hover:shadow-md"
            >
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                <f.icon className="h-5 w-5" />
              </div>
              <h3 className="mb-2 font-semibold">{f.title}</h3>
              <p className="text-sm text-muted-foreground">{f.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Quote / CTA banner */}
      <section className="bg-primary px-4 py-16 text-center text-primary-foreground">
        <div className="mx-auto max-w-2xl">
          <Star className="mx-auto mb-4 h-8 w-8 opacity-80" />
          <blockquote className="text-2xl font-semibold leading-snug lg:text-3xl">
            &ldquo;The right course doesn&apos;t always exist yet.
            <span className="block opacity-80">That&apos;s where we come in.&rdquo;</span>
          </blockquote>
          <p className="mt-4 text-sm opacity-70">SPL Education &amp; Training</p>

          <Button
            size="lg"
            variant="secondary"
            asChild
            className="mt-10 gap-2 px-10 text-white font-semibold"
          >
            <Link href="/contact">
              Start the conversation
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </section>
    </div>
  )
}

export default CustomProgrammePage
