import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  ArrowRight,
  CheckCircle2,
  Download,
  FileUp,
  PauseCircle,
  PlayCircle,
  Plus,
  Save,
  Search,
  Trash2,
} from 'lucide-react';
import {
  Account,
  BankMutation,
  BankMutationCategory,
  BankMutationStatus,
  ClientCompany,
} from '../types/accounting';
import { parseBankStatementFile } from '../utils/bankStatementParser';
import { downloadImportTemplate } from '../utils/exportUtils';
import { formatDateID, formatIDR, generateId, getDefaultTxDate } from '../utils/formatters';

interface MutasiRekeningViewProps {
  client: ClientCompany;
  onAddMutation: (mutation: BankMutation) => void;
  onImportMutations: (mutations: BankMutation[]) => void;
  onUpdateMutationDraft: (
    mutationId: string,
    txCategory: BankMutationCategory,
    counterAccountCode: string,
    status: BankMutationStatus,
    holdReason?: string
  ) => void;
  onBulkSaveMutationDrafts: (
    updates: {
      id: string;
      txCategory: BankMutationCategory;
      counterAccountCode: string;
      status: BankMutationStatus;
    }[]
  ) => void;
  onPostMutationToJournal: (
    mutationId: string,
    counterAccountCode: string,
    txCategory?: BankMutationCategory
  ) => void;
  onPostAllSavedMutations: () => number;
  onDeleteMutation: (mutationId: string) => void;
  onClearAllMutations: () => void;
}

const TX_CATEGORY_LABELS: Record<BankMutationCategory, string> = {
  penjualan: 'Penjualan',
  hpp: 'HPP',
  transfer_bank: 'Transfer Bank',
  biaya: 'Biaya',
  lainnya: 'Lainnya',
};

function getRecommendedAccounts(
  accounts: Account[],
  bankCode: string,
  txCat: BankMutationCategory
): Account[] {
  const candidates = accounts.filter((a) => a.code !== bankCode);
  return candidates.filter((a) => {
    if (txCat === 'penjualan') {
      return (
        a.category === 'pendapatan' ||
        a.category === 'retur_penjualan' ||
        a.code.startsWith('1-13') ||
        a.code.startsWith('2-13')
      );
    }
    if (txCat === 'hpp') {
      return (
        a.category === 'hpp_produksi' ||
        a.code.startsWith('1-14') ||
        a.code.startsWith('2-11')
      );
    }
    if (txCat === 'transfer_bank') {
      return a.isBankAccount || a.code.startsWith('1-11') || a.code.startsWith('1-12');
    }
    if (txCat === 'biaya') {
      return (
        a.category === 'beban_operasional' ||
        a.category === 'beban_lain' ||
        a.code.startsWith('2-14')
      );
    }
    return true;
  });
}

function getDefaultCounterCode(
  accounts: Account[],
  bankCode: string,
  txCat: BankMutationCategory
): string {
  const recommended = getRecommendedAccounts(accounts, bankCode, txCat);
  if (txCat === 'penjualan') {
    return (
      recommended.find((a) => a.code === '4-1100')?.code ||
      recommended.find((a) => a.code === '1-1300')?.code ||
      recommended[0]?.code ||
      accounts.find((a) => a.code !== bankCode)?.code ||
      '4-1100'
    );
  }
  if (txCat === 'hpp') {
    return (
      recommended.find((a) => a.code === '5-1100')?.code ||
      recommended.find((a) => a.code === '1-1400')?.code ||
      recommended[0]?.code ||
      accounts.find((a) => a.code !== bankCode)?.code ||
      '5-1100'
    );
  }
  if (txCat === 'transfer_bank') {
    return (
      recommended.find((a) => a.isBankAccount)?.code ||
      recommended[0]?.code ||
      accounts.find((a) => a.code !== bankCode)?.code ||
      '1-1100'
    );
  }
  if (txCat === 'biaya') {
    return (
      recommended.find((a) => a.code === '7-2100')?.code ||
      recommended.find((a) => a.code === '6-1900')?.code ||
      recommended[0]?.code ||
      accounts.find((a) => a.code !== bankCode)?.code ||
      '6-1900'
    );
  }
  return accounts.find((a) => a.code !== bankCode)?.code || '7-1100';
}

