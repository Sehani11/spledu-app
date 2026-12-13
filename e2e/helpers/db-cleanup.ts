import { Client } from "pg";

// Direct-DB helpers for the E2E slot/payment flow against the real dev DB. We use
// the `pg` driver with raw SQL rather than the generated Prisma client: that
// client is ESM (`import.meta`) and Playwright's loader can't import it.
// Playwright workers load .env via playwright.config.ts, so DATABASE_URL is here.

// A `pg` Client has NO default connect/query timeout, so against the remote Supabase
// pooler a connection can occasionally hang indefinitely under sustained load (a long
// headed E2E run opens many short-lived connections). An unbounded hang here would
// stall a whole test to its timeout, so bound every connect/query and retry a couple
// of times — all callers are reads or idempotent deletes, so a retry is safe.
async function withDb<T>(fn: (c: Client) => Promise<T>): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= 3; attempt++) {
    const client = new Client({
      connectionString: process.env.DATABASE_URL,
      connectionTimeoutMillis: 15_000,
      query_timeout: 20_000,
      statement_timeout: 20_000,
    });
    try {
      await client.connect();
      const result = await fn(client);
      await client.end().catch(() => {});
      return result;
    } catch (err) {
      lastErr = err;
      await client.end().catch(() => {});
      if (attempt < 3) await new Promise((r) => setTimeout(r, 500 * attempt));
    }
  }
  throw lastErr;
}

/** The server-resolved amount + currency on a payment (so webhooks/charges match). */
export async function getPaymentAmount(
  paymentId: string
): Promise<{ amount: number; currency: string } | null> {
  return withDb(async (c) => {
    const r = await c.query(`SELECT amount, currency FROM payments WHERE id = $1`, [paymentId]);
    if (r.rowCount === 0) return null;
    return { amount: Number(r.rows[0].amount), currency: String(r.rows[0].currency) };
  });
}

/**
 * Active (non-deleted) sessions occupying a slot — the exact status set the
 * booking conflict check treats as "taken" (PAYMENT_PENDING included, since the
 * session now holds its slot from checkout). Used to prove a slot is held while a
 * payment is pending and freed once it fails.
 */
export async function countActiveSlotSessions(slotId: string): Promise<number> {
  return withDb(async (c) => {
    const r = await c.query(
      `SELECT count(*) FROM sessions
         WHERE slot_id = $1 AND deleted_at IS NULL
           AND status IN ('PAYMENT_PENDING','PENDING','TUTOR_REVIEW','APPROVED')`,
      [slotId]
    );
    return Number(r.rows[0].count);
  });
}

export interface PaymentLifecycle {
  status: string | null;
  /** Non-deleted sessions for this payment (PAYMENT_PENDING holds the slot; 0 once freed). */
  activeSessions: number;
  /** Statuses of ALL sessions for the payment, including soft-deleted (CANCELLED) ones. */
  sessionStatuses: string[];
  /** Refund rows for this payment — must stay 0: the new flow never auto-refunds. */
  refundCount: number;
}

/**
 * Snapshot of a gateway payment for the PAYMENT_PENDING lifecycle assertions:
 * its status, whether an active (slot-holding) session still exists, and that NO
 * refund was issued (the slot-taken auto-refund path is gone — a failed payment is
 * simply REJECTED and its pending session released).
 */
export async function getPaymentLifecycle(paymentId: string): Promise<PaymentLifecycle> {
  return withDb(async (c) => {
    const p = await c.query(`SELECT status FROM payments WHERE id = $1`, [paymentId]);
    const active = await c.query(
      `SELECT count(*) FROM sessions WHERE payment_id = $1 AND deleted_at IS NULL`,
      [paymentId]
    );
    const all = await c.query(
      `SELECT status FROM sessions WHERE payment_id = $1 ORDER BY created_at`,
      [paymentId]
    );
    const ref = await c.query(`SELECT count(*) FROM refunds WHERE payment_id = $1`, [paymentId]);
    return {
      status: p.rows[0]?.status ?? null,
      activeSessions: Number(active.rows[0].count),
      sessionStatuses: all.rows.map((r) => String(r.status)),
      refundCount: Number(ref.rows[0].count),
    };
  });
}

