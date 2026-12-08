import React, { useMemo } from 'react';
import { AlertCircle, CheckCircle2, PlusCircle, Printer } from 'lucide-react';
import { BankReconciliationDraft, ClientCompany } from '../types/accounting';
import { computeAccountBalances } from '../utils/accountingEngine';
import { formatDateID, formatIDR } from '../utils/formatters';

interface RekonsiliasiBankViewProps {
  client: ClientCompany;
  endDate: string;
  onUpdateReconciliation: (next: BankReconciliationDraft) => void;
  onCreateBankAdjustmentJournal: (params: {
    bankAccountCode: string;
    date: string;
    interestIncome: number;
    bankAdminFee: number;
  }) => void;
  onToggleMutationReconciled: (mutationId: string) => void;
}

export const RekonsiliasiBankView: React.FC<RekonsiliasiBankViewProps> = ({
  client,
  endDate,
  onUpdateReconciliation,
  onCreateBankAdjustmentJournal,
  onToggleMutationReconciled,
}) => {
  const bankAccounts = useMemo(
    () => client.accounts.filter((a) => a.isBankAccount || a.code.startsWith('1-12')),
    [client.accounts]
  );

  const rec = client.reconciliation;
  const activeBankCode =
    rec.bankAccountCode && bankAccounts.some((b) => b.code === rec.bankAccountCode)
      ? rec.bankAccountCode
      : bankAccounts[0]?.code || '1-1200';

  const balances = useMemo(
    () => computeAccountBalances(client.accounts, client.journals, undefined, rec.statementEndingDate || endDate),
    [client.accounts, client.journals, rec.statementEndingDate, endDate]
  );

  const bookBalance =
    balances.find((b) => b.account.code === activeBankCode)?.endingBalance || 0;

  const adjustedBankBalance =
    (rec.statementEndingBalance || 0) +
    (rec.depositInTransit || 0) -
    (rec.outstandingChecks || 0) +
    (rec.bankErrorCorrection || 0);

  const adjustedBookBalance =
    bookBalance +
    (rec.bookInterestIncome || 0) -
    (rec.bookBankAdminFee || 0) +
    (rec.bookOtherCorrection || 0);

  const difference = Math.round(adjustedBankBalance - adjustedBookBalance);
  const isMatched = Math.abs(difference) <= 1;

  const bankMutations = useMemo(
    () =>
      client.bankMutations
        .filter((m) => m.bankAccountCode === activeBankCode)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [client.bankMutations, activeBankCode]
  );

  return (
    <div className="space-y-6">
      {/* Header Controls */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-4 no-print">
        <div className="flex flex-wrap items-center gap-4">
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">
              Akun Bank Direkonsiliasi
            </label>
            <select
              value={activeBankCode}
              onChange={(e) =>
                onUpdateReconciliation({ ...rec, bankAccountCode: e.target.value })
              }
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium bg-white focus:border-navy-700 focus:outline-none"
            >
              {bankAccounts.map((b) => (
                <option key={b.code} value={b.code}>
                  {b.code} · {b.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">
              Tanggal Cut-off Rekening Koran
            </label>
            <input
              type="date"
              value={rec.statementEndingDate}
              onChange={(e) =>
                onUpdateReconciliation({ ...rec, statementEndingDate: e.target.value })
              }
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-mono focus:border-navy-700 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {(rec.bookInterestIncome > 0 || rec.bookBankAdminFee > 0) && (
            <button
              type="button"
              onClick={() =>
                onCreateBankAdjustmentJournal({
                  bankAccountCode: activeBankCode,
                  date: rec.statementEndingDate || endDate,
                  interestIncome: rec.bookInterestIncome || 0,
                  bankAdminFee: rec.bookBankAdminFee || 0,
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-navy-800 hover:bg-navy-900 text-xs font-medium text-white whitespace-nowrap shrink-0"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>Posting Jurnal Jasa Giro & Admin Bank</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Cetak</span>
          </button>
        </div>
      </div>

      {/* Status Banner */}
      <div
        className={`rounded-xl border px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 ${
          isMatched
            ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
            : 'bg-amber-50/70 border-amber-200 text-amber-900'
        }`}
      >
        <div className="flex items-center gap-2.5 text-sm font-semibold">
          {isMatched ? (
            <>
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
              <span>Rekonsiliasi Bank Seimbang (Saldo Bank = Saldo Buku Disesuaikan)</span>
            </>
          ) : (
            <>
              <AlertCircle className="w-5 h-5 text-amber-700 shrink-0" />
              <span>Masih terdapat selisih rekonsiliasi sebesar {formatIDR(Math.abs(difference))}</span>
            </>
          )}
        </div>
        <div className="text-xs font-mono tabular-nums font-bold">
          Selisih: {formatIDR(difference)}
        </div>
      </div>

      {/* Side-by-Side Reconciliation Worksheet */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 print-sheet">
        {/* Left: Saldo Menurut Rekening Koran */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="border-b border-slate-200 pb-3">
            <h2 className="font-display text-sm font-bold text-slate-900">
              A. Saldo Menurut Rekening Koran Bank
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Input saldo akhir rekening koran dan pos yang belum tercatat oleh bank.
            </p>
          </div>

          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between gap-4">
              <label className="text-slate-700 font-medium">Saldo Akhir Rekening Koran</label>
              <input
                type="number"
                value={rec.statementEndingBalance || ''}
                onChange={(e) =>
                  onUpdateReconciliation({
                    ...rec,
                    statementEndingBalance: Number(e.target.value) || 0,
                  })
                }
                placeholder="0"
                className="w-48 rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-right focus:border-navy-700 focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-between gap-4">
              <label className="text-slate-700">(+) Setoran Dalam Perjalanan (Deposit in Transit)</label>
              <input
                type="number"
                min="0"
                value={rec.depositInTransit || ''}
                onChange={(e) =>
                  onUpdateReconciliation({
                    ...rec,
                    depositInTransit: Number(e.target.value) || 0,
                  })
                }
                placeholder="0"
                className="w-48 rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-right focus:border-navy-700 focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-between gap-4">
              <label className="text-slate-700">(-) Cek / Giro Beredar (Outstanding Checks)</label>
              <input
                type="number"
                min="0"
                value={rec.outstandingChecks || ''}
                onChange={(e) =>
                  onUpdateReconciliation({
                    ...rec,
                    outstandingChecks: Number(e.target.value) || 0,
                  })
                }
                placeholder="0"
                className="w-48 rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-right focus:border-navy-700 focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-between gap-4">
              <label className="text-slate-700">(+/-) Koreksi Kesalahan Bank</label>
              <input
                type="number"
                value={rec.bankErrorCorrection || ''}
                onChange={(e) =>
                  onUpdateReconciliation({
                    ...rec,
                    bankErrorCorrection: Number(e.target.value) || 0,
                  })
                }
                placeholder="0"
                className="w-48 rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-right focus:border-navy-700 focus:outline-none"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 flex items-center justify-between font-bold text-sm text-slate-900">
            <span>Saldo Bank Disesuaikan</span>
            <span className="font-mono tabular-nums text-navy-800">
              {formatIDR(adjustedBankBalance)}
            </span>
          </div>
        </div>

        {/* Right: Saldo Menurut Buku Perusahaan */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="border-b border-slate-200 pb-3">
            <h2 className="font-display text-sm font-bold text-slate-900">
              B. Saldo Menurut Buku Besar Perusahaan
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Saldo buku diambil otomatis dari jurnal akun {activeBankCode}.
            </p>
          </div>

          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between gap-4 py-1.5">
              <span className="text-slate-700 font-medium">
                Saldo Buku Besar ({activeBankCode})
              </span>
              <span className="font-mono font-bold text-sm text-slate-900 tabular-nums">
                {formatIDR(bookBalance)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-4">
              <label className="text-slate-700">(+) Pendapatan Bunga / Jasa Giro Belum Dijurnal</label>
              <input
                type="number"
                min="0"
                value={rec.bookInterestIncome || ''}
                onChange={(e) =>
                  onUpdateReconciliation({
                    ...rec,
                    bookInterestIncome: Number(e.target.value) || 0,
                  })
                }
                placeholder="0"
                className="w-48 rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-right focus:border-navy-700 focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-between gap-4">
              <label className="text-slate-700">(-) Biaya Administrasi / Pajak Bank Belum Dijurnal</label>
              <input
                type="number"
                min="0"
                value={rec.bookBankAdminFee || ''}
                onChange={(e) =>
                  onUpdateReconciliation({
                    ...rec,
                    bookBankAdminFee: Number(e.target.value) || 0,
                  })
                }
                placeholder="0"
                className="w-48 rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-right focus:border-navy-700 focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-between gap-4">
              <label className="text-slate-700">(+/-) Koreksi Pencatatan Buku Lainnya</label>
              <input
                type="number"
                value={rec.bookOtherCorrection || ''}
                onChange={(e) =>
                  onUpdateReconciliation({
                    ...rec,
                    bookOtherCorrection: Number(e.target.value) || 0,
                  })
                }
                placeholder="0"
                className="w-48 rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-right focus:border-navy-700 focus:outline-none"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 flex items-center justify-between font-bold text-sm text-slate-900">
            <span>Saldo Buku Disesuaikan</span>
            <span className="font-mono tabular-nums text-navy-800">
              {formatIDR(adjustedBookBalance)}
            </span>
          </div>
        </div>
      </div>

      {/* Checklist Mutasi Rekening */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden no-print">
        <div className="px-5 py-3.5 border-b border-slate-200">
          <h3 className="font-display text-sm font-bold text-slate-900">
            Checklist Pencocokan Mutasi Rekening ({bankMutations.length} transaksi)
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                <th className="py-2.5 px-4 w-16 text-center">Cocok</th>
                <th className="py-2.5 px-4">Tanggal</th>
                <th className="py-2.5 px-4">Referensi</th>
                <th className="py-2.5 px-4">Uraian Mutasi</th>
                <th className="py-2.5 px-4 text-right">Masuk (CR)</th>
                <th className="py-2.5 px-4 text-right">Keluar (DB)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {bankMutations.map((m) => (
                <tr key={m.id} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-4 text-center">
                    <input
                      type="checkbox"
                      checked={m.reconciled}
                      onChange={() => onToggleMutationReconciled(m.id)}
                      className="rounded border-slate-300 text-navy-800 cursor-pointer"
                    />
                  </td>
                  <td className="py-2.5 px-4 font-mono whitespace-nowrap">{formatDateID(m.date)}</td>
                  <td className="py-2.5 px-4 font-mono text-slate-600 whitespace-nowrap">{m.reference}</td>
                  <td className="py-2.5 px-4 text-slate-800">{m.description}</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-emerald-700">
                    {m.type === 'credit' ? formatIDR(m.amount) : '-'}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-red-700">
                    {m.type === 'debit' ? formatIDR(m.amount) : '-'}
                  </td>
                </tr>
              ))}
              {bankMutations.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    Belum ada mutasi rekening untuk dicocokkan. Tambahkan atau impor di menu Mutasi Rekening.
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
