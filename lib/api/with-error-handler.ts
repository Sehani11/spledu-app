import { errorResponse } from "./api-response";
import type { RouteHandler } from "./api-response";
import { ErrorCode } from "./error-codes";

export function withErrorHandler(handler: RouteHandler): RouteHandler {
  return async (request, context) => {
    try {
      return await handler(request, context);
    } catch (error) {
      console.error("API Error:", error);

      // Prisma known error codes
      if (error && typeof error === "object" && "code" in error) {
        const prismaError = error as { code: string; message: string };
        if (prismaError.code === "P2025") {
          return errorResponse(
            ErrorCode.NOT_FOUND,
            "Record not found",
            "The requested resource was not found.",
            404
          );
        }
        if (prismaError.code === "P2002") {
          return errorResponse(
            ErrorCode.CONFLICT,
            "Unique constraint violation",
            "A record with this data already exists.",
            409
          );
        }
      }

      // Zod validation errors
      if (error && typeof error === "object" && "issues" in error) {
        const zodError = error as { issues: Array<{ message: string }> };
        return errorResponse(
          ErrorCode.VALIDATION_ERROR,
          zodError.issues.map((i) => i.message).join(", "),
          "Invalid request data. Please check your input.",
          400
        );
      }

      return errorResponse(
        ErrorCode.INTERNAL_ERROR,
        "An unexpected error occurred",
        "Something went wrong. Please try again later.",
        500
      );
    }
  };
}
