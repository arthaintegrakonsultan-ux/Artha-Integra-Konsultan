import {
  Account,
  AccountCategory,
  ClientCompany,
  FixedAsset,
  JournalEntry,
  PphTariffScheme,
  TaxAssetGroup,
} from '../types/accounting';

export interface AccountBalanceRow {
  account: Account;
  openingBalance: number;
  periodDebit: number;
  periodCredit: number;
  endingBalance: number;
  rawNetDebitMinusCredit: number;
}

export interface LedgerEntryRow {
  journalId: string;
  date: string;
  refNumber: string;
  description: string;
  debit: number;
  credit: number;
  runningBalance: number;
}

export interface IncomeStatementData {
  revenues: { account: Account; amount: number }[];
  salesReturns: { account: Account; amount: number }[];
  totalGrossRevenue: number;
  totalSalesReturns: number;
  netRevenue: number;

  cogsItems: { account: Account; amount: number }[];
  totalCogs: number;
  grossProfit: number;

  operatingExpenses: { account: Account; amount: number }[];
  totalOperatingExpenses: number;
  operatingProfit: number;

  otherIncomes: { account: Account; amount: number }[];
  otherExpenses: { account: Account; amount: number }[];
  totalOtherIncome: number;
  totalOtherExpense: number;

  profitBeforeTax: number;
}

export interface BalanceSheetData {
  currentAssets: { account: Account; amount: number }[];
  fixedAssets: { account: Account; amount: number }[];
  accumulatedDepreciation: { account: Account; amount: number }[];
  totalCurrentAssets: number;
  totalFixedAssetsGross: number;
  totalAccumulatedDepreciation: number;
  totalFixedAssetsNet: number;
  totalAssets: number;

  shortTermLiabilities: { account: Account; amount: number }[];
  longTermLiabilities: { account: Account; amount: number }[];
  totalShortTermLiabilities: number;
  totalLongTermLiabilities: number;
  totalLiabilities: number;

  equityAccounts: { account: Account; amount: number }[];
  currentPeriodNetIncome: number;
  totalEquity: number;
  totalLiabilitiesAndEquity: number;
  isBalanced: boolean;
  difference: number;
}

export interface CashFlowData {
  profitBeforeTax: number;
  depreciationAddBack: number;
  changeReceivables: number;
  changeInventory: number;
  changeOtherCurrentAssets: number;
  changePayablesAndTax: number;
  netCashOperating: number;

  changeFixedAssetsGross: number;
  netCashInvesting: number;

  changeLongTermDebt: number;
  changeCapitalAndDrawings: number;
  netCashFinancing: number;

  netCashIncrease: number;
  openingCashAndBank: number;
  endingCashAndBankComputed: number;
  endingCashAndBankLedger: number;
}

export interface EquityChangeData {
  openingPaidInCapital: number;
  openingRetainedEarnings: number;
  periodCapitalInjection: number;
  periodDrawings: number;
  periodNetIncome: number;
  endingTotalEquity: number;
}

export interface Worksheet10Row {
  account: Account;
  tbDebit: number;
  tbCredit: number;
  adjDebit: number;
  adjCredit: number;
  nsdDebit: number;
  nsdCredit: number;
  isDebit: number;
  isCredit: number;
  bsDebit: number;
  bsCredit: number;
}

export interface Worksheet10Data {
  rows: Worksheet10Row[];
  adjustingJournalCount: number;
  totals: {
    tbDebit: number;
    tbCredit: number;
    adjDebit: number;
    adjCredit: number;
    nsdDebit: number;
    nsdCredit: number;
    isDebit: number;
    isCredit: number;
    bsDebit: number;
    bsCredit: number;
  };
  netIncome: number;
  finalBalancedTotals: {
    isDebit: number;
    isCredit: number;
    bsDebit: number;
    bsCredit: number;
  };
  isBalanced: boolean;
}

export interface AssetDepreciationRow {
  asset: FixedAsset;
  commercialAnnual: number;
  commercialMonthly: number;
  taxUsefulLifeYears: number;
  taxAnnual: number;
  taxMonthly: number;
  fiscalDifferenceAnnual: number; // positive = komersial > fiskal (koreksi positif), negative = koreksi negatif
}

export interface PphBadanComputation {
  grossTurnover: number;
  commercialProfitBeforeTax: number;
  assetFiscalDiffIncluded: number;
  totalPositiveAdjustments: number;
  totalNegativeAdjustments: number;
  fiscalNetIncome: number;
  taxableIncomeRounded: number;
  scheme: PphTariffScheme;
  facilityPortion: number;
  nonFacilityPortion: number;
  taxOnFacility: number;
  taxOnNonFacility: number;
  taxBeforeCredits: number;
  ledgerPph22Credit: number;
  ledgerPph23Credit: number;
  ledgerPph25Credit: number;
  effectivePph22Credit: number;
  effectivePph23Credit: number;
  effectivePph25Credit: number;
  totalTaxCredits: number;
  taxPayableOrOverpaid: number;
  effectiveRatePercent: number;
  nominativeEntertainmentTotal: number;
  nominativePromotionTotal: number;
  pph25IrregularIncome: number;
  pph25LossCompensation: number;
  pph25RegularIncomeBasis: number;
  pph25TaxOnRegularBasis: number;
  pph25PriorYearCredits: number;
  pph25AnnualSelfPaidTax: number;
  pph25MonthlyInstallment: number;
}

export interface FiscalLineRow {
  key: string;
  accountCode?: string;
  label: string;
  refCode: string;
  commercial: number;
  positiveAdj: number;
  negativeAdj: number;
  fiscal: number;
  autoRuleType?: 'positif' | 'negatif';
  autoReason?: string;
  isAutoApplied?: boolean;
  isExcluded?: boolean;
  isOverridden?: boolean;
}

export interface FiscalSectionSummary {
  rows: FiscalLineRow[];
  totalCommercial: number;
  totalPositiveAdj: number;
  totalNegativeAdj: number;
  totalFiscal: number;
}

export interface FiscalIncomeSheet {
  sales: FiscalSectionSummary;
  cogs: FiscalSectionSummary;
  grossProfit: {
    commercial: number;
    positiveAdj: number;
    negativeAdj: number;
    fiscal: number;
  };
  opex: FiscalSectionSummary;
  operatingProfit: {
    commercial: number;
    positiveAdj: number;
    negativeAdj: number;
    fiscal: number;
  };
  otherItems: FiscalSectionSummary;
  profitBeforeTax: {
    commercial: number;
    positiveAdj: number;
    negativeAdj: number;
    fiscal: number;
  };
  profitAfterTax: {
    commercial: number;
    positiveAdj: number;
    negativeAdj: number;
    fiscal: number;
  };
  pph: PphBadanComputation;
}

export const TAX_GROUP_YEARS: Record<TaxAssetGroup, number> = {
  gol_1: 4,
  gol_2: 8,
  gol_3: 16,
  gol_4: 20,
  bangunan_permanen: 20,
  bangunan_non_permanen: 10,
  tanah: 0,
};