/**
 * Find gateway payments stranded by a blocked (409) checkout: the route creates the
 * payment row, then soft-deletes it (status REJECTED) when the slot is already held,
 * so it carries no slot/session link and the slot-keyed cleanup would miss it. Match
 * on amount + currency within a recent window, excluding ids the run already tracks,
 * so teardown can remove the rival's orphan too.
 */
export async function findStrandedGatewayPayments(args: {
  amount: number;
  currency: string;
  excludeIds: string[];
}): Promise<string[]> {
  return withDb(async (c) => {
    const r = await c.query(
      `SELECT id FROM payments
        WHERE method = 'PAYMENT_GATEWAY' AND deleted_at IS NOT NULL
          AND amount = $1 AND currency = $2
          AND created_at > now() - interval '10 minutes'
          AND NOT (id = ANY($3::text[]))`,
      [args.amount, args.currency, args.excludeIds.filter(Boolean)]
    );
    return r.rows.map((row) => String(row.id));
  });
}

/**
 * Hard-remove everything the flow wrote to the dev DB so back-to-back runs don't
 * litter — no public API clears these (the admin slot DELETE is a soft delete).
 * Resolves the run's payments from the DB (by passed id OR slot-linked booking,
 * plus soft-deleted dedup orphans) so a missed capture still gets cleaned, then
 * deletes in FK-safe order: notifications, refunds, sessions, temp holds,
 * payments, then the slot. Best-effort: callers run this in teardown and must not
 * let it fail the test.
 */
export async function cleanupArtifacts(args: {
  slotId?: string;
  paymentIds: string[];
}): Promise<void> {
  const slotId = args.slotId ?? null;

  await withDb(async (c) => {
    // Resolve every payment this run touched — don't rely on ids captured from the
    // UI, which can be missed on a failed run. A payment belongs to the run if its
    // id was passed OR its stored booking intent references this slot (covers the
    // UI hold and both API-driven race payments). All id/FK columns are `text`
    // (Prisma cuid/text ids), so cast arrays to text[]; a `::uuid` cast raises
    // `operator does not exist: text = uuid`.
    const linked = await c.query(
      `SELECT id, user_id, amount, currency, method, created_at
         FROM payments
        WHERE id = ANY($1::text[])
           OR ($2::text IS NOT NULL AND id IN (
                SELECT payment_id FROM sessions WHERE slot_id = $2 AND payment_id IS NOT NULL
              ))`,
      [args.paymentIds.filter(Boolean), slotId]
    );
    const paymentIds: string[] = [...new Set<string>(linked.rows.map((r) => String(r.id)))];

    // Sweep dedup orphans: createPayment soft-deletes duplicate PENDING gateway
    // rows for the same user/amount/currency (React strict-mode double-fire), and
    // those carry no slot/booking link. Tie them to a kept row by user + amount +
    // currency within the same checkout burst so old unrelated junk is never hit.
    for (const p of linked.rows) {
      const orphans = await c.query(
        `SELECT id FROM payments
          WHERE deleted_at IS NOT NULL
            AND method = $1 AND user_id = $2 AND amount = $3 AND currency = $4
            AND created_at BETWEEN $5::timestamptz - interval '2 minutes'
                               AND $5::timestamptz + interval '2 minutes'`,
        [p.method, p.user_id, p.amount, p.currency, p.created_at]
      );
      for (const o of orphans.rows) {
        const id = String(o.id);
        if (!paymentIds.includes(id)) paymentIds.push(id);
      }
    }

    // Sessions linked to the slot or to any of these payments.
    const sess = await c.query(
      `SELECT id FROM sessions WHERE ($1::text IS NOT NULL AND slot_id = $1) OR payment_id = ANY($2::text[])`,
      [slotId, paymentIds]
    );
    const sessionIds: string[] = sess.rows.map((r) => String(r.id));

    // Notifications reference our payments / sessions only via metadata JSON.
    await c.query(
      `DELETE FROM notifications WHERE metadata->>'paymentId' = ANY($1::text[]) OR metadata->>'sessionId' = ANY($2::text[])`,
      [paymentIds, sessionIds]
    );
    await c.query(`DELETE FROM refunds WHERE payment_id = ANY($1::text[])`, [paymentIds]);
    if (sessionIds.length) {
      await c.query(`DELETE FROM sessions WHERE id = ANY($1::text[])`, [sessionIds]);
    }
    if (slotId) {
      await c.query(`DELETE FROM slot_temporary_bookings WHERE slot_id = $1`, [slotId]);
    }
    await c.query(`DELETE FROM payments WHERE id = ANY($1::text[])`, [paymentIds]);
    if (slotId) {
      await c.query(`DELETE FROM session_slots WHERE id = $1`, [slotId]);
    }
  });
}

