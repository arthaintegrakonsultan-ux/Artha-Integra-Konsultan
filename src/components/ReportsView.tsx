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

      {/* Printable Financial Sheet (SAK EP) */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 lg:p-10 print-sheet">
        {/* Letterhead / Kop Laporan Keuangan PT */}
        <div className="border-b-2 border-navy-900 pb-4 mb-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            {client.logoDataUrl && (
              <img
                src={client.logoDataUrl}
                alt={`Logo ${client.name}`}
                referrerPolicy="no-referrer"
                className="h-14 w-auto max-w-[150px] object-contain shrink-0"
              />
            )}
            <div className="min-w-0">
              <div className="text-xs font-medium text-slate-500">
                {BUSINESS_TYPE_LABELS[client.businessType]} · {client.isPkp ? 'PKP' : 'Non-PKP'} · NPWP {client.npwp}
              </div>
              <h2 className="font-display text-xl font-bold text-slate-900 mt-0.5 uppercase tracking-tight">
                {client.name}
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">{client.address}</p>
            </div>
          </div>
          <div className="text-right">
            <div className="font-display text-base font-bold text-navy-900 uppercase tracking-tight">
              {mode === 'laba-rugi' && 'LAPORAN LABA RUGI'}
              {mode === 'neraca' && 'LAPORAN POSISI KEUANGAN'}
              {mode === 'buku-besar' && 'BUKU BESAR AKUNTANSI'}
            </div>
            <div className="text-xs text-slate-700 mt-0.5 font-mono font-medium">
              {mode === 'neraca'
                ? `Per ${formatDateID(endDate)}`
                : `Untuk Periode yang Berakhir ${formatDateID(endDate)}`}
            </div>
            {mode !== 'buku-besar' && (
              <div className="text-[11px] text-slate-500 mt-0.5 italic">
                Disusun sesuai SAK EP · (Dinyatakan dalam Rupiah penuh)
              </div>
            )}
          </div>
        </div>

        {/* LABA RUGI — FORMAT SAK EP */}
        {mode === 'laba-rugi' && (
          <div className="max-w-4xl mx-auto">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-[13px] text-slate-900">
                <thead>
                  <tr className="border-t-2 border-b-2 border-navy-900 bg-slate-50 text-xs font-bold uppercase text-slate-700">
                    <th className="py-2.5 px-3 text-left">Uraian / Pos Laba Rugi</th>
                    <th className="py-2.5 px-3 text-center w-20">Catatan</th>
                    <th className="py-2.5 px-3 text-right w-48">
                      {formatDateID(startDate)} – {formatDateID(endDate)}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {/* PENDAPATAN */}
                  <tr>
                    <td colSpan={3} className="pt-4 pb-1.5 px-3 font-display text-xs font-bold uppercase tracking-wide text-navy-900">
                      PENDAPATAN
                    </td>
                  </tr>
                  {filterNonZero(income.revenues).map((r) => (
                    <tr key={r.account.code} className="border-b border-slate-100 hover:bg-slate-50/70">
                      <td className="py-2 px-3 pl-6 text-slate-700">
                        <span className="font-mono text-[11px] text-slate-400 mr-2">{r.account.code}</span>
                        {r.account.name}
                      </td>
                      <td className="py-2 px-3 text-center font-mono text-xs text-slate-500">4a</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-900">
                        {formatIDR(r.amount)}
                      </td>
                    </tr>
                  ))}
                  {filterNonZero(income.salesReturns).map((r) => (
                    <tr key={r.account.code} className="border-b border-slate-100 hover:bg-slate-50/70">
                      <td className="py-2 px-3 pl-6 text-slate-700">
                        <span className="font-mono text-[11px] text-slate-400 mr-2">{r.account.code}</span>
                        {r.account.name}
                      </td>
                      <td className="py-2 px-3 text-center font-mono text-xs text-slate-500">4a</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-red-700">
                        {formatIDR(-r.amount)}
                      </td>
                    </tr>
                  ))}
                  <tr className="border-t border-slate-400 bg-slate-50/70 font-semibold">
                    <td className="py-2.5 px-3 text-slate-900">Pendapatan Neto</td>
                    <td className="py-2.5 px-3 text-center font-mono text-xs text-slate-500">4a</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900">
                      {formatIDR(income.netRevenue)}
                    </td>
                  </tr>

                  {/* BEBAN POKOK PENJUALAN */}
                  <tr>
                    <td colSpan={3} className="pt-5 pb-1.5 px-3 font-display text-xs font-bold uppercase tracking-wide text-navy-900">
                      {client.businessType === 'jasa'
                        ? 'BEBAN POKOK PENDAPATAN JASA'
                        : 'BEBAN POKOK PENJUALAN'}
                    </td>
                  </tr>
                  {filterNonZero(income.cogsItems).map((r) => (
                    <tr key={r.account.code} className="border-b border-slate-100 hover:bg-slate-50/70">
                      <td className="py-2 px-3 pl-6 text-slate-700">
                        <span className="font-mono text-[11px] text-slate-400 mr-2">{r.account.code}</span>
                        {r.account.name}
                      </td>
                      <td className="py-2 px-3 text-center font-mono text-xs text-slate-500">4b</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-red-700">
                        {formatIDR(-r.amount)}
                      </td>
                    </tr>
                  ))}
                  {filterNonZero(income.cogsItems).length === 0 && (
                    <tr>
                      <td colSpan={3} className="py-2 px-3 pl-6 text-xs text-slate-400 italic">
                        Tidak ada mutasi beban pokok pada periode ini
                      </td>
                    </tr>
                  )}
                  <tr className="border-t border-slate-400 font-semibold">
                    <td className="py-2 px-3 text-slate-900">Jumlah Beban Pokok Penjualan</td>
                    <td className="py-2 px-3 text-center font-mono text-xs text-slate-500">4b</td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums text-red-700">
                      {formatIDR(-income.totalCogs)}
                    </td>
                  </tr>
                  <tr className="border-t border-b border-slate-500 bg-slate-100/80 font-bold text-slate-950">
                    <td className="py-2.5 px-3">LABA BRUTO</td>
                    <td className="py-2.5 px-3" />
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {formatIDR(income.grossProfit)}
                    </td>
                  </tr>

                  {/* BEBAN USAHA */}
                  <tr>
                    <td colSpan={3} className="pt-5 pb-1.5 px-3 font-display text-xs font-bold uppercase tracking-wide text-navy-900">
                      BEBAN USAHA (OPERASIONAL)
                    </td>
                  </tr>
                  {filterNonZero(income.operatingExpenses).map((r) => (
                    <tr key={r.account.code} className="border-b border-slate-100 hover:bg-slate-50/70">
                      <td className="py-2 px-3 pl-6 text-slate-700">
                        <span className="font-mono text-[11px] text-slate-400 mr-2">{r.account.code}</span>
                        {r.account.name}
                      </td>
                      <td className="py-2 px-3 text-center font-mono text-xs text-slate-500">4c</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-red-700">
                        {formatIDR(-r.amount)}
                      </td>
                    </tr>
                  ))}
                  {filterNonZero(income.operatingExpenses).length === 0 && (
                    <tr>
                      <td colSpan={3} className="py-2 px-3 pl-6 text-xs text-slate-400 italic">
                        Tidak ada beban usaha pada periode ini
                      </td>
                    </tr>
                  )}
                  <tr className="border-t border-slate-400 font-semibold">
                    <td className="py-2 px-3 text-slate-900">Jumlah Beban Usaha</td>
                    <td className="py-2 px-3 text-center font-mono text-xs text-slate-500">4c</td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums text-red-700">
                      {formatIDR(-income.totalOperatingExpenses)}
                    </td>
                  </tr>
                  <tr className="border-t border-b border-slate-500 bg-slate-100/80 font-bold text-slate-950">
                    <td className="py-2.5 px-3">LABA USAHA</td>
                    <td className="py-2.5 px-3" />
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {formatIDR(income.operatingProfit)}
                    </td>
                  </tr>

                  {/* PENGHASILAN & BEBAN LAIN-LAIN */}
                  <tr>
                    <td colSpan={3} className="pt-5 pb-1.5 px-3 font-display text-xs font-bold uppercase tracking-wide text-navy-900">
                      PENGHASILAN (BEBAN) LAIN-LAIN
                    </td>
                  </tr>
                  {filterNonZero(income.otherIncomes).map((r) => (
                    <tr key={r.account.code} className="border-b border-slate-100 hover:bg-slate-50/70">
                      <td className="py-2 px-3 pl-6 text-slate-700">
                        <span className="font-mono text-[11px] text-slate-400 mr-2">{r.account.code}</span>
                        {r.account.name}
                      </td>
                      <td className="py-2 px-3 text-center font-mono text-xs text-slate-500">4d</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-emerald-700">
                        {formatIDR(r.amount)}
                      </td>
                    </tr>
                  ))}
                  {filterNonZero(income.otherExpenses).map((r) => (
                    <tr key={r.account.code} className="border-b border-slate-100 hover:bg-slate-50/70">
                      <td className="py-2 px-3 pl-6 text-slate-700">
                        <span className="font-mono text-[11px] text-slate-400 mr-2">{r.account.code}</span>
                        {r.account.name}
                      </td>
                      <td className="py-2 px-3 text-center font-mono text-xs text-slate-500">4d</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-red-700">
                        {formatIDR(-r.amount)}
                      </td>
                    </tr>
                  ))}
                  {filterNonZero(income.otherIncomes).length === 0 &&
                    filterNonZero(income.otherExpenses).length === 0 && (
                      <tr>
                        <td colSpan={3} className="py-2 px-3 pl-6 text-xs text-slate-400 italic">
                          Tidak ada penghasilan atau beban lain-lain
                        </td>
                      </tr>
                    )}

                  {/* GRAND TOTAL */}
                  <tr className="border-t-2 border-navy-900 border-b-4 border-double bg-navy-900 text-white font-bold text-sm">
                    <td className="py-3 px-3">LABA (RUGI) SEBELUM PAJAK PENGHASILAN</td>
                    <td className="py-3 px-3" />
                    <td className="py-3 px-3 text-right font-mono tabular-nums">
                      {formatIDR(income.profitBeforeTax)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* LAPORAN POSISI KEUANGAN (NERACA) — FORMAT SAK EP */}
        {mode === 'neraca' && (
          <div className="space-y-6">
            {/* Balance verification strip */}
            <div className="flex items-center justify-between px-4 py-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs no-print">
              <span className="text-slate-600">
                Verifikasi Persamaan Akuntansi SAK EP (Aset = Liabilitas + Ekuitas)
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

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
              {/* SISI ASET */}
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-[13px] text-slate-900">
                  <thead>
                    <tr className="border-t-2 border-b-2 border-navy-900 bg-slate-50 text-xs font-bold uppercase text-slate-700">
                      <th className="py-2.5 px-3 text-left">ASET</th>
                      <th className="py-2.5 px-2 text-center w-16">Catatan</th>
                      <th className="py-2.5 px-3 text-right w-40">{formatDateID(endDate)}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td colSpan={3} className="pt-3.5 pb-1 px-3 font-display text-xs font-bold uppercase text-navy-900">
                        ASET LANCAR
                      </td>
                    </tr>
                    {filterNonZero(balance.currentAssets).map((r) => (
                      <tr key={r.account.code} className="border-b border-slate-100 hover:bg-slate-50/70">
                        <td className="py-1.5 px-3 pl-5 text-slate-700">
                          <span className="font-mono text-[11px] text-slate-400 mr-1.5">{r.account.code}</span>
                          {r.account.name}
                        </td>
                        <td className="py-1.5 px-2 text-center font-mono text-[11px] text-slate-500">
                          {r.account.code.startsWith('1-13')
                            ? '3b'
                            : r.account.code.startsWith('1-14')
                            ? '3c'
                            : '3a'}
                        </td>
                        <td className="py-1.5 px-3 text-right font-mono tabular-nums text-slate-900">
                          {formatIDR(r.amount)}
                        </td>
                      </tr>
                    ))}
                    <tr className="border-t border-slate-400 bg-slate-50 font-semibold">
                      <td className="py-2 px-3 text-slate-900">Jumlah Aset Lancar</td>
                      <td className="py-2 px-2" />
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-900">
                        {formatIDR(balance.totalCurrentAssets)}
                      </td>
                    </tr>

                    <tr>
                      <td colSpan={3} className="pt-5 pb-1 px-3 font-display text-xs font-bold uppercase text-navy-900">
                        ASET TIDAK LANCAR
                      </td>
                    </tr>
                    {filterNonZero(balance.fixedAssets).map((r) => (
                      <tr key={r.account.code} className="border-b border-slate-100 hover:bg-slate-50/70">
                        <td className="py-1.5 px-3 pl-5 text-slate-700">
                          <span className="font-mono text-[11px] text-slate-400 mr-1.5">{r.account.code}</span>
                          {r.account.name}
                        </td>
                        <td className="py-1.5 px-2 text-center font-mono text-[11px] text-slate-500">3d</td>
                        <td className="py-1.5 px-3 text-right font-mono tabular-nums text-slate-900">
                          {formatIDR(r.amount)}
                        </td>
                      </tr>
                    ))}
                    {filterNonZero(balance.accumulatedDepreciation).map((r) => (
                      <tr key={r.account.code} className="border-b border-slate-100 hover:bg-slate-50/70">
                        <td className="py-1.5 px-3 pl-5 text-slate-700">
                          <span className="font-mono text-[11px] text-slate-400 mr-1.5">{r.account.code}</span>
                          {r.account.name}
                        </td>
                        <td className="py-1.5 px-2 text-center font-mono text-[11px] text-slate-500">3d</td>
                        <td className="py-1.5 px-3 text-right font-mono tabular-nums text-red-700">
                          {formatIDR(-r.amount)}
                        </td>
                      </tr>
                    ))}
                    <tr className="border-t border-slate-400 bg-slate-50 font-semibold">
                      <td className="py-2 px-3 text-slate-900">Jumlah Aset Tidak Lancar (Neto)</td>
                      <td className="py-2 px-2 text-center font-mono text-[11px] text-slate-500">3d</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-900">
                        {formatIDR(balance.totalFixedAssetsNet)}
                      </td>
                    </tr>

                    <tr className="border-t-2 border-navy-900 border-b-4 border-double bg-navy-900 text-white font-bold">
                      <td className="py-3 px-3">JUMLAH ASET</td>
                      <td className="py-3 px-2" />
                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        {formatIDR(balance.totalAssets)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* SISI LIABILITAS DAN EKUITAS */}
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-[13px] text-slate-900">
                  <thead>
                    <tr className="border-t-2 border-b-2 border-navy-900 bg-slate-50 text-xs font-bold uppercase text-slate-700">
                      <th className="py-2.5 px-3 text-left">LIABILITAS DAN EKUITAS</th>
                      <th className="py-2.5 px-2 text-center w-16">Catatan</th>
                      <th className="py-2.5 px-3 text-right w-40">{formatDateID(endDate)}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td colSpan={3} className="pt-3.5 pb-1 px-3 font-display text-xs font-bold uppercase text-navy-900">
                        LIABILITAS JANGKA PENDEK
                      </td>
                    </tr>
                    {filterNonZero(balance.shortTermLiabilities).map((r) => (
                      <tr key={r.account.code} className="border-b border-slate-100 hover:bg-slate-50/70">
                        <td className="py-1.5 px-3 pl-5 text-slate-700">
                          <span className="font-mono text-[11px] text-slate-400 mr-1.5">{r.account.code}</span>
                          {r.account.name}
                        </td>
                        <td className="py-1.5 px-2 text-center font-mono text-[11px] text-slate-500">3e</td>
                        <td className="py-1.5 px-3 text-right font-mono tabular-nums text-slate-900">
                          {formatIDR(r.amount)}
                        </td>
                      </tr>
                    ))}
                    <tr className="border-t border-slate-400 bg-slate-50 font-semibold">
                      <td className="py-2 px-3 text-slate-900">Jumlah Liabilitas Jangka Pendek</td>
                      <td className="py-2 px-2" />
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-900">
                        {formatIDR(balance.totalShortTermLiabilities)}
                      </td>
                    </tr>

                    <tr>
                      <td colSpan={3} className="pt-5 pb-1 px-3 font-display text-xs font-bold uppercase text-navy-900">
                        LIABILITAS JANGKA PANJANG
                      </td>
                    </tr>
                    {filterNonZero(balance.longTermLiabilities).map((r) => (
                      <tr key={r.account.code} className="border-b border-slate-100 hover:bg-slate-50/70">
                        <td className="py-1.5 px-3 pl-5 text-slate-700">
                          <span className="font-mono text-[11px] text-slate-400 mr-1.5">{r.account.code}</span>
                          {r.account.name}
                        </td>
                        <td className="py-1.5 px-2 text-center font-mono text-[11px] text-slate-500">3e</td>
                        <td className="py-1.5 px-3 text-right font-mono tabular-nums text-slate-900">
                          {formatIDR(r.amount)}
                        </td>
                      </tr>
                    ))}
                    {filterNonZero(balance.longTermLiabilities).length === 0 && (
                      <tr>
                        <td colSpan={3} className="py-1.5 px-3 pl-5 text-xs text-slate-400 italic">
                          Tidak ada liabilitas jangka panjang
                        </td>
                      </tr>
                    )}
                    <tr className="border-t border-slate-400 bg-slate-50 font-semibold">
                      <td className="py-2 px-3 text-slate-900">Jumlah Liabilitas</td>
                      <td className="py-2 px-2" />
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-900">
                        {formatIDR(balance.totalLiabilities)}
                      </td>
                    </tr>

                    <tr>
                      <td colSpan={3} className="pt-5 pb-1 px-3 font-display text-xs font-bold uppercase text-navy-900">
                        EKUITAS
                      </td>
                    </tr>
                    {filterNonZero(balance.equityAccounts).map((r) => (
                      <tr key={r.account.code} className="border-b border-slate-100 hover:bg-slate-50/70">
                        <td className="py-1.5 px-3 pl-5 text-slate-700">
                          <span className="font-mono text-[11px] text-slate-400 mr-1.5">{r.account.code}</span>
                          {r.account.name}
                        </td>
                        <td className="py-1.5 px-2 text-center font-mono text-[11px] text-slate-500">3f</td>
                        <td className="py-1.5 px-3 text-right font-mono tabular-nums text-slate-900">
                          {formatIDR(r.amount)}
                        </td>
                      </tr>
                    ))}
                    <tr className="border-b border-slate-100 hover:bg-slate-50/70">
                      <td className="py-1.5 px-3 pl-5 text-slate-800 font-medium">
                        Saldo Laba — Tahun Berjalan
                      </td>
                      <td className="py-1.5 px-2 text-center font-mono text-[11px] text-slate-500">3f</td>
                      <td className="py-1.5 px-3 text-right font-mono tabular-nums text-slate-900">
                        {formatIDR(balance.currentPeriodNetIncome)}
                      </td>
                    </tr>
                    <tr className="border-t border-slate-400 bg-slate-50 font-semibold">
                      <td className="py-2 px-3 text-slate-900">Jumlah Ekuitas</td>
                      <td className="py-2 px-2" />
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-900">
                        {formatIDR(balance.totalEquity)}
                      </td>
                    </tr>

                    <tr className="border-t-2 border-navy-900 border-b-4 border-double bg-navy-900 text-white font-bold">
                      <td className="py-3 px-3">JUMLAH LIABILITAS DAN EKUITAS</td>
                      <td className="py-3 px-2" />
                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        {formatIDR(balance.totalLiabilitiesAndEquity)}
                      </td>
                    </tr>
                  </tbody>
                </table>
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
