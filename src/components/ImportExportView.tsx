import React, { useState } from 'react';
import * as XLSX from 'xlsx';
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileUp,
  HardDriveDownload,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import {
  Account,
  AccountCategory,
  BankMutation,
  ClientCompany,
  DepreciationMethod,
  ExpenseRecord,
  FixedAsset,
  InventoryItem,
  InventoryItemType,
  JournalEntry,
  JournalLine,
  PurchaseRecord,
  SalesRecord,
  StockOpnameLine,
  StockOpnameRecord,
  TaxAssetGroup,
  WithholdingTaxRecord,
} from '../types/accounting';
import {
  ImportModuleType,
  downloadImportTemplate,
  exportAllClientsBackupJson,
  exportClientBackupJson,
} from '../utils/exportUtils';
import {
  formatIDR,
  generateId,
  parseFlexibleDate,
  parseFlexibleNumber,
} from '../utils/formatters';

export interface ArApImportRow {
  date: string;
  invoiceNo: string;
  counterpartyName: string;
  amount: number;
  cashBankAccountCode: string;
  note: string;
}

interface ImportExportViewProps {
  client: ClientCompany;
  allClients: ClientCompany[];
  onImportSales: (records: SalesRecord[]) => void;
  onImportPurchases: (records: PurchaseRecord[]) => void;
  onImportReceivablePayments: (rows: ArApImportRow[]) => { matched: number; manual: number };
  onImportPayablePayments: (rows: ArApImportRow[]) => { matched: number; manual: number };
  onImportExpenses: (records: ExpenseRecord[]) => void;
  onImportMutations: (records: BankMutation[]) => void;
  onImportJournals: (entries: JournalEntry[]) => void;
  onSaveOpeningBalances: (
    date: string,
    balances: Record<string, { debit: number; credit: number }>
  ) => void;
  onImportInventory: (items: InventoryItem[]) => void;
  onRecordStockOpname: (opname: StockOpnameRecord, postJournal: boolean) => void;
  onImportFixedAssets: (assets: FixedAsset[]) => void;
  onImportWithholdingTaxes: (records: WithholdingTaxRecord[], postJournal: boolean) => void;
  onImportAccounts: (accounts: Account[]) => void;
  onRestoreClientJson: (restored: ClientCompany) => void;
  onRestoreWorkspaceJson: (restoredClients: ClientCompany[]) => void;
  onExportExcel: () => void;
  onOpenWipeModal: () => void;
}

const IMPORT_OPTIONS: { id: ImportModuleType; label: string; hint: string }[] = [
  {
    id: 'penjualan',
    label: 'Penjualan',
    hint: 'Kolom: Tanggal, No_Faktur, Pelanggan, Keterangan, DPP, PPN_11_Persen, Akun_Pembayaran',
  },
  {
    id: 'pembelian',
    label: 'Pembelian',
    hint: 'Kolom: Tanggal, No_Faktur, Supplier, Keterangan, DPP, PPN_11_Persen, Akun_Pembayaran',
  },
  {
    id: 'penerimaan_piutang',
    label: 'Penerimaan Piutang',
    hint: 'Kolom: Tanggal, No_Faktur, Pelanggan, Nominal_Bayar, Akun_Kas_Bank, Keterangan',
  },
  {
    id: 'pembayaran_hutang',
    label: 'Pembayaran Hutang',
    hint: 'Kolom: Tanggal, No_Faktur, Supplier, Nominal_Bayar, Akun_Kas_Bank, Keterangan',
  },
  {
    id: 'biaya',
    label: 'Biaya & Beban',
    hint: 'Kolom: Tanggal, No_Bukti, Vendor, Keterangan, Kode_Akun_Beban, Nominal, Akun_Pembayaran',
  },
  {
    id: 'mutasi',
    label: 'Mutasi Rekening',
    hint: 'Kolom: Tanggal, Referensi, Keterangan_Mutasi, Tipe (CREDIT/DEBIT), Nominal',
  },
  {
    id: 'jurnal',
    label: 'Jurnal Umum',
    hint: 'Kolom: Tanggal, No_Referensi, Keterangan_Jurnal, Kode_Akun, Keterangan_Baris, Debit, Kredit',
  },
  {
    id: 'saldo_awal',
    label: 'Saldo Awal Neraca',
    hint: 'Kolom: Kode_Akun, Nama_Akun_Opsional, Debit, Kredit (Total Debit harus sama dengan Total Kredit)',
  },
  {
    id: 'persediaan',
    label: 'Stok & Persediaan',
    hint: 'Kolom: SKU, Nama_Barang, Satuan, Tipe_Stok (barang_dagang/bahan_baku/wip/barang_jadi), Qty_Awal, Harga_Rata_Per_Unit',
  },
  {
    id: 'stock_opname',
    label: 'Stock Opname',
    hint: 'Kolom: SKU, Nama_Barang, Qty_Fisik, Catatan (Menyesuaikan stok fisik & membuat jurnal selisih)',
  },
  {
    id: 'aset_tetap',
    label: 'Aset Tetap',
    hint: 'Kolom: Kode_Aset, Nama_Aset, Tanggal_Perolehan, Harga_Perolehan, Nilai_Residu, Umur_Komersial_Thn, Metode_Komersial, Kelompok_Fiskal, Metode_Fiskal',
  },
  {
    id: 'potput',
    label: 'PPh Potput (21/23/4(2))',
    hint: 'Kolom: Tanggal, Jenis_Pajak (pph_21/pph_23/pph_4_2), NPWP_NIK, Pihak_Dipotong, Keterangan, Penghasilan_Bruto, Tarif_Persen, Status',
  },
  {
    id: 'coa',
    label: 'Daftar Akun (COA)',
    hint: 'Kolom: Kode_Akun, Nama_Akun, Kategori, Saldo_Normal (debit/credit), Akun_Bank (YA/TIDAK), Keterangan (opsional)',
  },
];

