export interface TaxInput {
  monthlySalary: number;
  bonus?: number;
  otherIncome?: number;
  hasSpouseNoIncome?: boolean;
  childrenCount?: number;
  childrenExtra2561?: number; // 2nd+ child born >= B.E. 2561 (+30,000 each)
  parentsCount?: number; // max 4
  ssoMonthly?: number; // actual monthly SSO contribution
  ssoAnnualCap?: number; // 10,500 (875*12 for 2026+) or 9,000 (750*12)
  pvdAnnual?: number; // employee PVD contribution (up to 15% of income)
  lifeInsurance?: number; // max 100,000
  healthInsurance?: number; // max 25,000 (life + health <= 100,000)
  parentsHealthInsurance?: number; // max 15,000
  homeLoanInterest?: number; // max 100,000
  rmf?: number; // up to 30% of income
  pensionInsurance?: number; // up to 15% of income, max 200,000
  thaiEsg?: number; // up to min(30% of income, 300,000)
  otherDeductions?: number; // e.g., Easy E-Receipt, custom
  donationEducation?: number; // 2x, capped at 10% of net after other deductions
  donationGeneral?: number; // 1x, capped at 10% of net after education donation
}

export interface TaxBracketRow {
  label: string;
  min: number;
  max: number | null;
  rate: number;
  taxableAmount: number;
  taxAmount: number;
}

export interface DeductionItem {
  key: string;
  label: string;
  claimed: number;
  allowed: number;
  capNote?: string;
}

export interface TaxResult {
  grossAnnualIncome: number;
  expenseDeduction: number;
  incomeAfterExpense: number;
  deductionBreakdown: DeductionItem[];
  totalAllowancesBeforeDonation: number;
  donationDeduction: number;
  totalAllowances: number;
  netTaxableIncome: number;
  brackets: TaxBracketRow[];
  annualTax: number;
  monthlyWithholdingTax: number;
  effectiveRate: number; // % of gross annual income
  marginalRate: number; // highest bracket % touched
  annualSso: number;
  annualPvd: number;
  netMonthlyTakeHome: number;
}

const TAX_BRACKETS: Array<{ min: number; max: number | null; rate: number; label: string }> = [
  { min: 0, max: 150_000, rate: 0, label: "0 – 150,000" },
  { min: 150_000, max: 300_000, rate: 0.05, label: "150,001 – 300,000" },
  { min: 300_000, max: 500_000, rate: 0.1, label: "300,001 – 500,000" },
  { min: 500_000, max: 750_000, rate: 0.15, label: "500,001 – 750,000" },
  { min: 750_000, max: 1_000_000, rate: 0.2, label: "750,001 – 1,000,000" },
  { min: 1_000_000, max: 2_000_000, rate: 0.25, label: "1,000,001 – 2,000,000" },
  { min: 2_000_000, max: 5_000_000, rate: 0.3, label: "2,000,001 – 5,000,000" },
  { min: 5_000_000, max: null, rate: 0.35, label: "มากกว่า 5,000,000" },
];

function pos(n: number | undefined): number {
  return typeof n === "number" && Number.isFinite(n) && n > 0 ? n : 0;
}

