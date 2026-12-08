import {
  Account,
  BusinessType,
  ClientCompany,
  JournalEntry,
  PurchaseRecord,
  SalesRecord,
  ExpenseRecord,
} from '../types/accounting';

export interface PsakStandardInfo {
  code: string;
  legacyCode: string;
  title: string;
  scope: string;
}

export const PSAK_STANDARDS: PsakStandardInfo[] = [
  { code: 'PSAK 201', legacyCode: 'PSAK 1', title: 'Penyajian Laporan Keuangan', scope: 'Kas, beban operasional umum, ekuitas, dan struktur Neraca/Laba Rugi' },
  { code: 'PSAK 202', legacyCode: 'PSAK 2', title: 'Laporan Arus Kas', scope: 'Kas, bank giro, dan setara kas (deposito <= 3 bulan)' },
  { code: 'PSAK 109', legacyCode: 'PSAK 71', title: 'Instrumen Keuangan', scope: 'Piutang, CKPN (Expected Credit Loss), utang usaha, utang bank, bunga' },
  { code: 'PSAK 115', legacyCode: 'PSAK 72', title: 'Pendapatan Kontrak Pelanggan', scope: 'Pendapatan usaha, retur/diskon, aset kontrak, liabilitas kontrak' },
  { code: 'PSAK 116', legacyCode: 'PSAK 73', title: 'Sewa (Leasing)', scope: 'Aset hak guna, akumulasi penyusutan hak guna, liabilitas sewa, sewa jangka pendek' },
  { code: 'PSAK 207', legacyCode: 'PSAK 14', title: 'Persediaan', scope: 'Barang dagang, bahan baku, WIP, barang jadi, NRV, dan HPP/produksi' },
  { code: 'PSAK 212', legacyCode: 'PSAK 46', title: 'Pajak Penghasilan', scope: 'PPh dibayar dimuka, utang PPh, aset & liabilitas pajak tangguhan, beban pajak' },
  { code: 'PSAK 216', legacyCode: 'PSAK 16', title: 'Aset Tetap', scope: 'Tanah, bangunan, mesin pabrik, kendaraan, peralatan, dan akumulasi penyusutan' },
  { code: 'PSAK 219', legacyCode: 'PSAK 24', title: 'Imbalan Kerja', scope: 'Gaji, tunjangan, akrual THR/BPJS, dan liabilitas imbalan pascakerja' },
  { code: 'PSAK 221', legacyCode: 'PSAK 10', title: 'Kurs Valuta Asing', scope: 'Keuntungan dan kerugian selisih kurs mata uang asing' },
  { code: 'PSAK 237', legacyCode: 'PSAK 57', title: 'Provisi & Akrual', scope: 'Utang biaya/akrual dan kewajiban estimasi/provisi jangka pendek' },
  { code: 'PSAK 238', legacyCode: 'PSAK 19', title: 'Aset Takberwujud', scope: 'Software, lisensi, hak paten, serta akumulasi dan beban amortisasi' },
  { code: 'UU PPN', legacyCode: 'PKP', title: 'Pajak Pertambahan Nilai', scope: 'PPN Masukan, PPN Keluaran, dan Utang/Lebih Bayar PPN Masa (khusus PKP)' },
];

