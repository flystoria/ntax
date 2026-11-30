(function () {
  'use strict';

  function getTransactions() {
    var best = [];
    try {
      var imported = JSON.parse(localStorage.getItem('ntax_imported_transactions') || '[]');
      if (Array.isArray(imported)) best = imported;
    } catch (_) {}
    try {
      for (var i = 0; i < localStorage.length; i += 1) {
        var key = localStorage.key(i);
        if (!key || key.indexOf('ntax_db_store_') !== 0) continue;
        var store = JSON.parse(localStorage.getItem(key) || '{}');
        if (Array.isArray(store.transactions) && store.transactions.length > best.length) best = store.transactions;
      }
    } catch (_) {}
    return best;
  }

  function money(value) {
    return '₦' + Math.round(Number(value || 0)).toLocaleString('en-NG');
  }

  function update() {
    var txs = getTransactions();
    var credits = txs.filter(function (t) { return String(t.type || '').toLowerCase() === 'credit'; });
    var debits = txs.filter(function (t) { return String(t.type || '').toLowerCase() === 'debit'; });
    var inflow = credits.reduce(function (sum, t) { return sum + Math.abs(Number(t.amount || 0)); }, 0);
    var outflow = debits.reduce(function (sum, t) { return sum + Math.abs(Number(t.amount || 0)); }, 0);
    var vat = credits.reduce(function (sum, t) {
      var treatment = String(t.taxTreatment || '').toLowerCase();
      return sum + (treatment.indexOf('exempt') === -1 && treatment.indexOf('non-taxable') === -1 ? Math.abs(Number(t.amount || 0)) * 0.075 : 0);
    }, 0);
    var stampDuty = debits.filter(function (t) { return Math.abs(Number(t.amount || 0)) >= 10000; }).length * 50;
    var liability = vat + stampDuty;
    var paid = debits.filter(function (t) {
      var s = (String(t.narration || '') + ' ' + String(t.category || '')).toLowerCase();
      var isGovTax = /\b(firs|taxpro|lirs|sirs|remita(?:\s*\/|\s*-)?firs|paye\s*remittance|direct\s*assessment|tax\s*payment)\b/i.test(s);
      var isBankFee = /stamp\s*duty|emtl|electronic\s*money|transfer\s*levy|sms\s*charge|pos\s*fee/i.test(s);
      return isGovTax && !isBankFee;
    })
      .reduce(function (sum, t) { return sum + Math.abs(Number(t.amount || 0)); }, 0);

    function set(id, value) { var el = document.getElementById(id); if (el) el.textContent = value; }
    set('cashflowTotalRevenue', money(inflow));
    set('dashStatVatTaxes', money(vat));
    set('dashStatStampDuty', money(stampDuty));
    set('dashEstimatedTaxOwed', money(Math.max(0, liability - paid)));
    set('taxBreakdownTotal', money(liability));
    set('dashStatEstimatedReliefs', money(0));
    set('dashStatSavingRate', '0%');

    set('taxClarityOutstanding', money(Math.max(0, liability - paid)));
    set('taxClarityDueSoon', money(Math.max(0, liability - paid)));
    set('taxClarityPaidYtd', money(paid));
    set('taxClarityTotalLiability', money(liability));
    set('taxClarityTaxPaid', money(paid));
    set('taxClarityPotentialSavings', money(0));
    set('taxClarityCompliance', paid > 0 && liability > 0 ? Math.min(100, Math.round((paid / liability) * 100)) + '%' : '0%');
    set('taxClarityTransactionCount', txs.length + ' records');
  }

  document.addEventListener('DOMContentLoaded', update);
  window.addEventListener('load', update);
})();
