import type { Programme } from '@/types'

import { Card, CardContent } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'

interface ProgressCardProps {
  programme: Programme
  progress: number
}

export const ProgressCard = ({ programme, progress }: ProgressCardProps) => {
  return (
    <Card className="gap-0 py-0">
      <CardContent className="flex flex-col gap-3 p-4">
        <div className="flex items-start justify-between">
          <div>
            <h4 className="font-semibold text-foreground body-text-sm">{programme.title}</h4>
            {programme.level && <p className="body-text-xs text-muted-foreground">{programme.level}</p>}
          </div>
          <span className="body-text-sm font-bold text-primary">{progress}%</span>
        </div>
        <Progress value={progress} className="h-2" />
      </CardContent>
    </Card>
  )
}