function buildBaseAccounts(isPkp: boolean): Account[] {
  const accounts: Account[] = [
    // Kas & Setara Kas (PSAK 201 / 202)
    {
      code: '1-1100',
      name: 'Kas Besar',
      category: 'aset_lancar',
      normalBalance: 'debit',
      isSystem: true,
      psakRef: 'PSAK 201 / 202',
      psakNote: 'Kas tunai utama di brankas perusahaan dalam mata uang fungsional',
    },
    {
      code: '1-1110',
      name: 'Kas Kecil (Petty Cash)',
      category: 'aset_lancar',
      normalBalance: 'debit',
      psakRef: 'PSAK 201 / 202',
      psakNote: 'Dana kas kecil operasional harian dengan sistem imprest atau fluktuasi',
    },
    {
      code: '1-1120',
      name: 'Kas Cabang / Kas Dalam Perjalanan',
      category: 'aset_lancar',
      normalBalance: 'debit',
      psakRef: 'PSAK 201 / 202',
      psakNote: 'Penerimaan kas outlet/cabang yang belum disetor ke rekening bank',
    },
    {
      code: '1-1200',
      name: 'Bank BCA Operasional',
      category: 'aset_lancar',
      normalBalance: 'debit',
      isBankAccount: true,
      isSystem: true,
      psakRef: 'PSAK 201 / 202',
      psakNote: 'Saldo giro/rekening bank operasional utama tanpa pembatasan penarikan',
    },
    {
      code: '1-1210',
      name: 'Bank Mandiri Giro',
      category: 'aset_lancar',
      normalBalance: 'debit',
      isBankAccount: true,
      psakRef: 'PSAK 201 / 202',
      psakNote: 'Saldo rekening bank operasional sekunder / penerimaan pelanggan',
    },
    {
      code: '1-1220',
      name: 'Bank BRI Operasional',
      category: 'aset_lancar',
      normalBalance: 'debit',
      isBankAccount: true,
      psakRef: 'PSAK 201 / 202',
      psakNote: 'Saldo giro/tabungan bisnis di Bank BRI',
    },
    {
      code: '1-1230',
      name: 'Bank BNI Operasional',
      category: 'aset_lancar',
      normalBalance: 'debit',
      isBankAccount: true,
      psakRef: 'PSAK 201 / 202',
      psakNote: 'Saldo giro/rekening operasional di Bank BNI',
    },
    {
      code: '1-1240',
      name: 'Bank Syariah / Rekening Valuta Asing',
      category: 'aset_lancar',
      normalBalance: 'debit',
      isBankAccount: true,
      psakRef: 'PSAK 202 / 221',
      psakNote: 'Rekening perbankan syariah atau rekening valas (dijabarkan pada kurs penutup)',
    },
    {
      code: '1-1250',
      name: 'Deposito Berjangka (<= 3 Bulan / Setara Kas)',
      category: 'aset_lancar',
      normalBalance: 'debit',
      psakRef: 'PSAK 202',
      psakNote: 'Investasi jangka sangat pendek jatuh tempo <= 3 bulan yang siap dikonversi menjadi kas',
    },
    {
      code: '1-1260',
      name: 'Rekening Escrow / Virtual Account / Dompet Digital Bisnis',
      category: 'aset_lancar',
      normalBalance: 'debit',
      isBankAccount: true,
      psakRef: 'PSAK 201 / 202',
      psakNote: 'Saldo penampungan payment gateway, marketplace, atau escrow operasional',
    },
    {
      code: '1-1290',
      name: 'Investasi Jangka Pendek / Pasar Uang',
      category: 'aset_lancar',
      normalBalance: 'debit',
      psakRef: 'PSAK 109',
      psakNote: 'Deposito > 3 bulan, reksadana pasar uang, atau surat berharga jangka pendek',
    },

    // Piutang (PSAK 109 / 115)
    {
      code: '1-1300',
      name: 'Piutang Usaha',
      category: 'aset_lancar',
      normalBalance: 'debit',
      isSystem: true,
      psakRef: 'PSAK 109 / 115',
      psakNote: 'Hak tanpa syarat atas imbalan kontrak pelanggan yang diukur sebesar biaya perolehan diamortisasi',
    },
    {
      code: '1-1310',
      name: 'Piutang Giro Mundur / Wesel Tagih',
      category: 'aset_lancar',
      normalBalance: 'debit',
      psakRef: 'PSAK 109',
      psakNote: 'Bilyet giro mundur atau wesel tagih yang diterima dari pelanggan dan belum jatuh tempo',
    },
    {
      code: '1-1320',
      name: 'Piutang Karyawan & Kasbon Operasional',
      category: 'aset_lancar',
      normalBalance: 'debit',
      psakRef: 'PSAK 109',
      psakNote: 'Pinjaman karyawan atau kasbon perjalanan dinas yang akan dipotong/dipertanggungjawabkan',
    },
    {
      code: '1-1330',
      name: 'Piutang Pihak Berelasi / Afiliasi',
      category: 'aset_lancar',
      normalBalance: 'debit',
      psakRef: 'PSAK 109 / 201',
      psakNote: 'Tagihan jangka pendek kepada entitas sepengendali, induk, anak, atau pemegang saham',
    },
    {
      code: '1-1340',
      name: 'Piutang Lain-lain & Klaim',
      category: 'aset_lancar',
      normalBalance: 'debit',
      psakRef: 'PSAK 109',
      psakNote: 'Tagihan non-usaha seperti klaim asuransi, komisi pihak ketiga, dan denda vendor',
    },
    {
      code: '1-1390',
      name: 'Cadangan Kerugian Penurunan Nilai (CKPN) Piutang',
      category: 'aset_lancar',
      normalBalance: 'credit',
      psakRef: 'PSAK 109',
      psakNote: 'Akun kontra piutang untuk kerugian kredit ekspektasian (Expected Credit Loss)',
    },

    // Uang Muka, Biaya Dibayar Dimuka & Pajak Dibayar Dimuka (PSAK 201 / 212)
    {
      code: '1-1500',
      name: 'Perlengkapan Kantor & Operasional',
      category: 'aset_lancar',
      normalBalance: 'debit',
      psakRef: 'PSAK 201',
      psakNote: 'Persediaan bahan habis pakai operasional kantor (ATK, cetakan, pantry)',
    },
    {
      code: '1-1550',
      name: 'Uang Muka Pembelian ke Pemasok (Vendor)',
      category: 'aset_lancar',
      normalBalance: 'debit',
      psakRef: 'PSAK 201',
      psakNote: 'Pembayaran panjar / down payment kepada pemasok sebelum barang/jasa diterima',
    },
    {
      code: '1-1560',
      name: 'Uang Muka Dinas & Operasional Karyawan',
      category: 'aset_lancar',
      normalBalance: 'debit',
      psakRef: 'PSAK 201',
      psakNote: 'Uang muka kegiatan lapangan/proyek yang menunggu laporan pertanggungjawaban (LPJ)',
    },
    {
      code: '1-1600',
      name: 'Biaya Dibayar Dimuka Lainnya',
      category: 'aset_lancar',
      normalBalance: 'debit',
      psakRef: 'PSAK 201',
      psakNote: 'Pembayaran dimuka jasa/langganan jangka pendek yang diamortisasi sesuai masa manfaat',
    },
    {
      code: '1-1610',
      name: 'Sewa Dibayar Dimuka (Jangka Pendek)',
      category: 'aset_lancar',
      normalBalance: 'debit',
      psakRef: 'PSAK 116 / 201',
      psakNote: 'Pembayaran sewa gedung/gudang/kendaraan periode <= 12 bulan sebelum jatuh tempo beban',
    },
    {
      code: '1-1620',
      name: 'Asuransi Dibayar Dimuka',
      category: 'aset_lancar',
      normalBalance: 'debit',
      psakRef: 'PSAK 201',
      psakNote: 'Premi asuransi aset, kendaraan, atau gudang yang masih berlaku untuk periode mendatang',
    },
    {
      code: '1-1630',
      name: 'Iklan, Pemeliharaan & Lisensi Dibayar Dimuka',
      category: 'aset_lancar',
      normalBalance: 'debit',
      psakRef: 'PSAK 201',
      psakNote: 'Biaya kontrak iklan, maintenance IT, atau software tahunan dibayar dimuka',
    },
    {
      code: '1-1800',
      name: 'Pajak Dibayar Dimuka (PPh 22 / 23 / 25 Gabungan)',
      category: 'aset_lancar',
      normalBalance: 'debit',
      isSystem: true,
      psakRef: 'PSAK 212',
      psakNote: 'Kredit pajak penghasilan badan dibayar dimuka yang dapat diperhitungkan di akhir tahun',
    },
    {
      code: '1-1810',
      name: 'PPh Pasal 22 Impor / Pemungutan Dibayar Dimuka',
      category: 'aset_lancar',
      normalBalance: 'debit',
      psakRef: 'PSAK 212',
      psakNote: 'Kredit PPh Pasal 22 atas kegiatan impor atau penyerahan kepada pemungut BUMN/instansi',
    },
    {
      code: '1-1820',
      name: 'PPh Pasal 23 Dibayar Dimuka (Bukti Potong Klien)',
      category: 'aset_lancar',
      normalBalance: 'debit',
      psakRef: 'PSAK 212',
      psakNote: 'Kredit PPh Pasal 23 yang dipotong oleh pelanggan atas jasa/sewa/royalti',
    },
    {
      code: '1-1830',
      name: 'Angsuran PPh Pasal 25 Dibayar Dimuka',
      category: 'aset_lancar',
      normalBalance: 'debit',
      psakRef: 'PSAK 212',
      psakNote: 'Setoran angsuran bulanan PPh Pasal 25 sepanjang tahun pajak berjalan',
    },
    {
      code: '1-1840',
      name: 'PPh Final / Lebih Bayar Pajak Menunggu Restitusi',
      category: 'aset_lancar',
      normalBalance: 'debit',
      psakRef: 'PSAK 212',
      psakNote: 'Klaim pengembalian pajak (restitusi) atau kelebihan setor pajak',
    },

    // Aset Tidak Lancar (PSAK 216, 116, 238, 212, 109)
    {
      code: '1-2050',
      name: 'Investasi Jangka Panjang & Penyertaan Saham',
      category: 'aset_tetap',
      normalBalance: 'debit',
      psakRef: 'PSAK 109 / 201',
      psakNote: 'Penyertaan modal pada entitas asosiasi atau obligasi/instrumen jangka panjang',
    },
    {
      code: '1-2100',
      name: 'Tanah',
      category: 'aset_tetap',
      normalBalance: 'debit',
      psakRef: 'PSAK 216',
      psakNote: 'Aset tetap tanah dengan masa manfaat tidak terbatas (tidak disusutkan)',
    },
    {
      code: '1-2200',
      name: 'Bangunan Kantor & Gudang',
      category: 'aset_tetap',
      normalBalance: 'debit',
      psakRef: 'PSAK 216',
      psakNote: 'Diakui sebesar biaya perolehan dikurangi akumulasi penyusutan dan penurunan nilai',
    },
    {
      code: '1-2250',
      name: 'Aset Tetap Dalam Penyelesaian (CIP)',
      category: 'aset_tetap',
      normalBalance: 'debit',
      psakRef: 'PSAK 216',
      psakNote: 'Akumulasi biaya konstruksi atau instalasi aset yang belum siap digunakan',
    },
    {
      code: '1-2300',
      name: 'Peralatan, Komputer & Inventaris Kantor',
      category: 'aset_tetap',
      normalBalance: 'debit',
      psakRef: 'PSAK 216',
      psakNote: 'Aset berwujud operasional disusutkan secara sistematis selama masa manfaat ekonomis',
    },
    {
      code: '1-2400',
      name: 'Kendaraan Operasional',
      category: 'aset_tetap',
      normalBalance: 'debit',
      psakRef: 'PSAK 216',
      psakNote: 'Kendaraan operasional milik entitas untuk distribusi/operasional',
    },
    {
      code: '1-2500',
      name: 'Aset Hak Guna (Right-of-Use Asset / Sewa)',
      category: 'aset_tetap',
      normalBalance: 'debit',
      psakRef: 'PSAK 116',
      psakNote: 'Hak menggunakan aset pendasar selama masa sewa (> 12 bulan & bukan nilai rendah)',
    },
    {
      code: '1-2600',
      name: 'Aset Takberwujud — Software & Lisensi',
      category: 'aset_tetap',
      normalBalance: 'debit',
      psakRef: 'PSAK 238',
      psakNote: 'Aset non-moneter teridentifikasi tanpa wujud fisik yang diamortisasi sesuai umur manfaat',
    },
    {
      code: '1-2650',
      name: 'Goodwill, Hak Paten & Merek Dagang',
      category: 'aset_tetap',
      normalBalance: 'debit',
      psakRef: 'PSAK 238',
      psakNote: 'Hak kekayaan intelektual dan goodwill yang diuji penurunan nilainya secara berkala',
    },
    {
      code: '1-2680',
      name: 'Uang Jaminan Sewa & Utilitas Jangka Panjang',
      category: 'aset_tetap',
      normalBalance: 'debit',
      psakRef: 'PSAK 109 / 201',
      psakNote: 'Deposit sewa gedung/listrik/telepon yang baru dikembalikan saat kontrak berakhir',
    },
    {
      code: '1-2700',
      name: 'Aset Pajak Tangguhan',
      category: 'aset_tetap',
      normalBalance: 'debit',
      psakRef: 'PSAK 212',
      psakNote: 'Pajak penghasilan dapat dipulihkan pada periode mendatang akibat perbedaan temporer dapat dikurangkan',
    },
    {
      code: '1-2900',
      name: 'Akumulasi Penyusutan Peralatan, Inventaris & Kendaraan',
      category: 'akumulasi_penyusutan',
      normalBalance: 'credit',
      isSystem: true,
      psakRef: 'PSAK 216',
      psakNote: 'Akumulasi alokasi sistematis jumlah tersusutkan peralatan dan kendaraan',
    },
    {
      code: '1-2905',
      name: 'Akumulasi Penyusutan Bangunan',
      category: 'akumulasi_penyusutan',
      normalBalance: 'credit',
      psakRef: 'PSAK 216',
      psakNote: 'Akumulasi penyusutan bangunan kantor, toko, maupun gudang',
    },
    {
      code: '1-2920',
      name: 'Akumulasi Penyusutan Aset Hak Guna & Amortisasi',
      category: 'akumulasi_penyusutan',
      normalBalance: 'credit',
      psakRef: 'PSAK 116 / 238',
      psakNote: 'Akumulasi penyusutan aset hak guna sewa dan amortisasi aset takberwujud',
    },

    // Liabilitas Jangka Pendek (PSAK 109, 237, 219, 212, 116)
    {
      code: '2-1100',
      name: 'Utang Usaha',
      category: 'liabilitas_pendek',
      normalBalance: 'credit',
      isSystem: true,
      psakRef: 'PSAK 109',
      psakNote: 'Liabilitas keuangan kepada pemasok atas pembelian barang/jasa kredit',
    },
    {
      code: '2-1110',
      name: 'Utang Usaha Pihak Berelasi / Afiliasi',
      category: 'liabilitas_pendek',
      normalBalance: 'credit',
      psakRef: 'PSAK 109 / 201',
      psakNote: 'Utang pembelian atau jasa kepada perusahaan afiliasi/grup',
    },
    {
      code: '2-1120',
      name: 'Utang Giro Mundur / Cek Beredar',
      category: 'liabilitas_pendek',
      normalBalance: 'credit',
      psakRef: 'PSAK 109',
      psakNote: 'Giro/cek yang telah diterbitkan kepada vendor namun belum jatuh tempo kliring',
    },
    {
      code: '2-1150',
      name: 'Utang Lain-lain / Non-Usaha Jangka Pendek',
      category: 'liabilitas_pendek',
      normalBalance: 'credit',
      psakRef: 'PSAK 109',
      psakNote: 'Kewajiban jangka pendek di luar pembelian persediaan/jasa usaha utama',
    },
    {
      code: '2-1200',
      name: 'Utang Biaya / Akrual & Provisi',
      category: 'liabilitas_pendek',
      normalBalance: 'credit',
      psakRef: 'PSAK 201 / 237',
      psakNote: 'Beban yang masih harus dibayar (listrik, audit, komisi) dan provisi jangka pendek',
    },
    {
      code: '2-1210',
      name: 'Utang Gaji & Upah Karyawan',
      category: 'liabilitas_pendek',
      normalBalance: 'credit',
      psakRef: 'PSAK 219',
      psakNote: 'Gaji dan lembur yang telah diakui pada periode berjalan namun dibayarkan di awal bulan berikutnya',
    },
    {
      code: '2-1220',
      name: 'Utang BPJS Kesehatan & Ketenagakerjaan',
      category: 'liabilitas_pendek',
      normalBalance: 'credit',
      psakRef: 'PSAK 219',
      psakNote: 'Iuran BPJS Kesehatan, JHT, JP, JKK, JKM yang masih harus disetor',
    },
    {
      code: '2-1250',
      name: 'Liabilitas Imbalan Kerja Jangka Pendek (THR & Bonus)',
      category: 'liabilitas_pendek',
      normalBalance: 'credit',
      psakRef: 'PSAK 219',
      psakNote: 'Akrual THR, cuti berimbalan, dan bonus kinerja yang jatuh tempo <= 12 bulan',
    },
    {
      code: '2-1410',
      name: 'Utang PPh Pasal 21',
      category: 'liabilitas_pendek',
      normalBalance: 'credit',
      isSystem: true,
      psakRef: 'PSAK 212',
      psakNote: 'Pemotongan pajak penghasilan karyawan/tenaga ahli yang wajib disetor ke kas negara',
    },
    {
      code: '2-1420',
      name: 'Utang PPh Pasal 23',
      category: 'liabilitas_pendek',
      normalBalance: 'credit',
      isSystem: true,
      psakRef: 'PSAK 212',
      psakNote: 'Pemotongan pajak jasa/sewa/royalti pihak ketiga yang masih harus disetor',
    },
    {
      code: '2-1430',
      name: 'Utang PPh Final Pasal 4(2)',
      category: 'liabilitas_pendek',
      normalBalance: 'credit',
      isSystem: true,
      psakRef: 'PSAK 212',
      psakNote: 'Utang pemotongan PPh final sewa tanah/bangunan, jasa konstruksi, atau PP 55',
    },
    {
      code: '2-1440',
      name: 'Utang PPh Pasal 22 / Pasal 26 Luar Negeri',
      category: 'liabilitas_pendek',
      normalBalance: 'credit',
      psakRef: 'PSAK 212',
      psakNote: 'Pemotongan PPh Pasal 26 atas transaksi wajib pajak luar negeri atau pungutan Pasal 22',
    },
    {
      code: '2-1450',
      name: 'Utang Angsuran PPh Pasal 25 & Pajak Daerah',
      category: 'liabilitas_pendek',
      normalBalance: 'credit',
      psakRef: 'PSAK 212',
      psakNote: 'Kewajiban angsuran PPh 25 masa berjalan dan pajak daerah/PB1/reklame terutang',
    },
    {
      code: '2-1490',
      name: 'Utang Pajak Penghasilan Badan (Pasal 29)',
      category: 'liabilitas_pendek',
      normalBalance: 'credit',
      psakRef: 'PSAK 212',
      psakNote: 'Kewajiban pajak kini badan akhir tahun setelah dikurangi kredit pajak',
    },
    {
      code: '2-1550',
      name: 'Pendapatan Sewa / Komisi Diterima Dimuka',
      category: 'liabilitas_pendek',
      normalBalance: 'credit',
      psakRef: 'PSAK 115 / 116',
      psakNote: 'Penerimaan di muka non-penjualan utama yang diamortisasi sesuai periode kontrak',
    },
    {
      code: '2-1600',
      name: 'Liabilitas Sewa Jangka Pendek',
      category: 'liabilitas_pendek',
      normalBalance: 'credit',
      psakRef: 'PSAK 116',
      psakNote: 'Bagian pokok liabilitas sewa pembiayaan/hak guna yang jatuh tempo dalam 12 bulan',
    },
    {
      code: '2-1700',
      name: 'Kredit Modal Kerja / Utang Bank Jangka Pendek',
      category: 'liabilitas_pendek',
      normalBalance: 'credit',
      psakRef: 'PSAK 109',
      psakNote: 'Fasilitas kredit modal kerja, rekening koran (PRK), atau pinjaman bank <= 12 bulan',
    },
    {
      code: '2-1750',
      name: 'Utang Dividen',
      category: 'liabilitas_pendek',
      normalBalance: 'credit',
      psakRef: 'PSAK 201',
      psakNote: 'Dividen yang telah diumumkan melalui RUPS namun belum dibayarkan ke pemegang saham',
    },
    {
      code: '2-1800',
      name: 'Utang Pemegang Saham / Direksi Jangka Pendek',
      category: 'liabilitas_pendek',
      normalBalance: 'credit',
      psakRef: 'PSAK 109 / 201',
      psakNote: 'Talangan atau pinjaman sementara dari pemegang saham/pengurus untuk operasional',
    },
    {
      code: '2-1900',
      name: 'Bagian Lancar Utang Bank & Leasing Jangka Panjang',
      category: 'liabilitas_pendek',
      normalBalance: 'credit',
      psakRef: 'PSAK 109 / 201',
      psakNote: 'Angsuran pokok pinjaman jangka panjang yang akan jatuh tempo dalam 12 bulan ke depan',
    },

    // Liabilitas Jangka Panjang (PSAK 109, 116, 219, 212)
    {
      code: '2-2100',
      name: 'Utang Bank & Pembiayaan Jangka Panjang',
      category: 'liabilitas_panjang',
      normalBalance: 'credit',
      psakRef: 'PSAK 109',
      psakNote: 'Pinjaman bank jangka panjang diukur sebesar biaya perolehan diamortisasi (suku bunga efektif)',
    },
    {
      code: '2-2150',
      name: 'Utang Pembiayaan / Leasing Kendaraan & Mesin',
      category: 'liabilitas_panjang',
      normalBalance: 'credit',
      psakRef: 'PSAK 109 / 116',
      psakNote: 'Utang multifinance/leasing untuk pembiayaan aset produktif (> 12 bulan)',
    },
    {
      code: '2-2200',
      name: 'Liabilitas Sewa Jangka Panjang',
      category: 'liabilitas_panjang',
      normalBalance: 'credit',
      psakRef: 'PSAK 116',
      psakNote: 'Nilai kini pembayaran sewa masa depan yang jatuh tempo > 12 bulan',
    },
    {
      code: '2-2250',
      name: 'Utang Pemegang Saham / Afiliasi Jangka Panjang',
      category: 'liabilitas_panjang',
      normalBalance: 'credit',
      psakRef: 'PSAK 109',
      psakNote: 'Pinjaman afiliasi atau pemegang saham dengan jatuh tempo > 12 bulan',
    },
    {
      code: '2-2300',
      name: 'Liabilitas Imbalan Pasca Kerja',
      category: 'liabilitas_panjang',
      normalBalance: 'credit',
      psakRef: 'PSAK 219',
      psakNote: 'Liabilitas imbalan pensiun/pesangon karyawan sesuai UU Cipta Kerja (perhitungan aktuaria)',
    },
    {
      code: '2-2400',
      name: 'Liabilitas Pajak Tangguhan',
      category: 'liabilitas_panjang',
      normalBalance: 'credit',
      psakRef: 'PSAK 212',
      psakNote: 'Kewajiban pajak penghasilan masa depan akibat perbedaan temporer kena pajak',
    },

    // Ekuitas (PSAK 201)
    {
      code: '3-1100',
      name: 'Modal Saham Disetor',
      category: 'ekuitas',
      normalBalance: 'credit',
      isSystem: true,
      psakRef: 'PSAK 201',
      psakNote: 'Modal dasar yang telah ditempatkan dan disetor penuh oleh pemegang saham',
    },
    {
      code: '3-1200',
      name: 'Tambahan Modal Disetor (Agio Saham)',
      category: 'ekuitas',
      normalBalance: 'credit',
      psakRef: 'PSAK 201',
      psakNote: 'Selisih nilai nominal saham (agio) atau aset pengampunan pajak',
    },
    {
      code: '3-1300',
      name: 'Uang Muka Setoran Modal',
      category: 'ekuitas',
      normalBalance: 'credit',
      psakRef: 'PSAK 201',
      psakNote: 'Dana setoran modal dari pemegang saham yang masih dalam proses pengesahan akta',
    },
    {
      code: '3-2050',
      name: 'Cadangan Umum / Laba Ditahan Ditentukan Penggunaannya',
      category: 'ekuitas',
      normalBalance: 'credit',
      psakRef: 'PSAK 201',
      psakNote: 'Penyisihan cadangan wajib sesuai UU PT / keputusan RUPS',
    },
    {
      code: '3-2100',
      name: 'Saldo Laba Ditahan',
      category: 'ekuitas',
      normalBalance: 'credit',
      isSystem: true,
      psakRef: 'PSAK 201',
      psakNote: 'Akumulasi laba bersih tahun-tahun sebelumnya yang belum dibagikan sebagai dividen',
    },
    {
      code: '3-2200',
      name: 'Penghasilan Komprehensif Lain (OCI)',
      category: 'ekuitas',
      normalBalance: 'credit',
      psakRef: 'PSAK 201 / 219',
      psakNote: 'Keuntungan/kerugian aktuaria imbalan pasti dan selisih revaluasi yang diakui di OCI',
    },
    {
      code: '3-3100',
      name: 'Dividen / Prive',
      category: 'ekuitas',
      normalBalance: 'debit',
      psakRef: 'PSAK 201',
      psakNote: 'Distribusi laba kepada pemegang saham atau penarikan pemilik (mengurangi ekuitas)',
    },

    // Beban Operasional Umum & Penjualan (PSAK 219, 116, 216, 238, 109, 201, 212)
    {
      code: '6-1100',
      name: 'Beban Gaji & Upah Karyawan',
      category: 'beban_operasional',
      normalBalance: 'debit',
      psakRef: 'PSAK 219',
      psakNote: 'Gaji pokok dan tunjangan tetap karyawan operasional, penjualan & administrasi',
    },
    {
      code: '6-1110',
      name: 'Beban Tunjangan Kesehatan, BPJS & Asuransi Karyawan',
      category: 'beban_operasional',
      normalBalance: 'debit',
      psakRef: 'PSAK 219',
      psakNote: 'Iuran BPJS perusahaan dan asuransi kesehatan karyawan',
    },
    {
      code: '6-1120',
      name: 'Beban THR, Bonus, Insentif & Lembur',
      category: 'beban_operasional',
      normalBalance: 'debit',
      psakRef: 'PSAK 219',
      psakNote: 'Tunjangan Hari Raya, bonus pencapaian target, dan uang lembur staf',
    },
    {
      code: '6-1130',
      name: 'Beban Kesejahteraan, Makan & Seragam Karyawan',
      category: 'beban_operasional',
      normalBalance: 'debit',
      psakRef: 'PSAK 219 / 212',
      psakNote: 'Pengeluaran kesejahteraan/natura karyawan (tinjau ketentuan PMK Natura secara fiskal)',
    },
    {
      code: '6-1140',
      name: 'Beban Pelatihan, Seminar & Rekrutmen SDM',
      category: 'beban_operasional',
      normalBalance: 'debit',
      psakRef: 'PSAK 201',
      psakNote: 'Biaya pengembangan kompetensi, sertifikasi staf, dan proses rekrutmen',
    },
    {
      code: '6-1150',
      name: 'Beban Imbalan Pascakerja & Pesangon',
      category: 'beban_operasional',
      normalBalance: 'debit',
      psakRef: 'PSAK 219',
      psakNote: 'Beban jasa kini/pesangon karyawan sesuai PSAK 219 (koreksi fiskal jika masih berupa cadangan)',
    },
    {
      code: '6-1200',
      name: 'Beban Sewa Jangka Pendek & Nilai Rendah',
      category: 'beban_operasional',
      normalBalance: 'debit',
      psakRef: 'PSAK 116',
      psakNote: 'Beban sewa dengan pengecualian pengakuan aset hak guna (<= 12 bulan / nilai rendah)',
    },
    {
      code: '6-1210',
      name: 'Beban Pemeliharaan & Perbaikan Gedung / Kantor',
      category: 'beban_operasional',
      normalBalance: 'debit',
      psakRef: 'PSAK 201 / 216',
      psakNote: 'Biaya perawatan rutin gedung, AC, instalasi listrik, dan renovasi ringan non-kapitalisasi',
    },
    {
      code: '6-1220',
      name: 'Beban Pemeliharaan & Servis Kendaraan Operasional',
      category: 'beban_operasional',
      normalBalance: 'debit',
      psakRef: 'PSAK 201',
      psakNote: 'Servis berkala, penggantian suku cadang ringan, ban, dan cuci kendaraan operasional',
    },
    {
      code: '6-1230',
      name: 'Beban Keamanan, Kebersihan & Keperluan Pantry',
      category: 'beban_operasional',
      normalBalance: 'debit',
      psakRef: 'PSAK 201',
      psakNote: 'Biaya satpam, kebersihan lingkungan, iuran lingkungan/IPL, dan air minum kantor',
    },
    {
      code: '6-1300',
      name: 'Beban Listrik, Air & Telepon',
      category: 'beban_operasional',
      normalBalance: 'debit',
      psakRef: 'PSAK 201',
      psakNote: 'Beban utilitas dan komunikasi kantor periode berjalan (basis akrual)',
    },
    {
      code: '6-1310',
      name: 'Beban Internet, Cloud, Software & Langganan SaaS',
      category: 'beban_operasional',
      normalBalance: 'debit',
      psakRef: 'PSAK 201',
      psakNote: 'Langganan internet fiber, server cloud, email perusahaan, dan aplikasi SaaS bulanan',
    },
    {
      code: '6-1400',
      name: 'Beban Pemasaran, Iklan & Promosi',
      category: 'beban_operasional',
      normalBalance: 'debit',
      psakRef: 'PSAK 201',
      psakNote: 'Biaya periklanan dan promosi penjualan yang diakui saat terjadinya beban',
    },
    {
      code: '6-1410',
      name: 'Beban Iklan Digital, Media Sosial & Konten',
      category: 'beban_operasional',
      normalBalance: 'debit',
      psakRef: 'PSAK 201',
      psakNote: 'Belanja iklan online, kampanye marketplace, SEO, dan produksi konten promosi',
    },
    {
      code: '6-1420',
      name: 'Beban Komisi Penjualan & Insentif Sales',
      category: 'beban_operasional',
      normalBalance: 'debit',
      psakRef: 'PSAK 115 / 219',
      psakNote: 'Komisi agen eksternal atau insentif tim penjualan atas realisasi omzet',
    },
    {
      code: '6-1430',
      name: 'Beban Ongkos Kirim Penjualan & Ekspedisi',
      category: 'beban_operasional',
      normalBalance: 'debit',
      psakRef: 'PSAK 201',
      psakNote: 'Biaya pengiriman barang ke pelanggan yang ditanggung perusahaan (selling expense)',
    },
    {
      code: '6-1440',
      name: 'Beban Pameran, Event & Sponsorship',
      category: 'beban_operasional',
      normalBalance: 'debit',
      psakRef: 'PSAK 201',
      psakNote: 'Biaya partisipasi pameran dagang, seminar pemasaran, dan sponsor promosi',
    },
    {
      code: '6-1500',
      name: 'Beban Transportasi & BBM',
      category: 'beban_operasional',
      normalBalance: 'debit',
      psakRef: 'PSAK 201',
      psakNote: 'Biaya bahan bakar dan transportasi operasional harian non-produksi',
    },
    {
      code: '6-1510',
      name: 'Beban Perjalanan Dinas, Tiket & Penginapan',
      category: 'beban_operasional',
      normalBalance: 'debit',
      psakRef: 'PSAK 201',
      psakNote: 'Biaya tiket pesawat/kereta, hotel, dan uang saku perjalanan dinas bisnis',
    },
    {
      code: '6-1520',
      name: 'Beban Tol, Parkir, Kurir & Pengiriman Dokumen',
      category: 'beban_operasional',
      normalBalance: 'debit',
      psakRef: 'PSAK 201',
      psakNote: 'Pengeluaran tol, parkir operasional, ojek/kurir dokumen, dan pos',
    },
    {
      code: '6-1600',
      name: 'Beban Perlengkapan Kantor & Alat Tulis (ATK)',
      category: 'beban_operasional',
      normalBalance: 'debit',
      psakRef: 'PSAK 201',
      psakNote: 'Pemakaian perlengkapan habis pakai kantor dan kebutuhan administrasi',
    },
    {
      code: '6-1610',
      name: 'Beban Percetakan, Materai & Fotokopi',
      category: 'beban_operasional',
      normalBalance: 'debit',
      psakRef: 'PSAK 201',
      psakNote: 'Biaya cetak formulir/kop surat, bea meterai dokumen, dan penggandaan arsip',
    },
    {
      code: '6-1700',
      name: 'Beban Jamuan & Representasi Klien',
      category: 'beban_operasional',
      normalBalance: 'debit',
      psakRef: 'PSAK 201 / 212',
      psakNote: 'Biaya representasi komersial (perlu daftar nominatif agar tidak dikoreksi fiskal)',
    },
    {
      code: '6-1710',
      name: 'Beban Sumbangan, Donasi & CSR',
      category: 'beban_operasional',
      normalBalance: 'debit',
      psakRef: 'PSAK 201 / 212',
      psakNote: 'Sumbangan keagamaan/sosial/CSR (non-deductible kecuali memenuhi syarat PP 93/2010)',
    },
    {
      code: '6-1800',
      name: 'Beban Penyusutan Aset Tetap & Hak Guna',
      category: 'beban_operasional',
      normalBalance: 'debit',
      isSystem: true,
      psakRef: 'PSAK 216 / 116',
      psakNote: 'Alokasi beban penyusutan aset tetap kantor & aset hak guna sewa',
    },
    {
      code: '6-1850',
      name: 'Beban Amortisasi Aset Takberwujud',
      category: 'beban_operasional',
      normalBalance: 'debit',
      psakRef: 'PSAK 238',
      psakNote: 'Amortisasi nilai software, lisensi, dan paten selama umur manfaat',
    },
    {
      code: '6-1900',
      name: 'Beban Operasional & Administrasi Umum Lainnya',
      category: 'beban_operasional',
      normalBalance: 'debit',
      psakRef: 'PSAK 201',
      psakNote: 'Beban administrasi dan umum lainnya yang tidak termasuk pos khusus di atas',
    },
    {
      code: '6-1910',
      name: 'Beban Kerugian Penurunan Nilai Piutang (CKPN)',
      category: 'beban_operasional',
      normalBalance: 'debit',
      psakRef: 'PSAK 109 / 212',
      psakNote: 'Penyisihan kerugian kredit ekspektasian atas piutang usaha (perhatikan syarat fiskal piutang tak tertagih)',
    },
    {
      code: '6-1920',
      name: 'Beban Jasa Konsultan, Audit, Pajak & Akuntansi',
      category: 'beban_operasional',
      normalBalance: 'debit',
      psakRef: 'PSAK 201',
      psakNote: 'Imbalan jasa profesional eksternal (KAP, konsultan pajak/keuangan, penilai independen)',
    },
    {
      code: '6-1930',
      name: 'Beban Notaris, Perizinan & Administrasi Legal',
      category: 'beban_operasional',
      normalBalance: 'debit',
      psakRef: 'PSAK 201',
      psakNote: 'Biaya akta notaris, OSS/NIB, perpanjangan izin usaha, dan layanan hukum perusahaan',
    },
    {
      code: '6-1940',
      name: 'Beban Pajak Daerah, PBB, Kir & STNK',
      category: 'beban_operasional',
      normalBalance: 'debit',
      psakRef: 'PSAK 201 / 212',
      psakNote: 'PBB bangunan usaha, pajak kendaraan bermotor, reklame, dan retribusi daerah yang deductible',
    },
    {
      code: '6-1950',
      name: 'Beban Asuransi Aset & Operasional',
      category: 'beban_operasional',
      normalBalance: 'debit',
      psakRef: 'PSAK 201',
      psakNote: 'Beban premi asuransi kebakaran gedung, gudang, stok barang, dan kendaraan usaha',
    },

    // Pendapatan & Beban Diluar Usaha (PSAK 109, 116, 216, 221, 212)
    {
      code: '7-1100',
      name: 'Pendapatan Bunga Bank & Jasa Giro',
      category: 'pendapatan_lain',
      normalBalance: 'credit',
      psakRef: 'PSAK 109 / 212',
      psakNote: 'Pendapatan keuangan atas saldo bank/deposito (umumnya dikenai PPh Final 20% — koreksi negatif fiskal)',
    },
    {
      code: '7-1200',
      name: 'Keuntungan Selisih Kurs & Pendapatan Lain-lain',
      category: 'pendapatan_lain',
      normalBalance: 'credit',
      psakRef: 'PSAK 221 / 201',
      psakNote: 'Selisih kurs terealisasi/belum terealisasi dan pendapatan non-operasional lainnya',
    },
    {
      code: '7-1300',
      name: 'Pendapatan Sewa Aset / Ruangan (Non-Usaha Utama)',
      category: 'pendapatan_lain',
      normalBalance: 'credit',
      psakRef: 'PSAK 116 / 212',
      psakNote: 'Pendapatan sewa ruangan/aset pasif (jika sewa tanah/bangunan dikenai PPh Final 10%)',
    },
    {
      code: '7-1400',
      name: 'Laba Pelepasan / Penjualan Aset Tetap',
      category: 'pendapatan_lain',
      normalBalance: 'credit',
      psakRef: 'PSAK 216',
      psakNote: 'Selisih lebih hasil penjualan aset tetap di atas nilai buku tercatatnya',
    },
    {
      code: '7-1500',
      name: 'Pendapatan Dividen & Hasil Investasi',
      category: 'pendapatan_lain',
      normalBalance: 'credit',
      psakRef: 'PSAK 109 / 212',
      psakNote: 'Penerimaan dividen atau imbal hasil investasi jangka pendek/panjang',
    },
    {
      code: '7-2100',
      name: 'Beban Administrasi Bank',
      category: 'beban_lain',
      normalBalance: 'debit',
      psakRef: 'PSAK 109',
      psakNote: 'Biaya jasa transaksi, meterai rekening, dan administrasi bulanan perbankan',
    },
    {
      code: '7-2150',
      name: 'Beban Provisi, Komisi & Biaya Fasilitas Kredit',
      category: 'beban_lain',
      normalBalance: 'debit',
      psakRef: 'PSAK 109',
      psakNote: 'Biaya provisi, appraisal, dan administrasi pinjaman/garansi bank',
    },
    {
      code: '7-2200',
      name: 'Beban Bunga Pinjaman & Liabilitas Sewa',
      category: 'beban_lain',
      normalBalance: 'debit',
      psakRef: 'PSAK 109 / 116',
      psakNote: 'Biaya keuangan atas fasilitas pinjaman bank, leasing, dan beban bunga liabilitas sewa',
    },
    {
      code: '7-2300',
      name: 'Kerugian Selisih Kurs & Beban Lain-lain',
      category: 'beban_lain',
      normalBalance: 'debit',
      psakRef: 'PSAK 221 / 201',
      psakNote: 'Rugi selisih kurs dan beban non-operasional lain-lain',
    },
    {
      code: '7-2400',
      name: 'Rugi Pelepasan / Penghapusan Aset Tetap',
      category: 'beban_lain',
      normalBalance: 'debit',
      psakRef: 'PSAK 216',
      psakNote: 'Selisih kurang hasil penjualan atau penghapusan aset tetap di bawah nilai bukunya',
    },
    {
      code: '7-2500',
      name: 'Beban Denda, Bunga & Sanksi Administrasi Pajak',
      category: 'beban_lain',
      normalBalance: 'debit',
      psakRef: 'PSAK 212',
      psakNote: 'Sanksi administrasi STP/SKP pajak (wajib koreksi fiskal positif — Pasal 9 UU PPh)',
    },
    {
      code: '7-2800',
      name: 'Beban Pajak Penghasilan Final (Pasal 4(2) / PP 55)',
      category: 'beban_lain',
      normalBalance: 'debit',
      psakRef: 'PSAK 212',
      psakNote: 'Beban PPh final tersendiri (misal 0,5% UMKM atau sewa/konstruksi final)',
    },
    {
      code: '7-2900',
      name: 'Beban (Manfaat) Pajak Penghasilan Badan',
      category: 'beban_lain',
      normalBalance: 'debit',
      psakRef: 'PSAK 212',
      psakNote: 'Pengakuan beban pajak kini PPh Badan dan penyesuaian pajak tangguhan',
    },
  ];

  if (isPkp) {
    accounts.push(
      {
        code: '1-1700',
        name: 'PPN Masukan',
        category: 'aset_lancar',
        normalBalance: 'debit',
        isSystem: true,
        pkpOnly: true,
        psakRef: 'UU PPN',
        psakNote: 'Pajak Masukan yang dapat dikreditkan oleh Pengusaha Kena Pajak (PKP)',
      },
      {
        code: '1-1710',
        name: 'PPN Masukan Belum Dikreditkan / Dalam Proses',
        category: 'aset_lancar',
        normalBalance: 'debit',
        pkpOnly: true,
        psakRef: 'UU PPN',
        psakNote: 'Faktur Pajak Masukan yang menunggu masa pengkreditan atau klarifikasi e-Faktur/Coretax',
      },
      {
        code: '2-1300',
        name: 'PPN Keluaran',
        category: 'liabilitas_pendek',
        normalBalance: 'credit',
        isSystem: true,
        pkpOnly: true,
        psakRef: 'UU PPN',
        psakNote: 'PPN yang dipungut PKP atas penyerahan BKP/JKP (disajikan neto di Neraca/SPT Masa)',
      },
      {
        code: '2-1310',
        name: 'Utang / Lebih Bayar PPN Masa',
        category: 'liabilitas_pendek',
        normalBalance: 'credit',
        pkpOnly: true,
        psakRef: 'UU PPN',
        psakNote: 'Rekonsiliasi kurang/lebih bayar PPN pada akhir masa pajak',
      }
    );
  }

  return accounts;
}

