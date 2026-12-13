'use client'

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'

interface FaqItem {
  question: string
  answer: string
}

interface FaqCategory {
  category: string
  items: FaqItem[]
}

interface FaqAccordionProps {
  data: FaqCategory[]
}

export const FaqAccordion = ({ data }: FaqAccordionProps) => {
  return (
    <div className="flex flex-col gap-8">
      {data.map((category) => (
        <section key={category.category}>
          <h2 className="mb-4 body-text-lg font-semibold text-foreground">{category.category}</h2>
          <Accordion type="multiple" className="rounded-lg border">
            {category.items.map((item) => (
              <AccordionItem key={item.question} value={item.question}>
                <AccordionTrigger className="px-4">{item.question}</AccordionTrigger>
                <AccordionContent className="px-4 text-muted-foreground">
                  {item.answer}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>
      ))}
    </div>
  )
}
