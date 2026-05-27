/**
 * IRR (Internal Rate of Return) Calculator
 * Uses Newton-Raphson method to find the IRR of a series of cash flows
 */

interface CashFlow {
  date: Date;
  amount: number;
}

/**
 * Calculate IRR using Newton-Raphson method
 * @param cashFlows Array of {date, amount} objects sorted by date
 * @returns IRR as a decimal (e.g., 0.15 for 15%)
 */
export function calculateIRR(cashFlows: CashFlow[]): number | null {
  if (cashFlows.length < 2) {
    return null; // Need at least 2 cash flows
  }

  // Sort by date
  const sorted = [...cashFlows].sort(
    (a, b) => a.date.getTime() - b.date.getTime()
  );

  // Calculate days from start date for each cash flow
  const startDate = sorted[0].date.getTime();
  const normalizedCashFlows = sorted.map((cf) => ({
    days: (cf.date.getTime() - startDate) / (1000 * 60 * 60 * 24),
    amount: cf.amount,
  }));

  // Use Newton-Raphson to find IRR
  // NPV = sum of (amount / (1 + rate)^(days/365))
  let rate = 0.1; // Initial guess: 10%
  const maxIterations = 100;
  const tolerance = 1e-6;

  for (let i = 0; i < maxIterations; i++) {
    const { npv, dnpv } = calculateNPVAndDerivative(normalizedCashFlows, rate);

    if (Math.abs(npv) < tolerance) {
      return rate;
    }

    if (Math.abs(dnpv) < 1e-10) {
      return null; // Derivative too small, can't continue
    }

    const newRate = rate - npv / dnpv;

    // Prevent rate from going below -99% or above 1000%
    if (newRate < -0.99 || newRate > 10) {
      return null;
    }

    rate = newRate;
  }

  return Math.abs(rate) < tolerance ? 0 : rate;
}

/**
 * Calculate NPV and its derivative for Newton-Raphson method
 */
function calculateNPVAndDerivative(
  normalizedCashFlows: Array<{ days: number; amount: number }>,
  rate: number
): { npv: number; dnpv: number } {
  let npv = 0;
  let dnpv = 0;

  for (const cf of normalizedCashFlows) {
    const years = cf.days / 365;
    const discount = Math.pow(1 + rate, years);

    npv += cf.amount / discount;
    dnpv -= (cf.amount * years) / (discount * (1 + rate));
  }

  return { npv, dnpv };
}

/**
 * Convert annual rate to percentage
 */
export function rateToPercentage(rate: number | null): number | null {
  return rate !== null ? rate * 100 : null;
}

/**
 * Calculate cash flows from portfolio entries
 * Each date gets the net change in portfolio value from previous date
 */
export function extractCashFlows(
  entries: Array<{ entryDate: Date; totalValue: number }>
): CashFlow[] {
  if (entries.length === 0) {
    return [];
  }

  const sorted = [...entries].sort(
    (a, b) => a.entryDate.getTime() - b.entryDate.getTime()
  );

  const cashFlows: CashFlow[] = [];
  let previousValue = 0;

  for (const entry of sorted) {
    const netCashFlow = entry.totalValue - previousValue;
    cashFlows.push({
      date: entry.entryDate,
      amount: netCashFlow,
    });
    previousValue = entry.totalValue;
  }

  return cashFlows;
}
