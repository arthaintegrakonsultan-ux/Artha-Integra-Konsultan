import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  ArrowRight,
  ClipboardCheck,
  Download,
  FileUp,
  Package,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  ClientCompany,
  InventoryItem,
  InventoryItemType,
  InventoryMovement,
  StockOpnameLine,
  StockOpnameRecord,
} from '../types/accounting';
import { downloadImportTemplate } from '../utils/exportUtils';
import {
  formatDateID,
  formatIDR,
  generateId,
  getDefaultTxDate,
  parseFlexibleNumber,
} from '../utils/formatters';

interface PersediaanProduksiViewProps {
  client: ClientCompany;
  onAddInventoryItem: (item: InventoryItem) => void;
  onDeleteInventoryItem: (id: string) => void;
  onRecordMovement: (movement: Omit<InventoryMovement, 'id'>, postJournal: boolean) => void;
  onRecordStockOpname: (opname: StockOpnameRecord, postJournal: boolean) => void;
  onPostManufacturingTransfer: (params: {
    date: string;
    stage: 'bb_to_wip' | 'wip_to_fg' | 'fg_to_hpp';
    amount: number;
    description: string;
  }) => void;
}

const ITEM_TYPE_LABELS: Record<InventoryItemType, string> = {
  barang_dagang: 'Barang Dagang',
  bahan_baku: 'Bahan Baku',
  wip: 'Barang Dalam Proses (WIP)',
  barang_jadi: 'Barang Jadi',
};

