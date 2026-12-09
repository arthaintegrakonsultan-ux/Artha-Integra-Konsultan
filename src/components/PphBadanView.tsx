import React, { useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  FileSpreadsheet,
  Link2,
  Plus,
  Printer,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  ClientCompany,
  FiscalAdjustment,
  NominativeCategory,
  NominativeExpenseRecord,
  PphBadanConfig,
  PphTariffScheme,
} from '../types/accounting';
import { computeFiscalIncomeSheet, FiscalLineRow } from '../utils/accountingEngine';
import { downloadImportTemplate } from '../utils/exportUtils';
import { formatIDR, generateId } from '../utils/formatters';

interface PphBadanViewProps {
  client: ClientCompany;
  startDate: string;
  endDate: string;
  onUpdatePphConfig: (next: PphBadanConfig) => void;
  onExportExcel: () => void;
  onAddNominative: (record: NominativeExpenseRecord) => void;
  onImportNominatives: (records: NominativeExpenseRecord[]) => void;
  onToggleNominativeProof: (id: string) => void;
  onDeleteNominative: (id: string) => void;
  onExportNominativeExcel: () => void;
}

const PNL_CATEGORIES = new Set([
  'pendapatan',
  'retur_penjualan',
  'hpp_produksi',
  'beban_operasional',
  'pendapatan_lain',
  'beban_lain',
]);

const BULAN_ID = [
  'JANUARI',
  'FEBRUARI',
  'MARET',
  'APRIL',
  'MEI',
  'JUNI',
  'JULI',
  'AGUSTUS',
  'SEPTEMBER',
  'OKTOBER',
  'NOVEMBER',
  'DESEMBER',
];

function formatCutOffIndonesian(isoDate: string, fallbackYear: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate || '');
  if (!match) return `31 DESEMBER ${fallbackYear || '2026'}`;
  const [, yyyy, mm, dd] = match;
  const monthIdx = Number(mm) - 1;
  const monthName = BULAN_ID[monthIdx] || 'DESEMBER';
  return `${Number(dd)} ${monthName} ${yyyy}`;
}

function fmtNum(val: number, zeroDisplay: '' | '-' | '0' = '-'): string {
  const rounded = Math.round(val);
  if (rounded === 0) return zeroDisplay;
  const absFormatted = new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 0,
  }).format(Math.abs(rounded));
  return rounded < 0 ? `(${absFormatted})` : absFormatted;
}

