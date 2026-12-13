'use client'

import { motion } from 'framer-motion'

interface FloatingBadgeProps {
  text: string
  className?: string
}

const FloatingBadge = ({ text, className = '' }: FloatingBadgeProps) => (
  <motion.div
    className={`inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 body-text-sm font-medium text-white backdrop-blur-sm ${className}`}
    animate={{ y: [0, -10, 0] }}
    transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
  >
    {text}
  </motion.div>
)

export default FloatingBadge
