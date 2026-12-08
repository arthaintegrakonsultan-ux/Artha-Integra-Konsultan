import React, { useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw, Send, ShieldAlert, Sparkles, X } from 'lucide-react';
import { ClientCompany } from '../types/accounting';
import {
  computeBalanceSheet,
  computeIncomeStatement,
  computePphBadan,
  computePpnSummary,
} from '../utils/accountingEngine';
import { BUSINESS_TYPE_LABELS } from '../utils/formatters';

interface AiAssistantModalProps {
  isOpen: boolean;
  onClose: () => void;
  client: ClientCompany;
  startDate: string;
  endDate: string;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

const QUICK_PROMPTS = [
  {
    label: 'Analisis Rasio & Kesehatan Keuangan',
    prompt:
      'Tolong analisis kondisi keuangan PT aktif saat ini berdasarkan Laba Rugi dan Neraca (rasio likuiditas, margin laba, dan posisi kas/piutang/utang) serta saran perbaikan praktis.',
  },
  {
    label: 'Review PPh Badan & Koreksi Fiskal',
    prompt:
      'Review perhitungan PPh Badan PT aktif saat ini, cek apakah skema tarif (Pasal 17, 31E, atau PP 55 0,5%) sudah optimal, dan jelaskan akun beban mana yang berpotensi perlu koreksi fiskal positif.',
  },
  {
    label: 'Cek Mapping COA & Status PKP',
    prompt:
      'Periksa kesesuaian Daftar Akun (COA) dan status PKP/Non-PKP klien ini terhadap jenis usahanya, termasuk perlakuan PPN Masukan/Keluaran atau kapitalisasi PPN Non-PKP.',
  },
  {
    label: 'Saran Jurnal Transaksi (PSAK)',
    prompt:
      'Berikan contoh pedoman jurnal akuntansi Debit/Kredit yang sesuai PSAK untuk transaksi penting di perusahaan ini (termasuk PPh 21/23, penyusutan, dan persediaan/HPP).',
  },
];

export const AiAssistantModal: React.FC<AiAssistantModalProps> = ({
  isOpen,
  onClose,
  client,
  startDate,
  endDate,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorText, setErrorText] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMessages([]);
    setErrorText('');
  }, [client.id]);

  useEffect(() => {
    if (isOpen) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, loading, isOpen]);

  const financialContext = useMemo(() => {
    const income = computeIncomeStatement(client, startDate, endDate);
    const balance = computeBalanceSheet(client, endDate);
    const pph = computePphBadan(client, income, startDate, endDate);
    const ppn = computePpnSummary(client, startDate, endDate);

    return {
      perusahaan: {
        nama: client.name,
        jenisUsaha: BUSINESS_TYPE_LABELS[client.businessType],
        statusPajak: client.isPkp ? 'PKP (Wajib PPN 11%)' : 'Non-PKP',
        npwp: client.npwp,
        tahunBuku: client.fiscalYear,
        periodeLaporan: `${startDate} s/d ${endDate}`,
      },
      labaRugi: {
        pendapatanBersih: income.netRevenue,
        hppTotal: income.totalCogs,
        labaKotor: income.grossProfit,
        bebanOperasional: income.totalOperatingExpenses,
        labaOperasional: income.operatingProfit,
        labaSebelumPajak: income.profitBeforeTax,
      },
      neraca: {
        asetLancar: balance.totalCurrentAssets,
        asetTetapNeto: balance.totalFixedAssetsNet,
        totalAset: balance.totalAssets,
        liabilitasJangkaPendek: balance.totalShortTermLiabilities,
        liabilitasJangkaPanjang: balance.totalLongTermLiabilities,
        totalLiabilitas: balance.totalLiabilities,
        totalEkuitas: balance.totalEquity,
        seimbang: balance.isBalanced,
      },
      pajak: {
        ppnKeluaran: ppn.ppnKeluaran,
        ppnMasukan: ppn.ppnMasukan,
        ppnKurangAtauLebihBayar: ppn.ppnNetPayable,
        skemaPphBadan: pph.scheme,
        peredaranBruto: pph.grossTurnover,
        penghasilanNetoFiskal: pph.fiscalNetIncome,
        pphBadanTerutang: pph.taxBeforeCredits,
        pphKurangAtauLebihBayar: pph.taxPayableOrOverpaid,
      },
      ringkasanModul: {
        jumlahJurnal: client.journals.length,
        jumlahPenjualan: client.sales.length,
        jumlahPembelian: client.purchases.length,
        jumlahBiaya: client.expenses.length,
        jumlahAsetTetap: client.fixedAssets.length,
        jumlahItemPersediaan: client.inventoryItems.length,
        jumlahBuktiPotput: client.withholdingTaxes.length,
      },
      daftarAkunRingkas: client.accounts.map(
        (a) => `${a.code} ${a.name} (${a.category}, ${a.psakRef || 'PSAK 201'})`
      ),
    };
  }, [client, startDate, endDate]);

  if (!isOpen) return null;

  const sendMessage = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: trimmed,
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput('');
    setErrorText('');
    setLoading(true);

    try {
      const response = await fetch('/api/ai/consult', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextMessages.map((m) => ({ role: m.role, text: m.text })),
          financialContext,
        }),
      });

      const data = (await response.json()) as { reply?: string; error?: string };
      if (!response.ok || !data.reply) {
        setErrorText(data.error || 'Gagal mendapatkan jawaban dari Asisten AI.');
        setLoading(false);
        return;
      }

      const aiMsg: ChatMessage = {
        id: `a_${Date.now()}`,
        role: 'assistant',
        text: data.reply,
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch {
      setErrorText('Koneksi ke server AI gagal. Pastikan server berjalan di port 3000.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end no-print">
      <div
        className="fixed inset-0 bg-slate-950/50"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 flex flex-col w-full max-w-xl bg-white h-full border-l border-slate-200 shadow-2xl">
        {/* Header */}
        <div className="px-5 py-4 border-b border-navy-800 flex items-start justify-between gap-3 bg-navy-900 text-white">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-gold-300 shrink-0" />
              <h2 className="font-display text-sm font-bold truncate">
                Asisten AI Konsultan Keuangan & Pajak
              </h2>
            </div>
            <p className="text-[11px] text-navy-200 mt-0.5 truncate">
              Konteks aktif: {client.name} · {BUSINESS_TYPE_LABELS[client.businessType]} ·{' '}
              {client.isPkp ? 'PKP' : 'Non-PKP'}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setMessages([]);
                  setErrorText('');
                }}
                title="Bersihkan percakapan"
                className="p-1.5 rounded-md text-navy-200 hover:text-white hover:bg-navy-800"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup Asisten AI"
              className="p-1.5 rounded-md text-navy-200 hover:text-white hover:bg-navy-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Stateless Privacy Note + Quick Prompts */}
        <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 space-y-2.5">
          <p className="text-[11px] text-slate-600">
            Analisis real-time tanpa menyimpan database di server. Data dikirim hanya untuk sesi konsultasi ini.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q.label}
                type="button"
                disabled={loading}
                onClick={() => void sendMessage(q.prompt)}
                className="px-2.5 py-1.5 rounded-md border border-slate-200 bg-white hover:border-gold-400 hover:bg-gold-50/50 text-[11px] font-medium text-slate-700 text-left truncate disabled:opacity-50"
              >
                {q.label}
              </button>
            ))}
          </div>
        </div>

        {/* Conversation Area */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {messages.length === 0 && (
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs text-slate-600 space-y-2">
              <p className="font-semibold text-slate-900">
                Siap membantu pembukuan & pajak {client.name}
              </p>
              <p>
                Tanyakan apa saja: pembuatan jurnal Debit/Kredit, pengecekan keseimbangan Neraca, pemetaan COA Jasa/Dagang/Manufaktur, perhitungan PPN PKP/Non-PKP, PPh Potput, hingga optimasi PPh Badan.
              </p>
            </div>
          )}

          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[90%] rounded-xl px-4 py-3 text-xs leading-relaxed whitespace-pre-wrap ${
                  m.role === 'user'
                    ? 'bg-navy-800 text-white'
                    : 'bg-slate-100 text-slate-800 border border-slate-200'
                }`}
              >
                {m.text}
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex justify-start">
              <div className="rounded-xl px-4 py-3 text-xs bg-slate-100 text-slate-600 border border-slate-200">
                Sedang menganalisis data keuangan {client.name}...
              </div>
            </div>
          )}

          {errorText && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 flex items-start gap-2 text-xs text-red-900">
              <ShieldAlert className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
              <span>{errorText}</span>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Input Form */}
        <form
          onSubmit={handleSubmit}
          className="px-4 py-3 border-t border-slate-200 bg-white flex items-center gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={`Tanya soal laporan atau pajak ${client.name}...`}
            className="flex-1 px-3.5 py-2 rounded-lg border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-navy-700"
            disabled={loading}
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-navy-800 hover:bg-navy-900 disabled:opacity-50 text-xs font-medium text-white whitespace-nowrap shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Kirim</span>
          </button>
        </form>
      </div>
    </div>
  );
};