export function computeFixedAssetRow(asset: FixedAsset): AssetDepreciationRow {
  if (asset.taxGroup === 'tanah' || asset.commercialUsefulLifeYears <= 0) {
    return {
      asset,
      commercialAnnual: 0,
      commercialMonthly: 0,
      taxUsefulLifeYears: 0,
      taxAnnual: 0,
      taxMonthly: 0,
      fiscalDifferenceAnnual: 0,
    };
  }

  const depreciableCommercial = Math.max(0, asset.cost - asset.residualValue);
  const commRateSL = 1 / asset.commercialUsefulLifeYears;
  const commercialAnnual =
    asset.commercialMethod === 'straight_line'
      ? Math.round(depreciableCommercial * commRateSL)
      : Math.round(asset.cost * (commRateSL * 2));

  const taxYears = TAX_GROUP_YEARS[asset.taxGroup];
  let taxAnnual = 0;
  if (taxYears > 0) {
    const taxRateSL = 1 / taxYears;
    // Fiskal tidak mengakui nilai residu (Pasal 11 UU PPh)
    taxAnnual =
      asset.taxMethod === 'straight_line' || asset.taxGroup.startsWith('bangunan')
        ? Math.round(asset.cost * taxRateSL)
        : Math.round(asset.cost * (taxRateSL * 2));
  }

  return {
    asset,
    commercialAnnual,
    commercialMonthly: Math.round(commercialAnnual / 12),
    taxUsefulLifeYears: taxYears,
    taxAnnual,
    taxMonthly: Math.round(taxAnnual / 12),
    fiscalDifferenceAnnual: commercialAnnual - taxAnnual,
  };
}

function filterJournalsByDate(
  journals: JournalEntry[],
  startDate?: string,
  endDate?: string
): JournalEntry[] {
  return journals.filter((j) => {
    if (startDate && j.date < startDate) return false;
    if (endDate && j.date > endDate) return false;
    return true;
  });
}

export function computeAccountBalances(
  accounts: Account[],
  journals: JournalEntry[],
  startDate?: string,
  endDate?: string
): AccountBalanceRow[] {
  const openingMap = new Map<string, { debit: number; credit: number }>();
  const periodMap = new Map<string, { debit: number; credit: number }>();

  for (const j of journals) {
    if (endDate && j.date > endDate) continue;

    if (startDate && j.date < startDate) {
      for (const line of j.lines) {
        const prev = openingMap.get(line.accountCode) || { debit: 0, credit: 0 };
        prev.debit += line.debit;
        prev.credit += line.credit;
        openingMap.set(line.accountCode, prev);
      }
    } else {
      for (const line of j.lines) {
        const prev = periodMap.get(line.accountCode) || { debit: 0, credit: 0 };
        prev.debit += line.debit;
        prev.credit += line.credit;
        periodMap.set(line.accountCode, prev);
      }
    }
  }

  return accounts.map((acc) => {
    const open = openingMap.get(acc.code) || { debit: 0, credit: 0 };
    const per = periodMap.get(acc.code) || { debit: 0, credit: 0 };

    const openSigned =
      acc.normalBalance === 'debit' ? open.debit - open.credit : open.credit - open.debit;
    const periodSigned =
      acc.normalBalance === 'debit' ? per.debit - per.credit : per.credit - per.debit;
    const endingSigned = openSigned + periodSigned;

    return {
      account: acc,
      openingBalance: openSigned,
      periodDebit: per.debit,
      periodCredit: per.credit,
      endingBalance: endingSigned,
      rawNetDebitMinusCredit: open.debit + per.debit - (open.credit + per.credit),
    };
  });
}

export function computeIncomeStatement(
  client: ClientCompany,
  startDate?: string,
  endDate?: string
): IncomeStatementData {
  // Exclude closing entries so Laba Rugi remains visible even after year-end closing entry is posted
  const periodJournals = filterJournalsByDate(client.journals, startDate, endDate).filter(
    (j) => j.sourceType !== 'closing'
  );
  const rows = computeAccountBalances(client.accounts, periodJournals);

  const signedAmount = (
    acc: Account,
    endingBalance: number,
    expectedNormal: 'debit' | 'credit'
  ) => (acc.normalBalance === expectedNormal ? endingBalance : -endingBalance);

  const byCat = (cat: AccountCategory, expectedNormal: 'debit' | 'credit') =>
    rows
      .filter((r) => r.account.category === cat)
      .map((r) => ({
        account: r.account,
        amount: signedAmount(r.account, r.endingBalance, expectedNormal),
      }));

  const revenues = byCat('pendapatan', 'credit');
  const salesReturns = byCat('retur_penjualan', 'debit');
  const cogsItems = byCat('hpp_produksi', 'debit');
  const operatingExpenses = byCat('beban_operasional', 'debit');
  const otherIncomes = byCat('pendapatan_lain', 'credit');
  const otherExpenses = byCat('beban_lain', 'debit');

  const totalGrossRevenue = revenues.reduce((s, r) => s + r.amount, 0);
  const totalSalesReturns = salesReturns.reduce((s, r) => s + r.amount, 0);
  const netRevenue = totalGrossRevenue - totalSalesReturns;

  const totalCogs = cogsItems.reduce((s, r) => s + r.amount, 0);
  const grossProfit = netRevenue - totalCogs;

  const totalOperatingExpenses = operatingExpenses.reduce((s, r) => s + r.amount, 0);
  const operatingProfit = grossProfit - totalOperatingExpenses;

  const totalOtherIncome = otherIncomes.reduce((s, r) => s + r.amount, 0);
  const totalOtherExpense = otherExpenses.reduce((s, r) => s + r.amount, 0);

  const profitBeforeTax = operatingProfit + totalOtherIncome - totalOtherExpense;

  return {
    revenues,
    salesReturns,
    totalGrossRevenue,
    totalSalesReturns,
    netRevenue,
    cogsItems,
    totalCogs,
    grossProfit,
    operatingExpenses,
    totalOperatingExpenses,
    operatingProfit,
    otherIncomes,
    otherExpenses,
    totalOtherIncome,
    totalOtherExpense,
    profitBeforeTax,
  };
}

