export type BusinessType = 'jasa' | 'dagang' | 'manufaktur';

export type AccountCategory =
  | 'aset_lancar'
  | 'aset_tetap'
  | 'akumulasi_penyusutan'
  | 'liabilitas_pendek'
  | 'liabilitas_panjang'
  | 'ekuitas'
  | 'pendapatan'
  | 'retur_penjualan'
  | 'hpp_produksi'
  | 'beban_operasional'
  | 'pendapatan_lain'
  | 'beban_lain';

export type NormalBalance = 'debit' | 'credit';

export interface Account {
  code: string;
  name: string;
  category: AccountCategory;
  normalBalance: NormalBalance;
  isBankAccount?: boolean;
  isSystem?: boolean;
  /** Applicable business types; undefined means all */
  businessTypes?: BusinessType[];
  /** Only required when company is PKP */
  pkpOnly?: boolean;
  /** Applicable PSAK standard code (e.g. PSAK 201, PSAK 115, PSAK 207) */
  psakRef?: string;
  /** Brief PSAK recognition & measurement note */
  psakNote?: string;
}

export interface JournalLine {
  id: string;
  accountCode: string;
  description?: string;
  debit: number;
  credit: number;
}

export type JournalSourceType =
  | 'manual'
  | 'opening'
  | 'closing'
  | 'sales'
  | 'sales_payment'
  | 'purchase'
  | 'purchase_payment'
  | 'expense'
  | 'bank_mutation'
  | 'reconciliation'
  | 'depreciation'
  | 'inventory_cogs'
  | 'tax_potput'
  | 'payroll_pph21';

export interface JournalEntry {
  id: string;
  date: string; // YYYY-MM-DD
  refNumber: string;
  description: string;
  sourceType: JournalSourceType;
  sourceId?: string;
  lines: JournalLine[];
  createdAt: string;
}

export interface SalesRecord {
  id: string;
  date: string;
  dueDate?: string;
  invoiceNo: string;
  customerName: string;
  description: string;
  paymentAccountCode: string; // Kas / Bank / 1-1300 Piutang Usaha
  revenueAccountCode: string; // 4-1100
  dpp: number;
  usePpn: boolean;
  ppnAmount: number;
  pph23Rate: number; // 0 or 0.02
  pph23Amount: number;
  total: number;
  paidAmount: number; // equals total if cash/bank; tracks partial/full AR settlement
}

export interface PurchaseRecord {
  id: string;
  date: string;
  dueDate?: string;
  invoiceNo: string;
  supplierName: string;
  description: string;
  paymentAccountCode: string; // Kas / Bank / 2-1100 Utang Usaha
  targetAccountCode: string; // Persediaan / HPP / Bahan Baku / Aset
  dpp: number;
  usePpn: boolean;
  ppnAmount: number;
  ppnCapitalizedNonPkp?: boolean;
  total: number;
  paidAmount: number; // tracks AP settlement
}

export interface ExpenseRecord {
  id: string;
  date: string;
  voucherNo: string;
  vendorName: string;
  description: string;
  expenseAccountCode: string;
  paymentAccountCode: string;
  amount: number;
}

export type BankMutationCategory =
  | 'penjualan'
  | 'hpp'
  | 'transfer_bank'
  | 'biaya'
  | 'lainnya';

export type BankMutationStatus = 'pending' | 'saved' | 'hold' | 'posted';

export interface BankMutation {
  id: string;
  date: string;
  bankAccountCode: string;
  description: string;
  reference: string;
  type: 'credit' | 'debit'; // credit = uang masuk, debit = uang keluar
  amount: number;
  txCategory?: BankMutationCategory;
  counterAccountCode?: string;
  status?: BankMutationStatus;
  holdReason?: string;
  postedJournalId?: string;
  reconciled: boolean;
}

export type TaxAssetGroup = 'gol_1' | 'gol_2' | 'gol_3' | 'gol_4' | 'bangunan_permanen' | 'bangunan_non_permanen' | 'tanah';
export type DepreciationMethod = 'straight_line' | 'double_declining';

export interface FixedAsset {
  id: string;
  code: string;
  name: string;
  acquisitionDate: string;
  cost: number;
  residualValue: number;
  commercialUsefulLifeYears: number;
  commercialMethod: DepreciationMethod;
  taxGroup: TaxAssetGroup;
  taxMethod: DepreciationMethod;
  assetAccountCode: string;
  accumAccountCode: string;
  expenseAccountCode: string;
  lastPostedPeriod?: string; // e.g. '2026-02'
}

export type InventoryItemType = 'barang_dagang' | 'bahan_baku' | 'wip' | 'barang_jadi';

export interface InventoryItem {
  id: string;
  sku: string;
  name: string;
  unit: string;
  itemType: InventoryItemType;
  costingMethod: 'average' | 'fifo';
  qtyOnHand: number;
  avgUnitCost: number;
}

export interface InventoryMovement {
  id: string;
  date: string;
  itemId: string;
  movementType: 'in' | 'out_sale' | 'out_production' | 'in_production' | 'opname_adj';
  qty: number;
  unitCost: number;
  totalCost: number;
  reference: string;
  notes: string;
  postedJournalId?: string;
}

export interface StockOpnameLine {
  itemId: string;
  sku: string;
  itemName: string;
  unit: string;
  systemQty: number;
  physicalQty: number;
  varianceQty: number;
  unitCost: number;
  varianceValue: number;
  note?: string;
}

