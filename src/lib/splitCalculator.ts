import type { ActualTripCosts } from "@/lib/types";

export interface SplitTransfer {
  fromName: string;
  toName: string;
  amount: number;
}

export interface SplitSummary {
  totalSpent: number;
  equalShare: number;
  paidByTraveler: Array<{
    id: string;
    name: string;
    paid: number;
    netBalance: number; // positive = owed money, negative = owes money
  }>;
  transfers: SplitTransfer[];
}

function parseCost(raw: string | undefined): number {
  if (!raw) return 0;
  const cleaned = raw.replace(/[^0-9.]/g, "");
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return num;
}

export function calculateCoupleSplit(
  travelers: Array<{ id: string; name: string }>,
  actualCosts: ActualTripCosts
): SplitSummary {
  if (travelers.length === 0) {
    return {
      totalSpent: 0,
      equalShare: 0,
      paidByTraveler: [],
      transfers: [],
    };
  }

  const hotelAmount = parseCost(actualCosts.hotel);
  const hotelPayerId = actualCosts.hotelPaidByTravelerId || travelers[0].id;

  const paidRows = travelers.map((t) => {
    const flightAmt = parseCost(actualCosts.flightByTraveler[t.id]);
    const hotelAmt = t.id === hotelPayerId ? hotelAmount : 0;
    return {
      id: t.id,
      name: t.name || "Traveler",
      paid: Math.round((flightAmt + hotelAmt) * 100) / 100,
    };
  });

  const totalSpent =
    Math.round(paidRows.reduce((sum, r) => sum + r.paid, 0) * 100) / 100;
  const equalShare =
    Math.round((totalSpent / travelers.length) * 100) / 100;

  const balances = paidRows.map((r) => ({
    ...r,
    netBalance: Math.round((r.paid - equalShare) * 100) / 100,
  }));

  // Greedy multi-traveler settlement (handles 2, 3, or 4 travelers cleanly)
  const debtors = balances
    .filter((b) => b.netBalance < -0.5)
    .map((b) => ({ name: b.name, owes: -b.netBalance }));
  const creditors = balances
    .filter((b) => b.netBalance > 0.5)
    .map((b) => ({ name: b.name, owed: b.netBalance }));

  const transfers: SplitTransfer[] = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const d = debtors[i];
    const c = creditors[j];
    const amount = Math.round(Math.min(d.owes, c.owed));
    if (amount >= 1) {
      transfers.push({
        fromName: d.name,
        toName: c.name,
        amount,
      });
    }
    const settled = Math.min(d.owes, c.owed);
    d.owes -= settled;
    c.owed -= settled;
    if (d.owes < 0.5) i++;
    if (c.owed < 0.5) j++;
  }

  return {
    totalSpent: Math.round(totalSpent),
    equalShare: Math.round(equalShare),
    paidByTraveler: balances,
    transfers,
  };
}