export function computeBalanceSheet(
  client: ClientCompany,
  asOfDate?: string
): BalanceSheetData {
  const journalsUpToDate = filterJournalsByDate(client.journals, undefined, asOfDate);
  const rows = computeAccountBalances(client.accounts, journalsUpToDate);

  const signedAmount = (
    acc: Account,
    endingBalance: number,
    expectedNormal: 'debit' | 'credit'
  ) => (acc.normalBalance === expectedNormal ? endingBalance : -endingBalance);

  const sumCat = (cat: AccountCategory, expectedNormal: 'debit' | 'credit') =>
    rows
      .filter((r) => r.account.category === cat)
      .reduce((s, r) => s + signedAmount(r.account, r.endingBalance, expectedNormal), 0);

  const currentPeriodNetIncome =
    sumCat('pendapatan', 'credit') -
    sumCat('retur_penjualan', 'debit') -
    sumCat('hpp_produksi', 'debit') -
    sumCat('beban_operasional', 'debit') +
    sumCat('pendapatan_lain', 'credit') -
    sumCat('beban_lain', 'debit');

  const byCat = (cat: AccountCategory, expectedNormal: 'debit' | 'credit') =>
    rows
      .filter((r) => r.account.category === cat)
      .map((r) => ({
        account: r.account,
        amount: signedAmount(r.account, r.endingBalance, expectedNormal),
      }));

  const currentAssets = byCat('aset_lancar', 'debit');
  const fixedAssets = byCat('aset_tetap', 'debit');
  const accumulatedDepreciation = byCat('akumulasi_penyusutan', 'credit');

  const totalCurrentAssets = currentAssets.reduce((s, r) => s + r.amount, 0);
  const totalFixedAssetsGross = fixedAssets.reduce((s, r) => s + r.amount, 0);
  const totalAccumulatedDepreciation = accumulatedDepreciation.reduce((s, r) => s + r.amount, 0);
  const totalFixedAssetsNet = totalFixedAssetsGross - totalAccumulatedDepreciation;
  const totalAssets = totalCurrentAssets + totalFixedAssetsNet;

  const shortTermLiabilities = byCat('liabilitas_pendek', 'credit');
  const longTermLiabilities = byCat('liabilitas_panjang', 'credit');
  const totalShortTermLiabilities = shortTermLiabilities.reduce((s, r) => s + r.amount, 0);
  const totalLongTermLiabilities = longTermLiabilities.reduce((s, r) => s + r.amount, 0);
  const totalLiabilities = totalShortTermLiabilities + totalLongTermLiabilities;

  const equityRows = byCat('ekuitas', 'credit');

  const totalEquity =
    equityRows.reduce((s, r) => s + r.amount, 0) + currentPeriodNetIncome;

  const totalLiabilitiesAndEquity = totalLiabilities + totalEquity;
  const difference = Math.round(totalAssets - totalLiabilitiesAndEquity);
  const isBalanced = Math.abs(difference) <= 1;

  return {
    currentAssets,
    fixedAssets,
    accumulatedDepreciation,
    totalCurrentAssets,
    totalFixedAssetsGross,
    totalAccumulatedDepreciation,
    totalFixedAssetsNet,
    totalAssets,
    shortTermLiabilities,
    longTermLiabilities,
    totalShortTermLiabilities,
    totalLongTermLiabilities,
    totalLiabilities,
    equityAccounts: equityRows,
    currentPeriodNetIncome,
    totalEquity,
    totalLiabilitiesAndEquity,
    isBalanced,
    difference,
  };
}

const WORKSHEET_PNL_CATEGORIES = new Set<AccountCategory>([
  'pendapatan',
  'retur_penjualan',
  'hpp_produksi',
  'beban_operasional',
  'pendapatan_lain',
  'beban_lain',
]);

export function isAdjustingJournalEntry(j: JournalEntry, startDate?: string): boolean {
  if (j.sourceType === 'closing' || j.sourceType === 'opening') return false;
  if (startDate && j.date < startDate) return false;
  if (
    j.sourceType === 'depreciation' ||
    j.sourceType === 'inventory_cogs' ||
    j.sourceType === 'reconciliation'
  ) {
    return true;
  }
  if (j.sourceType === 'manual') {
    const ref = (j.refNumber || '').trim().toUpperCase();
    const desc = (j.description || '').trim().toLowerCase();
    return (
      ref.startsWith('AJP/') ||
      ref.startsWith('JP/') ||
      ref.startsWith('ADJ/') ||
      desc.startsWith('ajp') ||
      desc.startsWith('penyesuaian')
    );
  }
  return false;
}

export function computeWorksheet10Columns(
  client: ClientCompany,
  startDate?: string,
  endDate?: string
): Worksheet10Data {
  const unadjMap = new Map<string, number>();
  const adjMap = new Map<string, { debit: number; credit: number }>();
  let adjustingJournalCount = 0;

  for (const j of client.journals) {
    if (j.sourceType === 'closing') continue;
    if (endDate && j.date > endDate) continue;

    if (isAdjustingJournalEntry(j, startDate)) {
      adjustingJournalCount += 1;
      for (const line of j.lines) {
        const prev = adjMap.get(line.accountCode) || { debit: 0, credit: 0 };
        prev.debit += line.debit;
        prev.credit += line.credit;
        adjMap.set(line.accountCode, prev);
      }
    } else {
      for (const line of j.lines) {
        const prev = unadjMap.get(line.accountCode) || 0;
        unadjMap.set(line.accountCode, prev + (line.debit - line.credit));
      }
    }
  }

  const rows: Worksheet10Row[] = client.accounts.map((account) => {
    const unadjNet = unadjMap.get(account.code) || 0;
    const tbDebit = unadjNet > 0 ? unadjNet : 0;
    const tbCredit = unadjNet < 0 ? Math.abs(unadjNet) : 0;

    const adj = adjMap.get(account.code) || { debit: 0, credit: 0 };
    const adjDebit = adj.debit;
    const adjCredit = adj.credit;

    const adjustedNet = unadjNet + (adjDebit - adjCredit);
    const nsdDebit = adjustedNet > 0 ? adjustedNet : 0;
    const nsdCredit = adjustedNet < 0 ? Math.abs(adjustedNet) : 0;

    const isPnl = WORKSHEET_PNL_CATEGORIES.has(account.category);
    const isDebit = isPnl ? nsdDebit : 0;
    const isCredit = isPnl ? nsdCredit : 0;
    const bsDebit = isPnl ? 0 : nsdDebit;
    const bsCredit = isPnl ? 0 : nsdCredit;

    return {
      account,
      tbDebit,
      tbCredit,
      adjDebit,
      adjCredit,
      nsdDebit,
      nsdCredit,
      isDebit,
      isCredit,
      bsDebit,
      bsCredit,
    };
  });

  const totals = rows.reduce(
    (acc, r) => ({
      tbDebit: acc.tbDebit + r.tbDebit,
      tbCredit: acc.tbCredit + r.tbCredit,
      adjDebit: acc.adjDebit + r.adjDebit,
      adjCredit: acc.adjCredit + r.adjCredit,
      nsdDebit: acc.nsdDebit + r.nsdDebit,
      nsdCredit: acc.nsdCredit + r.nsdCredit,
      isDebit: acc.isDebit + r.isDebit,
      isCredit: acc.isCredit + r.isCredit,
      bsDebit: acc.bsDebit + r.bsDebit,
      bsCredit: acc.bsCredit + r.bsCredit,
    }),
    {
      tbDebit: 0,
      tbCredit: 0,
      adjDebit: 0,
      adjCredit: 0,
      nsdDebit: 0,
      nsdCredit: 0,
      isDebit: 0,
      isCredit: 0,
      bsDebit: 0,
      bsCredit: 0,
    }
  );

  const netIncome = totals.isCredit - totals.isDebit;
  const profitColAddition = netIncome >= 0 ? netIncome : 0;
  const lossColAddition = netIncome < 0 ? Math.abs(netIncome) : 0;

  const finalBalancedTotals = {
    isDebit: totals.isDebit + profitColAddition,
    isCredit: totals.isCredit + lossColAddition,
    bsDebit: totals.bsDebit + lossColAddition,
    bsCredit: totals.bsCredit + profitColAddition,
  };

  const isBalanced =
    Math.abs(totals.tbDebit - totals.tbCredit) <= 1 &&
    Math.abs(totals.adjDebit - totals.adjCredit) <= 1 &&
    Math.abs(totals.nsdDebit - totals.nsdCredit) <= 1 &&
    Math.abs(finalBalancedTotals.isDebit - finalBalancedTotals.isCredit) <= 1 &&
    Math.abs(finalBalancedTotals.bsDebit - finalBalancedTotals.bsCredit) <= 1;

  return {
    rows,
    adjustingJournalCount,
    totals,
    netIncome,
    finalBalancedTotals,
    isBalanced,
  };
}

