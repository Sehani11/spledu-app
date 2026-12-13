import type { LucideIcon } from 'lucide-react'

import { Card, CardContent } from '@/components/ui/card'

import { cn } from '@/lib/utils'

interface StatsCardProps {
  title: string
  value: React.ReactNode
  icon: LucideIcon
  trend?: string
  trendUp?: boolean
  description?: string
  className?: string
}

export const StatsCard = ({
  title,
  value,
  icon: Icon,
  trend,
  trendUp,
  description,
  className,
}: StatsCardProps) => {
  return (
    <Card className={cn('gap-0 py-0', className)}>
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div className="flex flex-col gap-1">
            <p className="body-text-sm text-muted-foreground">{title}</p>
            <div className="heading-7 font-bold tracking-tight text-foreground">{value}</div>
            {trend && (
              <p
                className={cn(
                  'body-text-xs font-medium',
                  trendUp ? 'text-green-600' : 'text-destructive',
                )}
              >
                {trend}
              </p>
            )}
            {description && !trend && (
              <p className="body-text-xs text-muted-foreground">{description}</p>
            )}
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
            <Icon className="h-5 w-5 text-primary" />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
