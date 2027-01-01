export interface HomeLoanInput {
  principal: number;
  annualRatePct: number;
  years: number;
  extraMonthlyPayment?: number;
}

export interface LoanYearRow {
  year: number;
  principalPaid: number;
  interestPaid: number;
  endingBalance: number;
}

export interface HomeLoanResult {
  monthlyPayment: number; // required base PMT
  totalMonthsBase: number;
  totalInterestBase: number;
  totalMonthsWithExtra: number;
  totalInterestWithExtra: number;
  interestSaved: number;
  monthsSaved: number;
  yearlySchedule: LoanYearRow[];
}

export function calculateHomeLoan(input: HomeLoanInput): HomeLoanResult {
  const principal = Math.max(0, input.principal || 0);
  const annualRate = Math.max(0, input.annualRatePct || 0);
  const totalMonthsBase = Math.max(1, Math.round((input.years || 1) * 12));
  const extra = Math.max(0, input.extraMonthlyPayment || 0);
  const r = annualRate / 100 / 12;

  let monthlyPayment = 0;
  if (principal > 0) {
    if (r === 0) {
      monthlyPayment = principal / totalMonthsBase;
    } else {
      const factor = Math.pow(1 + r, totalMonthsBase);
      monthlyPayment = (principal * r * factor) / (factor - 1);
    }
  }

  const totalInterestBase = Math.max(0, monthlyPayment * totalMonthsBase - principal);

  // Simulate schedule with optional extra monthly payment
  let balance = principal;
  let totalInterestWithExtra = 0;
  let month = 0;
  const maxMonths = totalMonthsBase + 1;
  const yearlyMap = new Map<number, LoanYearRow>();

  while (balance > 0.01 && month < maxMonths) {
    month++;
    const interest = balance * r;
    const plannedPayment = monthlyPayment + extra;
    let principalPortion = plannedPayment - interest;
    if (principalPortion > balance) {
      principalPortion = balance;
    }
    if (principalPortion <= 0) break;

    balance -= principalPortion;
    totalInterestWithExtra += interest;

    const yearIdx = Math.ceil(month / 12);
    const existing = yearlyMap.get(yearIdx) ?? {
      year: yearIdx,
      principalPaid: 0,
      interestPaid: 0,
      endingBalance: 0,
    };
    existing.principalPaid += principalPortion;
    existing.interestPaid += interest;
    existing.endingBalance = Math.max(0, balance);
    yearlyMap.set(yearIdx, existing);
  }

  const totalMonthsWithExtra = principal > 0 ? month : 0;
  const interestSaved = Math.max(0, totalInterestBase - totalInterestWithExtra);
  const monthsSaved = Math.max(0, totalMonthsBase - totalMonthsWithExtra);

  return {
    monthlyPayment,
    totalMonthsBase,
    totalInterestBase,
    totalMonthsWithExtra,
    totalInterestWithExtra,
    interestSaved,
    monthsSaved,
    yearlySchedule: Array.from(yearlyMap.values()),
  };
}

export interface FlatRateLoanInput {
  price: number;
  downPayment: number;
  flatAnnualRatePct: number;
  months: number;
  includeVat7?: boolean;
}

export interface FlatRateLoanResult {
  financedAmount: number;
  totalInterest: number;
  totalPayableBeforeVat: number;
  monthlyBeforeVat: number;
  monthlyVat: number;
  monthlyPayment: number;
  equivalentEirPct: number;
}

// Binary search for monthly effective rate (IRR) of a flat-rate loan
function solveEffectiveAnnualRate(financed: number, monthlyBase: number, months: number): number {
  if (financed <= 0 || monthlyBase <= 0 || months <= 0) return 0;
  if (monthlyBase * months <= financed) return 0;

  let lo = 0;
  let hi = 0.2; // 20% per month upper bound
  const pv = (rate: number) => {
    if (rate === 0) return monthlyBase * months;
    return monthlyBase * ((1 - Math.pow(1 + rate, -months)) / rate);
  };

  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (pv(mid) > financed) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  const monthlyRate = (lo + hi) / 2;
  return monthlyRate * 12 * 100; // Nominal APR / standard Thai bank EIR quote
}

export function calculateFlatRateLoan(input: FlatRateLoanInput): FlatRateLoanResult {
  const price = Math.max(0, input.price || 0);
  const down = Math.min(price, Math.max(0, input.downPayment || 0));
  const financedAmount = Math.max(0, price - down);
  const flatRate = Math.max(0, input.flatAnnualRatePct || 0);
  const months = Math.max(1, Math.round(input.months || 12));
  const years = months / 12;

  const totalInterest = financedAmount * (flatRate / 100) * years;
  const totalPayableBeforeVat = financedAmount + totalInterest;
  const monthlyBeforeVat = totalPayableBeforeVat / months;
  const monthlyVat = input.includeVat7 ? monthlyBeforeVat * 0.07 : 0;
  const monthlyPayment = monthlyBeforeVat + monthlyVat;
  const equivalentEirPct = solveEffectiveAnnualRate(financedAmount, monthlyBeforeVat, months);

  return {
    financedAmount,
    totalInterest,
    totalPayableBeforeVat,
    monthlyBeforeVat,
    monthlyVat,
    monthlyPayment,
    equivalentEirPct,
  };
}
