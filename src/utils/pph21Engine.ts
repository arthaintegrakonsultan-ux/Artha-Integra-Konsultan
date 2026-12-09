import { PayrollEmployeeRecord, PtkpStatus, TerCategory } from '../types/accounting';

export const PTKP_ANNUAL_AMOUNTS: Record<PtkpStatus, number> = {
  'TK/0': 54_000_000,
  'TK/1': 58_500_000,
  'TK/2': 63_000_000,
  'TK/3': 67_500_000,
  'K/0': 58_500_000,
  'K/1': 63_000_000,
  'K/2': 67_500_000,
  'K/3': 72_000_000,
};

export function getTerCategory(ptkp: PtkpStatus): TerCategory {
  if (ptkp === 'TK/0' || ptkp === 'TK/1' || ptkp === 'K/0') return 'A';
  if (ptkp === 'K/3') return 'C';
  return 'B';
}

interface TerBracket {
  maxGross: number; // inclusive upper bound in IDR; Infinity for top tier
  ratePercent: number;
}

// Lampiran PP 58 Tahun 2023 & PMK 168/2023 — Kategori A (TK/0, TK/1, K/0)
const TER_TABLE_A: TerBracket[] = [
  { maxGross: 5_400_000, ratePercent: 0 },
  { maxGross: 5_650_000, ratePercent: 0.25 },
  { maxGross: 5_950_000, ratePercent: 0.5 },
  { maxGross: 6_300_000, ratePercent: 0.75 },
  { maxGross: 6_750_000, ratePercent: 1 },
  { maxGross: 7_500_000, ratePercent: 1.25 },
  { maxGross: 8_550_000, ratePercent: 1.5 },
  { maxGross: 9_650_000, ratePercent: 1.75 },
  { maxGross: 10_050_000, ratePercent: 2 },
  { maxGross: 10_350_000, ratePercent: 2.25 },
  { maxGross: 10_700_000, ratePercent: 2.5 },
  { maxGross: 11_050_000, ratePercent: 3 },
  { maxGross: 11_600_000, ratePercent: 3.5 },
  { maxGross: 12_500_000, ratePercent: 4 },
  { maxGross: 13_750_000, ratePercent: 5 },
  { maxGross: 15_100_000, ratePercent: 6 },
  { maxGross: 16_950_000, ratePercent: 7 },
  { maxGross: 19_750_000, ratePercent: 8 },
  { maxGross: 24_150_000, ratePercent: 9 },
  { maxGross: 26_450_000, ratePercent: 10 },
  { maxGross: 28_000_000, ratePercent: 11 },
  { maxGross: 30_050_000, ratePercent: 12 },
  { maxGross: 32_400_000, ratePercent: 13 },
  { maxGross: 35_400_000, ratePercent: 14 },
  { maxGross: 39_100_000, ratePercent: 15 },
  { maxGross: 43_850_000, ratePercent: 16 },
  { maxGross: 47_800_000, ratePercent: 17 },
  { maxGross: 51_400_000, ratePercent: 18 },
  { maxGross: 56_300_000, ratePercent: 19 },
  { maxGross: 62_200_000, ratePercent: 20 },
  { maxGross: 68_600_000, ratePercent: 21 },
  { maxGross: 77_500_000, ratePercent: 22 },
  { maxGross: 89_000_000, ratePercent: 23 },
  { maxGross: 103_000_000, ratePercent: 24 },
  { maxGross: 125_000_000, ratePercent: 25 },
  { maxGross: 157_000_000, ratePercent: 26 },
  { maxGross: 206_000_000, ratePercent: 27 },
  { maxGross: 337_000_000, ratePercent: 28 },
  { maxGross: 454_000_000, ratePercent: 29 },
  { maxGross: 550_000_000, ratePercent: 30 },
  { maxGross: 695_000_000, ratePercent: 31 },
  { maxGross: 910_000_000, ratePercent: 32 },
  { maxGross: 1_400_000_000, ratePercent: 33 },
  { maxGross: Number.POSITIVE_INFINITY, ratePercent: 34 },
];