export function calculateThaiTax(input: TaxInput): TaxResult {
  const monthlySalary = pos(input.monthlySalary);
  const bonus = pos(input.bonus);
  const otherIncome = pos(input.otherIncome);
  const grossAnnualIncome = monthlySalary * 12 + bonus + otherIncome;

  // Standard 50% expense deduction capped at 100,000 THB
  const expenseDeduction = Math.min(grossAnnualIncome * 0.5, 100_000);
  const incomeAfterExpense = Math.max(0, grossAnnualIncome - expenseDeduction);

  const personal = 60_000;
  const spouse = input.hasSpouseNoIncome ? 60_000 : 0;

  const childrenCount = Math.floor(pos(input.childrenCount));
  const childrenExtra = Math.floor(pos(input.childrenExtra2561));
  const childrenDeduction = childrenCount * 30_000 + childrenExtra * 30_000;

  const rawParents = Math.floor(pos(input.parentsCount));
  const cappedParents = Math.min(rawParents, 4);
  const parentsDeduction = cappedParents * 30_000;

  const ssoCap = pos(input.ssoAnnualCap) > 0 ? pos(input.ssoAnnualCap) : 10_500;
  const rawSsoAnnual = pos(input.ssoMonthly) * 12;
  const ssoAllowed = Math.min(rawSsoAnnual, ssoCap);

  // Life + Health <= 100,000; Health <= 25,000
  const rawLife = pos(input.lifeInsurance);
  const rawHealth = pos(input.healthInsurance);
  const lifeAllowed = Math.min(rawLife, 100_000);
  const healthAllowed = Math.min(rawHealth, 25_000, Math.max(0, 100_000 - lifeAllowed));

  const rawParentsHealth = pos(input.parentsHealthInsurance);
  const parentsHealthAllowed = Math.min(rawParentsHealth, 15_000);

  const rawHomeLoan = pos(input.homeLoanInterest);
  const homeLoanAllowed = Math.min(rawHomeLoan, 100_000);

  // Retirement group cap: PVD (<=15% income) + RMF (<=30% income) + Pension (<=15% income, <=200k) <= 500,000
  const rawPvd = pos(input.pvdAnnual);
  const pvdByRate = Math.min(rawPvd, grossAnnualIncome * 0.15);
  const rawRmf = pos(input.rmf);
  const rmfByRate = Math.min(rawRmf, grossAnnualIncome * 0.3);
  const rawPension = pos(input.pensionInsurance);
  const pensionByRate = Math.min(rawPension, grossAnnualIncome * 0.15, 200_000);

  const retirementCap = 500_000;
  const pvdAllowed = Math.min(pvdByRate, retirementCap);
  const rmfAllowed = Math.min(rmfByRate, Math.max(0, retirementCap - pvdAllowed));
  const pensionAllowed = Math.min(pensionByRate, Math.max(0, retirementCap - pvdAllowed - rmfAllowed));

  const rawThaiEsg = pos(input.thaiEsg);
  const thaiEsgAllowed = Math.min(rawThaiEsg, grossAnnualIncome * 0.3, 300_000);

  const otherDeductions = pos(input.otherDeductions);

  const deductionBreakdown: DeductionItem[] = [
    { key: "personal", label: "ลดหย่อนส่วนตัว", claimed: personal, allowed: personal },
  ];
  if (spouse > 0) {
    deductionBreakdown.push({ key: "spouse", label: "คู่สมรสไม่มีรายได้", claimed: spouse, allowed: spouse });
  }
  if (childrenDeduction > 0) {
    deductionBreakdown.push({ key: "children", label: "บุตร", claimed: childrenDeduction, allowed: childrenDeduction });
  }
  if (parentsDeduction > 0) {
    deductionBreakdown.push({
      key: "parents",
      label: `อุปการะบิดามารดา (${cappedParents} คน)`,
      claimed: rawParents * 30_000,
      allowed: parentsDeduction,
      capNote: rawParents > 4 ? "สูงสุด 4 คน (120,000)" : undefined,
    });
  }
  if (rawSsoAnnual > 0) {
    deductionBreakdown.push({
      key: "sso",
      label: "ประกันสังคม",
      claimed: rawSsoAnnual,
      allowed: ssoAllowed,
      capNote: rawSsoAnnual > ssoCap ? `เพดาน ${ssoCap.toLocaleString("th-TH")}` : undefined,
    });
  }
  if (rawLife > 0) {
    deductionBreakdown.push({
      key: "life",
      label: "ประกันชีวิต",
      claimed: rawLife,
      allowed: lifeAllowed,
      capNote: rawLife > 100_000 ? "เพดาน 100,000" : undefined,
    });
  }
  if (rawHealth > 0) {
    deductionBreakdown.push({
      key: "health",
      label: "ประกันสุขภาพตนเอง",
      claimed: rawHealth,
      allowed: healthAllowed,
      capNote: rawHealth > healthAllowed ? "เพดาน 25,000 และรวมชีวิต ≤ 100,000" : undefined,
    });
  }
  if (rawParentsHealth > 0) {
    deductionBreakdown.push({
      key: "parentsHealth",
      label: "ประกันสุขภาพพ่อแม่",
      claimed: rawParentsHealth,
      allowed: parentsHealthAllowed,
      capNote: rawParentsHealth > 15_000 ? "เพดาน 15,000" : undefined,
    });
  }
  if (rawHomeLoan > 0) {
    deductionBreakdown.push({
      key: "homeLoan",
      label: "ดอกเบี้ยบ้าน",
      claimed: rawHomeLoan,
      allowed: homeLoanAllowed,
      capNote: rawHomeLoan > 100_000 ? "เพดาน 100,000" : undefined,
    });
  }
  if (rawPvd > 0) {
    deductionBreakdown.push({
      key: "pvd",
      label: "กองทุนสำรองเลี้ยงชีพ (PVD)",
      claimed: rawPvd,
      allowed: pvdAllowed,
      capNote: rawPvd > pvdAllowed ? "เพดาน 15% และกลุ่มเกษียณรวม ≤ 500,000" : undefined,
    });
  }
  if (rawRmf > 0) {
    deductionBreakdown.push({
      key: "rmf",
      label: "RMF",
      claimed: rawRmf,
      allowed: rmfAllowed,
      capNote: rawRmf > rmfAllowed ? "เพดาน 30% และกลุ่มเกษียณรวม ≤ 500,000" : undefined,
    });
  }
  if (rawPension > 0) {
    deductionBreakdown.push({
      key: "pension",
      label: "ประกันบำนาญ",
      claimed: rawPension,
      allowed: pensionAllowed,
      capNote: rawPension > pensionAllowed ? "เพดาน 15% สูงสุด 200k และกลุ่มเกษียณรวม ≤ 500k" : undefined,
    });
  }
  if (rawThaiEsg > 0) {
    deductionBreakdown.push({
      key: "thaiEsg",
      label: "ThaiESG",
      claimed: rawThaiEsg,
      allowed: thaiEsgAllowed,
      capNote: rawThaiEsg > thaiEsgAllowed ? "เพดาน 30% สูงสุด 300,000" : undefined,
    });
  }
  if (otherDeductions > 0) {
    deductionBreakdown.push({
      key: "other",
      label: "ลดหย่อนอื่นๆ",
      claimed: otherDeductions,
      allowed: otherDeductions,
    });
  }

  const totalAllowancesBeforeDonation = deductionBreakdown.reduce((acc, item) => acc + item.allowed, 0);
  const netBeforeDonation = Math.max(0, incomeAfterExpense - totalAllowancesBeforeDonation);

  const rawEduDonation = pos(input.donationEducation);
  const eduDonationCap = netBeforeDonation * 0.1;
  const eduDonationAllowed = Math.min(rawEduDonation * 2, eduDonationCap);

  const netAfterEduDonation = Math.max(0, netBeforeDonation - eduDonationAllowed);
  const rawGenDonation = pos(input.donationGeneral);
  const genDonationAllowed = Math.min(rawGenDonation, netAfterEduDonation * 0.1);

  if (rawEduDonation > 0) {
    deductionBreakdown.push({
      key: "donationEdu",
      label: "บริจาคการศึกษา/รพ. (2 เท่า)",
      claimed: rawEduDonation * 2,
      allowed: eduDonationAllowed,
      capNote: rawEduDonation * 2 > eduDonationAllowed ? "ไม่เกิน 10% ของเงินได้สุทธิ" : undefined,
    });
  }
  if (rawGenDonation > 0) {
    deductionBreakdown.push({
      key: "donationGen",
      label: "บริจาคทั่วไป",
      claimed: rawGenDonation,
      allowed: genDonationAllowed,
      capNote: rawGenDonation > genDonationAllowed ? "ไม่เกิน 10% ของเงินได้สุทธิ" : undefined,
    });
  }

  const donationDeduction = eduDonationAllowed + genDonationAllowed;
  const totalAllowances = totalAllowancesBeforeDonation + donationDeduction;
  const netTaxableIncome = Math.max(0, incomeAfterExpense - totalAllowances);

  let annualTax = 0;
  let marginalRate = 0;
  const brackets: TaxBracketRow[] = TAX_BRACKETS.map((b) => {
    const upper = b.max === null ? Infinity : b.max;
    const taxableAmount = Math.max(0, Math.min(netTaxableIncome, upper) - b.min);
    const taxAmount = taxableAmount * b.rate;
    annualTax += taxAmount;
    if (taxableAmount > 0) {
      marginalRate = b.rate * 100;
    }
    return {
      label: b.label,
      min: b.min,
      max: b.max,
      rate: b.rate * 100,
      taxableAmount,
      taxAmount,
    };
  });

  const monthlyWithholdingTax = annualTax / 12;
  const effectiveRate = grossAnnualIncome > 0 ? (annualTax / grossAnnualIncome) * 100 : 0;
  const monthlyPvd = rawPvd / 12;
  const monthlySsoActual = ssoAllowed / 12;
  const netMonthlyTakeHome = Math.max(0, monthlySalary - monthlySsoActual - monthlyPvd - monthlyWithholdingTax);

  return {
    grossAnnualIncome,
    expenseDeduction,
    incomeAfterExpense,
    deductionBreakdown,
    totalAllowancesBeforeDonation,
    donationDeduction,
    totalAllowances,
    netTaxableIncome,
    brackets,
    annualTax,
    monthlyWithholdingTax,
    effectiveRate,
    marginalRate,
    annualSso: ssoAllowed,
    annualPvd: rawPvd,
    netMonthlyTakeHome,
  };
}

export function simulateExtraDeduction(input: TaxInput, extraAmount: number): {
  baseTax: number;
  newTax: number;
  taxSaved: number;
  effectiveDiscountPct: number;
} {
  const base = calculateThaiTax(input);
  const extra = pos(extraAmount);
  const updated = calculateThaiTax({
    ...input,
    otherDeductions: pos(input.otherDeductions) + extra,
  });
  const taxSaved = Math.max(0, base.annualTax - updated.annualTax);
  return {
    baseTax: base.annualTax,
    newTax: updated.annualTax,
    taxSaved,
    effectiveDiscountPct: extra > 0 ? (taxSaved / extra) * 100 : 0,
  };
}
