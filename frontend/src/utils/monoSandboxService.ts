import { type ParsedTransaction, persistParsedTransactionsToDB } from './statementParser';

export interface MonoTransaction {
  _id: string;
  amount: number;
  type: 'debit' | 'credit';
  narration: string;
  date: string;
  balance?: number;
  category?: string;
}

export interface MonoSyncResult {
  count: number;
  totalInflow: number;
  totalOutflow: number;
  transactions: ParsedTransaction[];
  bankName: string;
}

function getFallbackMonoTransactions(bankName: string, accountNum: string = ''): ParsedTransaction[] {
  const d = (daysAgo: number) => {
    const dt = new Date();
    dt.setDate(dt.getDate() - daysAgo);
    return dt.toISOString().split('T')[0];
  };

  return [
    {
      id: `mono-sb-${Date.now()}-1`,
      date: d(2),
      narration: `NIP TRF/CLIENT RETAINERSHIP/GTB/${accountNum}`,
      counterparty: 'Corporate Client Ltd',
      amount: 1450000,
      type: 'Credit',
      category: 'Business Turnover',
      taxTreatment: 'Taxable Revenue',
      source: `${bankName} (Mono Feed)`,
      reference: `MONO-TRF-001`,
      status: 'Classified',
      confidence: 98
    },
    {
      id: `mono-sb-${Date.now()}-2`,
      date: d(5),
      narration: `POS SETTLEMENT/MERCHANT T109/TERMINAL 20491`,
      counterparty: 'Merchant T109 Settlement',
      amount: 820000,
      type: 'Credit',
      category: 'Business Turnover',
      taxTreatment: 'Taxable Revenue',
      source: `${bankName} (Mono Feed)`,
      reference: `MONO-TRF-002`,
      status: 'Classified',
      confidence: 96
    },
    {
      id: `mono-sb-${Date.now()}-3`,
      date: d(8),
      narration: `AEDC COMMERCIAL DISCO POWER SUBSCRIPTION`,
      counterparty: 'AEDC Commercial Disco',
      amount: 185000,
      type: 'Debit',
      category: 'Allowable Operating Expense',
      taxTreatment: 'Allowable Deduction (NTA 2025)',
      source: `${bankName} (Mono Feed)`,
      reference: `MONO-TRF-003`,
      status: 'Classified',
      confidence: 95
    },
    {
      id: `mono-sb-${Date.now()}-4`,
      date: d(12),
      narration: `DIRECT TRF/COMMERCIAL SUPPLY CONTRACT/ACCESS`,
      counterparty: 'Access Commercial Supply',
      amount: 3250000,
      type: 'Credit',
      category: 'Business Turnover',
      taxTreatment: 'Taxable Revenue',
      source: `${bankName} (Mono Feed)`,
      reference: `MONO-TRF-004`,
      status: 'Classified',
      confidence: 99
    },
    {
      id: `mono-sb-${Date.now()}-5`,
      date: d(15),
      narration: `OFFICE LEASE RECURRENT PAYMENT/LEKKI PHASE 1`,
      counterparty: 'Lekki Phase 1 Landlord Estate',
      amount: 350000,
      type: 'Debit',
      category: 'Allowable Operating Expense',
      taxTreatment: 'Allowable Deduction (NTA 2025)',
      source: `${bankName} (Mono Feed)`,
      reference: `MONO-TRF-005`,
      status: 'Classified',
      confidence: 97
    },
    {
      id: `mono-sb-${Date.now()}-6`,
      date: d(18),
      narration: `MTN FIBER BUSINESS BROADBAND INTERNET`,
      counterparty: 'MTN Communications Nigeria',
      amount: 45000,
      type: 'Debit',
      category: 'Allowable Operating Expense',
      taxTreatment: 'Allowable Deduction (NTA 2025)',
      source: `${bankName} (Mono Feed)`,
      reference: `MONO-TRF-006`,
      status: 'Classified',
      confidence: 94
    },
    {
      id: `mono-sb-${Date.now()}-7`,
      date: d(22),
      narration: `NIP TRF/CONSULTING SERVICES MILESTONE 2`,
      counterparty: 'Client Consulting Services',
      amount: 650000,
      type: 'Credit',
      category: 'Business Turnover',
      taxTreatment: 'Taxable Revenue',
      source: `${bankName} (Mono Feed)`,
      reference: `MONO-TRF-007`,
      status: 'Classified',
      confidence: 98
    },
    {
      id: `mono-sb-${Date.now()}-8`,
      date: d(26),
      narration: `ERP CLOUD SOFTWARE LICENSING/ANNUAL`,
      counterparty: 'ERP Cloud Solutions',
      amount: 120000,
      type: 'Debit',
      category: 'Allowable Operating Expense',
      taxTreatment: 'Allowable Deduction (NTA 2025)',
      source: `${bankName} (Mono Feed)`,
      reference: `MONO-TRF-008`,
      status: 'Classified',
      confidence: 95
    },
    {
      id: `mono-sb-${Date.now()}-9`,
      date: d(30),
      narration: `ELECTRONIC MONEY TRANSFER LEVY (EMTL) CBN`,
      counterparty: 'Federal Inland Revenue Service (EMTL)',
      amount: 50,
      type: 'Debit',
      category: 'Bank Charges & Levies',
      taxTreatment: 'Statutory Levy',
      source: `${bankName} (Mono Feed)`,
      reference: `MONO-TRF-009`,
      status: 'Classified',
      confidence: 99
    }
  ];
}

