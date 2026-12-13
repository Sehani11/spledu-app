import { Client } from "@upstash/qstash";

function getQStashClient() {
  // When QSTASH_URL is set (e.g. a local dev server at http://localhost:8080),
  // point the client at it. Unset in production → SDK default (cloud QStash).
  const baseUrl = process.env.QSTASH_URL;
  return new Client({
    token: process.env.QSTASH_TOKEN!,
    ...(baseUrl ? { baseUrl } : {}),
  });
}

function getCallbackUrl(): string {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  return `${siteUrl}/api/v1/webhooks/qstash`;
}

/**
 * Publishes an async event to QStash. Best-effort: event publishing drives
 * non-critical side-effects (emails, notifications), so a QStash failure must
 * never break the caller's primary operation. Returns the message ID, or null
 * if publishing failed.
 */
export async function publishEvent(
  eventType: string,
  payload: Record<string, unknown>
): Promise<string | null> {
  try {
    const client = getQStashClient();

    const response = await client.publishJSON({
      url: getCallbackUrl(),
      body: {
        eventType,
        payload,
      },
    });

    return response.messageId;
  } catch (err) {
    console.error(
      `[queue] Failed to publish event "${eventType}":`,
      err instanceof Error ? err.message : err
    );
    return null;
  }
}

/**
 * Schedules a delayed QStash event. Best-effort, like publishEvent — returns
 * the message ID, or null if scheduling failed.
 */
export async function scheduleDelayedEvent(
  eventType: string,
  payload: Record<string, unknown>,
  notBefore: number
): Promise<string | null> {
  try {
    const client = getQStashClient();

    const response = await client.publishJSON({
      url: getCallbackUrl(),
      body: {
        eventType,
        payload,
      },
      notBefore,
    });

    return response.messageId;
  } catch (err) {
    console.error(
      `[queue] Failed to schedule event "${eventType}":`,
      err instanceof Error ? err.message : err
    );
    return null;
  }
}

/**
 * Cancel a previously scheduled QStash message by its message ID.
 * Silently ignores errors if the message has already been delivered or doesn't exist.
 */
export async function cancelScheduledEvent(messageId: string): Promise<void> {
  const client = getQStashClient();
  try {
    await client.messages.delete(messageId);
  } catch (err) {
    // Message may have already been delivered — not a critical error
    console.warn(`[queue] Could not cancel message ${messageId}:`, err);
  }
}
