'use client'

import Link from 'next/link'

import { ArrowRight } from 'lucide-react'

import { ProgrammeCard } from '@/components/programmes/ProgrammeCard'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'

import { useInView } from '@/hooks/useInView'
import { useFeaturedProgrammes } from '@/hooks/useProgrammes'

import { cn } from '@/lib/utils'

export const FeaturedProgrammes = () => {
  const { data: programmes, isLoading } = useFeaturedProgrammes()
  const [ref, inView] = useInView()

  return (
    <section ref={ref} className="py-20">
      <div className="mx-auto max-w-7xl px-4 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <span
              className={cn(
                'animate-fade-up mb-4 inline-block rounded-full bg-accent px-4 py-1.5 body-text-sm font-medium text-accent-foreground',
                inView && 'in-view',
              )}
            >
              Popular Choices
            </span>
            <h2
              className={cn(
                'animate-fade-up stagger-1 heading-5 font-bold tracking-tight text-foreground text-balance lg:text-4xl',
                inView && 'in-view',
              )}
            >
              Featured Courses
            </h2>
            <p
              className={cn(
                'animate-fade-up stagger-2 mt-3 max-w-lg text-muted-foreground leading-relaxed',
                inView && 'in-view',
              )}
            >
              Our most popular courses, trusted by learners worldwide.
            </p>
          </div>
          <Button
            variant="outline"
            asChild
            className={cn('animate-fade-up stagger-3 hidden gap-2 sm:flex', inView && 'in-view')}
          >
            <Link href="/programmes">
              View All Courses
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {isLoading
            ? Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="flex flex-col gap-3">
                  <Skeleton className="h-40 rounded-xl" />
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-4 w-1/2" />
                </div>
              ))
            : programmes?.map((p, i) => (
                <div
                  key={p.id}
                  className={cn(
                    'animate-scale-in',
                    i === 0 && 'stagger-1',
                    i === 1 && 'stagger-2',
                    i === 2 && 'stagger-3',
                    i === 3 && 'stagger-4',
                    inView && 'in-view',
                  )}
                >
                  <ProgrammeCard programme={p} />
                </div>
              ))}
        </div>

        <div
          className={cn(
            'animate-fade-up stagger-4 mt-10 text-center sm:hidden',
            inView && 'in-view',
          )}
        >
          <Button asChild>
            <Link href="/programmes" className="gap-2">
              View All Courses
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </div>
    </section>
  )
}
