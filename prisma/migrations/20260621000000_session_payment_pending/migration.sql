-- Add the PAYMENT_PENDING session status. A gateway session is now created at checkout
-- (before payment) in this state, holding its slot, and is transitioned by the webhook.
ALTER TYPE "session_status" ADD VALUE IF NOT EXISTS 'PAYMENT_PENDING' BEFORE 'PENDING';

-- Drop the gateway booking-intent blob: the session is created up front now, so the
-- intent no longer needs to be persisted on the payment and read back by the webhook.
ALTER TABLE "payments" DROP COLUMN IF EXISTS "pending_booking";
