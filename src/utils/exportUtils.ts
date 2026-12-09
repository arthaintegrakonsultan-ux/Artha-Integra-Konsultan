import * as XLSX from 'xlsx';
import ExcelJS from 'exceljs';
import { ClientCompany } from '../types/accounting';
import {
  BalanceSheetData,
  IncomeStatementData,
  PphBadanComputation,
  computeAccountBalances,
  computeBalanceSheet,
  computeCashFlowStatement,
  computeEquityChanges,
  computeFiscalIncomeSheet,
  computeFixedAssetRow,
  computeGeneralLedger,
  computeIncomeStatement,
  computePphBadan,
  computePpnSummary,
  computeWorksheet10Columns,
} from './accountingEngine';
import { BUSINESS_TYPE_LABELS } from './formatters';
import { summarizeAnnualPph21ByEmployee } from './pph21Engine';

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '');
}

function isNonZero(val: number | null | undefined): boolean {
  return Math.abs(Number(val || 0)) > 0.005;
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

async function downloadExcelJsWorkbook(wb: ExcelJS.Workbook, fileName: string): Promise<void> {
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  downloadBlob(blob, fileName);
}

function extractLogoImage(
  dataUrl?: string
): { base64: string; extension: 'png' | 'jpeg' } | null {
  if (!dataUrl || !dataUrl.startsWith('data:image/')) return null;
  const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/i);
  if (!match) return null;
  const extRaw = match[1].toLowerCase();
  const extension: 'png' | 'jpeg' = extRaw === 'jpg' || extRaw === 'jpeg' ? 'jpeg' : 'png';
  return { base64: match[2], extension };
}

function addSheetLetterhead(
  wb: ExcelJS.Workbook,
  ws: ExcelJS.Worksheet,
  client: ClientCompany,
  reportTitle: string,
  subtitle: string
): number {
  const logo = extractLogoImage(client.logoDataUrl);
  const textCol = logo ? 2 : 1;

  ws.getCell(1, textCol).value = client.name.toUpperCase();
  ws.getCell(1, textCol).font = { name: 'Calibri', size: 13, bold: true, color: { argb: 'FF102A43' } };

  ws.getCell(2, textCol).value = reportTitle;
  ws.getCell(2, textCol).font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF1E3A5F' } };

  ws.getCell(3, textCol).value = subtitle;
  ws.getCell(3, textCol).font = { name: 'Calibri', size: 9.5, italic: true, color: { argb: 'FF475569' } };

  if (logo) {
    ws.getRow(1).height = 20;
    ws.getRow(2).height = 18;
    ws.getRow(3).height = 18;
    try {
      const imgId = wb.addImage({ base64: logo.base64, extension: logo.extension });
      ws.addImage(imgId, {
        tl: { col: 0, row: 0 },
        ext: { width: 92, height: 48 },
      });
    } catch {
      // ignore invalid image buffer
    }
  }

  return 5;
}

function styleTableHeaderRow(row: ExcelJS.Row, colCount: number): void {
  row.height = 22;
  for (let c = 1; c <= colCount; c++) {
    const cell = row.getCell(c);
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF102A43' } };
    cell.alignment = { vertical: 'middle', horizontal: cell.alignment?.horizontal || 'left' };
  }
}

function formatAccountingCells(row: ExcelJS.Row, numericCols: number[]): void {
  for (const colIdx of numericCols) {
    const cell = row.getCell(colIdx);
    if (typeof cell.value === 'number') {
      cell.numFmt = '#,##0;(#,##0);"-"';
      cell.alignment = { vertical: 'middle', horizontal: 'right' };
    }
  }
}

