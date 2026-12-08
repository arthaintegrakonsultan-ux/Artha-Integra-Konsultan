import React from 'react';
import {
  Activity,
  ArrowLeftRight,
  BookOpen,
  Building2,
  Calculator,
  ChevronDown,
  FileSpreadsheet,
  FileText,
  Landmark,
  Layers,
  LayoutDashboard,
  ListTree,
  Package,
  Percent,
  Receipt,
  Scale,
  ShoppingCart,
  Sparkles,
  TrendingUp,
  Upload,
} from 'lucide-react';
import { ActivePage, ClientCompany } from '../types/accounting';
import { BUSINESS_TYPE_LABELS } from '../utils/formatters';

interface SidebarProps {
  activePage: ActivePage;
  onNavigate: (page: ActivePage) => void;
  clients: ClientCompany[];
  activeClient: ClientCompany;
  onSelectClient: (id: string) => void;
  onOpenClientModal: () => void;
  onOpenAiModal: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

interface NavGroup {
  label: string;
  items: { id: ActivePage; title: string; icon: React.ComponentType<{ className?: string }> }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Ringkasan',
    items: [
      { id: 'dashboard', title: 'Ikhtisar Keuangan', icon: LayoutDashboard },
    ],
  },
  {
    label: 'Input & Operasional',
    items: [
      { id: 'penjualan', title: 'Penjualan & Piutang', icon: TrendingUp },
      { id: 'pembelian', title: 'Pembelian & Utang', icon: ShoppingCart },
      { id: 'biaya', title: 'Biaya & Beban', icon: Receipt },
      { id: 'persediaan', title: 'Stok & Produksi', icon: Package },
      { id: 'mutasi', title: 'Mutasi Rekening', icon: ArrowLeftRight },
      { id: 'jurnal', title: 'Jurnal, Saldo & Tutup Buku', icon: FileText },
    ],
  },
  {
    label: 'Laporan Keuangan (PSAK)',
    items: [
      { id: 'laba-rugi', title: 'Laba Rugi', icon: FileSpreadsheet },
      { id: 'neraca', title: 'Neraca', icon: Scale },
      { id: 'arus-kas', title: 'Arus Kas, Ekuitas & CALK', icon: Activity },
      { id: 'buku-besar', title: 'Buku Besar', icon: BookOpen },
    ],
  },
  {
    label: 'Aset, Pajak & Bank',
    items: [
      { id: 'aset-tetap', title: 'Aset Tetap & Penyusutan', icon: Layers },
      { id: 'ppn-potput', title: 'PPN Masa & Potput', icon: Percent },
      { id: 'pph-badan', title: 'PPh Badan (SPT 1771)', icon: Calculator },
      { id: 'rekonsiliasi', title: 'Rekonsiliasi Bank', icon: Landmark },
    ],
  },
  {
    label: 'Pengaturan & Data',
    items: [
      { id: 'coa', title: 'Daftar Akun (COA)', icon: ListTree },
      { id: 'import-export', title: 'Impor, Ekspor & Hapus', icon: Upload },
    ],
  },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activePage,
  onNavigate,
  clients,
  activeClient,
  onSelectClient,
  onOpenClientModal,
  onOpenAiModal,
  mobileOpen,
  onCloseMobile,
}) => {
  const [logoError, setLogoError] = React.useState(false);

  const content = (
    <aside className="flex h-full w-64 flex-col bg-navy-900 text-slate-100 border-r border-navy-800 select-none">
      {/* Brand Logo Lockup */}
      <div className="px-3 pt-3 pb-2.5 border-b border-navy-800">
        <div className="rounded-lg bg-white px-3 py-2 flex items-center justify-center border border-gold-300/60">
          {!logoError ? (
            <img
              src="/assets/aistudio/LOGO_0be037b4.png"
              alt="Artha Integra Konsultan"
              referrerPolicy="no-referrer"
              onError={() => setLogoError(true)}
              className="h-12 w-auto object-contain"
            />
          ) : (
            <div className="text-center py-1">
              <div className="font-display text-sm font-extrabold tracking-tight text-navy-900">
                ARTHA INTEGRA
              </div>
              <div className="text-[10px] font-semibold tracking-[0.2em] text-gold-600">
                KONSULTAN
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Active Client PT Switcher & AI Button */}
      <div className="px-3 py-3 border-b border-navy-800 space-y-2">
        <button
          type="button"
          onClick={onOpenClientModal}
          className="w-full flex items-center justify-between gap-2 rounded-lg bg-navy-800/90 hover:bg-navy-800 px-3 py-2.5 text-left border border-navy-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400"
          title="Ganti atau kelola PT Klien"
        >
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-xs text-gold-300 font-medium">
              <Building2 className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{BUSINESS_TYPE_LABELS[activeClient.businessType]}</span>
            </div>
            <div className="mt-0.5 text-sm font-semibold text-white truncate">
              {activeClient.name}
            </div>
            <div className="text-[11px] text-navy-200 truncate">
              {activeClient.isPkp ? 'PKP' : 'Non-PKP'} · Tahun {activeClient.fiscalYear}
            </div>
          </div>
          <ChevronDown className="w-4 h-4 text-gold-300 shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => {
            onOpenAiModal();
            onCloseMobile();
          }}
          className="w-full flex items-center justify-center gap-2 rounded-lg bg-gold-400 hover:bg-gold-300 px-3 py-2 text-xs font-bold text-navy-950 transition-colors whitespace-nowrap"
        >
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          <span>Asisten AI Konsultan</span>
        </button>

        {clients.length > 1 && (
          <div className="pt-1">
            <div className="flex items-center justify-between px-1 mb-1 text-[10px] font-medium text-navy-200">
              <span>Database PT Terbuka ({clients.length})</span>
              <button
                type="button"
                onClick={() => {
                  onOpenClientModal();
                  onCloseMobile();
                }}
                className="text-gold-300 hover:text-gold-200"
              >
                Kelola
              </button>
            </div>
            <div className="space-y-1 max-h-28 overflow-y-auto pr-0.5">
              {clients.map((c) => {
                const isSelected = c.id === activeClient.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      onSelectClient(c.id);
                      onCloseMobile();
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded text-left text-[11px] transition-colors ${
                      isSelected
                        ? 'bg-navy-800 text-gold-300 font-semibold border border-gold-400/50'
                        : 'text-navy-200 hover:bg-navy-800/60 hover:text-white'
                    }`}
                  >
                    <span className="truncate">{c.name}</span>
                    <span className="text-[10px] text-navy-300 shrink-0 tabular-nums">
                      {c.fiscalYear}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <div className="px-2.5 mb-1 text-[11px] font-medium text-gold-300/90">
              {group.label}
            </div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onNavigate(item.id);
                      onCloseMobile();
                    }}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400 ${
                      isActive
                        ? 'bg-navy-700 text-white border border-gold-400/60'
                        : 'text-navy-100 hover:bg-navy-800/80 hover:text-white'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-gold-300' : 'text-navy-300'}`} />
                    <span className="truncate">{item.title}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Privacy / No-Storage Reminder */}
      <div className="px-4 py-3 border-t border-navy-800 text-[11px] text-navy-200 leading-relaxed">
        Tanpa penyimpanan server web. Gunakan menu Hapus Data setelah selesai ekspor.
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden lg:block shrink-0 no-print">{content}</div>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{content}</div>
        </div>
      )}
    </>
  );
};