export interface StockOpnameRecord {
  id: string;
  date: string;
  docNo: string;
  picName: string;
  notes?: string;
  lines: StockOpnameLine[];
  totalVarianceValue: number;
  postedJournalId?: string;
  createdAt?: string;
}

export interface WithholdingTaxRecord {
  id: string;
  date: string;
  taxType: 'pph_21' | 'pph_23' | 'pph_4_2';
  npwpOrNik: string;
  counterpartyName: string;
  description: string;
  grossAmount: number;
  taxRatePercent: number;
  taxAmount: number;
  status: 'terutang' | 'disetor';
  postedJournalId?: string;
}

export type PtkpStatus =
  | 'TK/0'
  | 'TK/1'
  | 'TK/2'
  | 'TK/3'
  | 'K/0'
  | 'K/1'
  | 'K/2'
  | 'K/3';

export type TerCategory = 'A' | 'B' | 'C';

export interface PayrollEmployeeRecord {
  id: string;
  periodMonth: string; // YYYY-MM
  employeeName: string;
  nikOrNpwp: string;
  position: string;
  ptkpStatus: PtkpStatus;
  hasNpwp: boolean;
  basicSalary: number;
  allowances: number;
  overtime: number;
  bonusOrThr: number;
  bpjsCompanyAllowance: number; // JKK/JKM/BPJS Kes ditanggung perusahaan (penambah bruto pajak)
  bpjsEmployeeDeduction: number; // Potongan BPJS Kes + JHT + JP ditanggung karyawan
  grossTaxableIncome: number; // Gaji + tunjangan + lembur + bonus + premi perusahaan
  terCategory: TerCategory;
  terRatePercent: number;
  pph21Amount: number;
  netTakeHomePay: number;
  postedJournalId?: string;
  syncedPotputId?: string;
}

export interface FiscalAdjustment {
  id: string;
  type: 'positif' | 'negatif';
  accountCode?: string;
  refCode?: string;
  description: string;
  amount: number;
  notes?: string;
}

export type PphTariffScheme = 'pasal_17' | 'pasal_31e' | 'pp_55_final';

export interface FiscalRowOverride {
  positiveAdj?: number;
  negativeAdj?: number;
  note?: string;
}

export type NominativeCategory = 'entertainment' | 'promosi';

export interface NominativeExpenseRecord {
  id: string;
  date: string;
  category: NominativeCategory;
  accountCode: string; // e.g. '6-1700' Jamuan or '6-1600' Promosi
  placeAndType: string; // Tempat & bentuk jamuan / Media promosi
  address: string; // Alamat lokasi / penerima
  amount: number;
  recipientName: string;
  recipientPosition: string;
  recipientCompany: string;
  businessType: string;
  recipientNpwp: string;
  hasProof: boolean; // Bukti potong / faktur / kuitansi sah
  notes?: string;
}

export interface PphBadanConfig {
  scheme: PphTariffScheme;
  grossTurnoverOverride?: number;
  pph22Credit: number;
  pph23Credit: number;
  pph25Credit: number;
  pph25IrregularIncome?: number; // Penghasilan tidak teratur dikurangkan dr dasar PPh 25
  pph25LossCompensation?: number; // Kompensasi kerugian fiskal
  pph25PriorYearMonths?: number; // Default 12 bulan
  autoLinkTaxCredits?: boolean;
  autoIncludeAssetFiscalDiff: boolean;
  autoLinkFiscalAdjustments?: boolean;
  excludedAutoAccountCodes?: string[];
  rowOverrides?: Record<string, FiscalRowOverride>;
  adjustments: FiscalAdjustment[];
  accountRefs?: Record<string, string>;
  includePphInAfterTaxRow?: boolean;
}

export interface BankReconciliationDraft {
  bankAccountCode: string;
  statementEndingDate: string;
  statementEndingBalance: number;
  depositInTransit: number;
  outstandingChecks: number;
  bankErrorCorrection: number;
  bookInterestIncome: number;
  bookBankAdminFee: number;
  bookOtherCorrection: number;
}

export interface ClientCompany {
  id: string;
  name: string;
  businessType: BusinessType;
  isPkp: boolean;
  npwp: string;
  address: string;
  fiscalYear: string;
  directorName: string;
  consultantName: string;
  logoDataUrl?: string;
  calkNotes?: string;
  coaTemplateVersion?: number;
  accounts: Account[];
  journals: JournalEntry[];
  sales: SalesRecord[];
  purchases: PurchaseRecord[];
  expenses: ExpenseRecord[];
  bankMutations: BankMutation[];
  fixedAssets: FixedAsset[];
  inventoryItems: InventoryItem[];
  inventoryMovements: InventoryMovement[];
  stockOpnames?: StockOpnameRecord[];
  withholdingTaxes: WithholdingTaxRecord[];
  payrollEntries?: PayrollEmployeeRecord[];
  nominativeList?: NominativeExpenseRecord[];
  pphConfig: PphBadanConfig;
  reconciliation: BankReconciliationDraft;
}

export type ActivePage =
  | 'dashboard'
  | 'operasional'
  | 'penjualan'
  | 'pembelian'
  | 'biaya'
  | 'persediaan'
  | 'mutasi'
  | 'jurnal'
  | 'laba-rugi'
  | 'neraca'
  | 'arus-kas'
  | 'neraca-lajur'
  | 'buku-besar'
  | 'aset-tetap'
  | 'ppn-potput'
  | 'pph-21'
  | 'pph-badan'
  | 'rekonsiliasi'
  | 'coa'
  | 'import-export';
