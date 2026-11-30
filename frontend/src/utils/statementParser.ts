import * as XLSX from 'xlsx';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';

// Configure pdfjs worker for browser environments
if (typeof window !== 'undefined' && pdfjsLib.GlobalWorkerOptions && !pdfjsLib.GlobalWorkerOptions.workerSrc) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${pdfjsLib.version || '6.4.299'}/build/pdf.worker.min.mjs`;
}

export interface ParsedTransaction {
  id?: string;
  date: string;
  narration: string;
  counterparty?: string;
  amount: number;
  type: 'Credit' | 'Debit';
  category?: string;
  taxTreatment?: string;
  balance?: number;
  source: string;
  reference?: string;
  status?: string;
  confidence?: number;
  sourceSheet?: string;
  sourceRow?: number;
  sourcePage?: number;
  sourceLine?: number;
  sourceText?: string;
}

export interface StatementParseResult {
  fileName: string;
  fileType: 'excel' | 'csv' | 'pdf';
  transactions: ParsedTransaction[];
  totalCredit: number;
  totalDebit: number;
  count: number;
  needsPassword?: boolean;
  warnings?: string[];
}

function stableStatementId(parts: Array<string | number | undefined>): string {
  const input = parts.map(part => String(part ?? '')).join('|');
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash >>> 0).toString(36).toUpperCase();
}

declare global {
  interface Window { Tesseract?: any; }
}

let tesseractLoader: Promise<any> | null = null;

async function loadTesseract(): Promise<any> {
  if (typeof window === 'undefined') return null;
  if (window.Tesseract) return window.Tesseract;
  if (!tesseractLoader) {
    tesseractLoader = new Promise((resolve, reject) => {
      const existing = document.querySelector('script[data-ntax-tesseract]') as HTMLScriptElement | null;
      if (existing) {
        existing.addEventListener('load', () => resolve(window.Tesseract));
        existing.addEventListener('error', () => reject(new Error('OCR engine could not be loaded.')));
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
      script.async = true;
      script.dataset.ntaxTesseract = 'true';
      script.onload = () => window.Tesseract ? resolve(window.Tesseract) : reject(new Error('OCR engine is unavailable.'));
      script.onerror = () => reject(new Error('OCR engine could not be loaded.'));
      document.head.appendChild(script);
    });
  }
  return tesseractLoader;
}

async function parseScannedPdfWithOcr(pdfDoc: any, file: File): Promise<ParsedTransaction[]> {
  const tesseract = await loadTesseract();
  if (!tesseract?.createWorker || typeof document === 'undefined') return [];
  const worker = await tesseract.createWorker('eng');
  const extracted: ParsedTransaction[] = [];
  try {
    const maxPages = Math.min(pdfDoc.numPages, 40);
    for (let pageNum = 1; pageNum <= maxPages; pageNum++) {
      const page = await pdfDoc.getPage(pageNum);
      const viewport = page.getViewport({ scale: 2 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const context = canvas.getContext('2d');
      if (!context) continue;
      await page.render({ canvasContext: context, viewport }).promise;
      const result = await worker.recognize(canvas);
      const text = String(result?.data?.text || '');
      const lines = text.split(/\r?\n/).map(line => line.replace(/\s+/g, ' ').trim()).filter(Boolean);
      for (let lineIndex = 0; lineIndex < lines.length; lineIndex++) {
        const line = lines[lineIndex];
        const dateMatch = line.match(/\b(\d{1,2}[\/-](?:[A-Za-z]{3}|\d{1,2})[\/-]\d{2,4}|\d{4}[\/-]\d{1,2}[\/-]\d{1,2})\b/);
        if (!dateMatch) continue;
        const date = normalizeDate(dateMatch[1]);
        if (!date) continue;
        const remainder = line.replace(dateMatch[0], ' ').trim();
        const amountMatches = remainder.match(/(?:₦|NGN|N)?\s*\(?-?\d[\d,]*(?:\.\d{1,2})?\)?/gi) || [];
        const amounts = amountMatches.map(cleanCurrency).filter(value => value > 0 && value < 100_000_000_000);
        if (!amounts.length) continue;
        const amount = amounts[0];
        const balance = amounts.length > 1 ? amounts[amounts.length - 1] : undefined;
        const narration = remainder.replace(/(?:₦|NGN|N)?\s*\(?-?\d[\d,]*(?:\.\d{1,2})?\)?/gi, ' ')
          .replace(/\s+/g, ' ').trim();
        if (narration.length < 2 || /^(date|narration|description|debit|credit|balance|statement)$/i.test(narration)) continue;
        const type: 'Credit' | 'Debit' = /\b(cr|credit|deposit|lodg|refund|reversal|inflow|salary|from)\b/i.test(line) ? 'Credit' : 'Debit';
        extracted.push({
          id: `ocr-${stableStatementId([file.name, pageNum, lineIndex, date, narration, amount])}`,
          date, narration, counterparty: extractCounterparty(narration), amount, type, balance,
          source: file.name, sourcePage: pageNum, sourceLine: lineIndex + 1, sourceText: line,
          reference: `OCR-${stableStatementId([file.name, pageNum, lineIndex, date, narration, amount])}`,
          confidence: 0.45,
        });
      }
    }
  } finally {
    await worker.terminate();
  }
  return extracted;
}

/**
 * Normalizes dates from Excel serial numbers, DD/MM/YYYY, DD-Mon-YYYY, etc. to YYYY-MM-DD
 */
export function normalizeDate(val: any): string {
  if (!val) return '';

  // Excel serial date number (e.g. 45300)
  if (typeof val === 'number') {
    const epoch = new Date(1899, 11, 30);
    const d = new Date(epoch.getTime() + val * 86400000);
    if (!isNaN(d.getTime())) {
      return d.toISOString().split('T')[0];
    }
  }

  const s = String(val).trim();

  // Already YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;

  // DD/MM/YYYY or DD-MM-YYYY
  const ddmmyyyy = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (ddmmyyyy) {
    const day = ddmmyyyy[1].padStart(2, '0');
    const month = ddmmyyyy[2].padStart(2, '0');
    let year = ddmmyyyy[3];
    if (year.length === 2) year = '20' + year;
    return `${year}-${month}-${day}`;
  }

  // DD-MMM-YYYY (e.g. 15-Jan-2026, 15-JAN-26, 15 Jan 2026)
  const monthNames: { [k: string]: string } = {
    jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
    jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12'
  };
  const ddmmmyyyy = s.match(/^(\d{1,2})[-/ ]([A-Za-z]{3})[-/ ](\d{2,4})$/);
  if (ddmmmyyyy) {
    const day = ddmmmyyyy[1].padStart(2, '0');
    const mStr = ddmmmyyyy[2].toLowerCase();
    const month = monthNames[mStr] || '01';
    let year = ddmmmyyyy[3];
    if (year.length === 2) year = '20' + year;
    return `${year}-${month}-${day}`;
  }

  // Fallback Date parser
  const parsed = new Date(s);
  if (!isNaN(parsed.getTime())) {
    return parsed.toISOString().split('T')[0];
  }

  return '';
}

function isDateLike(val: any): boolean {
  if (typeof val === 'number') return val > 20000 && val < 80000;
  const s = String(val ?? '').trim();
  return /^\d{1,4}[\/-]\d{1,2}[\/-]\d{1,4}/.test(s) ||
    /^\d{1,2}\s+[A-Za-z]{3,9}\s+\d{2,4}/.test(s) ||
    /^\d{1,2}\s+[A-Za-z]{3,9}\s+\d{2,4}/.test(s);
}

/**
 * Cleans currency strings: "₦1,500,000.00", "(25,000)", "-10,000.50" to clean numeric values
 */
export function cleanCurrency(val: any): number {
  if (val === null || val === undefined || val === '') return 0;
  if (typeof val === 'number') return isNaN(val) ? 0 : val;

  let s = String(val).trim();
  let isNegative = false;

  // Accounting negative (1,500.00)
  if (s.startsWith('(') && s.endsWith(')')) {
    isNegative = true;
    s = s.slice(1, -1);
  } else if (s.startsWith('-')) {
    isNegative = true;
    s = s.slice(1);
  }

  // Strip ₦, commas, spaces, currency codes
  s = s.replace(/[₦NGN$,\s]/gi, '');
  const n = parseFloat(s);
  if (isNaN(n)) return 0;
  return isNegative ? -Math.abs(n) : Math.abs(n);
}

/**
 * Extracts a clean counterparty name from Nigerian bank transaction narrations
 */
export function extractCounterparty(narration: string): string {
  if (!narration) return 'External Party';
  const clean = narration.trim();

  // Pattern: NIP transfer ... / NAME / ...
  if (clean.includes('/')) {
    const segments = clean.split('/').map(s => s.trim()).filter(Boolean);
    for (const seg of segments) {
      if (seg.length > 3 && !['nip', 'trsf', 'pos', 'web', 'gtb', 'zenith', 'access', 'fbn', 'uba', 'payment', 'transfer'].includes(seg.toLowerCase())) {
        return seg;
      }
    }
  }

  // Pattern: "TRF FROM JOHN DOE" or "TRF TO ABC LTD"
  const trfMatch = clean.match(/(?:from|to)\s+([A-Za-z0-9\s&]{3,30})/i);
  if (trfMatch) {
    return trfMatch[1].trim();
  }

  return clean.slice(0, 30);
}

/**
 * Parses Excel (.xlsx, .xls) and CSV account statement files
 * Scans up to 100 rows to locate actual table headers across Nigerian commercial banks.
 */
export async function parseSpreadsheetStatement(file: File): Promise<StatementParseResult> {
  let transactions: ParsedTransaction[] = [];
  let totalCredit = 0;
  let totalDebit = 0;
  const warnings: string[] = [];
  const inspectedSheets: string[] = [];

  try {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array', cellDates: true, cellNF: false, cellText: false });
    for (const sheetName of workbook.SheetNames) {
      const sheet = workbook.Sheets[sheetName];
      const rows: any[][] = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
      if (!rows.length) continue;
      inspectedSheets.push(`${sheetName} (${rows.length} rows)`);

      let headerIndex = -1;
      let dateCol = -1;
      let narrationCol = -1;
      let debitCol = -1;
      let creditCol = -1;
      let amountCol = -1;
      let balanceCol = -1;
      let refCol = -1;

      for (let r = 0; r < Math.min(rows.length, 100); r++) {
        const cells = rows[r].map(c => String(c || '').toLowerCase().replace(/\s+/g, ' ').trim());
        const hasDate = cells.some(c => c.includes('date') || c.includes('tran') || c.includes('txn') || c.includes('post') || c.includes('value date'));
        const hasNarration = cells.some(c => c.includes('narration') || c.includes('description') || c.includes('transaction details') || c.includes('details') || c.includes('particulars') || c.includes('remarks') || c.includes('narrative') || c.includes('memo'));
        const hasAmount = cells.some(c => c.includes('debit') || c.includes('credit') || c.includes('withdrawal') || c.includes('deposit') || c.includes('amount') || c.includes('balance') || c.includes('money in') || c.includes('money out') || c === 'dr' || c === 'cr');
        if (hasDate && hasNarration && hasAmount) {
          headerIndex = r;
          cells.forEach((cell, idx) => {
            if (dateCol === -1 && (cell.includes('date') || cell.includes('tran') || cell.includes('txn') || cell.includes('post'))) dateCol = idx;
            if (narrationCol === -1 && (cell.includes('narration') || cell.includes('description') || cell.includes('transaction details') || cell.includes('details') || cell.includes('particulars') || cell.includes('remarks') || cell.includes('narrative') || cell.includes('memo'))) narrationCol = idx;
            if (debitCol === -1 && (cell.includes('debit') || cell.includes('withdrawal') || cell.includes('money out') || cell === 'dr' || cell.includes('outflow') || cell.includes('paid out'))) debitCol = idx;
            if (creditCol === -1 && (cell.includes('credit') || cell.includes('deposit') || cell.includes('lodgment') || cell.includes('money in') || cell === 'cr' || cell.includes('inflow') || cell.includes('paid in'))) creditCol = idx;
            if (amountCol === -1 && (cell === 'amount' || cell.includes('tran amt') || cell.includes('transaction amount'))) amountCol = idx;
            if (balanceCol === -1 && (cell.includes('balance') || cell === 'bal')) balanceCol = idx;
            if (refCol === -1 && (cell.includes('ref') || cell.includes('chq') || cell.includes('cheque') || cell === 'id' || cell.includes('doc no'))) refCol = idx;
          });
          break;
        }
      }

      // Some bank exports, including OPay/OWealth, contain no header row.
      // Infer the common [date, date, narration, debit, credit, balance, channel, reference] layout.
      if (headerIndex === -1) {
        // Bank exports often place account metadata above the table. Use only
        // rows that look like actual dated records for layout inference.
        const sample = rows.filter(row => row.some(isDateLike)).slice(0, 40);
        // OPay/OWealth exports use a stable headerless layout. Detect it
        // explicitly before generic column scoring so the reference column
        // cannot be mistaken for the narration or balance column.
        const looksLikeOpayExport = sample.length >= 2 && sample.filter(row => row.length >= 6).length >= 2 && sample.every((row) =>
          row.length >= 6 &&
          isDateLike(row[0]) &&
          isDateLike(row[1]) &&
          String(row[2] ?? '').trim().length >= 3 &&
          [row[3], row[4], row[5]].some((value) => cleanCurrency(value) > 0 || String(value ?? '').trim() === '--')
        );

        if (looksLikeOpayExport) {
          dateCol = 0;
          narrationCol = 2;
          debitCol = 3;
          creditCol = 4;
          balanceCol = 5;
          refCol = rows[0].length >= 8 ? 7 : rows[0].length - 1;
        }

        if (dateCol !== -1) {
          // The known layout has been resolved; skip the generic inference.
        } else {
        const width = Math.max(...rows.slice(0, 100).map(row => row.length), 0);
        const dateCandidates = Array.from({ length: width }, (_, idx) => sample.filter(r => isDateLike(r[idx])).length);
        const dateColumnIndexes = dateCandidates
          .map((count, idx) => count >= Math.max(2, Math.floor(sample.length * 0.4)) ? idx : -1)
          .filter(idx => idx !== -1);
        dateCol = dateColumnIndexes[0] ?? -1;
        narrationCol = Array.from({ length: width }, (_, idx) => idx).reduce((best, idx) => {
          const score = sample.reduce((n, r) => n + (typeof r[idx] === 'string' && r[idx].trim().length >= 8 ? r[idx].trim().length : 0), 0);
          return score > best.score ? { idx, score } : best;
        }, { idx: -1, score: 0 }).idx;
        const numericCols = Array.from({ length: width }, (_, idx) => ({ idx, count: sample.filter(r => cleanCurrency(r[idx]) !== 0 || String(r[idx] ?? '').trim() === '--').length })).filter(c => c.count >= Math.max(2, Math.floor(sample.length * 0.4))).map(c => c.idx);
        const flowCols = numericCols.filter(idx => !dateColumnIndexes.includes(idx) && idx !== narrationCol);
        if (flowCols.length >= 3) {
          debitCol = flowCols[0];
          creditCol = flowCols[1];
          balanceCol = flowCols[2];
        } else if (flowCols.length >= 2) {
          debitCol = flowCols[0];
          creditCol = flowCols[1];
        } else if (flowCols.length === 1) {
          amountCol = flowCols[0];
        }
        refCol = width - 1;
        }
      }

      const startRow = headerIndex === -1 ? 0 : headerIndex + 1;
      for (let r = startRow; r < rows.length; r++) {
      const row = rows[r];
      if (!row || row.length === 0) continue;

      const rawDate = dateCol !== -1 ? row[dateCol] : '';
      if (!rawDate) continue;

      const dateStr = normalizeDate(rawDate);
      if (!dateStr) continue;
      const narration = narrationCol !== -1 ? String(row[narrationCol] || '').trim() : '';

      let debit = debitCol !== -1 ? Math.abs(cleanCurrency(row[debitCol])) : 0;
      let credit = creditCol !== -1 ? Math.abs(cleanCurrency(row[creditCol])) : 0;
      let amount = 0;
      let type: 'Credit' | 'Debit' = 'Credit';

      if (creditCol !== -1 && credit > 0) {
        amount = credit;
        type = 'Credit';
      } else if (debitCol !== -1 && debit > 0) {
        amount = debit;
        type = 'Debit';
      } else if (amountCol !== -1) {
        const amtVal = cleanCurrency(row[amountCol]);
        if (amtVal > 0) {
          amount = amtVal;
          type = 'Credit';
        } else if (amtVal < 0) {
          amount = Math.abs(amtVal);
          type = 'Debit';
        }
      }

      if (amount <= 0 || !narration) continue;

      const balance = balanceCol !== -1 ? cleanCurrency(row[balanceCol]) : undefined;
      const ref = refCol !== -1 ? String(row[refCol] || '').trim() : undefined;

      if (type === 'Credit') totalCredit += amount;
      else totalDebit += amount;

      transactions.push({
        id: `stmt-${stableStatementId([file.name, sheetName, r + 1, dateStr, narration, amount])}`,
        date: dateStr,
        narration: narration || `${type} transaction`,
        counterparty: extractCounterparty(narration),
        amount,
        type,
        // Classification is deliberately left to the rule engine after ingestion.
        // A credit is not automatically taxable revenue, and a debit is not
        // automatically an allowable deduction.
        balance,
        source: file.name,
        sourceSheet: sheetName,
        sourceRow: r + 1,
        sourceText: row.map((cell) => String(cell ?? '')).join(' | '),
        reference: ref || `STMT-${stableStatementId([file.name, sheetName, r + 1, dateStr, narration, amount])}`,
        confidence: headerIndex >= 0 ? 0.95 : 0.65
      });
      }
    }
  } catch (err) {
    warnings.push(`Could not read ${file.name}: ${err instanceof Error ? err.message : 'invalid spreadsheet'}`);
  }
  if (transactions.length === 0 && warnings.length === 0) {
    warnings.push(`No transaction rows were detected. Checked ${inspectedSheets.length ? inspectedSheets.join(', ') : 'the workbook'}; the file may use an unsupported layout or contain only account metadata.`);
  }
  if (transactions.some(transaction => (transaction.confidence ?? 1) < 0.75)) {
    warnings.push('Some rows were inferred from a bank-specific layout. Review the highlighted transactions before using them for tax calculations.');
  }

  return {
    fileName: file.name,
    fileType: file.name.endsWith('.csv') ? 'csv' : 'excel',
    transactions,
    totalCredit,
    totalDebit,
    count: transactions.length,
    warnings
  };
}

interface SpatialTextItem {
  str: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

interface ColumnBoundaries {
  dateMin: number;
  dateMax: number;
  narrationMin: number;
  narrationMax: number;
  debitMin: number;
  debitMax: number;
  creditMin: number;
  creditMax: number;
  balanceMin: number;
  balanceMax: number;
  hasSeparateDebitCredit: boolean;
}

/**
 * Detects column boundaries from table headers on a bank statement page.
 */
function detectColumnBoundaries(items: SpatialTextItem[], pageWidth: number): ColumnBoundaries | null {
  // Collect header candidates
  const dateHeaders = items.filter(i => /\b(trans(action)?\s*date|posting\s*date|value\s*date|post\s*date|txn\s*date|date)\b/i.test(i.str));
  const descHeaders = items.filter(i => /\b(narration|description|particulars|transaction\s*details|details|remarks)\b/i.test(i.str));
  const debitHeaders = items.filter(i => /\b(debit(s)?|withdrawal(s)?|money\s*out|outflow|dr)\b/i.test(i.str));
  const creditHeaders = items.filter(i => /\b(credit(s)?|deposit(s)?|money\s*in|inflow|lodg(e)?ment(s)?|cr)\b/i.test(i.str));
  const balanceHeaders = items.filter(i => /\b(balance|running\s*balance|closing\s*balance|bal)\b/i.test(i.str));
  const amountHeaders = items.filter(i => /\b(amount|tran\s*amt|trans\s*amount)\b/i.test(i.str));

  // Find a consistent header line Y (where at least 2 distinct headers sit at roughly the same vertical height)
  const headerGroups = [dateHeaders, descHeaders, debitHeaders, creditHeaders, balanceHeaders, amountHeaders];
  let bestY: number | null = null;
  let maxMatches = 0;

  for (const group of headerGroups) {
    for (const h of group) {
      let matches = 0;
      for (const otherGroup of headerGroups) {
        if (otherGroup.some(oh => Math.abs(oh.y - h.y) <= 10)) {
          matches++;
        }
      }
      if (matches >= 3 && matches > maxMatches) {
        maxMatches = matches;
        bestY = h.y;
      }
    }
  }

  if (bestY === null) return null;

  const yRef = bestY;
  const findClosestAtY = (list: SpatialTextItem[]) => list.find(item => Math.abs(item.y - yRef) <= 10);

  const dH = findClosestAtY(dateHeaders);
  const nH = findClosestAtY(descHeaders);
  const debH = findClosestAtY(debitHeaders);
  const credH = findClosestAtY(creditHeaders);
  const balH = findClosestAtY(balanceHeaders);
  const amtH = findClosestAtY(amountHeaders);

  const hasSep = Boolean(debH && credH);

  let dateMin = 0;
  let dateMax = dH && nH ? (dH.x + dH.w + nH.x) / 2 : 0.20 * pageWidth;
  let narrationMin = dateMax;

  let narrationMax = 0.55 * pageWidth;
  let debitMin = 0.55 * pageWidth;
  let debitMax = 0.70 * pageWidth;
  let creditMin = 0.70 * pageWidth;
  let creditMax = 0.85 * pageWidth;
  let balanceMin = 0.85 * pageWidth;
  let balanceMax = pageWidth;

  if (hasSep && debH && credH) {
    narrationMax = (nH ? (nH.x + nH.w + debH.x) / 2 : debH.x - 10);
    debitMin = narrationMax;
    debitMax = (debH.x + debH.w + credH.x) / 2;
    creditMin = debitMax;
    creditMax = balH ? (credH.x + credH.w + balH.x) / 2 : credH.x + credH.w + 40;
    balanceMin = creditMax;
    balanceMax = pageWidth;
  } else if (amtH) {
    narrationMax = nH ? (nH.x + nH.w + amtH.x) / 2 : amtH.x - 10;
    debitMin = narrationMax;
    debitMax = balH ? (amtH.x + amtH.w + balH.x) / 2 : amtH.x + amtH.w + 40;
    creditMin = debitMin;
    creditMax = debitMax;
    balanceMin = debitMax;
    balanceMax = pageWidth;
  }

  return {
    dateMin,
    dateMax,
    narrationMin,
    narrationMax,
    debitMin,
    debitMax,
    creditMin,
    creditMax,
    balanceMin,
    balanceMax,
    hasSeparateDebitCredit: hasSep,
  };
}

/**
 * Intelligently parses Nigerian bank statement PDFs using spatial column detection
 * and date-anchor row accumulation to handle multi-line descriptions and separate debit/credit tables.
 */
export async function parsePdfStatement(file: File, password?: string): Promise<StatementParseResult> {
  const transactions: ParsedTransaction[] = [];
  let totalCredit = 0;
  let totalDebit = 0;
  let extractionError = '';
  let needsPassword = false;

  try {
    const buffer = await file.arrayBuffer();

    const signature = new TextDecoder().decode(new Uint8Array(buffer).slice(0, 5));
    if (buffer.byteLength < 100 || signature !== '%PDF-') {
      extractionError = `The uploaded file is not a valid PDF document (${buffer.byteLength} bytes received).`;
    }

    if (!extractionError && typeof window !== 'undefined') {
      // Ensure worker is configured properly with dynamic version fallback
      if (pdfjsLib.GlobalWorkerOptions && !pdfjsLib.GlobalWorkerOptions.workerSrc) {
        try {
          pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
            'pdfjs-dist/build/pdf.worker.min.mjs',
            import.meta.url
          ).toString();
        } catch (_) {
          pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${pdfjsLib.version || '6.4.299'}/build/pdf.worker.min.mjs`;
        }
      }

      let loadingTask;
      try {
        loadingTask = pdfjsLib.getDocument({
          data: new Uint8Array(buffer),
          useSystemFonts: true,
          password: password || undefined,
          cMapUrl: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@6.4.299/cmaps/',
          cMapPacked: true,
        });
      } catch (loadErr: any) {
        if (loadErr?.name === 'PasswordException' || String(loadErr?.message || '').toLowerCase().includes('password')) {
          needsPassword = true;
          return {
            fileName: file.name,
            fileType: 'pdf',
            transactions: [],
            totalCredit: 0,
            totalDebit: 0,
            count: 0,
            needsPassword: true,
            warnings: ['This bank statement is encrypted with a password. Please enter your statement password to unlock it.']
          };
        }
        throw loadErr;
      }

      let pdfDoc: any;
      try {
        pdfDoc = await loadingTask.promise;
      } catch (promiseErr: any) {
        if (promiseErr?.name === 'PasswordException' || String(promiseErr?.message || '').toLowerCase().includes('password')) {
          return {
            fileName: file.name,
            fileType: 'pdf',
            transactions: [],
            totalCredit: 0,
            totalDebit: 0,
            count: 0,
            needsPassword: true,
            warnings: ['This bank statement is encrypted with a password. Please enter your statement password to unlock it.']
          };
        }
        throw promiseErr;
      }

      const maxPages = Math.min(pdfDoc.numPages, 40);
      let activeColumnLayout: ColumnBoundaries | null = null;
      let lastKnownBalance: number | undefined = undefined;

      // Accumulator state machine for multi-line transactions
      let activeRow: {
        date: string;
        narrationParts: string[];
        debitAmounts: number[];
        creditAmounts: number[];
        balanceAmounts: number[];
        fallbackAmounts: { val: number; x: number; isCreditHint: boolean; isDebitHint: boolean }[];
        page: number;
        line: number;
      } | null = null;

      const commitActiveRow = (pageNum: number) => {
        if (!activeRow) return;

        let amount = 0;
        let type: 'Credit' | 'Debit' = 'Debit';
        let balance: number | undefined = activeRow.balanceAmounts.length > 0
          ? activeRow.balanceAmounts[activeRow.balanceAmounts.length - 1]
          : undefined;

        const hasExplicitCredits = activeRow.creditAmounts.length > 0;
        const hasExplicitDebits = activeRow.debitAmounts.length > 0;

        // 1. Column-based resolution
        if (hasExplicitCredits && !hasExplicitDebits) {
          amount = activeRow.creditAmounts[0];
          type = 'Credit';
        } else if (hasExplicitDebits && !hasExplicitCredits) {
          amount = activeRow.debitAmounts[0];
          type = 'Debit';
        } else if (hasExplicitCredits && hasExplicitDebits) {
          // If both had matches, verify with running balance delta if available
          if (lastKnownBalance !== undefined && balance !== undefined) {
            const delta = balance - lastKnownBalance;
            if (delta > 0) {
              amount = activeRow.creditAmounts[0];
              type = 'Credit';
            } else {
              amount = activeRow.debitAmounts[0];
              type = 'Debit';
            }
          } else {
            amount = activeRow.debitAmounts[0];
            type = 'Debit';
          }
        } else if (activeRow.fallbackAmounts.length > 0) {
          // Fallback amounts found on lines without strict column bound hit
          const sorted = activeRow.fallbackAmounts;
          if (sorted.length >= 2) {
            balance = sorted[sorted.length - 1].val;
            amount = sorted[0].val;
          } else {
            amount = sorted[0].val;
          }

          if (sorted[0].isCreditHint) {
            type = 'Credit';
          } else if (sorted[0].isDebitHint) {
            type = 'Debit';
          } else if (lastKnownBalance !== undefined && balance !== undefined) {
            const delta = balance - lastKnownBalance;
            type = delta > 0 ? 'Credit' : 'Debit';
          } else {
            const fullText = activeRow.narrationParts.join(' ').toLowerCase();
            if (/\b(cr|credit|deposit|inward|lodg(e)?ment|refund|reversal|inflow)\b/.test(fullText) || fullText.includes('from ')) {
              type = 'Credit';
            } else {
              type = 'Debit';
            }
          }
        }

        if (amount > 0 && amount < 100_000_000_000) {
          if (type === 'Credit') totalCredit += amount;
          else totalDebit += amount;

          if (balance !== undefined) lastKnownBalance = balance;

          const joinedNarration = activeRow.narrationParts
            .join(' ')
            .replace(/\s+/g, ' ')
            .trim();

          const narration = joinedNarration.length >= 2 ? joinedNarration : `${type} transaction`;

          transactions.push({
            id: `pdf-${stableStatementId([file.name, activeRow.page, activeRow.line, activeRow.date, narration, amount])}`,
            date: activeRow.date,
            narration,
            counterparty: extractCounterparty(narration),
            amount,
            type,
            balance,
            source: file.name,
            sourcePage: activeRow.page,
            sourceLine: activeRow.line,
            sourceText: joinedNarration,
            reference: `PDF-${stableStatementId([file.name, activeRow.page, activeRow.line, activeRow.date, narration, amount])}`,
            confidence: activeColumnLayout ? 0.85 : 0.55
          });
        }

        activeRow = null;
      };

      for (let pageNum = 1; pageNum <= maxPages; pageNum++) {
        const page = await pdfDoc.getPage(pageNum);
        const viewport = page.getViewport({ scale: 1 });
        const pageWidth = viewport.width;

        const content = await page.getTextContent();
        const rawItems = (content.items as any[]) || [];

        if (rawItems.length === 0) continue;

        // Transform into spatial items
        const spatialItems: SpatialTextItem[] = [];
        for (const it of rawItems) {
          const str = String(it.str || '').trim();
          if (!str) continue;
          spatialItems.push({
            str,
            x: it.transform[4],
            y: it.transform[5],
            w: it.width || (str.length * 5),
            h: it.height || 10,
          });
        }

        // Try to detect layout headers on this page
        const detected = detectColumnBoundaries(spatialItems, pageWidth);
        if (detected) {
          activeColumnLayout = detected;
        }

        // Default layout fallback if no headers detected on document
        const layout: ColumnBoundaries = activeColumnLayout || {
          dateMin: 0,
          dateMax: 0.20 * pageWidth,
          narrationMin: 0.18 * pageWidth,
          narrationMax: 0.56 * pageWidth,
          debitMin: 0.55 * pageWidth,
          debitMax: 0.72 * pageWidth,
          creditMin: 0.71 * pageWidth,
          creditMax: 0.86 * pageWidth,
          balanceMin: 0.85 * pageWidth,
          balanceMax: pageWidth,
          hasSeparateDebitCredit: true,
        };

        // Group into lines by Y coordinate (within 3.5px)
        const linesMap = new Map<number, SpatialTextItem[]>();
        for (const item of spatialItems) {
          const roundedY = Math.round(item.y);
          let matchedKey: number | null = null;
          for (const k of linesMap.keys()) {
            if (Math.abs(k - roundedY) <= 3.5) {
              matchedKey = k;
              break;
            }
          }
          if (matchedKey !== null) {
            linesMap.get(matchedKey)!.push(item);
          } else {
            linesMap.set(roundedY, [item]);
          }
        }

        // Sort lines top to bottom (Y descending)
        const sortedLinesY = Array.from(linesMap.keys()).sort((a, b) => b - a);

        for (let lIdx = 0; lIdx < sortedLinesY.length; lIdx++) {
          const lineY = sortedLinesY[lIdx];
          const lineItems = linesMap.get(lineY)!;
          // Sort items left to right
          lineItems.sort((a, b) => a.x - b.x);

          const fullLineText = lineItems.map(i => i.str).join(' ');

          // Skip obvious statement document headers, footers, and page counters
          if (
            /^(account\s*statement|statement\s*of\s*account|page\s*\d+\s*of|opening\s*balance|closing\s*balance|generated\s*on|total\s*turnover|total\s*debit|total\s*credit|bvn:|nin:|account\s*number:|period:)/i.test(fullLineText) ||
            /^\s*(date|narration|debit|credit|balance)\s*$/i.test(fullLineText)
          ) {
            continue;
          }

          // Check if line contains a Date anchor in the left area (date column)
          const leftItems = lineItems.filter(i => i.x <= layout.dateMax + 15);
          const leftText = leftItems.map(i => i.str).join(' ');

          const dateMatch = leftText.match(/\b(\d{1,2}[-/.](?:[A-Za-z]{3}|\d{1,2})[-/.]\d{2,4}|\d{4}[-/. ]\d{1,2}[-/. ]\d{1,2})\b/);

          if (dateMatch) {
            // A new transaction date is found! Commit previous active row
            commitActiveRow(pageNum);

            activeRow = {
              date: normalizeDate(dateMatch[1]),
              narrationParts: [],
              debitAmounts: [],
              creditAmounts: [],
              balanceAmounts: [],
              fallbackAmounts: [],
              page: pageNum,
              line: lIdx + 1,
            };
          }

          // If we have an activeRow, process all items on this line into columns
          if (activeRow) {
            for (const item of lineItems) {
              const cleaned = cleanCurrency(item.str);
              const isNumber = cleaned > 0 && /(?:₦|NGN)?\s*\(?-?\d[\d,]*(?:\.\d{1,2})?\)?/.test(item.str);
              const lowerStr = item.str.toLowerCase();

              // Check if item sits in the date column and was the date match itself
              if (item.x <= layout.dateMax && /\d{1,2}[-/.](?:[A-Za-z]{3}|\d{1,2})[-/.]\d{2,4}/.test(item.str)) {
                continue;
              }

              if (isNumber) {
                // Determine which column this number sits in
                if (item.x >= layout.debitMin && item.x <= layout.debitMax) {
                  activeRow.debitAmounts.push(cleaned);
                } else if (item.x >= layout.creditMin && item.x <= layout.creditMax) {
                  activeRow.creditAmounts.push(cleaned);
                } else if (item.x >= layout.balanceMin) {
                  activeRow.balanceAmounts.push(cleaned);
                } else {
                  activeRow.fallbackAmounts.push({
                    val: cleaned,
                    x: item.x,
                    isCreditHint: lowerStr.includes('cr') || lowerStr.includes('+'),
                    isDebitHint: lowerStr.includes('dr') || lowerStr.includes('-'),
                  });
                }
              } else {
                // Non-number text: part of narration / description
                if (!/\b(cr|dr|credit|debit|val\s*date|value\s*date)\b/i.test(item.str)) {
                  activeRow.narrationParts.push(item.str);
                }
              }
            }
          }
        }

        // Commit activeRow at end of each page
        commitActiveRow(pageNum);
      }

      // Image-only/scanned statements have no PDF text layer. Use OCR only
      // after the deterministic extractor found no rows, and mark every OCR
      // row low-confidence so it cannot silently become filing data.
      if (transactions.length === 0) {
        try {
          const ocrTransactions = await parseScannedPdfWithOcr(pdfDoc, file);
          for (const transaction of ocrTransactions) {
            transactions.push(transaction);
            if (transaction.type === 'Credit') totalCredit += transaction.amount;
            else totalDebit += transaction.amount;
          }
          if (ocrTransactions.length > 0) {
            extractionError = '';
          }
        } catch (ocrError) {
          extractionError = `${extractionError || 'No PDF text layer was found.'} OCR fallback unavailable: ${ocrError instanceof Error ? ocrError.message : 'unknown OCR error'}`;
        }
      }
    }
  } catch (err: any) {
    extractionError = err instanceof Error ? err.message : 'The PDF could not be opened.';
    console.warn('PDF stream extraction error:', err);
  }

  const warnings: string[] = [];
  if (transactions.length === 0) {
    warnings.push(
      extractionError ||
      (needsPassword
        ? 'This statement is password-protected. Please enter your password to unlock it.'
        : 'No valid transactions were detected in this PDF. Please confirm it is an original, un-scanned bank statement.')
    );
  }
  if (transactions.some(transaction => (transaction.confidence ?? 1) < 0.75)) {
    warnings.push('Some PDF rows came from layout inference or OCR. Review the highlighted transactions before using them for tax calculations.');
  }

  return {
    fileName: file.name,
    fileType: 'pdf',
    transactions,
    totalCredit,
    totalDebit,
    count: transactions.length,
    needsPassword,
    warnings
  };
}

