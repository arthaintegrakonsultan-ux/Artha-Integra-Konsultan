import React from 'react';
import { Building2, Download, Menu, Sparkles, Trash2 } from 'lucide-react';
import { ActivePage, ClientCompany } from '../types/accounting';
import { BUSINESS_TYPE_LABELS } from '../utils/formatters';

interface TopBarProps {
  activePage: ActivePage;
  activeClient: ClientCompany;
  startDate: string;
  endDate: string;
  onStartDateChange: (val: string) => void;
  onEndDateChange: (val: string) => void;
  onExportExcel: () => void;
  onOpenClientModal: () => void;
  onTogglePkp: () => void;
  onOpenAiModal: () => void;
  onOpenWipeModal: () => void;
  onOpenMobileMenu: () => void;
}

const PAGE_TITLES: Record<ActivePage, string> = {
  dashboard: 'Ikhtisar Keuangan',
  penjualan: 'Penjualan & Pelunasan Piutang',
  pembelian: 'Pembelian & Pembayaran Utang',
  biaya: 'Input Biaya & Beban',
  persediaan: 'Kartu Stok, HPP & Produksi Manufaktur',
  mutasi: 'Mutasi Rekening & Impor Bank',
  jurnal: 'Jurnal Umum, Saldo Awal & Tutup Buku',
  'laba-rugi': 'Laporan Laba Rugi',
  neraca: 'Laporan Posisi Keuangan (Neraca)',
  'arus-kas': 'Arus Kas, Perubahan Ekuitas & CALK',
  'buku-besar': 'Buku Besar',
  'aset-tetap': 'Daftar Aset Tetap & Penyusutan Fiskal',
  'ppn-potput': 'PPN Masa & PPh Potput (21 / 23 / 4 Ayat 2)',
  'pph-badan': 'Perhitungan PPh Badan (SPT 1771)',
  rekonsiliasi: 'Rekonsiliasi Bank',
  coa: 'Daftar Akun (COA)',
  'import-export': 'Impor, Ekspor & Hapus Data',
};

export const TopBar: React.FC<TopBarProps> = ({
  activePage,
  activeClient,
  startDate,
  endDate,
  onStartDateChange,
  onEndDateChange,
  onExportExcel,
  onOpenClientModal,
  onTogglePkp,
  onOpenAiModal,
  onOpenWipeModal,
  onOpenMobileMenu,
}) => {
  return (
    <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 lg:px-8 py-3 no-print">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="lg:hidden p-2 rounded-md border border-slate-200 text-slate-700 hover:bg-slate-50"
            aria-label="Buka menu navigasi"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-500 truncate">
              <button
                type="button"
                onClick={onOpenClientModal}
                className="inline-flex items-center gap-1.5 font-medium text-navy-800 hover:text-navy-950 transition-colors whitespace-nowrap shrink-0"
              >
                <Building2 className="w-3.5 h-3.5 text-gold-600" />
                <span>{activeClient.name}</span>
              </button>
              <span aria-hidden="true">·</span>
              <span className="whitespace-nowrap shrink-0">
                {BUSINESS_TYPE_LABELS[activeClient.businessType]}
              </span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={onTogglePkp}
                title="Klik untuk ganti status pajak PKP / Non-PKP"
                className={`whitespace-nowrap shrink-0 px-2 py-0.5 rounded border text-[11px] font-semibold transition-colors ${
                  activeClient.isPkp
                    ? 'border-gold-300 bg-gold-50 text-navy-900 hover:bg-gold-100'
                    : 'border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {activeClient.isPkp ? 'PKP (PPN 11%)' : 'Non-PKP'}
              </button>
              <span aria-hidden="true" className="hidden sm:inline">·</span>
              <span className="hidden sm:inline whitespace-nowrap shrink-0">
                NPWP {activeClient.npwp}
              </span>
            </div>
            <h1 className="font-display text-lg font-bold text-navy-950 truncate">
              {PAGE_TITLES[activePage]}
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="hidden xl:flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs">
            <label htmlFor="period-start" className="text-slate-500 whitespace-nowrap">
              Periode
            </label>
            <input
              id="period-start"
              type="date"
              value={startDate}
              onChange={(e) => onStartDateChange(e.target.value)}
              className="bg-transparent font-mono text-navy-900 focus:outline-none"
            />
            <span className="text-slate-400">s/d</span>
            <input
              id="period-end"
              type="date"
              value={endDate}
              onChange={(e) => onEndDateChange(e.target.value)}
              className="bg-transparent font-mono text-navy-900 focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={onOpenAiModal}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-gold-300 bg-gold-50 hover:bg-gold-100 text-xs font-semibold text-navy-900 transition-colors whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5 text-gold-600" />
            <span>Asisten AI</span>
          </button>

          <button
            type="button"
            onClick={onOpenWipeModal}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-red-700 hover:bg-red-50 hover:border-red-200 transition-colors whitespace-nowrap shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Hapus Data</span>
          </button>

          <button
            type="button"
            onClick={onExportExcel}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-navy-800 hover:bg-navy-900 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5 text-gold-300" />
            <span>Ekspor Excel</span>
          </button>
        </div>
      </div>
    </header>
  );
};
