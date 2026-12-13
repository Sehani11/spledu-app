import { describe, expect, it } from "vitest";
import {
  validateImageFile,
  validatePaymentProofFile,
} from "@/services/storage.service";

const MB = 1024 * 1024;

describe("validateImageFile", () => {
  it("accepts allowed image types within the size limit", () => {
    for (const type of ["image/jpeg", "image/png", "image/gif", "image/webp"]) {
      expect(validateImageFile(type, 2 * MB)).toEqual({ valid: true });
    }
  });

  it("rejects disallowed types", () => {
    const res = validateImageFile("application/pdf", 1 * MB);
    expect(res.valid).toBe(false);
    if (!res.valid) expect(res.error).toMatch(/Invalid file type/);
  });

  it("rejects files over 10MB", () => {
    const res = validateImageFile("image/png", 11 * MB);
    expect(res.valid).toBe(false);
    if (!res.valid) expect(res.error).toMatch(/File too large/);
  });

  it("accepts a file exactly at the 10MB boundary", () => {
    expect(validateImageFile("image/png", 10 * MB)).toEqual({ valid: true });
  });
});

describe("validatePaymentProofFile", () => {
  it("accepts JPEG, PNG and PDF", () => {
    for (const type of ["image/jpeg", "image/png", "application/pdf"]) {
      expect(validatePaymentProofFile(type, 1 * MB)).toEqual({ valid: true });
    }
  });

  it("rejects types that are valid images but not allowed as proof (e.g. gif/webp)", () => {
    expect(validatePaymentProofFile("image/gif", 1 * MB).valid).toBe(false);
    expect(validatePaymentProofFile("image/webp", 1 * MB).valid).toBe(false);
  });

  it("rejects oversized proofs", () => {
    expect(validatePaymentProofFile("application/pdf", 11 * MB).valid).toBe(false);
  });

  it("rejects content whose magic bytes contradict the declared type", () => {
    // Declared PNG but bytes are a JPEG header
    const fakePng = Buffer.from([0xff, 0xd8, 0xff, 0x00]);
    const res = validatePaymentProofFile("image/png", 1 * MB, fakePng);
    expect(res.valid).toBe(false);
    if (!res.valid) expect(res.error).toMatch(/does not match/);
  });

  it("accepts content whose magic bytes match the declared type", () => {
    const realPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]);
    expect(validatePaymentProofFile("image/png", 1 * MB, realPng)).toEqual({ valid: true });

    const realJpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0]);
    expect(validatePaymentProofFile("image/jpeg", 1 * MB, realJpeg)).toEqual({ valid: true });
  });

  it("skips magic-byte check for PDFs (no signature configured) and short buffers", () => {
    // PDF has no MAGIC_BYTES entry → content check is skipped
    expect(validatePaymentProofFile("application/pdf", 1 * MB, Buffer.from("%PDF")).valid).toBe(true);
    // Buffer shorter than 4 bytes → skipped
    expect(validatePaymentProofFile("image/png", 1 * MB, Buffer.from([0x89])).valid).toBe(true);
  });
});
