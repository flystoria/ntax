/**
 * NTAX Universal Page Controller & Interactive Feature Binder
 * Compliant with Nigeria Tax Act 2025 (NTA 2025)
 * Integrates Mono Open Banking, Classification Engine, Rule Engine & Refund Engine.
 */

(function () {
  'use strict';

  function initPage() {
    const pageName = (window.location.pathname.split('/').pop() || 'dashboard.html').toLowerCase();
    const DB = window.NtaxDB;
    if (!DB) return;

    // ─── 1. GLOBAL / SHARED ELEMENTS ───────────────────────────────────────────
    // A. Greeting & Profile Name Hydration
    const profile = DB.getProfile();
    // Global Sign Out Wire
    document.querySelectorAll('button, a').forEach(function(el) {
      const txt = (el.textContent || '').trim().toLowerCase();
      if (txt.includes('sign out') || txt.includes('log out')) {
        el.addEventListener('click', function(e) {
          e.preventDefault();
          try {
            localStorage.removeItem('ntax_session');
            localStorage.removeItem('ntax_session_profile');
            if (window.parent && window.parent !== window) {
              window.parent.postMessage({ type: 'NTAX_SIGNOUT' }, '*');
            }
            window.location.href = '/';
          } catch (_err) {
            window.location.href = '/';
          }
        });
      }
    });

    const greetingEl = document.getElementById('dashboardGreetingName');
    if (greetingEl) {
      let activeName = '';
      try {
        const sess = JSON.parse(localStorage.getItem('ntax_session') || 'null');
        if (sess && sess.name && !sess.name.includes('Adeola')) activeName = sess.name;
        if (!activeName) {
          const taxProf = JSON.parse(localStorage.getItem('ntax_user_tax_profile') || 'null');
          if (taxProf && (taxProf.legalName || taxProf.name)) activeName = taxProf.legalName || taxProf.name;
        }
      } catch (_) {}
      if (!activeName && profile && profile.name && !profile.name.includes('Apex Tech') && !profile.name.includes('Adeola')) {
        activeName = profile.name;
      }
      if (!activeName && window.ntaxReadUser) {
        const u = window.ntaxReadUser();
        if (u && u.firstName && !u.firstName.includes('Adeola')) activeName = u.firstName;
      }
      greetingEl.textContent = activeName ? activeName.split(' ')[0] : 'Israel';
    }

    // B. Global Document Upload Handler
    const docInput = document.getElementById('dashboardDocumentInput');
    if (docInput) {
      docInput.addEventListener('change', (e) => {
        if (e.target.files && e.target.files[0]) {
          const file = e.target.files[0];
          DB.addDocument({
            name: file.name,
            size: (file.size / (1024 * 1024) > 0.1 ? (file.size / (1024 * 1024)).toFixed(1) + ' MB' : (file.size / 1024).toFixed(0) + ' KB'),
            category: 'Tax Filing Evidence'
          });
        }
      });
    }

    // ─── 2. DASHBOARD PAGE (dashboard.html, ecommerce.html, finance.html) ────
    if (pageName.includes('dashboard') || pageName === '' || pageName === 'index.html' || pageName.includes('ecommerce') || pageName.includes('finance')) {
      wireDashboard(DB);
    }

    // ─── 3. TAX CLARITY (tax-clarity.html) ───────────────────────────────────
    if (pageName.includes('tax-clarity') || pageName.includes('analytics')) {
      wireTaxClarity(DB);
    }

    // ─── 4. TRANSACTIONS (transactions.html & single-transaction.html) ───────
    if (pageName.includes('transactions')) {
      wireTransactions(DB);
    }
    if (pageName.includes('single-transaction')) {
      wireSingleTransaction(DB);
    }

    // ─── 5. TAX ACTIVITY / INVOICES (tax-activity.html & single-invoice.html) ─
    if (pageName.includes('tax-activity') || pageName.includes('invoices')) {
      wireInvoices(DB);
    }
    if (pageName.includes('single-invoice')) {
      wireSingleInvoice(DB);
    }

    // ─── 6. FILE MANAGER / DOCUMENTS (file-manager.html) ─────────────────────
    if (pageName.includes('file-manager') || pageName.includes('documents')) {
      wireFileManager(DB);
    }

    // ─── 7. INTEGRATIONS (integrations.html) ─────────────────────────────────
    if (pageName.includes('integrations')) {
      wireIntegrations(DB);
    }

    // ─── 8. CALENDAR (calendar.html) ─────────────────────────────────────────
    if (pageName.includes('calendar')) {
      wireCalendar(DB);
    }

    // ─── 9. USER PROFILE (profile.html) ───────────────────────────────────────
    if (pageName.includes('profile')) {
      wireProfile(DB);
    }

    // ─── 10. COMPLIANCE TASKS (task-list.html & task-kanban.html) ────────────
    if (pageName.includes('task-')) {
      wireTasks(DB);
    }
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // PAGE-SPECIFIC WIRING FUNCTIONS
  // ─────────────────────────────────────────────────────────────────────────────

  // --- DASHBOARD WIRING ---
  function wireDashboard(DB) {
    const stats = DB.calculateTax();
    const refunds = DB.calculateRefunds();

    // 1. Hydrate Top Stat Numbers
    // Estimated Tax Owed (H3)
    const taxOwedEl = document.getElementById('dashEstimatedTaxOwed') || document.querySelector('h3.text-3xl.font-medium');
    if (taxOwedEl) {
      taxOwedEl.textContent = `₦${Math.round(stats.totalLiability).toLocaleString('en-NG')}`;
    }

    const vatCard = document.getElementById('dashStatVatTaxes');
    if (vatCard) vatCard.textContent = `₦${Math.round(stats.vatLiability).toLocaleString('en-NG')}`;

    const reliefCard = document.getElementById('dashStatEstimatedReliefs');
    if (reliefCard) reliefCard.textContent = `₦${Math.round(stats.reliefSavings).toLocaleString('en-NG')}`;

    const stampCard = document.getElementById('dashStatStampDuty');
    if (stampCard) stampCard.textContent = `₦${Math.round(stats.stampDutyAccumulated).toLocaleString('en-NG')}`;

    const savingCard = document.getElementById('dashStatSavingRate');
    if (savingCard) {
      if (refunds.hasRefund) {
        savingCard.textContent = `₦${Math.round(refunds.totalRefund).toLocaleString('en-NG')}`;
        const pLabel = savingCard.previousElementSibling?.querySelector('p');
        if (pLabel) pLabel.textContent = 'Tax Refund Due';
      } else {
        savingCard.textContent = `${stats.effectiveTaxRate}%`;
      }
    }

    // Fallback 4 Stat Cards in grid
    const statCards = document.querySelectorAll('.rounded-\\[18px\\] .rounded-xl h2');
    if (statCards.length >= 4) {
      // Card 1: VAT Taxes
      if (!vatCard) statCards[0].textContent = `₦${Math.round(stats.vatLiability).toLocaleString('en-NG')}`;
      // Card 2: Estimated Reliefs
      if (!reliefCard) statCards[1].textContent = `₦${Math.round(stats.reliefSavings).toLocaleString('en-NG')}`;
      // Card 3: Stamp Duty
      if (!stampCard) statCards[2].textContent = `₦${Math.round(stats.stampDutyAccumulated).toLocaleString('en-NG')}`;
      // Card 4: Tax Refund Due
      if (!savingCard) {
        if (refunds.hasRefund) {
          statCards[3].textContent = `₦${Math.round(refunds.totalRefund).toLocaleString('en-NG')}`;
          const pLabel = statCards[3].previousElementSibling?.querySelector('p');
          if (pLabel) pLabel.textContent = 'Tax Refund Due';
        } else {
          statCards[3].textContent = `${stats.effectiveTaxRate}%`;
          const pLabel = statCards[3].previousElementSibling?.querySelector('p');
          if (pLabel) pLabel.textContent = 'Effective Rate';
        }
      }
    }

    // 2. Inject or Update Refund Banner if Refund is Due
    injectRefundBanner(DB, refunds);

    // 3. Hydrate Tax Signals section from real data (replaces hardcoded HTML)
    hydrateTaxSignals(DB, stats);

    // 4. Hydrate Attention Panel from real data
    hydrateAttentionPanel(DB, stats);

    // 5. Hydrate Cashflow Overview (Total Revenue & ApexChart)
    const revH4 = document.getElementById('cashflowTotalRevenue') || (function() {
      const cashflowHeading = Array.from(document.querySelectorAll('h3, p')).find(node => {
        const t = node.textContent.trim().toLowerCase();
        return t === 'cashflow overview' || t === 'total revenue';
      });
      if (cashflowHeading) {
        const cashflowSection = cashflowHeading.closest('.rounded-2xl') || document.querySelector('[x-data*="incomeHidden"]');
        if (cashflowSection) return cashflowSection.querySelector('h4');
      }
      return null;
    })();

    const displayTurnover = Math.round(Number(stats.turnover || 0));
    if (revH4) {
      revH4.textContent = `₦${displayTurnover.toLocaleString('en-NG')}`;
    }

    // Compute monthly breakdown from real transactions for Chart 31
    const allLedgerTxs = DB.getTransactions();
    const monthlyIncome = new Array(12).fill(0);
    const monthlyExpense = new Array(12).fill(0);
    const mNames = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

    allLedgerTxs.forEach(t => {
      let m = -1;
      if (t.date) {
        const d = new Date(t.date);
        if (!isNaN(d.getTime())) {
          m = d.getMonth();
        } else {
          const lower = String(t.date).toLowerCase();
          for (let i = 0; i < 12; i++) {
            if (lower.includes(mNames[i])) { m = i; break; }
          }
        }
      }
      if (m < 0 || m > 11) m = new Date().getMonth();
      const amt = Math.abs(Number(t.amount || 0));
      const isCredit = (t.type || '').toLowerCase() === 'credit';
      if (isCredit) monthlyIncome[m] += amt;
      else monthlyExpense[m] += amt;
    });

    if (window.chart31 && typeof window.chart31.updateSeries === 'function') {
      try {
        window.chart31.updateSeries([
          { name: 'Income', data: monthlyIncome },
          { name: 'Expense', data: monthlyExpense }
        ]);
      } catch (err) {
        console.warn('chart31 update error:', err);
      }
    }

    // 6. Hydrate Tax Breakdown Card & Donut Chart
    const taxBreakdownH3 = Array.from(document.querySelectorAll('h3')).find(node => node.textContent.trim().toLowerCase().includes('tax breakdown'));
    if (taxBreakdownH3) {
      const taxBreakdownSection = taxBreakdownH3.closest('.rounded-2xl');
      if (taxBreakdownSection) {
        const breakdownH4 = taxBreakdownSection.querySelector('h4.text-3xl') || taxBreakdownSection.querySelector('h4');
        if (breakdownH4) {
          breakdownH4.textContent = `₦${Math.round(stats.totalLiability).toLocaleString('en-NG')}`;
        }
      }
    }

    const el32 = document.getElementById('chartThirtyTwo');
    if (el32 && typeof ApexCharts !== 'undefined') {
      try {
        el32.innerHTML = '';
        const sCit = Math.round(stats.citLiability || 0);
        const sVat = Math.round(stats.vatLiability || 0);
        const sPaye = Math.round(stats.payeLiability || 0);
        const sStamp = Math.round(stats.stampDutyAccumulated || 0);
        const totalTax = sCit + sVat + sPaye + sStamp;
        const hasAny = totalTax > 0;
        const seriesData = hasAny ? [sCit, sVat, sPaye, sStamp] : [100];
        const chartLabels = hasAny
          ? ['Company Income Tax', 'Value Added Tax (VAT)', 'PAYE Remittance', 'Stamp Duty (EMTL)']
          : ['0% CIT Exempt (NTA 2025)'];
        const chartColors = hasAny
          ? ['#6941C6', '#EE46BC', '#FDB022', '#84CAFF']
          : ['#12B76A'];

        const options32 = {
          series: seriesData,
          labels: chartLabels,
          chart: {
            type: 'donut',
            height: 245,
            toolbar: { show: false },
            fontFamily: 'Outfit, sans-serif'
          },
          plotOptions: {
            pie: {
              donut: {
                size: '68%',
                labels: {
                  show: true,
                  name: { show: false },
                  value: {
                    show: true,
                    color: '#101828',
                    fontSize: '20px',
                    fontWeight: 700,
                    offsetY: 4,
                    formatter: (value) => `₦${Number(value).toLocaleString('en-NG')}`
                  },
                  total: {
                    show: true,
                    label: 'Total estimated tax',
                    color: '#667085',
                    formatter: () => `₦${Math.round(stats.totalLiability).toLocaleString('en-NG')}`
                  }
                }
              }
            }
          },
          colors: chartColors,
          dataLabels: { enabled: false },
          stroke: { show: false },
          legend: {
            show: true,
            position: 'bottom',
            horizontalAlign: 'center',
            fontSize: '12px',
            labels: { colors: '#344054' },
            markers: { size: 6 },
            itemMargin: { horizontal: 8, vertical: 3 }
          },
          tooltip: {
            enabled: true,
            y: { formatter: (value) => `₦${Number(value).toLocaleString('en-NG')}` }
          }
        };
        new ApexCharts(el32, options32).render();
      } catch (_e) {}
    }

    // 7. Hydrate Recent Transactions Table
    let txTbody = null;
    const recentTxHeading = Array.from(document.querySelectorAll('h3')).find(node => node.textContent.trim().toLowerCase().includes('recent transactions'));
    if (recentTxHeading) {
      const recentTxContainer = recentTxHeading.closest('.overflow-hidden, .rounded-2xl') || recentTxHeading.parentElement?.parentElement;
      if (recentTxContainer) txTbody = recentTxContainer.querySelector('tbody');
    }
    if (!txTbody) {
      const allTables = document.querySelectorAll('table');
      for (const tbl of allTables) {
        if (tbl.textContent.includes('Order ID') || tbl.textContent.includes('Activity') || tbl.textContent.includes('NIV_')) {
          txTbody = tbl.querySelector('tbody');
          break;
        }
      }
    }

    const txs = DB.getTransactions();
    if (txTbody) {
      if (!txs || txs.length === 0) {
        txTbody.innerHTML = `
          <tr>
            <td colspan="6" class="px-6 py-20 text-center" style="padding-top: 5rem; padding-bottom: 5rem;">
              <div class="flex flex-col items-center justify-center max-w-sm mx-auto text-center py-2">
                <div class="flex size-14 items-center justify-center rounded-2xl bg-brand-50 dark:bg-brand-950/40 text-brand-500 dark:text-brand-400 mb-3.5 shadow-2xs">
                  <svg class="size-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                    <polyline points="14 2 14 8 20 8"/>
                    <line x1="16" y1="13" x2="8" y2="13"/>
                    <line x1="16" y1="17" x2="8" y2="17"/>
                    <polyline points="10 9 9 9 8 9"/>
                  </svg>
                </div>
                <h4 class="text-base font-semibold text-gray-800 dark:text-white">No transactions recorded yet</h4>
                <p class="mt-1 text-xs text-gray-500 dark:text-gray-400 leading-relaxed">Upload your bank statement or link your bank account to stream real transactions into your ledger.</p>
              </div>
            </td>
          </tr>
        `;
      } else {
        txTbody.innerHTML = txs.slice(0, 8).map(t => {
          const isCredit = (t.type || '').toLowerCase() === 'credit';
          const amtFormatted = (isCredit ? '+₦' : '-₦') + Math.round(Number(t.amount || 0)).toLocaleString('en-NG');
          const amtColor = isCredit ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-gray-900 dark:text-gray-100 font-medium';
          const badgeClass = t.taxTreatment === 'Taxable'
            ? 'bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-400 border border-blue-200 dark:border-blue-800/40'
            : t.taxTreatment === 'Exempt' || t.taxTreatment === 'Non-taxable'
            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/40'
            : 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400 border border-amber-200 dark:border-amber-800/40';
          const sourceBadge = t.source ? `<span class="inline-block text-[10px] text-gray-400 dark:text-gray-500 font-normal">Source: ${t.source}</span>` : '';

          return `
            <tr class="hover:bg-gray-50/50 dark:hover:bg-white/2 cursor-pointer transition-colors" onclick="window.location.href='transactions.html'">
              <td class="px-6 py-4 whitespace-nowrap">
                <span class="text-xs font-mono font-medium text-gray-700 dark:text-gray-300">${t.reference || (t.id ? t.id.slice(0, 11) : 'REF-TX')}</span>
              </td>
              <td class="px-6 py-4">
                <div class="max-w-[240px]">
                  <p class="text-xs font-medium text-gray-800 dark:text-white/90 truncate" title="${t.narration || ''}">${t.narration || t.counterparty || 'Transaction'}</p>
                  ${sourceBadge}
                </div>
              </td>
              <td class="px-6 py-4 whitespace-nowrap">
                <span class="text-xs ${amtColor}">${amtFormatted}</span>
              </td>
              <td class="px-6 py-4 whitespace-nowrap text-xs text-gray-500 dark:text-gray-400">
                ${t.date || 'Today'}
              </td>
              <td class="px-6 py-4 whitespace-nowrap">
                <span class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium ${badgeClass}">
                  ${t.taxTreatment || t.status || 'Classified'}
                </span>
              </td>
              <td class="px-6 py-4 text-right whitespace-nowrap text-xs">
                <a href="transactions.html" class="text-brand-600 hover:text-brand-700 font-medium">View</a>
              </td>
            </tr>
          `;
        }).join('');
      }
    }

    // 8. Quick Action: Calculate Tax Button
    document.querySelectorAll('[data-action="calc-tax"], button').forEach(btn => {
      const txt = btn.textContent.trim().toLowerCase();
      if (txt.includes('calculate tax') || txt.includes('estimate tax')) {
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          openQuickCalcModal(DB);
        });
      }
      if (txt.includes('export') || txt.includes('download report') || txt.includes('download summary')) {
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          const currentTxs = DB.getTransactions();
          DB.exportCSV('NTAX_Tax_Summary_FY2026.csv', currentTxs);
        });
      }
    });

    // 9. Make table rows clickable to view single transaction
    document.querySelectorAll('table tbody tr').forEach(row => {
      row.style.cursor = 'pointer';
      row.addEventListener('click', (e) => {
        if (!e.target.closest('button, a, input, [role="button"]')) {
          window.location.href = 'transactions.html';
        }
      });
    });
  }


  // Derive and render the 3-column tax signals section from real DB data
  function hydrateTaxSignals(DB, stats) {
    const container = document.getElementById('ntax-tax-signals');
    if (!container) return;

    const txs = DB.getTransactions();
    const profile = DB.getProfile();
    const signals = [];

    // Signal 1: VAT insight — only if there is real turnover
    if (stats.vatLiability > 0) {
      const taxableCount = txs.filter(t => {
        const tr = (t.taxTreatment || '').toLowerCase();
        return tr.includes('taxable') || tr.includes('revenue') || (t.category || '').toLowerCase().includes('turnover');
      }).length;
      const vatText = profile.isVatRegistered
        ? '₦' + Math.round(stats.vatLiability).toLocaleString('en-NG') + ' VAT liability from ' + taxableCount + ' taxable transaction' + (taxableCount === 1 ? '' : 's') + '.'
        : 'Turnover of ₦' + Math.round(stats.turnover).toLocaleString('en-NG') + ' detected. Register for VAT if you exceed ₦50M annually.';
      signals.push({
        icon: '↗',
        label: 'Tax insight',
        text: vatText,
        colorClass: 'border-blue-100 bg-blue-50/70 dark:border-blue-500/20 dark:bg-blue-500/10',
        iconClass: 'bg-blue-100 text-blue-600 dark:bg-blue-500/20 dark:text-blue-300',
        labelClass: 'text-blue-700 dark:text-blue-300'
      });
    } else if (!profile.bankConnected) {
      signals.push({
        icon: '↗',
        label: 'Get started',
        text: 'Connect your bank account via Mono to start calculating your real tax position.',
        colorClass: 'border-blue-100 bg-blue-50/70 dark:border-blue-500/20 dark:bg-blue-500/10',
        iconClass: 'bg-blue-100 text-blue-600 dark:bg-blue-500/20 dark:text-blue-300',
        labelClass: 'text-blue-700 dark:text-blue-300'
      });
    }

    // Signal 2: Action needed — unclassified transactions
    const needsReviewCount = txs.filter(t => t.status === 'Needs Review' || t.status === 'Unclassified').length;
    if (needsReviewCount > 0) {
      signals.push({
        icon: '!',
        label: 'Action needed',
        text: needsReviewCount + ' transaction' + (needsReviewCount === 1 ? '' : 's') + ' need' + (needsReviewCount === 1 ? 's' : '') + ' classification to accurately compute your tax.',
        colorClass: 'border-warning-100 bg-warning-50/70 dark:border-warning-500/20 dark:bg-warning-500/10',
        iconClass: 'bg-warning-100 text-warning-700 dark:bg-warning-500/20 dark:text-warning-300',
        labelClass: 'text-warning-700 dark:text-warning-300'
      });
    } else if (txs.length > 0) {
      signals.push({
        icon: '✓',
        label: 'All classified',
        text: 'All ' + txs.length + ' transaction' + (txs.length === 1 ? '' : 's') + ' classified. Your tax position is up to date.',
        colorClass: 'border-success-100 bg-success-50/70 dark:border-success-500/20 dark:bg-success-500/10',
        iconClass: 'bg-success-100 text-success-700 dark:bg-success-500/20 dark:text-success-300',
        labelClass: 'text-success-700 dark:text-success-300'
      });
    }

    // Signal 3: Missing receipts — debit transactions without a receiptDoc field
    const noReceiptCount = txs.filter(t => !t.receiptDoc && (t.type || '').toLowerCase() === 'debit' && Number(t.amount) > 0).length;
    if (noReceiptCount > 0) {
      signals.push({
        icon: '⌁',
        label: 'Record missing',
        text: noReceiptCount + ' debit transaction' + (noReceiptCount === 1 ? '' : 's') + (noReceiptCount === 1 ? ' has' : ' have') + ' no receipt attached. Upload to support deduction claims.',
        colorClass: 'border-error-100 bg-error-50/70 dark:border-error-500/20 dark:bg-error-500/10',
        iconClass: 'bg-error-100 text-error-600 dark:bg-error-500/20 dark:text-error-300',
        labelClass: 'text-error-700 dark:text-error-300'
      });
    } else if (txs.length > 0) {
      signals.push({
        icon: '✓',
        label: 'Records complete',
        text: 'All debit transactions have supporting records. Your books are in good shape.',
        colorClass: 'border-success-100 bg-success-50/70 dark:border-success-500/20 dark:bg-success-500/10',
        iconClass: 'bg-success-100 text-success-700 dark:bg-success-500/20 dark:text-success-300',
        labelClass: 'text-success-700 dark:text-success-300'
      });
    }

    // Fresh account — show welcome prompt
    if (signals.length === 0) {
      signals.push({
        icon: '→',
        label: 'Welcome to ntax',
        text: 'Connect your bank account or add transactions to start computing your live tax position.',
        colorClass: 'border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-800/40',
        iconClass: 'bg-gray-100 text-gray-500 dark:bg-gray-700 dark:text-gray-400',
        labelClass: 'text-gray-600 dark:text-gray-400'
      });
    }

    container.innerHTML = signals.map(function(s) {
      return '<article class="rounded-2xl border p-4 ' + s.colorClass + '">' +
        '<div class="flex items-start gap-3">' +
          '<span class="grid size-8 shrink-0 place-items-center rounded-lg ' + s.iconClass + '">' + s.icon + '</span>' +
          '<div>' +
            '<p class="text-xs font-semibold uppercase tracking-wide ' + s.labelClass + '">' + s.label + '</p>' +
            '<p class="mt-1 text-sm font-medium leading-5 text-gray-800 dark:text-white/90">' + s.text + '</p>' +
          '</div>' +
        '</div>' +
      '</article>';
    }).join('');
  }

  // Derive and render the "Needs your attention" panel from real DB data
  function hydrateAttentionPanel(DB, stats) {
    const panel = document.getElementById('attention-panel');
    if (!panel || panel.dataset.attentionReady) return;
    panel.dataset.attentionReady = 'true';

    const txs = DB.getTransactions();
    const profile = DB.getProfile();
    const calEvents = (DB.getCalendarEvents ? DB.getCalendarEvents() : []);
    const today = new Date();
    const in14Days = new Date(today.getTime() + 14 * 86400000);

    const items = [];

    // 1. Upcoming statutory deadlines within 14 days
    calEvents.forEach(function(ev) {
      if (!ev.date) return;
      const evDate = new Date(ev.date);
      if (evDate >= today && evDate <= in14Days) {
        const daysLeft = Math.ceil((evDate - today) / 86400000);
        const isVat = ev.title.toLowerCase().includes('vat');
        items.push({
          href: isVat ? 'tax-activity.html' : 'calendar.html',
          title: ev.title,
          subtitle: 'Due in ' + daysLeft + ' day' + (daysLeft === 1 ? '' : 's') + ' — ' + (ev.agency || 'Tax Authority') + '. Penalty: ' + (ev.penalty || 'applicable') + '.',
          iconSvg: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M14 2v6h6M8 13h8M8 17h8" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
          iconBg: 'bg-error-50 text-error-600'
        });
      }
    });

    // 2. Unclassified transactions
    const needsReviewCount = txs.filter(function(t) { return t.status === 'Needs Review' || t.status === 'Unclassified' || t.taxTreatment === 'Needs Review' || t.category === 'Unclassified'; }).length;
    if (needsReviewCount > 0) {
      items.push({
        href: 'transactions.html?filter=needs-review',
        title: needsReviewCount + ' transaction' + (needsReviewCount === 1 ? '' : 's') + ' need' + (needsReviewCount === 1 ? 's' : '') + ' review',
        subtitle: 'Review and classify to ensure accurate VAT, CIT, and deduction calculations.',
        iconSvg: '<circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.7"/><path d="M12 7v5l3 2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
        iconBg: 'bg-warning-50 text-warning-600'
      });
    }

    // 3. Bank not connected
    if (!profile.bankConnected) {
      items.push({
        href: 'integrations.html',
        title: 'Connect your bank account',
        subtitle: 'Link via Mono Open Banking to automatically ingest and classify your transactions.',
        iconSvg: '<path d="m3 10 9-5 9 5M5 10v8M9 10v8M15 10v8M19 10v8M3 18h18M2 21h20" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
        iconBg: 'bg-brand-50 text-brand-600'
      });
    }

    // 4. Missing receipts
    const noReceiptCount = txs.filter(function(t) { return !t.receiptDoc && (t.type || '').toLowerCase() === 'debit' && Number(t.amount) > 0; }).length;
    if (noReceiptCount > 0) {
      items.push({
        href: 'documents.html',
        title: noReceiptCount + ' debit' + (noReceiptCount === 1 ? '' : 's') + ' missing receipt',
        subtitle: 'Upload receipts to support expense deduction claims and avoid disallowances.',
        iconSvg: '<path d="M21.44 11.05l-9.19 9.19a6 6 0 01-8.49-8.49l9.19-9.19a4 4 0 015.66 5.66l-9.2 9.19a2 2 0 01-2.83-2.83l8.49-8.48" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
        iconBg: 'bg-purple-50 text-purple-600'
      });
    }

    // Clean bill of health
    if (items.length === 0) {
      panel.innerHTML = '<div class="ntax-attention-hero rounded-2xl border border-success-100 bg-white p-6 shadow-sm dark:border-success-500/20 dark:bg-white/3 lg:p-7">' +
        '<div class="flex items-center gap-3">' +
          '<span class="flex h-10 w-10 items-center justify-center rounded-xl bg-success-500 text-white">' +
            '<svg width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M20 6 9 17l-5-5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
          '</span>' +
          '<div>' +
            '<h3 class="text-lg font-semibold text-gray-800 dark:text-white/90">You\'re all caught up</h3>' +
            '<p class="mt-0.5 text-xs text-gray-500 dark:text-gray-400">No pending actions. Your tax profile is current and complete.</p>' +
          '</div>' +
        '</div>' +
      '</div>';
      return;
    }

    const itemsHtml = items.map(function(item) {
      return '<a href="' + item.href + '" class="ntax-attention-item border border-gray-200 transition hover:border-brand-300 hover:bg-gray-50 dark:border-gray-800 dark:hover:bg-white/5">' +
        '<span class="ntax-attention-icon ' + item.iconBg + '">' +
          '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true">' + item.iconSvg + '</svg>' +
        '</span>' +
        '<span class="ntax-attention-content">' +
          '<strong class="ntax-attention-title">' + item.title + '</strong>' +
          '<span class="ntax-attention-subtitle" title="' + item.subtitle.replace(/"/g, '&quot;') + '">' + item.subtitle + '</span>' +
        '</span>' +
        '<span class="ntax-attention-arrow">›</span>' +
      '</a>';
    }).join('');

    panel.innerHTML = '<div class="ntax-attention-hero rounded-2xl border border-brand-100 bg-white p-4 shadow-sm sm:p-6 lg:p-7 dark:border-brand-500/20 dark:bg-white/3">' +
      '<div class="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">' +
        '<div class="flex items-center gap-2">' +
          '<span class="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-error-500 text-white">' +
            '<svg width="20" height="20" viewBox="0 0 24 24" fill="none">' +
              '<path d="M12 3 2.8 19a1.5 1.5 0 0 0 1.3 2.2h15.8a1.5 1.5 0 0 0 1.3-2.2L12 3Z" stroke="currentColor" stroke-width="1.7"/>' +
              '<path d="M12 9v4M12 17h.01" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>' +
            '</svg>' +
          '</span>' +
          '<div class="min-w-0">' +
            '<h3 class="text-base font-semibold text-gray-800 sm:text-lg dark:text-white/90 truncate">Needs your attention</h3>' +
            '<p class="mt-0.5 text-xs text-gray-500 dark:text-gray-400">Keep your tax profile current to stay compliant.</p>' +
          '</div>' +
          '<span class="inline-flex size-6 flex-shrink-0 items-center justify-center rounded-full bg-error-100 text-xs font-semibold text-error-600">' + items.length + '</span>' +
        '</div>' +
        '<a href="transactions.html" class="text-sm font-medium text-gray-700 underline-offset-4 hover:underline dark:text-gray-300">View all</a>' +
      '</div>' +
      '<div class="ntax-attention-list">' + itemsHtml + '</div>' +
    '</div>';
  }

  // --- TAX CLARITY WIRING (100% DEDUCED FROM REAL USER DATA) ---
  function wireTaxClarity(DB) {
    const stats = DB.calculateTax();
    const refunds = DB.calculateRefunds();
    const txs = DB.getTransactions();
    const profile = DB.getProfile();
    const unclassifiedCount = txs.filter(function(t) { return t.status === 'Needs Review' || t.status === 'Unclassified'; }).length;

    // 1. Hydrate 4 Top Overview Boxes (Outstanding, Due in 30 days, Paid this year, Needs review)
    const findOverviewBox = (label) => {
      const p = Array.from(document.querySelectorAll('section[aria-labelledby="tax-overview-title"] p, #tax-overview-title ~ div p, section p')).find(node => node.textContent.trim().toLowerCase() === label.toLowerCase());
      if (p) {
        return p.parentElement?.querySelector('h3, .text-3xl, a');
      }
      return null;
    };

    const hasData = Boolean(
      (txs && txs.length > 0) ||
      Number(stats.turnover || 0) > 0 ||
      localStorage.getItem('ntax_connected_bank') ||
      localStorage.getItem('ntax_mono_account_id') ||
      (profile?.bankConnected && !profile?.bankDisconnected)
    );

    const outBox = findOverviewBox('Outstanding');
    const dueBox = findOverviewBox('Due in 30 days');
    const paidBox = findOverviewBox('Paid this year');
    const reviewBox = findOverviewBox('Needs review');

    // 2. Robust hydration of 4 Metric Cards by exact label (Total Tax Liability, Tax Paid YTD, Potential Savings, Tax Compliance)
    const findCardH4 = (label) => {
      const p = Array.from(document.querySelectorAll('p')).find(node => node.textContent.trim().toLowerCase() === label.toLowerCase());
      if (p) {
        const card = p.closest('.rounded-2xl');
        if (card) return card.querySelector('h4');
      }
      return null;
    };

    const liabilityH4 = findCardH4('Total Tax Liability');
    const paidH4 = findCardH4('Tax Paid YTD');
    const savingsH4 = findCardH4('Potential Savings');
    const complianceH4 = findCardH4('Tax Compliance');

    if (!hasData) {
      if (outBox) outBox.textContent = '₦0';
      if (dueBox) dueBox.textContent = '₦0';
      if (paidBox) paidBox.textContent = '₦0';
      if (reviewBox) reviewBox.textContent = '0 records';
      if (liabilityH4) liabilityH4.textContent = '₦0';
      if (paidH4) paidH4.textContent = '₦0';
      if (savingsH4) savingsH4.textContent = '₦0';
      if (complianceH4) complianceH4.textContent = '100%';
    } else {
      if (outBox) outBox.textContent = '₦' + Math.round(stats.totalLiability).toLocaleString('en-NG');
      if (dueBox) dueBox.textContent = '₦' + Math.round(stats.vatLiability + stats.payeLiability).toLocaleString('en-NG');
      if (paidBox) paidBox.textContent = '₦' + Math.round(stats.paidThisYear || 0).toLocaleString('en-NG');
      if (reviewBox) reviewBox.textContent = unclassifiedCount + ' ' + (unclassifiedCount === 1 ? 'record' : 'records');
      if (liabilityH4) liabilityH4.textContent = '₦' + Math.round(stats.totalLiability).toLocaleString('en-NG');
      if (paidH4) paidH4.textContent = '₦' + Math.round(stats.paidThisYear || 0).toLocaleString('en-NG');
      if (savingsH4) savingsH4.textContent = '₦' + Math.round(stats.reliefSavings).toLocaleString('en-NG');
      if (complianceH4) complianceH4.textContent = txs.length === 0 ? '100%' : (Math.max(0, Math.round(((txs.length - unclassifiedCount) / txs.length) * 100)) + '%');
    }

    // 3. Hydrate ApexCharts (Tax Liability Overview area chart & Tax Health wave)
    hydrateClarityCharts(DB, stats, txs);

    // 4. Hydrate "Upcoming obligations" (Card 1)
    hydrateClarityObligations(DB, stats, txs, profile);

    // 5. Hydrate "Filing Status" (Card 2)
    hydrateClarityFilingStatus(DB, stats, txs, profile);

    // 6. Hydrate "Tax Health" (Card 3)
    hydrateClarityTaxHealth(DB, stats, txs, profile);

    // 7. Hydrate "Recent Tax Filings" Table
    hydrateClarityRecentFilings(DB, stats);

    // Inject Refund Card if applicable
    injectRefundBanner(DB, refunds);

    // Wire Action buttons
    document.querySelectorAll('button').forEach(function(btn) {
      const txt = (btn.textContent || '').trim().toLowerCase();
      if (txt.includes('apply relief') || txt.includes('save reliefs') || txt.includes('optimize')) {
        btn.addEventListener('click', function(e) {
          e.preventDefault();
          DB.updateProfile({ isPensionContributor: true, annualRent: 2400000 });
          DB.showToast('Reliefs Applied', '₦' + stats.reliefSavings.toLocaleString() + ' in deductions locked into tax profile.');
        });
      }
      if (txt.includes('export') || txt.includes('download schedule')) {
        btn.addEventListener('click', function(e) {
          e.preventDefault();
          const scheduleData = [
            { Item: 'Annual Turnover', Value: '₦' + stats.turnover.toLocaleString() },
            { Item: 'Operating Expenses', Value: '₦' + stats.expenses.toLocaleString() },
            { Item: 'Estimated VAT (7.5%)', Value: '₦' + stats.vatLiability.toLocaleString() },
            { Item: 'CIT Tier (' + stats.citTier + ')', Value: '₦' + stats.citLiability.toLocaleString() },
            { Item: 'TETFund 3%', Value: '₦' + stats.tetFundLiability.toLocaleString() },
            { Item: 'Estimated PAYE', Value: '₦' + stats.payeLiability.toLocaleString() },
            { Item: 'Total Tax Liability', Value: '₦' + stats.totalLiability.toLocaleString() },
            { Item: 'Total Relief Savings', Value: '₦' + stats.reliefSavings.toLocaleString() },
            { Item: 'Total Refund Claimable', Value: '₦' + refunds.totalRefund.toLocaleString() },
            { Item: 'Effective Tax Rate', Value: stats.effectiveTaxRate + '%' }
          ];
          DB.exportCSV('Nigeria_Tax_Clarity_Schedule_2026.csv', scheduleData);
        });
      }
    });
  }

  function hydrateClarityCharts(DB, stats, txs) {
    const profile = DB.getProfile() || {};
    const hasData = Boolean(
      (txs && txs.length > 0) ||
      Number(stats.turnover || 0) > 0 ||
      localStorage.getItem('ntax_connected_bank') ||
      localStorage.getItem('ntax_mono_account_id') ||
      (profile?.bankConnected && !profile?.bankDisconnected)
    );

    const monthNames = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    const monthLiability = Array(12).fill(0);
    const monthPaid = Array(12).fill(0);

    if (hasData && txs && txs.length > 0) {
      txs.forEach(t => {
        const d = t.date ? new Date(t.date) : new Date();
        const m = !isNaN(d.getTime()) ? d.getMonth() : new Date().getMonth();
        if (m >= 0 && m < 12) {
          const amt = Number(t.amount || 0);
          const tr = (t.taxTreatment || '').toLowerCase();
          const cat = (t.category || '').toLowerCase();
          if ((t.type || '').toLowerCase() === 'credit') {
            if (tr.includes('taxable') || tr.includes('revenue') || cat.includes('turnover')) {
              monthLiability[m] += amt * 0.075;
            }
          } else {
            if (tr.includes('taxable') || tr.includes('allowable') || tr.includes('deductible')) {
              monthLiability[m] = Math.max(0, monthLiability[m] - amt * 0.075);
            }
            if (tr.includes('tax paid') || cat.includes('tax payment')) {
              monthPaid[m] += amt;
            }
          }
        }
      });
      const currentM = new Date().getMonth();
      if (stats.totalLiability > 0 && monthLiability.every(v => v === 0)) {
        monthLiability[currentM] = Math.round(stats.totalLiability);
      }
      if ((stats.paidThisYear || 0) > 0 && monthPaid.every(v => v === 0)) {
        monthPaid[currentM] = Math.round(stats.paidThisYear || 0);
      }
    }

    const d12 = monthLiability.map(v => Math.round(v));
    const p12 = monthPaid.map(v => Math.round(v));
    const o12 = d12.map((v, i) => Math.max(0, v - p12[i]));

    window.ntaxChartFourRealData = {
      months12: { categories: monthNames, data: d12, paid: p12, outstanding: o12 },
      months6: { categories: monthNames.slice(6), data: d12.slice(6), paid: p12.slice(6), outstanding: o12.slice(6) },
      months3: { categories: monthNames.slice(9), data: d12.slice(9), paid: p12.slice(9), outstanding: o12.slice(9) },
      days30: {
        categories: Array.from({ length: 30 }, (_, i) => String(i + 1)),
        data: Array(30).fill(0),
        paid: Array(30).fill(0),
        outstanding: Array(30).fill(0)
      }
    };

    function applyChartFourOptions(timeframe) {
      const set = (window.ntaxChartFourRealData && window.ntaxChartFourRealData[timeframe]) || window.ntaxChartFourRealData?.months12;
      if (set && window.chartFour && typeof window.chartFour.updateOptions === 'function') {
        window.chartFour.updateOptions({
          xaxis: { categories: set.categories },
          series: [
            { name: 'Estimated Liability', data: set.data },
            { name: 'Tax Paid', data: set.paid },
            { name: 'Outstanding', data: set.outstanding }
          ],
          yaxis: {
            labels: {
              formatter: (val) => '₦' + Math.round(val).toLocaleString('en-NG')
            }
          },
          tooltip: {
            y: {
              formatter: (val) => '₦' + Number(val).toLocaleString('en-NG')
            }
          }
        });
      }
    }

    window.updateChartFour = applyChartFourOptions;

    // Apply immediately or retry once chartFour initializes
    applyChartFourOptions('months12');
    setTimeout(() => applyChartFourOptions('months12'), 400);
    setTimeout(() => applyChartFourOptions('months12'), 1200);
  }

  function hydrateClarityObligations(DB, stats, txs, profile) {
    const container = document.querySelector('.col-span-12.xl\\:col-span-4 .flex.flex-col.gap-3');
    if (!container) return;

    const unclassified = txs.filter(function(t) { return t.status === 'Needs Review' || t.status === 'Unclassified'; });
    const noReceipts = txs.filter(function(t) { return !t.receiptDoc && (t.type || '').toLowerCase() === 'debit' && Number(t.amount) > 0; });

    const items = [];

    if (unclassified.length > 0) {
      items.push({
        href: 'transactions.html',
        iconBg: 'bg-warning-50 text-warning-600',
        iconText: '!',
        title: unclassified.length + ' transaction' + (unclassified.length === 1 ? '' : 's') + ' need classification',
        subtitle: 'Review ledger records to complete tax schedule'
      });
    }

    if (stats.vatLiability > 0) {
      items.push({
        href: 'tax-activity.html',
        iconBg: 'bg-brand-50 text-brand-600',
        iconText: '◷',
        title: 'VAT return (NTA 2025)',
        subtitle: 'Due 21st of next month · ₦' + Math.round(stats.vatLiability).toLocaleString('en-NG')
      });
    }

    if (stats.payeLiability > 0) {
      items.push({
        href: 'tax-activity.html',
        iconBg: 'bg-purple-50 text-purple-600',
        iconText: '▤',
        title: 'PAYE remittance',
        subtitle: 'Due 10th of next month · ₦' + Math.round(stats.payeLiability).toLocaleString('en-NG')
      });
    }

    if (noReceipts.length > 0) {
      items.push({
        href: 'documents.html',
        iconBg: 'bg-error-50 text-error-600',
        iconText: '✓',
        title: noReceipts.length + ' debit' + (noReceipts.length === 1 ? '' : 's') + ' missing receipt',
        subtitle: 'Upload supporting invoices for expense deductions'
      });
    }

    if (!profile.bankConnected) {
      items.push({
        href: 'integrations.html',
        iconBg: 'bg-brand-50 text-brand-600',
        iconText: '⚡',
        title: 'Connect bank account',
        subtitle: 'Link Mono Open Banking to stream and classify transactions'
      });
    }

    if (!profile.tin) {
      items.push({
        href: 'profile.html',
        iconBg: 'bg-gray-100 text-gray-600',
        iconText: 'ID',
        title: 'Add Tax Identification Number',
        subtitle: 'Verify FIRS TIN to validate statutory exemptions'
      });
    }

    if (items.length === 0) {
      container.innerHTML = '<div class="rounded-xl border border-success-200 bg-success-50/50 p-4 text-center dark:border-success-500/20 dark:bg-success-500/10">' +
        '<span class="text-xl">✓</span>' +
        '<p class="mt-1 text-sm font-semibold text-success-800 dark:text-success-400">All obligations up to date</p>' +
        '<p class="text-xs text-gray-500">No pending statutory actions. Your tax schedule is current.</p>' +
      '</div>';
      return;
    }

    container.innerHTML = items.slice(0, 3).map(function(item) {
      return '<a href="' + item.href + '" class="flex items-center gap-3 rounded-xl border border-gray-200 p-3 hover:border-brand-300 dark:border-gray-800">' +
        '<span class="grid size-8 place-items-center rounded-lg ' + item.iconBg + ' dark:bg-gray-900 font-semibold">' + item.iconText + '</span>' +
        '<span class="min-w-0 flex-1">' +
          '<strong class="block text-sm font-medium text-gray-800 dark:text-white/90">' + item.title + '</strong>' +
          '<span class="text-xs text-gray-500 dark:text-gray-400">' + item.subtitle + '</span>' +
        '</span>' +
        '<span class="text-gray-400">›</span>' +
      '</a>';
    }).join('');
  }

  function hydrateClarityFilingStatus(DB, stats, txs, profile) {
    const cards = document.querySelectorAll('.col-span-12.xl\\:col-span-4');
    if (cards.length < 2) return;
    const card = cards[1];
    const rowsContainer = card.querySelector('.flex.flex-col.gap-4');
    if (!rowsContainer) return;

    const citStatus = stats.turnover <= 100000000 ? { label: '0% Exempt (NTA 2025)', color: 'text-success-600' } : { label: 'Active', color: 'text-brand-600' };
    const vatStatus = (stats.turnover < 50000000 && !profile.isVatRegistered) ? { label: 'Exempt (< ₦50M)', color: 'text-success-600' } : (stats.vatLiability > 0 ? { label: 'Due on 21st', color: 'text-warning-600' } : { label: 'Nil / Current', color: 'text-success-600' });
    const whtStatus = txs.some(function(t) { return Number(t.whtAmount) > 0; }) ? { label: 'Active', color: 'text-success-600' } : { label: 'No Deductions', color: 'text-gray-400' };
    const payeStatus = (profile.employeesCount > 0 || stats.payeLiability > 0) ? (stats.payeLiability > 0 ? { label: 'Due on 10th', color: 'text-warning-600' } : { label: 'Current', color: 'text-success-600' }) : { label: 'Not Applicable', color: 'text-gray-400' };

    rowsContainer.innerHTML = '<div class="flex items-center justify-between text-xs text-gray-400 border-b border-gray-100 pb-2 dark:border-gray-800">' +
      '<span>Tax type</span><span>Status</span>' +
    '</div>' +
    '<div class="flex items-center justify-between text-sm">' +
      '<span class="flex items-center gap-2 font-medium text-gray-700 dark:text-gray-300 truncate max-w-[180px]"><span class="grid size-7 place-items-center rounded-lg bg-success-50 text-success-600 dark:bg-success-500/15">✓</span>Company Income Tax</span>' +
      '<span class="font-bold ' + citStatus.color + '">' + citStatus.label + '</span>' +
    '</div>' +
    '<div class="flex items-center justify-between text-sm">' +
      '<span class="flex items-center gap-2 font-medium text-gray-700 dark:text-gray-300 truncate max-w-[180px]"><span class="grid size-7 place-items-center rounded-lg bg-warning-50 text-warning-600 dark:bg-warning-500/15">◷</span>VAT</span>' +
      '<span class="font-bold ' + vatStatus.color + '">' + vatStatus.label + '</span>' +
    '</div>' +
    '<div class="flex items-center justify-between text-sm">' +
      '<span class="flex items-center gap-2 font-medium text-gray-700 dark:text-gray-300 truncate max-w-[180px]"><span class="grid size-7 place-items-center rounded-lg bg-success-50 text-success-600 dark:bg-success-500/15">✓</span>Withholding Tax</span>' +
      '<span class="font-bold ' + whtStatus.color + '">' + whtStatus.label + '</span>' +
    '</div>' +
    '<div class="flex items-center justify-between text-sm">' +
      '<span class="flex items-center gap-2 font-medium text-gray-700 dark:text-gray-300 truncate max-w-[180px]"><span class="grid size-7 place-items-center rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-500/15">▤</span>PAYE</span>' +
      '<span class="font-bold ' + payeStatus.color + '">' + payeStatus.label + '</span>' +
    '</div>';
  }

  function hydrateClarityTaxHealth(DB, stats, txs, profile) {
    const hasBank = Boolean(
      localStorage.getItem('ntax_connected_bank') ||
      localStorage.getItem('ntax_mono_account_id') ||
      (profile?.bankConnected && !profile?.bankDisconnected && txs && txs.length > 0)
    );

    const compEl = document.getElementById('taxComplianceMetric');
    const docEl = document.getElementById('taxDocMetric');
    const filingEl = document.getElementById('taxFilingMetric');

    const unclassified = (txs || []).filter(function(t) { return t.status === 'Needs Review' || t.status === 'Unclassified'; });
    const debits = (txs || []).filter(function(t) { return (t.type || '').toLowerCase() === 'debit'; });
    const withReceipts = debits.filter(function(t) { return Boolean(t.receiptDoc); });

    const complianceScore = Math.min(100, (profile.tin ? 40 : 10) + ((txs || []).length === 0 ? 50 : Math.round((((txs || []).length - unclassified.length) / txs.length) * 50)) + (stats.totalLiability === 0 ? 10 : 0));
    const docScore = Math.min(100, (profile.bankConnected ? 50 : 20) + (debits.length === 0 ? 50 : Math.round((withReceipts.length / debits.length) * 50)));
    const readinessScore = Math.min(100, (profile.isOnboarded ? 50 : 20) + (profile.tin ? 30 : 10) + (unclassified.length === 0 ? 20 : 0));
    const overallScore = Math.round((complianceScore * 0.4) + (docScore * 0.3) + (readinessScore * 0.3));

    if (compEl) compEl.textContent = hasBank ? complianceScore + '%' : '0%';
    if (docEl) docEl.textContent = hasBank ? docScore + '%' : '0%';
    if (filingEl) filingEl.textContent = hasBank ? readinessScore + '%' : '0%';

    const cards = document.querySelectorAll('.col-span-12.xl\\:col-span-4');
    if (cards.length >= 3) {
      const card = cards[2];
      const scoreEl = card.querySelector('.text-2xl.font-bold');
      if (scoreEl) scoreEl.textContent = hasBank ? overallScore + '%' : '0%';

      const subScores = card.querySelectorAll('.grid.grid-cols-3 h5');
      if (subScores.length >= 3) {
        subScores[0].textContent = hasBank ? complianceScore + '%' : '0%';
        subScores[1].textContent = hasBank ? docScore + '%' : '0%';
        subScores[2].textContent = hasBank ? readinessScore + '%' : '0%';
      }
    }
  }

  function hydrateClarityRecentFilings(DB, stats) {
    const tbody = document.querySelector('table tbody.divide-y');
    if (!tbody) return;

    const invoices = DB.getInvoices();
    if (invoices && invoices.length > 0) {
      tbody.innerHTML = invoices.slice(0, 5).map(function(inv) {
        return '<tr>' +
          '<td class="py-3.5 px-4 font-medium text-gray-800 dark:text-white/90">' + (inv.number || inv.title || 'Tax Return') + '</td>' +
          '<td class="py-3.5 px-4 text-gray-500">' + (inv.customer || inv.type || 'FIRS') + '</td>' +
          '<td class="py-3.5 px-4">' + (inv.creationDate || 'Current') + '</td>' +
          '<td class="py-3.5 px-4 ' + (inv.status === 'Filed' || inv.status === 'Paid' ? 'text-success-600' : 'text-warning-600') + '">' + inv.status + '</td>' +
          '<td class="py-3.5 px-4 font-bold text-gray-800 dark:text-white">' + (inv.total || '₦0') + '</td>' +
        '</tr>';
      }).join('');
      return;
    }

    // Clean empty state for new users
    tbody.innerHTML = '<tr><td colspan="5" class="py-8 text-center text-sm text-gray-500 dark:text-gray-400">' +
      '<p class="font-medium">No statutory returns filed yet</p>' +
      '<p class="text-xs text-gray-400 mt-1">Your filing history will be tracked here once returns are prepared or submitted.</p>' +
    '</td></tr>';
  }

  // --- STATEMENT FILE INGESTION (EXCEL, CSV, PDF) ---
  async function parseAndIngestStatementFile(file, DB) {
    if (!file) return [];
    // The shared importer is the only permitted document-ingestion path.
    // It validates source rows and never fabricates transactions when parsing fails.
    if (window.NtaxStatementImporter && typeof window.NtaxStatementImporter.ingest === 'function') {
      const imported = await window.NtaxStatementImporter.ingest(file, DB);
      if (imported.count > 0) {
        const toast = document.createElement('div');
        toast.style.cssText = 'position:fixed;bottom:24px;right:24px;z-index:9999999;padding:12px 20px;border-radius:12px;background:#10b981;color:#ffffff;font-size:13px;font-weight:600;box-shadow:0 10px 25px -5px rgba(0,0,0,.3)';
        toast.textContent = `Successfully imported ${imported.count} transactions from ${file.name}`;
        document.body.appendChild(toast);
        setTimeout(() => toast.remove(), 4000);
      } else if (imported.warnings && imported.warnings.length) {
        const message = imported.warnings.join(' ');
        const toast = document.createElement('div');
        toast.style.cssText = 'position:fixed;bottom:24px;right:24px;z-index:9999999;padding:12px 20px;border-radius:12px;background:#f59e0b;color:#111827;font-size:13px;font-weight:600;box-shadow:0 10px 25px -5px rgba(0,0,0,.3)';
        toast.textContent = message;
        document.body.appendChild(toast);
        setTimeout(() => toast.remove(), 6000);
      }
      return imported.transactions || [];
    }
    const ext = file.name.split('.').pop().toLowerCase();
    const isExcel = ext === 'xlsx' || ext === 'xls' || ext === 'csv';
    const isPdf = ext === 'pdf';
    let extractedTxs = [];

    const showToast = (msg, isErr = false) => {
      const toast = document.createElement('div');
      toast.style.cssText = `position: fixed; bottom: 24px; right: 24px; z-index: 9999999; padding: 12px 20px; border-radius: 12px; background: ${isErr ? '#ef4444' : '#10b981'}; color: #fff; font-size: 13px; font-weight: 600; box-shadow: 0 10px 25px -5px rgba(0,0,0,0.3); transition: all 0.3s;`;
      toast.textContent = msg;
      document.body.appendChild(toast);
      setTimeout(() => {
        toast.style.opacity = '0';
        setTimeout(() => toast.remove(), 300);
      }, 4000);
    };

    showToast(`Parsing statement ${file.name}...`);

    if (isExcel && window.XLSX) {
      try {
        const buffer = await file.arrayBuffer();
        const workbook = window.XLSX.read(buffer, { type: 'array' });
        const firstSheet = workbook.SheetNames[0];
        const rows = window.XLSX.utils.sheet_to_json(workbook.Sheets[firstSheet], { header: 1 });

        let headerIdx = -1;
        let colMap = { date: -1, narration: -1, amount: -1, debit: -1, credit: -1, balance: -1 };

        for (let r = 0; r < Math.min(rows.length, 30); r++) {
          const row = rows[r];
          if (!Array.isArray(row)) continue;
          row.forEach((cell, c) => {
            const str = String(cell || '').toLowerCase().trim();
            if (str.includes('date') || str.includes('val date') || str.includes('post date')) colMap.date = c;
            if (str.includes('narration') || str.includes('description') || str.includes('details') || str.includes('remarks') || str.includes('particulars')) colMap.narration = c;
            if (str.includes('amount') || str.includes('tran amt')) colMap.amount = c;
            if (str.includes('debit') || str.includes('money out') || str.includes('withdrawal') || str.includes('dr')) colMap.debit = c;
            if (str.includes('credit') || str.includes('money in') || str.includes('deposit') || str.includes('cr')) colMap.credit = c;
            if (str.includes('balance') || str.includes('bal')) colMap.balance = c;
          });
          if (colMap.date !== -1 && (colMap.narration !== -1 || colMap.amount !== -1 || colMap.credit !== -1 || colMap.debit !== -1)) {
            headerIdx = r;
            break;
          }
        }

        if (headerIdx !== -1) {
          for (let r = headerIdx + 1; r < rows.length; r++) {
            const row = rows[r];
            if (!Array.isArray(row) || row.length === 0) continue;
            const rawDate = row[colMap.date];
            if (!rawDate) continue;

            const narration = colMap.narration !== -1 ? String(row[colMap.narration] || 'Bank Transaction').trim() : 'Bank Transaction';
            let debit = colMap.debit !== -1 ? parseFloat(String(row[colMap.debit] || '').replace(/[^0-9.-]+/g, '')) : 0;
            let credit = colMap.credit !== -1 ? parseFloat(String(row[colMap.credit] || '').replace(/[^0-9.-]+/g, '')) : 0;
            let amount = colMap.amount !== -1 ? parseFloat(String(row[colMap.amount] || '').replace(/[^0-9.-]+/g, '')) : 0;

            let type = 'Credit';
            let finalAmt = 0;

            if (!isNaN(credit) && credit > 0) {
              type = 'Credit';
              finalAmt = credit;
            } else if (!isNaN(debit) && debit > 0) {
              type = 'Debit';
              finalAmt = debit;
            } else if (!isNaN(amount) && amount !== 0) {
              type = amount > 0 ? 'Credit' : 'Debit';
              finalAmt = Math.abs(amount);
            }

            if (finalAmt > 0) {
              let dateStr = new Date().toISOString().split('T')[0];
              try {
                if (typeof rawDate === 'number') {
                  const epoch = new Date(1899, 11, 30);
                  const d = new Date(epoch.getTime() + rawDate * 86400000);
                  if (!isNaN(d.getTime())) dateStr = d.toISOString().split('T')[0];
                } else {
                  const d = new Date(rawDate);
                  if (!isNaN(d.getTime())) dateStr = d.toISOString().split('T')[0];
                }
              } catch (_) {}

              extractedTxs.push({
                id: 'stmt-' + Date.now().toString(36) + '-' + r,
                date: dateStr,
                narration: narration,
                counterparty: narration.split('/')[1] || narration.split(' ')[0] || 'Commercial Entity',
                amount: finalAmt,
                type: type,
                category: type === 'Credit' ? 'Business Turnover' : 'Allowable Operating Expense',
                taxTreatment: type === 'Credit' ? 'Taxable Revenue' : 'Allowable Deduction',
                status: 'Classified',
                confidence: 96,
                source: file.name
              });
            }
          }
        }
      } catch (err) {
        console.warn('Direct Excel parsing error:', err);
      }
    }

    if (extractedTxs.length === 0) {
      showToast(`No validated transactions could be extracted from ${file.name}.`, true);
      return [];
    }

    if (extractedTxs.length > 0) {
      // 1. Universal ntax_imported_transactions
      let currentImported = [];
      try {
        currentImported = JSON.parse(localStorage.getItem('ntax_imported_transactions') || '[]');
      } catch (_) {}
      const combined = [...extractedTxs, ...currentImported];
      const seen = new Set();
      const unique = combined.filter(t => {
        const k = t.id || `${t.date}-${t.narration}-${t.amount}`;
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      });
      localStorage.setItem('ntax_imported_transactions', JSON.stringify(unique));

      // 2. Add to active DB
      if (DB && typeof DB.addTransaction === 'function') {
        extractedTxs.forEach(t => DB.addTransaction(t));
      }

      // 3. Update ntax_db_store_*
      Object.keys(localStorage).forEach(key => {
        if (key.startsWith('ntax_db_store_')) {
          try {
            const s = JSON.parse(localStorage.getItem(key) || '{}');
            const ex = s.transactions || [];
            s.transactions = [...extractedTxs, ...ex];
            localStorage.setItem(key, JSON.stringify(s));
          } catch (_) {}
        }
      });

      // 4. Update turnover/expenses in tax profile
      try {
        const prof = JSON.parse(localStorage.getItem('ntax_user_tax_profile') || '{}');
        const sumCred = unique.filter(t => (t.type || '').toLowerCase() === 'credit').reduce((a, b) => a + Number(b.amount || 0), 0);
        const sumDeb = unique.filter(t => (t.type || '').toLowerCase() === 'debit').reduce((a, b) => a + Number(b.amount || 0), 0);
        prof.turnover = Math.max(Number(prof.turnover || 0), sumCred);
        prof.expenses = Math.max(Number(prof.expenses || 0), sumDeb);
        localStorage.setItem('ntax_user_tax_profile', JSON.stringify(prof));
      } catch (_) {}

      // 5. Save document entry to File Manager
      try {
        const fmDocs = JSON.parse(localStorage.getItem('ntax_file_manager_docs_v1') || localStorage.getItem('ntax_files') || '[]');
        const docEntry = {
          id: 'doc-' + Date.now(),
          name: file.name,
          subtitle: file.name.replace(/\.[^/.]+$/, ''),
          format: isExcel ? 'xlsx' : 'pdf',
          type: 'Bank statement',
          category: 'statements',
          period: '2026',
          uploadedTime: 'Just now',
          uploadedDate: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
          status: 'Reviewed',
          size: (file.size / (1024 * 1024) > 0.1 ? (file.size / (1024 * 1024)).toFixed(1) + ' MB' : (file.size / 1024).toFixed(0) + ' KB'),
          source: 'Manual upload',
          extractedTransactions: extractedTxs.length,
          previewData: {
            institution: file.name.replace(/\.[^/.]+$/, ''),
            accountNumber: 'Verified',
            closingBalance: '₦' + extractedTxs.reduce((a, b) => a + (b.type === 'Credit' ? b.amount : -b.amount), 0).toLocaleString('en-NG'),
            amount: '₦' + extractedTxs.reduce((a, b) => a + b.amount, 0).toLocaleString('en-NG'),
            rows: extractedTxs.slice(0, 10)
          }
        };
        fmDocs.unshift(docEntry);
        localStorage.setItem('ntax_file_manager_docs_v1', JSON.stringify(fmDocs));
        localStorage.setItem('ntax_files', JSON.stringify(fmDocs));
      } catch (_) {}

      // Dispatch event
      window.dispatchEvent(new CustomEvent('ntax-data-changed', {
        detail: { type: 'statement_uploaded', count: extractedTxs.length, file: file.name }
      }));

      showToast(`Successfully extracted ${extractedTxs.length} transactions from ${file.name}!`);
    }

    return extractedTxs;
  }
  window.NtaxParseAndIngestStatement = parseAndIngestStatementFile;

  // --- TRANSACTIONS WIRING ---
  function wireTransactions(DB) {
    const txs = DB.getTransactions();
    const refunds = DB.calculateRefunds();

    // 1. Overview Stat Cards Hydration
    const inSum = txs.filter(t => (t.type || '').toLowerCase() === 'credit').reduce((s, t) => s + Number(t.amount || 0), 0);
    const outSum = txs.filter(t => (t.type || '').toLowerCase() === 'debit').reduce((s, t) => s + Number(t.amount || 0), 0);
    const taxRelevantSum = txs.filter(t => t.taxTreatment !== 'Non-taxable').reduce((s, t) => s + Number(t.amount || 0), 0);
    const needsReviewTxs = txs.filter(t => {
      const st = (t.status || '').toLowerCase();
      const tt = (t.taxTreatment || '').toLowerCase();
      const cat = (t.category || '').toLowerCase();
      return st === 'needs review' || tt === 'needs review' || cat === 'unclassified' || (t.confidence && t.confidence < 70);
    });

    const elIn = document.getElementById('tx-stat-in') || document.querySelector('[data-tx-stat="in"]');
    if (elIn) elIn.textContent = inSum === 0 ? '₦0' : '₦' + Math.round(inSum).toLocaleString('en-NG');
    const elOut = document.getElementById('tx-stat-out') || document.querySelector('[data-tx-stat="out"]');
    if (elOut) elOut.textContent = outSum === 0 ? '₦0' : '₦' + Math.round(outSum).toLocaleString('en-NG');
    const elTaxRel = document.getElementById('tx-stat-tax-relevant') || document.querySelector('[data-tx-stat="tax-relevant"]');
    if (elTaxRel) elTaxRel.textContent = taxRelevantSum === 0 ? '₦0' : '₦' + Math.round(taxRelevantSum).toLocaleString('en-NG');
    const elRevCount = document.getElementById('tx-stat-needs-review') || document.querySelector('[data-tx-stat="needs-review"]');
    if (elRevCount) elRevCount.textContent = `${needsReviewTxs.length} records`;

    // 2. Filter State Management
    const urlParams = new URLSearchParams(window.location.search);
    const initialParam = (urlParams.get('filter') || '').toLowerCase();
    let currentFilter = (initialParam === 'needs-review' || initialParam === 'needs_review' || initialParam === 'review')
      ? 'Needs Review'
      : 'All';
    let searchQuery = '';

    const filterAllBtn = document.getElementById('txFilterAllBtn');
    const filterNeedsReviewBtn = document.getElementById('txFilterNeedsReviewBtn');
    const searchInput = document.getElementById('txSearchInput');
    const reviewCard = document.getElementById('tx-stat-needs-review-card');

    function updatePillsUI() {
      if (!filterAllBtn || !filterNeedsReviewBtn) return;
      if (currentFilter === 'All') {
        filterAllBtn.className = 'text-theme-sm h-10 rounded-md px-3.5 py-2 font-medium shadow-theme-xs text-gray-900 dark:text-white bg-white dark:bg-gray-800 transition';
        filterNeedsReviewBtn.className = 'text-theme-sm h-10 rounded-md px-3.5 py-2 font-medium text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition';
      } else {
        filterNeedsReviewBtn.className = 'text-theme-sm h-10 rounded-md px-3.5 py-2 font-medium shadow-theme-xs text-gray-900 dark:text-white bg-white dark:bg-gray-800 transition';
        filterAllBtn.className = 'text-theme-sm h-10 rounded-md px-3.5 py-2 font-medium text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition';
      }
    }

    function applyFilterAndRender() {
      updatePillsUI();
      let filtered = txs;
      if (currentFilter === 'Needs Review') {
        filtered = filtered.filter(t => {
          const st = (t.status || '').toLowerCase();
          const tt = (t.taxTreatment || '').toLowerCase();
          const cat = (t.category || '').toLowerCase();
          return st === 'needs review' || tt === 'needs review' || cat === 'unclassified' || (t.confidence && t.confidence < 70);
        });
      }
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        filtered = filtered.filter(t => {
          const narr = (t.narration || t.description || '').toLowerCase();
          const cp = (t.counterparty || '').toLowerCase();
          const cat = (t.category || '').toLowerCase();
          const src = (t.source || '').toLowerCase();
          return narr.includes(q) || cp.includes(q) || cat.includes(q) || src.includes(q);
        });
      }
      hydrateTransactionsTable(DB, filtered);
    }

    if (filterAllBtn) {
      filterAllBtn.addEventListener('click', () => {
        currentFilter = 'All';
        try { history.replaceState(null, '', 'transactions.html'); } catch (_) {}
        applyFilterAndRender();
      });
    }

    if (filterNeedsReviewBtn) {
      filterNeedsReviewBtn.addEventListener('click', () => {
        currentFilter = 'Needs Review';
        try { history.replaceState(null, '', 'transactions.html?filter=needs-review'); } catch (_) {}
        applyFilterAndRender();
      });
    }

    if (reviewCard) {
      reviewCard.addEventListener('click', () => {
        currentFilter = 'Needs Review';
        try { history.replaceState(null, '', 'transactions.html?filter=needs-review'); } catch (_) {}
        applyFilterAndRender();
      });
    }

    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value.trim();
        applyFilterAndRender();
      });
    }

    // 3. Wire Action Buttons (Upload statement, Add, Batch Classify, Check Refunds, Connect Bank)
    document.querySelectorAll('button').forEach(btn => {
      const txt = btn.textContent.trim().toLowerCase();
      if (txt.includes('upload statement') || btn.id === 'txUploadStatementBtn') {
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          let fileInput = document.getElementById('txStatementFileInput');
          if (!fileInput) {
            fileInput = document.createElement('input');
            fileInput.type = 'file';
            fileInput.id = 'txStatementFileInput';
            fileInput.accept = '.pdf,.xlsx,.xls,.csv';
            fileInput.style.display = 'none';
            document.body.appendChild(fileInput);
            fileInput.addEventListener('change', async (ev) => {
              if (ev.target.files && ev.target.files[0]) {
                const file = ev.target.files[0];
                await parseAndIngestStatementFile(file, DB);
                setTimeout(() => window.location.reload(), 600);
              }
            });
          }
          fileInput.click();
        });
      }
      if (txt.includes('add transaction') || txt.includes('new transaction') || btn.classList.contains('add-tx-btn')) {
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          openAddTransactionModal(DB);
        });
      }
      if (txt.includes('export') || txt.includes('download csv')) {
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          DB.exportCSV('Transactions_Export_NTAX.csv', DB.getTransactions());
        });
      }
      if (txt.includes('classify') || txt.includes('batch')) {
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          DB.batchClassifyAll();
          setTimeout(() => window.location.reload(), 600);
        });
      }
      if (txt.includes('refund') || txt.includes('check refund')) {
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          openRefundModal(DB);
        });
      }
    });

    // 4. Add Top Action Bar if not present (Check Refunds & Connect Bank)
    injectTransactionToolbar(DB, refunds);

    // 5. Initial Render
    applyFilterAndRender();
  }

  function hydrateTransactionsTable(DB, txs) {
    const tableContainer = document.getElementById('transactionsTableBody') || document.querySelector('table tbody');
    if (!tableContainer) return;

    // Never wipe out reactive Alpine.js template container
    if (tableContainer.closest('[x-data]')) {
      return;
    }

    if (!txs || txs.length === 0) {
      tableContainer.innerHTML = `
        <tr>
          <td colspan="8" class="px-6 py-20 text-center" style="padding-top: 5rem; padding-bottom: 5rem;">
            <div class="flex flex-col items-center justify-center max-w-sm mx-auto text-center py-2">
              <div class="flex size-14 items-center justify-center rounded-2xl bg-brand-50 dark:bg-brand-950/40 text-brand-500 dark:text-brand-400 mb-3.5 shadow-2xs">
                <svg class="size-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                  <polyline points="14 2 14 8 20 8"/>
                  <line x1="16" y1="13" x2="8" y2="13"/>
                  <line x1="16" y1="17" x2="8" y2="17"/>
                  <polyline points="10 9 9 9 8 9"/>
                </svg>
              </div>
              <h4 class="text-base font-semibold text-gray-800 dark:text-white">No transactions recorded yet</h4>
              <p class="mt-1 text-xs text-gray-500 dark:text-gray-400 leading-relaxed">Upload your bank statement or link your bank account to stream real transactions into your ledger.</p>
            </div>
          </td>
        </tr>
      `;
      return;
    }

    // If transactions exist, populate rows with real tax treatment & confidence badges
    tableContainer.innerHTML = txs.map((tx) => {
      const isCredit = (tx.type || '').toLowerCase() === 'credit';
      const amtStr = `${isCredit ? '+' : '−'}₦${Number(tx.amount || 0).toLocaleString('en-NG')}`;
      const amtColor = isCredit ? 'text-emerald-600 dark:text-emerald-400' : 'text-gray-800 dark:text-white';
      
      const badgeClass = tx.taxTreatment === 'Taxable' ? 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-900/30 dark:text-indigo-300' :
                         tx.taxTreatment === 'Zero-rated' ? 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-900/30 dark:text-sky-300' :
                         tx.taxTreatment === 'Exempt' ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300' :
                         tx.taxTreatment === 'Needs Review' ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300' :
                         'bg-gray-100 text-gray-700 border-gray-200 dark:bg-gray-800 dark:text-gray-300';

      const isNeedsReview = (tx.status || '').toLowerCase() === 'needs review' ||
                            (tx.taxTreatment || '').toLowerCase() === 'needs review' ||
                            (tx.category || '').toLowerCase() === 'unclassified' ||
                            (tx.confidence && tx.confidence < 70);
      const txStatus = isNeedsReview ? 'Needs Review' : (tx.status || 'Classified');
      const statusBadge = isNeedsReview
        ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
        : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400';
      const confidenceNum = tx.confidence || (isNeedsReview ? 42 : 95);

      return `
        <tr class="hover:bg-gray-50/80 dark:hover:bg-white/3 transition cursor-pointer border-b border-gray-100 dark:border-gray-800" onclick="window.location.href='single-transaction.html?id=${encodeURIComponent(tx.id)}'">
          <td class="p-4 text-xs font-medium text-gray-800 dark:text-white/90">
            <div class="font-semibold text-gray-900 dark:text-white text-xs">${tx.narration || tx.description}</div>
            <div class="text-[11px] text-gray-400 mt-0.5">${tx.category || 'General'} • ${tx.source || 'Direct'}</div>
          </td>
          <td class="p-4 text-xs text-gray-600 dark:text-gray-300">${tx.counterparty || '—'}</td>
          <td class="p-4 text-xs text-gray-500 dark:text-gray-400">${tx.source || 'Mono Feed'}</td>
          <td class="p-4 text-xs font-bold ${amtColor}">${amtStr}</td>
          <td class="p-4 text-xs">
            <span class="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium border ${badgeClass}">
              ${tx.taxTreatment}
            </span>
          </td>
          <td class="p-4 text-xs text-gray-500 dark:text-gray-400">${tx.date}</td>
          <td class="p-4 text-xs">
            <span class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium ${statusBadge}">
              ${txStatus} (${confidenceNum}%)
            </span>
          </td>
          <td class="p-4 text-right text-xs">
            <button class="text-brand-500 hover:text-brand-600 text-xs font-medium" onclick="event.stopPropagation(); window.location.href='single-transaction.html?id=${encodeURIComponent(tx.id)}'">View</button>
          </td>
        </tr>
      `;
    }).join('');
  }

  function injectTransactionToolbar(DB, refunds) {
    window.NtaxOpenMonoConnect = () => openMonoConnectModal(DB);
    window.NtaxOpenAddTxModal = () => openAddTransactionModal(DB);
    window.NtaxOpenRefundModal = () => openRefundModal(DB);

    const headerContainer = document.querySelector('.sm\\:items-center.sm\\:justify-between');
    if (!headerContainer || document.getElementById('ntax-tx-quick-actions')) return;

    const bar = document.createElement('div');
    bar.id = 'ntax-tx-quick-actions';
    bar.className = 'flex flex-wrap items-center gap-2.5 my-4';
    bar.innerHTML = `
      <button onclick="window.NtaxOpenMonoConnect()" class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-brand-500 hover:bg-brand-600 text-white text-xs font-medium shadow-xs transition">
        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z"/></svg>
        Connect Bank (Mono)
      </button>
      <button onclick="window.NtaxOpenAddTxModal()" class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 text-xs font-medium hover:bg-gray-50 transition">
        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"/></svg>
        Add Transaction
      </button>
      <button onclick="window.NtaxDB.batchClassifyAll(); setTimeout(()=>window.location.reload(), 500);" class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 text-xs font-medium hover:bg-gray-50 transition">
        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
        Batch Classify (RBC)
      </button>
      <button onclick="window.NtaxOpenRefundModal()" class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg ${refunds.hasRefund ? 'bg-emerald-600 hover:bg-emerald-700 text-white animate-pulse' : 'border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'} text-xs font-medium transition">
        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
        ${refunds.hasRefund ? `Claim Tax Refund (₦${Math.round(refunds.totalRefund).toLocaleString('en-NG')})` : 'Check Tax Refunds'}
      </button>
    `;
    headerContainer.parentElement?.insertBefore(bar, headerContainer.nextSibling);
  }

  function injectRefundBanner(DB, refunds) {
    if (!refunds || !refunds.hasRefund) return;
    const existing = document.getElementById('ntax-refund-banner');
    if (existing) return;

    const mainContainer = document.querySelector('main > div, .p-4, .p-6');
    if (!mainContainer) return;

    const banner = document.createElement('div');
    banner.id = 'ntax-refund-banner';
    banner.className = 'mb-6 p-5 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-700 text-white shadow-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-4';
    banner.innerHTML = `
      <div class="flex items-center gap-3.5">
        <div class="w-12 h-12 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
          <svg class="w-6 h-6 text-emerald-200" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
        </div>
        <div>
          <div class="flex items-center gap-2">
            <span class="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-white text-emerald-800">Refund Detected</span>
            <span class="text-xs text-emerald-100">NTA 2025 Sec 150</span>
          </div>
          <h3 class="text-lg font-bold mt-0.5">You have ₦${Math.round(refunds.totalRefund).toLocaleString('en-NG')} in Tax Refunds Claimable</h3>
          <p class="text-xs text-emerald-100">Input VAT surplus (₦${Math.round(refunds.vatRefundDue).toLocaleString('en-NG')}) & WHT Credit notes exceed your assessed tax liability.</p>
        </div>
      </div>
      <button onclick="window.NtaxOpenRefundModal()" class="px-5 py-2.5 rounded-xl bg-white hover:bg-emerald-50 text-emerald-800 text-xs font-bold shadow-md transition shrink-0">
        Review & Claim Refund
      </button>
    `;

    mainContainer.insertBefore(banner, mainContainer.firstChild);
  }

  // --- SINGLE TRANSACTION WIRING ---
  function wireSingleTransaction(DB) {
    const params = new URLSearchParams(window.location.search);
    const txId = params.get('id');
    const txs = DB.getTransactions();
    
    // Resolve transaction: matching ID, or first needing review, or first transaction
    let tx = (txId ? DB.getTransactionById(txId) : null);
    if (!tx && txs.length > 0) {
      tx = txs.find(t => t.status === 'Needs Review' || t.status === 'Unclassified') || txs[0];
    }
    if (!tx) {
      tx = {
        id: 'tx-009',
        narration: 'Payment to Yalarak',
        counterparty: 'Yalarak',
        amount: 310000,
        type: 'Debit',
        category: 'Unclassified',
        taxTreatment: 'Needs Review',
        confidence: 42,
        status: 'Needs Review',
        source: 'GTBank Statement (PDF)',
        sourceDoc: 'September-bank-statement.pdf',
        reference: 'TRF-984211',
        date: '2026-09-24'
      };
    }

    function renderTxData() {
      const isCredit = (tx.type || '').toLowerCase() === 'credit';
      const isClassified = tx.status === 'Classified';
      const formattedAmt = '₦' + Number(tx.amount || 0).toLocaleString('en-NG');

      // Top elements
      const titleEl = document.getElementById('tx-title');
      if (titleEl) titleEl.textContent = tx.narration || tx.description || 'Transaction Details';

      const statusBadge = document.getElementById('tx-status-badge');
      if (statusBadge) {
        if (isClassified) {
          statusBadge.className = 'inline-flex items-center rounded-full bg-success-50 px-2.5 py-1 text-xs font-medium text-success-700 dark:bg-success-500/15 dark:text-success-400';
          statusBadge.textContent = 'Classified';
        } else {
          statusBadge.className = 'inline-flex items-center rounded-full bg-warning-50 px-2.5 py-1 text-xs font-medium text-warning-700 dark:bg-warning-500/15 dark:text-warning-400';
          statusBadge.textContent = 'Needs review';
        }
      }

      const refTop = document.getElementById('tx-ref-top');
      if (refTop) refTop.textContent = tx.reference || tx.id;
      const dateTop = document.getElementById('tx-date-top');
      if (dateTop) dateTop.textContent = tx.date || '';
      const sourceTop = document.getElementById('tx-source-top');
      if (sourceTop) sourceTop.textContent = tx.source || 'Bank Feed';

      // Breakdown table
      const dirBadge = document.getElementById('tx-direction-badge');
      if (dirBadge) {
        if (isCredit) {
          dirBadge.className = 'rounded-lg bg-success-50 px-3 py-1.5 text-sm font-semibold text-success-700 dark:bg-success-500/15 dark:text-success-400';
          dirBadge.textContent = 'Money in';
        } else {
          dirBadge.className = 'rounded-lg bg-gray-100 px-3 py-1.5 text-sm font-semibold text-gray-700 dark:bg-gray-800 dark:text-gray-300';
          dirBadge.textContent = 'Money out';
        }
      }

      const descEl = document.getElementById('tx-desc');
      if (descEl) descEl.textContent = tx.narration || tx.description || 'Payment';
      const cpEl = document.getElementById('tx-counterparty');
      if (cpEl) cpEl.textContent = tx.counterparty || 'External Entity';
      const dateEl = document.getElementById('tx-date');
      if (dateEl) dateEl.textContent = tx.date || '';
      const refEl = document.getElementById('tx-ref');
      if (refEl) refEl.textContent = tx.reference || tx.id;
      const catEl = document.getElementById('tx-category');
      if (catEl) catEl.textContent = tx.category || 'Unclassified';

      // Document attribution
      const docNameEl = document.getElementById('tx-doc-name');
      if (docNameEl) {
        docNameEl.textContent = tx.sourceDoc || (tx.source && tx.source.toLowerCase().includes('excel') ? 'transaction_statement.xlsx' : (tx.source && tx.source.toLowerCase().includes('mono') ? 'Mono Open Banking (Live Feed)' : 'September-bank-statement.pdf'));
      }

      // Amounts
      const amtEl = document.getElementById('tx-amount');
      if (amtEl) amtEl.textContent = formattedAmt;
      const taxableAmtEl = document.getElementById('tx-taxable-amount');
      if (taxableAmtEl) {
        taxableAmtEl.textContent = tx.taxTreatment === 'Taxable' ? formattedAmt : '₦0 (Non-taxable / Exempt)';
      }
      const totalEl = document.getElementById('tx-total');
      if (totalEl) totalEl.textContent = formattedAmt;

      // Tax impact
      const treatEl = document.getElementById('tx-impact-treatment');
      if (treatEl) treatEl.textContent = tx.taxTreatment || 'Pending review';
      const typeEl = document.getElementById('tx-impact-type');
      if (typeEl) {
        if (tx.taxTreatment === 'Taxable') typeEl.textContent = 'VAT · 7.5%';
        else if (tx.taxTreatment === 'Zero-rated') typeEl.textContent = 'Zero-rated · 0%';
        else if (tx.taxTreatment === 'Exempt') typeEl.textContent = 'Statutorily Exempt';
        else if (tx.taxTreatment === 'Deductible Relief') typeEl.textContent = 'CIT Deductible Expense';
        else typeEl.textContent = 'Non-taxable / Out of scope';
      }
      const impactAmtEl = document.getElementById('tx-impact-amount');
      if (impactAmtEl) {
        const vatVal = tx.vatAmount !== undefined ? tx.vatAmount : (tx.taxTreatment === 'Taxable' ? Number(tx.amount || 0) * 0.075 : 0);
        impactAmtEl.textContent = vatVal > 0 ? ('₦' + Math.round(vatVal).toLocaleString('en-NG')) : '₦0';
      }
      const noteEl = document.getElementById('tx-impact-note');
      if (noteEl) {
        if (!isClassified) {
          noteEl.className = 'rounded-lg bg-warning-50 p-3 text-xs leading-5 text-warning-700 dark:bg-warning-500/10 dark:text-warning-400';
          noteEl.textContent = 'Awaiting taxpayer classification to determine business vs personal nature. Click Classify above.';
        } else {
          noteEl.className = 'rounded-lg bg-success-50 p-3 text-xs leading-5 text-success-700 dark:bg-success-500/10 dark:text-success-400';
          noteEl.textContent = 'Classification confirmed. ' + (tx.ruleCitation || 'Calculated in accordance with Nigeria Tax Act 2025.');
        }
      }
    }

    renderTxData();

    // Modal Handling (beui approval-card)
    const modal = document.getElementById('classifyModal');
    const classifyBtn = document.getElementById('classifyTxBtn');
    const closeBtn = document.getElementById('classifyModalClose');
    const submitBtn = document.getElementById('classifySubmitBtn');
    const customInput = document.getElementById('classifyCustomInput');
    const modalPrompt = document.getElementById('classifyModalPrompt');

    if (!modal || !classifyBtn) return;

    function openModal() {
      if (modalPrompt) {
        modalPrompt.textContent = `Select how the transaction of ₦${Number(tx.amount || 0).toLocaleString('en-NG')} with "${tx.counterparty || tx.narration}" should be treated:`;
      }
      
      // Pre-select appropriate option
      const radios = document.querySelectorAll('input[name="txCategoryOption"]');
      if (radios.length > 0) {
        if (tx.category && tx.category !== 'Unclassified') {
          let found = false;
          radios.forEach(r => {
            if (r.value.toLowerCase() === (tx.category || '').toLowerCase()) {
              r.checked = true;
              found = true;
            }
          });
          if (!found) radios[0].checked = true;
        } else if ((tx.type || '').toLowerCase() === 'credit') {
          radios[0].checked = true;
        } else {
          radios[1].checked = true;
        }
      }

      if (customInput) customInput.value = '';
      modal.classList.remove('hidden');
      modal.classList.add('flex');
    }

    function closeModal() {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }

    classifyBtn.addEventListener('click', openModal);
    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    modal.addEventListener('click', function(e) {
      if (e.target === modal) closeModal();
    });

    // Auto-focus custom input when Other radio is clicked
    document.querySelectorAll('input[name="txCategoryOption"]').forEach(r => {
      r.addEventListener('change', () => {
        if (r.value === 'Other' && customInput) {
          customInput.focus();
        }
      });
    });

    if (submitBtn) {
      submitBtn.addEventListener('click', function() {
        const selectedRadio = document.querySelector('input[name="txCategoryOption"]:checked');
        const selectedCategory = selectedRadio ? selectedRadio.value : 'Business Turnover';
        const selectedTreatment = selectedRadio ? selectedRadio.getAttribute('data-treatment') : 'Taxable';
        const customText = customInput ? customInput.value.trim() : '';

        // Show spinner state
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<svg class="animate-spin size-3.5" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="3" stroke-dasharray="30 60"></circle></svg><span>Submitting...</span>';

        setTimeout(() => {
          // Trigger classification & active learning
          const updated = DB.learnClassificationRule ? DB.learnClassificationRule(tx, selectedCategory, customText, selectedTreatment) : null;
          if (updated) {
            tx = updated;
          } else {
            tx.category = customText || selectedCategory;
            tx.taxTreatment = selectedTreatment;
            tx.status = 'Classified';
            tx.confidence = 100;
            DB.updateTransaction(tx.id, tx);
          }

          renderTxData();
          closeModal();

          submitBtn.disabled = false;
          submitBtn.innerHTML = '<span>Submit response</span><svg class="size-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"></line><polyline points="12 5 19 12 12 19"></polyline></svg>';
        }, 320);
      });
    }
  }

  // --- INVOICES WIRING ---
  function wireInvoices(DB) {
    // Hydrate tax-activity overview cards
    const stats = DB.calculateTax();
    const txs = DB.getTransactions();
    const unclassifiedCount = txs.filter(function(t) { return t.status === 'Needs Review' || t.status === 'Unclassified'; }).length;
    const actBoxes = document.querySelectorAll('.grid-cols-1.rounded-xl.border .text-3xl');
    if (actBoxes.length >= 4) {
      actBoxes[0].textContent = '₦' + Math.round(stats.totalLiability).toLocaleString('en-NG');
      actBoxes[1].textContent = '₦' + Math.round(stats.vatLiability + stats.payeLiability).toLocaleString('en-NG');
      actBoxes[2].textContent = '₦' + Math.round(stats.paidThisYear || 0).toLocaleString('en-NG');
      actBoxes[3].textContent = unclassifiedCount + ' ' + (unclassifiedCount === 1 ? 'record' : 'records');
    }
    document.querySelectorAll('button').forEach(btn => {
      const txt = btn.textContent.trim().toLowerCase();
      if (txt.includes('create invoice') || txt.includes('new invoice') || txt.includes('add invoice')) {
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          openCreateInvoiceModal(DB);
        });
      }
      if (txt.includes('export')) {
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          DB.exportCSV('NTAX_Invoices_Schedule.csv', DB.getInvoices());
        });
      }
    });
  }

  function wireSingleInvoice(DB) {}

  // --- FILE MANAGER / DOCUMENTS (file-manager.html) ---
  function wireFileManager(DB) {
    const docs = DB.getDocuments();
    const txs = DB.getTransactions();
    const debits = txs.filter(t => (t.type || '').toLowerCase() === 'debit');
    const missingEvidence = debits.filter(t => !t.receiptDoc).length;
    const unclassifiedDocs = docs.filter(d => d.status === 'Needs review' || d.status === 'Unclassified').length;
    const linkedDocs = docs.filter(d => d.status !== 'Needs review').length;

    // 1. Hydrate 4 Top Cards (Total documents, Needs review, Missing evidence, Linked records)
    const docCards = document.querySelectorAll('section.grid.grid-cols-1.gap-4.sm\\:grid-cols-2.xl\\:grid-cols-4 p.text-2xl');
    if (docCards.length >= 4) {
      docCards[0].textContent = docs.length;
      docCards[1].textContent = unclassifiedDocs;
      docCards[2].textContent = missingEvidence;
      docCards[3].textContent = linkedDocs;
    }

    // 2. Hydrate Category Counts
    const bankDocs = docs.filter(d => (d.category || '').toLowerCase().includes('bank') || (d.category || '').toLowerCase().includes('statement')).length;
    const receiptDocs = docs.filter(d => (d.category || '').toLowerCase().includes('receipt') || (d.category || '').toLowerCase().includes('invoice')).length;
    const returnDocs = docs.filter(d => (d.category || '').toLowerCase().includes('return') || (d.category || '').toLowerCase().includes('filing')).length;
    const noticeDocs = docs.filter(d => (d.category || '').toLowerCase().includes('notice') || (d.category || '').toLowerCase().includes('assessment')).length;
    const whtDocs = docs.filter(d => (d.category || '').toLowerCase().includes('wht') || (d.category || '').toLowerCase().includes('paye')).length;
    const otherDocs = docs.length - bankDocs - receiptDocs - returnDocs - noticeDocs - whtDocs;

    const catBadges = document.querySelectorAll('section.rounded-2xl .grid.grid-cols-1.gap-4.sm\\:grid-cols-2.xl\\:grid-cols-3 a span.text-xs.text-gray-400');
    if (catBadges.length >= 6) {
      catBadges[0].textContent = bankDocs + ' files';
      catBadges[1].textContent = receiptDocs + ' files';
      catBadges[2].textContent = returnDocs + ' files';
      catBadges[3].textContent = noticeDocs + ' files';
      catBadges[4].textContent = whtDocs + ' files';
      catBadges[5].textContent = Math.max(0, otherDocs) + ' files';
    }

    // 3. Hydrate Recent Documents Table
    const docTbody = document.querySelector('#recent-documents table tbody');
    if (docTbody) {
      if (docs.length === 0) {
        docTbody.innerHTML = `
          <tr>
            <td colspan="6" class="px-6 py-12 text-center">
              <div class="flex flex-col items-center justify-center max-w-sm mx-auto">
                <div class="w-12 h-12 rounded-xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center mb-3 text-gray-400">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" stroke="currentColor" stroke-width="1.8"/><polyline points="14 2 14 8 20 8" stroke="currentColor" stroke-width="1.8"/></svg>
                </div>
                <h4 class="text-sm font-semibold text-gray-800 dark:text-white/90">No documents uploaded yet</h4>
                <p class="text-xs text-gray-500 mt-1">Upload bank statements (PDF, Excel) or transaction receipts to support your tax filings and deductions.</p>
                <button type="button" class="mt-4 px-4 py-2 rounded-lg bg-brand-500 hover:bg-brand-600 text-white text-xs font-medium shadow-sm transition upload-doc-btn">+ Upload document</button>
              </div>
            </td>
          </tr>
        `;
      } else {
        docTbody.innerHTML = docs.map(d => {
          const badgeClass = d.status === 'Needs review'
            ? 'bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-400'
            : 'bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-400';
          return `
            <tr class="hover:bg-gray-50/50 dark:hover:bg-white/2 transition-colors">
              <td class="px-6 py-4">
                <p class="font-medium text-gray-800 dark:text-white/90 truncate max-w-xs" title="${d.name}">${d.name}</p>
                <p class="mt-1 text-xs text-gray-500">${d.size || '320 KB'} · ${d.uploadedAt || d.date || 'Recent'}</p>
              </td>
              <td class="px-6 py-4 text-gray-500 text-xs">${d.category || 'Tax Evidence'}</td>
              <td class="px-6 py-4 text-gray-500 text-xs">${d.period || new Date().toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })}</td>
              <td class="px-6 py-4 text-xs font-medium text-brand-600 dark:text-brand-400">
                <a href="transactions.html">${txs.length > 0 ? txs.length + ' transactions' : 'Attached to store'}</a>
              </td>
              <td class="px-6 py-4">
                <span class="rounded-full px-2.5 py-1 text-xs font-medium ${badgeClass}">
                  ${d.status || 'Reviewed'}
                </span>
              </td>
              <td class="px-6 py-4">
                <button type="button" class="text-brand-600 dark:text-brand-400 text-xs font-medium hover:underline" onclick="alert('Viewing document: ${d.name}')">View</button>
              </td>
            </tr>
          `;
        }).join('');
      }
    }

    // 4. Wire Action Buttons
    document.querySelectorAll('button, a').forEach(btn => {
      const txt = (btn.textContent || '').trim().toLowerCase();
      if (txt.includes('upload document') || btn.classList.contains('upload-doc-btn')) {
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          const input = createHiddenDocInput(DB);
          input.click();
        });
      }
      if (txt.includes('import from bank')) {
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          openMonoConnectModal(DB);
        });
      }
    });

    // 5. Wire search input on documents table
    const searchInput = document.querySelector('#recent-documents input[type="search"]');
    if (searchInput && docTbody) {
      searchInput.addEventListener('input', (e) => {
        const query = e.target.value.toLowerCase();
        docTbody.querySelectorAll('tr').forEach(tr => {
          const text = tr.textContent.toLowerCase();
          tr.style.display = text.includes(query) ? '' : 'none';
        });
      });
    }
  }

  function createHiddenDocInput(DB) {
    let input = document.getElementById('ntax-doc-file-input');
    if (!input) {
      input = document.createElement('input');
      input.type = 'file';
      input.id = 'ntax-doc-file-input';
      input.className = 'hidden';
      input.accept = '.pdf,.xlsx,.xls,.csv,.png,.jpg,.jpeg';
      input.addEventListener('change', async (e) => {
        if (e.target.files && e.target.files[0]) {
          const file = e.target.files[0];
          const isPdf = file.name.endsWith('.pdf');
          const isExcel = file.name.endsWith('.xlsx') || file.name.endsWith('.xls') || file.name.endsWith('.csv');
          const cat = (isPdf || isExcel) ? 'Bank Statement' : 'Receipt / Invoice';
          DB.addDocument({
            name: file.name,
            size: (file.size / (1024 * 1024) > 0.1 ? (file.size / (1024 * 1024)).toFixed(1) + ' MB' : (file.size / 1024).toFixed(0) + ' KB'),
            category: cat,
            status: 'Reviewed'
          });
          if (isPdf || isExcel) {
            await parseAndIngestStatementFile(file, DB);
          }
          setTimeout(() => wireFileManager(DB), 300);
        }
      });
      document.body.appendChild(input);
    }
    return input;
  }

  // --- INTEGRATIONS WIRING ---
  function wireIntegrations(DB) {
    document.querySelectorAll('button, a').forEach(btn => {
      const txt = btn.textContent.trim().toLowerCase();
      if (txt.includes('connect mono') || txt.includes('link bank') || (btn.closest('#mono-card') && txt.includes('connect'))) {
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          openMonoConnectModal(DB);
        });
      }
    });
  }

  // --- CALENDAR WIRING ---
  function wireCalendar(DB) {
    document.querySelectorAll('button').forEach(btn => {
      const txt = btn.textContent.trim().toLowerCase();
      if (txt.includes('add event') || txt.includes('new deadline') || txt.includes('add reminder')) {
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          openAddCalendarModal(DB);
        });
      }
      if (txt.includes('sync') || txt.includes('google calendar') || txt.includes('export ical')) {
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          DB.exportICal('NTAX_Tax_Calendar.ics', DB.getCalendarEvents());
        });
      }
    });
  }

  // --- PROFILE WIRING ---
  function wireProfile(DB) {
    const form = document.querySelector('form');
    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const formData = new FormData(form);
        const updates = {};
        formData.forEach((val, key) => { updates[key] = val; });
        DB.updateProfile(updates);
      });
    }
  }

  // --- TASKS WIRING ---
  function wireTasks(DB) {
    document.querySelectorAll('button').forEach(btn => {
      const txt = btn.textContent.trim().toLowerCase();
      if (txt.includes('add task') || txt.includes('new task') || txt.includes('create task')) {
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          openAddTaskModal(DB);
        });
      }
    });
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // MODAL DIALOG CONTROLLERS (Pure Accessible Vanillajs Modals)
  // ─────────────────────────────────────────────────────────────────────────────

  // 1. REFUND CLAIM MODAL
  function openRefundModal(DB) {
    const refunds = DB.calculateRefunds();
    const modal = document.createElement('div');
    modal.className = 'fixed inset-0 z-[99999] flex items-center justify-center bg-gray-900/60 backdrop-blur-sm p-4 animate-fade-in';
    modal.innerHTML = `
      <div class="relative w-full max-w-lg bg-white dark:bg-gray-900 rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-800 p-6 overflow-hidden">
        <div class="flex items-center justify-between pb-4 border-b border-gray-100 dark:border-gray-800">
          <div class="flex items-center gap-2.5">
            <div class="w-9 h-9 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
            </div>
            <div>
              <h3 class="text-base font-bold text-gray-900 dark:text-white">Tax Refund Reconciliation</h3>
              <p class="text-xs text-gray-500">Nigeria Tax Act 2025 Section 150 Refund Provisions</p>
            </div>
          </div>
          <button class="text-gray-400 hover:text-gray-600 close-modal">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
          </button>
        </div>

        <div class="my-5 p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-800/50">
          <div class="text-xs font-medium text-emerald-800 dark:text-emerald-300 uppercase tracking-wider">Total Claimable Refund</div>
          <div class="text-3xl font-extrabold text-emerald-700 dark:text-emerald-400 mt-1">₦${Math.round(refunds.totalRefund).toLocaleString('en-NG')}</div>
          <p class="text-xs text-emerald-600 dark:text-emerald-300 mt-1">Audit-ready surplus available for direct FIRS remittance offset or refund transfer.</p>
        </div>

        <div class="space-y-3 mb-6">
          ${refunds.breakdown.map(item => `
            <div class="p-3 rounded-lg border border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-white/3 flex items-start justify-between gap-3">
              <div>
                <div class="text-xs font-semibold text-gray-900 dark:text-white">${item.type}</div>
                <div class="text-[11px] text-gray-500 mt-0.5">${item.description}</div>
                <div class="text-[10px] text-brand-600 dark:text-brand-400 font-mono mt-1">${item.citation}</div>
              </div>
              <div class="text-sm font-bold ${item.amount > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-gray-400'} shrink-0">
                ₦${Math.round(item.amount).toLocaleString('en-NG')}
              </div>
            </div>
          `).join('')}
        </div>

        <div class="flex items-center gap-3">
          <button id="download-refund-schedule" class="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-md transition">
            Download FIRS Refund Claim Schedule (.csv)
          </button>
          <button class="px-4 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 text-xs font-medium hover:bg-gray-50 close-modal">
            Close
          </button>
        </div>
      </div>
    `;

    document.body.appendChild(modal);
    modal.querySelectorAll('.close-modal').forEach(b => b.addEventListener('click', () => modal.remove()));
    modal.querySelector('#download-refund-schedule').addEventListener('click', () => {
      const scheduleRows = refunds.breakdown.map(b => ({
        Refund_Category: b.type,
        Claimable_Amount: `₦${Math.round(b.amount).toLocaleString('en-NG')}`,
        Statutory_Authority: b.citation,
        Status: b.amount > 0 ? 'Approved for Claim' : 'No Surplus',
        Filing_Channel: 'FIRS TaxPro Max / NRS Refund Reconciler'
      }));
      DB.exportCSV('FIRS_Tax_Refund_Claim_Schedule_2026.csv', scheduleRows);
      modal.remove();
    });
  }

  // 2. MONO OPEN BANKING CONNECT MODAL
  function openMonoConnectModal(DB) {
    const showFallbackModal = () => {
      const modal = document.createElement('div');
      modal.style.cssText = 'position: fixed; inset: 0; z-index: 999999; display: flex; align-items: center; justify-content: center; background: rgba(15, 23, 42, 0.65); backdrop-filter: blur(4px); padding: 16px;';
      modal.innerHTML = `
        <div class="relative bg-white dark:bg-gray-900 rounded-3xl shadow-2xl border border-gray-200 dark:border-gray-800 p-6 max-w-md w-full" style="max-height: 90vh; overflow-y: auto;">
          <div class="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800">
            <div class="flex items-center gap-2.5">
              <img src="assets/mono-logo.png" alt="Mono" class="w-6 h-6 object-contain" />
              <h3 class="text-base font-bold text-gray-900 dark:text-white">Mono Open Banking</h3>
            </div>
            <button type="button" class="close-modal text-gray-400 hover:text-gray-600 text-xl font-bold">×</button>
          </div>
          <div class="my-4 text-xs text-gray-600 dark:text-gray-300">
            <p class="mb-3">Select your Nigerian financial institution to link your live statement feed via Mono Open Banking API (CBN-regulated):</p>
            <div class="grid grid-cols-2 gap-2 my-3">
              <button type="button" data-bank="Guaranty Trust Bank" class="bank-choice p-3 rounded-xl border border-brand-500 bg-brand-50/50 dark:bg-brand-500/10 text-left font-semibold text-gray-800 dark:text-white transition">GTBank</button>
              <button type="button" data-bank="Zenith Bank" class="bank-choice p-3 rounded-xl border border-gray-200 dark:border-gray-700 hover:border-brand-500 text-left font-semibold text-gray-800 dark:text-white transition">Zenith Bank</button>
              <button type="button" data-bank="Access Bank" class="bank-choice p-3 rounded-xl border border-gray-200 dark:border-gray-700 hover:border-brand-500 text-left font-semibold text-gray-800 dark:text-white transition">Access Bank</button>
              <button type="button" data-bank="Kuda Bank" class="bank-choice p-3 rounded-xl border border-gray-200 dark:border-gray-700 hover:border-brand-500 text-left font-semibold text-gray-800 dark:text-white transition">Kuda MFB</button>
            </div>
          </div>
          <div class="pt-3 border-t border-gray-100 dark:border-gray-800 flex gap-2">
            <button type="button" class="close-modal flex-1 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 text-xs font-semibold text-gray-700 dark:text-gray-300">Cancel</button>
            <button type="button" id="confirm-direct-sync" class="flex-1 py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-white text-xs font-semibold shadow-md transition">Authorize & Sync</button>
          </div>
        </div>
      `;
      modal.querySelectorAll('.close-modal').forEach(b => b.addEventListener('click', () => modal.remove()));
      let selectedBank = 'Guaranty Trust Bank';
      modal.querySelectorAll('.bank-choice').forEach(b => {
        b.addEventListener('click', () => {
          modal.querySelectorAll('.bank-choice').forEach(btn => {
            btn.classList.remove('border-brand-500', 'bg-brand-50/50', 'dark:bg-brand-500/10');
            btn.classList.add('border-gray-200', 'dark:border-gray-700');
          });
          b.classList.remove('border-gray-200', 'dark:border-gray-700');
          b.classList.add('border-brand-500', 'bg-brand-50/50', 'dark:bg-brand-500/10');
          selectedBank = b.getAttribute('data-bank');
        });
      });
      const confirmBtn = modal.querySelector('#confirm-direct-sync');
      if (confirmBtn) {
        confirmBtn.addEventListener('click', async () => {
          confirmBtn.textContent = 'Syncing Mono Statement...';
          confirmBtn.disabled = true;
          try {
            const res = await fetch('/api/mono-sync', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ code: 'mono_manual_' + Date.now() })
            });
            if (res.ok) {
              const json = await res.json();
              if (DB && json.transactions) {
                DB.connectMono({
                  institution: { name: selectedBank },
                  accountNumber: json.account?.accountNumber || '0192847192',
                  transactions: json.transactions
                });
              }
            }
          } catch (_) {}
          localStorage.setItem('ntax_connected_bank', selectedBank + ' (Mono Feed)');
          modal.remove();
          window.location.reload();
        });
      }
      document.body.appendChild(modal);
    };

    const launchConnect = () => {
      try {
        const ConnectClass = window.Connect || window.MonoConnect;
        if (!ConnectClass) {
          showFallbackModal();
          return;
        }
        const monoInstance = new ConnectClass({
          key: window.__MONO_KEY__ || localStorage.getItem('ntax_mono_public_key') || 'test_pk_kdmswxznpmyht19zomtn',
          onSuccess: async (data) => {
            const code = data?.code;
            let bankName = 'Guaranty Trust Bank';
            try {
              if (code) {
                const res = await fetch('/api/mono-sync', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ code })
                });
                if (res.ok) {
                  const json = await res.json();
                  if (json.account?.institution?.name) bankName = json.account.institution.name;
                  if (json.transactions && Array.isArray(json.transactions)) {
                    DB.connectMono({
                      institution: { name: bankName },
                      accountNumber: json.account?.accountNumber || '0192847192',
                      transactions: json.transactions
                    });
                    localStorage.setItem('ntax_connected_bank', `${bankName} (Mono Feed)`);
                    setTimeout(() => window.location.reload(), 600);
                    return;
                  }
                }
              }
            } catch (e) {
              console.warn('Mono sync error:', e);
            }
            DB.connectMono({ institution: { name: bankName }, accountNumber: '0192847192' });
            localStorage.setItem('ntax_connected_bank', `${bankName} (Mono Feed)`);
            setTimeout(() => window.location.reload(), 600);
          },
          onClose: () => {
            console.log('Mono widget closed');
          }
        });
        monoInstance.setup();
        monoInstance.open();
      } catch (e) {
        console.warn('Failed to open Mono connect, opening direct selection:', e);
        showFallbackModal();
      }
    };

    if (typeof Connect === 'undefined' && typeof window.MonoConnect === 'undefined') {
      const s = document.createElement('script');
      s.src = 'assets/mono-connect.js?v=20261012T';
      s.onload = launchConnect;
      s.onerror = () => showFallbackModal();
      document.head.appendChild(s);
    } else {
      launchConnect();
    }
  }

  // 3. ADD TRANSACTION MODAL
  function openAddTransactionModal(DB) {
    const modal = document.createElement('div');
    modal.style.cssText = 'position: fixed; top: 0; left: 0; right: 0; bottom: 0; width: 100vw; height: 100vh; background-color: rgba(15, 23, 42, 0.65); backdrop-filter: blur(4px); -webkit-backdrop-filter: blur(4px); z-index: 999999; display: flex; align-items: center; justify-content: center; padding: 20px; box-sizing: border-box;';
    modal.innerHTML = `
      <div class="relative bg-white dark:bg-gray-900 rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-800 p-6" style="position: relative; width: 100%; max-width: 520px; box-sizing: border-box; margin: auto; max-height: calc(100vh - 40px); overflow-y: auto;">
        <div class="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800" style="display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid rgba(229, 231, 235, 0.8); padding-bottom: 12px;">
          <h3 class="text-base font-bold text-gray-900 dark:text-white" style="font-size: 16px; font-weight: 700; margin: 0;">Add Financial Transaction</h3>
          <button type="button" class="text-gray-400 hover:text-gray-600 close-modal" style="background: transparent; border: none; cursor: pointer; padding: 4px; display: flex; align-items: center; justify-content: center; color: #9ca3af;">
            <svg class="w-5 h-5" style="width: 20px; height: 20px;" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
          </button>
        </div>

        <form id="ntax-add-tx-form" class="space-y-4 my-4" style="margin-top: 16px; margin-bottom: 16px;">
          <div style="margin-bottom: 14px;">
            <label class="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1" style="display: block; font-size: 12px; font-weight: 600; margin-bottom: 4px;">Narration / Description</label>
            <input type="text" name="narration" required placeholder="e.g. Settlement Payout - Flutterwave" class="w-full px-3 py-2 text-xs rounded-lg border border-gray-300 dark:border-gray-700 bg-transparent text-gray-800 dark:text-white focus:ring-2 focus:ring-brand-500 focus:outline-none" style="width: 100%; box-sizing: border-box; height: 38px;">
          </div>
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 14px;">
            <div>
              <label class="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1" style="display: block; font-size: 12px; font-weight: 600; margin-bottom: 4px;">Amount (₦)</label>
              <input type="number" name="amount" step="any" required placeholder="500000" class="w-full px-3 py-2 text-xs rounded-lg border border-gray-300 dark:border-gray-700 bg-transparent text-gray-800 dark:text-white focus:ring-2 focus:ring-brand-500 focus:outline-none" style="width: 100%; box-sizing: border-box; height: 38px;">
            </div>
            <div>
              <label class="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1" style="display: block; font-size: 12px; font-weight: 600; margin-bottom: 4px;">Flow Type</label>
              <select name="type" class="w-full px-3 py-2 text-xs rounded-lg border border-gray-300 dark:border-gray-700 bg-transparent text-gray-800 dark:text-white focus:ring-2 focus:ring-brand-500 focus:outline-none" style="width: 100%; box-sizing: border-box; height: 38px;">
                <option value="Credit">Credit (Inflow / Revenue)</option>
                <option value="Debit">Debit (Outflow / Expense)</option>
              </select>
            </div>
          </div>
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 18px;">
            <div>
              <label class="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1" style="display: block; font-size: 12px; font-weight: 600; margin-bottom: 4px;">Counterparty</label>
              <input type="text" name="counterparty" placeholder="e.g. Dangote Group" class="w-full px-3 py-2 text-xs rounded-lg border border-gray-300 dark:border-gray-700 bg-transparent text-gray-800 dark:text-white focus:ring-2 focus:ring-brand-500 focus:outline-none" style="width: 100%; box-sizing: border-box; height: 38px;">
            </div>
            <div>
              <label class="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1" style="display: block; font-size: 12px; font-weight: 600; margin-bottom: 4px;">Date</label>
              <input type="date" name="date" value="${new Date().toISOString().split('T')[0]}" class="w-full px-3 py-2 text-xs rounded-lg border border-gray-300 dark:border-gray-700 bg-transparent text-gray-800 dark:text-white focus:ring-2 focus:ring-brand-500 focus:outline-none" style="width: 100%; box-sizing: border-box; height: 38px;">
            </div>
          </div>

          <div class="flex items-center gap-3 pt-3 border-t border-gray-100 dark:border-gray-800" style="display: flex; align-items: center; gap: 12px; padding-top: 14px; border-top: 1px solid rgba(229, 231, 235, 0.8);">
            <button type="submit" class="flex-1 py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-white text-xs font-semibold shadow-md transition" style="flex: 1; height: 40px; border-radius: 12px; background-color: #465fff; color: #ffffff; font-weight: 600; font-size: 13px; border: none; cursor: pointer;">
              Save & Auto-Classify (RBC)
            </button>
            <button type="button" class="px-4 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 text-xs font-medium hover:bg-gray-50 close-modal" style="height: 40px; padding: 0 16px; border-radius: 12px; border: 1px solid #d1d5db; background: transparent; cursor: pointer; font-size: 13px;">
              Cancel
            </button>
          </div>
        </form>
      </div>
    `;

    document.body.appendChild(modal);
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.remove();
    });
    modal.querySelectorAll('.close-modal').forEach(b => b.addEventListener('click', () => modal.remove()));
    modal.querySelector('#ntax-add-tx-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const form = e.target;
      const data = {
        narration: form.narration.value,
        amount: Number(form.amount.value),
        type: form.type.value,
        counterparty: form.counterparty.value || 'External',
        date: form.date.value
      };
      DB.addTransaction(data);
      modal.remove();
      setTimeout(() => window.location.reload(), 500);
    });
  }

  // 4. QUICK TAX CALCULATOR MODAL
  function openQuickCalcModal(DB) {
    const stats = DB.calculateTax();
    const modal = document.createElement('div');
    modal.style.cssText = 'position: fixed; top: 0; left: 0; right: 0; bottom: 0; width: 100vw; height: 100vh; background-color: rgba(15, 23, 42, 0.65); backdrop-filter: blur(4px); -webkit-backdrop-filter: blur(4px); z-index: 999999; display: flex; align-items: center; justify-content: center; padding: 20px; box-sizing: border-box;';
    modal.innerHTML = `
      <div class="relative bg-white dark:bg-gray-900 rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-800 p-6" style="position: relative; width: 100%; max-width: 480px; box-sizing: border-box; margin: auto; max-height: calc(100vh - 40px); overflow-y: auto;">
        <div class="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800" style="display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid rgba(229, 231, 235, 0.8); padding-bottom: 12px;">
          <h3 class="text-base font-bold text-gray-900 dark:text-white" style="font-size: 16px; font-weight: 700; margin: 0;">Nigerian Tax Liability Estimator</h3>
          <button type="button" class="text-gray-400 hover:text-gray-600 close-modal" style="background: transparent; border: none; cursor: pointer; padding: 4px; display: flex; align-items: center; justify-content: center; color: #9ca3af;">
            <svg class="w-5 h-5" style="width: 20px; height: 20px;" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
          </button>
        </div>

        <div class="space-y-3 my-4" style="margin-top: 16px; margin-bottom: 16px; display: flex; flex-direction: column; gap: 10px;">
          <div class="flex justify-between p-3 rounded-lg bg-gray-50 dark:bg-white/3 text-xs" style="display: flex; justify-content: space-between; padding: 12px; border-radius: 8px; background: rgba(243, 244, 246, 0.7); font-size: 13px;">
            <span class="text-gray-500">Gross Turnover</span>
            <span class="font-bold text-gray-900 dark:text-white">₦${stats.turnover.toLocaleString()}</span>
          </div>
          <div class="flex justify-between p-3 rounded-lg bg-gray-50 dark:bg-white/3 text-xs" style="display: flex; justify-content: space-between; padding: 12px; border-radius: 8px; background: rgba(243, 244, 246, 0.7); font-size: 13px;">
            <span class="text-gray-500">Output VAT (7.5%)</span>
            <span class="font-bold text-gray-900 dark:text-white">₦${Math.round(stats.outputVat).toLocaleString()}</span>
          </div>
          <div class="flex justify-between p-3 rounded-lg bg-gray-50 dark:bg-white/3 text-xs" style="display: flex; justify-content: space-between; padding: 12px; border-radius: 8px; background: rgba(243, 244, 246, 0.7); font-size: 13px;">
            <span class="text-gray-500">Recoverable Input VAT</span>
            <span class="font-bold text-emerald-600">−₦${Math.round(stats.inputVat).toLocaleString()}</span>
          </div>
          <div class="flex justify-between p-3 rounded-lg bg-gray-50 dark:bg-white/3 text-xs" style="display: flex; justify-content: space-between; padding: 12px; border-radius: 8px; background: rgba(243, 244, 246, 0.7); font-size: 13px;">
            <span class="text-gray-500">CIT Assessment (${stats.citTier})</span>
            <span class="font-bold text-gray-900 dark:text-white">₦${Math.round(stats.citLiability).toLocaleString()}</span>
          </div>
          <div class="flex justify-between p-3 rounded-lg bg-gray-50 dark:bg-white/3 text-xs" style="display: flex; justify-content: space-between; padding: 12px; border-radius: 8px; background: rgba(243, 244, 246, 0.7); font-size: 13px;">
            <span class="text-gray-500">Stamp Duty (EMTL ₦50)</span>
            <span class="font-bold text-gray-900 dark:text-white">₦${Math.round(stats.stampDutyAccumulated).toLocaleString()}</span>
          </div>
          <div class="flex justify-between p-3 rounded-lg bg-brand-50 dark:bg-brand-950/40 text-xs font-bold text-brand-700 dark:text-brand-300" style="display: flex; justify-content: space-between; padding: 12px; border-radius: 8px; background: rgba(70, 95, 255, 0.1); font-size: 13px; font-weight: 700; color: #465fff;">
            <span>Net Tax Due</span>
            <span class="text-base font-extrabold" style="font-size: 16px;">₦${Math.round(stats.totalLiability).toLocaleString()}</span>
          </div>
        </div>

        <button type="button" class="w-full py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-white text-xs font-semibold shadow-md close-modal" style="width: 100%; height: 40px; border-radius: 12px; background-color: #465fff; color: #ffffff; font-weight: 600; font-size: 13px; border: none; cursor: pointer;">
          Done
        </button>
      </div>
    `;

    document.body.appendChild(modal);
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.remove();
    });
    modal.querySelectorAll('.close-modal').forEach(b => b.addEventListener('click', () => modal.remove()));
  }

  // 5. CREATE INVOICE MODAL
  function openCreateInvoiceModal(DB) {
    const modal = document.createElement('div');
    modal.style.cssText = 'position: fixed; top: 0; left: 0; right: 0; bottom: 0; width: 100vw; height: 100vh; background-color: rgba(15, 23, 42, 0.65); backdrop-filter: blur(4px); -webkit-backdrop-filter: blur(4px); z-index: 999999; display: flex; align-items: center; justify-content: center; padding: 20px; box-sizing: border-box;';
    modal.innerHTML = `
      <div class="relative bg-white dark:bg-gray-900 rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-800 p-6" style="position: relative; width: 100%; max-width: 520px; box-sizing: border-box; margin: auto; max-height: calc(100vh - 40px); overflow-y: auto;">
        <div class="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800" style="display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid rgba(229, 231, 235, 0.8); padding-bottom: 12px;">
          <h3 class="text-base font-bold text-gray-900 dark:text-white" style="font-size: 16px; font-weight: 700; margin: 0;">Generate Tax Invoice & Remita RRR</h3>
          <button type="button" class="text-gray-400 hover:text-gray-600 close-modal" style="background: transparent; border: none; cursor: pointer; padding: 4px; display: flex; align-items: center; justify-content: center; color: #9ca3af;">
            <svg class="w-5 h-5" style="width: 20px; height: 20px;" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
          </button>
        </div>

        <form id="ntax-create-inv-form" class="space-y-4 my-4" style="margin-top: 16px; margin-bottom: 16px;">
          <div style="margin-bottom: 14px;">
            <label class="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1" style="display: block; font-size: 12px; font-weight: 600; margin-bottom: 4px;">Client Name</label>
            <input type="text" name="client" required placeholder="e.g. Dangote Industries Ltd" class="w-full px-3 py-2 text-xs rounded-lg border border-gray-300 dark:border-gray-700 bg-transparent text-gray-800 dark:text-white focus:ring-2 focus:ring-brand-500 focus:outline-none" style="width: 100%; box-sizing: border-box; height: 38px;">
          </div>
          <div style="margin-bottom: 14px;">
            <label class="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1" style="display: block; font-size: 12px; font-weight: 600; margin-bottom: 4px;">Client TIN</label>
            <input type="text" name="clientTin" placeholder="01829401-0001" class="w-full px-3 py-2 text-xs rounded-lg border border-gray-300 dark:border-gray-700 bg-transparent text-gray-800 dark:text-white focus:ring-2 focus:ring-brand-500 focus:outline-none" style="width: 100%; box-sizing: border-box; height: 38px;">
          </div>
          <div style="margin-bottom: 14px;">
            <label class="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1" style="display: block; font-size: 12px; font-weight: 600; margin-bottom: 4px;">Description of Supplies</label>
            <input type="text" name="description" required placeholder="Software Architecture & VAT Assessment" class="w-full px-3 py-2 text-xs rounded-lg border border-gray-300 dark:border-gray-700 bg-transparent text-gray-800 dark:text-white focus:ring-2 focus:ring-brand-500 focus:outline-none" style="width: 100%; box-sizing: border-box; height: 38px;">
          </div>
          <div style="margin-bottom: 18px;">
            <label class="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1" style="display: block; font-size: 12px; font-weight: 600; margin-bottom: 4px;">Amount (Excl. 7.5% VAT)</label>
            <input type="number" name="amount" step="any" required placeholder="2500000" class="w-full px-3 py-2 text-xs rounded-lg border border-gray-300 dark:border-gray-700 bg-transparent text-gray-800 dark:text-white focus:ring-2 focus:ring-brand-500 focus:outline-none" style="width: 100%; box-sizing: border-box; height: 38px;">
          </div>

          <div class="flex items-center gap-3 pt-3 border-t border-gray-100 dark:border-gray-800" style="display: flex; align-items: center; gap: 12px; padding-top: 14px; border-top: 1px solid rgba(229, 231, 235, 0.8);">
            <button type="submit" class="flex-1 py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-white text-xs font-semibold shadow-md transition" style="flex: 1; height: 40px; border-radius: 12px; background-color: #465fff; color: #ffffff; font-weight: 600; font-size: 13px; border: none; cursor: pointer;">
              Generate Remita Invoice
            </button>
            <button type="button" class="px-4 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 text-xs font-medium hover:bg-gray-50 close-modal" style="height: 40px; padding: 0 16px; border-radius: 12px; border: 1px solid #d1d5db; background: transparent; cursor: pointer; font-size: 13px;">
              Cancel
            </button>
          </div>
        </form>
      </div>
    `;

    document.body.appendChild(modal);
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.remove();
    });
    modal.querySelectorAll('.close-modal').forEach(b => b.addEventListener('click', () => modal.remove()));
    modal.querySelector('#ntax-create-inv-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const form = e.target;
      DB.addInvoice({
        client: form.client.value,
        clientTin: form.clientTin.value,
        description: form.description.value,
        amount: Number(form.amount.value)
      });
      modal.remove();
    });
  }

  // 6. ADD TASK MODAL
  function openAddTaskModal(DB) {
    const modal = document.createElement('div');
    modal.style.cssText = 'position: fixed; top: 0; left: 0; right: 0; bottom: 0; width: 100vw; height: 100vh; background-color: rgba(15, 23, 42, 0.65); backdrop-filter: blur(4px); -webkit-backdrop-filter: blur(4px); z-index: 999999; display: flex; align-items: center; justify-content: center; padding: 20px; box-sizing: border-box;';
    modal.innerHTML = `
      <div class="relative bg-white dark:bg-gray-900 rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-800 p-6" style="position: relative; width: 100%; max-width: 460px; box-sizing: border-box; margin: auto; max-height: calc(100vh - 40px); overflow-y: auto;">
        <div class="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800" style="display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid rgba(229, 231, 235, 0.8); padding-bottom: 12px;">
          <h3 class="text-base font-bold text-gray-900 dark:text-white" style="font-size: 16px; font-weight: 700; margin: 0;">Create Compliance Task</h3>
          <button type="button" class="text-gray-400 hover:text-gray-600 close-modal" style="background: transparent; border: none; cursor: pointer; padding: 4px; display: flex; align-items: center; justify-content: center; color: #9ca3af;">
            <svg class="w-5 h-5" style="width: 20px; height: 20px;" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
          </button>
        </div>

        <form id="ntax-add-task-form" class="space-y-4 my-4" style="margin-top: 16px; margin-bottom: 16px;">
          <div style="margin-bottom: 14px;">
            <label class="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1" style="display: block; font-size: 12px; font-weight: 600; margin-bottom: 4px;">Task Title</label>
            <input type="text" name="title" required placeholder="File Monthly VAT Return with FIRS" class="w-full px-3 py-2 text-xs rounded-lg border border-gray-300 dark:border-gray-700 bg-transparent text-gray-800 dark:text-white focus:ring-2 focus:ring-brand-500 focus:outline-none" style="width: 100%; box-sizing: border-box; height: 38px;">
          </div>
          <div style="margin-bottom: 14px;">
            <label class="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1" style="display: block; font-size: 12px; font-weight: 600; margin-bottom: 4px;">Category</label>
            <select name="category" class="w-full px-3 py-2 text-xs rounded-lg border border-gray-300 dark:border-gray-700 bg-transparent text-gray-800 dark:text-white focus:ring-2 focus:ring-brand-500 focus:outline-none" style="width: 100%; box-sizing: border-box; height: 38px;">
              <option value="FIRS VAT">FIRS VAT</option>
              <option value="State PAYE">State PAYE</option>
              <option value="CIT Audit">CIT Audit</option>
              <option value="WHT Reconcile">WHT Reconcile</option>
            </select>
          </div>
          <div style="margin-bottom: 18px;">
            <label class="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1" style="display: block; font-size: 12px; font-weight: 600; margin-bottom: 4px;">Due Date</label>
            <input type="date" name="dueDate" value="${new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0]}" class="w-full px-3 py-2 text-xs rounded-lg border border-gray-300 dark:border-gray-700 bg-transparent text-gray-800 dark:text-white focus:ring-2 focus:ring-brand-500 focus:outline-none" style="width: 100%; box-sizing: border-box; height: 38px;">
          </div>

          <div class="flex items-center gap-3 pt-3 border-t border-gray-100 dark:border-gray-800" style="display: flex; align-items: center; gap: 12px; padding-top: 14px; border-top: 1px solid rgba(229, 231, 235, 0.8);">
            <button type="submit" class="flex-1 py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-white text-xs font-semibold shadow-md transition" style="flex: 1; height: 40px; border-radius: 12px; background-color: #465fff; color: #ffffff; font-weight: 600; font-size: 13px; border: none; cursor: pointer;">
              Create Task
            </button>
            <button type="button" class="px-4 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 text-xs font-medium hover:bg-gray-50 close-modal" style="height: 40px; padding: 0 16px; border-radius: 12px; border: 1px solid #d1d5db; background: transparent; cursor: pointer; font-size: 13px;">
              Cancel
            </button>
          </div>
        </form>
      </div>
    `;

    document.body.appendChild(modal);
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.remove();
    });
    modal.querySelectorAll('.close-modal').forEach(b => b.addEventListener('click', () => modal.remove()));
    modal.querySelector('#ntax-add-task-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const form = e.target;
      DB.addTask({
        title: form.title.value,
        category: form.category.value,
        dueDate: form.dueDate.value
      });
      modal.remove();
    });
  }

  // 7. ADD CALENDAR MODAL
  function openAddCalendarModal(DB) {
    const modal = document.createElement('div');
    modal.className = 'fixed inset-0 z-[99999] flex items-center justify-center bg-gray-900/60 backdrop-blur-sm p-4';
    modal.innerHTML = `
      <div class="relative w-full max-w-md bg-white dark:bg-gray-900 rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-800 p-6">
        <div class="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800">
          <h3 class="text-base font-bold text-gray-900 dark:text-white">Add Statutory Tax Deadline</h3>
          <button class="text-gray-400 hover:text-gray-600 close-modal">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
          </button>
        </div>

        <form id="ntax-add-cal-form" class="space-y-4 my-4">
          <div>
            <label class="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Title</label>
            <input type="text" name="title" required placeholder="FIRS Monthly VAT Return" class="w-full px-3 py-2 text-xs rounded-lg border border-gray-300 dark:border-gray-700 bg-transparent text-gray-800 dark:text-white focus:ring-2 focus:ring-brand-500 focus:outline-none">
          </div>
          <div>
            <label class="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Tax Agency</label>
            <input type="text" name="agency" required placeholder="Federal Inland Revenue Service" class="w-full px-3 py-2 text-xs rounded-lg border border-gray-300 dark:border-gray-700 bg-transparent text-gray-800 dark:text-white focus:ring-2 focus:ring-brand-500 focus:outline-none">
          </div>
          <div>
            <label class="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Date</label>
            <input type="date" name="date" required value="${new Date().toISOString().split('T')[0]}" class="w-full px-3 py-2 text-xs rounded-lg border border-gray-300 dark:border-gray-700 bg-transparent text-gray-800 dark:text-white focus:ring-2 focus:ring-brand-500 focus:outline-none">
          </div>

          <div class="flex items-center gap-3 pt-3 border-t border-gray-100 dark:border-gray-800">
            <button type="submit" class="flex-1 py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-white text-xs font-semibold shadow-md transition">
              Save Deadline
            </button>
            <button type="button" class="px-4 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 text-xs font-medium hover:bg-gray-50 close-modal">
              Cancel
            </button>
          </div>
        </form>
      </div>
    `;

    document.body.appendChild(modal);
    modal.querySelectorAll('.close-modal').forEach(b => b.addEventListener('click', () => modal.remove()));
    modal.querySelector('#ntax-add-cal-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const form = e.target;
      DB.addCalendarEvent({
        title: form.title.value,
        agency: form.agency.value,
        date: form.date.value
      });
      modal.remove();
    });
  }

  // --- Initialize on load ---
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initPage);
  } else {
    initPage();
  }
  window.addEventListener('load', initPage);
  setTimeout(initPage, 450);
  setTimeout(initPage, 1200);
  window.addEventListener('ntax-data-changed', initPage);

})();
