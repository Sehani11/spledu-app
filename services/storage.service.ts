import { getGCSClient, GCS_BUCKET_NAME } from "@/lib/gcs/client";
import {
  ALLOWED_IMAGE_TYPES,
  ALLOWED_PAYMENT_PROOF_TYPES,
  MAX_FILE_SIZE_BYTES,
} from "@/lib/constants/storage";

// ─── Validation ───────────────────────────────────────────────────────────────

export function validateImageFile(
  mimeType: string,
  sizeBytes: number
): { valid: true } | { valid: false; error: string } {
  if (!ALLOWED_IMAGE_TYPES.includes(mimeType as (typeof ALLOWED_IMAGE_TYPES)[number])) {
    return {
      valid: false,
      error: `Invalid file type: ${mimeType}. Allowed: JPEG, PNG, GIF, WebP.`,
    };
  }
  if (sizeBytes > MAX_FILE_SIZE_BYTES) {
    return {
      valid: false,
      error: `File too large: ${(sizeBytes / 1024 / 1024).toFixed(1)}MB. Maximum: 10MB.`,
    };
  }
  return { valid: true };
}

// Magic bytes for supported image types
const MAGIC_BYTES: Record<string, number[][]> = {
  "image/jpeg": [[0xFF, 0xD8, 0xFF]],
  "image/png": [[0x89, 0x50, 0x4E, 0x47]],
};

export function validatePaymentProofFile(
  mimeType: string,
  sizeBytes: number,
  fileBuffer?: Buffer
): { valid: true } | { valid: false; error: string } {
  if (
    !ALLOWED_PAYMENT_PROOF_TYPES.includes(
      mimeType as (typeof ALLOWED_PAYMENT_PROOF_TYPES)[number]
    )
  ) {
    return {
      valid: false,
      error: `Invalid file type: ${mimeType}. Allowed: JPEG, PNG, PDF.`,
    };
  }
  if (sizeBytes > MAX_FILE_SIZE_BYTES) {
    return {
      valid: false,
      error: `File too large: ${(sizeBytes / 1024 / 1024).toFixed(1)}MB. Maximum: 10MB.`,
    };
  }
  if (fileBuffer && fileBuffer.length >= 4) {
    const signatures = MAGIC_BYTES[mimeType];
    if (signatures) {
      const matches = signatures.some((sig) =>
        sig.every((byte, i) => fileBuffer[i] === byte)
      );
      if (!matches) {
        return {
          valid: false,
          error: "File content does not match the declared file type.",
        };
      }
    }
  }
  return { valid: true };
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Permanent proxy URL — redirects to a fresh GCS signed URL on each request */
function mediaProxyUrl(gcsPath: string): string {
  return `/api/v1/media/${gcsPath}`
}

function mimeToExt(mimeType: string): string {
  const sub = mimeType.split("/")[1];
  return sub === "jpeg" ? "jpg" : sub;
}

// ─── Profile photo (GCS — public) ────────────────────────────────────────────

export async function uploadProfilePhoto(
  userId: string,
  fileBuffer: Buffer,
  mimeType: string
): Promise<{ url: string }> {
  const ext = mimeToExt(mimeType);
  const gcsPath = `avatars/${userId}/avatar.${ext}`;

  const storage = getGCSClient();
  const file = storage.bucket(GCS_BUCKET_NAME).file(gcsPath);

  await file.save(fileBuffer, {
    contentType: mimeType,
    metadata: { cacheControl: "public, max-age=31536000" },
  });

  return { url: mediaProxyUrl(gcsPath) };
}

export async function deleteProfilePhoto(userId: string): Promise<void> {
  const storage = getGCSClient();
  const [files] = await storage
    .bucket(GCS_BUCKET_NAME)
    .getFiles({ prefix: `avatars/${userId}/` });

  await Promise.all(files.map((f) => f.delete({ ignoreNotFound: true })));
}

// ─── Payment proof (GCS — private, signed URLs) ───────────────────────────────

/**
 * Uploads a payment proof to GCS (private).
 * Returns the GCS object path — use generateProofSignedUrl() to display it.
 */
export async function uploadPaymentProof(
  paymentId: string,
  userId: string,
  fileBuffer: Buffer,
  mimeType: string
): Promise<{ gcsPath: string }> {
  const ext = mimeType === "image/png" ? "png" : "jpg";
  const gcsPath = `payments/${userId}/${paymentId}/${Date.now()}.${ext}`;

  const storage = getGCSClient();
  const file = storage.bucket(GCS_BUCKET_NAME).file(gcsPath);

  await file.save(fileBuffer, {
    contentType: mimeType,
    metadata: { cacheControl: "private, no-cache" },
  });

  return { gcsPath };
}

/**
 * Generates a short-lived (1 hour) signed URL for viewing a payment proof.
 */
export async function generateProofSignedUrl(gcsPath: string): Promise<string> {
  const storage = getGCSClient();
  const file = storage.bucket(GCS_BUCKET_NAME).file(gcsPath);

  const [signedUrl] = await file.getSignedUrl({
    action: "read",
    expires: Date.now() + 60 * 60 * 1000,
    version: "v4",
  });

  return signedUrl;
}

// ─── Programme banner (GCS — public) ─────────────────────────────────────────

// ─── Refund proof (GCS — private, signed URLs) ────────────────────────────────

/**
 * Uploads a manual refund proof to GCS (private).
 * Returns the GCS object path.
 */
export async function uploadRefundProof(
  refundId: string,
  paymentId: string,
  fileBuffer: Buffer,
  mimeType: string
): Promise<{ gcsPath: string }> {
  const ext = mimeType === "application/pdf" ? "pdf" : mimeType === "image/png" ? "png" : "jpg";
  const gcsPath = `refunds/${paymentId}/${refundId}/${Date.now()}.${ext}`;

  const storage = getGCSClient();
  const file = storage.bucket(GCS_BUCKET_NAME).file(gcsPath);

  await file.save(fileBuffer, {
    contentType: mimeType,
    metadata: { cacheControl: "private, no-cache" },
  });

  return { gcsPath };
}

// ─── Programme banner (GCS — public) ─────────────────────────────────────────

export async function uploadProgrammeBanner(
  fileBuffer: Buffer,
  mimeType: string,
  originalName: string
): Promise<{ url: string }> {
  const ext = mimeToExt(mimeType);
  const timestamp = Date.now();
  const safeName = originalName.replace(/\.[^.]+$/, "").replace(/[^a-z0-9]/gi, "-").toLowerCase();
  const gcsPath = `banners/programme/${timestamp}-${safeName}.${ext}`;

  const storage = getGCSClient();
  const file = storage.bucket(GCS_BUCKET_NAME).file(gcsPath);

  await file.save(fileBuffer, {
    contentType: mimeType,
    metadata: { cacheControl: "public, max-age=31536000" },
  });

  return { url: mediaProxyUrl(gcsPath) };
}
