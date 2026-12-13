import "dotenv/config";
import { cn } from '@/lib/utils'

const appVersion = process.env.NEXT_PUBLIC_APP_VERSION || '0.0.0'

export const AppVersion = ({ className }: { className?: string }) => (
  <span className={cn('text-xs text-black', className)}>v{appVersion}</span>
)