/**
 * Ingests transactions into NtaxDB and local stores, triggering real-time recalculations
 */
export function persistParsedTransactionsToDB(transactions: ParsedTransaction[]) {
  if (!transactions.length) return;

  try {
    // 1. Persist to universal ntax_imported_transactions
    let pendingTxs: ParsedTransaction[] = [];
    try {
      pendingTxs = JSON.parse(localStorage.getItem('ntax_imported_transactions') || '[]');
    } catch (_) {}

    const combined = [...transactions, ...pendingTxs];
    const seen = new Set<string>();
    const unique = combined.filter(t => {
      const k = t.id || t.reference || `${t.date}-${t.narration}-${t.amount}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
    localStorage.setItem('ntax_imported_transactions', JSON.stringify(unique));

    // 2. Synchronize across any active NtaxDB store in localStorage
    Object.keys(localStorage).forEach(key => {
      if (key.startsWith('ntax_db_store_')) {
        try {
          const storeData = JSON.parse(localStorage.getItem(key) || '{}');
          if (storeData && storeData.profile) {
            const currentTxs: any[] = storeData.transactions || [];
            const existingMap = new Set(currentTxs.map(t => t.id || t.reference || `${t.date}-${t.narration}-${t.amount}`));
            const toAdd = unique
              .filter(t => !existingMap.has(t.id || t.reference || `${t.date}-${t.narration}-${t.amount}`))
              .map(t => ({
                ...t,
                status: t.status || (t.taxTreatment === 'Needs Review' ? 'Needs Review' : 'Classified'),
                confidence: t.confidence || (t.status === 'Needs Review' || t.taxTreatment === 'Needs Review' ? 42 : 95)
              }));
            if (toAdd.length > 0) {
              storeData.transactions = [...toAdd, ...currentTxs];
              localStorage.setItem(key, JSON.stringify(storeData));
            }
          }
        } catch (_) {}
      }
    });

    // 3. If window.NtaxDB is currently active on this page, inject in-memory
    const ntaxDB = (window as any).NtaxDB;
    if (ntaxDB && typeof ntaxDB.addTransaction === 'function') {
      transactions.forEach(t => {
        ntaxDB.addTransaction(t);
      });
    }

    // 4. Update ntax_user_tax_profile with new turnover/expenses
    let profile: any = {};
    try {
      profile = JSON.parse(localStorage.getItem('ntax_user_tax_profile') || '{}');
    } catch (_) {}

    const sumCredit = unique.filter(t => t.type === 'Credit').reduce((acc, c) => acc + c.amount, 0);
    const sumDebit = unique.filter(t => t.type === 'Debit').reduce((acc, c) => acc + c.amount, 0);

    if (sumCredit > 0) profile.turnover = sumCredit;
    profile.expenses = sumDebit;
    localStorage.setItem('ntax_user_tax_profile', JSON.stringify(profile));

    window.dispatchEvent(new CustomEvent('ntax-data-changed', {
      detail: { type: 'statement_ingested', count: transactions.length }
    }));
  } catch (err) {
    console.warn('Error persisting parsed transactions:', err);
  }
}
