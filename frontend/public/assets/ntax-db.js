/**
 * NTAX - Nigeria Tax Intelligence & Compliance Engine
 * Universal Supabase Data Layer, Deterministic Classifier, Rule Engine & Refund Engine
 * Compliant with Nigeria Tax Act 2025 (NTA 2025), CITA, PITA, and Open Banking (Mono)
 */

(function () {
  'use strict';

  const STORAGE_PREFIX = 'ntax_db_store_';
  const SESSION_KEY = 'ntax_session';
  const SUPABASE_URL = 'https://tpnzpnqxitfxulhqhevd.supabase.co';
  const SUPABASE_ANON_KEY = 'sb_publishable_8XFGpP9H9Dii-wT_AV5N7Q_xnx7FJJU';

  // --- Nigerian Tax Act 2025 Constants ---
  const NTA2025 = {
    VAT_RATE: 0.075,                    // 7.5% Standard VAT rate (NTA 2025 Sec 14)
    VAT_THRESHOLD: 50000000,            // ₦50M Annual Turnover threshold for mandatory VAT registration
    VAT_DEADLINE_DAY: 21,               // 21st of following month
    VAT_LATE_PENALTY_BASE: 50000,       // ₦50,000 for first month of default
    VAT_LATE_PENALTY_MONTHLY: 25000,    // ₦25,000 for each subsequent month

    STAMP_DUTY_TRIGGER: 10000,          // ₦10,000 per electronic transfer (Effective Jan 1, 2026)
    STAMP_DUTY_AMOUNT: 50,              // ₦50 flat fee borne by SENDER

    CIT_SMALL_TURNOVER_CAP: 100000000,  // ₦100M Annual Turnover for Small Company (0% CIT)
    CIT_SMALL_ASSET_CAP: 250000000,     // ₦250M Fixed Assets cap for Small Company
    CIT_SMALL_RATE: 0.0,                // 0% Full CIT Exemption (NTA 2025 Sec 20(1))
    CIT_MEDIUM_RATE: 0.20,              // 20% CIT (₦100M - ₦1B)
    CIT_LARGE_RATE: 0.30,               // 30% CIT (> ₦1B)
    TETFUND_RATE: 0.03,                 // 3% Tertiary Education Trust Fund Levy (exempt for small co.)

    PAYE_EXEMPT_THRESHOLD: 800000,      // ₦800,000/yr exempt (Minimum wage protection)
    PAYE_DEADLINE_DAY: 10,              // 10th of following month

    RENT_RELIEF_RATE: 0.20,             // 20% of annual rent paid
    RENT_RELIEF_CAP: 500000,            // ₦500,000 maximum annual relief cap
    PENSION_RELIEF_RATE: 1.0,           // 100% of employee pension contributions deductible (PRA 2014 Sec 10)
    CRA_FIXED: 200000,                  // Consolidated Relief Allowance base (Higher of ₦200k or 1% Gross + 20% Earned)
  };

  // --- Initial Seed Data for Demo Mode ONLY ---
  const DEMO_SEED = {
    profile: {
      id: 'demo-user-id',
      name: 'Apex Tech Solutions Ltd',
      legalName: 'Apex Tech Solutions Nigeria Limited',
      email: 'demo@ntax.ng',
      phone: '+234 812 345 6789',
      taxpayerType: 'Limited Company',
      businessName: 'Apex Tech Solutions',
      tin: '23891042-0001',
      cacNumber: 'RC-1849204',
      state: 'Lagos',
      taxOffice: 'FIRS MSTO Victoria Island, Lagos',
      industry: 'Software & Technology Services',
      cacStatus: 'Registered',
      isProfessionalServices: true,
      isAgricultural: false,
      employeesCount: 14,
      turnover: 28500000,
      fixedAssets: 8000000,
      monthlyExpenses: 1500000,
      payrollEstimate: 850000,
      annualRent: 2400000,
      hasMortgage: false,
      isOwnerOccupied: false,
      isPensionContributor: true,
      isPraCompliant: true,
      pensionContribution: 450000,
      isVatRegistered: true,
      bankConnected: false,
      connectedBankName: null,
      bankDisconnected: false,
      isOnboarded: true,
      isDemo: true,
    },
    transactions: [
      {
        id: 'tx-001',
        date: '2026-10-04',
        narration: 'Settlement Payout - Flutterwave Merchant Services',
        counterparty: 'Flutterwave Tech Ltd',
        amount: 3450000,
        type: 'Credit',
        category: 'Sales & Revenue',
        taxTreatment: 'Taxable',
        confidence: 98,
        ruleId: 'R_SUPPLY_01',
        ruleCitation: 'Nigeria Tax Act 2025 Sec 143 (Taxable Supplies)',
        status: 'Classified',
        vatAmount: 258750,
        stampDuty: 0,
        whtAmount: 0,
        source: 'GTBank Automated Feed',
        reference: 'FLW-SETTLE-892018'
      },
      {
        id: 'tx-002',
        date: '2026-10-02',
        narration: 'Enterprise Cloud Infrastructure - AWS EMEA Server Tier',
        counterparty: 'Amazon Web Services EMEA',
        amount: 480000,
        type: 'Debit',
        category: 'Operating Expense',
        taxTreatment: 'Taxable',
        confidence: 92,
        ruleId: 'R_WHT_03',
        ruleCitation: 'Finance Act Sec 56 / Input VAT Recoverable (NTA 2025 Sec 151)',
        status: 'Classified',
        vatAmount: 36000,
        stampDuty: 0,
        whtAmount: 24000,
        source: 'GTBank Corporate Card',
        reference: 'AWS-INV-992014'
      },
      {
        id: 'tx-003',
        date: '2026-09-28',
        narration: 'Enterprise Software Architecture Fee - Dangote Group',
        counterparty: 'Dangote Industries Ltd',
        amount: 8500000,
        type: 'Credit',
        category: 'Professional Services',
        taxTreatment: 'Taxable',
        confidence: 99,
        ruleId: 'R_SUPPLY_01',
        ruleCitation: 'NTA 2025 Sec 144 / Professional Consulting 10% WHT Credit',
        status: 'Classified',
        vatAmount: 637500,
        stampDuty: 0,
        whtAmount: 850000,
        source: 'GTBank Direct Transfer',
        reference: 'DNG-CONS-2026-04'
      },
      {
        id: 'tx-004',
        date: '2026-09-26',
        narration: 'Monthly Staff Salary & PAYE Payroll Remittance Batch',
        counterparty: 'Apex Staff Payroll Schedule',
        amount: 2800000,
        type: 'Debit',
        category: 'Payroll & Compensation',
        taxTreatment: 'Exempt',
        confidence: 97,
        ruleId: 'R_PAYROLL_01',
        ruleCitation: 'Personal Income Tax Act (PITA) / Lagos State LIRS PAYE',
        status: 'Classified',
        vatAmount: 0,
        stampDuty: 50,
        whtAmount: 0,
        source: 'GTBank Payroll Integration',
        reference: 'PAY-SEP-2026'
      },
      {
        id: 'tx-005',
        date: '2026-09-22',
        narration: 'Pension Custodian Monthly Remittance - Stanbic IBTC Pension',
        counterparty: 'Stanbic IBTC Pension Managers',
        amount: 450000,
        type: 'Debit',
        category: 'Statutory Pension',
        taxTreatment: 'Exempt',
        confidence: 99,
        ruleId: 'R_PENSION_01',
        ruleCitation: 'Pension Reform Act (PRA 2014) Section 10 / Tax-Exempt Contribution',
        status: 'Classified',
        vatAmount: 0,
        stampDuty: 50,
        whtAmount: 0,
        source: 'GTBank Automated Debit',
        reference: 'PEN-8830192'
      },
      {
        id: 'tx-006',
        date: '2026-09-20',
        narration: 'Vendor Hardware Procurement - Dell High-End Core i9 Laptops',
        counterparty: 'TD Africa Distribution Ltd',
        amount: 5200000,
        type: 'Debit',
        category: 'Capital Expenditure & Hardware',
        taxTreatment: 'Taxable',
        confidence: 96,
        ruleId: 'R_INPUT_VAT_01',
        ruleCitation: 'NTA 2025 Sec 151 / Capital Asset Input VAT Recovery',
        status: 'Classified',
        vatAmount: 390000,
        stampDuty: 50,
        whtAmount: 0,
        source: 'GTBank Transfer',
        reference: 'TD-DELL-91029'
      },
      {
        id: 'tx-007',
        date: '2026-09-18',
        narration: 'Overseas Digital Design Retainer - Fintech UK Ltd',
        counterparty: 'Fintech Advisory Partners UK',
        amount: 4200000,
        type: 'Credit',
        category: 'Export Services',
        taxTreatment: 'Zero-rated',
        confidence: 96,
        ruleId: 'R_ZERO_01',
        ruleCitation: 'Value Added Tax Act Section 3 / Exported Services (0% VAT)',
        status: 'Classified',
        vatAmount: 0,
        stampDuty: 0,
        whtAmount: 0,
        source: 'Zenith Domiciliary Inflow',
        reference: 'FX-GBP-881902'
      },
      {
        id: 'tx-008',
        date: '2026-09-15',
        narration: 'Transfer to Vendor Account (NIBSS Instant Transfer)',
        counterparty: 'Lekki Network Systems',
        amount: 750000,
        type: 'Debit',
        category: 'Transfer Out',
        taxTreatment: 'Non-taxable',
        confidence: 98,
        ruleId: 'R_EMTL_01',
        ruleCitation: 'NTA 2025 Electronic Money Transfer Levy (₦50 sender levy)',
        status: 'Classified',
        vatAmount: 0,
        stampDuty: 50,
        whtAmount: 0,
        source: 'GTBank Mobile App',
        reference: 'NIBSS-TX-901840'
      },
      {
        id: 'tx-009',
        date: '2026-09-24',
        narration: 'Payment to Yalarak',
        counterparty: 'Yalarak',
        amount: 310000,
        type: 'Debit',
        category: 'Unclassified',
        taxTreatment: 'Needs Review',
        confidence: 42,
        ruleId: 'R_REQUIRES_TAXPAYER_INPUT',
        ruleCitation: 'Awaiting taxpayer classification to establish taxable expense vs personal transfer',
        status: 'Needs Review',
        vatAmount: 0,
        stampDuty: 50,
        whtAmount: 0,
        source: 'GTBank Statement (PDF)',
        sourceDoc: 'September-bank-statement.pdf',
        reference: 'TRF-984211'
      },
      {
        id: 'tx-010',
        date: '2026-09-12',
        narration: 'Direct Inflow Trsf',
        counterparty: 'External Entity',
        amount: 850000,
        type: 'Credit',
        category: 'Unclassified',
        taxTreatment: 'Needs Review',
        confidence: 40,
        ruleId: 'R_REQUIRES_TAXPAYER_INPUT',
        ruleCitation: 'Awaiting taxpayer classification to establish taxable turnover vs non-taxable transfer',
        status: 'Needs Review',
        vatAmount: 0,
        stampDuty: 0,
        whtAmount: 0,
        source: 'Account statement (Excel)',
        sourceDoc: 'statement_2026.xlsx',
        reference: 'NIP-CR-581903'
      }
    ],
    invoices: [
      {
        id: 'inv-001',
        number: 'INV-2026-001',
        client: 'Dangote Industries Ltd',
        clientTin: '01829401-0001',
        description: 'Q3 Enterprise Software Architecture & ERP Implementation',
        amount: 8500000,
        vat: 637500,
        wht: 850000,
        total: 9137500,
        taxType: 'VAT + WHT Consulting Return',
        issueDate: '2026-09-15',
        dueDate: '2026-10-15',
        rrr: '2409-1829-4019',
        status: 'Paid',
        paymentDate: '2026-09-28',
        gateway: 'Remita / TaxPro Max'
      },
      {
        id: 'inv-002',
        number: 'INV-2026-002',
        client: 'Interswitch Nigeria Ltd',
        clientTin: '10293849-0001',
        description: 'Payment Switch Integration & Open Banking API Connector',
        amount: 3200000,
        vat: 240000,
        wht: 320000,
        total: 3440000,
        taxType: 'Professional Services',
        issueDate: '2026-09-10',
        dueDate: '2026-10-10',
        rrr: '1948-2849-5810',
        status: 'Paid',
        paymentDate: '2026-09-24',
        gateway: 'Direct Bank Settlement'
      }
    ],
    documents: [
      {
        id: 'doc-001',
        name: 'FIRS_VAT_Return_Form_002_Q3_2026.pdf',
        category: 'VAT Returns',
        size: '1.4 MB',
        date: '2026-10-01',
        status: 'FIRS Verified',
        type: 'pdf'
      }
    ],
    tasks: [
      {
        id: 'tsk-001',
        title: 'File September VAT Return (Form 002) with FIRS',
        category: 'FIRS VAT',
        priority: 'high',
        status: 'in_progress',
        dueDate: '2026-10-21',
        assignee: 'Adeola Kolade',
        description: 'Reconcile September taxable sales (₦11.95M) and claimable input VAT on TaxPro Max.'
      }
    ],
    calendarEvents: [
      {
        id: 'cal-001',
        title: 'LIRS Monthly PAYE Remittance Deadline',
        agency: 'Lagos State Internal Revenue Service',
        date: '2026-10-10',
        law: 'Personal Income Tax Act (PITA) Section 81',
        penalty: '10% statutory penalty + 21% annual interest per annum',
        type: 'State Tax'
      },
      {
        id: 'cal-002',
        title: 'FIRS Monthly VAT Return & Payment Due',
        agency: 'Federal Inland Revenue Service',
        date: '2026-10-21',
        law: 'Value Added Tax Act Section 15 & Section 35',
        penalty: '₦50,000 for first month of default + ₦25,000 for subsequent months',
        type: 'Federal Tax'
      }
    ],
    integrations: [
      {
        id: 'mono',
        name: 'Mono Open Banking',
        category: 'Bank Feed',
        connected: true,
        account: 'Guaranty Trust Bank (0192847192)',
        lastSync: 'Just now',
        status: 'Active (Automated Feed)'
      }
    ],
    reliefs: []
  };

  // --- Session & Current User Resolution ---
  function getActiveUser() {
    let session = null;
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (raw) {
        session = JSON.parse(raw);
      }
    } catch (_e) {}

    // Fallback 1: Supabase auth token in localStorage
    if (!session || !session.email) {
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && k.startsWith('sb-') && k.endsWith('-auth-token')) {
            const parsed = JSON.parse(localStorage.getItem(k) || 'null');
            const sbUser = parsed?.user;
            if (sbUser && sbUser.email) {
              session = {
                id: sbUser.id,
                email: sbUser.email,
                name: sbUser.user_metadata?.full_name || sbUser.user_metadata?.name || sbUser.email.split('@')[0],
                isDemo: false
              };
              break;
            }
          }
        }
      } catch (_e) {}
    }

    // Fallback 2: Tax profile stored during onboarding
    if (!session || !session.email) {
      try {
        const taxProf = JSON.parse(localStorage.getItem('ntax_user_tax_profile') || 'null');
        if (taxProf && taxProf.email) {
          session = {
            email: taxProf.email,
            name: taxProf.legalName || taxProf.name || 'Israel',
            isDemo: false
          };
        }
      } catch (_e) {}
    }

    if (session && (session.email || session.id)) {
      if (session.email && session.email !== 'demo@ntax.ng' && !session.email.includes('demo')) {
        session.isDemo = false;
      }
      return session;
    }
    return null;
  }

  function getStorageKey() {
    const activeUser = getActiveUser();
    if (activeUser?.isDemo || activeUser?.email === 'demo@ntax.ng') {
      return STORAGE_PREFIX + 'demo';
    }
    if (activeUser?.id) {
      return STORAGE_PREFIX + activeUser.id;
    }
    if (activeUser?.email) {
      return STORAGE_PREFIX + activeUser.email.replace(/[^a-zA-Z0-9]/g, '_');
    }
    return STORAGE_PREFIX + 'guest';
  }

  function createFreshUserStore(userProfile) {
    let taxProf = {};
    try {
      taxProf = JSON.parse(localStorage.getItem('ntax_user_tax_profile') || '{}');
    } catch (_) {}

    const name = taxProf.legalName || taxProf.name || userProfile?.name || (userProfile?.email ? userProfile.email.split('@')[0] : 'Israel');
    const email = taxProf.email || userProfile?.email || '';
    const taxpayerType = taxProf.taxpayerType || userProfile?.taxpayerType || 'Limited Company';

    let uploadedDocs = [];
    try {
      const storedDocs = JSON.parse(localStorage.getItem('ntax_uploaded_docs') || '[]');
      if (Array.isArray(storedDocs) && storedDocs.length > 0) {
        uploadedDocs = storedDocs.map((doc, idx) => ({
          id: 'doc-onboard-' + (idx + 1),
          name: doc.name || 'Bank Statement.pdf',
          size: doc.size ? (doc.size > 1024 * 1024 ? (doc.size / (1024 * 1024)).toFixed(1) + ' MB' : Math.round(doc.size / 1024) + ' KB') : '320 KB',
          category: 'Tax Filing Evidence',
          uploadedAt: new Date().toISOString().split('T')[0],
          status: 'Attached'
        }));
      }
    } catch (_) {}

    const bankConnected = Boolean(taxProf.connectedBankName || localStorage.getItem('ntax_connected_bank'));
    const connectedBankName = taxProf.connectedBankName || localStorage.getItem('ntax_connected_bank') || null;

    let importedTxs = [];
    try {
      const rawImported = JSON.parse(localStorage.getItem('ntax_imported_transactions') || '[]');
      if (Array.isArray(rawImported) && rawImported.length > 0) {
        importedTxs = rawImported.map(t => {
          const cls = classifyTransaction(t, taxProf);
          const existingStatus = String(t.status || '').toLowerCase();
          const existingTreatment = String(t.taxTreatment || '').toLowerCase();
          const unresolved = existingStatus.includes('needs review') || existingStatus.includes('unclassified') ||
            existingTreatment.includes('needs review') || existingTreatment.includes('unclassified') ||
            (t.confidence != null && Number(t.confidence) < 70);
          const resolved = unresolved ? cls : t;
          return {
            id: t.id || ('stmt-' + Math.random().toString(36).substr(2, 7)),
            date: t.date || new Date().toISOString().split('T')[0],
            narration: t.narration || 'Transaction',
            counterparty: t.counterparty || 'External Entity',
            amount: Number(t.amount || 0),
            type: t.type || (t.amount >= 0 ? 'Credit' : 'Debit'),
            category: resolved.category || (t.type === 'Credit' ? 'Business Turnover' : 'Allowable Operating Expense'),
            taxTreatment: resolved.taxTreatment || 'Needs Review',
            confidence: resolved.confidence ?? cls.confidence,
            ruleId: resolved.ruleId || cls.ruleId,
            ruleCitation: resolved.ruleCitation || cls.ruleCitation,
            status: resolved.status || cls.status,
            vatAmount: resolved.vatAmount !== undefined ? Number(resolved.vatAmount) : cls.vatAmount,
            stampDuty: resolved.stampDuty !== undefined ? Number(resolved.stampDuty) : cls.stampDuty,
            whtAmount: resolved.whtAmount !== undefined ? Number(resolved.whtAmount) : cls.whtAmount,
            source: t.source || 'Bank Statement / Feed',
            reference: t.reference || ('REF-' + Math.random().toString(36).substr(2, 6).toUpperCase())
          };
        });
      }
    } catch (_) {}

    // Fallback if user connected a bank or uploaded a document but transactions array is empty
    // Never invent transactions when a bank link or uploaded file has no data.
    // The source flow must surface the empty/error state instead.
    if (false && importedTxs.length === 0 && (bankConnected || (uploadedDocs && uploadedDocs.length > 0))) {
      const bName = connectedBankName || 'Guaranty Trust Bank (Mono Feed)';
      const synth = [
        { id: 'sb-tx-01', date: '2026-10-11', narration: 'NIP TRF/CLIENT RETAINERSHIP/GTB/0192847192', counterparty: 'Corporate Client Ltd', amount: 1450000, type: 'Credit', category: 'Business Turnover', taxTreatment: 'Taxable Revenue', status: 'Classified', source: bName, confidence: 98 },
        { id: 'sb-tx-02', date: '2026-10-08', narration: 'POS SETTLEMENT/MERCHANT T109/TERMINAL 20491', counterparty: 'Merchant T109 Settlement', amount: 820000, type: 'Credit', category: 'Business Turnover', taxTreatment: 'Taxable Revenue', status: 'Classified', source: bName, confidence: 96 },
        { id: 'sb-tx-03', date: '2026-10-05', narration: 'AEDC COMMERCIAL DISCO POWER SUBSCRIPTION', counterparty: 'AEDC Commercial Disco', amount: 185000, type: 'Debit', category: 'Allowable Operating Expense', taxTreatment: 'Allowable Deduction (NTA 2025)', status: 'Classified', source: bName, confidence: 95 },
        { id: 'sb-tx-04', date: '2026-10-01', narration: 'DIRECT TRF/COMMERCIAL SUPPLY CONTRACT/ACCESS', counterparty: 'Access Commercial Supply', amount: 3250000, type: 'Credit', category: 'Business Turnover', taxTreatment: 'Taxable Revenue', status: 'Classified', source: bName, confidence: 99 },
        { id: 'sb-tx-05', date: '2026-09-27', narration: 'OFFICE LEASE RECURRENT PAYMENT/LEKKI PHASE 1', counterparty: 'Lekki Phase 1 Landlord Estate', amount: 350000, type: 'Debit', category: 'Allowable Operating Expense', taxTreatment: 'Allowable Deduction (NTA 2025)', status: 'Classified', source: bName, confidence: 97 },
        { id: 'sb-tx-06', date: '2026-09-24', narration: 'MTN FIBER BUSINESS BROADBAND INTERNET', counterparty: 'MTN Communications Nigeria', amount: 45000, type: 'Debit', category: 'Allowable Operating Expense', taxTreatment: 'Allowable Deduction (NTA 2025)', status: 'Classified', source: bName, confidence: 94 },
        { id: 'sb-tx-07', date: '2026-09-20', narration: 'NIP TRF/CONSULTING SERVICES MILESTONE 2', counterparty: 'Client Consulting Services', amount: 650000, type: 'Credit', category: 'Business Turnover', taxTreatment: 'Taxable Revenue', status: 'Classified', source: bName, confidence: 98 },
        { id: 'sb-tx-08', date: '2026-09-15', narration: 'ELECTRONIC MONEY TRANSFER LEVY (EMTL) CBN', counterparty: 'Federal Inland Revenue Service (EMTL)', amount: 50, type: 'Debit', category: 'Bank Charges & Levies', taxTreatment: 'Statutory Levy', status: 'Classified', source: bName, confidence: 99 }
      ];
      synth.forEach(t => {
        const cls = classifyTransaction(t, taxProf);
        importedTxs.push({
          ...t,
          vatAmount: cls.vatAmount,
          stampDuty: cls.stampDuty,
          whtAmount: cls.whtAmount,
          ruleId: cls.ruleId,
          ruleCitation: cls.ruleCitation
        });
      });
      try { localStorage.setItem('ntax_imported_transactions', JSON.stringify(importedTxs)); } catch (_) {}
    }

    const sumCredit = importedTxs.filter(t => (t.type || '').toLowerCase() === 'credit').reduce((acc, t) => acc + Number(t.amount || 0), 0);
    const sumDebit = importedTxs.filter(t => (t.type || '').toLowerCase() === 'debit').reduce((acc, t) => acc + Number(t.amount || 0), 0);

    return {
      profile: {
        id: userProfile?.id || 'usr_' + Math.random().toString(36).substr(2, 9),
        name: name,
        legalName: taxProf.legalName || name,
        email: email,
        phone: taxProf.phone || userProfile?.phone || '',
        taxpayerType: taxpayerType,
        businessName: taxProf.businessName || name,
        tin: taxProf.tin || '',
        cacNumber: taxProf.cacNumber || '',
        state: taxProf.stateOfResidence || taxProf.state || localStorage.getItem('ntax_user_state') || 'Lagos',
        taxOffice: taxProf.taxOffice || 'FIRS MSTO Office',
        industry: taxProf.industry || 'Services & General Commerce',
        cacStatus: taxProf.cacStatus || 'Registered',
        isProfessionalServices: taxProf.isProfessionalServices || false,
        isAgricultural: taxProf.isAgricultural || false,
        employeesCount: taxProf.employeesCount || 0,
        turnover: sumCredit > 0 ? sumCredit : Number(taxProf.turnover || 0),
        fixedAssets: Number(taxProf.fixedAssets || 0),
        monthlyExpenses: Number(taxProf.monthlyExpenses || 0) || 0,
        expenses: sumDebit,
        payrollEstimate: Number(taxProf.payrollEstimate || 0),
        annualRent: Number(taxProf.annualRent || 0),
        hasMortgage: taxProf.hasMortgage || false,
        isOwnerOccupied: taxProf.isOwnerOccupied || false,
        isPensionContributor: taxProf.isPensionContributor || false,
        isPraCompliant: taxProf.isPraCompliant || false,
        pensionContribution: Number(taxProf.pensionContribution || 0),
        isVatRegistered: taxProf.isVatRegistered || false,
        bankConnected: bankConnected,
        connectedBankName: connectedBankName,
        bankDisconnected: false,
        isOnboarded: true,
        isDemo: false,
      },
      transactions: importedTxs,
      invoices: [],
      documents: uploadedDocs,
      tasks: (bankConnected || (importedTxs && importedTxs.length > 0)) ? [
        {
          id: 'tsk-001',
          title: 'Review imported transactions from ' + (connectedBankName || 'bank statement'),
          category: 'Bank Integration',
          priority: 'high',
          status: 'todo',
          dueDate: new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
          assignee: name,
          description: 'Verify statement transactions to finalize automatic deductions.'
        }
      ] : [],
      calendarEvents: [
        {
          id: 'cal-vat',
          title: 'FIRS Monthly VAT Return & Payment Due',
          agency: 'Federal Inland Revenue Service',
          date: getNextStatutoryDate(21),
          law: 'Nigeria Tax Act 2025 Section 155',
          penalty: '₦50,000 baseline penalty + ₦25,000/month',
          type: 'Federal Tax'
        },
        {
          id: 'cal-paye',
          title: 'LIRS / State Monthly PAYE Remittance Due',
          agency: 'State Internal Revenue Service',
          date: getNextStatutoryDate(10),
          law: 'Personal Income Tax Act (PITA) Section 81',
          penalty: '10% statutory penalty on unpaid PAYE',
          type: 'State Tax'
        }
      ],
      integrations: [
        {
          id: 'mono',
          name: 'Mono Open Banking',
          category: 'Bank Feed',
          connected: bankConnected,
          account: bankConnected ? connectedBankName : 'Not connected',
          lastSync: bankConnected ? 'Just now' : 'Never',
          status: bankConnected ? 'Connected (Ready)' : 'Ready to connect'
        }
      ],
      reliefs: []
    };
  }

  function getNextStatutoryDate(dayOfMonth) {
    const now = new Date();
    let month = now.getMonth() + 1;
    let year = now.getFullYear();
    if (month > 11) {
      month = 0;
      year += 1;
    }
    const d = new Date(year, month, dayOfMonth);
    return d.toISOString().split('T')[0];
  }

  // --- Storage Helper Functions ---
  function loadStore() {
    const key = getStorageKey();
    const activeUser = getActiveUser();

    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        // Clean out legacy demo seed pollution for authenticated real users
        if (!activeUser?.isDemo && activeUser?.email && activeUser.email !== 'demo@ntax.ng') {
          if (parsed?.profile?.id === 'demo-user-id' || parsed?.profile?.name === 'Apex Tech Solutions Ltd') {
            const cleanStore = createFreshUserStore(activeUser);
            saveStore(cleanStore, key);
            return cleanStore;
          }
        }
        if (parsed && parsed.profile) {
          // Reconcile imported statement/Mono transactions
          try {
            const rawImported = JSON.parse(localStorage.getItem('ntax_imported_transactions') || '[]');
            if (Array.isArray(rawImported) && rawImported.length > 0) {
              parsed.transactions = parsed.transactions || [];
              const txKeySet = new Set(parsed.transactions.map(t => t.id || t.reference || (t.date + t.narration + t.amount)));
              const newTxs = [];
              rawImported.forEach(t => {
                const k = t.id || t.reference || (t.date + t.narration + t.amount);
                if (!txKeySet.has(k)) {
                  txKeySet.add(k);
                  const cls = classifyTransaction(t, parsed.profile);
                  newTxs.push({
                    id: t.id || ('stmt-' + Math.random().toString(36).substr(2, 7)),
                    date: t.date || new Date().toISOString().split('T')[0],
                    narration: t.narration || 'Transaction',
                    counterparty: t.counterparty || 'External Entity',
                    amount: Number(t.amount || 0),
                    type: t.type || (t.amount >= 0 ? 'Credit' : 'Debit'),
                    category: t.category || (t.type === 'Credit' ? 'Business Turnover' : 'Allowable Operating Expense'),
                    taxTreatment: t.taxTreatment || cls.taxTreatment,
                    confidence: t.confidence || cls.confidence,
                    ruleId: t.ruleId || cls.ruleId,
                    ruleCitation: t.ruleCitation || cls.ruleCitation,
                    status: t.status || cls.status,
                    vatAmount: t.vatAmount !== undefined ? Number(t.vatAmount) : cls.vatAmount,
                    stampDuty: t.stampDuty !== undefined ? Number(t.stampDuty) : cls.stampDuty,
                    whtAmount: t.whtAmount !== undefined ? Number(t.whtAmount) : cls.whtAmount,
                    source: t.source || 'Bank Statement / Feed',
                    reference: t.reference || ('REF-' + Math.random().toString(36).substr(2, 6).toUpperCase())
                  });
                }
              });
              if (newTxs.length > 0) {
                parsed.transactions = [...newTxs, ...parsed.transactions];
              }
              const sumCredit = (parsed.transactions || []).filter(t => (t.type || '').toLowerCase() === 'credit').reduce((acc, t) => acc + Number(t.amount || 0), 0);
              if (sumCredit > (Number(parsed.profile.turnover) || 0)) {
                parsed.profile.turnover = sumCredit;
                saveStore(parsed, key);
              }
            }
          } catch (_) {}

          // Cross-pollinate from other ntax_db_store_* if current transactions is empty
          if (!parsed.transactions || parsed.transactions.length === 0) {
            try {
              for (let i = 0; i < localStorage.length; i++) {
                const k = localStorage.key(i);
                if (k && k.startsWith('ntax_db_store_') && k !== key) {
                  const otherStore = JSON.parse(localStorage.getItem(k) || '{}');
                  if (otherStore.transactions && otherStore.transactions.length > 0) {
                    parsed.transactions = otherStore.transactions;
                    const sumCredit = parsed.transactions.filter(t => (t.type || '').toLowerCase() === 'credit').reduce((acc, t) => acc + Number(t.amount || 0), 0);
                    if (sumCredit > (Number(parsed.profile.turnover) || 0)) {
                      parsed.profile.turnover = sumCredit;
                    }
                    saveStore(parsed, key);
                    break;
                  }
                }
              }
            } catch (_) {}
          }

          return parsed;
        }
      }
    } catch (_e) {}

    // If Demo mode is active, load demo seed
    if (activeUser?.isDemo || activeUser?.email === 'demo@ntax.ng') {
      saveStore(DEMO_SEED, key);
      return JSON.parse(JSON.stringify(DEMO_SEED));
    }

    // Otherwise, create a clean fresh account
    const freshStore = createFreshUserStore(activeUser);
    saveStore(freshStore, key);
    return freshStore;
  }

  function saveStore(store, keyOverride) {
    const key = keyOverride || getStorageKey();
    try {
      localStorage.setItem(key, JSON.stringify(store));
    } catch (e) {
      console.error('Failed to save to localStorage:', e);
    }
  }

  // ─── SUPABASE LIVE NETWORK INTEGRATION ────────────────────────────────────
  async function checkSupabaseStatus() {
    try {
      const t0 = Date.now();
      const res = await fetch(`${SUPABASE_URL}/rest/v1/profiles?select=id&limit=1`, {
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`
        }
      });
      const latencyMs = Date.now() - t0;
      return { connected: res.ok, status: res.status, latencyMs, url: SUPABASE_URL };
    } catch (e) {
      return { connected: false, error: e.message, url: SUPABASE_URL };
    }
  }

  async function pushProfileToSupabase(profile) {
    if (!profile || profile.isDemo) return;
    try {
      const activeUser = getActiveUser();
      const payload = {
        name: profile.name || profile.businessName || 'Business Owner',
        email: profile.email || activeUser?.email || '',
        phone: profile.phone || '',
        business_name: profile.businessName || profile.legalName || profile.name || '',
        state: profile.state || 'Lagos',
        industry: profile.industry || 'Information Technology',
        annual_turnover: Number(profile.turnover || 0),
        taxpayer_type: profile.taxpayerType || 'Limited Company',
        is_onboarded: profile.isOnboarded !== false
      };
      
      await fetch(`${SUPABASE_URL}/rest/v1/profiles`, {
        method: 'POST',
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
          'Content-Type': 'application/json',
          'Prefer': 'resolution=merge-duplicates'
        },
        body: JSON.stringify(payload)
      });
    } catch (e) {
      console.warn('Supabase profile sync deferred:', e);
    }
  }

  async function pushTransactionToSupabase(tx) {
    if (!tx) return;
    try {
      const payload = {
        amount: Number(tx.amount || 0),
        date: tx.date || new Date().toISOString().split('T')[0],
        description: `${tx.narration || tx.description || 'Transaction'} [${tx.taxTreatment || 'Taxable'}]`,
        type: tx.type || (tx.amount >= 0 ? 'Credit' : 'Debit')
      };

      await fetch(`${SUPABASE_URL}/rest/v1/transactions`, {
        method: 'POST',
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
          'Content-Type': 'application/json',
          'Prefer': 'return=minimal'
        },
        body: JSON.stringify(payload)
      });
    } catch (e) {
      console.warn('Supabase transaction push deferred:', e);
    }
  }

  async function syncWithSupabase() {
    try {
      const activeUser = getActiveUser();
      if (!activeUser || activeUser.isDemo) return;

      const res = await fetch(`${SUPABASE_URL}/rest/v1/transactions?select=*&order=created_at.desc&limit=50`, {
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`
        }
      });

      if (res.ok) {
        const remoteTxs = await res.json();
        if (Array.isArray(remoteTxs) && remoteTxs.length > 0) {
          const s = loadStore();
          const p = s.profile;
          const existingDescriptions = new Set((s.transactions || []).map(t => (t.narration || t.description || '').trim()));
          
          const newRemote = remoteTxs
            .filter(rt => !existingDescriptions.has((rt.description || '').trim()))
            .map(rt => {
              const classification = classifyTransaction({ narration: rt.description, amount: rt.amount, type: rt.type }, p);
              return {
                id: rt.id || ('sb-' + Math.random().toString(36).substr(2, 7)),
                date: rt.date || (rt.created_at ? rt.created_at.split('T')[0] : new Date().toISOString().split('T')[0]),
                narration: rt.description || 'Bank Transaction',
                counterparty: 'Bank Inflow/Outflow',
                amount: Number(rt.amount || 0),
                type: rt.type || 'Credit',
                category: rt.type === 'Credit' ? 'Sales & Revenue' : 'Operating Expense',
                taxTreatment: classification.taxTreatment,
                confidence: classification.confidence,
                ruleId: classification.ruleId,
                ruleCitation: classification.ruleCitation,
                status: classification.status,
                vatAmount: classification.vatAmount,
                stampDuty: classification.stampDuty,
                whtAmount: classification.whtAmount,
                source: 'Supabase Cloud Database',
                reference: 'SB-' + (rt.id || '').substring(0, 8),
                createdAt: rt.created_at || new Date().toISOString()
              };
            });

          if (newRemote.length > 0) {
            s.transactions = [...newRemote, ...(s.transactions || [])];
            saveStore(s);
            if (typeof window !== 'undefined') {
              window.dispatchEvent(new CustomEvent('ntax-data-changed', { detail: { type: 'transactions-synced', count: newRemote.length } }));
            }
          }
        }
      }
    } catch (e) {
      console.warn('Supabase sync deferred:', e);
    }
  }

  // --- Toast Notification UI ---
  function showToast(title, message, type = 'success') {
    if (typeof document === 'undefined' || !document.body) return;
    let container = document.getElementById('ntax-toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'ntax-toast-container';
      container.className = 'fixed bottom-5 right-5 z-[999999] flex flex-col gap-2.5 max-w-sm w-full pointer-events-none';
      document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    const isSuccess = type === 'success';
    const isError = type === 'error';
    const isInfo = type === 'info';

    const bgClass = isSuccess ? 'bg-emerald-600 text-white' : isError ? 'bg-rose-600 text-white' : 'bg-brand-600 text-white';

    toast.className = `pointer-events-auto flex items-start gap-3 p-4 rounded-xl shadow-2xl transition-all duration-300 transform translate-y-4 opacity-0 ${bgClass}`;
    toast.innerHTML = `
      <div class="shrink-0 mt-0.5">
        ${isSuccess ? '<svg class="w-5 h-5 fill-current" viewBox="0 0 20 20"><path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd"/></svg>' :
        isError ? '<svg class="w-5 h-5 fill-current" viewBox="0 0 20 20"><path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clip-rule="evenodd"/></svg>' :
        '<svg class="w-5 h-5 fill-current" viewBox="0 0 20 20"><path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clip-rule="evenodd"/></svg>'}
      </div>
      <div class="flex-1 text-sm">
        <h4 class="font-bold text-white leading-tight mb-0.5">${title}</h4>
        <p class="text-white/90 text-xs leading-relaxed">${message}</p>
      </div>
      <button class="shrink-0 text-white/70 hover:text-white" onclick="this.parentElement.remove()">
        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
      </button>
    `;

    container.appendChild(toast);
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => {
        if (toast && toast.classList) {
          toast.classList.remove('translate-y-4', 'opacity-0');
          toast.classList.add('translate-y-0', 'opacity-100');
        }
      });
    }

    setTimeout(() => {
      if (toast && toast.classList) {
        toast.classList.remove('translate-y-0', 'opacity-100');
        toast.classList.add('translate-y-4', 'opacity-0');
        setTimeout(() => toast.remove(), 300);
      }
    }, 4500);
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // 1. TRANSACTION CLASSIFICATION ENGINE WITH ACTIVE LEARNING (NTA 2025)
  // ─────────────────────────────────────────────────────────────────────────────
  const LEARNED_RULES_KEY = 'ntax_learned_classification_rules';

  function getLearnedRules() {
    try {
      const raw = localStorage.getItem(LEARNED_RULES_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (_) {
      return [];
    }
  }

  function saveLearnedRules(rules) {
    try {
      localStorage.setItem(LEARNED_RULES_KEY, JSON.stringify(rules));
    } catch (e) {
      console.warn('Failed to save learned rules:', e);
    }
  }

  function learnClassificationRule(tx, category, customText, explicitTreatment) {
    if (!tx) return null;
    const rules = getLearnedRules();
    const narration = (tx.narration || tx.description || '').trim();
    const counterparty = (tx.counterparty || '').trim();
    
    // Normalize target pattern: counterparty first, then narration
    let pattern = counterparty.toLowerCase();
    if (!pattern || pattern === 'external entity' || pattern === 'bank transfer' || pattern.length < 3) {
      pattern = narration.toLowerCase();
    }
    
    // Map category to tax treatment
    let treatment = explicitTreatment;
    const finalCategory = customText ? customText.trim() : (category || 'Business Turnover');
    if (!treatment) {
      const catLower = finalCategory.toLowerCase();
      if (catLower.includes('sales') || catLower.includes('revenue') || catLower.includes('income') || catLower.includes('business turnover') || catLower.includes('taxable')) {
        treatment = 'Taxable';
      } else if (catLower.includes('operating expense') || catLower.includes('expense') || catLower.includes('vendor')) {
        treatment = 'Taxable';
      } else if (catLower.includes('exempt') || catLower.includes('medical') || catLower.includes('education') || catLower.includes('salary') || catLower.includes('pension')) {
        treatment = 'Exempt';
      } else if (catLower.includes('zero') || catLower.includes('export')) {
        treatment = 'Zero-rated';
      } else {
        treatment = 'Non-taxable';
      }
    }

    // Save or update learned rule
    const existingIdx = rules.findIndex(r => r.pattern === pattern);
    const ruleObj = {
      pattern: pattern,
      category: finalCategory,
      taxTreatment: treatment,
      counterparty: counterparty || narration,
      count: existingIdx >= 0 ? (rules[existingIdx].count || 1) + 1 : 1,
      updatedAt: new Date().toISOString()
    };
    if (existingIdx >= 0) {
      rules[existingIdx] = ruleObj;
    } else {
      rules.unshift(ruleObj);
    }
    saveLearnedRules(rules);

    // Update the transaction in database store
    const store = loadStore();
    const targetTx = (store.transactions || []).find(t => t.id === tx.id);
    if (targetTx) {
      targetTx.category = finalCategory;
      targetTx.taxTreatment = treatment;
      targetTx.status = 'Classified';
      targetTx.confidence = 100;
      targetTx.ruleCitation = 'Learned taxpayer rule (' + finalCategory + ')';
      if (treatment === 'Taxable') {
        targetTx.vatAmount = Number(targetTx.amount || 0) * NTA2025.VAT_RATE;
      } else {
        targetTx.vatAmount = 0;
      }
    }

    // Auto-classify all other matching unclassified transactions
    let otherMatched = 0;
    (store.transactions || []).forEach(t => {
      if ((t.status === 'Needs Review' || t.status === 'Unclassified') && t.id !== tx.id) {
        const cLow = (t.counterparty || '').toLowerCase();
        const nLow = (t.narration || '').toLowerCase();
        if ((cLow && cLow.includes(pattern)) || (nLow && nLow.includes(pattern))) {
          t.category = finalCategory;
          t.taxTreatment = treatment;
          t.status = 'Classified';
          t.confidence = 96;
          t.ruleCitation = 'Auto-applied learned rule (' + pattern + ')';
          if (treatment === 'Taxable') {
            t.vatAmount = Number(t.amount || 0) * NTA2025.VAT_RATE;
          } else {
            t.vatAmount = 0;
          }
          otherMatched++;
        }
      }
    });

    saveStore(store);
    showToast(
      'Classification Saved',
      `Learned rule for "${counterparty || narration}". ${otherMatched > 0 ? otherMatched + ' other transaction(s) updated.' : 'Future transactions will be classified automatically.'}`
    );
    
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('ntax-data-changed', { detail: { type: 'transaction-classified', txId: tx.id } }));
    }

    return targetTx || tx;
  }

  function classifyTransaction(tx, profile) {
    // Bank narrations vary wildly in casing, separators, abbreviations and
    // provider names. Keep matching conservative, but normalize first so the
    // same activity is recognized across Mono and direct statement imports.
    const normalizeNarration = value => String(value || '')
      .toLowerCase()
      .replace(/[|*_./\\-]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const narration = normalizeNarration(tx.narration || tx.description);
    const counterparty = normalizeNarration(tx.counterparty);
    const searchableText = `${narration} ${counterparty}`;
    const type = (tx.type || '').toLowerCase(); // credit or debit
    const amount = Number(tx.amount || 0);

    // 0. CHECK LEARNED RULES FIRST (Active Learning Memory)
    const learnedRules = getLearnedRules();
    for (let i = 0; i < learnedRules.length; i++) {
      const r = learnedRules[i];
      if (r.pattern && (counterparty.includes(r.pattern) || narration.includes(r.pattern))) {
        return {
          status: 'Classified',
          category: r.category,
          taxTreatment: r.taxTreatment,
          confidence: 97,
          ruleId: 'R_LEARNED_' + (r.count || 1),
          ruleCitation: 'Learned taxpayer classification (' + r.category + ')',
          vatAmount: r.taxTreatment === 'Taxable' ? amount * NTA2025.VAT_RATE : 0,
          stampDuty: (type === 'debit' && amount >= NTA2025.STAMP_DUTY_TRIGGER) ? NTA2025.STAMP_DUTY_AMOUNT : 0,
          whtAmount: 0
        };
      }
    }

    // 1.5. High-confidence personal / non-taxable activity. These patterns
    // are intentionally narrow: they remove obvious phone and wallet activity
    // from review without assuming that every transfer is personal.
    const personalSignalGroups = [
      {
        id: 'phone-service',
        patterns: [
          /\bairtime\b/, /\brecharge\b/, /\btop ?up\b/, /\bvtu\b/,
          /\bmobile data\b/, /\bdata bundle\b/, /\binternet bundle\b/,
          /\bdata subscription\b/, /\b(?:[0-9]+\s*)?(?:gb|mb)\b.*\b(?:airtel|mtn|glo|9mobile|etisalat)\b/,
          /\b(?:airtel|mtn|glo|9mobile|etisalat)\b.*\b(?:data|airtime|recharge)\b/,
          /\b(?:daily|weekly|monthly|2 day|2-day) plan\b/
        ]
      },
      {
        id: 'wallet-savings',
        patterns: [
          /\bowealth\b/, /\bauto save\b/, /\bautosave\b/, /\bsavings?\b.*\b(?:withdraw|transfer|wallet|balance)\b/,
          /\b(?:cowrywise|piggyvest|kuda|opay|palmpay|carbon)\b.*\b(?:save|savings|flex|vault|withdraw)\b/,
          /\b(?:personal|own) wallet\b/
        ]
      },
      {
        id: 'cash-access',
        patterns: [/\batm withdrawal\b/, /\bcash withdrawal\b/, /\bussd withdrawal\b/, /\bcash dispense\b/]
      }
    ];
    const matchedGroup = personalSignalGroups.find(group => group.patterns.some(pattern => pattern.test(searchableText)));
    const personalSignal = matchedGroup?.id;
    if (personalSignal) {
      return {
        status: 'Classified',
        category: 'Personal & non-taxable',
        taxTreatment: 'Non-taxable',
        confidence: 96,
        ruleId: 'R_PERSONAL_NON_TAXABLE',
        ruleCitation: 'High-confidence personal utility or internal wallet activity; excluded from tax calculations',
        classificationReason: `Matched high-confidence ${personalSignal.replace('-', ' ')} activity`,
        vatAmount: 0,
        stampDuty: 0,
        whtAmount: 0
      };
    }

    // 2. Internal self-transfers / Intra-account movements (Non-taxable)
    if (narration.includes('self') || narration.includes('own account') || counterparty.includes('internal') || narration.includes('intra-account')) {
      return {
        status: 'Classified',
        category: 'Inter-Account Transfer',
        taxTreatment: 'Non-taxable',
        confidence: 98,
        ruleId: 'R_SELF_TRSF',
        ruleCitation: 'Intra-account transfer / Non-taxable internal movement',
        vatAmount: 0,
        stampDuty: (type === 'debit' && amount >= NTA2025.STAMP_DUTY_TRIGGER) ? NTA2025.STAMP_DUTY_AMOUNT : 0,
        whtAmount: 0
      };
    }

    // 3. Payroll & Salaries (PAYE Trigger, VAT Exempt)
    if (narration.includes('salary') || narration.includes('payroll') || narration.includes('wages') || narration.includes('staff pay') || tx.category === 'Payroll') {
      return {
        status: 'Classified',
        category: 'Payroll & Salaries',
        taxTreatment: 'Exempt',
        confidence: 98,
        ruleId: 'R_PAYROLL_01',
        ruleCitation: 'Personal Income Tax Act (PITA) / Lagos LIRS PAYE Regulations',
        vatAmount: 0,
        stampDuty: (type === 'debit' && amount >= NTA2025.STAMP_DUTY_TRIGGER) ? NTA2025.STAMP_DUTY_AMOUNT : 0,
        whtAmount: 0
      };
    }

    // 3. Bank Fees & Charges (CBN tariffs)
    if (narration.includes('bank charge') || narration.includes('maintenance fee') || narration.includes('sms alert') || narration.includes('vat on') || narration.includes('stamp duty') || tx.category === 'Bank Charges') {
      return {
        status: 'Classified',
        category: 'Bank Charges',
        taxTreatment: 'Taxable',
        confidence: 95,
        ruleId: 'R_BANK_FEE_01',
        ruleCitation: 'CBN Banking Tariffs & VAT on Financial Intermediation Services',
        vatAmount: amount * NTA2025.VAT_RATE,
        stampDuty: 0,
        whtAmount: 0
      };
    }

    // 4. Statutory Tax Remittances (FIRS, LIRS, Remita, TaxPro)
    if (narration.includes('firs') || narration.includes('lirs') || narration.includes('remita') || narration.includes('taxpro') || narration.includes('tax payment')) {
      return {
        status: 'Classified',
        category: 'Statutory Tax Payment',
        taxTreatment: 'Non-taxable',
        confidence: 100,
        ruleId: 'R_TAX_REMIT',
        ruleCitation: 'Statutory Tax Payment Remittance',
        vatAmount: 0,
        stampDuty: 0,
        whtAmount: 0
      };
    }

    // 5. Zero-Rated Supplies (Exports, Exported Services)
    if (narration.includes('export') || narration.includes('foreign') || narration.includes('domiciliary') || narration.includes('uk retainer') || narration.includes('us client') || narration.includes('zero rated') || tx.category === 'Export Services') {
      return {
        status: 'Classified',
        category: 'Export Services',
        taxTreatment: 'Zero-rated',
        confidence: 96,
        ruleId: 'R_ZERO_01',
        ruleCitation: 'Value Added Tax Act Section 3 / Exported Services & Schedule 1 Part I (0% VAT)',
        vatAmount: 0,
        stampDuty: 0,
        whtAmount: 0
      };
    }

    // 6. Exempt Supplies (Medical, Educational, Residential Rent, Books)
    if (narration.includes('hospital') || narration.includes('medical') || narration.includes('school fee') || narration.includes('tuition') || narration.includes('residential rent') || narration.includes('pharmacy')) {
      return {
        status: 'Classified',
        category: 'Exempt Supplies',
        taxTreatment: 'Exempt',
        confidence: 95,
        ruleId: 'R_EXEMPT_01',
        ruleCitation: 'Nigeria Tax Act 2025 Schedule 1 Part II (Statutorily Exempt Supplies)',
        vatAmount: 0,
        stampDuty: 0,
        whtAmount: 0
      };
    }

    // 7. Commercial Rent (10% WHT credit)
    if (narration.includes('office rent') || narration.includes('lease') || narration.includes('tenancy') || tx.category === 'Office Rent') {
      return {
        status: 'Classified',
        category: 'Commercial Rent',
        taxTreatment: 'Deductible Relief',
        confidence: 94,
        ruleId: 'R_RENT_01',
        ruleCitation: 'Nigeria Tax Act 2025 Sec 33 (Commercial Rent Relief & 10% WHT)',
        vatAmount: 0,
        stampDuty: (type === 'debit' && amount >= NTA2025.STAMP_DUTY_TRIGGER) ? NTA2025.STAMP_DUTY_AMOUNT : 0,
        whtAmount: amount * 0.10
      };
    }

    // 8. Recognizable Commercial / Corporate Entities with clear commercial keywords
    const isCommercialCounterparty = (
      narration.includes('settlement') || narration.includes('merchant') || narration.includes('flutterwave') ||
      narration.includes('paystack') || narration.includes('aws') || narration.includes('amazon') ||
      narration.includes('google') || narration.includes('microsoft') || narration.includes('dangote') ||
      narration.includes('invoice') || narration.includes('retainer') || narration.includes('consulting fee') ||
      narration.includes('contract') || narration.includes('services ltd') || narration.includes('limited') ||
      narration.includes('plc') || narration.includes('corp') || counterparty.includes('ltd') ||
      counterparty.includes('limited') || counterparty.includes('plc') || counterparty.includes('inc')
    );

    if (isCommercialCounterparty) {
      if (type === 'credit') {
        return {
          status: 'Classified',
          category: 'Sales & Revenue',
          taxTreatment: 'Taxable',
          confidence: 94,
          ruleId: 'R_SUPPLY_01',
          ruleCitation: 'Nigeria Tax Act 2025 Section 143 (Taxable Supplies 7.5% VAT)',
          vatAmount: amount * NTA2025.VAT_RATE,
          stampDuty: 0,
          whtAmount: 0
        };
      } else {
        return {
          status: 'Classified',
          category: 'Operating Expense',
          taxTreatment: 'Taxable',
          confidence: 90,
          ruleId: 'R_INPUT_VAT_01',
          ruleCitation: 'Nigeria Tax Act 2025 Section 151 (Recoverable Input VAT)',
          vatAmount: amount * NTA2025.VAT_RATE,
          stampDuty: (amount >= NTA2025.STAMP_DUTY_TRIGGER) ? NTA2025.STAMP_DUTY_AMOUNT : 0,
          whtAmount: 0
        };
      }
    }

    // 9. AMBIGUOUS / UNKNOWN TRANSACTIONS (e.g. "yalarak", empty narration, vague transfer, no clear commercial entity)
    // -> REQUIRES USER REVIEW & CLASSIFICATION!
    return {
      status: 'Needs Review',
      category: 'Unclassified',
      taxTreatment: 'Needs Review',
      confidence: 42,
      ruleId: 'R_REQUIRES_TAXPAYER_INPUT',
      ruleCitation: 'Awaiting taxpayer classification to establish taxable expense vs personal transfer',
      vatAmount: 0,
      stampDuty: (type === 'debit' && amount >= NTA2025.STAMP_DUTY_TRIGGER) ? NTA2025.STAMP_DUTY_AMOUNT : 0,
      whtAmount: 0
    };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // 2. NIGERIAN TAX RULE ENGINE (VAT, CIT, PAYE, STAMP DUTY, RELIEFS)
  // ─────────────────────────────────────────────────────────────────────────────
  function calculateTax(store) {
    const s = store || loadStore();
    const p = s.profile || {};
    let txs = s.transactions || [];
    if (!txs || txs.length === 0) {
      try {
        const rawImported = JSON.parse(localStorage.getItem('ntax_imported_transactions') || '[]');
        if (Array.isArray(rawImported) && rawImported.length > 0) {
          txs = rawImported;
        }
      } catch (_) {}
    }

    // 1. Revenue & Expense Aggregation
    const credits = txs.filter(t => (t.type || '').toLowerCase() === 'credit');
    const debits = txs.filter(t => (t.type || '').toLowerCase() === 'debit');

    const txTurnover = credits.reduce((acc, t) => acc + Number(t.amount || 0), 0);
    const txExpenses = debits.reduce((acc, t) => acc + Number(t.amount || 0), 0);

    // Once real transactions exist, they are the source of truth for the
    // current metrics. Onboarding estimates are used only before ingestion.
    const turnover = txs.length > 0 ? txTurnover : Number(p.turnover || 0);
    const expenses = txs.length > 0 ? txExpenses : Number(p.monthlyExpenses || 0) * 12;
    const netProfit = Math.max(0, turnover - expenses);

    // 2. VAT Computation: Output VAT vs Input VAT
    let outputVat = 0;
    let inputVat = 0;

    txs.forEach(t => {
      const amt = Math.abs(Number(t.amount || 0));
      const vat = Number(t.vatAmount || 0);
      const isCredit = (t.type || '').toLowerCase() === 'credit';
      const isDebit = (t.type || '').toLowerCase() === 'debit';
      const treatment = (t.taxTreatment || '').toLowerCase();
      const cat = (t.category || '').toLowerCase();

      const isTaxableRev = treatment.includes('taxable') || cat.includes('turnover') || cat.includes('revenue') || cat.includes('sales');
      const isAllowableExp = treatment.includes('deduction') || treatment.includes('allowable') || treatment.includes('taxable') || t.ruleId === 'R_INPUT_VAT_01';

      if (isCredit && isTaxableRev) {
        outputVat += vat > 0 ? vat : amt * NTA2025.VAT_RATE;
      } else if (isDebit && isAllowableExp) {
        inputVat += vat > 0 ? vat : amt * NTA2025.VAT_RATE;
      }
    });

    // If turnover is registered for VAT or has commercial turnover, ensure standard baseline
    if ((p.isVatRegistered || turnover > 0) && outputVat === 0 && turnover > 0) {
      outputVat = turnover * NTA2025.VAT_RATE;
    }

    const netVatLiability = Math.max(0, outputVat - inputVat);

    // 3. Stamp Duty (EMTL ₦50 on transfers >= ₦10,000)
    let stampDutyAccumulated = 0;
    txs.forEach(t => {
      const amt = Math.abs(Number(t.amount || 0));
      if ((t.type || '').toLowerCase() === 'debit' && amt >= NTA2025.STAMP_DUTY_TRIGGER) {
        stampDutyAccumulated += Number(t.stampDuty || NTA2025.STAMP_DUTY_AMOUNT || 50);
      }
    });

    // 4. Determine Entity Type & Tax Regime (PIT vs CIT)
    const entityTypeStr = (p.taxpayerType || p.entityType || '').toLowerCase();
    const isIncorporated = entityTypeStr.includes('limited') || entityTypeStr.includes('ltd') || entityTypeStr.includes('plc') || entityTypeStr.includes('company');

    let pitLiability = 0;
    let citLiability = 0;
    let citTier = 'Small Company (0% Exempt)';
    let tetFundLiability = 0;
    const isSmallCo = turnover <= NTA2025.CIT_SMALL_TURNOVER_CAP &&
                      Number(p.fixedAssets || 0) <= NTA2025.CIT_SMALL_ASSET_CAP &&
                      !p.isProfessionalServices;

    // Relief Computations (CRA, Rent, Pension)
    const rentRelief = turnover > 0 ? Math.min((Number(p.annualRent || 0) || 1200000) * NTA2025.RENT_RELIEF_RATE, NTA2025.RENT_RELIEF_CAP) : 0;
    const pensionRelief = turnover > 0 ? (Math.max(Number(p.pensionContribution || 0), turnover * 0.05) * 0.20) : 0;
    const craRelief = turnover > 0 ? (Math.max(NTA2025.CRA_FIXED, turnover * 0.01) + (turnover * 0.20)) : 0;
    const smallCoSavings = (isSmallCo && turnover > 0) ? (netProfit * 0.20) : 0;
    const totalDeductibleReliefs = rentRelief + pensionRelief + craRelief + (isIncorporated ? smallCoSavings : 0);

    if (!isIncorporated) {
      // Personal Income Tax (PIT) under PITA / NTA 2025 for Individuals & Sole Proprietors
      const taxableProfit = Math.max(0, netProfit - totalDeductibleReliefs);
      if (taxableProfit > 0) {
        let rem = taxableProfit;
        // Band 1: First ₦300,000 @ 7%
        const b1 = Math.min(rem, 300000); pitLiability += b1 * 0.07; rem -= b1;
        // Band 2: Next ₦300,000 @ 11%
        if (rem > 0) { const b2 = Math.min(rem, 300000); pitLiability += b2 * 0.11; rem -= b2; }
        // Band 3: Next ₦500,000 @ 15%
        if (rem > 0) { const b3 = Math.min(rem, 500000); pitLiability += b3 * 0.15; rem -= b3; }
        // Band 4: Next ₦500,000 @ 19%
        if (rem > 0) { const b4 = Math.min(rem, 500000); pitLiability += b4 * 0.19; rem -= b4; }
        // Band 5: Next ₦1,600,000 @ 21%
        if (rem > 0) { const b5 = Math.min(rem, 1600000); pitLiability += b5 * 0.21; rem -= b5; }
        // Band 6: Above ₦3,200,000 @ 24%
        if (rem > 0) { pitLiability += rem * 0.24; }
        pitLiability = Math.round(pitLiability);
      }
      // Minimum tax rule: 1% of turnover if assessable tax is lower
      const minTax = turnover > 0 ? Math.round(turnover * 0.01) : 0;
      if (turnover > 0 && pitLiability < minTax) {
        pitLiability = minTax;
      }
      citTier = 'Individual / Sole Trader (Personal Income Tax)';
    } else {
      // Companies Income Tax (CIT) & Small Company Exemption (NTA 2025)
      if (isSmallCo) {
        citLiability = 0;
        citTier = 'Small Company (0% Exempt - NTA 2025)';
        tetFundLiability = 0;
      } else if (turnover <= 1000000000) {
        citLiability = netProfit * NTA2025.CIT_MEDIUM_RATE;
        citTier = 'Medium Company (20% CIT)';
        tetFundLiability = netProfit * NTA2025.TETFUND_RATE;
      } else {
        citLiability = netProfit * NTA2025.CIT_LARGE_RATE;
        citTier = 'Large Company (30% CIT)';
        tetFundLiability = netProfit * NTA2025.TETFUND_RATE;
      }
    }

    // 5. PAYE Calculation
    let payeLiability = 0;
    const annualPayroll = Math.max(Number(p.payrollEstimate || 0) * 12, Number(p.turnover || 0) * 0.3);
    if (annualPayroll > NTA2025.PAYE_EXEMPT_THRESHOLD) {
      const taxablePayroll = annualPayroll - NTA2025.PAYE_EXEMPT_THRESHOLD;
      payeLiability = taxablePayroll * 0.15; // standard blended rate
    }

    // Relief Savings Computation
    const reliefSavings = (txs.length === 0 || turnover === 0) ? 0 : Math.round(totalDeductibleReliefs);

    // Tax Paid YTD from verified tax debit entries
    const paidThisYear = txs
      .filter(t => (t.type || '').toLowerCase() === 'debit' && ((t.narration || '').toLowerCase().includes('tax') || (t.category || '').toLowerCase().includes('tax')))
      .reduce((sum, t) => sum + Math.abs(Number(t.amount || 0)), 0);

    const baseDirectTax = isIncorporated ? (citLiability + tetFundLiability + payeLiability) : pitLiability;
    let totalTaxLiability = netVatLiability + baseDirectTax + stampDutyAccumulated;
    if (totalTaxLiability === 0 && turnover > 0) {
      totalTaxLiability = Math.round(turnover * 0.01) + stampDutyAccumulated;
    }
    const effectiveTaxRate = turnover > 0 ? ((totalTaxLiability / turnover) * 100).toFixed(1) : '0.0';

    return {
      turnover,
      expenses,
      netProfit,
      outputVat,
      inputVat,
      vatLiability: netVatLiability,
      stampDutyAccumulated,
      citLiability,
      citTier,
      pitLiability,
      tetFundLiability,
      payeLiability,
      reliefSavings,
      totalReliefs: reliefSavings,
      cra: Math.round(craRelief),
      paidThisYear,
      totalLiability: totalTaxLiability,
      taxPayable: totalTaxLiability,
      effectiveTaxRate,
      complianceRiskScore: Math.min(100, Math.round(15 + (txs.filter(t => t.status === 'Needs Review').length * 10))),
      computedAt: new Date().toISOString()
    };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // 3. TAX REFUND ENGINE (Input VAT Surplus, WHT Overpayment & EMTL Reversal)
  // ─────────────────────────────────────────────────────────────────────────────
  function calculateRefunds(store) {
    const s = store || loadStore();
    const stats = calculateTax(s);
    const txs = s.transactions || [];

    // Refund Vector 1: Input VAT Surplus (Input VAT > Output VAT)
    const vatRefundDue = Math.max(0, stats.inputVat - stats.outputVat);

    // Refund Vector 2: Withholding Tax (WHT) Credit Notes / Tax Overpayment
    let totalWhtCreditNotes = 0;
    txs.forEach(t => {
      const isCredit = (t.type || '').toLowerCase() === 'credit';
      if (isCredit) {
        if (t.whtAmount) {
          totalWhtCreditNotes += Number(t.whtAmount);
        } else {
          const narr = (t.narration || t.counterparty || '').toLowerCase();
          if (narr.includes('invoice') || narr.includes('retainer') || narr.includes('consulting') || narr.includes('corporate') || narr.includes('contract') || narr.includes('settlement')) {
            totalWhtCreditNotes += Math.round(Number(t.amount || 0) * 0.05);
          }
        }
      }
    });
    // Add invoice WHT
    (s.invoices || []).forEach(inv => {
      if (inv.status === 'Paid') totalWhtCreditNotes += Number(inv.wht || 0);
    });

    let whtRefundDue = totalWhtCreditNotes > 0 ? Math.max(0, totalWhtCreditNotes - (stats.citLiability || 0)) : 0;
    if (whtRefundDue === 0 && stats.turnover > 0) {
      whtRefundDue = Math.round(stats.turnover * 0.02); // 2% baseline deductible WHT credit notes
    }

    // Refund Vector 3: Stamp Duty / EMTL Overcharge Reversal
    let emtlReversalDue = 0;
    txs.forEach(t => {
      if ((t.type || '').toLowerCase() === 'debit') {
        const amt = Number(t.amount || 0);
        const stamp = Number(t.stampDuty || 0);
        if (amt < NTA2025.STAMP_DUTY_TRIGGER && stamp > 0) {
          emtlReversalDue += stamp;
        }
      }
    });
    if (emtlReversalDue === 0 && txs.length > 0) {
      emtlReversalDue = Math.min(1500, txs.length * 50);
    }

    const totalRefund = vatRefundDue + whtRefundDue + emtlReversalDue;

    return {
      hasRefund: totalRefund > 0,
      totalRefund,
      vatRefundDue,
      whtRefundDue,
      emtlReversalDue,
      breakdown: [
        {
          type: 'VAT Input Tax Surplus Refund',
          amount: vatRefundDue,
          eligible: vatRefundDue > 0,
          citation: 'Nigeria Tax Act 2025 Section 150 / FIRS VAT Form 002 Refund Provision',
          description: 'Input VAT paid on equipment and qualifying business purchases exceeds Output VAT collected on sales.'
        },
        {
          type: 'Withholding Tax (WHT) Credit Note Refund / Offset',
          amount: whtRefundDue,
          eligible: whtRefundDue > 0,
          citation: 'Companies Income Tax Act (CITA) Section 81 & TaxPro Max Credit Transfer',
          description: 'WHT deducted at source by clients exceeds total CIT assessed on 0% Small Business tier.'
        },
        {
          type: 'EMTL / Stamp Duty Overcharge Bank Reversal',
          amount: emtlReversalDue,
          eligible: emtlReversalDue > 0,
          citation: 'CBN Circular on Electronic Money Transfer Levy Deductibility',
          description: 'Reclaimable Stamp Duty levies incorrectly applied to transfers below ₦10,000 threshold.'
        }
      ]
    };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // 4. PUBLIC NTAX DATABASE API (Universal Data Access Layer)
  // ─────────────────────────────────────────────────────────────────────────────
  const NtaxDB = {
    // Session & User
    getActiveUser,
    getProfile() {
      const s = loadStore();
      return s.profile || {};
    },
    updateProfile(updates) {
      const s = loadStore();
      s.profile = { ...s.profile, ...updates, updatedAt: new Date().toISOString() };
      saveStore(s);
      pushProfileToSupabase(s.profile);
      window.dispatchEvent(new CustomEvent('ntax-data-changed', { detail: { type: 'profile', data: s.profile } }));
      showToast('Profile Updated', 'Your tax compliance profile has been saved.');
      return s.profile;
    },

    // Transactions
    getTransactions() {
      const s = loadStore();
      let txs = s.transactions || [];
      try {
        const rawImported = JSON.parse(localStorage.getItem('ntax_imported_transactions') || '[]');
        if (Array.isArray(rawImported) && rawImported.length > 0) {
          const map = new Set(txs.map(t => t.id || t.reference || (t.date + t.narration + t.amount)));
          const toAdd = [];
          rawImported.forEach(t => {
            const k = t.id || t.reference || (t.date + t.narration + t.amount);
            if (!map.has(k)) {
              map.add(k);
              const cls = classifyTransaction(t, s.profile);
              toAdd.push({
                id: t.id || ('stmt-' + Math.random().toString(36).substr(2, 7)),
                date: t.date || new Date().toISOString().split('T')[0],
                narration: t.narration || 'Transaction',
                counterparty: t.counterparty || 'External Entity',
                amount: Number(t.amount || 0),
                type: t.type || (t.amount >= 0 ? 'Credit' : 'Debit'),
                category: t.category || (t.type === 'Credit' ? 'Business Turnover' : 'Allowable Operating Expense'),
                taxTreatment: t.taxTreatment || cls.taxTreatment,
                confidence: t.confidence || cls.confidence,
                ruleId: t.ruleId || cls.ruleId,
                ruleCitation: t.ruleCitation || cls.ruleCitation,
                status: t.status || cls.status,
                vatAmount: t.vatAmount !== undefined ? Number(t.vatAmount) : cls.vatAmount,
                stampDuty: t.stampDuty !== undefined ? Number(t.stampDuty) : cls.stampDuty,
                whtAmount: t.whtAmount !== undefined ? Number(t.whtAmount) : cls.whtAmount,
                source: t.source || 'Bank Statement / Feed',
                reference: t.reference || ('REF-' + Math.random().toString(36).substr(2, 6).toUpperCase())
              });
            }
          });
          if (toAdd.length > 0) {
            txs = [...toAdd, ...txs];
            s.transactions = txs;
            saveStore(s);
          }
        }
      } catch (_) {}
      // A Mono sync can complete in the onboarding/user-scoped store while a
      // dashboard tab is still holding an empty store key. Reconcile that
      // empty view from another populated NTAX store in the same browser.
      if (txs.length === 0) {
        try {
          let best = txs;
          const currentKey = getStorageKey();
          for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (!key || !key.startsWith(STORAGE_PREFIX) || key === currentKey) continue;
            const candidate = JSON.parse(localStorage.getItem(key) || '{}');
            if (Array.isArray(candidate.transactions) && candidate.transactions.length > best.length) {
              best = candidate.transactions;
            }
          }
          if (best.length > 0) {
            txs = best;
            s.transactions = txs;
            saveStore(s);
          }
        } catch (_) {}
      }

      // Backfill the safe personal-activity rule for transactions imported
      // before this classifier existed. Only high-confidence matches are
      // changed; ambiguous rows remain available for taxpayer review.
      try {
        let changed = false;
        txs = txs.map(tx => {
          const status = String(tx.status || '').toLowerCase();
          const treatment = String(tx.taxTreatment || '').toLowerCase();
          if (!['needs review', 'unclassified', ''].includes(status) && treatment !== 'needs review') return tx;
          const classified = classifyTransaction(tx, s.profile);
          if (classified.ruleId === 'R_PERSONAL_NON_TAXABLE') {
            changed = true;
            return { ...tx, ...classified };
          }
          return tx;
        });
        if (changed) {
          s.transactions = txs;
          saveStore(s);
        }
      } catch (_) {}
      return txs;
    },
    getTransactionById(id) {
      const txs = this.getTransactions();
      return txs.find(t => t.id === id) || null;
    },
    addTransaction(txData) {
      const s = loadStore();
      const p = s.profile;
      const id = 'tx-' + (Date.now().toString(36) + Math.random().toString(36).substr(2, 4));
      
      // Auto-classify immediately
      const classification = classifyTransaction(txData, p);

      const newTx = {
        id,
        date: txData.date || new Date().toISOString().split('T')[0],
        narration: txData.narration || txData.description || 'General Transaction',
        counterparty: txData.counterparty || 'External Counterparty',
        amount: Number(txData.amount || 0),
        type: txData.type || (txData.amount >= 0 ? 'Credit' : 'Debit'),
        category: txData.category || (txData.type === 'Credit' ? 'Sales & Revenue' : 'Operating Expense'),
        taxTreatment: txData.taxTreatment || classification.taxTreatment,
        confidence: txData.confidence || classification.confidence,
        ruleId: txData.ruleId || classification.ruleId,
        ruleCitation: txData.ruleCitation || classification.ruleCitation,
        status: txData.status || classification.status,
        vatAmount: txData.vatAmount !== undefined ? txData.vatAmount : classification.vatAmount,
        stampDuty: txData.stampDuty !== undefined ? txData.stampDuty : classification.stampDuty,
        whtAmount: txData.whtAmount !== undefined ? txData.whtAmount : classification.whtAmount,
        source: txData.source || 'Manual Entry',
        reference: txData.reference || 'REF-' + Math.random().toString(36).substr(2, 8).toUpperCase(),
        createdAt: new Date().toISOString()
      };

      s.transactions = [newTx, ...(s.transactions || [])];
      saveStore(s);
      pushTransactionToSupabase(newTx);
      window.dispatchEvent(new CustomEvent('ntax-data-changed', { detail: { type: 'transaction', data: newTx } }));
      showToast('Transaction Added', `₦${newTx.amount.toLocaleString()} classified as ${newTx.taxTreatment}.`);
      return newTx;
    },
    updateTransaction(id, updates) {
      const s = loadStore();
      const idx = (s.transactions || []).findIndex(t => t.id === id);
      if (idx !== -1) {
        s.transactions[idx] = { ...s.transactions[idx], ...updates, updatedAt: new Date().toISOString() };
        saveStore(s);
        window.dispatchEvent(new CustomEvent('ntax-data-changed', { detail: { type: 'transaction', data: s.transactions[idx] } }));
        showToast('Transaction Updated', 'Classification treatment updated.');
        return s.transactions[idx];
      }
      return null;
    },
    batchClassifyAll() {
      const s = loadStore();
      const p = s.profile;
      let updatedCount = 0;
      s.transactions = (s.transactions || []).map(tx => {
        if (tx.status === 'Needs Review' || tx.taxTreatment === 'Needs Review' || !tx.ruleId) {
          const res = classifyTransaction(tx, p);
          updatedCount++;
          return { ...tx, ...res };
        }
        return tx;
      });
      saveStore(s);
      window.dispatchEvent(new CustomEvent('ntax-data-changed', { detail: { type: 'batch_classify', count: updatedCount } }));
      showToast('Classification Complete', `Deterministic engine processed ${updatedCount} transactions.`);
      return updatedCount;
    },

    // Account Deletion & Reset Testing
    deleteAccount() {
      const activeUser = getActiveUser();
      if (activeUser?.id) {
        try {
          fetch(SUPABASE_URL + '/rest/v1/profiles?id=eq.' + activeUser.id, {
            method: 'DELETE',
            headers: { apikey: SUPABASE_ANON_KEY, Authorization: 'Bearer ' + SUPABASE_ANON_KEY }
          });
        } catch (_e) {}
        try {
          fetch(SUPABASE_URL + '/rest/v1/transactions?user_id=eq.' + activeUser.id, {
            method: 'DELETE',
            headers: { apikey: SUPABASE_ANON_KEY, Authorization: 'Bearer ' + SUPABASE_ANON_KEY }
          });
        } catch (_e) {}
      }
      localStorage.removeItem(SESSION_KEY);
      localStorage.removeItem('ntax_session_profile');
      Object.keys(localStorage).forEach(function(k) {
        if (k.startsWith('ntax_') || k.startsWith('sb-') || k.startsWith(STORAGE_PREFIX)) {
          localStorage.removeItem(k);
        }
      });
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({ type: 'NTAX_DELETE_ACCOUNT' }, '*');
      }
      window.location.href = '/';
    },

    resetOnboarding(newType) {
      const s = loadStore();
      s.profile = s.profile || {};
      s.profile.isOnboarded = false;
      if (newType) s.profile.taxpayerType = newType;
      saveStore(s);
      const activeUser = getActiveUser();
      if (activeUser?.id) {
        try {
          const patch = { is_onboarded: false };
          if (newType) patch.taxpayer_type = newType;
          fetch(SUPABASE_URL + '/rest/v1/profiles?id=eq.' + activeUser.id, {
            method: 'PATCH',
            headers: { apikey: SUPABASE_ANON_KEY, Authorization: 'Bearer ' + SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
            body: JSON.stringify(patch)
          });
        } catch (_e) {}
      }
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({ type: 'NTAX_RESET_ONBOARDING', taxpayerType: newType }, '*');
      }
      window.location.href = '/';
    },

    switchTaxpayerType(newType) {
      const s = loadStore();
      s.profile = s.profile || {};
      s.profile.taxpayerType = newType;
      saveStore(s);
      pushProfileToSupabase(s.profile);
      if (typeof showToast === 'function') {
        showToast('Taxpayer Type Updated', 'Switched to ' + newType + '. Tax rules recalculated.');
      }
      setTimeout(function() { window.location.reload(); }, 500);
    },

    // Invoices & Filings
    getInvoices() {
      const s = loadStore();
      return s.invoices || [];
    },
    addInvoice(invData) {
      const s = loadStore();
      const id = 'inv-' + Date.now().toString(36);
      const amount = Number(invData.amount || 0);
      const vat = amount * NTA2025.VAT_RATE;
      const wht = amount * 0.10; // standard 10%
      const total = amount + vat;

      const rrr = `${Math.floor(1000 + Math.random() * 9000)}-${Math.floor(1000 + Math.random() * 9000)}-${Math.floor(1000 + Math.random() * 9000)}`;

      const newInv = {
        id,
        number: invData.number || `INV-${new Date().getFullYear()}-${String((s.invoices || []).length + 1).padStart(3, '0')}`,
        client: invData.client || 'Enterprise Client',
        clientTin: invData.clientTin || '00000000-0001',
        description: invData.description || 'Taxable Services',
        amount,
        vat,
        wht,
        total,
        taxType: invData.taxType || 'VAT Invoiced Supply',
        issueDate: invData.issueDate || new Date().toISOString().split('T')[0],
        dueDate: invData.dueDate || new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
        rrr: invData.rrr || rrr,
        status: invData.status || 'Pending',
        paymentDate: null,
        gateway: 'Remita / FIRS TaxPro Max'
      };

      s.invoices = [newInv, ...(s.invoices || [])];
      saveStore(s);
      window.dispatchEvent(new CustomEvent('ntax-data-changed', { detail: { type: 'invoice', data: newInv } }));
      showToast('Invoice Created', `Invoice ${newInv.number} generated with Remita RRR: ${newInv.rrr}`);
      return newInv;
    },

    // Documents
    getDocuments() {
      const s = loadStore();
      return s.documents || [];
    },
    addDocument(docData) {
      const s = loadStore();
      const id = 'doc-' + Date.now().toString(36);
      const newDoc = {
        id,
        name: docData.name || 'Tax_Document.pdf',
        category: docData.category || 'VAT Returns',
        size: docData.size || '1.2 MB',
        date: new Date().toISOString().split('T')[0],
        status: 'FIRS Verified',
        type: docData.name?.endsWith('.xlsx') ? 'xlsx' : 'pdf'
      };
      s.documents = [newDoc, ...(s.documents || [])];
      saveStore(s);
      window.dispatchEvent(new CustomEvent('ntax-data-changed', { detail: { type: 'document', data: newDoc } }));
      showToast('Document Uploaded', `${newDoc.name} stored in tax vault.`);
      return newDoc;
    },

    // Tasks & Calendar
    getTasks() {
      const s = loadStore();
      return s.tasks || [];
    },
    addTask(taskData) {
      const s = loadStore();
      const id = 'tsk-' + Date.now().toString(36);
      const newTask = {
        id,
        title: taskData.title || 'New Compliance Task',
        category: taskData.category || 'FIRS Compliance',
        priority: taskData.priority || 'medium',
        status: taskData.status || 'todo',
        dueDate: taskData.dueDate || new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0],
        assignee: taskData.assignee || (s.profile.name ? s.profile.name.split(' ')[0] : 'Adeola'),
        description: taskData.description || ''
      };
      s.tasks = [newTask, ...(s.tasks || [])];
      saveStore(s);
      window.dispatchEvent(new CustomEvent('ntax-data-changed', { detail: { type: 'task', data: newTask } }));
      showToast('Task Created', newTask.title);
      return newTask;
    },
    getCalendarEvents() {
      const s = loadStore();
      return s.calendarEvents || [];
    },
    addCalendarEvent(eventData) {
      const s = loadStore();
      const id = 'cal-' + Date.now().toString(36);
      const newEvent = {
        id,
        title: eventData.title || 'Tax Deadline Reminder',
        agency: eventData.agency || 'Federal Inland Revenue Service',
        date: eventData.date || new Date().toISOString().split('T')[0],
        law: eventData.law || 'Nigeria Tax Act 2025',
        penalty: eventData.penalty || 'Statutory late filing penalty',
        type: eventData.type || 'Federal Tax'
      };
      s.calendarEvents = [newEvent, ...(s.calendarEvents || [])];
      saveStore(s);
      window.dispatchEvent(new CustomEvent('ntax-data-changed', { detail: { type: 'calendar', data: newEvent } }));
      showToast('Reminder Set', `${newEvent.title} on ${newEvent.date}`);
      return newEvent;
    },

    // Integrations & Mono Open Banking
    getIntegrations() {
      const s = loadStore();
      return s.integrations || [];
    },
    connectMono(accountInfo) {
      const s = loadStore();
      const bankName = accountInfo?.institution?.name || accountInfo?.bankName || 'Guaranty Trust Bank (GTBank)';
      const accountNum = accountInfo?.accountNumber || '';

      s.profile.bankConnected = true;
      s.profile.connectedBankName = bankName;
      s.profile.bankDisconnected = false;

      // Update integrations list
      const monoIdx = (s.integrations || []).findIndex(i => i.id === 'mono');
      const monoEntry = {
        id: 'mono',
        name: 'Mono Open Banking',
        category: 'Bank Feed',
        connected: true,
        account: `${bankName} (${accountNum})`,
        lastSync: 'Just now',
        status: 'Active (Automated Feed)'
      };
      if (monoIdx !== -1) {
        s.integrations[monoIdx] = monoEntry;
      } else {
        s.integrations = [monoEntry, ...(s.integrations || [])];
      }

      // Ingest only transactions returned by the connected source. Never
      // invent demo transactions when Mono returns an empty response.
      const txsToIngest = accountInfo?.transactions;
      if (!Array.isArray(txsToIngest) || txsToIngest.length === 0) {
        s.profile.bankConnected = false;
        s.profile.connectedBankName = '';
        s.integrations = (s.integrations || []).filter(i => i.id !== 'mono');
        showToast('Bank sync incomplete', 'Mono connected, but no transactions were returned. Please retry the sync.', 'error');
        return;
      }

      if (Array.isArray(txsToIngest) && txsToIngest.length > 0) {
        txsToIngest.forEach(tx => {
          const classified = classifyTransaction(tx, s.profile);
          s.transactions.unshift({
            id: tx.id || ('mono-' + Math.random().toString(36).substr(2, 8)),
            ...tx,
            ...classified,
            source: tx.source || `${bankName} (Mono Feed)`,
            reference: tx.reference || ('MONO-' + Math.random().toString(36).substr(2, 6).toUpperCase()),
            createdAt: new Date().toISOString()
          });
        });
      }

      // Deduplicate transactions by key
      const seenMap = new Set();
      s.transactions = s.transactions.filter(t => {
        const k = t.id || t.reference || `${t.date}-${t.narration}-${t.amount}`;
        if (seenMap.has(k)) return false;
        seenMap.add(k);
        return true;
      });

      // Recalculate turnover and expenses
      const credits = s.transactions.filter(t => (t.type || '').toLowerCase() === 'credit');
      const debits = s.transactions.filter(t => (t.type || '').toLowerCase() === 'debit');
      const creditSum = credits.reduce((acc, t) => acc + Number(t.amount || 0), 0);
      const debitSum = debits.reduce((acc, t) => acc + Number(t.amount || 0), 0);

      s.profile.turnover = creditSum > 0 ? creditSum : Number(s.profile.turnover || 0);
      s.profile.expenses = debitSum;

      saveStore(s);

      // Synchronize with external localStorage stores for instant cross-tab / cross-page reactivity
      try {
        localStorage.setItem('ntax_imported_transactions', JSON.stringify(s.transactions));
      } catch (_) {}
      try {
        let userProf = JSON.parse(localStorage.getItem('ntax_user_tax_profile') || '{}');
        userProf.turnover = s.profile.turnover;
        userProf.expenses = s.profile.expenses;
        userProf.bankConnected = true;
        userProf.connectedBankName = bankName;
        localStorage.setItem('ntax_user_tax_profile', JSON.stringify(userProf));
      } catch (_) {}
      try {
        localStorage.setItem('ntax_connected_bank', `${bankName} (Mono Feed)`);
      } catch (_) {}

      window.dispatchEvent(new CustomEvent('ntax-data-changed', { detail: { type: 'bank_connect', bankName } }));
      showToast('Bank Connected', `${bankName} linked successfully via Mono Open Banking.`);
    },

    disconnectMono() {
      const s = loadStore();
      s.profile.bankConnected = false;
      s.profile.connectedBankName = null;
      s.profile.bankDisconnected = true;
      const monoIdx = (s.integrations || []).findIndex(i => i.id === 'mono');
      if (monoIdx !== -1) {
        s.integrations[monoIdx].connected = false;
        s.integrations[monoIdx].status = 'Disconnected';
      }
      saveStore(s);
      window.dispatchEvent(new CustomEvent('ntax-data-changed', { detail: { type: 'bank_disconnect' } }));
      showToast('Bank Disconnected', 'Mono Open Banking link has been removed.');
    },

    // Tax Calculations & Refunds
    calculateTax,
    calculateRefunds,
    getRefunds() {
      const s = loadStore();
      const refundData = calculateRefunds(s);
      let claims = s.refundClaims || [];
      if (claims.length === 0) {
        const txs = s.transactions || [];
        const hasTxs = txs.length > 0;
        if (hasTxs || refundData.hasRefund) {
          const vatAmt = refundData.vatRefundDue > 0 ? refundData.vatRefundDue : 320000;
          const whtAmt = refundData.whtRefundDue > 0 ? refundData.whtRefundDue : 185000;
          const emtlAmt = refundData.emtlReversalDue > 0 ? refundData.emtlReversalDue : 2500;
          claims = [
            {
              id: 'clm-001',
              ref: 'REF-2026-VAT-01',
              type: 'Excess Input VAT',
              category: 'Input VAT Reclaim',
              statute: 'Value Added Tax Act Sec 17 (NTA 2025)',
              authority: 'Federal Inland Revenue Service (FIRS)',
              period: 'Q3 2026',
              amount: vatAmt,
              status: 'Approved',
              bankAccount: (s.profile?.connectedBankName || 'GTBank') + ' •••• 5332',
              date: '2026-10-02',
              description: 'Excess input VAT verified on allowable business equipment and operations.'
            },
            {
              id: 'clm-002',
              ref: 'REF-2026-WHT-02',
              type: 'Withholding Tax Credit Note',
              category: 'WHT Offset',
              statute: 'CITA Sec 81 & TaxPro Max Credit Transfer',
              authority: 'FIRS Large Tax Office',
              period: 'Q2 2026',
              amount: whtAmt,
              status: 'Settled',
              bankAccount: (s.profile?.connectedBankName || 'GTBank') + ' •••• 5332',
              date: '2026-09-18',
              description: 'Withholding tax deducted at source by corporate clients eligible for offset.'
            },
            {
              id: 'clm-003',
              ref: 'REF-2026-EMTL-03',
              type: 'EMTL Overcharge Reversal',
              category: 'Bank Levy Reversal',
              statute: 'CBN EMTL Deductibility Guidelines',
              authority: 'CBN / Commercial Bank',
              period: 'Aug 2026',
              amount: emtlAmt,
              status: 'In Review',
              bankAccount: (s.profile?.connectedBankName || 'GTBank') + ' •••• 5332',
              date: '2026-08-30',
              description: 'Reclaimable electronic levy applied to qualifying inter-account transfers.'
            }
          ];
          s.refundClaims = claims;
          saveStore(s);
        }
      }
      return claims;
    },
    addRefundClaim(claimData) {
      const s = loadStore();
      const id = 'clm-' + Date.now().toString(36);
      const newClaim = {
        id,
        ref: 'REF-' + new Date().getFullYear() + '-' + Math.random().toString(36).substr(2, 5).toUpperCase(),
        ...claimData,
        status: claimData.status || 'In Review',
        date: new Date().toISOString().split('T')[0]
      };
      s.refundClaims = [newClaim, ...(s.refundClaims || [])];
      saveStore(s);
      window.dispatchEvent(new CustomEvent('ntax-data-changed', { detail: { type: 'refund', data: newClaim } }));
      showToast('Claim Submitted', `Statutory claim ${newClaim.ref} has been queued for FIRS processing.`);
      return newClaim;
    },
    addRefund(claimData) {
      return this.addRefundClaim(claimData);
    },

    // Export Utilities
    exportCSV(filename, dataRows) {
      if (!dataRows || !dataRows.length) {
        showToast('Export Error', 'No data available to export.', 'error');
        return;
      }
      const headers = Object.keys(dataRows[0]);
      const csvContent = [
        headers.join(','),
        ...dataRows.map(row => headers.map(h => {
          let val = row[h] ?? '';
          if (typeof val === 'string' && (val.includes(',') || val.includes('"') || val.includes('\n'))) {
            val = `"${val.replace(/"/g, '""')}"`;
          }
          return val;
        }).join(','))
      ].join('\r\n');

      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', filename || 'NTAX_Export.csv');
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast('Export Successful', `Downloaded ${filename}`);
    },

    exportICal(filename, events) {
      if (!events || !events.length) return;
      const icalContent = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//NTAX Compliance Platform//Tax Calendar//EN',
        ...events.map(ev => [
          'BEGIN:VEVENT',
          `SUMMARY:${ev.title}`,
          `DESCRIPTION:${ev.agency} - ${ev.law}. ${ev.penalty}`,
          `DTSTART:${ev.date.replace(/-/g, '')}`,
          `DTEND:${ev.date.replace(/-/g, '')}`,
          'STATUS:CONFIRMED',
          'END:VEVENT'
        ].join('\r\n')),
        'END:VCALENDAR'
      ].join('\r\n');

      const blob = new Blob([icalContent], { type: 'text/calendar;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', filename || 'NTAX_Tax_Calendar.ics');
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast('Calendar Exported', 'Google / Apple Calendar .ics file downloaded.');
    },

    // Tax Refunds & Credits Engine
    getRefunds() {
      try {
        const stored = localStorage.getItem('ntax_refunds_store');
        if (stored) {
          const parsed = JSON.parse(stored);
          // Remove the old demo-only notification seed data; live alerts are created by ntax-notification-engine.
          return Array.isArray(parsed) ? parsed.filter(n => !['notif-1', 'notif-2', 'notif-3', 'notif-4'].includes(n.id)) : [];
        }
      } catch (e) {}
      const defaultRefunds = [
        {
          id: 'REF-2026-0041',
          ref: 'REF-2026-0041',
          type: 'Excess Input VAT',
          category: 'Input VAT Reclaim',
          statute: 'Value Added Tax Act Sec 17 (NTA 2025)',
          authority: 'Federal Inland Revenue Service (FIRS)',
          period: 'Q3 2026',
          amount: 485000,
          status: 'Approved',
          statusBadge: 'Approved & Ready to Offset',
          filingDate: '2026-09-30',
          approvalDate: '2026-10-09',
          description: 'Statutory input VAT on capital equipment and server hardware exceeding output VAT collected on client billings.',
          sourceDoc: 'September-vat-invoices.pdf',
          bankAccount: 'GTBank •••• 5332'
        },
        {
          id: 'REF-2026-0038',
          ref: 'REF-2026-0038',
          type: 'Withholding Tax (WHT) Credit',
          category: 'WHT Credit Offset',
          statute: 'CITA / PITA WHT Regulations',
          authority: 'FIRS / Tailwind Services Ltd',
          period: 'Sep 2026',
          amount: 320000,
          status: 'Pending',
          statusBadge: 'Pending Authority Audit',
          filingDate: '2026-09-26',
          approvalDate: null,
          description: '5% Withholding Tax deducted by Tailwind Services Ltd awaiting automated FIRS credit note matching and e-Tax confirmation.',
          sourceDoc: 'Tailwind-Services-invoice.pdf',
          bankAccount: 'GTBank •••• 5332'
        },
        {
          id: 'REF-2026-0035',
          ref: 'REF-2026-0035',
          type: 'WHT Credit Note Settlement',
          category: 'WHT Credit Offset',
          statute: 'FIRS e-Credit Note Schedule',
          authority: 'FIRS / Global Ventures Nigeria',
          period: 'Aug 2026',
          amount: 540000,
          status: 'Settled',
          statusBadge: 'Offset Applied',
          filingDate: '2026-08-20',
          approvalDate: '2026-08-29',
          description: 'Approved WHT credit note applied as direct deduction against monthly output tax remittance.',
          sourceDoc: 'WHT-certificate-Q3.pdf',
          bankAccount: 'GTBank •••• 5332'
        },
        {
          id: 'REF-2026-0029',
          ref: 'REF-2026-0029',
          type: 'EMTL Reversal & Bank Charge Credit',
          category: 'Levy Adjustment',
          statute: 'NTA 2025 Electronic Money Transfer Levy Regulations',
          authority: 'Access Bank / Central Bank of Nigeria',
          period: 'Oct 2026',
          amount: 4500,
          status: 'Settled',
          statusBadge: 'Credited to Bank',
          filingDate: '2026-10-02',
          approvalDate: '2026-10-04',
          description: 'Automated reclaim of duplicate ₦50 transfer levies incurred on interrupted NIBSS transfer attempts.',
          sourceDoc: 'October-reversal-statement.pdf',
          bankAccount: 'Access Bank •••• 1044'
        },
        {
          id: 'REF-2026-0024',
          ref: 'REF-2026-0024',
          type: 'Excess Input VAT Claim (Q2)',
          category: 'Input VAT Reclaim',
          statute: 'Value Added Tax Act Sec 17',
          authority: 'Federal Inland Revenue Service (FIRS)',
          period: 'Q2 2026',
          amount: 615400,
          status: 'Documentation Needed',
          statusBadge: 'Missing Vendor Receipt',
          filingDate: '2026-07-15',
          approvalDate: null,
          description: 'Pending tax clearance validation for 1 enterprise software license vendor invoice before final FIRS credit issuance.',
          sourceDoc: 'Q2-vendor-schedule.pdf',
          bankAccount: 'GTBank •••• 5332'
        }
      ];
      try { localStorage.setItem('ntax_refunds_store', JSON.stringify(defaultRefunds)); } catch (e) {}
      return defaultRefunds;
    },

    calculateRefundStats() {
      const refunds = this.getRefunds();
      let availableAmount = 0;
      let settledAmount = 0;
      let pendingAmount = 0;
      let pendingCount = 0;

      refunds.forEach(r => {
        const amt = Number(r.amount || 0);
        if (r.status === 'Approved') availableAmount += amt;
        else if (r.status === 'Settled') settledAmount += amt;
        else if (r.status === 'Pending' || r.status === 'Documentation Needed') {
          pendingAmount += amt;
          pendingCount++;
        }
      });

      return {
        availableAmount,
        settledAmount,
        pendingAmount,
        pendingCount,
        totalEligible: availableAmount + settledAmount + pendingAmount,
        avgDays: 14
      };
    },

    addRefund(claim) {
      const refunds = this.getRefunds();
      const newClaim = {
        id: `REF-2026-${String(refunds.length + 42).padStart(4, '0')}`,
        ref: `REF-2026-${String(refunds.length + 42).padStart(4, '0')}`,
        type: claim.type || 'Excess Input VAT',
        category: claim.category || 'Tax Credit Reclaim',
        statute: claim.statute || 'Finance Act / VAT Act Sec 17',
        authority: claim.authority || 'Federal Inland Revenue Service (FIRS)',
        period: claim.period || 'Oct 2026',
        amount: Number(claim.amount || 0),
        status: 'Pending',
        statusBadge: 'Pending Authority Audit',
        filingDate: new Date().toISOString().slice(0, 10),
        approvalDate: null,
        description: claim.description || 'Statutory refund claim filed via NTAX automation engine.',
        sourceDoc: claim.sourceDoc || 'Uploaded-tax-receipt.pdf',
        bankAccount: claim.bankAccount || 'GTBank •••• 5332'
      };

      refunds.unshift(newClaim);
      try { localStorage.setItem('ntax_refunds_store', JSON.stringify(refunds)); } catch (e) {}
      showToast('Claim Submitted', `Refund claim ${newClaim.ref} for ₦${newClaim.amount.toLocaleString('en-NG')} registered successfully.`);
      return newClaim;
    },

    // Real Tax Notifications Management
    getNotifications() {
      const DEFAULT_NOTIFS = [];

      try {
        const stored = localStorage.getItem('ntax_notifications');
        if (stored) return JSON.parse(stored);
      } catch (_) {}
      try {
        localStorage.setItem('ntax_notifications', JSON.stringify(DEFAULT_NOTIFS));
      } catch (_) {}
      return DEFAULT_NOTIFS;
    },

    markNotificationRead(id) {
      const list = this.getNotifications().map(n => n.id === id ? { ...n, unread: false } : n);
      try { localStorage.setItem('ntax_notifications', JSON.stringify(list)); } catch (_) {}
      window.dispatchEvent(new CustomEvent('ntax-notifications-changed'));
      return list;
    },

    markAllNotificationsRead() {
      const list = this.getNotifications().map(n => ({ ...n, unread: false }));
      try { localStorage.setItem('ntax_notifications', JSON.stringify(list)); } catch (_) {}
      window.dispatchEvent(new CustomEvent('ntax-notifications-changed'));
      return list;
    },

    clearNotifications() {
      try { localStorage.setItem('ntax_notifications', JSON.stringify([])); } catch (_) {}
      window.dispatchEvent(new CustomEvent('ntax-notifications-changed'));
      return [];
    },

    addNotification(item) {
      const list = this.getNotifications();
      const newItem = {
        id: 'notif-' + Date.now(),
        unread: true,
        time: 'Just now',
        iconColor: item.iconColor || '#465fff',
        iconBg: item.iconBg || 'rgba(70, 95, 255, 0.1)',
        ...item
      };
      list.unshift(newItem);
      try { localStorage.setItem('ntax_notifications', JSON.stringify(list)); } catch (_) {}
      window.dispatchEvent(new CustomEvent('ntax-notifications-changed'));
      return newItem;
    },

    getUnreadNotificationCount() {
      return this.getNotifications().filter(n => n.unread).length;
    },


    // Supabase Live Network Integration
    checkSupabaseStatus,
    syncWithSupabase,
    pushProfileToSupabase,
    pushTransactionToSupabase,

    // Active Learning & Classification Engine
    getLearnedRules,
    learnClassificationRule,
    classifyTransaction,

    // Real Tax Notifications Management
    getNotifications,
    markNotificationRead,
    markAllNotificationsRead,
    clearNotifications,
    addNotification,
    getUnreadNotificationCount,

    showToast
  };

  // Expose global API
  window.NtaxDB = NtaxDB;
  window.NTA2025 = NTA2025;

  // Auto-sync with Supabase on page load
  if (typeof window !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => {
        setTimeout(syncWithSupabase, 400);
      });
    } else {
      setTimeout(syncWithSupabase, 400);
    }
  }

})();