export function computeCashFlowStatement(
  client: ClientCompany,
  startDate: string,
  endDate: string
): CashFlowData {
  // Opening balances are strictly BEFORE operational activity (or opening journals on startDate)
  // To handle opening journal on 2026-01-01 cleanly: treat `sourceType === 'opening'` as opening state!
  const openingJournals = client.journals.filter(
    (j) => j.sourceType === 'opening' || (startDate && j.date < startDate)
  );
  // Exclude current-period closing entries because income.profitBeforeTax already measures period net income
  const allUntilEnd = client.journals.filter(
    (j) =>
      (!endDate || j.date <= endDate) &&
      !(j.sourceType === 'closing' && (!startDate || j.date >= startDate))
  );

  const openRows = computeAccountBalances(client.accounts, openingJournals);
  const endRows = computeAccountBalances(client.accounts, allUntilEnd);

  const openMap = new Map(openRows.map((r) => [r.account.code, r.endingBalance]));
  const endMap = new Map(endRows.map((r) => [r.account.code, r.endingBalance]));

  const deltaByPrefix = (prefixes: string[], category?: AccountCategory) =>
    client.accounts
      .filter((a) => {
        if (category && a.category !== category) return false;
        return prefixes.some((p) => a.code.startsWith(p));
      })
      .reduce((s, a) => s + ((endMap.get(a.code) || 0) - (openMap.get(a.code) || 0)), 0);

  const deltaByCategory = (
    category: AccountCategory,
    excludePrefixes: string[] = []
  ) =>
    client.accounts
      .filter(
        (a) =>
          a.category === category &&
          !excludePrefixes.some((p) => a.code.startsWith(p))
      )
      .reduce((s, a) => s + ((endMap.get(a.code) || 0) - (openMap.get(a.code) || 0)), 0);

  const income = computeIncomeStatement(client, startDate, endDate);

  // Depreciation add-back (non-cash expense)
  const depreciationAddBack = deltaByCategory('akumulasi_penyusutan');

  const changeReceivables = -deltaByPrefix(['1-13'], 'aset_lancar');
  const changeInventory = -deltaByPrefix(['1-14'], 'aset_lancar');
  const changeOtherCurrentAssets = -deltaByCategory('aset_lancar', [
    '1-11',
    '1-12',
    '1-13',
    '1-14',
  ]);
  const changePayablesAndTax = deltaByCategory('liabilitas_pendek');

  const netCashOperating =
    income.profitBeforeTax +
    depreciationAddBack +
    changeReceivables +
    changeInventory +
    changeOtherCurrentAssets +
    changePayablesAndTax;

  const changeFixedAssetsGross = -deltaByCategory('aset_tetap');
  const netCashInvesting = changeFixedAssetsGross;

  const changeLongTermDebt = deltaByCategory('liabilitas_panjang');
  const capitalDelta = deltaByCategory('ekuitas', ['3-3']);
  const drawingsDelta = -deltaByPrefix(['3-3'], 'ekuitas');
  const changeCapitalAndDrawings = capitalDelta + drawingsDelta;
  const netCashFinancing = changeLongTermDebt + changeCapitalAndDrawings;

  const openingCashAndBank = client.accounts
    .filter((a) => a.code.startsWith('1-11') || a.code.startsWith('1-12'))
    .reduce((s, a) => s + (openMap.get(a.code) || 0), 0);

  const endingCashAndBankLedger = client.accounts
    .filter((a) => a.code.startsWith('1-11') || a.code.startsWith('1-12'))
    .reduce((s, a) => s + (endMap.get(a.code) || 0), 0);

  const netCashIncrease = netCashOperating + netCashInvesting + netCashFinancing;

  return {
    profitBeforeTax: income.profitBeforeTax,
    depreciationAddBack,
    changeReceivables,
    changeInventory,
    changeOtherCurrentAssets,
    changePayablesAndTax,
    netCashOperating,
    changeFixedAssetsGross,
    netCashInvesting,
    changeLongTermDebt,
    changeCapitalAndDrawings,
    netCashFinancing,
    netCashIncrease,
    openingCashAndBank,
    endingCashAndBankComputed: openingCashAndBank + netCashIncrease,
    endingCashAndBankLedger,
  };
}

export function computeEquityChanges(
  client: ClientCompany,
  startDate: string,
  endDate: string
): EquityChangeData {
  const openingJournals = client.journals.filter(
    (j) => j.sourceType === 'opening' || (startDate && j.date < startDate)
  );
  const allUntilEnd = client.journals.filter(
    (j) =>
      (!endDate || j.date <= endDate) &&
      !(j.sourceType === 'closing' && (!startDate || j.date >= startDate))
  );

  const openRows = computeAccountBalances(client.accounts, openingJournals);
  const endRows = computeAccountBalances(client.accounts, allUntilEnd);

  const openMap = new Map(openRows.map((r) => [r.account.code, r.endingBalance]));
  const endMap = new Map(endRows.map((r) => [r.account.code, r.endingBalance]));

  const sumOpen = (prefix: string) =>
    client.accounts
      .filter((a) => a.category === 'ekuitas' && a.code.startsWith(prefix))
      .reduce((s, a) => s + (openMap.get(a.code) || 0), 0);
  const sumEnd = (prefix: string) =>
    client.accounts
      .filter((a) => a.category === 'ekuitas' && a.code.startsWith(prefix))
      .reduce((s, a) => s + (endMap.get(a.code) || 0), 0);

  const openingPaidInCapital = sumOpen('3-1');
  const openingDrawings = sumOpen('3-3');
  const openingRetainedEarnings = sumOpen('3-2') - openingDrawings;
  const periodCapitalInjection = sumEnd('3-1') - openingPaidInCapital;
  const periodDrawings = sumEnd('3-3') - openingDrawings;

  const income = computeIncomeStatement(client, startDate, endDate);
  const endingTotalEquity =
    openingPaidInCapital +
    openingRetainedEarnings +
    periodCapitalInjection -
    periodDrawings +
    income.profitBeforeTax;

  return {
    openingPaidInCapital,
    openingRetainedEarnings,
    periodCapitalInjection,
    periodDrawings,
    periodNetIncome: income.profitBeforeTax,
    endingTotalEquity,
  };
}

