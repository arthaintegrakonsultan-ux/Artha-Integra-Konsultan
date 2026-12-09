import React, { useEffect, useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileUp,
  Lock,
  Plus,
  RotateCcw,
  Search,
  ShieldAlert,
  Trash2,
  Wallet,
} from 'lucide-react';
import {
  ClientCompany,
  ExpenseRecord,
  JournalEntry,
  JournalLine,
  PurchaseRecord,
  SalesRecord,
} from '../types/accounting';
import { getDefaultPurchaseTargetAccount } from '../data/coaTemplates';
import { computeIncomeStatement } from '../utils/accountingEngine';
import { downloadImportTemplate } from '../utils/exportUtils';
import { formatDateID, formatIDR, generateId, getDefaultTxDate, parseFlexibleNumber } from '../utils/formatters';

type TransactionTab = 'penjualan' | 'pembelian' | 'biaya' | 'jurnal';

interface TransactionsViewProps {
  mode: TransactionTab;
  client: ClientCompany;
  startDate: string;
  endDate: string;
  onAddSale: (sale: SalesRecord) => void;
  onDeleteSale: (id: string) => void;
  onSettleReceivable: (saleId: string, cashBankAccountCode: string, date: string, amount: number) => void;
  onAddPurchase: (purchase: PurchaseRecord) => void;
  onDeletePurchase: (id: string) => void;
  onSettlePayable: (purchaseId: string, cashBankAccountCode: string, date: string, amount: number) => void;
  onAddExpense: (expense: ExpenseRecord) => void;
  onDeleteExpense: (id: string) => void;
  onAddManualJournal: (journal: JournalEntry) => void;
  onDeleteJournal: (id: string) => void;
  onSaveOpeningBalances: (date: string, balances: Record<string, { debit: number; credit: number }>) => void;
  onCloseFiscalYear: (date: string) => void;
  onClearModuleData: (module: TransactionTab) => void;
}

