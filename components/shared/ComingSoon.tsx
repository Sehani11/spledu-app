import { Rocket } from 'lucide-react'

interface ComingSoonProps {
  title?: string
  description?: string
}

export const ComingSoon = ({
  title = 'Coming Soon',
  description = "We're working to bring you this feature. Stay tuned for updates!",
}: ComingSoonProps) => {
  return (
    <div className="flex min-h-[400px] flex-col items-center justify-center px-4 py-16 text-center">
      <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-teal-100 dark:bg-teal-900/30">
        <Rocket className="h-10 w-10 text-teal-600 dark:text-teal-400" />
      </div>
      <h2 className="mt-6 font-[family-name:var(--font-montserrat),sans-serif] heading-7 tracking-tight text-foreground lg:text-3xl">
        {title}
      </h2>
      <p className="mt-3 max-w-md font-[family-name:var(--font-open-sans),sans-serif] text-muted-foreground leading-relaxed">
        {description}
      </p>
    </div>
  )
}
