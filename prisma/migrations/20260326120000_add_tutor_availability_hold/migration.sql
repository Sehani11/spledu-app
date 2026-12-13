-- CreateTable
CREATE TABLE "tutor_availability_holds" (
    "id" TEXT NOT NULL,
    "tutor_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "start_time" TEXT NOT NULL,
    "end_time" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "qstash_message_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tutor_availability_holds_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "tutor_availability_holds_tutor_id_date_start_time_idx" ON "tutor_availability_holds"("tutor_id", "date", "start_time");

-- CreateIndex
CREATE INDEX "tutor_availability_holds_user_id_idx" ON "tutor_availability_holds"("user_id");

-- CreateIndex
CREATE INDEX "tutor_availability_holds_expires_at_idx" ON "tutor_availability_holds"("expires_at");

-- AddForeignKey
ALTER TABLE "tutor_availability_holds" ADD CONSTRAINT "tutor_availability_holds_tutor_id_fkey" FOREIGN KEY ("tutor_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tutor_availability_holds" ADD CONSTRAINT "tutor_availability_holds_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
