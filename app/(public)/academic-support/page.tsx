import { Award, BookOpen, Clock, GraduationCap, PenTool, Users } from 'lucide-react'

import { ComingSoon } from '@/components/shared/ComingSoon'
import { PageHeader } from '@/components/shared/PageHeader'
import { Card, CardContent } from '@/components/ui/card'

const services = [
  {
    icon: PenTool,
    title: 'Essay Writing Support',
    description:
      'Get expert feedback on your academic essays, dissertations, and research papers. Learn proper structure, referencing, and academic tone.',
  },
  {
    icon: BookOpen,
    title: 'Study Skills Workshops',
    description:
      'Develop essential study skills including note-taking, critical thinking, time management, and exam preparation strategies.',
  },
  {
    icon: Users,
    title: 'Tutorial Sessions',
    description:
      'One-to-one and small group tutorial sessions with experienced academic tutors. Personalised support for your specific needs.',
  },
  {
    icon: GraduationCap,
    title: 'University Preparation',
    description:
      'Comprehensive preparation for UK university entry including personal statement writing, interview skills, and UCAS guidance.',
  },
  {
    icon: Clock,
    title: 'Flexible Scheduling',
    description:
      'Book sessions at times that work for you. Available mornings, evenings, and weekends across all time zones.',
  },
  {
    icon: Award,
    title: 'Progress Tracking',
    description:
      'Regular progress reports and feedback to help you stay on track and achieve your academic goals efficiently.',
  },
]

const AcademicSupportPage = () => {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 lg:px-8 lg:py-12">
      <PageHeader
        title="Academic Support"
        description="Expert academic support to help you succeed in your academic studies and university preparation."
        breadcrumbs={[{ label: 'Home', href: '/' }, { label: 'Academic Support' }]}
      />

      <ComingSoon />

      <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {services.map((service) => (
          <Card key={service.title} className="gap-0 py-0 transition-shadow hover:shadow-md">
            <CardContent className="flex flex-col gap-3 p-6">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
                <service.icon className="h-6 w-6 text-primary" />
              </div>
              <h3 className="text-lg font-semibold text-foreground">{service.title}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">{service.description}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}

export default AcademicSupportPage
