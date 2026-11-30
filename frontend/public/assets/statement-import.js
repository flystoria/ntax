(function () {
  'use strict';

  // 1. Configure PDF.js worker if PDF.js is loaded
  if (window.pdfjsLib && window.pdfjsLib.GlobalWorkerOptions && !window.pdfjsLib.GlobalWorkerOptions.workerSrc) {
    var v = window.pdfjsLib.version || '3.11.174';
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/' + v + '/pdf.worker.min.js';
  }

  var monthNames = {
    jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
    jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12'
  };

  /**
   * Cleans currency strings: "₦1,500,000.00", "(25,000)", "-10,000.50" to clean numeric values
   */
  function cleanCurrency(value) {
    if (value === null || value === undefined || value === '') return 0;
    if (typeof value === 'number') return isFinite(value) ? value : 0;
    var s = String(value).trim();
    var isNegative = /^\(.*\)$/.test(s) || /^-/.test(s);
    s = s.replace(/[₦NGN$€£,\s]/gi, '').replace(/[()]/g, '');
    var n = Number(s);
    return isFinite(n) ? (isNegative ? -Math.abs(n) : Math.abs(n)) : 0;
  }

  /**
   * Normalizes dates from various formats to YYYY-MM-DD
   */
  function normalizeDate(value) {
    if (!value) return new Date().toISOString().slice(0, 10);
    // Excel serial date number
    if (typeof value === 'number' && value > 20000 && value < 80000) {
      return new Date(Date.UTC(1899, 11, 30) + value * 86400000).toISOString().slice(0, 10);
    }
    var s = String(value || '').trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;

    // DD/MM/YYYY or DD-MM-YYYY
    var ddmmyyyy = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
    if (ddmmyyyy) {
      var day = ddmmyyyy[1].padStart(2, '0');
      var month = ddmmyyyy[2].padStart(2, '0');
      var year = ddmmyyyy[3].length === 2 ? '20' + ddmmyyyy[3] : ddmmyyyy[3];
      return year + '-' + month + '-' + day;
    }

    // DD-MMM-YYYY (e.g. 15-Jan-2026, 15 Jan 2026)
    var ddmmmyyyy = s.match(/^(\d{1,2})[-/ ]([A-Za-z]{3})[-/ ](\d{2,4})$/);
    if (ddmmmyyyy) {
      var d = ddmmmyyyy[1].padStart(2, '0');
      var m = monthNames[ddmmmyyyy[2].toLowerCase()] || '01';
      var y = ddmmmyyyy[3].length === 2 ? '20' + ddmmmyyyy[3] : ddmmmyyyy[3];
      return y + '-' + m + '-' + d;
    }

    var parsed = new Date(s);
    return isNaN(parsed.getTime()) ? new Date().toISOString().slice(0, 10) : parsed.toISOString().slice(0, 10);
  }

  function looksLikeDate(value) {
    return !!normalizeDate(value);
  }

  /**
   * Extracts clean counterparty from Nigerian bank narration
   */
  function extractCounterparty(narration) {
    if (!narration) return 'External Party';
    var clean = narration.trim();
    if (clean.includes('/')) {
      var segments = clean.split('/').map(function (s) { return s.trim(); }).filter(Boolean);
      for (var i = 0; i < segments.length; i++) {
        var seg = segments[i];
        if (seg.length > 3 && !/^(nip|trsf|pos|web|gtb|zenith|access|fbn|uba|payment|transfer)$/i.test(seg)) {
          return seg;
        }
      }
    }
    var trfMatch = clean.match(/(?:TRF\s+(?:FROM|TO)|TRANSFER\s+(?:FROM|TO))\s+([A-Z0-9\s.,-]+?)(?:\s+(?:VIA|REF|CHQ|\/)|$)/i);
    if (trfMatch && trfMatch[1].trim().length > 2) {
      return trfMatch[1].trim();
    }
    return clean.slice(0, 45);
  }

  // ─── SPREADSHEET PARSING (EXCEL / CSV) ────────────────────────────────────────

  function headerMap(row) {
    var map = { date: -1, narration: -1, debit: -1, credit: -1, amount: -1, balance: -1, reference: -1 };
    row.forEach(function (cell, i) {
      var s = String(cell || '').toLowerCase().replace(/[._-]/g, ' ').trim();
      if (map.date < 0 && /date|posted|posting|transaction date|value date|txn date/.test(s)) map.date = i;
      if (map.narration < 0 && /narration|description|details|particulars|remarks|narrative|memo/.test(s)) map.narration = i;
      if (map.debit < 0 && /debit|withdrawal|money out|outflow|dr$/.test(s)) map.debit = i;
      if (map.credit < 0 && /credit|deposit|lodg?ment|money in|inflow|cr$/.test(s)) map.credit = i;
      if (map.amount < 0 && /amount|tran amt|transaction value/.test(s)) map.amount = i;
      if (map.balance < 0 && /balance|running bal|closing bal/.test(s)) map.balance = i;
      if (map.reference < 0 && /reference|transaction id|trans id|document no|chq|cheque/.test(s)) map.reference = i;
    });
    return map;
  }

  function validMap(map) {
    return map.date >= 0 && map.narration >= 0 && (map.amount >= 0 || map.debit >= 0 || map.credit >= 0);
  }

  function inferHeaderlessMap(rows) {
    var hits = 0;
    rows.slice(0, 40).forEach(function (row) {
      if (row && looksLikeDate(row[0]) && String(row[2] || '').trim() && (cleanCurrency(row[3]) || cleanCurrency(row[4]))) hits++;
    });
    return hits >= 2 ? { date: 0, narration: 2, debit: 3, credit: 4, amount: -1, balance: 5, reference: 7 } : null;
  }

  function parseSheet(rows, fileName, sheetName) {
    var header = -1, map = null, headerless = false;
    for (var i = 0; i < Math.min(rows.length, 100); i++) {
      var candidate = headerMap(rows[i] || []);
      if (validMap(candidate)) { header = i; map = candidate; break; }
    }
    if (header < 0) {
      map = inferHeaderlessMap(rows);
      headerless = !!map;
      header = map ? 0 : -2;
    }
    if (header < 0) return [];

    var out = [];
    for (var r = headerless ? header : header + 1; r < rows.length; r++) {
      var row = rows[r] || [];
      var d = normalizeDate(row[map.date]);
      var narration = String(row[map.narration] || '').trim();
      if (!d || !narration) continue;

      var debit = map.debit >= 0 ? Math.abs(cleanCurrency(row[map.debit])) : 0;
      var credit = map.credit >= 0 ? Math.abs(cleanCurrency(row[map.credit])) : 0;
      var amount = map.amount >= 0 ? cleanCurrency(row[map.amount]) : 0;
      var type = '', value = 0;

      if (credit > 0 && debit === 0) {
        type = 'Credit'; value = credit;
      } else if (debit > 0 && credit === 0) {
        type = 'Debit'; value = debit;
      } else if (amount !== 0) {
        type = amount < 0 ? 'Debit' : 'Credit';
        value = Math.abs(amount);
      } else continue;

      if (!value) continue;

      out.push({
        id: 'stmt-' + Date.now().toString(36) + '-' + sheetName + '-' + r,
        date: d,
        narration: narration,
        counterparty: extractCounterparty(narration),
        amount: value,
        type: type,
        balance: map.balance >= 0 ? cleanCurrency(row[map.balance]) : undefined,
        reference: map.reference >= 0 ? String(row[map.reference] || '').trim() : undefined,
        source: fileName,
        sourceSheet: sheetName,
        sourceRow: r + 1,
        sourceType: 'excel',
        status: 'Needs Review',
        confidence: 70
      });
    }
    return out;
  }

  async function parseExcel(file) {
    if (!window.XLSX) throw new Error('Spreadsheet parser is unavailable.');
    var data = await file.arrayBuffer();
    var book = window.XLSX.read(data, { type: 'array', cellDates: true });
    var txs = [], sheets = [];

    book.SheetNames.forEach(function (name) {
      var rows = window.XLSX.utils.sheet_to_json(book.Sheets[name], { header: 1, defval: '' });
      var parsed = parseSheet(rows, file.name, name);
      if (parsed.length) {
        sheets.push({ name: name, count: parsed.length });
        txs = txs.concat(parsed);
      }
    });

    return {
      transactions: txs,
      sheets: sheets,
      warnings: txs.length ? [] : ['No worksheet contained a validated transaction table.']
    };
  }

  // ─── SPATIAL PDF PARSING (NIGERIAN BANK STATEMENT ENGINE) ───────────────────

  function detectColumnBoundaries(items, pageWidth) {
    var linesMap = new Map();
    items.forEach(function (item) {
      var roundedY = Math.round(item.y);
      var matchedKey = null;
      for (var k of linesMap.keys()) {
        if (Math.abs(k - roundedY) <= 4.0) {
          matchedKey = k;
          break;
        }
      }
      if (matchedKey !== null) {
        linesMap.get(matchedKey).push(item);
      } else {
        linesMap.set(roundedY, [item]);
      }
    });

    for (var lineItems of linesMap.values()) {
      var lineText = lineItems.map(function (i) { return i.str.toLowerCase(); }).join(' ');
      var hasDateHdr = /date|txn\s*date|trans\s*date|post\s*date|value\s*date/.test(lineText);
      var hasNarrationHdr = /narration|description|details|particulars|remarks|memo/.test(lineText);
      var hasDebitHdr = /debit|withdrawal|dr\b|money\s*out/.test(lineText);
      var hasCreditHdr = /credit|deposit|cr\b|money\s*in|lodg(e)?ment/.test(lineText);

      if (hasDateHdr && (hasDebitHdr || hasCreditHdr || hasNarrationHdr)) {
        var dateX = 0, narrX = 0, debitX = 0, creditX = 0, balX = 0;
        lineItems.forEach(function (item) {
          var s = item.str.toLowerCase();
          if (/date/.test(s) && dateX === 0) dateX = item.x;
          if (/narration|description|details|particulars|remarks/.test(s) && narrX === 0) narrX = item.x;
          if (/debit|withdrawal|\bdr\b/.test(s) && debitX === 0) debitX = item.x;
          if (/credit|deposit|\bcr\b|lodg(e)?ment/.test(s) && creditX === 0) creditX = item.x;
          if (/balance|bal\b/.test(s) && balX === 0) balX = item.x;
        });

        if (narrX > 0 && (debitX > 0 || creditX > 0)) {
          var pad = 12;
          return {
            dateMin: 0,
            dateMax: narrX - pad,
            narrationMin: narrX - pad,
            narrationMax: (debitX || creditX) - pad,
            debitMin: (debitX || creditX * 0.8) - pad,
            debitMax: (creditX || balX || (pageWidth * 0.85)) - pad,
            creditMin: (creditX || debitX) - pad,
            creditMax: (balX || pageWidth) - pad,
            balanceMin: (balX || creditX + 40) - pad,
            balanceMax: pageWidth,
            hasSeparateDebitCredit: (debitX > 0 && creditX > 0)
          };
        }
      }
    }
    return null;
  }

  async function parsePdf(file, password) {
    if (!window.pdfjsLib) {
      return { transactions: [], warnings: ['PDF text/OCR parser is unavailable.'] };
    }

    var txs = [];
    var warnings = [];
    var totalCredit = 0;
    var totalDebit = 0;

    var arrayBuffer = await file.arrayBuffer();
    var pdfDoc = null;

    try {
      var loadingTask = window.pdfjsLib.getDocument({
        data: new Uint8Array(arrayBuffer),
        password: password || undefined
      });
      pdfDoc = await loadingTask.promise;
    } catch (err) {
      if (err && (err.name === 'PasswordException' || String(err.message || '').toLowerCase().includes('password'))) {
        var promptPw = window.prompt('"' + file.name + '" is password-protected by your bank. Please enter your password to unlock:');
        if (promptPw) {
          return parsePdf(file, promptPw);
        }
        return {
          transactions: [],
          needsPassword: true,
          warnings: ['This bank statement is encrypted with a password. Please unlock it to import transactions.']
        };
      }
      return { transactions: [], warnings: ['Unable to read PDF statement: ' + (err.message || 'Corrupted file')] };
    }

    var maxPages = Math.min(pdfDoc.numPages, 40);
    var activeColumnLayout = null;
    var lastKnownBalance = undefined;

    // Multi-line accumulator state machine
    var activeRow = null;

    function commitActiveRow(pageNum) {
      if (!activeRow) return;

      var amount = 0;
      var type = 'Debit';
      var balance = activeRow.balanceAmounts.length > 0
        ? activeRow.balanceAmounts[activeRow.balanceAmounts.length - 1]
        : undefined;

      var hasExplicitCredits = activeRow.creditAmounts.length > 0;
      var hasExplicitDebits = activeRow.debitAmounts.length > 0;

      if (hasExplicitCredits && !hasExplicitDebits) {
        amount = activeRow.creditAmounts[0];
        type = 'Credit';
      } else if (hasExplicitDebits && !hasExplicitCredits) {
        amount = activeRow.debitAmounts[0];
        type = 'Debit';
      } else if (hasExplicitCredits && hasExplicitDebits) {
        if (lastKnownBalance !== undefined && balance !== undefined) {
          var delta = balance - lastKnownBalance;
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
        var sorted = activeRow.fallbackAmounts;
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
          type = (balance - lastKnownBalance > 0) ? 'Credit' : 'Debit';
        } else {
          var fullText = activeRow.narrationParts.join(' ').toLowerCase();
          if (/\b(cr|credit|deposit|inward|lodg(e)?ment|refund|reversal|inflow)\b/.test(fullText) || fullText.includes('from ')) {
            type = 'Credit';
          } else {
            type = 'Debit';
          }
        }
      }

      if (amount > 0 && amount < 100000000000) {
        if (type === 'Credit') totalCredit += amount;
        else totalDebit += amount;

        if (balance !== undefined) lastKnownBalance = balance;

        var joinedNarration = activeRow.narrationParts
          .join(' ')
          .replace(/\s+/g, ' ')
          .trim();

        var narration = joinedNarration.length >= 2 ? joinedNarration : (type + ' transaction');

        txs.push({
          id: 'pdf-' + Date.now().toString(36) + '-' + Math.random().toString(36).substr(2, 5),
          date: activeRow.date,
          narration: narration,
          counterparty: extractCounterparty(narration),
          amount: amount,
          type: type,
          balance: balance,
          source: file.name,
          sourcePage: activeRow.page,
          sourceLine: activeRow.line,
          sourceType: 'pdf',
          status: 'Needs Review',
          confidence: 75
        });
      }

      activeRow = null;
    }

    for (var pageNum = 1; pageNum <= maxPages; pageNum++) {
      var page = await pdfDoc.getPage(pageNum);
      var viewport = page.getViewport({ scale: 1 });
      var pageWidth = viewport.width;

      var content = await page.getTextContent();
      var rawItems = content.items || [];
      if (rawItems.length === 0) continue;

      var spatialItems = [];
      for (var i = 0; i < rawItems.length; i++) {
        var it = rawItems[i];
        var str = String(it.str || '').trim();
        if (!str) continue;
        spatialItems.push({
          str: str,
          x: it.transform[4],
          y: it.transform[5],
          w: it.width || (str.length * 5),
          h: it.height || 10
        });
      }

      var detected = detectColumnBoundaries(spatialItems, pageWidth);
      if (detected) {
        activeColumnLayout = detected;
      }

      var layout = activeColumnLayout || {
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
        hasSeparateDebitCredit: true
      };

      // Group into lines by Y coordinate
      var linesMap = new Map();
      for (var si = 0; si < spatialItems.length; si++) {
        var item = spatialItems[si];
        var roundedY = Math.round(item.y);
        var matchedKey = null;
        for (var k of linesMap.keys()) {
          if (Math.abs(k - roundedY) <= 3.5) {
            matchedKey = k;
            break;
          }
        }
        if (matchedKey !== null) {
          linesMap.get(matchedKey).push(item);
        } else {
          linesMap.set(roundedY, [item]);
        }
      }

      var sortedLinesY = Array.from(linesMap.keys()).sort(function (a, b) { return b - a; });

      for (var lIdx = 0; lIdx < sortedLinesY.length; lIdx++) {
        var lineY = sortedLinesY[lIdx];
        var lineItems = linesMap.get(lineY);
        lineItems.sort(function (a, b) { return a.x - b.x; });

        var fullLineText = lineItems.map(function (it) { return it.str; }).join(' ');

        // Skip headers & document footers
        if (
          /^(account\s*statement|statement\s*of\s*account|page\s*\d+\s*of|opening\s*balance|closing\s*balance|generated\s*on|total\s*turnover|total\s*debit|total\s*credit|bvn:|nin:|account\s*number:|period:)/i.test(fullLineText) ||
          /^\s*(date|narration|debit|credit|balance)\s*$/i.test(fullLineText)
        ) {
          continue;
        }

        // Look for Date anchor on left side
        var leftItems = lineItems.filter(function (it) { return it.x <= layout.dateMax + 15; });
        var leftText = leftItems.map(function (it) { return it.str; }).join(' ');
        var dateMatch = leftText.match(/\b(\d{1,2}[-/.](?:[A-Za-z]{3}|\d{1,2})[-/.]\d{2,4}|\d{4}[-/. ]\d{1,2}[-/. ]\d{1,2})\b/);

        if (dateMatch) {
          commitActiveRow(pageNum);
          activeRow = {
            date: normalizeDate(dateMatch[1]),
            narrationParts: [],
            debitAmounts: [],
            creditAmounts: [],
            balanceAmounts: [],
            fallbackAmounts: [],
            page: pageNum,
            line: lIdx + 1
          };
        }

        if (activeRow) {
          for (var li = 0; li < lineItems.length; li++) {
            var item = lineItems[li];
            var cleaned = cleanCurrency(item.str);
            var isNumber = cleaned > 0 && /(?:₦|NGN)?\s*\(?-?\d[\d,]*(?:\.\d{1,2})?\)?/.test(item.str);
            var lowerStr = item.str.toLowerCase();

            // Skip date match itself
            if (item.x <= layout.dateMax && /\d{1,2}[-/.](?:[A-Za-z]{3}|\d{1,2})[-/.]\d{2,4}/.test(item.str)) {
              continue;
            }

            if (isNumber) {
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
                  isDebitHint: lowerStr.includes('dr') || lowerStr.includes('-')
                });
              }
            } else {
              if (!/\b(cr|dr|credit|debit|val\s*date|value\s*date)\b/i.test(item.str)) {
                activeRow.narrationParts.push(item.str);
              }
            }
          }
        }
      }

      commitActiveRow(pageNum);
    }

    if (txs.length === 0) {
      warnings.push('No valid transactions were detected in this PDF. Please confirm it is an original, un-scanned bank statement.');
    }

    return {
      transactions: txs,
      count: txs.length,
      totalCredit: totalCredit,
      totalDebit: totalDebit,
      warnings: warnings
    };
  }

  // ─── PERSISTENCE & DATA PIPELINE ──────────────────────────────────────────

  function persist(txs) {
    if (!txs || !txs.length) return [];
    var existing = [];
    try {
      existing = JSON.parse(localStorage.getItem('ntax_imported_transactions') || '[]');
    } catch (_) {}

    var seen = new Set(existing.map(function (t) {
      return t.id || (t.source + '|' + t.date + '|' + t.amount + '|' + t.narration);
    }));

    var unique = txs.filter(function (t) {
      var k = t.id || (t.source + '|' + t.date + '|' + t.amount + '|' + t.narration);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });

    var merged = unique.concat(existing);
    localStorage.setItem('ntax_imported_transactions', JSON.stringify(merged));

    // Synchronize to active NtaxDB store
    Object.keys(localStorage).forEach(function (key) {
      if (key.indexOf('ntax_db_store_') !== 0) return;
      try {
        var s = JSON.parse(localStorage.getItem(key) || '{}');
        if (s && s.profile) {
          var current = s.transactions || [];
          var ids = new Set(current.map(function (t) { return t.id || (t.date + '|' + t.amount); }));
          var toAdd = unique.filter(function (t) { return !ids.has(t.id || (t.date + '|' + t.amount)); });
          if (toAdd.length) {
            s.transactions = toAdd.concat(current);
            localStorage.setItem(key, JSON.stringify(s));
          }
        }
      } catch (_) {}
    });

    // Update window.NtaxDB if present in memory
    if (window.NtaxDB && typeof window.NtaxDB.addTransaction === 'function') {
      unique.forEach(function (t) {
        window.NtaxDB.addTransaction(t);
      });
    }

    // Update tax profile turnover / expenses
    try {
      var profile = JSON.parse(localStorage.getItem('ntax_user_tax_profile') || '{}');
      var sumCredit = merged.filter(function (t) { return t.type === 'Credit'; }).reduce(function (a, c) { return a + c.amount; }, 0);
      var sumDebit = merged.filter(function (t) { return t.type === 'Debit'; }).reduce(function (a, c) { return a + c.amount; }, 0);
      if (sumCredit > 0) profile.turnover = sumCredit;
      profile.expenses = sumDebit;
      localStorage.setItem('ntax_user_tax_profile', JSON.stringify(profile));
    } catch (_) {}

    window.dispatchEvent(new CustomEvent('ntax-data-changed', {
      detail: { type: 'statement_ingested', count: unique.length }
    }));

    return unique;
  }

  // ─── PUBLIC API ───────────────────────────────────────────────────────────

  window.NtaxStatementImporter = {
    ingest: async function (file) {
      var ext = file.name.split('.').pop().toLowerCase();
      var result = (ext === 'xlsx' || ext === 'xls' || ext === 'csv')
        ? await parseExcel(file)
        : await parsePdf(file);

      var unique = persist(result.transactions || []);

      window.dispatchEvent(new CustomEvent('ntax-data-changed', {
        detail: { type: 'statement_ingested', count: unique.length, file: file.name }
      }));

      return {
        count: unique.length,
        transactions: unique,
        totalCredit: result.totalCredit || 0,
        totalDebit: result.totalDebit || 0,
        warnings: result.warnings || [],
        sheets: result.sheets || []
      };
    }
  };
}());
