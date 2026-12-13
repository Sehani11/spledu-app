import path from "node:path";

// Shared filesystem locations for the saved Playwright auth states. Kept in a
// plain module (not a spec) so both auth.setup.ts and the flow spec can import
// them — Playwright forbids a test file importing another test file.
export const AUTH_DIR = path.join(__dirname, "..", ".auth");
export const ADMIN_STATE = path.join(AUTH_DIR, "admin.json");
export const LEARNER_STATE = path.join(AUTH_DIR, "learner.json");
export const TUTOR_STATE = path.join(AUTH_DIR, "tutor.json");
