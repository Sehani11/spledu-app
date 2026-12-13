/**
 * Formats a payment/refund amount with its currency.
 *
 * GBP renders with the £ symbol; every other currency (e.g. LKR) is prefixed
 * with its ISO code. Always two decimal places — GBP and LKR are both
 * two-decimal currencies.
 *
 * Use this anywhere a stored Payment/Refund amount is shown so the symbol
 * tracks the record's currency instead of being hardcoded.
 */
export function formatCurrency(
  amount: number,
  currency: string | null | undefined
): string {
  const value = amount.toFixed(2);
  const code = (currency ?? "GBP").toUpperCase();
  return code === "GBP" ? `£${value}` : `${code} ${value}`;
}
