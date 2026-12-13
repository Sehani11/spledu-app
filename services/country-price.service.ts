import { prisma } from "@/lib/prisma";
import type { ProgrammeCountryPrice } from "@/lib/generated/prisma/client";

export async function getCountryPricesForProgramme(
  programmeId: string,
  country?: string
): Promise<ProgrammeCountryPrice[]> {
  return prisma.programmeCountryPrice.findMany({
    where: {
      programmeId,
      ...(country ? { country } : {}),
    },
  });
}

export async function upsertCountryPrice(data: {
  programmeId: string;
  country: string;
  deliveryType: string;
  price: number;
  currency?: string;
}): Promise<ProgrammeCountryPrice> {
  return prisma.programmeCountryPrice.upsert({
    where: {
      programmeId_country_deliveryType: {
        programmeId: data.programmeId,
        country: data.country,
        deliveryType: data.deliveryType,
      },
    },
    update: {
      price: data.price,
      currency: data.currency ?? "LKR",
    },
    create: {
      programmeId: data.programmeId,
      country: data.country,
      deliveryType: data.deliveryType,
      price: data.price,
      currency: data.currency ?? "LKR",
    },
  });
}

export async function deleteCountryPrice(
  programmeId: string,
  country: string,
  deliveryType: string
): Promise<void> {
  await prisma.programmeCountryPrice.deleteMany({
    where: { programmeId, country, deliveryType },
  });
}

/** Returns a map of deliveryType → { price, currency } for the given country, or null if none configured */
export async function getCountryPriceMap(
  programmeId: string,
  country: string
): Promise<Record<string, { price: number; currency: string }> | null> {
  const prices = await prisma.programmeCountryPrice.findMany({
    where: { programmeId, country },
  });
  if (prices.length === 0) return null;
  return Object.fromEntries(
    prices.map((p) => [p.deliveryType, { price: p.price, currency: p.currency }])
  );
}
