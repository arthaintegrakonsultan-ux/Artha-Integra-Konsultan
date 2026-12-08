import React, { useMemo, useState } from 'react';
import { CheckCircle2, Download, Printer, AlertCircle } from 'lucide-react';
import { ClientCompany } from '../types/accounting';
import {
  computeBalanceSheet,
  computeGeneralLedger,
  computeIncomeStatement,
} from '../utils/accountingEngine';
import { BUSINESS_TYPE_LABELS, formatDateID, formatIDR } from '../utils/formatters';

interface ReportsViewProps {
  mode: 'laba-rugi' | 'neraca' | 'buku-besar';
  client: ClientCompany;
  startDate: string;
  endDate: string;
  onExportExcel: () => void;
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  mode,
  client,
  startDate,
  endDate,
  onExportExcel,
}) => {
  const [hideZeroRows, setHideZeroRows] = useState(true);
  const [selectedAccountCode, setSelectedAccountCode] = useState(
    client.accounts[0]?.code || '1-1100'
  );

  const income = useMemo(
    () => computeIncomeStatement(client, startDate, endDate),
    [client, startDate, endDate]
  );
  const balance = useMemo(
    () => computeBalanceSheet(client, endDate),
    [client, endDate]
  );

  const selectedAccount =
    client.accounts.find((a) => a.code === selectedAccountCode) || client.accounts[0];

  const ledger = useMemo(() => {
    if (!selectedAccount) return null;
    return computeGeneralLedger(selectedAccount, client.journals, startDate, endDate);
  }, [selectedAccount, client.journals, startDate, endDate]);

  const filterNonZero = <T extends { amount: number }>(items: T[]) =>
    hideZeroRows ? items.filter((i) => Math.abs(i.amount) >= 1) : items;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex flex-wrap items-center gap-4">
          {mode !== 'buku-besar' ? (
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={hideZeroRows}
                onChange={(e) => setHideZeroRows(e.target.checked)}
                className="rounded border-slate-300 text-navy-800"
              />
              <span>Sembunyikan akun bersaldo Rp 0</span>
            </label>
          ) : (
            <div className="flex items-center gap-2">
              <label className="text-xs font-medium text-slate-600">Pilih Akun COA:</label>
              <select
                value={selectedAccount?.code || ''}
                onChange={(e) => setSelectedAccountCode(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium bg-white focus:border-navy-700 focus:outline-none"
              >
                {client.accounts.map((acc) => (
                  <option key={acc.code} value={acc.code}>
                    {acc.code} · {acc.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Cetak / PDF</span>
          </button>
          <button
            type="button"
            onClick={onExportExcel}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-navy-800 hover:bg-navy-900 text-xs font-medium text-white whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Ekspor Excel (.xlsx)</span>
          </button>
        </div>
      </div>

      {/* Printable Financial Sheet */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 lg:p-10 print-sheet">
        {/* Letterhead / Kop Laporan Keuangan PT */}
        <div className="border-b-2 border-navy-900 pb-4 mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-xs font-medium text-slate-500">
              {BUSINESS_TYPE_LABELS[client.businessType]} · NPWP {client.npwp}
            </div>
            <h2 className="font-display text-xl font-bold text-slate-900 mt-0.5">
              {client.name}
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">{client.address}</p>
          </div>
          <div className="text-right">
            <div className="font-display text-base font-bold text-slate-900">
              {mode === 'laba-rugi' && 'LAPORAN LABA RUGI'}
              {mode === 'neraca' && 'LAPORAN POSISI KEUANGAN (NERACA)'}
              {mode === 'buku-besar' && 'BUKU BESAR AKUNTANSI'}
            </div>
            <div className="text-xs text-slate-600 mt-0.5 font-mono">
              {mode === 'neraca'
                ? `Per Tanggal ${formatDateID(endDate)}`
                : `Periode ${formatDateID(startDate)} s/d ${formatDateID(endDate)}`}
            </div>
          </div>
        </div>

        {/* LABA RUGI */}
        {mode === 'laba-rugi' && (
          <div className="space-y-6 text-sm max-w-4xl">
            {/* Pendapatan */}
            <div>
              <h3 className="font-display text-xs font-bold text-slate-900 pb-2 border-b border-slate-200">
                PENDAPATAN USAHA
              </h3>
              <div className="divide-y divide-slate-100">
                {filterNonZero(income.revenues).map((r) => (
                  <div key={r.account.code} className="py-2 flex items-center justify-between gap-4">
                    <span className="text-slate-700">
                      <span className="font-mono text-xs text-slate-400 mr-2.5">{r.account.code}</span>
                      {r.account.name}
                    </span>
                    <span className="font-mono tabular-nums text-slate-900">{formatIDR(r.amount)}</span>
                  </div>
                ))}
                {filterNonZero(income.salesReturns).map((r) => (
                  <div key={r.account.code} className="py-2 flex items-center justify-between gap-4">
                    <span className="text-slate-700">
                      <span className="font-mono text-xs text-slate-400 mr-2.5">{r.account.code}</span>
                      {r.account.name}
                    </span>
                    <span className="font-mono tabular-nums text-red-700">{formatIDR(-r.amount)}</span>
                  </div>
                ))}
              </div>
              <div className="py-2.5 border-t border-slate-300 flex items-center justify-between font-semibold text-slate-900">
                <span>Pendapatan Bersih</span>
                <span className="font-mono tabular-nums">{formatIDR(income.netRevenue)}</span>
              </div>
            </div>

            {/* HPP / Beban Pokok */}
            <div>
              <h3 className="font-display text-xs font-bold text-slate-900 pb-2 border-b border-slate-200">
                {client.businessType === 'jasa'
                  ? 'BEBAN POKOK JASA'
                  : client.businessType === 'manufaktur'
                  ? 'HARGA POKOK PRODUKSI & PENJUALAN (HPP)'
                  : 'HARGA POKOK PENJUALAN (HPP)'}
              </h3>
              <div className="divide-y divide-slate-100">
                {filterNonZero(income.cogsItems).map((r) => (
                  <div key={r.account.code} className="py-2 flex items-center justify-between gap-4">
                    <span className="text-slate-700">
                      <span className="font-mono text-xs text-slate-400 mr-2.5">{r.account.code}</span>
                      {r.account.name}
                    </span>
                    <span className="font-mono tabular-nums text-slate-900">{formatIDR(r.amount)}</span>
                  </div>
                ))}
                {filterNonZero(income.cogsItems).length === 0 && (
                  <div className="py-2 text-xs text-slate-400">Tidak ada saldo HPP pada periode ini</div>
                )}
              </div>
              <div className="py-2.5 border-t border-slate-300 flex items-center justify-between font-semibold text-slate-900">
                <span>Total Beban Pokok / HPP</span>
                <span className="font-mono tabular-nums">{formatIDR(income.totalCogs)}</span>
              </div>
              <div className="py-2.5 px-3 bg-slate-50 rounded-lg flex items-center justify-between font-bold text-slate-900 mt-1">
                <span>LABA KOTOR</span>
                <span className="font-mono tabular-nums">{formatIDR(income.grossProfit)}</span>
              </div>
            </div>

            {/* Beban Operasional */}
            <div>
              <h3 className="font-display text-xs font-bold text-slate-900 pb-2 border-b border-slate-200">
                BEBAN OPERASIONAL
              </h3>
              <div className="divide-y divide-slate-100">
                {filterNonZero(income.operatingExpenses).map((r) => (
                  <div key={r.account.code} className="py-2 flex items-center justify-between gap-4">
                    <span className="text-slate-700">
                      <span className="font-mono text-xs text-slate-400 mr-2.5">{r.account.code}</span>
                      {r.account.name}
                    </span>
                    <span className="font-mono tabular-nums text-slate-900">{formatIDR(r.amount)}</span>
                  </div>
                ))}
                {filterNonZero(income.operatingExpenses).length === 0 && (
                  <div className="py-2 text-xs text-slate-400">Tidak ada beban operasional pada periode ini</div>
                )}
              </div>
              <div className="py-2.5 border-t border-slate-300 flex items-center justify-between font-semibold text-slate-900">
                <span>Total Beban Operasional</span>
                <span className="font-mono tabular-nums">{formatIDR(income.totalOperatingExpenses)}</span>
              </div>
              <div className="py-2.5 px-3 bg-slate-50 rounded-lg flex items-center justify-between font-bold text-slate-900 mt-1">
                <span>LABA OPERASIONAL</span>
                <span className="font-mono tabular-nums">{formatIDR(income.operatingProfit)}</span>
              </div>
            </div>

            {/* Pendapatan & Beban Lain-Lain */}
            <div>
              <h3 className="font-display text-xs font-bold text-slate-900 pb-2 border-b border-slate-200">
                PENDAPATAN & BEBAN LAIN-LAIN
              </h3>
              <div className="divide-y divide-slate-100">
                {filterNonZero(income.otherIncomes).map((r) => (
                  <div key={r.account.code} className="py-2 flex items-center justify-between gap-4">
                    <span className="text-slate-700">
                      <span className="font-mono text-xs text-slate-400 mr-2.5">{r.account.code}</span>
                      {r.account.name}
                    </span>
                    <span className="font-mono tabular-nums text-emerald-700">{formatIDR(r.amount)}</span>
                  </div>
                ))}
                {filterNonZero(income.otherExpenses).map((r) => (
                  <div key={r.account.code} className="py-2 flex items-center justify-between gap-4">
                    <span className="text-slate-700">
                      <span className="font-mono text-xs text-slate-400 mr-2.5">{r.account.code}</span>
                      {r.account.name}
                    </span>
                    <span className="font-mono tabular-nums text-red-700">{formatIDR(-r.amount)}</span>
                  </div>
                ))}
              </div>
              <div className="py-3.5 px-4 bg-navy-900 text-white rounded-lg flex items-center justify-between font-bold text-base mt-3">
                <span>LABA (RUGI) BERSIH SEBELUM PAJAK</span>
                <span className="font-mono tabular-nums">{formatIDR(income.profitBeforeTax)}</span>
              </div>
            </div>
          </div>
        )}

        {/* NERACA */}
        {mode === 'neraca' && (
          <div className="space-y-6">
            {/* Balance verification strip */}
            <div className="flex items-center justify-between px-4 py-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs">
              <span className="text-slate-600">
                Verifikasi Persamaan Akuntansi (Aset = Liabilitas + Ekuitas)
              </span>
              {balance.isBalanced ? (
                <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                  <CheckCircle2 className="w-4 h-4" />
                  Neraca Seimbang (Balance)
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 font-semibold text-red-700">
                  <AlertCircle className="w-4 h-4" />
                  Tidak Seimbang (Selisih {formatIDR(balance.difference)})
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 text-sm">
              {/* AKTIVA / ASET */}
              <div className="space-y-5">
                <div>
                  <h3 className="font-display text-xs font-bold text-slate-900 pb-2 border-b border-slate-200">
                    ASET LANCAR
                  </h3>
                  <div className="divide-y divide-slate-100">
                    {filterNonZero(balance.currentAssets).map((r) => (
                      <div key={r.account.code} className="py-2 flex items-center justify-between gap-4">
                        <span className="text-slate-700">
                          <span className="font-mono text-xs text-slate-400 mr-2">{r.account.code}</span>
                          {r.account.name}
                        </span>
                        <span className="font-mono tabular-nums text-slate-900">{formatIDR(r.amount)}</span>
                      </div>
                    ))}
                  </div>
                  <div className="py-2.5 border-t border-slate-300 flex items-center justify-between font-semibold text-slate-900">
                    <span>Total Aset Lancar</span>
                    <span className="font-mono tabular-nums">{formatIDR(balance.totalCurrentAssets)}</span>
                  </div>
                </div>

                <div>
                  <h3 className="font-display text-xs font-bold text-slate-900 pb-2 border-b border-slate-200">
                    ASET TIDAK LANCAR / ASET TETAP
                  </h3>
                  <div className="divide-y divide-slate-100">
                    {filterNonZero(balance.fixedAssets).map((r) => (
                      <div key={r.account.code} className="py-2 flex items-center justify-between gap-4">
                        <span className="text-slate-700">
                          <span className="font-mono text-xs text-slate-400 mr-2">{r.account.code}</span>
                          {r.account.name}
                        </span>
                        <span className="font-mono tabular-nums text-slate-900">{formatIDR(r.amount)}</span>
                      </div>
                    ))}
                    {filterNonZero(balance.accumulatedDepreciation).map((r) => (
                      <div key={r.account.code} className="py-2 flex items-center justify-between gap-4">
                        <span className="text-slate-700">
                          <span className="font-mono text-xs text-slate-400 mr-2">{r.account.code}</span>
                          {r.account.name}
                        </span>
                        <span className="font-mono tabular-nums text-red-700">{formatIDR(-r.amount)}</span>
                      </div>
                    ))}
                  </div>
                  <div className="py-2.5 border-t border-slate-300 flex items-center justify-between font-semibold text-slate-900">
                    <span>Nilai Buku Aset Tetap</span>
                    <span className="font-mono tabular-nums">{formatIDR(balance.totalFixedAssetsNet)}</span>
                  </div>
                </div>

                <div className="py-3 px-4 bg-navy-900 text-white rounded-lg flex items-center justify-between font-bold">
                  <span>TOTAL ASET</span>
                  <span className="font-mono tabular-nums">{formatIDR(balance.totalAssets)}</span>
                </div>
              </div>

              {/* PASIVA / LIABILITAS & EKUITAS */}
              <div className="space-y-5">
                <div>
                  <h3 className="font-display text-xs font-bold text-slate-900 pb-2 border-b border-slate-200">
                    LIABILITAS JANGKA PENDEK
                  </h3>
                  <div className="divide-y divide-slate-100">
                    {filterNonZero(balance.shortTermLiabilities).map((r) => (
                      <div key={r.account.code} className="py-2 flex items-center justify-between gap-4">
                        <span className="text-slate-700">
                          <span className="font-mono text-xs text-slate-400 mr-2">{r.account.code}</span>
                          {r.account.name}
                        </span>
                        <span className="font-mono tabular-nums text-slate-900">{formatIDR(r.amount)}</span>
                      </div>
                    ))}
                  </div>
                  <div className="py-2.5 border-t border-slate-300 flex items-center justify-between font-semibold text-slate-900">
                    <span>Total Liabilitas Jangka Pendek</span>
                    <span className="font-mono tabular-nums">{formatIDR(balance.totalShortTermLiabilities)}</span>
                  </div>
                </div>

                <div>
                  <h3 className="font-display text-xs font-bold text-slate-900 pb-2 border-b border-slate-200">
                    LIABILITAS JANGKA PANJANG
                  </h3>
                  <div className="divide-y divide-slate-100">
                    {filterNonZero(balance.longTermLiabilities).map((r) => (
                      <div key={r.account.code} className="py-2 flex items-center justify-between gap-4">
                        <span className="text-slate-700">
                          <span className="font-mono text-xs text-slate-400 mr-2">{r.account.code}</span>
                          {r.account.name}
                        </span>
                        <span className="font-mono tabular-nums text-slate-900">{formatIDR(r.amount)}</span>
                      </div>
                    ))}
                    {filterNonZero(balance.longTermLiabilities).length === 0 && (
                      <div className="py-2 text-xs text-slate-400">Tidak ada liabilitas jangka panjang</div>
                    )}
                  </div>
                  <div className="py-2.5 border-t border-slate-300 flex items-center justify-between font-semibold text-slate-900">
                    <span>Total Liabilitas</span>
                    <span className="font-mono tabular-nums">{formatIDR(balance.totalLiabilities)}</span>
                  </div>
                </div>

                <div>
                  <h3 className="font-display text-xs font-bold text-slate-900 pb-2 border-b border-slate-200">
                    EKUITAS
                  </h3>
                  <div className="divide-y divide-slate-100">
                    {filterNonZero(balance.equityAccounts).map((r) => (
                      <div key={r.account.code} className="py-2 flex items-center justify-between gap-4">
                        <span className="text-slate-700">
                          <span className="font-mono text-xs text-slate-400 mr-2">{r.account.code}</span>
                          {r.account.name}
                        </span>
                        <span className="font-mono tabular-nums text-slate-900">{formatIDR(r.amount)}</span>
                      </div>
                    ))}
                    <div className="py-2 flex items-center justify-between gap-4">
                      <span className="text-slate-700 font-medium">Laba (Rugi) Periode Berjalan</span>
                      <span className="font-mono tabular-nums text-slate-900">
                        {formatIDR(balance.currentPeriodNetIncome)}
                      </span>
                    </div>
                  </div>
                  <div className="py-2.5 border-t border-slate-300 flex items-center justify-between font-semibold text-slate-900">
                    <span>Total Ekuitas</span>
                    <span className="font-mono tabular-nums">{formatIDR(balance.totalEquity)}</span>
                  </div>
                </div>

                <div className="py-3 px-4 bg-navy-900 text-white rounded-lg flex items-center justify-between font-bold">
                  <span>TOTAL LIABILITAS & EKUITAS</span>
                  <span className="font-mono tabular-nums">{formatIDR(balance.totalLiabilitiesAndEquity)}</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* BUKU BESAR */}
        {mode === 'buku-besar' && selectedAccount && ledger && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4 bg-slate-50 border border-slate-200 rounded-lg p-4 text-xs">
              <div>
                <div className="text-slate-500">Akun Dipilih</div>
                <div className="text-sm font-bold text-slate-900 mt-0.5">
                  {selectedAccount.code} · {selectedAccount.name}
                </div>
                <div className="text-slate-500 mt-0.5">
                  Saldo Normal: {selectedAccount.normalBalance === 'debit' ? 'Debit' : 'Kredit'}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-6 font-mono tabular-nums">
                <div>
                  <div className="text-slate-500 font-sans">Saldo Awal</div>
                  <div className="font-semibold text-slate-900 mt-0.5">{formatIDR(ledger.openingBalance)}</div>
                </div>
                <div>
                  <div className="text-slate-500 font-sans">Total Debit</div>
                  <div className="font-semibold text-slate-900 mt-0.5">{formatIDR(ledger.totalDebit)}</div>
                </div>
                <div>
                  <div className="text-slate-500 font-sans">Total Kredit</div>
                  <div className="font-semibold text-slate-900 mt-0.5">{formatIDR(ledger.totalCredit)}</div>
                </div>
                <div>
                  <div className="text-slate-500 font-sans">Saldo Akhir</div>
                  <div className="font-bold text-navy-800 text-sm mt-0.5">{formatIDR(ledger.endingBalance)}</div>
                </div>
              </div>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                    <th className="py-2.5 px-4">Tanggal</th>
                    <th className="py-2.5 px-4">No. Referensi</th>
                    <th className="py-2.5 px-4">Keterangan</th>
                    <th className="py-2.5 px-4 text-right">Debit</th>
                    <th className="py-2.5 px-4 text-right">Kredit</th>
                    <th className="py-2.5 px-4 text-right">Saldo Berjalan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr className="bg-slate-50/50 font-medium">
                    <td className="py-2.5 px-4 font-mono">{formatDateID(startDate)}</td>
                    <td className="py-2.5 px-4 font-mono">-</td>
                    <td className="py-2.5 px-4 text-slate-600">Saldo Awal Periode</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">-</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">-</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold">
                      {formatIDR(ledger.openingBalance)}
                    </td>
                  </tr>
                  {ledger.entries.map((row, idx) => (
                    <tr key={`${row.journalId}_${idx}`} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4 font-mono whitespace-nowrap">{formatDateID(row.date)}</td>
                      <td className="py-2.5 px-4 font-mono font-medium whitespace-nowrap">{row.refNumber}</td>
                      <td className="py-2.5 px-4 text-slate-700">{row.description}</td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                        {row.debit > 0 ? formatIDR(row.debit) : '-'}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                        {row.credit > 0 ? formatIDR(row.credit) : '-'}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap">
                        {formatIDR(row.runningBalance)}
                      </td>
                    </tr>
                  ))}
                  {ledger.entries.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-500">
                        Tidak ada mutasi jurnal pada akun ini dalam periode yang dipilih.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Signature Footer on Reports */}
        <div className="mt-12 pt-6 border-t border-slate-200 grid grid-cols-2 gap-8 text-xs text-slate-600">
          <div>
            <div>Disusun Oleh,</div>
            <div className="font-semibold text-slate-900 mt-1">Konsultan Keuangan</div>
            <div className="mt-14 font-semibold text-slate-900 underline underline-offset-4">
              {client.consultantName}
            </div>
          </div>
          <div className="text-right">
            <div>Disetujui Oleh,</div>
            <div className="font-semibold text-slate-900 mt-1">{client.name}</div>
            <div className="mt-14 font-semibold text-slate-900 underline underline-offset-4">
              {client.directorName}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
