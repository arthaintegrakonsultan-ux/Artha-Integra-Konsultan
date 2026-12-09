import React, { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { ClientCompany } from '../types/accounting';
import {
  computeCashFlowStatement,
  computeEquityChanges,
} from '../utils/accountingEngine';
import { BUSINESS_TYPE_LABELS, formatDateID, formatIDR } from '../utils/formatters';

interface ArusKasEkuitasViewProps {
  client: ClientCompany;
  startDate: string;
  endDate: string;
  onUpdateCalkNotes: (notes: string) => void;
  onExportExcel: () => void;
}

export const ArusKasEkuitasView: React.FC<ArusKasEkuitasViewProps> = ({
  client,
  startDate,
  endDate,
  onUpdateCalkNotes,
  onExportExcel,
}) => {
  const [subTab, setSubTab] = useState<'arus-kas' | 'ekuitas' | 'calk'>('arus-kas');

  const cashFlow = useMemo(
    () => computeCashFlowStatement(client, startDate, endDate),
    [client, startDate, endDate]
  );
  const equity = useMemo(
    () => computeEquityChanges(client, startDate, endDate),
    [client, startDate, endDate]
  );

  const openingTotalEquity = equity.openingPaidInCapital + equity.openingRetainedEarnings;

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {[
            { id: 'arus-kas', label: 'Laporan Arus Kas (SAK EP)' },
            { id: 'ekuitas', label: 'Perubahan Ekuitas (SAK EP)' },
            { id: 'calk', label: 'Catatan (CALK)' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id as 'arus-kas' | 'ekuitas' | 'calk')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                subTab === t.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => window.print()}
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
        {/* Letterhead with optional Client Logo */}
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
              {subTab === 'arus-kas' && 'LAPORAN ARUS KAS'}
              {subTab === 'ekuitas' && 'LAPORAN PERUBAHAN EKUITAS'}
              {subTab === 'calk' && 'CATATAN ATAS LAPORAN KEUANGAN'}
            </div>
            <div className="text-xs text-slate-700 mt-0.5 font-mono font-medium">
              Untuk Periode yang Berakhir {formatDateID(endDate)}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5 italic">
              Disusun sesuai SAK EP · {subTab === 'arus-kas' ? 'Metode Tidak Langsung · ' : ''}(Dalam Rupiah penuh)
            </div>
          </div>
        </div>

        {/* ARUS KAS — FORMAT SAK EP BAB 7 */}
        {subTab === 'arus-kas' && (
          <div className="max-w-4xl mx-auto overflow-x-auto">
            <table className="w-full border-collapse text-[13px] text-slate-900">
              <thead>
                <tr className="border-t-2 border-b-2 border-navy-900 bg-slate-50 text-xs font-bold uppercase text-slate-700">
                  <th className="py-2.5 px-3 text-left">Uraian Arus Kas</th>
                  <th className="py-2.5 px-3 text-center w-20">Catatan</th>
                  <th className="py-2.5 px-3 text-right w-48">
                    {formatDateID(startDate)} – {formatDateID(endDate)}
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td colSpan={3} className="pt-4 pb-1.5 px-3 font-display text-xs font-bold uppercase text-navy-900">
                    ARUS KAS DARI AKTIVITAS OPERASI
                  </td>
                </tr>
                <tr className="border-b border-slate-100">
                  <td className="py-2 px-3 pl-6 text-slate-700">Laba (Rugi) Sebelum Pajak Penghasilan</td>
                  <td className="py-2 px-3 text-center font-mono text-xs text-slate-500">-</td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums">{formatIDR(cashFlow.profitBeforeTax)}</td>
                </tr>
                <tr className="border-b border-slate-100">
                  <td className="py-2 px-3 pl-6 text-slate-700">Penyesuaian Pos Non-Kas: Penyusutan Aset Tetap</td>
                  <td className="py-2 px-3 text-center font-mono text-xs text-slate-500">3d</td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums">{formatIDR(cashFlow.depreciationAddBack)}</td>
                </tr>
                <tr className="border-b border-slate-100">
                  <td className="py-2 px-3 pl-6 text-slate-700">Kenaikan (Penurunan) Bersih Piutang Usaha</td>
                  <td className="py-2 px-3 text-center font-mono text-xs text-slate-500">3b</td>
                  <td className={`py-2 px-3 text-right font-mono tabular-nums ${cashFlow.changeReceivables < 0 ? 'text-red-700' : ''}`}>
                    {formatIDR(cashFlow.changeReceivables)}
                  </td>
                </tr>
                <tr className="border-b border-slate-100">
                  <td className="py-2 px-3 pl-6 text-slate-700">Kenaikan (Penurunan) Bersih Persediaan</td>
                  <td className="py-2 px-3 text-center font-mono text-xs text-slate-500">3c</td>
                  <td className={`py-2 px-3 text-right font-mono tabular-nums ${cashFlow.changeInventory < 0 ? 'text-red-700' : ''}`}>
                    {formatIDR(cashFlow.changeInventory)}
                  </td>
                </tr>
                <tr className="border-b border-slate-100">
                  <td className="py-2 px-3 pl-6 text-slate-700">Perubahan Aset Lancar Lainnya &amp; Pajak Dibayar Dimuka</td>
                  <td className="py-2 px-3 text-center font-mono text-xs text-slate-500">3a</td>
                  <td className={`py-2 px-3 text-right font-mono tabular-nums ${cashFlow.changeOtherCurrentAssets < 0 ? 'text-red-700' : ''}`}>
                    {formatIDR(cashFlow.changeOtherCurrentAssets)}
                  </td>
                </tr>
                <tr className="border-b border-slate-100">
                  <td className="py-2 px-3 pl-6 text-slate-700">Perubahan Utang Usaha, PPN Keluaran &amp; Utang Pajak</td>
                  <td className="py-2 px-3 text-center font-mono text-xs text-slate-500">3e</td>
                  <td className={`py-2 px-3 text-right font-mono tabular-nums ${cashFlow.changePayablesAndTax < 0 ? 'text-red-700' : ''}`}>
                    {formatIDR(cashFlow.changePayablesAndTax)}
                  </td>
                </tr>
                <tr className="border-t border-b border-slate-400 bg-slate-50 font-semibold">
                  <td className="py-2.5 px-3 text-slate-900">Arus Kas Neto Diperoleh dari (Digunakan untuk) Aktivitas Operasi</td>
                  <td className="py-2.5 px-3" />
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900">
                    {formatIDR(cashFlow.netCashOperating)}
                  </td>
                </tr>

                <tr>
                  <td colSpan={3} className="pt-5 pb-1.5 px-3 font-display text-xs font-bold uppercase text-navy-900">
                    ARUS KAS DARI AKTIVITAS INVESTASI
                  </td>
                </tr>
                <tr className="border-b border-slate-100">
                  <td className="py-2 px-3 pl-6 text-slate-700">Perolehan / (Pelepasan) Aset Tetap</td>
                  <td className="py-2 px-3 text-center font-mono text-xs text-slate-500">3d</td>
                  <td className={`py-2 px-3 text-right font-mono tabular-nums ${cashFlow.changeFixedAssetsGross < 0 ? 'text-red-700' : ''}`}>
                    {formatIDR(cashFlow.changeFixedAssetsGross)}
                  </td>
                </tr>
                <tr className="border-t border-b border-slate-400 bg-slate-50 font-semibold">
                  <td className="py-2.5 px-3 text-slate-900">Arus Kas Neto Diperoleh dari (Digunakan untuk) Aktivitas Investasi</td>
                  <td className="py-2.5 px-3" />
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900">
                    {formatIDR(cashFlow.netCashInvesting)}
                  </td>
                </tr>

                <tr>
                  <td colSpan={3} className="pt-5 pb-1.5 px-3 font-display text-xs font-bold uppercase text-navy-900">
                    ARUS KAS DARI AKTIVITAS PENDANAAN
                  </td>
                </tr>
                <tr className="border-b border-slate-100">
                  <td className="py-2 px-3 pl-6 text-slate-700">Penerimaan / (Pembayaran) Liabilitas Jangka Panjang</td>
                  <td className="py-2 px-3 text-center font-mono text-xs text-slate-500">3e</td>
                  <td className={`py-2 px-3 text-right font-mono tabular-nums ${cashFlow.changeLongTermDebt < 0 ? 'text-red-700' : ''}`}>
                    {formatIDR(cashFlow.changeLongTermDebt)}
                  </td>
                </tr>
                <tr className="border-b border-slate-100">
                  <td className="py-2 px-3 pl-6 text-slate-700">Setoran Modal Saham / (Dividen &amp; Prive)</td>
                  <td className="py-2 px-3 text-center font-mono text-xs text-slate-500">3f</td>
                  <td className={`py-2 px-3 text-right font-mono tabular-nums ${cashFlow.changeCapitalAndDrawings < 0 ? 'text-red-700' : ''}`}>
                    {formatIDR(cashFlow.changeCapitalAndDrawings)}
                  </td>
                </tr>
                <tr className="border-t border-b border-slate-400 bg-slate-50 font-semibold">
                  <td className="py-2.5 px-3 text-slate-900">Arus Kas Neto Diperoleh dari (Digunakan untuk) Aktivitas Pendanaan</td>
                  <td className="py-2.5 px-3" />
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900">
                    {formatIDR(cashFlow.netCashFinancing)}
                  </td>
                </tr>

                <tr className="border-t-2 border-navy-900 bg-slate-50 font-semibold">
                  <td className="py-2.5 px-3 text-slate-900">Kenaikan (Penurunan) Neto Kas dan Setara Kas</td>
                  <td className="py-2.5 px-3" />
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900">
                    {formatIDR(cashFlow.netCashIncrease)}
                  </td>
                </tr>
                <tr className="border-b border-slate-200">
                  <td className="py-2 px-3 text-slate-700">Kas dan Setara Kas pada Awal Periode</td>
                  <td className="py-2 px-3 text-center font-mono text-xs text-slate-500">3a</td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-700">
                    {formatIDR(cashFlow.openingCashAndBank)}
                  </td>
                </tr>
                <tr className="border-t-2 border-navy-900 border-b-4 border-double bg-navy-900 text-white font-bold text-sm">
                  <td className="py-3 px-3">KAS DAN SETARA KAS PADA AKHIR PERIODE</td>
                  <td className="py-3 px-3 text-center font-mono text-xs text-gold-200">3a</td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">
                    {formatIDR(cashFlow.endingCashAndBankLedger)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}

        {/* PERUBAHAN EKUITAS — FORMAT MATRIX SAK EP BAB 6 */}
        {subTab === 'ekuitas' && (
          <div className="max-w-4xl mx-auto overflow-x-auto">
            <table className="w-full border-collapse text-[13px] text-slate-900">
              <thead>
                <tr className="border-t-2 border-b-2 border-navy-900 bg-slate-50 text-xs font-bold uppercase text-slate-700">
                  <th className="py-2.5 px-3 text-left">Uraian Perubahan Ekuitas</th>
                  <th className="py-2.5 px-3 text-right w-40">Modal Disetor</th>
                  <th className="py-2.5 px-3 text-right w-40">Saldo Laba</th>
                  <th className="py-2.5 px-3 text-right w-44">Jumlah Ekuitas</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-slate-200 bg-slate-50/50 font-medium">
                  <td className="py-2.5 px-3 text-slate-800">
                    Saldo Awal Periode ({formatDateID(startDate)})
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                    {formatIDR(equity.openingPaidInCapital)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                    {formatIDR(equity.openingRetainedEarnings)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold">
                    {formatIDR(openingTotalEquity)}
                  </td>
                </tr>
                <tr className="border-b border-slate-100">
                  <td className="py-2.5 px-3 text-slate-700">Penambahan Modal Disetor Periode Berjalan</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                    {formatIDR(equity.periodCapitalInjection)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-400">-</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                    {formatIDR(equity.periodCapitalInjection)}
                  </td>
                </tr>
                <tr className="border-b border-slate-100">
                  <td className="py-2.5 px-3 text-slate-700">Laba (Rugi) Periode Berjalan</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-400">-</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium">
                    {formatIDR(equity.periodNetIncome)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium">
                    {formatIDR(equity.periodNetIncome)}
                  </td>
                </tr>
                <tr className="border-b border-slate-200">
                  <td className="py-2.5 px-3 text-slate-700">Pembagian Dividen / Penarikan Prive</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-400">-</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-red-700">
                    {formatIDR(-equity.periodDrawings)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-red-700">
                    {formatIDR(-equity.periodDrawings)}
                  </td>
                </tr>
                <tr className="border-t-2 border-navy-900 border-b-4 border-double bg-navy-900 text-white font-bold text-sm">
                  <td className="py-3 px-3">
                    SALDO EKUITAS AKHIR PERIODE ({formatDateID(endDate)})
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">
                    {formatIDR(equity.openingPaidInCapital + equity.periodCapitalInjection)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">
                    {formatIDR(equity.openingRetainedEarnings + equity.periodNetIncome - equity.periodDrawings)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">
                    {formatIDR(equity.endingTotalEquity)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}

        {/* CALK — SAK EP */}
        {subTab === 'calk' && (
          <div className="space-y-5 text-sm max-w-4xl">
            <div className="space-y-2">
              <h3 className="font-display text-xs font-bold text-navy-900 uppercase">
                1. Informasi Umum Entitas
              </h3>
              <p className="text-xs text-slate-700 leading-relaxed">
                {client.name} adalah entitas bisnis yang bergerak di bidang {BUSINESS_TYPE_LABELS[client.businessType]} berkedudukan di {client.address}, dengan NPWP {client.npwp} dan status pengukuhan pajak {client.isPkp ? 'Pengusaha Kena Pajak (PKP)' : 'Non-PKP'}.
              </p>
            </div>

            <div className="space-y-2">
              <h3 className="font-display text-xs font-bold text-navy-900 uppercase">
                2. Dasar Penyusunan Laporan Keuangan (SAK EP)
              </h3>
              <p className="text-xs text-slate-700 leading-relaxed">
                Laporan keuangan disajikan sesuai dengan Standar Akuntansi Keuangan untuk Entitas Privat (SAK EP) dengan mata uang penyajian Rupiah (Rp) berdasarkan konsep biaya historis dan basis akrual, kecuali laporan arus kas yang disajikan menggunakan metode tidak langsung.
              </p>
            </div>

            <div className="space-y-2">
              <h3 className="font-display text-xs font-bold text-navy-900 uppercase">
                3. Kebijakan Akuntansi Penting &amp; Catatan Tambahan Konsultan
              </h3>
              <textarea
                rows={6}
                value={client.calkNotes || ''}
                onChange={(e) => onUpdateCalkNotes(e.target.value)}
                className="w-full rounded-lg border border-slate-300 p-3 text-xs text-slate-800 leading-relaxed focus:border-navy-700 focus:outline-none no-print"
              />
              <p className="hidden print-only text-xs text-slate-700 whitespace-pre-line leading-relaxed">
                {client.calkNotes}
              </p>
            </div>
          </div>
        )}

        {/* Signature Footer */}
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