/**
 * Hard-remove everything the programme/tutor booking flow wrote to the dev DB,
 * keyed on the course (programme) the run created. From the programmeId we resolve
 * every dependent row — sessions, the live-session enrollment, tutor assignments,
 * the checkout payment(s) — and delete them in FK-safe order, then the tutor's
 * availability slot and finally the programme itself. All id/FK columns are `text`
 * (Prisma uuid-in-text), so arrays cast to `text[]`. Best-effort: callers run this
 * in teardown and must not let it fail the test.
 */
export async function cleanupProgrammeFlow(args: {
  programmeId?: string | null;
  availabilityId?: string | null;
  categoryId?: string | null;
}): Promise<void> {
  const programmeId = args.programmeId ?? null;
  const availabilityId = args.availabilityId ?? null;
  const categoryId = args.categoryId ?? null;

  await withDb(async (c) => {
    if (programmeId) {
      // Sessions + payments tied to the course drive notification/refund cleanup.
      const sess = await c.query(`SELECT id FROM sessions WHERE programme_id = $1`, [programmeId]);
      const sessionIds: string[] = sess.rows.map((r) => String(r.id));
      const pay = await c.query(`SELECT id FROM payments WHERE programme_id = $1`, [programmeId]);
      const paymentIds: string[] = pay.rows.map((r) => String(r.id));

      await c.query(
        `DELETE FROM notifications WHERE metadata->>'sessionId' = ANY($1::text[]) OR metadata->>'paymentId' = ANY($2::text[])`,
        [sessionIds, paymentIds]
      );
      await c.query(`DELETE FROM refunds WHERE payment_id = ANY($1::text[])`, [paymentIds]);
      // Sessions reference payment + enrollment + programme, so they go first.
      await c.query(`DELETE FROM sessions WHERE programme_id = $1`, [programmeId]);
      await c.query(`DELETE FROM live_session_enrollments WHERE programme_id = $1`, [programmeId]);
      await c.query(`DELETE FROM tutor_programme_assignments WHERE programme_id = $1`, [programmeId]);
      await c.query(`DELETE FROM payments WHERE programme_id = $1`, [programmeId]);
    }

    if (availabilityId) {
      // Before dropping the availability, sweep any temp holds a manual booking
      // placed inside its window. Holds carry no programme link (keyed by
      // tutor+date+time), so the programme cascade above misses them; an abandoned
      // manual attempt can leave one until its QStash expiry fires.
      const av = await c.query(
        `SELECT tutor_id, specific_date, start_time, end_time
           FROM tutor_availabilities WHERE id = $1`,
        [availabilityId]
      );
      const a = av.rows[0];
      if (a?.specific_date) {
        await c.query(
          `DELETE FROM tutor_availability_holds
            WHERE tutor_id = $1 AND date = $2 AND start_time >= $3 AND end_time <= $4`,
          [a.tutor_id, a.specific_date, a.start_time, a.end_time]
        );
      }
      await c.query(`DELETE FROM tutor_availabilities WHERE id = $1`, [availabilityId]);
    }

    if (programmeId) {
      await c.query(`DELETE FROM programmes WHERE id = $1`, [programmeId]);
    }

    // The category the flow seeded, last — programmes FK-reference it, so it can
    // only go once its programme (above) is gone.
    if (categoryId) {
      await c.query(`DELETE FROM programme_categories WHERE id = $1`, [categoryId]);
    }
  });
}

