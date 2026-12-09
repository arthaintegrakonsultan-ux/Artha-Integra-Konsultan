import * as XLSX from 'xlsx';
import { BankMutation } from '../types/accounting';
import { generateId, parseFlexibleDate, parseFlexibleNumber } from './formatters';

export interface ParsedBankParseResult {
  bankFormatDetected: string;
  mutations: BankMutation[];
}

function inferMutationCategory(
  description: string,
  type: 'credit' | 'debit'
): BankMutation['txCategory'] {
  const d = description.toLowerCase();
  if (
    d.includes('pindah buku') ||
    d.includes('overbooking') ||
    d.includes('antar rekening') ||
    d.includes('transfer bank') ||
    d.includes('setor tunai')
  ) {
    return 'transfer_bank';
  }
  if (type === 'credit') {
    if (d.includes('penjualan') || d.includes('invoice') || d.includes('pelanggan') || d.includes('piutang')) {
      return 'penjualan';
    }
    return 'penjualan';
  }
  if (
    d.includes('hpp') ||
    d.includes('pembelian') ||
    d.includes('supplier') ||
    d.includes('bahan baku') ||
    d.includes('stok') ||
    d.includes('persediaan')
  ) {
    return 'hpp';
  }
  return 'biaya';
}

export async function parseBankStatementFile(
  file: File,
  bankAccountCode: string,
  defaultYear = '2026'
): Promise<ParsedBankParseResult> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const matrix = XLSX.utils.sheet_to_json<(string | number)[]>(sheet, {
    header: 1,
    defval: '',
  });

  if (!matrix || matrix.length === 0) {
    return { bankFormatDetected: 'Kosong', mutations: [] };
  }

  // Locate header row (handles KlikBCA / Mandiri / BNI / BRI files that have 3-8 metadata rows on top)
  let headerIdx = 0;
  let detectedFormat = 'Format Standar Excel/CSV';

  for (let i = 0; i < Math.min(matrix.length, 20); i++) {
    const rowText = matrix[i].map((c) => String(c).toLowerCase()).join(' | ');
    if (
      (rowText.includes('tanggal') || rowText.includes('date') || rowText.includes('tgl')) &&
      (rowText.includes('keterangan') ||
        rowText.includes('uraian') ||
        rowText.includes('description') ||
        rowText.includes('mutasi') ||
        rowText.includes('amount') ||
        rowText.includes('jumlah'))
    ) {
      headerIdx = i;
      if (rowText.includes('cbg') || rowText.includes('mutasi') || rowText.includes('db/cr')) {
        detectedFormat = 'Rekening Koran BCA / KlikBCA';
      } else if (rowText.includes('debit') && rowText.includes('credit')) {
        detectedFormat = 'Rekening Koran Mandiri / BNI / BRI';
      }
      break;
    }
  }

  const headers = matrix[headerIdx].map((h) => String(h).trim().toLowerCase());
  const findCol = (keywords: string[]) =>
    headers.findIndex((h) => keywords.some((k) => h === k || h.includes(k)));

  const dateCol = findCol(['tanggal', 'tgl', 'date', 'posting date']);
  const descCol = findCol(['keterangan', 'uraian', 'description', 'remark', 'berita']);
  const refCol = findCol(['referensi', 'ref', 'no_ref', 'no. ref', 'cbg']);
  const debitCol = findCol(['debit', 'keluar', 'db', 'debet']);
  const creditCol = findCol(['credit', 'kredit', 'masuk', 'cr']);
  const amountCol = findCol(['nominal', 'mutasi', 'jumlah', 'amount']);
  const dcCol = findCol(['tipe', 'type', 'db/cr', 'd/c', 'jenis']);

  const mutations: BankMutation[] = [];

  for (let i = headerIdx + 1; i < matrix.length; i++) {
    const row = matrix[i];
    if (!row || row.every((cell) => String(cell).trim() === '')) continue;

    const rawDesc = descCol >= 0 ? String(row[descCol] || '').trim() : String(row[1] || '').trim();
    if (
      !rawDesc ||
      rawDesc.toLowerCase().includes('saldo awal') ||
      rawDesc.toLowerCase().includes('saldo akhir') ||
      rawDesc.toLowerCase().includes('total mutasi')
    ) {
      continue;
    }

    let rawDate = dateCol >= 0 ? row[dateCol] : row[0];
    if (typeof rawDate === 'string' && /^\d{1,2}\/\d{1,2}$/.test(rawDate.trim())) {
      // KlikBCA format DD/MM without year
      rawDate = `${rawDate.trim()}/${defaultYear}`;
    }
    const parsedDate = parseFlexibleDate(rawDate, `${defaultYear}-01-15`);

    let type: 'credit' | 'debit' = 'credit';
    let amount = 0;

    if (debitCol >= 0 && creditCol >= 0 && debitCol !== creditCol) {
      const dbAmt = parseFlexibleNumber(row[debitCol]);
      const crAmt = parseFlexibleNumber(row[creditCol]);
      if (crAmt > 0) {
        type = 'credit';
        amount = crAmt;
      } else if (dbAmt > 0) {
        type = 'debit';
        amount = dbAmt;
      }
    } else if (amountCol >= 0) {
      const amtRaw = String(row[amountCol] || '').toUpperCase();
      amount = Math.abs(parseFlexibleNumber(row[amountCol]));
      if (dcCol >= 0) {
        const dc = String(row[dcCol] || '').toUpperCase();
        type = dc.includes('DB') || dc.includes('DEBIT') || dc === 'D' ? 'debit' : 'credit';
      } else if (amtRaw.includes('DB')) {
        type = 'debit';
      } else if (amtRaw.includes('CR')) {
        type = 'credit';
      } else if (parseFlexibleNumber(row[amountCol]) < 0) {
        type = 'debit';
      }
    }

    if (amount <= 0) continue;

    const ref =
      refCol >= 0 && String(row[refCol] || '').trim()
        ? String(row[refCol]).trim()
        : `BNK-${i}`;

    mutations.push({
      id: generateId('bm'),
      date: parsedDate,
      bankAccountCode,
      description: rawDesc,
      reference: ref,
      type,
      amount,
      reconciled: false,
      txCategory: inferMutationCategory(rawDesc, type),
      status: 'pending',
    });
  }

  return { bankFormatDetected: detectedFormat, mutations };
}
