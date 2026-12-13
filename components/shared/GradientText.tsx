'use client'

import type { ReactNode } from 'react'

import { motion } from 'framer-motion'

interface GradientTextProps {
  children: ReactNode
  className?: string
}

const GradientText = ({ children, className = '' }: GradientTextProps) => (
  <motion.span
    className={`inline-block bg-gradient-to-r from-[var(--color-accent-400)] via-white to-[var(--color-accent-400)] bg-[length:200%_auto] bg-clip-text text-transparent ${className}`}
    animate={{ backgroundPosition: ['0% center', '200% center'] }}
    transition={{ duration: 3, repeat: Infinity, ease: 'linear' }}
  >
    {children}
  </motion.span>
)

export default GradientText
