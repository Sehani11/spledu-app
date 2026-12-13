/**
 * The system-wide timezone used for all availability and scheduling logic.
 * Override via SYSTEM_TIMEZONE env var if needed.
 */
export const SYSTEM_TIMEZONE = process.env.SYSTEM_TIMEZONE ?? "Europe/London";