function inferAccountCategory(code: string, rawCat: string): AccountCategory {
  const c = rawCat.trim().toLowerCase();
  const valid: AccountCategory[] = [
    'aset_lancar',
    'aset_tetap',
    'akumulasi_penyusutan',
    'liabilitas_pendek',
    'liabilitas_panjang',
    'ekuitas',
    'pendapatan',
    'retur_penjualan',
    'hpp_produksi',
    'beban_operasional',
    'pendapatan_lain',
    'beban_lain',
  ];
  if (valid.includes(c as AccountCategory)) return c as AccountCategory;
  if (code.startsWith('1-29')) return 'akumulasi_penyusutan';
  if (code.startsWith('1-2')) return 'aset_tetap';
  if (code.startsWith('1-')) return 'aset_lancar';
  if (code.startsWith('2-2')) return 'liabilitas_panjang';
  if (code.startsWith('2-')) return 'liabilitas_pendek';
  if (code.startsWith('3-')) return 'ekuitas';
  if (code.startsWith('4-2')) return 'retur_penjualan';
  if (code.startsWith('4-')) return 'pendapatan';
  if (code.startsWith('5-')) return 'hpp_produksi';
  if (code.startsWith('7-1')) return 'pendapatan_lain';
  if (code.startsWith('7-')) return 'beban_lain';
  return 'beban_operasional';
}

function parseTaxAssetGroup(raw: string): TaxAssetGroup {
  const s = raw.trim().toLowerCase();
  if (s.includes('2') && s.includes('gol')) return 'gol_2';
  if (s.includes('3')) return 'gol_3';
  if (s.includes('4')) return 'gol_4';
  if (s.includes('non')) return 'bangunan_non_permanen';
  if (s.includes('bangunan') || s.includes('permanen')) return 'bangunan_permanen';
  if (s.includes('tanah')) return 'tanah';
  return 'gol_1';
}

function parseDepMethod(raw: string): DepreciationMethod {
  const s = raw.trim().toLowerCase();
  if (s.includes('double') || s.includes('saldo') || s.includes('menurun')) {
    return 'double_declining';
  }
  return 'straight_line';
}

