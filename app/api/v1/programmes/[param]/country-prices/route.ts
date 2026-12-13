import { errorResponse, successResponse } from "@/lib/api/api-response";
import { ErrorCode } from "@/lib/api/error-codes";
import { withErrorHandler } from "@/lib/api/with-error-handler";
import { withAuth } from "@/lib/middleware/auth";
import { withRateLimit } from "@/lib/middleware/rate-limiter";
import { PERMISSIONS } from "@/lib/constants/permissions";
import {
  getCountryPricesForProgramme,
  upsertCountryPrice,
  deleteCountryPrice,
} from "@/services/country-price.service";
import { z } from "zod";

const countryPriceSchema = z.object({
  country: z.string().length(2).toUpperCase(),
  deliveryType: z.string().min(1),
  price: z.number().min(0),
  currency: z.string().length(3).toUpperCase().optional(),
});

export const GET = withErrorHandler(
  withRateLimit(async (request, { params }) => {
    const { param: programmeId } = await params;
    const { searchParams } = new URL(request.url);
    const country = searchParams.get("country") || undefined;
    const prices = await getCountryPricesForProgramme(programmeId, country);
    return successResponse(prices);
  })
);

export const POST = withErrorHandler(
  withRateLimit(
    withAuth(
      async (request, { params }) => {
        const { param: programmeId } = await params;
        const body = await request.json();
        const parsed = countryPriceSchema.safeParse(body);

        if (!parsed.success) {
          return errorResponse(
            ErrorCode.VALIDATION_ERROR,
            parsed.error.message,
            "Please check your input and try again.",
            400
          );
        }

        const price = await upsertCountryPrice({ programmeId, ...parsed.data });
        return successResponse(price, 201);
      },
      { permission: PERMISSIONS.PROGRAMME_UPDATE }
    )
  )
);

export const DELETE = withErrorHandler(
  withRateLimit(
    withAuth(
      async (request, { params }) => {
        const { param: programmeId } = await params;
        const { searchParams } = new URL(request.url);
        const country = searchParams.get("country");
        const deliveryType = searchParams.get("deliveryType");

        if (!country || !deliveryType) {
          return errorResponse(
            ErrorCode.VALIDATION_ERROR,
            "country and deliveryType are required",
            "Please provide country and deliveryType query parameters.",
            400
          );
        }

        await deleteCountryPrice(programmeId, country.toUpperCase(), deliveryType);
        return successResponse({ deleted: true });
      },
      { permission: PERMISSIONS.PROGRAMME_UPDATE }
    )
  )
);
