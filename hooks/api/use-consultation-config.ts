'use client'

import { useQuery } from '@tanstack/react-query'

export interface ConsultationConfig {
  oneOnOneFree: boolean
  groupFree: boolean
}

export const useConsultationConfig = () => {
  return useQuery<ConsultationConfig>({
    queryKey: ['consultation-config'],
    queryFn: async () => {
      const res = await fetch('/api/v1/public/consultation-config')
      if (!res.ok) throw new Error('Failed to fetch consultation config')
      const json = await res.json()
      return json.data
    },
    staleTime: 5 * 60 * 1000, // 5 minutes — config changes rarely
  })
}
