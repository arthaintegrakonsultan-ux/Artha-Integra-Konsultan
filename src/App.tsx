/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import { Building2, Plus } from 'lucide-react';
import {
  Account,
  ActivePage,
  BankMutation,
  BankReconciliationDraft,
  BusinessType,
  ClientCompany,
  ExpenseRecord,
  FixedAsset,
  InventoryItem,
  InventoryMovement,
  JournalEntry,
  JournalLine,
  PphBadanConfig,
  PurchaseRecord,
  SalesRecord,
  WithholdingTaxRecord,
} from './types/accounting';
import {
  buildJournalFromExpense,
  buildJournalFromPurchase,
  buildJournalFromSale,
  createBlankClient,
  createSampleClients,
  enrichAccountsWithPsak,
  getCoaTemplate,
  mergeMissingPsakAccounts,
  sortAccounts,
} from './data/coaTemplates';
import { computeIncomeStatement } from './utils/accountingEngine';
import { BUSINESS_TYPE_LABELS, generateId } from './utils/formatters';
import { exportFullFinancialWorkbook } from './utils/exportUtils';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { ClientModal } from './components/ClientModal';
import { ConfirmWipeModal } from './components/ConfirmWipeModal';
import { DashboardView } from './components/DashboardView';
import { TransactionsView } from './components/TransactionsView';
import { MutasiRekeningView } from './components/MutasiRekeningView';
import { PersediaanProduksiView } from './components/PersediaanProduksiView';
import { ReportsView } from './components/ReportsView';
import { ArusKasEkuitasView } from './components/ArusKasEkuitasView';
import { AsetTetapView } from './components/AsetTetapView';
import { PpnPotputView } from './components/PpnPotputView';
import { PphBadanView } from './components/PphBadanView';
import { RekonsiliasiBankView } from './components/RekonsiliasiBankView';
import { CoaManagerView } from './components/CoaManagerView';
import { ImportExportView } from './components/ImportExportView';
import { AiAssistantModal } from './components/AiAssistantModal';

const STORAGE_KEY = 'arthaledger_session_clients_v2';
const ACTIVE_CLIENT_KEY = 'arthaledger_active_client_v2';
const CLIENT_PERIODS_KEY = 'arthaledger_client_periods_v2';
const CLIENT_PAGES_KEY = 'arthaledger_client_pages_v2';

interface PeriodRange {
  startDate: string;
  endDate: string;
}

function getDefaultPeriodForYear(fiscalYear?: string): PeriodRange {
  const year = /^\d{4}$/.test((fiscalYear || '').trim()) ? (fiscalYear || '').trim() : '2026';
  return { startDate: `${year}-01-01`, endDate: `${year}-12-31` };
}

function normalizeClientShape(raw: ClientCompany): ClientCompany {
  const isPkp = raw.isPkp ?? true;
  const rawPph = raw.pphConfig;
  const isMigratingLegacyDagang =
    raw.id === 'client_dagang_demo' && rawPph?.autoLinkFiscalAdjustments === undefined;
  const isMigratingLegacyJasa =
    raw.id === 'client_jasa_demo' &&
    rawPph?.autoLinkTaxCredits === undefined &&
    rawPph?.pph23Credit === 3000000;

  return {
    ...raw,
    isPkp,
    accounts: enrichAccountsWithPsak(raw.accounts || [], raw.businessType || 'dagang', isPkp),
    fixedAssets: raw.fixedAssets || [],
    inventoryItems: raw.inventoryItems || [],
    inventoryMovements: raw.inventoryMovements || [],
    withholdingTaxes: raw.withholdingTaxes || [],
    pphConfig: {
      ...rawPph,
      pph23Credit: isMigratingLegacyJasa ? 0 : (rawPph?.pph23Credit ?? 0),
      autoIncludeAssetFiscalDiff: rawPph?.autoIncludeAssetFiscalDiff ?? true,
      autoLinkFiscalAdjustments: rawPph?.autoLinkFiscalAdjustments ?? true,
      autoLinkTaxCredits: rawPph?.autoLinkTaxCredits ?? true,
      excludedAutoAccountCodes: rawPph?.excludedAutoAccountCodes || [],
      rowOverrides: rawPph?.rowOverrides || {},
      adjustments: isMigratingLegacyDagang
        ? (rawPph?.adjustments || []).filter((a) => !(a.id === 'adj_1' && !a.accountCode))
        : (rawPph?.adjustments || []),
    },
  };
}

function loadInitialClients(): ClientCompany[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ClientCompany[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map(normalizeClientShape);
      }
    }
  } catch {
    // ignore storage read error
  }
  return createSampleClients();
}