export const TransactionsView: React.FC<TransactionsViewProps> = ({
  mode,
  client,
  startDate,
  endDate,
  onAddSale,
  onDeleteSale,
  onSettleReceivable,
  onAddPurchase,
  onDeletePurchase,
  onSettlePayable,
  onAddExpense,
  onDeleteExpense,
  onAddManualJournal,
  onDeleteJournal,
  onSaveOpeningBalances,
  onCloseFiscalYear,
  onClearModuleData,
}) => {
  const defaultTxDate = useMemo(() => getDefaultTxDate(client.fiscalYear), [client.fiscalYear]);
  const [search, setSearch] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);
  const [journalSubTab, setJournalSubTab] = useState<'umum' | 'saldo-awal' | 'tutup-buku'>('umum');

  // Inline settlement modal state
  const [settlingSale, setSettlingSale] = useState<SalesRecord | null>(null);
  const [settlingPurchase, setSettlingPurchase] = useState<PurchaseRecord | null>(null);
  const [showReceivableModal, setShowReceivableModal] = useState(false);
  const [receivableTarget, setReceivableTarget] = useState<string>('opening');
  const [receivableCustomer, setReceivableCustomer] = useState('');
  const [onlyUnpaidSales, setOnlyUnpaidSales] = useState(false);
  const [settleAccount, setSettleAccount] = useState('');
  const [settleDate, setSettleDate] = useState(defaultTxDate);
  const [settleAmount, setSettleAmount] = useState('');
  const [settleError, setSettleError] = useState('');

  const paymentAccounts = useMemo(
    () =>
      client.accounts.filter(
        (a) =>
          a.code.startsWith('1-11') ||
          a.code.startsWith('1-12') ||
          a.code === '1-1300' ||
          a.code === '2-1100' ||
          a.code === '2-1150' ||
          a.code === '2-1200'
      ),
    [client.accounts]
  );

  const cashBankAccounts = useMemo(
    () => client.accounts.filter((a) => a.code.startsWith('1-11') || a.code.startsWith('1-12')),
    [client.accounts]
  );

  const defaultBankCode =
    cashBankAccounts.find((a) => a.code === '1-1200')?.code ||
    cashBankAccounts[0]?.code ||
    paymentAccounts[0]?.code ||
    '1-1200';

  const revenueAccounts = useMemo(
    () => client.accounts.filter((a) => a.category === 'pendapatan' || a.category === 'pendapatan_lain'),
    [client.accounts]
  );

  const purchaseTargetAccounts = useMemo(
    () =>
      client.accounts.filter(
        (a) =>
          a.category === 'hpp_produksi' ||
          a.code.startsWith('1-14') ||
          a.code.startsWith('1-15') ||
          a.code.startsWith('1-16') ||
          a.category === 'aset_tetap' ||
          a.category === 'beban_operasional'
      ),
    [client.accounts]
  );

  const expenseAccounts = useMemo(
    () =>
      client.accounts.filter(
        (a) =>
          a.category === 'beban_operasional' ||
          a.category === 'hpp_produksi' ||
          a.category === 'beban_lain'
      ),
    [client.accounts]
  );

  // --- SALES FORM STATE ---
  const [sDate, setSDate] = useState(defaultTxDate);
  const [sDueDate, setSDueDate] = useState(defaultTxDate);
  const [sInv, setSInv] = useState(`INV/${client.fiscalYear}/${String(client.sales.length + 1).padStart(3, '0')}`);
  const [sCust, setSCust] = useState('');
  const [sDesc, setSDesc] = useState('');
  const [sPayAcc, setSPayAcc] = useState(defaultBankCode);
  const [sRevAcc, setSRevAcc] = useState(revenueAccounts[0]?.code || '4-1100');
  const [sDpp, setSDpp] = useState('');
  const [sUsePpn, setSUsePpn] = useState(client.isPkp);
  const [sUsePph23, setSUsePph23] = useState(client.businessType === 'jasa');

  const sDppNum = Number(sDpp) || 0;
  const effectiveSUsePpn = client.isPkp && sUsePpn;
  const sPpnNum = effectiveSUsePpn ? Math.round(sDppNum * 0.11) : 0;
  const sPph23Num = sUsePph23 ? Math.round(sDppNum * 0.02) : 0;
  const sTotal = sDppNum + sPpnNum - sPph23Num;

  // --- PURCHASE FORM STATE ---
  const [pDate, setPDate] = useState(defaultTxDate);
  const [pDueDate, setPDueDate] = useState(defaultTxDate);
  const [pInv, setPInv] = useState(`PO/${client.fiscalYear}/${String(client.purchases.length + 1).padStart(3, '0')}`);
  const [pSupp, setPSupp] = useState('');
  const [pDesc, setPDesc] = useState('');
  const [pPayAcc, setPPayAcc] = useState(defaultBankCode);
  const [pTargetAcc, setPTargetAcc] = useState(
    purchaseTargetAccounts.find((a) => a.code === getDefaultPurchaseTargetAccount(client.businessType))
      ?.code ||
      purchaseTargetAccounts[0]?.code ||
      getDefaultPurchaseTargetAccount(client.businessType)
  );
  const [pDpp, setPDpp] = useState('');
  const [pUsePpn, setPUsePpn] = useState(client.isPkp);

  const pDppNum = Number(pDpp) || 0;
  const pPpnNum = pUsePpn ? Math.round(pDppNum * 0.11) : 0;
  const pTotal = pDppNum + pPpnNum;

  // --- EXPENSE FORM STATE ---
  const [eDate, setEDate] = useState(defaultTxDate);
  const [eVoucher, setEVoucher] = useState(`BKK/${client.fiscalYear}/${String(client.expenses.length + 1).padStart(3, '0')}`);
  const [eVendor, setEVendor] = useState('');
  const [eDesc, setEDesc] = useState('');
  const [eExpAcc, setEExpAcc] = useState(expenseAccounts[0]?.code || '6-1100');
  const [ePayAcc, setEPayAcc] = useState(defaultBankCode);
  const [eAmount, setEAmount] = useState('');

  // --- MANUAL JOURNAL STATE ---
  const [jDate, setJDate] = useState(defaultTxDate);
  const [jRef, setJRef] = useState(`JU/${client.fiscalYear}/${String(client.journals.length + 1).padStart(3, '0')}`);
  const [jDesc, setJDesc] = useState('');
  const [jLines, setJLines] = useState<{ id: string; accountCode: string; debit: string; credit: string }[]>([
    { id: 'ml_1', accountCode: client.accounts[0]?.code || '1-1100', debit: '', credit: '' },
    { id: 'ml_2', accountCode: client.accounts[1]?.code || '3-1100', debit: '', credit: '' },
  ]);

  // --- OPENING BALANCE WIZARD STATE ---
  const existingOpening = useMemo(
    () => client.journals.find((j) => j.sourceType === 'opening'),
    [client.journals]
  );
  const [openDate, setOpenDate] = useState(existingOpening?.date || `${client.fiscalYear}-01-01`);
  const [openInputs, setOpenInputs] = useState<Record<string, { debit: string; credit: string }>>(() => {
    const map: Record<string, { debit: string; credit: string }> = {};
    if (existingOpening) {
      for (const l of existingOpening.lines) {
        map[l.accountCode] = {
          debit: l.debit > 0 ? String(l.debit) : '',
          credit: l.credit > 0 ? String(l.credit) : '',
        };
      }
    }
    return map;
  });

  useEffect(() => {
    setSUsePpn(client.isPkp);
    setPUsePpn(client.isPkp);
  }, [client.isPkp]);

  useEffect(() => {
    setSUsePph23(client.businessType === 'jasa');
    const preferredTarget = getDefaultPurchaseTargetAccount(client.businessType);
    const matched = purchaseTargetAccounts.find((a) => a.code === preferredTarget)?.code;
    setPTargetAcc(matched || purchaseTargetAccounts[0]?.code || preferredTarget);
  }, [client.businessType, purchaseTargetAccounts]);

  const [openImportStatus, setOpenImportStatus] = useState('');
  const [openImportError, setOpenImportError] = useState('');

  useEffect(() => {
    setOpenImportStatus('');
    setOpenImportError('');
  }, [client.id]);

  useEffect(() => {
    setOpenDate(existingOpening?.date || `${client.fiscalYear}-01-01`);
    const map: Record<string, { debit: string; credit: string }> = {};
    if (existingOpening) {
      for (const l of existingOpening.lines) {
        map[l.accountCode] = {
          debit: l.debit > 0 ? String(l.debit) : '',
          credit: l.credit > 0 ? String(l.credit) : '',
        };
      }
    }
    setOpenInputs(map);
  }, [existingOpening, client.fiscalYear]);

  const openTotalDebit = Object.values(openInputs).reduce((s, v) => s + (Number(v.debit) || 0), 0);
  const openTotalCredit = Object.values(openInputs).reduce((s, v) => s + (Number(v.credit) || 0), 0);
  const openBalanced = openTotalDebit > 0 && Math.abs(openTotalDebit - openTotalCredit) < 1;

  // --- CLOSING BOOK STATE ---
  const [closeDate, setCloseDate] = useState(`${client.fiscalYear}-12-31`);
  const periodIncome = useMemo(
    () => computeIncomeStatement(client, startDate, endDate),
    [client, startDate, endDate]
  );
  const hasClosingEntry = client.journals.some((j) => j.sourceType === 'closing');

  const jTotalDebit = jLines.reduce((s, l) => s + (Number(l.debit) || 0), 0);
  const jTotalCredit = jLines.reduce((s, l) => s + (Number(l.credit) || 0), 0);
  const jBalanced = jTotalDebit > 0 && Math.abs(jTotalDebit - jTotalCredit) < 1;

  const accountNameMap = useMemo(
    () => new Map(client.accounts.map((a) => [a.code, a.name])),
    [client.accounts]
  );

  // AR / AP Aging Metrics
  const unpaidSalesList = useMemo(
    () =>
      client.sales.filter((s) => {
        const rem = Math.max(0, s.total - (s.paidAmount ?? (s.paymentAccountCode === '1-1300' ? 0 : s.total)));
        return rem > 0;
      }),
    [client.sales]
  );

  const ledgerReceivableBalance = useMemo(() => {
    let bal = 0;
    for (const j of client.journals) {
      if (j.date > endDate) continue;
      for (const l of j.lines) {
        if (l.accountCode === '1-1300') {
          bal += l.debit - l.credit;
        }
      }
    }
    return bal;
  }, [client.journals, endDate]);

  const arStats = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    let unpaid = 0;
    let overdue = 0;
    for (const s of unpaidSalesList) {
      const rem = Math.max(0, s.total - (s.paidAmount ?? (s.paymentAccountCode === '1-1300' ? 0 : s.total)));
      unpaid += rem;
      if (s.dueDate && s.dueDate < today) overdue += rem;
    }
    return { unpaid, overdue };
  }, [unpaidSalesList]);

  const apStats = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    let unpaid = 0;
    let overdue = 0;
    for (const p of client.purchases) {
      const rem = Math.max(0, p.total - (p.paidAmount ?? (p.paymentAccountCode === '2-1100' ? 0 : p.total)));
      if (rem > 0) {
        unpaid += rem;
        if (p.dueDate && p.dueDate < today) overdue += rem;
      }
    }
    return { unpaid, overdue };
  }, [client.purchases]);

  const handleSubmitSale = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sCust.trim() || sDppNum <= 0) return;
    const isCreditSale = sPayAcc === '1-1300';
    onAddSale({
      id: generateId('sal'),
      date: sDate,
      dueDate: sDueDate,
      invoiceNo: sInv.trim() || `INV-${Date.now()}`,
      customerName: sCust.trim(),
      description: sDesc.trim() || 'Penjualan',
      paymentAccountCode: sPayAcc,
      revenueAccountCode: sRevAcc,
      dpp: sDppNum,
      usePpn: effectiveSUsePpn,
      ppnAmount: sPpnNum,
      pph23Rate: sUsePph23 ? 0.02 : 0,
      pph23Amount: sPph23Num,
      total: sTotal,
      paidAmount: isCreditSale ? 0 : sTotal,
    });
    setSCust('');
    setSDesc('');
    setSDpp('');
    setSInv(`INV/${client.fiscalYear}/${String(client.sales.length + 2).padStart(3, '0')}`);
  };

  const handleSubmitPurchase = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pSupp.trim() || pDppNum <= 0) return;
    const isCreditPurchase = pPayAcc === '2-1100';
    onAddPurchase({
      id: generateId('pur'),
      date: pDate,
      dueDate: pDueDate,
      invoiceNo: pInv.trim() || `PO-${Date.now()}`,
      supplierName: pSupp.trim(),
      description: pDesc.trim() || 'Pembelian',
      paymentAccountCode: pPayAcc,
      targetAccountCode: pTargetAcc,
      dpp: pDppNum,
      usePpn: pUsePpn,
      ppnAmount: pPpnNum,
      ppnCapitalizedNonPkp: !client.isPkp && pUsePpn,
      total: pTotal,
      paidAmount: isCreditPurchase ? 0 : pTotal,
    });
    setPSupp('');
    setPDesc('');
    setPDpp('');
    setPInv(`PO/${client.fiscalYear}/${String(client.purchases.length + 2).padStart(3, '0')}`);
  };

  const handleSubmitExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(eAmount) || 0;
    if (!eDesc.trim() || amt <= 0) return;
    onAddExpense({
      id: generateId('exp'),
      date: eDate,
      voucherNo: eVoucher.trim() || `BKK-${Date.now()}`,
      vendorName: eVendor.trim() || 'Umum',
      description: eDesc.trim(),
      expenseAccountCode: eExpAcc,
      paymentAccountCode: ePayAcc,
      amount: amt,
    });
    setEVendor('');
    setEDesc('');
    setEAmount('');
    setEVoucher(`BKK/${client.fiscalYear}/${String(client.expenses.length + 2).padStart(3, '0')}`);
  };

  const handleSubmitManualJournal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!jBalanced || !jDesc.trim()) return;
    const validLines: JournalLine[] = jLines
      .filter((l) => (Number(l.debit) || 0) > 0 || (Number(l.credit) || 0) > 0)
      .map((l) => ({
        id: generateId('jl'),
        accountCode: l.accountCode,
        debit: Number(l.debit) || 0,
        credit: Number(l.credit) || 0,
      }));

    onAddManualJournal({
      id: generateId('jm'),
      date: jDate,
      refNumber: jRef.trim() || `JU-${Date.now()}`,
      description: jDesc.trim(),
      sourceType: 'manual',
      createdAt: new Date().toISOString(),
      lines: validLines,
    });
    setJDesc('');
    setJLines([
      { id: generateId('ml'), accountCode: client.accounts[0]?.code || '1-1100', debit: '', credit: '' },
      { id: generateId('ml'), accountCode: client.accounts[1]?.code || '3-1100', debit: '', credit: '' },
    ]);
    setJRef(`JU/${client.fiscalYear}/${String(client.journals.length + 2).padStart(3, '0')}`);
  };

  const handleSaveOpening = (e: React.FormEvent) => {
    e.preventDefault();
    if (!openBalanced) return;
    const numericMap: Record<string, { debit: number; credit: number }> = {};
    for (const [code, val] of Object.entries(openInputs)) {
      const d = Number(val.debit) || 0;
      const c = Number(val.credit) || 0;
      if (d > 0 || c > 0) {
        numericMap[code] = { debit: d, credit: c };
      }
    }
    onSaveOpeningBalances(openDate, numericMap);
    setOpenImportError('');
    setOpenImportStatus(`Saldo awal per ${formatDateID(openDate)} berhasil disimpan ke Jurnal & Buku Besar.`);
  };

  const handleImportOpeningFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setOpenImportError('');
    setOpenImportStatus('');

    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, { defval: '' });
      if (rows.length === 0) {
        setOpenImportError('File kosong atau tidak memiliki baris data.');
        return;
      }

      const pickField = (row: Record<string, unknown>, candidates: string[]): unknown => {
        const keys = Object.keys(row);
        for (const c of candidates) {
          const found = keys.find((k) => k.trim().toLowerCase() === c.toLowerCase());
          if (found !== undefined && row[found] !== '') return row[found];
        }
        return undefined;
      };

      const nextInputs: Record<string, { debit: string; credit: string }> = {};
      const numericMap: Record<string, { debit: number; credit: number }> = {};
      const unknownCodes: string[] = [];
      const validCodes = new Set(client.accounts.map((a) => a.code));
      let totD = 0;
      let totC = 0;

      for (const r of rows) {
        const code = String(pickField(r, ['Kode_Akun', 'Kode', 'Akun', 'Account_Code']) || '').trim();
        const debit = parseFlexibleNumber(pickField(r, ['Debit', 'Debet']));
        const credit = parseFlexibleNumber(pickField(r, ['Kredit', 'Credit']));
        if (!code || (debit === 0 && credit === 0)) continue;

        if (!validCodes.has(code)) {
          unknownCodes.push(code);
        }

        const prev = numericMap[code] || { debit: 0, credit: 0 };
        const mergedD = prev.debit + debit;
        const mergedC = prev.credit + credit;
        numericMap[code] = { debit: mergedD, credit: mergedC };
        nextInputs[code] = {
          debit: mergedD > 0 ? String(mergedD) : '',
          credit: mergedC > 0 ? String(mergedC) : '',
        };
        totD += debit;
        totC += credit;
      }

      const count = Object.keys(numericMap).length;
      if (count === 0) {
        setOpenImportError(
          'Tidak ditemukan baris valid. Pastikan file memiliki kolom Kode_Akun, Debit, dan Kredit.'
        );
        return;
      }

      setOpenInputs(nextInputs);

      if (unknownCodes.length > 0) {
        setOpenImportError(
          `Kode akun berikut belum ada di Daftar Akun (COA) PT ini: ${unknownCodes.join(', ')}. Tambahkan akun di menu Daftar Akun (COA) atau perbaiki kodenya sebelum menyimpan.`
        );
        return;
      }

      if (totD > 0 && Math.abs(totD - totC) < 1) {
        onSaveOpeningBalances(openDate, numericMap);
        setOpenImportStatus(
          `Berhasil mengimpor ${count} akun dari "${file.name}" (Total ${formatIDR(totD)}) dan langsung tersimpan ke Jurnal Saldo Awal.`
        );
      } else {
        setOpenImportError(
          `Data dari "${file.name}" (${count} akun) berhasil dimuat ke tabel, namun belum seimbang (Debit ${formatIDR(totD)} vs Kredit ${formatIDR(totC)}). Silakan sesuaikan angkanya lalu klik Simpan.`
        );
      }
    } catch {
      setOpenImportError('Gagal membaca file. Pastikan format .xlsx, .xls, atau .csv valid.');
    }
  };

  const q = search.trim().toLowerCase();

  return (
    <div className="space-y-6">
      {/* AR / AP AGING STRIP */}
      {mode === 'penjualan' && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-slate-500">Status PPN Perusahaan</div>
            <div className="mt-1 text-sm font-bold text-slate-900">
              {client.isPkp ? 'PKP — Wajib Pungut PPN 11%' : 'Non-PKP — Tidak Pungut PPN'}
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs text-slate-500">Total Piutang Belum Lunas</div>
              <div className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
                {formatIDR(arStats.unpaid > 0 ? arStats.unpaid : Math.max(0, ledgerReceivableBalance))}
              </div>
              {ledgerReceivableBalance !== arStats.unpaid && (
                <div className="text-[11px] text-slate-500 font-mono">
                  Saldo Akun 1-1300: {formatIDR(ledgerReceivableBalance)}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                const firstUnpaid = unpaidSalesList[0];
                if (firstUnpaid) {
                  const rem = Math.max(0, firstUnpaid.total - (firstUnpaid.paidAmount ?? 0));
                  setReceivableTarget(firstUnpaid.id);
                  setSettleAmount(String(rem));
                } else {
                  setReceivableTarget('opening');
                  setSettleAmount(ledgerReceivableBalance > 0 ? String(ledgerReceivableBalance) : '');
                }
                setReceivableCustomer('');
                setSettleAccount(defaultBankCode);
                setSettleError('');
                setShowReceivableModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-navy-800 hover:bg-navy-900 text-xs font-medium text-white whitespace-nowrap shrink-0"
            >
              <Wallet className="w-3.5 h-3.5" />
              <span>Pembayaran Piutang</span>
            </button>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-slate-500">Piutang Jatuh Tempo (Overdue)</div>
            <div className={`mt-1 font-mono text-lg font-bold tabular-nums ${arStats.overdue > 0 ? 'text-red-700' : 'text-emerald-700'}`}>
              {formatIDR(arStats.overdue)}
            </div>
          </div>
        </div>
      )}

      {mode === 'pembelian' && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-slate-500">Perlakuan PPN Pembelian</div>
            <div className="mt-1 text-sm font-bold text-slate-900">
              {client.isPkp ? 'PKP — Dikreditkan ke PPN Masukan' : 'Non-PKP — Dikapitalisasi ke HPP/Aset'}
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-slate-500">Total Utang Usaha Belum Dibayar</div>
            <div className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
              {formatIDR(apStats.unpaid)}
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-slate-500">Utang Jatuh Tempo (Overdue)</div>
            <div className={`mt-1 font-mono text-lg font-bold tabular-nums ${apStats.overdue > 0 ? 'text-red-700' : 'text-emerald-700'}`}>
              {formatIDR(apStats.overdue)}
            </div>
          </div>
        </div>
      )}

      {/* FORM SECTION */}
      {mode === 'penjualan' && (
        <form onSubmit={handleSubmitSale} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Catat Penjualan / Pendapatan Baru
              </h2>
              <p className="text-xs text-slate-500">
                Pilih Piutang Usaha untuk penjualan kredit agar dapat dilacak jatuh tempo dan pelunasannya.
              </p>
            </div>
            <div className="text-right font-mono tabular-nums">
              <div className="text-[11px] text-slate-500">Total Tagihan / Masuk</div>
              <div className="text-lg font-bold text-navy-800">{formatIDR(sTotal)}</div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Tanggal Faktur</label>
              <input
                type="date"
                required
                value={sDate}
                onChange={(e) => setSDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-navy-700 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Jatuh Tempo</label>
              <input
                type="date"
                value={sDueDate}
                onChange={(e) => setSDueDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-navy-700 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">No. Invoice / Faktur</label>
              <input
                type="text"
                required
                value={sInv}
                onChange={(e) => setSInv(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-navy-700 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Nilai DPP (Rp) *</label>
              <input
                type="number"
                min="1"
                required
                value={sDpp}
                onChange={(e) => setSDpp(e.target.value)}
                placeholder="0"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono text-right focus:border-navy-700 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Nama Pelanggan *</label>
              <input
                type="text"
                required
                value={sCust}
                onChange={(e) => setSCust(e.target.value)}
                placeholder="Contoh: PT Mitra Utama"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-navy-700 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Deskripsi Penjualan</label>
              <input
                type="text"
                value={sDesc}
                onChange={(e) => setSDesc(e.target.value)}
                placeholder="Uraian barang atau jasa"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-navy-700 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Masuk Ke Akun (Debit)</label>
              <select
                value={sPayAcc}
                onChange={(e) => setSPayAcc(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-navy-700 focus:outline-none"
              >
                {paymentAccounts
                  .filter((a) => !a.code.startsWith('2-'))
                  .map((a) => (
                    <option key={a.code} value={a.code}>
                      {a.code} · {a.name}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Akun Pendapatan (Kredit)</label>
              <select
                value={sRevAcc}
                onChange={(e) => setSRevAcc(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-navy-700 focus:outline-none"
              >
                {revenueAccounts.map((a) => (
                  <option key={a.code} value={a.code}>
                    {a.code} · {a.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-100">
            <div className="flex flex-wrap items-center gap-5 text-xs text-slate-700">
              {client.isPkp ? (
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sUsePpn}
                    onChange={(e) => setSUsePpn(e.target.checked)}
                    className="rounded border-slate-300 text-navy-800"
                  />
                  <span>Pungut PPN Keluaran 11% ({formatIDR(sPpnNum)})</span>
                </label>
              ) : (
                <span className="text-slate-500">
                  Perusahaan Non-PKP (tidak memungut PPN Keluaran)
                </span>
              )}

              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sUsePph23}
                  onChange={(e) => setSUsePph23(e.target.checked)}
                  className="rounded border-slate-300 text-navy-800"
                />
                <span>Dipotong PPh 23 (2% = {formatIDR(sPph23Num)})</span>
              </label>
            </div>

            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-navy-800 hover:bg-navy-900 text-xs font-medium text-white whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Simpan Penjualan</span>
            </button>
          </div>
        </form>
      )}

      {mode === 'pembelian' && (
        <form onSubmit={handleSubmitPurchase} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Catat Pembelian ({client.businessType === 'jasa' ? 'Subkontraktor / Perlengkapan' : client.businessType === 'manufaktur' ? 'Bahan Baku / Bahan Penolong' : 'Barang Dagang'})
              </h2>
              <p className="text-xs text-slate-500">
                {client.isPkp
                  ? 'PKP: PPN Masukan dipisahkan ke akun 1-1700 untuk dikreditkan pada SPT Masa PPN.'
                  : 'Non-PKP: Jika faktur supplier mengandung PPN 11%, otomatis digabung ke nilai perolehan.'}
              </p>
            </div>
            <div className="text-right font-mono tabular-nums">
              <div className="text-[11px] text-slate-500">Total Pembelian</div>
              <div className="text-lg font-bold text-slate-900">{formatIDR(pTotal)}</div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Tanggal Faktur</label>
              <input
                type="date"
                required
                value={pDate}
                onChange={(e) => setPDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-navy-700 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Jatuh Tempo</label>
              <input
                type="date"
                value={pDueDate}
                onChange={(e) => setPDueDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-navy-700 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">No. Faktur / PO</label>
              <input
                type="text"
                required
                value={pInv}
                onChange={(e) => setPInv(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-navy-700 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Nilai DPP (Rp) *</label>
              <input
                type="number"
                min="1"
                required
                value={pDpp}
                onChange={(e) => setPDpp(e.target.value)}
                placeholder="0"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono text-right focus:border-navy-700 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Nama Supplier *</label>
              <input
                type="text"
                required
                value={pSupp}
                onChange={(e) => setPSupp(e.target.value)}
                placeholder="Contoh: PT Pemasok Jaya"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-navy-700 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Keterangan Pembelian</label>
              <input
                type="text"
                value={pDesc}
                onChange={(e) => setPDesc(e.target.value)}
                placeholder="Uraian barang / bahan"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-navy-700 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Akun Tujuan (Debit)</label>
              <select
                value={pTargetAcc}
                onChange={(e) => setPTargetAcc(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-navy-700 focus:outline-none"
              >
                {purchaseTargetAccounts.map((a) => (
                  <option key={a.code} value={a.code}>
                    {a.code} · {a.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Pembayaran / Utang (Kredit)</label>
              <select
                value={pPayAcc}
                onChange={(e) => setPPayAcc(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-navy-700 focus:outline-none"
              >
                {paymentAccounts
                  .filter((a) => a.code !== '1-1300')
                  .map((a) => (
                    <option key={a.code} value={a.code}>
                      {a.code} · {a.name}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-100">
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={pUsePpn}
                onChange={(e) => setPUsePpn(e.target.checked)}
                className="rounded border-slate-300 text-navy-800"
              />
              <span>
                {client.isPkp
                  ? `Faktur Pajak PPN Masukan 11% (${formatIDR(pPpnNum)})`
                  : `Supplier Pungut PPN 11% (${formatIDR(pPpnNum)} — dikapitalisasi ke biaya/aset)`}
              </span>
            </label>

            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-navy-800 hover:bg-navy-900 text-xs font-medium text-white whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Simpan Pembelian</span>
            </button>
          </div>
        </form>
      )}

      {mode === 'biaya' && (
        <form onSubmit={handleSubmitExpense} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Catat Biaya & Beban Operasional
              </h2>
              <p className="text-xs text-slate-500">
                Input cepat biaya gaji, sewa, listrik, BTKL/BOP pabrik, atau beban proyek.
              </p>
            </div>
            <div className="text-right font-mono tabular-nums">
              <div className="text-[11px] text-slate-500">Nominal Biaya</div>
              <div className="text-lg font-bold text-slate-900">
                {formatIDR(Number(eAmount) || 0)}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Tanggal</label>
              <input
                type="date"
                required
                value={eDate}
                onChange={(e) => setEDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-navy-700 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">No. Bukti / Kas Keluar</label>
              <input
                type="text"
                required
                value={eVoucher}
                onChange={(e) => setEVoucher(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-navy-700 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Penerima / Vendor</label>
              <input
                type="text"
                value={eVendor}
                onChange={(e) => setEVendor(e.target.value)}
                placeholder="Contoh: PLN / Karyawan"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-navy-700 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Nominal (Rp) *</label>
              <input
                type="number"
                min="1"
                required
                value={eAmount}
                onChange={(e) => setEAmount(e.target.value)}
                placeholder="0"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono text-right focus:border-navy-700 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Uraian Biaya *</label>
              <input
                type="text"
                required
                value={eDesc}
                onChange={(e) => setEDesc(e.target.value)}
                placeholder="Contoh: Pembayaran listrik dan internet kantor bulan berjalan"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-navy-700 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Kategori Akun Beban (Debit)</label>
              <select
                value={eExpAcc}
                onChange={(e) => setEExpAcc(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-navy-700 focus:outline-none"
              >
                {expenseAccounts.map((a) => (
                  <option key={a.code} value={a.code}>
                    {a.code} · {a.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Sumber Pembayaran (Kredit)</label>
              <select
                value={ePayAcc}
                onChange={(e) => setEPayAcc(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-navy-700 focus:outline-none"
              >
                {paymentAccounts
                  .filter((a) => a.code !== '1-1300')
                  .map((a) => (
                    <option key={a.code} value={a.code}>
                      {a.code} · {a.name}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div className="flex justify-end pt-2 border-t border-slate-100">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-navy-800 hover:bg-navy-900 text-xs font-medium text-white whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Simpan Biaya</span>
            </button>
          </div>
        </form>
      )}

      {/* JURNAL MODE WITH SUB-TABS: JURNAL UMUM / SALDO AWAL / TUTUP BUKU */}
      {mode === 'jurnal' && (
        <div className="space-y-4">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            {[
              { id: 'umum', label: 'Jurnal Umum / Penyesuaian' },
              { id: 'saldo-awal', label: 'Input Saldo Awal Neraca' },
              { id: 'tutup-buku', label: 'Tutup Buku Akhir Tahun' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setJournalSubTab(t.id as 'umum' | 'saldo-awal' | 'tutup-buku')}
                className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  journalSubTab === t.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {journalSubTab === 'umum' && (
            <form onSubmit={handleSubmitManualJournal} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Entri Jurnal Umum / Penyesuaian
                  </h2>
                  <p className="text-xs text-slate-500">
                    Catat setoran modal, penyesuaian akrual, selisih stok, atau koreksi akun lainnya.
                  </p>
                </div>
                <div className="text-right text-xs font-mono tabular-nums">
                  <span className={jBalanced ? 'text-emerald-700 font-semibold' : 'text-amber-700 font-semibold'}>
                    {jBalanced
                      ? `Seimbang (${formatIDR(jTotalDebit)})`
                      : `Debit ${formatIDR(jTotalDebit)} / Kredit ${formatIDR(jTotalCredit)}`}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Tanggal</label>
                  <input
                    type="date"
                    required
                    value={jDate}
                    onChange={(e) => setJDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-navy-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">No. Referensi</label>
                  <input
                    type="text"
                    required
                    value={jRef}
                    onChange={(e) => setJRef(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-navy-700 focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Keterangan Jurnal *</label>
                  <input
                    type="text"
                    required
                    value={jDesc}
                    onChange={(e) => setJDesc(e.target.value)}
                    placeholder="Contoh: Penyesuaian Beban Sewa Dibayar Dimuka"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-navy-700 focus:outline-none"
                  />
                </div>
              </div>

              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                      <th className="py-2 px-3">Akun COA</th>
                      <th className="py-2 px-3 text-right w-44">Debit (Rp)</th>
                      <th className="py-2 px-3 text-right w-44">Kredit (Rp)</th>
                      <th className="py-2 px-3 w-12"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {jLines.map((line, idx) => (
                      <tr key={line.id}>
                        <td className="p-2">
                          <select
                            value={line.accountCode}
                            onChange={(e) =>
                              setJLines((prev) =>
                                prev.map((item, i) => (i === idx ? { ...item, accountCode: e.target.value } : item))
                              )
                            }
                            className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs bg-white focus:border-navy-700 focus:outline-none"
                          >
                            {client.accounts.map((a) => (
                              <option key={a.code} value={a.code}>
                                {a.code} · {a.name}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="p-2">
                          <input
                            type="number"
                            min="0"
                            value={line.debit}
                            onChange={(e) =>
                              setJLines((prev) =>
                                prev.map((item, i) =>
                                  i === idx ? { ...item, debit: e.target.value, credit: e.target.value ? '' : item.credit } : item
                                )
                              )
                            }
                            placeholder="0"
                            className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs font-mono text-right focus:border-navy-700 focus:outline-none"
                          />
                        </td>
                        <td className="p-2">
                          <input
                            type="number"
                            min="0"
                            value={line.credit}
                            onChange={(e) =>
                              setJLines((prev) =>
                                prev.map((item, i) =>
                                  i === idx ? { ...item, credit: e.target.value, debit: e.target.value ? '' : item.debit } : item
                                )
                              )
                            }
                            placeholder="0"
                            className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs font-mono text-right focus:border-navy-700 focus:outline-none"
                          />
                        </td>
                        <td className="p-2 text-center">
                          {jLines.length > 2 && (
                            <button
                              type="button"
                              onClick={() => setJLines((prev) => prev.filter((_, i) => i !== idx))}
                              className="p-1 text-slate-400 hover:text-red-600"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() =>
                    setJLines((prev) => [
                      ...prev,
                      { id: generateId('ml'), accountCode: client.accounts[0]?.code || '1-1100', debit: '', credit: '' },
                    ])
                  }
                  className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  + Tambah Baris Akun
                </button>

                <button
                  type="submit"
                  disabled={!jBalanced}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-navy-800 hover:bg-navy-900 disabled:bg-slate-300 text-xs font-medium text-white whitespace-nowrap shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>Posting Jurnal</span>
                </button>
              </div>
            </form>
          )}

          {journalSubTab === 'saldo-awal' && (
            <form onSubmit={handleSaveOpening} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Wizard Input & Impor Saldo Awal Neraca ({client.name})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Isi manual di tabel atau impor langsung dari Excel/CSV. Total Debit dan Kredit harus seimbang sebelum disimpan.
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-500">Tanggal Saldo Awal</label>
                    <input
                      type="date"
                      value={openDate}
                      onChange={(e) => setOpenDate(e.target.value)}
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono"
                    />
                  </div>
                  <div className="text-right font-mono text-xs tabular-nums">
                    <div className={openBalanced ? 'text-emerald-700 font-bold' : 'text-amber-700 font-bold'}>
                      {openBalanced ? 'Seimbang' : `Selisih: ${formatIDR(openTotalDebit - openTotalCredit)}`}
                    </div>
                    <div className="text-slate-500">
                      D: {formatIDR(openTotalDebit)} | K: {formatIDR(openTotalCredit)}
                    </div>
                  </div>
                </div>
              </div>

              {/* Inline Excel / CSV Import Bar for Saldo Awal */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-50 border border-slate-200 px-3.5 py-2.5">
                <div className="flex items-center gap-2 text-xs text-slate-600">
                  <FileSpreadsheet className="w-4 h-4 text-navy-700 shrink-0" />
                  <span>
                    Impor Massal Excel/CSV (<span className="font-mono text-slate-800">Kode_Akun, Nama_Akun_Opsional, Debit, Kredit</span>)
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => downloadImportTemplate('saldo_awal')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-xs font-medium text-slate-700 whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Unduh Template</span>
                  </button>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-navy-800 hover:bg-navy-900 text-xs font-medium text-white cursor-pointer whitespace-nowrap">
                    <FileUp className="w-3.5 h-3.5" />
                    <span>Impor Excel / CSV</span>
                    <input
                      type="file"
                      accept=".xlsx,.xls,.csv"
                      onChange={handleImportOpeningFile}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenInputs({});
                      setOpenImportStatus('');
                      setOpenImportError('');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-xs font-medium text-slate-600 whitespace-nowrap"
                    title="Kosongkan angka di tabel input"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset Tabel</span>
                  </button>
                </div>
              </div>

              {openImportStatus && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 flex items-center gap-2 text-xs font-medium text-emerald-900">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>{openImportStatus}</span>
                </div>
              )}

              {openImportError && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 flex items-center gap-2 text-xs font-medium text-amber-900">
                  <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0" />
                  <span>{openImportError}</span>
                </div>
              )}

              <div className="overflow-x-auto border border-slate-200 rounded-lg max-h-96">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                    <tr>
                      <th className="py-2 px-3">Kode</th>
                      <th className="py-2 px-3">Nama Akun Neraca</th>
                      <th className="py-2 px-3 text-right w-44">Debit (Rp)</th>
                      <th className="py-2 px-3 text-right w-44">Kredit (Rp)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {client.accounts
                      .filter(
                        (a) =>
                          a.category === 'aset_lancar' ||
                          a.category === 'aset_tetap' ||
                          a.category === 'akumulasi_penyusutan' ||
                          a.category === 'liabilitas_pendek' ||
                          a.category === 'liabilitas_panjang' ||
                          a.category === 'ekuitas'
                      )
                      .map((acc) => {
                        const val = openInputs[acc.code] || { debit: '', credit: '' };
                        return (
                          <tr key={acc.code} className="hover:bg-slate-50/70">
                            <td className="py-2 px-3 font-mono font-semibold text-slate-800">{acc.code}</td>
                            <td className="py-2 px-3 text-slate-700">{acc.name}</td>
                            <td className="py-1.5 px-3">
                              <input
                                type="number"
                                min="0"
                                value={val.debit}
                                onChange={(e) =>
                                  setOpenInputs((prev) => ({
                                    ...prev,
                                    [acc.code]: { debit: e.target.value, credit: e.target.value ? '' : val.credit },
                                  }))
                                }
                                placeholder="0"
                                className="w-full rounded border border-slate-200 px-2 py-1 font-mono text-right focus:border-navy-700 focus:outline-none"
                              />
                            </td>
                            <td className="py-1.5 px-3">
                              <input
                                type="number"
                                min="0"
                                value={val.credit}
                                onChange={(e) =>
                                  setOpenInputs((prev) => ({
                                    ...prev,
                                    [acc.code]: { credit: e.target.value, debit: e.target.value ? '' : val.debit },
                                  }))
                                }
                                placeholder="0"
                                className="w-full rounded border border-slate-200 px-2 py-1 font-mono text-right focus:border-navy-700 focus:outline-none"
                              />
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={!openBalanced}
                  className="px-4 py-2 rounded-lg bg-navy-800 hover:bg-navy-900 disabled:bg-slate-300 text-xs font-medium text-white"
                >
                  Simpan & Perbarui Jurnal Saldo Awal
                </button>
              </div>
            </form>
          )}

          {journalSubTab === 'tutup-buku' && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex items-start gap-3">
                <div className="p-2.5 rounded-lg bg-slate-100 text-slate-800 shrink-0">
                  <Lock className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Tutup Buku Akhir Tahun (Closing Entry)
                  </h2>
                  <p className="text-xs text-slate-600 mt-1">
                    Membuat jurnal penutup otomatis untuk memindahkan seluruh saldo Pendapatan, HPP, dan Beban periode berjalan sebesar{' '}
                    <strong className="font-mono">{formatIDR(periodIncome.profitBeforeTax)}</strong> ke akun{' '}
                    <strong>3-2100 Saldo Laba Ditahan</strong>.
                  </p>
                </div>
              </div>

              {hasClosingEntry ? (
                <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-4 text-xs text-emerald-900 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>
                    Jurnal tutup buku sudah tercatat pada daftar jurnal. Anda dapat menghapus jurnal penutup di tabel bawah jika ingin membuka kembali pembukuan.
                  </span>
                </div>
              ) : (
                <div className="flex flex-wrap items-end justify-between gap-4 pt-2 border-t border-slate-100">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Tanggal Tutup Buku</label>
                    <input
                      type="date"
                      value={closeDate}
                      onChange={(e) => setCloseDate(e.target.value)}
                      className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => onCloseFiscalYear(closeDate)}
                    className="px-4 py-2 rounded-lg bg-navy-900 hover:bg-navy-950 text-xs font-medium text-white"
                  >
                    Proses Jurnal Tutup Buku Sekarang
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* DATA TABLE SECTION */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200">
          <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[220px]">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nomor bukti, nama, atau keterangan..."
                className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs focus:border-navy-700 focus:outline-none"
              />
            </div>
            {mode === 'penjualan' && (
              <button
                type="button"
                onClick={() => setOnlyUnpaidSales((v) => !v)}
                className={`px-3 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap transition-colors ${
                  onlyUnpaidSales
                    ? 'border-navy-700 bg-navy-50 text-navy-900'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                Piutang Belum Lunas ({unpaidSalesList.length})
              </button>
            )}
          </div>

          {confirmClear ? (
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-red-700">Yakin hapus semua?</span>
              <button
                type="button"
                onClick={() => {
                  onClearModuleData(mode);
                  setConfirmClear(false);
                }}
                className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-xs font-medium text-white whitespace-nowrap shrink-0"
              >
                Ya, Hapus
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                Batal
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-red-700 hover:bg-red-50 hover:border-red-200 whitespace-nowrap shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Hapus Semua Data {mode === 'jurnal' ? 'Jurnal' : mode.charAt(0).toUpperCase() + mode.slice(1)}</span>
            </button>
          )}
        </div>

        {/* Penjualan Table with Pelunasan Piutang */}
        {mode === 'penjualan' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                  <th className="py-2.5 px-4">Tanggal</th>
                  <th className="py-2.5 px-4">No. Faktur</th>
                  <th className="py-2.5 px-4">Pelanggan</th>
                  <th className="py-2.5 px-4 text-right">DPP</th>
                  <th className="py-2.5 px-4 text-right">PPN 11%</th>
                  <th className="py-2.5 px-4 text-right">Total</th>
                  <th className="py-2.5 px-4">Status Bayar / Pelunasan</th>
                  <th className="py-2.5 px-4 text-center w-16">Hapus</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {client.sales
                  .filter((s) => {
                    const paid = s.paidAmount ?? (s.paymentAccountCode === '1-1300' ? 0 : s.total);
                    const remaining = Math.max(0, s.total - paid);
                    if (onlyUnpaidSales && remaining <= 0) return false;
                    return (
                      !q ||
                      s.customerName.toLowerCase().includes(q) ||
                      s.invoiceNo.toLowerCase().includes(q) ||
                      s.description.toLowerCase().includes(q)
                    );
                  })
                  .map((s) => {
                    const paid = s.paidAmount ?? (s.paymentAccountCode === '1-1300' ? 0 : s.total);
                    const remaining = Math.max(0, s.total - paid);
                    return (
                      <tr key={s.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-4 font-mono whitespace-nowrap">
                          <div>{formatDateID(s.date)}</div>
                          {s.dueDate && remaining > 0 && (
                            <div className="text-[11px] text-slate-400">JT: {formatDateID(s.dueDate)}</div>
                          )}
                        </td>
                        <td className="py-2.5 px-4 font-mono font-medium whitespace-nowrap">{s.invoiceNo}</td>
                        <td className="py-2.5 px-4">
                          <div className="font-medium text-slate-900">{s.customerName}</div>
                          <div className="text-[11px] text-slate-500 truncate max-w-[200px]">{s.description}</div>
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums">{formatIDR(s.dpp)}</td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600">{formatIDR(s.ppnAmount)}</td>
                        <td className="py-2.5 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums">{formatIDR(s.total)}</td>
                        <td className="py-2.5 px-4 whitespace-nowrap">
                          {remaining <= 0 ? (
                            <span className="text-emerald-700 font-medium">Lunas</span>
                          ) : (
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-amber-700 font-medium">
                                Sisa {formatIDR(remaining)}
                              </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSettlingSale(s);
                                    setSettleAmount(String(remaining));
                                    setSettleAccount(defaultBankCode);
                                    setSettleError('');
                                  }}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-navy-800 hover:bg-navy-900 text-white text-[11px] font-medium"
                                >
                                  <Wallet className="w-3 h-3" />
                                  <span>Terima Bayar</span>
                                </button>
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-4 text-center">
                          <button
                            type="button"
                            onClick={() => onDeleteSale(s.id)}
                            className="p-1.5 text-slate-400 hover:text-red-600 rounded"
                            title="Hapus transaksi & jurnal terkait"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                {client.sales.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-500">
                      Belum ada data penjualan.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Pembelian Table with Bayar Utang */}
        {mode === 'pembelian' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                  <th className="py-2.5 px-4">Tanggal</th>
                  <th className="py-2.5 px-4">No. Faktur</th>
                  <th className="py-2.5 px-4">Supplier</th>
                  <th className="py-2.5 px-4">Akun Tujuan</th>
                  <th className="py-2.5 px-4 text-right">DPP</th>
                  <th className="py-2.5 px-4 text-right">PPN</th>
                  <th className="py-2.5 px-4 text-right">Total</th>
                  <th className="py-2.5 px-4">Status Utang</th>
                  <th className="py-2.5 px-4 text-center w-16">Hapus</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {client.purchases
                  .filter(
                    (p) =>
                      !q ||
                      p.supplierName.toLowerCase().includes(q) ||
                      p.invoiceNo.toLowerCase().includes(q) ||
                      p.description.toLowerCase().includes(q)
                  )
                  .map((p) => {
                    const paid = p.paidAmount ?? (p.paymentAccountCode === '2-1100' ? 0 : p.total);
                    const remaining = Math.max(0, p.total - paid);
                    return (
                      <tr key={p.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-4 font-mono whitespace-nowrap">
                          <div>{formatDateID(p.date)}</div>
                          {p.dueDate && remaining > 0 && (
                            <div className="text-[11px] text-slate-400">JT: {formatDateID(p.dueDate)}</div>
                          )}
                        </td>
                        <td className="py-2.5 px-4 font-mono font-medium whitespace-nowrap">{p.invoiceNo}</td>
                        <td className="py-2.5 px-4 font-medium text-slate-900">{p.supplierName}</td>
                        <td className="py-2.5 px-4 text-slate-600">
                          {p.targetAccountCode} · {accountNameMap.get(p.targetAccountCode)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums">{formatIDR(p.dpp)}</td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600">{formatIDR(p.ppnAmount)}</td>
                        <td className="py-2.5 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums">{formatIDR(p.total)}</td>
                        <td className="py-2.5 px-4 whitespace-nowrap">
                          {remaining <= 0 ? (
                            <span className="text-emerald-700 font-medium">Lunas</span>
                          ) : (
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-amber-700 font-medium">
                                Utang {formatIDR(remaining)}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setSettlingPurchase(p);
                                  setSettleAmount(String(remaining));
                                  setSettleAccount(defaultBankCode);
                                  setSettleError('');
                                }}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-navy-900 hover:bg-navy-950 text-white text-[11px] font-medium"
                              >
                                <Wallet className="w-3 h-3" />
                                <span>Bayar Utang</span>
                              </button>
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-4 text-center">
                          <button
                            type="button"
                            onClick={() => onDeletePurchase(p.id)}
                            className="p-1.5 text-slate-400 hover:text-red-600 rounded"
                            title="Hapus pembelian & jurnal terkait"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                {client.purchases.length === 0 && (
                  <tr>
                    <td colSpan={9} className="py-8 text-center text-slate-500">
                      Belum ada data pembelian.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Biaya Table */}
        {mode === 'biaya' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                  <th className="py-2.5 px-4">Tanggal</th>
                  <th className="py-2.5 px-4">No. Bukti</th>
                  <th className="py-2.5 px-4">Vendor</th>
                  <th className="py-2.5 px-4">Uraian & Akun Beban</th>
                  <th className="py-2.5 px-4 text-right">Nominal</th>
                  <th className="py-2.5 px-4 text-center w-16">Hapus</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {client.expenses
                  .filter(
                    (ex) =>
                      !q ||
                      ex.vendorName.toLowerCase().includes(q) ||
                      ex.voucherNo.toLowerCase().includes(q) ||
                      ex.description.toLowerCase().includes(q)
                  )
                  .map((ex) => (
                    <tr key={ex.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4 font-mono whitespace-nowrap">{formatDateID(ex.date)}</td>
                      <td className="py-2.5 px-4 font-mono font-medium whitespace-nowrap">{ex.voucherNo}</td>
                      <td className="py-2.5 px-4 font-medium text-slate-900">{ex.vendorName}</td>
                      <td className="py-2.5 px-4 text-slate-700">
                        <div>{ex.description}</div>
                        <div className="text-[11px] text-slate-500">
                          {ex.expenseAccountCode} · {accountNameMap.get(ex.expenseAccountCode)}
                        </div>
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums">
                        {formatIDR(ex.amount)}
                      </td>
                      <td className="py-2.5 px-4 text-center">
                        <button
                          type="button"
                          onClick={() => onDeleteExpense(ex.id)}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded"
                          title="Hapus biaya & jurnal terkait"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                {client.expenses.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500">
                      Belum ada data biaya.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Jurnal Umum Table */}
        {mode === 'jurnal' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                  <th className="py-2.5 px-4">Tanggal & Ref</th>
                  <th className="py-2.5 px-4">Uraian</th>
                  <th className="py-2.5 px-4">Rincian Akun</th>
                  <th className="py-2.5 px-4 text-right">Debit</th>
                  <th className="py-2.5 px-4 text-right">Kredit</th>
                  <th className="py-2.5 px-4 text-center w-16">Hapus</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {[...client.journals]
                  .sort((a, b) => b.date.localeCompare(a.date))
                  .filter(
                    (j) =>
                      !q ||
                      j.refNumber.toLowerCase().includes(q) ||
                      j.description.toLowerCase().includes(q)
                  )
                  .map((j) => (
                    <tr key={j.id} className="align-top hover:bg-slate-50/60">
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-mono text-slate-700">{formatDateID(j.date)}</div>
                        <div className="font-mono font-semibold text-slate-900 mt-0.5">{j.refNumber}</div>
                      </td>
                      <td className="py-3 px-4 text-slate-800 max-w-xs">{j.description}</td>
                      <td className="py-3 px-4 space-y-1">
                        {j.lines.map((l) => (
                          <div key={l.id} className={l.credit > 0 ? 'pl-4 text-slate-600' : 'text-slate-900 font-medium'}>
                            {l.accountCode} · {accountNameMap.get(l.accountCode) || l.accountCode}
                          </div>
                        ))}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums space-y-1">
                        {j.lines.map((l) => (
                          <div key={l.id}>{l.debit > 0 ? formatIDR(l.debit) : '-'}</div>
                        ))}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums space-y-1">
                        {j.lines.map((l) => (
                          <div key={l.id}>{l.credit > 0 ? formatIDR(l.credit) : '-'}</div>
                        ))}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <button
                          type="button"
                          onClick={() => onDeleteJournal(j.id)}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded"
                          title="Hapus jurnal ini"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                {client.journals.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500">
                      Belum ada entri jurnal.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Inline Settlement Modal for Piutang / Utang */}
      {(settlingSale || settlingPurchase || showReceivableModal) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-md rounded-xl bg-white border border-slate-200 shadow-xl p-6 space-y-4">
            <h3 className="font-display text-base font-bold text-slate-900">
              {settlingSale
                ? `Catat Pelunasan Piutang (${settlingSale.invoiceNo})`
                : settlingPurchase
                ? `Catat Pembayaran Utang (${settlingPurchase.invoiceNo})`
                : 'Catat Pembayaran / Pelunasan Piutang'}
            </h3>
            <div className="space-y-3 text-xs">
              {showReceivableModal && (
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Pilih Tagihan Piutang</label>
                  <select
                    value={receivableTarget}
                    onChange={(e) => {
                      const val = e.target.value;
                      setReceivableTarget(val);
                      setSettleError('');
                      if (val === 'opening') {
                        setSettleAmount(ledgerReceivableBalance > 0 ? String(ledgerReceivableBalance) : '');
                      } else {
                        const found = unpaidSalesList.find((s) => s.id === val);
                        if (found) {
                          const rem = Math.max(0, found.total - (found.paidAmount ?? 0));
                          setSettleAmount(String(rem));
                        }
                      }
                    }}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                  >
                    {unpaidSalesList.map((s) => {
                      const rem = Math.max(0, s.total - (s.paidAmount ?? 0));
                      return (
                        <option key={s.id} value={s.id}>
                          {s.invoiceNo} · {s.customerName} (Sisa {formatIDR(rem)})
                        </option>
                      );
                    })}
                    <option value="opening">
                      Piutang Saldo Awal / Lainnya (Akun 1-1300)
                    </option>
                  </select>
                </div>
              )}

              {showReceivableModal && receivableTarget === 'opening' && (
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Nama Pelanggan / Keterangan Pelunasan
                  </label>
                  <input
                    type="text"
                    value={receivableCustomer}
                    onChange={(e) => setReceivableCustomer(e.target.value)}
                    placeholder="Contoh: PT Mitra Abadi (Pelunasan Saldo Awal)"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
              )}

              <div>
                <label className="block font-medium text-slate-700 mb-1">Tanggal Transaksi</label>
                <input
                  type="date"
                  value={settleDate}
                  onChange={(e) => setSettleDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Akun Kas / Bank</label>
                <select
                  value={settleAccount || defaultBankCode}
                  onChange={(e) => setSettleAccount(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                >
                  {cashBankAccounts.map((a) => (
                    <option key={a.code} value={a.code}>
                      {a.code} · {a.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Nominal Pelunasan (Rp)</label>
                <input
                  type="number"
                  min="1"
                  value={settleAmount}
                  onChange={(e) => {
                    setSettleAmount(e.target.value);
                    setSettleError('');
                  }}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-right"
                />
                <div className="mt-1 text-[11px] text-slate-500 font-mono">
                  {settlingSale ? (
                    <>Sisa tagihan: {formatIDR(Math.max(0, settlingSale.total - (settlingSale.paidAmount ?? 0)))}</>
                  ) : settlingPurchase ? (
                    <>Sisa tagihan: {formatIDR(Math.max(0, settlingPurchase.total - (settlingPurchase.paidAmount ?? 0)))}</>
                  ) : receivableTarget !== 'opening' ? (
                    (() => {
                      const target = unpaidSalesList.find((s) => s.id === receivableTarget);
                      const rem = target ? Math.max(0, target.total - (target.paidAmount ?? 0)) : 0;
                      return <>Sisa tagihan faktur: {formatIDR(rem)}</>;
                    })()
                  ) : (
                    <>Saldo Buku Besar 1-1300 saat ini: {formatIDR(ledgerReceivableBalance)}</>
                  )}
                </div>
              </div>
              {settleError && (
                <div className="rounded-md bg-red-50 border border-red-200 px-3 py-2 text-red-700 font-medium">
                  {settleError}
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setSettlingSale(null);
                  setSettlingPurchase(null);
                  setShowReceivableModal(false);
                  setSettleError('');
                }}
                className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  const amt = Number(settleAmount) || 0;
                  if (amt <= 0) {
                    setSettleError('Nominal pelunasan harus lebih besar dari Rp 0.');
                    return;
                  }
                  const chosenBank = settleAccount || defaultBankCode;

                  if (settlingSale) {
                    const maxRem = Math.max(0, settlingSale.total - (settlingSale.paidAmount ?? 0));
                    if (amt > maxRem) {
                      setSettleError(`Nominal tidak boleh melebihi sisa tagihan (${formatIDR(maxRem)}).`);
                      return;
                    }
                    onSettleReceivable(settlingSale.id, chosenBank, settleDate, amt);
                    setSettlingSale(null);
                  } else if (settlingPurchase) {
                    const maxRem = Math.max(0, settlingPurchase.total - (settlingPurchase.paidAmount ?? 0));
                    if (amt > maxRem) {
                      setSettleError(`Nominal tidak boleh melebihi sisa tagihan (${formatIDR(maxRem)}).`);
                      return;
                    }
                    onSettlePayable(settlingPurchase.id, chosenBank, settleDate, amt);
                    setSettlingPurchase(null);
                  } else if (showReceivableModal) {
                    if (receivableTarget === 'opening') {
                      onAddManualJournal({
                        id: generateId('jar'),
                        date: settleDate,
                        refNumber: `PEL/SA/${client.fiscalYear}/${String(client.journals.length + 1).padStart(3, '0')}`,
                        description: `Pelunasan Piutang ${receivableCustomer.trim() || 'Saldo Awal'}`,
                        sourceType: 'manual',
                        createdAt: new Date().toISOString(),
                        lines: [
                          { id: generateId('jl'), accountCode: chosenBank, debit: amt, credit: 0 },
                          { id: generateId('jl'), accountCode: '1-1300', debit: 0, credit: amt },
                        ],
                      });
                      setShowReceivableModal(false);
                    } else {
                      const target = unpaidSalesList.find((s) => s.id === receivableTarget);
                      if (!target) {
                        setSettleError('Faktur piutang tidak ditemukan.');
                        return;
                      }
                      const maxRem = Math.max(0, target.total - (target.paidAmount ?? 0));
                      if (amt > maxRem) {
                        setSettleError(`Nominal tidak boleh melebihi sisa tagihan (${formatIDR(maxRem)}).`);
                        return;
                      }
                      onSettleReceivable(target.id, chosenBank, settleDate, amt);
                      setShowReceivableModal(false);
                    }
                  }
                }}
                className="px-4 py-2 rounded-lg bg-navy-800 hover:bg-navy-900 text-xs font-medium text-white"
              >
                Posting Pelunasan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
