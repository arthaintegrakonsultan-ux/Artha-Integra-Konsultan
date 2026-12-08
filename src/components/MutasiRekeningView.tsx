import React, { useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, FileUp, Plus, Trash2 } from 'lucide-react';
import { BankMutation, ClientCompany } from '../types/accounting';
import { parseBankStatementFile } from '../utils/bankStatementParser';
import { formatDateID, formatIDR, generateId, getDefaultTxDate } from '../utils/formatters';

interface MutasiRekeningViewProps {
  client: ClientCompany;
  onAddMutation: (mutation: BankMutation) => void;
  onImportMutations: (mutations: BankMutation[]) => void;
  onPostMutationToJournal: (mutationId: string, counterAccountCode: string) => void;
  onDeleteMutation: (mutationId: string) => void;
  onClearAllMutations: () => void;
}

export const MutasiRekeningView: React.FC<MutasiRekeningViewProps> = ({
  client,
  onAddMutation,
  onImportMutations,
  onPostMutationToJournal,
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

  const [date, setDate] = useState(() => getDefaultTxDate(client.fiscalYear));
  const [reference, setReference] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState<'credit' | 'debit'>('credit');
  const [amount, setAmount] = useState('');
  const [counterSelections, setCounterSelections] = useState<Record<string, string>>({});
  const [importNotice, setImportNotice] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);

  const filteredMutations = useMemo(
    () =>
      client.bankMutations
        .filter((m) => m.bankAccountCode === activeBankCode)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [client.bankMutations, activeBankCode]
  );

  const totalCredit = filteredMutations
    .filter((m) => m.type === 'credit')
    .reduce((s, m) => s + m.amount, 0);
  const totalDebit = filteredMutations
    .filter((m) => m.type === 'debit')
    .reduce((s, m) => s + m.amount, 0);

  const accountMap = useMemo(
    () => new Map(client.accounts.map((a) => [a.code, a.name])),
    [client.accounts]
  );

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(amount) || 0;
    if (!description.trim() || amt <= 0) return;
    onAddMutation({
      id: generateId('bm'),
      date,
      bankAccountCode: activeBankCode,
      description: description.trim(),
      reference: reference.trim() || `MUT-${Date.now().toString().slice(-5)}`,
      type,
      amount: amt,
      reconciled: false,
    });
    setDescription('');
    setReference('');
    setAmount('');
  };

  const handleBankFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportNotice('');
    try {
      const res = await parseBankStatementFile(file, activeBankCode, client.fiscalYear);
      if (res.mutations.length === 0) {
        setImportNotice('Tidak ada baris mutasi yang terbaca. Pastikan file berisi kolom Tanggal, Keterangan, dan Debit/Kredit.');
        return;
      }
      onImportMutations(res.mutations);
      setImportNotice(
        `Berhasil mengimpor ${res.mutations.length} mutasi rekening (${res.bankFormatDetected}).`
      );
    } catch {
      setImportNotice('Gagal membaca file rekening koran.');
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      {/* Bank Selection, Direct Bank CSV Import & Summary */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <label className="text-xs font-medium text-slate-600">Rekening Bank:</label>
          <select
            value={activeBankCode}
            onChange={(e) => setSelectedBankCode(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium bg-white focus:border-navy-700 focus:outline-none"
          >
            {bankAccounts.map((b) => (
              <option key={b.code} value={b.code}>
                {b.code} · {b.name}
              </option>
            ))}
          </select>

          <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-800 cursor-pointer">
            <FileUp className="w-3.5 h-3.5 text-navy-800" />
            <span>Impor CSV/Excel Bank (KlikBCA / Mandiri / BRI / BNI)</span>
            <input
              type="file"
              accept=".csv,.xlsx,.xls"
              onChange={handleBankFileUpload}
              className="hidden"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-xs font-mono tabular-nums">
          <div>
            <span className="text-slate-500 font-sans mr-2">Uang Masuk (Credit):</span>
            <span className="font-bold text-emerald-700">{formatIDR(totalCredit)}</span>
          </div>
          <div>
            <span className="text-slate-500 font-sans mr-2">Uang Keluar (Debit):</span>
            <span className="font-bold text-red-700">{formatIDR(totalDebit)}</span>
          </div>
        </div>
      </div>

      {importNotice && (
        <div className="rounded-xl border border-gold-300 bg-gold-50 px-5 py-3 text-xs font-medium text-navy-900">
          {importNotice}
        </div>
      )}

      {/* Quick Entry Form */}
      <form onSubmit={handleAdd} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900">
            Input Mutasi Rekening Koran Manual
          </h2>
          <p className="text-xs text-slate-500">
            Catat mutasi bank secara manual atau unggah CSV e-banking di atas, lalu posting langsung ke Jurnal Akuntansi dalam 1 klik.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Tanggal</label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-navy-700 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">No. Referensi</label>
            <input
              type="text"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="BCA-001"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-navy-700 focus:outline-none"
            />
          </div>
          <div className="lg:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">Keterangan Rekening Koran *</label>
            <input
              type="text"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Contoh: TRF MASUK PELANGGAN / BIAYA ADMIN"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-navy-700 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Arah Mutasi</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as 'credit' | 'debit')}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-navy-700 focus:outline-none"
            >
              <option value="credit">Masuk (CR / Kredit Bank)</option>
              <option value="debit">Keluar (DB / Debit Bank)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Nominal (Rp) *</label>
            <input
              type="number"
              min="1"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono text-right focus:border-navy-700 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-navy-800 hover:bg-navy-900 text-xs font-medium text-white whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Mutasi</span>
          </button>
        </div>
      </form>

      {/* Mutations Table with Quick-Post to Journal */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200">
          <h3 className="font-display text-sm font-bold text-slate-900">
            Daftar Mutasi ({filteredMutations.length} baris)
          </h3>
          {confirmClear ? (
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-red-700">Yakin hapus semua?</span>
              <button
                type="button"
                onClick={() => {
                  onClearAllMutations();
                  setConfirmClear(false);
                }}
                className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-xs font-medium text-white"
              >
                Ya, Hapus
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-600"
              >
                Batal
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-red-700 hover:bg-red-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Hapus Semua Mutasi</span>
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                <th className="py-2.5 px-4">Tanggal</th>
                <th className="py-2.5 px-4">Referensi</th>
                <th className="py-2.5 px-4">Uraian Mutasi</th>
                <th className="py-2.5 px-4 text-right">Masuk (CR)</th>
                <th className="py-2.5 px-4 text-right">Keluar (DB)</th>
                <th className="py-2.5 px-4">Posting Akun Lawan COA</th>
                <th className="py-2.5 px-4 text-center w-14">Hapus</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredMutations.map((m) => {
                const candidateDefault = m.type === 'credit' ? '4-1100' : '7-2100';
                const fallbackCounter =
                  accountMap.has(candidateDefault)
                    ? candidateDefault
                    : client.accounts.find((a) => a.code !== m.bankAccountCode)?.code || candidateDefault;
                const chosenCounter = counterSelections[m.id] || m.counterAccountCode || fallbackCounter;

                return (
                  <tr key={m.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-mono whitespace-nowrap">{formatDateID(m.date)}</td>
                    <td className="py-2.5 px-4 font-mono text-slate-600 whitespace-nowrap">{m.reference}</td>
                    <td className="py-2.5 px-4 font-medium text-slate-800">{m.description}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-emerald-700 font-semibold whitespace-nowrap">
                      {m.type === 'credit' ? formatIDR(m.amount) : '-'}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-red-700 font-semibold whitespace-nowrap">
                      {m.type === 'debit' ? formatIDR(m.amount) : '-'}
                    </td>
                    <td className="py-2.5 px-4">
                      {m.postedJournalId ? (
                        <div className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            Terposting ({m.counterAccountCode} · {accountMap.get(m.counterAccountCode || '') || 'Jurnal'})
                          </span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <select
                            value={chosenCounter}
                            onChange={(e) =>
                              setCounterSelections((prev) => ({ ...prev, [m.id]: e.target.value }))
                            }
                            className="rounded-md border border-slate-300 px-2 py-1 text-xs bg-white max-w-[200px] focus:border-navy-700 focus:outline-none"
                          >
                            {client.accounts
                              .filter((a) => a.code !== m.bankAccountCode)
                              .map((a) => (
                                <option key={a.code} value={a.code}>
                                  {a.code} · {a.name}
                                </option>
                              ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => onPostMutationToJournal(m.id, chosenCounter)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-navy-800 hover:bg-navy-900 text-white font-medium whitespace-nowrap shrink-0"
                          >
                            <span>Post</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-center">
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
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    Belum ada mutasi rekening untuk akun bank ini.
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
