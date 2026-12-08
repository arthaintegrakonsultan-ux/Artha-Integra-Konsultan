import * as XLSX from 'xlsx';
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
} from './accountingEngine';
import { BUSINESS_TYPE_LABELS } from './formatters';

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '');
}

export function exportFullFinancialWorkbook(
  client: ClientCompany,
  startDate = '2026-01-01',
  endDate = '2026-12-31',
  incomeOverride?: IncomeStatementData,
  balanceOverride?: BalanceSheetData,
  pphOverride?: PphBadanComputation
): void {
  const income = incomeOverride || computeIncomeStatement(client, startDate, endDate);
  const balance = balanceOverride || computeBalanceSheet(client, endDate);
  const cashFlow = computeCashFlowStatement(client, startDate, endDate);
  const equity = computeEquityChanges(client, startDate, endDate);
  const pph = pphOverride || computePphBadan(client, income, startDate, endDate);
  const ppn = computePpnSummary(client, startDate, endDate);
  const trialBalance = computeAccountBalances(client.accounts, client.journals, startDate, endDate);

  const wb = XLSX.utils.book_new();
  const periodLabel = `${startDate} s/d ${endDate}`;
  const taxTag = client.isPkp ? 'PKP' : 'Non-PKP';

  // 1. Laba Rugi
  const lrRows: (string | number)[][] = [
    [client.name],
    [`LAPORAN LABA RUGI (${BUSINESS_TYPE_LABELS[client.businessType]} · ${taxTag})`],
    [`Periode: ${periodLabel} | NPWP: ${client.npwp}`],
    [],
    ['Kode Akun', 'Uraian', 'Jumlah (Rp)'],
    ['', 'PENDAPATAN USAHA', ''],
    ...income.revenues.map((r) => [r.account.code, r.account.name, r.amount]),
    ...income.salesReturns.map((r) => [r.account.code, r.account.name, -r.amount]),
    ['', 'Pendapatan Bersih', income.netRevenue],
    [],
    ['', 'HARGA POKOK PENJUALAN / BEBAN POKOK', ''],
    ...income.cogsItems.map((r) => [r.account.code, r.account.name, r.amount]),
    ['', 'Total HPP / Beban Pokok', income.totalCogs],
    ['', 'LABA KOTOR', income.grossProfit],
    [],
    ['', 'BEBAN OPERASIONAL', ''],
    ...income.operatingExpenses.map((r) => [r.account.code, r.account.name, r.amount]),
    ['', 'Total Beban Operasional', income.totalOperatingExpenses],
    ['', 'LABA OPERASIONAL', income.operatingProfit],
    [],
    ['', 'PENDAPATAN & BEBAN LAIN-LAIN', ''],
    ...income.otherIncomes.map((r) => [r.account.code, r.account.name, r.amount]),
    ...income.otherExpenses.map((r) => [r.account.code, r.account.name, -r.amount]),
    ['', 'LABA BERSIH SEBELUM PAJAK', income.profitBeforeTax],
  ];
  const wsLr = XLSX.utils.aoa_to_sheet(lrRows);
  wsLr['!cols'] = [{ wch: 14 }, { wch: 46 }, { wch: 20 }];
  XLSX.utils.book_append_sheet(wb, wsLr, 'Laba Rugi');

  // 2. Neraca
  const nrRows: (string | number)[][] = [
    [client.name],
    [`LAPORAN POSISI KEUANGAN (NERACA) · ${taxTag}`],
    [`Per Tanggal: ${endDate} | NPWP: ${client.npwp}`],
    [],
    ['Kode Akun', 'Pos Neraca', 'Saldo (Rp)'],
    ['', 'ASET LANCAR', ''],
    ...balance.currentAssets.map((r) => [r.account.code, r.account.name, r.amount]),
    ['', 'Total Aset Lancar', balance.totalCurrentAssets],
    [],
    ['', 'ASET TETAP', ''],
    ...balance.fixedAssets.map((r) => [r.account.code, r.account.name, r.amount]),
    ...balance.accumulatedDepreciation.map((r) => [r.account.code, r.account.name, -r.amount]),
    ['', 'Total Aset Tetap (Neto)', balance.totalFixedAssetsNet],
    ['', 'TOTAL ASET', balance.totalAssets],
    [],
    ['', 'LIABILITAS JANGKA PENDEK', ''],
    ...balance.shortTermLiabilities.map((r) => [r.account.code, r.account.name, r.amount]),
    ['', 'Total Liabilitas Jangka Pendek', balance.totalShortTermLiabilities],
    [],
    ['', 'LIABILITAS JANGKA PANJANG', ''],
    ...balance.longTermLiabilities.map((r) => [r.account.code, r.account.name, r.amount]),
    ['', 'Total Liabilitas', balance.totalLiabilities],
    [],
    ['', 'EKUITAS', ''],
    ...balance.equityAccounts.map((r) => [r.account.code, r.account.name, r.amount]),
    ['', 'Laba (Rugi) Periode Berjalan', balance.currentPeriodNetIncome],
    ['', 'Total Ekuitas', balance.totalEquity],
    ['', 'TOTAL LIABILITAS & EKUITAS', balance.totalLiabilitiesAndEquity],
  ];
  const wsNr = XLSX.utils.aoa_to_sheet(nrRows);
  wsNr['!cols'] = [{ wch: 14 }, { wch: 46 }, { wch: 20 }];
  XLSX.utils.book_append_sheet(wb, wsNr, 'Neraca');

  // 3. Arus Kas & Perubahan Ekuitas
  const akRows: (string | number)[][] = [
    [client.name],
    ['LAPORAN ARUS KAS & PERUBAHAN EKUITAS'],
    [`Periode: ${periodLabel}`],
    [],
    ['ARUS KAS (METODE TIDAK LANGSUNG)', 'Jumlah (Rp)'],
    ['Laba (Rugi) Sebelum Pajak', cashFlow.profitBeforeTax],
    ['Penyesuaian Penyusutan Aset Tetap', cashFlow.depreciationAddBack],
    ['Perubahan Piutang Usaha', cashFlow.changeReceivables],
    ['Perubahan Persediaan', cashFlow.changeInventory],
    ['Perubahan Aset Lancar Lainnya', cashFlow.changeOtherCurrentAssets],
    ['Perubahan Utang Usaha & Pajak', cashFlow.changePayablesAndTax],
    ['Arus Kas Bersih Aktivitas Operasi', cashFlow.netCashOperating],
    ['Arus Kas Bersih Aktivitas Investasi', cashFlow.netCashInvesting],
    ['Arus Kas Bersih Aktivitas Pendanaan', cashFlow.netCashFinancing],
    ['Kenaikan (Penurunan) Bersih Kas', cashFlow.netCashIncrease],
    ['Kas & Bank Awal Periode', cashFlow.openingCashAndBank],
    ['Kas & Bank Akhir Periode', cashFlow.endingCashAndBankLedger],
    [],
    ['LAPORAN PERUBAHAN EKUITAS', 'Jumlah (Rp)'],
    ['Modal Disetor Awal', equity.openingPaidInCapital],
    ['Saldo Laba Ditahan Awal', equity.openingRetainedEarnings],
    ['Tambahan Modal Periode Berjalan', equity.periodCapitalInjection],
    ['Laba (Rugi) Periode Berjalan', equity.periodNetIncome],
    ['Dividen / Prive', -equity.periodDrawings],
    ['Total Ekuitas Akhir', equity.endingTotalEquity],
  ];
  const wsAk = XLSX.utils.aoa_to_sheet(akRows);
  wsAk['!cols'] = [{ wch: 44 }, { wch: 22 }];
  XLSX.utils.book_append_sheet(wb, wsAk, 'Arus Kas & Ekuitas');

  // 4. Buku Besar Rinci per Akun
  const bbRows: (string | number)[][] = [
    [client.name],
    ['BUKU BESAR RINCI PER AKUN'],
    [`Periode: ${periodLabel}`],
    [],
    ['Kode Akun', 'Nama Akun', 'Tanggal', 'Referensi', 'Uraian', 'Debit', 'Kredit', 'Saldo Berjalan'],
  ];
  for (const acc of client.accounts) {
    const ledger = computeGeneralLedger(acc, client.journals, startDate, endDate);
    if (ledger.openingBalance === 0 && ledger.entries.length === 0) continue;
    bbRows.push([acc.code, acc.name, startDate, '-', 'Saldo Awal Periode', 0, 0, ledger.openingBalance]);
    for (const entry of ledger.entries) {
      bbRows.push([
        acc.code,
        acc.name,
        entry.date,
        entry.refNumber,
        entry.description,
        entry.debit,
        entry.credit,
        entry.runningBalance,
      ]);
    }
  }
  const wsBb = XLSX.utils.aoa_to_sheet(bbRows);
  wsBb['!cols'] = [{ wch: 12 }, { wch: 28 }, { wch: 12 }, { wch: 16 }, { wch: 36 }, { wch: 16 }, { wch: 16 }, { wch: 18 }];
  XLSX.utils.book_append_sheet(wb, wsBb, 'Buku Besar Rinci');

  // 5. Neraca Saldo
  const tbRows: (string | number)[][] = [
    [client.name],
    ['NERACA SALDO (TRIAL BALANCE) — SESUAI PSAK'],
    [`Periode: ${periodLabel}`],
    [],
    ['Kode Akun', 'Nama Akun', 'Kategori', 'Referensi PSAK', 'Saldo Awal', 'Mutasi Debit', 'Mutasi Kredit', 'Saldo Akhir'],
    ...trialBalance.map((r) => [
      r.account.code,
      r.account.name,
      r.account.category,
      r.account.psakRef || 'PSAK 201',
      r.openingBalance,
      r.periodDebit,
      r.periodCredit,
      r.endingBalance,
    ]),
  ];
  const wsTb = XLSX.utils.aoa_to_sheet(tbRows);
  wsTb['!cols'] = [{ wch: 12 }, { wch: 36 }, { wch: 20 }, { wch: 16 }, { wch: 18 }, { wch: 18 }, { wch: 18 }, { wch: 18 }];
  XLSX.utils.book_append_sheet(wb, wsTb, 'Neraca Saldo');

  // 6. Aset Tetap & Penyusutan
  const faRows: (string | number)[][] = [
    [client.name],
    ['DAFTAR ASET TETAP & PENYUSUTAN KOMERSIAL VS FISKAL'],
    [],
    ['Kode', 'Nama Aset', 'Tgl Perolehan', 'Harga Perolehan', 'Komersial/Thn', 'Fiskal/Thn', 'Selisih Fiskal'],
    ...client.fixedAssets.map((fa) => {
      const r = computeFixedAssetRow(fa);
      return [
        fa.code,
        fa.name,
        fa.acquisitionDate,
        fa.cost,
        r.commercialAnnual,
        r.taxAnnual,
        r.fiscalDifferenceAnnual,
      ];
    }),
  ];
  const wsFa = XLSX.utils.aoa_to_sheet(faRows);
  wsFa['!cols'] = [{ wch: 12 }, { wch: 32 }, { wch: 14 }, { wch: 18 }, { wch: 18 }, { wch: 18 }, { wch: 18 }];
  XLSX.utils.book_append_sheet(wb, wsFa, 'Aset Tetap');

  // 7. PPN Masa & PPh Potput
  const potRows: (string | number)[][] = [
    [client.name],
    [`REKAP PPN MASA & PPH POTPUT (${taxTag})`],
    [`Periode: ${periodLabel}`],
    [],
    ['Ringkasan PPN Masa', 'Jumlah (Rp)'],
    ['PPN Keluaran', ppn.ppnKeluaran],
    ['PPN Masukan', ppn.ppnMasukan],
    ['PPN Kurang / (Lebih) Bayar', ppn.ppnNetPayable],
    [],
    ['Tanggal', 'Jenis Pajak', 'Pihak Dipotong', 'Keterangan', 'Bruto', 'Tarif %', 'PPh Dipotong', 'Status'],
    ...client.withholdingTaxes.map((w) => [
      w.date,
      w.taxType.toUpperCase(),
      w.counterpartyName,
      w.description,
      w.grossAmount,
      w.taxRatePercent,
      w.taxAmount,
      w.status,
    ]),
  ];
  const wsPot = XLSX.utils.aoa_to_sheet(potRows);
  wsPot['!cols'] = [{ wch: 14 }, { wch: 16 }, { wch: 24 }, { wch: 30 }, { wch: 16 }, { wch: 10 }, { wch: 16 }, { wch: 14 }];
  XLSX.utils.book_append_sheet(wb, wsPot, 'PPN & Potput');

  // 8. Laporan Rugi Laba Fiskal & PPh Badan
  const fiscalSheet = computeFiscalIncomeSheet(client, startDate, endDate);
  const fp = fiscalSheet.pph;
  const pphRows: (string | number)[][] = [
    ['LAPORAN RUGI LABA FISKAL'],
    [`${client.name} | NPWP: ${client.npwp}`],
    [`Cut-off: ${endDate} | Tahun Pajak: ${client.fiscalYear}`],
    [],
    ['Description', 'Ref', 'KOMERSIAL', 'KOREKSI FISKAL POSITIF', 'KOREKSI FISKAL NEGATIVE', 'PER FISKAL'],
    ['PENJUALAN :', '', '', '', '', ''],
    ...fiscalSheet.sales.rows.map((r) => [r.label, r.refCode, r.commercial, r.positiveAdj, r.negativeAdj, r.fiscal]),
    [
      'TOTAL PENJUALAN',
      '',
      fiscalSheet.sales.totalCommercial,
      fiscalSheet.sales.totalPositiveAdj,
      fiscalSheet.sales.totalNegativeAdj,
      fiscalSheet.sales.totalFiscal,
    ],
    [],
    ['BIAYA LANGSUNG', '', '', '', '', ''],
    ...fiscalSheet.cogs.rows.map((r) => [r.label, r.refCode, r.commercial, r.positiveAdj, r.negativeAdj, r.fiscal]),
    [
      'TOTAL HPP',
      '',
      fiscalSheet.cogs.totalCommercial,
      fiscalSheet.cogs.totalPositiveAdj,
      fiscalSheet.cogs.totalNegativeAdj,
      fiscalSheet.cogs.totalFiscal,
    ],
    [
      'LABA KOTOR',
      '',
      fiscalSheet.grossProfit.commercial,
      fiscalSheet.grossProfit.positiveAdj,
      fiscalSheet.grossProfit.negativeAdj,
      fiscalSheet.grossProfit.fiscal,
    ],
    [],
    ['BIAYA ADM & UMUM', '', '', '', '', ''],
    ...fiscalSheet.opex.rows.map((r) => [r.label, r.refCode, r.commercial, r.positiveAdj, r.negativeAdj, r.fiscal]),
    [
      'TOTAL BIAYA PENJUALAN, ADM & UMUM',
      '',
      fiscalSheet.opex.totalCommercial,
      fiscalSheet.opex.totalPositiveAdj,
      fiscalSheet.opex.totalNegativeAdj,
      fiscalSheet.opex.totalFiscal,
    ],
    [
      'Laba Usaha',
      '',
      fiscalSheet.operatingProfit.commercial,
      fiscalSheet.operatingProfit.positiveAdj,
      fiscalSheet.operatingProfit.negativeAdj,
      fiscalSheet.operatingProfit.fiscal,
    ],
    [],
    ['PENDAPATAN & BIAYA DILUAR USAHA', '', '', '', '', ''],
    ...fiscalSheet.otherItems.rows.map((r) => [r.label, r.refCode, r.commercial, r.positiveAdj, r.negativeAdj, r.fiscal]),
    [
      'TOTAL PENDAPATAN & BIAYA DILUAR USAHA',
      '',
      fiscalSheet.otherItems.totalCommercial,
      fiscalSheet.otherItems.totalPositiveAdj,
      fiscalSheet.otherItems.totalNegativeAdj,
      fiscalSheet.otherItems.totalFiscal,
    ],
    [],
    [
      'LABA/(RUGI) SEBELUM PAJAK',
      '',
      fiscalSheet.profitBeforeTax.commercial,
      fiscalSheet.profitBeforeTax.positiveAdj,
      fiscalSheet.profitBeforeTax.negativeAdj,
      fiscalSheet.profitBeforeTax.fiscal,
    ],
    ['PPH BADAN', '', client.pphConfig.includePphInAfterTaxRow ? fp.taxBeforeCredits : 0, '', '', client.pphConfig.includePphInAfterTaxRow ? fp.taxBeforeCredits : 0],
    [
      'LABA SETELAH PAJAK',
      '',
      fiscalSheet.profitAfterTax.commercial,
      fiscalSheet.profitAfterTax.positiveAdj,
      fiscalSheet.profitAfterTax.negativeAdj,
      fiscalSheet.profitAfterTax.fiscal,
    ],
    [],
    ['PERHITUNGAN PPH BADAN', '', 'Dasar Pengenaan', 'PPh Terutang', '', ''],
    ...(fp.scheme === 'pasal_31e'
      ? [
          ['FASILITAS (DIBAWAH 4,8M)', '', fp.facilityPortion, fp.taxOnFacility],
          [
            fp.grossTurnover <= 50_000_000_000 ? 'NON FASILITAS (DIBAWAH 50M)' : 'NON FASILITAS (DIATAS 50M)',
            '',
            fp.nonFacilityPortion,
            fp.taxOnNonFacility,
          ],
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
    [],
    ...(fp.effectivePph22Credit > 0 ? [['PPH 22', '', fp.effectivePph22Credit, '']] : []),
    ['PPH 23', '', fp.effectivePph23Credit, ''],
    ['PPH 29 YANG SUDAH DI BAYAR', '', fp.effectivePph25Credit, ''],
    ['TOTAL KREDIT PAJAK', '', '', fp.totalTaxCredits],
    ['PPH 29 TERHUTANG KURANG BAYAR/(LEBIH BAYAR)', '', '', fp.taxPayableOrOverpaid],
  ];
  const wsPph = XLSX.utils.aoa_to_sheet(pphRows);
  wsPph['!cols'] = [{ wch: 44 }, { wch: 8 }, { wch: 20 }, { wch: 22 }, { wch: 22 }, { wch: 20 }];
  XLSX.utils.book_append_sheet(wb, wsPph, 'PPh Badan');

  // 9. Rekonsiliasi Bank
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

  const recRows: (string | number)[][] = [
    [client.name],
    ['KERTAS KERJA REKONSILIASI BANK'],
    [`Akun Bank: ${rec.bankAccountCode} | Cut-off: ${rec.statementEndingDate}`],
    [],
    ['Uraian Rekonsiliasi', 'Jumlah (Rp)'],
    ['Saldo Akhir Rekening Koran', rec.statementEndingBalance],
    ['(+) Setoran Dalam Perjalanan', rec.depositInTransit],
    ['(-) Cek / Giro Beredar', -rec.outstandingChecks],
    ['(+/-) Koreksi Bank', rec.bankErrorCorrection],
    ['Saldo Bank Disesuaikan', adjBank],
    [],
    ['Saldo Buku Besar Perusahaan', bookBankBal],
    ['(+) Jasa Giro / Bunga Bank', rec.bookInterestIncome],
    ['(-) Biaya Admin Bank', -rec.bookBankAdminFee],
    ['(+/-) Koreksi Buku', rec.bookOtherCorrection],
    ['Saldo Buku Disesuaikan', adjBook],
    ['Selisih Rekonsiliasi', adjBank - adjBook],
  ];
  const wsRec = XLSX.utils.aoa_to_sheet(recRows);
  wsRec['!cols'] = [{ wch: 40 }, { wch: 22 }];
  XLSX.utils.book_append_sheet(wb, wsRec, 'Rekonsiliasi Bank');

  // 10. Jurnal Umum
  const jRows: (string | number)[][] = [
    ['Tanggal', 'No. Referensi', 'Keterangan Jurnal', 'Kode Akun', 'Nama Akun', 'Debit', 'Kredit'],
  ];
  const accountMap = new Map(client.accounts.map((a) => [a.code, a.name]));
  for (const j of client.journals) {
    for (const l of j.lines) {
      jRows.push([
        j.date,
        j.refNumber,
        j.description,
        l.accountCode,
        accountMap.get(l.accountCode) || l.accountCode,
        l.debit,
        l.credit,
      ]);
    }
  }
  const wsJ = XLSX.utils.aoa_to_sheet(jRows);
  wsJ['!cols'] = [{ wch: 12 }, { wch: 18 }, { wch: 38 }, { wch: 12 }, { wch: 30 }, { wch: 16 }, { wch: 16 }];
  XLSX.utils.book_append_sheet(wb, wsJ, 'Jurnal Umum');

  const fileName = `Laporan_Keuangan_${sanitizeFileName(client.name)}_${client.fiscalYear}.xlsx`;
  XLSX.writeFile(wb, fileName);
}

export type ImportModuleType =
  | 'penjualan'
  | 'pembelian'
  | 'biaya'
  | 'mutasi'
  | 'jurnal'
  | 'saldo_awal'
  | 'persediaan'
  | 'aset_tetap'
  | 'potput'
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
      ['1-1200', 'Bank BCA Operasional', 185000000, 0],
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
      [
        'FA-001',
        'Mobil Box Operasional',
        '2025-02-01',
        280000000,
        20000000,
        8,
        'straight_line',
        'gol_2',
        'straight_line',
      ],
      [
        'FA-002',
        'Komputer & Server Kantor',
        '2025-06-15',
        48000000,
        0,
        4,
        'straight_line',
        'gol_1',
        'double_declining',
      ],
    ];
  } else if (type === 'potput') {
    sheetName = 'Template PPh Potput';
    fileName = 'Template_Import_PPh_Potput.xlsx';
    rows = [
      ['Tanggal', 'Jenis_Pajak', 'NPWP_NIK', 'Pihak_Dipotong', 'Keterangan', 'Penghasilan_Bruto', 'Tarif_Persen', 'Status'],
      ['2026-03-15', 'pph_23', '01.234.567.8-012.000', 'PT Konsultan Digital', 'Jasa Audit & Pajak', 15000000, 2, 'terutang'],
      ['2026-03-25', 'pph_21', '3174012345670001', 'Karyawan Tetap (TER)', 'Pemotongan PPh 21 Masa Maret', 42000000, 5, 'disetor'],
    ];
  } else {
    sheetName = 'Template COA';
    fileName = 'Template_Import_Daftar_Akun_COA.xlsx';
    rows = [
      ['Kode_Akun', 'Nama_Akun', 'Kategori', 'Saldo_Normal', 'Akun_Bank', 'Referensi_PSAK'],
      ['1-1220', 'Bank BNI Giro Operasional', 'aset_lancar', 'debit', 'YA', 'PSAK 201 / 202'],
      ['6-1950', 'Beban Iuran & Legalitas', 'beban_operasional', 'debit', 'TIDAK', 'PSAK 201'],
    ];
  }

  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [{ wch: 16 }, { wch: 24 }, { wch: 24 }, { wch: 22 }, { wch: 18 }, { wch: 16 }, { wch: 18 }, { wch: 18 }, { wch: 16 }];
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  XLSX.writeFile(wb, fileName);
}

export function exportClientBackupJson(client: ClientCompany): void {
  const blob = new Blob([JSON.stringify(client, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Backup_Akuntansi_${sanitizeFileName(client.name)}_${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportAllClientsBackupJson(clients: ClientCompany[]): void {
  const payload = {
    type: 'arthaledger_workspace_v1',
    exportedAt: new Date().toISOString(),
    clients,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Workspace_MultiPT_ArthaLedger_${clients.length}PT_${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
