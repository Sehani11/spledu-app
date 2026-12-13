'use client'

import { type RefObject, useEffect, useRef, useState } from 'react'

export const useInView = <T extends HTMLElement = HTMLDivElement>(
  options?: IntersectionObserverInit,
): [RefObject<T | null>, boolean] => {
  const ref = useRef<T | null>(null)
  const [isInView, setIsInView] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsInView(true)
          observer.unobserve(el)
        }
      },
      { threshold: 0.15, ...options },
    )

    observer.observe(el)
    return () => observer.disconnect()
  }, [options])

  return [ref, isInView]
}
