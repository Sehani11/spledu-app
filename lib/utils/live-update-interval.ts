/**
 * Polling interval (ms) for live-update queries.
 * Controlled via NEXT_PUBLIC_LIVE_UPDATE_INTERVAL env var (default: 300 000 ms).
 */
export const LIVE_UPDATE_INTERVAL =
  parseInt(process.env.NEXT_PUBLIC_LIVE_UPDATE_INTERVAL ?? "300000", 10) || 300_000;
