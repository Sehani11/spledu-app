'use client'

import { useState } from 'react'
import { useRecaptcha } from '@/hooks/use-recaptcha'
import { useForm } from 'react-hook-form'

import { submitContactForm } from '@/actions/contact'
import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2, Send, User, Mail, MessageSquare, Tag } from 'lucide-react'
import { toast } from 'sonner'
import { z } from 'zod'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'

const contactSchema = z.object({
  name: z
    .string()
    .min(2, 'Name must be at least 2 characters')
    .max(100, 'Name must not exceed 100 characters'),
  email: z.string().email('Please enter a valid email address'),
  subject: z
    .string()
    .min(2, 'Subject must be at least 2 characters')
    .max(200, 'Subject must not exceed 200 characters'),
  message: z
    .string()
    .min(10, 'Message must be at least 10 characters')
    .max(5000, 'Message must not exceed 5000 characters'),
})

type ContactFormData = z.infer<typeof contactSchema>

export const ContactForm = () => {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const { executeRecaptcha } = useRecaptcha()

  const form = useForm<ContactFormData>({
    resolver: zodResolver(contactSchema),
    defaultValues: {
      name: '',
      email: '',
      subject: '',
      message: '',
    },
  })

  async function onSubmit(data: ContactFormData) {
    setIsSubmitting(true)
    try {
      const recaptchaToken = executeRecaptcha ? await executeRecaptcha('contact') : undefined

      const result = await submitContactForm({ data, recaptchaToken })

      if (!result.success) {
        toast.error(result.message)
        return
      }

      toast.success("Thank you for your message. We'll get back to you soon.")
      form.reset()
    } catch {
      toast.error('Failed to send message. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Card className="w-full border-none shadow-xl bg-background/60 backdrop-blur-sm sm:border-solid sm:border">
      <CardHeader className="text-center">
        <CardTitle className="text-3xl font-bold bg-gradient-to-r from-primary to-primary/60 bg-clip-text text-transparent">Let's Connect</CardTitle>
        <CardDescription className="text-base mt-2">
          Have a question or want to work together? Fill in the form below and we&apos;ll get back to you
          within 24–48 hours.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="flex items-center gap-2">
                    <User className="w-4 h-4 text-primary/70" /> Name
                  </FormLabel>
                  <FormControl>
                    <Input placeholder="John Doe" className="h-12 bg-background/50 focus-visible:ring-primary/50" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="flex items-center gap-2">
                    <Mail className="w-4 h-4 text-primary/70" /> Email
                  </FormLabel>
                  <FormControl>
                    <Input type="email" placeholder="john@example.com" className="h-12 bg-background/50 focus-visible:ring-primary/50" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="subject"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="flex items-center gap-2">
                    <Tag className="w-4 h-4 text-primary/70" /> Subject
                  </FormLabel>
                  <FormControl>
                    <Input placeholder="How can we help you?" className="h-12 bg-background/50 focus-visible:ring-primary/50" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="message"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="flex items-center gap-2">
                    <MessageSquare className="w-4 h-4 text-primary/70" /> Message
                  </FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Tell us what you need..."
                      className="min-h-[120px] resize-y bg-background/50 focus-visible:ring-primary/50"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <Button type="submit" disabled={isSubmitting} size="lg" className="w-full text-base h-12 transition-all hover:scale-[1.02]">
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                  Sending Message...
                </>
              ) : (
                <>
                  <Send className="mr-2 h-5 w-5" />
                  Send Message
                </>
              )}
            </Button>
          </form>
        </Form>
      </CardContent>
    </Card>
  )
}