// Lampiran PP 58 Tahun 2023 & PMK 168/2023 — Kategori B (TK/2, TK/3, K/1, K/2)
const TER_TABLE_B: TerBracket[] = [
  { maxGross: 6_200_000, ratePercent: 0 },
  { maxGross: 6_500_000, ratePercent: 0.25 },
  { maxGross: 6_850_000, ratePercent: 0.5 },
  { maxGross: 7_300_000, ratePercent: 0.75 },
  { maxGross: 9_200_000, ratePercent: 1 },
  { maxGross: 10_750_000, ratePercent: 1.5 },
  { maxGross: 11_250_000, ratePercent: 2 },
  { maxGross: 11_600_000, ratePercent: 2.5 },
  { maxGross: 12_600_000, ratePercent: 3 },
  { maxGross: 13_600_000, ratePercent: 4 },
  { maxGross: 14_950_000, ratePercent: 5 },
  { maxGross: 16_400_000, ratePercent: 6 },
  { maxGross: 18_450_000, ratePercent: 7 },
  { maxGross: 21_850_000, ratePercent: 8 },
  { maxGross: 26_000_000, ratePercent: 9 },
  { maxGross: 27_700_000, ratePercent: 10 },
  { maxGross: 29_350_000, ratePercent: 11 },
  { maxGross: 31_450_000, ratePercent: 12 },
  { maxGross: 33_950_000, ratePercent: 13 },
  { maxGross: 37_100_000, ratePercent: 14 },
  { maxGross: 41_100_000, ratePercent: 15 },
  { maxGross: 45_800_000, ratePercent: 16 },
  { maxGross: 49_500_000, ratePercent: 17 },
  { maxGross: 53_800_000, ratePercent: 18 },
  { maxGross: 58_500_000, ratePercent: 19 },
  { maxGross: 64_000_000, ratePercent: 20 },
  { maxGross: 71_000_000, ratePercent: 21 },
  { maxGross: 80_000_000, ratePercent: 22 },
  { maxGross: 93_000_000, ratePercent: 23 },
  { maxGross: 109_000_000, ratePercent: 24 },
  { maxGross: 129_000_000, ratePercent: 25 },
  { maxGross: 163_000_000, ratePercent: 26 },
  { maxGross: 211_000_000, ratePercent: 27 },
  { maxGross: 374_000_000, ratePercent: 28 },
  { maxGross: 459_000_000, ratePercent: 29 },
  { maxGross: 555_000_000, ratePercent: 30 },
  { maxGross: 704_000_000, ratePercent: 31 },
  { maxGross: 957_000_000, ratePercent: 32 },
  { maxGross: 1_405_000_000, ratePercent: 33 },
  { maxGross: Number.POSITIVE_INFINITY, ratePercent: 34 },
];

