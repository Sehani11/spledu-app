-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('LEARNER', 'TUTOR', 'ADMIN');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('PENDING', 'SUBMITTED', 'APPROVED', 'REJECTED', 'REFUNDED');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('MANUAL', 'PAYMENT_GATEWAY');

-- CreateEnum
CREATE TYPE "refund_status" AS ENUM ('PENDING', 'COMPLETED', 'FAILED');

-- CreateEnum
CREATE TYPE "refund_method" AS ENUM ('MANUAL', 'PAYMENT_GATEWAY');

-- CreateEnum
CREATE TYPE "session_type" AS ENUM ('ONE_ON_ONE', 'GROUP');

-- CreateEnum
CREATE TYPE "session_category" AS ENUM ('PROGRAM', 'GENERAL');

-- CreateEnum
CREATE TYPE "session_status" AS ENUM ('PENDING', 'TUTOR_REVIEW', 'APPROVED', 'REJECTED', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "notification_type" AS ENUM ('PAYMENT_APPROVED', 'PAYMENT_REJECTED', 'SESSION_APPROVED', 'SESSION_REJECTED', 'SESSION_RESCHEDULED', 'SESSION_CANCELLED', 'SESSION_COMPLETED', 'SESSION_TUTOR_REVIEW', 'SESSION_TUTOR_REJECTED', 'NEW_SESSION_REQUEST', 'NEW_PAYMENT_PROOF', 'REFUND_ISSUED');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "auth_id" TEXT,
    "email" TEXT NOT NULL,
    "full_name" TEXT NOT NULL,
    "phone" TEXT,
    "country_code" TEXT,
    "profile_photo_url" TEXT,
    "role" "UserRole" NOT NULL DEFAULT 'LEARNER',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "system_config" (
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "system_config_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "programme_categories" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "heading" TEXT,
    "description" TEXT,
    "parent_id" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "programme_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "programmes" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "level" TEXT,
    "category_id" TEXT,
    "delivery_types" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "delivery_pricing" JSONB NOT NULL DEFAULT '{}',
    "live_hourly_rate" DOUBLE PRECISION,
    "live_session_duration_hours" DOUBLE PRECISION,
    "max_group_participants" INTEGER,
    "price" DOUBLE PRECISION NOT NULL,
    "session_time_period" DOUBLE PRECISION,
    "page_content" JSONB NOT NULL DEFAULT '{}',
    "badge" TEXT NOT NULL DEFAULT '',
    "image_url" TEXT NOT NULL DEFAULT '',
    "featured" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "programmes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payments" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "programme_id" TEXT,
    "amount" DOUBLE PRECISION NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'GBP',
    "status" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
    "method" "PaymentMethod" NOT NULL DEFAULT 'MANUAL',
    "proof_url" TEXT,
    "gateway_provider" TEXT,
    "gateway_transaction_id" TEXT,
    "gateway_session_id" TEXT,
    "gateway_payment_intent_id" TEXT,
    "rejection_reason" TEXT,
    "paid_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recurring_slot_templates" (
    "id" TEXT NOT NULL,
    "day_of_week" INTEGER NOT NULL,
    "start_time" TEXT NOT NULL,
    "end_time" TEXT NOT NULL,
    "session_type" "session_type" NOT NULL,
    "repeat_until" TIMESTAMP(3) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "recurring_slot_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "session_slots" (
    "id" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "start_time" TEXT NOT NULL,
    "end_time" TEXT NOT NULL,
    "session_type" "session_type" NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "recurring_template_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "session_slots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "slot_temporary_bookings" (
    "id" TEXT NOT NULL,
    "slot_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "qstash_message_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "slot_temporary_bookings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "tutor_id" TEXT,
    "preferred_tutor_id" TEXT,
    "slot_id" TEXT,
    "payment_id" TEXT,
    "programme_id" TEXT,
    "enrollment_id" TEXT,
    "session_type" "session_type" NOT NULL,
    "session_category" "session_category" NOT NULL DEFAULT 'GENERAL',
    "preferred_date" TIMESTAMP(3) NOT NULL,
    "preferred_time" TEXT NOT NULL,
    "status" "session_status" NOT NULL DEFAULT 'PENDING',
    "video_link" TEXT,
    "rejection_reason" TEXT,
    "cancellation_reason" TEXT,
    "hours_booked" DOUBLE PRECISION,
    "participant_emails" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "notes" TEXT,
    "reminder_message_ids" JSONB,
    "google_event_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tutor_programme_assignments" (
    "id" TEXT NOT NULL,
    "tutor_id" TEXT NOT NULL,
    "programme_id" TEXT NOT NULL,
    "assigned_by" TEXT NOT NULL,
    "assigned_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "tutor_programme_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tutor_availabilities" (
    "id" TEXT NOT NULL,
    "tutor_id" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'RECURRING',
    "specific_date" TEXT,
    "days_of_week" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "repeat_until" TEXT,
    "excluded_dates" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "start_time" TEXT NOT NULL,
    "end_time" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tutor_availabilities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "live_session_enrollments" (
    "id" TEXT NOT NULL,
    "learner_id" TEXT NOT NULL,
    "programme_id" TEXT NOT NULL,
    "booked_tutor_id" TEXT,
    "session_type" TEXT NOT NULL DEFAULT 'ONE_ON_ONE',
    "total_hours" DOUBLE PRECISION NOT NULL,
    "hours_booked" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "hours_remaining" DOUBLE PRECISION NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "live_session_enrollments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "refunds" (
    "id" TEXT NOT NULL,
    "payment_id" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'GBP',
    "reason" TEXT NOT NULL,
    "method" "refund_method" NOT NULL DEFAULT 'MANUAL',
    "status" "refund_status" NOT NULL DEFAULT 'PENDING',
    "proof_url" TEXT,
    "gateway_refund_id" TEXT,
    "sessions_cancelled" BOOLEAN NOT NULL DEFAULT false,
    "processed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "refunds_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bank_details" (
    "id" TEXT NOT NULL,
    "bank_name" TEXT NOT NULL,
    "account_name" TEXT NOT NULL,
    "account_number" TEXT NOT NULL,
    "sort_code" TEXT NOT NULL,
    "instructions" TEXT,
    "country" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "bank_details_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "programme_country_prices" (
    "id" TEXT NOT NULL,
    "programme_id" TEXT NOT NULL,
    "country" TEXT NOT NULL,
    "delivery_type" TEXT NOT NULL,
    "price" DOUBLE PRECISION NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'LKR',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "programme_country_prices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "type" "notification_type" NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "is_read" BOOLEAN NOT NULL DEFAULT false,
    "metadata" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_auth_id_key" ON "users"("auth_id");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "users_deleted_at_idx" ON "users"("deleted_at");

-- CreateIndex
CREATE UNIQUE INDEX "programme_categories_slug_key" ON "programme_categories"("slug");

-- CreateIndex
CREATE INDEX "programme_categories_parent_id_idx" ON "programme_categories"("parent_id");

-- CreateIndex
CREATE INDEX "programme_categories_deleted_at_idx" ON "programme_categories"("deleted_at");

-- CreateIndex
CREATE UNIQUE INDEX "programmes_slug_key" ON "programmes"("slug");

-- CreateIndex
CREATE INDEX "programmes_deleted_at_idx" ON "programmes"("deleted_at");

-- CreateIndex
CREATE INDEX "programmes_category_id_idx" ON "programmes"("category_id");

-- CreateIndex
CREATE INDEX "payments_user_id_idx" ON "payments"("user_id");

-- CreateIndex
CREATE INDEX "payments_programme_id_idx" ON "payments"("programme_id");

-- CreateIndex
CREATE INDEX "payments_status_idx" ON "payments"("status");

-- CreateIndex
CREATE INDEX "payments_method_idx" ON "payments"("method");

-- CreateIndex
CREATE INDEX "payments_deleted_at_idx" ON "payments"("deleted_at");

-- CreateIndex
CREATE INDEX "recurring_slot_templates_deleted_at_idx" ON "recurring_slot_templates"("deleted_at");

-- CreateIndex
CREATE INDEX "session_slots_date_idx" ON "session_slots"("date");

-- CreateIndex
CREATE INDEX "session_slots_recurring_template_id_idx" ON "session_slots"("recurring_template_id");

-- CreateIndex
CREATE INDEX "session_slots_deleted_at_idx" ON "session_slots"("deleted_at");

-- CreateIndex
CREATE INDEX "slot_temporary_bookings_slot_id_idx" ON "slot_temporary_bookings"("slot_id");

-- CreateIndex
CREATE INDEX "slot_temporary_bookings_user_id_idx" ON "slot_temporary_bookings"("user_id");

-- CreateIndex
CREATE INDEX "slot_temporary_bookings_expires_at_idx" ON "slot_temporary_bookings"("expires_at");

-- CreateIndex
CREATE INDEX "sessions_user_id_idx" ON "sessions"("user_id");

-- CreateIndex
CREATE INDEX "sessions_tutor_id_idx" ON "sessions"("tutor_id");

-- CreateIndex
CREATE INDEX "sessions_preferred_tutor_id_idx" ON "sessions"("preferred_tutor_id");

-- CreateIndex
CREATE INDEX "sessions_slot_id_idx" ON "sessions"("slot_id");

-- CreateIndex
CREATE INDEX "sessions_payment_id_idx" ON "sessions"("payment_id");

-- CreateIndex
CREATE INDEX "sessions_programme_id_idx" ON "sessions"("programme_id");

-- CreateIndex
CREATE INDEX "sessions_enrollment_id_idx" ON "sessions"("enrollment_id");

-- CreateIndex
CREATE INDEX "sessions_session_category_idx" ON "sessions"("session_category");

-- CreateIndex
CREATE INDEX "sessions_status_idx" ON "sessions"("status");

-- CreateIndex
CREATE INDEX "sessions_preferred_date_idx" ON "sessions"("preferred_date");

-- CreateIndex
CREATE INDEX "sessions_deleted_at_idx" ON "sessions"("deleted_at");

-- CreateIndex
CREATE INDEX "tutor_programme_assignments_programme_id_idx" ON "tutor_programme_assignments"("programme_id");

-- CreateIndex
CREATE INDEX "tutor_programme_assignments_tutor_id_idx" ON "tutor_programme_assignments"("tutor_id");

-- CreateIndex
CREATE UNIQUE INDEX "tutor_programme_assignments_tutor_id_programme_id_key" ON "tutor_programme_assignments"("tutor_id", "programme_id");

-- CreateIndex
CREATE INDEX "tutor_availabilities_tutor_id_idx" ON "tutor_availabilities"("tutor_id");

-- CreateIndex
CREATE INDEX "tutor_availabilities_tutor_id_type_idx" ON "tutor_availabilities"("tutor_id", "type");

-- CreateIndex
CREATE INDEX "live_session_enrollments_learner_id_idx" ON "live_session_enrollments"("learner_id");

-- CreateIndex
CREATE INDEX "live_session_enrollments_programme_id_idx" ON "live_session_enrollments"("programme_id");

-- CreateIndex
CREATE INDEX "live_session_enrollments_booked_tutor_id_idx" ON "live_session_enrollments"("booked_tutor_id");

-- CreateIndex
CREATE UNIQUE INDEX "live_session_enrollments_learner_id_programme_id_session_ty_key" ON "live_session_enrollments"("learner_id", "programme_id", "session_type");

-- CreateIndex
CREATE INDEX "refunds_payment_id_idx" ON "refunds"("payment_id");

-- CreateIndex
CREATE INDEX "refunds_status_idx" ON "refunds"("status");

-- CreateIndex
CREATE INDEX "bank_details_country_idx" ON "bank_details"("country");

-- CreateIndex
CREATE INDEX "programme_country_prices_programme_id_idx" ON "programme_country_prices"("programme_id");

-- CreateIndex
CREATE INDEX "programme_country_prices_country_idx" ON "programme_country_prices"("country");

-- CreateIndex
CREATE UNIQUE INDEX "programme_country_prices_programme_id_country_delivery_type_key" ON "programme_country_prices"("programme_id", "country", "delivery_type");

-- CreateIndex
CREATE INDEX "notifications_user_id_deleted_at_idx" ON "notifications"("user_id", "deleted_at");

-- CreateIndex
CREATE INDEX "notifications_user_id_is_read_deleted_at_idx" ON "notifications"("user_id", "is_read", "deleted_at");

-- AddForeignKey
ALTER TABLE "programme_categories" ADD CONSTRAINT "programme_categories_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "programme_categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programmes" ADD CONSTRAINT "programmes_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "programme_categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_programme_id_fkey" FOREIGN KEY ("programme_id") REFERENCES "programmes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_slots" ADD CONSTRAINT "session_slots_recurring_template_id_fkey" FOREIGN KEY ("recurring_template_id") REFERENCES "recurring_slot_templates"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "slot_temporary_bookings" ADD CONSTRAINT "slot_temporary_bookings_slot_id_fkey" FOREIGN KEY ("slot_id") REFERENCES "session_slots"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "slot_temporary_bookings" ADD CONSTRAINT "slot_temporary_bookings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_tutor_id_fkey" FOREIGN KEY ("tutor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_preferred_tutor_id_fkey" FOREIGN KEY ("preferred_tutor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_slot_id_fkey" FOREIGN KEY ("slot_id") REFERENCES "session_slots"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "payments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_programme_id_fkey" FOREIGN KEY ("programme_id") REFERENCES "programmes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_enrollment_id_fkey" FOREIGN KEY ("enrollment_id") REFERENCES "live_session_enrollments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tutor_programme_assignments" ADD CONSTRAINT "tutor_programme_assignments_tutor_id_fkey" FOREIGN KEY ("tutor_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tutor_programme_assignments" ADD CONSTRAINT "tutor_programme_assignments_programme_id_fkey" FOREIGN KEY ("programme_id") REFERENCES "programmes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tutor_availabilities" ADD CONSTRAINT "tutor_availabilities_tutor_id_fkey" FOREIGN KEY ("tutor_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "live_session_enrollments" ADD CONSTRAINT "live_session_enrollments_learner_id_fkey" FOREIGN KEY ("learner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "live_session_enrollments" ADD CONSTRAINT "live_session_enrollments_programme_id_fkey" FOREIGN KEY ("programme_id") REFERENCES "programmes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "live_session_enrollments" ADD CONSTRAINT "live_session_enrollments_booked_tutor_id_fkey" FOREIGN KEY ("booked_tutor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refunds" ADD CONSTRAINT "refunds_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "payments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programme_country_prices" ADD CONSTRAINT "programme_country_prices_programme_id_fkey" FOREIGN KEY ("programme_id") REFERENCES "programmes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