/** Counts of everything the programme flow could leave behind — all must be 0 post-cleanup. */
export interface ProgrammeFlowResidue {
  programmes: number;
  sessions: number;
  enrollments: number;
  assignments: number;
  payments: number;
  availability: number;
  categories: number;
}

export async function getProgrammeFlowResidue(args: {
  programmeId?: string | null;
  availabilityId?: string | null;
  categoryId?: string | null;
}): Promise<ProgrammeFlowResidue> {
  const programmeId = args.programmeId ?? null;
  const availabilityId = args.availabilityId ?? null;
  const categoryId = args.categoryId ?? null;
  return withDb(async (c) => {
    const one = async (sql: string, params: unknown[]) =>
      Number((await c.query(sql, params)).rows[0].count);
    return {
      programmes: programmeId
        ? await one(`SELECT count(*) FROM programmes WHERE id = $1`, [programmeId])
        : 0,
      sessions: programmeId
        ? await one(`SELECT count(*) FROM sessions WHERE programme_id = $1`, [programmeId])
        : 0,
      enrollments: programmeId
        ? await one(`SELECT count(*) FROM live_session_enrollments WHERE programme_id = $1`, [programmeId])
        : 0,
      assignments: programmeId
        ? await one(`SELECT count(*) FROM tutor_programme_assignments WHERE programme_id = $1`, [programmeId])
        : 0,
      payments: programmeId
        ? await one(`SELECT count(*) FROM payments WHERE programme_id = $1`, [programmeId])
        : 0,
      availability: availabilityId
        ? await one(`SELECT count(*) FROM tutor_availabilities WHERE id = $1`, [availabilityId])
        : 0,
      categories: categoryId
        ? await one(`SELECT count(*) FROM programme_categories WHERE id = $1`, [categoryId])
        : 0,
    };
  });
}

/** What a category sweep removed (or, in dry-run, would remove). */
export interface E2ECategorySweep {
  categories: number;
  programmes: number;
  sessions: number;
  enrollments: number;
  assignments: number;
  countryPrices: number;
  payments: number;
  refunds: number;
  notifications: number;
}

/**
 * Sweep ALL E2E programme test data by CATEGORY NAME. Every E2E programme course is created
 * under an "E2E Category <timestamp>" (see `createCourse` → `createAdminCategory`), so this
 * finds those categories, the courses nested under them, and everything hanging off each
 * course — sessions, enrollments, tutor assignments, country prices, payments, refunds and
 * the related notifications — then the courses and the categories themselves.
 *
 * Unlike `cleanupProgrammeFlow` (which deletes only the ids a single run recorded), this
 * works from the DB by name, so it ALSO reaps ORPHANED runs that were never recorded in the
 * artifact log — the accumulated data that congests the booking horizon. It does NOT touch
 * tutor availability (not FK-linked to a course; keyed by tutor+date+time) or consultation
 * slots (no programme). Pass `dryRun` to count without deleting.
 */
