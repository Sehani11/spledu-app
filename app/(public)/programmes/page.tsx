import type { Metadata } from 'next'
import { Suspense } from 'react'

import { ProgrammeListClient } from '@/components/programmes/ProgrammeListClient'
import { PageHeader } from '@/components/shared/PageHeader'

import * as categoryService from '@/services/category.service'

export const dynamic = 'force-dynamic'

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'

export const metadata: Metadata = {
  title: 'Our Courses',
  description:
    'Explore our range of accredited English language courses. From IELTS preparation to business English, find the right course for your learning goals.',
  keywords: [
    'English courses',
    'IELTS preparation',
    'business English',
    'British English courses',
    'online English courses',
  ],
  alternates: { canonical: `${siteUrl}/programmes` },
  openGraph: {
    title: 'Our Courses | SPL Education & Training',
    description:
      'Explore our range of accredited English language courses designed for every level and goal.',
    url: `${siteUrl}/programmes`,
    type: 'website',
  },
}

const ProgrammesPage = async () => {
  const tree = await categoryService.getPublicTree()

  // Derive total count from the tree (avoids a separate DB count query)
  function countInTree(nodes: typeof tree): number {
    return nodes.reduce((sum, n) => sum + n.programmes.length + countInTree(n.children), 0)
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 lg:px-8 lg:py-12">
      <PageHeader
        title="Our Courses"
        description="Explore our range of courses designed for different levels and goals."
        breadcrumbs={[{ label: 'Home', href: '/' }, { label: 'Courses' }]}
      />
      <Suspense>
        <ProgrammeListClient tree={tree} totalCount={countInTree(tree)} />
      </Suspense>
    </div>
  )
}

export default ProgrammesPage
