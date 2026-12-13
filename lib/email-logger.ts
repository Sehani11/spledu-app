import { prisma } from '@/lib/prisma'
import type { Prisma } from '@/lib/generated/prisma/client'

export interface EmailLogParams {
  templateName: string
  fromEmail: string
  toEmails: string[]
  ccEmails?: string[]
  bccEmails?: string[]
  subject: string
  /** User ID who triggered the send — null for system-triggered emails */
  triggeredByUserId?: string | null
  /** e.g. "Session", "Payment", "Refund" */
  relatedEntityType?: string | null
  /** ID of the related entity */
  relatedEntityId?: string | null
  /** Any extra key/value pairs useful for debugging */
  metadata?: Record<string, unknown> | null
}

/**
 * Wraps a Mailgun send call with PENDING → SENT / FAILED DB logging.
 *
 * All DB operations are in their own try/catch so a logging failure
 * never interrupts the email send. The original send error is
 * always re-thrown after being recorded.
 */
export async function withEmailLog(
  params: EmailLogParams,
  send: () => Promise<unknown>,
): Promise<void> {
  let logId: string | undefined

  // ── 1. Create PENDING record ──────────────────────────────────────
  try {
    const log = await prisma.emailLog.create({
      data: {
        templateName: params.templateName,
        fromEmail: params.fromEmail,
        toEmails: params.toEmails,
        ccEmails: params.ccEmails ?? [],
        bccEmails: params.bccEmails ?? [],
        subject: params.subject,
        status: 'PENDING',
        triggeredByUserId: params.triggeredByUserId ?? null,
        relatedEntityType: params.relatedEntityType ?? null,
        relatedEntityId: params.relatedEntityId ?? null,
        metadata: (params.metadata ?? undefined) as Prisma.InputJsonValue | undefined,
      },
      select: { id: true },
    })
    logId = log.id
  } catch {
    // Never let a logging failure block the send
  }

  // ── 2. Send ───────────────────────────────────────────────────────
  try {
    const result = await send()

    // ── 3a. Mark SENT ─────────────────────────────────────────────
    if (logId) {
      try {
        const providerMessageId =
          result != null &&
          typeof result === 'object' &&
          'id' in result &&
          typeof (result as { id: unknown }).id === 'string'
            ? (result as { id: string }).id
            : null

        await prisma.emailLog.update({
          where: { id: logId },
          data: { status: 'SENT', providerMessageId, sentAt: new Date() },
        })
      } catch {
        // ignore
      }
    }
  } catch (err) {
    // ── 3b. Mark FAILED ───────────────────────────────────────────
    if (logId) {
      try {
        await prisma.emailLog.update({
          where: { id: logId },
          data: {
            status: 'FAILED',
            errorMessage: err instanceof Error ? err.message : String(err),
          },
        })
      } catch {
        // ignore
      }
    }

    throw err // re-throw so callers still see the send failure
  }
}