export async function cleanupE2ECategories(opts?: {
  titlePattern?: string;
  dryRun?: boolean;
}): Promise<E2ECategorySweep> {
  const titlePattern = opts?.titlePattern ?? "E2E Category%";
  const dryRun = opts?.dryRun ?? false;

  return withDb(async (c) => {
    const ids = async (sql: string, params: unknown[]) =>
      (await c.query(sql, params)).rows.map((r) => String(r.id));

    const categoryIds = await ids(`SELECT id FROM programme_categories WHERE title LIKE $1`, [titlePattern]);
    const empty: E2ECategorySweep = {
      categories: 0, programmes: 0, sessions: 0, enrollments: 0,
      assignments: 0, countryPrices: 0, payments: 0, refunds: 0, notifications: 0,
    };
    if (categoryIds.length === 0) return empty;

    const programmeIds = await ids(`SELECT id FROM programmes WHERE category_id = ANY($1::text[])`, [categoryIds]);
    const sessionIds = programmeIds.length
      ? await ids(`SELECT id FROM sessions WHERE programme_id = ANY($1::text[])`, [programmeIds])
      : [];
    const paymentIds = programmeIds.length
      ? await ids(`SELECT id FROM payments WHERE programme_id = ANY($1::text[])`, [programmeIds])
      : [];

    const count = async (sql: string, params: unknown[]) =>
      Number((await c.query(sql, params)).rows[0].count);
    const swept: E2ECategorySweep = {
      categories: categoryIds.length,
      programmes: programmeIds.length,
      sessions: sessionIds.length,
      payments: paymentIds.length,
      enrollments: programmeIds.length
        ? await count(`SELECT count(*) FROM live_session_enrollments WHERE programme_id = ANY($1::text[])`, [programmeIds]) : 0,
      assignments: programmeIds.length
        ? await count(`SELECT count(*) FROM tutor_programme_assignments WHERE programme_id = ANY($1::text[])`, [programmeIds]) : 0,
      countryPrices: programmeIds.length
        ? await count(`SELECT count(*) FROM programme_country_prices WHERE programme_id = ANY($1::text[])`, [programmeIds]) : 0,
      refunds: paymentIds.length
        ? await count(`SELECT count(*) FROM refunds WHERE payment_id = ANY($1::text[])`, [paymentIds]) : 0,
      notifications: await count(
        `SELECT count(*) FROM notifications WHERE metadata->>'sessionId' = ANY($1::text[]) OR metadata->>'paymentId' = ANY($2::text[])`,
        [sessionIds, paymentIds]
      ),
    };
    if (dryRun) return swept;

    // FK-safe order, in one transaction. sessions reference enrollment_id + payment_id, so
    // they go before enrollments and payments; programmes go before their category.
    await c.query("BEGIN");
    try {
      await c.query(
        `DELETE FROM notifications WHERE metadata->>'sessionId' = ANY($1::text[]) OR metadata->>'paymentId' = ANY($2::text[])`,
        [sessionIds, paymentIds]
      );
      await c.query(`DELETE FROM refunds WHERE payment_id = ANY($1::text[])`, [paymentIds]);
      if (programmeIds.length) {
        await c.query(`DELETE FROM cefr_assessment_questions WHERE programme_id = ANY($1::text[])`, [programmeIds]);
        await c.query(`DELETE FROM sessions WHERE programme_id = ANY($1::text[])`, [programmeIds]);
        await c.query(`DELETE FROM live_session_enrollments WHERE programme_id = ANY($1::text[])`, [programmeIds]);
        await c.query(`DELETE FROM tutor_programme_assignments WHERE programme_id = ANY($1::text[])`, [programmeIds]);
        await c.query(`DELETE FROM programme_country_prices WHERE programme_id = ANY($1::text[])`, [programmeIds]);
        await c.query(`DELETE FROM payments WHERE programme_id = ANY($1::text[])`, [programmeIds]);
        await c.query(`DELETE FROM programmes WHERE id = ANY($1::text[])`, [programmeIds]);
      }
      await c.query(`DELETE FROM programme_categories WHERE id = ANY($1::text[])`, [categoryIds]);
      await c.query("COMMIT");
    } catch (err) {
      await c.query("ROLLBACK").catch(() => {});
      throw err;
    }
    return swept;
  });
}

