export const TEMP_HOLD_DURATION_MS = process.env.NODE_ENV === "development" ? 2 * 60 * 1000 : 20 * 60 * 1000; // 20 minutes in milliseconds

// Whole minutes the hold lasts — derived so UI copy stays in sync with the
// authoritative MS value above. Change TEMP_HOLD_DURATION_MS and both follow.
export const TEMP_HOLD_DURATION_MINUTES = Math.round(TEMP_HOLD_DURATION_MS / 60_000);