export const ImportExportView: React.FC<ImportExportViewProps> = ({
  client,
  allClients,
  onImportSales,
  onImportPurchases,
  onImportReceivablePayments,
  onImportPayablePayments,
  onImportExpenses,
  onImportMutations,
  onImportJournals,
  onSaveOpeningBalances,
  onImportInventory,
  onRecordStockOpname,
  onImportFixedAssets,
  onImportWithholdingTaxes,
  onImportAccounts,
  onRestoreClientJson,
  onRestoreWorkspaceJson,
  onExportExcel,
  onOpenWipeModal,
}) => {
  const [importType, setImportType] = useState<ImportModuleType>('penjualan');
  const [parsedRows, setParsedRows] = useState<Record<string, unknown>[]>([]);
  const [fileName, setFileName] = useState<string>('');
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [openingBalanceDate, setOpeningBalanceDate] = useState<string>(`${client.fiscalYear}-01-01`);
  const [postPotputJournal, setPostPotputJournal] = useState<boolean>(true);
  const [postOpnameJournal, setPostOpnameJournal] = useState<boolean>(true);

  const activeMeta = IMPORT_OPTIONS.find((o) => o.id === importType) || IMPORT_OPTIONS[0];

  const handleExcelOrCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMessage('');
    setStatusMessage('');
    setFileName(file.name);

    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, {
        defval: '',
      });
      if (rows.length === 0) {
        setErrorMessage('File kosong atau tidak memiliki baris data.');
        setParsedRows([]);
        return;
      }
      setParsedRows(rows);
    } catch {
      setErrorMessage('Gagal membaca file. Pastikan format .xlsx, .xls, atau .csv valid.');
      setParsedRows([]);
    }
  };

  const getField = (row: Record<string, unknown>, candidates: string[]): unknown => {
    const keys = Object.keys(row);
    for (const c of candidates) {
      const found = keys.find((k) => k.trim().toLowerCase() === c.toLowerCase());
      if (found !== undefined && row[found] !== '') return row[found];
    }
    return undefined;
  };

  const handleCommitImport = () => {
    if (parsedRows.length === 0) return;
    setErrorMessage('');
    setStatusMessage('');

    if (importType === 'penjualan') {
      const records: SalesRecord[] = parsedRows
        .map((r, idx): SalesRecord | null => {
          const dpp = parseFlexibleNumber(getField(r, ['DPP', 'Nominal', 'Nilai', 'Total', 'Amount']));
          if (dpp <= 0) return null;
          const ppnFlag = String(getField(r, ['PPN_11_Persen', 'PPN', 'Use_PPN']) || '').toUpperCase();
          const usePpn =
            client.isPkp &&
            (ppnFlag === 'YA' || ppnFlag === 'YES' || ppnFlag === 'TRUE' || ppnFlag === '1');
          const ppnAmount = usePpn ? Math.round(dpp * 0.11) : 0;
          const payAcc = String(getField(r, ['Akun_Pembayaran', 'Akun']) || '1-1200');
          const total = dpp + ppnAmount;
          return {
            id: generateId('sal'),
            date: parseFlexibleDate(getField(r, ['Tanggal', 'Date', 'Tgl'])),
            invoiceNo: String(getField(r, ['No_Faktur', 'Invoice', 'No_Bukti', 'Ref']) || `IMP-INV-${idx + 1}`),
            customerName: String(getField(r, ['Pelanggan', 'Customer', 'Klien']) || 'Pelanggan Impor'),
            description: String(getField(r, ['Keterangan', 'Deskripsi', 'Uraian']) || 'Penjualan Impor'),
            paymentAccountCode: payAcc,
            revenueAccountCode: '4-1100',
            dpp,
            usePpn,
            ppnAmount,
            pph23Rate: 0,
            pph23Amount: 0,
            total,
            paidAmount: payAcc === '1-1300' ? 0 : total,
          };
        })
        .filter((x): x is SalesRecord => x !== null);

      onImportSales(records);
      setStatusMessage(`Berhasil mengimpor ${records.length} transaksi Penjualan ke ${client.name}.`);
    } else if (importType === 'pembelian') {
      const records: PurchaseRecord[] = parsedRows
        .map((r, idx): PurchaseRecord | null => {
          const dpp = parseFlexibleNumber(getField(r, ['DPP', 'Nominal', 'Nilai', 'Total']));
          if (dpp <= 0) return null;
          const ppnFlag = String(getField(r, ['PPN_11_Persen', 'PPN']) || '').toUpperCase();
          const usePpn = ppnFlag === 'YA' || ppnFlag === 'YES' || ppnFlag === 'TRUE' || ppnFlag === '1';
          const ppnAmount = usePpn ? Math.round(dpp * 0.11) : 0;
          const payAcc = String(getField(r, ['Akun_Pembayaran', 'Akun']) || '1-1200');
          const defaultTarget =
            client.businessType === 'dagang'
              ? '1-1400'
              : client.businessType === 'manufaktur'
              ? '1-1410'
              : '5-1100';
          const total = dpp + ppnAmount;
          return {
            id: generateId('pur'),
            date: parseFlexibleDate(getField(r, ['Tanggal', 'Date', 'Tgl'])),
            invoiceNo: String(getField(r, ['No_Faktur', 'Invoice', 'PO', 'Ref']) || `IMP-PO-${idx + 1}`),
            supplierName: String(getField(r, ['Supplier', 'Pemasok', 'Vendor']) || 'Supplier Impor'),
            description: String(getField(r, ['Keterangan', 'Deskripsi', 'Uraian']) || 'Pembelian Impor'),
            paymentAccountCode: payAcc,
            targetAccountCode: defaultTarget,
            dpp,
            usePpn,
            ppnAmount,
            ppnCapitalizedNonPkp: !client.isPkp && usePpn,
            total,
            paidAmount: payAcc === '2-1100' ? 0 : total,
          };
        })
        .filter((x): x is PurchaseRecord => x !== null);

      onImportPurchases(records);
      setStatusMessage(`Berhasil mengimpor ${records.length} transaksi Pembelian ke ${client.name}.`);
    } else if (importType === 'penerimaan_piutang') {
      const rows: ArApImportRow[] = parsedRows
        .map((r, idx): ArApImportRow | null => {
          const amount = parseFlexibleNumber(getField(r, ['Nominal_Bayar', 'Nominal', 'Jumlah', 'Amount', 'Bayar']));
          if (amount <= 0) return null;
          return {
            date: parseFlexibleDate(getField(r, ['Tanggal', 'Date', 'Tgl'])),
            invoiceNo: String(getField(r, ['No_Faktur', 'Invoice', 'Ref', 'No_Bukti']) || `PEL-IMP-${idx + 1}`).trim(),
            counterpartyName: String(getField(r, ['Pelanggan', 'Customer', 'Klien']) || 'Pelanggan'),
            amount,
            cashBankAccountCode: String(getField(r, ['Akun_Kas_Bank', 'Akun_Pembayaran', 'Akun', 'Bank']) || '1-1200').trim(),
            note: String(getField(r, ['Keterangan', 'Uraian', 'Deskripsi']) || 'Penerimaan Piutang Impor'),
          };
        })
        .filter((x): x is ArApImportRow => x !== null);

      if (rows.length === 0) {
        setErrorMessage('Tidak ada baris Penerimaan Piutang valid ditemukan.');
        return;
      }
      const res = onImportReceivablePayments(rows);
      setStatusMessage(
        `Berhasil mengimpor ${rows.length} Penerimaan Piutang (${res.matched} faktur dilunasi otomatis, ${res.manual} dijurnal langsung ke Piutang Usaha).`
      );
    } else if (importType === 'pembayaran_hutang') {
      const rows: ArApImportRow[] = parsedRows
        .map((r, idx): ArApImportRow | null => {
          const amount = parseFlexibleNumber(getField(r, ['Nominal_Bayar', 'Nominal', 'Jumlah', 'Amount', 'Bayar']));
          if (amount <= 0) return null;
          return {
            date: parseFlexibleDate(getField(r, ['Tanggal', 'Date', 'Tgl'])),
            invoiceNo: String(getField(r, ['No_Faktur', 'Invoice', 'PO', 'Ref', 'No_Bukti']) || `BYR-IMP-${idx + 1}`).trim(),
            counterpartyName: String(getField(r, ['Supplier', 'Pemasok', 'Vendor']) || 'Supplier'),
            amount,
            cashBankAccountCode: String(getField(r, ['Akun_Kas_Bank', 'Akun_Pembayaran', 'Akun', 'Bank']) || '1-1200').trim(),
            note: String(getField(r, ['Keterangan', 'Uraian', 'Deskripsi']) || 'Pembayaran Hutang Impor'),
          };
        })
        .filter((x): x is ArApImportRow => x !== null);

      if (rows.length === 0) {
        setErrorMessage('Tidak ada baris Pembayaran Hutang valid ditemukan.');
        return;
      }
      const res = onImportPayablePayments(rows);
      setStatusMessage(
        `Berhasil mengimpor ${rows.length} Pembayaran Hutang (${res.matched} tagihan dilunasi otomatis, ${res.manual} dijurnal langsung ke Utang Usaha).`
      );
    } else if (importType === 'biaya') {
      const records: ExpenseRecord[] = parsedRows
        .map((r, idx): ExpenseRecord | null => {
          const amount = parseFlexibleNumber(getField(r, ['Nominal', 'Jumlah', 'Amount', 'Total']));
          if (amount <= 0) return null;
          return {
            id: generateId('exp'),
            date: parseFlexibleDate(getField(r, ['Tanggal', 'Date', 'Tgl'])),
            voucherNo: String(getField(r, ['No_Bukti', 'Voucher', 'Ref']) || `IMP-BKK-${idx + 1}`),
            vendorName: String(getField(r, ['Vendor', 'Penerima', 'Supplier']) || 'Vendor Impor'),
            description: String(getField(r, ['Keterangan', 'Uraian', 'Deskripsi']) || 'Biaya Impor'),
            expenseAccountCode: String(getField(r, ['Kode_Akun_Beban', 'Kode_Akun', 'Akun_Beban']) || '6-1900'),
            paymentAccountCode: String(getField(r, ['Akun_Pembayaran', 'Kas_Bank']) || '1-1200'),
            amount,
          };
        })
        .filter((x): x is ExpenseRecord => x !== null);

      onImportExpenses(records);
      setStatusMessage(`Berhasil mengimpor ${records.length} transaksi Biaya ke ${client.name}.`);
    } else if (importType === 'mutasi') {
      const records: BankMutation[] = parsedRows
        .map((r, idx): BankMutation | null => {
          const amount = parseFlexibleNumber(getField(r, ['Nominal', 'Jumlah', 'Amount', 'Mutasi']));
          if (amount <= 0) return null;
          const rawType = String(getField(r, ['Tipe', 'Type', 'Jenis', 'DC']) || 'CREDIT').toUpperCase();
          const type: 'credit' | 'debit' =
            rawType.includes('DB') || rawType.includes('DEBIT') || rawType.includes('KELUAR')
              ? 'debit'
              : 'credit';
          return {
            id: generateId('bm'),
            date: parseFlexibleDate(getField(r, ['Tanggal', 'Date', 'Tgl'])),
            bankAccountCode: '1-1200',
            reference: String(getField(r, ['Referensi', 'Ref', 'No_Ref']) || `IMP-MUT-${idx + 1}`),
            description: String(getField(r, ['Keterangan_Mutasi', 'Keterangan', 'Uraian']) || 'Mutasi Bank'),
            type,
            amount,
            reconciled: false,
            txCategory: type === 'credit' ? 'penjualan' : 'biaya',
            status: 'pending',
          };
        })
        .filter((x): x is BankMutation => x !== null);

      onImportMutations(records);
      setStatusMessage(`Berhasil mengimpor ${records.length} baris Mutasi Rekening.`);
    } else if (importType === 'jurnal') {
      const grouped = new Map<string, { date: string; ref: string; desc: string; lines: JournalLine[] }>();
      parsedRows.forEach((r, idx) => {
        const debit = parseFlexibleNumber(getField(r, ['Debit', 'Debet']));
        const credit = parseFlexibleNumber(getField(r, ['Kredit', 'Credit']));
        const accountCode = String(getField(r, ['Kode_Akun', 'Akun', 'Account_Code']) || '').trim();
        if (!accountCode || (debit === 0 && credit === 0)) return;
        const date = parseFlexibleDate(getField(r, ['Tanggal', 'Date', 'Tgl']));
        const ref = String(getField(r, ['No_Referensi', 'Referensi', 'Ref', 'No_Bukti']) || `IMP-JU-${idx + 1}`).trim();
        const desc = String(getField(r, ['Keterangan_Jurnal', 'Keterangan', 'Uraian']) || `Jurnal Impor ${ref}`);
        const lineDesc = String(getField(r, ['Keterangan_Baris', 'Line_Desc', 'Catatan']) || '');
        const key = `${date}__${ref}`;
        const existing = grouped.get(key) || { date, ref, desc, lines: [] };
        existing.lines.push({
          id: generateId('jl'),
          accountCode,
          description: lineDesc || undefined,
          debit,
          credit,
        });
        grouped.set(key, existing);
      });

      const entries: JournalEntry[] = [];
      const unbalancedRefs: string[] = [];
      for (const grp of grouped.values()) {
        const totD = grp.lines.reduce((s, l) => s + l.debit, 0);
        const totC = grp.lines.reduce((s, l) => s + l.credit, 0);
        if (Math.abs(totD - totC) > 1) {
          unbalancedRefs.push(`${grp.ref} (Selisih ${formatIDR(Math.abs(totD - totC))})`);
          continue;
        }
        entries.push({
          id: generateId('ju'),
          date: grp.date,
          refNumber: grp.ref,
          description: grp.desc,
          sourceType: 'manual',
          createdAt: new Date().toISOString(),
          lines: grp.lines,
        });
      }

      if (unbalancedRefs.length > 0) {
        setErrorMessage(
          `Jurnal berikut tidak seimbang (Debit != Kredit) dan dilewati: ${unbalancedRefs.join(', ')}.`
        );
      }
      if (entries.length > 0) {
        onImportJournals(entries);
        setStatusMessage(`Berhasil mengimpor ${entries.length} entri Jurnal Umum seimbang ke ${client.name}.`);
      } else if (unbalancedRefs.length === 0) {
        setErrorMessage('Tidak ada baris jurnal valid ditemukan.');
      }
    } else if (importType === 'saldo_awal') {
      const balances: Record<string, { debit: number; credit: number }> = {};
      let totD = 0;
      let totC = 0;
      for (const r of parsedRows) {
        const code = String(getField(r, ['Kode_Akun', 'Akun', 'Account_Code']) || '').trim();
        const debit = parseFlexibleNumber(getField(r, ['Debit', 'Debet']));
        const credit = parseFlexibleNumber(getField(r, ['Kredit', 'Credit']));
        if (!code || (debit === 0 && credit === 0)) continue;
        balances[code] = {
          debit: (balances[code]?.debit || 0) + debit,
          credit: (balances[code]?.credit || 0) + credit,
        };
        totD += debit;
        totC += credit;
      }

      if (Object.keys(balances).length === 0) {
        setErrorMessage('Tidak ada baris Saldo Awal valid ditemukan.');
        return;
      }
      if (Math.abs(totD - totC) > 1) {
        setErrorMessage(
          `Saldo Awal belum seimbang! Total Debit ${formatIDR(totD)} vs Total Kredit ${formatIDR(totC)}.`
        );
        return;
      }
      onSaveOpeningBalances(openingBalanceDate, balances);
      setStatusMessage(
        `Berhasil memperbarui Saldo Awal Neraca per ${openingBalanceDate} (${Object.keys(balances).length} akun, total ${formatIDR(totD)}).`
      );
    } else if (importType === 'persediaan') {
      const defaultItemType: InventoryItemType =
        client.businessType === 'dagang' ? 'barang_dagang' : 'bahan_baku';
      const items: InventoryItem[] = parsedRows
        .map((r, idx): InventoryItem | null => {
          const name = String(getField(r, ['Nama_Barang', 'Nama', 'Item', 'Name']) || '').trim();
          if (!name) return null;
          const rawType = String(getField(r, ['Tipe_Stok', 'Tipe', 'Jenis']) || '').toLowerCase();
          let itemType: InventoryItemType = defaultItemType;
          if (rawType.includes('dagang')) itemType = 'barang_dagang';
          else if (rawType.includes('bahan')) itemType = 'bahan_baku';
          else if (rawType.includes('wip') || rawType.includes('proses')) itemType = 'wip';
          else if (rawType.includes('jadi')) itemType = 'barang_jadi';
          return {
            id: generateId('inv'),
            sku: String(getField(r, ['SKU', 'Kode', 'Kode_Barang']) || `SKU-IMP-${idx + 1}`),
            name,
            unit: String(getField(r, ['Satuan', 'Unit']) || 'Unit'),
            itemType,
            costingMethod: 'average',
            qtyOnHand: parseFlexibleNumber(getField(r, ['Qty_Awal', 'Qty', 'Stok', 'Jumlah'])),
            avgUnitCost: parseFlexibleNumber(getField(r, ['Harga_Rata_Per_Unit', 'Harga', 'HPP', 'Cost'])),
          };
        })
        .filter((x): x is InventoryItem => x !== null);

      onImportInventory(items);
      setStatusMessage(`Berhasil mengimpor ${items.length} item Persediaan ke Kartu Stok.`);
    } else if (importType === 'stock_opname') {
      const lines: StockOpnameLine[] = [];
      for (const r of parsedRows) {
        const rawSku = String(getField(r, ['SKU', 'Kode', 'Kode_Barang']) || '').trim().toLowerCase();
        const rawName = String(getField(r, ['Nama_Barang', 'Nama', 'Item']) || '').trim().toLowerCase();
        const physRaw = getField(r, ['Qty_Fisik', 'Stok_Fisik', 'Fisik', 'Qty']);
        if (physRaw === undefined) continue;
        const target = client.inventoryItems.find(
          (i) =>
            (rawSku && i.sku.toLowerCase() === rawSku) ||
            (rawName && i.name.toLowerCase() === rawName)
        );
        if (!target) continue;
        const physicalQty = Math.max(0, parseFlexibleNumber(physRaw));
        const varianceQty = physicalQty - target.qtyOnHand;
        lines.push({
          itemId: target.id,
          sku: target.sku,
          itemName: target.name,
          unit: target.unit,
          systemQty: target.qtyOnHand,
          physicalQty,
          varianceQty,
          unitCost: target.avgUnitCost,
          varianceValue: Math.round(varianceQty * target.avgUnitCost),
          note: String(getField(r, ['Catatan', 'Keterangan', 'Note']) || '').trim() || undefined,
        });
      }

      if (lines.length === 0) {
        setErrorMessage('Tidak ada SKU pada file Stock Opname yang cocok dengan Kartu Stok saat ini.');
        return;
      }

      const opnameRecord: StockOpnameRecord = {
        id: generateId('so'),
        date: `${client.fiscalYear}-12-31`,
        docNo: `SO/IMP/${Date.now().toString().slice(-4)}`,
        picName: 'Impor Excel Opname',
        lines,
        totalVarianceValue: lines.reduce((s, l) => s + l.varianceValue, 0),
      };
      onRecordStockOpname(opnameRecord, postOpnameJournal);
      setStatusMessage(
        `Berhasil memproses Stock Opname untuk ${lines.length} SKU (Selisih neto: ${formatIDR(opnameRecord.totalVarianceValue)}).`
      );
    } else if (importType === 'aset_tetap') {
      const isMfg = client.businessType === 'manufaktur';
      const assets: FixedAsset[] = parsedRows
        .map((r, idx): FixedAsset | null => {
          const name = String(getField(r, ['Nama_Aset', 'Nama', 'Aset']) || '').trim();
          const cost = parseFlexibleNumber(getField(r, ['Harga_Perolehan', 'Harga', 'Cost', 'Nilai']));
          if (!name || cost <= 0) return null;
          const taxGroup = parseTaxAssetGroup(String(getField(r, ['Kelompok_Fiskal', 'Kelompok', 'Group']) || 'gol_1'));
          const defaultAssetAcc =
            taxGroup === 'tanah'
              ? '1-2100'
              : taxGroup === 'bangunan_permanen' || taxGroup === 'bangunan_non_permanen'
              ? '1-2200'
              : taxGroup === 'gol_2'
              ? isMfg
                ? '1-2350'
                : '1-2400'
              : '1-2300';
          return {
            id: generateId('fa'),
            code: String(getField(r, ['Kode_Aset', 'Kode']) || `FA-IMP-${idx + 1}`),
            name,
            acquisitionDate: parseFlexibleDate(getField(r, ['Tanggal_Perolehan', 'Tanggal', 'Tgl'])),
            cost,
            residualValue: parseFlexibleNumber(getField(r, ['Nilai_Residu', 'Residu'])),
            commercialUsefulLifeYears: Math.max(
              1,
              parseFlexibleNumber(getField(r, ['Umur_Komersial_Thn', 'Umur', 'Masa_Manfaat'])) || 4
            ),
            commercialMethod: parseDepMethod(String(getField(r, ['Metode_Komersial', 'Metode']) || 'straight_line')),
            taxGroup,
            taxMethod: parseDepMethod(String(getField(r, ['Metode_Fiskal', 'Metode']) || 'straight_line')),
            assetAccountCode: defaultAssetAcc,
            accumAccountCode: isMfg && defaultAssetAcc === '1-2350' ? '1-2910' : '1-2900',
            expenseAccountCode: isMfg && defaultAssetAcc === '1-2350' ? '5-2500' : '6-1800',
          };
        })
        .filter((x): x is FixedAsset => x !== null);

      onImportFixedAssets(assets);
      setStatusMessage(`Berhasil mengimpor ${assets.length} Aset Tetap beserta konfigurasi penyusutan fiskalnya.`);
    } else if (importType === 'potput') {
      const records: WithholdingTaxRecord[] = parsedRows
        .map((r, idx): WithholdingTaxRecord | null => {
          const grossAmount = parseFlexibleNumber(getField(r, ['Penghasilan_Bruto', 'Bruto', 'DPP', 'Nominal']));
          if (grossAmount <= 0) return null;
          const rawTax = String(getField(r, ['Jenis_Pajak', 'Jenis', 'Pajak']) || 'pph_23').toLowerCase();
          const taxType: 'pph_21' | 'pph_23' | 'pph_4_2' = rawTax.includes('21')
            ? 'pph_21'
            : rawTax.includes('4')
            ? 'pph_4_2'
            : 'pph_23';
          const taxRatePercent = parseFlexibleNumber(getField(r, ['Tarif_Persen', 'Tarif', 'Rate'])) || 2;
          const taxAmount = Math.round(grossAmount * (taxRatePercent / 100));
          const rawStatus = String(getField(r, ['Status']) || 'terutang').toLowerCase();
          return {
            id: generateId('wt'),
            date: parseFlexibleDate(getField(r, ['Tanggal', 'Date', 'Tgl'])),
            taxType,
            npwpOrNik: String(getField(r, ['NPWP_NIK', 'NPWP', 'NIK']) || '00.000.000.0-000.000'),
            counterpartyName: String(getField(r, ['Pihak_Dipotong', 'Nama', 'Vendor']) || `Pihak Impor ${idx + 1}`),
            description: String(getField(r, ['Keterangan', 'Uraian']) || 'Pemotongan Pajak Impor'),
            grossAmount,
            taxRatePercent,
            taxAmount,
            status: rawStatus.includes('setor') || rawStatus.includes('lunas') ? 'disetor' : 'terutang',
          };
        })
        .filter((x): x is WithholdingTaxRecord => x !== null);

      onImportWithholdingTaxes(records, postPotputJournal);
      setStatusMessage(`Berhasil mengimpor ${records.length} bukti potong PPh Potput.`);
    } else {
      const accounts: Account[] = parsedRows
        .map((r): Account | null => {
          const code = String(getField(r, ['Kode_Akun', 'Kode', 'Code']) || '').trim();
          const name = String(getField(r, ['Nama_Akun', 'Nama', 'Name']) || '').trim();
          if (!code || !name) return null;
          const category = inferAccountCategory(
            code,
            String(getField(r, ['Kategori', 'Category']) || '')
          );
          const rawNormal = String(getField(r, ['Saldo_Normal', 'Normal_Balance']) || '').toLowerCase();
          const normalBalance: 'debit' | 'credit' =
            rawNormal === 'credit' || rawNormal === 'kredit'
              ? 'credit'
              : rawNormal === 'debit' || rawNormal === 'debet'
              ? 'debit'
              : category === 'aset_lancar' ||
                category === 'aset_tetap' ||
                category === 'retur_penjualan' ||
                category === 'hpp_produksi' ||
                category === 'beban_operasional' ||
                category === 'beban_lain'
              ? 'debit'
              : 'credit';
          const bankFlag = String(getField(r, ['Akun_Bank', 'Is_Bank']) || '').toUpperCase();
          const note = String(getField(r, ['Keterangan', 'Catatan', 'Referensi_PSAK']) || '').trim();
          return {
            code,
            name,
            category,
            normalBalance,
            isBankAccount: bankFlag === 'YA' || bankFlag === 'YES' || bankFlag === 'TRUE',
            psakNote: note || undefined,
          };
        })
        .filter((x): x is Account => x !== null);

      onImportAccounts(accounts);
      setStatusMessage(`Berhasil menggabungkan ${accounts.length} akun ke Daftar Akun (COA) ${client.name}.`);
    }

    setParsedRows([]);
    setFileName('');
  };

  const handleJsonRestore = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMessage('');
    setStatusMessage('');
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as
        | ClientCompany
        | { type?: string; clients?: ClientCompany[] };

      if (
        parsed &&
        typeof parsed === 'object' &&
        'clients' in parsed &&
        Array.isArray(parsed.clients)
      ) {
        const validClients = parsed.clients.filter(
          (c) => c && c.name && Array.isArray(c.accounts) && Array.isArray(c.journals)
        );
        if (validClients.length === 0) {
          setErrorMessage('File workspace JSON tidak berisi data PT yang valid.');
          return;
        }
        onRestoreWorkspaceJson(validClients);
        setStatusMessage(
          `Berhasil memuat ${validClients.length} database PT dari file workspace backup.`
        );
        return;
      }

      const data = parsed as ClientCompany;
      if (!data.name || !Array.isArray(data.accounts) || !Array.isArray(data.journals)) {
        setErrorMessage('File JSON bukan format backup ArthaLedger yang valid.');
        return;
      }
      onRestoreClientJson(data);
      setStatusMessage(`Data PT "${data.name}" berhasil dimuat dan ditambahkan ke sesi kerja.`);
    } catch {
      setErrorMessage('Gagal membaca file JSON backup.');
    }
  };

  return (
    <div className="space-y-6">
      {statusMessage && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-3.5 flex items-center gap-2.5 text-xs font-medium text-emerald-900">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-5 py-3.5 flex items-center gap-2.5 text-xs font-medium text-red-900">
          <ShieldAlert className="w-4 h-4 text-red-700 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* 1. Impor Data Excel / CSV untuk SEMUA Modul */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">
              Impor Massal Excel (.xlsx) atau CSV — Semua Modul
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Pilih modul target (termasuk Penerimaan Piutang, Pembayaran Hutang, dan Stock Opname), unduh template resmi, lalu unggah file untuk pratinjau.
            </p>
          </div>
          <button
            type="button"
            onClick={() => downloadImportTemplate(importType)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Unduh Template {activeMeta.label}</span>
          </button>
        </div>

        {/* Grid selector for all 13 import modules */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-2">
          {IMPORT_OPTIONS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setImportType(t.id);
                setParsedRows([]);
                setFileName('');
                setErrorMessage('');
                setStatusMessage('');
              }}
              className={`px-3 py-2 rounded-lg border text-xs font-medium text-left transition-colors ${
                importType === t.id
                  ? 'border-navy-700 bg-navy-50 text-navy-900 font-semibold'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="rounded-lg bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-xs text-slate-600">
          <span className="font-semibold text-slate-800">Format {activeMeta.label}: </span>
          {activeMeta.hint}
        </div>

        {importType === 'saldo_awal' && (
          <div className="flex items-center gap-3 text-xs">
            <label htmlFor="opening-import-date" className="font-medium text-slate-700">
              Tanggal Cut-off Saldo Awal:
            </label>
            <input
              id="opening-import-date"
              type="date"
              value={openingBalanceDate}
              onChange={(e) => setOpeningBalanceDate(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 font-mono text-slate-800"
            />
          </div>
        )}

        {importType === 'potput' && (
          <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={postPotputJournal}
              onChange={(e) => setPostPotputJournal(e.target.checked)}
              className="rounded border-slate-300 text-navy-800"
            />
            <span>Otomatis buat jurnal akrual Utang PPh Potput ke Buku Besar</span>
          </label>
        )}

        {importType === 'stock_opname' && (
          <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={postOpnameJournal}
              onChange={(e) => setPostOpnameJournal(e.target.checked)}
              className="rounded border-slate-300 text-navy-800"
            />
            <span>Otomatis buat jurnal penyesuaian selisih persediaan ke Buku Besar</span>
          </label>
        )}

        {/* File Input */}
        <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 hover:border-navy-700 rounded-xl p-8 cursor-pointer bg-slate-50/50 transition-colors">
          <FileUp className="w-8 h-8 text-slate-400 mb-2" />
          <span className="text-sm font-medium text-slate-800">
            {fileName
              ? `File terpilih: ${fileName}`
              : `Klik untuk memilih file Excel (.xlsx / .xls) atau CSV untuk ${activeMeta.label}`}
          </span>
          <span className="text-xs text-slate-500 mt-1">
            Data dibaca langsung di browser tanpa diunggah ke server mana pun
          </span>
          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleExcelOrCsvUpload}
            className="hidden"
          />
        </label>

        {/* Preview Parsed Rows */}
        {parsedRows.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-semibold text-slate-800">
                Pratinjau {parsedRows.length} baris siap diimpor ke modul {activeMeta.label} ({client.name})
              </span>
              <button
                type="button"
                onClick={handleCommitImport}
                className="px-4 py-2 rounded-lg bg-navy-800 hover:bg-navy-900 text-xs font-medium text-white whitespace-nowrap shrink-0"
              >
                Impor {parsedRows.length} Baris Sekarang
              </button>
            </div>
            <div className="overflow-x-auto border border-slate-200 rounded-lg max-h-64">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                    {Object.keys(parsedRows[0]).map((col) => (
                      <th key={col} className="py-2 px-3 whitespace-nowrap">
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {parsedRows.slice(0, 8).map((row, idx) => (
                    <tr key={idx}>
                      {Object.keys(parsedRows[0]).map((col) => (
                        <td key={col} className="py-2 px-3 whitespace-nowrap text-slate-700">
                          {String(row[col] ?? '')}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* 2. Ekspor & Backup File Klien Lokal */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-lg bg-navy-50 text-navy-800 shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900">
                Ekspor Laporan Keuangan Lengkap SAK EP (.xlsx)
              </h3>
              <p className="text-xs text-slate-600 mt-1">
                Mengunduh 1 file Excel lengkap berisi Logo Perusahaan (jika diunggah), Laba Rugi, Neraca, Arus Kas &amp; Ekuitas, Buku Besar, Neraca Saldo, Aset Tetap, PPN &amp; Potput, PPh Badan, Rekonsiliasi Bank, dan Jurnal Umum.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onExportExcel}
            className="w-full py-2.5 px-4 rounded-lg bg-navy-800 hover:bg-navy-900 text-xs font-medium text-white"
          >
            Unduh Laporan Keuangan Excel ({client.name})
          </button>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-lg bg-slate-100 text-slate-700 shrink-0">
              <HardDriveDownload className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900">
                Simpan &amp; Muat Arsip PT / Workspace Multi-PT (.json)
              </h3>
              <p className="text-xs text-slate-600 mt-1">
                Karena web tidak menyimpan data di server, simpan arsip 1 PT atau seluruh workspace ({allClients.length} PT) ke komputer Anda lalu buka kapan saja.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => exportClientBackupJson(client)}
              className="py-2 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-800 whitespace-nowrap"
            >
              Arsip PT Aktif (.json)
            </button>
            <button
              type="button"
              onClick={() => exportAllClientsBackupJson(allClients)}
              className="py-2 px-3 rounded-lg border border-gold-300 bg-gold-50 hover:bg-gold-100 text-xs font-medium text-navy-900 whitespace-nowrap"
            >
              Backup Semua ({allClients.length} PT)
            </button>
            <label className="py-2 px-3 rounded-lg border border-slate-200 bg-navy-900 hover:bg-navy-950 text-xs font-medium text-white text-center cursor-pointer whitespace-nowrap">
              Buka Arsip (.json)
              <input
                type="file"
                accept=".json"
                onChange={handleJsonRestore}
                className="hidden"
              />
            </label>
          </div>
        </div>
      </div>

      {/* 3. Pusat Hapus Data */}
      <div className="bg-white border border-red-200 rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="font-display text-sm font-bold text-red-900">
            Hapus Data Sesi &amp; Privasi Klien (Tanpa Penyimpanan Web)
          </h3>
          <p className="text-xs text-red-700 mt-1">
            Setelah selesai mengerjakan dan mengekspor laporan klien, hapus seluruh data transaksi atau bersihkan sesi browser agar kerahasiaan data PT terjaga.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenWipeModal}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-xs font-medium text-white whitespace-nowrap shrink-0"
        >
          <Trash2 className="w-4 h-4" />
          <span>Buka Opsi Hapus Data</span>
        </button>
      </div>
    </div>
  );
};