/**
 * Reads the consultation session the webhook fulfillment created for an admin
 * slot, joined to its payment, so the flow spec can poll for it appearing and
 * assert its status transitions (PENDING → TUTOR_REVIEW → APPROVED/REJECTED).
 * Returns null until the webhook has created the session.
 */
export async function getConsultationSession(slotId: string): Promise<{
  id: string;
  status: string;
  tutorId: string | null;
  paymentStatus: string | null;
} | null> {
  return withDb(async (c) => {
    const r = await c.query(
      `SELECT s.id, s.status, s.tutor_id, p.status AS payment_status
         FROM sessions s
         LEFT JOIN payments p ON p.id = s.payment_id
        WHERE s.slot_id = $1
        ORDER BY s.created_at DESC
        LIMIT 1`,
      [slotId]
    );
    if (r.rowCount === 0) return null;
    return {
      id: String(r.rows[0].id),
      status: String(r.rows[0].status),
      tutorId: r.rows[0].tutor_id ? String(r.rows[0].tutor_id) : null,
      paymentStatus: r.rows[0].payment_status ? String(r.rows[0].payment_status) : null,
    };
  });
}

/**
 * Hard-remove everything the consultation (GENERAL) flow wrote to the dev DB.
 * Consultations carry no programme_id, so we key on the admin slot(s) the run
 * created plus the checkout payment ids captured from the UI. Resolves every
 * payment from those ids AND from the sessions sitting on the slots (so a missed
 * capture is still cleaned — the webhook clears pending_booking, so the slot↔
 * payment link only survives through the session). Deletes in FK-safe order:
 * notifications, refunds, sessions, temp holds, payments, slots, then the tutor's
 * availability. All id/FK columns are `text`, so arrays cast to `text[]`.
 * Best-effort: callers run this in teardown and must not let it fail the test.
 */
export async function cleanupConsultationFlow(args: {
  slotIds: string[];
  paymentIds: string[];
  availabilityId?: string | null;
}): Promise<void> {
  const slotIds = args.slotIds.filter(Boolean);
  const paymentIds0 = args.paymentIds.filter(Boolean);
  const availabilityId = args.availabilityId ?? null;

  await withDb(async (c) => {
    // Resolve every payment tied to this flow: the captured checkout id(s), the
    // payment linked to a session on the slot, AND any orphan still holding a
    // pending_booking for the slot (a strict-mode double-fire can create a second
    // gateway payment that never gets a webhook, so its booking link survives).
    const linked = await c.query(
      `SELECT DISTINCT id FROM payments
        WHERE id = ANY($1::text[])
           OR id IN (
             SELECT payment_id FROM sessions
              WHERE slot_id = ANY($2::text[]) AND payment_id IS NOT NULL
           )`,
      [paymentIds0, slotIds]
    );
    const paymentIds: string[] = linked.rows.map((r) => String(r.id));

    const sess = await c.query(
      `SELECT id FROM sessions WHERE slot_id = ANY($1::text[]) OR payment_id = ANY($2::text[])`,
      [slotIds, paymentIds]
    );
    const sessionIds: string[] = sess.rows.map((r) => String(r.id));

    await c.query(
      `DELETE FROM notifications WHERE metadata->>'paymentId' = ANY($1::text[]) OR metadata->>'sessionId' = ANY($2::text[])`,
      [paymentIds, sessionIds]
    );
    await c.query(`DELETE FROM refunds WHERE payment_id = ANY($1::text[])`, [paymentIds]);
    if (sessionIds.length) {
      await c.query(`DELETE FROM sessions WHERE id = ANY($1::text[])`, [sessionIds]);
    }
    if (slotIds.length) {
      await c.query(`DELETE FROM slot_temporary_bookings WHERE slot_id = ANY($1::text[])`, [slotIds]);
    }
    if (paymentIds.length) {
      await c.query(`DELETE FROM payments WHERE id = ANY($1::text[])`, [paymentIds]);
    }
    if (slotIds.length) {
      await c.query(`DELETE FROM session_slots WHERE id = ANY($1::text[])`, [slotIds]);
    }
    if (availabilityId) {
      await c.query(`DELETE FROM tutor_availabilities WHERE id = $1`, [availabilityId]);
    }
  });
}

