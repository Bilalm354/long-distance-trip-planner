import type { Currency } from "@/lib/types";

export const GBP_TO_EUR_RATE = 1.18;

export function convertFromGbp(amountGbp: number, currency: Currency): number {
  if (currency === "GBP") return Math.round(amountGbp);
  return Math.round(amountGbp * GBP_TO_EUR_RATE);
}

export function formatMoney(amountGbp: number, currency: Currency): string {
  const value = convertFromGbp(amountGbp, currency);
  const symbol = currency === "GBP" ? "£" : "€";
  return `${symbol}${value.toLocaleString("en-GB")}`;
}

export function getCurrencySymbol(currency: Currency): string {
  return currency === "GBP" ? "£" : "€";
}
