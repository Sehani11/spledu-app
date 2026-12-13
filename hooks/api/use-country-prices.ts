"use client";

import { useQuery } from "@tanstack/react-query";

/** Detects the visitor's country via IP headers on the server. Cached indefinitely per session. */
export function useUserCountry() {
  return useQuery({
    queryKey: ["user-country"],
    queryFn: async (): Promise<string | null> => {
      const res = await fetch("/api/v1/geo");
      if (!res.ok) return null;
      const json = await res.json();
      return (json.data?.country as string | null) ?? null;
    },
    retry: false,
  });
}

export interface CountryPriceEntry {
  price: number;
  currency: string;
}

export type CountryPriceMap = Record<string, CountryPriceEntry>;

/** Returns country-specific prices per delivery type for a programme, or null if none configured. */
export function useProgrammeCountryPrices(
  programmeId: string | null | undefined,
  country: string | null | undefined,
) {
  return useQuery({
    queryKey: ["programme-country-prices", programmeId, country],
    queryFn: async (): Promise<CountryPriceMap | null> => {
      const res = await fetch(
        `/api/v1/programmes/${programmeId}/country-prices?country=${country}`,
      );
      if (!res.ok) return null;
      const json = await res.json();
      const prices = json.data as Array<{
        deliveryType: string;
        price: number;
        currency: string;
      }>;
      if (!prices?.length) return null;
      return Object.fromEntries(
        prices.map((p) => [p.deliveryType, { price: p.price, currency: p.currency }]),
      );
    },
    enabled: !!programmeId && !!country,
  });
}

export function formatRegionalPrice(price: number, currency: string): string {
  if (currency === "GBP") return `£${price.toFixed(2)}`;
  if (currency === "LKR") return `LKR ${price.toLocaleString()}`;
  return `${currency} ${price.toFixed(2)}`;
}
