'use client'

import { useTheme } from 'next-themes'

import { cn } from '@/lib/utils'

import logoDark from '../../public/icon-dark.png'
import logoLight from '../../public/icon-light.png'

interface Props {
  classes: string
}

function Logo({ classes }: Props) {
  const { theme } = useTheme()
  return (
    <img
      src={theme == 'dark' ? logoDark.src : logoLight.src}
      alt="splet-logo"
      className={cn('aspect-[4] object-cover', classes)}
    />
  )
}

export default Logo
