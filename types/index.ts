import type { DbRole, UiRole } from '@/lib/constants/permissions'

/** UI role used by frontend components — single source of truth in permissions.ts */
export type UserRole = UiRole

/** Database/Supabase role matching Prisma UserRole enum — single source of truth in permissions.ts */
export type DbUserRole = DbRole

/** Display role — includes legacy values like 'corporate' from mock data */
export type UserDisplayRole = UserRole | 'corporate'

export interface User {
  id: string
  name: string
  email: string
  password?: string
  role: UserDisplayRole
  status: 'active' | 'deactivated'
  joinedAt: string
  subscription: string | null
  avatar: string
}

export interface ProgrammeCategory {
  id: string
  title: string
  slug: string
  heading?: string | null
  description?: string | null
  parentId: string | null
  order: number
  isActive: boolean
}

export interface Programme {
  id: string
  slug: string
  title: string
  description: string
  /** Dynamic content sections, e.g. { "Who this is for": [...], "What you will learn": [...] } */
  pageContent?: Record<string, string[]>
  level?: string | null
  categoryId?: string | null
  category?: ProgrammeCategory | null
  deliveryTypes: string[]
  deliveryPricing: Record<string, number>
  liveHourlyRate?: number | null
  liveSessionDurationHours?: number | null
  price: number
  badge: string
  imageUrl: string
  featured: boolean
  isActive?: boolean
  order?: number
}

export interface ProgrammeFilters {
  level?: string
  deliveryType?: string
  search?: string
}

export interface Subscription {
  id: string
  userId: string
  userName: string
  plan: 'Basic' | 'Pro' | 'Corporate'
  status: 'active' | 'cancelled' | 'expired'
  startDate: string
  endDate: string
  amount: number
  billingCycle: 'monthly' | 'annual'
}

export interface Payment {
  id: string
  userId: string
  userName: string
  amount: number
  currency: string
  status: 'succeeded' | 'pending' | 'failed' | 'refunded'
  method: 'card' | 'bank_transfer'
  description: string
  createdAt: string
}

export interface ContentItem {
  id: string
  title: string
  type: 'course' | 'material' | 'video' | 'document'
  category: string
  status: 'published' | 'draft' | 'archived'
  author: string
  createdAt: string
  downloads: number
  price: number
}

export interface ContentFilters {
  type?: string
  category?: string
  status?: string
  search?: string
}

export interface AssessmentQuestion {
  question: string
  options: string[]
  correct_answer: string
  cefr_level: 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2'
  weightage: number
}

export interface AssessmentResult {
  cefrLevel: string
  bandScore: string
  correctAnswers: number
  totalQuestions: number
  recommendedProgramme: Programme | null
}

export const CEFR_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const
export type CefrLevel = (typeof CEFR_LEVELS)[number]

export interface CefrAssessmentQuestionPublic {
  id: string
  question: string
  options: string[]
}

export interface CefrAssessmentQuestionAdminDraft {
  question: string
  options: string[]
  correct_answer: string
  cefr_level: CefrLevel
  weightage: number
}

export interface CefrAssessmentQuestionRow extends CefrAssessmentQuestionAdminDraft {
  id: string
  is_active: boolean
  assessment_label: string
  programme_id: string
  archived_at: string | null
  created_at: string
  updated_at: string
}

export interface ArchivedAssessmentSummary {
  assessment_label: string
  count: number
  archived_at: string
}

export interface LibraryFilters {
  type?: string
  category?: string
  search?: string
}

export interface Testimonial {
  id: string
  name: string
  country: string
  quote: string
  avatar: string
}