/** Counts of everything the consultation flow could leave behind — all must be 0 post-cleanup. */
export interface ConsultationFlowResidue {
  sessions: number;
  payments: number;
  slots: number;
  tempBookings: number;
  availability: number;
}

export async function getConsultationFlowResidue(args: {
  slotIds: string[];
  paymentIds: string[];
  availabilityId?: string | null;
}): Promise<ConsultationFlowResidue> {
  const slotIds = args.slotIds.filter(Boolean);
  const paymentIds = args.paymentIds.filter(Boolean);
  const availabilityId = args.availabilityId ?? null;
  return withDb(async (c) => {
    const one = async (sql: string, params: unknown[]) =>
      Number((await c.query(sql, params)).rows[0].count);
    return {
      sessions: await one(
        `SELECT count(*) FROM sessions WHERE slot_id = ANY($1::text[]) OR payment_id = ANY($2::text[])`,
        [slotIds, paymentIds]
      ),
      payments:
        paymentIds.length || slotIds.length
          ? await one(
              `SELECT count(*) FROM payments
                WHERE id = ANY($1::text[])
                   OR id IN (
                     SELECT payment_id FROM sessions
                      WHERE slot_id = ANY($2::text[]) AND payment_id IS NOT NULL
                   )`,
              [paymentIds, slotIds]
            )
          : 0,
      slots: slotIds.length
        ? await one(`SELECT count(*) FROM session_slots WHERE id = ANY($1::text[])`, [slotIds])
        : 0,
      tempBookings: slotIds.length
        ? await one(`SELECT count(*) FROM slot_temporary_bookings WHERE slot_id = ANY($1::text[])`, [slotIds])
        : 0,
      availability: availabilityId
        ? await one(`SELECT count(*) FROM tutor_availabilities WHERE id = $1`, [availabilityId])
        : 0,
    };
  });
}

/** Resolve a user's id from their email (e.g. the tutor, to query their booked slots). */
export async function getUserIdByEmail(email: string): Promise<string | null> {
  return withDb(async (c) => {
    const r = await c.query(`SELECT id FROM users WHERE email = $1 LIMIT 1`, [email]);
    return r.rowCount ? String(r.rows[0].id) : null;
  });
}

/** Reads a session's current status (for asserting approve/reject took effect). */
export async function getSessionStatus(sessionId: string): Promise<string | null> {
  return withDb(async (c) => {
    const r = await c.query(`SELECT status FROM sessions WHERE id = $1`, [sessionId]);
    return r.rowCount ? String(r.rows[0].status) : null;
  });
}

/**
 * Reads the programme flow's persisted outcome straight from the DB so the spec
 * can assert the real fulfillment ran: the enrollment exists with the expected
 * booked hours, and the two course sessions reached their expected statuses.
 */
export interface ProgrammeFlowOutcome {
  enrollmentHoursBooked: number | null;
  enrollmentHoursRemaining: number | null;
  approvedSessions: number;
  rejectedSessions: number;
  tutorReviewSessions: number;
  cancelledSessions: number;
  totalSessions: number;
}

