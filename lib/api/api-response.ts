import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import type { ErrorCode } from "./error-codes";

export type RouteHandler = (
  request: NextRequest,
  context: { params: Promise<Record<string, string>> }
) => Promise<Response>;

export function successResponse<T>(data: T, status: number = 200): NextResponse {
  return NextResponse.json({ data }, { status });
}

export function errorResponse(
  code: ErrorCode,
  message: string,
  userMessage: string,
  status: number
): NextResponse {
  return NextResponse.json(
    {
      error: {
        code,
        message,
        userMessage,
        status,
      },
    },
    { status }
  );
}