export const PersediaanProduksiView: React.FC<PersediaanProduksiViewProps> = ({
  client,
  onAddInventoryItem,
  onDeleteInventoryItem,
  onRecordMovement,
  onRecordStockOpname,
  onPostManufacturingTransfer,
}) => {
  const defaultItemType: InventoryItemType =
    client.businessType === 'manufaktur' ? 'bahan_baku' : 'barang_dagang';

  const [subTab, setSubTab] = useState<'kartu-stok' | 'stock-opname' | 'produksi'>('kartu-stok');

  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [unit, setUnit] = useState('Unit');
  const [itemType, setItemType] = useState<InventoryItemType>(defaultItemType);
  const [costingMethod, setCostingMethod] = useState<'average' | 'fifo'>('average');
  const [initQty, setInitQty] = useState('');
  const [initCost, setInitCost] = useState('');

  const defaultTxDate = getDefaultTxDate(client.fiscalYear);

  // Movement form
  const [movDate, setMovDate] = useState(defaultTxDate);
  const [movItemId, setMovItemId] = useState(client.inventoryItems[0]?.id || '');
  const [movType, setMovType] = useState<'in' | 'out_sale' | 'out_production'>('out_sale');
  const [movQty, setMovQty] = useState('');
  const [movUnitCost, setMovUnitCost] = useState('');
  const [movRef, setMovRef] = useState('');
  const [postJournal, setPostJournal] = useState(true);
  const [movError, setMovError] = useState('');

  // Manufacturing quick stage transfer
  const [mfgDate, setMfgDate] = useState(defaultTxDate);
  const [mfgStage, setMfgStage] = useState<'bb_to_wip' | 'wip_to_fg' | 'fg_to_hpp'>('bb_to_wip');
  const [mfgAmount, setMfgAmount] = useState('');
  const [mfgDesc, setMfgDesc] = useState('');

  // Stock Opname state
  const [opnameDate, setOpnameDate] = useState(defaultTxDate);
  const [opnameDocNo, setOpnameDocNo] = useState(
    `SO/${client.fiscalYear}/${String((client.stockOpnames?.length || 0) + 1).padStart(3, '0')}`
  );
  const [opnamePic, setOpnamePic] = useState('Tim Gudang & Akuntansi');
  const [opnameNotes, setOpnameNotes] = useState('');
  const [postOpnameJournal, setPostOpnameJournal] = useState(true);
  const [physicalInputs, setPhysicalInputs] = useState<Record<string, string>>({});
  const [lineNotes, setLineNotes] = useState<Record<string, string>>({});
  const [opnameMessage, setOpnameMessage] = useState('');

  const totalInventoryValue = client.inventoryItems.reduce(
    (sum, item) => sum + item.qtyOnHand * item.avgUnitCost,
    0
  );

  const selectedItem =
    client.inventoryItems.find((i) => i.id === movItemId) || client.inventoryItems[0];

  const opnamePreview = useMemo(() => {
    const lines: StockOpnameLine[] = client.inventoryItems.map((item) => {
      const raw = physicalInputs[item.id];
      const physicalQty =
        raw !== undefined && raw !== '' ? Math.max(0, Number(raw) || 0) : item.qtyOnHand;
      const varianceQty = physicalQty - item.qtyOnHand;
      const varianceValue = Math.round(varianceQty * item.avgUnitCost);
      return {
        itemId: item.id,
        sku: item.sku,
        itemName: item.name,
        unit: item.unit,
        systemQty: item.qtyOnHand,
        physicalQty,
        varianceQty,
        unitCost: item.avgUnitCost,
        varianceValue,
        note: (lineNotes[item.id] || '').trim() || undefined,
      };
    });
    const changedLines = lines.filter((l) => l.varianceQty !== 0);
    const totalVarianceValue = changedLines.reduce((s, l) => s + l.varianceValue, 0);
    return { lines, changedLines, totalVarianceValue };
  }, [client.inventoryItems, physicalInputs, lineNotes]);

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const newItem: InventoryItem = {
      id: generateId('inv'),
      sku: sku.trim() || `SKU-${client.inventoryItems.length + 1}`,
      name: name.trim(),
      unit: unit.trim() || 'Unit',
      itemType,
      costingMethod,
      qtyOnHand: Number(initQty) || 0,
      avgUnitCost: Number(initCost) || 0,
    };
    onAddInventoryItem(newItem);
    setSku('');
    setName('');
    setInitQty('');
    setInitCost('');
    if (!movItemId) setMovItemId(newItem.id);
  };

  const handleSubmitMovement = (e: React.FormEvent) => {
    e.preventDefault();
    setMovError('');
    if (!selectedItem) return;
    const qty = Number(movQty) || 0;
    if (qty <= 0) return;
    if (movType !== 'in' && qty > selectedItem.qtyOnHand) {
      setMovError(
        `Stok ${selectedItem.name} tidak mencukupi (tersedia ${selectedItem.qtyOnHand} ${selectedItem.unit}).`
      );
      return;
    }
    const unitCost =
      movType === 'in'
        ? Number(movUnitCost) || selectedItem.avgUnitCost
        : selectedItem.avgUnitCost;

    onRecordMovement(
      {
        date: movDate,
        itemId: selectedItem.id,
        movementType: movType,
        qty,
        unitCost,
        totalCost: Math.round(qty * unitCost),
        reference: movRef.trim() || `STK-${Date.now().toString().slice(-4)}`,
        notes: `${movType === 'in' ? 'Masuk' : 'Keluar'} ${qty} ${selectedItem.unit} ${selectedItem.name}`,
      },
      postJournal
    );
    setMovQty('');
    setMovUnitCost('');
    setMovRef('');
  };

  const handleOpnameExcelUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setOpnameMessage('');
    try {
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: 'array' });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
      if (rows.length === 0) {
        setOpnameMessage('File Excel Stock Opname kosong.');
        return;
      }

      const nextInputs: Record<string, string> = { ...physicalInputs };
      const nextNotes: Record<string, string> = { ...lineNotes };
      let matched = 0;

      for (const r of rows) {
        const keys = Object.keys(r);
        const getVal = (candidates: string[]) => {
          for (const c of candidates) {
            const k = keys.find((key) => key.trim().toLowerCase() === c.toLowerCase());
            if (k && r[k] !== '') return r[k];
          }
          return undefined;
        };
        const rawSku = String(getVal(['SKU', 'Kode', 'Kode_Barang']) || '').trim().toLowerCase();
        const rawName = String(getVal(['Nama_Barang', 'Nama', 'Item']) || '').trim().toLowerCase();
        const phys = getVal(['Qty_Fisik', 'Stok_Fisik', 'Fisik', 'Qty']);
        if (phys === undefined) continue;

        const target = client.inventoryItems.find(
          (i) =>
            (rawSku && i.sku.toLowerCase() === rawSku) ||
            (rawName && i.name.toLowerCase() === rawName)
        );
        if (target) {
          nextInputs[target.id] = String(Math.max(0, parseFlexibleNumber(phys)));
          const noteVal = String(getVal(['Catatan', 'Keterangan', 'Note']) || '').trim();
          if (noteVal) nextNotes[target.id] = noteVal;
          matched += 1;
        }
      }

      setPhysicalInputs(nextInputs);
      setLineNotes(nextNotes);
      setOpnameMessage(
        matched > 0
          ? `Berhasil memuat hasil hitung fisik untuk ${matched} SKU. Periksa kolom Selisih lalu klik Simpan Stock Opname.`
          : 'Tidak ada SKU yang cocok dengan daftar Kartu Stok perusahaan ini.'
      );
    } catch {
      setOpnameMessage('Gagal membaca file Stock Opname (.xlsx/.csv).');
    }
  };

  const handleSaveOpname = (e: React.FormEvent) => {
    e.preventDefault();
    if (client.inventoryItems.length === 0) return;

    const record: StockOpnameRecord = {
      id: generateId('so'),
      date: opnameDate,
      docNo: opnameDocNo.trim() || `SO/${client.fiscalYear}/${Date.now().toString().slice(-4)}`,
      picName: opnamePic.trim() || 'Tim Gudang',
      notes: opnameNotes.trim() || undefined,
      lines: opnamePreview.lines,
      totalVarianceValue: opnamePreview.totalVarianceValue,
    };

    onRecordStockOpname(record, postOpnameJournal);
    setPhysicalInputs({});
    setLineNotes({});
    setOpnameNotes('');
    setOpnameDocNo(
      `SO/${client.fiscalYear}/${String((client.stockOpnames?.length || 0) + 2).padStart(3, '0')}`
    );
    setOpnameMessage(
      `Stock Opname ${record.docNo} tersimpan (${opnamePreview.changedLines.length} item disesuaikan, nilai selisih neto ${formatIDR(record.totalVarianceValue)}).`
    );
  };

  const handleMfgTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(mfgAmount) || 0;
    if (amt <= 0) return;
    onPostManufacturingTransfer({
      date: mfgDate,
      stage: mfgStage,
      amount: amt,
      description:
        mfgDesc.trim() ||
        (mfgStage === 'bb_to_wip'
          ? 'Pemakaian Bahan Baku ke Proses Produksi (WIP)'
          : mfgStage === 'wip_to_fg'
          ? 'Penyelesaian Barang Dalam Proses menjadi Barang Jadi'
          : 'Pengakuan HPP Penjualan Barang Jadi'),
    });
    setMfgAmount('');
    setMfgDesc('');
  };

  return (
    <div className="space-y-6">
      {/* KPI Header */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Total Item Kartu Stok</div>
          <div className="mt-1 font-mono text-xl font-bold text-slate-900">
            {client.inventoryItems.length} SKU
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Total Nilai Persediaan</div>
          <div className="mt-1 font-mono text-xl font-bold text-navy-800 tabular-nums">
            {formatIDR(totalInventoryValue)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Riwayat Mutasi Stok / HPP</div>
          <div className="mt-1 font-mono text-xl font-bold text-slate-900">
            {client.inventoryMovements.length} Transaksi
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Riwayat Stock Opname</div>
          <div className="mt-1 font-mono text-xl font-bold text-slate-900">
            {client.stockOpnames?.length || 0} Berita Acara
          </div>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="bg-white border border-slate-200 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setSubTab('kartu-stok')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
              subTab === 'kartu-stok'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Kartu Stok &amp; Mutasi HPP
          </button>
          <button
            type="button"
            onClick={() => setSubTab('stock-opname')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
              subTab === 'stock-opname'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Stock Opname (Penghitungan Fisik)
          </button>
          {client.businessType === 'manufaktur' && (
            <button
              type="button"
              onClick={() => setSubTab('produksi')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                subTab === 'produksi'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Alur Produksi Manufaktur
            </button>
          )}
        </div>
      </div>

      {/* TAB: PRODUKSI MANUFAKTUR */}
      {subTab === 'produksi' && client.businessType === 'manufaktur' && (
        <form onSubmit={handleMfgTransfer} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">
              Alur Biaya Produksi Manufaktur (Bahan Baku → WIP → Barang Jadi → HPP)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Buat jurnal perpindahan nilai produksi secara otomatis sesuai alur biaya manufaktur.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5 items-end">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Tanggal</label>
              <input
                type="date"
                value={mfgDate}
                onChange={(e) => setMfgDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Tahap Produksi</label>
              <select
                value={mfgStage}
                onChange={(e) => setMfgStage(e.target.value as 'bb_to_wip' | 'wip_to_fg' | 'fg_to_hpp')}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="bb_to_wip">1. Bahan Baku (1-1410) → WIP (1-1420)</option>
                <option value="wip_to_fg">2. WIP (1-1420) → Barang Jadi (1-1430)</option>
                <option value="fg_to_hpp">3. Barang Jadi (1-1430) → HPP (5-1100)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Nilai Produksi (Rp) *</label>
              <input
                type="number"
                min="1"
                required
                value={mfgAmount}
                onChange={(e) => setMfgAmount(e.target.value)}
                placeholder="0"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono text-right"
              />
            </div>
            <div>
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-navy-900 hover:bg-navy-950 text-xs font-medium text-white"
              >
                <span>Posting Tahap Produksi</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="sm:col-span-4">
              <input
                type="text"
                value={mfgDesc}
                onChange={(e) => setMfgDesc(e.target.value)}
                placeholder="Keterangan batch produksi (opsional)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
          </div>
        </form>
      )}

      {/* TAB: STOCK OPNAME */}
      {subTab === 'stock-opname' && (
        <div className="space-y-6">
          {opnameMessage && (
            <div className="rounded-xl border border-gold-300 bg-gold-50 px-5 py-3 text-xs font-medium text-navy-900">
              {opnameMessage}
            </div>
          )}

          <form onSubmit={handleSaveOpname} className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-5 border-b border-slate-200 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Formulir Stock Opname &amp; Penyesuaian Persediaan
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Masukkan jumlah stok fisik hasil penghitungan gudang atau impor dari Excel. Sistem menghitung selisih otomatis.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => downloadImportTemplate('stock_opname')}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Template Opname</span>
                  </button>
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-navy-200 bg-navy-50 hover:bg-navy-100 text-xs font-medium text-navy-900 cursor-pointer">
                    <FileUp className="w-3.5 h-3.5" />
                    <span>Impor Hasil Opname (.xlsx)</span>
                    <input
                      type="file"
                      accept=".xlsx,.xls,.csv"
                      onChange={handleOpnameExcelUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Tanggal Opname</label>
                  <input
                    type="date"
                    required
                    value={opnameDate}
                    onChange={(e) => setOpnameDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">No. Berita Acara</label>
                  <input
                    type="text"
                    required
                    value={opnameDocNo}
                    onChange={(e) => setOpnameDocNo(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Petugas / PIC</label>
                  <input
                    type="text"
                    value={opnamePic}
                    onChange={(e) => setOpnamePic(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Catatan Umum</label>
                  <input
                    type="text"
                    value={opnameNotes}
                    onChange={(e) => setOpnameNotes(e.target.value)}
                    placeholder="Contoh: Opname Tutup Bulan"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                    <th className="py-2.5 px-4">SKU</th>
                    <th className="py-2.5 px-4">Nama Barang</th>
                    <th className="py-2.5 px-4 text-right">Stok Sistem</th>
                    <th className="py-2.5 px-4 text-right w-36">Stok Fisik</th>
                    <th className="py-2.5 px-4 text-right">Selisih Qty</th>
                    <th className="py-2.5 px-4 text-right">HPP / Unit</th>
                    <th className="py-2.5 px-4 text-right">Nilai Selisih (Rp)</th>
                    <th className="py-2.5 px-4">Catatan Item</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {opnamePreview.lines.map((line) => (
                    <tr
                      key={line.itemId}
                      className={
                        line.varianceQty < 0
                          ? 'bg-red-50/40'
                          : line.varianceQty > 0
                          ? 'bg-emerald-50/40'
                          : 'hover:bg-slate-50/70'
                      }
                    >
                      <td className="py-2.5 px-4 font-mono font-semibold text-slate-900 whitespace-nowrap">
                        {line.sku}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-slate-800">
                        {line.itemName}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                        {line.systemQty} {line.unit}
                      </td>
                      <td className="py-2 px-4 text-right">
                        <input
                          type="number"
                          min="0"
                          step="1"
                          value={physicalInputs[line.itemId] ?? String(line.systemQty)}
                          onChange={(e) =>
                            setPhysicalInputs((prev) => ({
                              ...prev,
                              [line.itemId]: e.target.value,
                            }))
                          }
                          className="w-28 rounded-md border border-slate-300 px-2.5 py-1 text-right font-mono tabular-nums bg-white focus:border-navy-700 focus:outline-none"
                        />
                      </td>
                      <td
                        className={`py-2.5 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                          line.varianceQty > 0
                            ? 'text-emerald-700'
                            : line.varianceQty < 0
                            ? 'text-red-700'
                            : 'text-slate-400'
                        }`}
                      >
                        {line.varianceQty > 0 ? `+${line.varianceQty}` : line.varianceQty}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {formatIDR(line.unitCost)}
                      </td>
                      <td
                        className={`py-2.5 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                          line.varianceValue > 0
                            ? 'text-emerald-700'
                            : line.varianceValue < 0
                            ? 'text-red-700'
                            : 'text-slate-400'
                        }`}
                      >
                        {formatIDR(line.varianceValue)}
                      </td>
                      <td className="py-2 px-4">
                        <input
                          type="text"
                          value={lineNotes[line.itemId] || ''}
                          onChange={(e) =>
                            setLineNotes((prev) => ({
                              ...prev,
                              [line.itemId]: e.target.value,
                            }))
                          }
                          placeholder="Rusak / susut / koreksi"
                          className="w-full rounded-md border border-slate-200 px-2.5 py-1 text-xs bg-white focus:border-navy-700 focus:outline-none"
                        />
                      </td>
                    </tr>
                  ))}
                  {opnamePreview.lines.length === 0 && (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-500">
                        Belum ada item SKU di Kartu Stok. Tambahkan barang di tab Kartu Stok terlebih dahulu.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="px-5 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={postOpnameJournal}
                    onChange={(e) => setPostOpnameJournal(e.target.checked)}
                    className="rounded border-slate-300 text-navy-800"
                  />
                  <span>Otomatis buat jurnal penyesuaian selisih stok ke Buku Besar</span>
                </label>
                <div className="text-xs text-slate-500">
                  Item memiliki selisih: <strong>{opnamePreview.changedLines.length} SKU</strong> · Total Nilai Selisih Neto:{' '}
                  <strong className={opnamePreview.totalVarianceValue < 0 ? 'text-red-700' : 'text-emerald-700'}>
                    {formatIDR(opnamePreview.totalVarianceValue)}
                  </strong>
                </div>
              </div>

              <button
                type="submit"
                disabled={client.inventoryItems.length === 0}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-navy-800 hover:bg-navy-900 disabled:bg-slate-300 text-xs font-medium text-white whitespace-nowrap"
              >
                <ClipboardCheck className="w-4 h-4" />
                <span>Simpan Hasil Stock Opname</span>
              </button>
            </div>
          </form>

          {/* Riwayat Stock Opname */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200">
              <h3 className="font-display text-sm font-bold text-slate-900">
                Riwayat Berita Acara Stock Opname ({client.stockOpnames?.length || 0})
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                    <th className="py-2.5 px-4">Tanggal</th>
                    <th className="py-2.5 px-4">No. Dokumen</th>
                    <th className="py-2.5 px-4">PIC</th>
                    <th className="py-2.5 px-4">Item Selisih</th>
                    <th className="py-2.5 px-4 text-right">Nilai Selisih Neto</th>
                    <th className="py-2.5 px-4">Catatan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(client.stockOpnames || []).map((so) => {
                    const diffCount = so.lines.filter((l) => l.varianceQty !== 0).length;
                    return (
                      <tr key={so.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-4 font-mono whitespace-nowrap">{formatDateID(so.date)}</td>
                        <td className="py-2.5 px-4 font-mono font-semibold text-navy-800 whitespace-nowrap">{so.docNo}</td>
                        <td className="py-2.5 px-4 text-slate-700">{so.picName}</td>
                        <td className="py-2.5 px-4 text-slate-600">{diffCount} dari {so.lines.length} SKU</td>
                        <td
                          className={`py-2.5 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                            so.totalVarianceValue < 0 ? 'text-red-700' : 'text-emerald-700'
                          }`}
                        >
                          {formatIDR(so.totalVarianceValue)}
                        </td>
                        <td className="py-2.5 px-4 text-slate-500">{so.notes || '-'}</td>
                      </tr>
                    );
                  })}
                  {(client.stockOpnames || []).length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-500">
                        Belum ada riwayat Stock Opname pada PT ini.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB: KARTU STOK & MUTASI */}
      {subTab === 'kartu-stok' && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form onSubmit={handleAddItem} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <h3 className="font-display text-sm font-bold text-slate-900">
                Tambah Barang / Item Kartu Stok
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Kode SKU</label>
                  <input
                    type="text"
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    placeholder="BRG-001"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Nama Barang *</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Nama barang atau bahan baku"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Kategori Stok</label>
                  <select
                    value={itemType}
                    onChange={(e) => setItemType(e.target.value as InventoryItemType)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                  >
                    <option value="barang_dagang">Barang Dagang (1-1400)</option>
                    <option value="bahan_baku">Bahan Baku (1-1410)</option>
                    <option value="wip">Barang Dalam Proses / WIP (1-1420)</option>
                    <option value="barang_jadi">Barang Jadi (1-1430)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Metode Penilaian</label>
                  <select
                    value={costingMethod}
                    onChange={(e) => setCostingMethod(e.target.value as 'average' | 'fifo')}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                  >
                    <option value="average">Rata-rata Tertimbang (Average)</option>
                    <option value="fifo">Masuk Pertama Keluar Pertama (FIFO)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Qty Awal ({unit})</label>
                  <input
                    type="number"
                    min="0"
                    value={initQty}
                    onChange={(e) => setInitQty(e.target.value)}
                    placeholder="0"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-right"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">HPP / Harga Satuan (Rp)</label>
                  <input
                    type="number"
                    min="0"
                    value={initCost}
                    onChange={(e) => setInitCost(e.target.value)}
                    placeholder="0"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-right"
                  />
                </div>
              </div>
              <div className="flex items-center justify-between pt-1">
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-slate-600">Satuan:</span>
                  <input
                    type="text"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="w-20 rounded border border-slate-300 px-2 py-1 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-navy-800 hover:bg-navy-900 text-xs font-medium text-white"
                >
                  <Plus className="w-4 h-4" />
                  <span>Simpan SKU</span>
                </button>
              </div>
            </form>

            {/* Record Stock Movement & Auto HPP */}
            <form onSubmit={handleSubmitMovement} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <h3 className="font-display text-sm font-bold text-slate-900">
                Mutasi Stok &amp; Pengakuan HPP Otomatis
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Tanggal</label>
                  <input
                    type="date"
                    value={movDate}
                    onChange={(e) => setMovDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Pilih Barang</label>
                  <select
                    value={selectedItem?.id || ''}
                    onChange={(e) => setMovItemId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                  >
                    {client.inventoryItems.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.sku} · {item.name} (Stok: {item.qtyOnHand})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Jenis Mutasi</label>
                  <select
                    value={movType}
                    onChange={(e) => setMovType(e.target.value as 'in' | 'out_sale' | 'out_production')}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                  >
                    <option value="out_sale">Keluar Terjual → Jurnal HPP (5-1100)</option>
                    <option value="out_production">Keluar Produksi → Pemakaian Bahan (5-2100)</option>
                    <option value="in">Stok Masuk / Penambahan</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Qty *</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={movQty}
                    onChange={(e) => setMovQty(e.target.value)}
                    placeholder="0"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-right"
                  />
                </div>
                {movType === 'in' && (
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Harga Beli Satuan (Rp)</label>
                    <input
                      type="number"
                      min="0"
                      value={movUnitCost}
                      onChange={(e) => setMovUnitCost(e.target.value)}
                      placeholder={String(selectedItem?.avgUnitCost || 0)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-right"
                    />
                  </div>
                )}
                <div>
                  <label className="block font-medium text-slate-700 mb-1">No. Referensi</label>
                  <input
                    type="text"
                    value={movRef}
                    onChange={(e) => setMovRef(e.target.value)}
                    placeholder="SJ-001"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
                  />
                </div>
              </div>

              {movError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
                  {movError}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={postJournal}
                    onChange={(e) => setPostJournal(e.target.checked)}
                    className="rounded border-slate-300 text-navy-800"
                  />
                  <span>Otomatis posting jurnal HPP / Pemakaian Bahan</span>
                </label>
                <button
                  type="submit"
                  disabled={!selectedItem}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-navy-900 hover:bg-navy-950 disabled:bg-slate-300 text-xs font-medium text-white"
                >
                  <Package className="w-4 h-4" />
                  <span>Catat Mutasi</span>
                </button>
              </div>
            </form>
          </div>

          {/* Inventory Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200">
              <h3 className="font-display text-sm font-bold text-slate-900">
                Daftar Kartu Stok &amp; Valuasi Persediaan
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                    <th className="py-2.5 px-4">SKU</th>
                    <th className="py-2.5 px-4">Nama Barang / Bahan</th>
                    <th className="py-2.5 px-4">Kategori</th>
                    <th className="py-2.5 px-4">Metode</th>
                    <th className="py-2.5 px-4 text-right">Stok</th>
                    <th className="py-2.5 px-4 text-right">HPP / Unit</th>
                    <th className="py-2.5 px-4 text-right">Nilai Total</th>
                    <th className="py-2.5 px-4 text-center w-16">Hapus</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {client.inventoryItems.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4 font-mono font-semibold text-slate-900">{item.sku}</td>
                      <td className="py-2.5 px-4 font-medium text-slate-800">{item.name}</td>
                      <td className="py-2.5 px-4 text-slate-600">{ITEM_TYPE_LABELS[item.itemType]}</td>
                      <td className="py-2.5 px-4 uppercase font-mono text-[11px] text-slate-500">{item.costingMethod}</td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                        {item.qtyOnHand} {item.unit}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                        {formatIDR(item.avgUnitCost)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums">
                        {formatIDR(item.qtyOnHand * item.avgUnitCost)}
                      </td>
                      <td className="py-2.5 px-4 text-center">
                        <button
                          type="button"
                          onClick={() => onDeleteInventoryItem(item.id)}
                          className="p-1 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {client.inventoryItems.length === 0 && (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-500">
                        Belum ada kartu stok. Tambahkan SKU barang dagang atau bahan baku di atas.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Movement Log */}
          {client.inventoryMovements.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200">
                <h3 className="font-display text-sm font-bold text-slate-900">
                  Riwayat Mutasi Kartu Stok
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                      <th className="py-2 px-4">Tanggal</th>
                      <th className="py-2 px-4">Ref</th>
                      <th className="py-2 px-4">Keterangan</th>
                      <th className="py-2 px-4 text-right">Qty</th>
                      <th className="py-2 px-4 text-right">Nilai Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {client.inventoryMovements.slice(0, 15).map((m) => (
                      <tr key={m.id}>
                        <td className="py-2 px-4 font-mono">{formatDateID(m.date)}</td>
                        <td className="py-2 px-4 font-mono">{m.reference}</td>
                        <td className="py-2 px-4 text-slate-700">{m.notes}</td>
                        <td className="py-2 px-4 text-right font-mono tabular-nums">{m.qty}</td>
                        <td className="py-2 px-4 text-right font-mono font-semibold tabular-nums">{formatIDR(m.totalCost)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