export function getCoaTemplate(businessType: BusinessType, isPkp = true): Account[] {
  const base = buildBaseAccounts(isPkp);

  if (businessType === 'jasa') {
    const specific: Account[] = [
      {
        code: '1-1650',
        name: 'Aset Kontrak / Pekerjaan Dalam Pelaksanaan (Unbilled)',
        category: 'aset_lancar',
        normalBalance: 'debit',
        psakRef: 'PSAK 115',
        psakNote: 'Hak atas imbalan jasa yang telah dilaksanakan sebelum jatuh tempo penagihan (unbilled revenue)',
      },
      {
        code: '1-2320',
        name: 'Peralatan Teknis & Perlengkapan Proyek Jasa',
        category: 'aset_tetap',
        normalBalance: 'debit',
        psakRef: 'PSAK 216',
        psakNote: 'Perangkat keras, alat ukur, atau perlengkapan teknis khusus pelaksanaan proyek klien',
      },
      {
        code: '2-1500',
        name: 'Liabilitas Kontrak / Pendapatan Jasa Diterima Dimuka',
        category: 'liabilitas_pendek',
        normalBalance: 'credit',
        psakRef: 'PSAK 115',
        psakNote: 'Kewajiban pelaksanaan jasa atas pembayaran uang muka yang diterima dari pelanggan',
      },
      {
        code: '4-1100',
        name: 'Pendapatan Jasa Konsultasi & Proyek',
        category: 'pendapatan',
        normalBalance: 'credit',
        isSystem: true,
        psakRef: 'PSAK 115',
        psakNote: 'Diakui sepanjang waktu (over time) atau pada titik waktu penyelesaian kewajiban pelaksanaan',
      },
      {
        code: '4-1200',
        name: 'Pendapatan Jasa Retainer / Pemeliharaan',
        category: 'pendapatan',
        normalBalance: 'credit',
        psakRef: 'PSAK 115',
        psakNote: 'Pendapatan kontrak berkelanjutan yang diakui merata sepanjang periode jasa',
      },
      {
        code: '4-1300',
        name: 'Pendapatan Jasa Pelatihan, Pendampingan & Implementasi',
        category: 'pendapatan',
        normalBalance: 'credit',
        psakRef: 'PSAK 115',
        psakNote: 'Pendapatan atas paket workshop, sertifikasi, dan implementasi sistem klien',
      },
      {
        code: '4-1400',
        name: 'Pendapatan Komisi, Broker & Management Fee',
        category: 'pendapatan',
        normalBalance: 'credit',
        psakRef: 'PSAK 115',
        psakNote: 'Imbalan keagenan, jasa perantara, atau pengelolaan manajemen',
      },
      {
        code: '4-1500',
        name: 'Pendapatan Penggantian Biaya Proyek (Reimbursable)',
        category: 'pendapatan',
        normalBalance: 'credit',
        psakRef: 'PSAK 115',
        psakNote: 'Penagihan kembali biaya perjalanan/materi proyek sesuai peran entitas sebagai prinsipal',
      },
      {
        code: '4-2100',
        name: 'Diskon & Potongan Kontrak Jasa',
        category: 'retur_penjualan',
        normalBalance: 'debit',
        psakRef: 'PSAK 115',
        psakNote: 'Imbalan variabel / potongan harga yang mengurangi harga transaksi kontrak',
      },
      {
        code: '4-2200',
        name: 'Klaim & Koreksi Tagihan Jasa',
        category: 'retur_penjualan',
        normalBalance: 'debit',
        psakRef: 'PSAK 115',
        psakNote: 'Penyesuaian nilai tagihan proyek atau nota kredit kepada klien',
      },
      {
        code: '5-1100',
        name: 'Beban Pokok Jasa / Subkontraktor',
        category: 'hpp_produksi',
        normalBalance: 'debit',
        isSystem: true,
        psakRef: 'PSAK 115 / 201',
        psakNote: 'Biaya langsung pemenuhan kontrak jasa kepada pihak ketiga/subkontraktor',
      },
      {
        code: '5-1200',
        name: 'Beban Tenaga Ahli & Honorarium Proyek',
        category: 'hpp_produksi',
        normalBalance: 'debit',
        psakRef: 'PSAK 219 / 201',
        psakNote: 'Imbalan tenaga ahli dan konsultan langsung yang terkait proyek pendapatan',
      },
      {
        code: '5-1300',
        name: 'Beban Transportasi & Akomodasi Proyek',
        category: 'hpp_produksi',
        normalBalance: 'debit',
        psakRef: 'PSAK 201',
        psakNote: 'Biaya langsung lapangan selama pelaksanaan pekerjaan jasa',
      },
      {
        code: '5-1400',
        name: 'Beban Perlengkapan, Lisensi & Material Proyek',
        category: 'hpp_produksi',
        normalBalance: 'debit',
        psakRef: 'PSAK 201 / 115',
        psakNote: 'Biaya langsung material habis pakai atau lisensi perangkat lunak per kontrak klien',
      },
      {
        code: '5-1500',
        name: 'Beban Sewa Peralatan Proyek & Uji Lapangan',
        category: 'hpp_produksi',
        normalBalance: 'debit',
        psakRef: 'PSAK 116 / 201',
        psakNote: 'Sewa alat survei, laboratorium, atau perlengkapan teknis jangka pendek untuk proyek',
      },
      {
        code: '5-1600',
        name: 'Beban Asuransi, Jaminan & Perizinan Khusus Proyek',
        category: 'hpp_produksi',
        normalBalance: 'debit',
        psakRef: 'PSAK 201',
        psakNote: 'Biaya bank garansi pelaksanaan, surety bond, dan asuransi khusus proyek',
      },
    ];
    return sortAccounts([...base, ...specific]);
  }

  if (businessType === 'dagang') {
    const specific: Account[] = [
      {
        code: '1-1400',
        name: 'Persediaan Barang Dagang',
        category: 'aset_lancar',
        normalBalance: 'debit',
        isSystem: true,
        psakRef: 'PSAK 207',
        psakNote: 'Diukur pada nilai lebih rendah antara biaya perolehan dan nilai realisasi neto (LCNRV)',
      },
      {
        code: '1-1440',
        name: 'Barang Konsinyasi & Dalam Perjalanan',
        category: 'aset_lancar',
        normalBalance: 'debit',
        psakRef: 'PSAK 207',
        psakNote: 'Persediaan yang dititipjualkan atau masih dalam pengiriman FOB Shipping Point',
      },
      {
        code: '1-1450',
        name: 'Persediaan Kemasan & Material Pengiriman',
        category: 'aset_lancar',
        normalBalance: 'debit',
        psakRef: 'PSAK 207',
        psakNote: 'Karton, bubble wrap, palet, dan label pengiriman yang siap dipakai distribusi',
      },
      {
        code: '1-1490',
        name: 'Cadangan Penurunan Nilai Persediaan (NRV)',
        category: 'aset_lancar',
        normalBalance: 'credit',
        psakRef: 'PSAK 207',
        psakNote: 'Akun kontra persediaan bila nilai realisasi neto lebih rendah dari biaya perolehan',
      },
      {
        code: '1-2320',
        name: 'Peralatan Gudang, Rak & Forklift',
        category: 'aset_tetap',
        normalBalance: 'debit',
        psakRef: 'PSAK 216',
        psakNote: 'Peralatan operasional logistik, rak penyimpanan, barcode scanner, dan alat angkut gudang',
      },
      {
        code: '2-1500',
        name: 'Liabilitas Kontrak / Uang Muka Pelanggan',
        category: 'liabilitas_pendek',
        normalBalance: 'credit',
        psakRef: 'PSAK 115',
        psakNote: 'Uang muka dari pembeli sebelum pengendalian barang dagang diserahkan',
      },
      {
        code: '4-1100',
        name: 'Penjualan Barang Dagang Lokal',
        category: 'pendapatan',
        normalBalance: 'credit',
        isSystem: true,
        psakRef: 'PSAK 115',
        psakNote: 'Diakui pada titik waktu saat pengendalian barang berpindah kepada pelanggan',
      },
      {
        code: '4-1200',
        name: 'Penjualan Ekspor / Antar Pulau',
        category: 'pendapatan',
        normalBalance: 'credit',
        psakRef: 'PSAK 115 / 221',
        psakNote: 'Penjualan lintas wilayah atau ekspor sesuai incoterms (FOB / CIF)',
      },
      {
        code: '4-1300',
        name: 'Penjualan Marketplace / E-Commerce & Ritel',
        category: 'pendapatan',
        normalBalance: 'credit',
        psakRef: 'PSAK 115',
        psakNote: 'Penjualan melalui kanal ritel langsung atau platform perdagangan digital',
      },
      {
        code: '4-1400',
        name: 'Pendapatan Jasa Kirim & Pemasangan',
        category: 'pendapatan',
        normalBalance: 'credit',
        psakRef: 'PSAK 115',
        psakNote: 'Biaya pengiriman/instalasi yang ditagihkan kepada pembeli sebagai kewajiban pelaksanaan',
      },
      {
        code: '4-1500',
        name: 'Pendapatan Komisi & Rabat Vendor',
        category: 'pendapatan',
        normalBalance: 'credit',
        psakRef: 'PSAK 115',
        psakNote: 'Komisi penjualan konsinyasi atau insentif target penjualan dari prinsipal',
      },
      {
        code: '4-2100',
        name: 'Retur Penjualan',
        category: 'retur_penjualan',
        normalBalance: 'debit',
        psakRef: 'PSAK 115',
        psakNote: 'Pengembalian barang oleh pelanggan yang mengurangi penjualan bruto',
      },
      {
        code: '4-2200',
        name: 'Diskon, Potongan & Rabat Penjualan',
        category: 'retur_penjualan',
        normalBalance: 'debit',
        psakRef: 'PSAK 115',
        psakNote: 'Potongan tunai, diskon volume, dan rabat pelanggan',
      },
      {
        code: '5-1100',
        name: 'Harga Pokok Penjualan (HPP)',
        category: 'hpp_produksi',
        normalBalance: 'debit',
        isSystem: true,
        psakRef: 'PSAK 207',
        psakNote: 'Nilai tercatat persediaan yang diakui sebagai beban saat pendapatan penjualan diakui (FIFO/Rata-rata)',
      },
      {
        code: '5-1200',
        name: 'Pembelian Barang Dagang',
        category: 'hpp_produksi',
        normalBalance: 'debit',
        psakRef: 'PSAK 207',
        psakNote: 'Pembelian barang dagang (khusus metode pencatatan periodik)',
      },
      {
        code: '5-1300',
        name: 'Beban Angkut Masuk, Bea Masuk & Bongkar Muat',
        category: 'hpp_produksi',
        normalBalance: 'debit',
        psakRef: 'PSAK 207',
        psakNote: 'Biaya pengangkutan dan bea impor yang dapat diatribusikan langsung pada perolehan persediaan',
      },
      {
        code: '5-1350',
        name: 'Biaya Kemasan & Pengemasan Barang Dagang',
        category: 'hpp_produksi',
        normalBalance: 'debit',
        psakRef: 'PSAK 207',
        psakNote: 'Biaya pemakaian kemasan dan pelabelan barang siap jual',
      },
      {
        code: '5-1400',
        name: 'Retur & Potongan Pembelian',
        category: 'hpp_produksi',
        normalBalance: 'credit',
        psakRef: 'PSAK 207',
        psakNote: 'Diskon dagang, rabat, dan retur pembelian yang mengurangi biaya perolehan persediaan',
      },
      {
        code: '5-1500',
        name: 'Beban Penurunan Nilai Persediaan ke NRV & Selisih Opname',
        category: 'hpp_produksi',
        normalBalance: 'debit',
        psakRef: 'PSAK 207',
        psakNote: 'Kerugian penurunan nilai persediaan akibat barang usang/rusak atau selisih stock opname',
      },
    ];
    return sortAccounts([...base, ...specific]);
  }

  // Manufaktur
  const specific: Account[] = [
    {
      code: '1-1410',
      name: 'Persediaan Bahan Baku',
      category: 'aset_lancar',
      normalBalance: 'debit',
      isSystem: true,
      psakRef: 'PSAK 207',
      psakNote: 'Bahan utama yang akan diproses dalam produksi, diukur dengan biaya perolehan (FIFO/Rata-rata)',
    },
    {
      code: '1-1415',
      name: 'Persediaan Bahan Penolong & Suku Cadang',
      category: 'aset_lancar',
      normalBalance: 'debit',
      psakRef: 'PSAK 207',
      psakNote: 'Material pendukung dan sparepart pemeliharaan proses produksi pabrik',
    },
    {
      code: '1-1420',
      name: 'Persediaan Barang Dalam Proses (WIP)',
      category: 'aset_lancar',
      normalBalance: 'debit',
      isSystem: true,
      psakRef: 'PSAK 207',
      psakNote: 'Akumulasi biaya bahan baku, tenaga kerja langsung, dan alokasi overhead pabrik yang belum selesai',
    },
    {
      code: '1-1430',
      name: 'Persediaan Barang Jadi',
      category: 'aset_lancar',
      normalBalance: 'debit',
      isSystem: true,
      psakRef: 'PSAK 207',
      psakNote: 'Produk selesai siap dijual, diukur pada nilai lebih rendah antara biaya produksi dan NRV',
    },
    {
      code: '1-1440',
      name: 'Persediaan Bahan Bakar, Pelumas & Kemasan Pabrik',
      category: 'aset_lancar',
      normalBalance: 'debit',
      psakRef: 'PSAK 207',
      psakNote: 'Persediaan bahan bakar produksi, pelumas mesin, dan kemasan produk jadi',
    },
    {
      code: '1-1450',
      name: 'Barang Jadi Dalam Perjalanan / Konsinyasi',
      category: 'aset_lancar',
      normalBalance: 'debit',
      psakRef: 'PSAK 207',
      psakNote: 'Barang jadi pabrik yang dikirim ke gudang cabang atau distributor konsinyasi',
    },
    {
      code: '1-1490',
      name: 'Cadangan Penurunan Nilai Persediaan (NRV)',
      category: 'aset_lancar',
      normalBalance: 'credit',
      psakRef: 'PSAK 207',
      psakNote: 'Penyisihan penurunan nilai persediaan bahan baku atau barang jadi ke nilai realisasi neto',
    },
    {
      code: '1-2350',
      name: 'Mesin & Peralatan Pabrik',
      category: 'aset_tetap',
      normalBalance: 'debit',
      isSystem: true,
      psakRef: 'PSAK 216',
      psakNote: 'Aset tetap produksi termasuk biaya instalasi dan pengujian hingga siap beroperasi',
    },
    {
      code: '1-2910',
      name: 'Akumulasi Penyusutan Mesin Pabrik',
      category: 'akumulasi_penyusutan',
      normalBalance: 'credit',
      isSystem: true,
      psakRef: 'PSAK 216',
      psakNote: 'Akumulasi penyusutan mesin pabrik (dibebankan ke Overhead Pabrik sesuai kapasitas normal)',
    },
    {
      code: '2-1500',
      name: 'Liabilitas Kontrak / Uang Muka Penjualan',
      category: 'liabilitas_pendek',
      normalBalance: 'credit',
      psakRef: 'PSAK 115',
      psakNote: 'Uang muka pesanan manufaktur sebelum barang jadi dikirim dan dikendalikan pembeli',
    },
    {
      code: '4-1100',
      name: 'Penjualan Barang Jadi Lokal',
      category: 'pendapatan',
      normalBalance: 'credit',
      isSystem: true,
      psakRef: 'PSAK 115',
      psakNote: 'Pendapatan dari penjualan produk manufaktur dalam negeri saat pengendalian beralih ke pembeli',
    },
    {
      code: '4-1200',
      name: 'Penjualan Barang Jadi Ekspor',
      category: 'pendapatan',
      normalBalance: 'credit',
      psakRef: 'PSAK 115 / 221',
      psakNote: 'Penjualan ekspor hasil produksi sesuai syarat penyerahan (FOB/CIF)',
    },
    {
      code: '4-1300',
      name: 'Pendapatan Jasa Maklon / OEM / Fabrikasi',
      category: 'pendapatan',
      normalBalance: 'credit',
      psakRef: 'PSAK 115',
      psakNote: 'Pendapatan jasa pengolahan bahan milik pelanggan (toll manufacturing)',
    },
    {
      code: '4-1400',
      name: 'Penjualan Produk Sampingan & Sisa Produksi (Scrap)',
      category: 'pendapatan',
      normalBalance: 'credit',
      psakRef: 'PSAK 207 / 115',
      psakNote: 'Hasil penjualan limbah produksi bernilai jual atau produk sampingan pabrik',
    },
    {
      code: '4-2100',
      name: 'Retur Penjualan Barang Jadi',
      category: 'retur_penjualan',
      normalBalance: 'debit',
      psakRef: 'PSAK 115',
      psakNote: 'Pengurang penjualan barang jadi akibat klaim kualitas atau retur',
    },
    {
      code: '4-2200',
      name: 'Diskon & Rabat Penjualan',
      category: 'retur_penjualan',
      normalBalance: 'debit',
      psakRef: 'PSAK 115',
      psakNote: 'Potongan harga penjualan dan insentif volume bagi distributor/pembeli',
    },
    {
      code: '5-1100',
      name: 'Harga Pokok Penjualan (HPP)',
      category: 'hpp_produksi',
      normalBalance: 'debit',
      isSystem: true,
      psakRef: 'PSAK 207',
      psakNote: 'Biaya perolehan persediaan barang jadi yang terjual pada periode berjalan',
    },
    {
      code: '5-2100',
      name: 'Pemakaian Bahan Baku',
      category: 'hpp_produksi',
      normalBalance: 'debit',
      isSystem: true,
      psakRef: 'PSAK 207',
      psakNote: 'Biaya bahan baku langsung yang dikonversi ke proses produksi',
    },
    {
      code: '5-2150',
      name: 'Pemakaian Bahan Penolong, Kemasan & Suku Cadang',
      category: 'hpp_produksi',
      normalBalance: 'debit',
      psakRef: 'PSAK 207',
      psakNote: 'Pemakaian material pembantu dan bahan pengemasan di lini produksi',
    },
    {
      code: '5-2200',
      name: 'Biaya Tenaga Kerja Langsung (BTKL)',
      category: 'hpp_produksi',
      normalBalance: 'debit',
      isSystem: true,
      psakRef: 'PSAK 207 / 219',
      psakNote: 'Upah dan imbalan kerja operator produksi yang diatribusikan ke biaya konversi persediaan',
    },
    {
      code: '5-2250',
      name: 'Tunjangan, Lembur & BPJS Tenaga Kerja Pabrik',
      category: 'hpp_produksi',
      normalBalance: 'debit',
      psakRef: 'PSAK 207 / 219',
      psakNote: 'Biaya tunjangan, lembur, dan BPJS khusus pekerja langsung dan pengawas pabrik',
    },
    {
      code: '5-2300',
      name: 'Biaya Overhead Pabrik (BOP) Umum',
      category: 'hpp_produksi',
      normalBalance: 'debit',
      isSystem: true,
      psakRef: 'PSAK 207',
      psakNote: 'Biaya overhead produksi tetap dan variabel dialokasikan berdasarkan kapasitas normal fasilitas',
    },
    {
      code: '5-2350',
      name: 'Biaya Jasa Maklon / Subkontrak Produksi',
      category: 'hpp_produksi',
      normalBalance: 'debit',
      psakRef: 'PSAK 207',
      psakNote: 'Biaya pengolahan tahap produksi tertentu oleh pihak ketiga',
    },
    {
      code: '5-2400',
      name: 'Biaya Listrik, Air, Gas & Pemeliharaan Mesin Pabrik',
      category: 'hpp_produksi',
      normalBalance: 'debit',
      psakRef: 'PSAK 207',
      psakNote: 'Utilitas dan pemeliharaan lini pabrik sebagai bagian dari biaya konversi',
    },
    {
      code: '5-2500',
      name: 'Beban Penyusutan Mesin & Bangunan Pabrik',
      category: 'hpp_produksi',
      normalBalance: 'debit',
      psakRef: 'PSAK 207 / 216',
      psakNote: 'Penyusutan aset produksi yang dikapitalisasi ke biaya konversi persediaan (WIP/FG)',
    },
    {
      code: '5-2600',
      name: 'Selisih Varians Produksi & Kerugian Bahan Rusak/NRV',
      category: 'hpp_produksi',
      normalBalance: 'debit',
      psakRef: 'PSAK 207',
      psakNote: 'Selisih kapasitas menganggur (unallocated overhead), scrap abnormal, dan penurunan NRV',
    },
  ];
  return sortAccounts([...base, ...specific]);
}