export function computeGeneralLedger(
  account: Account,
  journals: JournalEntry[],
  startDate?: string,
  endDate?: string
): {
  openingBalance: number;
  entries: LedgerEntryRow[];
  totalDebit: number;
  totalCredit: number;
  endingBalance: number;
} {
  const sorted = [...journals].sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return a.refNumber.localeCompare(b.refNumber);
  });

  let openingBalance = 0;
  const entries: LedgerEntryRow[] = [];
  let running = 0;
  let totalDebit = 0;
  let totalCredit = 0;

  for (const j of sorted) {
    if (endDate && j.date > endDate) continue;
    for (const line of j.lines) {
      if (line.accountCode !== account.code) continue;
      const delta =
        account.normalBalance === 'debit'
          ? line.debit - line.credit
          : line.credit - line.debit;

      if (startDate && j.date < startDate) {
        openingBalance += delta;
        running = openingBalance;
      } else {
        running += delta;
        totalDebit += line.debit;
        totalCredit += line.credit;
        entries.push({
          journalId: j.id,
          date: j.date,
          refNumber: j.refNumber,
          description: line.description ? `${j.description} — ${line.description}` : j.description,
          debit: line.debit,
          credit: line.credit,
          runningBalance: running,
        });
      }
    }
  }

  return {
    openingBalance,
    entries,
    totalDebit,
    totalCredit,
    endingBalance:
      openingBalance +
      (account.normalBalance === 'debit' ? totalDebit - totalCredit : totalCredit - totalDebit),
  };
}

export const AUTO_FISCAL_RULES: Record<
  string,
  { type: 'positif' | 'negatif'; reason: string }
> = {
  '6-1700': {
    type: 'positif',
    reason: 'Beban Jamuan & Representasi (koreksi otomatis kecuali ada daftar nominatif — Pasal 9 UU PPh)',
  },
  '6-1710': {
    type: 'positif',
    reason: 'Beban Sumbangan, Donasi & CSR (Pasal 9 ayat 1 huruf g UU PPh)',
  },
  '6-1910': {
    type: 'positif',
    reason: 'Penyisihan/CKPN Piutang non-bank (Pasal 9 ayat 1 huruf c UU PPh)',
  },
  '6-1150': {
    type: 'positif',
    reason: 'Cadangan Imbalan Pascakerja PSAK 219 belum terealisasi dibayarkan',
  },
  '7-2500': {
    type: 'positif',
    reason: 'Denda, Bunga & Sanksi Administrasi Pajak (Pasal 9 ayat 1 huruf k UU PPh)',
  },
  '7-2800': {
    type: 'positif',
    reason: 'Beban PPh Final (tidak dapat dikurangkan secara fiskal)',
  },
  '7-2900': {
    type: 'positif',
    reason: 'Beban PPh Badan komersial (dikoreksi positif sebelum penghitungan pajak)',
  },
  '7-1100': {
    type: 'negatif',
    reason: 'Pendapatan Bunga Bank & Jasa Giro (dikenai PPh Final 20% — Pasal 4 ayat 2)',
  },
  '7-1300': {
    type: 'negatif',
    reason: 'Pendapatan Sewa Tanah/Bangunan (dikenai PPh Final 10% — Pasal 4 ayat 2)',
  },
  '7-1500': {
    type: 'negatif',
    reason: 'Pendapatan Dividen Dalam Negeri / Non-Objek Pajak (UU HPP)',
  },
};

