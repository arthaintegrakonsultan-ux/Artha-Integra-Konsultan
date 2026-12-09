import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  Plus,
  Printer,
  Search,
  Trash2,
  AlertCircle,
} from 'lucide-react';
import { ClientCompany, JournalEntry } from '../types/accounting';
import {
  computeWorksheet10Columns,
  isAdjustingJournalEntry,
} from '../utils/accountingEngine';
import {
  BUSINESS_TYPE_LABELS,
  formatDateID,
  formatIDR,
  generateId,
} from '../utils/formatters';

interface NeracaLajurViewProps {
  client: ClientCompany;
  startDate: string;
  endDate: string;
  onAddManualJournal: (journal: JournalEntry) => void;
  onDeleteJournal: (journalId: string) => void;
  onExportWorksheetExcel: () => void;
}

function fmtCell(val: number): string {
  const rounded = Math.round(val);
  if (rounded === 0) return '-';
  return new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 0,
  }).format(rounded);
}

export const NeracaLajurView: React.FC<NeracaLajurViewProps> = ({
  client,
  startDate,
  endDate,
  onAddManualJournal,
  onDeleteJournal,
  onExportWorksheetExcel,
}) => {
  const [hideZeroRows, setHideZeroRows] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showAjpPanel, setShowAjpPanel] = useState(false);

  const [ajpDate, setAjpDate] = useState(endDate || `${client.fiscalYear}-12-31`);
  const [ajpRef, setAjpRef] = useState(`AJP/${client.fiscalYear || '2026'}/001`);
  const [ajpDesc, setAjpDesc] = useState('');
  const [ajpDebitCode, setAjpDebitCode] = useState(
    client.accounts.find((a) => a.code.startsWith('6-'))?.code || client.accounts[0]?.code || ''
  );
  const [ajpCreditCode, setAjpCreditCode] = useState(
    client.accounts.find((a) => a.code === '1-1610')?.code ||
      client.accounts.find((a) => a.code.startsWith('1-'))?.code ||
      client.accounts[0]?.code ||
      ''
  );
  const [ajpAmount, setAjpAmount] = useState('');

  const worksheet = useMemo(
    () => computeWorksheet10Columns(client, startDate, endDate),
    [client, startDate, endDate]
  );

  const adjustingJournals = useMemo(
    () =>
      client.journals
        .filter((j) => (!endDate || j.date <= endDate) && isAdjustingJournalEntry(j, startDate))
        .sort((a, b) => a.date.localeCompare(b.date)),
    [client.journals, startDate, endDate]
  );

  const visibleRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return worksheet.rows.filter((r) => {
      if (hideZeroRows) {
        const hasValue =
          Math.abs(r.tbDebit) >= 1 ||
          Math.abs(r.tbCredit) >= 1 ||
          Math.abs(r.adjDebit) >= 1 ||
          Math.abs(r.adjCredit) >= 1 ||
          Math.abs(r.nsdDebit) >= 1 ||
          Math.abs(r.nsdCredit) >= 1;
        if (!hasValue) return false;
      }
      if (q) {
        return (
          r.account.code.toLowerCase().includes(q) ||
          r.account.name.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [worksheet.rows, hideZeroRows, searchTerm]);

  const handleSubmitAjp = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Math.round(Number(ajpAmount) || 0);
    if (!ajpDebitCode || !ajpCreditCode || ajpDebitCode === ajpCreditCode || amt <= 0) return;

    const cleanRef = ajpRef.trim() || `AJP/${client.fiscalYear || '2026'}/001`;
    const normalizedRef = cleanRef.toUpperCase().startsWith('AJP/') ||
      cleanRef.toUpperCase().startsWith('JP/') ||
      cleanRef.toUpperCase().startsWith('ADJ/')
      ? cleanRef
      : `AJP/${cleanRef}`;

    const debitAcc = client.accounts.find((a) => a.code === ajpDebitCode);
    const creditAcc = client.accounts.find((a) => a.code === ajpCreditCode);
    const desc =
      ajpDesc.trim() ||
      `Penyesuaian ${debitAcc?.name || ajpDebitCode} / ${creditAcc?.name || ajpCreditCode}`;

    const entry: JournalEntry = {
      id: generateId('j_ajp'),
      date: ajpDate,
      refNumber: normalizedRef,
      description: desc,
      sourceType: 'manual',
      createdAt: new Date().toISOString(),
      lines: [
        { id: generateId('jl'), accountCode: ajpDebitCode, description: desc, debit: amt, credit: 0 },
        { id: generateId('jl'), accountCode: ajpCreditCode, description: desc, debit: 0, credit: amt },
      ],
    };

    onAddManualJournal(entry);
    setAjpDesc('');
    setAjpAmount('');
    setAjpRef(
      `AJP/${client.fiscalYear || '2026'}/${String(adjustingJournals.length + 2).padStart(3, '0')}`
    );
  };

  const profitColAdd = worksheet.netIncome >= 0 ? worksheet.netIncome : 0;
  const lossColAdd = worksheet.netIncome < 0 ? Math.abs(worksheet.netIncome) : 0;

  return (
    <div className="space-y-5">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 no-print">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Neraca Saldo Awal (D = K)</div>
          <div className="font-display text-lg font-bold font-mono tabular-nums text-navy-900 mt-1">
            {formatIDR(worksheet.totals.tbDebit)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Sebelum jurnal penyesuaian periode
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Total Penyesuaian (AJP)</div>
          <div className="font-display text-lg font-bold font-mono tabular-nums text-navy-900 mt-1">
            {formatIDR(worksheet.totals.adjDebit)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {worksheet.adjustingJournalCount} jurnal penyesuaian aktif
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">N. Saldo Disesuaikan (NSD)</div>
          <div className="font-display text-lg font-bold font-mono tabular-nums text-slate-900 mt-1">
            {formatIDR(worksheet.totals.nsdDebit)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Dasar Laba Rugi &amp; Neraca SAK EP
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">
            {worksheet.netIncome >= 0 ? 'Laba Bersih Sebelum Pajak' : 'Rugi Bersih Periode'}
          </div>
          <div
            className={`font-display text-lg font-bold font-mono tabular-nums mt-1 ${
              worksheet.netIncome >= 0 ? 'text-emerald-700' : 'text-red-700'
            }`}
          >
            {formatIDR(worksheet.netIncome)}
          </div>
          <div className="mt-0.5 flex items-center gap-1 text-[11px] font-medium text-slate-600">
            {worksheet.isBalanced ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>10 Kolom Seimbang (Balance)</span>
              </>
            ) : (
              <>
                <AlertCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                <span>Periksa keseimbangan jurnal</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Toolbar & Controls */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Cari kode atau nama akun..."
              className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 text-xs focus:border-navy-700 focus:outline-none w-56"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={hideZeroRows}
              onChange={(e) => setHideZeroRows(e.target.checked)}
              className="rounded border-slate-300 text-navy-800"
            />
            <span>Sembunyikan akun saldo Rp 0</span>
          </label>

          <button
            type="button"
            onClick={() => setShowAjpPanel((p) => !p)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-navy-200 bg-navy-50 hover:bg-navy-100 text-xs font-semibold text-navy-900"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Input / Kelola AJP ({adjustingJournals.length})</span>
            {showAjpPanel ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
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
            onClick={onExportWorksheetExcel}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-navy-800 hover:bg-navy-900 text-xs font-medium text-white whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Ekspor Excel Neraca Lajur</span>
          </button>
        </div>
      </div>

      {/* Collapsible AJP Input & Review Drawer */}
      {showAjpPanel && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 no-print">
          <div>
            <h3 className="font-display text-sm font-bold text-navy-900">
              Input Ayat Jurnal Penyesuaian (AJP) Langsung ke Neraca Lajur
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Jurnal penyusutan aset tetap, HPP/Stock Opname, rekonsiliasi bank, serta jurnal manual berawalan <span className="font-mono font-semibold">AJP/</span> atau <span className="font-mono font-semibold">JP/</span> otomatis masuk kolom Penyesuaian (Kolom 3–4).
            </p>
          </div>

          <form onSubmit={handleSubmitAjp} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">Tanggal AJP</label>
              <input
                type="date"
                required
                value={ajpDate}
                onChange={(e) => setAjpDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs focus:border-navy-700 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">No. Referensi</label>
              <input
                type="text"
                required
                value={ajpRef}
                onChange={(e) => setAjpRef(e.target.value)}
                placeholder="AJP/2026/001"
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs font-mono focus:border-navy-700 focus:outline-none"
              />
            </div>
            <div className="lg:col-span-2">
              <label className="block text-[11px] font-medium text-slate-600 mb-1">Akun Debit (AJP)</label>
              <select
                value={ajpDebitCode}
                onChange={(e) => setAjpDebitCode(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white focus:border-navy-700 focus:outline-none"
              >
                {client.accounts.map((a) => (
                  <option key={a.code} value={a.code}>
                    {a.code} — {a.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="lg:col-span-2">
              <label className="block text-[11px] font-medium text-slate-600 mb-1">Akun Kredit (AJP)</label>
              <select
                value={ajpCreditCode}
                onChange={(e) => setAjpCreditCode(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white focus:border-navy-700 focus:outline-none"
              >
                {client.accounts.map((a) => (
                  <option key={a.code} value={a.code}>
                    {a.code} — {a.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2 lg:col-span-3">
              <label className="block text-[11px] font-medium text-slate-600 mb-1">Uraian Jurnal Penyesuaian</label>
              <input
                type="text"
                value={ajpDesc}
                onChange={(e) => setAjpDesc(e.target.value)}
                placeholder="Contoh: Penyesuaian amortisasi sewa dibayar dimuka / akrual gaji"
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs focus:border-navy-700 focus:outline-none"
              />
            </div>

            <div className="lg:col-span-2">
              <label className="block text-[11px] font-medium text-slate-600 mb-1">Nominal (Rp)</label>
              <input
                type="number"
                min="1"
                required
                value={ajpAmount}
                onChange={(e) => setAjpAmount(e.target.value)}
                placeholder="0"
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs font-mono tabular-nums text-right focus:border-navy-700 focus:outline-none"
              />
            </div>

            <div>
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-navy-800 hover:bg-navy-900 text-xs font-semibold text-white whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Posting AJP</span>
              </button>
            </div>
          </form>

          {adjustingJournals.length > 0 && (
            <div className="border-t border-slate-100 pt-3">
              <div className="text-xs font-semibold text-slate-700 mb-2">
                Daftar Jurnal Penyesuaian Periode Berjalan ({adjustingJournals.length})
              </div>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg max-h-44 overflow-y-auto">
                {adjustingJournals.map((j) => {
                  const totalAmt = j.lines.reduce((s, l) => s + l.debit, 0);
                  return (
                    <div key={j.id} className="px-3 py-2 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <span className="font-mono font-semibold text-navy-800 mr-2">{j.refNumber}</span>
                        <span className="text-slate-500 mr-2">{j.date}</span>
                        <span className="text-slate-800 font-medium">{j.description}</span>
                      </div>
                      <div className="flex items-center gap-2.5 shrink-0">
                        <span className="font-mono tabular-nums font-semibold text-slate-900">
                          {formatIDR(totalAmt)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onDeleteJournal(j.id)}
                          className="p-1 text-slate-400 hover:text-red-600"
                          title="Hapus jurnal penyesuaian"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Main 10-Column Printable Worksheet Sheet */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 lg:p-8 print-sheet overflow-x-auto">
        <div className="min-w-[1140px]">
          {/* Letterhead */}
          <div className="border-b-2 border-navy-900 pb-4 mb-5 flex flex-wrap items-center justify-between gap-4">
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
                NERACA LAJUR (WORKSHEET 10 KOLOM)
              </div>
              <div className="text-xs text-slate-700 mt-0.5 font-mono font-medium">
                Periode {formatDateID(startDate)} s/d {formatDateID(endDate)}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5 italic">
                Standar Akuntansi Keuangan Entitas Privat (SAK EP) · Dalam Rupiah penuh
              </div>
            </div>
          </div>

          {/* 10-Column Worksheet Table */}
          <table className="w-full border-collapse border border-slate-900 text-[11.5px] text-slate-950">
            <thead>
              <tr className="bg-navy-900 text-white">
                <th rowSpan={2} className="border border-slate-700 px-2 py-2 text-left font-bold w-20">
                  Kode
                </th>
                <th rowSpan={2} className="border border-slate-700 px-2.5 py-2 text-left font-bold min-w-[200px]">
                  Nama Akun (COA)
                </th>
                <th colSpan={2} className="border border-slate-700 px-2 py-1.5 text-center font-bold">
                  Neraca Saldo
                </th>
                <th colSpan={2} className="border border-slate-700 px-2 py-1.5 text-center font-bold">
                  Penyesuaian (AJP)
                </th>
                <th colSpan={2} className="border border-slate-700 px-2 py-1.5 text-center font-bold">
                  N. Saldo Disesuaikan
                </th>
                <th colSpan={2} className="border border-slate-700 px-2 py-1.5 text-center font-bold">
                  Laba Rugi
                </th>
                <th colSpan={2} className="border border-slate-700 px-2 py-1.5 text-center font-bold">
                  Neraca
                </th>
              </tr>
              <tr className="bg-slate-100 text-slate-900 font-bold">
                <th className="border border-slate-400 px-2 py-1 text-right w-24">Debit</th>
                <th className="border border-slate-400 px-2 py-1 text-right w-24">Kredit</th>
                <th className="border border-slate-400 px-2 py-1 text-right w-24">Debit</th>
                <th className="border border-slate-400 px-2 py-1 text-right w-24">Kredit</th>
                <th className="border border-slate-400 px-2 py-1 text-right w-24">Debit</th>
                <th className="border border-slate-400 px-2 py-1 text-right w-24">Kredit</th>
                <th className="border border-slate-400 px-2 py-1 text-right w-24">Debit</th>
                <th className="border border-slate-400 px-2 py-1 text-right w-24">Kredit</th>
                <th className="border border-slate-400 px-2 py-1 text-right w-24">Debit</th>
                <th className="border border-slate-400 px-2 py-1 text-right w-24">Kredit</th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.length === 0 ? (
                <tr>
                  <td colSpan={12} className="border border-slate-300 px-4 py-8 text-center text-slate-500">
                    Tidak ada akun dengan mutasi pada periode ini atau sesuai filter pencarian.
                  </td>
                </tr>
              ) : (
                visibleRows.map((r) => (
                  <tr key={r.account.code} className="hover:bg-slate-50/80">
                    <td className="border border-slate-300 px-2 py-1.5 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                      {r.account.code}
                    </td>
                    <td className="border border-slate-300 px-2.5 py-1.5 font-medium text-slate-900">
                      {r.account.name}
                    </td>
                    <td className="border border-slate-300 px-2 py-1.5 text-right font-mono tabular-nums">
                      {fmtCell(r.tbDebit)}
                    </td>
                    <td className="border border-slate-300 px-2 py-1.5 text-right font-mono tabular-nums">
                      {fmtCell(r.tbCredit)}
                    </td>
                    <td className="border border-slate-300 px-2 py-1.5 text-right font-mono tabular-nums text-navy-800">
                      {fmtCell(r.adjDebit)}
                    </td>
                    <td className="border border-slate-300 px-2 py-1.5 text-right font-mono tabular-nums text-navy-800">
                      {fmtCell(r.adjCredit)}
                    </td>
                    <td className="border border-slate-300 px-2 py-1.5 text-right font-mono tabular-nums font-medium">
                      {fmtCell(r.nsdDebit)}
                    </td>
                    <td className="border border-slate-300 px-2 py-1.5 text-right font-mono tabular-nums font-medium">
                      {fmtCell(r.nsdCredit)}
                    </td>
                    <td className="border border-slate-300 px-2 py-1.5 text-right font-mono tabular-nums">
                      {fmtCell(r.isDebit)}
                    </td>
                    <td className="border border-slate-300 px-2 py-1.5 text-right font-mono tabular-nums">
                      {fmtCell(r.isCredit)}
                    </td>
                    <td className="border border-slate-300 px-2 py-1.5 text-right font-mono tabular-nums">
                      {fmtCell(r.bsDebit)}
                    </td>
                    <td className="border border-slate-300 px-2 py-1.5 text-right font-mono tabular-nums">
                      {fmtCell(r.bsCredit)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            <tfoot>
              {/* JUMLAH SEBELUM LABA/RUGI */}
              <tr className="bg-slate-100 font-bold text-slate-900">
                <td colSpan={2} className="border border-slate-500 px-2.5 py-2 uppercase">
                  Jumlah
                </td>
                <td className="border border-slate-500 px-2 py-2 text-right font-mono tabular-nums">
                  {fmtCell(worksheet.totals.tbDebit)}
                </td>
                <td className="border border-slate-500 px-2 py-2 text-right font-mono tabular-nums">
                  {fmtCell(worksheet.totals.tbCredit)}
                </td>
                <td className="border border-slate-500 px-2 py-2 text-right font-mono tabular-nums">
                  {fmtCell(worksheet.totals.adjDebit)}
                </td>
                <td className="border border-slate-500 px-2 py-2 text-right font-mono tabular-nums">
                  {fmtCell(worksheet.totals.adjCredit)}
                </td>
                <td className="border border-slate-500 px-2 py-2 text-right font-mono tabular-nums">
                  {fmtCell(worksheet.totals.nsdDebit)}
                </td>
                <td className="border border-slate-500 px-2 py-2 text-right font-mono tabular-nums">
                  {fmtCell(worksheet.totals.nsdCredit)}
                </td>
                <td className="border border-slate-500 px-2 py-2 text-right font-mono tabular-nums">
                  {fmtCell(worksheet.totals.isDebit)}
                </td>
                <td className="border border-slate-500 px-2 py-2 text-right font-mono tabular-nums">
                  {fmtCell(worksheet.totals.isCredit)}
                </td>
                <td className="border border-slate-500 px-2 py-2 text-right font-mono tabular-nums">
                  {fmtCell(worksheet.totals.bsDebit)}
                </td>
                <td className="border border-slate-500 px-2 py-2 text-right font-mono tabular-nums">
                  {fmtCell(worksheet.totals.bsCredit)}
                </td>
              </tr>

              {/* LABA / (RUGI) BERSIH */}
              <tr className="bg-amber-50/70 font-bold text-navy-950">
                <td colSpan={2} className="border border-slate-500 px-2.5 py-2 uppercase">
                  {worksheet.netIncome >= 0 ? 'Laba Bersih Tahun Berjalan' : 'Rugi Bersih Tahun Berjalan'}
                </td>
                <td className="border border-slate-500 px-2 py-2 text-right font-mono tabular-nums">-</td>
                <td className="border border-slate-500 px-2 py-2 text-right font-mono tabular-nums">-</td>
                <td className="border border-slate-500 px-2 py-2 text-right font-mono tabular-nums">-</td>
                <td className="border border-slate-500 px-2 py-2 text-right font-mono tabular-nums">-</td>
                <td className="border border-slate-500 px-2 py-2 text-right font-mono tabular-nums">-</td>
                <td className="border border-slate-500 px-2 py-2 text-right font-mono tabular-nums">-</td>
                <td className="border border-slate-500 px-2 py-2 text-right font-mono tabular-nums">
                  {fmtCell(profitColAdd)}
                </td>
                <td className="border border-slate-500 px-2 py-2 text-right font-mono tabular-nums">
                  {fmtCell(lossColAdd)}
                </td>
                <td className="border border-slate-500 px-2 py-2 text-right font-mono tabular-nums">
                  {fmtCell(lossColAdd)}
                </td>
                <td className="border border-slate-500 px-2 py-2 text-right font-mono tabular-nums">
                  {fmtCell(profitColAdd)}
                </td>
              </tr>

              {/* TOTAL AKHIR SEIMBANG */}
              <tr className="bg-navy-900 text-white font-bold">
                <td colSpan={2} className="border border-slate-900 px-2.5 py-2.5 uppercase">
                  Total Akhir Seimbang
                </td>
                <td className="border border-slate-700 px-2 py-2.5 text-right font-mono tabular-nums">
                  {fmtCell(worksheet.totals.tbDebit)}
                </td>
                <td className="border border-slate-700 px-2 py-2.5 text-right font-mono tabular-nums">
                  {fmtCell(worksheet.totals.tbCredit)}
                </td>
                <td className="border border-slate-700 px-2 py-2.5 text-right font-mono tabular-nums">
                  {fmtCell(worksheet.totals.adjDebit)}
                </td>
                <td className="border border-slate-700 px-2 py-2.5 text-right font-mono tabular-nums">
                  {fmtCell(worksheet.totals.adjCredit)}
                </td>
                <td className="border border-slate-700 px-2 py-2.5 text-right font-mono tabular-nums">
                  {fmtCell(worksheet.totals.nsdDebit)}
                </td>
                <td className="border border-slate-700 px-2 py-2.5 text-right font-mono tabular-nums">
                  {fmtCell(worksheet.totals.nsdCredit)}
                </td>
                <td className="border border-slate-700 px-2 py-2.5 text-right font-mono tabular-nums">
                  {fmtCell(worksheet.finalBalancedTotals.isDebit)}
                </td>
                <td className="border border-slate-700 px-2 py-2.5 text-right font-mono tabular-nums">
                  {fmtCell(worksheet.finalBalancedTotals.isCredit)}
                </td>
                <td className="border border-slate-700 px-2 py-2.5 text-right font-mono tabular-nums">
                  {fmtCell(worksheet.finalBalancedTotals.bsDebit)}
                </td>
                <td className="border border-slate-700 px-2 py-2.5 text-right font-mono tabular-nums">
                  {fmtCell(worksheet.finalBalancedTotals.bsCredit)}
                </td>
              </tr>
            </tfoot>
          </table>

          {/* Signature Block */}
          <div className="mt-8 pt-5 border-t border-slate-200 grid grid-cols-2 gap-8 text-xs text-slate-800">
            <div>
              <div className="text-slate-500">Disusun &amp; Direkonsiliasi Oleh,</div>
              <div className="font-semibold text-slate-900 mt-0.5">Konsultan Akuntansi</div>
              <div className="h-16" />
              <div className="inline-block min-w-[200px] border-b border-slate-900 pb-0.5 font-bold text-slate-950">
                {client.consultantName || 'Konsultan Akuntansi'}
              </div>
            </div>
            <div className="text-right">
              <div className="text-slate-500">
                {client.address?.split(',')[0]?.trim() || 'Jakarta'}, {formatDateID(endDate)}
              </div>
              <div className="font-semibold text-slate-900 mt-0.5">
                Mengetahui, {client.name}
              </div>
              <div className="h-16" />
              <div className="inline-block min-w-[200px] border-b border-slate-900 pb-0.5 font-bold text-slate-950">
                {client.directorName || 'Direktur Utama'}
              </div>
              <div className="text-[11px] text-slate-600 mt-0.5">Direktur Utama</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