function parseExcelDateString(raw: unknown, fallbackYear: string): string {
  if (typeof raw === 'number' && raw > 25000 && raw < 80000) {
    const utcMs = Math.round((raw - 25569) * 86_400_000);
    return new Date(utcMs).toISOString().slice(0, 10);
  }
  const str = String(raw || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  const dmy = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(str);
  if (dmy) {
    return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  }
  return `${fallbackYear}-01-15`;
}

export const PphBadanView: React.FC<PphBadanViewProps> = ({
  client,
  startDate,
  endDate,
  onUpdatePphConfig,
  onExportExcel,
  onAddNominative,
  onImportNominatives,
  onToggleNominativeProof,
  onDeleteNominative,
  onExportNominativeExcel,
}) => {
  const [activeTab, setActiveTab] = useState<'spt_1771' | 'nominatif'>('spt_1771');

  const sheet = useMemo(
    () => computeFiscalIncomeSheet(client, startDate, endDate),
    [client, startDate, endDate]
  );

  const pnlAccounts = useMemo(
    () => client.accounts.filter((a) => PNL_CATEGORIES.has(a.category)),
    [client.accounts]
  );

  const nominativeAccounts = useMemo(
    () =>
      client.accounts.filter(
        (a) =>
          a.category === 'beban_operasional' ||
          a.category === 'beban_lain'
      ),
    [client.accounts]
  );

  const [showCustomForm, setShowCustomForm] = useState(false);
  const [adjType, setAdjType] = useState<'positif' | 'negatif'>('positif');
  const [adjAccountCode, setAdjAccountCode] = useState<string>('');
  const [adjDesc, setAdjDesc] = useState('');
  const [adjAmount, setAdjAmount] = useState('');
  const [adjNotes, setAdjNotes] = useState('');

  // Inline table cell edit state: { rowKey, side: 'pos' | 'neg' }
  const [editingCell, setEditingCell] = useState<{ rowKey: string; side: 'pos' | 'neg' } | null>(null);
  const [editingValue, setEditingValue] = useState('');

  // Daftar Nominatif Form State
  const [nomDate, setNomDate] = useState(`${client.fiscalYear || '2026'}-03-10`);
  const [nomCategory, setNomCategory] = useState<NominativeCategory>('entertainment');
  const [nomAccountCode, setNomAccountCode] = useState('6-1700');
  const [nomPlaceAndType, setNomPlaceAndType] = useState('');
  const [nomAddress, setNomAddress] = useState('');
  const [nomAmount, setNomAmount] = useState('');
  const [nomRecipientName, setNomRecipientName] = useState('');
  const [nomRecipientPosition, setNomRecipientPosition] = useState('');
  const [nomRecipientCompany, setNomRecipientCompany] = useState('');
  const [nomBusinessType, setNomBusinessType] = useState('');
  const [nomRecipientNpwp, setNomRecipientNpwp] = useState('');
  const [nomHasProof, setNomHasProof] = useState(true);
  const [nomNotes, setNomNotes] = useState('');
  const [nomImportFeedback, setNomImportFeedback] = useState<string | null>(null);
  const nomFileInputRef = useRef<HTMLInputElement>(null);

  const autoLinkedRows = useMemo(() => {
    const all = [
      ...sheet.sales.rows,
      ...sheet.cogs.rows,
      ...sheet.opex.rows,
      ...sheet.otherItems.rows,
    ];
    return all.filter((r) => r.autoRuleType || r.isAutoApplied || r.isExcluded || r.isOverridden);
  }, [sheet]);

  const handleToggleExcludeRow = (rowKey: string) => {
    const currentExcluded = client.pphConfig.excludedAutoAccountCodes || [];
    const currentOverrides = { ...(client.pphConfig.rowOverrides || {}) };
    const isExcluded = currentExcluded.includes(rowKey);

    delete currentOverrides[rowKey];
    const nextExcluded = isExcluded
      ? currentExcluded.filter((c) => c !== rowKey)
      : [...currentExcluded, rowKey];

    onUpdatePphConfig({
      ...client.pphConfig,
      excludedAutoAccountCodes: nextExcluded,
      rowOverrides: currentOverrides,
    });
  };

  const handleResetRowOverride = (rowKey: string) => {
    const nextExcluded = (client.pphConfig.excludedAutoAccountCodes || []).filter((c) => c !== rowKey);
    const nextOverrides = { ...(client.pphConfig.rowOverrides || {}) };
    delete nextOverrides[rowKey];
    onUpdatePphConfig({
      ...client.pphConfig,
      excludedAutoAccountCodes: nextExcluded,
      rowOverrides: nextOverrides,
    });
  };

  const startInlineEdit = (row: FiscalLineRow, side: 'pos' | 'neg') => {
    if (!row.accountCode) return;
    setEditingCell({ rowKey: row.accountCode, side });
    const val = side === 'pos' ? row.positiveAdj : row.negativeAdj;
    setEditingValue(val > 0 ? String(Math.round(val)) : '');
  };

  const commitInlineEdit = (row: FiscalLineRow) => {
    if (!editingCell || !row.accountCode) {
      setEditingCell(null);
      return;
    }
    const parsed = Math.max(0, Math.round(Number(editingValue) || 0));
    const currentOverrides = { ...(client.pphConfig.rowOverrides || {}) };
    const existing = currentOverrides[row.accountCode];

    const nextPos = editingCell.side === 'pos' ? parsed : existing?.positiveAdj ?? row.positiveAdj;
    const nextNeg = editingCell.side === 'neg' ? parsed : existing?.negativeAdj ?? row.negativeAdj;

    currentOverrides[row.accountCode] = {
      positiveAdj: nextPos,
      negativeAdj: nextNeg,
    };

    const nextExcluded = (client.pphConfig.excludedAutoAccountCodes || []).filter(
      (c) => c !== row.accountCode
    );

    onUpdatePphConfig({
      ...client.pphConfig,
      excludedAutoAccountCodes: nextExcluded,
      rowOverrides: currentOverrides,
    });
    setEditingCell(null);
  };

  const handleAddAdjustment = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(adjAmount) || 0;
    const selectedAcc = pnlAccounts.find((a) => a.code === adjAccountCode);
    const finalDesc =
      adjDesc.trim() || (selectedAcc ? `Koreksi ${selectedAcc.name}` : '');
    if (!finalDesc || amt <= 0) return;

    const item: FiscalAdjustment = {
      id: generateId('adj'),
      type: adjType,
      accountCode: adjAccountCode || undefined,
      description: finalDesc,
      amount: amt,
      notes: adjNotes.trim() || undefined,
    };
    onUpdatePphConfig({
      ...client.pphConfig,
      adjustments: [...client.pphConfig.adjustments, item],
    });
    setAdjDesc('');
    setAdjAmount('');
    setAdjNotes('');
  };

  const handleDeleteAdjustment = (id: string) => {
    onUpdatePphConfig({
      ...client.pphConfig,
      adjustments: client.pphConfig.adjustments.filter((a) => a.id !== id),
    });
  };

  const handleUpdateRefCode = (rowKey: string, value: string) => {
    onUpdatePphConfig({
      ...client.pphConfig,
      accountRefs: {
        ...(client.pphConfig.accountRefs || {}),
        [rowKey]: value,
      },
    });
  };

  const handleCategoryChange = (cat: NominativeCategory) => {
    setNomCategory(cat);
    if (cat === 'entertainment' && nomAccountCode === '6-1400') {
      setNomAccountCode('6-1700');
    } else if (cat === 'promosi' && nomAccountCode === '6-1700') {
      setNomAccountCode('6-1400');
    }
  };

  const handleSubmitNominative = (e: React.FormEvent) => {
    e.preventDefault();
    const amountVal = Math.max(0, Math.round(Number(nomAmount) || 0));
    if (!nomPlaceAndType.trim() || !nomRecipientName.trim() || amountVal <= 0) return;

    const record: NominativeExpenseRecord = {
      id: generateId('nom'),
      date: nomDate,
      category: nomCategory,
      accountCode: nomAccountCode || (nomCategory === 'entertainment' ? '6-1700' : '6-1400'),
      placeAndType: nomPlaceAndType.trim(),
      address: nomAddress.trim() || '-',
      amount: amountVal,
      recipientName: nomRecipientName.trim(),
      recipientPosition: nomRecipientPosition.trim() || '-',
      recipientCompany: nomRecipientCompany.trim() || '-',
      businessType: nomBusinessType.trim() || '-',
      recipientNpwp: nomRecipientNpwp.trim() || '-',
      hasProof: nomHasProof,
      notes: nomNotes.trim() || undefined,
    };
    onAddNominative(record);
    setNomPlaceAndType('');
    setNomAddress('');
    setNomAmount('');
    setNomRecipientName('');
    setNomRecipientPosition('');
    setNomRecipientCompany('');
    setNomBusinessType('');
    setNomRecipientNpwp('');
    setNomNotes('');
  };

  const handleImportNominativeFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setNomImportFeedback(null);
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const firstSheet = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, { defval: '' });
      const fallbackYear = client.fiscalYear || '2026';

      const parsed: NominativeExpenseRecord[] = [];
      for (const row of rows) {
        const norm = new Map<string, unknown>();
        Object.entries(row).forEach(([k, v]) => {
          norm.set(k.toLowerCase().replace(/[^a-z0-9]/g, ''), v);
        });
        const getVal = (...keys: string[]) => {
          for (const k of keys) {
            const v = norm.get(k);
            if (v !== undefined && String(v).trim() !== '') return v;
          }
          return '';
        };

        const rawAmt = Number(
          String(getVal('jumlah', 'nominal', 'amount', 'nilai') || '0').replace(/[^0-9.-]/g, '')
        );
        const placeAndType = String(
          getVal('tempatjenis', 'tempatdanjenis', 'uraian', 'placeandtype', 'jenisbentuk')
        ).trim();
        const recipientName = String(
          getVal('namarelasi', 'namapenerima', 'recipientname', 'penerima', 'nama')
        ).trim();

        if (!placeAndType || !recipientName || !(rawAmt > 0)) continue;

        const rawKat = String(getVal('kategori', 'jenis', 'category')).toLowerCase();
        const category: NominativeCategory =
          rawKat.includes('promo') || rawKat.includes('iklan') ? 'promosi' : 'entertainment';
        const rawProof = String(getVal('buktisah', 'buktipendukung', 'hasproof', 'bukti')).toLowerCase();
        const hasProof =
          rawProof === '' || rawProof === 'ya' || rawProof === 'yes' || rawProof === 'true' || rawProof === '1' || rawProof === 'sah';

        parsed.push({
          id: generateId('nom'),
          date: parseExcelDateString(getVal('tanggal', 'date', 'tgl'), fallbackYear),
          category,
          accountCode:
            String(getVal('kodeakun', 'accountcode', 'akun')).trim() ||
            (category === 'entertainment' ? '6-1700' : '6-1400'),
          placeAndType,
          address: String(getVal('alamat', 'address', 'lokasi')).trim() || '-',
          amount: Math.round(rawAmt),
          recipientName,
          recipientPosition: String(getVal('jabatan', 'posisi', 'recipientposition')).trim() || '-',
          recipientCompany: String(getVal('perusahaan', 'namaperusahaan', 'recipientcompany')).trim() || '-',
          businessType: String(getVal('jenisusaha', 'bidangusaha', 'businesstype')).trim() || '-',
          recipientNpwp: String(getVal('npwp', 'npwpnik', 'nik', 'recipientnpwp')).trim() || '-',
          hasProof,
          notes: String(getVal('catatan', 'keterangan', 'notes')).trim() || undefined,
        });
      }

      if (parsed.length === 0) {
        setNomImportFeedback('Tidak ada baris Daftar Nominatif yang valid pada file Excel.');
      } else {
        onImportNominatives(parsed);
        setNomImportFeedback(`${parsed.length} baris Daftar Nominatif berhasil diimpor.`);
      }
    } catch {
      setNomImportFeedback('Gagal membaca file Excel Daftar Nominatif.');
    } finally {
      if (nomFileInputRef.current) nomFileInputRef.current.value = '';
    }
  };

  const { pph } = sheet;
  const periodYear = endDate?.slice(0, 4) || client.fiscalYear || '2026';
  const cutOffLabel = formatCutOffIndonesian(endDate, client.fiscalYear);
  const nominatives = client.nominativeList || [];
  const totalNominativeAll = nominatives.reduce((s, n) => s + n.amount, 0);
  const entertainmentPnlRow = sheet.opex.rows.find((r) => r.accountCode === '6-1700');
  const commercialEntertainmentTotal = Math.max(0, entertainmentPnlRow?.commercial || 0);
  const uncoveredEntertainment = Math.max(
    0,
    commercialEntertainmentTotal - pph.nominativeEntertainmentTotal
  );

  const renderInteractiveRow = (
    r: FiscalLineRow,
    zeroDisplayForCommercial: '' | '-' = '',
    zeroDisplayForFiscal: '' | '-' = ''
  ) => {
    const canEditRow = Boolean(r.accountCode);
    const isEditingPos = Boolean(canEditRow && editingCell && editingCell.rowKey === r.accountCode && editingCell.side === 'pos');
    const isEditingNeg = Boolean(canEditRow && editingCell && editingCell.rowKey === r.accountCode && editingCell.side === 'neg');

    return (
      <tr key={r.key} className="group hover:bg-slate-50/70">
        <td className="border-x border-slate-900 pl-6 pr-3 py-0.5">
          <div className="flex items-center justify-between gap-2">
            <span>{r.label}</span>
            {canEditRow && (r.isAutoApplied || r.isExcluded || r.isOverridden) && (
              <span className="no-print inline-flex items-center gap-1.5 text-[11px] shrink-0">
                {r.isAutoApplied && !r.isExcluded && !r.isOverridden && (
                  <button
                    type="button"
                    onClick={() => handleToggleExcludeRow(r.accountCode!)}
                    title={r.autoReason || 'Klik jika biaya ini seharusnya TIDAK masuk koreksi fiskal'}
                    className="text-navy-700 hover:text-red-700 underline decoration-dotted"
                  >
                    Kecualikan
                  </button>
                )}
                {(r.isExcluded || r.isOverridden) && (
                  <button
                    type="button"
                    onClick={() => handleResetRowOverride(r.accountCode!)}
                    title="Kembalikan sesuai link otomatis Laba Rugi"
                    className="text-gold-700 hover:text-navy-900 underline decoration-dotted"
                  >
                    {r.isExcluded ? 'Dikecualikan · Aktifkan' : 'Reset Otomatis'}
                  </button>
                )}
              </span>
            )}
          </div>
        </td>
        <td className="border-x border-slate-900 px-1 py-0.5 text-center">
          <input
            type="text"
            value={r.refCode}
            onChange={(e) => handleUpdateRefCode(r.key, e.target.value)}
            aria-label={`Ref ${r.label}`}
            className="w-full text-center bg-transparent text-xs focus:outline-none focus:bg-navy-50"
          />
        </td>
        <td className="border-x border-slate-900 px-3 py-0.5 text-right font-mono tabular-nums">
          {fmtNum(r.commercial, zeroDisplayForCommercial)}
        </td>
        <td
          className={`border-x border-slate-900 px-3 py-0.5 text-right font-mono tabular-nums ${
            canEditRow ? 'cursor-pointer hover:bg-gold-50/70' : ''
          }`}
          onClick={() => {
            if (canEditRow && !isEditingPos) startInlineEdit(r, 'pos');
          }}
          title={canEditRow ? 'Klik untuk ubah/koreksi positif baris ini' : undefined}
        >
          {isEditingPos ? (
            <input
              type="number"
              min="0"
              autoFocus
              value={editingValue}
              onChange={(e) => setEditingValue(e.target.value)}
              onBlur={() => commitInlineEdit(r)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitInlineEdit(r);
                if (e.key === 'Escape') setEditingCell(null);
              }}
              className="w-full text-right font-mono text-xs bg-white border border-navy-500 rounded px-1 py-0.5 focus:outline-none"
            />
          ) : (
            fmtNum(r.positiveAdj, '')
          )}
        </td>
        <td
          className={`border-x border-slate-900 px-3 py-0.5 text-right font-mono tabular-nums ${
            canEditRow ? 'cursor-pointer hover:bg-gold-50/70' : ''
          }`}
          onClick={() => {
            if (canEditRow && !isEditingNeg) startInlineEdit(r, 'neg');
          }}
          title={canEditRow ? 'Klik untuk ubah/koreksi negatif baris ini' : undefined}
        >
          {isEditingNeg ? (
            <input
              type="number"
              min="0"
              autoFocus
              value={editingValue}
              onChange={(e) => setEditingValue(e.target.value)}
              onBlur={() => commitInlineEdit(r)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitInlineEdit(r);
                if (e.key === 'Escape') setEditingCell(null);
              }}
              className="w-full text-right font-mono text-xs bg-white border border-navy-500 rounded px-1 py-0.5 focus:outline-none"
            />
          ) : (
            fmtNum(r.negativeAdj, '')
          )}
        </td>
        <td className="border-x border-slate-900 px-3 py-0.5 text-right font-mono tabular-nums">
          {fmtNum(r.fiscal, zeroDisplayForFiscal)}
        </td>
      </tr>
    );
  };

  return (
    <div className="space-y-6">
      {/* Toolbar & Sub-view Switcher */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={() => setActiveTab('spt_1771')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'spt_1771'
                  ? 'bg-navy-800 text-white'
                  : 'text-slate-700 hover:text-navy-900'
              }`}
            >
              SPT 1771 &amp; Angsuran PPh 25
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('nominatif')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'nominatif'
                  ? 'bg-navy-800 text-white'
                  : 'text-slate-700 hover:text-navy-900'
              }`}
            >
              Lampiran Daftar Nominatif ({nominatives.length})
            </button>
          </div>

          <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-600">
            <Link2 className="w-4 h-4 text-navy-700 shrink-0" />
            <span>
              Terhubung Laba Rugi, Aset Tetap, Buku Besar &amp; Nominatif —{' '}
              <span className="font-semibold text-navy-900">{client.name}</span>
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-navy-800 whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Cetak / PDF</span>
          </button>
          <button
            type="button"
            onClick={activeTab === 'spt_1771' ? onExportExcel : onExportNominativeExcel}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-navy-800 hover:bg-navy-900 text-xs font-medium text-white whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{activeTab === 'spt_1771' ? 'Ekspor Excel SPT' : 'Ekspor Excel Nominatif'}</span>
          </button>
        </div>
      </div>

      {activeTab === 'spt_1771' ? (
        <>
          {/* Top Controls Deck (No-Print): Auto-Link Settings, Tax Credits, PPh 25 & Exclusions */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start no-print">
            {/* Left: Scheme, Live-Linked Tax Credits & PPh 25 Basis */}
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-sm font-bold text-navy-900">
                  Skema Tarif, Kredit Pajak &amp; Angsuran PPh 25
                </h2>
                <span className="text-[11px] font-medium text-slate-500">
                  Laba Komersial:{' '}
                  <strong className="font-mono tabular-nums text-navy-900">
                    {formatIDR(pph.commercialProfitBeforeTax)}
                  </strong>
                </span>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Skema Tarif PPh Badan
                </label>
                <select
                  value={client.pphConfig.scheme}
                  onChange={(e) =>
                    onUpdatePphConfig({
                      ...client.pphConfig,
                      scheme: e.target.value as PphTariffScheme,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm bg-white focus:border-navy-700 focus:outline-none"
                >
                  <option value="pasal_31e">
                    Pasal 31E UU PPh (Fasilitas s/d 4,8M &amp; Non-Fasilitas s/d 50M)
                  </option>
                  <option value="pasal_17">
                    Pasal 17 Tarif Umum (22% dari Penghasilan Kena Pajak)
                  </option>
                  <option value="pp_55_final">
                    PP 55/2022 Final UMKM (0,5% dari Omzet)
                  </option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Omzet Laba Rugi (Override Opsional)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={client.pphConfig.grossTurnoverOverride || ''}
                    onChange={(e) =>
                      onUpdatePphConfig({
                        ...client.pphConfig,
                        grossTurnoverOverride: Number(e.target.value) || undefined,
                      })
                    }
                    placeholder={`Otomatis Laba Rugi: ${Math.round(sheet.sales.totalCommercial)}`}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums text-right focus:border-navy-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Kredit PPh 22 · Buku Besar: {formatIDR(pph.ledgerPph22Credit)}
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={client.pphConfig.pph22Credit || ''}
                    onChange={(e) =>
                      onUpdatePphConfig({
                        ...client.pphConfig,
                        pph22Credit: Number(e.target.value) || 0,
                      })
                    }
                    placeholder="Tambahan manual (opsional)"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums text-right focus:border-navy-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    PPh 23 · Buku Besar: {formatIDR(pph.ledgerPph23Credit)}
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={client.pphConfig.pph23Credit || ''}
                    onChange={(e) =>
                      onUpdatePphConfig({
                        ...client.pphConfig,
                        pph23Credit: Number(e.target.value) || 0,
                      })
                    }
                    placeholder="Tambahan manual (opsional)"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums text-right focus:border-navy-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    PPh 25/29 · Buku Besar: {formatIDR(pph.ledgerPph25Credit)}
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={client.pphConfig.pph25Credit || ''}
                    onChange={(e) =>
                      onUpdatePphConfig({
                        ...client.pphConfig,
                        pph25Credit: Number(e.target.value) || 0,
                      })
                    }
                    placeholder="Tambahan manual (opsional)"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums text-right focus:border-navy-700 focus:outline-none"
                  />
                </div>
              </div>

              {/* Dasar Angsuran PPh Pasal 25 Tahun Berikutnya */}
              <div className="border-t border-slate-100 pt-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-navy-900">
                    Parameter Angsuran PPh Pasal 25 Tahun Berikutnya
                  </span>
                  <span className="text-xs font-mono tabular-nums font-bold text-navy-800">
                    {formatIDR(pph.pph25MonthlyInstallment)} / bln
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Penghasilan Tidak Teratur
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={client.pphConfig.pph25IrregularIncome || ''}
                      onChange={(e) =>
                        onUpdatePphConfig({
                          ...client.pphConfig,
                          pph25IrregularIncome: Number(e.target.value) || 0,
                        })
                      }
                      placeholder="0"
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono tabular-nums text-right focus:border-navy-700 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Kompensasi Kerugian Fiskal
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={client.pphConfig.pph25LossCompensation || ''}
                      onChange={(e) =>
                        onUpdatePphConfig({
                          ...client.pphConfig,
                          pph25LossCompensation: Number(e.target.value) || 0,
                        })
                      }
                      placeholder="0"
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono tabular-nums text-right focus:border-navy-700 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Bulan Dasar (1-12)
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="12"
                      value={client.pphConfig.pph25PriorYearMonths ?? 12}
                      onChange={(e) => {
                        const raw = Math.round(Number(e.target.value) || 12);
                        onUpdatePphConfig({
                          ...client.pphConfig,
                          pph25PriorYearMonths: Math.max(1, Math.min(12, raw)),
                        });
                      }}
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono tabular-nums text-right focus:border-navy-700 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-2 pt-1 text-xs text-slate-700">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={client.pphConfig.autoLinkFiscalAdjustments !== false}
                    onChange={(e) =>
                      onUpdatePphConfig({
                        ...client.pphConfig,
                        autoLinkFiscalAdjustments: e.target.checked,
                      })
                    }
                    className="rounded border-slate-300 text-navy-800 focus:ring-navy-700"
                  />
                  <span>Otomatis koreksi akun Laba Rugi objek koreksi (Jamuan non-nominatif, Sumbangan, CKPN, Denda, Jasa Giro)</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={client.pphConfig.autoIncludeAssetFiscalDiff}
                    onChange={(e) =>
                      onUpdatePphConfig({
                        ...client.pphConfig,
                        autoIncludeAssetFiscalDiff: e.target.checked,
                      })
                    }
                    className="rounded border-slate-300 text-navy-800 focus:ring-navy-700"
                  />
                  <span>Otomatis masukkan selisih penyusutan komersial vs fiskal dari Aset Tetap</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={client.pphConfig.autoLinkTaxCredits !== false}
                    onChange={(e) =>
                      onUpdatePphConfig({
                        ...client.pphConfig,
                        autoLinkTaxCredits: e.target.checked,
                      })
                    }
                    className="rounded border-slate-300 text-navy-800 focus:ring-navy-700"
                  />
                  <span>Otomatis tarik Kredit Pajak PPh 22/23/25 dari Buku Besar (akun 1-18xx)</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(client.pphConfig.includePphInAfterTaxRow)}
                    onChange={(e) =>
                      onUpdatePphConfig({
                        ...client.pphConfig,
                        includePphInAfterTaxRow: e.target.checked,
                      })
                    }
                    className="rounded border-slate-300 text-navy-800 focus:ring-navy-700"
                  />
                  <span>Tampilkan pengurangan beban PPh Badan pada baris Laba Setelah Pajak</span>
                </label>
              </div>
            </div>

            {/* Right: Auto-Linked Corrections Review + Nominatif Link + Optional Custom Correction */}
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="font-display text-sm font-bold text-navy-900">
                    Kontrol Pengecualian &amp; Koreksi Fiskal
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Pos ditarik otomatis dari Laba Rugi dan disaring dengan Lampiran Daftar Nominatif.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('nominatif')}
                  className="text-xs font-semibold text-navy-800 hover:text-navy-950 underline decoration-dotted shrink-0"
                >
                  Kelola Nominatif ({formatIDR(pph.nominativeEntertainmentTotal + pph.nominativePromotionTotal)}) →
                </button>
              </div>

              {autoLinkedRows.length > 0 ? (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg max-h-52 overflow-y-auto">
                  {autoLinkedRows.map((row) => {
                    const netCorr = row.positiveAdj > 0 ? row.positiveAdj : row.negativeAdj;
                    const corrLabel =
                      row.isExcluded
                        ? 'Dikecualikan'
                        : row.positiveAdj > 0
                        ? `Positif (+) ${formatIDR(row.positiveAdj)}`
                        : row.negativeAdj > 0
                        ? `Negatif (-) ${formatIDR(row.negativeAdj)}`
                        : 'Tidak Dikoreksi (Ber-Nominatif)';
                    return (
                      <div
                        key={row.key}
                        className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-medium text-slate-900 truncate">
                            {row.accountCode && row.accountCode !== 'asset_fiscal_diff'
                              ? `${row.accountCode} · `
                              : ''}
                            {row.label}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate" title={row.autoReason}>
                            Laba Rugi: <span className="font-mono tabular-nums">{formatIDR(Math.abs(row.commercial))}</span>
                            {' · '}
                            <span
                              className={
                                row.isExcluded
                                  ? 'text-slate-500'
                                  : row.positiveAdj > 0
                                  ? 'text-navy-800 font-semibold'
                                  : row.negativeAdj > 0
                                  ? 'text-gold-700 font-semibold'
                                  : 'text-emerald-700 font-semibold'
                              }
                            >
                              {corrLabel}
                            </span>
                          </div>
                        </div>
                        {row.accountCode && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            {row.isOverridden ? (
                              <button
                                type="button"
                                onClick={() => handleResetRowOverride(row.accountCode!)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-medium text-navy-800"
                              >
                                <RotateCcw className="w-3 h-3" />
                                <span>Reset</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleToggleExcludeRow(row.accountCode!)}
                                className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors ${
                                  row.isExcluded
                                    ? 'bg-navy-800 text-white hover:bg-navy-900'
                                    : netCorr > 0
                                    ? 'border border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                                    : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                                }`}
                              >
                                {row.isExcluded ? 'Aktifkan Koreksi' : 'Kecualikan'}
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="border border-dashed border-slate-200 rounded-lg px-4 py-3 text-xs text-slate-500">
                  Belum ada pos objek koreksi fiskal otomatis pada Laba Rugi periode ini. Anda tetap dapat mengklik langsung kolom koreksi di baris tabel mana pun bila ada biaya yang perlu disesuaikan.
                </div>
              )}

              {/* Optional extra off-P&L adjustments */}
              <div className="border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setShowCustomForm((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-navy-800 hover:text-navy-900"
                >
                  {showCustomForm ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  <span>
                    Tambah Koreksi Khusus di Luar Baris Laba Rugi ({client.pphConfig.adjustments.length})
                  </span>
                </button>

                {showCustomForm && (
                  <form onSubmit={handleAddAdjustment} className="mt-3 space-y-2.5">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <select
                        value={adjType}
                        onChange={(e) => setAdjType(e.target.value as 'positif' | 'negatif')}
                        className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white focus:border-navy-700 focus:outline-none"
                      >
                        <option value="positif">Koreksi Positif (+)</option>
                        <option value="negatif">Koreksi Negatif (-)</option>
                      </select>

                      <select
                        value={adjAccountCode}
                        onChange={(e) => setAdjAccountCode(e.target.value)}
                        className="sm:col-span-2 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white focus:border-navy-700 focus:outline-none"
                      >
                        <option value="">-- Pos Khusus / Kompensasi Kerugian --</option>
                        {pnlAccounts.map((acc) => (
                          <option key={acc.code} value={acc.code}>
                            {acc.code} — {acc.name}
                          </option>
                        ))}
                      </select>

                      <input
                        type="text"
                        value={adjDesc}
                        onChange={(e) => setAdjDesc(e.target.value)}
                        placeholder="Keterangan koreksi khusus"
                        className="sm:col-span-2 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:border-navy-700 focus:outline-none"
                      />

                      <input
                        type="number"
                        min="1"
                        required
                        value={adjAmount}
                        onChange={(e) => setAdjAmount(e.target.value)}
                        placeholder="Nominal (Rp)"
                        className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono tabular-nums text-right focus:border-navy-700 focus:outline-none"
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="text"
                        value={adjNotes}
                        onChange={(e) => setAdjNotes(e.target.value)}
                        placeholder="Catatan / Dasar hukum (opsional)"
                        className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:border-navy-700 focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-navy-800 hover:bg-navy-900 text-xs font-medium text-white whitespace-nowrap shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Simpan</span>
                      </button>
                    </div>
                  </form>
                )}

                {client.pphConfig.adjustments.length > 0 && (
                  <div className="mt-2.5 divide-y divide-slate-100 border border-slate-200 rounded-lg max-h-28 overflow-y-auto">
                    {client.pphConfig.adjustments.map((adj) => (
                      <div
                        key={adj.id}
                        className="px-3 py-1.5 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0 truncate">
                          <span
                            className={`font-semibold mr-1.5 ${
                              adj.type === 'positif' ? 'text-navy-700' : 'text-gold-600'
                            }`}
                          >
                            [{adj.type === 'positif' ? '+' : '-'}]
                          </span>
                          <span className="text-slate-800">{adj.description}</span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono tabular-nums font-semibold text-navy-900">
                            {formatIDR(adj.amount)}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleDeleteAdjustment(adj.id)}
                            className="p-1 text-slate-400 hover:text-red-600"
                            title="Hapus koreksi"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Main Formal Tax Report: LAPORAN RUGI LABA FISKAL + PPH 29 + ANGSURAN PPH 25 */}
          <div className="bg-white border border-slate-300 rounded-xl p-5 sm:p-8 print-sheet overflow-x-auto">
            <div className="min-w-[780px]">
              {/* Centered Formal Heading with Optional Client Logo */}
              <div className="flex flex-col items-center text-center mb-5 space-y-1">
                {client.logoDataUrl && (
                  <img
                    src={client.logoDataUrl}
                    alt={`Logo ${client.name}`}
                    referrerPolicy="no-referrer"
                    className="h-12 w-auto max-w-[140px] object-contain mb-1"
                  />
                )}
                <div className="text-xs font-semibold tracking-wide text-slate-600 uppercase">
                  {client.name} · NPWP {client.npwp}
                </div>
                <h2 className="font-display text-lg font-extrabold tracking-tight text-slate-950 uppercase">
                  LAPORAN RUGI LABA FISKAL (SPT 1771)
                </h2>
                <div className="text-sm font-bold text-slate-900 uppercase">
                  {cutOffLabel}
                </div>
              </div>

              <div className="no-print mb-2 flex items-center justify-between text-[11px] text-slate-500">
                <span>
                  Tip: Kolom <strong>KOMERSIAL</strong> &amp; <strong>PER FISKAL</strong> terisi otomatis dari Laba Rugi &amp; Daftar Nominatif. Klik langsung kolom koreksi bila ingin mengubah koreksi per baris.
                </span>
                {editingCell && (
                  <span className="inline-flex items-center gap-1 text-navy-800 font-medium">
                    <Check className="w-3 h-3" /> Tekan Enter untuk menyimpan koreksi baris
                  </span>
                )}
              </div>

              {/* 6-Column Formal Tax P&L Table */}
              <table className="w-full border-collapse border-2 border-slate-900 text-xs sm:text-[13px] text-slate-950">
                <thead>
                  <tr className="bg-[#FCE8D8]">
                    <th
                      rowSpan={2}
                      className="border border-slate-900 px-3 py-2 text-center font-bold w-[36%]"
                    >
                      Description
                    </th>
                    <th
                      colSpan={5}
                      className="border border-slate-900 px-3 py-1.5 text-center font-bold tabular-nums"
                    >
                      {periodYear}
                    </th>
                  </tr>
                  <tr className="bg-[#FCE8D8]">
                    <th className="border border-slate-900 px-2 py-1.5 text-center font-bold w-[6%]">
                      Ref
                    </th>
                    <th className="border border-slate-900 px-3 py-1.5 text-center font-bold w-[14.5%]">
                      KOMERSIAL
                    </th>
                    <th className="border border-slate-900 px-3 py-1.5 text-center font-bold w-[14.5%] leading-tight">
                      KOREKSI FISKAL POSITIF
                    </th>
                    <th className="border border-slate-900 px-3 py-1.5 text-center font-bold w-[14.5%] leading-tight">
                      KOREKSI FISKAL NEGATIVE
                    </th>
                    <th className="border border-slate-900 px-3 py-1.5 text-center font-bold w-[14.5%]">
                      PER FISKAL
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {/* PENJUALAN */}
                  <tr>
                    <td className="border-x border-slate-900 px-3 pt-2 pb-1 font-bold">
                      PENJUALAN :
                    </td>
                    <td className="border-x border-slate-900" />
                    <td className="border-x border-slate-900" />
                    <td className="border-x border-slate-900" />
                    <td className="border-x border-slate-900" />
                    <td className="border-x border-slate-900" />
                  </tr>
                  {sheet.sales.rows.map((r) => renderInteractiveRow(r, '', ''))}
                  <tr className="font-bold">
                    <td className="border-x border-slate-900 pl-8 pr-3 py-1 border-t border-b border-t-slate-900 border-b-slate-900">
                      TOTAL PENJUALAN
                    </td>
                    <td className="border border-slate-900" />
                    <td className="border border-slate-900 px-3 py-1 text-right font-mono tabular-nums">
                      {fmtNum(sheet.sales.totalCommercial, '-')}
                    </td>
                    <td className="border border-slate-900 px-3 py-1 text-right font-mono tabular-nums">
                      {fmtNum(sheet.sales.totalPositiveAdj, '-')}
                    </td>
                    <td className="border border-slate-900 px-3 py-1 text-right font-mono tabular-nums">
                      {fmtNum(sheet.sales.totalNegativeAdj, '-')}
                    </td>
                    <td className="border border-slate-900 px-3 py-1 text-right font-mono tabular-nums">
                      {fmtNum(sheet.sales.totalFiscal, '-')}
                    </td>
                  </tr>

                  <tr>
                    <td className="border-x border-slate-900 h-2.5" />
                    <td className="border-x border-slate-900" />
                    <td className="border-x border-slate-900" />
                    <td className="border-x border-slate-900" />
                    <td className="border-x border-slate-900" />
                    <td className="border-x border-slate-900" />
                  </tr>

                  {/* BIAYA LANGSUNG / HPP */}
                  <tr>
                    <td className="border-x border-slate-900 px-3 py-1 font-bold">
                      BIAYA LANGSUNG
                    </td>
                    <td className="border-x border-slate-900" />
                    <td className="border-x border-slate-900" />
                    <td className="border-x border-slate-900" />
                    <td className="border-x border-slate-900" />
                    <td className="border-x border-slate-900" />
                  </tr>
                  {sheet.cogs.rows.map((r) => renderInteractiveRow(r, '', ''))}
                  <tr className="font-bold">
                    <td className="border border-slate-900 pl-6 pr-3 py-1">TOTAL HPP</td>
                    <td className="border border-slate-900" />
                    <td className="border border-slate-900 px-3 py-1 text-right font-mono tabular-nums">
                      {fmtNum(sheet.cogs.totalCommercial, '-')}
                    </td>
                    <td className="border border-slate-900 px-3 py-1 text-right font-mono tabular-nums">
                      {fmtNum(sheet.cogs.totalPositiveAdj, '-')}
                    </td>
                    <td className="border border-slate-900 px-3 py-1 text-right font-mono tabular-nums">
                      {fmtNum(sheet.cogs.totalNegativeAdj, '-')}
                    </td>
                    <td className="border border-slate-900 px-3 py-1 text-right font-mono tabular-nums">
                      {fmtNum(sheet.cogs.totalFiscal, '-')}
                    </td>
                  </tr>

                  <tr>
                    <td className="border-x border-slate-900 h-2" />
                    <td className="border-x border-slate-900" />
                    <td className="border-x border-slate-900" />
                    <td className="border-x border-slate-900" />
                    <td className="border-x border-slate-900" />
                    <td className="border-x border-slate-900" />
                  </tr>

                  {/* LABA KOTOR */}
                  <tr className="font-bold">
                    <td className="border-x border-t border-b-2 border-slate-900 pl-8 pr-3 py-1">
                      LABA KOTOR
                    </td>
                    <td className="border-x border-t border-b-2 border-slate-900" />
                    <td className="border-x border-t border-b-2 border-slate-900 px-3 py-1 text-right font-mono tabular-nums">
                      {fmtNum(sheet.grossProfit.commercial, '-')}
                    </td>
                    <td className="border-x border-t border-b-2 border-slate-900 px-3 py-1 text-right font-mono tabular-nums">
                      {sheet.grossProfit.positiveAdj !== 0 ? fmtNum(sheet.grossProfit.positiveAdj, '') : ''}
                    </td>
                    <td className="border-x border-t border-b-2 border-slate-900 px-3 py-1 text-right font-mono tabular-nums">
                      {sheet.grossProfit.negativeAdj !== 0 ? fmtNum(sheet.grossProfit.negativeAdj, '') : ''}
                    </td>
                    <td className="border-x border-t border-b-2 border-slate-900 px-3 py-1 text-right font-mono tabular-nums">
                      {fmtNum(sheet.grossProfit.fiscal, '-')}
                    </td>
                  </tr>

                  {/* BIAYA ADM & UMUM */}
                  <tr>
                    <td className="border-x border-slate-900 px-3 pt-2 pb-1 font-bold">
                      BIAYA ADM &amp; UMUM
                    </td>
                    <td className="border-x border-slate-900" />
                    <td className="border-x border-slate-900" />
                    <td className="border-x border-slate-900" />
                    <td className="border-x border-slate-900" />
                    <td className="border-x border-slate-900" />
                  </tr>
                  {sheet.opex.rows.map((r) => renderInteractiveRow(r, '', ''))}
                  <tr className="font-bold">
                    <td className="border border-slate-900 pl-8 pr-3 py-1">
                      TOTAL BIAYA PENJUALAN, ADM &amp; UMUM
                    </td>
                    <td className="border border-slate-900" />
                    <td className="border border-slate-900 px-3 py-1 text-right font-mono tabular-nums">
                      {fmtNum(sheet.opex.totalCommercial, '-')}
                    </td>
                    <td className="border border-slate-900 px-3 py-1 text-right font-mono tabular-nums">
                      {fmtNum(sheet.opex.totalPositiveAdj, '-')}
                    </td>
                    <td className="border border-slate-900 px-3 py-1 text-right font-mono tabular-nums">
                      {fmtNum(sheet.opex.totalNegativeAdj, '-')}
                    </td>
                    <td className="border border-slate-900 px-3 py-1 text-right font-mono tabular-nums">
                      {fmtNum(sheet.opex.totalFiscal, '-')}
                    </td>
                  </tr>

                  <tr>
                    <td className="border-x border-slate-900 h-2" />
                    <td className="border-x border-slate-900" />
                    <td className="border-x border-slate-900" />
                    <td className="border-x border-slate-900" />
                    <td className="border-x border-slate-900" />
                    <td className="border-x border-slate-900" />
                  </tr>

                  {/* Laba Usaha */}
                  <tr className="font-bold">
                    <td className="border border-slate-900 pl-8 pr-3 py-1">Laba Usaha</td>
                    <td className="border border-slate-900" />
                    <td className="border border-slate-900 px-3 py-1 text-right font-mono tabular-nums">
                      {fmtNum(sheet.operatingProfit.commercial, '-')}
                    </td>
                    <td className="border border-slate-900 px-3 py-1 text-right font-mono tabular-nums">
                      {fmtNum(sheet.operatingProfit.positiveAdj, '-')}
                    </td>
                    <td className="border border-slate-900 px-3 py-1 text-right font-mono tabular-nums">
                      {fmtNum(sheet.operatingProfit.negativeAdj, '-')}
                    </td>
                    <td className="border border-slate-900 px-3 py-1 text-right font-mono tabular-nums">
                      {fmtNum(sheet.operatingProfit.fiscal, '-')}
                    </td>
                  </tr>

                  {/* PENDAPATAN & BIAYA DILUAR USAHA */}
                  <tr>
                    <td className="border-x border-slate-900 px-3 pt-2.5 pb-1 font-bold">
                      PENDAPATAN &amp; BIAYA DILUAR USAHA
                    </td>
                    <td className="border-x border-slate-900" />
                    <td className="border-x border-slate-900" />
                    <td className="border-x border-slate-900" />
                    <td className="border-x border-slate-900" />
                    <td className="border-x border-slate-900" />
                  </tr>
                  {sheet.otherItems.rows.map((r) => renderInteractiveRow(r, '-', '-'))}
                  <tr className="font-bold">
                    <td className="border border-slate-900 pl-6 pr-3 py-1">
                      TOTAL PENDAPATAN &amp; BIAYA DILUAR USAHA
                    </td>
                    <td className="border border-slate-900" />
                    <td className="border border-slate-900 px-3 py-1 text-right font-mono tabular-nums">
                      {fmtNum(sheet.otherItems.totalCommercial, '-')}
                    </td>
                    <td className="border border-slate-900 px-3 py-1 text-right font-mono tabular-nums">
                      {fmtNum(sheet.otherItems.totalPositiveAdj, '-')}
                    </td>
                    <td className="border border-slate-900 px-3 py-1 text-right font-mono tabular-nums">
                      {fmtNum(sheet.otherItems.totalNegativeAdj, '-')}
                    </td>
                    <td className="border border-slate-900 px-3 py-1 text-right font-mono tabular-nums">
                      {fmtNum(sheet.otherItems.totalFiscal, '-')}
                    </td>
                  </tr>

                  <tr>
                    <td className="border-x border-slate-900 h-2.5" />
                    <td className="border-x border-slate-900" />
                    <td className="border-x border-slate-900" />
                    <td className="border-x border-slate-900" />
                    <td className="border-x border-slate-900" />
                    <td className="border-x border-slate-900" />
                  </tr>

                  {/* LABA/(RUGI) SEBELUM PAJAK */}
                  <tr className="font-bold">
                    <td className="border-x border-t border-b-2 border-slate-900 pl-8 pr-3 py-1">
                      LABA/(RUGI) SEBELUM PAJAK
                    </td>
                    <td className="border-x border-t border-b-2 border-slate-900" />
                    <td className="border-x border-t border-b-2 border-slate-900 px-3 py-1 text-right font-mono tabular-nums">
                      {fmtNum(sheet.profitBeforeTax.commercial, '-')}
                    </td>
                    <td className="border-x border-t border-b-2 border-slate-900 px-3 py-1 text-right font-mono tabular-nums">
                      {fmtNum(sheet.profitBeforeTax.positiveAdj, '-')}
                    </td>
                    <td className="border-x border-t border-b-2 border-slate-900 px-3 py-1 text-right font-mono tabular-nums">
                      {fmtNum(sheet.profitBeforeTax.negativeAdj, '-')}
                    </td>
                    <td className="border-x border-t border-b-2 border-slate-900 px-3 py-1 text-right font-mono tabular-nums">
                      {fmtNum(sheet.profitBeforeTax.fiscal, '-')}
                    </td>
                  </tr>

                  {/* PPH BADAN */}
                  <tr>
                    <td className="border-x border-slate-900 pl-6 pr-3 pt-3 pb-2">
                      PPH BADAN
                    </td>
                    <td className="border-x border-slate-900" />
                    <td className="border-x border-slate-900 px-3 pt-3 pb-2 text-right font-mono tabular-nums">
                      {client.pphConfig.includePphInAfterTaxRow && pph.taxBeforeCredits > 0
                        ? fmtNum(pph.taxBeforeCredits, '')
                        : ''}
                    </td>
                    <td className="border-x border-slate-900" />
                    <td className="border-x border-slate-900" />
                    <td className="border-x border-slate-900 px-3 pt-3 pb-2 text-right font-mono tabular-nums">
                      {client.pphConfig.includePphInAfterTaxRow && pph.taxBeforeCredits > 0
                        ? fmtNum(pph.taxBeforeCredits, '')
                        : ''}
                    </td>
                  </tr>

                  {/* LABA SETELAH PAJAK */}
                  <tr className="font-bold">
                    <td className="border-x border-t border-b-4 border-b-double border-slate-900 pl-8 pr-3 py-1">
                      LABA SETELAH PAJAK
                    </td>
                    <td className="border-x border-t border-b-4 border-b-double border-slate-900" />
                    <td className="border-x border-t border-b-4 border-b-double border-slate-900 px-3 py-1 text-right font-mono tabular-nums">
                      {fmtNum(sheet.profitAfterTax.commercial, '-')}
                    </td>
                    <td className="border-x border-t border-b-4 border-b-double border-slate-900 px-3 py-1 text-right font-mono tabular-nums">
                      {fmtNum(sheet.profitAfterTax.positiveAdj, '-')}
                    </td>
                    <td className="border-x border-t border-b-4 border-b-double border-slate-900 px-3 py-1 text-right font-mono tabular-nums">
                      {fmtNum(sheet.profitAfterTax.negativeAdj, '-')}
                    </td>
                    <td className="border-x border-t border-b-4 border-b-double border-slate-900 px-3 py-1 text-right font-mono tabular-nums">
                      {fmtNum(sheet.profitAfterTax.fiscal, '-')}
                    </td>
                  </tr>

                  <tr>
                    <td className="border-x border-slate-900 h-5" />
                    <td className="border-x border-slate-900" />
                    <td className="border-x border-slate-900" />
                    <td className="border-x border-slate-900" />
                    <td className="border-x border-slate-900" />
                    <td className="border-x border-slate-900" />
                  </tr>
                </tbody>
              </table>

              {/* Bottom Peach Computation Box (PPh Terutang & PPh 29) */}
              <div className="mt-6 bg-[#F4CCA9] border-2 border-slate-900 px-5 py-3.5 max-w-[820px] text-xs sm:text-[13px] text-slate-950">
                <table className="w-full border-collapse">
                  <tbody>
                    {pph.scheme !== 'pp_55_final' && (
                      <tr>
                        <td className="py-0.5 w-[56%]" />
                        <td className="py-0.5 w-[22%] text-right font-mono tabular-nums font-semibold pr-4">
                          {fmtNum(pph.taxableIncomeRounded, '-')}
                        </td>
                        <td className="py-0.5 w-[22%]" />
                      </tr>
                    )}

                    {pph.scheme === 'pasal_31e' ? (
                      <>
                        <tr className="font-bold">
                          <td className="py-0.5 w-[56%]">FASILITAS (DIBAWAH 4,8M)</td>
                          <td className="py-0.5 w-[22%] text-right font-mono tabular-nums font-normal pr-4">
                            {fmtNum(pph.facilityPortion, '-')}
                          </td>
                          <td className="py-0.5 w-[22%] text-right font-mono tabular-nums font-normal">
                            {fmtNum(pph.taxOnFacility, '-')}
                          </td>
                        </tr>
                        <tr className="font-bold">
                          <td className="py-0.5">
                            {pph.grossTurnover <= 50_000_000_000
                              ? 'NON FASILITAS (DIBAWAH 50M)'
                              : 'NON FASILITAS (DIATAS 50M)'}
                          </td>
                          <td className="py-0.5 text-right font-mono tabular-nums font-normal pr-4 border-b border-slate-900">
                            {fmtNum(pph.nonFacilityPortion, '-')}
                          </td>
                          <td className="py-0.5 text-right font-mono tabular-nums font-normal border-b border-slate-900">
                            {fmtNum(pph.taxOnNonFacility, '-')}
                          </td>
                        </tr>
                        <tr className="font-bold">
                          <td className="py-1">TOTAL PPH</td>
                          <td className="py-1 text-right font-mono tabular-nums pr-4">
                            {fmtNum(pph.taxableIncomeRounded, '-')}
                          </td>
                          <td className="py-1 text-right font-mono tabular-nums">
                            {fmtNum(pph.taxBeforeCredits, '-')}
                          </td>
                        </tr>
                      </>
                    ) : pph.scheme === 'pasal_17' ? (
                      <>
                        <tr className="font-bold">
                          <td className="py-0.5 w-[56%]">TARIF UMUM PASAL 17 (22%)</td>
                          <td className="py-0.5 w-[22%] text-right font-mono tabular-nums font-normal pr-4 border-b border-slate-900">
                            {fmtNum(pph.taxableIncomeRounded, '-')}
                          </td>
                          <td className="py-0.5 w-[22%] text-right font-mono tabular-nums font-normal border-b border-slate-900">
                            {fmtNum(pph.taxBeforeCredits, '-')}
                          </td>
                        </tr>
                        <tr className="font-bold">
                          <td className="py-1">TOTAL PPH</td>
                          <td className="py-1 text-right font-mono tabular-nums pr-4">
                            {fmtNum(pph.taxableIncomeRounded, '-')}
                          </td>
                          <td className="py-1 text-right font-mono tabular-nums">
                            {fmtNum(pph.taxBeforeCredits, '-')}
                          </td>
                        </tr>
                      </>
                    ) : (
                      <>
                        <tr className="font-bold">
                          <td className="py-0.5 w-[56%]">PPH FINAL UMKM PP 55/2022 (0,5% OMZET)</td>
                          <td className="py-0.5 w-[22%] text-right font-mono tabular-nums font-normal pr-4 border-b border-slate-900">
                            {fmtNum(pph.grossTurnover, '-')}
                          </td>
                          <td className="py-0.5 w-[22%] text-right font-mono tabular-nums font-normal border-b border-slate-900">
                            {fmtNum(pph.taxBeforeCredits, '-')}
                          </td>
                        </tr>
                        <tr className="font-bold">
                          <td className="py-1">TOTAL PPH</td>
                          <td className="py-1 text-right font-mono tabular-nums pr-4">
                            {fmtNum(pph.grossTurnover, '-')}
                          </td>
                          <td className="py-1 text-right font-mono tabular-nums">
                            {fmtNum(pph.taxBeforeCredits, '-')}
                          </td>
                        </tr>
                      </>
                    )}

                    <tr>
                      <td colSpan={3} className="h-3" />
                    </tr>

                    {pph.effectivePph22Credit > 0 && (
                      <tr className="font-bold">
                        <td className="py-0.5">PPH 22</td>
                        <td className="py-0.5 text-right font-mono tabular-nums font-normal pr-4">
                          {fmtNum(pph.effectivePph22Credit, '-')}
                        </td>
                        <td className="py-0.5" />
                      </tr>
                    )}
                    <tr className="font-bold">
                      <td className="py-0.5">PPH 23</td>
                      <td className="py-0.5 text-right font-mono tabular-nums font-normal pr-4">
                        {fmtNum(pph.effectivePph23Credit, '-')}
                      </td>
                      <td className="py-0.5" />
                    </tr>
                    <tr className="font-bold">
                      <td className="py-0.5">PPH 25/29 YANG SUDAH DIBAYAR</td>
                      <td className="py-0.5 text-right font-mono tabular-nums font-normal pr-4 border-b border-slate-900">
                        {fmtNum(pph.effectivePph25Credit, '-')}
                      </td>
                      <td className="py-0.5" />
                    </tr>

                    <tr>
                      <td colSpan={3} className="h-2.5" />
                    </tr>

                    <tr className="font-bold">
                      <td className="py-0.5">TOTAL KREDIT PAJAK</td>
                      <td className="py-0.5" />
                      <td className="py-0.5 text-right font-mono tabular-nums">
                        {fmtNum(pph.totalTaxCredits, '-')}
                      </td>
                    </tr>

                    <tr className="font-bold">
                      <td className="py-1">PPH 29 TERHUTANG KURANG BAYAR/(LEBIH BAYAR)</td>
                      <td className="py-1" />
                      <td className="py-1 px-2 text-right font-mono tabular-nums bg-[#FFFF00] border-t border-b-4 border-b-double border-slate-900">
                        {fmtNum(pph.taxPayableOrOverpaid, '0')}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* BAGIAN E: PERHITUNGAN ANGSURAN PPH PASAL 25 TAHUN BERIKUTNYA */}
              <div className="mt-5 border-2 border-slate-900 max-w-[820px] text-xs sm:text-[13px] text-slate-950">
                <div className="bg-slate-100 border-b-2 border-slate-900 px-5 py-2 flex items-center justify-between">
                  <span className="font-bold uppercase tracking-wide">
                    BAGIAN E — PERHITUNGAN ANGSURAN PPH PASAL 25 TAHUN BERIKUTNYA
                  </span>
                  <span className="text-[11px] font-medium text-slate-600">
                    SPT Tahunan 1771 Induk
                  </span>
                </div>
                <div className="px-5 py-3">
                  <table className="w-full border-collapse">
                    <tbody>
                      <tr>
                        <td className="py-0.5 w-[68%]">1. Penghasilan Neto Fiskal Tahun Berjalan</td>
                        <td className="py-0.5 w-[32%] text-right font-mono tabular-nums">
                          {fmtNum(pph.fiscalNetIncome, '0')}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-0.5">2. (-) Penghasilan Tidak Teratur</td>
                        <td className="py-0.5 text-right font-mono tabular-nums">
                          {fmtNum(pph.pph25IrregularIncome, '-')}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-0.5">3. (-) Kompensasi Kerugian Fiskal</td>
                        <td className="py-0.5 text-right font-mono tabular-nums border-b border-slate-900">
                          {fmtNum(pph.pph25LossCompensation, '-')}
                        </td>
                      </tr>
                      <tr className="font-bold">
                        <td className="py-1">
                          4. Penghasilan Kena Pajak Dasar PPh Pasal 25 (Dibulatkan)
                        </td>
                        <td className="py-1 text-right font-mono tabular-nums">
                          {fmtNum(pph.pph25RegularIncomeBasis, '0')}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-0.5">
                          5. PPh Terutang atas Penghasilan Dasar Pasal 25
                        </td>
                        <td className="py-0.5 text-right font-mono tabular-nums">
                          {fmtNum(pph.pph25TaxOnRegularBasis, '0')}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-0.5">
                          6. (-) Kredit Pajak Tahun Lalu (PPh Pasal 22 + PPh Pasal 23)
                        </td>
                        <td className="py-0.5 text-right font-mono tabular-nums border-b border-slate-900">
                          {fmtNum(pph.pph25PriorYearCredits, '-')}
                        </td>
                      </tr>
                      <tr className="font-bold">
                        <td className="py-1">
                          7. PPh yang Harus Dibayar Sendiri (Dasar Tahunan)
                        </td>
                        <td className="py-1 text-right font-mono tabular-nums">
                          {fmtNum(pph.pph25AnnualSelfPaidTax, '0')}
                        </td>
                      </tr>
                      <tr className="font-bold bg-navy-50/70">
                        <td className="py-1.5 px-2 border-t border-slate-900">
                          8. ANGSURAN PPH PASAL 25 PER BULAN (÷{' '}
                          {Math.max(1, Math.min(12, client.pphConfig.pph25PriorYearMonths || 12))} Bulan)
                          {pph.scheme === 'pp_55_final' && (
                            <span className="ml-2 text-[11px] font-normal text-slate-600">
                              (Nihil — Wajib Pajak PPh Final PP 55/2022)
                            </span>
                          )}
                        </td>
                        <td className="py-1.5 px-2 text-right font-mono tabular-nums bg-[#FCE8D8] border-t border-b-4 border-b-double border-slate-900">
                          {fmtNum(pph.pph25MonthlyInstallment, '0')}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Tanda Tangan Direktur & Penyusun Laporan SPT 1771 */}
              <div className="mt-10 pt-6 border-t border-slate-200 grid grid-cols-2 gap-8 text-xs sm:text-[13px] text-slate-800">
                <div>
                  <div className="text-slate-600">Disusun &amp; Direkonsiliasi Oleh,</div>
                  <div className="font-semibold text-slate-900 mt-0.5">
                    Konsultan Pajak &amp; Akuntansi
                  </div>
                  <div className="h-20" />
                  <div className="inline-block min-w-[210px] border-b border-slate-900 pb-0.5 font-bold text-slate-950">
                    {client.consultantName || 'Konsultan Pajak'}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    Kuasa Wajib Pajak / Penyusun SPT 1771
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-slate-600">
                    {client.address?.split(',')[0]?.trim() || 'Jakarta'}, {cutOffLabel}
                  </div>
                  <div className="font-semibold text-slate-900 mt-0.5">
                    Mengetahui &amp; Menyetujui, {client.name}
                  </div>
                  <div className="h-20" />
                  <div className="inline-block min-w-[210px] border-b border-slate-900 pb-0.5 font-bold text-slate-950">
                    {client.directorName || 'Direktur Utama'}
                  </div>
                  <div className="text-[11px] text-slate-600 font-medium mt-1">
                    Direktur Utama / Penanggung Jawab
                  </div>
                </div>
              </div>
            </div>
          </div>
        </>
      ) : (
        /* TAB 2: LAMPIRAN DAFTAR NOMINATIF (BIAYA ENTERTAINMENT & PROMOSI SPT 1771) */
        <>
          {/* KPI Summary Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 no-print">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs font-medium text-slate-500">Entertainment Ber-Nominatif Sah</div>
              <div className="font-display text-lg font-bold font-mono tabular-nums text-navy-900 mt-1">
                {formatIDR(pph.nominativeEntertainmentTotal)}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Mengurangi koreksi positif akun 6-1700
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs font-medium text-slate-500">Promosi Ber-Nominatif Sah</div>
              <div className="font-display text-lg font-bold font-mono tabular-nums text-navy-900 mt-1">
                {formatIDR(pph.nominativePromotionTotal)}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Lampiran PMK 02/PMK.03/2010 (6-1400)
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs font-medium text-slate-500">Beban 6-1700 di Laba Rugi</div>
              <div className="font-display text-lg font-bold font-mono tabular-nums text-slate-900 mt-1">
                {formatIDR(commercialEntertainmentTotal)}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Total tercatat pada laporan komersial
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs font-medium text-slate-500">Sisa Koreksi Positif 6-1700</div>
              <div className="font-display text-lg font-bold font-mono tabular-nums text-gold-700 mt-1">
                {formatIDR(uncoveredEntertainment)}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Belum didukung nominatif &amp; masuk SPT 1771
              </div>
            </div>
          </div>

          {/* Input Form & Excel Import Deck */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 no-print">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-sm font-bold text-navy-900">
                  Input &amp; Impor Daftar Nominatif Biaya Entertainment / Promosi
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Sesuai SE-27/PJ.22/1986 &amp; PMK 02/PMK.03/2010. Entri berstatus <strong>Bukti Sah</strong> pada akun 6-1700 otomatis memotong koreksi fiskal positif pada SPT 1771.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => downloadImportTemplate('daftar_nominatif')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-navy-800"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Templat Excel</span>
                </button>
                <input
                  ref={nomFileInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleImportNominativeFile}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => nomFileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-navy-200 bg-navy-50 hover:bg-navy-100 text-xs font-semibold text-navy-900"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Impor Excel Nominatif</span>
                </button>
              </div>
            </div>

            {nomImportFeedback && (
              <div className="px-3.5 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs font-medium text-navy-900">
                {nomImportFeedback}
              </div>
            )}

            <form onSubmit={handleSubmitNominative} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Tanggal</label>
                <input
                  type="date"
                  required
                  value={nomDate}
                  onChange={(e) => setNomDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-navy-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Kategori Lampiran</label>
                <select
                  value={nomCategory}
                  onChange={(e) => handleCategoryChange(e.target.value as NominativeCategory)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white focus:border-navy-700 focus:outline-none"
                >
                  <option value="entertainment">Entertainment / Jamuan (SE-27)</option>
                  <option value="promosi">Biaya Promosi &amp; Iklan (PMK 02)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Akun Biaya (COA)</label>
                <select
                  value={nomAccountCode}
                  onChange={(e) => setNomAccountCode(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white focus:border-navy-700 focus:outline-none"
                >
                  {nominativeAccounts.map((a) => (
                    <option key={a.code} value={a.code}>
                      {a.code} — {a.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Jumlah Biaya (Rp)</label>
                <input
                  type="number"
                  min="1"
                  required
                  value={nomAmount}
                  onChange={(e) => setNomAmount(e.target.value)}
                  placeholder="Contoh: 2500000"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono tabular-nums text-right focus:border-navy-700 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Tempat &amp; Bentuk Jamuan / Media Promosi
                </label>
                <input
                  type="text"
                  required
                  value={nomPlaceAndType}
                  onChange={(e) => setNomPlaceAndType(e.target.value)}
                  placeholder="Contoh: Makan Siang Klien di Restoran Garuda / Iklan Billboard"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-navy-700 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Alamat Lokasi / Penerima
                </label>
                <input
                  type="text"
                  value={nomAddress}
                  onChange={(e) => setNomAddress(e.target.value)}
                  placeholder="Contoh: Jl. Jend. Sudirman Kav. 10, Jakarta"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-navy-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Nama Relasi / Penerima</label>
                <input
                  type="text"
                  required
                  value={nomRecipientName}
                  onChange={(e) => setNomRecipientName(e.target.value)}
                  placeholder="Nama lengkap relasi / vendor"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-navy-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Posisi / Jabatan</label>
                <input
                  type="text"
                  value={nomRecipientPosition}
                  onChange={(e) => setNomRecipientPosition(e.target.value)}
                  placeholder="Contoh: Direktur Pembelian"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-navy-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Nama Perusahaan Relasi</label>
                <input
                  type="text"
                  value={nomRecipientCompany}
                  onChange={(e) => setNomRecipientCompany(e.target.value)}
                  placeholder="Contoh: PT Mitra Niaga"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-navy-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Jenis Usaha &amp; NPWP/NIK</label>
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    type="text"
                    value={nomBusinessType}
                    onChange={(e) => setNomBusinessType(e.target.value)}
                    placeholder="Bidang usaha"
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs focus:border-navy-700 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={nomRecipientNpwp}
                    onChange={(e) => setNomRecipientNpwp(e.target.value)}
                    placeholder="NPWP / NIK"
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs font-mono focus:border-navy-700 focus:outline-none"
                  />
                </div>
              </div>

              <div className="sm:col-span-2 lg:col-span-3 flex flex-wrap items-center gap-4">
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={nomHasProof}
                    onChange={(e) => setNomHasProof(e.target.checked)}
                    className="rounded border-slate-300 text-navy-800 focus:ring-navy-700"
                  />
                  <span>Memiliki Bukti Pendukung Eksternal Sah (Faktur/Kuitansi/Bukti Potong)</span>
                </label>
                <input
                  type="text"
                  value={nomNotes}
                  onChange={(e) => setNomNotes(e.target.value)}
                  placeholder="Keterangan / nomor bukti potong (opsional)"
                  className="flex-1 min-w-[200px] rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-navy-700 focus:outline-none"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-navy-800 hover:bg-navy-900 text-xs font-semibold text-white whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tambah ke Daftar Nominatif</span>
                </button>
              </div>
            </form>
          </div>

          {/* Formal Printable Lampiran Daftar Nominatif SPT 1771 */}
          <div className="bg-white border border-slate-300 rounded-xl p-5 sm:p-8 print-sheet overflow-x-auto">
            <div className="min-w-[860px]">
              <div className="flex flex-col items-center text-center mb-5 space-y-1">
                {client.logoDataUrl && (
                  <img
                    src={client.logoDataUrl}
                    alt={`Logo ${client.name}`}
                    referrerPolicy="no-referrer"
                    className="h-12 w-auto max-w-[140px] object-contain mb-1"
                  />
                )}
                <div className="text-xs font-semibold tracking-wide text-slate-600 uppercase">
                  {client.name} · NPWP {client.npwp}
                </div>
                <h2 className="font-display text-lg font-extrabold tracking-tight text-slate-950 uppercase">
                  LAMPIRAN DAFTAR NOMINATIF BIAYA ENTERTAINMENT &amp; PROMOSI (SPT 1771)
                </h2>
                <div className="text-xs font-semibold text-slate-700 uppercase">
                  TAHUN PAJAK {periodYear} · SESUAI SE-27/PJ.22/1986 &amp; PMK 02/PMK.03/2010
                </div>
              </div>

              <table className="w-full border-collapse border-2 border-slate-900 text-xs text-slate-950">
                <thead>
                  <tr className="bg-[#FCE8D8]">
                    <th className="border border-slate-900 px-2 py-2 text-center font-bold w-9">No</th>
                    <th className="border border-slate-900 px-2 py-2 text-center font-bold w-24">Tanggal</th>
                    <th className="border border-slate-900 px-2.5 py-2 text-left font-bold">
                      Tempat &amp; Bentuk Jamuan / Media Promosi
                    </th>
                    <th className="border border-slate-900 px-2.5 py-2 text-left font-bold">Alamat</th>
                    <th className="border border-slate-900 px-2.5 py-2 text-left font-bold">
                      Nama Relasi / Perusahaan &amp; Jenis Usaha
                    </th>
                    <th className="border border-slate-900 px-2 py-2 text-center font-bold w-32">NPWP / NIK</th>
                    <th className="border border-slate-900 px-2.5 py-2 text-right font-bold w-28">
                      Jumlah (Rp)
                    </th>
                    <th className="border border-slate-900 px-2 py-2 text-center font-bold w-24">
                      Bukti Sah
                    </th>
                    <th className="border border-slate-900 px-2 py-2 text-center font-bold w-12 no-print">
                      Aksi
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {nominatives.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="border border-slate-900 px-4 py-8 text-center text-slate-500">
                        Belum ada catatan Daftar Nominatif biaya entertainment atau promosi. Tambahkan melalui formulir atau impor Excel di atas.
                      </td>
                    </tr>
                  ) : (
                    nominatives.map((item, idx) => (
                      <tr key={item.id} className="hover:bg-slate-50/70 align-top">
                        <td className="border border-slate-900 px-2 py-1.5 text-center font-mono tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="border border-slate-900 px-2 py-1.5 text-center font-mono tabular-nums whitespace-nowrap">
                          {item.date}
                        </td>
                        <td className="border border-slate-900 px-2.5 py-1.5">
                          <div className="font-semibold text-slate-950">{item.placeAndType}</div>
                          <div className="text-[11px] text-slate-600">
                            {item.category === 'entertainment' ? 'Entertainment' : 'Promosi'} · Akun{' '}
                            <span className="font-mono">{item.accountCode}</span>
                          </div>
                        </td>
                        <td className="border border-slate-900 px-2.5 py-1.5 text-slate-700">
                          {item.address}
                        </td>
                        <td className="border border-slate-900 px-2.5 py-1.5">
                          <div className="font-semibold text-slate-950">
                            {item.recipientName}
                            {item.recipientPosition && item.recipientPosition !== '-'
                              ? ` (${item.recipientPosition})`
                              : ''}
                          </div>
                          <div className="text-[11px] text-slate-600">
                            {item.recipientCompany}
                            {item.businessType && item.businessType !== '-' ? ` · ${item.businessType}` : ''}
                          </div>
                        </td>
                        <td className="border border-slate-900 px-2 py-1.5 text-center font-mono tabular-nums">
                          {item.recipientNpwp}
                        </td>
                        <td className="border border-slate-900 px-2.5 py-1.5 text-right font-mono tabular-nums font-semibold">
                          {fmtNum(item.amount, '0')}
                        </td>
                        <td className="border border-slate-900 px-2 py-1.5 text-center">
                          <button
                            type="button"
                            onClick={() => onToggleNominativeProof(item.id)}
                            className={`text-[11px] font-semibold underline decoration-dotted ${
                              item.hasProof ? 'text-emerald-700' : 'text-red-700'
                            }`}
                            title="Klik untuk ubah status kelengkapan bukti eksternal"
                          >
                            {item.hasProof ? 'Sah (Deductible)' : 'Tanpa Bukti'}
                          </button>
                        </td>
                        <td className="border border-slate-900 px-2 py-1.5 text-center no-print">
                          <button
                            type="button"
                            onClick={() => onDeleteNominative(item.id)}
                            className="p-1 text-slate-400 hover:text-red-600"
                            title="Hapus baris nominatif"
                          >
                            <Trash2 className="w-3.5 h-3.5 inline" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                  <tr className="font-bold bg-slate-100">
                    <td colSpan={6} className="border border-slate-900 px-3 py-2 text-right uppercase">
                      Total Daftar Nominatif (Sah Berbukti:{' '}
                      {formatIDR(pph.nominativeEntertainmentTotal + pph.nominativePromotionTotal)})
                    </td>
                    <td className="border border-slate-900 px-2.5 py-2 text-right font-mono tabular-nums">
                      {fmtNum(totalNominativeAll, '0')}
                    </td>
                    <td className="border border-slate-900" />
                    <td className="border border-slate-900 no-print" />
                  </tr>
                </tbody>
              </table>

              {/* Director & Consultant Signature Block */}
              <div className="mt-10 pt-6 border-t border-slate-200 grid grid-cols-2 gap-8 text-xs sm:text-[13px] text-slate-800">
                <div>
                  <div className="text-slate-600">Disusun &amp; Diverifikasi Oleh,</div>
                  <div className="font-semibold text-slate-900 mt-0.5">
                    Konsultan Pajak &amp; Akuntansi
                  </div>
                  <div className="h-20" />
                  <div className="inline-block min-w-[210px] border-b border-slate-900 pb-0.5 font-bold text-slate-950">
                    {client.consultantName || 'Konsultan Pajak'}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    Kuasa Wajib Pajak / Penyusun Lampiran SPT
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-slate-600">
                    {client.address?.split(',')[0]?.trim() || 'Jakarta'}, {cutOffLabel}
                  </div>
                  <div className="font-semibold text-slate-900 mt-0.5">
                    Mengetahui &amp; Menyetujui, {client.name}
                  </div>
                  <div className="h-20" />
                  <div className="inline-block min-w-[210px] border-b border-slate-900 pb-0.5 font-bold text-slate-950">
                    {client.directorName || 'Direktur Utama'}
                  </div>
                  <div className="text-[11px] text-slate-600 font-medium mt-1">
                    Direktur Utama / Penanggung Jawab
                  </div>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