function buildFiscalSections(client: ClientCompany, income: IncomeStatementData) {
  const { pphConfig } = client;
  const refs = pphConfig.accountRefs || {};
  const autoLinkFiscal = pphConfig.autoLinkFiscalAdjustments !== false;
  const excludedSet = new Set(pphConfig.excludedAutoAccountCodes || []);
  const rowOverrides = pphConfig.rowOverrides || {};
  const usedAdjustmentIds = new Set<string>();

  const assetFiscalDiffIncluded = pphConfig.autoIncludeAssetFiscalDiff
    ? client.fixedAssets.reduce((sum, fa) => sum + computeFixedAssetRow(fa).fiscalDifferenceAnnual, 0)
    : 0;

  const nominativeQualifiedByAccount = new Map<string, number>();
  for (const item of client.nominativeList || []) {
    if (!item.hasProof || item.amount <= 0) continue;
    const code = item.accountCode || (item.category === 'entertainment' ? '6-1700' : '6-1400');
    nominativeQualifiedByAccount.set(code, (nominativeQualifiedByAccount.get(code) || 0) + item.amount);
  }

  const resolveAccountAdjustment = (accountCode: string, commercialAbsOrSigned: number) => {
    const autoRule = AUTO_FISCAL_RULES[accountCode];
    const override = rowOverrides[accountCode];
    const isExcluded = excludedSet.has(accountCode);

    let manualPos = 0;
    let manualNeg = 0;
    let hasExplicitManualForCode = false;
    for (const a of pphConfig.adjustments) {
      if (a.accountCode === accountCode) {
        usedAdjustmentIds.add(a.id);
        hasExplicitManualForCode = true;
        if (a.type === 'positif') manualPos += a.amount;
        else manualNeg += a.amount;
      }
    }

    if (override) {
      return {
        pos: Math.max(0, override.positiveAdj || 0) + manualPos,
        neg: Math.max(0, override.negativeAdj || 0) + manualNeg,
        autoRuleType: autoRule?.type,
        autoReason: autoRule?.reason,
        isAutoApplied: false,
        isExcluded: Boolean(autoRule && isExcluded),
        isOverridden: true,
      };
    }

    if (autoLinkFiscal && autoRule && !isExcluded && !hasExplicitManualForCode) {
      const qualifiedNom =
        accountCode === '6-1700' ? nominativeQualifiedByAccount.get('6-1700') || 0 : 0;
      const baseAmount = Math.max(0, commercialAbsOrSigned - qualifiedNom);
      const reasonText =
        qualifiedNom > 0 && accountCode === '6-1700'
          ? `Sebagian/seluruhnya didukung Daftar Nominatif sah (Rp ${new Intl.NumberFormat('id-ID').format(qualifiedNom)}) — sisa tanpa nominatif dikoreksi positif`
          : autoRule.reason;
      return {
        pos: autoRule.type === 'positif' ? baseAmount : 0,
        neg: autoRule.type === 'negatif' ? baseAmount : 0,
        autoRuleType: autoRule.type,
        autoReason: reasonText,
        isAutoApplied: baseAmount > 0 || qualifiedNom > 0,
        isExcluded: false,
        isOverridden: false,
      };
    }

    return {
      pos: manualPos,
      neg: manualNeg,
      autoRuleType: autoRule?.type,
      autoReason: autoRule?.reason,
      isAutoApplied: false,
      isExcluded: Boolean(autoRule && isExcluded),
      isOverridden: false,
    };
  };

  // Sales & Sales Returns (revenue direction: fiscal = commercial + pos - neg)
  const salesRows: FiscalLineRow[] = [
    ...income.revenues.map((r) => {
      const adj = resolveAccountAdjustment(r.account.code, r.amount);
      return {
        key: r.account.code,
        accountCode: r.account.code,
        label: r.account.name,
        refCode: refs[r.account.code] || '',
        commercial: r.amount,
        positiveAdj: adj.pos,
        negativeAdj: adj.neg,
        fiscal: r.amount + adj.pos - adj.neg,
        autoRuleType: adj.autoRuleType,
        autoReason: adj.autoReason,
        isAutoApplied: adj.isAutoApplied,
        isExcluded: adj.isExcluded,
        isOverridden: adj.isOverridden,
      };
    }),
    ...income.salesReturns.map((r) => {
      const adj = resolveAccountAdjustment(r.account.code, r.amount);
      return {
        key: r.account.code,
        accountCode: r.account.code,
        label: r.account.name,
        refCode: refs[r.account.code] || '',
        commercial: -r.amount,
        positiveAdj: adj.pos,
        negativeAdj: adj.neg,
        fiscal: -r.amount + adj.pos - adj.neg,
        autoRuleType: adj.autoRuleType,
        autoReason: adj.autoReason,
        isAutoApplied: adj.isAutoApplied,
        isExcluded: adj.isExcluded,
        isOverridden: adj.isOverridden,
      };
    }),
  ].filter(
    (r) =>
      r.commercial !== 0 ||
      r.positiveAdj !== 0 ||
      r.negativeAdj !== 0 ||
      r.isOverridden ||
      r.isExcluded ||
      r.accountCode === '4-1100'
  );

  const sumSection = (rows: FiscalLineRow[]): FiscalSectionSummary => ({
    rows,
    totalCommercial: rows.reduce((s, r) => s + r.commercial, 0),
    totalPositiveAdj: rows.reduce((s, r) => s + r.positiveAdj, 0),
    totalNegativeAdj: rows.reduce((s, r) => s + r.negativeAdj, 0),
    totalFiscal: rows.reduce((s, r) => s + r.fiscal, 0),
  });

  const sales = sumSection(salesRows);

  // COGS / Biaya Langsung (expense direction: fiscal = commercial - pos + neg)
  let depDiffRemaining = assetFiscalDiffIncluded;
  const factoryDepTarget =
    income.cogsItems.find((r) => r.account.code === '5-2500' && r.amount !== 0) ||
    income.cogsItems.find((r) => r.account.name.toLowerCase().includes('penyusutan') && r.amount !== 0);
  const opexDepTarget =
    !factoryDepTarget
      ? income.operatingExpenses.find((r) => r.account.code === '6-1800' && r.amount !== 0) ||
        income.operatingExpenses.find(
          (r) => r.account.name.toLowerCase().includes('penyusutan') && r.amount !== 0
        )
      : undefined;

  let actualAssetDiffIncluded = 0;

  const cogsRows: FiscalLineRow[] = income.cogsItems
    .map((r) => {
      const adj = resolveAccountAdjustment(r.account.code, r.amount);
      let extraPos = 0;
      let extraNeg = 0;
      let usedAssetDiff = false;
      if (factoryDepTarget && factoryDepTarget.account.code === r.account.code && depDiffRemaining !== 0) {
        if (!adj.isOverridden && !excludedSet.has(r.account.code)) {
          if (depDiffRemaining > 0) extraPos = depDiffRemaining;
          else extraNeg = Math.abs(depDiffRemaining);
          usedAssetDiff = true;
          actualAssetDiffIncluded = depDiffRemaining;
        }
        depDiffRemaining = 0;
      }
      const totalPos = adj.pos + extraPos;
      const totalNeg = adj.neg + extraNeg;
      return {
        key: r.account.code,
        accountCode: r.account.code,
        label: r.account.name,
        refCode: refs[r.account.code] || '',
        commercial: r.amount,
        positiveAdj: totalPos,
        negativeAdj: totalNeg,
        fiscal: r.amount - totalPos + totalNeg,
        autoRuleType: adj.autoRuleType || (usedAssetDiff || (factoryDepTarget?.account.code === r.account.code && assetFiscalDiffIncluded !== 0) ? (assetFiscalDiffIncluded > 0 ? 'positif' : 'negatif') : undefined),
        autoReason:
          adj.autoReason ||
          (usedAssetDiff || (factoryDepTarget?.account.code === r.account.code && assetFiscalDiffIncluded !== 0)
            ? 'Selisih penyusutan komersial vs fiskal otomatis dari modul Aset Tetap'
            : undefined),
        isAutoApplied: adj.isAutoApplied || usedAssetDiff,
        isExcluded: adj.isExcluded || (factoryDepTarget?.account.code === r.account.code && excludedSet.has(r.account.code) && assetFiscalDiffIncluded !== 0),
        isOverridden: adj.isOverridden,
      };
    })
    .filter(
      (r) =>
        r.commercial !== 0 ||
        r.positiveAdj !== 0 ||
        r.negativeAdj !== 0 ||
        r.isOverridden ||
        r.isExcluded
    );

  const cogs = sumSection(cogsRows);

  const grossProfit = {
    commercial: sales.totalCommercial - cogs.totalCommercial,
    positiveAdj: sales.totalPositiveAdj + cogs.totalPositiveAdj,
    negativeAdj: sales.totalNegativeAdj + cogs.totalNegativeAdj,
    fiscal: sales.totalFiscal - cogs.totalFiscal,
  };

  // Operating Expenses (BIAYA ADM & UMUM)
  const opexRows: FiscalLineRow[] = income.operatingExpenses
    .map((r) => {
      const adj = resolveAccountAdjustment(r.account.code, r.amount);
      let extraPos = 0;
      let extraNeg = 0;
      let usedAssetDiff = false;
      if (opexDepTarget && opexDepTarget.account.code === r.account.code && depDiffRemaining !== 0) {
        if (!adj.isOverridden && !excludedSet.has(r.account.code)) {
          if (depDiffRemaining > 0) extraPos = depDiffRemaining;
          else extraNeg = Math.abs(depDiffRemaining);
          usedAssetDiff = true;
          actualAssetDiffIncluded = depDiffRemaining;
        }
        depDiffRemaining = 0;
      }
      const totalPos = adj.pos + extraPos;
      const totalNeg = adj.neg + extraNeg;
      return {
        key: r.account.code,
        accountCode: r.account.code,
        label: r.account.name,
        refCode: refs[r.account.code] || '',
        commercial: r.amount,
        positiveAdj: totalPos,
        negativeAdj: totalNeg,
        fiscal: r.amount - totalPos + totalNeg,
        autoRuleType: adj.autoRuleType || (usedAssetDiff || (opexDepTarget?.account.code === r.account.code && assetFiscalDiffIncluded !== 0) ? (assetFiscalDiffIncluded > 0 ? 'positif' : 'negatif') : undefined),
        autoReason:
          adj.autoReason ||
          (usedAssetDiff || (opexDepTarget?.account.code === r.account.code && assetFiscalDiffIncluded !== 0)
            ? 'Selisih penyusutan komersial vs fiskal otomatis dari modul Aset Tetap'
            : undefined),
        isAutoApplied: adj.isAutoApplied || usedAssetDiff,
        isExcluded: adj.isExcluded || (opexDepTarget?.account.code === r.account.code && excludedSet.has(r.account.code) && assetFiscalDiffIncluded !== 0),
        isOverridden: adj.isOverridden,
      };
    })
    .filter(
      (r) =>
        r.commercial !== 0 ||
        r.positiveAdj !== 0 ||
        r.negativeAdj !== 0 ||
        r.isOverridden ||
        r.isExcluded
    );

  if (depDiffRemaining !== 0) {
    const assetOverride = rowOverrides['asset_fiscal_diff'];
    const isAssetExcluded = excludedSet.has('asset_fiscal_diff');
    const autoRuleType: 'positif' | 'negatif' = depDiffRemaining > 0 ? 'positif' : 'negatif';
    let pos = 0;
    let neg = 0;
    let isAutoApplied = false;
    let isOverridden = false;

    if (assetOverride) {
      pos = Math.max(0, assetOverride.positiveAdj || 0);
      neg = Math.max(0, assetOverride.negativeAdj || 0);
      isOverridden = true;
      actualAssetDiffIncluded = pos - neg;
    } else if (!isAssetExcluded) {
      pos = depDiffRemaining > 0 ? depDiffRemaining : 0;
      neg = depDiffRemaining < 0 ? Math.abs(depDiffRemaining) : 0;
      isAutoApplied = true;
      actualAssetDiffIncluded = depDiffRemaining;
    }

    opexRows.push({
      key: 'asset_fiscal_diff',
      accountCode: 'asset_fiscal_diff',
      label: 'Selisih Penyusutan Komersial vs Fiskal (Aset Tetap)',
      refCode: refs['asset_fiscal_diff'] || '',
      commercial: 0,
      positiveAdj: pos,
      negativeAdj: neg,
      fiscal: -pos + neg,
      autoRuleType,
      autoReason: 'Selisih penyusutan komersial vs fiskal otomatis dari modul Aset Tetap',
      isAutoApplied,
      isExcluded: isAssetExcluded,
      isOverridden,
    });
  }

  // Other Incomes & Other Expenses (PENDAPATAN & BIAYA DILUAR USAHA)
  const otherRows: FiscalLineRow[] = [
    ...income.otherIncomes.map((r) => {
      const adj = resolveAccountAdjustment(r.account.code, r.amount);
      return {
        key: r.account.code,
        accountCode: r.account.code,
        label: r.account.name,
        refCode: refs[r.account.code] || '',
        commercial: r.amount,
        positiveAdj: adj.pos,
        negativeAdj: adj.neg,
        fiscal: r.amount + adj.pos - adj.neg,
        autoRuleType: adj.autoRuleType,
        autoReason: adj.autoReason,
        isAutoApplied: adj.isAutoApplied,
        isExcluded: adj.isExcluded,
        isOverridden: adj.isOverridden,
      };
    }),
    ...income.otherExpenses.map((r) => {
      const adj = resolveAccountAdjustment(r.account.code, r.amount);
      // Signed as net contribution to profit (negative = expense)
      return {
        key: r.account.code,
        accountCode: r.account.code,
        label: r.account.name,
        refCode: refs[r.account.code] || '',
        commercial: -r.amount,
        positiveAdj: adj.pos,
        negativeAdj: adj.neg,
        fiscal: -r.amount + adj.pos - adj.neg,
        autoRuleType: adj.autoRuleType,
        autoReason: adj.autoReason,
        isAutoApplied: adj.isAutoApplied,
        isExcluded: adj.isExcluded,
        isOverridden: adj.isOverridden,
      };
    }),
  ].filter(
    (r) =>
      r.commercial !== 0 ||
      r.positiveAdj !== 0 ||
      r.negativeAdj !== 0 ||
      r.isOverridden ||
      r.isExcluded
  );

  // Any unmapped manual fiscal adjustments not tied to a visible P&L row go cleanly into opexRows
  for (const adj of pphConfig.adjustments) {
    if (usedAdjustmentIds.has(adj.id)) continue;
    const pos = adj.type === 'positif' ? adj.amount : 0;
    const neg = adj.type === 'negatif' ? adj.amount : 0;
    opexRows.push({
      key: `adj_${adj.id}`,
      label: adj.description,
      refCode: adj.refCode || '',
      commercial: 0,
      positiveAdj: pos,
      negativeAdj: neg,
      fiscal: -pos + neg,
    });
  }

  const opex = sumSection(opexRows);
  const operatingProfit = {
    commercial: grossProfit.commercial - opex.totalCommercial,
    positiveAdj: grossProfit.positiveAdj + opex.totalPositiveAdj,
    negativeAdj: grossProfit.negativeAdj + opex.totalNegativeAdj,
    fiscal: grossProfit.fiscal - opex.totalFiscal,
  };

  const otherItems = sumSection(otherRows);

  const profitBeforeTax = {
    commercial: operatingProfit.commercial + otherItems.totalCommercial,
    positiveAdj: operatingProfit.positiveAdj + otherItems.totalPositiveAdj,
    negativeAdj: operatingProfit.negativeAdj + otherItems.totalNegativeAdj,
    fiscal: operatingProfit.fiscal + otherItems.totalFiscal,
  };

  const totalPositiveAdjustments =
    sales.totalPositiveAdj +
    cogs.totalPositiveAdj +
    opex.totalPositiveAdj +
    otherItems.totalPositiveAdj;
  const totalNegativeAdjustments =
    sales.totalNegativeAdj +
    cogs.totalNegativeAdj +
    opex.totalNegativeAdj +
    otherItems.totalNegativeAdj;

  return {
    sales,
    cogs,
    grossProfit,
    opex,
    operatingProfit,
    otherItems,
    profitBeforeTax,
    totalPositiveAdjustments,
    totalNegativeAdjustments,
    actualAssetDiffIncluded,
  };
}

