import React, { useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  Calculator,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Plus,
  Printer,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import {
  ClientCompany,
  PayrollEmployeeRecord,
  PtkpStatus,
} from '../types/accounting';
import {
  computeMonthlyPayrollTax,
  PTKP_ANNUAL_AMOUNTS,
  summarizeAnnualPph21ByEmployee,
} from '../utils/pph21Engine';
import {
  formatIDR,
  generateId,
  parseFlexibleNumber,
} from '../utils/formatters';

interface Pph21PayrollViewProps {
  client: ClientCompany;
  onAddPayrollEntry: (entry: PayrollEmployeeRecord, postToJournal: boolean, paymentAccountCode: string) => void;
  onImportPayrollEntries: (entries: PayrollEmployeeRecord[], postToJournal: boolean, paymentAccountCode: string) => void;
  onPostPayrollEntry: (entryId: string, paymentAccountCode: string) => void;
  onPostAllUnpostedPayroll: (periodMonth: string, paymentAccountCode: string) => number;
  onDeletePayrollEntry: (entryId: string) => void;
  onExportPph21Excel: () => void;
}

const PTKP_OPTIONS: { value: PtkpStatus; label: string }[] = [
  { value: 'TK/0', label: 'TK/0 — Tidak Kawin, 0 Tanggungan (TER A · Rp 54 jt/th)' },
  { value: 'TK/1', label: 'TK/1 — Tidak Kawin, 1 Tanggungan (TER A · Rp 58,5 jt/th)' },
  { value: 'K/0', label: 'K/0 — Kawin, 0 Tanggungan (TER A · Rp 58,5 jt/th)' },
  { value: 'TK/2', label: 'TK/2 — Tidak Kawin, 2 Tanggungan (TER B · Rp 63 jt/th)' },
  { value: 'TK/3', label: 'TK/3 — Tidak Kawin, 3 Tanggungan (TER B · Rp 67,5 jt/th)' },
  { value: 'K/1', label: 'K/1 — Kawin, 1 Tanggungan (TER B · Rp 63 jt/th)' },
  { value: 'K/2', label: 'K/2 — Kawin, 2 Tanggungan (TER B · Rp 67,5 jt/th)' },
  { value: 'K/3', label: 'K/3 — Kawin, 3 Tanggungan (TER C · Rp 72 jt/th)' },
];

type PayrollTab = 'bulanan' | 'tahunan';

export const Pph21PayrollView: React.FC<Pph21PayrollViewProps> = ({
  client,
  onAddPayrollEntry,
  onImportPayrollEntries,
  onPostPayrollEntry,
  onPostAllUnpostedPayroll,
  onDeletePayrollEntry,
  onExportPph21Excel,
}) => {
  const entries = client.payrollEntries || [];
  const fileInputRef = useRef<HTMLInputElement>(null);

  const bankAccounts = useMemo(
    () =>
      client.accounts.filter(
        (a) => a.isBankAccount || a.code.startsWith('1-11') || a.code.startsWith('1-12')
      ),
    [client.accounts]
  );

  const [activeTab, setActiveTab] = useState<PayrollTab>('bulanan');
  const [periodMonth, setPeriodMonth] = useState(`${client.fiscalYear}-01`);
  const [showAllMonths, setShowAllMonths] = useState(false);
  const [paymentAccountCode, setPaymentAccountCode] = useState(
    bankAccounts[0]?.code || '1-1200'
  );
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  // Form states
  const [employeeName, setEmployeeName] = useState('');
  const [nikOrNpwp, setNikOrNpwp] = useState('');
  const [position, setPosition] = useState('');
  const [ptkpStatus, setPtkpStatus] = useState<PtkpStatus>('TK/0');
  const [hasNpwp, setHasNpwp] = useState(true);
  const [basicSalary, setBasicSalary] = useState('');
  const [allowances, setAllowances] = useState('');
  const [overtime, setOvertime] = useState('');
  const [bonusOrThr, setBonusOrThr] = useState('');
  const [bpjsCompanyAllowance, setBpjsCompanyAllowance] = useState('');
  const [bpjsEmployeeDeduction, setBpjsEmployeeDeduction] = useState('');
  const [postToJournal, setPostToJournal] = useState(true);

  const liveCalc = useMemo(
    () =>
      computeMonthlyPayrollTax({
        ptkpStatus,
        basicSalary: Number(basicSalary) || 0,
        allowances: Number(allowances) || 0,
        overtime: Number(overtime) || 0,
        bonusOrThr: Number(bonusOrThr) || 0,
        bpjsCompanyAllowance: Number(bpjsCompanyAllowance) || 0,
        bpjsEmployeeDeduction: Number(bpjsEmployeeDeduction) || 0,
      }),
    [
      ptkpStatus,
      basicSalary,
      allowances,
      overtime,
      bonusOrThr,
      bpjsCompanyAllowance,
      bpjsEmployeeDeduction,
    ]
  );

  const visibleEntries = useMemo(() => {
    const filtered = showAllMonths
      ? entries
      : entries.filter((e) => e.periodMonth === periodMonth);
    return [...filtered].sort((a, b) => {
      if (a.periodMonth !== b.periodMonth) return b.periodMonth.localeCompare(a.periodMonth);
      return a.employeeName.localeCompare(b.employeeName);
    });
  }, [entries, periodMonth, showAllMonths]);

  const summary = useMemo(() => {
    const totalEmployees = visibleEntries.length;
    const totalGross = visibleEntries.reduce((s, r) => s + r.grossTaxableIncome, 0);
    const totalPph21 = visibleEntries.reduce((s, r) => s + r.pph21Amount, 0);
    const totalBpjsEmp = visibleEntries.reduce((s, r) => s + r.bpjsEmployeeDeduction, 0);
    const totalNet = visibleEntries.reduce((s, r) => s + r.netTakeHomePay, 0);
    const unpostedCount = visibleEntries.filter((r) => !r.postedJournalId).length;
    return {
      totalEmployees,
      totalGross,
      totalPph21,
      totalBpjsEmp,
      totalNet,
      unpostedCount,
    };
  }, [visibleEntries]);

  const annualSummaries = useMemo(
    () => summarizeAnnualPph21ByEmployee(entries, 12),
    [entries]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setStatusMessage('');
    if (!employeeName.trim() || liveCalc.grossTaxableIncome <= 0) {
      setErrorMessage('Nama karyawan dan minimal gaji pokok wajib diisi.');
      return;
    }

    const record: PayrollEmployeeRecord = {
      id: generateId('pay'),
      periodMonth,
      employeeName: employeeName.trim(),
      nikOrNpwp: nikOrNpwp.trim() || '-',
      position: position.trim() || 'Staf',
      ptkpStatus,
      hasNpwp,
      basicSalary: Math.max(0, Number(basicSalary) || 0),
      allowances: Math.max(0, Number(allowances) || 0),
      overtime: Math.max(0, Number(overtime) || 0),
      bonusOrThr: Math.max(0, Number(bonusOrThr) || 0),
      bpjsCompanyAllowance: Math.max(0, Number(bpjsCompanyAllowance) || 0),
      bpjsEmployeeDeduction: Math.max(0, Number(bpjsEmployeeDeduction) || 0),
      grossTaxableIncome: liveCalc.grossTaxableIncome,
      terCategory: liveCalc.terCategory,
      terRatePercent: liveCalc.terRatePercent,
      pph21Amount: liveCalc.pph21Amount,
      netTakeHomePay: liveCalc.netTakeHomePay,
    };

    onAddPayrollEntry(record, postToJournal, paymentAccountCode);
    setEmployeeName('');
    setNikOrNpwp('');
    setPosition('');
    setBasicSalary('');
    setAllowances('');
    setOvertime('');
    setBonusOrThr('');
    setBpjsCompanyAllowance('');
    setBpjsEmployeeDeduction('');
    setStatusMessage(
      `Gaji ${record.employeeName} (${record.periodMonth}) tersimpan — PPh 21 TER ${record.terCategory} (${record.terRatePercent}%): ${formatIDR(record.pph21Amount)}.`
    );
  };

  const handleDownloadTemplate = () => {
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet([
      {
        Masa_Pajak: periodMonth,
        Nama_Karyawan: 'Budi Santoso',
        NIK_NPWP: '3174011205900001',
        Jabatan: 'Manajer Operasional',
        PTKP: 'K/1',
        Gaji_Pokok: 12000000,
        Tunjangan: 2500000,
        Lembur: 0,
        Bonus_THR: 0,
        Premi_BPJS_Perusahaan: 450000,
        Potongan_BPJS_Karyawan: 350000,
      },
      {
        Masa_Pajak: periodMonth,
        Nama_Karyawan: 'Siti Rahma',
        NIK_NPWP: '3174024808940003',
        Jabatan: 'Staf Akuntansi',
        PTKP: 'TK/0',
        Gaji_Pokok: 7500000,
        Tunjangan: 1000000,
        Lembur: 500000,
        Bonus_THR: 0,
        Premi_BPJS_Perusahaan: 280000,
        Potongan_BPJS_Karyawan: 210000,
      },
    ]);
    XLSX.utils.book_append_sheet(wb, ws, 'Templat_Gaji_PPh21');
    XLSX.writeFile(wb, `Templat_Gaji_SPT_PPh21_${client.fiscalYear}.xlsx`);
  };

  const handleExcelUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMessage('');
    setStatusMessage('');

    try {
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: 'array' });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
      if (rows.length === 0) {
        setErrorMessage('File Excel gaji karyawan kosong.');
        return;
      }

      const validPtkps = new Set<string>(Object.keys(PTKP_ANNUAL_AMOUNTS));
      const imported: PayrollEmployeeRecord[] = [];

      for (const r of rows) {
        const keys = Object.keys(r);
        const getVal = (candidates: string[]) => {
          for (const c of candidates) {
            const k = keys.find((key) => key.trim().toLowerCase() === c.toLowerCase());
            if (k && r[k] !== '') return r[k];
          }
          return undefined;
        };

        const empName = String(getVal(['Nama_Karyawan', 'Nama', 'Employee']) || '').trim();
        if (!empName) continue;

        const rawPtkp = String(getVal(['PTKP', 'Status_PTKP', 'Status']) || 'TK/0')
          .trim()
          .toUpperCase();
        const ptkp: PtkpStatus = validPtkps.has(rawPtkp) ? (rawPtkp as PtkpStatus) : 'TK/0';

        const basic = Math.max(0, parseFlexibleNumber(getVal(['Gaji_Pokok', 'Gaji', 'Basic'])));
        const allow = Math.max(0, parseFlexibleNumber(getVal(['Tunjangan', 'Tunjangan_Tetap', 'Allowances'])));
        const ot = Math.max(0, parseFlexibleNumber(getVal(['Lembur', 'Overtime'])));
        const bonus = Math.max(0, parseFlexibleNumber(getVal(['Bonus_THR', 'Bonus', 'THR'])));
        const bpjsCo = Math.max(
          0,
          parseFlexibleNumber(getVal(['Premi_BPJS_Perusahaan', 'BPJS_Perusahaan', 'Premi_Perusahaan']))
        );
        const bpjsEmp = Math.max(
          0,
          parseFlexibleNumber(getVal(['Potongan_BPJS_Karyawan', 'BPJS_Karyawan', 'Iuran_Karyawan']))
        );

        const calc = computeMonthlyPayrollTax({
          ptkpStatus: ptkp,
          basicSalary: basic,
          allowances: allow,
          overtime: ot,
          bonusOrThr: bonus,
          bpjsCompanyAllowance: bpjsCo,
          bpjsEmployeeDeduction: bpjsEmp,
        });

        if (calc.grossTaxableIncome <= 0) continue;

        const rawPeriod = String(getVal(['Masa_Pajak', 'Periode', 'Bulan']) || periodMonth).trim();
        const normPeriod = /^\d{4}-\d{2}$/.test(rawPeriod) ? rawPeriod : periodMonth;

        imported.push({
          id: generateId('pay'),
          periodMonth: normPeriod,
          employeeName: empName,
          nikOrNpwp: String(getVal(['NIK_NPWP', 'NIK', 'NPWP']) || '-').trim(),
          position: String(getVal(['Jabatan', 'Posisi', 'Position']) || 'Staf').trim(),
          ptkpStatus: ptkp,
          hasNpwp: true,
          basicSalary: basic,
          allowances: allow,
          overtime: ot,
          bonusOrThr: bonus,
          bpjsCompanyAllowance: bpjsCo,
          bpjsEmployeeDeduction: bpjsEmp,
          grossTaxableIncome: calc.grossTaxableIncome,
          terCategory: calc.terCategory,
          terRatePercent: calc.terRatePercent,
          pph21Amount: calc.pph21Amount,
          netTakeHomePay: calc.netTakeHomePay,
        });
      }

      if (imported.length === 0) {
        setErrorMessage('Tidak ada baris gaji valid yang ditemukan pada file Excel.');
        return;
      }

      onImportPayrollEntries(imported, postToJournal, paymentAccountCode);
      setStatusMessage(
        `Berhasil mengimpor & menghitung SPT PPh 21 untuk ${imported.length} karyawan.`
      );
    } catch {
      setErrorMessage('Gagal membaca file Excel gaji (.xlsx/.csv).');
    }
  };

  return (
    <div className="space-y-6">
      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 no-print">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Karyawan Dihitung ({showAllMonths ? 'Semua Masa' : periodMonth})</span>
            <Users className="w-4 h-4 text-navy-700" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {summary.totalEmployees} Org
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {summary.unpostedCount} belum diposting ke jurnal
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Total Penghasilan Bruto Gaji</div>
          <div className="mt-2 font-mono text-xl font-bold text-slate-900 tabular-nums">
            {formatIDR(summary.totalGross)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Dasar Pengenaan TER (PP 58/2023)
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Total PPh 21 Dipotong (TER)</span>
            <Calculator className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-2 font-mono text-xl font-bold text-amber-700 tabular-nums">
            {formatIDR(summary.totalPph21)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Disetor ke kas negara · Akun 2-1410
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Total Gaji Bersih Dibayar (THP)</div>
          <div className="mt-2 font-mono text-xl font-bold text-emerald-700 tabular-nums">
            {formatIDR(summary.totalNet)}
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            Potongan BPJS Karyawan: {formatIDR(summary.totalBpjsEmp)}
          </div>
        </div>
      </div>

      {/* Controls & Mode Bar */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setActiveTab('bulanan')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
              activeTab === 'bulanan'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            SPT Masa Bulanan (TER PMK 168/2023)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('tahunan')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
              activeTab === 'tahunan'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Simulasi Tahunan 1721-A1 (Pasal 17)
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5">
            <label htmlFor="pph21-month" className="text-slate-500 whitespace-nowrap">
              Masa Pajak:
            </label>
            <input
              id="pph21-month"
              type="month"
              value={periodMonth}
              disabled={showAllMonths}
              onChange={(e) => setPeriodMonth(e.target.value)}
              className="bg-transparent font-mono text-slate-900 focus:outline-none disabled:opacity-50"
            />
            <label className="inline-flex items-center gap-1 text-[11px] text-slate-600 cursor-pointer ml-1">
              <input
                type="checkbox"
                checked={showAllMonths}
                onChange={(e) => setShowAllMonths(e.target.checked)}
                className="rounded border-slate-300 text-navy-800"
              />
              <span>Semua Masa</span>
            </label>
          </div>

          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-medium text-slate-700 whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
            <span>Templat Gaji</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleExcelUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-gold-400 bg-gold-50 hover:bg-gold-100 font-semibold text-navy-900 whitespace-nowrap shrink-0"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Impor Excel Gaji</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-medium text-slate-700 whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Cetak SPT</span>
          </button>

          <button
            type="button"
            onClick={onExportPph21Excel}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-navy-800 hover:bg-navy-900 font-medium text-white whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5 text-gold-300" />
            <span>Ekspor Excel PPh 21</span>
          </button>
        </div>
      </div>

      {(statusMessage || errorMessage) && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-medium no-print ${
            errorMessage
              ? 'border-red-200 bg-red-50 text-red-700'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800'
          }`}
        >
          {errorMessage || statusMessage}
        </div>
      )}

      {activeTab === 'bulanan' ? (
        <>
          {/* Interactive Payroll & TER PPh 21 Calculator Form */}
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 no-print"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h2 className="font-display text-sm font-bold text-slate-900">
                  Input &amp; Hitung Gaji Karyawan (SPT Masa PPh 21 — TER PP 58/2023)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Tarif Efektif Rata-Rata (TER A/B/C) otomatis diterapkan sesuai status PTKP dan total penghasilan bruto bulanan.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-5 font-mono tabular-nums text-right">
                <div>
                  <div className="text-[11px] text-slate-500 font-sans">
                    TER Kategori {liveCalc.terCategory} ({liveCalc.terRatePercent}%)
                  </div>
                  <div className="text-base font-bold text-amber-700">
                    PPh 21: {formatIDR(liveCalc.pph21Amount)}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500 font-sans">Take-Home Pay</div>
                  <div className="text-base font-bold text-emerald-700">
                    {formatIDR(liveCalc.netTakeHomePay)}
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Nama Karyawan *</label>
                <input
                  type="text"
                  required
                  value={employeeName}
                  onChange={(e) => setEmployeeName(e.target.value)}
                  placeholder="Contoh: Andi Wijaya"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-navy-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">NIK / NPWP</label>
                <input
                  type="text"
                  value={nikOrNpwp}
                  onChange={(e) => setNikOrNpwp(e.target.value)}
                  placeholder="16 digit NIK / NPWP"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono focus:border-navy-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Jabatan</label>
                <input
                  type="text"
                  value={position}
                  onChange={(e) => setPosition(e.target.value)}
                  placeholder="Contoh: Direktur / Staf Finance"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-navy-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Status PTKP (TER)</label>
                <select
                  value={ptkpStatus}
                  onChange={(e) => setPtkpStatus(e.target.value as PtkpStatus)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white focus:border-navy-700 focus:outline-none"
                >
                  {PTKP_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Gaji Pokok (Rp) *</label>
                <input
                  type="number"
                  min="0"
                  required
                  value={basicSalary}
                  onChange={(e) => setBasicSalary(e.target.value)}
                  placeholder="0"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-right focus:border-navy-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Tunjangan Tetap / Makan (Rp)</label>
                <input
                  type="number"
                  min="0"
                  value={allowances}
                  onChange={(e) => setAllowances(e.target.value)}
                  placeholder="0"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-right focus:border-navy-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Lembur / Insentif (Rp)</label>
                <input
                  type="number"
                  min="0"
                  value={overtime}
                  onChange={(e) => setOvertime(e.target.value)}
                  placeholder="0"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-right focus:border-navy-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Bonus / THR Bulan Ini (Rp)</label>
                <input
                  type="number"
                  min="0"
                  value={bonusOrThr}
                  onChange={(e) => setBonusOrThr(e.target.value)}
                  placeholder="0"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-right focus:border-navy-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Premi JKK/JKM/BPJS Kes Perusahaan (Rp)
                </label>
                <input
                  type="number"
                  min="0"
                  value={bpjsCompanyAllowance}
                  onChange={(e) => setBpjsCompanyAllowance(e.target.value)}
                  placeholder="Menambah bruto pajak"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-right focus:border-navy-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Potongan JHT/JP/BPJS Karyawan (Rp)
                </label>
                <input
                  type="number"
                  min="0"
                  value={bpjsEmployeeDeduction}
                  onChange={(e) => setBpjsEmployeeDeduction(e.target.value)}
                  placeholder="Mengurangi gaji bersih"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-right focus:border-navy-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Akun Pembayaran Gaji</label>
                <select
                  value={paymentAccountCode}
                  onChange={(e) => setPaymentAccountCode(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white focus:border-navy-700 focus:outline-none"
                >
                  {bankAccounts.map((acc) => (
                    <option key={acc.code} value={acc.code}>
                      {acc.code} — {acc.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col justify-end gap-2">
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hasNpwp}
                    onChange={(e) => setHasNpwp(e.target.checked)}
                    className="rounded border-slate-300 text-navy-800"
                  />
                  <span>NIK/NPWP Terpadan (Tarif Normal)</span>
                </label>
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={postToJournal}
                    onChange={(e) => setPostToJournal(e.target.checked)}
                    className="rounded border-slate-300 text-navy-800"
                  />
                  <span>Langsung Posting Jurnal &amp; Utang PPh 21</span>
                </label>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
              <div className="text-xs text-slate-600">
                Bruto Kena Pajak: <strong className="font-mono text-slate-900">{formatIDR(liveCalc.grossTaxableIncome)}</strong>
                {' · '}
                Jurnal: Debit <span className="font-mono">6-1100 Beban Gaji</span>, Kredit{' '}
                <span className="font-mono">2-1410 Utang PPh 21</span> &amp;{' '}
                <span className="font-mono">{paymentAccountCode}</span>
              </div>

              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-navy-800 hover:bg-navy-900 text-xs font-medium text-white whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Simpan &amp; Hitung Gaji</span>
              </button>
            </div>
          </form>

          {/* Printable Monthly SPT Masa PPh 21 Table */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-7 print-sheet">
            {/* Printable Header with Client Logo */}
            <div className="flex flex-wrap items-start justify-between gap-4 pb-4 mb-4 border-b-2 border-navy-900">
              <div className="flex items-start gap-3">
                {client.logoDataUrl && (
                  <img
                    src={client.logoDataUrl}
                    alt={`Logo ${client.name}`}
                    referrerPolicy="no-referrer"
                    className="h-12 w-auto max-w-[140px] object-contain shrink-0"
                  />
                )}
                <div>
                  <div className="text-xs font-semibold text-navy-800 uppercase tracking-wide">
                    {client.name} · NPWP {client.npwp}
                  </div>
                  <h3 className="font-display text-base font-bold text-slate-950 uppercase mt-0.5">
                    Daftar Pemotongan PPh Pasal 21 Karyawan (SPT Masa 1721-I)
                  </h3>
                  <div className="text-xs text-slate-500 mt-0.5">
                    Masa Pajak: {showAllMonths ? `Tahun Buku ${client.fiscalYear}` : periodMonth} · Metode TER PP 58/2023 &amp; PMK 168/2023
                  </div>
                </div>
              </div>

              {summary.unpostedCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const count = onPostAllUnpostedPayroll(
                      showAllMonths ? '' : periodMonth,
                      paymentAccountCode
                    );
                    if (count > 0) {
                      setStatusMessage(`${count} baris gaji berhasil diposting ke Jurnal Umum & PPh Potput.`);
                    }
                  }}
                  className="no-print inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-xs font-medium text-white whitespace-nowrap shrink-0"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Posting {summary.unpostedCount} Gaji ke Jurnal &amp; Potput</span>
                </button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-y border-slate-200 text-slate-600 font-semibold">
                    <th className="py-2.5 px-3">Masa</th>
                    <th className="py-2.5 px-3">Karyawan &amp; NIK/NPWP</th>
                    <th className="py-2.5 px-2 text-center">PTKP / TER</th>
                    <th className="py-2.5 px-3 text-right">Gaji &amp; Tunjangan</th>
                    <th className="py-2.5 px-3 text-right">Bruto Pajak</th>
                    <th className="py-2.5 px-2 text-right">Tarif TER</th>
                    <th className="py-2.5 px-3 text-right">PPh 21</th>
                    <th className="py-2.5 px-3 text-right">Gaji Bersih (THP)</th>
                    <th className="py-2.5 px-3 text-center no-print">Jurnal</th>
                    <th className="py-2.5 px-2 text-center no-print">Hapus</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleEntries.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3 font-mono text-slate-600 whitespace-nowrap">
                        {row.periodMonth}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-slate-900">{row.employeeName}</div>
                        <div className="text-[11px] text-slate-500">
                          {row.position} · {row.nikOrNpwp}
                        </div>
                      </td>
                      <td className="py-2.5 px-2 text-center font-mono whitespace-nowrap">
                        {row.ptkpStatus} · Kat {row.terCategory}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        {formatIDR(row.basicSalary + row.allowances + row.overtime + row.bonusOrThr)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium whitespace-nowrap">
                        {formatIDR(row.grossTaxableIncome)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums whitespace-nowrap">
                        {row.terRatePercent.toFixed(2)}%
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-amber-700 tabular-nums whitespace-nowrap">
                        {formatIDR(row.pph21Amount)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-emerald-700 tabular-nums whitespace-nowrap">
                        {formatIDR(row.netTakeHomePay)}
                      </td>
                      <td className="py-2.5 px-3 text-center no-print whitespace-nowrap">
                        {row.postedJournalId ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Terposting
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onPostPayrollEntry(row.id, paymentAccountCode)}
                            className="px-2.5 py-1 rounded border border-navy-200 bg-navy-50 hover:bg-navy-100 text-[11px] font-medium text-navy-900"
                          >
                            Posting
                          </button>
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-center no-print">
                        <button
                          type="button"
                          onClick={() => onDeletePayrollEntry(row.id)}
                          className="p-1 text-slate-400 hover:text-red-600"
                          title="Hapus data gaji karyawan"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}

                  {visibleEntries.length === 0 && (
                    <tr>
                      <td colSpan={10} className="py-8 text-center text-slate-500">
                        Belum ada perhitungan gaji pada masa pajak ini. Input data karyawan di atas atau impor dari file Excel.
                      </td>
                    </tr>
                  )}
                </tbody>
                {visibleEntries.length > 0 && (
                  <tfoot>
                    <tr className="bg-slate-100 border-t-2 border-navy-900 font-bold text-slate-950">
                      <td colSpan={4} className="py-2.5 px-3">
                        TOTAL ({summary.totalEmployees} KARYAWAN)
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        {formatIDR(summary.totalGross)}
                      </td>
                      <td className="py-2.5 px-2" />
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-amber-800">
                        {formatIDR(summary.totalPph21)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-800">
                        {formatIDR(summary.totalNet)}
                      </td>
                      <td colSpan={2} className="no-print" />
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>

            {/* Signature block for printable SPT 1721 */}
            <div className="mt-10 pt-5 border-t border-slate-200 grid grid-cols-2 gap-8 text-xs text-slate-700">
              <div>
                <div>Pemotong Pajak / HR &amp; Tax,</div>
                <div className="font-semibold text-slate-900 mt-0.5">{client.consultantName}</div>
              </div>
              <div className="text-right">
                <div>Mengetahui, {client.name}</div>
                <div className="h-14" />
                <div className="inline-block min-w-[180px] border-b border-slate-900 pb-0.5 font-bold text-slate-950">
                  {client.directorName}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">Direktur / Pemotong Pajak</div>
              </div>
            </div>
          </div>
        </>
      ) : (
        /* Annual 1721-A1 Simulation (Pasal 17 UU HPP) */
        <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-7 print-sheet space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b-2 border-navy-900">
            <div className="flex items-start gap-3">
              {client.logoDataUrl && (
                <img
                  src={client.logoDataUrl}
                  alt={`Logo ${client.name}`}
                  referrerPolicy="no-referrer"
                  className="h-12 w-auto max-w-[140px] object-contain shrink-0"
                />
              )}
              <div>
                <div className="text-xs font-semibold text-navy-800 uppercase tracking-wide">
                  {client.name} · NPWP {client.npwp}
                </div>
                <h3 className="font-display text-base font-bold text-slate-950 uppercase mt-0.5">
                  Rekonsiliasi Tahunan PPh Pasal 21 (Bukti Potong 1721-A1 · Pasal 17 UU HPP)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Jika baru tercatat 1 bulan masa pajak, sistem memproyeksikan 12 bulan untuk memperkirakan PPh 21 terutang setahun serta kurang/lebih potong Masa Desember.
                </p>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-y border-slate-200 text-slate-600 font-semibold">
                  <th className="py-2.5 px-3">Karyawan</th>
                  <th className="py-2.5 px-2 text-center">PTKP · Bln</th>
                  <th className="py-2.5 px-3 text-right">Bruto Setahun</th>
                  <th className="py-2.5 px-3 text-right">Biaya Jabatan &amp; BPJS</th>
                  <th className="py-2.5 px-3 text-right">Neto Setahun</th>
                  <th className="py-2.5 px-3 text-right">PTKP</th>
                  <th className="py-2.5 px-3 text-right">PKP (Dibulatkan)</th>
                  <th className="py-2.5 px-3 text-right">PPh 21 Setahun (Ps.17)</th>
                  <th className="py-2.5 px-3 text-right">Selisih Masa Akhir</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {annualSummaries.map((row) => (
                  <tr key={`${row.employeeName}_${row.nikOrNpwp}`} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-slate-900">{row.employeeName}</div>
                      <div className="text-[11px] text-slate-500 font-mono">{row.nikOrNpwp}</div>
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono">
                      {row.ptkpStatus} · {row.monthsWorked} bln
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {formatIDR(row.annualGross)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                      {formatIDR(row.biayaJabatan + row.annualEmployeeBpjs)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {formatIDR(row.annualNetIncome)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                      {formatIDR(row.ptkpAmount)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium">
                      {formatIDR(row.pkpRounded)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-navy-900">
                      {formatIDR(row.annualPph21Pasal17)}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-mono tabular-nums font-semibold ${
                        row.decemberAdjustmentOrDiff >= 0 ? 'text-amber-700' : 'text-emerald-700'
                      }`}
                    >
                      {formatIDR(row.decemberAdjustmentOrDiff)}
                    </td>
                  </tr>
                ))}
                {annualSummaries.length === 0 && (
                  <tr>
                    <td colSpan={9} className="py-8 text-center text-slate-500">
                      Belum ada data gaji karyawan untuk simulasi 1721-A1.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