export function sortAccounts(accounts: Account[]): Account[] {
  return [...accounts].sort((a, b) => a.code.localeCompare(b.code));
}

export function enrichAccountsWithPsak(
  existing: Account[],
  businessType: BusinessType,
  isPkp: boolean
): Account[] {
  const templateMap = new Map(
    getCoaTemplate(businessType, isPkp).map((a) => [a.code, a])
  );
  return existing.map((acc) => {
    const tmpl = templateMap.get(acc.code);
    if (!tmpl) return acc;
    return {
      ...acc,
      psakRef: acc.psakRef || tmpl.psakRef,
      psakNote: acc.psakNote || tmpl.psakNote,
    };
  });
}

export function mergeMissingPsakAccounts(
  existing: Account[],
  businessType: BusinessType,
  isPkp: boolean
): Account[] {
  const template = getCoaTemplate(businessType, isPkp);
  const existingMap = new Map(existing.map((a) => [a.code, a]));

  for (const tmpl of template) {
    const cur = existingMap.get(tmpl.code);
    if (cur) {
      existingMap.set(tmpl.code, {
        ...cur,
        psakRef: tmpl.psakRef,
        psakNote: tmpl.psakNote,
      });
    } else {
      existingMap.set(tmpl.code, tmpl);
    }
  }
  return sortAccounts(Array.from(existingMap.values()));
}

