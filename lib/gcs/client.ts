import { Storage } from "@google-cloud/storage";

let _client: Storage | null = null;

/**
 * Returns a singleton GCS Storage client.
 * Authenticates via GCS_SERVICE_ACCOUNT_KEY (JSON string) if set,
 * otherwise falls back to Application Default Credentials.
 */
export function getGCSClient(): Storage {
  if (_client) return _client;

  const keyJson = process.env.GCS_SERVICE_ACCOUNT_KEY;
  _client = keyJson
    ? new Storage({ credentials: JSON.parse(keyJson) })
    : new Storage();

  return _client;
}

export const GCS_BUCKET_NAME = process.env.GCS_BUCKET_NAME!;
