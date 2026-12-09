import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  Calculator,
  FileSpreadsheet,
  Landmark,
  Receipt,
  Scale,
  ShoppingCart,
  TrendingUp,
  Users,
} from 'lucide-react';
import { ActivePage, ClientCompany } from '../types/accounting';
import {
  computeAccountBalances,
  computeBalanceSheet,
  computeIncomeStatement,
  computePphBadan,
} from '../utils/accountingEngine';
import {
  BUSINESS_TYPE_LABELS,
  formatCompactIDR,
  formatDateID,
  formatIDR,
} from '../utils/formatters';

interface DashboardViewProps {
  client: ClientCompany;
  startDate: string;
  endDate: string;
  onNavigate: (page: ActivePage) => void;
  onOpenClientModal: () => void;
  onTogglePkp: () => void;
}

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

type ChartMode = 'bulanan' | 'komposisi';

export const DashboardView: React.FC<DashboardViewProps> = ({
  client,
  startDate,
  endDate,
  onNavigate,
  onOpenClientModal,
  onTogglePkp,
}) => {
  const [chartMode, setChartMode] = useState<ChartMode>('bulanan');
  const [hoveredMonthIdx, setHoveredMonthIdx] = useState<number | null>(null);

  const income = useMemo(
    () => computeIncomeStatement(client, startDate, endDate),
    [client, startDate, endDate]
  );
  const balance = useMemo(
    () => computeBalanceSheet(client, endDate),
    [client, endDate]
  );
  const pph = useMemo(
    () => computePphBadan(client, income, startDate, endDate),
    [client, income, startDate, endDate]
  );
  const accountBalances = useMemo(
    () => computeAccountBalances(client.accounts, client.journals, undefined, endDate),
    [client.accounts, client.journals, endDate]
  );

  const totalCashAndBank = useMemo(
    () =>
      accountBalances
        .filter((r) => r.account.code.startsWith('1-11') || r.account.code.startsWith('1-12'))
        .reduce((sum, r) => sum + r.endingBalance, 0),
    [accountBalances]
  );

  const totalOpenAr = useMemo(
    () =>
      client.sales.reduce((sum, s) => sum + Math.max(0, s.total - (s.paidAmount || 0)), 0),
    [client.sales]
  );

  const totalPayrollPph21 = useMemo(
    () => (client.payrollEntries || []).reduce((sum, r) => sum + r.pph21Amount, 0),
    [client.payrollEntries]
  );

  const unpostedMutations = client.bankMutations.filter((m) => !m.postedJournalId).length;
  const recentJournals = useMemo(
    () => [...client.journals].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6),
    [client.journals]
  );

  // Bank & Cash Inflow vs Outflow analytics (from period operational journals + per-account balances)
  const bankCashSummary = useMemo(() => {
    const bankAccs = client.accounts.filter(
      (a) => a.isBankAccount || a.code.startsWith('1-11') || a.code.startsWith('1-12')
    );
    const bankCodeSet = new Set(bankAccs.map((a) => a.code));
    const flowByAcc = new Map<string, { inflow: number; outflow: number }>();

    for (const acc of bankAccs) {
      flowByAcc.set(acc.code, { inflow: 0, outflow: 0 });
    }

    for (const j of client.journals) {
      if (j.sourceType === 'opening' || j.sourceType === 'closing') continue;
      if (startDate && j.date < startDate) continue;
      if (endDate && j.date > endDate) continue;

      for (const l of j.lines) {
        if (!bankCodeSet.has(l.accountCode)) continue;
        const curr = flowByAcc.get(l.accountCode) || { inflow: 0, outflow: 0 };
        curr.inflow += l.debit;
        curr.outflow += l.credit;
        flowByAcc.set(l.accountCode, curr);
      }
    }

    const balMap = new Map(accountBalances.map((r) => [r.account.code, r.endingBalance]));
    const rows = bankAccs
      .map((acc) => {
        const f = flowByAcc.get(acc.code) || { inflow: 0, outflow: 0 };
        return {
          account: acc,
          inflow: f.inflow,
          outflow: f.outflow,
          net: f.inflow - f.outflow,
          endingBalance: balMap.get(acc.code) || 0,
        };
      })
      .filter((r) => r.inflow > 0 || r.outflow > 0 || r.endingBalance !== 0);

    const totalInflow = rows.reduce((s, r) => s + r.inflow, 0);
    const totalOutflow = rows.reduce((s, r) => s + r.outflow, 0);
    const netFlow = totalInflow - totalOutflow;
    const maxVolume = Math.max(1, ...rows.map((r) => Math.max(r.inflow, r.outflow)));

    const mutInflow = client.bankMutations
      .filter((m) => m.type === 'credit')
      .reduce((s, m) => s + m.amount, 0);
    const mutOutflow = client.bankMutations
      .filter((m) => m.type === 'debit')
      .reduce((s, m) => s + m.amount, 0);

    return {
      rows,
      totalInflow,
      totalOutflow,
      netFlow,
      maxVolume,
      mutInflow,
      mutOutflow,
    };
  }, [client.accounts, client.journals, client.bankMutations, accountBalances, startDate, endDate]);

  // Build 12-month Revenue, Expense (COGS+Opex), and Net Profit dataset from journals
  const monthlySeries = useMemo(() => {
    const yearPrefix = (endDate || client.fiscalYear || '2026').slice(0, 4);
    const accMap = new Map(client.accounts.map((a) => [a.code, a]));

    const buckets = Array.from({ length: 12 }, (_, idx) => ({
      idx,
      label: MONTH_SHORT[idx],
      monthKey: `${yearPrefix}-${String(idx + 1).padStart(2, '0')}`,
      revenue: 0,
      expense: 0,
      netProfit: 0,
    }));

    for (const j of client.journals) {
      if (j.sourceType === 'closing' || j.sourceType === 'opening') continue;
      if (!j.date.startsWith(yearPrefix)) continue;
      const mIdx = Number(j.date.slice(5, 7)) - 1;
      if (mIdx < 0 || mIdx > 11) continue;

      for (const l of j.lines) {
        const acc = accMap.get(l.accountCode);
        if (!acc) continue;
        if (acc.category === 'pendapatan' || acc.category === 'pendapatan_lain') {
          buckets[mIdx].revenue += l.credit - l.debit;
        } else if (acc.category === 'retur_penjualan') {
          buckets[mIdx].revenue -= l.debit - l.credit;
        } else if (
          acc.category === 'hpp_produksi' ||
          acc.category === 'beban_operasional' ||
          acc.category === 'beban_lain'
        ) {
          buckets[mIdx].expense += l.debit - l.credit;
        }
      }
    }

    buckets.forEach((b) => {
      b.netProfit = b.revenue - b.expense;
    });

    return buckets;
  }, [client.accounts, client.journals, client.fiscalYear, endDate]);

  const maxMonthlyBar = useMemo(
    () =>
      Math.max(
        1,
        ...monthlySeries.map((b) => Math.max(b.revenue, b.expense, Math.abs(b.netProfit)))
      ),
    [monthlySeries]
  );

  const activeHoverMonth = useMemo(() => {
    if (hoveredMonthIdx !== null) return monthlySeries[hoveredMonthIdx];
    const nonEmpty = [...monthlySeries].reverse().find((b) => b.revenue !== 0 || b.expense !== 0);
    return nonEmpty || monthlySeries[0];
  }, [hoveredMonthIdx, monthlySeries]);

  const grossMarginPct =
    income.netRevenue > 0 ? (income.grossProfit / income.netRevenue) * 100 : 0;
  const netMarginPct =
    income.netRevenue > 0 ? (income.profitBeforeTax / income.netRevenue) * 100 : 0;

  const quickShortcuts: {
    id: ActivePage;
    title: string;
    desc: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'penjualan', title: 'Penjualan & Piutang', desc: 'Invoice, PPN, Pelunasan', icon: TrendingUp },
    { id: 'pembelian', title: 'Pembelian & Utang', desc: 'Stok, Bahan, Bayar Utang', icon: ShoppingCart },
    { id: 'biaya', title: 'Biaya & Beban', desc: 'Gaji, Sewa, Operasional', icon: Receipt },
    { id: 'persediaan', title: 'Stok & Opname', desc: 'Kartu Stok, Opname, HPP', icon: FileSpreadsheet },
    { id: 'mutasi', title: 'Mutasi Rekening', desc: `${unpostedMutations} mutasi belum di-post`, icon: ArrowLeftRight },
    { id: 'pph-21', title: 'Gaji & SPT PPh 21', desc: 'Hitung TER & 1721-A1', icon: Users },
    { id: 'pph-badan', title: 'PPh Badan (SPT 1771)', desc: 'Koreksi Fiskal & PPh 25', icon: Calculator },
    { id: 'rekonsiliasi', title: 'Rekonsiliasi Bank', desc: 'Cocokkan Rekening Koran', icon: Landmark },
  ];

  // SVG Profit Gauge Arc (0 to 100%)
  const clampedMargin = Math.max(0, Math.min(100, netMarginPct));
  const gaugeCirc = Math.PI * 40;
  const gaugeDash = (clampedMargin / 100) * gaugeCirc;

  const totalBankVolume = Math.max(1, bankCashSummary.totalInflow + bankCashSummary.totalOutflow);
  const inflowSharePct = (bankCashSummary.totalInflow / totalBankVolume) * 100;
  const outflowSharePct = (bankCashSummary.totalOutflow / totalBankVolume) * 100;

  return (
    <div className="space-y-6">
      {/* Executive Focal Banner */}
      <div className="bg-navy-950 text-white border border-navy-800 rounded-xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex items-start gap-4 min-w-0">
          {client.logoDataUrl && (
            <div className="bg-white rounded-lg p-2 border border-gold-300/60 shrink-0 hidden sm:flex items-center justify-center">
              <img
                src={client.logoDataUrl}
                alt={`Logo ${client.name}`}
                referrerPolicy="no-referrer"
                className="h-12 w-auto max-w-[110px] object-contain"
              />
            </div>
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-navy-200">
              <span className="font-semibold text-gold-300">
                {BUSINESS_TYPE_LABELS[client.businessType]}
              </span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={onTogglePkp}
                title="Klik untuk ganti antara PKP (PPN 11%) dan Non-PKP"
                className="underline decoration-dotted hover:text-white transition-colors"
              >
                {client.isPkp ? 'Status PKP (PPN 11%)' : 'Status Non-PKP'}
              </button>
              <span aria-hidden="true">·</span>
              <span className="font-mono">NPWP {client.npwp}</span>
              <span aria-hidden="true">·</span>
              <span>
                {formatDateID(startDate)} – {formatDateID(endDate)}
              </span>
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-white tracking-tight mt-1 truncate">
              {client.name}
            </h2>
            <p className="text-xs text-navy-200 mt-0.5 truncate">{client.address}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 shrink-0">
          {/* Semicircle Net Profit Margin Meter */}
          <div className="flex items-center gap-3 px-4 py-2.5 rounded-lg bg-navy-900 border border-navy-800">
            <svg viewBox="0 0 100 56" className="w-16 h-9 shrink-0" aria-hidden="true">
              <path
                d="M 10 50 A 40 40 0 0 1 90 50"
                fill="none"
                stroke="#1E293B"
                strokeWidth="9"
                strokeLinecap="round"
              />
              <path
                d="M 10 50 A 40 40 0 0 1 90 50"
                fill="none"
                stroke={netMarginPct >= 0 ? '#F59E0B' : '#EF4444'}
                strokeWidth="9"
                strokeLinecap="round"
                strokeDasharray={`${gaugeDash} ${gaugeCirc}`}
              />
            </svg>
            <div className="tabular-nums">
              <div className="text-[11px] text-navy-200">Margin Laba</div>
              <div className="font-mono text-base font-bold text-white">
                {netMarginPct.toFixed(1)}%
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('operasional')}
              className="px-3.5 py-2 rounded-lg bg-gold-500 hover:bg-gold-400 text-xs font-semibold text-navy-950 transition-colors whitespace-nowrap shrink-0"
            >
              Penjualan &amp; Stok
            </button>
            <button
              type="button"
              onClick={onOpenClientModal}
              className="px-3.5 py-2 rounded-lg border border-navy-700 bg-navy-900 hover:bg-navy-800 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0"
            >
              Kelola PT
            </button>
            <button
              type="button"
              onClick={() => onNavigate('neraca')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-navy-700 bg-navy-900 hover:bg-navy-800 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0"
            >
              <Scale className="w-3.5 h-3.5 text-gold-300" />
              <span>Neraca SAK EP</span>
            </button>
          </div>
        </div>
      </div>

      {/* 4-Column KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Pendapatan Bersih</span>
            <span className="font-mono text-navy-800 font-semibold">
              Laba Kotor {grossMarginPct.toFixed(1)}%
            </span>
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {formatCompactIDR(income.netRevenue)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
            {formatIDR(income.netRevenue)}
          </div>
          <div className="mt-3 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full bg-navy-800 rounded-full"
              style={{ width: `${Math.min(100, Math.max(6, grossMarginPct))}%` }}
            />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Laba Sebelum Pajak</span>
            <span
              className={`font-mono font-semibold ${
                income.profitBeforeTax >= 0 ? 'text-emerald-700' : 'text-red-700'
              }`}
            >
              {netMarginPct.toFixed(1)}%
            </span>
          </div>
          <div
            className={`mt-2 font-mono text-2xl font-bold tabular-nums ${
              income.profitBeforeTax >= 0 ? 'text-emerald-700' : 'text-red-700'
            }`}
          >
            {formatCompactIDR(income.profitBeforeTax)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
            {formatIDR(income.profitBeforeTax)}
          </div>
          <div className="mt-3 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
            <div
              className={`h-full rounded-full ${
                income.profitBeforeTax >= 0 ? 'bg-emerald-600' : 'bg-red-600'
              }`}
              style={{ width: `${Math.min(100, Math.max(8, Math.abs(netMarginPct) * 2))}%` }}
            />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Kas &amp; Bank</span>
            <span className="font-mono text-slate-600">
              AR {formatCompactIDR(totalOpenAr)}
            </span>
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {formatCompactIDR(totalCashAndBank)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
            {formatIDR(totalCashAndBank)}
          </div>
          <div className="mt-3 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full bg-gold-500 rounded-full"
              style={{
                width: `${Math.min(
                  100,
                  balance.totalAssets > 0
                    ? Math.max(8, (totalCashAndBank / balance.totalAssets) * 100)
                    : 8
                )}%`,
              }}
            />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Estimasi PPh Badan (SPT 1771)</span>
            <span className="font-mono text-amber-700 font-semibold">
              PPh 21: {formatCompactIDR(totalPayrollPph21)}
            </span>
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {formatCompactIDR(pph.taxBeforeCredits)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
            PPh 25/bln: {formatCompactIDR(pph.pph25MonthlyInstallment)}
          </div>
          <div className="mt-3 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full bg-amber-600 rounded-full"
              style={{
                width: `${Math.min(
                  100,
                  pph.fiscalNetIncome > 0
                    ? Math.max(10, pph.effectiveRatePercent * 3)
                    : 10
                )}%`,
              }}
            />
          </div>
        </div>
      </div>

      {/* Interactive Analytics Deck: Monthly Trend Chart + Bank Cash Inflow & Outflow */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left 8 Cols: Monthly Revenue vs Expense & Net Profit SVG Chart */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="font-display text-sm font-bold text-slate-900">
                  Grafik Kinerja Pendapatan, Beban &amp; Laba Tahun {client.fiscalYear}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Arahkan kursor ke batang grafik bulanan untuk melihat rincian performa buku besar.
                </p>
              </div>

              <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setChartMode('bulanan')}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    chartMode === 'bulanan'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Tren 12 Bulan
                </button>
                <button
                  type="button"
                  onClick={() => setChartMode('komposisi')}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    chartMode === 'komposisi'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Struktur Laba Rugi
                </button>
              </div>
            </div>

            {chartMode === 'bulanan' ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-2.5 rounded-lg bg-slate-50 border border-slate-200/80 mb-4 text-xs">
                  <div className="font-semibold text-navy-900">
                    Periode {activeHoverMonth.label} {client.fiscalYear}
                  </div>
                  <div className="flex flex-wrap items-center gap-5 font-mono tabular-nums">
                    <span className="text-navy-900">
                      Pendapatan: <strong>{formatIDR(activeHoverMonth.revenue)}</strong>
                    </span>
                    <span className="text-amber-700">
                      HPP &amp; Beban: <strong>{formatIDR(activeHoverMonth.expense)}</strong>
                    </span>
                    <span
                      className={
                        activeHoverMonth.netProfit >= 0
                          ? 'text-emerald-700 font-bold'
                          : 'text-red-700 font-bold'
                      }
                    >
                      Laba/(Rugi): {formatIDR(activeHoverMonth.netProfit)}
                    </span>
                  </div>
                </div>

                <div className="w-full overflow-x-auto">
                  <svg
                    viewBox="0 0 720 235"
                    className="w-full min-w-[540px] h-56 select-none"
                    role="img"
                    aria-label="Grafik Pendapatan dan Beban Bulanan"
                  >
                    {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                      const y = 190 - ratio * 160;
                      const val = Math.round(maxMonthlyBar * ratio);
                      return (
                        <g key={ratio}>
                          <line
                            x1="56"
                            y1={y}
                            x2="704"
                            y2={y}
                            stroke="#E2E8F0"
                            strokeDasharray={ratio === 0 ? undefined : '3 3'}
                          />
                          <text
                            x="50"
                            y={y + 4}
                            textAnchor="end"
                            className="fill-slate-400 text-[10px] font-mono"
                          >
                            {val === 0 ? '0' : formatCompactIDR(val).replace('Rp ', '')}
                          </text>
                        </g>
                      );
                    })}

                    <polyline
                      fill="none"
                      stroke="#059669"
                      strokeWidth="2.5"
                      points={monthlySeries
                        .map((b, i) => {
                          const x = 84 + i * 54;
                          const norm = Math.max(0, b.netProfit) / maxMonthlyBar;
                          const y = 190 - norm * 160;
                          return `${x},${y}`;
                        })
                        .join(' ')}
                    />

                    {monthlySeries.map((b, i) => {
                      const groupX = 66 + i * 54;
                      const revH = Math.max(2, (Math.max(0, b.revenue) / maxMonthlyBar) * 160);
                      const expH = Math.max(2, (Math.max(0, b.expense) / maxMonthlyBar) * 160);
                      const isActive = activeHoverMonth.idx === i;
                      const profitY = 190 - (Math.max(0, b.netProfit) / maxMonthlyBar) * 160;

                      return (
                        <g
                          key={b.monthKey}
                          onMouseEnter={() => setHoveredMonthIdx(i)}
                          onClick={() => setHoveredMonthIdx(i)}
                          className="cursor-pointer"
                        >
                          <rect
                            x={groupX - 4}
                            y="20"
                            width="44"
                            height="195"
                            rx="4"
                            fill={isActive ? '#F8FAFC' : 'transparent'}
                          />
                          <rect
                            x={groupX}
                            y={190 - revH}
                            width="16"
                            height={revH}
                            rx="3"
                            fill={isActive ? '#1E3A8A' : '#334155'}
                          />
                          <rect
                            x={groupX + 20}
                            y={190 - expH}
                            width="16"
                            height={expH}
                            rx="3"
                            fill={isActive ? '#D97706' : '#F59E0B'}
                          />
                          <circle
                            cx={groupX + 18}
                            cy={profitY}
                            r={isActive ? 4.5 : 3}
                            fill="#059669"
                            stroke="#FFFFFF"
                            strokeWidth="1.5"
                          />
                          <text
                            x={groupX + 18}
                            y="212"
                            textAnchor="middle"
                            className={`text-[11px] font-medium ${
                              isActive ? 'fill-navy-900 font-bold' : 'fill-slate-500'
                            }`}
                          >
                            {b.label}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>
              </>
            ) : (
              <div className="space-y-3.5 py-2">
                {[
                  {
                    label: 'Pendapatan Bersih (Net Revenue)',
                    amount: income.netRevenue,
                    barColor: 'bg-navy-800',
                    base: Math.max(1, income.netRevenue),
                  },
                  {
                    label: 'Harga Pokok Penjualan / Biaya Langsung',
                    amount: income.totalCogs,
                    barColor: 'bg-amber-600',
                    base: Math.max(1, income.netRevenue),
                  },
                  {
                    label: 'Laba Kotor (Gross Profit)',
                    amount: income.grossProfit,
                    barColor: 'bg-sky-700',
                    base: Math.max(1, income.netRevenue),
                  },
                  {
                    label: 'Beban Operasional & Umum',
                    amount: income.totalOperatingExpenses,
                    barColor: 'bg-orange-500',
                    base: Math.max(1, income.netRevenue),
                  },
                  {
                    label: 'Laba Sebelum Pajak (EBT)',
                    amount: income.profitBeforeTax,
                    barColor: income.profitBeforeTax >= 0 ? 'bg-emerald-600' : 'bg-red-600',
                    base: Math.max(1, income.netRevenue),
                  },
                ].map((item) => {
                  const pct = Math.min(100, Math.max(0, (Math.abs(item.amount) / item.base) * 100));
                  return (
                    <div key={item.label} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-700">{item.label}</span>
                        <span className="font-mono font-semibold text-slate-900 tabular-nums">
                          {formatIDR(item.amount)} ({pct.toFixed(1)}%)
                        </span>
                      </div>
                      <div className="h-3 w-full rounded-md bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full rounded-md ${item.barColor}`}
                          style={{ width: `${Math.max(item.amount !== 0 ? 4 : 0, pct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 mt-3 border-t border-slate-100 text-xs text-slate-500">
            <div className="flex items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-navy-800 inline-block" />
                Pendapatan
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-amber-500 inline-block" />
                HPP &amp; Beban
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 inline-block" />
                Laba Bersih
              </span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('laba-rugi')}
              className="font-semibold text-navy-800 hover:underline"
            >
              Lihat Laporan Laba Rugi SAK EP →
            </button>
          </div>
        </div>

        {/* Right 4 Cols: Pengeluaran & Pemasukan Bank */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-sm font-bold text-slate-900">
                  Pemasukan &amp; Pengeluaran Bank
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Arus kas &amp; rekening bank periode aktif
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('mutasi')}
                className="text-xs font-semibold text-navy-800 hover:underline shrink-0"
              >
                Mutasi ({unpostedMutations})
              </button>
            </div>

            {/* Inflow vs Outflow Cards */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3">
                <div className="flex items-center gap-1 text-[11px] font-medium text-emerald-800">
                  <ArrowDownLeft className="w-3.5 h-3.5" />
                  <span>Pemasukan Bank</span>
                </div>
                <div className="mt-1 font-mono text-sm font-bold text-emerald-700 tabular-nums">
                  {formatCompactIDR(bankCashSummary.totalInflow)}
                </div>
                <div className="text-[10px] text-emerald-700/80 font-mono tabular-nums mt-0.5 truncate">
                  {formatIDR(bankCashSummary.totalInflow)}
                </div>
              </div>

              <div className="rounded-lg border border-red-200 bg-red-50/50 p-3">
                <div className="flex items-center gap-1 text-[11px] font-medium text-red-800">
                  <ArrowUpRight className="w-3.5 h-3.5" />
                  <span>Pengeluaran Bank</span>
                </div>
                <div className="mt-1 font-mono text-sm font-bold text-red-700 tabular-nums">
                  {formatCompactIDR(bankCashSummary.totalOutflow)}
                </div>
                <div className="text-[10px] text-red-700/80 font-mono tabular-nums mt-0.5 truncate">
                  {formatIDR(bankCashSummary.totalOutflow)}
                </div>
              </div>
            </div>

            {/* Visual Proportion Split Bar */}
            <div>
              <div className="flex items-center justify-between text-[11px] text-slate-600 mb-1">
                <span>Masuk {inflowSharePct.toFixed(0)}%</span>
                <span
                  className={`font-mono font-semibold ${
                    bankCashSummary.netFlow >= 0 ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  Neto: {formatCompactIDR(bankCashSummary.netFlow)}
                </span>
                <span>Keluar {outflowSharePct.toFixed(0)}%</span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden flex">
                <div
                  className="h-full bg-emerald-600"
                  style={{ width: `${inflowSharePct}%` }}
                />
                <div
                  className="h-full bg-red-500"
                  style={{ width: `${outflowSharePct}%` }}
                />
              </div>
            </div>

            {/* Per-Account Breakdown Bars */}
            <div className="space-y-2.5 pt-1">
              {bankCashSummary.rows.map((r) => {
                const inPct = Math.round((r.inflow / bankCashSummary.maxVolume) * 100);
                const outPct = Math.round((r.outflow / bankCashSummary.maxVolume) * 100);
                return (
                  <div key={r.account.code} className="space-y-1 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-slate-800 truncate">
                        <span className="font-mono text-[11px] text-slate-400 mr-1">
                          {r.account.code}
                        </span>
                        {r.account.name}
                      </span>
                      <span className="font-mono font-semibold text-slate-900 tabular-nums shrink-0">
                        {formatCompactIDR(r.endingBalance)}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 items-center text-[10px] font-mono tabular-nums">
                      <div className="flex items-center gap-1.5">
                        <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-emerald-600 rounded-full"
                            style={{ width: `${r.inflow > 0 ? Math.max(6, inPct) : 0}%` }}
                          />
                        </div>
                        <span className="text-emerald-700 shrink-0">
                          +{formatCompactIDR(r.inflow).replace('Rp ', '')}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-red-500 rounded-full"
                            style={{ width: `${r.outflow > 0 ? Math.max(6, outPct) : 0}%` }}
                          />
                        </div>
                        <span className="text-red-700 shrink-0">
                          -{formatCompactIDR(r.outflow).replace('Rp ', '')}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}

              {bankCashSummary.rows.length === 0 && (
                <div className="py-4 text-center text-xs text-slate-500">
                  Belum ada mutasi kas atau rekening bank pada periode ini.
                </div>
              )}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-500">
              Mutasi Rekening Koran: {client.bankMutations.length} baris
            </span>
            <button
              type="button"
              onClick={() => onNavigate('rekonsiliasi')}
              className="font-semibold text-navy-800 hover:underline"
            >
              Rekonsiliasi →
            </button>
          </div>
        </div>
      </div>

      {/* Operational Grid: Quick Consultant Entry Shortcuts + Recent Journals */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-sm font-bold text-slate-900">
              Akses Cepat Modul Konsultan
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
                Mulai catat Penjualan, Pembelian, Biaya, Gaji PPh 21, atau Impor Excel / Mutasi Rekening.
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