export function getDefaultPurchaseTargetAccount(businessType: BusinessType): string {
  if (businessType === 'jasa') return '5-1100';
  if (businessType === 'dagang') return '1-1400';
  return '1-1410';
}

export function createBlankClient(params: {
  id: string;
  name: string;
  businessType: BusinessType;
  isPkp?: boolean;
  npwp?: string;
  address?: string;
  fiscalYear?: string;
  directorName?: string;
  consultantName?: string;
}): ClientCompany {
  const isPkp = params.isPkp ?? true;
  return {
    id: params.id,
    name: params.name,
    businessType: params.businessType,
    isPkp,
    npwp: params.npwp || '00.000.000.0-000.000',
    address: params.address || 'Jakarta, Indonesia',
    fiscalYear: params.fiscalYear || '2026',
    directorName: params.directorName || 'Direktur Utama',
    consultantName: params.consultantName || 'Konsultan Keuangan',
    calkNotes:
      'Laporan keuangan disusun berdasarkan Standar Akuntansi Keuangan Entitas Privat (SAK EP) / PSAK dengan dasar akrual dan biaya historis.',
    accounts: getCoaTemplate(params.businessType, isPkp),
    journals: [],
    sales: [],
    purchases: [],
    expenses: [],
    bankMutations: [],
    fixedAssets: [],
    inventoryItems: [],
    inventoryMovements: [],
    withholdingTaxes: [],
    pphConfig: {
      scheme: isPkp ? 'pasal_31e' : 'pp_55_final',
      pph22Credit: 0,
      pph23Credit: 0,
      pph25Credit: 0,
      autoIncludeAssetFiscalDiff: true,
      autoLinkFiscalAdjustments: true,
      autoLinkTaxCredits: true,
      excludedAutoAccountCodes: [],
      rowOverrides: {},
      adjustments: [],
    },
    reconciliation: {
      bankAccountCode: '1-1200',
      statementEndingDate: `${params.fiscalYear || '2026'}-12-31`,
      statementEndingBalance: 0,
      depositInTransit: 0,
      outstandingChecks: 0,
      bankErrorCorrection: 0,
      bookInterestIncome: 0,
      bookBankAdminFee: 0,
      bookOtherCorrection: 0,
    },
  };
}