export function computePphBadan(
  client: ClientCompany,
  income: IncomeStatementData,
  startDate?: string,
  endDate?: string
): PphBadanComputation {
  const { pphConfig } = client;
  const grossTurnover =
    pphConfig.grossTurnoverOverride && pphConfig.grossTurnoverOverride > 0
      ? pphConfig.grossTurnoverOverride
      : Math.max(0, income.netRevenue);

  const sections = buildFiscalSections(client, income);
  const commercialProfitBeforeTax = sections.profitBeforeTax.commercial;
  const totalPositiveAdjustments = sections.totalPositiveAdjustments;
  const totalNegativeAdjustments = sections.totalNegativeAdjustments;
  const fiscalNetIncome = sections.profitBeforeTax.fiscal;

  const taxableIncomeRounded =
    fiscalNetIncome > 0 ? Math.floor(fiscalNetIncome / 1000) * 1000 : 0;

  let facilityPortion = 0;
  let nonFacilityPortion = 0;
  let taxOnFacility = 0;
  let taxOnNonFacility = 0;
  let taxBeforeCredits = 0;

  if (pphConfig.scheme === 'pp_55_final') {
    taxOnNonFacility = Math.round(grossTurnover * 0.005);
    taxBeforeCredits = taxOnNonFacility;
  } else if (pphConfig.scheme === 'pasal_31e') {
    if (taxableIncomeRounded > 0) {
      if (grossTurnover <= 4_800_000_000) {
        facilityPortion = taxableIncomeRounded;
        nonFacilityPortion = 0;
      } else if (grossTurnover <= 50_000_000_000 && grossTurnover > 0) {
        facilityPortion =
          Math.floor(((4_800_000_000 / grossTurnover) * taxableIncomeRounded) / 1000) * 1000;
        nonFacilityPortion = Math.max(0, taxableIncomeRounded - facilityPortion);
      } else {
        facilityPortion = 0;
        nonFacilityPortion = taxableIncomeRounded;
      }
      taxOnFacility = Math.round(facilityPortion * 0.11);
      taxOnNonFacility = Math.round(nonFacilityPortion * 0.22);
      taxBeforeCredits = taxOnFacility + taxOnNonFacility;
    }
  } else {
    nonFacilityPortion = taxableIncomeRounded;
    taxOnNonFacility = Math.round(taxableIncomeRounded * 0.22);
    taxBeforeCredits = taxOnNonFacility;
  }

  // Auto-link Prepaid Tax Credits (1-1800, 1-1810, 1-1820, 1-1830) from General Ledger
  let ledgerPph22Credit = 0;
  let ledgerPph23Credit = 0;
  let ledgerPph25Credit = 0;

  if (pphConfig.autoLinkTaxCredits !== false) {
    const nonClosingUpToEnd = filterJournalsByDate(
      client.journals.filter((j) => j.sourceType !== 'closing'),
      startDate,
      endDate
    );
    const creditRows = computeAccountBalances(client.accounts, nonClosingUpToEnd);
    const bal = (code: string) =>
      Math.max(0, creditRows.find((r) => r.account.code === code)?.endingBalance || 0);

    ledgerPph22Credit = bal('1-1810');
    ledgerPph23Credit = bal('1-1800') + bal('1-1820');
    ledgerPph25Credit = bal('1-1830');
  }

  const effectivePph22Credit = ledgerPph22Credit + (pphConfig.pph22Credit || 0);
  const effectivePph23Credit = ledgerPph23Credit + (pphConfig.pph23Credit || 0);
  const effectivePph25Credit = ledgerPph25Credit + (pphConfig.pph25Credit || 0);

  const totalTaxCredits =
    effectivePph22Credit + effectivePph23Credit + effectivePph25Credit;

  const taxPayableOrOverpaid = taxBeforeCredits - totalTaxCredits;

  const effectiveRatePercent =
    taxableIncomeRounded > 0
      ? (taxBeforeCredits / taxableIncomeRounded) * 100
      : pphConfig.scheme === 'pp_55_final' && grossTurnover > 0
      ? 0.5
      : 0;

  const nominativeList = client.nominativeList || [];
  const nominativeEntertainmentTotal = nominativeList
    .filter((n) => n.category === 'entertainment' && n.hasProof)
    .reduce((s, n) => s + n.amount, 0);
  const nominativePromotionTotal = nominativeList
    .filter((n) => n.category === 'promosi' && n.hasProof)
    .reduce((s, n) => s + n.amount, 0);

  // Perhitungan Angsuran PPh Pasal 25 Tahun Berikutnya (SPT 1771 Induk Bagian E)
  const pph25IrregularIncome = Math.max(0, pphConfig.pph25IrregularIncome || 0);
  const pph25LossCompensation = Math.max(0, pphConfig.pph25LossCompensation || 0);
  const pph25PriorYearMonths = Math.max(1, Math.min(12, pphConfig.pph25PriorYearMonths || 12));
  const pph25RegularRaw = Math.max(
    0,
    fiscalNetIncome - pph25IrregularIncome - pph25LossCompensation
  );
  const pph25RegularIncomeBasis = Math.floor(pph25RegularRaw / 1000) * 1000;

  let pph25TaxOnRegularBasis = 0;
  if (pphConfig.scheme === 'pasal_31e' && pph25RegularIncomeBasis > 0) {
    let fac25 = 0;
    let nonFac25 = 0;
    if (grossTurnover <= 4_800_000_000) {
      fac25 = pph25RegularIncomeBasis;
    } else if (grossTurnover <= 50_000_000_000 && grossTurnover > 0) {
      fac25 =
        Math.floor(((4_800_000_000 / grossTurnover) * pph25RegularIncomeBasis) / 1000) * 1000;
      nonFac25 = Math.max(0, pph25RegularIncomeBasis - fac25);
    } else {
      nonFac25 = pph25RegularIncomeBasis;
    }
    pph25TaxOnRegularBasis = Math.round(fac25 * 0.11) + Math.round(nonFac25 * 0.22);
  } else if (pphConfig.scheme === 'pasal_17' && pph25RegularIncomeBasis > 0) {
    pph25TaxOnRegularBasis = Math.round(pph25RegularIncomeBasis * 0.22);
  }

  const pph25PriorYearCredits = effectivePph22Credit + effectivePph23Credit;
  const pph25AnnualSelfPaidTax =
    pphConfig.scheme === 'pp_55_final'
      ? 0
      : Math.max(0, pph25TaxOnRegularBasis - pph25PriorYearCredits);
  const pph25MonthlyInstallment = Math.round(
    pph25AnnualSelfPaidTax / pph25PriorYearMonths
  );

  return {
    grossTurnover,
    commercialProfitBeforeTax,
    assetFiscalDiffIncluded: sections.actualAssetDiffIncluded,
    totalPositiveAdjustments,
    totalNegativeAdjustments,
    fiscalNetIncome,
    taxableIncomeRounded,
    scheme: pphConfig.scheme,
    facilityPortion,
    nonFacilityPortion,
    taxOnFacility,
    taxOnNonFacility,
    taxBeforeCredits,
    ledgerPph22Credit,
    ledgerPph23Credit,
    ledgerPph25Credit,
    effectivePph22Credit,
    effectivePph23Credit,
    effectivePph25Credit,
    totalTaxCredits,
    taxPayableOrOverpaid,
    effectiveRatePercent,
    nominativeEntertainmentTotal,
    nominativePromotionTotal,
    pph25IrregularIncome,
    pph25LossCompensation,
    pph25RegularIncomeBasis,
    pph25TaxOnRegularBasis,
    pph25PriorYearCredits,
    pph25AnnualSelfPaidTax,
    pph25MonthlyInstallment,
  };
}

