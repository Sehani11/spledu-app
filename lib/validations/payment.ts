import { z } from "zod";

export const bankDetailsSchema = z.object({
  bankName: z
    .string()
    .min(1, "Bank name is required")
    .max(200, "Bank name must not exceed 200 characters")
    .trim(),
  accountName: z
    .string()
    .min(1, "Account name is required")
    .max(200, "Account name must not exceed 200 characters")
    .trim(),
  accountNumber: z
    .string()
    .min(1, "Account number is required")
    .max(50, "Account number must not exceed 50 characters")
    .trim(),
  sortCode: z
    .string()
    .min(1, "Sort code is required")
    .regex(/^\d{2}-\d{2}-\d{2}$/, "Sort code must be in XX-XX-XX format")
    .trim(),
  instructions: z
    .string()
    .max(2000, "Instructions must not exceed 2000 characters")
    .trim()
    .optional()
    .nullable(),
  country: z
    .string()
    .length(2, "Country code must be 2 characters (ISO 3166-1 alpha-2)")
    .toUpperCase()
    .optional()
    .nullable(),
});

export type BankDetailsFormData = z.infer<typeof bankDetailsSchema>;

export const rejectionReasonSchema = z.object({
  rejectionReason: z
    .string()
    .min(10, "Please provide a detailed reason (at least 10 characters)")
    .max(500, "Rejection reason must not exceed 500 characters")
    .trim(),
});