export function createSampleClients(): ClientCompany[] {
  // 1. Perusahaan Dagang (PKP)
  const dagangClient = createBlankClient({
    id: 'client_dagang_demo',
    name: 'PT Nusantara Niaga Makmur',
    businessType: 'dagang',
    isPkp: true,
    npwp: '01.842.551.3-012.000',
    address: 'Jl. Jend. Sudirman Kav. 52, Jakarta Selatan',
    fiscalYear: '2026',
    directorName: 'Budi Santoso, S.E.',
    consultantName: 'Artha Integra Konsultan',
  });

  dagangClient.sales = [
    {
      id: 'sal_1',
      date: '2026-01-18',
      dueDate: '2026-02-17',
      invoiceNo: 'INV/2026/01/001',
      customerName: 'CV Karya Mandiri',
      description: 'Penjualan Paket Elektronik & Perlengkapan Kantor',
      paymentAccountCode: '1-1200',
      revenueAccountCode: '4-1100',
      dpp: 185000000,
      usePpn: true,
      ppnAmount: 20350000,
      pph23Rate: 0,
      pph23Amount: 0,
      total: 205350000,
      paidAmount: 205350000,
    },
    {
      id: 'sal_2',
      date: '2026-02-14',
      dueDate: '2026-03-16',
      invoiceNo: 'INV/2026/02/002',
      customerName: 'PT Sentosa Retailindo',
      description: 'Penjualan Barang Dagang Batch Februari (Kredit 30 Hari)',
      paymentAccountCode: '1-1300',
      revenueAccountCode: '4-1100',
      dpp: 240000000,
      usePpn: true,
      ppnAmount: 26400000,
      pph23Rate: 0,
      pph23Amount: 0,
      total: 266400000,
      paidAmount: 0,
    },
  ];

  dagangClient.purchases = [
    {
      id: 'pur_1',
      date: '2026-01-10',
      dueDate: '2026-01-10',
      invoiceNo: 'PO/2026/01/014',
      supplierName: 'PT Distributor Global Utama',
      description: 'Pembelian Stok Barang Dagang Q1',
      paymentAccountCode: '1-1200',
      targetAccountCode: '1-1400',
      dpp: 140000000,
      usePpn: true,
      ppnAmount: 15400000,
      total: 155400000,
      paidAmount: 155400000,
    },
    {
      id: 'pur_2',
      date: '2026-02-05',
      dueDate: '2026-03-07',
      invoiceNo: 'PO/2026/02/021',
      supplierName: 'PT Distributor Global Utama',
      description: 'Pembelian Tambahan Persediaan Gudang (Kredit)',
      paymentAccountCode: '2-1100',
      targetAccountCode: '1-1400',
      dpp: 95000000,
      usePpn: true,
      ppnAmount: 10450000,
      total: 105450000,
      paidAmount: 0,
    },
  ];

  dagangClient.expenses = [
    {
      id: 'exp_1',
      date: '2026-01-28',
      voucherNo: 'BKK/2026/01/008',
      vendorName: 'Payroll Karyawan',
      description: 'Beban Gaji & Tunjangan Januari 2026',
      expenseAccountCode: '6-1100',
      paymentAccountCode: '1-1200',
      amount: 42000000,
    },
    {
      id: 'exp_2',
      date: '2026-02-02',
      voucherNo: 'BKK/2026/02/003',
      vendorName: 'PT Graha Properti',
      description: 'Sewa Gudang & Kantor Q1 2026',
      expenseAccountCode: '6-1200',
      paymentAccountCode: '1-1200',
      amount: 24000000,
    },
    {
      id: 'exp_3',
      date: '2026-02-15',
      voucherNo: 'BKK/2026/02/011',
      vendorName: 'PLN & Telkom',
      description: 'Tagihan Listrik, Air & Internet',
      expenseAccountCode: '6-1300',
      paymentAccountCode: '1-1100',
      amount: 4850000,
    },
    {
      id: 'exp_4',
      date: '2026-02-20',
      voucherNo: 'BKK/2026/02/014',
      vendorName: 'Restoran & Klien',
      description: 'Jamuan Klien Tanpa Daftar Nominatif',
      expenseAccountCode: '6-1700',
      paymentAccountCode: '1-1100',
      amount: 6500000,
    },
  ];

  dagangClient.fixedAssets = [
    {
      id: 'fa_1',
      code: 'FA-001',
      name: 'Peralatan & Komputer Gudang',
      acquisitionDate: '2025-01-01',
      cost: 85000000,
      residualValue: 5000000,
      commercialUsefulLifeYears: 5,
      commercialMethod: 'straight_line',
      taxGroup: 'gol_1', // 4 tahun pajak
      taxMethod: 'straight_line',
      assetAccountCode: '1-2300',
      accumAccountCode: '1-2900',
      expenseAccountCode: '6-1800',
    },
    {
      id: 'fa_2',
      code: 'FA-002',
      name: 'Kendaraan Operasional Box',
      acquisitionDate: '2025-01-01',
      cost: 210000000,
      residualValue: 10000000,
      commercialUsefulLifeYears: 8,
      commercialMethod: 'straight_line',
      taxGroup: 'gol_2', // 8 tahun pajak
      taxMethod: 'straight_line',
      assetAccountCode: '1-2400',
      accumAccountCode: '1-2900',
      expenseAccountCode: '6-1800',
    },
  ];

  dagangClient.inventoryItems = [
    {
      id: 'inv_1',
      sku: 'BRG-001',
      name: 'Unit Printer & Scanner Laser Kantor',
      unit: 'Unit',
      itemType: 'barang_dagang',
      costingMethod: 'average',
      qtyOnHand: 42,
      avgUnitCost: 5238095,
    },
  ];

  dagangClient.withholdingTaxes = [
    {
      id: 'wt_1',
      date: '2026-01-28',
      taxType: 'pph_21',
      npwpOrNik: '3174012801900001',
      counterpartyName: 'Karyawan Tetap (Rekap Januari)',
      description: 'Pemotongan PPh 21 Gaji Karyawan Januari 2026',
      grossAmount: 42000000,
      taxRatePercent: 5,
      taxAmount: 2100000,
      status: 'disetor',
    },
  ];

  dagangClient.bankMutations = [
    {
      id: 'bm_1',
      date: '2026-01-18',
      bankAccountCode: '1-1200',
      description: 'TRF MASUK DARI CV KARYA MANDIRI',
      reference: 'BCA-882101',
      type: 'credit',
      amount: 205350000,
      counterAccountCode: '1-1300',
      postedJournalId: 'j_sal_1',
      reconciled: true,
    },
    {
      id: 'bm_2',
      date: '2026-01-31',
      bankAccountCode: '1-1200',
      description: 'BIAYA ADMIN & BUKU CEK BCA',
      reference: 'BCA-ADM-01',
      type: 'debit',
      amount: 125000,
      reconciled: false,
    },
    {
      id: 'bm_3',
      date: '2026-01-31',
      bankAccountCode: '1-1200',
      description: 'BUNGA JASA GIRO JANUARI',
      reference: 'BCA-INT-01',
      type: 'credit',
      amount: 480000,
      reconciled: false,
    },
  ];

  dagangClient.pphConfig = {
    scheme: 'pasal_31e',
    pph22Credit: 0,
    pph23Credit: 2500000,
    pph25Credit: 6000000,
    autoIncludeAssetFiscalDiff: true,
    autoLinkFiscalAdjustments: true,
    autoLinkTaxCredits: true,
    excludedAutoAccountCodes: [],
    rowOverrides: {},
    adjustments: [
      {
        id: 'adj_2',
        type: 'negatif',
        description: 'Penghasilan Jasa Giro / Bunga Bank (Dikenakan PPh Final)',
        amount: 480000,
        notes: 'Sudah dipotong PPh Final Pasal 4(2)',
      },
    ],
  };

  dagangClient.reconciliation = {
    bankAccountCode: '1-1200',
    statementEndingDate: '2026-02-28',
    statementEndingBalance: 378305000,
    depositInTransit: 0,
    outstandingChecks: 0,
    bankErrorCorrection: 0,
    bookInterestIncome: 480000,
    bookBankAdminFee: 125000,
    bookOtherCorrection: 0,
  };

  const openingJournal: JournalEntry = {
    id: 'j_open_1',
    date: '2026-01-01',
    refNumber: 'JU/2026/000',
    description: 'Saldo Awal Neraca 1 Januari 2026',
    sourceType: 'opening',
    createdAt: '2026-01-01T08:00:00.000Z',
    lines: [
      { id: 'ol_1', accountCode: '1-1100', description: 'Saldo Awal Kas', debit: 35000000, credit: 0 },
      { id: 'ol_2', accountCode: '1-1200', description: 'Saldo Awal Bank BCA', debit: 394000000, credit: 0 },
      { id: 'ol_3', accountCode: '1-1400', description: 'Persediaan Awal Barang Dagang', debit: 120000000, credit: 0 },
      { id: 'ol_4', accountCode: '1-2300', description: 'Inventaris & Peralatan', debit: 85000000, credit: 0 },
      { id: 'ol_5', accountCode: '1-2400', description: 'Kendaraan Operasional', debit: 210000000, credit: 0 },
      { id: 'ol_6', accountCode: '1-2900', description: 'Akumulasi Penyusutan Awal', debit: 0, credit: 44000000 },
      { id: 'ol_7', accountCode: '2-1100', description: 'Utang Usaha Awal', debit: 0, credit: 50000000 },
      { id: 'ol_8', accountCode: '3-1100', description: 'Modal Disetor', debit: 0, credit: 600000000 },
      { id: 'ol_9', accountCode: '3-2100', description: 'Laba Ditahan', debit: 0, credit: 150000000 },
    ],
  };

  const hppAdjustmentJournal: JournalEntry = {
    id: 'j_hpp_1',
    date: '2026-02-28',
    refNumber: 'JP/2026/001',
    description: 'Pengakuan HPP Penjualan Barang Dagang Q1',
    sourceType: 'inventory_cogs',
    createdAt: '2026-02-28T10:00:00.000Z',
    lines: [
      { id: 'hl_1', accountCode: '5-1100', description: 'Harga Pokok Penjualan', debit: 135000000, credit: 0 },
      { id: 'hl_2', accountCode: '1-1400', description: 'Pengurangan Persediaan Barang Dagang', debit: 0, credit: 135000000 },
    ],
  };

  dagangClient.journals = [
    openingJournal,
    ...dagangClient.sales.map((s) => buildJournalFromSale(s)),
    ...dagangClient.purchases.map((p) => buildJournalFromPurchase(p)),
    ...dagangClient.expenses.map((e) => buildJournalFromExpense(e)),
    hppAdjustmentJournal,
  ];

  // 2. Perusahaan Jasa (Non-PKP)
  const jasaClient = createBlankClient({
    id: 'client_jasa_demo',
    name: 'PT Cipta Solusi Konsultama',
    businessType: 'jasa',
    isPkp: false,
    npwp: '02.419.882.1-041.000',
    address: 'Gedung Menara Karya Lt. 12, Kuningan, Jakarta',
    fiscalYear: '2026',
    directorName: 'Rina Kusuma, M.Ak.',
    consultantName: 'Artha Integra Konsultan',
  });

  jasaClient.sales = [
    {
      id: 'jsal_1',
      date: '2026-01-22',
      dueDate: '2026-02-21',
      invoiceNo: 'INV-JS/2026/001',
      customerName: 'PT Bank Daerah Sejahtera',
      description: 'Jasa Audit & Implementasi Sistem Manajemen Risiko (Non-PKP)',
      paymentAccountCode: '1-1200',
      revenueAccountCode: '4-1100',
      dpp: 150000000,
      usePpn: false,
      ppnAmount: 0,
      pph23Rate: 0.02,
      pph23Amount: 3000000,
      total: 147000000,
      paidAmount: 147000000,
    },
  ];
  jasaClient.expenses = [
    {
      id: 'jexp_1',
      date: '2026-01-30',
      voucherNo: 'BKK-JS/001',
      vendorName: 'Tim Tenaga Ahli',
      description: 'Honorarium Tenaga Ahli Proyek Audit',
      expenseAccountCode: '5-1200',
      paymentAccountCode: '1-1200',
      amount: 55000000,
    },
    {
      id: 'jexp_2',
      date: '2026-01-31',
      voucherNo: 'BKK-JS/002',
      vendorName: 'Payroll Staf',
      description: 'Gaji Staf Administrasi Januari',
      expenseAccountCode: '6-1100',
      paymentAccountCode: '1-1200',
      amount: 28000000,
    },
  ];
  jasaClient.journals = [
    {
      id: 'j_jasa_open',
      date: '2026-01-01',
      refNumber: 'JU/2026/000',
      description: 'Saldo Awal Neraca PT Cipta Solusi Konsultama',
      sourceType: 'opening',
      createdAt: '2026-01-01T08:00:00.000Z',
      lines: [
        { id: 'jol_1', accountCode: '1-1200', description: 'Kas & Bank BCA Awal', debit: 250000000, credit: 0 },
        { id: 'jol_2', accountCode: '1-2300', description: 'Peralatan Kantor & Laptop', debit: 75000000, credit: 0 },
        { id: 'jol_3', accountCode: '3-1100', description: 'Modal Disetor', debit: 0, credit: 325000000 },
      ],
    },
    ...jasaClient.sales.map((s) => buildJournalFromSale(s)),
    ...jasaClient.expenses.map((e) => buildJournalFromExpense(e)),
  ];
  jasaClient.pphConfig.pph23Credit = 0;
  jasaClient.reconciliation.statementEndingBalance = 314000000;

  // 3. Perusahaan Manufaktur (PKP)
  const manufakturClient = createBlankClient({
    id: 'client_manufaktur_demo',
    name: 'PT Baja Presisi Manufaktur',
    businessType: 'manufaktur',
    isPkp: true,
    npwp: '03.112.904.7-405.000',
    address: 'Kawasan Industri Jababeka Blok K-8, Cikarang',
    fiscalYear: '2026',
    directorName: 'Hendra Wijaya, S.T.',
    consultantName: 'Artha Integra Konsultan',
  });

  manufakturClient.inventoryItems = [
    {
      id: 'm_inv_bb',
      sku: 'BB-STL-01',
      name: 'Plat Baja Lembaran 2mm',
      unit: 'Kg',
      itemType: 'bahan_baku',
      costingMethod: 'average',
      qtyOnHand: 5000,
      avgUnitCost: 18000,
    },
    {
      id: 'm_inv_wip',
      sku: 'WIP-CMP-01',
      name: 'Komponen Rangka Setengah Jadi',
      unit: 'Unit',
      itemType: 'wip',
      costingMethod: 'average',
      qtyOnHand: 150,
      avgUnitCost: 160000,
    },
    {
      id: 'm_inv_fg',
      sku: 'FG-PRD-01',
      name: 'Rak Industri Heavy Duty 4-Tier',
      unit: 'Unit',
      itemType: 'barang_jadi',
      costingMethod: 'average',
      qtyOnHand: 80,
      avgUnitCost: 650000,
    },
  ];

  manufakturClient.sales = [
    {
      id: 'msal_1',
      date: '2026-02-18',
      dueDate: '2026-03-20',
      invoiceNo: 'INV-MFG/2026/001',
      customerName: 'PT Logistik Nusantara Tbk',
      description: 'Penjualan 120 Unit Rak Industri Heavy Duty',
      paymentAccountCode: '1-1200',
      revenueAccountCode: '4-1100',
      dpp: 144000000,
      usePpn: true,
      ppnAmount: 15840000,
      pph23Rate: 0,
      pph23Amount: 0,
      total: 159840000,
      paidAmount: 159840000,
    },
  ];
  manufakturClient.purchases = [
    {
      id: 'mpur_1',
      date: '2026-01-12',
      dueDate: '2026-02-11',
      invoiceNo: 'PO-MFG/2026/001',
      supplierName: 'PT Krakatau Baja Sentral',
      description: 'Pembelian Bahan Baku Plat Baja 3.000 Kg',
      paymentAccountCode: '2-1100',
      targetAccountCode: '1-1410',
      dpp: 54000000,
      usePpn: true,
      ppnAmount: 5940000,
      total: 59940000,
      paidAmount: 0,
    },
  ];
  manufakturClient.expenses = [
    {
      id: 'mexp_1',
      date: '2026-01-30',
      voucherNo: 'BKK-MFG/001',
      vendorName: 'Operator Pabrik',
      description: 'Upah Tenaga Kerja Langsung Produksi (BTKL)',
      expenseAccountCode: '5-2200',
      paymentAccountCode: '1-1200',
      amount: 26000000,
    },
    {
      id: 'mexp_2',
      date: '2026-01-31',
      voucherNo: 'BKK-MFG/002',
      vendorName: 'PLN Industri & Maintenance',
      description: 'Listrik Pabrik & Overhead Pabrik (BOP)',
      expenseAccountCode: '5-2300',
      paymentAccountCode: '1-1200',
      amount: 14500000,
    },
  ];
  manufakturClient.journals = [
    {
      id: 'j_mfg_open',
      date: '2026-01-01',
      refNumber: 'JU/2026/000',
      description: 'Saldo Awal Neraca PT Baja Presisi Manufaktur',
      sourceType: 'opening',
      createdAt: '2026-01-01T08:00:00.000Z',
      lines: [
        { id: 'mol_1', accountCode: '1-1200', description: 'Bank BCA Awal', debit: 320000000, credit: 0 },
        { id: 'mol_2', accountCode: '1-1410', description: 'Persediaan Bahan Baku Awal', debit: 90000000, credit: 0 },
        { id: 'mol_3', accountCode: '1-1420', description: 'Persediaan WIP Awal', debit: 24000000, credit: 0 },
        { id: 'mol_4', accountCode: '1-1430', description: 'Persediaan Barang Jadi Awal', debit: 52000000, credit: 0 },
        { id: 'mol_5', accountCode: '1-2350', description: 'Mesin & Peralatan Pabrik', debit: 450000000, credit: 0 },
        { id: 'mol_6', accountCode: '1-2910', description: 'Akumulasi Penyusutan Mesin', debit: 0, credit: 90000000 },
        { id: 'mol_7', accountCode: '3-1100', description: 'Modal Disetor', debit: 0, credit: 846000000 },
      ],
    },
    ...manufakturClient.sales.map((s) => buildJournalFromSale(s)),
    ...manufakturClient.purchases.map((p) => buildJournalFromPurchase(p)),
    ...manufakturClient.expenses.map((e) => buildJournalFromExpense(e)),
    {
      id: 'j_mfg_hpp',
      date: '2026-02-20',
      refNumber: 'JP-MFG/001',
      description: 'Pengakuan HPP Penjualan 120 Unit Rak Industri',
      sourceType: 'inventory_cogs',
      createdAt: '2026-02-20T10:00:00.000Z',
      lines: [
        { id: 'mh_1', accountCode: '5-1100', description: 'Harga Pokok Penjualan', debit: 78000000, credit: 0 },
        { id: 'mh_2', accountCode: '1-1430', description: 'Pengurangan Persediaan Barang Jadi', debit: 0, credit: 78000000 },
      ],
    },
  ];
  manufakturClient.fixedAssets = [
    {
      id: 'mfa_1',
      code: 'MSN-001',
      name: 'Mesin Laser Cutting & Bending CNC',
      acquisitionDate: '2024-01-01',
      cost: 450000000,
      residualValue: 30000000,
      commercialUsefulLifeYears: 10,
      commercialMethod: 'straight_line',
      taxGroup: 'gol_2',
      taxMethod: 'straight_line',
      assetAccountCode: '1-2350',
      accumAccountCode: '1-2910',
      expenseAccountCode: '5-2500',
    },
  ];

  return [dagangClient, jasaClient, manufakturClient];
}

