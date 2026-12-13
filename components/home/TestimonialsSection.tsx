import type { Testimonial } from '@/types'
import { Quote } from 'lucide-react'

import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Card, CardContent } from '@/components/ui/card'

const testimonials: Testimonial[] = [
  {
    id: 't1',
    name: 'Ana Martinez',
    country: 'Spain',
    quote:
      'SPL Education & Training transformed my career. After completing the Business English course, I secured a management position at an international firm in London.',
    avatar: 'AM',
  },
  {
    id: 't2',
    name: 'Kenji Watanabe',
    country: 'Japan',
    quote:
      'The IELTS preparation course was outstanding. I achieved a band score of 8.0 and got accepted into my dream university in the UK.',
    avatar: 'KW',
  },
  {
    id: 't3',
    name: 'Fatou Diallo',
    country: 'Senegal',
    quote:
      'The OET course helped me pass on my first attempt. The tutors understood the challenges healthcare professionals face and tailored the lessons accordingly.',
    avatar: 'FD',
  },
]

export const TestimonialsSection = () => {
  return (
    <section className="bg-card py-20">
      <div className="mx-auto max-w-7xl px-4 lg:px-8">
        <div className="text-center">
          <h2 className="heading-7 font-bold tracking-tight text-foreground lg:heading-5 text-balance">
            What Our Learners Say
          </h2>
          <p className="mt-3 text-muted-foreground">
            Real stories from real students around the world
          </p>
        </div>
        <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
          {testimonials.map((t) => (
            <Card key={t.id} className="gap-0 py-0 flex flex-col h-full">
              <CardContent className="flex flex-col gap-4 p-6 h-full">
                <Quote className="h-8 w-8 text-primary/20 shrink-0" />
                <p className="body-text-sm text-muted-foreground leading-relaxed flex-1">{t.quote}</p>
                <div className="flex items-center gap-3 pt-4 mt-auto">
                  <Avatar className="h-10 w-10 shrink-0">
                    <AvatarFallback className="bg-primary/10 body-text-xs text-primary">
                      {t.avatar}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="body-text-sm font-medium text-foreground">{t.name}</p>
                    <p className="body-text-xs text-muted-foreground">{t.country}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  )
}
