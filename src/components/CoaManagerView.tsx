import React, { useMemo, useState } from 'react';
import { BookCheck, Check, Pencil, Plus, RefreshCw, Search, Trash2, X } from 'lucide-react';
import { Account, AccountCategory, BusinessType, ClientCompany } from '../types/accounting';
import { getCoaTemplate, PSAK_STANDARDS } from '../data/coaTemplates';
import { BUSINESS_TYPE_LABELS } from '../utils/formatters';

interface CoaManagerViewProps {
  client: ClientCompany;
  onAddAccount: (account: Account) => void;
  onUpdateAccount: (code: string, patch: Partial<Account>) => void;
  onDeleteAccount: (code: string) => void;
  onApplyCoaTemplate: (type: BusinessType, isPkp: boolean) => void;
  onSyncMissingPsakAccounts: () => void;
}

const CATEGORY_LABELS: Record<AccountCategory, string> = {
  aset_lancar: 'Aset Lancar',
  aset_tetap: 'Aset Tetap & Tidak Lancar',
  akumulasi_penyusutan: 'Akumulasi Penyusutan & Amortisasi',
  liabilitas_pendek: 'Liabilitas Jangka Pendek',
  liabilitas_panjang: 'Liabilitas Jangka Panjang',
  ekuitas: 'Ekuitas',
  pendapatan: 'Pendapatan Usaha',
  retur_penjualan: 'Retur & Potongan Penjualan',
  hpp_produksi: 'HPP / Biaya Produksi',
  beban_operasional: 'Beban Operasional',
  pendapatan_lain: 'Pendapatan Lain-lain',
  beban_lain: 'Beban & Pajak Lain-lain',
};

interface QuickPreset {
  label: string;
  prefix: string;
  category: AccountCategory;
  psakRef: string;
  isBank?: boolean;
  placeholderName: string;
}

const QUICK_PRESETS: QuickPreset[] = [
  {
    label: '+ Rekening Bank',
    prefix: '1-12',
    category: 'aset_lancar',
    psakRef: 'PSAK 201 / 202',
    isBank: true,
    placeholderName: 'Contoh: Bank CIMB Niaga Operasional',
  },
  {
    label: '+ Piutang / Aset Lancar',
    prefix: '1-13',
    category: 'aset_lancar',
    psakRef: 'PSAK 109',
    placeholderName: 'Contoh: Piutang Marketplace / Proyek',
  },
  {
    label: '+ Aset Tetap',
    prefix: '1-23',
    category: 'aset_tetap',
    psakRef: 'PSAK 216',
    placeholderName: 'Contoh: Peralatan Studio / Server',
  },
  {
    label: '+ Utang / Akrual',
    prefix: '2-11',
    category: 'liabilitas_pendek',
    psakRef: 'PSAK 109',
    placeholderName: 'Contoh: Utang Vendor Luar Negeri',
  },
  {
    label: '+ Pendapatan Usaha',
    prefix: '4-16',
    category: 'pendapatan',
    psakRef: 'PSAK 115',
    placeholderName: 'Contoh: Pendapatan Lisensi Tahunan',
  },
  {
    label: '+ HPP / Biaya Langsung',
    prefix: '5-17',
    category: 'hpp_produksi',
    psakRef: 'PSAK 207',
    placeholderName: 'Contoh: Biaya Pengolahan Khusus',
  },
  {
    label: '+ Beban Operasional',
    prefix: '6-19',
    category: 'beban_operasional',
    psakRef: 'PSAK 201',
    placeholderName: 'Contoh: Beban Riset & Pengembangan',
  },
];