export function buildJournalFromSale(sale: SalesRecord): JournalEntry {
  const lines = [
    {
      id: `jl_${sale.id}_1`,
      accountCode: sale.paymentAccountCode,
      description: `Penerimaan / Piutang ${sale.customerName}`,
      debit: sale.total,
      credit: 0,
    },
  ];

  if (sale.pph23Amount > 0) {
    lines.push({
      id: `jl_${sale.id}_pph23`,
      accountCode: '1-1800',
      description: `Potongan PPh Pasal 23 (${sale.invoiceNo})`,
      debit: sale.pph23Amount,
      credit: 0,
    });
  }

  lines.push({
    id: `jl_${sale.id}_2`,
    accountCode: sale.revenueAccountCode,
    description: `${sale.description} (${sale.customerName})`,
    debit: 0,
    credit: sale.dpp,
  });

  if (sale.usePpn && sale.ppnAmount > 0) {
    lines.push({
      id: `jl_${sale.id}_ppn`,
      accountCode: '2-1300',
      description: `PPN Keluaran 11% (${sale.invoiceNo})`,
      debit: 0,
      credit: sale.ppnAmount,
    });
  }

  return {
    id: `j_${sale.id}`,
    date: sale.date,
    refNumber: sale.invoiceNo,
    description: `Penjualan: ${sale.customerName} — ${sale.description}`,
    sourceType: 'sales',
    sourceId: sale.id,
    createdAt: new Date().toISOString(),
    lines,
  };
}

