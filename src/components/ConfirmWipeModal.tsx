import React from 'react';
import { AlertTriangle, RotateCcw, Trash2, X } from 'lucide-react';
import { ClientCompany } from '../types/accounting';

interface ConfirmWipeModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeClient: ClientCompany;
  onClearActiveClientTransactions: () => void;
  onWipeAllToBlank: () => void;
  onResetToDemoData: () => void;
}

export const ConfirmWipeModal: React.FC<ConfirmWipeModalProps> = ({
  isOpen,
  onClose,
  activeClient,
  onClearActiveClientTransactions,
  onWipeAllToBlank,
  onResetToDemoData,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 no-print">
      <div className="w-full max-w-lg rounded-xl bg-white border border-slate-200 shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-red-50 text-red-700">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Hapus Data & Bersihkan Sesi
              </h2>
              <p className="text-xs text-slate-500">
                Aplikasi tidak menyimpan data ke server web. Hapus data kapan saja setelah ekspor.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-3">
          <button
            type="button"
            onClick={() => {
              onClearActiveClientTransactions();
              onClose();
            }}
            className="w-full flex items-start gap-3 p-4 rounded-lg border border-slate-200 hover:border-red-300 hover:bg-red-50/40 text-left transition-colors"
          >
            <Trash2 className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-semibold text-slate-900">
                Kosongkan Transaksi PT Aktif ({activeClient.name})
              </div>
              <p className="text-xs text-slate-600 mt-0.5">
                Menghapus seluruh penjualan, pembelian, biaya, mutasi rekening, dan jurnal pada PT ini. Nama PT dan Daftar Akun (COA) tetap dipertahankan.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              onWipeAllToBlank();
              onClose();
            }}
            className="w-full flex items-start gap-3 p-4 rounded-lg border border-red-200 bg-red-50/30 hover:bg-red-50 text-left transition-colors"
          >
            <Trash2 className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-semibold text-red-900">
                Hapus Seluruh Data di Browser (Mulai PT Baru Kosong)
              </div>
              <p className="text-xs text-red-700 mt-0.5">
                Menghapus semua PT klien, seluruh riwayat transaksi, dan membersihkan penyimpanan lokal browser sepenuhnya.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              onResetToDemoData();
              onClose();
            }}
            className="w-full flex items-start gap-3 p-4 rounded-lg border border-slate-200 hover:bg-slate-50 text-left transition-colors"
          >
            <RotateCcw className="w-5 h-5 text-slate-600 shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-semibold text-slate-900">
                Pulihkan Data Simulasi Contoh
              </div>
              <p className="text-xs text-slate-600 mt-0.5">
                Memuat ulang contoh PT Dagang & PT Jasa untuk keperluan pengujian atau demonstrasi laporan.
              </p>
            </div>
          </button>
        </div>

        <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            Batal
          </button>
        </div>
      </div>
    </div>
  );
};
