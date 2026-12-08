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

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {[
            { id: 'arus-kas', label: 'Laporan Arus Kas' },
            { id: 'ekuitas', label: 'Perubahan Ekuitas' },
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
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Cetak / PDF</span>
          </button>
          <button
            type="button"
            onClick={onExportExcel}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-navy-800 hover:bg-navy-900 text-xs font-medium text-white"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Ekspor Excel</span>
          </button>
        </div>
      </div>

      {/* Printable Financial Sheet */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 lg:p-10 print-sheet">
        {/* Letterhead */}
        <div className="border-b-2 border-navy-900 pb-4 mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-xs font-medium text-slate-500">
              {BUSINESS_TYPE_LABELS[client.businessType]} · {client.isPkp ? 'PKP' : 'Non-PKP'} · NPWP {client.npwp}
            </div>
            <h2 className="font-display text-xl font-bold text-slate-900 mt-0.5">
              {client.name}
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">{client.address}</p>
          </div>
          <div className="text-right">
            <div className="font-display text-base font-bold text-slate-900">
              {subTab === 'arus-kas' && 'LAPORAN ARUS KAS (METODE TIDAK LANGSUNG)'}
              {subTab === 'ekuitas' && 'LAPORAN PERUBAHAN EKUITAS'}
              {subTab === 'calk' && 'CATATAN ATAS LAPORAN KEUANGAN (CALK)'}
            </div>
            <div className="text-xs text-slate-600 mt-0.5 font-mono">
              Periode {formatDateID(startDate)} s/d {formatDateID(endDate)}
            </div>
          </div>
        </div>

        {/* ARUS KAS */}
        {subTab === 'arus-kas' && (
          <div className="space-y-6 text-sm max-w-4xl">
            <div>
              <h3 className="font-display text-xs font-bold text-slate-900 pb-2 border-b border-slate-200">
                ARUS KAS DARI AKTIVITAS OPERASI
              </h3>
              <div className="divide-y divide-slate-100">
                <div className="py-2 flex justify-between">
                  <span className="text-slate-700">Laba (Rugi) Sebelum Pajak</span>
                  <span className="font-mono tabular-nums">{formatIDR(cashFlow.profitBeforeTax)}</span>
                </div>
                <div className="py-2 flex justify-between">
                  <span className="text-slate-700">Penyesuaian Beban Non-Kas (Penyusutan Aset Tetap)</span>
                  <span className="font-mono tabular-nums">{formatIDR(cashFlow.depreciationAddBack)}</span>
                </div>
                <div className="py-2 flex justify-between">
                  <span className="text-slate-700">Perubahan Piutang Usaha</span>
                  <span className="font-mono tabular-nums">{formatIDR(cashFlow.changeReceivables)}</span>
                </div>
                <div className="py-2 flex justify-between">
                  <span className="text-slate-700">Perubahan Persediaan</span>
                  <span className="font-mono tabular-nums">{formatIDR(cashFlow.changeInventory)}</span>
                </div>
                <div className="py-2 flex justify-between">
                  <span className="text-slate-700">Perubahan Aset Lancar Lainnya & PPN Masukan</span>
                  <span className="font-mono tabular-nums">{formatIDR(cashFlow.changeOtherCurrentAssets)}</span>
                </div>
                <div className="py-2 flex justify-between">
                  <span className="text-slate-700">Perubahan Utang Usaha, PPN Keluaran & Utang Pajak</span>
                  <span className="font-mono tabular-nums">{formatIDR(cashFlow.changePayablesAndTax)}</span>
                </div>
              </div>
              <div className="py-2.5 border-t border-slate-300 flex justify-between font-semibold text-slate-900">
                <span>Arus Kas Bersih dari Aktivitas Operasi</span>
                <span className="font-mono tabular-nums">{formatIDR(cashFlow.netCashOperating)}</span>
              </div>
            </div>

            <div>
              <h3 className="font-display text-xs font-bold text-slate-900 pb-2 border-b border-slate-200">
                ARUS KAS DARI AKTIVITAS INVESTASI
              </h3>
              <div className="py-2 flex justify-between">
                <span className="text-slate-700">Perolehan / Pelepasan Aset Tetap</span>
                <span className="font-mono tabular-nums">{formatIDR(cashFlow.changeFixedAssetsGross)}</span>
              </div>
              <div className="py-2.5 border-t border-slate-300 flex justify-between font-semibold text-slate-900">
                <span>Arus Kas Bersih dari Aktivitas Investasi</span>
                <span className="font-mono tabular-nums">{formatIDR(cashFlow.netCashInvesting)}</span>
              </div>
            </div>

            <div>
              <h3 className="font-display text-xs font-bold text-slate-900 pb-2 border-b border-slate-200">
                ARUS KAS DARI AKTIVITAS PENDANAAN
              </h3>
              <div className="divide-y divide-slate-100">
                <div className="py-2 flex justify-between">
                  <span className="text-slate-700">Perubahan Utang Bank Jangka Panjang</span>
                  <span className="font-mono tabular-nums">{formatIDR(cashFlow.changeLongTermDebt)}</span>
                </div>
                <div className="py-2 flex justify-between">
                  <span className="text-slate-700">Tambahan Modal / Dividen & Prive</span>
                  <span className="font-mono tabular-nums">{formatIDR(cashFlow.changeCapitalAndDrawings)}</span>
                </div>
              </div>
              <div className="py-2.5 border-t border-slate-300 flex justify-between font-semibold text-slate-900">
                <span>Arus Kas Bersih dari Aktivitas Pendanaan</span>
                <span className="font-mono tabular-nums">{formatIDR(cashFlow.netCashFinancing)}</span>
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t-2 border-navy-900">
              <div className="flex justify-between font-semibold">
                <span>Kenaikan (Penurunan) Bersih Kas & Setara Kas</span>
                <span className="font-mono tabular-nums">{formatIDR(cashFlow.netCashIncrease)}</span>
              </div>
              <div className="flex justify-between text-slate-700">
                <span>Kas & Setara Kas Awal Periode</span>
                <span className="font-mono tabular-nums">{formatIDR(cashFlow.openingCashAndBank)}</span>
              </div>
              <div className="py-3 px-4 bg-navy-900 text-white rounded-lg flex justify-between font-bold text-base">
                <span>KAS & SETARA KAS AKHIR PERIODE</span>
                <span className="font-mono tabular-nums">{formatIDR(cashFlow.endingCashAndBankLedger)}</span>
              </div>
            </div>
          </div>
        )}

        {/* PERUBAHAN EKUITAS */}
        {subTab === 'ekuitas' && (
          <div className="space-y-4 text-sm max-w-4xl">
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
              <div className="p-3.5 flex justify-between">
                <span className="text-slate-700">Modal Disetor Awal Periode</span>
                <span className="font-mono tabular-nums">{formatIDR(equity.openingPaidInCapital)}</span>
              </div>
              <div className="p-3.5 flex justify-between">
                <span className="text-slate-700">Saldo Laba Ditahan Awal Periode</span>
                <span className="font-mono tabular-nums">{formatIDR(equity.openingRetainedEarnings)}</span>
              </div>
              <div className="p-3.5 flex justify-between">
                <span className="text-slate-700">Penambahan Modal Disetor Periode Berjalan</span>
                <span className="font-mono tabular-nums">{formatIDR(equity.periodCapitalInjection)}</span>
              </div>
              <div className="p-3.5 flex justify-between">
                <span className="text-slate-700">Laba (Rugi) Periode Berjalan</span>
                <span className="font-mono tabular-nums font-medium">{formatIDR(equity.periodNetIncome)}</span>
              </div>
              <div className="p-3.5 flex justify-between">
                <span className="text-slate-700">Dikurangi: Dividen / Prive</span>
                <span className="font-mono tabular-nums text-red-700">{formatIDR(-equity.periodDrawings)}</span>
              </div>
              <div className="p-4 bg-navy-900 text-white flex justify-between font-bold text-base">
                <span>TOTAL EKUITAS AKHIR PERIODE</span>
                <span className="font-mono tabular-nums">{formatIDR(equity.endingTotalEquity)}</span>
              </div>
            </div>
          </div>
        )}

        {/* CALK */}
        {subTab === 'calk' && (
          <div className="space-y-5 text-sm max-w-4xl">
            <div className="space-y-2">
              <h3 className="font-display text-xs font-bold text-slate-900">
                1. Informasi Umum Entitas
              </h3>
              <p className="text-xs text-slate-700 leading-relaxed">
                {client.name} bergerak di bidang {BUSINESS_TYPE_LABELS[client.businessType]} berkedudukan di {client.address}, dengan NPWP {client.npwp} dan status pengukuhan pajak {client.isPkp ? 'Pengusaha Kena Pajak (PKP)' : 'Non-PKP'}.
              </p>
            </div>

            <div className="space-y-2">
              <h3 className="font-display text-xs font-bold text-slate-900">
                2. Kebijakan Akuntansi Penting & Catatan Konsultan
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
