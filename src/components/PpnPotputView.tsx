import React, { useMemo, useState } from 'react';
import { CheckCircle2, Plus, Trash2 } from 'lucide-react';
import { ClientCompany, WithholdingTaxRecord } from '../types/accounting';
import { computePpnSummary } from '../utils/accountingEngine';
import { formatDateID, formatIDR, generateId, getDefaultTxDate } from '../utils/formatters';

interface PpnPotputViewProps {
  client: ClientCompany;
  startDate: string;
  endDate: string;
  onAddWithholdingTax: (record: WithholdingTaxRecord, postToJournal: boolean) => void;
  onToggleWithholdingStatus: (id: string) => void;
  onDeleteWithholdingTax: (id: string) => void;
}

const TAX_TYPE_LABELS: Record<WithholdingTaxRecord['taxType'], string> = {
  pph_21: 'PPh Pasal 21 (Gaji / Jasa Orang Pribadi)',
  pph_23: 'PPh Pasal 23 (Jasa Badan / Sewa Alat)',
  pph_4_2: 'PPh Final Pasal 4(2) (Sewa Bangunan / Konstruksi)',
};

export const PpnPotputView: React.FC<PpnPotputViewProps> = ({
  client,
  startDate,
  endDate,
  onAddWithholdingTax,
  onToggleWithholdingStatus,
  onDeleteWithholdingTax,
}) => {
  const ppn = useMemo(
    () => computePpnSummary(client, startDate, endDate),
    [client, startDate, endDate]
  );

  const [date, setDate] = useState(() => getDefaultTxDate(client.fiscalYear));
  const [taxType, setTaxType] = useState<WithholdingTaxRecord['taxType']>('pph_23');
  const [npwpNik, setNpwpNik] = useState('');
  const [counterparty, setCounterparty] = useState('');
  const [description, setDescription] = useState('');
  const [gross, setGross] = useState('');
  const [rate, setRate] = useState('2');
  const [postJournal, setPostJournal] = useState(true);

  const grossNum = Number(gross) || 0;
  const rateNum = Number(rate) || 0;
  const taxNum = Math.round((grossNum * rateNum) / 100);

  const totalPph21 = client.withholdingTaxes
    .filter((w) => w.taxType === 'pph_21')
    .reduce((s, w) => s + w.taxAmount, 0);
  const totalPph23 = client.withholdingTaxes
    .filter((w) => w.taxType === 'pph_23')
    .reduce((s, w) => s + w.taxAmount, 0);
  const totalPph42 = client.withholdingTaxes
    .filter((w) => w.taxType === 'pph_4_2')
    .reduce((s, w) => s + w.taxAmount, 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!counterparty.trim() || grossNum <= 0) return;
    onAddWithholdingTax(
      {
        id: generateId('wt'),
        date,
        taxType,
        npwpOrNik: npwpNik.trim() || '-',
        counterpartyName: counterparty.trim(),
        description: description.trim() || TAX_TYPE_LABELS[taxType],
        grossAmount: grossNum,
        taxRatePercent: rateNum,
        taxAmount: taxNum,
        status: 'terutang',
      },
      postJournal
    );
    setCounterparty('');
    setDescription('');
    setGross('');
    setNpwpNik('');
  };

  return (
    <div className="space-y-6">
      {/* Section 1: SPT Masa PPN */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">
              Rekapitulasi PPN Masa ({client.isPkp ? 'Status: PKP' : 'Status: Non-PKP'})
            </h2>
            <p className="text-xs text-slate-500">
              {client.isPkp
                ? 'Dihitung otomatis dari transaksi Penjualan (PPN Keluaran) dan Pembelian (PPN Masukan).'
                : 'Perusahaan berstatus Non-PKP sehingga tidak memungut PPN Keluaran dan tidak mengkreditkan PPN Masukan.'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-lg border border-slate-200 p-4">
            <div className="text-xs text-slate-500">PPN Keluaran (2-1300)</div>
            <div className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
              {formatIDR(ppn.ppnKeluaran)}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 p-4">
            <div className="text-xs text-slate-500">PPN Masukan (1-1700)</div>
            <div className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
              {formatIDR(ppn.ppnMasukan)}
            </div>
          </div>
          <div
            className={`rounded-lg border p-4 ${
              ppn.ppnNetPayable > 0
                ? 'border-amber-200 bg-amber-50/50'
                : 'border-emerald-200 bg-emerald-50/50'
            }`}
          >
            <div className="text-xs text-slate-600">
              {ppn.ppnNetPayable >= 0 ? 'PPN Kurang Bayar (Harus Disetor)' : 'PPN Lebih Bayar (Kompensasi)'}
            </div>
            <div className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
              {formatIDR(Math.abs(ppn.ppnNetPayable))}
            </div>
          </div>
        </div>
      </div>

      {/* Section 2: Rekap PPh Potput */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Total PPh Pasal 21</div>
          <div className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
            {formatIDR(totalPph21)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Total PPh Pasal 23</div>
          <div className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
            {formatIDR(totalPph23)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Total PPh Final Pasal 4(2)</div>
          <div className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
            {formatIDR(totalPph42)}
          </div>
        </div>
      </div>

      {/* Form Input Bukti Potong */}
      <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-bold text-slate-900">
              Catat Pemotongan PPh 21 / PPh 23 / PPh 4(2)
            </h3>
            <p className="text-xs text-slate-500">
              Otomatis membentuk jurnal Utang Pajak Potput dan mengurangi kas/bank saat dibayarkan.
            </p>
          </div>
          <div className="text-right font-mono tabular-nums">
            <div className="text-[11px] text-slate-500">PPh Dipotong</div>
            <div className="text-lg font-bold text-navy-800">{formatIDR(taxNum)}</div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 text-xs">
          <div>
            <label className="block font-medium text-slate-700 mb-1">Tanggal</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Jenis PPh</label>
            <select
              value={taxType}
              onChange={(e) => {
                const next = e.target.value as WithholdingTaxRecord['taxType'];
                setTaxType(next);
                setRate(next === 'pph_23' ? '2' : next === 'pph_4_2' ? '10' : '5');
              }}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
            >
              <option value="pph_21">PPh Pasal 21</option>
              <option value="pph_23">PPh Pasal 23</option>
              <option value="pph_4_2">PPh Final Pasal 4(2)</option>
            </select>
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Nama Penerima Penghasilan *</label>
            <input
              type="text"
              required
              value={counterparty}
              onChange={(e) => setCounterparty(e.target.value)}
              placeholder="Nama Vendor / Karyawan / Pemilik Gedung"
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">NPWP / NIK</label>
            <input
              type="text"
              value={npwpNik}
              onChange={(e) => setNpwpNik(e.target.value)}
              placeholder="00.000.000.0-000.000"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block font-medium text-slate-700 mb-1">Objek Pajak / Keterangan</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Contoh: Jasa Konsultasi IT / Sewa Ruko 1 Tahun"
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Dasar Pengenaan / Bruto (Rp) *</label>
            <input
              type="number"
              min="1"
              required
              value={gross}
              onChange={(e) => setGross(e.target.value)}
              placeholder="0"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-right"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Tarif (%)</label>
            <input
              type="number"
              step="0.1"
              min="0"
              value={rate}
              onChange={(e) => setRate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-right"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
          <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={postJournal}
              onChange={(e) => setPostJournal(e.target.checked)}
              className="rounded border-slate-300 text-navy-800"
            />
            <span>Otomatis catat Utang PPh di Jurnal</span>
          </label>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-navy-800 hover:bg-navy-900 text-xs font-medium text-white"
          >
            <Plus className="w-4 h-4" />
            <span>Simpan Bukti Potong</span>
          </button>
        </div>
      </form>

      {/* Table of Withholding Taxes */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200">
          <h3 className="font-display text-sm font-bold text-slate-900">
            Daftar Pemotongan PPh Bulanan ({client.withholdingTaxes.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                <th className="py-2.5 px-4">Tanggal</th>
                <th className="py-2.5 px-4">Jenis</th>
                <th className="py-2.5 px-4">Pihak Dipotong & Keterangan</th>
                <th className="py-2.5 px-4 text-right">Bruto (DPP)</th>
                <th className="py-2.5 px-4 text-right">Tarif</th>
                <th className="py-2.5 px-4 text-right">PPh Dipotong</th>
                <th className="py-2.5 px-4">Status Setor</th>
                <th className="py-2.5 px-4 text-center w-14">Hapus</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {client.withholdingTaxes.map((w) => (
                <tr key={w.id} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-4 font-mono whitespace-nowrap">{formatDateID(w.date)}</td>
                  <td className="py-2.5 px-4 font-medium uppercase">{w.taxType.replace(/_/g, ' ')}</td>
                  <td className="py-2.5 px-4">
                    <div className="font-medium text-slate-900">{w.counterpartyName}</div>
                    <div className="text-[11px] text-slate-500">{w.description} · {w.npwpOrNik}</div>
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums">{formatIDR(w.grossAmount)}</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums">{w.taxRatePercent}%</td>
                  <td className="py-2.5 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums">{formatIDR(w.taxAmount)}</td>
                  <td className="py-2.5 px-4">
                    <button
                      type="button"
                      onClick={() => onToggleWithholdingStatus(w.id)}
                      className={`inline-flex items-center gap-1 text-xs font-medium ${
                        w.status === 'disetor' ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{w.status === 'disetor' ? 'Sudah Disetor' : 'Terutang (Klik Tandai Setor)'}</span>
                    </button>
                  </td>
                  <td className="py-2.5 px-4 text-center">
                    <button
                      type="button"
                      onClick={() => onDeleteWithholdingTax(w.id)}
                      className="p-1 text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
              {client.withholdingTaxes.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500">
                    Belum ada transaksi PPh Potput.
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