// Lampiran PP 58 Tahun 2023 & PMK 168/2023 — Kategori C (K/3)
const TER_TABLE_C: TerBracket[] = [
  { maxGross: 6_600_000, ratePercent: 0 },
  { maxGross: 6_950_000, ratePercent: 0.25 },
  { maxGross: 7_350_000, ratePercent: 0.5 },
  { maxGross: 7_800_000, ratePercent: 0.75 },
  { maxGross: 8_850_000, ratePercent: 1 },
  { maxGross: 9_800_000, ratePercent: 1.25 },
  { maxGross: 10_950_000, ratePercent: 1.5 },
  { maxGross: 11_200_000, ratePercent: 1.75 },
  { maxGross: 12_050_000, ratePercent: 2 },
  { maxGross: 12_950_000, ratePercent: 3 },
  { maxGross: 14_150_000, ratePercent: 4 },
  { maxGross: 15_550_000, ratePercent: 5 },
  { maxGross: 17_050_000, ratePercent: 6 },
  { maxGross: 19_500_000, ratePercent: 7 },
  { maxGross: 22_700_000, ratePercent: 8 },
  { maxGross: 26_600_000, ratePercent: 9 },
  { maxGross: 28_100_000, ratePercent: 10 },
  { maxGross: 30_100_000, ratePercent: 11 },
  { maxGross: 32_600_000, ratePercent: 12 },
  { maxGross: 35_400_000, ratePercent: 13 },
  { maxGross: 38_900_000, ratePercent: 14 },
  { maxGross: 43_000_000, ratePercent: 15 },
  { maxGross: 47_400_000, ratePercent: 16 },
  { maxGross: 51_200_000, ratePercent: 17 },
  { maxGross: 55_800_000, ratePercent: 18 },
  { maxGross: 60_400_000, ratePercent: 19 },
  { maxGross: 66_700_000, ratePercent: 20 },
  { maxGross: 74_500_000, ratePercent: 21 },
  { maxGross: 83_200_000, ratePercent: 22 },
  { maxGross: 95_600_000, ratePercent: 23 },
  { maxGross: 110_500_000, ratePercent: 24 },
  { maxGross: 134_000_000, ratePercent: 25 },
  { maxGross: 169_000_000, ratePercent: 26 },
  { maxGross: 221_000_000, ratePercent: 27 },
  { maxGross: 390_000_000, ratePercent: 28 },
  { maxGross: 463_000_000, ratePercent: 29 },
  { maxGross: 561_000_000, ratePercent: 30 },
  { maxGross: 709_000_000, ratePercent: 31 },
  { maxGross: 965_000_000, ratePercent: 32 },
  { maxGross: 1_419_000_000, ratePercent: 33 },
  { maxGross: Number.POSITIVE_INFINITY, ratePercent: 34 },
];

export function lookupTerRatePercent(category: TerCategory, monthlyGross: number): number {
  if (monthlyGross <= 0) return 0;
  const table =
    category === 'A' ? TER_TABLE_A : category === 'B' ? TER_TABLE_B : TER_TABLE_C;
  const match = table.find((b) => monthlyGross <= b.maxGross);
  return match ? match.ratePercent : 34;
}

export function computeMonthlyPayrollTax(params: {
  ptkpStatus: PtkpStatus;
  basicSalary: number;
  allowances: number;
  overtime: number;
  bonusOrThr: number;
  bpjsCompanyAllowance: number;
  bpjsEmployeeDeduction: number;
}) {
  const cashGross =
    Math.max(0, params.basicSalary) +
    Math.max(0, params.allowances) +
    Math.max(0, params.overtime) +
    Math.max(0, params.bonusOrThr);
  const grossTaxableIncome = cashGross + Math.max(0, params.bpjsCompanyAllowance);
  const terCategory = getTerCategory(params.ptkpStatus);
  const terRatePercent = lookupTerRatePercent(terCategory, grossTaxableIncome);
  const pph21Amount = Math.round((grossTaxableIncome * terRatePercent) / 100);
  const netTakeHomePay = Math.max(
    0,
    cashGross - pph21Amount - Math.max(0, params.bpjsEmployeeDeduction)
  );

  return {
    cashGross,
    grossTaxableIncome,
    terCategory,
    terRatePercent,
    pph21Amount,
    netTakeHomePay,
  };
}

export function computePasal17AnnualTax(pkpRounded: number): number {
  if (pkpRounded <= 0) return 0;
  let remaining = pkpRounded;
  let tax = 0;

  const layers: { limit: number; rate: number }[] = [
    { limit: 60_000_000, rate: 0.05 },
    { limit: 190_000_000, rate: 0.15 }, // 60jt - 250jt
    { limit: 250_000_000, rate: 0.25 }, // 250jt - 500jt
    { limit: 4_500_000_000, rate: 0.30 }, // 500jt - 5M
    { limit: Number.POSITIVE_INFINITY, rate: 0.35 }, // > 5M
  ];

  for (const layer of layers) {
    if (remaining <= 0) break;
    const chunk = Math.min(remaining, layer.limit);
    tax += chunk * layer.rate;
    remaining -= chunk;
  }

  return Math.round(tax);
}

