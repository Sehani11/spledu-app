'use client'

import { useState } from 'react'

import { useRequireAuth } from '@/providers/AuthProvider'
import { Eye, Mail } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'

import { useEmailTemplatePreview, useEmailTemplates } from '@/hooks/api/use-email-templates'

import type { EmailTemplateMetadata } from '@/lib/constants/email-templates'

const categoryColors: Record<
  EmailTemplateMetadata['category'],
  'default' | 'secondary' | 'outline' | 'warning'
> = {
  authentication: 'default',
  payment: 'secondary',
  session: 'outline',
  contact: 'warning',
  general: 'outline',
}

export default function AdminEmailTemplatesPage() {
  useRequireAuth()
  const [previewKey, setPreviewKey] = useState<string | null>(null)
  const [previewName, setPreviewName] = useState('')

  const { data, isLoading } = useEmailTemplates()
  const { data: previewData, isLoading: previewLoading } = useEmailTemplatePreview(previewKey)

  const templates = data?.templates ?? []

  const handlePreview = (templateKey: string, templateName: string) => {
    setPreviewKey(templateKey)
    setPreviewName(templateName)
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Email Templates</h1>
        <p className="body-text-sm text-muted-foreground mt-1">
          Preview all email templates used across the platform. Templates are code-based and use
          consistent SPL branding.
        </p>
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <Card key={i}>
              <CardHeader>
                <Skeleton className="h-5 w-48" />
                <Skeleton className="h-4 w-full mt-2" />
              </CardHeader>
            </Card>
          ))}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {templates.map((template) => (
            <Card key={template.key} className="flex flex-col justify-between">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Mail className="h-4 w-4 text-muted-foreground shrink-0" />
                    <CardTitle className="body-text-sm">{template.name}</CardTitle>
                  </div>
                  <Badge
                    variant={categoryColors[template.category] ?? 'outline'}
                    className="shrink-0"
                  >
                    {template.category}
                  </Badge>
                </div>
                <CardDescription className="body-text-xs mt-1.5">
                  {template.description}
                </CardDescription>
                <p className="body-text-xs text-muted-foreground mt-1">
                  <span className="font-medium">Subject:</span> {template.subject}
                </p>
              </CardHeader>
              <div className="px-6 pb-4">
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full"
                  onClick={() => handlePreview(template.key, template.name)}
                >
                  <Eye className="mr-1.5 h-3.5 w-3.5" />
                  Preview
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={!!previewKey} onOpenChange={(open) => !open && setPreviewKey(null)}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{previewName}</DialogTitle>
          </DialogHeader>
          {previewLoading ? (
            <div className="flex items-center justify-center py-12">
              <Skeleton className="h-96 w-full" />
            </div>
          ) : previewData?.html ? (
            <div className="rounded-lg border bg-white">
              <iframe
                srcDoc={previewData.html}
                title={`${previewName} preview`}
                className="h-[600px] w-full rounded-lg"
                sandbox=""
              />
            </div>
          ) : (
            <p className="text-center text-muted-foreground py-12">Preview not available.</p>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