function getEffectiveStatus(m: BankMutation): BankMutationStatus {
  if (m.postedJournalId) return 'posted';
  return m.status || 'pending';
}

export const MutasiRekeningView: React.FC<MutasiRekeningViewProps> = ({
  client,
  onAddMutation,
  onImportMutations,
  onUpdateMutationDraft,
  onBulkSaveMutationDrafts,
  onPostMutationToJournal,
  onPostAllSavedMutations,
  onDeleteMutation,
  onClearAllMutations,
}) => {
  const bankAccounts = useMemo(
    () => client.accounts.filter((a) => a.isBankAccount || a.code.startsWith('1-12')),
    [client.accounts]
  );

  const [selectedBankCode, setSelectedBankCode] = useState(bankAccounts[0]?.code || '1-1200');
  const activeBankCode = bankAccounts.some((b) => b.code === selectedBankCode)
    ? selectedBankCode
    : bankAccounts[0]?.code || '1-1200';

  const [showManualForm, setShowManualForm] = useState(false);
  const [date, setDate] = useState(() => getDefaultTxDate(client.fiscalYear));
  const [reference, setReference] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState<'credit' | 'debit'>('credit');
  const [amount, setAmount] = useState('');
  const [manualCategory, setManualCategory] = useState<BankMutationCategory>('penjualan');
  const [manualCounterCode, setManualCounterCode] = useState<string>('');

  const [categorySelections, setCategorySelections] = useState<Record<string, BankMutationCategory>>({});
  const [counterSelections, setCounterSelections] = useState<Record<string, string>>({});
  const [holdNotes, setHoldNotes] = useState<Record<string, string>>({});
  const [editingHoldId, setEditingHoldId] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<'all' | BankMutationStatus>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | BankMutationCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [notice, setNotice] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);

  const accountMap = useMemo(
    () => new Map(client.accounts.map((a) => [a.code, a.name])),
    [client.accounts]
  );

  const bankMutations = useMemo(
    () =>
      client.bankMutations
        .filter((m) => m.bankAccountCode === activeBankCode)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [client.bankMutations, activeBankCode]
  );

  const getRowCategory = (m: BankMutation): BankMutationCategory => {
    if (categorySelections[m.id]) return categorySelections[m.id];
    if (m.txCategory) return m.txCategory;
    return m.type === 'credit' ? 'penjualan' : 'biaya';
  };

  const getRowCounterCode = (m: BankMutation, txCat: BankMutationCategory): string => {
    if (counterSelections[m.id]) return counterSelections[m.id];
    if (m.counterAccountCode) return m.counterAccountCode;
    return getDefaultCounterCode(client.accounts, m.bankAccountCode, txCat);
  };

  const filteredMutations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bankMutations.filter((m) => {
      const st = getEffectiveStatus(m);
      const txCat = m.txCategory || (m.type === 'credit' ? 'penjualan' : 'biaya');
      if (statusFilter !== 'all' && st !== statusFilter) return false;
      if (categoryFilter !== 'all' && txCat !== categoryFilter) return false;
      if (!q) return true;
      return (
        m.description.toLowerCase().includes(q) ||
        m.reference.toLowerCase().includes(q) ||
        (m.holdReason || '').toLowerCase().includes(q)
      );
    });
  }, [bankMutations, statusFilter, categoryFilter, searchQuery]);

  const stats = useMemo(() => {
    const totalCredit = bankMutations.filter((m) => m.type === 'credit').reduce((s, m) => s + m.amount, 0);
    const totalDebit = bankMutations.filter((m) => m.type === 'debit').reduce((s, m) => s + m.amount, 0);
    const pendingCount = bankMutations.filter((m) => getEffectiveStatus(m) === 'pending').length;
    const savedCount = bankMutations.filter((m) => getEffectiveStatus(m) === 'saved').length;
    const holdCount = bankMutations.filter((m) => getEffectiveStatus(m) === 'hold').length;
    const postedCount = bankMutations.filter((m) => getEffectiveStatus(m) === 'posted').length;
    return { totalCredit, totalDebit, pendingCount, savedCount, holdCount, postedCount };
  }, [bankMutations]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(amount) || 0;
    if (!description.trim() || amt <= 0) return;
    const chosenCode =
      manualCounterCode || getDefaultCounterCode(client.accounts, activeBankCode, manualCategory);
    onAddMutation({
      id: generateId('bm'),
      date,
      bankAccountCode: activeBankCode,
      description: description.trim(),
      reference: reference.trim() || `MUT-${Date.now().toString().slice(-5)}`,
      type,
      amount: amt,
      reconciled: false,
      txCategory: manualCategory,
      counterAccountCode: chosenCode,
      status: 'saved',
    });
    setDescription('');
    setReference('');
    setAmount('');
    setNotice('Mutasi baru ditambahkan sebagai Draft Tersimpan. Anda dapat langsung Posting atau Hold.');
  };

  const handleBankFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setNotice('');
    try {
      const res = await parseBankStatementFile(file, activeBankCode, client.fiscalYear);
      if (res.mutations.length === 0) {
        setNotice('Tidak ada baris mutasi yang terbaca. Pastikan file berisi kolom Tanggal, Keterangan, dan Debit/Kredit.');
        return;
      }
      onImportMutations(res.mutations);
      setNotice(
        `Berhasil mengimpor ${res.mutations.length} mutasi (${res.bankFormatDetected}). Pilih jenis transaksi & akun COA, lalu Simpan, Hold, atau Posting.`
      );
    } catch {
      setNotice('Gagal membaca file rekening koran.');
    }
  };

  const handleBulkSaveVisible = () => {
    const unposted = filteredMutations.filter((m) => !m.postedJournalId && getEffectiveStatus(m) !== 'hold');
    if (unposted.length === 0) {
      setNotice('Tidak ada baris aktif yang perlu disimpan sebagai draft.');
      return;
    }
    const updates = unposted.map((m) => {
      const txCat = getRowCategory(m);
      const coa = getRowCounterCode(m, txCat);
      return {
        id: m.id,
        txCategory: txCat,
        counterAccountCode: coa,
        status: 'saved' as BankMutationStatus,
      };
    });
    onBulkSaveMutationDrafts(updates);
    setNotice(`${updates.length} baris mutasi disimpan sementara sebagai Draft. Anda dapat mereview ulang sebelum Posting.`);
  };

  const handlePostAllSaved = () => {
    const count = onPostAllSavedMutations();
    if (count > 0) {
      setNotice(`Berhasil memposting ${count} mutasi berstatus Tersimpan ke Jurnal & Buku Besar.`);
    } else {
      setNotice('Belum ada mutasi berstatus Tersimpan (Draft) yang siap diposting.');
    }
  };

  const handleExportMutationsExcel = () => {
    const rows: (string | number)[][] = [
      ['Tanggal', 'Referensi', 'Rekening Bank', 'Uraian Mutasi', 'Arah', 'Nominal (Rp)', 'Jenis Transaksi', 'Akun COA Lawan', 'Status', 'Catatan Hold'],
      ...filteredMutations.map((m) => {
        const txCat = getRowCategory(m);
        const coaCode = getRowCounterCode(m, txCat);
        const st = getEffectiveStatus(m);
        return [
          m.date,
          m.reference,
          `${m.bankAccountCode} - ${accountMap.get(m.bankAccountCode) || ''}`,
          m.description,
          m.type === 'credit' ? 'Masuk (CR)' : 'Keluar (DB)',
          m.amount,
          TX_CATEGORY_LABELS[txCat],
          `${coaCode} - ${accountMap.get(coaCode) || coaCode}`,
          st === 'posted' ? 'Terposting' : st === 'saved' ? 'Disimpan Draft' : st === 'hold' ? 'Hold' : 'Belum Diproses',
          m.holdReason || '',
        ];
      }),
    ];
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws['!cols'] = [{ wch: 12 }, { wch: 14 }, { wch: 24 }, { wch: 36 }, { wch: 12 }, { wch: 16 }, { wch: 16 }, { wch: 30 }, { wch: 16 }, { wch: 24 }];
    XLSX.utils.book_append_sheet(wb, ws, 'Mutasi Rekening');
    XLSX.writeFile(wb, `Dashboard_Mutasi_Rekening_${activeBankCode}.xlsx`);
  };

  return (
    <div className="space-y-5">
      {/* KPI Summary Dashboard */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-[11px] text-slate-500">Uang Masuk (CR)</div>
          <div className="mt-1 font-mono text-base font-bold text-emerald-700 tabular-nums">
            {formatIDR(stats.totalCredit)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-[11px] text-slate-500">Uang Keluar (DB)</div>
          <div className="mt-1 font-mono text-base font-bold text-red-700 tabular-nums">
            {formatIDR(stats.totalDebit)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-[11px] text-slate-500">Belum Diproses</div>
          <div className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
            {stats.pendingCount} <span className="text-xs font-sans font-normal text-slate-500">baris</span>
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-[11px] text-slate-500">Disimpan (Draft)</div>
          <div className="mt-1 font-mono text-lg font-bold text-navy-800 tabular-nums">
            {stats.savedCount} <span className="text-xs font-sans font-normal text-slate-500">siap post</span>
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-[11px] text-slate-500">Di-Hold (Tunda)</div>
          <div className="mt-1 font-mono text-lg font-bold text-amber-700 tabular-nums">
            {stats.holdCount} <span className="text-xs font-sans font-normal text-slate-500">baris</span>
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-[11px] text-slate-500">Sudah Terposting</div>
          <div className="mt-1 font-mono text-lg font-bold text-emerald-700 tabular-nums">
            {stats.postedCount} <span className="text-xs font-sans font-normal text-slate-500">jurnal</span>
          </div>
        </div>
      </div>

      {/* Bank Selection, Direct Import & Template Download */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <label className="text-xs font-medium text-slate-600">Rekening Bank:</label>
          <select
            value={activeBankCode}
            onChange={(e) => setSelectedBankCode(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold bg-white focus:border-navy-700 focus:outline-none"
          >
            {bankAccounts.map((b) => (
              <option key={b.code} value={b.code}>
                {b.code} · {b.name}
              </option>
            ))}
          </select>

          <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-navy-800 hover:bg-navy-900 text-xs font-medium text-white cursor-pointer whitespace-nowrap shrink-0">
            <FileUp className="w-3.5 h-3.5" />
            <span>Impor Mutasi CSV/Excel (BCA / Mandiri / BRI / BNI)</span>
            <input
              type="file"
              accept=".csv,.xlsx,.xls"
              onChange={handleBankFileUpload}
              className="hidden"
            />
          </label>

          <button
            type="button"
            onClick={() => downloadImportTemplate('mutasi')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Template Mutasi</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowManualForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-800 whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{showManualForm ? 'Tutup Form Manual' : 'Input Manual'}</span>
          </button>

          <button
            type="button"
            onClick={handleExportMutationsExcel}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Tarik Excel</span>
          </button>
        </div>
      </div>

      {notice && (
        <div className="rounded-xl border border-gold-300 bg-gold-50 px-5 py-3 text-xs font-medium text-navy-900">
          {notice}
        </div>
      )}

      {/* Optional Manual Entry Form */}
      {showManualForm && (
        <form onSubmit={handleAdd} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div>
            <h2 className="font-display text-sm font-bold text-slate-900">
              Tambah Baris Mutasi Rekening Manual
            </h2>
            <p className="text-xs text-slate-500">
              Mutasi akan tersimpan sebagai Draft terlebih dahulu sehingga bisa dipilih COA, di-Hold, atau langsung di-Posting.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Tanggal</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono focus:border-navy-700 focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">No. Referensi</label>
              <input
                type="text"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="BCA-001"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono focus:border-navy-700 focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Arah Mutasi</label>
              <select
                value={type}
                onChange={(e) => {
                  const nextType = e.target.value as 'credit' | 'debit';
                  setType(nextType);
                  setManualCategory(nextType === 'credit' ? 'penjualan' : 'biaya');
                }}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white focus:border-navy-700 focus:outline-none"
              >
                <option value="credit">Masuk (CR / Kredit Bank)</option>
                <option value="debit">Keluar (DB / Debit Bank)</option>
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Nominal (Rp) *</label>
              <input
                type="number"
                min="1"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-right focus:border-navy-700 focus:outline-none"
              />
            </div>

            <div className="lg:col-span-2">
              <label className="block font-medium text-slate-700 mb-1">Keterangan Rekening Koran *</label>
              <input
                type="text"
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Contoh: TRF MASUK PELANGGAN / BIAYA ADMIN / BELI BAHAN"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-navy-700 focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Jenis Transaksi</label>
              <select
                value={manualCategory}
                onChange={(e) => {
                  const nextCat = e.target.value as BankMutationCategory;
                  setManualCategory(nextCat);
                  setManualCounterCode(getDefaultCounterCode(client.accounts, activeBankCode, nextCat));
                }}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white focus:border-navy-700 focus:outline-none"
              >
                {Object.entries(TX_CATEGORY_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Akun COA Lawan</label>
              <select
                value={manualCounterCode || getDefaultCounterCode(client.accounts, activeBankCode, manualCategory)}
                onChange={(e) => setManualCounterCode(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white focus:border-navy-700 focus:outline-none"
              >
                {client.accounts
                  .filter((a) => a.code !== activeBankCode)
                  .map((a) => (
                    <option key={a.code} value={a.code}>
                      {a.code} · {a.name}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-navy-800 hover:bg-navy-900 text-xs font-medium text-white"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Simpan ke Daftar Mutasi</span>
            </button>
          </div>
        </form>
      )}

      {/* Classification & Staging Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {/* Table Toolbar: Filters + Batch Save/Post */}
        <div className="px-5 py-3.5 border-b border-slate-200 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {[
                { id: 'all', label: `Semua (${bankMutations.length})` },
                { id: 'pending', label: `Baru (${stats.pendingCount})` },
                { id: 'saved', label: `Tersimpan (${stats.savedCount})` },
                { id: 'hold', label: `Di-Hold (${stats.holdCount})` },
                { id: 'posted', label: `Terposting (${stats.postedCount})` },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setStatusFilter(t.id as 'all' | BankMutationStatus)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    statusFilter === t.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleBulkSaveVisible}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-navy-200 bg-navy-50 hover:bg-navy-100 text-xs font-medium text-navy-900 whitespace-nowrap"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Simpan Semua Draft</span>
              </button>
              <button
                type="button"
                onClick={handlePostAllSaved}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-xs font-medium text-white whitespace-nowrap"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Posting Semua Tersimpan ({stats.savedCount})</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <div className="relative min-w-[200px] max-w-xs flex-1">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari uraian mutasi, referensi, catatan hold..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs focus:border-navy-700 focus:outline-none"
                />
              </div>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value as 'all' | BankMutationCategory)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs bg-white focus:border-navy-700 focus:outline-none"
              >
                <option value="all">Semua Jenis Transaksi</option>
                {Object.entries(TX_CATEGORY_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            {confirmClear ? (
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-red-700">Yakin hapus semua?</span>
                <button
                  type="button"
                  onClick={() => {
                    onClearAllMutations();
                    setConfirmClear(false);
                  }}
                  className="px-2.5 py-1 rounded bg-red-600 hover:bg-red-700 text-xs font-medium text-white"
                >
                  Ya, Hapus
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="px-2.5 py-1 rounded border border-slate-200 text-xs text-slate-600"
                >
                  Batal
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-red-700 hover:bg-red-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Hapus Semua</span>
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                <th className="py-2.5 px-3">Tanggal</th>
                <th className="py-2.5 px-3">Ref</th>
                <th className="py-2.5 px-3">Uraian Mutasi</th>
                <th className="py-2.5 px-3 text-right">Masuk (CR)</th>
                <th className="py-2.5 px-3 text-right">Keluar (DB)</th>
                <th className="py-2.5 px-3">Jenis Transaksi</th>
                <th className="py-2.5 px-3">Pilih Akun COA Lawan</th>
                <th className="py-2.5 px-3">Status &amp; Aksi (Simpan / Hold / Post)</th>
                <th className="py-2.5 px-2 text-center w-10">Hapus</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredMutations.map((m) => {
                const effStatus = getEffectiveStatus(m);
                const txCat = getRowCategory(m);
                const chosenCounter = getRowCounterCode(m, txCat);
                const recommended = getRecommendedAccounts(client.accounts, m.bankAccountCode, txCat);
                const recommendedSet = new Set(recommended.map((a) => a.code));
                const otherAccounts = client.accounts.filter(
                  (a) => a.code !== m.bankAccountCode && !recommendedSet.has(a.code)
                );

                return (
                  <tr
                    key={m.id}
                    className={
                      effStatus === 'hold'
                        ? 'bg-amber-50/50 hover:bg-amber-50'
                        : effStatus === 'saved'
                        ? 'bg-navy-50/30 hover:bg-navy-50/50'
                        : 'hover:bg-slate-50/70'
                    }
                  >
                    <td className="py-2.5 px-3 font-mono whitespace-nowrap align-top">
                      {formatDateID(m.date)}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-600 whitespace-nowrap align-top">
                      {m.reference}
                    </td>
                    <td className="py-2.5 px-3 align-top max-w-[230px]">
                      <div className="font-medium text-slate-800">{m.description}</div>
                      {m.holdReason && (
                        <div className="text-[11px] text-amber-800 mt-0.5">
                          Hold: {m.holdReason}
                        </div>
                      )}
                      {editingHoldId === m.id && (
                        <div className="mt-1.5 flex items-center gap-1">
                          <input
                            type="text"
                            value={holdNotes[m.id] ?? m.holdReason ?? ''}
                            onChange={(e) =>
                              setHoldNotes((prev) => ({ ...prev, [m.id]: e.target.value }))
                            }
                            placeholder="Alasan hold (opsional)"
                            className="flex-1 rounded border border-amber-300 px-2 py-1 text-[11px] bg-white focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              onUpdateMutationDraft(
                                m.id,
                                txCat,
                                chosenCounter,
                                'hold',
                                (holdNotes[m.id] ?? m.holdReason ?? '').trim() || 'Menunggu konfirmasi bukti'
                              );
                              setEditingHoldId(null);
                            }}
                            className="px-2 py-1 rounded bg-amber-600 text-white text-[11px] font-medium whitespace-nowrap"
                          >
                            Hold
                          </button>
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700 font-semibold whitespace-nowrap align-top">
                      {m.type === 'credit' ? formatIDR(m.amount) : '-'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-red-700 font-semibold whitespace-nowrap align-top">
                      {m.type === 'debit' ? formatIDR(m.amount) : '-'}
                    </td>

                    {/* Jenis Transaksi Selector */}
                    <td className="py-2.5 px-3 align-top">
                      {effStatus === 'posted' ? (
                        <span className="font-medium text-slate-700">
                          {TX_CATEGORY_LABELS[txCat]}
                        </span>
                      ) : (
                        <select
                          value={txCat}
                          onChange={(e) => {
                            const nextCat = e.target.value as BankMutationCategory;
                            setCategorySelections((prev) => ({ ...prev, [m.id]: nextCat }));
                            const nextDefaultCoa = getDefaultCounterCode(
                              client.accounts,
                              m.bankAccountCode,
                              nextCat
                            );
                            setCounterSelections((prev) => ({ ...prev, [m.id]: nextDefaultCoa }));
                          }}
                          className="rounded-md border border-slate-300 px-2 py-1 text-xs bg-white focus:border-navy-700 focus:outline-none"
                        >
                          <option value="penjualan">Penjualan</option>
                          <option value="hpp">HPP</option>
                          <option value="transfer_bank">Transfer Bank</option>
                          <option value="biaya">Biaya</option>
                          <option value="lainnya">Lainnya</option>
                        </select>
                      )}
                    </td>

                    {/* COA Lawan Selector */}
                    <td className="py-2.5 px-3 align-top">
                      {effStatus === 'posted' ? (
                        <span className="text-slate-700 font-medium">
                          {m.counterAccountCode} · {accountMap.get(m.counterAccountCode || '') || 'Jurnal'}
                        </span>
                      ) : (
                        <select
                          value={chosenCounter}
                          onChange={(e) =>
                            setCounterSelections((prev) => ({ ...prev, [m.id]: e.target.value }))
                          }
                          className="rounded-md border border-slate-300 px-2 py-1 text-xs bg-white max-w-[210px] focus:border-navy-700 focus:outline-none"
                        >
                          {recommended.length > 0 && (
                            <optgroup label={`Disarankan (${TX_CATEGORY_LABELS[txCat]})`}>
                              {recommended.map((a) => (
                                <option key={a.code} value={a.code}>
                                  {a.code} · {a.name}
                                </option>
                              ))}
                            </optgroup>
                          )}
                          <optgroup label="Seluruh Akun COA">
                            {otherAccounts.map((a) => (
                              <option key={a.code} value={a.code}>
                                {a.code} · {a.name}
                              </option>
                            ))}
                          </optgroup>
                        </select>
                      )}
                    </td>

                    {/* Status & Actions */}
                    <td className="py-2.5 px-3 align-top">
                      {effStatus === 'posted' ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold whitespace-nowrap">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>Terposting ke Jurnal</span>
                        </span>
                      ) : (
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateMutationDraft(m.id, txCat, chosenCounter, 'saved')
                              }
                              className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium border whitespace-nowrap ${
                                effStatus === 'saved'
                                  ? 'border-navy-700 bg-navy-50 text-navy-900'
                                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                              }`}
                              title="Simpan klasifikasi sebagai draft terlebih dahulu"
                            >
                              <Save className="w-3 h-3" />
                              <span>{effStatus === 'saved' ? 'Tersimpan' : 'Simpan'}</span>
                            </button>

                            {effStatus === 'hold' ? (
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateMutationDraft(m.id, txCat, chosenCounter, 'saved')
                                }
                                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-amber-400 bg-amber-100 text-amber-900 text-[11px] font-medium whitespace-nowrap"
                                title="Lepas Hold dan simpan ke Draft"
                              >
                                <PlayCircle className="w-3 h-3" />
                                <span>Lepas Hold</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  setEditingHoldId((prev) => (prev === m.id ? null : m.id))
                                }
                                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-amber-300 bg-white hover:bg-amber-50 text-amber-800 text-[11px] font-medium whitespace-nowrap"
                                title="Tahan sementara (Hold)"
                              >
                                <PauseCircle className="w-3 h-3" />
                                <span>Hold</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => onPostMutationToJournal(m.id, chosenCounter, txCat)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-navy-800 hover:bg-navy-900 text-white text-[11px] font-medium whitespace-nowrap"
                              title="Posting langsung ke Jurnal & Buku Besar"
                            >
                              <span>Posting</span>
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      )}
                    </td>

                    <td className="py-2.5 px-2 text-center align-top">
                      <button
                        type="button"
                        onClick={() => onDeleteMutation(m.id)}
                        className="p-1.5 text-slate-400 hover:text-red-600 rounded"
                        title="Hapus mutasi ini"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
              {filteredMutations.length === 0 && (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-500">
                    Tidak ada mutasi rekening yang sesuai dengan filter saat ini.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
