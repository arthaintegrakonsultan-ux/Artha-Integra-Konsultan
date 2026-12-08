import React, { useMemo, useState } from 'react';
import { Calculator, Plus, Trash2 } from 'lucide-react';
import {
  ClientCompany,
  DepreciationMethod,
  FixedAsset,
  TaxAssetGroup,
} from '../types/accounting';
import { computeFixedAssetRow } from '../utils/accountingEngine';
import { formatDateID, formatIDR, generateId, getDefaultTxDate } from '../utils/formatters';

interface AsetTetapViewProps {
  client: ClientCompany;
  onAddFixedAsset: (asset: FixedAsset) => void;
  onDeleteFixedAsset: (id: string) => void;
  onPostMonthlyDepreciation: (date: string, totalMonthlyAmount: number) => void;
}

const TAX_GROUP_LABELS: Record<TaxAssetGroup, string> = {
  gol_1: 'Golongan 1 (4 Tahun · Elektronik/Motor)',
  gol_2: 'Golongan 2 (8 Tahun · Kendaraan/Mesin)',
  gol_3: 'Golongan 3 (16 Tahun · Mesin Berat)',
  gol_4: 'Golongan 4 (20 Tahun · Alat Berat)',
  bangunan_permanen: 'Bangunan Permanen (20 Tahun)',
  bangunan_non_permanen: 'Bangunan Non-Permanen (10 Tahun)',
  tanah: 'Tanah (Tidak Disusutkan)',
};

