import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Download,
  Package,
  Search,
  ShoppingBag,
  Users,
  Wallet,
} from 'lucide-react';
import { ActivePage, ClientCompany } from '../types/accounting';
import { formatCompactIDR, formatDateID, formatIDR } from '../utils/formatters';

interface OperasionalDashboardViewProps {
  client: ClientCompany;
  startDate: string;
  endDate: string;
  onNavigate: (page: ActivePage) => void;
  onExportOperationalExcel: () => void;
}

type OpTab = 'ringkasan' | 'penjualan' | 'piutang' | 'hutang' | 'stok';

function daysBetween(fromDate: string, toDate: string): number {
  const from = new Date(`${fromDate}T00:00:00`).getTime();
  const to = new Date(`${toDate}T00:00:00`).getTime();
  if (Number.isNaN(from) || Number.isNaN(to)) return 0;
  return Math.max(0, Math.round((to - from) / 86_400_000));
}

function getAgingBucket(days: number): '0-30' | '31-60' | '61-90' | '>90' {
  if (days <= 30) return '0-30';
  if (days <= 60) return '31-60';
  if (days <= 90) return '61-90';
  return '>90';
}

export const OperasionalDashboardView: React.FC<OperasionalDashboardViewProps> = ({
  client,
  startDate,
  endDate,
  onNavigate,
  onExportOperationalExcel,
}) => {
  const [tab, setTab] = useState<OpTab>('ringkasan');
  const [search, setSearch] = useState('');

  const data = useMemo(() => {
    const periodSales = client.sales
      .filter((s) => s.date >= startDate && s.date <= endDate)
      .sort((a, b) => b.date.localeCompare(a.date));

    const totalSalesDpp = periodSales.reduce((s, x) => s + x.dpp, 0);
    const totalSalesGross = periodSales.reduce((s, x) => s + x.total, 0);

    const openReceivables = client.sales
      .map((s) => {
        const remaining = Math.max(0, s.total - (s.paidAmount || 0));
        const ageDays = daysBetween(s.date, endDate);
        return { ...s, remaining, ageDays, bucket: getAgingBucket(ageDays) };
      })
      .filter((s) => s.remaining > 0)
      .sort((a, b) => b.ageDays - a.ageDays);

    const totalAr = openReceivables.reduce((s, x) => s + x.remaining, 0);

    const openPayables = client.purchases
      .map((p) => {
        const remaining = Math.max(0, p.total - (p.paidAmount || 0));
        const ageDays = daysBetween(p.date, endDate);
        return { ...p, remaining, ageDays, bucket: getAgingBucket(ageDays) };
      })
      .filter((p) => p.remaining > 0)
      .sort((a, b) => b.ageDays - a.ageDays);

    const totalAp = openPayables.reduce((s, x) => s + x.remaining, 0);

    const totalStockValue = client.inventoryItems.reduce(
      (s, i) => s + i.qtyOnHand * i.avgUnitCost,
      0
    );
    const totalStockQty = client.inventoryItems.reduce((s, i) => s + i.qtyOnHand, 0);

    const arAging = { '0-30': 0, '31-60': 0, '61-90': 0, '>90': 0 };
    openReceivables.forEach((r) => {
      arAging[r.bucket] += r.remaining;
    });

    const apAging = { '0-30': 0, '31-60': 0, '61-90': 0, '>90': 0 };
    openPayables.forEach((p) => {
      apAging[p.bucket] += p.remaining;
    });

    const monthlySalesMap = new Map<string, number>();
    periodSales.forEach((s) => {
      const m = s.date.slice(0, 7);
      monthlySalesMap.set(m, (monthlySalesMap.get(m) || 0) + s.dpp);
    });
    const monthlySales = Array.from(monthlySalesMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-6);

    return {
      periodSales,
      totalSalesDpp,
      totalSalesGross,
      openReceivables,
      totalAr,
      openPayables,
      totalAp,
      totalStockValue,
      totalStockQty,
      arAging,
      apAging,
      monthlySales,
    };
  }, [client.sales, client.purchases, client.inventoryItems, startDate, endDate]);

  const q = search.trim().toLowerCase();

  const filteredSales = useMemo(() => {
    if (!q) return data.periodSales;
    return data.periodSales.filter(
      (s) =>
        s.invoiceNo.toLowerCase().includes(q) ||
        s.customerName.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q)
    );
  }, [data.periodSales, q]);

  const filteredAr = useMemo(() => {
    if (!q) return data.openReceivables;
    return data.openReceivables.filter(
      (s) =>
        s.invoiceNo.toLowerCase().includes(q) ||
        s.customerName.toLowerCase().includes(q)
    );
  }, [data.openReceivables, q]);

  const filteredAp = useMemo(() => {
    if (!q) return data.openPayables;
    return data.openPayables.filter(
      (p) =>
        p.invoiceNo.toLowerCase().includes(q) ||
        p.supplierName.toLowerCase().includes(q)
    );
  }, [data.openPayables, q]);

  const filteredStock = useMemo(() => {
    if (!q) return client.inventoryItems;
    return client.inventoryItems.filter(
      (i) => i.sku.toLowerCase().includes(q) || i.name.toLowerCase().includes(q)
    );
  }, [client.inventoryItems, q]);

  const maxMonthlySale = Math.max(1, ...data.monthlySales.map(([, v]) => v));

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Penjualan (DPP Periode)</span>
            <ShoppingBag className="w-4 h-4 text-navy-700" />
          </div>
          <div className="mt-2 font-mono text-xl font-bold text-slate-900 tabular-nums">
            {formatIDR(data.totalSalesDpp)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {data.periodSales.length} faktur · Bruto {formatCompactIDR(data.totalSalesGross)}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Piutang Usaha Belum Lunas (AR)</span>
            <Users className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="mt-2 font-mono text-xl font-bold text-emerald-700 tabular-nums">
            {formatIDR(data.totalAr)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {data.openReceivables.length} faktur terbuka per {formatDateID(endDate)}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Hutang Usaha Belum Lunas (AP)</span>
            <Wallet className="w-4 h-4 text-red-700" />
          </div>
          <div className="mt-2 font-mono text-xl font-bold text-red-700 tabular-nums">
            {formatIDR(data.totalAp)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {data.openPayables.length} tagihan supplier terbuka
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Valuasi Persediaan (Stok)</span>
            <Package className="w-4 h-4 text-navy-700" />
          </div>
          <div className="mt-2 font-mono text-xl font-bold text-navy-900 tabular-nums">
            {formatIDR(data.totalStockValue)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {client.inventoryItems.length} SKU · {data.totalStockQty} total unit
          </div>
        </div>
      </div>

      {/* Navigation & Export Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {[
            { id: 'ringkasan', label: 'Ringkasan & Aging' },
            { id: 'penjualan', label: `Penjualan (${data.periodSales.length})` },
            { id: 'piutang', label: `Piutang (${data.openReceivables.length})` },
            { id: 'hutang', label: `Hutang (${data.openPayables.length})` },
            { id: 'stok', label: `Stok (${client.inventoryItems.length})` },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as OpTab)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                tab === item.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {tab !== 'ringkasan' && (
            <div className="relative min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari faktur, pihak, atau SKU..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs focus:border-navy-700 focus:outline-none"
              />
            </div>
          )}

          <button
            type="button"
            onClick={onExportOperationalExcel}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-navy-800 hover:bg-navy-900 text-xs font-medium text-white whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Tarik ke Excel (.xlsx)</span>
          </button>
        </div>
      </div>

      {/* TAB: RINGKASAN & AGING */}
      {tab === 'ringkasan' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Aging Piutang */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-slate-900">
                Aging Piutang Usaha (AR)
              </h3>
              <button
                type="button"
                onClick={() => setTab('piutang')}
                className="text-xs font-medium text-navy-800 hover:underline inline-flex items-center gap-0.5"
              >
                <span>Rincian</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              {(['0-30', '31-60', '61-90', '>90'] as const).map((bucket) => {
                const val = data.arAging[bucket];
                const pct = data.totalAr > 0 ? Math.round((val / data.totalAr) * 100) : 0;
                return (
                  <div key={bucket}>
                    <div className="flex justify-between mb-1">
                      <span className="text-slate-600">{bucket} Hari</span>
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        {formatIDR(val)} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          bucket === '>90' ? 'bg-red-600' : bucket === '61-90' ? 'bg-amber-500' : 'bg-emerald-600'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Aging Hutang */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-slate-900">
                Aging Hutang Usaha (AP)
              </h3>
              <button
                type="button"
                onClick={() => setTab('hutang')}
                className="text-xs font-medium text-navy-800 hover:underline inline-flex items-center gap-0.5"
              >
                <span>Rincian</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              {(['0-30', '31-60', '61-90', '>90'] as const).map((bucket) => {
                const val = data.apAging[bucket];
                const pct = data.totalAp > 0 ? Math.round((val / data.totalAp) * 100) : 0;
                return (
                  <div key={bucket}>
                    <div className="flex justify-between mb-1">
                      <span className="text-slate-600">{bucket} Hari</span>
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        {formatIDR(val)} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          bucket === '>90' ? 'bg-red-600' : bucket === '61-90' ? 'bg-amber-500' : 'bg-navy-700'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Tren Penjualan Bulanan */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-slate-900">
                Tren Penjualan per Bulan
              </h3>
              <button
                type="button"
                onClick={() => setTab('penjualan')}
                className="text-xs font-medium text-navy-800 hover:underline inline-flex items-center gap-0.5"
              >
                <span>Semua</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
            {data.monthlySales.length > 0 ? (
              <div className="space-y-3 text-xs">
                {data.monthlySales.map(([ym, val]) => {
                  const pct = Math.max(4, Math.round((val / maxMonthlySale) * 100));
                  return (
                    <div key={ym}>
                      <div className="flex justify-between mb-1">
                        <span className="font-mono text-slate-600">{ym}</span>
                        <span className="font-mono font-semibold text-slate-900 tabular-nums">
                          {formatIDR(val)}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div className="h-full rounded-full bg-navy-800" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-slate-500 py-6 text-center">
                Belum ada transaksi penjualan pada rentang tanggal ini.
              </p>
            )}
          </div>
        </div>
      )}

      {/* TAB: PENJUALAN */}
      {tab === 'penjualan' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <h3 className="font-display text-sm font-bold text-slate-900">
              Rekap Penjualan ({filteredSales.length} Faktur)
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('penjualan')}
              className="text-xs font-medium text-navy-800 hover:underline"
            >
              Kelola / Input Penjualan →
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                  <th className="py-2.5 px-4">Tanggal</th>
                  <th className="py-2.5 px-4">No. Faktur</th>
                  <th className="py-2.5 px-4">Pelanggan</th>
                  <th className="py-2.5 px-4 text-right">DPP</th>
                  <th className="py-2.5 px-4 text-right">PPN</th>
                  <th className="py-2.5 px-4 text-right">Total Tagihan</th>
                  <th className="py-2.5 px-4 text-right">Sisa Piutang</th>
                  <th className="py-2.5 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSales.map((s) => {
                  const rem = Math.max(0, s.total - (s.paidAmount || 0));
                  return (
                    <tr key={s.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4 font-mono whitespace-nowrap">{formatDateID(s.date)}</td>
                      <td className="py-2.5 px-4 font-mono font-semibold text-navy-800 whitespace-nowrap">{s.invoiceNo}</td>
                      <td className="py-2.5 px-4 text-slate-800 font-medium">{s.customerName}</td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums">{formatIDR(s.dpp)}</td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums">{formatIDR(s.ppnAmount)}</td>
                      <td className="py-2.5 px-4 text-right font-mono font-semibold tabular-nums">{formatIDR(s.total)}</td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-amber-700">{formatIDR(rem)}</td>
                      <td className="py-2.5 px-4 font-medium">
                        {rem === 0 ? (
                          <span className="text-emerald-700">Lunas</span>
                        ) : (
                          <span className="text-amber-700">Piutang</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {filteredSales.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-500">
                      Tidak ada data penjualan pada periode ini.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: PIUTANG */}
      {tab === 'piutang' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <h3 className="font-display text-sm font-bold text-slate-900">
              Daftar Piutang Usaha Terbuka ({filteredAr.length} Faktur)
            </h3>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('import-export')}
                className="text-xs font-medium text-navy-800 hover:underline"
              >
                Impor Penerimaan Piutang →
              </button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                  <th className="py-2.5 px-4">Tanggal Faktur</th>
                  <th className="py-2.5 px-4">No. Faktur</th>
                  <th className="py-2.5 px-4">Pelanggan</th>
                  <th className="py-2.5 px-4 text-right">Total Tagihan</th>
                  <th className="py-2.5 px-4 text-right">Sudah Diterima</th>
                  <th className="py-2.5 px-4 text-right">Sisa Piutang</th>
                  <th className="py-2.5 px-4 text-right">Umur</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredAr.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-mono whitespace-nowrap">{formatDateID(s.date)}</td>
                    <td className="py-2.5 px-4 font-mono font-semibold text-navy-800 whitespace-nowrap">{s.invoiceNo}</td>
                    <td className="py-2.5 px-4 text-slate-800 font-medium">{s.customerName}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">{formatIDR(s.total)}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-emerald-700">{formatIDR(s.paidAmount || 0)}</td>
                    <td className="py-2.5 px-4 text-right font-mono font-bold tabular-nums text-slate-900">{formatIDR(s.remaining)}</td>
                    <td className="py-2.5 px-4 text-right font-mono whitespace-nowrap">
                      {s.ageDays} hr ({s.bucket})
                    </td>
                  </tr>
                ))}
                {filteredAr.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-500">
                      Seluruh piutang usaha telah lunas.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: HUTANG */}
      {tab === 'hutang' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <h3 className="font-display text-sm font-bold text-slate-900">
              Daftar Hutang Usaha Terbuka ({filteredAp.length} Tagihan)
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('import-export')}
              className="text-xs font-medium text-navy-800 hover:underline"
            >
              Impor Pembayaran Hutang →
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                  <th className="py-2.5 px-4">Tanggal</th>
                  <th className="py-2.5 px-4">No. Faktur</th>
                  <th className="py-2.5 px-4">Supplier</th>
                  <th className="py-2.5 px-4 text-right">Total Tagihan</th>
                  <th className="py-2.5 px-4 text-right">Sudah Dibayar</th>
                  <th className="py-2.5 px-4 text-right">Sisa Hutang</th>
                  <th className="py-2.5 px-4 text-right">Umur</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredAp.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-mono whitespace-nowrap">{formatDateID(p.date)}</td>
                    <td className="py-2.5 px-4 font-mono font-semibold text-navy-800 whitespace-nowrap">{p.invoiceNo}</td>
                    <td className="py-2.5 px-4 text-slate-800 font-medium">{p.supplierName}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">{formatIDR(p.total)}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-emerald-700">{formatIDR(p.paidAmount || 0)}</td>
                    <td className="py-2.5 px-4 text-right font-mono font-bold tabular-nums text-red-700">{formatIDR(p.remaining)}</td>
                    <td className="py-2.5 px-4 text-right font-mono whitespace-nowrap">
                      {p.ageDays} hr ({p.bucket})
                    </td>
                  </tr>
                ))}
                {filteredAp.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-500">
                      Seluruh hutang usaha telah lunas.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: STOK */}
      {tab === 'stok' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <h3 className="font-display text-sm font-bold text-slate-900">
              Posisi Persediaan &amp; Valuasi Stok ({filteredStock.length} SKU)
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('persediaan')}
              className="text-xs font-medium text-navy-800 hover:underline"
            >
              Buka Kartu Stok &amp; Stock Opname →
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                  <th className="py-2.5 px-4">SKU</th>
                  <th className="py-2.5 px-4">Nama Barang</th>
                  <th className="py-2.5 px-4">Kategori</th>
                  <th className="py-2.5 px-4">Metode</th>
                  <th className="py-2.5 px-4 text-right">Stok</th>
                  <th className="py-2.5 px-4 text-right">HPP / Unit</th>
                  <th className="py-2.5 px-4 text-right">Nilai Persediaan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStock.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-mono font-semibold text-slate-900">{item.sku}</td>
                    <td className="py-2.5 px-4 font-medium text-slate-800">{item.name}</td>
                    <td className="py-2.5 px-4 text-slate-600">{item.itemType}</td>
                    <td className="py-2.5 px-4 font-mono uppercase text-[11px] text-slate-500">{item.costingMethod}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                      {item.qtyOnHand} {item.unit}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">{formatIDR(item.avgUnitCost)}</td>
                    <td className="py-2.5 px-4 text-right font-mono font-semibold tabular-nums text-slate-900">
                      {formatIDR(item.qtyOnHand * item.avgUnitCost)}
                    </td>
                  </tr>
                ))}
                {filteredStock.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-500">
                      Belum ada data SKU persediaan pada PT ini.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