export default function App() {
  const [clients, setClients] = useState<ClientCompany[]>(loadInitialClients);
  const [activeClientId, setActiveClientId] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(ACTIVE_CLIENT_KEY);
      if (saved) return saved;
    } catch {
      // ignore
    }
    return 'client_dagang_demo';
  });

  const [clientPeriods, setClientPeriods] = useState<Record<string, PeriodRange>>(() => {
    try {
      const raw = localStorage.getItem(CLIENT_PERIODS_KEY);
      if (raw) return JSON.parse(raw) as Record<string, PeriodRange>;
    } catch {
      // ignore
    }
    return {};
  });

  const [clientPages, setClientPages] = useState<Record<string, ActivePage>>(() => {
    try {
      const raw = localStorage.getItem(CLIENT_PAGES_KEY);
      if (raw) return JSON.parse(raw) as Record<string, ActivePage>;
    } catch {
      // ignore
    }
    return {};
  });

  const [clientModalOpen, setClientModalOpen] = useState(false);
  const [wipeModalOpen, setWipeModalOpen] = useState(false);
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const activeClient = useMemo(
    () => clients.find((c) => c.id === activeClientId) || clients[0],
    [clients, activeClientId]
  );

  const activePage: ActivePage = clientPages[activeClient.id] || 'dashboard';
  const activePeriod = useMemo(
    () => clientPeriods[activeClient.id] || getDefaultPeriodForYear(activeClient.fiscalYear),
    [clientPeriods, activeClient.id, activeClient.fiscalYear]
  );
  const startDate = activePeriod.startDate;
  const endDate = activePeriod.endDate;

  const setActivePage = (page: ActivePage) => {
    setClientPages((prev) => ({ ...prev, [activeClient.id]: page }));
  };

  const setStartDate = (val: string) => {
    setClientPeriods((prev) => ({
      ...prev,
      [activeClient.id]: {
        ...(prev[activeClient.id] || getDefaultPeriodForYear(activeClient.fiscalYear)),
        startDate: val,
      },
    }));
  };

  const setEndDate = (val: string) => {
    setClientPeriods((prev) => ({
      ...prev,
      [activeClient.id]: {
        ...(prev[activeClient.id] || getDefaultPeriodForYear(activeClient.fiscalYear)),
        endDate: val,
      },
    }));
  };

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(clients));
      if (activeClient) {
        localStorage.setItem(ACTIVE_CLIENT_KEY, activeClient.id);
      }
      localStorage.setItem(CLIENT_PERIODS_KEY, JSON.stringify(clientPeriods));
      localStorage.setItem(CLIENT_PAGES_KEY, JSON.stringify(clientPages));
    } catch {
      // ignore storage quota errors
    }
  }, [clients, activeClient, clientPeriods, clientPages]);

  const updateActiveClient = (updater: (prev: ClientCompany) => ClientCompany) => {
    setClients((prev) =>
      prev.map((c) => (c.id === activeClient.id ? updater(c) : c))
    );
  };

  // --- CLIENT PT HANDLERS ---
  const handleCreateClient = (newClient: ClientCompany) => {
    setClients((prev) => [...prev, newClient]);
    setClientPeriods((prev) => ({
      ...prev,
      [newClient.id]: getDefaultPeriodForYear(newClient.fiscalYear),
    }));
    setClientPages((prev) => ({ ...prev, [newClient.id]: 'dashboard' }));
    setActiveClientId(newClient.id);
  };

  const handleUpdateClientMeta = (
    id: string,
    patch: Partial<ClientCompany>,
    resetCoaParams?: { businessType: BusinessType; isPkp: boolean }
  ) => {
    const previous = clients.find((c) => c.id === id);
    setClients((prev) =>
      prev.map((c) => {
        if (c.id !== id) return c;
        return {
          ...c,
          ...patch,
          accounts: resetCoaParams
            ? getCoaTemplate(resetCoaParams.businessType, resetCoaParams.isPkp)
            : c.accounts,
        };
      })
    );
    if (patch.fiscalYear && previous && patch.fiscalYear !== previous.fiscalYear) {
      setClientPeriods((prev) => ({
        ...prev,
        [id]: getDefaultPeriodForYear(patch.fiscalYear),
      }));
    }
  };

  const handleDuplicateClient = (sourceId: string) => {
    const src = clients.find((c) => c.id === sourceId);
    if (!src) return;
    const newId = generateId('pt');
    const cloned: ClientCompany = normalizeClientShape({
      ...JSON.parse(JSON.stringify(src)),
      id: newId,
      name: `${src.name} (Salinan)`,
    });
    setClients((prev) => [...prev, cloned]);
    setClientPeriods((prev) => ({
      ...prev,
      [newId]: prev[sourceId] || getDefaultPeriodForYear(cloned.fiscalYear),
    }));
    setClientPages((prev) => ({ ...prev, [newId]: prev[sourceId] || 'dashboard' }));
    setActiveClientId(newId);
  };

  const handleDeleteClient = (id: string) => {
    setClients((prev) => {
      const next = prev.filter((c) => c.id !== id);
      if (next.length === 0) {
        const blank = createBlankClient({
          id: generateId('pt'),
          name: 'PT Klien Baru',
          businessType: 'dagang',
          isPkp: true,
        });
        setActiveClientId(blank.id);
        return [blank];
      }
      if (activeClientId === id) {
        setActiveClientId(next[0].id);
      }
      return next;
    });
  };

  // --- TRANSACTION & AR/AP SETTLEMENT HANDLERS ---
  const handleAddSale = (sale: SalesRecord) => {
    const journal = buildJournalFromSale(sale);
    updateActiveClient((c) => ({
      ...c,
      sales: [sale, ...c.sales],
      journals: [...c.journals, journal],
    }));
  };

  const handleDeleteSale = (saleId: string) => {
    updateActiveClient((c) => ({
      ...c,
      sales: c.sales.filter((s) => s.id !== saleId),
      journals: c.journals.filter(
        (j) =>
          !(j.sourceType === 'sales' && j.sourceId === saleId) &&
          !(j.sourceType === 'sales_payment' && j.sourceId === saleId)
      ),
    }));
  };

  const handleSettleReceivable = (
    saleId: string,
    cashBankAccountCode: string,
    date: string,
    amount: number
  ) => {
    updateActiveClient((c) => {
      const targetSale = c.sales.find((s) => s.id === saleId);
      if (!targetSale) return c;
      const journal: JournalEntry = {
        id: generateId('jar'),
        date,
        refNumber: `PEL/${targetSale.invoiceNo}`,
        description: `Pelunasan Piutang ${targetSale.customerName} (${targetSale.invoiceNo})`,
        sourceType: 'sales_payment',
        sourceId: saleId,
        createdAt: new Date().toISOString(),
        lines: [
          { id: generateId('jl'), accountCode: cashBankAccountCode, debit: amount, credit: 0 },
          { id: generateId('jl'), accountCode: '1-1300', debit: 0, credit: amount },
        ],
      };
      return {
        ...c,
        sales: c.sales.map((s) =>
          s.id === saleId ? { ...s, paidAmount: Math.min(s.total, (s.paidAmount || 0) + amount) } : s
        ),
        journals: [...c.journals, journal],
      };
    });
  };

  const handleAddPurchase = (purchase: PurchaseRecord) => {
    const journal = buildJournalFromPurchase(purchase);
    updateActiveClient((c) => ({
      ...c,
      purchases: [purchase, ...c.purchases],
      journals: [...c.journals, journal],
    }));
  };

  const handleDeletePurchase = (purchaseId: string) => {
    updateActiveClient((c) => ({
      ...c,
      purchases: c.purchases.filter((p) => p.id !== purchaseId),
      journals: c.journals.filter(
        (j) =>
          !(j.sourceType === 'purchase' && j.sourceId === purchaseId) &&
          !(j.sourceType === 'purchase_payment' && j.sourceId === purchaseId)
      ),
    }));
  };

  const handleSettlePayable = (
    purchaseId: string,
    cashBankAccountCode: string,
    date: string,
    amount: number
  ) => {
    updateActiveClient((c) => {
      const targetPur = c.purchases.find((p) => p.id === purchaseId);
      if (!targetPur) return c;
      const journal: JournalEntry = {
        id: generateId('jap'),
        date,
        refNumber: `BYR/${targetPur.invoiceNo}`,
        description: `Pembayaran Utang ${targetPur.supplierName} (${targetPur.invoiceNo})`,
        sourceType: 'purchase_payment',
        sourceId: purchaseId,
        createdAt: new Date().toISOString(),
        lines: [
          { id: generateId('jl'), accountCode: '2-1100', debit: amount, credit: 0 },
          { id: generateId('jl'), accountCode: cashBankAccountCode, debit: 0, credit: amount },
        ],
      };
      return {
        ...c,
        purchases: c.purchases.map((p) =>
          p.id === purchaseId ? { ...p, paidAmount: Math.min(p.total, (p.paidAmount || 0) + amount) } : p
        ),
        journals: [...c.journals, journal],
      };
    });
  };

  const handleAddExpense = (expense: ExpenseRecord) => {
    const journal = buildJournalFromExpense(expense);
    updateActiveClient((c) => ({
      ...c,
      expenses: [expense, ...c.expenses],
      journals: [...c.journals, journal],
    }));
  };

  const handleDeleteExpense = (expenseId: string) => {
    updateActiveClient((c) => ({
      ...c,
      expenses: c.expenses.filter((e) => e.id !== expenseId),
      journals: c.journals.filter((j) => !(j.sourceType === 'expense' && j.sourceId === expenseId)),
    }));
  };

  const handleAddManualJournal = (journal: JournalEntry) => {
    updateActiveClient((c) => ({
      ...c,
      journals: [...c.journals, journal],
    }));
  };

  const handleSaveOpeningBalances = (
    date: string,
    balances: Record<string, { debit: number; credit: number }>
  ) => {
    const lines: JournalLine[] = Object.entries(balances).map(([accountCode, val]) => ({
      id: generateId('ol'),
      accountCode,
      description: 'Saldo Awal Neraca',
      debit: val.debit,
      credit: val.credit,
    }));
    const openingEntry: JournalEntry = {
      id: generateId('j_open'),
      date,
      refNumber: `JU/${activeClient.fiscalYear}/000`,
      description: `Saldo Awal Neraca per ${date}`,
      sourceType: 'opening',
      createdAt: new Date().toISOString(),
      lines,
    };
    updateActiveClient((c) => ({
      ...c,
      journals: [...c.journals.filter((j) => j.sourceType !== 'opening'), openingEntry],
    }));
  };

  const handleCloseFiscalYear = (date: string) => {
    const income = computeIncomeStatement(activeClient, startDate, endDate);
    const lines: JournalLine[] = [];

    for (const r of income.revenues) {
      if (r.amount > 0) {
        lines.push({ id: generateId('cl'), accountCode: r.account.code, debit: r.amount, credit: 0 });
      } else if (r.amount < 0) {
        lines.push({ id: generateId('cl'), accountCode: r.account.code, debit: 0, credit: Math.abs(r.amount) });
      }
    }
    for (const r of income.otherIncomes) {
      if (r.amount > 0) {
        lines.push({ id: generateId('cl'), accountCode: r.account.code, debit: r.amount, credit: 0 });
      } else if (r.amount < 0) {
        lines.push({ id: generateId('cl'), accountCode: r.account.code, debit: 0, credit: Math.abs(r.amount) });
      }
    }
    for (const r of income.salesReturns) {
      if (r.amount > 0) {
        lines.push({ id: generateId('cl'), accountCode: r.account.code, debit: 0, credit: r.amount });
      } else if (r.amount < 0) {
        lines.push({ id: generateId('cl'), accountCode: r.account.code, debit: Math.abs(r.amount), credit: 0 });
      }
    }
    for (const r of income.cogsItems) {
      if (r.amount > 0) {
        lines.push({ id: generateId('cl'), accountCode: r.account.code, debit: 0, credit: r.amount });
      } else if (r.amount < 0) {
        lines.push({ id: generateId('cl'), accountCode: r.account.code, debit: Math.abs(r.amount), credit: 0 });
      }
    }
    for (const r of income.operatingExpenses) {
      if (r.amount > 0) {
        lines.push({ id: generateId('cl'), accountCode: r.account.code, debit: 0, credit: r.amount });
      } else if (r.amount < 0) {
        lines.push({ id: generateId('cl'), accountCode: r.account.code, debit: Math.abs(r.amount), credit: 0 });
      }
    }
    for (const r of income.otherExpenses) {
      if (r.amount > 0) {
        lines.push({ id: generateId('cl'), accountCode: r.account.code, debit: 0, credit: r.amount });
      } else if (r.amount < 0) {
        lines.push({ id: generateId('cl'), accountCode: r.account.code, debit: Math.abs(r.amount), credit: 0 });
      }
    }

    if (income.profitBeforeTax >= 0) {
      lines.push({
        id: generateId('cl_ret'),
        accountCode: '3-2100',
        description: 'Pemindahan Laba Bersih Tahun Berjalan ke Laba Ditahan',
        debit: 0,
        credit: income.profitBeforeTax,
      });
    } else {
      lines.push({
        id: generateId('cl_ret'),
        accountCode: '3-2100',
        description: 'Pemindahan Rugi Bersih Tahun Berjalan ke Laba Ditahan',
        debit: Math.abs(income.profitBeforeTax),
        credit: 0,
      });
    }

    if (lines.length < 2) return;

    const closingJournal: JournalEntry = {
      id: generateId('j_close'),
      date,
      refNumber: `TB/${activeClient.fiscalYear}`,
      description: `Jurnal Penutup Akhir Tahun Buku ${activeClient.fiscalYear}`,
      sourceType: 'closing',
      createdAt: new Date().toISOString(),
      lines,
    };

    updateActiveClient((c) => ({
      ...c,
      journals: [...c.journals, closingJournal],
    }));
  };

  const handleDeleteJournal = (journalId: string) => {
    updateActiveClient((c) => {
      const target = c.journals.find((j) => j.id === journalId);
      const paymentCreditAmount =
        target?.sourceType === 'sales_payment'
          ? target.lines.reduce((s, l) => s + (l.accountCode === '1-1300' ? l.credit : 0), 0)
          : 0;
      const paymentDebitAmount =
        target?.sourceType === 'purchase_payment'
          ? target.lines.reduce((s, l) => s + (l.accountCode === '2-1100' ? l.debit : 0), 0)
          : 0;

      return {
        ...c,
        journals: c.journals.filter((j) => {
          if (j.id === journalId) return false;
          if (target?.sourceType === 'sales' && j.sourceType === 'sales_payment' && j.sourceId === target.sourceId) {
            return false;
          }
          if (target?.sourceType === 'purchase' && j.sourceType === 'purchase_payment' && j.sourceId === target.sourceId) {
            return false;
          }
          return true;
        }),
        sales:
          target?.sourceType === 'sales'
            ? c.sales.filter((s) => s.id !== target.sourceId)
            : target?.sourceType === 'sales_payment'
            ? c.sales.map((s) =>
                s.id === target.sourceId
                  ? { ...s, paidAmount: Math.max(0, (s.paidAmount || 0) - paymentCreditAmount) }
                  : s
              )
            : c.sales,
        purchases:
          target?.sourceType === 'purchase'
            ? c.purchases.filter((p) => p.id !== target.sourceId)
            : target?.sourceType === 'purchase_payment'
            ? c.purchases.map((p) =>
                p.id === target.sourceId
                  ? { ...p, paidAmount: Math.max(0, (p.paidAmount || 0) - paymentDebitAmount) }
                  : p
              )
            : c.purchases,
        expenses:
          target?.sourceType === 'expense'
            ? c.expenses.filter((e) => e.id !== target.sourceId)
            : c.expenses,
        withholdingTaxes: c.withholdingTaxes.map((w) =>
          w.postedJournalId === journalId ? { ...w, postedJournalId: undefined } : w
        ),
        inventoryMovements: c.inventoryMovements.map((im) =>
          im.postedJournalId === journalId ? { ...im, postedJournalId: undefined } : im
        ),
        bankMutations: c.bankMutations.map((m) =>
          m.postedJournalId === journalId
            ? { ...m, postedJournalId: undefined, counterAccountCode: undefined }
            : m
        ),
      };
    });
  };

  const handleClearModuleData = (module: 'penjualan' | 'pembelian' | 'biaya' | 'jurnal') => {
    updateActiveClient((c) => {
      if (module === 'penjualan') {
        return {
          ...c,
          sales: [],
          journals: c.journals.filter((j) => j.sourceType !== 'sales' && j.sourceType !== 'sales_payment'),
        };
      }
      if (module === 'pembelian') {
        return {
          ...c,
          purchases: [],
          journals: c.journals.filter((j) => j.sourceType !== 'purchase' && j.sourceType !== 'purchase_payment'),
        };
      }
      if (module === 'biaya') {
        return {
          ...c,
          expenses: [],
          journals: c.journals.filter((j) => j.sourceType !== 'expense'),
        };
      }
      return {
        ...c,
        sales: [],
        purchases: [],
        expenses: [],
        journals: [],
        withholdingTaxes: c.withholdingTaxes.map((w) => ({ ...w, postedJournalId: undefined })),
        inventoryMovements: c.inventoryMovements.map((im) => ({ ...im, postedJournalId: undefined })),
        bankMutations: c.bankMutations.map((m) => ({
          ...m,
          postedJournalId: undefined,
          counterAccountCode: undefined,
        })),
      };
    });
  };

  // --- INVENTORY & MANUFACTURING HANDLERS ---
  const handleAddInventoryItem = (item: InventoryItem) => {
    updateActiveClient((c) => ({
      ...c,
      inventoryItems: [...c.inventoryItems, item],
    }));
  };

  const handleDeleteInventoryItem = (id: string) => {
    updateActiveClient((c) => ({
      ...c,
      inventoryItems: c.inventoryItems.filter((i) => i.id !== id),
    }));
  };

  const handleRecordInventoryMovement = (
    movement: Omit<InventoryMovement, 'id'>,
    postJournal: boolean
  ) => {
    updateActiveClient((c) => {
      const item = c.inventoryItems.find((i) => i.id === movement.itemId);
      if (!item) return c;

      let nextQty = item.qtyOnHand;
      let nextAvg = item.avgUnitCost;
      if (movement.movementType === 'in') {
        const totalValue = item.qtyOnHand * item.avgUnitCost + movement.totalCost;
        nextQty = item.qtyOnHand + movement.qty;
        nextAvg = nextQty > 0 ? Math.round(totalValue / nextQty) : item.avgUnitCost;
      } else {
        nextQty = Math.max(0, item.qtyOnHand - movement.qty);
      }

      const inventoryAcc =
        item.itemType === 'barang_dagang'
          ? '1-1400'
          : item.itemType === 'bahan_baku'
          ? '1-1410'
          : item.itemType === 'wip'
          ? '1-1420'
          : '1-1430';

      let createdJournal: JournalEntry | null = null;
      if (postJournal && movement.totalCost > 0 && movement.movementType !== 'in') {
        const debitAcc = movement.movementType === 'out_production' ? '5-2100' : '5-1100';
        createdJournal = {
          id: generateId('j_stk'),
          date: movement.date,
          refNumber: movement.reference,
          description: movement.notes,
          sourceType: 'inventory_cogs',
          createdAt: new Date().toISOString(),
          lines: [
            { id: generateId('jl'), accountCode: debitAcc, debit: movement.totalCost, credit: 0 },
            { id: generateId('jl'), accountCode: inventoryAcc, debit: 0, credit: movement.totalCost },
          ],
        };
      }

      const movRecord: InventoryMovement = {
        ...movement,
        id: generateId('mov'),
        postedJournalId: createdJournal?.id,
      };

      return {
        ...c,
        inventoryItems: c.inventoryItems.map((i) =>
          i.id === item.id ? { ...i, qtyOnHand: nextQty, avgUnitCost: nextAvg } : i
        ),
        inventoryMovements: [movRecord, ...c.inventoryMovements],
        journals: createdJournal ? [...c.journals, createdJournal] : c.journals,
      };
    });
  };

  const handlePostManufacturingTransfer = (params: {
    date: string;
    stage: 'bb_to_wip' | 'wip_to_fg' | 'fg_to_hpp';
    amount: number;
    description: string;
  }) => {
    const debitAcc =
      params.stage === 'bb_to_wip'
        ? '1-1420'
        : params.stage === 'wip_to_fg'
        ? '1-1430'
        : '5-1100';
    const creditAcc =
      params.stage === 'bb_to_wip'
        ? '1-1410'
        : params.stage === 'wip_to_fg'
        ? '1-1420'
        : '1-1430';

    const journal: JournalEntry = {
      id: generateId('j_mfg'),
      date: params.date,
      refNumber: `PRD/${params.date.slice(0, 7).replace('-', '')}`,
      description: params.description,
      sourceType: 'inventory_cogs',
      createdAt: new Date().toISOString(),
      lines: [
        { id: generateId('jl'), accountCode: debitAcc, debit: params.amount, credit: 0 },
        { id: generateId('jl'), accountCode: creditAcc, debit: 0, credit: params.amount },
      ],
    };
    updateActiveClient((c) => ({
      ...c,
      journals: [...c.journals, journal],
    }));
  };

  // --- FIXED ASSET HANDLERS ---
  const handleAddFixedAsset = (asset: FixedAsset) => {
    updateActiveClient((c) => ({
      ...c,
      fixedAssets: [...c.fixedAssets, asset],
    }));
  };

  const handleDeleteFixedAsset = (id: string) => {
    updateActiveClient((c) => ({
      ...c,
      fixedAssets: c.fixedAssets.filter((fa) => fa.id !== id),
    }));
  };

  const handlePostMonthlyDepreciation = (date: string, totalMonthlyAmount: number) => {
    if (totalMonthlyAmount <= 0) return;
    const isMfg = activeClient.businessType === 'manufaktur';
    const journal: JournalEntry = {
      id: generateId('j_dep'),
      date,
      refNumber: `DEP/${date.slice(0, 7).replace('-', '')}`,
      description: `Penyusutan Aset Tetap Bulan ${date.slice(0, 7)}`,
      sourceType: 'depreciation',
      createdAt: new Date().toISOString(),
      lines: [
        {
          id: generateId('jl'),
          accountCode: isMfg ? '5-2500' : '6-1800',
          debit: totalMonthlyAmount,
          credit: 0,
        },
        {
          id: generateId('jl'),
          accountCode: isMfg ? '1-2910' : '1-2900',
          debit: 0,
          credit: totalMonthlyAmount,
        },
      ],
    };
    updateActiveClient((c) => ({
      ...c,
      journals: [...c.journals, journal],
    }));
  };

  // --- WITHHOLDING TAX (PPN & POTPUT) HANDLERS ---
  const handleAddWithholdingTax = (record: WithholdingTaxRecord, postToJournal: boolean) => {
    updateActiveClient((c) => {
      let journal: JournalEntry | null = null;
      if (postToJournal && record.taxAmount > 0) {
        const taxAcc =
          record.taxType === 'pph_21'
            ? '2-1410'
            : record.taxType === 'pph_23'
            ? '2-1420'
            : '2-1430';
        journal = {
          id: generateId('j_wt'),
          date: record.date,
          refNumber: `POT/${record.date.slice(0, 7).replace('-', '')}`,
          description: `Pemotongan ${record.taxType.toUpperCase()} — ${record.counterpartyName}`,
          sourceType: 'tax_potput',
          sourceId: record.id,
          createdAt: new Date().toISOString(),
          lines: [
            { id: generateId('jl'), accountCode: '6-1900', debit: record.taxAmount, credit: 0 },
            { id: generateId('jl'), accountCode: taxAcc, debit: 0, credit: record.taxAmount },
          ],
        };
      }
      return {
        ...c,
        withholdingTaxes: [{ ...record, postedJournalId: journal?.id }, ...c.withholdingTaxes],
        journals: journal ? [...c.journals, journal] : c.journals,
      };
    });
  };

  const handleToggleWithholdingStatus = (id: string) => {
    updateActiveClient((c) => ({
      ...c,
      withholdingTaxes: c.withholdingTaxes.map((w) =>
        w.id === id ? { ...w, status: w.status === 'disetor' ? 'terutang' : 'disetor' } : w
      ),
    }));
  };

  const handleDeleteWithholdingTax = (id: string) => {
    updateActiveClient((c) => ({
      ...c,
      withholdingTaxes: c.withholdingTaxes.filter((w) => w.id !== id),
      journals: c.journals.filter((j) => !(j.sourceType === 'tax_potput' && j.sourceId === id)),
    }));
  };

  // --- BANK MUTATION HANDLERS ---
  const handleAddMutation = (mutation: BankMutation) => {
    updateActiveClient((c) => ({
      ...c,
      bankMutations: [mutation, ...c.bankMutations],
    }));
  };

  const handlePostMutationToJournal = (mutationId: string, counterAccountCode: string) => {
    updateActiveClient((c) => {
      const mut = c.bankMutations.find((m) => m.id === mutationId);
      if (!mut || mut.postedJournalId) return c;

      const journalId = generateId('jbm');
      const journal: JournalEntry = {
        id: journalId,
        date: mut.date,
        refNumber: mut.reference,
        description: `Mutasi Bank: ${mut.description}`,
        sourceType: 'bank_mutation',
        sourceId: mut.id,
        createdAt: new Date().toISOString(),
        lines:
          mut.type === 'credit'
            ? [
                { id: generateId('jl'), accountCode: mut.bankAccountCode, debit: mut.amount, credit: 0 },
                { id: generateId('jl'), accountCode: counterAccountCode, debit: 0, credit: mut.amount },
              ]
            : [
                { id: generateId('jl'), accountCode: counterAccountCode, debit: mut.amount, credit: 0 },
                { id: generateId('jl'), accountCode: mut.bankAccountCode, debit: 0, credit: mut.amount },
              ],
      };

      return {
        ...c,
        journals: [...c.journals, journal],
        bankMutations: c.bankMutations.map((m) =>
          m.id === mutationId
            ? { ...m, postedJournalId: journalId, counterAccountCode, reconciled: true }
            : m
        ),
      };
    });
  };

  const handleDeleteMutation = (mutationId: string) => {
    updateActiveClient((c) => {
      const target = c.bankMutations.find((m) => m.id === mutationId);
      return {
        ...c,
        bankMutations: c.bankMutations.filter((m) => m.id !== mutationId),
        journals: target?.postedJournalId
          ? c.journals.filter((j) => j.id !== target.postedJournalId)
          : c.journals,
      };
    });
  };

  const handleClearAllMutations = () => {
    updateActiveClient((c) => ({
      ...c,
      bankMutations: [],
      journals: c.journals.filter((j) => j.sourceType !== 'bank_mutation'),
    }));
  };

  // --- PPH BADAN, CALK & REKONSILIASI HANDLERS ---
  const handleUpdatePphConfig = (next: PphBadanConfig) => {
    updateActiveClient((c) => ({ ...c, pphConfig: next }));
  };

  const handleUpdateReconciliation = (next: BankReconciliationDraft) => {
    updateActiveClient((c) => ({ ...c, reconciliation: next }));
  };

  const handleUpdateCalkNotes = (notes: string) => {
    updateActiveClient((c) => ({ ...c, calkNotes: notes }));
  };

  const handleCreateBankAdjustmentJournal = (params: {
    bankAccountCode: string;
    date: string;
    interestIncome: number;
    bankAdminFee: number;
  }) => {
    const lines = [];
    if (params.interestIncome > 0) {
      lines.push(
        { id: generateId('jl'), accountCode: params.bankAccountCode, debit: params.interestIncome, credit: 0 },
        { id: generateId('jl'), accountCode: '7-1100', debit: 0, credit: params.interestIncome }
      );
    }
    if (params.bankAdminFee > 0) {
      lines.push(
        { id: generateId('jl'), accountCode: '7-2100', debit: params.bankAdminFee, credit: 0 },
        { id: generateId('jl'), accountCode: params.bankAccountCode, debit: 0, credit: params.bankAdminFee }
      );
    }
    if (lines.length === 0) return;

    const journal: JournalEntry = {
      id: generateId('jrec'),
      date: params.date,
      refNumber: `REK/${params.date.slice(0, 7).replace('-', '')}`,
      description: 'Penyesuaian Jasa Giro & Biaya Administrasi Bank',
      sourceType: 'reconciliation',
      createdAt: new Date().toISOString(),
      lines,
    };

    updateActiveClient((c) => ({
      ...c,
      journals: [...c.journals, journal],
      reconciliation: {
        ...c.reconciliation,
        bookInterestIncome: 0,
        bookBankAdminFee: 0,
      },
    }));
  };

  const handleToggleMutationReconciled = (mutationId: string) => {
    updateActiveClient((c) => ({
      ...c,
      bankMutations: c.bankMutations.map((m) =>
        m.id === mutationId ? { ...m, reconciled: !m.reconciled } : m
      ),
    }));
  };

  // --- COA HANDLERS ---
  const handleAddAccount = (account: Account) => {
    updateActiveClient((c) => ({
      ...c,
      accounts: sortAccounts([...c.accounts, account]),
    }));
  };

  const handleUpdateAccount = (code: string, patch: Partial<Account>) => {
    updateActiveClient((c) => ({
      ...c,
      accounts: sortAccounts(
        c.accounts.map((a) => (a.code === code ? { ...a, ...patch } : a))
      ),
    }));
  };

  const handleDeleteAccount = (code: string) => {
    updateActiveClient((c) => ({
      ...c,
      accounts: c.accounts.filter((a) => a.code !== code),
    }));
  };

  const handleApplyCoaTemplate = (type: BusinessType, isPkp: boolean) => {
    updateActiveClient((c) => ({
      ...c,
      businessType: type,
      isPkp,
      accounts: getCoaTemplate(type, isPkp),
    }));
  };

  const handleSyncMissingPsakAccounts = () => {
    updateActiveClient((c) => ({
      ...c,
      accounts: mergeMissingPsakAccounts(c.accounts, c.businessType, c.isPkp),
    }));
  };

  // --- PKP QUICK TOGGLE & IMPORT / RESTORE HANDLERS ---
  const handleToggleActiveClientPkp = () => {
    updateActiveClient((c) => {
      const nextIsPkp = !c.isPkp;
      let nextAccounts = [...c.accounts];
      if (nextIsPkp) {
        const pkpAccounts = getCoaTemplate(c.businessType, true).filter((a) => a.pkpOnly);
        for (const pa of pkpAccounts) {
          if (!nextAccounts.some((a) => a.code === pa.code)) {
            nextAccounts.push(pa);
          }
        }
        nextAccounts = sortAccounts(nextAccounts);
      } else {
        const usedCodes = new Set(c.journals.flatMap((j) => j.lines.map((l) => l.accountCode)));
        nextAccounts = nextAccounts.filter((a) => !a.pkpOnly || usedCodes.has(a.code));
      }
      return {
        ...c,
        isPkp: nextIsPkp,
        accounts: nextAccounts,
      };
    });
  };

  const handleImportSales = (records: SalesRecord[]) => {
    const journals = records.map((s) => buildJournalFromSale(s));
    updateActiveClient((c) => ({
      ...c,
      sales: [...records, ...c.sales],
      journals: [...c.journals, ...journals],
    }));
  };

  const handleImportPurchases = (records: PurchaseRecord[]) => {
    const journals = records.map((p) => buildJournalFromPurchase(p));
    updateActiveClient((c) => ({
      ...c,
      purchases: [...records, ...c.purchases],
      journals: [...c.journals, ...journals],
    }));
  };

  const handleImportExpenses = (records: ExpenseRecord[]) => {
    const journals = records.map((e) => buildJournalFromExpense(e));
    updateActiveClient((c) => ({
      ...c,
      expenses: [...records, ...c.expenses],
      journals: [...c.journals, ...journals],
    }));
  };

  const handleImportMutations = (records: BankMutation[]) => {
    updateActiveClient((c) => ({
      ...c,
      bankMutations: [...records, ...c.bankMutations],
    }));
  };

  const handleImportJournals = (entries: JournalEntry[]) => {
    updateActiveClient((c) => ({
      ...c,
      journals: [...c.journals, ...entries],
    }));
  };

  const handleImportInventory = (items: InventoryItem[]) => {
    updateActiveClient((c) => ({
      ...c,
      inventoryItems: [...c.inventoryItems, ...items],
    }));
  };

  const handleImportFixedAssets = (assets: FixedAsset[]) => {
    updateActiveClient((c) => ({
      ...c,
      fixedAssets: [...c.fixedAssets, ...assets],
    }));
  };

  const handleImportWithholdingTaxes = (
    records: WithholdingTaxRecord[],
    postToJournal: boolean
  ) => {
    updateActiveClient((c) => {
      const createdJournals: JournalEntry[] = [];
      const nextRecords = records.map((record) => {
        if (postToJournal && record.taxAmount > 0) {
          const taxAcc =
            record.taxType === 'pph_21'
              ? '2-1410'
              : record.taxType === 'pph_23'
              ? '2-1420'
              : '2-1430';
          const journalId = generateId('j_wt');
          createdJournals.push({
            id: journalId,
            date: record.date,
            refNumber: `POT/${record.date.slice(0, 7).replace('-', '')}`,
            description: `Pemotongan ${record.taxType.toUpperCase()} — ${record.counterpartyName}`,
            sourceType: 'tax_potput',
            sourceId: record.id,
            createdAt: new Date().toISOString(),
            lines: [
              { id: generateId('jl'), accountCode: '6-1900', debit: record.taxAmount, credit: 0 },
              { id: generateId('jl'), accountCode: taxAcc, debit: 0, credit: record.taxAmount },
            ],
          });
          return { ...record, postedJournalId: journalId };
        }
        return record;
      });

      return {
        ...c,
        withholdingTaxes: [...nextRecords, ...c.withholdingTaxes],
        journals: [...c.journals, ...createdJournals],
      };
    });
  };

  const handleImportAccounts = (imported: Account[]) => {
    updateActiveClient((c) => {
      const map = new Map(c.accounts.map((a) => [a.code, a]));
      for (const acc of imported) {
        const existing = map.get(acc.code);
        map.set(acc.code, existing ? { ...existing, ...acc } : acc);
      }
      return {
        ...c,
        accounts: sortAccounts(Array.from(map.values())),
      };
    });
  };

  const handleRestoreClientJson = (restored: ClientCompany) => {
    const newId = generateId('pt');
    const copy: ClientCompany = normalizeClientShape({ ...restored, id: newId });
    setClients((prev) => [...prev, copy]);
    setClientPeriods((prev) => ({
      ...prev,
      [newId]: getDefaultPeriodForYear(copy.fiscalYear),
    }));
    setClientPages((prev) => ({ ...prev, [newId]: 'dashboard' }));
    setActiveClientId(newId);
  };

  const handleRestoreWorkspaceJson = (restoredList: ClientCompany[]) => {
    if (restoredList.length === 0) return;
    const copies = restoredList.map((item) =>
      normalizeClientShape({ ...item, id: generateId('pt') })
    );
    setClients((prev) => [...prev, ...copies]);
    setClientPeriods((prev) => {
      const next = { ...prev };
      for (const c of copies) {
        next[c.id] = getDefaultPeriodForYear(c.fiscalYear);
      }
      return next;
    });
    setClientPages((prev) => {
      const next = { ...prev };
      for (const c of copies) {
        next[c.id] = 'dashboard';
      }
      return next;
    });
    setActiveClientId(copies[0].id);
  };

  // --- WIPE / RESET HANDLERS ---
  const handleClearActiveClientTransactions = () => {
    updateActiveClient((c) => ({
      ...c,
      sales: [],
      purchases: [],
      expenses: [],
      bankMutations: [],
      journals: [],
      fixedAssets: [],
      inventoryItems: [],
      inventoryMovements: [],
      withholdingTaxes: [],
      pphConfig: {
        ...c.pphConfig,
        pph22Credit: 0,
        pph23Credit: 0,
        pph25Credit: 0,
        excludedAutoAccountCodes: [],
        rowOverrides: {},
        adjustments: [],
      },
      reconciliation: {
        ...c.reconciliation,
        statementEndingBalance: 0,
        depositInTransit: 0,
        outstandingChecks: 0,
        bankErrorCorrection: 0,
        bookInterestIncome: 0,
        bookBankAdminFee: 0,
        bookOtherCorrection: 0,
      },
    }));
  };

  const handleWipeAllToBlank = () => {
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(ACTIVE_CLIENT_KEY);
      localStorage.removeItem(CLIENT_PERIODS_KEY);
      localStorage.removeItem(CLIENT_PAGES_KEY);
    } catch {
      // ignore
    }
    const blank = createBlankClient({
      id: generateId('pt'),
      name: 'PT Klien Baru',
      businessType: 'dagang',
      isPkp: true,
    });
    setClients([blank]);
    setClientPeriods({ [blank.id]: getDefaultPeriodForYear(blank.fiscalYear) });
    setClientPages({ [blank.id]: 'dashboard' });
    setActiveClientId(blank.id);
  };

  const handleResetToDemoData = () => {
    const demo = createSampleClients();
    setClients(demo);
    const nextPeriods: Record<string, PeriodRange> = {};
    const nextPages: Record<string, ActivePage> = {};
    for (const c of demo) {
      nextPeriods[c.id] = getDefaultPeriodForYear(c.fiscalYear);
      nextPages[c.id] = 'dashboard';
    }
    setClientPeriods(nextPeriods);
    setClientPages(nextPages);
    setActiveClientId(demo[0].id);
  };

  const handleExportExcel = () => {
    exportFullFinancialWorkbook(activeClient, startDate, endDate);
  };

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      <Sidebar
        activePage={activePage}
        onNavigate={setActivePage}
        clients={clients}
        activeClient={activeClient}
        onSelectClient={setActiveClientId}
        onOpenClientModal={() => setClientModalOpen(true)}
        onOpenAiModal={() => setAiModalOpen(true)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          activePage={activePage}
          activeClient={activeClient}
          startDate={startDate}
          endDate={endDate}
          onStartDateChange={setStartDate}
          onEndDateChange={setEndDate}
          onExportExcel={handleExportExcel}
          onOpenClientModal={() => setClientModalOpen(true)}
          onTogglePkp={handleToggleActiveClientPkp}
          onOpenAiModal={() => setAiModalOpen(true)}
          onOpenWipeModal={() => setWipeModalOpen(true)}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        {/* Multi-PT Simultaneous Database Switcher Bar */}
        <nav
          aria-label="Workspace Multi-PT"
          className="bg-white border-b border-slate-200 px-4 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-2 no-print"
        >
          <div className="flex items-center gap-1.5 overflow-x-auto min-w-0 flex-1 py-0.5">
            <span className="text-[11px] font-medium text-slate-500 whitespace-nowrap shrink-0 mr-1">
              Database PT ({clients.length}):
            </span>
            {clients.map((c) => {
              const isSelected = c.id === activeClient.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setActiveClientId(c.id)}
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs transition-colors whitespace-nowrap shrink-0 ${
                    isSelected
                      ? 'bg-navy-800 border-navy-800 text-white font-semibold'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-navy-50 hover:border-navy-200 hover:text-navy-900'
                  }`}
                >
                  <Building2 className={`w-3.5 h-3.5 shrink-0 ${isSelected ? 'text-gold-300' : 'text-slate-400'}`} />
                  <span>{c.name}</span>
                  <span className={`text-[11px] ${isSelected ? 'text-gold-200' : 'text-slate-500'}`}>
                    {BUSINESS_TYPE_LABELS[c.businessType].replace('Perusahaan ', '')} · {c.isPkp ? 'PKP' : 'Non-PKP'} · {c.fiscalYear}
                  </span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setClientModalOpen(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-dashed border-gold-400 bg-gold-50/60 hover:bg-gold-50 text-xs font-medium text-navy-900 whitespace-nowrap shrink-0"
              title="Tambah, duplikat, edit, atau muat backup PT"
            >
              <Plus className="w-3.5 h-3.5 text-gold-600" />
              <span>PT Baru / Kelola</span>
            </button>
          </div>

          <div className="xl:hidden flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 text-xs shrink-0">
            <span className="text-slate-500">Periode:</span>
            <input
              type="date"
              aria-label="Tanggal mulai periode"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="bg-transparent font-mono text-slate-800 focus:outline-none"
            />
            <span className="text-slate-400">s/d</span>
            <input
              type="date"
              aria-label="Tanggal akhir periode"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="bg-transparent font-mono text-slate-800 focus:outline-none"
            />
          </div>
        </nav>

        <main className="flex-1 p-4 lg:p-8 max-w-[1440px] w-full mx-auto">
          {activePage === 'dashboard' && (
            <DashboardView
              key={activeClient.id}
              client={activeClient}
              startDate={startDate}
              endDate={endDate}
              onNavigate={setActivePage}
              onOpenClientModal={() => setClientModalOpen(true)}
              onTogglePkp={handleToggleActiveClientPkp}
              onOpenAiModal={() => setAiModalOpen(true)}
            />
          )}

          {(activePage === 'penjualan' ||
            activePage === 'pembelian' ||
            activePage === 'biaya' ||
            activePage === 'jurnal') && (
            <TransactionsView
              key={activeClient.id}
              mode={activePage}
              client={activeClient}
              startDate={startDate}
              endDate={endDate}
              onAddSale={handleAddSale}
              onDeleteSale={handleDeleteSale}
              onSettleReceivable={handleSettleReceivable}
              onAddPurchase={handleAddPurchase}
              onDeletePurchase={handleDeletePurchase}
              onSettlePayable={handleSettlePayable}
              onAddExpense={handleAddExpense}
              onDeleteExpense={handleDeleteExpense}
              onAddManualJournal={handleAddManualJournal}
              onDeleteJournal={handleDeleteJournal}
              onSaveOpeningBalances={handleSaveOpeningBalances}
              onCloseFiscalYear={handleCloseFiscalYear}
              onClearModuleData={handleClearModuleData}
            />
          )}

          {activePage === 'persediaan' && (
            <PersediaanProduksiView
              key={activeClient.id}
              client={activeClient}
              onAddInventoryItem={handleAddInventoryItem}
              onDeleteInventoryItem={handleDeleteInventoryItem}
              onRecordMovement={handleRecordInventoryMovement}
              onPostManufacturingTransfer={handlePostManufacturingTransfer}
            />
          )}

          {activePage === 'mutasi' && (
            <MutasiRekeningView
              key={activeClient.id}
              client={activeClient}
              onAddMutation={handleAddMutation}
              onImportMutations={handleImportMutations}
              onPostMutationToJournal={handlePostMutationToJournal}
              onDeleteMutation={handleDeleteMutation}
              onClearAllMutations={handleClearAllMutations}
            />
          )}

          {(activePage === 'laba-rugi' ||
            activePage === 'neraca' ||
            activePage === 'buku-besar') && (
            <ReportsView
              key={activeClient.id}
              mode={activePage}
              client={activeClient}
              startDate={startDate}
              endDate={endDate}
              onExportExcel={handleExportExcel}
            />
          )}

          {activePage === 'arus-kas' && (
            <ArusKasEkuitasView
              key={activeClient.id}
              client={activeClient}
              startDate={startDate}
              endDate={endDate}
              onUpdateCalkNotes={handleUpdateCalkNotes}
              onExportExcel={handleExportExcel}
            />
          )}

          {activePage === 'aset-tetap' && (
            <AsetTetapView
              key={activeClient.id}
              client={activeClient}
              onAddFixedAsset={handleAddFixedAsset}
              onDeleteFixedAsset={handleDeleteFixedAsset}
              onPostMonthlyDepreciation={handlePostMonthlyDepreciation}
            />
          )}

          {activePage === 'ppn-potput' && (
            <PpnPotputView
              key={activeClient.id}
              client={activeClient}
              startDate={startDate}
              endDate={endDate}
              onAddWithholdingTax={handleAddWithholdingTax}
              onToggleWithholdingStatus={handleToggleWithholdingStatus}
              onDeleteWithholdingTax={handleDeleteWithholdingTax}
            />
          )}

          {activePage === 'pph-badan' && (
            <PphBadanView
              key={activeClient.id}
              client={activeClient}
              startDate={startDate}
              endDate={endDate}
              onUpdatePphConfig={handleUpdatePphConfig}
              onExportExcel={handleExportExcel}
            />
          )}

          {activePage === 'rekonsiliasi' && (
            <RekonsiliasiBankView
              key={activeClient.id}
              client={activeClient}
              endDate={endDate}
              onUpdateReconciliation={handleUpdateReconciliation}
              onCreateBankAdjustmentJournal={handleCreateBankAdjustmentJournal}
              onToggleMutationReconciled={handleToggleMutationReconciled}
            />
          )}

          {activePage === 'coa' && (
            <CoaManagerView
              key={activeClient.id}
              client={activeClient}
              onAddAccount={handleAddAccount}
              onUpdateAccount={handleUpdateAccount}
              onDeleteAccount={handleDeleteAccount}
              onApplyCoaTemplate={handleApplyCoaTemplate}
              onSyncMissingPsakAccounts={handleSyncMissingPsakAccounts}
            />
          )}

          {activePage === 'import-export' && (
            <ImportExportView
              key={activeClient.id}
              client={activeClient}
              allClients={clients}
              onImportSales={handleImportSales}
              onImportPurchases={handleImportPurchases}
              onImportExpenses={handleImportExpenses}
              onImportMutations={handleImportMutations}
              onImportJournals={handleImportJournals}
              onSaveOpeningBalances={handleSaveOpeningBalances}
              onImportInventory={handleImportInventory}
              onImportFixedAssets={handleImportFixedAssets}
              onImportWithholdingTaxes={handleImportWithholdingTaxes}
              onImportAccounts={handleImportAccounts}
              onRestoreClientJson={handleRestoreClientJson}
              onRestoreWorkspaceJson={handleRestoreWorkspaceJson}
              onExportExcel={handleExportExcel}
              onOpenWipeModal={() => setWipeModalOpen(true)}
            />
          )}
        </main>
      </div>

      <ClientModal
        isOpen={clientModalOpen}
        onClose={() => setClientModalOpen(false)}
        clients={clients}
        activeClientId={activeClient.id}
        onSelectClient={setActiveClientId}
        onCreateClient={handleCreateClient}
        onUpdateClient={handleUpdateClientMeta}
        onDuplicateClient={handleDuplicateClient}
        onRestoreJsonClients={handleRestoreWorkspaceJson}
        onDeleteClient={handleDeleteClient}
      />

      <ConfirmWipeModal
        isOpen={wipeModalOpen}
        onClose={() => setWipeModalOpen(false)}
        activeClient={activeClient}
        onClearActiveClientTransactions={handleClearActiveClientTransactions}
        onWipeAllToBlank={handleWipeAllToBlank}
        onResetToDemoData={handleResetToDemoData}
      />

      <AiAssistantModal
        key={`ai-${activeClient.id}`}
        isOpen={aiModalOpen}
        onClose={() => setAiModalOpen(false)}
        client={activeClient}
        startDate={startDate}
        endDate={endDate}
      />
    </div>
  );
}