export function computeFiscalIncomeSheet(
  client: ClientCompany,
  startDate?: string,
  endDate?: string
): FiscalIncomeSheet {
  const income = computeIncomeStatement(client, startDate, endDate);
  const sections = buildFiscalSections(client, income);
  const pph = computePphBadan(client, income, startDate, endDate);
  const { pphConfig } = client;

  const pphDeduction = pphConfig.includePphInAfterTaxRow ? pph.taxBeforeCredits : 0;
  const profitAfterTax = {
    commercial: sections.profitBeforeTax.commercial - pphDeduction,
    positiveAdj: sections.profitBeforeTax.positiveAdj,
    negativeAdj: sections.profitBeforeTax.negativeAdj,
    fiscal: sections.profitBeforeTax.fiscal - pphDeduction,
  };

  return {
    sales: sections.sales,
    cogs: sections.cogs,
    grossProfit: sections.grossProfit,
    opex: sections.opex,
    operatingProfit: sections.operatingProfit,
    otherItems: sections.otherItems,
    profitBeforeTax: sections.profitBeforeTax,
    profitAfterTax,
    pph,
  };
}

export function computePpnSummary(
  client: ClientCompany,
  startDate?: string,
  endDate?: string
): {
  ppnKeluaran: number;
  ppnMasukan: number;
  ppnNetPayable: number;
} {
  if (!client.isPkp) {
    return { ppnKeluaran: 0, ppnMasukan: 0, ppnNetPayable: 0 };
  }
  const periodJournals = filterJournalsByDate(client.journals, startDate, endDate).filter(
    (j) => j.sourceType !== 'closing'
  );
  const rows = computeAccountBalances(client.accounts, periodJournals);
  const ppnKeluaran = rows.find((r) => r.account.code === '2-1300')?.endingBalance || 0;
  const ppnMasukan = rows.find((r) => r.account.code === '1-1700')?.endingBalance || 0;
  return {
    ppnKeluaran,
    ppnMasukan,
    ppnNetPayable: ppnKeluaran - ppnMasukan,
  };
}