export const CoaManagerView: React.FC<CoaManagerViewProps> = ({
  client,
  onAddAccount,
  onUpdateAccount,
  onDeleteAccount,
  onApplyCoaTemplate,
  onSyncMissingPsakAccounts,
}) => {
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<string>('all');
  const [psakFilter, setPsakFilter] = useState<string>('all');

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState<AccountCategory>('beban_operasional');
  const [psakRef, setPsakRef] = useState('PSAK 201');
  const [psakNote, setPsakNote] = useState('');
  const [isBank, setIsBank] = useState(false);
  const [formError, setFormError] = useState('');

  // Inline Edit State
  const [editingCode, setEditingCode] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editCategory, setEditCategory] = useState<AccountCategory>('beban_operasional');
  const [editNormalBalance, setEditNormalBalance] = useState<'debit' | 'credit'>('debit');
  const [editPsakRef, setEditPsakRef] = useState('PSAK 201');
  const [editPsakNote, setEditPsakNote] = useState('');
  const [editIsBank, setEditIsBank] = useState(false);

  const missingTemplateCount = useMemo(() => {
    const existing = new Set(client.accounts.map((a) => a.code));
    const template = getCoaTemplate(client.businessType, client.isPkp);
    return template.filter((t) => !existing.has(t.code)).length;
  }, [client.accounts, client.businessType, client.isPkp]);

  const inferNormalBalance = (cat: AccountCategory): 'debit' | 'credit' => {
    if (
      cat === 'aset_lancar' ||
      cat === 'aset_tetap' ||
      cat === 'retur_penjualan' ||
      cat === 'hpp_produksi' ||
      cat === 'beban_operasional' ||
      cat === 'beban_lain'
    ) {
      return 'debit';
    }
    return 'credit';
  };

  const suggestNextCode = (prefix: string): string => {
    const existing = new Set(client.accounts.map((a) => a.code));
    for (let step = 10; step <= 99; step += 5) {
      const suffix = String(step).padStart(2, '0');
      const candidate = prefix.length === 4 ? `${prefix}${suffix}` : `${prefix.slice(0, 4)}${suffix}`;
      if (!existing.has(candidate)) return candidate;
    }
    for (let step = 1; step <= 99; step++) {
      const candidate = `${prefix.slice(0, 4)}${String(step).padStart(2, '0')}`;
      if (!existing.has(candidate)) return candidate;
    }
    return `${prefix.slice(0, 4)}99`;
  };

  const applyQuickPreset = (preset: QuickPreset) => {
    setFormError('');
    setCode(suggestNextCode(preset.prefix));
    setCategory(preset.category);
    setPsakRef(preset.psakRef);
    setIsBank(Boolean(preset.isBank));
    setName('');
    setPsakNote('');
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedCode = code.trim();
    const trimmedName = name.trim();
    if (!trimmedCode || !trimmedName) {
      setFormError('Kode dan nama akun wajib diisi.');
      return;
    }
    if (client.accounts.some((a) => a.code === trimmedCode)) {
      setFormError(`Kode akun ${trimmedCode} sudah terdaftar pada COA perusahaan ini.`);
      return;
    }

    setFormError('');
    onAddAccount({
      code: trimmedCode,
      name: trimmedName,
      category,
      normalBalance: inferNormalBalance(category),
      isBankAccount: isBank,
      psakRef: psakRef.trim() || 'PSAK 201',
      psakNote: psakNote.trim() || undefined,
    });
    setCode('');
    setName('');
    setPsakNote('');
    setIsBank(false);
  };

  const startEdit = (acc: Account) => {
    setEditingCode(acc.code);
    setEditName(acc.name);
    setEditCategory(acc.category);
    setEditNormalBalance(acc.normalBalance);
    setEditPsakRef(acc.psakRef || 'PSAK 201');
    setEditPsakNote(acc.psakNote || '');
    setEditIsBank(Boolean(acc.isBankAccount));
  };

  const saveEdit = (acc: Account) => {
    if (!editName.trim()) return;
    onUpdateAccount(acc.code, {
      name: editName.trim(),
      category: acc.isSystem ? acc.category : editCategory,
      normalBalance: acc.isSystem ? acc.normalBalance : editNormalBalance,
      psakRef: editPsakRef.trim() || 'PSAK 201',
      psakNote: editPsakNote.trim() || undefined,
      isBankAccount: editIsBank,
    });
    setEditingCode(null);
  };

  const q = search.trim().toLowerCase();
  const filteredAccounts = client.accounts.filter((a) => {
    if (catFilter !== 'all' && a.category !== catFilter) return false;
    if (psakFilter !== 'all' && !(a.psakRef || '').includes(psakFilter)) return false;
    if (!q) return true;
    return (
      a.code.toLowerCase().includes(q) ||
      a.name.toLowerCase().includes(q) ||
      (a.psakRef || '').toLowerCase().includes(q) ||
      (a.psakNote || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Template Switcher Banner */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900">
            Struktur COA PSAK: {BUSINESS_TYPE_LABELS[client.businessType]} ·{' '}
            {client.isPkp ? 'PKP' : 'Non-PKP'} · {client.accounts.length} Akun
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Struktur akun luas & fleksibel sesuai standar PSAK terbaru (PSAK 201–238, 109, 115, 116) dan siap disesuaikan per klien.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onSyncMissingPsakAccounts}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              missingTemplateCount > 0
                ? 'border-gold-400 bg-gold-50 hover:bg-gold-100 text-navy-900'
                : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700'
            }`}
          >
            <BookCheck className="w-3.5 h-3.5 text-gold-600" />
            <span>
              {missingTemplateCount > 0
                ? `Lengkapi +${missingTemplateCount} Akun Standar`
                : 'Sinkronkan Catatan PSAK'}
            </span>
          </button>

          {(['jasa', 'dagang', 'manufaktur'] as BusinessType[]).map((bt) => {
            const active = client.businessType === bt;
            return (
              <button
                key={bt}
                type="button"
                onClick={() => onApplyCoaTemplate(bt, client.isPkp)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-navy-800 text-white'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>COA {bt.charAt(0).toUpperCase() + bt.slice(1)}</span>
              </button>
            );
          })}

          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg ml-1">
            <button
              type="button"
              onClick={() => onApplyCoaTemplate(client.businessType, true)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium ${
                client.isPkp ? 'bg-white text-navy-800 shadow-sm' : 'text-slate-600'
              }`}
            >
              PKP
            </button>
            <button
              type="button"
              onClick={() => onApplyCoaTemplate(client.businessType, false)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium ${
                !client.isPkp ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Non-PKP
            </button>
          </div>
        </div>
      </div>

      {/* PSAK Standard Directory Strip */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-bold text-slate-900">
              Pemetaan PSAK Aktif ({PSAK_STANDARDS.length} Standar)
            </h3>
            <p className="text-xs text-slate-500">
              Klik salah satu kartu PSAK di bawah untuk memfilter daftar akun yang tunduk pada standar tersebut.
            </p>
          </div>
          {psakFilter !== 'all' && (
            <button
              type="button"
              onClick={() => setPsakFilter('all')}
              className="text-xs font-semibold text-navy-800 hover:underline"
            >
              Tampilkan Semua PSAK
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
          {PSAK_STANDARDS.map((std) => {
            const count = client.accounts.filter((a) =>
              (a.psakRef || '').includes(std.code)
            ).length;
            const selected = psakFilter === std.code;
            return (
              <button
                key={std.code}
                type="button"
                onClick={() => setPsakFilter(selected ? 'all' : std.code)}
                title={`${std.title} (dahulu ${std.legacyCode}): ${std.scope}`}
                className={`p-2.5 rounded-lg border text-left transition-colors ${
                  selected
                    ? 'border-navy-700 bg-gold-50'
                    : 'border-slate-200 bg-slate-50/50 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono text-xs font-bold text-slate-900">
                    {std.code}
                  </span>
                  <span className="font-mono text-[11px] text-navy-800 font-semibold tabular-nums">
                    {count} akun
                  </span>
                </div>
                <div className="text-[11px] font-medium text-slate-700 truncate mt-0.5">
                  {std.title}
                </div>
                <div className="text-[10px] text-slate-400 truncate">
                  ex-{std.legacyCode}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Add Custom Account Form */}
      <form onSubmit={handleAdd} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-bold text-slate-900">
              Tambah Akun COA Kustom (Fleksibel)
            </h3>
            <p className="text-xs text-slate-500">
              Pilih pintasan cepat di samping untuk mengisi kode otomatis, atau masukkan kode & kategori sesuai kebutuhan PT.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {QUICK_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => applyQuickPreset(preset)}
                className="px-2.5 py-1 rounded-md border border-slate-200 bg-slate-50 hover:bg-navy-50 hover:border-navy-300 text-[11px] font-medium text-navy-800 transition-colors"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-6 gap-3.5 items-end">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Kode Akun *</label>
            <input
              type="text"
              required
              value={code}
              onChange={(e) => {
                setFormError('');
                setCode(e.target.value);
              }}
              placeholder="Contoh: 6-1960"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-navy-700 focus:outline-none"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">Nama Akun *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Beban Riset & Pengembangan Produk"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-navy-700 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Kategori Laporan</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as AccountCategory)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-navy-700 focus:outline-none"
            >
              {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Standar PSAK</label>
            <select
              value={psakRef}
              onChange={(e) => setPsakRef(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-navy-700 focus:outline-none"
            >
              {PSAK_STANDARDS.map((std) => (
                <option key={std.code} value={std.code}>
                  {std.code} ({std.title})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Catatan PSAK</label>
            <input
              type="text"
              value={psakNote}
              onChange={(e) => setPsakNote(e.target.value)}
              placeholder="Opsional"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-navy-700 focus:outline-none"
            />
          </div>
        </div>

        {formError && (
          <div className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            {formError}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={isBank}
              onChange={(e) => setIsBank(e.target.checked)}
              className="rounded border-slate-300 text-navy-800"
            />
            <span>Tandai sebagai akun Rekening Bank (untuk Mutasi & Rekonsiliasi)</span>
          </label>

          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-navy-800 hover:bg-navy-900 text-xs font-medium text-white"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Akun</span>
          </button>
        </div>
      </form>

      {/* Accounts List */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kode, nama akun, atau PSAK..."
              className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs focus:border-navy-700 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={psakFilter}
              onChange={(e) => setPsakFilter(e.target.value)}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs bg-white focus:border-navy-700 focus:outline-none"
            >
              <option value="all">Semua Standar PSAK</option>
              {PSAK_STANDARDS.map((std) => (
                <option key={std.code} value={std.code}>
                  {std.code} — {std.title}
                </option>
              ))}
            </select>

            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs bg-white focus:border-navy-700 focus:outline-none"
            >
              <option value="all">Semua Kategori ({client.accounts.length})</option>
              {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                <th className="py-2.5 px-4">Kode</th>
                <th className="py-2.5 px-4">Nama Akun & Pedoman PSAK</th>
                <th className="py-2.5 px-4 whitespace-nowrap">Referensi PSAK</th>
                <th className="py-2.5 px-4">Kategori</th>
                <th className="py-2.5 px-4">Saldo Normal</th>
                <th className="py-2.5 px-4 text-right w-24">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredAccounts.map((acc) => {
                const isEditing = editingCode === acc.code;
                if (isEditing) {
                  return (
                    <tr key={acc.code} className="bg-gold-50/40">
                      <td className="py-2.5 px-4 font-mono font-semibold text-slate-900 whitespace-nowrap align-top">
                        {acc.code}
                      </td>
                      <td className="py-2.5 px-4 align-top space-y-1.5">
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="w-full rounded border border-navy-300 px-2.5 py-1 text-xs font-medium bg-white focus:outline-none focus:border-navy-700"
                          aria-label="Nama akun"
                        />
                        <input
                          type="text"
                          value={editPsakNote}
                          onChange={(e) => setEditPsakNote(e.target.value)}
                          placeholder="Catatan PSAK / pedoman pemakaian"
                          className="w-full rounded border border-slate-300 px-2.5 py-1 text-[11px] bg-white focus:outline-none focus:border-navy-700"
                          aria-label="Catatan PSAK"
                        />
                        <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={editIsBank}
                            onChange={(e) => setEditIsBank(e.target.checked)}
                            className="rounded border-slate-300 text-navy-800"
                          />
                          <span>Rekening Bank</span>
                        </label>
                      </td>
                      <td className="py-2.5 px-4 align-top">
                        <input
                          type="text"
                          value={editPsakRef}
                          onChange={(e) => setEditPsakRef(e.target.value)}
                          className="w-28 rounded border border-slate-300 px-2 py-1 font-mono text-[11px] bg-white focus:outline-none focus:border-navy-700"
                          aria-label="Referensi PSAK"
                        />
                      </td>
                      <td className="py-2.5 px-4 align-top">
                        <select
                          value={editCategory}
                          disabled={acc.isSystem}
                          onChange={(e) => {
                            const nextCat = e.target.value as AccountCategory;
                            setEditCategory(nextCat);
                            setEditNormalBalance(inferNormalBalance(nextCat));
                          }}
                          className="rounded border border-slate-300 px-2 py-1 text-xs bg-white disabled:bg-slate-100 disabled:text-slate-500"
                        >
                          {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                            <option key={k} value={k}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2.5 px-4 align-top">
                        <select
                          value={editNormalBalance}
                          disabled={acc.isSystem}
                          onChange={(e) => setEditNormalBalance(e.target.value as 'debit' | 'credit')}
                          className="rounded border border-slate-300 px-2 py-1 text-xs bg-white disabled:bg-slate-100 disabled:text-slate-500"
                        >
                          <option value="debit">Debit</option>
                          <option value="credit">Kredit</option>
                        </select>
                      </td>
                      <td className="py-2.5 px-4 text-right align-top whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => saveEdit(acc)}
                            className="p-1.5 rounded bg-navy-800 text-white hover:bg-navy-900"
                            title="Simpan perubahan"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingCode(null)}
                            className="p-1.5 rounded border border-slate-300 bg-white text-slate-600 hover:bg-slate-100"
                            title="Batal"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                }

                return (
                  <tr key={acc.code} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-mono font-semibold text-slate-900 whitespace-nowrap align-top">
                      {acc.code}
                    </td>
                    <td className="py-2.5 px-4 align-top">
                      <div className="font-medium text-slate-900">
                        {acc.name}
                        {acc.isBankAccount && (
                          <span className="ml-2 text-[11px] font-normal text-navy-700">· Rekening Bank</span>
                        )}
                      </div>
                      {acc.psakNote && (
                        <div className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                          {acc.psakNote}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap align-top font-mono text-[11px] font-semibold text-navy-800">
                      {acc.psakRef || 'PSAK 201'}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 align-top whitespace-nowrap">
                      {CATEGORY_LABELS[acc.category]}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 align-top whitespace-nowrap">
                      {acc.normalBalance === 'debit' ? 'Debit' : 'Kredit'}
                    </td>
                    <td className="py-2.5 px-4 text-right align-top whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => startEdit(acc)}
                          className="p-1 text-slate-400 hover:text-navy-800"
                          title="Edit nama, catatan PSAK, atau kategori akun"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        {!acc.isSystem && (
                          <button
                            type="button"
                            onClick={() => onDeleteAccount(acc.code)}
                            className="p-1 text-slate-400 hover:text-red-600"
                            title="Hapus akun kustom"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