export const AsetTetapView: React.FC<AsetTetapViewProps> = ({
  client,
  onAddFixedAsset,
  onDeleteFixedAsset,
  onPostMonthlyDepreciation,
}) => {
  const [code, setCode] = useState(`FA-${String(client.fixedAssets.length + 1).padStart(3, '0')}`);
  const [name, setName] = useState('');
  const [acqDate, setAcqDate] = useState(`${client.fiscalYear}-01-01`);
  const [cost, setCost] = useState('');
  const [residual, setResidual] = useState('0');
  const [commLife, setCommLife] = useState('5');
  const [commMethod, setCommMethod] = useState<DepreciationMethod>('straight_line');
  const [taxGroup, setTaxGroup] = useState<TaxAssetGroup>('gol_1');
  const [taxMethod, setTaxMethod] = useState<DepreciationMethod>('straight_line');
  const [depDate, setDepDate] = useState(() => getDefaultTxDate(client.fiscalYear));

  const rows = useMemo(
    () => client.fixedAssets.map((fa) => computeFixedAssetRow(fa)),
    [client.fixedAssets]
  );

  const totalCost = rows.reduce((s, r) => s + r.asset.cost, 0);
  const totalCommAnnual = rows.reduce((s, r) => s + r.commercialAnnual, 0);
  const totalCommMonthly = rows.reduce((s, r) => s + r.commercialMonthly, 0);
  const totalTaxAnnual = rows.reduce((s, r) => s + r.taxAnnual, 0);
  const totalFiscalDiff = totalCommAnnual - totalTaxAnnual;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const costNum = Number(cost) || 0;
    if (!name.trim() || costNum <= 0) return;

    const isMfg = client.businessType === 'manufaktur';
    const assetAccountCode =
      taxGroup === 'tanah'
        ? '1-2100'
        : taxGroup === 'bangunan_permanen' || taxGroup === 'bangunan_non_permanen'
        ? '1-2200'
        : taxGroup === 'gol_2'
        ? isMfg
          ? '1-2350'
          : '1-2400'
        : isMfg && (taxGroup === 'gol_3' || taxGroup === 'gol_4')
        ? '1-2350'
        : '1-2300';
    const useFactoryDep = assetAccountCode === '1-2350';

    onAddFixedAsset({
      id: generateId('fa'),
      code: code.trim() || `FA-${client.fixedAssets.length + 1}`,
      name: name.trim(),
      acquisitionDate: acqDate,
      cost: costNum,
      residualValue: Math.max(0, Number(residual) || 0),
      commercialUsefulLifeYears: taxGroup === 'tanah' ? 0 : Math.max(1, Number(commLife) || 5),
      commercialMethod: commMethod,
      taxGroup,
      taxMethod,
      assetAccountCode,
      accumAccountCode: useFactoryDep ? '1-2910' : '1-2900',
      expenseAccountCode: useFactoryDep ? '5-2500' : '6-1800',
    });
    setName('');
    setCost('');
    setCode(`FA-${String(client.fixedAssets.length + 2).padStart(3, '0')}`);
  };

  return (
    <div className="space-y-6">
      {/* Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Total Harga Perolehan Aset</div>
          <div className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
            {formatIDR(totalCost)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Penyusutan Komersial / Tahun</div>
          <div className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
            {formatIDR(totalCommAnnual)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Penyusutan Fiskal (PMK 72/2023)</div>
          <div className="mt-1 font-mono text-lg font-bold text-navy-800 tabular-nums">
            {formatIDR(totalTaxAnnual)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Selisih Koreksi Fiskal / Tahun</div>
          <div
            className={`mt-1 font-mono text-lg font-bold tabular-nums ${
              totalFiscalDiff > 0 ? 'text-amber-700' : totalFiscalDiff < 0 ? 'text-emerald-700' : 'text-slate-900'
            }`}
          >
            {totalFiscalDiff >= 0
              ? `Positif +${formatIDR(totalFiscalDiff)}`
              : `Negatif ${formatIDR(totalFiscalDiff)}`}
          </div>
        </div>
      </div>

      {/* Add Fixed Asset Form */}
      <form onSubmit={handleAdd} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">
              Tambah Aktiva Tetap (Komersial & Fiskal)
            </h2>
            <p className="text-xs text-slate-500">
              Selisih antara penyusutan komersial dan penyusutan fiskal otomatis tersinkron ke kertas kerja PPh Badan.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 text-xs">
          <div>
            <label className="block font-medium text-slate-700 mb-1">Kode Aset</label>
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block font-medium text-slate-700 mb-1">Nama Aset Tetap *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Mobil Operasional Avanza / Mesin CNC"
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Tanggal Perolehan</label>
            <input
              type="date"
              value={acqDate}
              onChange={(e) => setAcqDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
            />
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">Harga Perolehan (Rp) *</label>
            <input
              type="number"
              min="1"
              required
              value={cost}
              onChange={(e) => setCost(e.target.value)}
              placeholder="0"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-right"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Nilai Residu Komersial (Rp)</label>
            <input
              type="number"
              min="0"
              value={residual}
              onChange={(e) => setResidual(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-right"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Umur Manfaat Komersial (Thn)</label>
            <input
              type="number"
              min="0"
              value={commLife}
              onChange={(e) => setCommLife(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-right"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Metode Komersial</label>
            <select
              value={commMethod}
              onChange={(e) => setCommMethod(e.target.value as DepreciationMethod)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
            >
              <option value="straight_line">Garis Lurus (Straight Line)</option>
              <option value="double_declining">Saldo Menurun Ganda</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="block font-medium text-slate-700 mb-1">Kelompok Harta Fiskal (PMK 72/2023)</label>
            <select
              value={taxGroup}
              onChange={(e) => setTaxGroup(e.target.value as TaxAssetGroup)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
            >
              {Object.entries(TAX_GROUP_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Metode Fiskal</label>
            <select
              value={taxMethod}
              onChange={(e) => setTaxMethod(e.target.value as DepreciationMethod)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
            >
              <option value="straight_line">Garis Lurus (Fiskal)</option>
              <option value="double_declining">Saldo Menurun (Fiskal)</option>
            </select>
          </div>
          <div className="flex items-end justify-end">
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-navy-800 hover:bg-navy-900 text-xs font-medium text-white"
            >
              <Plus className="w-4 h-4" />
              <span>Simpan Aset Tetap</span>
            </button>
          </div>
        </div>
      </form>

      {/* Auto-Post Monthly Depreciation Bar */}
      {totalCommMonthly > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-sm font-bold text-slate-900">
              Posting Jurnal Penyusutan Bulanan Otomatis
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              Total beban penyusutan komersial per bulan: <strong className="font-mono text-slate-900">{formatIDR(totalCommMonthly)}</strong>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <input
              type="date"
              value={depDate}
              onChange={(e) => setDepDate(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono"
            />
            <button
              type="button"
              onClick={() => onPostMonthlyDepreciation(depDate, totalCommMonthly)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-navy-900 hover:bg-navy-950 text-xs font-medium text-white whitespace-nowrap shrink-0"
            >
              <Calculator className="w-3.5 h-3.5" />
              <span>Posting Jurnal Penyusutan</span>
            </button>
          </div>
        </div>
      )}

      {/* Assets Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200">
          <h3 className="font-display text-sm font-bold text-slate-900">
            Daftar Aktiva Tetap & Perbandingan Penyusutan Komersial vs Fiskal
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                <th className="py-2.5 px-4">Kode & Nama Aset</th>
                <th className="py-2.5 px-4">Tgl Perolehan</th>
                <th className="py-2.5 px-4 text-right">Harga Perolehan</th>
                <th className="py-2.5 px-4 text-right">Komersial / Bln</th>
                <th className="py-2.5 px-4 text-right">Komersial / Thn</th>
                <th className="py-2.5 px-4 text-right">Fiskal / Thn</th>
                <th className="py-2.5 px-4 text-right">Selisih Fiskal</th>
                <th className="py-2.5 px-4 text-center w-14">Hapus</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.asset.id} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-4">
                    <div className="font-semibold text-slate-900">
                      <span className="font-mono text-slate-500 mr-1.5">{r.asset.code}</span>
                      {r.asset.name}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Komersial {r.asset.commercialUsefulLifeYears} thn · Fiskal {r.taxUsefulLifeYears} thn
                    </div>
                  </td>
                  <td className="py-2.5 px-4 font-mono whitespace-nowrap">
                    {formatDateID(r.asset.acquisitionDate)}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums">{formatIDR(r.asset.cost)}</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums">{formatIDR(r.commercialMonthly)}</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums font-medium">{formatIDR(r.commercialAnnual)}</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-navy-800 font-medium">{formatIDR(r.taxAnnual)}</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold">
                    {r.fiscalDifferenceAnnual >= 0
                      ? `+${formatIDR(r.fiscalDifferenceAnnual)}`
                      : formatIDR(r.fiscalDifferenceAnnual)}
                  </td>
                  <td className="py-2.5 px-4 text-center">
                    <button
                      type="button"
                      onClick={() => onDeleteFixedAsset(r.asset.id)}
                      className="p-1 text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500">
                    Belum ada aset tetap terdaftar.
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
