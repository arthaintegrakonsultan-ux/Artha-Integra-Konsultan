import React, { useState } from 'react';
import { Building2, Check, Copy, Edit3, Plus, Trash2, Upload, X } from 'lucide-react';
import { BusinessType, ClientCompany } from '../types/accounting';
import { BUSINESS_TYPE_LABELS, generateId } from '../utils/formatters';
import { createBlankClient, getCoaTemplate } from '../data/coaTemplates';

interface ClientModalProps {
  isOpen: boolean;
  onClose: () => void;
  clients: ClientCompany[];
  activeClientId: string;
  onSelectClient: (id: string) => void;
  onCreateClient: (client: ClientCompany) => void;
  onUpdateClient: (
    id: string,
    patch: Partial<ClientCompany>,
    resetCoaParams?: { businessType: BusinessType; isPkp: boolean }
  ) => void;
  onDuplicateClient: (id: string) => void;
  onRestoreJsonClients: (restored: ClientCompany[]) => void;
  onDeleteClient: (id: string) => void;
}

function resizeLogoToPngDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak didukung.'));
      img.onload = () => {
        const maxW = 280;
        const maxH = 140;
        const ratio = Math.min(maxW / (img.width || maxW), maxH / (img.height || maxH), 1);
        const w = Math.max(1, Math.round((img.width || maxW) * ratio));
        const h = Math.max(1, Math.round((img.height || maxH) * ratio));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas tidak tersedia.'));
          return;
        }
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/png'));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export const ClientModal: React.FC<ClientModalProps> = ({
  isOpen,
  onClose,
  clients,
  activeClientId,
  onSelectClient,
  onCreateClient,
  onUpdateClient,
  onDuplicateClient,
  onRestoreJsonClients,
  onDeleteClient,
}) => {
  const activeClient = clients.find((c) => c.id === activeClientId) || clients[0];
  const [mode, setMode] = useState<'list' | 'create' | 'edit'>('list');
  const [editingClientId, setEditingClientId] = useState<string>(activeClientId);
  const [importNotice, setImportNotice] = useState<string>('');

  // Create form state
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<BusinessType>('dagang');
  const [newIsPkp, setNewIsPkp] = useState<boolean>(true);
  const [newNpwp, setNewNpwp] = useState('');
  const [newAddress, setNewAddress] = useState('');
  const [newYear, setNewYear] = useState('2026');
  const [newDirector, setNewDirector] = useState('');
  const [newConsultant, setNewConsultant] = useState('Konsultan Keuangan');
  const [newLogo, setNewLogo] = useState<string | undefined>(undefined);

  // Edit form state
  const editingClient = clients.find((c) => c.id === editingClientId) || activeClient;
  const [editName, setEditName] = useState(activeClient?.name || '');
  const [editType, setEditType] = useState<BusinessType>(activeClient?.businessType || 'dagang');
  const [editIsPkp, setEditIsPkp] = useState<boolean>(activeClient?.isPkp ?? true);
  const [editNpwp, setEditNpwp] = useState(activeClient?.npwp || '');
  const [editAddress, setEditAddress] = useState(activeClient?.address || '');
  const [editYear, setEditYear] = useState(activeClient?.fiscalYear || '2026');
  const [editDirector, setEditDirector] = useState(activeClient?.directorName || '');
  const [editConsultant, setEditConsultant] = useState(activeClient?.consultantName || '');
  const [editLogo, setEditLogo] = useState<string | undefined>(activeClient?.logoDataUrl);
  const [alsoSwitchCoa, setAlsoSwitchCoa] = useState(false);

  if (!isOpen) return null;

  const handleClose = () => {
    setMode('list');
    setImportNotice('');
    onClose();
  };

  const openEditMode = (client: ClientCompany) => {
    setEditingClientId(client.id);
    setEditName(client.name);
    setEditType(client.businessType);
    setEditIsPkp(client.isPkp);
    setEditNpwp(client.npwp);
    setEditAddress(client.address);
    setEditYear(client.fiscalYear);
    setEditDirector(client.directorName);
    setEditConsultant(client.consultantName);
    setEditLogo(client.logoDataUrl);
    setAlsoSwitchCoa(false);
    setImportNotice('');
    setMode('edit');
  };

  const handleLogoUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: (val: string | undefined) => void
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await resizeLogoToPngDataUrl(file);
      setter(dataUrl);
    } catch {
      setImportNotice('Gagal memproses file logo. Gunakan format PNG, JPG, atau SVG.');
    }
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const created = createBlankClient({
      id: generateId('pt'),
      name: newName.trim(),
      businessType: newType,
      isPkp: newIsPkp,
      npwp: newNpwp.trim() || '00.000.000.0-000.000',
      address: newAddress.trim() || 'Indonesia',
      fiscalYear: newYear.trim() || '2026',
      directorName: newDirector.trim() || 'Direktur Utama',
      consultantName: newConsultant.trim() || 'Konsultan Keuangan',
    });
    created.logoDataUrl = newLogo;
    onCreateClient(created);
    setNewName('');
    setNewNpwp('');
    setNewAddress('');
    setNewDirector('');
    setNewLogo(undefined);
    setMode('list');
    handleClose();
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingClient || !editName.trim()) return;
    onUpdateClient(
      editingClient.id,
      {
        name: editName.trim(),
        businessType: editType,
        isPkp: editIsPkp,
        npwp: editNpwp.trim(),
        address: editAddress.trim(),
        fiscalYear: editYear.trim(),
        directorName: editDirector.trim(),
        consultantName: editConsultant.trim(),
        logoDataUrl: editLogo,
      },
      alsoSwitchCoa ? { businessType: editType, isPkp: editIsPkp } : undefined
    );
    setMode('list');
  };

  const handleUploadArchive = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportNotice('');
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as
        | ClientCompany
        | { type?: string; clients?: ClientCompany[] };
      if (
        parsed &&
        typeof parsed === 'object' &&
        'clients' in parsed &&
        Array.isArray(parsed.clients)
      ) {
        const valid = parsed.clients.filter(
          (c) => c && c.name && Array.isArray(c.accounts) && Array.isArray(c.journals)
        );
        if (valid.length === 0) {
          setImportNotice('File workspace JSON tidak memiliki data PT yang valid.');
          return;
        }
        onRestoreJsonClients(valid);
        setImportNotice(`Berhasil menambahkan ${valid.length} database PT dari backup.`);
        return;
      }
      const single = parsed as ClientCompany;
      if (!single.name || !Array.isArray(single.accounts) || !Array.isArray(single.journals)) {
        setImportNotice('Format file JSON bukan arsip ArthaLedger yang valid.');
        return;
      }
      onRestoreJsonClients([single]);
      setImportNotice(`Berhasil menambahkan PT "${single.name}" dari backup.`);
    } catch {
      setImportNotice('Gagal membaca file JSON backup.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 no-print">
      <div className="w-full max-w-2xl rounded-xl bg-white border border-slate-200 shadow-xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              {mode === 'list' && 'Kelola Database Multi-PT Klien'}
              {mode === 'create' && 'Tambah Klien PT Baru'}
              {mode === 'edit' && 'Ubah Identitas & Status Pajak PT'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Kerjakan beberapa PT secara bersamaan — tiap PT menyimpan COA, periode, modul aktif, dan jurnal terpisah.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            aria-label="Tutup modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 max-h-[75vh] overflow-y-auto">
          {mode === 'list' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-slate-600">
                  <strong>{clients.length} database PT</strong> terbuka di sesi kerja ini. Klik PT untuk pindah instan.
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer whitespace-nowrap">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Muat Backup (.json)</span>
                    <input
                      type="file"
                      accept=".json"
                      onChange={handleUploadArchive}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setImportNotice('');
                      setMode('create');
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-navy-800 hover:bg-navy-900 text-xs font-medium text-white whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Tambah PT Baru</span>
                  </button>
                </div>
              </div>

              {importNotice && (
                <div className="rounded-lg border border-gold-300 bg-gold-50 px-3.5 py-2 text-xs text-navy-900">
                  {importNotice}
                </div>
              )}

              <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg overflow-hidden">
                {clients.map((client) => {
                  const isActive = client.id === activeClientId;
                  return (
                    <div
                      key={client.id}
                      className={`flex flex-wrap items-center justify-between gap-3 p-4 transition-colors ${
                        isActive ? 'bg-navy-50/70' : 'bg-white hover:bg-slate-50'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSelectClient(client.id);
                          handleClose();
                        }}
                        className="flex items-start gap-3 text-left min-w-0 flex-1"
                      >
                        {client.logoDataUrl ? (
                          <img
                            src={client.logoDataUrl}
                            alt={client.name}
                            referrerPolicy="no-referrer"
                            className="mt-0.5 w-9 h-9 rounded-lg border border-slate-200 bg-white object-contain p-0.5 shrink-0"
                          />
                        ) : (
                          <div
                            className={`mt-0.5 p-2 rounded-lg border ${
                              isActive
                                ? 'bg-navy-800 border-navy-800 text-white'
                                : 'bg-slate-50 border-slate-200 text-slate-500'
                            }`}
                          >
                            <Building2 className="w-4 h-4" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-sm text-slate-900 truncate">
                              {client.name}
                            </span>
                            {isActive && (
                              <span className="inline-flex items-center gap-1 text-xs font-medium text-navy-800">
                                <Check className="w-3.5 h-3.5" />
                                Aktif
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                            <span>{BUSINESS_TYPE_LABELS[client.businessType]}</span>
                            <span aria-hidden="true">·</span>
                            <span className={client.isPkp ? 'text-navy-800 font-medium' : 'text-slate-600'}>
                              {client.isPkp ? 'PKP (PPN 11%)' : 'Non-PKP'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>Tahun {client.fiscalYear}</span>
                            <span aria-hidden="true">·</span>
                            <span>{client.journals.length} Jurnal</span>
                          </div>
                        </div>
                      </button>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditMode(client)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Edit PT</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDuplicateClient(client.id)}
                          className="p-1.5 rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                          title="Duplikat PT ini ke database baru"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        {clients.length > 1 && (
                          <button
                            type="button"
                            onClick={() => onDeleteClient(client.id)}
                            className="p-1.5 rounded-md border border-slate-200 bg-white text-red-600 hover:bg-red-50 hover:border-red-200"
                            title="Hapus klien PT ini"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {mode === 'create' && (
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nama Perusahaan (PT / CV) *
                  </label>
                  <input
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Contoh: PT Karya Sejahtera Industri"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-navy-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Jenis Usaha (Menyesuaikan COA) *
                  </label>
                  <select
                    value={newType}
                    onChange={(e) => setNewType(e.target.value as BusinessType)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-navy-700 focus:outline-none"
                  >
                    <option value="jasa">Perusahaan Jasa</option>
                    <option value="dagang">Perusahaan Dagang</option>
                    <option value="manufaktur">Perusahaan Manufaktur</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Status Pengukuhan Pajak (PPN) *
                  </label>
                  <select
                    value={newIsPkp ? 'pkp' : 'non_pkp'}
                    onChange={(e) => setNewIsPkp(e.target.value === 'pkp')}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-navy-700 focus:outline-none"
                  >
                    <option value="pkp">PKP — Wajib Pungut PPN 11%</option>
                    <option value="non_pkp">Non-PKP — Tidak Pungut PPN</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tahun Buku
                  </label>
                  <input
                    type="text"
                    value={newYear}
                    onChange={(e) => setNewYear(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-navy-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    NPWP Perusahaan
                  </label>
                  <input
                    type="text"
                    value={newNpwp}
                    onChange={(e) => setNewNpwp(e.target.value)}
                    placeholder="01.234.567.8-901.000"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-navy-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nama Direktur (Penanda Tangan)
                  </label>
                  <input
                    type="text"
                    value={newDirector}
                    onChange={(e) => setNewDirector(e.target.value)}
                    placeholder="Nama Direktur Utama"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-navy-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nama Konsultan Keuangan
                  </label>
                  <input
                    type="text"
                    value={newConsultant}
                    onChange={(e) => setNewConsultant(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-navy-700 focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Alamat Perusahaan
                  </label>
                  <input
                    type="text"
                    value={newAddress}
                    onChange={(e) => setNewAddress(e.target.value)}
                    placeholder="Alamat lengkap untuk kop laporan keuangan"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-navy-700 focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Logo Perusahaan Klien (Muncul di Kop Cetak &amp; Ekspor Excel)
                  </label>
                  <div className="flex flex-wrap items-center gap-3">
                    {newLogo ? (
                      <div className="h-14 px-2 rounded-lg border border-slate-200 bg-slate-50 flex items-center">
                        <img
                          src={newLogo}
                          alt="Preview Logo PT"
                          referrerPolicy="no-referrer"
                          className="h-11 w-auto max-w-[140px] object-contain"
                        />
                      </div>
                    ) : (
                      <div className="h-14 px-4 rounded-lg border border-dashed border-slate-300 bg-slate-50 flex items-center text-[11px] text-slate-400">
                        Belum ada logo
                      </div>
                    )}
                    <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{newLogo ? 'Ganti Logo' : 'Unggah Logo (PNG/JPG)'}</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/svg+xml"
                        onChange={(e) => handleLogoUpload(e, setNewLogo)}
                        className="hidden"
                      />
                    </label>
                    {newLogo && (
                      <button
                        type="button"
                        onClick={() => setNewLogo(undefined)}
                        className="px-2.5 py-2 rounded-lg border border-red-200 text-xs text-red-600 hover:bg-red-50"
                      >
                        Hapus Logo
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs text-slate-600">
                Template COA <strong>{BUSINESS_TYPE_LABELS[newType]}</strong> ({newIsPkp ? 'PKP dengan akun PPN Masukan & Keluaran' : 'Non-PKP tanpa akun PPN'}) berisi{' '}
                <strong>{getCoaTemplate(newType, newIsPkp).length} akun</strong> akan langsung disiapkan.
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setMode('list')}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Kembali
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-navy-800 hover:bg-navy-900 text-xs font-medium text-white"
                >
                  Simpan & Aktifkan PT
                </button>
              </div>
            </form>
          )}

          {mode === 'edit' && editingClient && (
            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nama Perusahaan (PT / CV) *
                  </label>
                  <input
                    type="text"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-navy-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Jenis Usaha
                  </label>
                  <select
                    value={editType}
                    onChange={(e) => {
                      const next = e.target.value as BusinessType;
                      setEditType(next);
                      if (next !== editingClient.businessType) {
                        setAlsoSwitchCoa(true);
                      }
                    }}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-navy-700 focus:outline-none"
                  >
                    <option value="jasa">Perusahaan Jasa</option>
                    <option value="dagang">Perusahaan Dagang</option>
                    <option value="manufaktur">Perusahaan Manufaktur</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Status Pengukuhan Pajak (PPN)
                  </label>
                  <select
                    value={editIsPkp ? 'pkp' : 'non_pkp'}
                    onChange={(e) => {
                      const nextPkp = e.target.value === 'pkp';
                      setEditIsPkp(nextPkp);
                      if (nextPkp !== editingClient.isPkp) {
                        setAlsoSwitchCoa(true);
                      }
                    }}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-navy-700 focus:outline-none"
                  >
                    <option value="pkp">PKP (Wajib PPN 11%)</option>
                    <option value="non_pkp">Non-PKP (Non PPN)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tahun Buku
                  </label>
                  <input
                    type="text"
                    value={editYear}
                    onChange={(e) => setEditYear(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-navy-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    NPWP
                  </label>
                  <input
                    type="text"
                    value={editNpwp}
                    onChange={(e) => setEditNpwp(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-navy-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Direktur Utama
                  </label>
                  <input
                    type="text"
                    value={editDirector}
                    onChange={(e) => setEditDirector(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-navy-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Konsultan Keuangan
                  </label>
                  <input
                    type="text"
                    value={editConsultant}
                    onChange={(e) => setEditConsultant(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-navy-700 focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Alamat Perusahaan
                  </label>
                  <input
                    type="text"
                    value={editAddress}
                    onChange={(e) => setEditAddress(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-navy-700 focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Logo Perusahaan Klien (Muncul di Kop Cetak &amp; Ekspor Excel)
                  </label>
                  <div className="flex flex-wrap items-center gap-3">
                    {editLogo ? (
                      <div className="h-14 px-2 rounded-lg border border-slate-200 bg-slate-50 flex items-center">
                        <img
                          src={editLogo}
                          alt="Logo PT"
                          referrerPolicy="no-referrer"
                          className="h-11 w-auto max-w-[140px] object-contain"
                        />
                      </div>
                    ) : (
                      <div className="h-14 px-4 rounded-lg border border-dashed border-slate-300 bg-slate-50 flex items-center text-[11px] text-slate-400">
                        Belum ada logo
                      </div>
                    )}
                    <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{editLogo ? 'Ganti Logo' : 'Unggah Logo (PNG/JPG)'}</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/svg+xml"
                        onChange={(e) => handleLogoUpload(e, setEditLogo)}
                        className="hidden"
                      />
                    </label>
                    {editLogo && (
                      <button
                        type="button"
                        onClick={() => setEditLogo(undefined)}
                        className="px-2.5 py-2 rounded-lg border border-red-200 text-xs text-red-600 hover:bg-red-50"
                      >
                        Hapus Logo
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700 pt-1">
                <input
                  type="checkbox"
                  checked={alsoSwitchCoa}
                  onChange={(e) => setAlsoSwitchCoa(e.target.checked)}
                  className="rounded border-slate-300 text-navy-800 focus:ring-navy-700"
                />
                <span>
                  Sesuaikan ulang Daftar Akun (COA) untuk <strong>{BUSINESS_TYPE_LABELS[editType]}</strong> ({editIsPkp ? 'PKP' : 'Non-PKP'})
                </span>
              </label>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setMode('list')}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-navy-800 hover:bg-navy-900 text-xs font-medium text-white"
                >
                  Simpan Perubahan PT
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