export function buildJournalFromPurchase(purchase: PurchaseRecord): JournalEntry {
  // For Non-PKP when PPN is capitalized, target gets DPP + PPN and no PPN Masukan is booked
  const targetDebit =
    purchase.ppnCapitalizedNonPkp || !purchase.usePpn
      ? purchase.total
      : purchase.dpp;

  const lines = [
    {
      id: `jl_${purchase.id}_1`,
      accountCode: purchase.targetAccountCode,
      description: `${purchase.description} (${purchase.supplierName})`,
      debit: targetDebit,
      credit: 0,
    },
  ];

  if (purchase.usePpn && !purchase.ppnCapitalizedNonPkp && purchase.ppnAmount > 0) {
    lines.push({
      id: `jl_${purchase.id}_ppn`,
      accountCode: '1-1700',
      description: `PPN Masukan 11% (${purchase.invoiceNo})`,
      debit: purchase.ppnAmount,
      credit: 0,
    });
  }

  lines.push({
    id: `jl_${purchase.id}_2`,
    accountCode: purchase.paymentAccountCode,
    description: `Pembayaran / Utang ke ${purchase.supplierName}`,
    debit: 0,
    credit: purchase.total,
  });

  return {
    id: `j_${purchase.id}`,
    date: purchase.date,
    refNumber: purchase.invoiceNo,
    description: `Pembelian: ${purchase.supplierName} — ${purchase.description}`,
    sourceType: 'purchase',
    sourceId: purchase.id,
    createdAt: new Date().toISOString(),
    lines,
  };
}

export function buildJournalFromExpense(expense: ExpenseRecord): JournalEntry {
  return {
    id: `j_${expense.id}`,
    date: expense.date,
    refNumber: expense.voucherNo,
    description: `Biaya: ${expense.description} (${expense.vendorName})`,
    sourceType: 'expense',
    sourceId: expense.id,
    createdAt: new Date().toISOString(),
    lines: [
      {
        id: `jl_${expense.id}_1`,
        accountCode: expense.expenseAccountCode,
        description: expense.description,
        debit: expense.amount,
        credit: 0,
      },
      {
        id: `jl_${expense.id}_2`,
        accountCode: expense.paymentAccountCode,
        description: `Pembayaran ke ${expense.vendorName}`,
        debit: 0,
        credit: expense.amount,
      },
    ],
  };
}
