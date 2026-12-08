import React from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  Calculator,
  CheckCircle2,
  FileSpreadsheet,
  Landmark,
  Receipt,
  Scale,
  ShoppingCart,
  TrendingUp,
  AlertCircle,
} from 'lucide-react';
import { ActivePage, ClientCompany } from '../types/accounting';
import {
  computeAccountBalances,
  computeBalanceSheet,
  computeIncomeStatement,
  computePphBadan,
} from '../utils/accountingEngine';
import { BUSINESS_TYPE_LABELS, formatCompactIDR, formatDateID, formatIDR } from '../utils/formatters';

interface DashboardViewProps {
  client: ClientCompany;
  startDate: string;
  endDate: string;
  onNavigate: (page: ActivePage) => void;
  onOpenClientModal: () => void;
  onTogglePkp: () => void;
  onOpenAiModal: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  client,
  startDate,
  endDate,
  onNavigate,
  onOpenClientModal,
  onTogglePkp,
  onOpenAiModal,
}) => {
  const income = computeIncomeStatement(client, startDate, endDate);
  const balance = computeBalanceSheet(client, endDate);
  const pph = computePphBadan(client, income, startDate, endDate);
  const accountBalances = computeAccountBalances(client.accounts, client.journals, undefined, endDate);

  const totalCashAndBank = accountBalances
    .filter((r) => r.account.code.startsWith('1-11') || r.account.code.startsWith('1-12'))
    .reduce((sum, r) => sum + r.endingBalance, 0);

  const unpostedMutations = client.bankMutations.filter((m) => !m.postedJournalId).length;
  const recentJournals = [...client.journals]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 6);

  const quickShortcuts: {
    id: ActivePage;
    title: string;
    desc: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'penjualan', title: 'Penjualan & Piutang', desc: 'Invoice, PPN, Pelunasan', icon: TrendingUp },
    { id: 'pembelian', title: 'Pembelian & Utang', desc: 'Stok, Bahan, Bayar Utang', icon: ShoppingCart },
    { id: 'biaya', title: 'Biaya & Beban', desc: 'Gaji, Sewa, Operasional', icon: Receipt },
    { id: 'persediaan', title: 'Stok & Produksi', desc: 'Kartu Stok, WIP, HPP', icon: FileSpreadsheet },
    { id: 'mutasi', title: 'Mutasi Rekening', desc: `${unpostedMutations} mutasi belum di-post`, icon: ArrowLeftRight },
    { id: 'aset-tetap', title: 'Aset & Penyusutan', desc: 'Komersial vs Fiskal', icon: Scale },
    { id: 'pph-badan', title: 'PPh Badan', desc: 'Koreksi Fiskal & PPh 29', icon: Calculator },
    { id: 'rekonsiliasi', title: 'Rekonsiliasi Bank', desc: 'Cocokkan Rekening Koran', icon: Landmark },
  ];

  return (
    <div className="space-y-6">
      {/* Header Summary Strip */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="font-medium text-navy-800">{BUSINESS_TYPE_LABELS[client.businessType]}</span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={onTogglePkp}
              title="Klik untuk ganti antara PKP (PPN 11%) dan Non-PKP"
              className={`px-2 py-0.5 rounded border text-[11px] font-semibold transition-colors ${
                client.isPkp
                  ? 'border-gold-300 bg-gold-50 text-navy-900 hover:bg-gold-100'
                  : 'border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {client.isPkp ? 'Status: PKP (PPN 11%) — Ubah' : 'Status: Non-PKP — Ubah'}
            </button>
            <span aria-hidden="true">·</span>
            <span>NPWP {client.npwp}</span>
            <span aria-hidden="true">·</span>
            <span>Periode {formatDateID(startDate)} – {formatDateID(endDate)}</span>
          </div>
          <h2 className="font-display text-xl font-bold text-slate-900 mt-1">
            {client.name}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">{client.address}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenAiModal}
            className="px-3.5 py-2 rounded-lg border border-gold-400 bg-gold-50 hover:bg-gold-100 text-xs font-semibold text-navy-900 whitespace-nowrap shrink-0"
          >
            Tanya Asisten AI
          </button>
          <button
            type="button"
            onClick={onOpenClientModal}
            className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            Ganti / Edit PT Klien
          </button>
          <button
            type="button"
            onClick={() => onNavigate('neraca')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-navy-900 bg-navy-900 hover:bg-navy-950 text-xs font-medium text-white whitespace-nowrap shrink-0"
          >
            <Scale className="w-3.5 h-3.5 text-gold-300" />
            <span>Buka Neraca</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('laba-rugi')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-navy-800 hover:bg-navy-900 text-xs font-medium text-white whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Buka Laba Rugi</span>
          </button>
        </div>
      </div>

      {/* 4-Column KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Pendapatan Bersih</div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {formatCompactIDR(income.netRevenue)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
            {formatIDR(income.netRevenue)}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Laba Sebelum Pajak</div>
          <div
            className={`mt-2 font-mono text-2xl font-bold tabular-nums ${
              income.profitBeforeTax >= 0 ? 'text-emerald-700' : 'text-red-700'
            }`}
          >
            {formatCompactIDR(income.profitBeforeTax)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
            Margin{' '}
            {income.netRevenue > 0
              ? `${((income.profitBeforeTax / income.netRevenue) * 100).toFixed(1)}%`
              : '0,0%'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Total Kas & Bank</div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {formatCompactIDR(totalCashAndBank)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
            {formatIDR(totalCashAndBank)}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Estimasi PPh Badan Terutang</div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {formatCompactIDR(pph.taxBeforeCredits)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
            {pph.taxPayableOrOverpaid >= 0
              ? `Kurang Bayar ${formatCompactIDR(pph.taxPayableOrOverpaid)}`
              : `Lebih Bayar ${formatCompactIDR(Math.abs(pph.taxPayableOrOverpaid))}`}
          </div>
        </div>
      </div>

      {/* Main 2-Column Operational Area */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Quick Consultant Entry Shortcuts + Balance Integrity */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-sm font-bold text-slate-900">
                Akses Cepat Input Konsultan
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('import-export')}
                className="text-xs font-semibold text-navy-800 hover:underline"
              >
                Impor Excel / CSV
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {quickShortcuts.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onNavigate(item.id)}
                    className="flex items-start gap-3 p-3 rounded-lg border border-slate-200 hover:border-gold-400 hover:bg-gold-50/40 text-left transition-colors group"
                  >
                    <div className="p-2 rounded-md bg-navy-50 text-navy-800 group-hover:bg-navy-800 group-hover:text-gold-300 transition-colors shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 truncate">
                        {item.title}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate mt-0.5">
                        {item.desc}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Balance Sheet Check */}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display text-sm font-bold text-slate-900">
                Posisi Neraca Per {formatDateID(endDate)}
              </h3>
              {balance.isBalanced ? (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                  <CheckCircle2 className="w-4 h-4" />
                  Seimbang
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-red-700">
                  <AlertCircle className="w-4 h-4" />
                  Selisih {formatIDR(balance.difference)}
                </span>
              )}
            </div>

            <div className="divide-y divide-slate-100 text-sm">
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-slate-600">Total Aset (Lancar + Tetap Neto)</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {formatIDR(balance.totalAssets)}
                </span>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-slate-600">Total Liabilitas</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {formatIDR(balance.totalLiabilities)}
                </span>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-slate-600">Total Ekuitas (termasuk Laba Berjalan)</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {formatIDR(balance.totalEquity)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Recent Accounting Journals */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900">
                Aktivitas Jurnal Terbaru
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Menampilkan {recentJournals.length} dari {client.journals.length} total entri jurnal
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('jurnal')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-navy-800 hover:underline"
            >
              <span>Lihat Semua Jurnal</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {recentJournals.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm font-medium text-slate-700">
                Belum ada transaksi tercatat pada {client.name}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Mulai catat Penjualan, Pembelian, Biaya, atau Impor data Excel / Mutasi Rekening.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('penjualan')}
                className="mt-4 px-4 py-2 rounded-lg bg-navy-800 text-xs font-medium text-white hover:bg-navy-900"
              >
                Input Transaksi Pertama
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                    <th className="py-2.5 px-4">Tanggal</th>
                    <th className="py-2.5 px-4">Referensi</th>
                    <th className="py-2.5 px-4">Uraian Transaksi</th>
                    <th className="py-2.5 px-4 text-right">Nilai Jurnal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {recentJournals.map((j) => {
                    const totalDebit = j.lines.reduce((s, l) => s + l.debit, 0);
                    return (
                      <tr key={j.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-mono text-slate-600 whitespace-nowrap">
                          {formatDateID(j.date)}
                        </td>
                        <td className="py-3 px-4 font-mono font-medium text-slate-800 whitespace-nowrap">
                          {j.refNumber}
                        </td>
                        <td className="py-3 px-4 text-slate-700 max-w-xs truncate">
                          {j.description}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {formatIDR(totalDebit)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
