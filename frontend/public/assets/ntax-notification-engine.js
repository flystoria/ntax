(function () {
  'use strict';

  var STORAGE_KEY = 'ntax_notifications';
  var OUTBOX_KEY = 'ntax_whatsapp_outbox';
  var HIGH_PRIORITY = { critical: true, high: true };

  function read(key, fallback) {
    try { var value = JSON.parse(localStorage.getItem(key) || 'null'); return value == null ? fallback : value; } catch (_) { return fallback; }
  }

  function write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) {}
  }

  function money(value) {
    return '₦' + Number(value || 0).toLocaleString('en-NG', { maximumFractionDigits: 2 });
  }

  function dateText(value) {
    var d = new Date(value);
    return isNaN(d.getTime()) ? String(value || '') : d.toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function base(event, values) {
    values = values || {};
    var definitions = {
      transactions_review: {
        title: 'Transactions need review',
        message: values.count + ' new transaction' + (values.count === 1 ? '' : 's') + ' need your review before your tax estimate can be finalized.',
        tag: 'Transactions', type: 'review', severity: 'high', link: 'transactions.html?filter=needs_review', channels: ['in_app', 'push']
      },
      vat_due_soon: {
        title: 'VAT filing due soon',
        message: 'Your VAT obligation is due on ' + dateText(values.date) + '. Review your records before filing.',
        tag: 'VAT', type: 'deadline', severity: 'high', link: 'tax-clarity.html', channels: ['in_app', 'push', 'whatsapp']
      },
      vat_overdue: {
        title: 'VAT filing overdue',
        message: 'Your VAT obligation was due on ' + dateText(values.date) + ' and is now overdue. Please take action.',
        tag: 'VAT', type: 'deadline', severity: 'critical', link: 'tax-clarity.html', channels: ['in_app', 'push', 'whatsapp']
      },
      receipt_missing: {
        title: 'Payment receipt missing',
        message: 'We found a tax payment without a matching receipt. Upload the receipt to complete your record.',
        tag: 'Payments', type: 'payment', severity: 'high', link: 'transactions.html', channels: ['in_app', 'push', 'whatsapp']
      },
      mono_failed: {
        title: 'Bank sync needs attention',
        message: 'NTAX could not retrieve new transactions from ' + (values.bank || 'your bank') + '. Reconnect or try again.',
        tag: 'Mono Banking', type: 'bank', severity: 'high', link: 'integrations.html', channels: ['in_app', 'push', 'whatsapp']
      },
      document_failed: {
        title: 'Document needs attention',
        message: 'We could not validate transaction rows in ' + (values.file || 'your document') + '. Check the file and upload it again.',
        tag: 'Documents', type: 'document', severity: 'high', link: 'documents.html', channels: ['in_app', 'push', 'whatsapp']
      },
      liability_changed: {
        title: 'Tax estimate updated',
        message: 'Your estimated VAT liability changed from ' + money(values.oldAmount) + ' to ' + money(values.newAmount) + (values.reason ? ' because ' + values.reason + '.' : '.'),
        tag: 'Tax estimate', type: 'tax', severity: 'medium', link: 'dashboard.html', channels: ['in_app', 'push']
      },
      threshold_warning: {
        title: 'Turnover requires attention',
        message: 'Your recorded turnover is approaching the configured VAT threshold. Review your VAT status and records.',
        tag: 'VAT', type: 'tax', severity: 'high', link: 'tax-clarity.html', channels: ['in_app', 'push', 'whatsapp']
      },
      refund_review: {
        title: 'Possible tax credit found',
        message: 'We identified a possible tax credit of ' + money(values.amount) + '. Review the supporting records before making a claim.',
        tag: 'Refunds', type: 'refund', severity: 'medium', link: 'refunds.html', channels: ['in_app', 'push']
      },
      security_event: {
        title: 'New sign-in detected',
        message: 'Your NTAX account was accessed from a new device. If this was not you, secure your account.',
        tag: 'Security', type: 'security', severity: 'critical', link: 'profile.html', channels: ['in_app', 'push', 'whatsapp']
      }
    };
    var definition = definitions[event];
    if (!definition) return null;
    var item = Object.assign({}, definition, values);
    item.event = event;
    item.createdAt = new Date().toISOString();
    item.time = 'Just now';
    item.unread = true;
    item.dedupeKey = event + ':' + (values.entityId || values.date || values.file || values.count || 'current');
    item.iconColor = item.severity === 'critical' ? '#dc2626' : item.severity === 'high' ? '#ea580c' : '#465fff';
    item.iconBg = item.severity === 'critical' ? 'rgba(220, 38, 38, 0.1)' : item.severity === 'high' ? 'rgba(234, 88, 12, 0.1)' : 'rgba(70, 95, 255, 0.1)';
    return item;
  }

  function send(item) {
    var list = read(STORAGE_KEY, []);
    if (!Array.isArray(list)) list = [];
    if (list.some(function (n) { return n.dedupeKey && n.dedupeKey === item.dedupeKey; })) return null;
    list.unshift(Object.assign({ id: 'notif-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7) }, item));
    write(STORAGE_KEY, list.slice(0, 100));
    if (item.channels && item.channels.indexOf('whatsapp') >= 0) {
      var outbox = read(OUTBOX_KEY, []);
      if (!outbox.some(function (m) { return m.dedupeKey === item.dedupeKey; })) {
        outbox.unshift({ dedupeKey: item.dedupeKey, title: item.title, message: 'NTAX: ' + item.message, status: 'queued', createdAt: item.createdAt });
        write(OUTBOX_KEY, outbox.slice(0, 100));
      }
    }
    window.dispatchEvent(new CustomEvent('ntax-notifications-changed'));
    if (HIGH_PRIORITY[item.severity] && item.channels.indexOf('push') >= 0 && typeof window.NtaxSendPhoneNotification === 'function') {
      window.NtaxSendPhoneNotification(item.title, item.message, item.link).catch(function () {});
    }
    return item;
  }

  function transactions() {
    try { if (window.NtaxDB && typeof window.NtaxDB.getTransactions === 'function') return window.NtaxDB.getTransactions() || []; } catch (_) {}
    return read('ntax_imported_transactions', []);
  }

  function evaluate(detail) {
    detail = detail || {};
    var txs = transactions();
    var review = txs.filter(function (t) { return /needs review|unclassified|pending review/i.test(String(t.status || '') + ' ' + String(t.taxTreatment || '') + ' ' + String(t.category || '')) || (t.confidence != null && Number(t.confidence) < 70); });
    if (review.length) send(base('transactions_review', { count: review.length, entityId: 'review-' + review.length }));
    var obligations = [];
    try { if (window.NtaxDB && typeof window.NtaxDB.getCalendarEvents === 'function') obligations = window.NtaxDB.getCalendarEvents() || []; } catch (_) {}
    obligations.filter(function (o) { return /vat/i.test(String(o.title || o.name || '')); }).forEach(function (o) {
      var due = new Date(o.dueDate || o.date), days = Math.ceil((due.getTime() - Date.now()) / 86400000);
      if (!isNaN(due.getTime()) && days < 0) send(base('vat_overdue', { date: due, entityId: o.id || due.toISOString().slice(0, 10) }));
      else if (!isNaN(due.getTime()) && days <= 7) send(base('vat_due_soon', { date: due, entityId: o.id || due.toISOString().slice(0, 10) }));
    });
    var missingReceipt = txs.filter(function (t) { return t.requiresReceipt === true && !t.receiptUrl && !t.receiptId; });
    if (missingReceipt.length) send(base('receipt_missing', { count: missingReceipt.length, entityId: 'receipt-' + missingReceipt.length }));
    var profile = {};
    try { if (window.NtaxDB && typeof window.NtaxDB.getProfile === 'function') profile = window.NtaxDB.getProfile() || {}; } catch (_) {}
    var threshold = Number(profile.vatThreshold || localStorage.getItem('ntax_vat_threshold') || 0), turnover = Number(profile.turnover || profile.annualTurnover || 0);
    if (threshold > 0 && turnover >= threshold * 0.9) send(base('threshold_warning', { entityId: 'threshold-' + threshold }));
    if (detail.type === 'statement_ingested' && (!detail.count || detail.count === 0)) send(base('document_failed', { file: detail.file || 'the uploaded document', entityId: detail.file || 'document' }));
    if ((detail.type === 'mono-sync-failed' || detail.type === 'bank_sync_failed') || detail.type === 'bank_disconnect' || (detail.type === 'transactions-synced' && !detail.count)) send(base('mono_failed', { bank: detail.bankName, entityId: detail.bankName || 'bank' }));
    if (detail.type === 'metrics-changed' && detail.newAmount != null) send(base('liability_changed', { oldAmount: detail.oldAmount, newAmount: detail.newAmount, reason: detail.reason, entityId: detail.entityId || 'liability' }));
    if (detail.type === 'security-event') send(base('security_event', { entityId: detail.entityId || Date.now() }));
    if (detail.type === 'statement_ingested' && detail.count > 0) window.dispatchEvent(new CustomEvent('ntax-notification-imported', { detail: { count: detail.count } }));
    if (detail.type === 'refund') {
      var amount = detail.data && detail.data.amount;
      if (amount) send(base('refund_review', { amount: amount, entityId: detail.data.id || 'refund' }));
    }
  }

  window.NtaxNotificationEngine = { create: function (event, values) { return send(base(event, values)); }, evaluate: evaluate, getWhatsAppOutbox: function () { return read(OUTBOX_KEY, []); } };
  window.addEventListener('ntax-data-changed', function (event) { evaluate(event && event.detail); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(function () { evaluate(); }, 400); }); else setTimeout(function () { evaluate(); }, 400);
}());