export interface AnnualPph21Summary {
  employeeName: string;
  nikOrNpwp: string;
  ptkpStatus: PtkpStatus;
  monthsWorked: number;
  annualGross: number;
  biayaJabatan: number;
  annualEmployeeBpjs: number;
  annualNetIncome: number;
  ptkpAmount: number;
  pkpRounded: number;
  annualPph21Pasal17: number;
  paidTerJanNovOrPosted: number;
  decemberAdjustmentOrDiff: number;
}

export function summarizeAnnualPph21ByEmployee(
  records: PayrollEmployeeRecord[],
  assumedMonthsIfSingleMonth = 12
): AnnualPph21Summary[] {
  const byEmployee = new Map<string, PayrollEmployeeRecord[]>();
  for (const r of records) {
    const key = `${r.employeeName.trim().toLowerCase()}__${r.nikOrNpwp.trim().toLowerCase()}`;
    const list = byEmployee.get(key) || [];
    list.push(r);
    byEmployee.set(key, list);
  }

  const summaries: AnnualPph21Summary[] = [];
  for (const list of byEmployee.values()) {
    const sorted = [...list].sort((a, b) => a.periodMonth.localeCompare(b.periodMonth));
    const latest = sorted[sorted.length - 1];
    const uniqueMonths = new Set(sorted.map((x) => x.periodMonth)).size;
    // If only 1 month is entered, provide full-year annualized projection; if multiple months, use actual entries
    const projectionMultiplier = uniqueMonths === 1 ? assumedMonthsIfSingleMonth : 1;
    const monthsWorked = uniqueMonths === 1 ? assumedMonthsIfSingleMonth : uniqueMonths;

    const rawGross = sorted.reduce((s, x) => s + x.grossTaxableIncome, 0);
    const rawBpjsEmp = sorted.reduce((s, x) => s + x.bpjsEmployeeDeduction, 0);
    const rawTerPaid = sorted.reduce((s, x) => s + x.pph21Amount, 0);

    const annualGross = rawGross * projectionMultiplier;
    const biayaJabatan = Math.min(6_000_000, Math.round(annualGross * 0.05));
    const annualEmployeeBpjs = rawBpjsEmp * projectionMultiplier;
    const annualNetIncome = Math.max(0, annualGross - biayaJabatan - annualEmployeeBpjs);
    const ptkpAmount = PTKP_ANNUAL_AMOUNTS[latest.ptkpStatus];
    const rawPkp = Math.max(0, annualNetIncome - ptkpAmount);
    const pkpRounded = Math.floor(rawPkp / 1000) * 1000;
    const annualPph21Pasal17 = computePasal17AnnualTax(pkpRounded);
    const paidProjected =
      uniqueMonths === 1 ? rawTerPaid * (assumedMonthsIfSingleMonth - 1) : rawTerPaid;
    const decemberAdjustmentOrDiff = annualPph21Pasal17 - paidProjected;

    summaries.push({
      employeeName: latest.employeeName,
      nikOrNpwp: latest.nikOrNpwp,
      ptkpStatus: latest.ptkpStatus,
      monthsWorked,
      annualGross,
      biayaJabatan,
      annualEmployeeBpjs,
      annualNetIncome,
      ptkpAmount,
      pkpRounded,
      annualPph21Pasal17,
      paidTerJanNovOrPosted: paidProjected,
      decemberAdjustmentOrDiff,
    });
  }

  return summaries.sort((a, b) => a.employeeName.localeCompare(b.employeeName));
}
