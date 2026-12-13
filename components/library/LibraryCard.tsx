import type { ContentItem } from '@/types'
import { BookOpen, Download, File, FileText, Lock, Video } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter } from '@/components/ui/card'

const typeIcons: Record<string, typeof FileText> = {
  course: BookOpen,
  material: File,
  video: Video,
  document: FileText,
}

const typeColors: Record<string, string> = {
  course: 'bg-primary/10 text-primary',
  material: 'bg-green-100 text-green-700',
  video: 'bg-red-100 text-red-700',
  document: 'bg-blue-100 text-blue-700',
}

interface LibraryCardProps {
  item: ContentItem
}

export const LibraryCard = ({ item }: LibraryCardProps) => {
  const Icon = typeIcons[item.type] || FileText

  return (
    <Card className="group gap-0 py-0 transition-shadow hover:shadow-md">
      <CardContent className="flex flex-col gap-3 p-4">
        <div className="flex items-start justify-between">
          <div
            className={`flex h-10 w-10 items-center justify-center rounded-lg ${typeColors[item.type]}`}
          >
            <Icon className="h-5 w-5" />
          </div>
          <Badge variant="secondary" className="body-text-xs capitalize">
            {item.type}
          </Badge>
        </div>
        <h3 className="font-semibold text-foreground leading-tight">{item.title}</h3>
        <p className="body-text-xs text-muted-foreground">by {item.author}</p>
        <div className="flex items-center gap-3 body-text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <Download className="h-3 w-3" />
            {item.downloads.toLocaleString()} downloads
          </span>
          <span>{item.category}</span>
        </div>
      </CardContent>
      <CardFooter className="flex items-center justify-between border-t border-border px-4 py-3">
        <span className="body-text-lg font-bold text-foreground">
          {item.price > 0 ? `\u00A3${item.price.toFixed(2)}` : 'Free'}
        </span>
        <Button size="sm" variant={item.price > 0 ? 'default' : 'outline'}>
          {item.price > 0 ? (
            <>
              <Lock className="mr-1 h-3 w-3" />
              Purchase
            </>
          ) : (
            <>
              <Download className="mr-1 h-3 w-3" />
              Download
            </>
          )}
        </Button>
      </CardFooter>
    </Card>
  )
}