function appendWorksheet10Sheet(
  wb: ExcelJS.Workbook,
  client: ClientCompany,
  startDate: string,
  endDate: string
): void {
  const wsData = computeWorksheet10Columns(client, startDate, endDate);
  const ws = wb.addWorksheet('Neraca Lajur 10 Kolom');
  ws.columns = [
    { width: 12 },
    { width: 34 },
    { width: 16 },
    { width: 16 },
    { width: 16 },
    { width: 16 },
    { width: 16 },
    { width: 16 },
    { width: 16 },
    { width: 16 },
    { width: 16 },
    { width: 16 },
  ];

  const startRow = addSheetLetterhead(
    wb,
    ws,
    client,
    'NERACA LAJUR (TRIAL BALANCE WORKSHEET 10 KOLOM)',
    `Periode: ${startDate} s/d ${endDate} | SAK EP | NPWP: ${client.npwp}`
  );

  const gRow = ws.getRow(startRow);
  gRow.values = [
    'Kode',
    'Nama Akun (COA)',
    'Neraca Saldo',
    '',
    'Penyesuaian (AJP)',
    '',
    'N. Saldo Disesuaikan',
    '',
    'Laba Rugi',
    '',
    'Neraca',
    '',
  ];
  styleTableHeaderRow(gRow, 12);
  ws.mergeCells(startRow, 3, startRow, 4);
  ws.mergeCells(startRow, 5, startRow, 6);
  ws.mergeCells(startRow, 7, startRow, 8);
  ws.mergeCells(startRow, 9, startRow, 10);
  ws.mergeCells(startRow, 11, startRow, 12);
  [3, 5, 7, 9, 11].forEach((c) => {
    gRow.getCell(c).alignment = { vertical: 'middle', horizontal: 'center' };
  });

  const subRow = ws.getRow(startRow + 1);
  subRow.values = [
    '',
    '',
    'Debit',
    'Kredit',
    'Debit',
    'Kredit',
    'Debit',
    'Kredit',
    'Debit',
    'Kredit',
    'Debit',
    'Kredit',
  ];
  subRow.font = { bold: true, color: { argb: 'FF102A43' } };
  subRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
  for (let c = 3; c <= 12; c++) {
    subRow.getCell(c).alignment = { vertical: 'middle', horizontal: 'right' };
  }

  ws.mergeCells(startRow, 1, startRow + 1, 1);
  ws.mergeCells(startRow, 2, startRow + 1, 2);

  wsData.rows.forEach((r) => {
    const hasVal =
      r.tbDebit ||
      r.tbCredit ||
      r.adjDebit ||
      r.adjCredit ||
      r.nsdDebit ||
      r.nsdCredit;
    if (!hasVal) return;
    const row = ws.addRow([
      r.account.code,
      r.account.name,
      r.tbDebit,
      r.tbCredit,
      r.adjDebit,
      r.adjCredit,
      r.nsdDebit,
      r.nsdCredit,
      r.isDebit,
      r.isCredit,
      r.bsDebit,
      r.bsCredit,
    ]);
    formatAccountingCells(row, [3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  });

  const totRow = ws.addRow([
    '',
    'JUMLAH',
    wsData.totals.tbDebit,
    wsData.totals.tbCredit,
    wsData.totals.adjDebit,
    wsData.totals.adjCredit,
    wsData.totals.nsdDebit,
    wsData.totals.nsdCredit,
    wsData.totals.isDebit,
    wsData.totals.isCredit,
    wsData.totals.bsDebit,
    wsData.totals.bsCredit,
  ]);
  totRow.font = { bold: true };
  totRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
  formatAccountingCells(totRow, [3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);

  const profitCol = wsData.netIncome >= 0 ? wsData.netIncome : 0;
  const lossCol = wsData.netIncome < 0 ? Math.abs(wsData.netIncome) : 0;
  const pnlRow = ws.addRow([
    '',
    wsData.netIncome >= 0 ? 'LABA BERSIH TAHUN BERJALAN' : 'RUGI BERSIH TAHUN BERJALAN',
    0,
    0,
    0,
    0,
    0,
    0,
    profitCol,
    lossCol,
    lossCol,
    profitCol,
  ]);
  pnlRow.font = { bold: true, color: { argb: 'FF102A43' } };
  pnlRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF3C7' } };
  formatAccountingCells(pnlRow, [3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);

  const finalRow = ws.addRow([
    '',
    'TOTAL AKHIR SEIMBANG',
    wsData.totals.tbDebit,
    wsData.totals.tbCredit,
    wsData.totals.adjDebit,
    wsData.totals.adjCredit,
    wsData.totals.nsdDebit,
    wsData.totals.nsdCredit,
    wsData.finalBalancedTotals.isDebit,
    wsData.finalBalancedTotals.isCredit,
    wsData.finalBalancedTotals.bsDebit,
    wsData.finalBalancedTotals.bsCredit,
  ]);
  finalRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  for (let c = 1; c <= 12; c++) {
    finalRow.getCell(c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF102A43' } };
  }
  formatAccountingCells(finalRow, [3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);

  ws.addRow([]);
  ws.addRow(['Disusun Oleh,', '', '', '', '', '', '', '', 'Mengetahui & Menyetujui,', '', '', '']);
  ws.addRow([client.consultantName || 'Konsultan Akuntansi', '', '', '', '', '', '', '', `${client.directorName || 'Direktur Utama'} (${client.name})`]);
}

export async function exportFullFinancialWorkbook(
  client: ClientCompany,
  startDate = '2026-01-01',
  endDate = '2026-12-31',
  incomeOverride?: IncomeStatementData,
  balanceOverride?: BalanceSheetData,
  pphOverride?: PphBadanComputation
): Promise<void> {
  const income = incomeOverride || computeIncomeStatement(client, startDate, endDate);
  const balance = balanceOverride || computeBalanceSheet(client, endDate);
  const cashFlow = computeCashFlowStatement(client, startDate, endDate);
  const equity = computeEquityChanges(client, startDate, endDate);
  const pph = pphOverride || computePphBadan(client, income, startDate, endDate);
  const ppn = computePpnSummary(client, startDate, endDate);
  const trialBalance = computeAccountBalances(client.accounts, client.journals, startDate, endDate);

  const wb = new ExcelJS.Workbook();
  wb.creator = 'Artha Integra Konsultan';
  wb.created = new Date();

  const periodLabel = `${startDate} s/d ${endDate}`;
  const taxTag = client.isPkp ? 'PKP' : 'Non-PKP';

  // 1. Laba Rugi (SAK EP)
  {
    const ws = wb.addWorksheet('Laba Rugi');
    ws.columns = [{ width: 16 }, { width: 48 }, { width: 10 }, { width: 22 }];
    const startRow = addSheetLetterhead(
      wb,
      ws,
      client,
      `LAPORAN LABA RUGI — SAK EP (${BUSINESS_TYPE_LABELS[client.businessType]} · ${taxTag})`,
      `Periode: ${periodLabel} | NPWP: ${client.npwp} | Dalam Rupiah Penuh`
    );

    const hRow = ws.getRow(startRow);
    hRow.values = ['Kode Akun', 'Uraian / Pos Laba Rugi', 'Catatan', 'Jumlah (Rp)'];
    hRow.getCell(3).alignment = { horizontal: 'center' };
    hRow.getCell(4).alignment = { horizontal: 'right' };
    styleTableHeaderRow(hRow, 4);

    const nonZeroRevenues = income.revenues.filter((r) => isNonZero(r.amount));
    const nonZeroSalesReturns = income.salesReturns.filter((r) => isNonZero(r.amount));
    const nonZeroCogs = income.cogsItems.filter((r) => isNonZero(r.amount));
    const nonZeroOpex = income.operatingExpenses.filter((r) => isNonZero(r.amount));
    const nonZeroOtherIncomes = income.otherIncomes.filter((r) => isNonZero(r.amount));
    const nonZeroOtherExpenses = income.otherExpenses.filter((r) => isNonZero(r.amount));
    const hasOtherItems = nonZeroOtherIncomes.length > 0 || nonZeroOtherExpenses.length > 0;

    const rows: { vals: (string | number)[]; style?: 'section' | 'subtotal' | 'total' }[] = [
      { vals: ['', 'PENDAPATAN', '', ''], style: 'section' },
      ...nonZeroRevenues.map((r) => ({ vals: [r.account.code, r.account.name, '4a', r.amount] })),
      ...nonZeroSalesReturns.map((r) => ({ vals: [r.account.code, r.account.name, '4a', -r.amount] })),
      { vals: ['', 'Pendapatan Neto', '4a', income.netRevenue], style: 'subtotal' },
      { vals: ['', 'BEBAN POKOK PENJUALAN', '', ''], style: 'section' },
      ...nonZeroCogs.map((r) => ({ vals: [r.account.code, r.account.name, '4b', -r.amount] })),
      { vals: ['', 'Jumlah Beban Pokok Penjualan', '4b', -income.totalCogs], style: 'subtotal' },
      { vals: ['', 'LABA BRUTO', '', income.grossProfit], style: 'subtotal' },
      { vals: ['', 'BEBAN USAHA', '', ''], style: 'section' },
      ...nonZeroOpex.map((r) => ({ vals: [r.account.code, r.account.name, '4c', -r.amount] })),
      { vals: ['', 'Jumlah Beban Usaha', '4c', -income.totalOperatingExpenses], style: 'subtotal' },
      { vals: ['', 'LABA USAHA', '', income.operatingProfit], style: 'subtotal' },
      ...(hasOtherItems
        ? [
            { vals: ['', 'PENGHASILAN (BEBAN) LAIN-LAIN', '', ''] as (string | number)[], style: 'section' as const },
            ...nonZeroOtherIncomes.map((r) => ({ vals: [r.account.code, r.account.name, '4d', r.amount] })),
            ...nonZeroOtherExpenses.map((r) => ({ vals: [r.account.code, r.account.name, '4d', -r.amount] })),
          ]
        : []),
      { vals: ['', 'LABA (RUGI) SEBELUM PAJAK PENGHASILAN', '', income.profitBeforeTax], style: 'total' },
    ];

    rows.forEach((item) => {
      const r = ws.addRow(item.vals);
      r.getCell(3).alignment = { horizontal: 'center' };
      formatAccountingCells(r, [4]);
      if (item.style === 'section') {
        r.font = { bold: true, color: { argb: 'FF102A43' } };
      } else if (item.style === 'subtotal') {
        r.font = { bold: true };
        r.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
      } else if (item.style === 'total') {
        r.font = { bold: true, color: { argb: 'FFFFFFFF' } };
        for (let c = 1; c <= 4; c++) {
          r.getCell(c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF102A43' } };
        }
      }
    });
  }

  // 2. Laporan Posisi Keuangan (Neraca - SAK EP)
  {
    const ws = wb.addWorksheet('Neraca');
    ws.columns = [{ width: 16 }, { width: 48 }, { width: 10 }, { width: 22 }];
    const startRow = addSheetLetterhead(
      wb,
      ws,
      client,
      `LAPORAN POSISI KEUANGAN (NERACA) — SAK EP · ${taxTag}`,
      `Per Tanggal: ${endDate} | NPWP: ${client.npwp} | Dalam Rupiah Penuh`
    );

    const hRow = ws.getRow(startRow);
    hRow.values = ['Kode Akun', 'Pos Laporan Posisi Keuangan', 'Catatan', 'Saldo (Rp)'];
    hRow.getCell(3).alignment = { horizontal: 'center' };
    hRow.getCell(4).alignment = { horizontal: 'right' };
    styleTableHeaderRow(hRow, 4);

    const nzCurrentAssets = balance.currentAssets.filter((r) => isNonZero(r.amount));
    const nzFixedAssets = balance.fixedAssets.filter((r) => isNonZero(r.amount));
    const nzAccumDepr = balance.accumulatedDepreciation.filter((r) => isNonZero(r.amount));
    const nzShortLiab = balance.shortTermLiabilities.filter((r) => isNonZero(r.amount));
    const nzLongLiab = balance.longTermLiabilities.filter((r) => isNonZero(r.amount));
    const nzEquity = balance.equityAccounts.filter((r) => isNonZero(r.amount));

    const rows: { vals: (string | number)[]; style?: 'section' | 'subtotal' | 'total' }[] = [
      { vals: ['', 'ASET LANCAR', '', ''], style: 'section' },
      ...nzCurrentAssets.map((r) => ({ vals: [r.account.code, r.account.name, '3a', r.amount] })),
      { vals: ['', 'Jumlah Aset Lancar', '', balance.totalCurrentAssets], style: 'subtotal' },
      ...(nzFixedAssets.length > 0 || nzAccumDepr.length > 0 || isNonZero(balance.totalFixedAssetsNet)
        ? [
            { vals: ['', 'ASET TIDAK LANCAR', '', ''] as (string | number)[], style: 'section' as const },
            ...nzFixedAssets.map((r) => ({ vals: [r.account.code, r.account.name, '3d', r.amount] })),
            ...nzAccumDepr.map((r) => ({ vals: [r.account.code, r.account.name, '3d', -r.amount] })),
            { vals: ['', 'Jumlah Aset Tidak Lancar (Neto)', '3d', balance.totalFixedAssetsNet], style: 'subtotal' as const },
          ]
        : []),
      { vals: ['', 'JUMLAH ASET', '', balance.totalAssets], style: 'total' },
      { vals: ['', 'LIABILITAS JANGKA PENDEK', '', ''], style: 'section' },
      ...nzShortLiab.map((r) => ({ vals: [r.account.code, r.account.name, '3e', r.amount] })),
      { vals: ['', 'Jumlah Liabilitas Jangka Pendek', '', balance.totalShortTermLiabilities], style: 'subtotal' },
      ...(nzLongLiab.length > 0
        ? [
            { vals: ['', 'LIABILITAS JANGKA PANJANG', '', ''] as (string | number)[], style: 'section' as const },
            ...nzLongLiab.map((r) => ({ vals: [r.account.code, r.account.name, '3e', r.amount] })),
          ]
        : []),
      { vals: ['', 'Jumlah Liabilitas', '', balance.totalLiabilities], style: 'subtotal' },
      { vals: ['', 'EKUITAS', '', ''], style: 'section' },
      ...nzEquity.map((r) => ({ vals: [r.account.code, r.account.name, '3f', r.amount] })),
      ...(isNonZero(balance.currentPeriodNetIncome)
        ? [{ vals: ['', 'Saldo Laba — Tahun Berjalan', '3f', balance.currentPeriodNetIncome] }]
        : []),
      { vals: ['', 'Jumlah Ekuitas', '', balance.totalEquity], style: 'subtotal' },
      { vals: ['', 'JUMLAH LIABILITAS DAN EKUITAS', '', balance.totalLiabilitiesAndEquity], style: 'total' },
    ];

    rows.forEach((item) => {
      const r = ws.addRow(item.vals);
      r.getCell(3).alignment = { horizontal: 'center' };
      formatAccountingCells(r, [4]);
      if (item.style === 'section') {
        r.font = { bold: true, color: { argb: 'FF102A43' } };
      } else if (item.style === 'subtotal') {
        r.font = { bold: true };
        r.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
      } else if (item.style === 'total') {
        r.font = { bold: true, color: { argb: 'FFFFFFFF' } };
        for (let c = 1; c <= 4; c++) {
          r.getCell(c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF102A43' } };
        }
      }
    });
  }

  // 3. Arus Kas & Perubahan Ekuitas (SAK EP)
  {
    const ws = wb.addWorksheet('Arus Kas & Ekuitas');
    ws.columns = [{ width: 48 }, { width: 22 }, { width: 22 }];
    const startRow = addSheetLetterhead(
      wb,
      ws,
      client,
      'LAPORAN ARUS KAS & PERUBAHAN EKUITAS — SAK EP',
      `Periode: ${periodLabel} | Metode Tidak Langsung`
    );

    const hRow = ws.getRow(startRow);
    hRow.values = ['ARUS KAS (METODE TIDAK LANGSUNG)', 'Jumlah (Rp)', ''];
    hRow.getCell(2).alignment = { horizontal: 'right' };
    styleTableHeaderRow(hRow, 3);

    const akData: { label: string; amount: number; alwaysShow?: boolean }[] = [
      { label: 'Laba (Rugi) Sebelum Pajak Penghasilan', amount: cashFlow.profitBeforeTax, alwaysShow: true },
      { label: 'Penyesuaian Penyusutan Aset Tetap', amount: cashFlow.depreciationAddBack },
      { label: 'Perubahan Piutang Usaha', amount: cashFlow.changeReceivables },
      { label: 'Perubahan Persediaan', amount: cashFlow.changeInventory },
      { label: 'Perubahan Aset Lancar Lainnya', amount: cashFlow.changeOtherCurrentAssets },
      { label: 'Perubahan Utang Usaha & Utang Pajak', amount: cashFlow.changePayablesAndTax },
      { label: 'Arus Kas Neto Aktivitas Operasi', amount: cashFlow.netCashOperating, alwaysShow: true },
      { label: 'Arus Kas Neto Aktivitas Investasi', amount: cashFlow.netCashInvesting },
      { label: 'Arus Kas Neto Aktivitas Pendanaan', amount: cashFlow.netCashFinancing },
      { label: 'Kenaikan (Penurunan) Neto Kas & Setara Kas', amount: cashFlow.netCashIncrease, alwaysShow: true },
      { label: 'Kas & Setara Kas Awal Periode', amount: cashFlow.openingCashAndBank, alwaysShow: true },
      { label: 'KAS & SETARA KAS AKHIR PERIODE', amount: cashFlow.endingCashAndBankLedger, alwaysShow: true },
    ];
    akData
      .filter((item) => item.alwaysShow || isNonZero(item.amount))
      .forEach((item) => {
        const r = ws.addRow([item.label, item.amount]);
        formatAccountingCells(r, [2]);
      });

    ws.addRow([]);
    const eqHeader = ws.addRow(['LAPORAN PERUBAHAN EKUITAS', 'Modal Disetor / Saldo', '']);
    styleTableHeaderRow(eqHeader, 3);
    const eqData: { label: string; amount: number; alwaysShow?: boolean }[] = [
      { label: 'Modal Disetor Awal Periode', amount: equity.openingPaidInCapital },
      { label: 'Saldo Laba Awal Periode', amount: equity.openingRetainedEarnings },
      { label: 'Penambahan Modal Periode Berjalan', amount: equity.periodCapitalInjection },
      { label: 'Laba (Rugi) Periode Berjalan', amount: equity.periodNetIncome },
      { label: 'Dividen / Prive', amount: -equity.periodDrawings },
      { label: 'TOTAL EKUITAS AKHIR PERIODE', amount: equity.endingTotalEquity, alwaysShow: true },
    ];
    eqData
      .filter((item) => item.alwaysShow || isNonZero(item.amount))
      .forEach((item) => {
        const r = ws.addRow([item.label, item.amount]);
        formatAccountingCells(r, [2]);
      });
  }

  // 4. Buku Besar Rinci
  {
    const ws = wb.addWorksheet('Buku Besar Rinci');
    ws.columns = [
      { width: 12 },
      { width: 28 },
      { width: 12 },
      { width: 16 },
      { width: 36 },
      { width: 16 },
      { width: 16 },
      { width: 18 },
    ];
    const startRow = addSheetLetterhead(
      wb,
      ws,
      client,
      'BUKU BESAR RINCI PER AKUN',
      `Periode: ${periodLabel}`
    );
    const hRow = ws.getRow(startRow);
    hRow.values = ['Kode Akun', 'Nama Akun', 'Tanggal', 'Referensi', 'Uraian', 'Debit', 'Kredit', 'Saldo Berjalan'];
    styleTableHeaderRow(hRow, 8);

    for (const acc of client.accounts) {
      const ledger = computeGeneralLedger(acc, client.journals, startDate, endDate);
      if (ledger.openingBalance === 0 && ledger.entries.length === 0) continue;
      const openRow = ws.addRow([acc.code, acc.name, startDate, '-', 'Saldo Awal Periode', 0, 0, ledger.openingBalance]);
      formatAccountingCells(openRow, [6, 7, 8]);
      for (const entry of ledger.entries) {
        const r = ws.addRow([
          acc.code,
          acc.name,
          entry.date,
          entry.refNumber,
          entry.description,
          entry.debit,
          entry.credit,
          entry.runningBalance,
        ]);
        formatAccountingCells(r, [6, 7, 8]);
      }
    }
  }

  // 5. Neraca Saldo
  {
    const ws = wb.addWorksheet('Neraca Saldo');
    ws.columns = [
      { width: 14 },
      { width: 36 },
      { width: 20 },
      { width: 18 },
      { width: 18 },
      { width: 18 },
      { width: 18 },
    ];
    const startRow = addSheetLetterhead(
      wb,
      ws,
      client,
      'NERACA SALDO (TRIAL BALANCE)',
      `Periode: ${periodLabel}`
    );
    const hRow = ws.getRow(startRow);
    hRow.values = ['Kode Akun', 'Nama Akun', 'Kategori', 'Saldo Awal', 'Mutasi Debit', 'Mutasi Kredit', 'Saldo Akhir'];
    styleTableHeaderRow(hRow, 7);

    trialBalance
      .filter(
        (r) =>
          isNonZero(r.openingBalance) ||
          isNonZero(r.periodDebit) ||
          isNonZero(r.periodCredit) ||
          isNonZero(r.endingBalance)
      )
      .forEach((r) => {
        const row = ws.addRow([
          r.account.code,
          r.account.name,
          r.account.category,
          r.openingBalance,
          r.periodDebit,
          r.periodCredit,
          r.endingBalance,
        ]);
        formatAccountingCells(row, [4, 5, 6, 7]);
      });
  }

  // 5b. Neraca Lajur (10 Kolom)
  appendWorksheet10Sheet(wb, client, startDate, endDate);

  // 6. Aset Tetap
  {
    const ws = wb.addWorksheet('Aset Tetap');
    ws.columns = [
      { width: 12 },
      { width: 32 },
      { width: 14 },
      { width: 18 },
      { width: 18 },
      { width: 18 },
      { width: 18 },
    ];
    const startRow = addSheetLetterhead(
      wb,
      ws,
      client,
      'DAFTAR ASET TETAP & PENYUSUTAN KOMERSIAL VS FISKAL',
      `Tahun Buku ${client.fiscalYear}`
    );
    const hRow = ws.getRow(startRow);
    hRow.values = ['Kode', 'Nama Aset', 'Tgl Perolehan', 'Harga Perolehan', 'Komersial/Thn', 'Fiskal/Thn', 'Selisih Fiskal'];
    styleTableHeaderRow(hRow, 7);

    client.fixedAssets.forEach((fa) => {
      const r = computeFixedAssetRow(fa);
      const row = ws.addRow([
        fa.code,
        fa.name,
        fa.acquisitionDate,
        fa.cost,
        r.commercialAnnual,
        r.taxAnnual,
        r.fiscalDifferenceAnnual,
      ]);
      formatAccountingCells(row, [4, 5, 6, 7]);
    });
  }

  // 7. PPN Masa & PPh Potput
  {
    const ws = wb.addWorksheet('PPN & Potput');
    ws.columns = [
      { width: 14 },
      { width: 16 },
      { width: 24 },
      { width: 30 },
      { width: 16 },
      { width: 10 },
      { width: 16 },
      { width: 14 },
    ];
    const startRow = addSheetLetterhead(
      wb,
      ws,
      client,
      `REKAP PPN MASA & PPH POTPUT (${taxTag})`,
      `Periode: ${periodLabel}`
    );
    const hRow = ws.getRow(startRow);
    hRow.values = ['Ringkasan PPN Masa', 'Jumlah (Rp)'];
    styleTableHeaderRow(hRow, 2);
    [
      ['PPN Keluaran', ppn.ppnKeluaran],
      ['PPN Masukan', ppn.ppnMasukan],
      ['PPN Kurang / (Lebih) Bayar', ppn.ppnNetPayable],
    ].forEach((pair) => {
      const r = ws.addRow(pair);
      formatAccountingCells(r, [2]);
    });
    ws.addRow([]);
    const pHeader = ws.addRow(['Tanggal', 'Jenis Pajak', 'Pihak Dipotong', 'Keterangan', 'Bruto', 'Tarif %', 'PPh Dipotong', 'Status']);
    styleTableHeaderRow(pHeader, 8);
    client.withholdingTaxes.forEach((w) => {
      const r = ws.addRow([
        w.date,
        w.taxType.toUpperCase(),
        w.counterpartyName,
        w.description,
        w.grossAmount,
        w.taxRatePercent,
        w.taxAmount,
        w.status,
      ]);
      formatAccountingCells(r, [5, 7]);
    });
  }

  // 8. PPh Badan
  {
    const ws = wb.addWorksheet('PPh Badan');
    ws.columns = [{ width: 44 }, { width: 10 }, { width: 20 }, { width: 22 }, { width: 22 }, { width: 20 }];
    const startRow = addSheetLetterhead(
      wb,
      ws,
      client,
      'LAPORAN RUGI LABA FISKAL & PPH BADAN',
      `Cut-off: ${endDate} | Tahun Pajak: ${client.fiscalYear} | NPWP: ${client.npwp}`
    );
    const fiscalSheet = computeFiscalIncomeSheet(client, startDate, endDate);
    const fp = fiscalSheet.pph;
    const hRow = ws.getRow(startRow);
    hRow.values = ['Description', 'Ref', 'KOMERSIAL', 'KOREKSI FISKAL POSITIF', 'KOREKSI FISKAL NEGATIVE', 'PER FISKAL'];
    styleTableHeaderRow(hRow, 6);

    const nzFiscalSales = fiscalSheet.sales.rows.filter(
      (r) => isNonZero(r.commercial) || isNonZero(r.positiveAdj) || isNonZero(r.negativeAdj) || isNonZero(r.fiscal)
    );
    const nzFiscalCogs = fiscalSheet.cogs.rows.filter(
      (r) => isNonZero(r.commercial) || isNonZero(r.positiveAdj) || isNonZero(r.negativeAdj) || isNonZero(r.fiscal)
    );
    const nzFiscalOpex = fiscalSheet.opex.rows.filter(
      (r) => isNonZero(r.commercial) || isNonZero(r.positiveAdj) || isNonZero(r.negativeAdj) || isNonZero(r.fiscal)
    );
    const nzFiscalOther = fiscalSheet.otherItems.rows.filter(
      (r) => isNonZero(r.commercial) || isNonZero(r.positiveAdj) || isNonZero(r.negativeAdj) || isNonZero(r.fiscal)
    );

    const pphRows: (string | number)[][] = [
      ['PENJUALAN :', '', '', '', '', ''],
      ...nzFiscalSales.map((r) => [r.label, r.refCode, r.commercial, r.positiveAdj, r.negativeAdj, r.fiscal]),
      ['TOTAL PENJUALAN', '', fiscalSheet.sales.totalCommercial, fiscalSheet.sales.totalPositiveAdj, fiscalSheet.sales.totalNegativeAdj, fiscalSheet.sales.totalFiscal],
      ['BIAYA LANGSUNG', '', '', '', '', ''],
      ...nzFiscalCogs.map((r) => [r.label, r.refCode, r.commercial, r.positiveAdj, r.negativeAdj, r.fiscal]),
      ['TOTAL HPP', '', fiscalSheet.cogs.totalCommercial, fiscalSheet.cogs.totalPositiveAdj, fiscalSheet.cogs.totalNegativeAdj, fiscalSheet.cogs.totalFiscal],
      ['LABA KOTOR', '', fiscalSheet.grossProfit.commercial, fiscalSheet.grossProfit.positiveAdj, fiscalSheet.grossProfit.negativeAdj, fiscalSheet.grossProfit.fiscal],
      ['BIAYA ADM & UMUM', '', '', '', '', ''],
      ...nzFiscalOpex.map((r) => [r.label, r.refCode, r.commercial, r.positiveAdj, r.negativeAdj, r.fiscal]),
      ['TOTAL BIAYA PENJUALAN, ADM & UMUM', '', fiscalSheet.opex.totalCommercial, fiscalSheet.opex.totalPositiveAdj, fiscalSheet.opex.totalNegativeAdj, fiscalSheet.opex.totalFiscal],
      ['Laba Usaha', '', fiscalSheet.operatingProfit.commercial, fiscalSheet.operatingProfit.positiveAdj, fiscalSheet.operatingProfit.negativeAdj, fiscalSheet.operatingProfit.fiscal],
      ...(nzFiscalOther.length > 0
        ? [
            ['PENDAPATAN & BIAYA DILUAR USAHA', '', '', '', '', ''],
            ...nzFiscalOther.map((r) => [r.label, r.refCode, r.commercial, r.positiveAdj, r.negativeAdj, r.fiscal]),
            ['TOTAL PENDAPATAN & BIAYA DILUAR USAHA', '', fiscalSheet.otherItems.totalCommercial, fiscalSheet.otherItems.totalPositiveAdj, fiscalSheet.otherItems.totalNegativeAdj, fiscalSheet.otherItems.totalFiscal],
          ]
        : []),
      ['LABA/(RUGI) SEBELUM PAJAK', '', fiscalSheet.profitBeforeTax.commercial, fiscalSheet.profitBeforeTax.positiveAdj, fiscalSheet.profitBeforeTax.negativeAdj, fiscalSheet.profitBeforeTax.fiscal],
      ...(client.pphConfig.includePphInAfterTaxRow && isNonZero(fp.taxBeforeCredits)
        ? [['PPH BADAN', '', fp.taxBeforeCredits, '', '', fp.taxBeforeCredits]]
        : []),
      ['LABA SETELAH PAJAK', '', fiscalSheet.profitAfterTax.commercial, fiscalSheet.profitAfterTax.positiveAdj, fiscalSheet.profitAfterTax.negativeAdj, fiscalSheet.profitAfterTax.fiscal],
      [],
      ['PERHITUNGAN PPH BADAN', '', 'Dasar Pengenaan', 'PPh Terutang', '', ''],
      ...(fp.scheme === 'pasal_31e'
        ? [
            ...(isNonZero(fp.facilityPortion) || isNonZero(fp.taxOnFacility)
              ? [['FASILITAS (DIBAWAH 4,8M)', '', fp.facilityPortion, fp.taxOnFacility]]
              : []),
            ...(isNonZero(fp.nonFacilityPortion) || isNonZero(fp.taxOnNonFacility)
              ? [[fp.grossTurnover <= 50_000_000_000 ? 'NON FASILITAS (DIBAWAH 50M)' : 'NON FASILITAS (DIATAS 50M)', '', fp.nonFacilityPortion, fp.taxOnNonFacility]]
              : []),
            ['TOTAL PPH', '', fp.taxableIncomeRounded, fp.taxBeforeCredits],
          ]
        : fp.scheme === 'pasal_17'
        ? [
            ['TARIF UMUM PASAL 17 (22%)', '', fp.taxableIncomeRounded, fp.taxBeforeCredits],
            ['TOTAL PPH', '', fp.taxableIncomeRounded, fp.taxBeforeCredits],
          ]
        : [
            ['PPH FINAL UMKM PP 55/2022 (0,5%)', '', fp.grossTurnover, fp.taxBeforeCredits],
            ['TOTAL PPH', '', fp.grossTurnover, fp.taxBeforeCredits],
          ]),
      ...(fp.effectivePph22Credit > 0 ? [['PPH 22', '', fp.effectivePph22Credit, '']] : []),
      ...(fp.effectivePph23Credit > 0 ? [['PPH 23', '', fp.effectivePph23Credit, '']] : []),
      ...(fp.effectivePph25Credit > 0 ? [['PPH 29 YANG SUDAH DI BAYAR', '', fp.effectivePph25Credit, '']] : []),
      ...(isNonZero(fp.totalTaxCredits) ? [['TOTAL KREDIT PAJAK', '', '', fp.totalTaxCredits]] : []),
      ['PPH 29 TERHUTANG KURANG BAYAR/(LEBIH BAYAR)', '', '', fp.taxPayableOrOverpaid],
      [],
      ['PERHITUNGAN ANGSURAN PPH PASAL 25 TAHUN BERIKUTNYA (BAGIAN E)', '', '', ''],
      ['1. Penghasilan Neto Fiskal Tahun Berjalan', '', '', fp.fiscalNetIncome],
      ...(isNonZero(fp.pph25IrregularIncome) ? [['2. (-) Penghasilan Tidak Teratur', '', '', fp.pph25IrregularIncome]] : []),
      ...(isNonZero(fp.pph25LossCompensation) ? [['3. (-) Kompensasi Kerugian Fiskal', '', '', fp.pph25LossCompensation]] : []),
      ['4. Penghasilan Kena Pajak Dasar PPh Pasal 25', '', '', fp.pph25RegularIncomeBasis],
      ['5. PPh Terutang Dasar Angsuran Pasal 25', '', '', fp.pph25TaxOnRegularBasis],
      ...(isNonZero(fp.pph25PriorYearCredits) ? [['6. (-) Kredit Pajak PPh Pasal 22 & PPh Pasal 23', '', '', fp.pph25PriorYearCredits]] : []),
      ['7. PPh yang Harus Dibayar Sendiri (Tahunan)', '', '', fp.pph25AnnualSelfPaidTax],
      ['8. ANGSURAN PPH PASAL 25 PER BULAN', '', '', fp.pph25MonthlyInstallment],
    ];
    pphRows.forEach((vals) => {
      const r = ws.addRow(vals);
      formatAccountingCells(r, [3, 4, 5, 6]);
    });

    ws.addRow([]);
    ws.addRow([
      'Disusun & Direkonsiliasi Oleh,',
      '',
      '',
      '',
      'Mengetahui & Menyetujui,',
      '',
    ]);
    ws.addRow([
      'Konsultan Pajak & Akuntansi',
      '',
      '',
      '',
      client.name,
      '',
    ]);
    ws.addRow([]);
    ws.addRow([]);
    ws.addRow([
      client.consultantName || 'Konsultan Pajak',
      '',
      '',
      '',
      `${client.directorName || 'Direktur Utama'} (Direktur Utama)`,
      '',
    ]);
  }

  // 9. Rekonsiliasi Bank
  {
    const ws = wb.addWorksheet('Rekonsiliasi Bank');
    ws.columns = [{ width: 42 }, { width: 22 }];
    const rec = client.reconciliation;
    const bookBankBal =
      trialBalance.find((b) => b.account.code === (rec.bankAccountCode || '1-1200'))?.endingBalance || 0;
    const adjBank =
      (rec.statementEndingBalance || 0) +
      (rec.depositInTransit || 0) -
      (rec.outstandingChecks || 0) +
      (rec.bankErrorCorrection || 0);
    const adjBook =
      bookBankBal +
      (rec.bookInterestIncome || 0) -
      (rec.bookBankAdminFee || 0) +
      (rec.bookOtherCorrection || 0);

    const startRow = addSheetLetterhead(
      wb,
      ws,
      client,
      'KERTAS KERJA REKONSILIASI BANK',
      `Akun Bank: ${rec.bankAccountCode} | Cut-off: ${rec.statementEndingDate}`
    );
    const hRow = ws.getRow(startRow);
    hRow.values = ['Uraian Rekonsiliasi', 'Jumlah (Rp)'];
    styleTableHeaderRow(hRow, 2);

    const recRows: { label: string; amount: number; alwaysShow?: boolean }[] = [
      { label: 'Saldo Akhir Rekening Koran', amount: rec.statementEndingBalance, alwaysShow: true },
      { label: '(+) Setoran Dalam Perjalanan', amount: rec.depositInTransit },
      { label: '(-) Cek / Giro Beredar', amount: -rec.outstandingChecks },
      { label: '(+/-) Koreksi Bank', amount: rec.bankErrorCorrection },
      { label: 'Saldo Bank Disesuaikan', amount: adjBank, alwaysShow: true },
      { label: 'Saldo Buku Besar Perusahaan', amount: bookBankBal, alwaysShow: true },
      { label: '(+) Jasa Giro / Bunga Bank', amount: rec.bookInterestIncome },
      { label: '(-) Biaya Admin Bank', amount: -rec.bookBankAdminFee },
      { label: '(+/-) Koreksi Buku', amount: rec.bookOtherCorrection },
      { label: 'Saldo Buku Disesuaikan', amount: adjBook, alwaysShow: true },
      { label: 'Selisih Rekonsiliasi', amount: adjBank - adjBook, alwaysShow: true },
    ];
    recRows
      .filter((item) => item.alwaysShow || isNonZero(item.amount))
      .forEach((item) => {
        const r = ws.addRow([item.label, item.amount]);
        formatAccountingCells(r, [2]);
      });
  }

  // 10. Jurnal Umum
  {
    const ws = wb.addWorksheet('Jurnal Umum');
    ws.columns = [
      { width: 12 },
      { width: 18 },
      { width: 38 },
      { width: 12 },
      { width: 30 },
      { width: 16 },
      { width: 16 },
    ];
    const startRow = addSheetLetterhead(
      wb,
      ws,
      client,
      'JURNAL UMUM & BUKU HARIAN',
      `Periode: ${periodLabel}`
    );
    const hRow = ws.getRow(startRow);
    hRow.values = ['Tanggal', 'No. Referensi', 'Keterangan Jurnal', 'Kode Akun', 'Nama Akun', 'Debit', 'Kredit'];
    styleTableHeaderRow(hRow, 7);

    const accountMap = new Map(client.accounts.map((a) => [a.code, a.name]));
    for (const j of client.journals) {
      for (const l of j.lines) {
        const r = ws.addRow([
          j.date,
          j.refNumber,
          j.description,
          l.accountCode,
          accountMap.get(l.accountCode) || l.accountCode,
          l.debit,
          l.credit,
        ]);
        formatAccountingCells(r, [6, 7]);
      }
    }
  }

  // 11. Stock Opname (if any)
  if ((client.stockOpnames || []).length > 0) {
    const ws = wb.addWorksheet('Stock Opname');
    ws.columns = [
      { width: 12 },
      { width: 16 },
      { width: 14 },
      { width: 28 },
      { width: 12 },
      { width: 12 },
      { width: 12 },
      { width: 16 },
      { width: 18 },
    ];
    const startRow = addSheetLetterhead(
      wb,
      ws,
      client,
      'BERITA ACARA & HASIL STOCK OPNAME',
      `Tahun Buku ${client.fiscalYear}`
    );
    const hRow = ws.getRow(startRow);
    hRow.values = ['Tanggal', 'No. Dokumen', 'SKU', 'Nama Barang', 'Stok Sistem', 'Stok Fisik', 'Selisih', 'HPP/Unit', 'Nilai Selisih'];
    styleTableHeaderRow(hRow, 9);

    for (const so of client.stockOpnames || []) {
      for (const l of so.lines) {
        const r = ws.addRow([
          so.date,
          so.docNo,
          l.sku,
          l.itemName,
          l.systemQty,
          l.physicalQty,
          l.varianceQty,
          l.unitCost,
          l.varianceValue,
        ]);
        formatAccountingCells(r, [8, 9]);
      }
    }
  }

  // 12. SPT PPh 21 Gaji (if any)
  if ((client.payrollEntries || []).length > 0) {
    const ws = wb.addWorksheet('SPT PPh 21 Gaji');
    ws.columns = [
      { width: 12 },
      { width: 24 },
      { width: 20 },
      { width: 14 },
      { width: 18 },
      { width: 18 },
      { width: 12 },
      { width: 18 },
      { width: 18 },
    ];
    const startRow = addSheetLetterhead(
      wb,
      ws,
      client,
      'DAFTAR PEMOTONGAN PPH PASAL 21 KARYAWAN (TER)',
      `Tahun Buku ${client.fiscalYear} | NPWP: ${client.npwp}`
    );
    const hRow = ws.getRow(startRow);
    hRow.values = ['Masa', 'Nama Karyawan', 'NIK / NPWP', 'PTKP / TER', 'Gaji & Tunjangan', 'Bruto Pajak', 'Tarif TER %', 'PPh 21 Dipotong', 'Gaji Bersih (THP)'];
    styleTableHeaderRow(hRow, 9);

    for (const p of client.payrollEntries || []) {
      const r = ws.addRow([
        p.periodMonth,
        p.employeeName,
        p.nikOrNpwp,
        `${p.ptkpStatus} (Kat ${p.terCategory})`,
        p.basicSalary + p.allowances + p.overtime + p.bonusOrThr,
        p.grossTaxableIncome,
        p.terRatePercent,
        p.pph21Amount,
        p.netTakeHomePay,
      ]);
      formatAccountingCells(r, [5, 6, 8, 9]);
    }
  }

  // 13. Daftar Nominatif 1771 (if any)
  if ((client.nominativeList || []).length > 0) {
    const ws = wb.addWorksheet('Daftar Nominatif 1771');
    ws.columns = [
      { width: 6 },
      { width: 12 },
      { width: 14 },
      { width: 11 },
      { width: 32 },
      { width: 26 },
      { width: 24 },
      { width: 24 },
      { width: 20 },
      { width: 18 },
      { width: 14 },
    ];
    const startRow = addSheetLetterhead(
      wb,
      ws,
      client,
      'LAMPIRAN DAFTAR NOMINATIF ENTERTAINMENT & PROMOSI (SPT 1771)',
      `Tahun Pajak ${client.fiscalYear} | NPWP: ${client.npwp}`
    );
    const hRow = ws.getRow(startRow);
    hRow.values = [
      'No',
      'Tanggal',
      'Kategori',
      'Kode Akun',
      'Tempat & Jenis / Media',
      'Alamat',
      'Nama Relasi / Penerima',
      'Perusahaan & Jenis Usaha',
      'NPWP / NIK',
      'Jumlah (Rp)',
      'Bukti Sah',
    ];
    styleTableHeaderRow(hRow, 11);

    (client.nominativeList || []).forEach((item, idx) => {
      const r = ws.addRow([
        idx + 1,
        item.date,
        item.category === 'entertainment' ? 'Entertainment' : 'Promosi',
        item.accountCode,
        item.placeAndType,
        item.address,
        `${item.recipientName}${item.recipientPosition && item.recipientPosition !== '-' ? ` (${item.recipientPosition})` : ''}`,
        `${item.recipientCompany} — ${item.businessType}`,
        item.recipientNpwp,
        item.amount,
        item.hasProof ? 'Sah' : 'Tanpa Bukti',
      ]);
      formatAccountingCells(r, [10]);
    });

    ws.addRow([]);
    ws.addRow(['Disusun Oleh,', '', '', '', '', '', '', 'Mengetahui & Menyetujui,', '', '', '']);
    ws.addRow([client.consultantName || 'Konsultan Pajak', '', '', '', '', '', '', `${client.directorName || 'Direktur Utama'} (${client.name})`]);
  }

  const fileName = `Laporan_Keuangan_${sanitizeFileName(client.name)}_${client.fiscalYear}.xlsx`;
  await downloadExcelJsWorkbook(wb, fileName);
}

export async function exportWorksheet10Workbook(
  client: ClientCompany,
  startDate = '2026-01-01',
  endDate = '2026-12-31'
): Promise<void> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Artha Integra Konsultan';
  wb.created = new Date();
  appendWorksheet10Sheet(wb, client, startDate, endDate);
  const fileName = `Neraca_Lajur_10Kolom_${sanitizeFileName(client.name)}_${endDate}.xlsx`;
  await downloadExcelJsWorkbook(wb, fileName);
}

export async function exportNominativeWorkbook(client: ClientCompany): Promise<void> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Artha Integra Konsultan';
  wb.created = new Date();

  const ws = wb.addWorksheet('Daftar Nominatif SPT 1771');
  ws.columns = [
    { width: 6 },
    { width: 12 },
    { width: 14 },
    { width: 11 },
    { width: 32 },
    { width: 26 },
    { width: 24 },
    { width: 24 },
    { width: 20 },
    { width: 18 },
    { width: 14 },
  ];
  const startRow = addSheetLetterhead(
    wb,
    ws,
    client,
    'LAMPIRAN DAFTAR NOMINATIF BIAYA ENTERTAINMENT & PROMOSI (SPT 1771)',
    `Tahun Pajak ${client.fiscalYear} | NPWP: ${client.npwp} | SE-27/PJ.22/1986 & PMK 02/PMK.03/2010`
  );
  const hRow = ws.getRow(startRow);
  hRow.values = [
    'No',
    'Tanggal',
    'Kategori',
    'Kode Akun',
    'Tempat & Bentuk Jamuan / Media',
    'Alamat',
    'Nama & Jabatan Relasi',
    'Perusahaan & Jenis Usaha',
    'NPWP / NIK',
    'Jumlah (Rp)',
    'Status Bukti',
  ];
  styleTableHeaderRow(hRow, 11);

  const list = client.nominativeList || [];
  list.forEach((item, idx) => {
    const r = ws.addRow([
      idx + 1,
      item.date,
      item.category === 'entertainment' ? 'Entertainment' : 'Promosi',
      item.accountCode,
      item.placeAndType,
      item.address,
      `${item.recipientName}${item.recipientPosition && item.recipientPosition !== '-' ? ` (${item.recipientPosition})` : ''}`,
      `${item.recipientCompany} — ${item.businessType}`,
      item.recipientNpwp,
      item.amount,
      item.hasProof ? 'Sah' : 'Tanpa Bukti',
    ]);
    formatAccountingCells(r, [10]);
  });

  const totRow = ws.addRow([
    '',
    'TOTAL',
    `${list.length} Baris`,
    '',
    '',
    '',
    '',
    '',
    '',
    list.reduce((s, n) => s + n.amount, 0),
    '',
  ]);
  totRow.font = { bold: true };
  formatAccountingCells(totRow, [10]);

  ws.addRow([]);
  ws.addRow(['Disusun Oleh,', '', '', '', '', '', '', 'Mengetahui & Menyetujui,', '', '', '']);
  ws.addRow([client.consultantName || 'Konsultan Pajak', '', '', '', '', '', '', `${client.directorName || 'Direktur Utama'} (${client.name})`]);

  const fileName = `Daftar_Nominatif_1771_${sanitizeFileName(client.name)}_${client.fiscalYear}.xlsx`;
  await downloadExcelJsWorkbook(wb, fileName);
}

export async function exportPph21PayrollWorkbook(client: ClientCompany): Promise<void> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Artha Integra Konsultan';
  wb.created = new Date();
  const entries = client.payrollEntries || [];

  const ws1 = wb.addWorksheet('SPT Masa PPh 21 (TER)');
  ws1.columns = [
    { width: 12 },
    { width: 24 },
    { width: 20 },
    { width: 18 },
    { width: 15 },
    { width: 18 },
    { width: 18 },
    { width: 12 },
    { width: 18 },
    { width: 18 },
  ];
  const s1 = addSheetLetterhead(
    wb,
    ws1,
    client,
    'SPT MASA PPH PASAL 21 — PERHITUNGAN GAJI (TER PMK 168/2023)',
    `Tahun Pajak: ${client.fiscalYear} | NPWP Pemotong: ${client.npwp}`
  );
  const h1 = ws1.getRow(s1);
  h1.values = [
    'Masa Pajak',
    'Nama Karyawan',
    'NIK / NPWP',
    'Jabatan',
    'PTKP / TER',
    'Gaji & Tunjangan',
    'Bruto Pajak',
    'Tarif TER %',
    'PPh 21 Dipotong',
    'Take-Home Pay',
  ];
  styleTableHeaderRow(h1, 10);

  for (const p of entries) {
    const r = ws1.addRow([
      p.periodMonth,
      p.employeeName,
      p.nikOrNpwp,
      p.position,
      `${p.ptkpStatus} (${p.terCategory})`,
      p.basicSalary + p.allowances + p.overtime + p.bonusOrThr,
      p.grossTaxableIncome,
      p.terRatePercent,
      p.pph21Amount,
      p.netTakeHomePay,
    ]);
    formatAccountingCells(r, [6, 7, 9, 10]);
  }
  const totRow = ws1.addRow([
    'TOTAL',
    `${entries.length} Baris Gaji`,
    '',
    '',
    '',
    entries.reduce((s, p) => s + p.basicSalary + p.allowances + p.overtime + p.bonusOrThr, 0),
    entries.reduce((s, p) => s + p.grossTaxableIncome, 0),
    '',
    entries.reduce((s, p) => s + p.pph21Amount, 0),
    entries.reduce((s, p) => s + p.netTakeHomePay, 0),
  ]);
  totRow.font = { bold: true };
  formatAccountingCells(totRow, [6, 7, 9, 10]);

  ws1.addRow([]);
  ws1.addRow(['Disusun Oleh,', '', '', '', '', '', '', 'Mengetahui / Pemotong Pajak,']);
  ws1.addRow([client.consultantName, '', '', '', '', '', '', `${client.directorName} (${client.name})`]);

  const ws2 = wb.addWorksheet('Simulasi Tahunan 1721-A1');
  ws2.columns = [
    { width: 24 },
    { width: 20 },
    { width: 14 },
    { width: 18 },
    { width: 18 },
    { width: 18 },
    { width: 18 },
    { width: 18 },
    { width: 18 },
    { width: 18 },
  ];
  const s2 = addSheetLetterhead(
    wb,
    ws2,
    client,
    'SIMULASI REKONSILIASI TAHUNAN PPH 21 (1721-A1 PASAL 17)',
    `Tahun Pajak: ${client.fiscalYear}`
  );
  const h2 = ws2.getRow(s2);
  h2.values = [
    'Nama Karyawan',
    'NIK / NPWP',
    'PTKP · Bln',
    'Bruto Setahun',
    'Biaya Jabatan & BPJS',
    'Neto Setahun',
    'PTKP',
    'PKP Dibulatkan',
    'PPh 21 Setahun',
    'Selisih Masa Akhir',
  ];
  styleTableHeaderRow(h2, 10);

  for (const row of summarizeAnnualPph21ByEmployee(entries, 12)) {
    const r = ws2.addRow([
      row.employeeName,
      row.nikOrNpwp,
      `${row.ptkpStatus} · ${row.monthsWorked} bln`,
      row.annualGross,
      row.biayaJabatan + row.annualEmployeeBpjs,
      row.annualNetIncome,
      row.ptkpAmount,
      row.pkpRounded,
      row.annualPph21Pasal17,
      row.decemberAdjustmentOrDiff,
    ]);
    formatAccountingCells(r, [4, 5, 6, 7, 8, 9, 10]);
  }

  const fileName = `SPT_PPh21_Gaji_${sanitizeFileName(client.name)}_${client.fiscalYear}.xlsx`;
  await downloadExcelJsWorkbook(wb, fileName);
}

export async function exportOperationalDashboardWorkbook(
  client: ClientCompany,
  startDate = '2026-01-01',
  endDate = '2026-12-31'
): Promise<void> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Artha Integra Konsultan';
  wb.created = new Date();

  const periodSales = client.sales.filter((s) => s.date >= startDate && s.date <= endDate);
  const totalSalesDpp = periodSales.reduce((s, x) => s + x.dpp, 0);
  const totalSalesGross = periodSales.reduce((s, x) => s + x.total, 0);

  const openReceivables = client.sales
    .map((s) => ({ ...s, outstanding: Math.max(0, s.total - (s.paidAmount || 0)) }))
    .filter((s) => s.outstanding > 0);
  const totalAr = openReceivables.reduce((s, x) => s + x.outstanding, 0);

  const openPayables = client.purchases
    .map((p) => ({ ...p, outstanding: Math.max(0, p.total - (p.paidAmount || 0)) }))
    .filter((p) => p.outstanding > 0);
  const totalAp = openPayables.reduce((s, x) => s + x.outstanding, 0);

  const totalStockValue = client.inventoryItems.reduce(
    (s, i) => s + i.qtyOnHand * i.avgUnitCost,
    0
  );

  const refDateMs = new Date(`${endDate}T00:00:00`).getTime();
  const calcAgeDays = (txDate: string) => {
    const ms = new Date(`${txDate}T00:00:00`).getTime();
    return Number.isNaN(ms) ? 0 : Math.max(0, Math.round((refDateMs - ms) / 86_400_000));
  };
  const agingBucket = (days: number) =>
    days <= 30 ? '0-30 Hari' : days <= 60 ? '31-60 Hari' : days <= 90 ? '61-90 Hari' : '> 90 Hari';

  // 1. Ringkasan Operasional
  {
    const ws = wb.addWorksheet('Ringkasan Operasional');
    ws.columns = [{ width: 38 }, { width: 22 }, { width: 24 }];
    const startRow = addSheetLetterhead(
      wb,
      ws,
      client,
      'DASHBOARD PENJUALAN, PIUTANG, HUTANG & STOK',
      `Periode Penjualan: ${startDate} s/d ${endDate} | Cut-off Aging: ${endDate}`
    );
    const hRow = ws.getRow(startRow);
    hRow.values = ['Indikator Operasional', 'Nilai / Saldo (Rp)', 'Keterangan'];
    styleTableHeaderRow(hRow, 3);
    [
      ['Total Penjualan (DPP)', totalSalesDpp, `${periodSales.length} Faktur`],
      ['Total Penjualan (Incl. PPN)', totalSalesGross, `Periode aktif`],
      ['Total Saldo Piutang Usaha (AR)', totalAr, `${openReceivables.length} Faktur belum lunas`],
      ['Total Saldo Hutang Usaha (AP)', totalAp, `${openPayables.length} Tagihan belum lunas`],
      ['Total Nilai Persediaan (Stok)', totalStockValue, `${client.inventoryItems.length} SKU aktif`],
    ].forEach((rowVals) => {
      const r = ws.addRow(rowVals);
      formatAccountingCells(r, [2]);
    });
  }

  // 2. Penjualan
  {
    const ws = wb.addWorksheet('Rekap Penjualan');
    ws.columns = [
      { width: 12 },
      { width: 18 },
      { width: 26 },
      { width: 28 },
      { width: 16 },
      { width: 14 },
      { width: 16 },
      { width: 16 },
      { width: 16 },
      { width: 14 },
    ];
    const startRow = addSheetLetterhead(
      wb,
      ws,
      client,
      'REKAP TRANSAKSI PENJUALAN',
      `Periode: ${startDate} s/d ${endDate}`
    );
    const hRow = ws.getRow(startRow);
    hRow.values = ['Tanggal', 'No. Faktur', 'Pelanggan', 'Keterangan', 'DPP', 'PPN', 'Total Tagihan', 'Terbayar', 'Sisa Piutang', 'Status'];
    styleTableHeaderRow(hRow, 10);

    periodSales.forEach((s) => {
      const rem = Math.max(0, s.total - (s.paidAmount || 0));
      const r = ws.addRow([
        s.date,
        s.invoiceNo,
        s.customerName,
        s.description,
        s.dpp,
        s.ppnAmount,
        s.total,
        s.paidAmount || 0,
        rem,
        rem === 0 ? 'Lunas' : 'Piutang',
      ]);
      formatAccountingCells(r, [5, 6, 7, 8, 9]);
    });
  }

  // 3. Piutang & Aging (AR)
  {
    const ws = wb.addWorksheet('Piutang Usaha (AR)');
    ws.columns = [{ width: 12 }, { width: 18 }, { width: 26 }, { width: 16 }, { width: 16 }, { width: 16 }, { width: 12 }, { width: 14 }];
    const startRow = addSheetLetterhead(
      wb,
      ws,
      client,
      'RINCIAN & AGING PIUTANG USAHA (AR)',
      `Per Tanggal ${endDate}`
    );
    const hRow = ws.getRow(startRow);
    hRow.values = ['Tanggal', 'No. Faktur', 'Pelanggan', 'Total Faktur', 'Sudah Diterima', 'Sisa Piutang', 'Umur (Hari)', 'Kelompok Umur'];
    styleTableHeaderRow(hRow, 8);
    openReceivables.forEach((s) => {
      const days = calcAgeDays(s.date);
      const r = ws.addRow([
        s.date,
        s.invoiceNo,
        s.customerName,
        s.total,
        s.paidAmount || 0,
        s.outstanding,
        days,
        agingBucket(days),
      ]);
      formatAccountingCells(r, [4, 5, 6]);
    });
  }

  // 4. Hutang & Aging (AP)
  {
    const ws = wb.addWorksheet('Hutang Usaha (AP)');
    ws.columns = [{ width: 12 }, { width: 18 }, { width: 26 }, { width: 16 }, { width: 16 }, { width: 16 }, { width: 12 }, { width: 14 }];
    const startRow = addSheetLetterhead(
      wb,
      ws,
      client,
      'RINCIAN & AGING HUTANG USAHA (AP)',
      `Per Tanggal ${endDate}`
    );
    const hRow = ws.getRow(startRow);
    hRow.values = ['Tanggal', 'No. Faktur', 'Supplier', 'Total Tagihan', 'Sudah Dibayar', 'Sisa Hutang', 'Umur (Hari)', 'Kelompok Umur'];
    styleTableHeaderRow(hRow, 8);
    openPayables.forEach((p) => {
      const days = calcAgeDays(p.date);
      const r = ws.addRow([
        p.date,
        p.invoiceNo,
        p.supplierName,
        p.total,
        p.paidAmount || 0,
        p.outstanding,
        days,
        agingBucket(days),
      ]);
      formatAccountingCells(r, [4, 5, 6]);
    });
  }

  // 5. Stok & Opname
  {
    const ws = wb.addWorksheet('Posisi Stok & Opname');
    ws.columns = [{ width: 14 }, { width: 30 }, { width: 16 }, { width: 12 }, { width: 12 }, { width: 10 }, { width: 16 }, { width: 18 }];
    const startRow = addSheetLetterhead(
      wb,
      ws,
      client,
      'POSISI STOK PERSEDIAAN & VALUASI',
      `Per Tanggal ${endDate}`
    );
    const hRow = ws.getRow(startRow);
    hRow.values = ['SKU', 'Nama Barang', 'Kategori', 'Metode', 'Stok', 'Satuan', 'HPP / Unit', 'Nilai Total'];
    styleTableHeaderRow(hRow, 8);
    client.inventoryItems.forEach((item) => {
      const r = ws.addRow([
        item.sku,
        item.name,
        item.itemType,
        item.costingMethod.toUpperCase(),
        item.qtyOnHand,
        item.unit,
        item.avgUnitCost,
        item.qtyOnHand * item.avgUnitCost,
      ]);
      formatAccountingCells(r, [7, 8]);
    });
  }

  const fileName = `Dashboard_Operasional_${sanitizeFileName(client.name)}_${endDate}.xlsx`;
  await downloadExcelJsWorkbook(wb, fileName);
}

export type ImportModuleType =
  | 'penjualan'
  | 'pembelian'
  | 'penerimaan_piutang'
  | 'pembayaran_hutang'
  | 'biaya'
  | 'mutasi'
  | 'jurnal'
  | 'saldo_awal'
  | 'persediaan'
  | 'stock_opname'
  | 'aset_tetap'
  | 'potput'
  | 'daftar_nominatif'
  | 'coa';

export function downloadImportTemplate(type: ImportModuleType): void {
  const wb = XLSX.utils.book_new();
  let rows: (string | number)[][] = [];
  let sheetName = 'Template';
  let fileName = 'template.xlsx';

  if (type === 'penjualan') {
    sheetName = 'Template Penjualan';
    fileName = 'Template_Import_Penjualan.xlsx';
    rows = [
      ['Tanggal', 'No_Faktur', 'Pelanggan', 'Keterangan', 'DPP', 'PPN_11_Persen', 'Akun_Pembayaran'],
      ['2026-03-01', 'INV/2026/03/001', 'PT Maju Bersama', 'Penjualan Jasa / Barang', 50000000, 'YA', '1-1200'],
      ['2026-03-05', 'INV/2026/03/002', 'CV Abadi Jaya', 'Penjualan Kredit Termin 30 Hari', 25000000, 'TIDAK', '1-1300'],
    ];
  } else if (type === 'pembelian') {
    sheetName = 'Template Pembelian';
    fileName = 'Template_Import_Pembelian.xlsx';
    rows = [
      ['Tanggal', 'No_Faktur', 'Supplier', 'Keterangan', 'DPP', 'PPN_11_Persen', 'Akun_Pembayaran'],
      ['2026-03-02', 'PO/2026/03/001', 'PT Pemasok Utama', 'Pembelian Stok / Bahan Baku', 30000000, 'YA', '1-1200'],
    ];
  } else if (type === 'penerimaan_piutang') {
    sheetName = 'Penerimaan Piutang';
    fileName = 'Template_Import_Penerimaan_Piutang.xlsx';
    rows = [
      ['Tanggal', 'No_Faktur', 'Pelanggan', 'Nominal_Bayar', 'Akun_Kas_Bank', 'Keterangan'],
      ['2026-03-18', 'INV/2026/03/002', 'CV Abadi Jaya', 25000000, '1-1200', 'Pelunasan Piutang Transfer BCA'],
    ];
  } else if (type === 'pembayaran_hutang') {
    sheetName = 'Pembayaran Hutang';
    fileName = 'Template_Import_Pembayaran_Hutang.xlsx';
    rows = [
      ['Tanggal', 'No_Faktur', 'Supplier', 'Nominal_Bayar', 'Akun_Kas_Bank', 'Keterangan'],
      ['2026-03-20', 'PO/2026/03/001', 'PT Pemasok Utama', 33300000, '1-1200', 'Pembayaran Utang Dagang ke Supplier'],
    ];
  } else if (type === 'biaya') {
    sheetName = 'Template Biaya';
    fileName = 'Template_Import_Biaya.xlsx';
    rows = [
      ['Tanggal', 'No_Bukti', 'Vendor', 'Keterangan', 'Kode_Akun_Beban', 'Nominal', 'Akun_Pembayaran'],
      ['2026-03-03', 'BKK/2026/03/001', 'PLN Persero', 'Tagihan Listrik Kantor', '6-1300', 2500000, '1-1200'],
      ['2026-03-04', 'BKK/2026/03/002', 'Payroll', 'Gaji Karyawan Maret', '6-1100', 42000000, '1-1200'],
    ];
  } else if (type === 'mutasi') {
    sheetName = 'Template Mutasi Rekening';
    fileName = 'Template_Import_Mutasi_Rekening.xlsx';
    rows = [
      ['Tanggal', 'Referensi', 'Keterangan_Mutasi', 'Tipe', 'Nominal'],
      ['2026-03-01', 'BCA-001', 'TRF MASUK PELANGGAN PT MAJU', 'CREDIT', 55500000],
      ['2026-03-03', 'BCA-002', 'BIAYA ADMIN BANK BULANAN', 'DEBIT', 35000],
    ];
  } else if (type === 'jurnal') {
    sheetName = 'Template Jurnal Umum';
    fileName = 'Template_Import_Jurnal_Umum.xlsx';
    rows = [
      ['Tanggal', 'No_Referensi', 'Keterangan_Jurnal', 'Kode_Akun', 'Keterangan_Baris', 'Debit', 'Kredit'],
      ['2026-03-10', 'JU/2026/03/001', 'Setoran Modal Tambahan', '1-1200', 'Masuk Bank BCA', 100000000, 0],
      ['2026-03-10', 'JU/2026/03/001', 'Setoran Modal Tambahan', '3-1100', 'Modal Disetor Pemegang Saham', 0, 100000000],
    ];
  } else if (type === 'saldo_awal') {
    sheetName = 'Template Saldo Awal';
    fileName = 'Template_Import_Saldo_Awal_Neraca.xlsx';
    rows = [
      ['Kode_Akun', 'Nama_Akun_Opsional', 'Debit', 'Kredit'],
      ['1-1100', 'Kas Kecil & Kas Besar', 15000000, 0],
      ['1-1200', 'Bank BCA', 185000000, 0],
      ['3-1100', 'Modal Disetor', 0, 200000000],
    ];
  } else if (type === 'persediaan') {
    sheetName = 'Template Persediaan';
    fileName = 'Template_Import_Persediaan_Stok.xlsx';
    rows = [
      ['SKU', 'Nama_Barang', 'Satuan', 'Tipe_Stok', 'Qty_Awal', 'Harga_Rata_Per_Unit'],
      ['SKU-001', 'Unit Printer Laser Pro', 'Unit', 'barang_dagang', 25, 2400000],
      ['BB-001', 'Biji Plastik HDPE Grade A', 'Kg', 'bahan_baku', 1500, 22000],
    ];
  } else if (type === 'stock_opname') {
    sheetName = 'Template Stock Opname';
    fileName = 'Template_Import_Stock_Opname.xlsx';
    rows = [
      ['SKU', 'Nama_Barang', 'Qty_Fisik', 'Catatan'],
      ['SKU-001', 'Unit Printer Laser Pro', 24, '1 unit rusak display'],
    ];
  } else if (type === 'aset_tetap') {
    sheetName = 'Template Aset Tetap';
    fileName = 'Template_Import_Aset_Tetap.xlsx';
    rows = [
      [
        'Kode_Aset',
        'Nama_Aset',
        'Tanggal_Perolehan',
        'Harga_Perolehan',
        'Nilai_Residu',
        'Umur_Komersial_Thn',
        'Metode_Komersial',
        'Kelompok_Fiskal',
        'Metode_Fiskal',
      ],
      ['FA-001', 'Mobil Box Operasional', '2025-02-01', 280000000, 20000000, 8, 'straight_line', 'gol_2', 'straight_line'],
      ['FA-002', 'Komputer & Server Kantor', '2025-06-15', 48000000, 0, 4, 'straight_line', 'gol_1', 'double_declining'],
    ];
  } else if (type === 'potput') {
    sheetName = 'Template PPh Potput';
    fileName = 'Template_Import_PPh_Potput.xlsx';
    rows = [
      ['Tanggal', 'Jenis_Pajak', 'NPWP_NIK', 'Pihak_Dipotong', 'Keterangan', 'Penghasilan_Bruto', 'Tarif_Persen', 'Status'],
      ['2026-03-15', 'pph_23', '01.234.567.8-012.000', 'PT Konsultan Digital', 'Jasa Audit & Pajak', 15000000, 2, 'terutang'],
      ['2026-03-25', 'pph_21', '3174012345670001', 'Karyawan Tetap (TER)', 'Pemotongan PPh 21 Masa Maret', 42000000, 5, 'disetor'],
    ];
  } else if (type === 'daftar_nominatif') {
    sheetName = 'Daftar Nominatif';
    fileName = 'Template_Import_Daftar_Nominatif_1771.xlsx';
    rows = [
      ['Tanggal', 'Kategori', 'Kode_Akun', 'Tempat_Jenis', 'Alamat', 'Nama_Relasi', 'Jabatan', 'Perusahaan', 'Jenis_Usaha', 'NPWP_NIK', 'Jumlah', 'Bukti_Sah', 'Catatan'],
      ['2026-03-10', 'entertainment', '6-1700', 'Jamuan Makan Siang Klien - Restoran Garuda', 'Jl. Sudirman Kav 10 Jakarta', 'Bpk. Ahmad Wijaya', 'Direktur Pembelian', 'PT Mitra Niaga', 'Perdagangan Umum', '01.234.567.8-012.000', 2500000, 'YA', 'Kuitansi lengkap'],
      ['2026-03-18', 'promosi', '6-1400', 'Iklan Media Sosial & Google Ads Q1', 'Jakarta Selatan', 'PT Digital Media Agency', 'Vendor Iklan', 'PT Digital Media Agency', 'Jasa Periklanan', '02.345.678.9-015.000', 5000000, 'YA', 'Bukti potong PPh 23'],
    ];
  } else {
    sheetName = 'Template COA';
    fileName = 'Template_Import_Daftar_Akun_COA.xlsx';
    rows = [
      ['Kode_Akun', 'Nama_Akun', 'Kategori', 'Saldo_Normal', 'Akun_Bank', 'Keterangan'],
      ['1-1220', 'Bank BNI', 'aset_lancar', 'debit', 'YA', 'Rekening bank perusahaan'],
      ['6-1950', 'Beban Iuran & Legalitas', 'beban_operasional', 'debit', 'TIDAK', 'Biaya notaris dan perizinan'],
    ];
  }

  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [{ wch: 16 }, { wch: 24 }, { wch: 24 }, { wch: 22 }, { wch: 18 }, { wch: 16 }, { wch: 18 }, { wch: 18 }, { wch: 16 }];
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  XLSX.writeFile(wb, fileName);
}

export function exportClientBackupJson(client: ClientCompany): void {
  const blob = new Blob([JSON.stringify(client, null, 2)], { type: 'application/json' });
  downloadBlob(blob, `Backup_Akuntansi_${sanitizeFileName(client.name)}_${new Date().toISOString().slice(0, 10)}.json`);
}

export function exportAllClientsBackupJson(clients: ClientCompany[]): void {
  const payload = {
    type: 'arthaledger_workspace_v1',
    exportedAt: new Date().toISOString(),
    clients,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  downloadBlob(blob, `Workspace_MultiPT_ArthaLedger_${clients.length}PT_${new Date().toISOString().slice(0, 10)}.json`);
}