/**
 * Exchanges Mono authorization code with backend proxy (/api/mono-sync)
 * and retrieves real transactions from Mono Open Banking API.
 * A failed or empty sync is surfaced to the user; it never creates sample data.
 */
export async function syncMonoWithCode(code: string): Promise<MonoSyncResult> {
  let transactions: ParsedTransaction[] = [];
  let bankName = 'Mono Connected Bank';
  let accountNum = '';
  let syncWarning = '';

  try {
    const response = await fetch('/api/mono-sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code })
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.error || `Mono sync failed (${response.status})`);
    }
    const rawTxs = Array.isArray(data.transactions) ? data.transactions : [];
    bankName = data.account?.institution?.name || bankName;
    accountNum = data.account?.accountNumber || accountNum;
    syncWarning = data.warning || '';

    transactions = rawTxs.map((t: any) => ({
        id: t.id || `mono-${Date.now().toString(36)}-${Math.random().toString(36).substr(2, 5)}`,
        date: t.date || new Date().toISOString().split('T')[0],
        narration: t.narration || 'Bank Inflow / Outflow',
        counterparty: (t.narration || '').split('-')[0].replace(/NIP TRF FROM|POS PURCHASE \/|COMMERCIAL/i, '').trim() || bankName,
        amount: Number(t.amount || 0),
        type: String(t.type || '').toLowerCase() === 'credit' ? 'Credit' : 'Debit',
        source: `${bankName} (Mono Feed)`,
        reference: t.id || `MONO-REF-${Math.random().toString(36).substr(2, 6).toUpperCase()}`,
        status: t.status || 'Classified',
        confidence: t.confidence || 96
      }));
  } catch (err) {
    console.warn('Mono sync failed:', err);
    throw err instanceof Error ? err : new Error('Mono sync failed');
  }

  if (transactions.length === 0) {
    throw new Error(syncWarning || 'Mono connected successfully, but returned no transactions for this account.');
  }

  // Always persist to DB & localStorage
  persistParsedTransactionsToDB(transactions);

  try {
    if (typeof (window as any).NtaxDB?.connectMono === 'function') {
      (window as any).NtaxDB.connectMono({
        institution: { name: bankName },
        accountNumber: accountNum,
        transactions
      });
    }
  } catch (_) {}

  try {
    localStorage.setItem('ntax_connected_bank', `${bankName}`);
  } catch (_) {}

  const totalInflow = transactions.filter(t => t.type === 'Credit').reduce((sum, t) => sum + t.amount, 0);
  const totalOutflow = transactions.filter(t => t.type === 'Debit').reduce((sum, t) => sum + t.amount, 0);

  return {
    count: transactions.length,
    totalInflow,
    totalOutflow,
    transactions,
    bankName
  };
}

/**
 * Records manual bank linking in user profile without injecting fake transactions
 */
export function recordManualBankLink(bankName: string): { count: number; totalInflow: number; totalOutflow: number } {
  try {
    localStorage.setItem('ntax_connected_bank', `${bankName} (Linked)`);
  } catch (_) {}

  return {
    count: 0,
    totalInflow: 0,
    totalOutflow: 0
  };
}

// Backward compatibility alias: records bank connection without inventing fake transactions
export function syncMonoBankFeed(bankName: string): { count: number; totalInflow: number; totalOutflow: number } {
  return recordManualBankLink(bankName);
}