export async function getProgrammeFlowOutcome(programmeId: string): Promise<ProgrammeFlowOutcome> {
  return withDb(async (c) => {
    const enr = await c.query(
      `SELECT hours_booked, hours_remaining FROM live_session_enrollments WHERE programme_id = $1 ORDER BY created_at DESC LIMIT 1`,
      [programmeId]
    );
    const counts = await c.query(
      `SELECT
         count(*) FILTER (WHERE status = 'APPROVED')     AS approved,
         count(*) FILTER (WHERE status = 'REJECTED')     AS rejected,
         count(*) FILTER (WHERE status = 'TUTOR_REVIEW') AS review,
         count(*) FILTER (WHERE status = 'CANCELLED')    AS cancelled,
         count(*)                                        AS total
       FROM sessions WHERE programme_id = $1`,
      [programmeId]
    );
    return {
      enrollmentHoursBooked: enr.rowCount ? Number(enr.rows[0].hours_booked) : null,
      enrollmentHoursRemaining: enr.rowCount ? Number(enr.rows[0].hours_remaining) : null,
      approvedSessions: Number(counts.rows[0].approved),
      rejectedSessions: Number(counts.rows[0].rejected),
      tutorReviewSessions: Number(counts.rows[0].review),
      cancelledSessions: Number(counts.rows[0].cancelled),
      totalSessions: Number(counts.rows[0].total),
    };
  });
}

/**
 * The most-recently-created session for a programme (i.e. the one the spec just
 * booked), with its preferred start time so the spec can locate its card in the
 * learner's session list, and its status to poll transitions.
 */
export async function getLatestProgrammeSession(programmeId: string): Promise<{
  id: string;
  status: string;
  preferredTime: string | null;
} | null> {
  return withDb(async (c) => {
    const r = await c.query(
      `SELECT id, status, preferred_time FROM sessions
        WHERE programme_id = $1 ORDER BY created_at DESC LIMIT 1`,
      [programmeId]
    );
    if (r.rowCount === 0) return null;
    return {
      id: String(r.rows[0].id),
      status: String(r.rows[0].status),
      preferredTime: r.rows[0].preferred_time ? String(r.rows[0].preferred_time) : null,
    };
  });
}

/** Payment + gateway-refund state, so the spec can assert the admin refund landed. */
export async function getProgrammeRefundState(paymentId: string): Promise<{
  paymentStatus: string | null;
  refundStatus: string | null;
  refundGatewayId: string | null;
}> {
  return withDb(async (c) => {
    const p = await c.query(`SELECT status FROM payments WHERE id = $1`, [paymentId]);
    const ref = await c.query(
      `SELECT status, gateway_refund_id FROM refunds WHERE payment_id = $1 ORDER BY created_at DESC LIMIT 1`,
      [paymentId]
    );
    return {
      paymentStatus: p.rows[0]?.status ?? null,
      refundStatus: ref.rows[0]?.status ?? null,
      refundGatewayId: ref.rows[0]?.gateway_refund_id ?? null,
    };
  });
}

/** Full refund-row + payment snapshot for the dedicated refund flows (amount + cancel state). */
export async function getRefundForPayment(paymentId: string): Promise<{
  refundId: string | null;
  refundStatus: string | null;
  refundAmount: number | null;
  refundGatewayId: string | null;
  sessionsCancelled: boolean | null;
  paymentStatus: string | null;
}> {
  return withDb(async (c) => {
    const p = await c.query(`SELECT status FROM payments WHERE id = $1`, [paymentId]);
    const ref = await c.query(
      `SELECT id, status, amount, gateway_refund_id, sessions_cancelled
         FROM refunds WHERE payment_id = $1 ORDER BY created_at DESC LIMIT 1`,
      [paymentId]
    );
    const r = ref.rows[0];
    return {
      refundId: r?.id ? String(r.id) : null,
      refundStatus: r?.status ?? null,
      refundAmount: r?.amount != null ? Number(r.amount) : null,
      refundGatewayId: r?.gateway_refund_id ?? null,
      sessionsCancelled: r?.sessions_cancelled ?? null,
      paymentStatus: p.rows[0]?.status ?? null,
    };
  });
}
